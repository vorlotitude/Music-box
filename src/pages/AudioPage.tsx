import styled from "styled-components";
import { Headphones, Disc3, Volume2, Route, ArrowRight, ShieldAlert } from "lucide-react";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { PageHeader, Title, Subtitle, ChapterTag, StoryStage, Card, Grid, Pill, Muted } from "../components/ui";
import { VirtualMicSetup } from "../components/VirtualMicSetup";
import { emitWorldBurst } from "../components/NarrativeWorld";
import { useT } from "../i18n";
import { routeToSinks, effectiveOutputSinks, outputNeedsVirtualMic } from "@core/audio/AudioRouter";
import type { OutputTarget } from "@core/audio/AudioRouter";
import type { AudioRoute } from "@core/events/GameEvent";

const ROUTE_PREVIEW: { route: AudioRoute; labelKey: string; blurbKey: string }[] = [
  { route: "SELF_ONLY", labelKey: "audio.routeSelf", blurbKey: "audio.routeSelfBlurb" },
  { route: "TEAMMATES", labelKey: "audio.routeTeammates", blurbKey: "audio.routeTeammatesBlurb" },
  { route: "BOTH", labelKey: "audio.routeBoth", blurbKey: "audio.routeBothBlurb" },
];

const OUTPUT_OPTIONS = [
  { key: "speaker", labelKey: "audio.outSpeakers", blurbKey: "audio.outSpeakersBlurb" },
  { key: "both", labelKey: "audio.outBoth", blurbKey: "audio.outBothBlurb" },
  { key: "virtualMic", labelKey: "audio.outVirtual", blurbKey: "audio.outVirtualBlurb" },
] as const;

export function AudioPage() {
  const t = useT();
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const playing = useApp((s) => s.playing);

  const buses = [
    { key: "music", field: "musicVolume", labelKey: "audio.musicBus", v: settings.musicVolume, accent: "#d8ff00" },
    { key: "sfx", field: "sfxVolume", labelKey: "audio.sfxBus", v: settings.sfxVolume, accent: "#ff5a1f" },
    { key: "voice", field: "voiceVolume", labelKey: "audio.voiceBus", v: settings.voiceVolume, accent: "#18e0c2" },
  ] as const;

  const setBusVolume = (field: "musicVolume" | "sfxVolume" | "voiceVolume", pct: number) => {
    const val = Math.max(0, Math.min(1, pct / 100));
    void saveSettings({ [field]: val });
    controllerRef.current?.setVolumes({
      master: settings.masterVolume,
      music: field === "musicVolume" ? val : settings.musicVolume,
      sfx: field === "sfxVolume" ? val : settings.sfxVolume,
      voice: field === "voiceVolume" ? val : settings.voiceVolume,
    });
  };

  const setOutput = (k: OutputTarget) => saveSettings({ outputTarget: k });

  return (
    <StoryStage>
      <PageHeader>
        <div>
          <ChapterTag>AUDIO ENGINE</ChapterTag>
          <Title>{t("audio.title")}</Title>
          <Subtitle>{t("audio.subtitle")}</Subtitle>
        </div>
      </PageHeader>

      <Card>
        <MixerTitle>
          <Disc3 size={15} />
          <span>{t("audio.mixerNode")}</span>
          <Pill tone={playing ? "ok" : "dim"} style={{ marginLeft: "auto" }}>
            {playing ? "● " + t("common.playing") : "○ " + t("common.idle")}
          </Pill>
        </MixerTitle>
        <MixerFlow>
          <BusCol>
            {buses.map((b) => {
              const pct = Math.round(b.v * 100);
              return (
                <BusRow key={b.key}>
                  <span>{t(b.labelKey)}</span>
                  <BusSlider
                    type="range"
                    min={0}
                    max={100}
                    value={pct}
                    $pct={pct}
                    $accent={b.accent}
                    aria-label={t(b.labelKey)}
                    onChange={(e) => setBusVolume(b.field, Number(e.target.value))}
                  />
                  <b>{pct}%</b>
                </BusRow>
              );
            })}
          </BusCol>
          <FlowArrow><ArrowRight size={16} /></FlowArrow>
          <MixerNode>
            <Volume2 size={17} />
            <b>{t("audio.mixerNode")}</b>
            <span>
              {t("audio.master", { n: Math.round(settings.masterVolume * 100) })}
              {settings.ducking ? t("audio.duckOn") : ""}
            </span>
          </MixerNode>
          <FlowArrow><ArrowRight size={16} /></FlowArrow>
          <OutNode>
            <Headphones size={17} />
            <b>{t("audio.outputNode")}</b>
            <span>
              {effectiveOutputSinks(settings.outputTarget, settings.virtualMicInstalled).join(" + ") ||
                t(OUTPUT_OPTIONS.find((o) => o.key === settings.outputTarget)?.labelKey ?? "")}
            </span>
          </OutNode>
        </MixerFlow>
        <Muted style={{ fontSize: 12, display: "block", marginTop: 14, lineHeight: 1.6 }}>
          {t("audio.mixerHelp")}
        </Muted>
      </Card>

      <SectionTitle>{t("audio.outputTitle")}</SectionTitle>
      <Grid cols={3}>
        {OUTPUT_OPTIONS.map((o) => {
          const active = settings.outputTarget === o.key;
          const needsMic = outputNeedsVirtualMic(o.key as OutputTarget);
          const pending = needsMic && !settings.virtualMicInstalled;
          return (
            <OutCard
              key={o.key}
              $active={active}
              type="button"
              onClick={(e) => {
                emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
                setOutput(o.key);
              }}
            >
              <PillRow>
                <Pill tone={active ? "ok" : "dim"}>{active ? t("audio.selected") : t("audio.option")}</Pill>
                {pending && <Pill tone="bad" data-testid={`pending-${o.key}`}>{t("audio.pendingDriver")}</Pill>}
              </PillRow>
              <b>{t(o.labelKey)}</b>
              <span>{t(o.blurbKey)}</span>
              {pending && (
                <Muted style={{ fontSize: 11, lineHeight: 1.5 }}>
                  {t("audio.pendingBlurb")}
                </Muted>
              )}
            </OutCard>
          );
        })}
      </Grid>

      <SectionTitle>{t("audio.routingTitle")}</SectionTitle>
      <Grid cols={3}>
        {ROUTE_PREVIEW.map((r) => (
          <Card key={r.route}>
            <RouteHead>
              <Route size={14} />
              <b>{t(r.labelKey)}</b>
              <SinkBadge>{routeToSinks(r.route).join(" + ")}</SinkBadge>
            </RouteHead>
            <Muted style={{ fontSize: 12, lineHeight: 1.6, display: "block" }}>{t(r.blurbKey)}</Muted>
          </Card>
        ))}
      </Grid>

      <SectionTitle>{t("audio.virtualMicTitle")}</SectionTitle>
      <SafetyBanner>
        <ShieldAlert size={16} />
        <div>
          <b>{t("audio.safetyTitle")}</b>
          <p>{t("audio.safetyBody")}</p>
        </div>
      </SafetyBanner>
      <VirtualMicSetup />
    </StoryStage>
  );
}

