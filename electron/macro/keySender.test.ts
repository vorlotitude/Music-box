import { describe, it, expect } from "vitest";
import {
  keyNameToVk,
  parseKeyChord,
  triggerToWaitVks,
  compileMacroPayload,
  compileHookBinding,
} from "./keySender";

describe("keySender compilation helpers", () => {
  it("maps standard letters, digits, function keys, numpad, and special keys to Win32 VK codes", () => {
    expect(keyNameToVk("p")).toBe(0x50);
    expect(keyNameToVk("h")).toBe(0x48);
    expect(keyNameToVk("Y")).toBe(0x59);
    expect(keyNameToVk("Enter")).toBe(0x0d);
    expect(keyNameToVk("F6")).toBe(0x75);
    expect(keyNameToVk("num1")).toBe(0x61);
    expect(keyNameToVk("Space")).toBe(0x20);
    expect(keyNameToVk("Escape")).toBe(0x1b);
    expect(keyNameToVk("unknown-key-xyz")).toBeNull();
  });

  it("parses key chords and flags extended keys", () => {
    expect(parseKeyChord("Shift+Enter")).toEqual({
      modifiers: [0x10],
      vk: 0x0d,
      extended: false,
    });
    expect(parseKeyChord("Ctrl+V")).toEqual({
      modifiers: [0x11],
      vk: 0x56,
      extended: false,
    });
    expect(parseKeyChord("Alt+Delete")).toEqual({
      modifiers: [0x12],
      vk: 0x2e,
      extended: true,
    });
  });

  it("compiles WH_KEYBOARD_LL hook bindings for single keys and combos", () => {
    expect(compileHookBinding("h")).toEqual({
      acc: "H",
      vk: 0x48,
      ctrl: false,
      alt: false,
      shift: false,
      win: false,
    });
    expect(compileHookBinding("ctrl+shift+p")).toEqual({
      acc: "CommandOrControl+Shift+P",
      vk: 0x50,
      ctrl: true,
      alt: false,
      shift: true,
      win: false,
    });
  });

  it("extracts trigger VK codes for release waiting", () => {
    expect(triggerToWaitVks("P")).toEqual([0x50]);
    expect(triggerToWaitVks("Alt+1")).toEqual([0x12, 0x31]);
  });

  it("compiles a quick-chat macro into worker instructions with defaults and clamping", () => {
    const payload = compileMacroPayload(
      "job-1",
      {
        trigger: "P",
        stepDelayMs: 20,
        defaultTextMode: "unicode",
        steps: [
          { id: "1", type: "key", key: "Y" },
          { id: "2", type: "delay", ms: 45 },
          { id: "3", type: "text", text: "好枪！" },
          { id: "4", type: "key", key: "Enter", holdMs: 35 },
        ],
      },
      { waitForTriggerRelease: true },
    );

    expect(payload).toEqual({
      id: "job-1",
      waitReleaseVks: [0x50],
      stepDelayMs: 20,
      steps: [
        { type: "key", modifiers: [], vk: 0x59, extended: false, holdMs: 30 },
        { type: "delay", ms: 45 },
        { type: "text", text: "好枪！", mode: "unicode" },
        { type: "key", modifiers: [], vk: 0x0d, extended: false, holdMs: 35 },
      ],
    });
  });
});
