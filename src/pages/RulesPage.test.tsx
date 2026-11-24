// @vitest-environment jsdom
/**
 * Renderer UI test for the categorized trigger board (RulesPage).
 *
 * Each canonical game event gets its own trigger area, grouped under a few
 * category headings. A trigger holds an ordered list of tracks, a per-trigger
 * "random play" switch, and an enabled switch. All edits persist immediately
 * through the store (and the box reference table).
 */
import { describe, it, expect } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "styled-components";
import { theme } from "../theme";
import { RulesPage } from "./RulesPage";
import { useApp } from "../state/useApp";
import type { MusicBox, Rule } from "@core/rules/Rule";
import type { AudioAsset } from "@core/library/AudioAsset";

const box: MusicBox = {
  id: "box1", name: "CS2 Box", description: "", game: "cs2",
  rules: ["r_win"], volume: 1, createdAt: 1, updatedAt: 1, enabled: true,
};

const winRule: Rule = {
  id: "r_win", name: "回合胜利", game: "cs2", event: "ROUND_WIN",
  conditions: [], action: { type: "PLAY_SEQUENTIAL", assetIds: ["a1", "a2"] },
  priority: 95, cooldownMs: 8000, route: "BOTH", enabled: true,
  createdAt: 1, updatedAt: 1,
};

const asset = (id: string, title: string): AudioAsset => ({
  id, filePath: `/m/${id}.mp3`, title, artist: "", album: "",
  duration: 10, genre: "", tags: [], category: "music",
  volume: 1, favorite: false, addedAt: 1, playCount: 0,
});

function renderPage() {
  useApp.setState({
    ready: true,
    assets: [asset("a1", "Victory"), asset("a2", "Clown")],
    boxes: [box],
    rules: [winRule],
    settings: { ...useApp.getState().settings, language: "en" },
  });
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={["/?box=box1"]}>
        <RulesPage />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

const savedRule = (id: string) => useApp.getState().rules.find((r) => r.id === id);

describe("RulesPage trigger board", () => {
  it("groups triggers by category and lists bound audio in order", () => {
    renderPage();
    expect(screen.getByText("Round result")).toBeInTheDocument();
    expect(screen.getByText("Utility")).toBeInTheDocument();

    const block = screen.getByTestId("event-ROUND_WIN");
    expect(within(block).getByText("回合胜利")).toBeInTheDocument();
    expect(within(block).getByTestId("track-ROUND_WIN-0")).toHaveTextContent("Victory");
    expect(within(block).getByTestId("track-ROUND_WIN-1")).toHaveTextContent("Clown");
    expect(screen.getByText("2 tracks")).toBeInTheDocument();
  });

  it("adds a library track to an empty trigger and attaches a new rule", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.selectOptions(screen.getByTestId("add-ROUND_LOSS"), "a1");

    await waitFor(() => {
      const saved = useApp.getState().rules.find((r) => r.event === "ROUND_LOSS");
      expect(saved?.action).toEqual({ type: "PLAY_AUDIO", assetId: "a1" });
    });
    const bx = useApp.getState().boxes.find((b) => b.id === "box1")!;
    expect(bx.rules).toHaveLength(2);
    expect(within(screen.getByTestId("event-ROUND_LOSS")).getByTestId("track-ROUND_LOSS-0"))
      .toHaveTextContent("Victory");
  });

  it("turns on random playback for a trigger", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByLabelText("回合胜利 Random play"));

    await waitFor(() => {
      expect(savedRule("r_win")!.action).toEqual({ type: "PLAY_RANDOM", assetIds: ["a1", "a2"] });
    });
    expect(screen.getByText(/Random play: one track is picked/)).toBeInTheDocument();
  });

  it("reorders tracks within a trigger", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByLabelText("Move down Victory"));

    await waitFor(() => {
      expect(savedRule("r_win")!.action).toEqual({ type: "PLAY_SEQUENTIAL", assetIds: ["a2", "a1"] });
    });
    expect(screen.getByTestId("track-ROUND_WIN-0")).toHaveTextContent("Clown");
  });

  it("removes the rule once its last track is removed", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByLabelText("Remove Victory"));
    await waitFor(() => {
      expect(savedRule("r_win")!.action).toEqual({ type: "PLAY_AUDIO", assetId: "a2" });
    });

    await user.click(await screen.findByLabelText("Remove Clown"));
    await waitFor(() => {
      expect(savedRule("r_win")).toBeUndefined();
      expect(useApp.getState().boxes.find((b) => b.id === "box1")!.rules).not.toContain("r_win");
    });
  });
});
