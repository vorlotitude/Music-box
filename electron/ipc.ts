import { ipcMain, dialog, BrowserWindow, app } from "electron";
import fs from "node:fs";
import path from "node:path";
import { JsonStore, CollectionName } from "./store/JsonStore";
import { probeDuration } from "./media/meta";
import { installCs2Config, installCs2ConfigToDir } from "./cs2/cfgInstaller";
import type { Macro, MacroRuntimeStatus } from "../core/src/macros/Macro";

export const AUDIO_EXTENSIONS = ["mp3", "wav", "flac", "ogg", "m4a", "aac", "wma"];

export const VIDEO_EXTENSIONS = [
  "mp4", "m4v", "mkv", "mov", "webm", "avi", "flv", "wmv",
  "mpg", "mpeg", "ts", "3gp", "ogv",
];

export interface IpcDeps {
  store: JsonStore;
  getWindow: () => BrowserWindow | null;
  /** Secondary window (floating soundboard) whose IPC calls are equally trusted. */
  getAuxWindow?: () => BrowserWindow | null;
  /** Show / hide the floating soundboard window. */
  openFloating?: () => void;
  closeFloating?: () => void;
  authorizeMedia: (filePath: string) => string | null;
  /** Verify a path was previously authorized by a user dialog / persisted asset. */
  resolveAuthorizedMedia?: (filePath: string) => string | null;
  /** Gate background/high-risk IPC actions until the user accepts current legal terms. */
  isLegalAccepted?: () => boolean;
  /** Exit the application immediately (used by "Decline & Exit" on the legal gate). */
  quitApp?: () => void;
  /** Called after any settings change so main can re-apply OS-facing behavior. */
  onSettingsChanged?: () => void;
  /** Called whenever the audio assets collection mutates so auxiliary windows refresh. */
  onAssetsChanged?: () => void;
  /** Reflect the live tray "Pause Reaction" label from the renderer's state. */
  setReactPaused?: (paused: boolean) => void;
  /** List capturable windows for the VALORANT calibration picker. */
  listCaptureWindows?: () => Promise<{ id: string; name: string; thumbnail: string }[]>;
  /** Select the only window a subsequent getDisplayMedia call may capture. */
  selectCaptureSource?: (id: string) => void;
  /** Current VALORANT window detection / safe-mode state. */
  getValorantStatus?: () => { detected: boolean; safeMode: boolean };
  /** Called whenever the macros collection mutates so global hotkeys re-sync. */
  onMacrosChanged?: () => void;
  /** Current hotkey macro runtime status. */
  getMacroStatus?: () => MacroRuntimeStatus;
  /** Temporarily pause/resume macro triggers (e.g. while recording a hotkey). */
  setMacroRecordingSuspended?: (suspended: boolean) => void;
  /** Trigger a macro or unsaved draft on demand (with optional countdown delay). */
  testMacro?: (input: {
    macroId?: string;
    draft?: Pick<Macro, "name" | "trigger" | "steps" | "stepDelayMs" | "defaultTextMode">;
    delayMs?: number;
  }) => Promise<{ ok: boolean; error?: string }>;
}

