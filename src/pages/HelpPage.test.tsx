// @vitest-environment jsdom
/**
 * Tutorial page.
 *
 * The page is the only in-app explanation a handed-out build ships with, so the
 * test locks down the parts that matter: the three quick-start steps render,
 * the CS2 helper actually calls the same IPC the Games page uses, and a failed
 * lookup says so instead of failing silently.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { ThemeProvider } from "styled-components";
import { MemoryRouter } from "react-router-dom";
import { theme } from "../theme";
import { HelpPage } from "./HelpPage";
import { bridge } from "../bridge";

vi.mock("../bridge", () => ({
  bridge: {
    installCs2Config: vi.fn(async () => ({
      ok: true as const,
      path: "C:/Steam/game/csgo/cfg/gamestate_integration_gmb.cfg",
      cfgDir: "C:/Steam/game/csgo/cfg",
    })),
  },
}));

function renderPage() {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <HelpPage />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

describe("HelpPage", () => {
  beforeEach(() => {
    vi.mocked(bridge.installCs2Config).mockClear();
  });

  it("renders the three quick-start steps", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: /how it works/i })).toBeInTheDocument();
    expect(screen.getByText(/Three steps to your first reaction/i)).toBeInTheDocument();
    expect(screen.getByText(/Connect your game/i)).toBeInTheDocument();
    expect(screen.getByText(/Import your music/i)).toBeInTheDocument();
    expect(screen.getByText(/Turn on a Music Box/i)).toBeInTheDocument();
  });

  it("writes the CS2 config and reports the folder back", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: /write cs2 config/i }));

    expect(bridge.installCs2Config).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/C:\/Steam\/game\/csgo\/cfg/)).toBeInTheDocument();
  });

  it("explains what to do when CS2 cannot be found", async () => {
    vi.mocked(bridge.installCs2Config).mockResolvedValueOnce({
      ok: false,
      reason: "notFound",
      searched: [],
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: /write cs2 config/i }));
    expect(await screen.findByText(/Couldn't locate CS2 automatically/i)).toBeInTheDocument();
  });
});
