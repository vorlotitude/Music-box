/**
 * Auto-update plumbing.
 *
 * Distribution model:
 *   - Every release is published as an NSIS installer + `latest.yml` to one
 *     public HTTPS folder (GitHub Releases' `latest/download` URL works as a
 *     plain static directory, which is why the `generic` provider is used).
 *   - A packaged app reads `resources/app-update.yml` (written by
 *     electron-builder from `publish` in electron-builder.config.js), compares
 *     its version with `latest.yml`, downloads the installer and runs it.
 *
 * Deliberate constraints:
 *   - Nothing downloads on its own (`autoDownload = false`).
 *   - Packaged builds run one lightweight, silent version check shortly after
 *     startup so users get notified when a new version is published; network
 *     errors during that silent check stay quiet instead of showing a red error.
 *   - `autoInstallOnAppQuit` is false: a background installer would need a UAC
 *     prompt at an unpredictable moment. The user presses "restart and update".
 *   - The dev build reports `unsupported`; electron-updater refuses unpackaged
 *     apps anyway.
 */
import { app, BrowserWindow, ipcMain } from "electron";
import fs from "node:fs";
import path from "node:path";
import { autoUpdater } from "electron-updater";
import { appendFileLog } from "../ipc";

export type UpdatePhase =
  | "unsupported"
  | "idle"
  | "checking"
  | "available"
  | "none"
  | "downloading"
  | "downloaded"
  | "error";

export interface UpdateState {
  phase: UpdatePhase;
  currentVersion: string;
  /** Version offered by the update feed, when one is available. */
  version?: string;
  notes?: string;
  /** 0..100 while downloading. */
  percent?: number;
  message?: string;
}

export interface UpdaterOptions {
  /** Called right before quitAndInstall so auxiliary windows / timers exit cleanly. */
  onBeforeInstallQuit?: () => void;
  /** Whether the user has already accepted current legal terms (gates startup check). */
  allowStartupCheck?: boolean;
  /** Live check for legal acceptance before manual check/download/install IPCs. */
  isLegalAccepted?: () => boolean;
}

let state: UpdateState = {
  phase: "unsupported",
  currentVersion: app.getVersion(),
};

let mainWindow: BrowserWindow | null = null;
let initialized = false;
let silentCheckInFlight = false;
let startupTimer: NodeJS.Timeout | null = null;
let startupCheckScheduled = false;
let onBeforeInstallQuit: (() => void) | undefined;
let isLegalAcceptedCheck: (() => boolean) | undefined;

/** Push the current state to the renderer (and keep it for late subscribers). */
function publish(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("gmb:update:state", state);
  }
}

function set(patch: Partial<UpdateState>): void {
  state = { ...state, ...patch };
  publish();
}

/** Update activity is invisible in the UI once a window closes, so log it. */
function log(msg: string): void {
  try {
    appendFileLog({ kind: "update", message: msg });
  } catch {
    /* logging must never break the updater */
  }
}

/** Single place that maps electron-updater errors to a readable message. */
function fail(e: unknown): void {
  const raw = e instanceof Error ? e.message : String(e);
  log(`error: ${raw}`);
  if (silentCheckInFlight) {
    silentCheckInFlight = false;
    set({ phase: "idle", message: undefined, percent: undefined });
    return;
  }
  const message = /app-update\.yml/.test(raw)
    ? "no-feed"
    : /net::|ENOTFOUND|ETIMEDOUT|ECONNREFUSED|getaddrinfo|404/i.test(raw)
      ? "offline"
      : raw;
  set({ phase: "error", message });
}

export function updateState(): UpdateState {
  return state;
}

/** Best-effort read of the packaged feed URL, for the log line only. */
function feedUrl(): string {
  try {
    const yml = fs.readFileSync(path.join(process.resourcesPath, "app-update.yml"), "utf8");
    const m = /^url:\s*(\S+)/m.exec(yml);
    return m ? m[1] : "unset";
  } catch {
    return "unreadable";
  }
}

/**
 * Wire electron-updater once, after the main window exists.
 *
 * Only packaged builds get here: an unpackaged app has no app-update.yml and
 * electron-updater would throw on every check.
 */
