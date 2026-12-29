import {
  app,
  BrowserWindow,
  Tray,
  Menu,
  protocol,
  net,
  nativeImage,
  globalShortcut,
  screen,
  session,
  type MenuItemConstructorOptions,
} from "electron";
import path from "node:path";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { JsonStore } from "../store/JsonStore";
import { GsiServer } from "../gsi/GsiServer";
import { ProcessMonitor } from "../game/processMonitor";
import { LcuClient } from "../game/LcuClient";
import { ValorantWindowMonitor } from "../game/valorantMonitor";
import {
  listCaptureWindows,
  resolveSelectedCaptureSource,
  setCaptureSourceId,
} from "../game/captureSources";
import {
  boundsEqual,
  clampFloatingBounds,
  defaultFloatingBounds,
  parseFloatingConfig,
  type Rect,
} from "../game/floatingWindow";
import { registerIpcHandlers, appendFileLog, AUDIO_EXTENSIONS, VIDEO_EXTENSIONS } from "../ipc";
import { initUpdater, registerUpdaterIpc, scheduleStartupUpdateCheck } from "./updater";
import { MacroManager } from "../macro/MacroManager";
import { WinKeySender } from "../macro/keySender";
import { CURRENT_LEGAL_VERSION } from "../../core/src/legal/version";

const DEV_URL = process.env.GMB_DEV_URL || "http://localhost:5173";

/**
 * LOCKED = a packaged build handed to someone else.
 *
 * A packaged app must not expose the development surface: no DevTools, no
 * application menu (its "Toggle Developer Tools" item), no dev-server URL
 * override, no remote-debugging switch, no outbound network. Everything below
 * keys off this single flag so `npm run dev:app` keeps its full tooling.
 */
const LOCKED = app.isPackaged;
/** Dev-server mode is only honoured by an unpackaged build. */
const DEV_MODE = !LOCKED && process.env.GMB_DEV === "1";

// A debugging port/inspector would hand the renderer's whole IPC surface (store
// read/write, file dialogs) to anyone who can type a command line. Refuse to
// start rather than silently opening that door.
if (LOCKED) {
  const FORBIDDEN = [
    "--inspect",
    "--inspect-brk",
    "--inspect-port",
    "--remote-debugging-port",
    "--remote-debugging-pipe",
  ];
  const hit = process.argv.find((arg) =>
    FORBIDDEN.some((flag) => arg === flag || arg.startsWith(`${flag}=`)),
  );
  if (hit) {
    console.error(`Refusing to start with ${hit} in a packaged build.`);
    app.exit(0);
  }
}

// Single-instance: a second launch focuses the existing window instead of
// starting a duplicate GSI listener / audio engine (Phase 2 §11).
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;
/** Always-on-top manual soundboard window (lazily created, then hidden/shown). */
let floatingWindow: BrowserWindow | null = null;
/** Watchdog timer that keeps the floating window above fullscreen-windowed games. */
let floatingTopmostTimer: NodeJS.Timeout | null = null;
/** Remembered user bounds before a 4:3 resolution shrink clamped the window inward. */
let floatingDesktopBounds: Rect | null = null;
let floatingLastDisplayKey: string | null = null;
let floatingInternalMove = false;
let floatingDisplayListenersWired = false;
let tray: Tray | null = null;
let storeRef: JsonStore | null = null;

// Live OS-facing state reflected into the tray menu (§2/§7).
let reactPaused = false;
let gameRunning = false;
/** VALORANT presence drives the companion's safe mode (no overlay/hotkeys). */
let valorantDetected = false;
let valorantMonitor: ValorantWindowMonitor | null = null;
let macroManager: MacroManager | null = null;

function getWindow() {
  return mainWindow;
}

function storePath() {
  return path.join(app.getPath("userData"), "game-music-box.json");
}

function readSettings(store: JsonStore): Record<string, unknown> {
  try {
    return (store.get("settings", "main") as Record<string, unknown>) ?? {};
  } catch {
    return {};
  }
}

/** True only after the user has explicitly accepted the active legal terms version. */
function hasAcceptedCurrentLegal(store: JsonStore | null): boolean {
  if (!store) return false;
  return readSettings(store).legalAcceptedVersion === CURRENT_LEGAL_VERSION;
}

