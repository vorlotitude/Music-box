import {
  UniversalGameEvent,
  GameEventType,
  GameId,
  SessionSnapshot,
} from "../../events/GameEvent";
import { BaseGameAdapter, AdapterState } from "../GameAdapter";
import { legalNotesFor } from "../legalNotes";

/**
 * CS2 Game State Integration (GSI) adapter.
 *
 * CS2 GSI is Valve's official, HTTP-push, non-invasive status interface:
 * the game POSTs a JSON snapshot to a local listener when the user opts in by
 * placing a `gamestate_integration_*.cfg` file. It requires NO injection, NO
 * memory reading and NO anti-cheat bypass — purely a supplementary state push.
 *
 * This adapter is a pure parser/mapper: it turns GSI payloads into canonical
 * UniversalGameEvents. The HTTP server that receives the payloads lives in the
 * platform layer (electron/main) and calls `handlePayload`.
 */

type TeamId = "CT" | "T" | "" | "Spectator";

interface TeamScore {
  score?: number;
  map_score?: number;
}

interface Cs2Payload {
  round?: {
    phase?: string;
    win_team?: string;
    bomb?: string;
    round?: number;
  };
  player?: {
    team?: string;
    /** Own steamid (needs `player_id` in the GSI cfg); identifies the watched player. */
    steamid?: string;
    activity?: string;
    state?: {
      health?: number;
      round_kills?: number;
      round_killhs?: number;
      round_totalkills?: number;
      kill?: number;
      death?: number;
    };
    /** Current-held weapons; grenades carry an ammo_reserve that decrements on throw. */
    weapons?: Record<string, { name?: string; ammo_reserve?: number }>;
    /** Cumulative match stats (needs `player_match_stats` in the GSI cfg). */
    match_stats?: {
      kills?: number;
      assists?: number;
      deaths?: number;
      mvps?: number;
      score?: number;
    };
  };
  /** Every player in the lobby (optic: allplayers_state). Used to detect CLUTCH. */
  allplayers?: Record<string, { team?: string; state?: { health?: number } }>;
  map?: {
    phase?: string;
    round?: number;
    mode?: string;
    team_ct?: TeamScore;
    team_t?: TeamScore;
    team_ct_side?: string;
  };
}

export interface BeginRoundOptions {
  healthThreshold?: number;
  /** Rounds to win a match (match point = roundsToWin - 1). Default competitive = 13. */
  roundsToWin?: number;
  /** Max ms between consecutive kills to consider the streak linked. Default 10s. */
  killStreakWindowMs?: number;
}

export class CS2Adapter extends BaseGameAdapter {
  id: GameId = "cs2";
  name = "CS2";
  state: AdapterState = "disconnected";

  readonly legalNotes = legalNotesFor("cs2");

  private prev: {
    roundPhase?: string;
    winTeam?: string;
    playerKills?: number;
    /** Headshot kills accumulated in the current round (GSI round_killhs). */
    playerKillHs?: number;
    /** Last seen round number, used to restart per-round kill slots. */
    roundNo?: number;
    playerHealth?: number;
    mapRound?: number;
    mapPhase?: string;
    mapTeamCtSide?: string;
    bomb?: string;
    roundLocked?: boolean;
    myScore?: number;
    matchPoint?: boolean;
    killStreak?: number;
    lastKillTime?: number;
    /** Whether the loadout tracker has a persisted snapshot of last-seen weapons. */
    prevGrenades?: Record<string, number>;
    /** Cumulative MVP count (player.match_stats.mvps); a rise marks us as round MVP. */
    playerMvps?: number;
    /** Our team won a round but the MVP award has not been observed yet. */
    roundWinPending?: boolean;
    /** Our own steamid, latched at moments where the watched player can only be us. */
    selfSteamid?: string;
    /** Edge-trigger guard so CLUTCH fires once per round (reset on freezetime). */
    clutchFired?: boolean;
    /** Last seen player side, used to latch the halftime swap. */
    playerTeam?: string;
    /** Set once a halftime swap is seen so the second half isn't a new GAME_START. */
    halftimeSeen?: boolean;
  } = {};
  private session: SessionSnapshot = {
    kills: 0, deaths: 0, assists: 0, wins: 0, losses: 0,
    roundsWon: 0, roundsLost: 0, winStreak: 0, lossStreak: 0,
    health: 100, matchPoint: false, gamePhase: "unknown",
  };
  private opts: BeginRoundOptions = { healthThreshold: 25, roundsToWin: 13, killStreakWindowMs: 10000 };
  private seq = 0;

