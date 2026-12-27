/**
 * Hotkey Macro domain types & pure helpers.
 *
 * A Macro binds a global hotkey (including single keys like "P" or combos like
 * "Alt+1") to an ordered sequence of fast keyboard actions: key presses, text
 * typing (for rapid in-game chat), and short delays.
 */

export type MacroTextMode = "unicode" | "clipboard";

export interface MacroKeyStep {
  id: string;
  type: "key";
  /** Key or chord, e.g. "Y", "U", "Enter", "Shift+Enter", "Ctrl+V", "F1". */
  key: string;
  /** Optional key hold duration in ms (defaults to 18ms in the OS sender). */
  holdMs?: number;
}

export interface MacroTextStep {
  id: string;
  type: "text";
  /** Text to type verbatim (supports English, Chinese, numbers, symbols). */
  text: string;
  /**
   * "unicode" injects Unicode keystrokes directly without touching the
   * clipboard (bypasses IME); "clipboard" temporarily copies & sends Ctrl+V
   * and restores previous clipboard text (instant for long phrases).
   */
  mode?: MacroTextMode;
}

export interface MacroDelayStep {
  id: string;
  type: "delay";
  /** Pause in milliseconds (clamped 1..10000). */
  ms: number;
}

export type MacroStep = MacroKeyStep | MacroTextStep | MacroDelayStep;

export interface Macro {
  id: string;
  name: string;
  /** Electron globalShortcut accelerator, e.g. "P", "F6", "Alt+1", "num1". */
  trigger: string;
  enabled: boolean;
  steps: MacroStep[];
  /** Automatic interval inserted between steps in ms (default 15ms). */
  stepDelayMs: number;
  /** Default text entry mode for text steps when step.mode is omitted. */
  defaultTextMode?: MacroTextMode;
  /** Optional short label/note (e.g. "CS2 全体"). */
  note?: string;
  createdAt: number;
  updatedAt: number;
}

/** Live runtime status reported by Electron main's MacroManager. */
export interface MacroRuntimeStatus {
  enabled: boolean;
  /** Active (non-suspended) and listening for global triggers right now. */
  active: boolean;
  /** Why hotkeys are currently paused, if not active. */
  pauseReason: "none" | "disabled" | "window-focused" | "recording" | "safe-mode" | "executing";
  /** Trigger accelerators currently registered with the OS. */
  registeredTriggers: string[];
  /** Macros whose trigger failed OS registration (e.g. claimed by another app). */
  failedMacroIds: string[];
  /** Last triggered macro id + timestamp, if any. */
  lastTriggered?: { macroId: string; name: string; ts: number };
  /** Whether the macro worker is running with Windows Administrator privileges. */
  isElevated?: boolean;
  /** Last execution error code/message (e.g. "ELEVATED_TARGET" when blocked by Windows UIPI). */
  lastError?: string;
}

/** Reserved built-in app shortcuts that macros must not collide with. */
export const RESERVED_APP_ACCELERATORS = [
  "CommandOrControl+Shift+M",
  "CommandOrControl+Shift+P",
  "CommandOrControl+Shift+B",
] as const;

const MODIFIER_KEYS = new Set([
  "Control",
  "Shift",
  "Alt",
  "Meta",
  "OS",
  "ControlLeft",
  "ControlRight",
  "ShiftLeft",
  "ShiftRight",
  "AltLeft",
  "AltRight",
  "MetaLeft",
  "MetaRight",
]);

const CODE_TO_KEY: Record<string, string> = {
  Enter: "Enter",
  NumpadEnter: "Enter",
  Space: "Space",
  Tab: "Tab",
  Backspace: "Backspace",
  Delete: "Delete",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  Escape: "Escape",
  ArrowUp: "Up",
  ArrowDown: "Down",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Comma: ",",
  Period: ".",
  Slash: "/",
  Backquote: "`",
  NumpadAdd: "numadd",
  NumpadSubtract: "numsub",
  NumpadMultiply: "nummult",
  NumpadDivide: "numdiv",
  NumpadDecimal: "numdec",
};