/** Show + focus the main window (restoring it from the tray / minimized). */
function showWindow(win: BrowserWindow): void {
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

/** Toggle visibility from a global shortcut (Ctrl+Shift+M). */
function toggleWindow(): void {
  const win = mainWindow;
  if (!win || win.isDestroyed()) return;
  if (win.isVisible() && !win.isMinimized()) {
    win.hide();
  } else {
    showWindow(win);
  }
}

function sendCommand(win: BrowserWindow | null, cmd: { kind: string; to?: string }): void {
  if (win && !win.isDestroyed()) win.webContents.send("gmb:command", cmd);
}

/** Window icon shipped beside the renderer bundle (public/icon.png -> dist/renderer). */
function appIcon(): string | undefined {
  const p = path.join(__dirname, "../../renderer/icon.png");
  return fs.existsSync(p) ? p : undefined;
}

function createWindow(store: JsonStore): BrowserWindow {
  const settings = readSettings(store);
  const launchMinimized = settings.launchMinimized === true;
  const win = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1080,
    minHeight: 680,
    show: !launchMinimized,
    title: "Game Music Box",
    icon: appIcon(),
    backgroundColor: "#0a0a0c",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      // Locked builds cannot open DevTools at all (F12 is swallowed below too).
      devTools: !LOCKED,
      // Lets the preload tell the renderer to hide developer-only UI.
      additionalArguments: LOCKED ? ["--gmb-locked"] : [],
    },
  });

  if (!launchMinimized) win.once("ready-to-show", () => win.show());

  if (DEV_MODE) {
    win.loadURL(process.env.GMB_DEV_URL || DEV_URL);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    // The `locked` flag reaches the renderer through the preload
    // (`--gmb-locked` in additionalArguments), never through the URL: a
    // `?query` makes Chromium's asar resolver treat index.html as missing
    // (ERR_FILE_NOT_FOUND, black window) and `#hash` belongs to HashRouter.
    win.loadFile(path.join(__dirname, "../../renderer/index.html"));
  }

  // Diagnostics: surface renderer console into the file log for debugging
  // audio routing (sink resolution / setSinkId) issues.
  win.webContents.on(
    "console-message",
    (_e: unknown, _level: unknown, message: unknown) => {
      appendFileLog({ ts: Date.now(), kind: "renderer", message: `[R] ${String(message)}` });
    },
  );

  win.on("close", (e) => {
    // Before legal terms are accepted, closing the window must actually quit
    // the app rather than silently hiding in the system tray.
    if (!hasAcceptedCurrentLegal(store)) {
      (app as any).isQuitting = true;
      app.quit();
      return;
    }
    // If minimize-to-tray is enabled, hide instead of quitting.
    const minimizeToTray = readSettings(store).minimizeToTray !== false;
    if (minimizeToTray && !(app as any).isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });

  return win;
}

function stopFloatingTopmostTimer(): void {
  if (floatingTopmostTimer) {
    clearInterval(floatingTopmostTimer);
    floatingTopmostTimer = null;
  }
}

/**
 * Re-assert the highest OS topmost tier ("screen-saver") without stealing focus.
 * Calling setAlwaysOnTop + moveTop keeps the soundboard above borderless /
 * fullscreen-windowed games and the Windows taskbar after Alt-Tab or mode switches.
 */
function enforceFloatingTopmost(win: BrowserWindow): void {
  if (win.isDestroyed() || !win.isVisible()) return;
  try {
    win.setAlwaysOnTop(true, "screen-saver", 1);
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.moveTop();
  } catch {
    /* window may be mid-close */
  }
}

/**
 * Keep the floating soundboard inside the active display bounds.
 * Essential for 4:3 CS2 (e.g. 1280x960 / 1440x1080 on a 2560x1440 monitor),
 * where switching resolution would otherwise push a right-docked window off-screen.
 */
function syncFloatingBounds(win: BrowserWindow, restoreIfExpanded = false): void {
  if (win.isDestroyed()) return;
  const cur = win.getBounds();
  const display = screen.getDisplayMatching(cur) ?? screen.getPrimaryDisplay();
  const target = display.bounds;
  const key = `${target.x},${target.y},${target.width}x${target.height}`;

  let candidate: Rect = cur;
  if (
    restoreIfExpanded &&
    floatingDesktopBounds &&
    floatingLastDisplayKey &&
    floatingLastDisplayKey !== key &&
    floatingDesktopBounds.x >= target.x &&
    floatingDesktopBounds.y >= target.y &&
    floatingDesktopBounds.x + floatingDesktopBounds.width <= target.x + target.width &&
    floatingDesktopBounds.y + floatingDesktopBounds.height <= target.y + target.height
  ) {
    candidate = floatingDesktopBounds;
  }

  const clamped = clampFloatingBounds(candidate, target);
  floatingLastDisplayKey = key;
  if (!boundsEqual(cur, clamped)) {
    floatingInternalMove = true;
    try {
      win.setBounds(clamped);
    } finally {
      floatingInternalMove = false;
    }
  }
}

