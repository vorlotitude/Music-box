import { useState } from "react";
import styled, { keyframes } from "styled-components";
import { Activity, Rows3, Zap, Crosshair, Library, SlidersHorizontal, Music2 } from "lucide-react";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { navigateTo } from "../navBus";
import { Grid, Button, Pill } from "../components/ui";
import { LiquidSurface, LiquidButton } from "../components/liquid";
import dayjs from "dayjs";
import { useT } from "../i18n";

const TEST_EVENTS = [
  ["ROUND WIN", "ROUND_WIN"],
  ["ROUND LOSS", "ROUND_LOSS"],
  ["ROUND START", "ROUND_START"],
  ["KILL", "PLAYER_KILL"],
  ["DEATH", "PLAYER_DEATH"],
  ["HEADSHOT", "HEADSHOT_KILL"],
  ["ASSIST", "PLAYER_ASSIST"],
  ["MVP", "MVP"],
  ["CLUTCH", "CLUTCH"],
  ["GRENADE", "GRENADE_THROW"],
  ["FLASH", "FLASH_THROW"],
  ["SMOKE", "SMOKE_THROW"],
  ["BOMB PLANT", "BOMB_PLANTED"],
  ["BOMB DEFUSE", "BOMB_DEFUSED"],
  ["MATCH POINT", "MATCH_POINT"],
] as const;

export function HomePage() {
  const t = useT();
  const session = useApp((s) => s.session);
  const boxes = useApp((s) => s.boxes);
  const rules = useApp((s) => s.rules);
  const log = useApp((s) => s.log);
  const gameConnected = useApp((s) => s.gameConnected);
  const paused = useApp((s) => s.paused);
  const playing = useApp((s) => s.playing);
  const gameName = "CS2";

  const activeBox = boxes.filter((b) => b.enabled)[0];
  const activeRules = (activeBox?.rules ?? [])
    .map((id) => rules.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => !!r);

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

  return (
    <div>
      {/* ——————————————— Hero: the turntable ——————————————— */}
      <Hero radius={26}>
        <Deck aria-hidden>
          <Halo />
          <Disc $spin={live}>
            <span className="ring" />
            <span className="label">
              <em>♪</em>
            </span>
            <span className="hole" />
          </Disc>
          <Floating style={{ top: "18%", right: "30%" }} delay={0}>
            <Music2 size={14} />
          </Floating>
          <Floating style={{ top: "62%", right: "58%" }} delay={0.9}>
            <Music2 size={11} />
          </Floating>
        </Deck>

        <HeroInner>
          <Lead>
            <Kicker>
              <span className="pulse" />
              {t("home.heroKicker")}
              <Pill tone={gameConnected ? "ok" : "bad"}>
                {gameConnected ? `● ${t("common.connected")}` : `○ ${t("common.disconnected")}`}
              </Pill>
            </Kicker>

            <h1>
              {t("home.heroTitle1")}
              <br />
              <em>{t("home.heroTitle2")}</em>
            </h1>
            <Story>{t("home.heroSub")}</Story>

            <Actions>
              <Button size="md" onClick={() => navigateTo("/boxes")}>
                <Library />
                {t("home.ctaBoxes")}
              </Button>
              <Button variant="ghost" size="md" onClick={() => navigateTo("/rules")}>
                <SlidersHorizontal />
                {t("home.ctaRules")}
              </Button>
            </Actions>
          </Lead>
        </HeroInner>
      </Hero>

      <Grid cols={2}>
        <LiquidSurface radius={22} style={{ padding: 18, display: "flex", flexDirection: "column" }}>
          <CardHead>
            <Crosshair size={16} />
            <span>{t("home.sessionTitle", { name: gameName })}</span>
          </CardHead>
          <StatGrid>
            {stats.map((s) => (
              <Stat key={s.label} tone={s.kind}>
                <b>{s.value}</b>
                <span>{s.label}</span>
              </Stat>
            ))}
          </StatGrid>
          <SessionFoot>
            <Ring $deg={winRate * 3.6} role="img" aria-label={t("home.winRate")}>
              <div className="hole">
                <b>{winRate}%</b>
                <span>{t("home.winRate")}</span>
              </div>
            </Ring>
            <MiniStats>
              <div>
                <b>{rounds}</b>
                <span>{t("home.rounds")}</span>
              </div>
              <div>
                <b>{kd}</b>
                <span>{t("home.kd")}</span>
              </div>
              <div>
                <b>{session.winStreak}</b>
                <span>{t("home.streak")}</span>
              </div>
            </MiniStats>
          </SessionFoot>
        </LiquidSurface>

        <LiquidSurface radius={22} style={{ padding: 18 }}>
          <CardHead>
            <Activity size={16} />
            <span>{t("home.boxCard")}</span>
          </CardHead>
          {activeBox ? (
            <div>
              <BoxName>{activeBox.name.toUpperCase()}</BoxName>
              <RuleTicks>
                {activeRules.filter((r) => r.enabled).slice(0, 5).map((r) => (
                  <span key={r.id}>
                    <Pill tone="ok">✓</Pill> {prettyEvent(r.event)}
                  </span>
                ))}
              </RuleTicks>
            </div>
          ) : (
            <Empty>{t("home.boxEmpty")}</Empty>
          )}
        </LiquidSurface>
      </Grid>

      <LiquidSurface radius={20} style={{ margin: "16px 22px 0", padding: "16px 18px" }}>
        <DevBar>
          <DevHead>
            <Zap size={15} />
            <b>{t("home.devTitle")}</b>
            <span>{t("home.devSubtitle")}</span>
          </DevHead>
          <TestRow>
            {TEST_EVENTS.map(([label, type]) => (
              <TestBtn key={type} onClick={() => controllerRef.current?.testEvent(type)}>
                {t("home.testPrefix", { label })}
              </TestBtn>
            ))}
          </TestRow>
        </DevBar>
      </LiquidSurface>

      <LiquidSurface radius={22} style={{ margin: "16px 22px 12px", overflow: "hidden" }}>
        <LogHead>
          <Rows3 size={15} />
          <b>{t("home.logTitle")}</b>
        </LogHead>
        <LogBody>
          {log.length === 0 && <Empty>{t("home.logEmpty")}</Empty>}
          {log.map((e, i) => (
            <LogRow key={i} tone={e.kind}>
              <time>{dayjs(e.ts).format("HH:mm:ss")}</time>
              <span className="kind">{e.kind.toUpperCase()}</span>
              <span>{e.message}</span>
            </LogRow>
          ))}
        </LogBody>
      </LiquidSurface>
    </div>
  );
}

