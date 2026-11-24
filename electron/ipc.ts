import { ipcMain, dialog, BrowserWindow, app } from "electron";
import fs from "node:fs";
import path from "node:path";
import { JsonStore, CollectionName } from "./store/JsonStore";
import { probeDuration } from "./media/meta";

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
  /** Called after any settings change so main can re-apply OS-facing behavior. */
  onSettingsChanged?: () => void;
  /** Reflect the live tray "Pause Reaction" label from the renderer's state. */
  setReactPaused?: (paused: boolean) => void;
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

  handle("gmb:version", () => process.env.npm_package_version ?? "0.1.0");

  handle("gmb:data-dir", () => store.getPath());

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
    return store.get(c, id);
  });
  handle("gmb:store:remove", (_e, c: CollectionName, id: string) => {
    store.remove(c, id);
  });
  handle("gmb:store:clear", (_e, c: CollectionName) => store.clear(c));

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
    if (res.canceled) return null;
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
    const safe = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, "_");
    const dir = path.join(path.dirname(store.getPath()), "audio");
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, safe);
    fs.writeFileSync(out, Buffer.from(bytes as ArrayBuffer));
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
    return scanAudioDir(dir, 0).flatMap((f) => {
      const p = deps.authorizeMedia(f.path);
      return p ? [{ ...f, path: p }] : [];
    });
  });

  handle("gmb:audio:meta", async (_e, p: string) => {
    try {
      if (!deps.authorizeMedia(p)) return { duration: undefined, bytes: 0 };
      const stat = fs.statSync(p);
      const duration = probeDuration(p);
      return { duration, bytes: stat.size };
    } catch {
      return { duration: undefined, bytes: 0 };
    }
  });

  handle("gmb:media:url", (_e, p: string) => {
    const authorizedPath = deps.authorizeMedia(p);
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
    return { name: path.basename(res.filePaths[0]), content: fs.readFileSync(res.filePaths[0], "utf-8") };
  });

  // ---- Window controls ----
  handle("gmb:window:minimize", () => getWindow()?.minimize());
  handle("gmb:window:close", () => getWindow()?.close());

  // ---- Floating soundboard window ----
  handle("gmb:floating:open", () => deps.openFloating?.());
  handle("gmb:floating:close", () => deps.closeFloating?.());
  // Manual soundboard plays are relayed to the main window, where the single
  // audio engine owns volume, routing and playback history.
  handle("gmb:soundboard:play", (_e, assetId: unknown) => {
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

/** Append a line to today's dated log file under the given logs directory. */
export function appendLogLine(logsDir: string, entry: { ts?: number; kind?: string; message?: string }): void {
  fs.mkdirSync(logsDir, { recursive: true });
  const day = new Date().toISOString().slice(0, 10);
  const file = path.join(logsDir, `gmb-${day}.log`);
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
