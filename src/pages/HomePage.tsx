import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import {
  Activity,
  Rows3,
  Zap,
  Crosshair,
  Library,
  SlidersHorizontal,
  ArrowUpRight,
  Play,
  Square,
} from "lucide-react";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { navigateTo } from "../navBus";
import { Button, Card, Pill, StoryStage } from "../components/ui";
import { emitWorldBurst } from "../components/NarrativeWorld";
import { pickRecordCover } from "../assets/covers";
import { isLockedBuild } from "../bridge";
import dayjs from "dayjs";
import { useT } from "../i18n";
import type { GameEventType } from "@core/events/GameEvent";

const TEST_EVENTS: readonly [string, GameEventType, string][] = [
  ["ROUND WIN", "ROUND_WIN", "#d8ff00"],
  ["ROUND LOSS", "ROUND_LOSS", "#ff4655"],
  ["ROUND START", "ROUND_START", "#ffbe2e"],
  ["KILL", "PLAYER_KILL", "#ff5a1f"],
  ["DEATH", "PLAYER_DEATH", "#ff4655"],
  ["HEADSHOT", "HEADSHOT_KILL", "#d8ff00"],
  ["ASSIST", "PLAYER_ASSIST", "#18e0c2"],
  ["MVP", "MVP", "#d8ff00"],
  ["CLUTCH", "CLUTCH", "#18e0c2"],
  ["GRENADE", "GRENADE_THROW", "#ff5a1f"],
  ["FLASH", "FLASH_THROW", "#ffbe2e"],
  ["SMOKE", "SMOKE_THROW", "#18e0c2"],
  ["BOMB PLANT", "BOMB_PLANTED", "#ff5a1f"],
  ["BOMB DEFUSE", "BOMB_DEFUSED", "#d8ff00"],
  ["MATCH POINT", "MATCH_POINT", "#ffbe2e"],
];