function wireFloatingDisplayListeners(): void {
  if (floatingDisplayListenersWired) return;
  floatingDisplayListenersWired = true;
  const onDisplayChange = () => {
    const win = floatingWindow;
    if (!win || win.isDestroyed()) return;
    syncFloatingBounds(win, true);
    const cfg = parseFloatingConfig(storeRef ? readSettings(storeRef) : undefined);
    if (cfg.alwaysOnTop && win.isVisible()) {
      enforceFloatingTopmost(win);
    }
  };
  screen.on("display-metrics-changed", onDisplayChange);
  screen.on("display-added", onDisplayChange);
  screen.on("display-removed", onDisplayChange);
}

/** Apply persisted floating-window policy (topmost tier, non-focus, opacity, watchdog). */
function applyFloatingPolicy(win: BrowserWindow | null): void {
  stopFloatingTopmostTimer();
  if (!win || win.isDestroyed()) return;
  const cfg = parseFloatingConfig(storeRef ? readSettings(storeRef) : undefined);

  try {
    win.setOpacity(cfg.opacity);
    win.setFocusable(!cfg.noFocus);
  } catch {
    /* ignore transient platform errors */
  }

  if (cfg.alwaysOnTop) {
    win.setAlwaysOnTop(true, "screen-saver", 1);
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    if (win.isVisible()) {
      win.moveTop();
      floatingTopmostTimer = setInterval(() => {
        const current = floatingWindow;
        if (!current || current.isDestroyed() || !current.isVisible()) {
          stopFloatingTopmostTimer();
          return;
        }
        const liveCfg = parseFloatingConfig(storeRef ? readSettings(storeRef) : undefined);
        if (!liveCfg.alwaysOnTop) {
          stopFloatingTopmostTimer();
          return;
        }
        enforceFloatingTopmost(current);
      }, 800);
      floatingTopmostTimer.unref?.();
    }
  } else {
    win.setAlwaysOnTop(false);
  }
}

function notifyFloatingRefresh(): void {
  if (floatingWindow && !floatingWindow.isDestroyed()) {
    floatingWindow.webContents.send("gmb:soundboard:refresh");
  }
}

/**
 * Compact frameless soundboard that stays above the game. It renders the same
 * bundle at ?floating=1 (a light standalone UI, no second GameController) and
 * sends manual play commands back to the main window's audio engine.
 */
function createFloatingWindow(): BrowserWindow {
  if (floatingWindow && !floatingWindow.isDestroyed()) return floatingWindow;
  wireFloatingDisplayListeners();

  const cfg = parseFloatingConfig(storeRef ? readSettings(storeRef) : undefined);
  const display = screen.getPrimaryDisplay();
  const initial = floatingDesktopBounds
    ? clampFloatingBounds(floatingDesktopBounds, display.bounds)
    : defaultFloatingBounds(display.bounds);
  floatingLastDisplayKey = `${display.bounds.x},${display.bounds.y},${display.bounds.width}x${display.bounds.height}`;

  const win = new BrowserWindow({
    width: initial.width,
    height: initial.height,
    minWidth: 240,
    minHeight: 240,
    x: initial.x,
    y: initial.y,
    show: false,
    frame: false,
    resizable: true,
    fullscreenable: false,
    alwaysOnTop: cfg.alwaysOnTop,
    focusable: !cfg.noFocus,
    skipTaskbar: true,
    backgroundColor: "#15171c",
    title: "Soundboard",
    icon: appIcon(),
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      devTools: !LOCKED,
      additionalArguments: LOCKED ? ["--gmb-locked"] : [],
    },
  });

  if (cfg.alwaysOnTop) {
    win.setAlwaysOnTop(true, "screen-saver", 1);
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }
  win.setOpacity(cfg.opacity);

  if (DEV_MODE) {
    win.loadURL(`${process.env.GMB_DEV_URL || DEV_URL}?floating=1`);
  } else {
    // The floating window is the only one that needs a URL flag, and it never
    // mounts HashRouter, so a fragment is safe here.
    win.loadFile(path.join(__dirname, "../../renderer/index.html"), {
      hash: "floating=1",
    });
  }

  win.webContents.on(
    "console-message",
    (_e: unknown, _level: unknown, message: unknown) => {
      appendFileLog({ ts: Date.now(), kind: "renderer", message: `[S] ${String(message)}` });
    },
  );

  win.once("ready-to-show", () => {
    if (win.isDestroyed()) return;
    const liveCfg = parseFloatingConfig(storeRef ? readSettings(storeRef) : undefined);
    syncFloatingBounds(win);
    if (liveCfg.noFocus) {
      win.showInactive();
    } else {
      win.show();
      win.focus();
    }
    applyFloatingPolicy(win);
  });

  win.on("show", () => {
    syncFloatingBounds(win, true);
    applyFloatingPolicy(win);
    refreshTray();
  });
  win.on("hide", () => {
    stopFloatingTopmostTimer();
    refreshTray();
  });
  win.on("blur", () => {
    const liveCfg = parseFloatingConfig(storeRef ? readSettings(storeRef) : undefined);
    if (liveCfg.alwaysOnTop) enforceFloatingTopmost(win);
  });
  win.on("moved", () => {
    if (!floatingInternalMove && !win.isDestroyed()) {
      floatingDesktopBounds = win.getBounds();
    }
  });
  win.on("resized", () => {
    if (!floatingInternalMove && !win.isDestroyed()) {
      floatingDesktopBounds = win.getBounds();
    }
  });
  win.on("closed", () => {
    stopFloatingTopmostTimer();
    floatingWindow = null;
    refreshTray();
  });

  floatingWindow = win;
  return win;
}

