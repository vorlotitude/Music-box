import { useRef } from "react";
import styled from "styled-components";
import { Play, Square, Volume2, VolumeX, Pause, Headphones, Mic } from "lucide-react";
import { emitWorldBurst } from "./NarrativeWorld";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { navigateTo } from "../navBus";
import { useT } from "../i18n";

/**
 * Neo-Arcade Record Shop (潮流音像店) Docked Cassette/Vinyl Transport Deck.
 */
export function BottomPlayer() {
  const t = useT();
  const playing = useApp((s) => s.playing);
  const paused = useApp((s) => s.paused);
  const setPaused = useApp((s) => s.setPaused);
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const lastVolRef = useRef(0.9);

  const master = Math.round(settings.masterVolume * 100);
  const spinning = !!playing && !paused;
  const muted = master <= 0;

  const toggleMute = () => {
    if (muted) {
      saveSettings({ masterVolume: Math.max(0.2, lastVolRef.current || 0.9) });
    } else {
      lastVolRef.current = settings.masterVolume;
      saveSettings({ masterVolume: 0 });
    }
  };

  return (
    <DeckFooter $playing={spinning}>
      <DeckInner>
        {/* Left: Vinyl disc & active track metadata */}
        <TrackZone>
          <DiscWrap $playing={spinning}>
            {spinning && <DiscPulse aria-hidden />}
            <Disc $active={!!playing} $spin={spinning}>
              <span className="label">
                {playing ? playing.title.charAt(0).toUpperCase() : paused ? "⏸" : "♪"}
              </span>
            </Disc>
          </DiscWrap>

          <TrackMeta>
            <div className="top">
              {spinning && (
                <Eq aria-hidden>
                  <i /><i /><i /><i />
                </Eq>
              )}
              <b className="nowrap">
                {playing ? playing.title : paused ? t("status.paused") : t("player.idle")}
              </b>
              <StateChip $state={spinning ? "playing" : paused ? "paused" : "idle"}>
                {spinning ? t("common.playing") : paused ? t("status.paused") : t("common.idle")}
              </StateChip>
            </div>
            <span className="sub nowrap">
              {playing ? t("player.nowPlaying") : t("player.waiting")}
            </span>
          </TrackMeta>
        </TrackZone>

        {/* Center: Chunky Physical Push-Down Transport Keys */}
        <TransportZone>
          {paused ? (
            <ReactionBtn
              type="button"
              $paused
              onClick={(e) => {
                emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
                void setPaused(false);
              }}
              title={t("player.resume")}
            >
              <Play size={13} fill="currentColor" />
              <span>{t("player.resume")}</span>
            </ReactionBtn>
          ) : (
            <ReactionBtn
              type="button"
              $paused={false}
              onClick={() => void setPaused(true)}
              title={t("player.pauseReaction")}
            >
              <Pause size={13} />
              <span>{t("player.pauseReaction")}</span>
            </ReactionBtn>
          )}

          <StopBtn
            type="button"
            onClick={() => controllerRef.current?.stopAll()}
            title={t("player.stop")}
            disabled={!playing}
          >
            <Square size={12} fill="currentColor" />
          </StopBtn>
        </TransportZone>

        {/* Right: Output route pill + acid-lime volume bar */}
        <MixerZone>
          <OutputPill
            type="button"
            onClick={() => navigateTo("/audio")}
            title={t("status.output")}
          >
            {settings.outputTarget === "virtualMic" || (settings.outputTarget === "both" && settings.virtualMicInstalled) ? (
              <Mic size={12} />
            ) : (
              <Headphones size={12} />
            )}
            <span>
              {settings.outputTarget === "virtualMic"
                ? t("status.mic")
                : settings.outputTarget === "both" && settings.virtualMicInstalled
                  ? `${t("status.speakers")} + ${t("status.mic")}`
                  : t("status.speakers")}
            </span>
          </OutputPill>

          <VolumeGroup>
            <MuteBtn type="button" onClick={toggleMute} aria-label="Mute">
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </MuteBtn>
            <VolRange
              type="range"
              min={0}
              max={100}
              value={master}
              $pct={master}
              aria-label={t("settings.masterVolume")}
              onChange={(e) => saveSettings({ masterVolume: Number(e.target.value) / 100 })}
            />
            <Pct>{master}%</Pct>
          </VolumeGroup>
        </MixerZone>
      </DeckInner>
    </DeckFooter>
  );
}

const DeckFooter = styled.footer<{ $playing: boolean }>`
  flex: 0 0 auto;
  z-index: 40;
  height: 70px;
  padding: 0 22px;
  background: #15171c;
  border-top: 2px solid ${({ $playing }) => ($playing ? "#d8ff00" : "#000000")};
  transition: border-color 0.2s ease;
`;

const DeckInner = styled.div`
  height: 100%;
  max-width: 1280px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(200px, 1.15fr) auto minmax(240px, 1fr);
  align-items: center;
  gap: 16px;
`;