export function initUpdater(win: BrowserWindow, opts?: UpdaterOptions): void {
  mainWindow = win;
  onBeforeInstallQuit = opts?.onBeforeInstallQuit;
  isLegalAcceptedCheck = opts?.isLegalAccepted;
  if (!app.isPackaged) {
    state = { phase: "unsupported", currentVersion: app.getVersion() };
    return;
  }
  if (initialized) return;
  initialized = true;

  state = { phase: "idle", currentVersion: app.getVersion() };
  log(`ready: v${app.getVersion()} feed=${feedUrl()}`);

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.disableWebInstaller = true;
  // We run our own UI; electron-updater must never install silently.
  autoUpdater.allowPrerelease = false;

  autoUpdater.on("checking-for-update", () => {
    log(silentCheckInFlight ? "startup check" : "checking");
    if (!silentCheckInFlight) set({ phase: "checking" });
  });
  autoUpdater.on("update-available", (info) => {
    silentCheckInFlight = false;
    log(`available: ${info.version}`);
    set({
      phase: "available",
      version: info.version,
      notes: typeof info.releaseNotes === "string" ? info.releaseNotes : undefined,
      percent: 0,
    });
  });
  autoUpdater.on("update-not-available", () => {
    const wasSilent = silentCheckInFlight;
    silentCheckInFlight = false;
    log("up to date");
    set({ phase: wasSilent ? "idle" : "none", percent: undefined });
  });
  autoUpdater.on("download-progress", (p) => {
    set({ phase: "downloading", percent: Math.max(0, Math.min(100, Math.round(p.percent))) });
  });
  autoUpdater.on("update-downloaded", (info) => {
    log(`downloaded: ${info.version}`);
    set({ phase: "downloaded", version: info.version, percent: 100 });
  });
  autoUpdater.on("error", fail);

  // Only schedule the quiet startup version check after legal terms acceptance.
  if (opts?.allowStartupCheck) {
    scheduleStartupUpdateCheck();
  }
}

/** Schedule one quiet startup version check (only once per session, after legal consent). */
export function scheduleStartupUpdateCheck(): void {
  if (!app.isPackaged || !initialized || startupCheckScheduled) return;
  if (isLegalAcceptedCheck && !isLegalAcceptedCheck()) return;
  startupCheckScheduled = true;
  startupTimer = setTimeout(() => {
    startupTimer = null;
    if (state.phase !== "idle") return;
    if (isLegalAcceptedCheck && !isLegalAcceptedCheck()) return;
    silentCheckInFlight = true;
    autoUpdater.checkForUpdates().catch(fail);
  }, 4000);
  startupTimer.unref?.();
}

/** Only the main window may drive the updater (not the floating soundboard). */
function trusted(event: Electron.IpcMainInvokeEvent): boolean {
  const from = BrowserWindow.fromWebContents(event.sender);
  return !!from && !!mainWindow && from.id === mainWindow.id;
}

export function registerUpdaterIpc(): void {
  ipcMain.handle("gmb:update:state", () => state);

  ipcMain.handle("gmb:update:check", async (event) => {
    if (!trusted(event)) return state;
    if (isLegalAcceptedCheck && !isLegalAcceptedCheck()) return state;
    if (state.phase === "downloading" || state.phase === "downloaded") return state;
    if (!app.isPackaged) {
      set({ phase: "unsupported" });
      return state;
    }
    if (startupTimer) {
      clearTimeout(startupTimer);
      startupTimer = null;
    }
    silentCheckInFlight = false;
    try {
      log("check requested");
      set({ phase: "checking", message: undefined, percent: undefined });
      await autoUpdater.checkForUpdates();
    } catch (e) {
      fail(e);
    }
    // checkForUpdates resolves before the events fire; the renderer listens for
    // state pushes, so the returned snapshot is only a hint.
    return state;
  });

  ipcMain.handle("gmb:update:download", async (event) => {
    if (!trusted(event)) return state;
    if (isLegalAcceptedCheck && !isLegalAcceptedCheck()) return state;
    if (state.phase !== "available") return state;
    try {
      log("download requested");
      set({ phase: "downloading", percent: 0 });
      await autoUpdater.downloadUpdate();
    } catch (e) {
      fail(e);
    }
    return state;
  });

  ipcMain.handle("gmb:update:install", (event) => {
    if (!trusted(event)) return false;
    if (isLegalAcceptedCheck && !isLegalAcceptedCheck()) return false;
    if (state.phase !== "downloaded") return false;
    // Mark quitting + close auxiliary windows so minimizeToTray / floating
    // soundboard never block the NSIS installer from replacing the binary.
    setImmediate(() => {
      (app as any).isQuitting = true;
      try {
        onBeforeInstallQuit?.();
      } catch {
        /* best effort cleanup */
      }
      autoUpdater.quitAndInstall(false, true);
    });
    return true;
  });
}