const SectionTitle = styled.h3`
  margin: 24px 0 12px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.11em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.textDim};
`;

const MixerTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  color: ${({ theme }) => theme.textSoft};
  font-size: 12.5px;
  font-weight: 650;
  svg { color: ${({ theme }) => theme.accent}; }
`;

const MixerFlow = styled.div`
  display: grid;
  grid-template-columns: minmax(220px, 1.5fr) auto minmax(138px, 0.75fr) auto minmax(138px, 0.75fr);
  align-items: center;
  gap: 14px;
  @media (max-width: 800px) {
    grid-template-columns: 1fr;
  }
`;

const BusCol = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
`;

const BusRow = styled.div`
  display: flex;
  align-items: center;
  gap: 11px;
  font-size: 12px;
  span {
    width: 48px;
    color: ${({ theme }) => theme.textSoft};
    font-weight: 600;
  }
  b {
    width: 38px;
    text-align: right;
    font-family: ${({ theme }) => theme.fontMono};
    font-variant-numeric: tabular-nums;
    color: ${({ theme }) => theme.text};
  }
`;

const BusSlider = styled.input<{ $pct: number; $accent: string }>`
  flex: 1;
  height: 7px !important;
  background: ${({ $pct, $accent }) =>
    `linear-gradient(90deg, ${$accent} 0%, ${$accent} ${$pct}%, rgba(255, 255, 255, 0.10) ${$pct}%)`} !important;
`;

const FlowArrow = styled.span`
  display: grid;
  place-items: center;
  color: ${({ theme }) => theme.textDim};
`;

const MixerNode = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
  justify-content: center;
  min-width: 136px;
  padding: 15px 16px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.09);
  svg { color: ${({ theme }) => theme.warning}; }
  b { font-size: 12px; letter-spacing: 0.04em; color: ${({ theme }) => theme.text}; }
  span { font-size: 11px; color: ${({ theme }) => theme.textSoft}; text-align: center; }
`;

const OutNode = styled(MixerNode)`
  border-color: rgba(216, 255, 0, 0.30);
  background: rgba(216, 255, 0, 0.08);
  svg { color: ${({ theme }) => theme.accent}; }
`;

const PillRow = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

const OutCard = styled.button<{ $active: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-start;
  text-align: left;
  padding: 20px;
  border-radius: ${({ theme }) => theme.radius};
  color: ${({ $active }) => ($active ? "#101114" : "#f6f4ee")};
  border: 2px solid #000000;
  background: ${({ $active }) => ($active ? "#f4f1e8" : "#1a1c21")};
  box-shadow: ${({ $active }) => ($active ? "5px 5px 0 #d8ff00" : "4px 4px 0 #000000")};
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease, background 0.16s ease;
  &:hover {
    transform: translate(-1px, -1px);
    box-shadow: 6px 6px 0 #d8ff00;
  }
  &:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
  b { font-size: 15px; font-weight: 900; }
  span { font-size: 12px; color: ${({ $active }) => ($active ? "#4a4740" : "#b0b4c0")}; line-height: 1.6; }
`;

const RouteHead = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  svg { color: ${({ theme }) => theme.accent}; flex: 0 0 auto; }
  b { font-size: 13px; flex: 1; }
`;

const SinkBadge = styled.span`
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(255, 90, 31, 0.13);
  border: 1px solid rgba(255, 90, 31, 0.30);
  color: ${({ theme }) => theme.accentWarm};
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

const SafetyBanner = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 14px;
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(255, 90, 31, 0.08);
  border: 1px solid rgba(255, 90, 31, 0.32);
  color: ${({ theme }) => theme.textSoft};
  svg {
    color: #ff8b5e;
    flex-shrink: 0;
    margin-top: 2px;
  }
  b {
    display: block;
    font-size: 12.5px;
    color: #ffb193;
    margin-bottom: 4px;
  }
  p {
    margin: 0;
    font-size: 12px;
    line-height: 1.55;
  }
`;
