// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { ThemeProvider } from "styled-components";
import { theme } from "../theme";
import { LegalConsentGate, LegalModal } from "./LegalModal";
import { CURRENT_LEGAL_VERSION } from "../legal/legalContent";
import { useApp, DEFAULT_SETTINGS } from "../state/useApp";
import { bridge } from "../bridge";

vi.mock("../bridge", () => ({
  bridge: {
    settingsSave: vi.fn(async () => ({}) as Record<string, unknown>),
  },
}));

describe("LegalModal & LegalConsentGate", () => {
  beforeEach(() => {
    vi.mocked(bridge.settingsSave).mockClear();
    useApp.setState({
      settings: {
        ...DEFAULT_SETTINGS,
        language: "zh",
        onboarded: true,
        legalAcceptedVersion: undefined,
        legalAcceptedAt: undefined,
      },
    });
  });

  it("renders all three legal tabs and switches between disclaimer, privacy, and open-source licenses", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <LegalModal open initialTab="disclaimer" onClose={onClose} />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("legal-modal")).toBeInTheDocument();
    expect(screen.getByText(/WH_KEYBOARD_LL/)).toBeInTheDocument();
    expect(screen.getByText(/中华人民共和国民法典/)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /隐私与本地数据/ }));
    expect(screen.getByText(/latest\.yml/)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /开源与字体许可/ }));
    expect(screen.getByText(/SIL Open Font License 1\.1/)).toBeInTheDocument();
    expect(screen.getByText(/Johannes Passing/)).toBeInTheDocument();
  });

  it("blocks upgrade consent gate until checkbox is ticked, then persists version & timestamp", async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider theme={theme}>
        <LegalConsentGate />
      </ThemeProvider>,
    );

    const acceptBtn = screen.getByTestId("legal-gate-accept");
    expect(acceptBtn).toBeDisabled();

    await user.click(screen.getByTestId("legal-gate-checkbox"));
    expect(acceptBtn).not.toBeDisabled();

    await user.click(acceptBtn);
    expect(bridge.settingsSave).toHaveBeenCalledWith(
      expect.objectContaining({
        legalAcceptedVersion: CURRENT_LEGAL_VERSION,
        legalAcceptedAt: expect.any(Number),
      }),
    );
    expect(useApp.getState().settings.legalAcceptedVersion).toBe(CURRENT_LEGAL_VERSION);
  });
});