  shouldRestartOnRound = false;

  async initialize(): Promise<void> {
    this.state = "connected"; // set by server when a push arrives; we optimistically mark connected
  }

  async shutdown(): Promise<void> {
    this.state = "disconnected";
  }

  async checkConnection(): Promise<AdapterState> {
    return this.state;
  }

  configure(config: Record<string, unknown> & BeginRoundOptions): void {
    if (typeof config.healthThreshold === "number") {
      this.opts.healthThreshold = config.healthThreshold;
    }
    if (typeof config.roundsToWin === "number" && config.roundsToWin > 1) {
      this.opts.roundsToWin = config.roundsToWin;
    }
    if (typeof config.killStreakWindowMs === "number" && config.killStreakWindowMs > 0) {
      this.opts.killStreakWindowMs = config.killStreakWindowMs;
    }
  }

  getSnapshot(): SessionSnapshot {
    return { ...this.session };
  }

  /** Manual test injection (dev mode). Events are emitted immediately. */
  triggerTestEvent(type: string): void {
    const normalized = normalizeTestType(type);
    this.emit(this.make(normalized));
  }

  getRawState(): unknown {
    return this.prev;
  }

  /**
   * Consume a GSI payload and emit any normalized events resulting from the
   * transition. Payloads that carry no new information produce no events
   * (avoids spurious triggering & keeps cooldowns sane).
   */
  handlePayload(payload: Cs2Payload): UniversalGameEvent[] {
    const events: UniversalGameEvent[] = [];
    const round = payload.round ?? {};
    const player = payload.player ?? {};
    const state = player.state ?? {};
    const p = this.prev;

    // Identity gate: GSI always reports the *watched* player. After we die we
    // spectate a teammate, so `player` becomes that teammate — its kills, MVP
    // and health must not count as ours (that made ROUND_WIN play right after
    // a teammate's in-game MVP music). Latch our own steamid at moments where
    // the watched player can only be us, then ignore self-only signals when a
    // different steamid shows up. Without `player_id` in the GSI cfg there is
    // no steamid at all, and we keep the old behaviour (isSelf = true).
    if (
      player.steamid &&
      (round.phase === "freezetime" ||
        payload.map?.phase === "warmup" ||
        player.activity === "menu")
    ) {
      p.selfSteamid = player.steamid;
    }
    const isSelf = !p.selfSteamid || !player.steamid || player.steamid === p.selfSteamid;

    // A new round started: last round's MVP award arrived too late, and the
    // in-game MVP music has already played — drop the pending win instead of
    // playing our own music a second time during freezetime.
    if (round.phase === "freezetime") p.roundWinPending = false;

    // MVP detection: `player.match_stats.mvps` is cumulative. A rise means we
    // were just named round MVP. ROUND_WIN is only played when this happens, so
    // a pending win (award not received yet) is resolved on the next payloads
    // before the next round starts.
    const mvps = player.match_stats?.mvps;
    let mvpRose =
      isSelf &&
      typeof mvps === "number" &&
      typeof p.playerMvps === "number" &&
      mvps > p.playerMvps;
    if (mvpRose && p.roundWinPending) {
      p.roundWinPending = false;
      events.push(this.make("ROUND_WIN"));
      mvpRose = false;
    }

    // CLUTCH detection: when we are the only surviving player on our team in a
    // live round (a "1vX" situation). Edge-triggered once per round via
    // `clutchFired`, which freezetime armed the next round. Uses only the
    // opt-in `allplayers_state` GSI optic — no memory reads, no injection.
    const allPlayers = payload.allplayers;
    if (allPlayers && isSelf && (round.phase === "live" || round.phase === "bomb")) {
      const ourTeam = (player.team || "CT") as TeamId;
      let aliveOnTeam = 0;
      for (const ap of Object.values(allPlayers)) {
        if (!ap || ap.team !== ourTeam) continue;
        if (typeof ap.state?.health === "number" && ap.state.health > 0) aliveOnTeam += 1;
      }
      const selfAlive = typeof state.health === "number" ? state.health > 0 : true;
      // ≤1 accounts for GSI including the watched player in `allplayers`.
      if (selfAlive && aliveOnTeam <= 1 && !p.clutchFired) {
        p.clutchFired = true;
        events.push(this.make("CLUTCH", { teammatesActive: aliveOnTeam - (selfAlive && aliveOnTeam > 0 ? 1 : 0) }));
      }
    }

    // Halftime detection: CS2 swaps the watched player's side at halftime and
    // then goes intermission -> live, which otherwise looks exactly like a new
    // match. Latch the swap so GAME_START is not re-emitted (the start sound
    // would play again on the second half).
    const playerTeam = player.team ?? "";
    const phaseNow = payload.map?.phase ?? p.mapPhase ?? "";
    const matchInProgress = phaseNow === "live" || phaseNow === "matchlive" || phaseNow === "intermission";
    const teamsSwapped =
      matchInProgress &&
      (playerTeam === "CT" || playerTeam === "T") &&
      (p.playerTeam === "CT" || p.playerTeam === "T") &&
      playerTeam !== p.playerTeam;
    if (teamsSwapped && !p.halftimeSeen) {
      p.halftimeSeen = true;
      events.push(this.make("HALFTIME"));
    }
    if (playerTeam === "CT" || playerTeam === "T") p.playerTeam = playerTeam;

    // Map / match transitions
    const mapPhase = payload.map?.phase;
    if (mapPhase && mapPhase !== p.mapPhase) {
      if (
        (mapPhase === "live" || mapPhase === "matchlive") &&
        p.mapPhase !== "live" &&
        p.mapPhase !== "matchlive" &&
        p.mapPhase !== "gameover" &&
        !p.halftimeSeen
      ) {
        // Entering live play from a non-live phase = a new match started.
        this.resetSession();
        events.push(this.make("GAME_START"));
      }
      if (mapPhase === "gameover") {
        events.push(this.make("GAME_END"));
        this.session = { ...this.session, gamePhase: "gameover" };
        p.playerTeam = "";
        p.halftimeSeen = false;
        // The final round only plays GAME_END; never resolve a pending win.
        p.roundWinPending = false;
      }
      if (mapPhase === "warmup") {
        // A fresh warmup means a fresh match: forget the previous side swap.
        p.playerTeam = "";
        p.halftimeSeen = false;
      }
      p.mapPhase = mapPhase;
    }

    // Round transitions
    const newPhase = round.phase ?? p.roundPhase;
    if (newPhase && newPhase !== p.roundPhase) {
      if (newPhase === "freezetime" && p.roundPhase !== "live" && p.roundPhase !== "bomb") {
        // New round beginning (brand new phase entering freezetime).
        events.push(this.make("ROUND_START"));
        events.push(this.make("FREEZETIME_START"));
        this.session = { ...this.session, gamePhase: "freezetime" };
        // Re-arm round-outcome detection for the upcoming round.
        p.roundLocked = false;
        p.winTeam = "";
        // A fresh round resets the current kill streak and per-round kill count.
        p.killStreak = 0;
        p.lastKillTime = undefined;
        p.playerKills = 0;
        p.playerKillHs = 0;
        // A new round means last round's MVP was never awarded to us.
        p.roundWinPending = false;
        // Re-arm CLUTCH edge-trigger for the upcoming round.
        p.clutchFired = false;
      }
      if (newPhase === "live" && (p.roundPhase === "freezetime")) {
        this.session.gamePhase = "live";
      }
      if (newPhase === "over") {
        this.session.gamePhase = "over";
      }
      p.roundPhase = newPhase;
    }

    const ctSide = payload.map?.team_ct_side;
    if (ctSide && p.mapTeamCtSide && ctSide !== p.mapTeamCtSide && !p.halftimeSeen) {
      p.halftimeSeen = true;
      events.push(this.make("HALFTIME"));
    }
    if (ctSide) p.mapTeamCtSide = ctSide;

    // Round outcome via win_team
    const winTeam = round.win_team;
    if (winTeam && winTeam !== "" && winTeam !== p.winTeam && !p.roundLocked) {
      const ourTeam = player.team ?? ("CT" as TeamId);
      if (ourTeam && ourTeam !== "" && ourTeam !== "Spectator") {
        const won = winTeam === ourTeam;
        this.applyOutcome(won);
        // The last round of a match must only play the GAME_END sound. Suppress
        // ROUND_WIN / ROUND_LOSS when the winner has reached the match-winning
        // score or GSI already flipped map.phase to gameover.
        const winnerScore =
          winTeam === "CT"
            ? payload.map?.team_ct?.score ?? payload.map?.team_ct?.map_score
            : winTeam === "T"
              ? payload.map?.team_t?.score ?? payload.map?.team_t?.map_score
              : undefined;
        const matchOver =
          p.mapPhase === "gameover" ||
          (typeof winnerScore === "number" && winnerScore >= (this.opts.roundsToWin ?? 13));
        if (matchOver) {
          // Final round: only GAME_END plays, never a round result.
          p.roundWinPending = false;
        } else if (!won) {
          events.push(this.make("ROUND_LOSS"));
        } else if (mvpRose) {
          // The MVP counter rose in this same payload → we are the round MVP.
          events.push(this.make("ROUND_WIN"));
        } else {
          // Wait for the MVP award; resolved by a later payload before the next
          // round starts, otherwise the win stays silent.
          p.roundWinPending = true;
        }
      }
      p.winTeam = winTeam;
      p.roundLocked = true;
    }

    // Kill detection: round_kills increased (GSI reports the watched player's
    // own stats, so only our kills count).
    // Restart the round kill numbering when GSI reports a new round number,
    // even if we never observed the freezetime/over transition.
    const roundNo = round.round;
    if (typeof roundNo === "number" && typeof p.roundNo === "number" && roundNo !== p.roundNo) {
      p.playerKills = 0;
      p.playerKillHs = 0;
      p.killStreak = 0;
      p.lastKillTime = undefined;
    }
    if (typeof roundNo === "number") p.roundNo = roundNo;
    const kills = state.round_kills ?? 0;
    if (isSelf && typeof p.playerKills === "number" && kills < p.playerKills) {
      // The round counter went backwards without a visible round bump — treat
      // it as a fresh round so numbering restarts from 1.
      p.playerKills = 0;
      p.playerKillHs = 0;
    }
    if (isSelf && typeof p.playerKills === "number" && kills > p.playerKills) {
      const prevHs = p.playerKillHs ?? 0;
      const hs = state.round_killhs ?? prevHs;
      const newKills = kills - p.playerKills;
      const newHs = Math.max(0, hs - prevHs);
      // A single freshly-added headshot is reported as HEADSHOT_KILL only, so
      // the 1..5 round-kill sounds stay silent for it.
      const headshot = newKills === 1 && newHs > 0;
      if (!headshot) {
        // Per-round kill slots: 1..4 exact, 5 covers the 5th kill and beyond.
        for (let n = p.playerKills + 1; n <= kills; n += 1) {
          const tier = Math.min(n, 5);
          events.push(this.make(`ROUND_KILL_${tier}` as GameEventType, { roundKills: n }));
        }
      }
      events.push(
        this.make(headshot ? "HEADSHOT_KILL" : "PLAYER_KILL", { roundKills: kills, headshot }),
      );
      this.session = {
        ...this.session,
        kills: this.session.kills + (kills - p.playerKills),
      };
      // Streak: consecutive kills within a short window (reset on death/round).
      const now = Date.now();
      if (typeof p.lastKillTime === "number" && now - p.lastKillTime <= (this.opts.killStreakWindowMs ?? 10_000)) {
        p.killStreak = (p.killStreak ?? 1) + 1;
      } else {
        p.killStreak = 1;
      }
      p.lastKillTime = now;
      if (p.killStreak >= 2) {
        events.push(this.make("MULTIKILL", { streak: p.killStreak }));
      }
      if (p.killStreak >= 3) {
        events.push(this.make("KILLSTREAK", { tier: p.killStreak }));
      }
      if (p.killStreak === 5) events.push(this.make("FIVE_KILL"));
    }
    if (isSelf) {
      p.playerKills = kills;
      p.playerKillHs = state.round_killhs ?? p.playerKillHs ?? 0;
    }

    // Death detection: health dropped to 0 from >0. Only meaningful while the
    // watched player is us (a spectated teammate dying is not our death).
    const health = typeof state.health === "number" ? state.health : p.playerHealth;
    if (isSelf && typeof health === "number") {
      if (typeof p.playerHealth === "number") {
        if (p.playerHealth > 0 && health <= 0) {
          events.push(this.make("PLAYER_DEATH"));
          this.session = {
            ...this.session,
            deaths: this.session.deaths + 1,
          };
          // A death ends any current kill streak.
          p.killStreak = 0;
          p.lastKillTime = undefined;
        }
      }
      // Low HP: emit only when we cross INTO the threshold (edge-triggered),
      // so repeated GSI echoes while staying low don't re-fire the rule.
      const threshold = this.opts.healthThreshold!;
      const crossedIntoLow =
        health > 0 &&
        health <= threshold &&
        (typeof p.playerHealth !== "number" || p.playerHealth > threshold);
      if (crossedIntoLow) {
        events.push(this.make("LOW_HP", { health }));
      }
      this.session.health = health;
      p.playerHealth = health;
    }

    // Bomb objective
    const bomb = round.bomb;
    if (bomb && bomb !== "" && bomb !== p.bomb) {
      if (bomb === "planted") events.push(this.make("BOMB_PLANTED"));
      if (bomb === "defused") events.push(this.make("BOMB_DEFUSED"));
      p.bomb = bomb;
    }

    // Detect grenade throws by ammo reserve decreasing (0 after throw).
    // Tracking is keyed by weapon name, not by the `weapon_N` slot: dropping a
    // weapon shifts every remaining weapon into a new slot, which used to look
    // like a reserve drop and fired grenade sounds on weapon drops/reloads.
    const weapons = payload.player?.weapons;
    if (isSelf && weapons) {
      const grenades: Record<string, number> = {};
      for (const wp of Object.values(weapons)) {
        const name = wp?.name;
        if (!name || typeof wp.ammo_reserve !== "number") continue;
        if (!grenadeEventFor(name)) continue;
        grenades[name] = wp.ammo_reserve;
      }
      const before = p.prevGrenades;
      if (before) {
        for (const [name, reserve] of Object.entries(grenades)) {
          const prevReserve = before[name];
          if (typeof prevReserve !== "number" || reserve >= prevReserve) continue;
          const type = grenadeEventFor(name);
          if (type) events.push(this.make(type));
        }
      }
      p.prevGrenades = grenades;
    }

    // Match point: our team is one round win away from winning the match.
    this.trackMatchPoint(events, (player.team ?? "") as TeamId, payload.map);

    if (isSelf && typeof mvps === "number") p.playerMvps = mvps;

    this.state = "connected";
    // Avoid spamming connected on every echo; keep lastEventTimes meaningful.
    return events;
  }

