// @vitest-environment jsdom
/**
 * First-run Onboarding wizard + mandatory clickwrap legal consent.
 *
 * A fresh install (settings.onboarded === false) must show the onboarding flow
 * and block both "Get started" and "Skip for now" until the user explicitly
 * accepts the current Legal Notice & Disclaimer version. Finishing persists
 * onboarded=true along with legalAcceptedVersion and legalAcceptedAt.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { ThemeProvider } from "styled-components";
import { MemoryRouter } from "react-router-dom";
import { theme } from "../theme";
import { OnboardingPage } from "./OnboardingPage";
import { useApp, DEFAULT_SETTINGS } from "../state/useApp";
import { CURRENT_LEGAL_VERSION } from "../legal/legalContent";
import { bridge } from "../bridge";

vi.mock("../bridge", () => ({
  bridge: {
    openAudioFiles: vi.fn(async () => [] as { path: string; name: string; size: number }[]),
    settingsSave: vi.fn(async () => ({}) as Record<string, unknown>),
    storePut: vi.fn(async (_c: string, doc: Record<string, unknown>) => doc),
    storeAll: vi.fn(async () => []),
    settingsGet: vi.fn(async () => ({})),
  },
}));

function renderPage() {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <OnboardingPage />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe("Onboarding", () => {
  beforeEach(() => {
    vi.mocked(bridge.settingsSave).mockClear();
    useApp.setState({
      settings: {
        ...DEFAULT_SETTINGS,
        language: "en",
        onboarded: false,
        legalAcceptedVersion: undefined,
        legalAcceptedAt: undefined,
      },
      assets: [],
      boxes: [],
      rules: [],
    });
  });

  it("blocks entry and skip until legal terms are accepted, then walks all 5 steps", async () => {
    const user = userEvent.setup();
    renderPage();

    // Step 1 Welcome: both Get started and Skip for now must be disabled before consent
    expect(screen.getByText(/Welcome to Game Music Box/i)).toBeInTheDocument();
    const startBtn = screen.getByRole("button", { name: /get started/i });
    const skipBtn = screen.getByRole("button", { name: /skip for now/i });
    expect(startBtn).toBeDisabled();
    expect(skipBtn).toBeDisabled();

    // Tick mandatory legal consent checkbox
    await user.click(screen.getByTestId("onb-legal-consent"));
    expect(startBtn).not.toBeDisabled();
    expect(skipBtn).not.toBeDisabled();

    await user.click(startBtn);

    // Step 2 Choose Game
    expect(screen.getByText(/choose your game/i)).toBeInTheDocument();
    expect(screen.getByText(/Counter-Strike 2/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /next/i }));

    // Step 3 Import Music (skip)
    expect(screen.getByText(/import your music/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /skip for now/i }));

    // Step 4 Create first Music Box (skip)
    expect(screen.getByText(/create your first music box/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /skip for now/i }));

    // Step 5 Finish → persists onboarded + legal acceptance version & timestamp
    expect(screen.getByText(/you're all set/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /start using/i }));
    expect(bridge.settingsSave).toHaveBeenCalledWith(
      expect.objectContaining({
        onboarded: true,
        legalAcceptedVersion: CURRENT_LEGAL_VERSION,
        legalAcceptedAt: expect.any(Number),
      }),
    );
    expect(useApp.getState().settings.onboarded).toBe(true);
    expect(useApp.getState().settings.legalAcceptedVersion).toBe(CURRENT_LEGAL_VERSION);
  });

  it("fresh init ships with zero pre-bundled music, rules, or boxes, and Step 4 creates a box and advances", async () => {
    await useApp.getState().init();
    useApp.setState({ settings: { ...useApp.getState().settings, language: "en" } });
    expect(useApp.getState().assets).toEqual([]);
    expect(useApp.getState().rules).toEqual([]);
    expect(useApp.getState().boxes).toEqual([]);

    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByTestId("onb-legal-consent"));
    await user.click(screen.getByRole("button", { name: /get started/i }));
    await user.click(screen.getByRole("button", { name: /next/i }));
    await user.click(screen.getByRole("button", { name: /skip for now/i }));

    await user.click(screen.getByRole("button", { name: /create music box/i }));
    expect(await screen.findByText(/you're all set/i)).toBeInTheDocument();
    expect(useApp.getState().boxes).toHaveLength(1);
    expect(useApp.getState().boxes[0].rules).toEqual([]);
  });
});
