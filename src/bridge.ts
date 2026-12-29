import type { Macro, MacroRuntimeStatus } from "@core/macros/Macro";

/**
 * Typed bridge to the Electron main process.
 * When running under plain Vite (no Electron), falls back to an in-memory mock
 * so the UI can be developed/rendered in a normal browser.
 */

export interface MediaFile {
  path: string;
  name: string;
  size: number;
}

/** Outcome of writing CS2's `gamestate_integration_gmb.cfg`. */
export type Cs2InstallResult =
  | { ok: true; path: string; cfgDir: string }
  | {
      ok: false;
      reason: "notFound" | "denied" | "error";
      message?: string;
      searched: string[];
    };

/** A single persistently-written runtime log line. */
export interface LogLine {
  ts?: number;
  kind?: string;
  message?: string;
}

/** A capturable window offered by the main process (title + small preview). */
export interface CaptureWindow {
  id: string;
  name: string;
  thumbnail: string;
}

export interface ValorantWindowStatus {
  detected: boolean;
  /** Global hotkeys + the floating overlay are disabled while the game runs. */
  safeMode: boolean;
}

/** Auto-updater snapshot mirrored from electron/main/updater.ts. */
export interface UpdateState {
  phase:
    | "unsupported"
    | "idle"
    | "checking"
    | "available"
    | "none"
    | "downloading"
    | "downloaded"
    | "error";
  currentVersion: string;
  version?: string;
  notes?: string;
  percent?: number;
  message?: string;
}