function showFloatingWindow(): void {
  if (!hasAcceptedCurrentLegal(storeRef)) {
    log("Soundboard blocked until current legal terms are accepted.");
    return;
  }
  // Safe mode: never place our always-on-top window above VALORANT.
  if (valorantDetected) {
    log("Soundboard overlay is disabled while VALORANT is running (safe mode).");
    return;
  }
  const existed = !!floatingWindow && !floatingWindow.isDestroyed();
  const win = createFloatingWindow();
  if (!existed) return;

  const cfg = parseFloatingConfig(storeRef ? readSettings(storeRef) : undefined);
  if (win.isMinimized()) win.restore();
  syncFloatingBounds(win, true);
  if (cfg.noFocus) {
    win.showInactive();
  } else {
    win.show();
    win.focus();
  }
  applyFloatingPolicy(win);
  notifyFloatingRefresh();
}

function hideFloatingWindow(): void {
  if (floatingWindow && !floatingWindow.isDestroyed()) floatingWindow.hide();
}

function toggleFloatingWindow(): void {
  const win = floatingWindow;
  if (win && !win.isDestroyed() && win.isVisible()) win.hide();
  else showFloatingWindow();
}

function createTrayIcon() {
  const img = nativeImage.createFromDataURL(
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAUElEQVR42mNkwAL+g4HpGAsDA4MAiJ3yGNbU0uJAiInBTQcBEx9swjggkH9xnABkHL4ZKJxwsMSokBCyhtEVF0GyEwPLR/jFClgyMoI5QNEWABg5HBL78j3nAAAAAElFTkSuQmCC",
  );
  return img;
}

/** Rebuild the tray context menu from current live state + persisted boxes. */
function refreshTray(): void {
  const win = mainWindow;
  const store = storeRef;
  if (!win || !store || !tray) return;

  if (!hasAcceptedCurrentLegal(store)) {
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: "Open Game Music Box (Review Terms)", click: () => showWindow(win) },
        { type: "separator" },
        { label: "Quit", click: () => { (app as any).isQuitting = true; app.quit(); } },
      ]),
    );
    return;
  }

  let boxes: { id: string; name: string; enabled?: boolean }[] = [];
  try {
    boxes = (store.all("boxes") as { id: string; name: string; enabled?: boolean }[]) ?? [];
  } catch {
    boxes = [];
  }
  const enabledBoxes = boxes.filter((b) => b.enabled !== false);

  const template: MenuItemConstructorOptions[] = [
    { label: "Open Game Music Box", click: () => showWindow(win) },
    {
      label: "Soundboard",
      type: "checkbox",
      checked: !!floatingWindow && !floatingWindow.isDestroyed() && floatingWindow.isVisible(),
      click: () => toggleFloatingWindow(),
    },
    { type: "separator" },
    {
      label: reactPaused ? "Resume Reaction" : "Pause Reaction",
      click: () => sendCommand(win, { kind: "toggle-reaction" }),
    },
    {
      label: "Current Game",
      submenu: [
        {
          label: valorantDetected
            ? "VALORANT · Detected (safe mode)"
            : gameRunning
              ? "CS2 · Connected"
              : "CS2 · Not running",
          enabled: false,
        },
      ],
    },
    {
      label: "Music Box",
      submenu: enabledBoxes.length
        ? enabledBoxes.map((b) => ({
            label: b.name,
            click: () => {
              showWindow(win);
              sendCommand(win, { kind: "navigate", to: `/rules?box=${b.id}` });
            },
          }))
        : [{ label: "None enabled", enabled: false }],
    },
    { label: "Hotkey Macros", click: () => { showWindow(win); sendCommand(win, { kind: "navigate", to: "/macros" }); } },
    { label: "Settings", click: () => { showWindow(win); sendCommand(win, { kind: "navigate", to: "/settings" }); } },
    { type: "separator" },
    { label: "Quit", click: () => { (app as any).isQuitting = true; app.quit(); } },
  ];
  tray.setContextMenu(Menu.buildFromTemplate(template));
}

