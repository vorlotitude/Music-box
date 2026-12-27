// @vitest-environment jsdom
/**
 * Updates panel.
 *
 * The rule this test protects: nothing updates on its own. The card only talks
 * to the main process after a click, and each phase renders the one action that
 * makes sense (check → download → restart).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { ThemeProvider } from "styled-components";
import { theme } from "../theme";
import { UpdateCard } from "./UpdateCard";
import { bridge, type UpdateState } from "../bridge";

const IDLE: UpdateState = { phase: "idle", currentVersion: "0.1.0" };

let listeners: ((s: UpdateState) => void)[] = [];

vi.mock("../bridge", () => ({
  bridge: {
    updateState: vi.fn(async () => ({ phase: "idle", currentVersion: "0.1.0" })),
    checkUpdate: vi.fn(async () => ({ phase: "none", currentVersion: "0.1.0" })),
    downloadUpdate: vi.fn(async () => ({ phase: "downloading", currentVersion: "0.1.0", percent: 0 })),
    installUpdate: vi.fn(async () => true),
    onUpdateState: (cb: (s: UpdateState) => void) => {
      listeners.push(cb);
      return () => {
        listeners = listeners.filter((l) => l !== cb);
      };
    },
  },
}));

function renderCard() {
  return render(
    <ThemeProvider theme={theme}>
      <UpdateCard />
    </ThemeProvider>,
  );
}

function push(state: UpdateState) {
  for (const l of listeners) l(state);
}

describe("UpdateCard", () => {
  beforeEach(() => {
    listeners = [];
    vi.mocked(bridge.updateState).mockResolvedValue(IDLE);
    vi.mocked(bridge.checkUpdate).mockClear();
    vi.mocked(bridge.downloadUpdate).mockClear();
    vi.mocked(bridge.installUpdate).mockClear();
  });

  it("never contacts the feed before a click", async () => {
    renderCard();
    expect(await screen.findByText(/Not checked yet/i)).toBeInTheDocument();
    expect(bridge.checkUpdate).not.toHaveBeenCalled();
  });

  it("checks when asked and reports the result", async () => {
    const user = userEvent.setup();
    renderCard();
    await screen.findByText(/Not checked yet/i);

    await user.click(screen.getByRole("button", { name: /check for updates/i }));
    expect(bridge.checkUpdate).toHaveBeenCalledTimes(1);

    push({ phase: "none", currentVersion: "0.1.0" });
    expect(await screen.findByText(/latest version/i)).toBeInTheDocument();
  });

  it("offers a download for a newer version, then a restart", async () => {
    const user = userEvent.setup();
    renderCard();
    await screen.findByText(/Not checked yet/i);

    push({ phase: "available", currentVersion: "0.1.0", version: "0.2.0" });
    expect(await screen.findByText(/0\.2\.0/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /download update/i }));
    expect(bridge.downloadUpdate).toHaveBeenCalledTimes(1);

    push({ phase: "downloaded", currentVersion: "0.1.0", version: "0.2.0", percent: 100 });
    const restart = await screen.findByRole("button", { name: /restart and install/i });
    await user.click(restart);
    expect(bridge.installUpdate).toHaveBeenCalledTimes(1);
  });

  it("shows the version and explains when the build cannot self-update", async () => {
    vi.mocked(bridge.updateState).mockResolvedValue({ phase: "unsupported", currentVersion: "0.1.0" });
    renderCard();
    expect(await screen.findByText(/0\.1\.0/)).toBeInTheDocument();
    expect(screen.getByText(/installed build only/i)).toBeInTheDocument();
  });

  it("surfaces a failed check instead of hiding it", async () => {
    renderCard();
    await screen.findByText(/Not checked yet/i);
    push({ phase: "error", currentVersion: "0.1.0", message: "offline" });
    expect(await screen.findByText(/no network connection/i)).toBeInTheDocument();
  });
});
