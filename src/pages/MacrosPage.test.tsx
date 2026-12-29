// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { ThemeProvider } from "styled-components";
import { theme } from "../theme";
import { MacrosPage, insertStepsAt, reorderMacroSteps } from "./MacrosPage";
import { useApp, DEFAULT_SETTINGS } from "../state/useApp";
import type { Macro } from "@core/macros/Macro";

function renderPage() {
  return render(
    <ThemeProvider theme={theme}>
      <MacrosPage />
    </ThemeProvider>,
  );
}

const existingMacro: Macro = {
  id: "m1",
  name: "Fast GG",
  trigger: "P",
  enabled: true,
  stepDelayMs: 15,
  defaultTextMode: "unicode",
  steps: [
    { id: "s1", type: "key", key: "Y" },
    { id: "s2", type: "delay", ms: 45 },
    { id: "s3", type: "text", text: "gg wp", mode: "unicode" },
    { id: "s4", type: "key", key: "Enter" },
  ],
  createdAt: 1,
  updatedAt: 1,
};

describe("MacrosPage", () => {
  beforeEach(() => {
    useApp.setState({
      settings: { ...DEFAULT_SETTINGS, language: "en" },
      macros: [],
      macroStatus: {
        enabled: true,
        active: true,
        pauseReason: "none",
        registeredTriggers: [],
        failedMacroIds: [],
      },
      notices: [],
    });
  });

  it("creates and saves a quick-chat macro bound to key P", async () => {
    const user = userEvent.setup();
    renderPage();

    // Fill macro name
    await user.type(screen.getByPlaceholderText(/Fast GG/i), "Nice Shot");

    // Capture trigger hotkey 'P'
    await user.click(screen.getByRole("button", { name: /Click to record hotkey/i }));
    fireEvent.keyDown(window, { key: "p", code: "KeyP" });
    expect(screen.getByRole("button", { name: "P" })).toBeInTheDocument();

    // Use Quick Chat Builder to generate Y -> delay -> message -> delay -> Enter
    await user.type(screen.getByPlaceholderText(/Type the message/i), "nice shot!");
    await user.click(screen.getByRole("button", { name: /Generate Steps/i }));

    // Save macro
    await user.click(screen.getByRole("button", { name: /Save Macro/i }));

    const saved = useApp.getState().macros;
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe("Nice Shot");
    expect(saved[0].trigger).toBe("P");
    expect(saved[0].steps.map((s) => s.type)).toEqual(["key", "delay", "text", "delay", "key"]);
  });

  it("loads a saved macro, toggles it, and records additional keys", async () => {
    const user = userEvent.setup();
    useApp.setState({ macros: [existingMacro] });
    renderPage();

    expect(screen.getByText("Fast GG")).toBeInTheDocument();
    expect(screen.getByText(/“gg wp”/)).toBeInTheDocument();

    // Record a key directly into the sequence
    await user.click(screen.getByRole("button", { name: /Record Keys/i }));
    fireEvent.keyDown(window, { key: "f", code: "KeyF" });
    await user.click(screen.getByRole("button", { name: /Stop Recording/i }));

    await user.click(screen.getByRole("button", { name: /Save Macro/i }));
    const updated = useApp.getState().macros[0];
    expect(updated.steps[updated.steps.length - 1]).toMatchObject({ type: "key", key: "F" });
  });

  it("inserts a new step in the middle between existing steps via the inline insert slot", async () => {
    const user = userEvent.setup();
    useApp.setState({ macros: [existingMacro] });
    renderPage();

    // Open the insertion menu right after step #1 (index 1, between Y and 45ms delay)
    const slot1 = screen.getByTestId("insert-slot-1");
    await user.click(within(slot1).getByRole("button", { name: /Insert step here/i }));

    // Insert a Key step right at index 1
    await user.click(within(slot1).getByRole("button", { name: /\+ Key/i }));
    await user.click(screen.getByRole("button", { name: /Save Macro/i }));

    const saved = useApp.getState().macros[0];
    expect(saved.steps).toHaveLength(5);
    expect(saved.steps[0]).toMatchObject({ id: "s1", type: "key", key: "Y" });
    expect(saved.steps[1]).toMatchObject({ type: "key", key: "Enter" });
    expect(saved.steps[2]).toMatchObject({ id: "s2", type: "delay", ms: 45 });
  });

  it("duplicates a step right below itself and renders drag handles for reordering", async () => {
    const user = userEvent.setup();
    useApp.setState({ macros: [existingMacro] });
    renderPage();

    // Drag handles exist on every step
    expect(screen.getAllByRole("button", { name: /Drag to reorder/i })).toHaveLength(4);

    // Duplicate step #3 ("gg wp")
    const step2 = screen.getByTestId("macro-step-2");
    await user.click(within(step2).getByRole("button", { name: /Duplicate step/i }));
    await user.click(screen.getByRole("button", { name: /Save Macro/i }));

    const saved = useApp.getState().macros[0];
    expect(saved.steps).toHaveLength(5);
    expect(saved.steps[2]).toMatchObject({ type: "text", text: "gg wp" });
    expect(saved.steps[3]).toMatchObject({ type: "text", text: "gg wp" });
    expect(saved.steps[3].id).not.toBe(saved.steps[2].id);
  });

  it("supports drag-and-drop reordering helper and middle insertion helper", () => {
    const reordered = reorderMacroSteps(existingMacro.steps, "s4", "s1");
    expect(reordered.map((s) => s.id)).toEqual(["s4", "s1", "s2", "s3"]);

    const inserted = insertStepsAt(existingMacro.steps, 2, [
      { id: "new-1", type: "key", key: "U" },
    ]);
    expect(inserted.map((s) => s.id)).toEqual(["s1", "s2", "new-1", "s3", "s4"]);
  });

  it("shows VALORANT safe-mode banner when safe-mode is reported", () => {
    useApp.setState({
      settings: { ...DEFAULT_SETTINGS, language: "en", macrosEnabled: true },
      macroStatus: {
        enabled: true,
        active: false,
        pauseReason: "safe-mode",
        registeredTriggers: [],
        failedMacroIds: [],
      },
    });
    renderPage();
    expect(screen.getByText(/VALORANT safe mode/i)).toBeInTheDocument();
  });
});