function createTray(win: BrowserWindow): Tray {
  tray = new Tray(createTrayIcon());
  tray.setToolTip("Game Music Box");
  refreshTray();
  tray.on("double-click", () => showWindow(win));
  return tray;
}

/** Startup-folder shortcut path for dev builds (no registry writes needed). */
function startupShortcutPath(): string {
  return path.join(
    app.getPath("appData"),
    "Microsoft",
    "Windows",
    "Start Menu",
    "Programs",
    "Startup",
    "Game Music Box.lnk",
  );
}

/** Create a Startup-folder shortcut pointing at the dev electron.exe + app path. */
function createStartupShortcut(): void {
  const target = process.execPath;
  const appPath = app.getAppPath();
  const lnk = startupShortcutPath();
  const q = (s: string) => s.replace(/'/g, "''");
  const script =
    `$ws = New-Object -ComObject WScript.Shell; ` +
    `$sc = $ws.CreateShortcut('${q(lnk)}'); ` +
    `$sc.TargetPath = '${q(target)}'; ` +
    `$sc.Arguments = '"${q(appPath)}"'; ` +
    `$sc.WorkingDirectory = '${q(appPath)}'; ` +
    `$sc.Save()`;
  execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", script], {
    stdio: "ignore",
  });
}

/** Apply the "Start with Windows" login item live from persisted settings. */
function applyLoginItem(store: JsonStore): void {
  if (!hasAcceptedCurrentLegal(store)) return;
  try {
    const on = readSettings(store).startWithWindows === true;
    if (app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: on, path: process.execPath });
    } else {
      // Dev builds run the bare electron.exe. setLoginItemSettings writes a
      // registry value without quoting, so any space in the path (e.g.
      // "TRAE SOLO CN") breaks boot-up — Windows splits the argument and
      // Electron falls back to its default "path-to-app" welcome screen.
      // A Startup-folder shortcut quotes arguments reliably and needs no
      // registry writes at all.
      const lnk = startupShortcutPath();
      if (on) {
        createStartupShortcut();
      } else {
        fs.rmSync(lnk, { force: true });
      }
    }
  } catch {
    /* login-item unavailable (e.g. portable env); non-fatal */
  }
}

/** Register global reaction/view hotkeys (opt-in via settings.shortcutsEnabled). */
function applyShortcuts(store: JsonStore): void {
  globalShortcut.unregisterAll();
  if (!hasAcceptedCurrentLegal(store)) {
    macroManager?.setLegalAccepted(false);
    return;
  }
  try {
    // Safe mode: unregister hotkeys while VALORANT is detected (5s window poll).
    if (valorantDetected) {
      macroManager?.setSafeMode(true);
      return;
    }
    if (readSettings(store).shortcutsEnabled !== false) {
      globalShortcut.register("CommandOrControl+Shift+M", () => toggleWindow());
      globalShortcut.register("CommandOrControl+Shift+P", () =>
        sendCommand(mainWindow, { kind: "toggle-reaction" }),
      );
      globalShortcut.register("CommandOrControl+Shift+B", () => toggleFloatingWindow());
    }
  } catch {
    /* hotkey registration may fail on locked sessions; non-fatal */
  }
  macroManager?.sync();
}

/**
 * Apply/remove VALORANT safe mode as the game window appears or disappears.
 *
 * Passive capture is already hands-off, but two features could still sit above
 * the game: global hotkeys and the always-on-top soundboard. Both are removed
 * while VALORANT is up, then restored afterwards.
 */
function applyValorantPresence(detected: boolean): void {
  if (detected === valorantDetected) return;
  valorantDetected = detected;
  macroManager?.setSafeMode(detected);
  if (detected) {
    globalShortcut.unregisterAll();
    hideFloatingWindow();
    log("VALORANT detected — safe mode: overlay and global hotkeys disabled.");
  } else {
    if (storeRef) applyShortcuts(storeRef);
    log("VALORANT closed — safe mode off, hotkeys restored.");
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("gmb:valorant-window", {
      detected,
      safeMode: detected,
    });
  }
  refreshTray();
}