export function registerIpcHandlers(deps: IpcDeps): void {
  const { store, getWindow } = deps;
  const trusted = (event: Electron.IpcMainInvokeEvent): boolean => {
    const fromWindow = (win: BrowserWindow | null): boolean => {
      if (!win || win.isDestroyed()) return false;
      if (event.sender !== win.webContents) return false;
      return event.senderFrame === win.webContents.mainFrame;
    };
    if (!fromWindow(getWindow()) && !fromWindow(deps.getAuxWindow?.() ?? null)) return false;
    const frame = event.senderFrame;
    if (!frame) return false;
    try {
      const u = new URL(frame.url);
      return u.protocol === "file:" || (process.env.GMB_DEV === "1" && u.origin === new URL(process.env.GMB_DEV_URL || "http://localhost:5173").origin);
    } catch { return false; }
  };
  const handle = (channel: string, listener: (event: Electron.IpcMainInvokeEvent, ...args: any[]) => any) =>
    ipcMain.handle(channel, (event, ...args) => {
      if (!trusted(event)) throw new Error("Untrusted IPC sender");
      return listener(event, ...args);
    });
  const legalOk = () => (deps.isLegalAccepted ? deps.isLegalAccepted() : true);
  const authorizedDirs = new Set<string>();
  const isInsideAuthorizedDir = (dir: string): boolean => {
    try {
      const target = fs.realpathSync(dir).toLocaleLowerCase();
      for (const allowed of authorizedDirs) {
        if (target === allowed || target.startsWith(allowed + path.sep)) return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Reflect the renderer's live reaction-paused state into the tray menu.
  handle("gmb:reaction:set", (_e, paused: boolean) => {
    deps.setReactPaused?.(paused === true);
  });

  // Grant a transient user activation so HTMLMediaElement.setSinkId can actually
  // switch output to the virtual CABLE mic. Chromium requires a user gesture to
  // select a non-default output device; the reaction autoplays with no gesture,
  // so we synthesize a benign keystroke here (no app hotkey is a bare "X").
  handle("gmb:grant-activation", () => {
    const win = getWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.sendInputEvent({ type: "keyDown", keyCode: "X" });
      win.webContents.sendInputEvent({ type: "keyUp", keyCode: "X" });
    }
    return true;
  });

  handle("gmb:version", () => {
    try {
      return app.getVersion() || process.env.npm_package_version || "0.2.0";
    } catch {
      return process.env.npm_package_version ?? "0.2.0";
    }
  });

  // ---- Passive VALORANT capture ----
  handle("gmb:capture:list-windows", () => {
    if (!legalOk()) return [];
    return deps.listCaptureWindows?.() ?? [];
  });
  handle("gmb:capture:select", (_e, id: unknown) => {
    if (!legalOk()) throw new Error("Legal terms must be accepted first");
    if (typeof id !== "string" || id.length > 512) throw new Error("Invalid capture source id");
    deps.selectCaptureSource?.(id);
  });
  handle(
    "gmb:valorant:status",
    () => deps.getValorantStatus?.() ?? { detected: false, safeMode: false },
  );

  handle("gmb:data-dir", () => path.dirname(store.getPath()));

  // ---- Runtime log (persisted to a dated file under userData/logs) ----
  handle("gmb:log:append", (_e, entry: { ts?: number; kind?: string; message?: string }) => {
    appendFileLog(entry);
  });

  // ---- Store ----
  handle("gmb:store:all", (_e, c: CollectionName) => store.all(c));
  handle("gmb:store:get", (_e, c: CollectionName, id: string) => store.get(c, id));
  handle("gmb:store:put", (_e, c: CollectionName, doc: { id?: string }) => {
    const id = doc?.id;
    if (!id) throw new Error("store:put requires a doc.id");
    store.put(c, id, doc);
    if (c === "macros") deps.onMacrosChanged?.();
    if (c === "assets") deps.onAssetsChanged?.();
    return store.get(c, id);
  });
  handle("gmb:store:remove", (_e, c: CollectionName, id: string) => {
    store.remove(c, id);
    if (c === "macros") deps.onMacrosChanged?.();
    if (c === "assets") deps.onAssetsChanged?.();
  });
  handle("gmb:store:clear", (_e, c: CollectionName) => {
    store.clear(c);
    if (c === "macros") deps.onMacrosChanged?.();
    if (c === "assets") deps.onAssetsChanged?.();
  });

  // ---- Hotkey Macros ----
  handle(
    "gmb:macro:status",
    () =>
      deps.getMacroStatus?.() ?? {
        enabled: true,
        active: false,
        pauseReason: "disabled",
        registeredTriggers: [],
        failedMacroIds: [],
      },
  );
  handle("gmb:macro:suspend", (_e, suspended: boolean) => {
    deps.setMacroRecordingSuspended?.(suspended === true);
    return deps.getMacroStatus?.() ?? null;
  });
  handle(
    "gmb:macro:test",
    (
      _e,
      input: {
        macroId?: string;
        draft?: Pick<Macro, "name" | "trigger" | "steps" | "stepDelayMs" | "defaultTextMode">;
        delayMs?: number;
      },
    ) => {
      if (!legalOk()) return { ok: false, error: "Legal terms must be accepted first" };
      if (!deps.testMacro) return { ok: false, error: "Macro engine unavailable" };
      return deps.testMacro(input ?? {});
    },
  );

  // ---- Settings ----
  handle("gmb:settings:get", () => store.get("settings", "main") ?? {});
  handle("gmb:settings:save", (_e, s: Record<string, unknown>) => {
    store.put("settings", "main", { ...(store.get("settings", "main") ?? {}), ...s });
    const win = getWindow();
    win?.webContents.send("gmb:settings-changed", s);
    deps.onSettingsChanged?.();
    return store.get("settings", "main");
  });

  // ---- Dialogs ----
  handle("gmb:dialog:open-audio", async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: "Import audio",
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "Audio", extensions: AUDIO_EXTENSIONS }],
    });
    if (res.canceled) return [];
    return res.filePaths.flatMap((selectedPath) => {
      const authorizedPath = deps.authorizeMedia(selectedPath);
      if (!authorizedPath) return [];
      const p = authorizedPath;
      const stat = fs.statSync(p);
      return { path: p, name: path.basename(p), size: stat.size };
    });
  });

  handle("gmb:dialog:pick-directory", async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: "Import audio folder",
      properties: ["openDirectory"],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    try {
      authorizedDirs.add(fs.realpathSync(res.filePaths[0]).toLocaleLowerCase());
    } catch { /* ignore */ }
    return res.filePaths[0];
  });

  // Pick a video whose audio track should be extracted into a music asset.
  handle("gmb:dialog:open-video", async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: "Import video (extract audio)",
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "Video", extensions: VIDEO_EXTENSIONS }],
    });
    if (res.canceled) return [];
    return res.filePaths.flatMap((selectedPath) => {
      const authorizedPath = deps.authorizeMedia(selectedPath);
      if (!authorizedPath) return [];
      const p = authorizedPath;
      const stat = fs.statSync(p);
      return { path: p, name: path.basename(p), size: stat.size };
    });
  });

  // Persist an editor-extracted WAV (from a video) into userData/audio so the
  // asset does not depend on the source video file. fileName is sanitized to a
  // bare basename to prevent path traversal.
  handle("gmb:audio:save-extracted", async (_e, fileName: string, bytes: ArrayBuffer | Uint8Array) => {
    const buf = Buffer.from(bytes as ArrayBuffer);
    if (buf.byteLength === 0 || buf.byteLength > 100 * 1024 * 1024) {
      throw new Error("Extracted audio exceeds allowed size limit (100 MB)");
    }
    const safeBase = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, "_");
    const safe = safeBase.toLowerCase().endsWith(".wav") ? safeBase : `${safeBase}.wav`;
    const dir = path.join(path.dirname(store.getPath()), "audio");
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, safe);
    fs.writeFileSync(out, buf);
    return deps.authorizeMedia(out) ?? out;
  });

  // Pick a local image used as an audio asset's cover (§5 "set cover").
  handle("gmb:dialog:pick-image", async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: "Select cover image",
      properties: ["openFile"],
      filters: [{ name: "Images", extensions: ["jpg", "jpeg", "png", "webp", "bmp", "gif"] }],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    return deps.authorizeMedia(res.filePaths[0]);
  });

  handle("gmb:dir:scan-audio", async (_e, dir: string) => {
    if (typeof dir !== "string" || !isInsideAuthorizedDir(dir)) return [];
    return scanAudioDir(dir, 0).flatMap((f) => {
      const p = deps.authorizeMedia(f.path);
      return p ? [{ ...f, path: p }] : [];
    });
  });

  /**
   * Write CS2's GSI cfg into the discovered Steam library. The port comes from
   * the live settings so the file always matches the running GSI server; the
   * renderer never supplies a path, so this cannot be used to write elsewhere.
   */
  handle("gmb:cs2:install-config", () => {
    if (!legalOk()) {
      return { ok: false, reason: "denied", message: "Legal terms must be accepted first", searched: [] };
    }
    const settings = (store.get("settings", "main") ?? {}) as {
      gsiPort?: number;
      gsiSharedSecret?: string;
    };
    const port = Number(settings.gsiPort);
    return installCs2Config({
      port: Number.isFinite(port) && port > 0 ? port : 3001,
      secret: typeof settings.gsiSharedSecret === "string" ? settings.gsiSharedSecret : "",
    });
  });

  /** Manual fallback: let the user pick their CS2 / Steam / cfg directory. */
  handle("gmb:cs2:install-config-pick", async () => {
    if (!legalOk()) {
      return { ok: false, reason: "denied", message: "Legal terms must be accepted first", searched: [] };
    }
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: "Select CS2 or Steam folder",
      properties: ["openDirectory"],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const settings = (store.get("settings", "main") ?? {}) as {
      gsiPort?: number;
      gsiSharedSecret?: string;
    };
    const port = Number(settings.gsiPort);
    return installCs2ConfigToDir(res.filePaths[0], {
      port: Number.isFinite(port) && port > 0 ? port : 3001,
      secret: typeof settings.gsiSharedSecret === "string" ? settings.gsiSharedSecret : "",
    });
  });

  handle("gmb:audio:meta", async (_e, p: string) => {
    try {
      const resolved = deps.resolveAuthorizedMedia
        ? deps.resolveAuthorizedMedia(p)
        : deps.authorizeMedia(p);
      if (!resolved) return { duration: undefined, bytes: 0 };
      const stat = fs.statSync(resolved);
      const duration = probeDuration(resolved);
      return { duration, bytes: stat.size };
    } catch {
      return { duration: undefined, bytes: 0 };
    }
  });

  handle("gmb:media:url", (_e, p: string) => {
    const authorizedPath = deps.resolveAuthorizedMedia
      ? deps.resolveAuthorizedMedia(p)
      : deps.authorizeMedia(p);
    if (!authorizedPath) throw new Error("Media file is not authorized");
    // Custom scheme served by the privileged protocol handler, same process.
    return `appmedia://local/${encodeURIComponent(authorizedPath)}`;
  });

  // ---- Music Box JSON export / import ----
  handle("gmb:file:export-json", async (_e, defaultName: string, content: string) => {
    const win = getWindow();
    const res = await dialog.showSaveDialog(win!, {
      title: "Export Music Box",
      defaultPath: defaultName,
      filters: [{ name: "Game Music Box", extensions: ["json"] }],
    });
    if (res.canceled || !res.filePath) return false;
    fs.writeFileSync(res.filePath, content, "utf-8");
    return true;
  });

  handle("gmb:file:import-json", async () => {
    const win = getWindow();
    const res = await dialog.showOpenDialog(win!, {
      title: "Import Music Box",
      properties: ["openFile"],
      filters: [{ name: "Game Music Box", extensions: ["json"] }],
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const stat = fs.statSync(res.filePaths[0]);
    if (stat.size > 5 * 1024 * 1024) return null;
    return { name: path.basename(res.filePaths[0]), content: fs.readFileSync(res.filePaths[0], "utf-8") };
  });

  // ---- Window controls ----
  handle("gmb:window:minimize", () => getWindow()?.minimize());
  handle("gmb:window:close", () => getWindow()?.close());
  handle("gmb:app:quit", () => deps.quitApp?.());

  // ---- Floating soundboard window ----
  handle("gmb:floating:open", () => {
    if (!legalOk()) return;
    deps.openFloating?.();
  });
  handle("gmb:floating:close", () => deps.closeFloating?.());
  // Manual soundboard plays are relayed to the main window, where the single
  // audio engine owns volume, routing and playback history.
  handle("gmb:soundboard:play", (_e, assetId: unknown) => {
    if (!legalOk()) return false;
    if (typeof assetId !== "string" || !assetId) return false;
    getWindow()?.webContents.send("gmb:manual-play", assetId);
    return true;
  });
  handle("gmb:soundboard:stop", () => {
    getWindow()?.webContents.send("gmb:manual-stop");
  });
}

/** Build a single human-readable log line (time + kind + message). */
export function formatLogLine(entry: { ts?: number; kind?: string; message?: string }): string {
  const ts = entry.ts ?? Date.now();
  const time = new Date(ts).toISOString();
  const kind = entry.kind ?? "info";
  return `${time}  ${kind.padEnd(8)}  ${entry.message ?? ""}`;
}

const MAX_DAILY_LOG_BYTES = 5 * 1024 * 1024;

/** Append a line to today's dated log file under the given logs directory (capped at 5 MB/day). */
export function appendLogLine(logsDir: string, entry: { ts?: number; kind?: string; message?: string }): void {
  fs.mkdirSync(logsDir, { recursive: true });
  const day = new Date().toISOString().slice(0, 10);
  const file = path.join(logsDir, `gmb-${day}.log`);
  try {
    if (fs.existsSync(file) && fs.statSync(file).size >= MAX_DAILY_LOG_BYTES) return;
  } catch { /* ignore stat errors */ }
  fs.appendFileSync(file, formatLogLine(entry) + "\n", "utf-8");
}

/** Default persistent logger: userData/logs/gmb-<date>.log. Never throws (§26). */
export function appendFileLog(entry: { ts?: number; kind?: string; message?: string }): void {
  try {
    appendLogLine(path.join(app.getPath("userData"), "logs"), entry);
  } catch {
    // Logging must never crash the app.
  }
}

/** Recursively collect audio files under a directory (bounded depth). */
export function scanAudioDir(dir: string, depth: number, out: { path: string; name: string; size: number }[] = []): { path: string; name: string; size: number }[] {
  if (depth > 6) return out;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.name.startsWith(".")) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      scanAudioDir(full, depth + 1, out);
    } else if (e.isFile() && AUDIO_EXTENSIONS.includes(path.extname(e.name).slice(1).toLowerCase())) {
      try {
        out.push({ path: full, name: e.name, size: fs.statSync(full).size });
      } catch {
        // unreadable file — skip
      }
    }
  }
  return out;
}
