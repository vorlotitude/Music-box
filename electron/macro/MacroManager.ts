import {
  isReservedAccelerator,
  normalizeAccelerator,
  type Macro,
  type MacroRuntimeStatus,
} from "../../core/src/macros/Macro";
import type { MacroSenderLike } from "./keySender";

export interface GlobalShortcutLike {
  register: (accelerator: string, callback: () => void) => boolean;
  unregister: (accelerator: string) => void;
}

export interface MacroStoreLike {
  all: (collection: "macros") => unknown[];
  get: (collection: "settings", id: "main") => unknown;
}

export interface MacroManagerDeps {
  store: MacroStoreLike;
  shortcutApi: GlobalShortcutLike;
  sender: MacroSenderLike;
  onStatus?: (status: MacroRuntimeStatus) => void;
  onTriggered?: (info: { macroId: string; name: string; ts: number }) => void;
  log?: (msg: string) => void;
  /** Cooldown in ms after playback before re-registering triggers (prevents bounce). */
  rearmDelayMs?: number;
  /** Whether the user has accepted the current legal terms (defaults true for unit tests). */
  legalAccepted?: boolean;
}

/**
 * Owns global hotkey registration and safe execution for user-defined Macros.
 *
 * Key invariants:
 * - Never registers or fires while VALORANT safe mode is active.
 * - Only unregisters its own accelerators (never calls unregisterAll) so app
 *   shortcuts (Ctrl+Shift+M/P/B) stay intact.
 * - Auto-suspends while the main window is focused (configurable, default ON)
 *   so single-key macros like "P" never hijack typing inside Game Music Box.
 * - Temporarily unregisters macro hotkeys while a macro is executing so typing
 *   the trigger key itself (e.g. "p") never self-triggers or gets swallowed.
 */
export class MacroManager {
  private registered = new Map<string, string>(); // normalized accelerator -> macroId
  private failedIds: string[] = [];
  private legalAccepted: boolean;
  private safeMode = false;
  private mainWindowFocused = false;
  private recordingSuspended = false;
  private executing = false;
  private lastTriggered?: { macroId: string; name: string; ts: number };
  private lastError?: string;
  private rearmDelayMs: number;

  constructor(private deps: MacroManagerDeps) {
    this.rearmDelayMs = deps.rearmDelayMs ?? 35;
    this.legalAccepted = deps.legalAccepted !== false;
  }

  private readSettings(): { macrosEnabled: boolean; macroSuspendWhenFocused: boolean } {
    try {
      const raw = (this.deps.store.get("settings", "main") as Record<string, unknown>) ?? {};
      return {
        // Strictly opt-in: Hotkey Macros (WH_KEYBOARD_LL / SendInput) stay OFF
        // until the user explicitly turns them on.
        macrosEnabled: raw.macrosEnabled === true,
        macroSuspendWhenFocused: raw.macroSuspendWhenFocused !== false,
      };
    } catch {
      return { macrosEnabled: false, macroSuspendWhenFocused: true };
    }
  }

  private readMacros(): Macro[] {
    try {
      return ((this.deps.store.all("macros") as Macro[]) ?? []).filter(
        (m) => m && typeof m.id === "string",
      );
    } catch {
      return [];
    }
  }

  setLegalAccepted(accepted: boolean): void {
    if (this.legalAccepted === accepted) return;
    this.legalAccepted = accepted;
    this.sync();
  }

  setSafeMode(active: boolean): void {
    if (this.safeMode === active) return;
    this.safeMode = active;
    this.sync();
  }

  setMainWindowFocused(focused: boolean): void {
    if (this.mainWindowFocused === focused) return;
    this.mainWindowFocused = focused;
    this.sync();
  }

  setRecordingSuspended(suspended: boolean): void {
    if (this.recordingSuspended === suspended) return;
    this.recordingSuspended = suspended;
    this.sync();
  }

  /** Clear only the accelerators owned by MacroManager. */
  unregisterOwned(): void {
    for (const acc of this.registered.keys()) {
      try {
        this.deps.shortcutApi.unregister(acc);
      } catch {
        /* ignore OS errors during teardown */
      }
    }
    this.registered.clear();
  }

  /** Recompute & apply OS global shortcut registrations from current state. */
  sync(): MacroRuntimeStatus {
    this.unregisterOwned();
    this.failedIds = [];

    const { macrosEnabled, macroSuspendWhenFocused } = this.readSettings();
    const macros = this.readMacros();
    const enabledMacros = macros.filter((m) => m.enabled && m.steps?.length > 0);

    // Warm up the background Win32 key sender only after legal consent and
    // explicit opt-in with at least one enabled macro.
    if (this.legalAccepted && macrosEnabled && enabledMacros.length > 0 && !this.safeMode) {
      this.deps.sender.warmUp?.();
    }

    const canListen =
      this.legalAccepted &&
      macrosEnabled &&
      !this.safeMode &&
      !this.recordingSuspended &&
      !this.executing &&
      !(macroSuspendWhenFocused && this.mainWindowFocused);

    if (canListen) {
      for (const macro of enabledMacros) {
        const acc = normalizeAccelerator(macro.trigger);
        if (!acc || isReservedAccelerator(acc) || this.registered.has(acc)) {
          this.failedIds.push(macro.id);
          continue;
        }
        try {
          const ok = this.deps.shortcutApi.register(acc, () => {
            void this.handleTrigger(macro.id);
          });
          if (ok) {
            this.registered.set(acc, macro.id);
          } else {
            this.failedIds.push(macro.id);
          }
        } catch {
          this.failedIds.push(macro.id);
        }
      }
    }

    const status = this.getStatus();
    this.deps.onStatus?.(status);
    return status;
  }