const KEY_ALIASES: Record<string, string> = {
  ctrl: "CommandOrControl",
  control: "CommandOrControl",
  cmdorctrl: "CommandOrControl",
  commandorcontrol: "CommandOrControl",
  cmd: "CommandOrControl",
  alt: "Alt",
  option: "Alt",
  shift: "Shift",
  super: "Super",
  meta: "Super",
  win: "Super",
  return: "Enter",
  enter: "Enter",
  esc: "Escape",
  escape: "Escape",
  space: "Space",
  spacebar: "Space",
  " ": "Space",
  tab: "Tab",
  backspace: "Backspace",
  bksp: "Backspace",
  del: "Delete",
  delete: "Delete",
  ins: "Insert",
  insert: "Insert",
  home: "Home",
  end: "End",
  pgup: "PageUp",
  pageup: "PageUp",
  pgdn: "PageDown",
  pagedown: "PageDown",
  up: "Up",
  arrowup: "Up",
  down: "Down",
  arrowdown: "Down",
  left: "Left",
  arrowleft: "Left",
  right: "Right",
  arrowright: "Right",
  plus: "Plus",
};

const MOD_ORDER = ["CommandOrControl", "Alt", "Shift", "Super"] as const;

/** Normalize a single key token into Electron accelerator casing. */
export function normalizeKeyToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  if (KEY_ALIASES[lower]) return KEY_ALIASES[lower];
  if (/^[a-z]$/i.test(trimmed)) return trimmed.toUpperCase();
  if (/^[0-9]$/.test(trimmed)) return trimmed;
  if (/^f([1-9]|1[0-9]|2[0-4])$/i.test(trimmed)) return trimmed.toUpperCase();
  if (/^num[0-9]$/i.test(trimmed)) return lower;
  if (/^numpad([0-9])$/i.test(trimmed)) return `num${trimmed.slice(6)}`;
  if (/^num(add|sub|mult|div|dec)$/i.test(trimmed)) return lower;
  return trimmed;
}

/**
 * Canonicalize an accelerator string so equivalent forms compare equal:
 * e.g. "ctrl + shift + p" -> "CommandOrControl+Shift+P", "p" -> "P".
 */
export function normalizeAccelerator(raw: string): string {
  if (!raw || !raw.trim()) return "";
  const parts = raw
    .split("+")
    .map((p) => normalizeKeyToken(p))
    .filter(Boolean);
  if (parts.length === 0) return "";

  const mods = new Set<string>();
  let mainKey = "";
  for (const part of parts) {
    if ((MOD_ORDER as readonly string[]).includes(part)) {
      mods.add(part);
    } else {
      mainKey = part;
    }
  }
  if (!mainKey) return "";

  const orderedMods = MOD_ORDER.filter((m) => mods.has(m));
  return [...orderedMods, mainKey].join("+");
}

/**
 * Convert a DOM KeyboardEvent-like object into a canonical Electron accelerator.
 * Uses `code` first so Shift/Alt/IME never garbles physical letter/digit keys.
 */
export function keyboardEventToAccelerator(e: {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
}): string | null {
  if (MODIFIER_KEYS.has(e.key) || (e.code && MODIFIER_KEYS.has(e.code))) {
    return null;
  }

  let base = "";
  const code = e.code ?? "";
  if (/^Key[A-Z]$/.test(code)) {
    base = code.slice(3);
  } else if (/^Digit[0-9]$/.test(code)) {
    base = code.slice(5);
  } else if (/^Numpad[0-9]$/.test(code)) {
    base = `num${code.slice(6)}`;
  } else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) {
    base = code;
  } else if (CODE_TO_KEY[code]) {
    base = CODE_TO_KEY[code];
  } else if (e.key) {
    base = normalizeKeyToken(e.key);
  }

  if (!base) return null;

  const mods: string[] = [];
  if (e.ctrlKey) mods.push("CommandOrControl");
  if (e.altKey) mods.push("Alt");
  if (e.shiftKey) mods.push("Shift");
  if (e.metaKey) mods.push("Super");

  return normalizeAccelerator([...mods, base].join("+"));
}

/** Friendly keycap display label (e.g. "CommandOrControl+Shift+P" -> "Ctrl + Shift + P"). */
export function formatAcceleratorLabel(acc: string): string {
  const norm = normalizeAccelerator(acc);
  if (!norm) return "";
  return norm
    .split("+")
    .map((part) => {
      if (part === "CommandOrControl") return "Ctrl";
      if (part === "Super") return "Win";
      if (/^num([0-9])$/.test(part)) return `Num ${part.slice(3)}`;
      if (part === "numadd") return "Num +";
      if (part === "numsub") return "Num -";
      if (part === "nummult") return "Num *";
      if (part === "numdiv") return "Num /";
      if (part === "numdec") return "Num .";
      return part;
    })
    .join(" + ");
}

/** True when `trigger` collides with a built-in Game Music Box shortcut. */
export function isReservedAccelerator(trigger: string): boolean {
  const norm = normalizeAccelerator(trigger);
  if (!norm) return false;
  return RESERVED_APP_ACCELERATORS.some((r) => normalizeAccelerator(r) === norm);
}

