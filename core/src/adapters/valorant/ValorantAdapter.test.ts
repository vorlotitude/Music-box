import { describe, it, expect } from "vitest";
import { ValorantAdapter } from "./ValorantAdapter";
import type { ValorantObservation } from "./ValorantAdapter";

const idle: ValorantObservation = { inGame: false };

describe("ValorantAdapter", () => {
  it("edge-triggers GAME_START / GAME_END once per transition", () => {
    const a = new ValorantAdapter();
    expect(a.handleObservation({ inGame: true }).map((e) => e.type)).toEqual(["GAME_START"]);
    expect(a.handleObservation({ inGame: true })).toEqual([]);
    expect(a.handleObservation(idle).map((e) => e.type)).toEqual(["GAME_END"]);
    expect(a.handleObservation(idle)).toEqual([]);
    expect(a.handleObservation({ inGame: true }).map((e) => e.type)).toEqual(["GAME_START"]);
  });

  it("emits PLAYER_KILL only on the rising edge", () => {
    const a = new ValorantAdapter();
    a.handleObservation({ inGame: true });
    expect(a.handleObservation({ inGame: true, kill: true }).map((e) => e.type)).toEqual(["PLAYER_KILL"]);
    expect(a.handleObservation({ inGame: true, kill: true })).toEqual([]);
    expect(a.handleObservation({ inGame: true, kill: false })).toEqual([]);
    expect(a.handleObservation({ inGame: true, kill: true }).map((e) => e.type)).toEqual(["PLAYER_KILL"]);
    expect(a.getSnapshot().kills).toBe(2);
  });

  it("reports a headshot kill as HEADSHOT_KILL instead of PLAYER_KILL", () => {
    const a = new ValorantAdapter();
    a.handleObservation({ inGame: true });
    const events = a.handleObservation({ inGame: true, kill: true, headshot: true });
    expect(events.map((e) => e.type)).toEqual(["HEADSHOT_KILL"]);
    expect(events[0].game).toBe("valorant");
    expect(events[0].context?.headshot).toBe(true);
  });

  it("emits PLAYER_DEATH on the rising edge and counts deaths", () => {
    const a = new ValorantAdapter();
    a.handleObservation({ inGame: true });
    expect(a.handleObservation({ inGame: true, death: true }).map((e) => e.type)).toEqual(["PLAYER_DEATH"]);
    expect(a.handleObservation({ inGame: true, death: true })).toEqual([]);
    expect(a.getSnapshot().deaths).toBe(1);
  });

  it("fires one ROUND_WIN per banner appearance and re-arms between rounds", () => {
    const a = new ValorantAdapter();
    a.handleObservation({ inGame: true });
    expect(a.handleObservation({ inGame: true, roundWin: true }).map((e) => e.type)).toEqual(["ROUND_WIN"]);
    expect(a.handleObservation({ inGame: true, roundWin: true })).toEqual([]);
    expect(a.handleObservation({ inGame: true })).toEqual([]);
    expect(a.handleObservation({ inGame: true, roundWin: true }).map((e) => e.type)).toEqual(["ROUND_WIN"]);
    const snap = a.getSnapshot();
    expect(snap.wins).toBe(2);
    expect(snap.roundsWon).toBe(2);
  });

  it("tracks losses separately", () => {
    const a = new ValorantAdapter();
    a.handleObservation({ inGame: true });
    expect(a.handleObservation({ inGame: true, roundLoss: true }).map((e) => e.type)).toEqual(["ROUND_LOSS"]);
    expect(a.getSnapshot().losses).toBe(1);
    expect(a.getSnapshot().winStreak).toBe(0);
    expect(a.getSnapshot().lossStreak).toBe(1);
  });

  it("ignores HUD signals while out of game", () => {
    const a = new ValorantAdapter();
    expect(a.handleObservation({ inGame: false, kill: true, roundWin: true })).toEqual([]);
  });

  it("resets the match snapshot on a new GAME_START", () => {
    const a = new ValorantAdapter();
    a.handleObservation({ inGame: true });
    a.handleObservation({ inGame: true, kill: true, roundWin: true });
    expect(a.getSnapshot().kills).toBe(1);
    a.handleObservation(idle);
    a.handleObservation({ inGame: true });
    expect(a.getSnapshot().kills).toBe(0);
    expect(a.getSnapshot().wins).toBe(0);
  });
});