export function HomePage() {
  const t = useT();
  const session = useApp((s) => s.session);
  const assets = useApp((s) => s.assets);
  const boxes = useApp((s) => s.boxes);
  const rules = useApp((s) => s.rules);
  const log = useApp((s) => s.log);
  const gameConnected = useApp((s) => s.gameConnected);
  const paused = useApp((s) => s.paused);
  const playing = useApp((s) => s.playing);
  const gameName = "CS2";

  const [firedEvent, setFiredEvent] = useState<string | null>(null);
  const firedTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (firedTimer.current !== null) window.clearTimeout(firedTimer.current);
    };
  }, []);

  const activeBox = boxes.filter((b) => b.enabled)[0];
  const activeRules = (activeBox?.rules ?? [])
    .map((id) => rules.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => !!r);
  const enabledRules = activeRules.filter((r) => r.enabled);

  const rounds = session.wins + session.losses;
  const winRate = rounds > 0 ? Math.round((session.wins / rounds) * 100) : 0;
  const kd = session.deaths > 0 ? (session.kills / session.deaths).toFixed(1) : session.kills.toFixed(1);

  const stats: { label: string; value: number | string; kind: "ok" | "bad" | "accent" }[] = [
    { label: t("home.kills"), value: session.kills, kind: "accent" },
    { label: t("home.deaths"), value: session.deaths, kind: "bad" },
    { label: t("home.wins"), value: session.wins, kind: "ok" },
    { label: t("home.losses"), value: session.losses, kind: "bad" },
  ];

  const live = !!playing && !paused;
  const heroCover = pickRecordCover(activeBox?.id ?? "mirage", 0);

  const fireTestEvent = (type: GameEventType, color: string, clientX?: number, clientY?: number) => {
    emitWorldBurst(clientX, clientY, color);
    controllerRef.current?.testEvent(type);
    setFiredEvent(type);
    if (firedTimer.current !== null) window.clearTimeout(firedTimer.current);
    firedTimer.current = window.setTimeout(() => setFiredEvent(null), 650);
  };

  const triggerDeckSample = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (live) {
      controllerRef.current?.stopAll();
      return;
    }
    const firstRule = enabledRules[0];
    if (firstRule) {
      fireTestEvent(firstRule.event, "#d8ff00", e.clientX, e.clientY);
    } else {
      emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
      navigateTo("/rules");
    }
  };

  return (
    <StoryStage>
      {/* ————————— Neo-Arcade Warm Cream Record Showcase Slab ————————— */}
      <HeroDeck>
        <SleeveStage
          type="button"
          onClick={triggerDeckSample}
          aria-label={live ? t("player.stop") : t("boxes.play")}
          title={live ? t("player.stop") : enabledRules[0] ? prettyEvent(enabledRules[0].event) : t("home.ctaRules")}
        >
          <SpinningCd $live={live} aria-hidden />
          <SleeveArt>
            <img src={heroCover} alt="" />
            <PlayCorner $live={live}>
              {live ? <Square size={15} fill="currentColor" /> : <Play size={16} fill="currentColor" style={{ marginLeft: 2 }} />}
            </PlayCorner>
          </SleeveArt>
        </SleeveStage>

        <HeroCopy>
          <StatusRow>
            <KickerBadge>
              <i />
              <span>{t("home.heroKicker")}</span>
            </KickerBadge>
            <Pill tone={gameConnected ? "ok" : "bad"}>
              {gameConnected ? `● ${t("common.connected")}` : `○ ${t("common.disconnected")}`}
            </Pill>
            {live && (
              <LiveTrackTag className="nowrap">
                {playing?.title}
              </LiveTrackTag>
            )}
          </StatusRow>

          <h1>
            {t("home.heroTitle1")}{" "}
            <em>{t("home.heroTitle2")}</em>
          </h1>

          <HeroSub>{t("home.heroSub")}</HeroSub>

          <HeroActions>
            <Button
              size="md"
              onClick={triggerDeckSample}
            >
              {live ? <Square size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
              {live ? t("player.stop") : t("boxes.play")}
            </Button>
            <Button
              variant="cream"
              size="md"
              onClick={(e) => {
                emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
                navigateTo("/boxes");
              }}
            >
              <Library />
              {t("home.ctaBoxes")}
            </Button>
            <Button
              variant="ghost"
              size="md"
              onClick={(e) => {
                emitWorldBurst(e.clientX, e.clientY, "#ff5a1f");
                navigateTo("/rules");
              }}
            >
              <SlidersHorizontal />
              {t("home.ctaRules")}
            </Button>
          </HeroActions>
        </HeroCopy>
      </HeroDeck>

      {/* ————————— Live Session + Active Record Crate ————————— */}
      <BentoGrid>
        <MetricCard>
          <CardHead>
            <CardLabel>
              <Crosshair size={15} />
              <span>{t("home.sessionTitle", { name: gameName })}</span>
            </CardLabel>
            <Pill tone={gameConnected ? "ok" : "dim"}>{rounds > 0 ? `${rounds} R` : "LIVE"}</Pill>
          </CardHead>

          <SessionBody>
            <WinRing $deg={winRate * 3.6} role="img" aria-label={t("home.winRate")}>
              <div className="core">
                <b>{winRate}%</b>
                <span>{t("home.winRate")}</span>
              </div>
            </WinRing>

            <StatTiles>
              {stats.map((s) => (
                <StatTile key={s.label} $tone={s.kind}>
                  <span>{s.label}</span>
                  <b>{s.value}</b>
                </StatTile>
              ))}
            </StatTiles>
          </SessionBody>

          <SubStrip>
            <div>
              <span>{t("home.rounds")}</span>
              <b>{rounds}</b>
            </div>
            <div>
              <span>{t("home.kd")}</span>
              <b>{kd}</b>
            </div>
            <div>
              <span>{t("home.streak")}</span>
              <b>{session.winStreak}</b>
            </div>
          </SubStrip>
        </MetricCard>

        <MetricCard>
          <CardHead>
            <CardLabel>
              <Activity size={15} />
              <span>{t("home.boxCard")}</span>
            </CardLabel>
            {activeBox && (
              <JumpPill type="button" onClick={() => navigateTo(`/rules?box=${activeBox.id}`)}>
                <span>{enabledRules.length} / {activeRules.length}</span>
                <ArrowUpRight size={13} />
              </JumpPill>
            )}
          </CardHead>

          {activeBox ? (
            <BoxBody>
              <BoxTitle>{activeBox.name.toUpperCase()}</BoxTitle>
              <RuleChips>
                {enabledRules.slice(0, 6).map((r) => {
                  const isFired = firedEvent === r.event;
                  return (
                    <RuleChipBtn
                      key={r.id}
                      type="button"
                      $fired={isFired}
                      onClick={(e) => fireTestEvent(r.event, "#d8ff00", e.clientX, e.clientY)}
                      title={`${t("rules.preview")}: ${prettyEvent(r.event)}`}
                    >
                      <Play size={11} fill="currentColor" />
                      <span>{prettyEvent(r.event)}</span>
                    </RuleChipBtn>
                  );
                })}
                {enabledRules.length > 6 && (
                  <MoreBtn type="button" onClick={() => navigateTo(`/rules?box=${activeBox.id}`)}>
                    +{enabledRules.length - 6} more…
                  </MoreBtn>
                )}
                {enabledRules.length === 0 && <EmptyText>{t("home.boxEmpty")}</EmptyText>}
              </RuleChips>
            </BoxBody>
          ) : (
            <EmptyBox>
              <EmptyText>{t("home.boxEmpty")}</EmptyText>
              <SetupSteps>
                <SetupStep type="button" $done={gameConnected} onClick={() => navigateTo("/games")}>
                  <StepDot $done={gameConnected}>{gameConnected ? "✓" : "1"}</StepDot>
                  <span>{t("home.setupCs2")}</span>
                  <ArrowUpRight size={13} />
                </SetupStep>
                <SetupStep type="button" $done={assets.length > 0} onClick={() => navigateTo("/library")}>
                  <StepDot $done={assets.length > 0}>{assets.length > 0 ? "✓" : "2"}</StepDot>
                  <span>{t("home.setupLib")}</span>
                  <ArrowUpRight size={13} />
                </SetupStep>
                <SetupStep type="button" $done={false} onClick={() => navigateTo("/boxes")}>
                  <StepDot $done={false}>3</StepDot>
                  <span>{t("home.setupBox")}</span>
                  <ArrowUpRight size={13} />
                </SetupStep>
              </SetupSteps>
              <Button size="sm" onClick={() => navigateTo("/boxes")}>
                <Library size={14} /> {t("home.ctaBoxes")}
              </Button>
            </EmptyBox>
          )}
        </MetricCard>
      </BentoGrid>

      {/* ————————— Tactile Sampler Trigger Pad Deck (Dev Mode) ————————— */}
      {!isLockedBuild && (
        <PadCard>
          <DevBar>
            <DevHead>
              <Zap size={15} />
              <b>{t("home.devTitle")}</b>
              <span>{t("home.devSubtitle")}</span>
            </DevHead>
            <PadGrid>
              {TEST_EVENTS.map(([label, type, color]) => {
                const active = firedEvent === type;
                return (
                  <TriggerPad
                    key={type}
                    type="button"
                    $accent={color}
                    $fired={active}
                    onClick={(e) => fireTestEvent(type, color, e.clientX, e.clientY)}
                  >
                    <PadLed $accent={color} $fired={active} />
                    <span className="nowrap">{t("home.testPrefix", { label })}</span>
                  </TriggerPad>
                );
              })}
            </PadGrid>
          </DevBar>
        </PadCard>
      )}

      {/* ————————— Live Event Stream ————————— */}
      <LogCard>
        <TimelineHead>
          <Rows3 size={15} />
          <b>{t("home.logTitle")}</b>
          {log.length > 0 && <TimelineCount>{log.length}</TimelineCount>}
        </TimelineHead>
        <TimelineBody>
          {log.length === 0 && <EmptyText style={{ padding: "8px 2px" }}>{t("home.logEmpty")}</EmptyText>}
          {log.map((e, i) => (
            <TimelineItem key={`${e.ts}-${i}`} $tone={e.kind} $fresh={i === 0}>
              <span className="node" />
              <time>{dayjs(e.ts).format("HH:mm:ss")}</time>
              <span className="kind">{e.kind.toUpperCase()}</span>
              <span className="msg">{e.message}</span>
            </TimelineItem>
          ))}
        </TimelineBody>
      </LogCard>
    </StoryStage>
  );
}