/* ————————————————————————— Hero ————————————————————————— */

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(10px); filter: blur(4px); }
  to   { opacity: 1; transform: none; filter: blur(0); }
`;

const Hero = styled(LiquidSurface)`
  position: relative;
  margin: 14px 14px 0;
  height: clamp(300px, 36vh, 388px);
  overflow: hidden;
  isolation: isolate;
`;

const HeroInner = styled.div`
  position: relative;
  z-index: 2;
  height: 100%;
  display: flex;
  align-items: flex-end;
  padding: 24px 26px;
`;

const Lead = styled.div`
  max-width: 430px;
  animation: ${fadeUp} 0.6s cubic-bezier(0.22, 1, 0.36, 1);
  h1 {
    margin-top: 10px;
    font-family: ${({ theme }) => theme.fontDisplay};
    font-size: clamp(30px, 3.1vw, 46px);
    line-height: 0.92;
    font-weight: 800;
    letter-spacing: -0.035em;
    text-transform: uppercase;
    color: #f8fbff;
    text-shadow: 0 10px 40px rgba(0, 0, 0, 0.55);
    em {
      font-style: normal;
      background: linear-gradient(
        100deg,
        ${({ theme }) => theme.accent},
        ${({ theme }) => theme.accent2} 58%,
        ${({ theme }) => theme.accentWarm}
      );
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      filter: drop-shadow(0 0 20px rgba(125, 242, 197, 0.32));
    }
  }
`;

const Kicker = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: rgba(226, 236, 255, 0.72);
  .pulse {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: ${({ theme }) => theme.accent};
    box-shadow: 0 0 10px ${({ theme }) => theme.accent};
    animation: dot-breathe 2.6s ease-in-out infinite;
  }
`;

const Story = styled.p`
  margin-top: 12px;
  font-size: 13px;
  line-height: 1.62;
  max-width: 392px;
  color: rgba(200, 212, 236, 0.88);
`;

const Actions = styled.div`
  display: flex;
  gap: 10px;
  margin-top: 18px;
  /* the glass layer sits behind the label: keep the buttons above the deck art */
  position: relative;
  z-index: 3;
`;

/** The deck: a glass turntable drawn behind the copy. */
const Deck = styled.div`
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
`;

