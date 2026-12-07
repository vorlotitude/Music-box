import styled from "styled-components";
import { Play, Square, Volume2, Pause } from "lucide-react";
import { LiquidButton } from "./liquid";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { useT } from "../i18n";

export function BottomPlayer() {
  const t = useT();
  const playing = useApp((s) => s.playing);
  const paused = useApp((s) => s.paused);
  const setPaused = useApp((s) => s.setPaused);
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);

  const master = settings.masterVolume * 100;
  const spinning = !!playing && !paused;

  return (
    <Bar>
      <NowPlaying>
        {playing ? (
          <>
            <Disc $spin={spinning} title={playing.title}>
              <span className="letter">{playing.title.charAt(0).toUpperCase()}</span>
              <span className="hole" />
            </Disc>
            <Meta>
              <Eq $live={spinning} aria-hidden>
                <i /><i /><i /><i />
              </Eq>
              <div>
                <b className="nowrap">{playing.title}</b>
                <span className="nowrap">{t("player.nowPlaying")}</span>
              </div>
            </Meta>
          </>
        ) : (
          <>
            <Disc dim>
              <span className="letter">{paused ? "⏸" : "♪"}</span>
            </Disc>
            <Meta>
              <div>
                <b>{paused ? t("status.paused") : t("player.idle")}</b>
                <span>{t("player.waiting")}</span>
              </div>
            </Meta>
          </>
        )}
      </NowPlaying>

      <Transport>
        {paused ? (
          <Action onClick={() => void setPaused(false)} title={t("player.resume")}>
            <Play size={16} />
          </Action>
        ) : (
          <Action onClick={() => void setPaused(true)} title={t("player.pauseReaction")}>
            <Pause size={16} />
          </Action>
        )}
        <StopAction
          onClick={() => controllerRef.current?.stopAll()}
          title={t("player.stop")}
          disabled={!playing}
        >
          <Square size={14} />
        </StopAction>
      </Transport>

      <Volume>
        <Volume2 size={16} />
        <input
          type="range"
          min={0}
          max={100}
          value={master}
          onChange={(e) => saveSettings({ masterVolume: Number(e.target.value) / 100 })}
        />
        <span>{Math.round(master)}%</span>
      </Volume>
    </Bar>
  );
}

const Bar = styled.footer`
  height: 76px;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 0 24px;
  gap: 24px;
`;

const NowPlaying = styled.div`
  display: flex; align-items: center; gap: 14px; min-width: 0;
`;

/** Liquid-glass "vinyl": frosted disc with conic sheen, spins while playing. */
const Disc = styled.div<{ dim?: boolean; $spin?: boolean }>`
  position: relative;
  width: 46px; height: 46px;
  border-radius: 50%;
  display: grid; place-items: center;
  background:
    conic-gradient(from 210deg,
      rgba(255,255,255,0.28), rgba(255,255,255,0.05) 25%,
      rgba(255,255,255,0.20) 50%, rgba(255,255,255,0.05) 75%,
      rgba(255,255,255,0.28)),
    linear-gradient(135deg, rgba(125,242,197,0.55), rgba(139,141,255,0.55));
  border: 1px solid rgba(255,255,255,0.35);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.5), 0 6px 18px rgba(0,0,0,0.35);
  animation: ${(p) => (p.$spin ? "spin-slow 5s linear infinite" : "none")};
  .letter { font-weight: 800; font-size: 15px; color: #fff; text-shadow: 0 1px 4px rgba(0,0,0,0.4); }
  .hole {
    position: absolute;
    width: 9px; height: 9px; border-radius: 50%;
    background: rgba(5,6,13,0.85);
    border: 1px solid rgba(255,255,255,0.3);
  }
`;

const Meta = styled.div`
  display: flex; align-items: center; gap: 12px; min-width: 0;
  > div { display: flex; flex-direction: column; min-width: 0; line-height: 1.25; }
  b { font-size: 13px; }
  span { font-size: 11px; color: ${({ theme }) => theme.textDim}; }
`;

/** Tiny equalizer — glass bars that dance while audio is live. */
const Eq = styled.div<{ $live?: boolean }>`
  display: flex; align-items: flex-end; gap: 3px;
  height: 26px; padding: 5px 8px;
  border-radius: 9px;
  background: ${({ theme }) => theme.glass};
  border: 1px solid ${({ theme }) => theme.glassBorder};
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.18);

  i {
    width: 3px; border-radius: 2px;
    background: linear-gradient(180deg, #7df2c5, #8b8dff);
    transform-origin: bottom;
    transform: scaleY(0.3);
    animation: ${(p) => (p.$live ? "eq" : "none")} 0.9s ease-in-out infinite;
  }
  i:nth-child(1) { height: 100%; animation-delay: 0s; }
  i:nth-child(2) { height: 100%; animation-delay: 0.22s; animation-duration: 0.75s; }
  i:nth-child(3) { height: 100%; animation-delay: 0.1s;  animation-duration: 1.05s; }
  i:nth-child(4) { height: 100%; animation-delay: 0.34s; animation-duration: 0.85s; }
`;

const Transport = styled.div`
  display: flex; align-items: center; gap: 12px;
`;

/** Transport controls are ordinary LiquidButtons: glass lens, round. */
const Action = styled(LiquidButton).attrs({ variant: "primary", size: "lg", shape: "circle" })`
  svg { width: 17px; height: 17px; }
`;

const StopAction = styled(LiquidButton).attrs({ variant: "glass", size: "md", shape: "circle" })`
  opacity: ${({ disabled }) => (disabled ? 0.35 : 1)};
  svg { width: 14px; height: 14px; }
`;

const Volume = styled.div`
  display: flex; align-items: center; gap: 10px; justify-self: end;
  color: ${({ theme }) => theme.textSoft};
  span { font-size: 12px; color: ${({ theme }) => theme.textDim}; width: 40px; text-align: right; }
  input[type="range"] { width: 130px; }
`;
