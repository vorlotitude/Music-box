import { contextBridge, ipcRenderer } from "electron";

/**
 * The safe, typed surface the renderer is allowed to use.
 * `contextIsolation` stays ON — renderer never touches Node directly.
 * The global `window.gmb` is consumed by src/bridge.ts.
 */

const api = {
  version: () => ipcRenderer.invoke("gmb:version") as Promise<string>,
  dataDir: () => ipcRenderer.invoke("gmb:data-dir") as Promise<string>,

  // GSI / game push events (main -> renderer)
  onRawPayload: (cb: (payload: Record<string, unknown>) => void) => {
    ipcRenderer.on("gmb:raw-payload", (_e, p) => cb(p));
  },
  onGameRunning: (cb: (running: boolean) => void) => {
    ipcRenderer.on("gmb:game-running", (_e, r) => cb(r));
  },

  // League LCU push events (main -> renderer)
  onLcuPayload: (cb: (snap: Record<string, unknown>) => void) => {
    ipcRenderer.on("gmb:lcu-payload", (_e, s) => cb(s));
  },
  onLcuRunning: (cb: (running: boolean) => void) => {
    ipcRenderer.on("gmb:lcu-running", (_e, r) => cb(r));
  },

  // Store (CRUD)
  storeAll: (c: string) => ipcRenderer.invoke("gmb:store:all", c),
  storeGet: (c: string, id: string) => ipcRenderer.invoke("gmb:store:get", c, id),
  storePut: (c: string, doc: Record<string, unknown>) =>
    ipcRenderer.invoke("gmb:store:put", c, doc),
  storeRemove: (c: string, id: string) =>
    ipcRenderer.invoke("gmb:store:remove", c, id),
  storeClear: (c: string) => ipcRenderer.invoke("gmb:store:clear", c),

  // Settings
  settingsGet: () => ipcRenderer.invoke("gmb:settings:get"),
  settingsSave: (s: Record<string, unknown>) => ipcRenderer.invoke("gmb:settings:save", s),

  // Dialog / filesystem
  openAudioFiles: () => ipcRenderer.invoke("gmb:dialog:open-audio") as Promise<
    { path: string; name: string; size: number }[]
  >,
  pickDirectory: () => ipcRenderer.invoke("gmb:dialog:pick-directory") as Promise<string | null>,
  pickImage: () => ipcRenderer.invoke("gmb:dialog:pick-image") as Promise<string | null>,
  scanDirectory: (dir: string) => ipcRenderer.invoke("gmb:dir:scan-audio", dir) as Promise<
    { path: string; name: string; size: number }[]
  >,
  readAudioMeta: (p: string) => ipcRenderer.invoke("gmb:audio:meta", p) as Promise<{
    duration?: number;
  }>,
  toMediaUrl: (absPath: string) => ipcRenderer.invoke("gmb:media:url", absPath) as Promise<string>,

  // Open a video file, then (renderer-side) extract its audio into a music asset.
  openVideoFiles: () => ipcRenderer.invoke("gmb:dialog:open-video") as Promise<
    { path: string; name: string; size: number }[]
  >,
  saveExtractedAudio: (fileName: string, bytes: ArrayBuffer | Uint8Array) =>
    ipcRenderer.invoke("gmb:audio:save-extracted", fileName, bytes) as Promise<string>,

  // Music Box JSON export / import
  exportJson: (defaultName: string, content: string) =>
    ipcRenderer.invoke("gmb:file:export-json", defaultName, content) as Promise<boolean>,
  importJson: () => ipcRenderer.invoke("gmb:file:import-json") as Promise<{ name: string; content: string } | null>,

  // App control
  minimize: () => ipcRenderer.invoke("gmb:window:minimize"),
  close: () => ipcRenderer.invoke("gmb:window:close"),

  // Floating soundboard window
  openFloating: () => ipcRenderer.invoke("gmb:floating:open") as Promise<void>,
  closeFloating: () => ipcRenderer.invoke("gmb:floating:close") as Promise<void>,
  /** Play one library asset immediately (relayed to the main window's engine). */
  manualPlay: (assetId: string) =>
    ipcRenderer.invoke("gmb:soundboard:play", assetId) as Promise<boolean>,
  manualStop: () => ipcRenderer.invoke("gmb:soundboard:stop") as Promise<void>,
  /** Main window → commands fired by the floating window. Returns an unsubscribe. */
  onManualPlay: (cb: (assetId: string) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, assetId: string) => cb(assetId);
    ipcRenderer.on("gmb:manual-play", listener);
    return () => ipcRenderer.removeListener("gmb:manual-play", listener);
  },
  onManualStop: (cb: () => void) => {
    const listener = () => cb();
    ipcRenderer.on("gmb:manual-stop", listener);
    return () => ipcRenderer.removeListener("gmb:manual-stop", listener);
  },

  // Commands pushed from main (tray / global shortcuts): { kind } | { kind, to }
  onCommand: (cb: (cmd: { kind: string; to?: string }) => void) => {
    ipcRenderer.on("gmb:command", (_e, cmd) => cb(cmd));
  },
  // Renderer → main: reflect the live "reaction paused" state into the tray menu.
  sendReactionPaused: (paused: boolean) =>
    ipcRenderer.invoke("gmb:reaction:set", paused),

  // Persist a runtime log line to the dated file under userData/logs
  appendLog: (entry: { ts?: number; kind?: string; message?: string }) =>
    ipcRenderer.invoke("gmb:log:append", entry),

  // Grant a transient user activation so setSinkId can switch output to the mic.
  grantUserActivation: () => ipcRenderer.invoke("gmb:grant-activation"),
};

contextBridge.exposeInMainWorld("gmb", api);

export type GmBridge = typeof api;