const Halo = styled.div`
  position: absolute;
  right: -6%;
  top: -34%;
  width: 62%;
  aspect-ratio: 1;
  border-radius: 50%;
  background:
    radial-gradient(closest-side, rgba(125, 242, 197, 0.24), transparent 72%),
    radial-gradient(closest-side at 70% 30%, rgba(139, 141, 255, 0.28), transparent 70%);
  filter: blur(18px);
`;

const spinSlow = keyframes`
  to { transform: rotate(360deg); }
`;

const Disc = styled.div<{ $spin?: boolean }>`
  position: absolute;
  right: -52px;
  top: 50%;
  width: min(330px, 42vh);
  aspect-ratio: 1;
  margin-top: calc(min(330px, 42vh) / -2);
  border-radius: 50%;
  transform-origin: 50% 50%;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background:
    radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.12) 0 1.2%, transparent 1.6%),
    repeating-radial-gradient(
      circle at 50% 50%,
      rgba(255, 255, 255, 0.10) 0 1px,
      rgba(255, 255, 255, 0) 1px 6px
    ),
    conic-gradient(
      from 214deg,
      rgba(125, 242, 197, 0.34),
      rgba(139, 141, 255, 0.30) 38%,
      rgba(255, 162, 107, 0.22) 62%,
      rgba(125, 242, 197, 0.34)
    ),
    radial-gradient(closest-side, #0a0e1c, #05070f 72%, #0b1024);
  box-shadow:
    inset 0 0 70px rgba(0, 0, 0, 0.72),
    0 40px 90px rgba(0, 0, 0, 0.55),
    0 0 0 1px rgba(255, 255, 255, 0.06);
  animation: ${spinSlow} ${({ $spin }) => ($spin ? "9s" : "38s")} linear infinite;

  .ring {
    position: absolute;
    inset: 8%;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.09);
  }
  .label {
    position: absolute;
    inset: 36%;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: conic-gradient(from 140deg, #7df2c5, #8b8dff 52%, #ffa26b 88%, #7df2c5);
    box-shadow:
      inset 0 2px 6px rgba(255, 255, 255, 0.5),
      0 0 42px rgba(125, 242, 197, 0.3);
    em {
      font-style: normal;
      font-size: 26px;
      color: #052018;
      text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
    }
  }
  .hole {
    position: absolute;
    width: 8%;
    height: 8%;
    border-radius: 50%;
    background: #05070f;
    box-shadow: inset 0 0 6px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(255, 255, 255, 0.18);
  }
`;


const float = keyframes`
  0%, 100% { transform: translateY(0) rotate(-6deg); opacity: 0.35; }
  50%      { transform: translateY(-14px) rotate(6deg); opacity: 0.85; }
`;

const Floating = styled.span<{ delay: number }>`
  position: absolute;
  color: ${({ theme }) => theme.accent};
  filter: drop-shadow(0 0 8px rgba(125, 242, 197, 0.7));
  animation: ${float} 7s ease-in-out infinite;
  animation-delay: ${({ delay }) => delay}s;
`;

/* ————————————————————————— Cards ————————————————————————— */

const CardHead = styled.div`
  display: flex; align-items: center; gap: 8px;
  color: ${({ theme }) => theme.textSoft}; font-size: 13px; font-weight: 600;
  margin-bottom: 14px;
`;

const StatGrid = styled.div`
  display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;
`;

const SessionFoot = styled.div`
  display: flex; align-items: center; gap: 22px;
  margin-top: 16px; padding-top: 16px;
  border-top: 1px dashed ${({ theme }) => theme.borderSoft};
`;

/** Win-rate donut: conic aurora arc with a glass core. */
const Ring = styled.div<{ $deg: number }>`
  width: 78px; height: 78px; flex: 0 0 auto;
  border-radius: 50%;
  padding: 4px;
  background: conic-gradient(
    from -90deg,
    #7df2c5 0deg,
    #8b8dff ${({ $deg }) => $deg}deg,
    rgba(255,255,255,0.08) ${({ $deg }) => $deg}deg,
    rgba(255,255,255,0.08) 360deg
  );
  box-shadow: 0 0 26px rgba(125,242,197,0.16), inset 0 1px 0 rgba(255,255,255,0.2);
  .hole {
    width: 100%; height: 100%; border-radius: 50%;
    background: rgba(8, 11, 20, 0.88);
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
    b {
      font-family: ${({ theme }) => theme.fontDisplay}; font-size: 17px; font-weight: 800;
      background: linear-gradient(180deg, #ffffff, #9fe9d0);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    span { font-size: 8.5px; letter-spacing: .08em; color: ${({ theme }) => theme.textDim}; }
  }
`;