/* ————————————————————————— Cream Vinyl Showcase Hero ————————————————————————— */

const HeroDeck = styled.section`
  margin: 24px 0 22px;
  padding: 28px 34px;
  border-radius: 22px;
  background: #f4f1e8;
  color: #101114;
  border: 2.5px solid #000000;
  box-shadow: 6px 6px 0 #000000;
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  align-items: center;
  gap: 36px;

  @media (max-width: 860px) {
    grid-template-columns: 1fr;
    gap: 22px;
  }
`;

const SpinningCd = styled.span<{ $live: boolean }>`
  position: absolute;
  top: 8px;
  right: -38px;
  width: 182px;
  height: 182px;
  border-radius: 50%;
  background: conic-gradient(from 0deg, #1b1d22, #3c404d, #17191e, #4e5464, #1b1d22);
  border: 2.5px solid #000000;
  display: grid;
  place-items: center;
  animation: spin-slow 9s linear infinite;
  animation-play-state: ${({ $live }) => ($live ? "running" : "paused")};
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);

  &::after {
    content: "";
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: #d8ff00;
    border: 2.5px solid #000000;
  }
`;

const SleeveStage = styled.button`
  position: relative;
  width: 198px;
  height: 198px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;

  &:hover ${SpinningCd} {
    right: -46px;
  }
`;

