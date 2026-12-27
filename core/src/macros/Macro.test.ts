import { describe, it, expect } from "vitest";
import {
  normalizeAccelerator,
  keyboardEventToAccelerator,
  formatAcceleratorLabel,
  isReservedAccelerator,
  findTriggerConflict,
  buildQuickChatSteps,
  validateMacro,
  type Macro,
} from "./Macro";

function makeMacro(overrides: Partial<Macro> = {}): Macro {
  return {
    id: "m1",
    name: "Quick GG",
    trigger: "P",
    enabled: true,
    steps: [{ id: "s1", type: "key", key: "Y" }],
    stepDelayMs: 15,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

describe("Macro domain helpers", () => {
  it("normalizes single keys, combos, and modifier ordering", () => {
    expect(normalizeAccelerator("p")).toBe("P");
    expect(normalizeAccelerator("shift+ctrl+p")).toBe("CommandOrControl+Shift+P");
    expect(normalizeAccelerator("Alt + Control + f6")).toBe("CommandOrControl+Alt+F6");
    expect(normalizeAccelerator("numpad1")).toBe("num1");
    expect(normalizeAccelerator("enter")).toBe("Enter");
    expect(normalizeAccelerator("Ctrl")).toBe("");
  });

  it("maps DOM KeyboardEvents via physical code regardless of IME or Shift", () => {
    expect(keyboardEventToAccelerator({ key: "Process", code: "KeyP" })).toBe("P");
    expect(
      keyboardEventToAccelerator({ key: "!", code: "Digit1", shiftKey: true, altKey: true }),
    ).toBe("Alt+Shift+1");
    expect(keyboardEventToAccelerator({ key: "Control", code: "ControlLeft", ctrlKey: true })).toBe(
      null,
    );
    expect(keyboardEventToAccelerator({ key: "Enter", code: "Enter", shiftKey: true })).toBe(
      "Shift+Enter",
    );
    expect(keyboardEventToAccelerator({ key: "1", code: "Numpad1" })).toBe("num1");
  });

  it("formats accelerators into friendly labels", () => {
    expect(formatAcceleratorLabel("CommandOrControl+Shift+P")).toBe("Ctrl + Shift + P");
    expect(formatAcceleratorLabel("p")).toBe("P");
    expect(formatAcceleratorLabel("num4")).toBe("Num 4");
  });

  it("detects reserved app shortcuts and duplicate enabled macro triggers", () => {
    expect(isReservedAccelerator("Ctrl+Shift+M")).toBe(true);
    expect(isReservedAccelerator("CommandOrControl+Shift+P")).toBe(true);
    expect(isReservedAccelerator("P")).toBe(false);

    const macros = [
      makeMacro({ id: "m1", trigger: "P", enabled: true }),
      makeMacro({ id: "m2", trigger: "O", enabled: false }),
    ];
    expect(findTriggerConflict(macros, "p", "m3")?.id).toBe("m1");
    expect(findTriggerConflict(macros, "p", "m1")).toBeUndefined();
    expect(findTriggerConflict(macros, "o", "m3")).toBeUndefined();
  });

  it("builds quick-chat sequences cleanly", () => {
    const steps = buildQuickChatSteps({
      openKey: "y",
      openDelayMs: 40,
      message: "好枪！",
      sendDelayMs: 20,
      sendKey: "enter",
      mode: "unicode",
    });
    expect(steps).toEqual([
      { id: "step-1", type: "key", key: "Y" },
      { id: "step-2", type: "delay", ms: 40 },
      { id: "step-3", type: "text", text: "好枪！", mode: "unicode" },
      { id: "step-4", type: "delay", ms: 20 },
      { id: "step-5", type: "key", key: "Enter" },
    ]);

    const plain = buildQuickChatSteps({ message: "gg", sendKey: "Enter" });
    expect(plain.map((s) => s.type)).toEqual(["text", "delay", "key"]);
  });

  it("validates macro fields", () => {
    expect(validateMacro(makeMacro())).toBeNull();
    expect(validateMacro(makeMacro({ name: "   " }))).toBe("macros.errNoName");
    expect(validateMacro(makeMacro({ trigger: "" }))).toBe("macros.errNoTrigger");
    expect(validateMacro(makeMacro({ trigger: "Ctrl+Shift+B" }))).toBe("macros.errReserved");
    expect(validateMacro(makeMacro({ steps: [] }))).toBe("macros.errNoSteps");
  });
});