const TrackZone = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
`;

const DiscWrap = styled.div<{ $playing: boolean }>`
  position: relative;
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
`;

const DiscPulse = styled.span`
  position: absolute;
  inset: -3px;
  border-radius: 50%;
  border: 2px solid #d8ff00;
  pointer-events: none;
  animation: ripple-ring 1.8s ease-out infinite;
`;

const Disc = styled.div<{ $active: boolean; $spin: boolean }>`
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  border: 2px solid #000000;
  background: ${({ $active }) =>
    $active
      ? "radial-gradient(circle, #d8ff00 0 38%, #101114 39% 46%, #2a2d36 47% 72%, #101114 73%)"
      : "radial-gradient(circle, #2a2d36 0 38%, #101114 39% 100%)"};
  box-shadow: 2px 2px 0 #000000;
  animation: ${({ $spin }) => ($spin ? "spin-slow 5s linear infinite" : "none")};

  .label {
    font-weight: 900;
    font-size: 12px;
    color: ${({ $active }) => ($active ? "#101114" : "#b0b4c0")};
  }
`;

const TrackMeta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  .top {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }
  b {
    font-size: 13px;
    font-weight: 800;
    color: ${({ theme }) => theme.text};
  }
  .sub {
    font-size: 11px;
    color: ${({ theme }) => theme.textDim};
  }
`;

const StateChip = styled.span<{ $state: "playing" | "paused" | "idle" }>`
  flex: 0 0 auto;
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 2px 7px;
  border-radius: 6px;
  border: 1.5px solid #000000;
  color: ${({ $state }) =>
    $state === "playing" ? "#101114" : $state === "paused" ? "#ffffff" : "#9ba0ad"};
  background: ${({ $state }) =>
    $state === "playing" ? "#d8ff00" : $state === "paused" ? "#ff5a1f" : "#22252d"};
`;

const Eq = styled.div`
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 12px;
  flex: 0 0 auto;
  i {
    width: 3px;
    border-radius: 2px;
    background: #d8ff00;
    transform-origin: bottom;
    animation: eq 0.78s ease-in-out infinite;
  }
  i:nth-child(1) { height: 100%; animation-delay: 0s; }
  i:nth-child(2) { height: 100%; animation-delay: 0.2s; animation-duration: 0.65s; }
  i:nth-child(3) { height: 100%; animation-delay: 0.1s; animation-duration: 0.9s; }
  i:nth-child(4) { height: 100%; animation-delay: 0.3s; animation-duration: 0.72s; }
`;

const TransportZone = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
`;

const ReactionBtn = styled.button<{ $paused: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 16px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 800;
  white-space: nowrap;
  border: 2px solid #000000;
  background: ${({ $paused }) => ($paused ? "#d8ff00" : "#262932")};
  color: ${({ $paused }) => ($paused ? "#101114" : "#f6f4ee")};
  box-shadow: 3px 3px 0 #000000;
  transition: transform 0.11s ease, box-shadow 0.11s ease, background 0.14s ease;

  &:hover {
    background: ${({ $paused }) => ($paused ? "#e4ff47" : "#313540")};
    transform: translate(-1px, -1px);
    box-shadow: 4px 4px 0 ${({ $paused }) => ($paused ? "#000000" : "#d8ff00")};
  }
  &:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
`;

const StopBtn = styled.button`
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  border: 2px solid #000000;
  background: #262932;
  color: #f6f4ee;
  box-shadow: 3px 3px 0 #000000;
  transition: transform 0.11s ease, box-shadow 0.11s ease, background 0.14s ease;

  &:hover:not(:disabled) {
    background: #ff4655;
    color: #ffffff;
    transform: translate(-1px, -1px);
    box-shadow: 4px 4px 0 #000000;
  }
  &:active:not(:disabled) {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
  &:disabled {
    opacity: 0.32;
    cursor: default;
  }
`;

const MixerZone = styled.div`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  min-width: 0;
`;

const OutputPill = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border-radius: 9px;
  border: 2px solid #000000;
  background: #262932;
  color: #f6f4ee;
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
  box-shadow: 2px 2px 0 #000000;
  transition: transform 0.11s ease, box-shadow 0.11s ease;

  svg { color: #d8ff00; flex: 0 0 auto; }
  &:hover {
    transform: translate(-1px, -1px);
    box-shadow: 3px 3px 0 #d8ff00;
  }
  &:active {
    transform: translate(1px, 1px);
    box-shadow: 1px 1px 0 #000000;
  }
`;

const VolumeGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 178px;
  flex: 0 0 auto;
`;

const MuteBtn = styled.button`
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: ${({ theme }) => theme.textSoft};
  transition: background 0.14s ease, color 0.14s ease;
  &:hover {
    background: #262932;
    color: #d8ff00;
  }
`;

const VolRange = styled.input<{ $pct: number }>`
  flex: 1;
  min-width: 84px;
  background: ${({ $pct }) =>
    `linear-gradient(90deg, #d8ff00 0%, #d8ff00 ${$pct}%, #0a0b0d ${$pct}%)`} !important;
`;

const Pct = styled.span`
  width: 36px;
  text-align: right;
  font-size: 11.5px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: ${({ theme }) => theme.text};
`;