const MiniStats = styled.div`
  flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
  div {
    display: flex; flex-direction: column; gap: 2px;
    padding: 10px 12px;
    border-radius: ${({ theme }) => theme.radiusSm};
    background: ${({ theme }) => theme.glass};
    border: 1px solid ${({ theme }) => theme.borderSoft};
    box-shadow: inset 0 1px 0 rgba(255,255,255,0.10);
    b { font-family: ${({ theme }) => theme.fontDisplay}; font-size: 17px; font-weight: 700; }
    span { font-size: 9.5px; letter-spacing: .06em; color: ${({ theme }) => theme.textDim}; text-transform: uppercase; }
  }
`;

const Stat = styled.div<{ tone: "ok" | "bad" | "accent" }>`
  display: flex; flex-direction: column; align-items: flex-start; gap: 2px;
  padding: 12px 14px;
  border-radius: ${({ theme }) => theme.radiusSm};
  background: ${({ theme }) => theme.glass};
  border: 1px solid ${({ theme }) => theme.glassBorder};
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.14);
  b {
    font-size: 28px; font-weight: 800; font-family: ${({ theme }) => theme.fontDisplay};
    background: linear-gradient(180deg, ${({ theme, tone }) =>
      tone === "ok" ? "#8bf5bb, #3ecf87" :
      tone === "bad" ? "#ff9cb2, #ff5c7a" :
      "#a5f7d9, #6df2c5"});
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }
  span { color: ${({ theme }) => theme.textDim}; font-size: 11px; text-transform: uppercase; letter-spacing: .05em; }
`;

const BoxName = styled.div`
  font-family: ${({ theme }) => theme.fontDisplay};
  font-size: 22px; font-weight: 800; letter-spacing: .02em; margin-bottom: 12px;
  background: linear-gradient(90deg, ${({ theme }) => theme.text}, ${({ theme }) => theme.accentWarm});
  -webkit-background-clip: text; -webkit-text-fill-color: transparent;
`;

const RuleTicks = styled.div`
  display: flex; flex-direction: column; gap: 7px;
  span { display: flex; align-items: center; gap: 9px; font-size: 13px; color: ${({ theme }) => theme.textSoft}; }
`;

const Empty = styled.div`
  color: ${({ theme }) => theme.textDim}; font-size: 13px; padding: 8px 0;
`;

const DevBar = styled.div`
  border-radius: 14px;
`;

const DevHead = styled.div`
  display: flex; align-items: center; gap: 8px; margin-bottom: 12px;
  color: ${({ theme }) => theme.accentWarm}; font-size: 12px;
  span { color: ${({ theme }) => theme.textDim}; font-weight: 400; margin-left: 4px; }
`;

const TestBtn = styled(Button).attrs({ variant: "ghost", size: "xs" })`
  font-size: 10.5px; letter-spacing: 0.02em;
`;

const TestRow = styled.div`
  display: flex; flex-wrap: wrap; gap: 8px;
`;

const LogHead = styled.div`
  display: flex; align-items: center; gap: 8px;
  padding: 12px 18px; color: ${({ theme }) => theme.textSoft}; font-size: 12px;
  border-bottom: 1px solid ${({ theme }) => theme.borderSoft};
`;

const LogBody = styled.div`
  max-height: 260px; overflow-y: auto; padding: 6px 14px; font-family: ${({ theme }) => theme.fontBody};
`;

const LogRow = styled.div<{ tone: string }>`
  display: grid; grid-template-columns: 70px 64px 1fr; gap: 10px; align-items: center;
  padding: 7px 4px; font-size: 12px; border-bottom: 1px solid ${({ theme }) => theme.borderSoft};
  &:last-child { border-bottom: none; }
  time { color: ${({ theme }) => theme.textDim}; font-variant-numeric: tabular-nums; }
  .kind {
    font-weight: 700; font-size: 10px; letter-spacing: .04em;
    color: ${({ theme, tone }) =>
      tone === "event" ? theme.accent : tone === "rule" ? theme.warning : tone === "audio" ? theme.success : theme.textDim};
  }
`;

function prettyEvent(e: string): string {
  return e.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