  /** Emit MATCH_POINT (edge-triggered) when our team reaches roundsToWin - 1. */
  private trackMatchPoint(
    events: UniversalGameEvent[],
    team: TeamId,
    map?: Cs2Payload["map"],
  ): void {
    if (!map) return;
    const myScore =
      team === "T" ? map.team_t?.score ?? map.team_t?.map_score
      : team === "CT" ? map.team_ct?.score ?? map.team_ct?.map_score
      : undefined;
    if (typeof myScore !== "number") return;

    const target = this.opts.roundsToWin!;
    const isMatchPoint = myScore === target - 1;
    if (isMatchPoint && !this.prev.matchPoint) {
      events.push(this.make("MATCH_POINT"));
    }
    this.prev.matchPoint = isMatchPoint;
    this.session = { ...this.session, matchPoint: isMatchPoint };
  }

  /** Reset per-match state when a new GAME_START is detected. */
  private resetSession(): void {
    this.session = {
      kills: 0, deaths: 0, assists: 0, wins: 0, losses: 0,
      roundsWon: 0, roundsLost: 0, winStreak: 0, lossStreak: 0,
      health: 100, matchPoint: false, gamePhase: "live",
    };
    // Mutate in place, not reassign: handlePayload captures a local `p`
    // reference to this.prev, so swapping the object would orphan it and make
    // GAME_START re-fire on every subsequent echo.
    Object.assign(this.prev, {
      winTeam: "", roundLocked: false, playerKills: 0, playerKillHs: 0, myScore: 0, matchPoint: false,
      killStreak: 0, lastKillTime: undefined, halftimeSeen: false,
    });
  }