/** Find another enabled macro claiming the same trigger hotkey. */
export function findTriggerConflict(
  macros: readonly Macro[],
  trigger: string,
  ignoreId?: string,
): Macro | undefined {
  const norm = normalizeAccelerator(trigger);
  if (!norm) return undefined;
  return macros.find(
    (m) => m.id !== ignoreId && m.enabled && normalizeAccelerator(m.trigger) === norm,
  );
}

/** Build a ready-to-run quick-chat step sequence (open chat -> delay -> message -> delay -> send). */
export function buildQuickChatSteps(opts: {
  openKey?: string;
  message: string;
  sendKey?: string;
  openDelayMs?: number;
  sendDelayMs?: number;
  mode?: MacroTextMode;
  makeId?: () => string;
}): MacroStep[] {
  let seq = 0;
  const nextId = opts.makeId ?? (() => `step-${++seq}`);
  const steps: MacroStep[] = [];

  const openKey = opts.openKey ? normalizeAccelerator(opts.openKey) : "";
  const sendKey = opts.sendKey ? normalizeAccelerator(opts.sendKey) : "";
  const openDelay = Math.max(0, Math.min(5000, Math.round(opts.openDelayMs ?? 90)));
  const sendDelay = Math.max(0, Math.min(5000, Math.round(opts.sendDelayMs ?? 45)));

  if (openKey) {
    steps.push({ id: nextId(), type: "key", key: openKey });
    if (openDelay > 0) {
      steps.push({ id: nextId(), type: "delay", ms: openDelay });
    }
  }

  if (opts.message.length > 0) {
    steps.push({
      id: nextId(),
      type: "text",
      text: opts.message,
      mode: opts.mode ?? "unicode",
    });
  }

  if (sendKey) {
    if (sendDelay > 0 && steps.length > 0) {
      steps.push({ id: nextId(), type: "delay", ms: sendDelay });
    }
    steps.push({ id: nextId(), type: "key", key: sendKey });
  }

  return steps;
}

/** Common chat-open / action keys for quick-pick chips in the UI. */
export const COMMON_KEYS = [
  "Y",
  "U",
  "Enter",
  "Shift+Enter",
  "T",
  "Space",
  "Escape",
  "Tab",
  "Backspace",
  "Ctrl+V",
] as const;

export interface QuickChatTemplate {
  id: string;
  nameKey: string;
  descKey: string;
  openKey: string;
  sendKey: string;
  openDelayMs: number;
  sendDelayMs: number;
  sampleMessage: string;
  sampleTrigger: string;
}

export const QUICK_CHAT_TEMPLATES: readonly QuickChatTemplate[] = [
  {
    id: "cs2-all",
    nameKey: "macros.tplCs2All",
    descKey: "macros.tplCs2AllDesc",
    openKey: "Y",
    sendKey: "Enter",
    openDelayMs: 90,
    sendDelayMs: 45,
    sampleMessage: "gg wp",
    sampleTrigger: "P",
  },
  {
    id: "cs2-team",
    nameKey: "macros.tplCs2Team",
    descKey: "macros.tplCs2TeamDesc",
    openKey: "U",
    sendKey: "Enter",
    openDelayMs: 90,
    sendDelayMs: 45,
    sampleMessage: "nice shot!",
    sampleTrigger: "O",
  },
  {
    id: "general-chat",
    nameKey: "macros.tplGeneralChat",
    descKey: "macros.tplGeneralChatDesc",
    openKey: "Enter",
    sendKey: "Enter",
    openDelayMs: 90,
    sendDelayMs: 45,
    sampleMessage: "666",
    sampleTrigger: "F6",
  },
  {
    id: "custom-keys",
    nameKey: "macros.tplCustom",
    descKey: "macros.tplCustomDesc",
    openKey: "",
    sendKey: "",
    openDelayMs: 0,
    sendDelayMs: 0,
    sampleMessage: "",
    sampleTrigger: "F7",
  },
];

/** Validate a macro before saving/executing; returns an error key or null. */
export function validateMacro(macro: Pick<Macro, "name" | "trigger" | "steps">): string | null {
  if (!macro.name.trim()) return "macros.errNoName";
  const norm = normalizeAccelerator(macro.trigger);
  if (!norm) return "macros.errNoTrigger";
  if (isReservedAccelerator(norm)) return "macros.errReserved";
  if (!macro.steps.length) return "macros.errNoSteps";
  return null;
}
