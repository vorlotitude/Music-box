import { create } from "zustand";
import { v4 as uuid } from "uuid";
import type { AudioAsset } from "@core/library/AudioAsset";
import type { MusicBox, Rule } from "@core/rules/Rule";
import type { SessionSnapshot } from "@core/events/GameEvent";
import type { Macro, MacroRuntimeStatus } from "@core/macros/Macro";
import type { LogEntry } from "../domain/GameController";
import { buildBoxExport, deserializeBoxExport } from "../domain/boxPort";
import { extractAudioFromFile } from "../audio/videoExtract";
import { bridge } from "../bridge";

export interface DefaultSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  ducking: boolean;
  duckLevel: number;
  /** Mic level 0..1 that must be exceeded to trigger ducking (§7 threshold). */
  duckThreshold: number;
  gsiPort: number;
  gsiSharedSecret?: string;
  autoDetect: boolean;
  startWithWindows: boolean;
  minimizeToTray: boolean;
  launchMinimized: boolean;
  developerMode: boolean;
  /** Where the processed mix is delivered: speaker / both / virtualMic. */
  outputTarget: "speaker" | "both" | "virtualMic";
  /** Whether the separate, opt-in virtual-mic driver is installed + confirmed. */
  virtualMicInstalled: boolean;
  /** UI language code ("en" | "zh"). */
  language: string;
  /** Whether to auto-start game monitoring (GSI + process detect) on launch. */
  startMonitoringGames: boolean;
  /** Whether global reaction hotkeys are registered (Ctrl+Shift+M / P etc.). */
  shortcutsEnabled: boolean;
  /** Whether custom hotkey macros are enabled globally. */
  macrosEnabled: boolean;
  /** Auto-pause macro hotkeys while the Game Music Box window is focused (prevents typing conflicts). */
  macroSuspendWhenFocused: boolean;
  /** Keep the floating soundboard pinned at the highest topmost tier when open. */
  floatingAlwaysOnTop: boolean;
  /** Open and interact with the floating soundboard without stealing focus from games. */
  floatingNoFocus: boolean;
  /** Floating soundboard window opacity (0.35..1). */
  floatingOpacity: number;
  /** First-run onboarding was completed. */
  onboarded: boolean;
  /** Version of the legal notice & disclaimer explicitly accepted by the user. */
  legalAcceptedVersion?: string;
  /** Epoch ms timestamp when the user accepted the current legal terms. */
  legalAcceptedAt?: number;
}

export const DEFAULT_SETTINGS: DefaultSettings = {
  masterVolume: 0.9,
  musicVolume: 0.8,
  sfxVolume: 1,
  voiceVolume: 1,
  ducking: false,
  duckLevel: 0.2,
  duckThreshold: 0.05,
  gsiPort: 3001,
  autoDetect: true,
  startWithWindows: false,
  minimizeToTray: true,
  launchMinimized: false,
  developerMode: true,
  outputTarget: "speaker",
  virtualMicInstalled: false,
  language: "en",
  startMonitoringGames: true,
  shortcutsEnabled: true,
  macrosEnabled: false,
  macroSuspendWhenFocused: true,
  floatingAlwaysOnTop: true,
  floatingNoFocus: true,
  floatingOpacity: 0.94,
  onboarded: false,
};

/** User-facing status/error toast. Kinds mirror the §26 UI states. */
export interface Notice {
  id: string;
  kind: "info" | "warn" | "error";
  text: string;
}

export interface AppState {
  ready: boolean;
  assets: AudioAsset[];
  boxes: MusicBox[];
  rules: Rule[];
  macros: Macro[];
  macroStatus: MacroRuntimeStatus | null;
  settings: DefaultSettings;
  session: SessionSnapshot;
  log: LogEntry[];
  notices: Notice[];
  playing: { title: string } | null;
  gameConnected: boolean;
  /** League client presence (§3 LoL adapter) — drives the Games page indicator. */
  lcuConnected: boolean;
  /** Reaction playback is globally paused (tray / shortcut / player button). */
  paused: boolean;