  private applyOutcome(won: boolean): void {
    if (won) {
      this.session = {
        ...this.session,
        wins: this.session.wins + 1,
        roundsWon: (this.session.roundsWon ?? 0) + 1,
        winStreak: this.session.winStreak + 1,
        lossStreak: 0,
      };
    } else {
      this.session = {
        ...this.session,
        losses: this.session.losses + 1,
        roundsLost: (this.session.roundsLost ?? 0) + 1,
        lossStreak: this.session.lossStreak + 1,
        winStreak: 0,
      };
    }
  }

  private make(type: GameEventType, extra: Record<string, unknown> = {}): UniversalGameEvent {
    return {
      id: `${type}_${this.seq++}_${Date.now()}`,
      game: "cs2",
      type,
      timestamp: Date.now(),
      context: { ...extra, session: { ...this.session } },
    };
  }
}

/** Map a CS2 weapon name to its throw event; null for non-grenade weapons. */
function grenadeEventFor(name: string): GameEventType | null {
  const n = name.toLowerCase();
  if (n.includes("flash") || n.includes("bang")) return "FLASH_THROW";
  if (n.includes("smoke")) return "SMOKE_THROW";
  if (
    n.includes("hegrenade") ||
    n.includes("molotov") ||
    n.includes("incgrenade") ||
    n.includes("decoy") ||
    n.includes("grenade")
  ) {
    return "GRENADE_THROW";
  }
  return null;
}