const SleeveArt = styled.div`
  position: relative;
  z-index: 2;
  width: 198px;
  height: 198px;
  border-radius: 14px;
  overflow: hidden;
  border: 2.5px solid #000000;
  box-shadow: 5px 5px 0 #000000;
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
`;

const PlayCorner = styled.span<{ $live: boolean }>`
  position: absolute;
  right: 10px;
  bottom: 10px;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: ${({ $live }) => ($live ? "#ff5a1f" : "#d8ff00")};
  color: ${({ $live }) => ($live ? "#ffffff" : "#101114")};
  border: 2px solid #000000;
  box-shadow: 2px 2px 0 #000000;
  display: grid;
  place-items: center;
`;

const HeroCopy = styled.div`
  min-width: 0;
  h1 {
    margin-top: 12px;
    font-family: ${({ theme }) => theme.fontDisplay};
    font-size: clamp(26px, 3vw, 38px);
    line-height: 1.15;
    font-weight: 900;
    letter-spacing: -0.03em;
    color: #101114;
    em {
      font-style: normal;
      display: inline-block;
      padding: 0 8px;
      border-radius: 8px;
      background: #d8ff00;
      border: 2px solid #000000;
      box-shadow: 3px 3px 0 #000000;
      color: #101114;
    }
  }
`;

const StatusRow = styled.div`
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
`;

const KickerBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border-radius: 999px;
  background: #101114;
  color: #d8ff00;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #d8ff00;
  }
`;

const LiveTrackTag = styled.span`
  max-width: 220px;
  padding: 3px 10px;
  border-radius: 999px;
  background: #ff5a1f;
  color: #ffffff;
  border: 1.5px solid #000000;
  font-size: 11px;
  font-weight: 800;
`;

const HeroSub = styled.p`
  margin-top: 10px;
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.6;
  max-width: 520px;
  color: #4a4740;
`;

const HeroActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
`;

/* ————————————————————————— Session & Active Crate ————————————————————————— */

const BentoGrid = styled.section`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
  @media (max-width: 860px) {
    grid-template-columns: 1fr;
  }
`;

const MetricCard = styled(Card)`
  display: flex;
  flex-direction: column;
`;

const CardHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 16px;
`;

const CardLabel = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 800;
  color: ${({ theme }) => theme.text};
  svg { color: #d8ff00; }
`;

const JumpPill = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 2px solid #000000;
  background: #262932;
  color: #f6f4ee;
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  box-shadow: 2px 2px 0 #000000;
  transition: transform 0.1s ease, box-shadow 0.1s ease, background 0.14s ease, color 0.14s ease;
  &:hover {
    background: #d8ff00;
    color: #101114;
    transform: translate(-1px, -1px);
    box-shadow: 3px 3px 0 #000000;
  }