  // bootstrap
  init: () => Promise<void>;
  // assets
  /** Import local audio files; resolves to the newly created assets (in order). */
  importFiles: (files: { path: string; name: string; size: number }[]) => Promise<AudioAsset[]>;
  /** Show a video picker and import each selection as an asset whose audio track is extracted to a WAV. */
  importFromVideo: () => Promise<{ ok: number; failed: string[] }>;
  removeAsset: (id: string) => Promise<void>;
  updateAsset: (id: string, patch: Partial<AudioAsset>) => Promise<void>;
  // boxes & rules
  saveBox: (box: MusicBox) => Promise<void>;
  removeBox: (id: string) => Promise<void>;
  saveRule: (rule: Rule) => Promise<void>;
  removeRule: (id: string) => Promise<void>;
  exportBox: (id: string) => Promise<void>;
  importBoxFromFile: () => Promise<void>;
  // hotkey macros
  saveMacro: (macro: Macro) => Promise<Macro>;
  removeMacro: (id: string) => Promise<void>;
  setMacroStatus: (status: MacroRuntimeStatus) => void;
  // settings
  saveSettings: (patch: Partial<DefaultSettings>) => Promise<void>;
  // notices
  pushNotice: (n: Omit<Notice, "id">) => void;
  dismissNotice: (id: string) => void;
  // logs
  pushLog: (e: LogEntry) => void;
  clearLog: () => void;
  onPlaying: (info: { title: string } | null) => void;
  onSession: (s: SessionSnapshot) => void;
  onConnection: (c: boolean) => void;
  onLcuConnection: (c: boolean) => void;
  /** Pause/resume all game reactions (tray / shortcut / player button). */
  setPaused: (paused: boolean) => Promise<void>;
}