function normalizeTestType(type: string): GameEventType {
  const upper = type.toUpperCase().replace(/[- ]/g, "_");
  if (upper.includes("MATCH") && upper.includes("POINT")) return "MATCH_POINT";
  if (upper.includes("GAME") && upper.includes("END")) return "GAME_END";
  if (upper.includes("GAME")) return "GAME_START";
  if (upper.includes("ROUND") && upper.includes("WIN")) return "ROUND_WIN";
  if (upper.includes("ROUND") && upper.includes("LOSS")) return "ROUND_LOSS";
  if (upper.includes("ROUND")) return "ROUND_START";
  // ASSIST and HEADSHOT must be matched before the generic KILL branch, since
  // "PLAYER_ASSIST" / "HEADSHOT_KILL" do not normalize to a plain kill.
  if (upper.includes("ASSIST")) return "PLAYER_ASSIST";
  if (upper.includes("HEADSHOT")) return "HEADSHOT_KILL";
  if (upper.includes("KILL")) return "PLAYER_KILL";
  if (upper.includes("DEATH")) return "PLAYER_DEATH";
  if (upper.includes("MVP")) return "MVP" as GameEventType;
  if (upper.includes("GRENADE")) return "GRENADE_THROW";
  if (upper.includes("FLASH")) return "FLASH_THROW";
  if (upper.includes("SMOKE")) return "SMOKE_THROW";
  if (upper.includes("BOMB") && upper.includes("DEFUSE")) return "BOMB_DEFUSED";
  if (upper.includes("BOMB")) return "BOMB_PLANTED";
  if (upper.includes("CLUTCH")) return "CLUTCH";
  return "ROUND_WIN";
}