  getStatus(): MacroRuntimeStatus {
    const { macrosEnabled, macroSuspendWhenFocused } = this.readSettings();
    let pauseReason: MacroRuntimeStatus["pauseReason"] = "none";
    if (!this.legalAccepted) pauseReason = "disabled";
    else if (this.safeMode) pauseReason = "safe-mode";
    else if (!macrosEnabled) pauseReason = "disabled";
    else if (this.executing) pauseReason = "executing";
    else if (this.recordingSuspended) pauseReason = "recording";
    else if (macroSuspendWhenFocused && this.mainWindowFocused) pauseReason = "window-focused";

    return {
      enabled: macrosEnabled,
      active: pauseReason === "none",
      pauseReason,
      registeredTriggers: [...this.registered.keys()],
      failedMacroIds: [...this.failedIds],
      lastTriggered: this.lastTriggered,
      isElevated: this.deps.sender.isElevated?.(),
      lastError: this.lastError,
    };
  }

  private async handleTrigger(macroId: string): Promise<void> {
    if (!this.legalAccepted || this.executing || this.safeMode || this.recordingSuspended) return;
    const macro = this.readMacros().find((m) => m.id === macroId);
    if (!macro || !macro.enabled || !macro.steps.length) return;
    await this.runMacro(macro, { waitForTriggerRelease: true });
  }

  /**
   * Execute a macro or unsaved draft on demand (e.g. from the "Test in 3s" button).
   * Returns `{ ok: true }` or `{ ok: false, error }`.
   */
  async testMacro(
    input: { macroId?: string; draft?: Pick<Macro, "name" | "trigger" | "steps" | "stepDelayMs" | "defaultTextMode">; delayMs?: number },
  ): Promise<{ ok: boolean; error?: string }> {
    if (!this.legalAccepted) {
      return { ok: false, error: "Legal terms must be accepted before using macros" };
    }
    if (this.safeMode) {
      return { ok: false, error: "VALORANT safe mode is active" };
    }
    if (this.executing) {
      return { ok: false, error: "Another macro is currently running" };
    }

    let target: Pick<Macro, "id" | "name" | "trigger" | "steps" | "stepDelayMs" | "defaultTextMode"> | undefined;
    if (input.draft) {
      target = { id: input.macroId ?? "draft", ...input.draft };
    } else if (input.macroId) {
      target = this.readMacros().find((m) => m.id === input.macroId);
    }
    if (!target || !target.steps?.length) {
      return { ok: false, error: "Macro has no steps" };
    }

    const waitMs = Math.max(0, Math.min(10000, Math.round(input.delayMs ?? 0)));
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
      if (this.safeMode) return { ok: false, error: "VALORANT safe mode is active" };
    }

    return this.runMacro(target, { waitForTriggerRelease: false });
  }

  private async runMacro(
    macro: Pick<Macro, "id" | "name" | "trigger" | "steps" | "stepDelayMs" | "defaultTextMode">,
    opts: { waitForTriggerRelease: boolean },
  ): Promise<{ ok: boolean; error?: string }> {
    this.executing = true;
    // Unregister owned hotkeys during playback so sending the trigger key
    // (e.g. typing "p" when bound to "P") never re-triggers or gets swallowed.
    this.unregisterOwned();
    this.deps.onStatus?.(this.getStatus());

    try {
      await this.deps.sender.execute(macro, opts);
      const info = { macroId: macro.id, name: macro.name, ts: Date.now() };
      this.lastTriggered = info;
      this.lastError = undefined;
      this.deps.onTriggered?.(info);
      this.deps.log?.(`Macro triggered: "${macro.name}" (${macro.trigger})`);
      return { ok: true };
    } catch (err) {
      const msg = (err as Error).message;
      this.lastError = msg;
      this.deps.log?.(`Macro failed ("${macro.name}"): ${msg}`);
      return { ok: false, error: msg };
    } finally {
      if (this.rearmDelayMs > 0) {
        await new Promise((r) => setTimeout(r, this.rearmDelayMs));
      }
      this.executing = false;
      this.sync();
    }
  }

  dispose(): void {
    this.unregisterOwned();
    this.deps.sender.dispose();
  }
}