function startValorantMonitor(): void {
  if (valorantMonitor || !hasAcceptedCurrentLegal(storeRef)) return;
  valorantMonitor = new ValorantWindowMonitor(
    (detected) => applyValorantPresence(detected),
    (err) => log(`VALORANT window monitor: ${err.message}`),
  );
  valorantMonitor.start(5000);
}

function stopValorantMonitor(): void {
  try { valorantMonitor?.stop(); } catch { /* noop */ }
  valorantMonitor = null;
}

// Mutable service refs created once in whenReady (Phase 3 background service).
let gsi: GsiServer | null = null;
let monitor: ProcessMonitor | null = null;
let lcu: LcuClient | null = null;
let monitoringStarted = false;
const ALLOWED_MEDIA_EXTS = new Set([
  ...AUDIO_EXTENSIONS,
  ...VIDEO_EXTENSIONS,
  "jpg",
  "jpeg",
  "png",
  "webp",
  "bmp",
  "gif",
]);
const authorizedMedia = new Set<string>();
function authorizeMedia(filePath: string): string | null {
  try {
    const real = fs.realpathSync(filePath);
    if (!fs.statSync(real).isFile()) return null;
    const ext = path.extname(real).slice(1).toLowerCase();
    if (!ALLOWED_MEDIA_EXTS.has(ext)) return null;
    authorizedMedia.add(real.toLocaleLowerCase());
    return real;
  } catch { return null; }
}
function resolveAuthorizedMedia(filePath: string): string | null {
  try {
    const real = fs.realpathSync(filePath);
    if (!fs.statSync(real).isFile()) return null;
    return authorizedMedia.has(real.toLocaleLowerCase()) ? real : null;
  } catch { return null; }
}
function hydrateAuthorizedMedia(store: JsonStore): void {
  try {
    const assets = (store.all("assets") as Array<{ filePath?: unknown; coverPath?: unknown }>) ?? [];
    for (const a of assets) {
      if (typeof a?.filePath === "string") authorizeMedia(a.filePath);
      if (typeof a?.coverPath === "string") authorizeMedia(a.coverPath);
    }
  } catch { /* ignore unreadable persisted assets */ }
}

function startMonitoring(): void {
  if (monitoringStarted || !storeRef) return;
  monitoringStarted = true;
  const port =
    Number(process.env.GMB_GSI_PORT ?? (storeRef.get("settings", "main") as any)?.gsiPort ?? 3001);
  const configuredSecret = (storeRef.get("settings", "main") as any)?.gsiSharedSecret;
  gsi = new GsiServer(port, {
    onPayload: (body: Record<string, unknown>) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("gmb:raw-payload", body);
      }
    },
    onFirstContact: () => log("GSI: first contact from CS2"),
    onError: (err: Error) => log(`GSI: ${err.message}`),
  }, typeof configuredSecret === "string" ? configuredSecret : undefined);
  gsi.start().catch((err: Error) => log(`GSI failed to start on ${port}: ${err.message}`));

  monitor = new ProcessMonitor(
    ["cs2.exe"],
    (running: boolean) => {
      gameRunning = running;
      refreshTray();
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("gmb:game-running", running);
    },
    (err: Error) => log(`ProcessMonitor: ${err.message}`),
  );
  monitor.start(5000);

  lcu = new LcuClient({
    onSnapshot: (snap) => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("gmb:lcu-payload", snap);
    },
    onRunningChange: (running) => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("gmb:lcu-running", running);
    },
    onError: (err: Error) => log(`LCU: ${err.message}`),
  });
  lcu.start(3000);
}

function stopMonitoring(): void {
  if (!monitoringStarted) return;
  monitoringStarted = false;
  try { monitor?.stop(); } catch { /* noop */ }
  try { gsi?.stop(); } catch { /* noop */ }
  try { lcu?.stop(); } catch { /* noop */ }
  monitor = null; gsi = null; lcu = null;
}

/** Honor the "Start monitoring games" setting live (settings save / launch). */
function applyMonitoring(store: JsonStore): void {
  const on = hasAcceptedCurrentLegal(store) && readSettings(store).startMonitoringGames !== false;
  if (on) startMonitoring();
  else stopMonitoring();
}

