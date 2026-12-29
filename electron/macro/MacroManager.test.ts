import { describe, it, expect, vi } from "vitest";
import { MacroManager, type GlobalShortcutLike, type MacroStoreLike } from "./MacroManager";
import type { MacroSenderLike } from "./keySender";
import type { Macro } from "../../core/src/macros/Macro";

function makeHarness(
  macros: Macro[],
  settings: Record<string, unknown> = { macrosEnabled: true },
  opts?: { legalAccepted?: boolean },
) {
  const registered = new Map<string, () => void>();
  const shortcutApi: GlobalShortcutLike = {
    register: vi.fn((acc: string, cb: () => void) => {
      registered.set(acc, cb);
      return true;
    }),
    unregister: vi.fn((acc: string) => {
      registered.delete(acc);
    }),
  };
  const store: MacroStoreLike = {
    all: () => macros,
    get: () => settings,
  };
  const sender: MacroSenderLike = {
    warmUp: vi.fn(),
    execute: vi.fn(async () => {}),
    dispose: vi.fn(),
  };
  const onStatus = vi.fn();
  const onTriggered = vi.fn();
  const manager = new MacroManager({
    store,
    shortcutApi,
    sender,
    onStatus,
    onTriggered,
    rearmDelayMs: 0,
    legalAccepted: opts?.legalAccepted,
  });
  return { manager, registered, shortcutApi, sender, onStatus, onTriggered };
}

const sampleMacro: Macro = {
  id: "m1",
  name: "Say GG",
  trigger: "p",
  enabled: true,
  stepDelayMs: 15,
  steps: [
    { id: "s1", type: "key", key: "Y" },
    { id: "s2", type: "text", text: "gg wp", mode: "unicode" },
    { id: "s3", type: "key", key: "Enter" },
  ],
  createdAt: 1,
  updatedAt: 1,
};

describe("MacroManager", () => {
  it("registers enabled macros and warms up the key sender", () => {
    const { manager, registered, sender } = makeHarness([sampleMacro]);
    const status = manager.sync();

    expect(status.active).toBe(true);
    expect(status.registeredTriggers).toEqual(["P"]);
    expect(registered.has("P")).toBe(true);
    expect(sender.warmUp).toHaveBeenCalledTimes(1);
  });

  it("suspends registrations while main window is focused and restores on blur", () => {
    const { manager, registered } = makeHarness([sampleMacro], { macrosEnabled: true, macroSuspendWhenFocused: true });
    manager.sync();
    expect(registered.has("P")).toBe(true);

    manager.setMainWindowFocused(true);
    expect(registered.size).toBe(0);
    expect(manager.getStatus().pauseReason).toBe("window-focused");

    manager.setMainWindowFocused(false);
    expect(registered.has("P")).toBe(true);
    expect(manager.getStatus().active).toBe(true);
  });

  it("blocks registration and test execution while VALORANT safe mode is active", async () => {
    const { manager, registered, sender } = makeHarness([sampleMacro]);
    manager.sync();
    expect(registered.has("P")).toBe(true);

    manager.setSafeMode(true);
    expect(registered.size).toBe(0);
    expect(manager.getStatus().pauseReason).toBe("safe-mode");

    const res = await manager.testMacro({ macroId: "m1" });
    expect(res.ok).toBe(false);
    expect(sender.execute).not.toHaveBeenCalled();

    manager.setSafeMode(false);
    expect(registered.has("P")).toBe(true);
  });

  it("unregisters owned triggers during playback so self-typing never loops, then re-registers", async () => {
    const { manager, registered, sender, onTriggered } = makeHarness([sampleMacro]);
    let triggersDuringRun = -1;
    (sender.execute as ReturnType<typeof vi.fn>).mockImplementation(async () => {
      triggersDuringRun = registered.size;
    });

    manager.sync();
    const cb = registered.get("P")!;
    cb();
    // Let the async handleTrigger flush
    await new Promise((r) => setTimeout(r, 10));

    expect(triggersDuringRun).toBe(0);
    expect(registered.has("P")).toBe(true);
    expect(onTriggered).toHaveBeenCalledWith(
      expect.objectContaining({ macroId: "m1", name: "Say GG" }),
    );
  });

  it("rejects reserved app shortcuts and duplicate triggers", () => {
    const reserved: Macro = { ...sampleMacro, id: "m-res", trigger: "Ctrl+Shift+M" };
    const dup: Macro = { ...sampleMacro, id: "m-dup", trigger: "P" };
    const { manager } = makeHarness([sampleMacro, reserved, dup]);

    const status = manager.sync();
    expect(status.registeredTriggers).toEqual(["P"]);
    expect(status.failedMacroIds).toEqual(["m-res", "m-dup"]);
  });

  it("suspends triggers while recording a hotkey", () => {
    const { manager, registered } = makeHarness([sampleMacro]);
    manager.sync();
    expect(registered.has("P")).toBe(true);

    manager.setRecordingSuspended(true);
    expect(registered.size).toBe(0);
    expect(manager.getStatus().pauseReason).toBe("recording");

    manager.setRecordingSuspended(false);
    expect(registered.has("P")).toBe(true);
  });

  it("stays disabled by default when macrosEnabled is omitted (strict opt-in)", () => {
    const { manager, registered, sender } = makeHarness([sampleMacro], {});
    const status = manager.sync();
    expect(status.enabled).toBe(false);
    expect(status.active).toBe(false);
    expect(status.pauseReason).toBe("disabled");
    expect(registered.size).toBe(0);
    expect(sender.warmUp).not.toHaveBeenCalled();
  });

  it("refuses hook registration and execution until legal terms are accepted", async () => {
    const { manager, registered, sender } = makeHarness(
      [sampleMacro],
      { macrosEnabled: true },
      { legalAccepted: false },
    );
    const status = manager.sync();
    expect(status.active).toBe(false);
    expect(registered.size).toBe(0);
    expect(sender.warmUp).not.toHaveBeenCalled();

    const res = await manager.testMacro({ macroId: "m1" });
    expect(res.ok).toBe(false);
    expect(sender.execute).not.toHaveBeenCalled();

    manager.setLegalAccepted(true);
    expect(registered.has("P")).toBe(true);
    expect(sender.warmUp).toHaveBeenCalledTimes(1);
  });
});