`;

const SessionBody = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;
  @media (max-width: 520px) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const WinRing = styled.div<{ $deg: number }>`
  width: 94px;
  height: 94px;
  flex: 0 0 auto;
  border-radius: 50%;
  padding: 6px;
  border: 2px solid #000000;
  background: conic-gradient(
    from -90deg,
    #d8ff00 0deg,
    #ff5a1f ${({ $deg }) => $deg}deg,
    #262932 ${({ $deg }) => $deg}deg,
    #262932 360deg
  );
  .core {
    width: 100%;
    height: 100%;
    border-radius: 50%;
    background: #111215;
    border: 2px solid #000000;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    b {
      font-family: ${({ theme }) => theme.fontDisplay};
      font-size: 18px;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      color: #f6f4ee;
    }
    span {
      font-size: 8.5px;
      font-weight: 700;
      color: ${({ theme }) => theme.textDim};
    }
  }
`;

const StatTiles = styled.div`
  flex: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
`;

const StatTile = styled.div<{ $tone: "ok" | "bad" | "accent" }>`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 13px;
  border-radius: 11px;
  background: #22252d;
  border: 2px solid #000000;
  span {
    font-size: 11.5px;
    font-weight: 700;
    color: ${({ theme }) => theme.textSoft};
  }
  b {
    font-family: ${({ theme }) => theme.fontDisplay};
    font-size: 20px;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
    color: ${({ $tone }) =>
      $tone === "ok" ? "#d8ff00" : $tone === "bad" ? "#ff4655" : "#ff5a1f"};
  }
`;

const SubStrip = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1.5px solid rgba(255, 255, 255, 0.08);
  div {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 11px;
    border-radius: 9px;
    background: #14161b;
    border: 1.5px solid #000000;
    span {
      font-size: 11px;
      font-weight: 600;
      color: ${({ theme }) => theme.textDim};
      white-space: nowrap;
    }
    b {
      font-family: ${({ theme }) => theme.fontDisplay};
      font-size: 14px;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      color: #f6f4ee;
    }
  }
`;

const BoxBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1;
`;

const BoxTitle = styled.div`
  font-family: ${({ theme }) => theme.fontDisplay};
  font-size: 21px;
  font-weight: 900;
  letter-spacing: -0.02em;
  color: #f6f4ee;
`;

const RuleChips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const RuleChipBtn = styled.button<{ $fired: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 13px;
  border-radius: 10px;
  background: ${({ $fired }) => ($fired ? "#d8ff00" : "#262932")};
  border: 2px solid #000000;
  box-shadow: ${({ $fired }) => ($fired ? "1px 1px 0 #000000" : "3px 3px 0 #000000")};
  font-size: 12px;
  font-weight: 800;
  color: ${({ $fired }) => ($fired ? "#101114" : "#f6f4ee")};
  transition: transform 0.1s ease, box-shadow 0.1s ease, background 0.14s ease;
  svg {
    color: ${({ $fired }) => ($fired ? "#101114" : "#d8ff00")};
    flex: 0 0 auto;
  }
  &:hover {
    transform: translate(-1px, -1px);
    box-shadow: 4px 4px 0 #d8ff00;
    border-color: #d8ff00;
  }
  &:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
`;

const MoreBtn = styled.button`
  padding: 7px 12px;
  border-radius: 10px;
  border: 2px dashed #3d414e;
  background: transparent;
  color: ${({ theme }) => theme.textSoft};
  font-size: 12px;
  font-weight: 800;
  &:hover {
    border-color: #d8ff00;
    color: #d8ff00;
  }
`;

const EmptyBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
`;

const SetupSteps = styled.div`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 7px;
`;

const SetupStep = styled.button<{ $done: boolean }>`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 10px;
  border: 2px solid #000000;
  background: ${({ $done }) => ($done ? "#262b1c" : "#22252d")};
  color: #f6f4ee;
  font-size: 12px;
  font-weight: 700;
  text-align: left;
  box-shadow: 2px 2px 0 #000000;
  span { flex: 1; min-width: 0; }
  svg { color: #d8ff00; flex: 0 0 auto; }
  &:hover {
    border-color: #d8ff00;
    transform: translate(-1px, -1px);
    box-shadow: 3px 3px 0 #d8ff00;
  }
`;

const StepDot = styled.i<{ $done: boolean }>`
  font-style: normal;
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  border-radius: 6px;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 900;
  border: 1.5px solid #000000;
  background: ${({ $done }) => ($done ? "#d8ff00" : "#111215")};
  color: ${({ $done }) => ($done ? "#101114" : "#f6f4ee")};
`;

const EmptyText = styled.div`
  color: ${({ theme }) => theme.textDim};
  font-size: 12.5px;
  line-height: 1.6;
`;

/* ————————————————————————— Tactile Sampler Pad Deck ————————————————————————— */

const PadCard = styled(Card)`
  margin-top: 16px;
  padding: 18px 20px;
`;

const DevBar = styled.div``;

const DevHead = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
  color: #d8ff00;
  font-size: 12.5px;
  b { letter-spacing: 0.04em; font-weight: 900; }
  span { color: ${({ theme }) => theme.textDim}; font-weight: 500; }
`;

const PadGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 9px;
  @media (max-width: 980px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  @media (max-width: 620px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const TriggerPad = styled.button<{ $accent: string; $fired: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 11px;
  border-radius: 10px;
  border: 2px solid #000000;
  background: ${({ $accent, $fired }) => ($fired ? $accent : "#22252d")};
  color: ${({ $fired }) => ($fired ? "#101114" : "#f6f4ee")};
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.01em;
  text-align: left;
  box-shadow: ${({ $fired }) => ($fired ? "1px 1px 0 #000000" : "3px 3px 0 #000000")};
  transform: ${({ $fired }) => ($fired ? "translate(2px, 2px)" : "none")};
  transition: transform 0.1s ease, box-shadow 0.1s ease, border-color 0.12s ease, background 0.12s ease;

  &:hover {
    transform: translate(-1px, -1px);
    border-color: ${({ $accent }) => $accent};
    box-shadow: 4px 4px 0 ${({ $accent }) => $accent};
  }
  &:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
`;

const PadLed = styled.i<{ $accent: string; $fired: boolean }>`
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  border: 1px solid #000000;
  background: ${({ $accent, $fired }) => ($fired ? "#101114" : $accent)};
`;

/* ————————————————————————— Live Event Stream ————————————————————————— */

const LogCard = styled(Card)`
  margin-top: 16px;
  padding: 18px 20px;
`;

const TimelineHead = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 800;
  color: ${({ theme }) => theme.text};
  margin-bottom: 10px;
  svg { color: #ff5a1f; }
`;

const TimelineCount = styled.span`
  margin-left: auto;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  background: #d8ff00;
  color: #101114;
  border: 1.5px solid #000000;
`;

const TimelineBody = styled.div`
  max-height: 210px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const TimelineItem = styled.div<{ $tone: string; $fresh?: boolean }>`
  display: grid;
  grid-template-columns: 12px 64px 66px 1fr;
  gap: 10px;
  align-items: center;
  padding: 7px 10px;
  border-radius: 9px;
  font-size: 12px;
  background: ${({ $fresh }) => ($fresh ? "#22252d" : "transparent")};
  border: 1.5px solid ${({ $fresh }) => ($fresh ? "#000000" : "transparent")};
  &:hover { background: #22252d; }
  .node {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${({ $tone }) =>
      $tone === "event"
        ? "#d8ff00"
        : $tone === "rule"
          ? "#ffbe2e"
          : $tone === "audio"
            ? "#ff5a1f"
            : "#7c8190"};
  }
  time {
    color: ${({ theme }) => theme.textDim};
    font-family: ${({ theme }) => theme.fontMono};
    font-variant-numeric: tabular-nums;
    font-size: 11px;
  }
  .kind {
    font-weight: 800;
    font-size: 10px;
    letter-spacing: 0.05em;
    color: ${({ $tone }) =>
      $tone === "event"
        ? "#d8ff00"
        : $tone === "rule"
          ? "#ffbe2e"
          : $tone === "audio"
            ? "#ff5a1f"
            : "#7c8190"};
  }
  .msg {
    color: ${({ theme }) => theme.textSoft};
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

function prettyEvent(e: string): string {
  return e.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