// Must be registered before app is ready.
protocol.registerSchemesAsPrivileged([
  {
    scheme: "appmedia",
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

app.setAppUserModelId("com.game.musicbox");

/**
 * Process-wide lockdown for packaged builds.
 *
 * - no application menu (removes Reload / Toggle Developer Tools)
 * - every window: DevTools shortcuts swallowed, navigation confined to the
 *   bundled renderer, webviews refused, popups denied
 * - renderer permissions: only the window-capture flow the app actually uses
 * - no outbound HTTP(S): the renderer has no business talking to the internet
 */
function hardenForDistribution(): void {
  if (!LOCKED) return;

  Menu.setApplicationMenu(null);

  session.defaultSession.setPermissionRequestHandler((wc, permission, callback) => {
    const local = wc.getURL().startsWith("file:");
    if (permission === "display-capture") return callback(local);
    // Chromium keeps audio-output labels blank until the page holds a capture
    // grant. The renderer briefly accesses audio devices to resolve the CABLE
    // sink and stops immediately; denying "media" here drops virtual-mic routing.
    callback(permission === "media" && local);
  });
  session.defaultSession.setPermissionCheckHandler(
    (wc, permission) => {
      const local = wc?.getURL().startsWith("file:") ?? false;
      return (permission === "display-capture" || permission === "media") && local;
    },
  );

  // Fonts, audio and code are all bundled. Block all renderer HTTP(S)/WS(S)
  // outbound traffic in packaged builds.
  session.defaultSession.webRequest.onBeforeRequest(
    { urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] },
    (_details, callback) => callback({ cancel: true }),
  );

  const entry = pathToFileURL(path.join(__dirname, "../../renderer/index.html")).toString();
  const isAppUrl = (url: string) => url.split("#")[0].split("?")[0] === entry;

  app.on("web-contents-created", (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("will-attach-webview", (event) => event.preventDefault());
    contents.on("will-navigate", (event, url) => {
      if (!isAppUrl(url)) event.preventDefault();
    });
    contents.on("will-redirect", (event, url) => {
      if (!isAppUrl(url)) event.preventDefault();
    });
    contents.on("before-input-event", (event, input) => {
      const key = (input.key || "").toLowerCase();
      const mod = input.control || input.meta;
      const devtoolsChord = mod && input.shift && (key === "i" || key === "j" || key === "c");
      const blocked =
        key === "f12" || key === "f5" || devtoolsChord || (mod && (key === "u" || key === "r"));
      if (blocked) event.preventDefault();
    });
    contents.on("devtools-opened", () => contents.closeDevTools());
  });
}

app.whenReady().then(async () => {
  hardenForDistribution();

  protocol.handle("appmedia", async (req) => {
    try {
      const url = new URL(req.url);
      if (url.host !== "local" || (req.method !== "GET" && req.method !== "HEAD")) return new Response("forbidden", { status: 403 });
      const filePath = decodeURIComponent(url.pathname.replace(/^\//, ""));
      const real = fs.realpathSync(filePath);
      if (!authorizedMedia.has(real.toLocaleLowerCase())) return new Response("forbidden", { status: 403 });
      const origin = req.headers.get("origin");
      // Only a window loaded from the Vite dev server has an http origin; the
      // packaged/dev-app window is loaded from file:// and sends "null".
      const allowedOrigin =
        DEV_MODE ? new URL(process.env.GMB_DEV_URL || DEV_URL).origin : "null";
      // XHR/media requests from a file:// page may omit Origin entirely; the
      // authorizedMedia whitelist already gates which files can be served.
      if (origin && origin !== allowedOrigin) return new Response("forbidden", { status: 403 });
      const res = await net.fetch(pathToFileURL(real).toString());
      const headers = new Headers(res.headers);
      if (origin) {
        headers.set("Access-Control-Allow-Origin", allowedOrigin);
        headers.set("Vary", "Origin");
      }
      headers.set("X-Content-Type-Options", "nosniff");
      return new Response(res.body, { status: res.status, headers });
    } catch {
      return new Response("bad request", { status: 400 });
    }
  });

  const store = new JsonStore({ filePath: storePath(), logger: log });
  storeRef = store;
  hydrateAuthorizedMedia(store);
  const initialLegalAccepted = hasAcceptedCurrentLegal(store);

  // Phase 2: keep the process alive in the system tray (background-resident).
  app.on("window-all-closed", () => {});

  // A second launch focuses the running instance (single-instance §11).
  app.on("second-instance", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      showWindow(mainWindow);
    }
  });

  applyLoginItem(store);

  // Window capture is restricted to the exact source the user picked in the
  // calibration UI. Nothing else can be captured by the renderer.
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const source = await resolveSelectedCaptureSource();
      if (source) {
        callback({ video: source });
        return;
      }
    } catch (e) {
      log(`Display capture: ${(e as Error).message}`);
    }
    callback({});
  });

  mainWindow = createWindow(store);
  createTray(mainWindow);
  initUpdater(mainWindow, {
    allowStartupCheck: initialLegalAccepted,
    isLegalAccepted: () => hasAcceptedCurrentLegal(storeRef),
    onBeforeInstallQuit: () => {
      stopFloatingTopmostTimer();
      if (floatingWindow && !floatingWindow.isDestroyed()) {
        floatingWindow.destroy();
        floatingWindow = null;
      }
    },
  });
  registerUpdaterIpc();

  const winKeySender = new WinKeySender(log);
  macroManager = new MacroManager({
    store,
    legalAccepted: initialLegalAccepted,
    // On Windows use WH_KEYBOARD_LL via WinKeySender so in-game triggers fire
    // reliably even while holding Shift to walk or in fullscreen DirectX games.
    shortcutApi: process.platform === "win32" ? winKeySender : globalShortcut,
    sender: winKeySender,
    onStatus: (status) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("gmb:macro-status", status);
      }
    },
    onTriggered: (info) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("gmb:macro-triggered", info);
      }
    },
    log,
  });

  const wireFocusToMacros = (win: BrowserWindow) => {
    win.on("focus", () => macroManager?.setMainWindowFocused(true));
    win.on("blur", () => macroManager?.setMainWindowFocused(false));
    win.on("hide", () => macroManager?.setMainWindowFocused(false));
    win.on("minimize", () => macroManager?.setMainWindowFocused(false));
    macroManager?.setMainWindowFocused(win.isFocused());
  };
  wireFocusToMacros(mainWindow);

  registerIpcHandlers({
    store,
    getWindow,
    getAuxWindow: () => floatingWindow,
    openFloating: () => showFloatingWindow(),
    closeFloating: () => hideFloatingWindow(),
    authorizeMedia,
    resolveAuthorizedMedia,
    isLegalAccepted: () => hasAcceptedCurrentLegal(storeRef),
    quitApp: () => {
      (app as any).isQuitting = true;
      app.quit();
    },
    // Re-apply OS-facing behavior whenever settings change (login item,
    // hotkeys, monitoring, legal acceptance). No Defender/SAC/security-policy
    // writes happen here.
    onSettingsChanged: () => {
      const accepted = hasAcceptedCurrentLegal(storeRef!);
      macroManager?.setLegalAccepted(accepted);
      if (accepted) {
        scheduleStartupUpdateCheck();
        applyLoginItem(storeRef!);
        startValorantMonitor();
      } else {
        hideFloatingWindow();
        stopValorantMonitor();
      }
      applyShortcuts(storeRef!);
      applyFloatingPolicy(floatingWindow);
      notifyFloatingRefresh();
      if (monitoringStarted) stopMonitoring();
      applyMonitoring(storeRef!);
      refreshTray();
    },
    onAssetsChanged: () => notifyFloatingRefresh(),
    setReactPaused: (paused: boolean) => {
      reactPaused = paused;
      refreshTray();
    },
    listCaptureWindows: () => listCaptureWindows(),
    selectCaptureSource: (id: string) => setCaptureSourceId(id),
    getValorantStatus: () => ({
      detected: valorantDetected,
      safeMode: valorantDetected,
    }),
    onMacrosChanged: () => macroManager?.sync(),
    getMacroStatus: () =>
      macroManager?.getStatus() ?? {
        enabled: true,
        active: false,
        pauseReason: "disabled",
        registeredTriggers: [],
        failedMacroIds: [],
      },
    setMacroRecordingSuspended: (suspended: boolean) =>
      macroManager?.setRecordingSuspended(suspended),
    testMacro: (input) =>
      macroManager
        ? macroManager.testMacro(input)
        : Promise.resolve({ ok: false, error: "Macro engine unavailable" }),
  });

  applyShortcuts(store);
  applyMonitoring(store);
  startValorantMonitor();

  app.on("activate", () => {
    if (storeRef && BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow(storeRef);
      wireFocusToMacros(mainWindow);
    } else if (mainWindow && !mainWindow.isDestroyed()) showWindow(mainWindow);
  });
});

app.on("before-quit", () => {
  (app as any).isQuitting = true;
  stopFloatingTopmostTimer();
  if (floatingWindow && !floatingWindow.isDestroyed()) {
    floatingWindow.destroy();
    floatingWindow = null;
  }
  stopMonitoring();
  try { valorantMonitor?.stop(); } catch { /* noop */ }
  valorantMonitor = null;
  try { macroManager?.dispose(); } catch { /* noop */ }
  macroManager = null;
  globalShortcut.unregisterAll();
});

function log(msg: string) {
  appendFileLog({ ts: Date.now(), kind: "native", message: msg });
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("gmb:log", { ts: Date.now(), msg });
  }
  console.log(msg);
}

export { log, getWindow };