export const useApp = create<AppState>((set, get) => ({
  ready: false,
  paused: false,
  assets: [],
  boxes: [],
  rules: [],
  macros: [],
  macroStatus: null,
  settings: DEFAULT_SETTINGS,
  session: {
    kills: 0, deaths: 0, assists: 0, wins: 0, losses: 0,
    roundsWon: 0, roundsLost: 0, winStreak: 0, lossStreak: 0,
    health: 100, matchPoint: false, gamePhase: "idle",
  },
  log: [],
  notices: [],
  playing: null,
  gameConnected: false,
  lcuConnected: false,

  init: async () => {
    const [settings, assets, boxes, rules, macros, macroStatus] = await Promise.all([
      bridge.settingsGet(),
      bridge.storeAll("assets"),
      bridge.storeAll("boxes"),
      bridge.storeAll("rules"),
      bridge.storeAll("macros"),
      typeof bridge.macroStatus === "function" ? bridge.macroStatus().catch(() => null) : null,
    ]);
    const saved = (settings ?? {}) as Partial<DefaultSettings>;
    // Fresh installs follow the OS language automatically (zh on Chinese Windows,
    // en otherwise) until the user explicitly chooses a language in Settings.
    const detectedLang =
      typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("zh")
        ? "zh"
        : "en";
    set({
      settings: {
        ...DEFAULT_SETTINGS,
        language: saved.language ?? detectedLang,
        ...saved,
      },
      assets: assets as AudioAsset[],
      boxes: boxes as MusicBox[],
      rules: rules as Rule[],
      macros: (macros as Macro[]).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0)),
      macroStatus,
      ready: true,
    });
  },

  importFiles: async (files) => {
    const added: AudioAsset[] = [];
    for (const f of files) {
      const id = uuid();
      const meta = await bridge.readAudioMeta(f.path);
      const asset: AudioAsset = {
        id,
        filePath: f.path,
        title: stripExt(f.name),
        artist: "",
        album: "",
        duration: meta.duration,
        genre: "",
        tags: [],
        category: "imported",
        volume: 1,
        favorite: false,
        addedAt: Date.now(),
        playCount: 0,
      };
      const saved = (await bridge.storePut("assets", asset as any)) as AudioAsset;
      added.push(saved);
      set({ assets: [...get().assets, saved] });
    }
    return added;
  },

  importFromVideo: async () => {
    const files = await bridge.openVideoFiles();
    let ok = 0;
    const failed: string[] = [];
    for (const f of files) {
      const id = uuid();
      try {
        const url = await bridge.toMediaUrl(f.path);
        const bytes = await (await fetch(url)).arrayBuffer();
        const { wav, duration } = await extractAudioFromFile(bytes);
        const savedPath = await bridge.saveExtractedAudio(`${id}.wav`, wav);
        const asset: AudioAsset = {
          id,
          filePath: savedPath,
          title: stripExt(f.name),
          artist: "",
          album: "",
          duration,
          genre: "",
          tags: ["video"],
          category: "imported",
          volume: 1,
          favorite: false,
          addedAt: Date.now(),
          playCount: 0,
        };
        const saved = (await bridge.storePut("assets", asset as any)) as AudioAsset;
        set({ assets: [...get().assets, saved] });
        ok++;
      } catch (err) {
        console.error("Import from video failed:", f.name, err);
        failed.push(stripExt(f.name));
      }
    }
    return { ok, failed };
  },

  removeAsset: async (id) => {
    await bridge.storeRemove("assets", id);
    set({ assets: get().assets.filter((a) => a.id !== id) });
  },

  updateAsset: async (id, patch) => {
    const existing = get().assets.find((a) => a.id === id);
    if (!existing) return;
    const updated = { ...existing, ...patch, id };
    await bridge.storePut("assets", updated as any);
    set({
      assets: get().assets.map((a) => (a.id === id ? updated : a)),
    });
  },

  saveBox: async (box) => {
    const next = { ...box, id: box.id || uuid(), updatedAt: Date.now() };
    await bridge.storePut("boxes", next as any);
    const exists = get().boxes.some((b) => b.id === next.id);
    set({
      boxes: exists
        ? get().boxes.map((b) => (b.id === next.id ? next : b))
        : [...get().boxes, next],
    });
  },

  removeBox: async (id) => {
    await bridge.storeRemove("boxes", id);
    set({ boxes: get().boxes.filter((b) => b.id !== id) });
  },

  saveRule: async (rule) => {
    const next = { ...rule, id: rule.id || uuid() };
    await bridge.storePut("rules", next as any);
    set({
      rules: get().rules.some((r) => r.id === next.id)
        ? get().rules.map((r) => (r.id === next.id ? next : r))
        : [...get().rules, next],
    });
  },

  removeRule: async (id) => {
    await bridge.storeRemove("rules", id);
    set({ rules: get().rules.filter((r) => r.id !== id) });
  },

  exportBox: async (id) => {
    const box = get().boxes.find((b) => b.id === id);
    if (!box) return;
    const payload = buildBoxExport(box, get().rules);
    const safeName = (box.name || "music-box").replace(/[\\/:*?"<>|]/g, "_");
    await bridge.exportJson(`${safeName}.gmb.json`, JSON.stringify(payload, null, 2));
  },

  importBoxFromFile: async () => {
    const file = await bridge.importJson();
    if (!file) return;
    const parsed = deserializeBoxExport(file.content);
    if (!parsed) {
      alert("That file isn't a valid Game Music Box export.");
      return;
    }
    for (const r of parsed.rules) await get().saveRule(r);
    await get().saveBox(parsed.box);
  },

  saveMacro: async (macro) => {
    const now = Date.now();
    const next: Macro = {
      ...macro,
      id: macro.id || uuid(),
      createdAt: macro.createdAt || now,
      updatedAt: now,
    };
    await bridge.storePut("macros", next as unknown as Record<string, unknown>);
    const exists = get().macros.some((m) => m.id === next.id);
    set({
      macros: exists
        ? get().macros.map((m) => (m.id === next.id ? next : m))
        : [...get().macros, next],
    });
    return next;
  },

  removeMacro: async (id) => {
    await bridge.storeRemove("macros", id);
    set({ macros: get().macros.filter((m) => m.id !== id) });
  },

  setMacroStatus: (macroStatus) => set({ macroStatus }),

  saveSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    await bridge.settingsSave(next as any);
  },

  pushLog: (e) => {
    // Persist runtime/event log to a dated file (§2 "日志" / §16 Event logging).
    void bridge.appendLog({ ts: e.ts, kind: e.kind, message: e.message });
    set({ log: [...get().log, e].slice(-200) });
  },
  clearLog: () => set({ log: [] }),
  pushNotice: (n) => set({ notices: [...get().notices, { id: uuid(), ...n }].slice(-5) }),
  dismissNotice: (id) => set({ notices: get().notices.filter((x) => x.id !== id) }),
  onPlaying: (info) => set({ playing: info }),
  onSession: (s) => set({ session: s }),
  onConnection: (c) => set({ gameConnected: c }),
  onLcuConnection: (c) => set({ lcuConnected: c }),

  /**
   * Pause/resume all game reactions. Mirrors into the controller (stops audio,
   * suppresses new fires) and tells the tray so its menu label stays accurate.
   */
  setPaused: async (paused) => {
    set({ paused });
    void bridge.sendReactionPaused(paused);
  },
}));

function stripExt(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
}
