import {
  UniversalGameEvent,
  GameEventType,
  GameId,
  SessionSnapshot,
} from "../../events/GameEvent";
import { BaseGameAdapter, AdapterState } from "../GameAdapter";
import { legalNotesFor } from "../legalNotes";

/**
 * VALORANT adapter — passive screen-observation input.
 *
 * Riot exposes no official in-match state API (unlike CS2 GSI), so this adapter
 * consumes *normalized UI observations* produced by the renderer's local
 * capture + template-matching pipeline:
 *
 *   game window (WGC capture) → calibrated HUD probes → ValorantObservation
 *
 * It never injects into the game, never reads game memory, never sends input
 * and never touches game files. The adapter itself is a pure state machine:
 * it edge-triggers canonical events from observations, exactly like CS2Adapter
 * maps GSI payloads.
 */

/**
 * One processed frame from the capture pipeline.
 *
 * Transient UI elements (kill indicator, death overlay, round banner) are
 * reported as `true` while visible. The adapter only reacts to the rising edge,
 * so a banner lingering for several seconds fires exactly once.
 */
export interface ValorantObservation {
  /** In-game HUD is visible (or the user started capture when no HUD probe is set). */
  inGame: boolean;
  /** Round victory banner visible. */
  roundWin?: boolean;
  /** Round defeat banner visible. */
  roundLoss?: boolean;
  /** Personal kill indicator visible (e.g. our agent portrait in the kill feed). */
  kill?: boolean;
  /** Headshot icon visible alongside the kill indicator. */
  headshot?: boolean;
  /** "You were killed" / spectate overlay visible. */
  death?: boolean;
}

interface ValorantPrev {
  inGame: boolean;
  kill: boolean;
  death: boolean;
  /** Round banner currently on screen ("win" / "loss" / null = between rounds). */
  roundResult: "win" | "loss" | null;
}

export class ValorantAdapter extends BaseGameAdapter {
  id: GameId = "valorant";
  name = "VALORANT";
  state: AdapterState = "disconnected";

  readonly legalNotes = legalNotesFor("valorant");

  private prev: ValorantPrev = {
    inGame: false,
    kill: false,
    death: false,
    roundResult: null,
  };
  private session: SessionSnapshot = {
    kills: 0, deaths: 0, assists: 0, wins: 0, losses: 0,
    roundsWon: 0, roundsLost: 0, winStreak: 0, lossStreak: 0,
    gamePhase: "unknown",
  };
  private seq = 0;

  async initialize(): Promise<void> {
    this.state = "connected";
  }

  async shutdown(): Promise<void> {
    this.state = "disconnected";
    this.prev.inGame = false;
  }

  async checkConnection(): Promise<AdapterState> {
    return this.state;
  }

  getSnapshot(): SessionSnapshot {
    return { ...this.session };
  }

  configure(): void {
    // Tunables are owned by the calibration profile in the renderer.
  }

  /**
   * Consume one observation frame and emit any events caused by its rising
   * edges. Repeated frames (identical observations) stay quiet.
   */
  handleObservation(obs: ValorantObservation): UniversalGameEvent[] {
    const events: UniversalGameEvent[] = [];
    const p = this.prev;
    const inGame = obs.inGame === true;

    if (inGame && !p.inGame) {
      this.resetSession();
      p.kill = false;
      p.death = false;
      p.roundResult = null;
      events.push(this.make("GAME_START"));
    } else if (!inGame && p.inGame) {
      events.push(this.make("GAME_END"));
      p.kill = false;
      p.death = false;
      p.roundResult = null;
    }
    p.inGame = inGame;

    // Outside a live match only the session boundary is meaningful.
    if (!inGame) {
      this.state = "disconnected";
      return events;
    }
    this.state = "connected";

    const kill = obs.kill === true;
    if (kill && !p.kill) {
      const headshot = obs.headshot === true;
      this.session = { ...this.session, kills: this.session.kills + 1 };
      events.push(this.make(headshot ? "HEADSHOT_KILL" : "PLAYER_KILL", { headshot }));
    }
    p.kill = kill;

    const death = obs.death === true;
    if (death && !p.death) {
      this.session = { ...this.session, deaths: this.session.deaths + 1 };
      events.push(this.make("PLAYER_DEATH"));
    }
    p.death = death;

    // A round banner stays on screen for several seconds; only the transition
    // from "no banner" to a result counts as one round outcome.
    const result: "win" | "loss" | null = obs.roundWin
      ? "win"
      : obs.roundLoss
        ? "loss"
        : null;
    if (result && result !== p.roundResult) {
      this.applyOutcome(result === "win");
      events.push(this.make(result === "win" ? "ROUND_WIN" : "ROUND_LOSS"));
    }
    p.roundResult = result;

    return events;
  }

  private resetSession(): void {
    this.session = {
      kills: 0, deaths: 0, assists: 0, wins: 0, losses: 0,
      roundsWon: 0, roundsLost: 0, winStreak: 0, lossStreak: 0,
      gamePhase: "inGame",
    };
  }

  private applyOutcome(won: boolean): void {
    this.session = won
      ? {
          ...this.session,
          wins: this.session.wins + 1,
          roundsWon: (this.session.roundsWon ?? 0) + 1,
          winStreak: this.session.winStreak + 1,
          lossStreak: 0,
        }
      : {
          ...this.session,
          losses: this.session.losses + 1,
          roundsLost: (this.session.roundsLost ?? 0) + 1,
          lossStreak: this.session.lossStreak + 1,
          winStreak: 0,
        };
  }

  private make(type: GameEventType, extra: Record<string, unknown> = {}): UniversalGameEvent {
    return {
      id: `${type}_${this.seq++}_${Date.now()}`,
      game: "valorant",
      type,
      timestamp: Date.now(),
      context: { ...extra, session: { ...this.session } },
    };
  }
}