export interface GmBridge {
  /** Packaged build handed to someone else — hide developer-only UI. */
  locked?: boolean;
  version: () => Promise<string>;
  dataDir: () => Promise<string>;
  storeAll: (c: string) => Promise<unknown[]>;
  storeGet: (c: string, id: string) => Promise<unknown>;
  storePut: (c: string, doc: Record<string, unknown>) => Promise<unknown>;
  storeRemove: (c: string, id: string) => Promise<void>;
  storeClear: (c: string) => Promise<void>;
  settingsGet: () => Promise<Record<string, unknown>>;
  settingsSave: (s: Record<string, unknown>) => Promise<Record<string, unknown>>;
  onSettingsChanged?: (cb: (patch: Record<string, unknown>) => void) => () => void;
  openAudioFiles: () => Promise<MediaFile[]>;
  pickDirectory: () => Promise<string | null>;
  /** Pick a video file whose audio track is then extracted into a music asset. */
  openVideoFiles: () => Promise<MediaFile[]>;
  /** Persist an editor-extracted WAV bytes to a writable userData path; returns its abs path. */
  saveExtractedAudio: (fileName: string, bytes: ArrayBuffer | Uint8Array) => Promise<string>;
  /** Pick a single local image (cover art) and return its absolute path. */
  pickImage: () => Promise<string | null>;
  scanDirectory: (dir: string) => Promise<MediaFile[]>;
  /** Write CS2's GSI cfg into the auto-discovered game folder (main picks it). */
  installCs2Config: () => Promise<Cs2InstallResult>;
  /** Open a folder picker so the user can point to CS2/Steam manually. */
  installCs2ConfigManual?: () => Promise<Cs2InstallResult | null>;
  readAudioMeta: (p: string) => Promise<{ duration?: number; bytes?: number }>;
  toMediaUrl: (absPath: string) => Promise<string>;
  exportJson: (defaultName: string, content: string) => Promise<boolean>;
  importJson: () => Promise<{ name: string; content: string } | null>;
  minimize: () => Promise<void>;
  close: () => Promise<void>;
  quitApp?: () => Promise<void>;
  /** Show / hide the always-on-top manual soundboard window. */
  openFloating: () => Promise<void>;
  closeFloating: () => Promise<void>;
  /** Manual soundboard: play one library asset now, or stop everything. */
  manualPlay: (assetId: string) => Promise<boolean>;
  manualStop: () => Promise<void>;
  /** Main-window listeners for soundboard commands (return an unsubscribe). */
  onManualPlay: (cb: (assetId: string) => void) => () => void;
  onManualStop: (cb: () => void) => () => void;
  /** Floating-window listener notified whenever assets or overlay settings change. */
  onSoundboardRefresh?: (cb: () => void) => () => void;
  /** Commands pushed from the main process (tray / global shortcuts). */
  onCommand: (cb: (cmd: { kind: string; to?: string }) => void) => void;
  /** Report the live reaction-paused state so the tray menu label stays accurate. */
  sendReactionPaused: (paused: boolean) => Promise<void>;
  appendLog: (entry: LogLine) => Promise<void>;
  onRawPayload: (cb: (payload: Record<string, unknown>) => void) => void;
  onGameRunning: (cb: (running: boolean) => void) => void;
  /** League LCU snapshot ticks pushed from the main process (§3 LoL adapter transport). */
  onLcuPayload: (cb: (snap: Record<string, unknown>) => void) => void;
  /** League client process presence (drives the Games page connection indicator). */
  onLcuRunning: (cb: (running: boolean) => void) => void;
  /** Capturable windows for VALORANT setup (main-process desktopCapturer). */
  listCaptureWindows: () => Promise<CaptureWindow[]>;
  /** Pick which window a subsequent getDisplayMedia call is allowed to capture. */
  selectCaptureSource: (id: string) => Promise<void>;
  /** Current VALORANT window detection + safe-mode state. */
  valorantStatus: () => Promise<ValorantWindowStatus>;
  /** VALORANT window detection changes pushed from the main process. */
  onValorantWindow: (cb: (status: ValorantWindowStatus) => void) => () => void;
  onLog: (cb: (entry: { ts: number; msg: string }) => void) => void;
  /** Grant a transient user activation so setSinkId can switch output to the virtual mic. */
  grantUserActivation: () => Promise<boolean>;
  /** Current auto-update state (dev build always reports "unsupported"). */
  updateState: () => Promise<UpdateState>;
  /** Ask the feed whether a newer version exists. Never downloads on its own. */
  checkUpdate: () => Promise<UpdateState>;
  /** Start downloading the offered installer. */
  downloadUpdate: () => Promise<UpdateState>;
  /** Run the downloaded installer and restart. Returns false if not ready. */
  installUpdate: () => Promise<boolean>;
  /** Subscribe to updater state pushes; returns an unsubscribe. */
  onUpdateState: (cb: (s: UpdateState) => void) => () => void;
  /** Current runtime status of the Hotkey Macro engine. */
  macroStatus: () => Promise<MacroRuntimeStatus>;
  /** Pause/resume macro hotkeys while the user is capturing a key in the UI. */
  macroSetSuspended: (suspended: boolean) => Promise<MacroRuntimeStatus | null>;
  /** Execute a macro or unsaved draft on demand (optional countdown delayMs). */
  macroTest: (input: {
    macroId?: string;
    draft?: Pick<Macro, "name" | "trigger" | "steps" | "stepDelayMs" | "defaultTextMode">;
    delayMs?: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  /** Subscribe to live macro status updates from main process. */
  onMacroStatus: (cb: (status: MacroRuntimeStatus) => void) => () => void;
  /** Subscribe to notifications whenever a hotkey macro fires. */
  onMacroTriggered: (cb: (info: { macroId: string; name: string; ts: number }) => void) => () => void;
}

declare global {
  interface Window {
    gmb?: GmBridge;
  }
}

function memoryStore(): Pick<GmBridge, "storeAll" | "storeGet" | "storePut" | "storeRemove" | "storeClear"> {
  const data = new Map<string, Record<string, unknown>>();
  return {
    storeAll: async (c) => [...Object.values((data.get(c) ?? {}) as Record<string, unknown>)] as unknown[],
    storeGet: async (c, id) => (data.get(c) as any)?.[id],
    storePut: async (c, doc) => {
      const col = data.get(c) ?? {};
      col[doc.id as string] = doc;
      data.set(c, col);
      return doc;
    },
    storeRemove: async (c, id) => {
      const col = data.get(c) ?? {};
      delete col[id];
    },
    storeClear: async (c) => {
      data.set(c, {});
    },
  };
}

function createMock(): GmBridge {
  const mem = memoryStore();
  let settings: Record<string, unknown> = {};
  return {
    locked: false,
    version: async () => "0.1.0 (browser)",
    dataDir: async () => "mock://data",
    ...mem,
    settingsGet: async () => settings,
    settingsSave: async (s) => {
      settings = { ...settings, ...s };
      return settings;
    },
    onSettingsChanged: () => () => void 0,
    openAudioFiles: async () => [],
    pickDirectory: async () => null,
    openVideoFiles: async () => [],
    saveExtractedAudio: async (fileName) => `mock://audio/${fileName}`,
    pickImage: async () => null,
    scanDirectory: async () => [],
    installCs2Config: async () => ({
      ok: false,
      reason: "notFound",
      searched: [],
    }),
    installCs2ConfigManual: async () => null,
    readAudioMeta: async () => ({ duration: undefined }),
    toMediaUrl: async (p) => p,
    exportJson: async () => true,
    importJson: async () => null,
    minimize: async () => void 0,
    close: async () => void 0,
    quitApp: async () => void 0,
    openFloating: async () => void 0,
    closeFloating: async () => void 0,
    manualPlay: async () => false,
    manualStop: async () => void 0,
    onManualPlay: () => () => void 0,
    onManualStop: () => () => void 0,
    onSoundboardRefresh: () => () => void 0,
    onCommand: () => void 0,
    sendReactionPaused: async () => void 0,
    appendLog: async () => void 0,
    onRawPayload: () => void 0,
    onGameRunning: () => void 0,
    onLcuPayload: () => void 0,
    onLcuRunning: () => void 0,
    listCaptureWindows: async () => [],
    selectCaptureSource: async () => void 0,
    valorantStatus: async () => ({ detected: false, safeMode: false }),
    onValorantWindow: () => () => void 0,
    onLog: () => void 0,
    grantUserActivation: async () => true,
    updateState: async () => ({ phase: "unsupported", currentVersion: "0.1.0 (browser)" }),
    checkUpdate: async () => ({ phase: "unsupported", currentVersion: "0.1.0 (browser)" }),
    downloadUpdate: async () => ({ phase: "unsupported", currentVersion: "0.1.0 (browser)" }),
    installUpdate: async () => false,
    onUpdateState: () => () => void 0,
    macroStatus: async () => ({
      enabled: false,
      active: false,
      pauseReason: "disabled",
      registeredTriggers: [],
      failedMacroIds: [],
    }),
    macroSetSuspended: async () => null,
    macroTest: async () => ({ ok: true }),
    onMacroStatus: () => () => void 0,
    onMacroTriggered: () => () => void 0,
  };
}

export const bridge: GmBridge =
  typeof window !== "undefined" && window.gmb
    ? window.gmb
    : createMock();

/**
 * True when this page was opened by a locked (handed-out) build.
 *
 * The main process passes `--gmb-locked` via `webPreferences.additionalArguments`
 * (which lands in the sandboxed preload's `process.argv`) only when the app is
 * packaged, so developer-only UI disappears without the page being able to opt
 * back in. A URL flag cannot be used here: `?query` breaks the asar file
 * resolver and `#hash` is owned by HashRouter.
 */
export const isLockedBuild =
  typeof window !== "undefined" && window.gmb?.locked === true;

/** True when running inside real Electron (has IPC). */
export const isElectron = !!(
  typeof window !== "undefined" && window.gmb
);