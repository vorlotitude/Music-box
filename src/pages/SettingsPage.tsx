import styled from "styled-components";
import { useEffect, useRef, useState } from "react";
import { Scale, Lock, BookOpen, ShieldCheck } from "lucide-react";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { PageHeader, Title, Subtitle, ChapterTag, StoryStage, Card, Muted, ToggleSwitch } from "../components/ui";
import { useT, LANGUAGES } from "../i18n";
import { LiquidButton } from "../components/liquid";
import { UpdateCard } from "../components/UpdateCard";
import { LegalModal } from "../components/LegalModal";
import type { LegalTabId } from "../legal/legalContent";
import { bridge, isLockedBuild } from "../bridge";

export function SettingsPage() {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const pushNotice = useApp((s) => s.pushNotice);
  const updateRef = useRef<HTMLDivElement>(null);
  const [legalTab, setLegalTab] = useState<LegalTabId | null>(null);
  const t = useT();

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash.includes("focus=update")) {
      updateRef.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
    }
  }, []);

  const set = (patch: Partial<typeof settings>) => saveSettings(patch);

  useEffect(() => {
    controllerRef.current?.setDucking(settings.ducking, settings.duckLevel, settings.duckThreshold);
  }, [settings.ducking, settings.duckLevel, settings.duckThreshold]);

  useEffect(() => {
    controllerRef.current?.setVolumes({
      master: settings.masterVolume,
      music: settings.musicVolume,
      sfx: settings.sfxVolume,
      voice: settings.voiceVolume,
    });
  }, [settings.masterVolume, settings.musicVolume, settings.sfxVolume, settings.voiceVolume]);

  const applyVolumesNow = () => {
    controllerRef.current?.setVolumes({
      master: settings.masterVolume,
      music: settings.musicVolume,
      sfx: settings.sfxVolume,
      voice: settings.voiceVolume,
    });
    pushNotice({
      kind: "info",
      text: `${t("settings.applyVolumes")} · ${Math.round(settings.masterVolume * 100)}%`,
    });
  };

  return (
    <StoryStage>
      <PageHeader>
        <div>
          <ChapterTag>PREFERENCES</ChapterTag>
          <Title>{t("settings.title")}</Title>
          <Subtitle>{t("settings.subtitle")}</Subtitle>
        </div>
      </PageHeader>

      <SettingsGrid>
        <Card>
          <H>{t("settings.general")}</H>
          <Field label={t("settings.language")} hint={t("settings.languageHint")}>
            <Select value={settings.language} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => set({ language: e.target.value })}>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("settings.minimizeToTray")} hint={t("settings.minimizeHint")}>
            <Toggle checked={settings.minimizeToTray} onChange={(v) => set({ minimizeToTray: v })} />
          </Field>
        </Card>

        <Card>
          <H>{t("settings.startup")}</H>
          <Field label={t("settings.startWithWindows")}>
            <Toggle checked={settings.startWithWindows} onChange={(v) => set({ startWithWindows: v })} />
          </Field>
          <Field label={t("settings.launchMinimized")}>
            <Toggle checked={settings.launchMinimized} onChange={(v) => set({ launchMinimized: v })} />
          </Field>
          <Field label={t("settings.startMonitor")} hint={t("settings.startMonitorHint")}>
            <Toggle checked={settings.startMonitoringGames} onChange={(v) => set({ startMonitoringGames: v })} />
          </Field>
        </Card>

        <Card>
          <H>{t("settings.audio")}</H>
          <Field label={t("settings.masterVolume")} hint={t("settings.masterHint")}>
            <Range value={Math.round(settings.masterVolume * 100)} onChange={(v) => set({ masterVolume: v / 100 })} />
          </Field>
          <Field label={t("settings.musicVolume")} hint={t("settings.musicHint")}>
            <Range value={Math.round(settings.musicVolume * 100)} onChange={(v) => set({ musicVolume: v / 100 })} />
          </Field>
          <Field label={t("settings.sfxVolume")}>
            <Range value={Math.round(settings.sfxVolume * 100)} onChange={(v) => set({ sfxVolume: v / 100 })} />
          </Field>
          <Field label={t("settings.voiceVolume")}>
            <Range value={Math.round(settings.voiceVolume * 100)} onChange={(v) => set({ voiceVolume: v / 100 })} />
          </Field>
          <Field label={t("settings.ducking")} hint={t("settings.duckingHint")}>
            <Toggle checked={settings.ducking} onChange={(v) => set({ ducking: v })} />
          </Field>
          {settings.ducking && (
            <>
              <Field label={t("settings.duckLevel")} hint={t("settings.duckLevelHint")}>
                <Range value={Math.round((1 - settings.duckLevel) * 100)} onChange={(v) => set({ duckLevel: 1 - v / 100 })} />
              </Field>
              <Field label={t("settings.duckThreshold")} hint={t("settings.duckThresholdHint")}>
                <Range value={Math.round(settings.duckThreshold * 100)} onChange={(v) => set({ duckThreshold: v / 100 })} />
              </Field>
            </>
          )}
          <ApplyBtnRow>
            <MiniBtn onClick={applyVolumesNow}>
              {t("settings.applyVolumes")}
            </MiniBtn>
          </ApplyBtnRow>
        </Card>

        <Card>
          <H>{t("settings.game")}</H>
          <Field label={t("settings.autoDetect")} hint={t("settings.autoDetectHint")}>
            <Toggle checked={settings.autoDetect} onChange={(v) => set({ autoDetect: v })} />
          </Field>
          <Field label={t("settings.gsiPort")} hint={t("settings.gsiPortHint")}>
            <Num value={settings.gsiPort} onChange={(v) => set({ gsiPort: Number(v) })} />
          </Field>
          <Field label={t("settings.gsiSecret")} hint={t("settings.gsiSecretHint")}>
            <SecretInput
              type="password"
              value={settings.gsiSharedSecret ?? ""}
              onChange={(e) => set({ gsiSharedSecret: e.target.value || undefined })}
              placeholder={t("settings.gsiSecretPh")}
            />
          </Field>
          {!isLockedBuild && (
            <Field label={t("settings.devMode")} hint={t("settings.devModeHint")}>
              <Toggle checked={settings.developerMode} onChange={(v) => set({ developerMode: v })} />
            </Field>
          )}
        </Card>

        <Card>
          <H>{t("settings.floating")}</H>
          <Field label={t("settings.floatingTopmost")} hint={t("settings.floatingTopmostHint")}>
            <Toggle
              checked={settings.floatingAlwaysOnTop !== false}
              onChange={(v) => set({ floatingAlwaysOnTop: v })}
            />
          </Field>
          <Field label={t("settings.floatingNoFocus")} hint={t("settings.floatingNoFocusHint")}>
            <Toggle
              checked={settings.floatingNoFocus !== false}
              onChange={(v) => set({ floatingNoFocus: v })}
            />
          </Field>
          <Field label={t("settings.floatingOpacity")} hint={t("settings.floatingOpacityHint")}>
            <Range
              min={40}
              value={Math.round((settings.floatingOpacity ?? 0.94) * 100)}
              onChange={(v) => set({ floatingOpacity: Math.max(0.35, Math.min(1, v / 100)) })}
            />
          </Field>
          <PillNote style={{ marginTop: 10 }}>{t("settings.floatingCs2Note")}</PillNote>
          <ApplyBtnRow>
            <MiniBtn onClick={() => void bridge.openFloating()}>
              {t("settings.floatingOpenNow")}
            </MiniBtn>
          </ApplyBtnRow>
        </Card>

        <Card>
          <H>{t("settings.keyboard")}</H>
          <Field label={t("settings.shortcuts")} hint={t("settings.keyboardHint")}>
            <Toggle checked={settings.shortcutsEnabled} onChange={(v) => set({ shortcutsEnabled: v })} />
          </Field>
          <KbdList>
            <li><code>Ctrl + Shift + M</code><span>{t("settings.shortcutOpen")}</span></li>
            <li><code>Ctrl + Shift + P</code><span>{t("settings.shortcutPause")}</span></li>
            <li><code>Ctrl + Shift + B</code><span>{t("settings.shortcutSoundboard")}</span></li>
          </KbdList>
        </Card>

        <Card>
          <H>{t("settings.output")}</H>
          <Muted style={{ fontSize: 12.5, display: "block", lineHeight: 1.65, marginBottom: 12 }}>
            {t("settings.outputBlurb")}
          </Muted>
          <PillNote>{t("settings.outputPill")}</PillNote>
        </Card>
      </SettingsGrid>

      <FullSection>
        <div ref={updateRef}>
          <Card>
            <UpdateCard />
          </Card>
        </div>

        <Card>
          <H>{t("settings.privacy")}</H>
          <Ul>
            <li>{t("settings.p1")}</li>
            <li>{t("settings.p2")}</li>
            <li>{t("settings.p3")}</li>
            <li>{t("settings.p4")}</li>
            <li>{t("settings.p5")}</li>
          </Ul>
        </Card>

        <Card data-testid="settings-legal-card">
          <H>{t("settings.legalTitle")}</H>
          <LegalMetaRow>
            <ShieldCheck size={14} />
            <span>
              {settings.legalAcceptedVersion
                ? t("settings.legalAccepted", {
                    version: settings.legalAcceptedVersion,
                    date: settings.legalAcceptedAt
                      ? new Date(settings.legalAcceptedAt).toLocaleDateString()
                      : "—",
                  })
                : t("settings.legalNotAccepted")}
            </span>
          </LegalMetaRow>
          <LegalBtnRow>
            <MiniBtn onClick={() => setLegalTab("disclaimer")}>
              <Scale size={12} /> {t("settings.legalBtnDisclaimer")}
            </MiniBtn>
            <MiniBtn onClick={() => setLegalTab("privacy")}>
              <Lock size={12} /> {t("settings.legalBtnPrivacy")}
            </MiniBtn>
            <MiniBtn onClick={() => setLegalTab("licenses")}>
              <BookOpen size={12} /> {t("settings.legalBtnLicenses")}
            </MiniBtn>
          </LegalBtnRow>
          <LegalFoot>{t("settings.legalFootnote")}</LegalFoot>
        </Card>
      </FullSection>

      <LegalModal
        open={legalTab !== null}
        initialTab={legalTab ?? "disclaimer"}
        onClose={() => setLegalTab(null)}
      />
    </StoryStage>
  );
}

function Range({
  value,
  onChange,
  min = 0,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (100 - min)) * 100));
  return (
    <RangeWrap>
      <FilledRange
        type="range"
        min={min}
        max={100}
        value={value}
        $pct={pct}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <RangeVal>{value}%</RangeVal>
    </RangeWrap>
  );
}
function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return <ToggleSwitch checked={checked} onChange={(e) => onChange(e.target.checked)} />;
}
function Num({ value, onChange }: { value: number; onChange: (v: string) => void }) {
  return <NumInput type="number" value={value} onChange={(e) => onChange(e.target.value)} />;
}
function Select({ value, onChange, children }: any) {
  return <StyledSelect value={value} onChange={onChange}>{children}</StyledSelect>;
}
function Field({ label, hint, children }: any) {
  return (
    <FieldRow>
      <FieldMeta>
        <b>{label}</b>
        {hint && <span>{hint}</span>}
      </FieldMeta>
      {children}
    </FieldRow>
  );
}

const SettingsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  @media (max-width: 880px) {
    grid-template-columns: 1fr;
  }
`;

const FullSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 16px;
`;

const H = styled.h3`
  font-size: 14.5px;
  font-weight: 750;
  margin-bottom: 10px;
  color: ${({ theme }) => theme.accent};
`;

const FieldRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 0;
  border-bottom: 1px solid ${({ theme }) => theme.borderSoft};
  &:last-of-type { border-bottom: none; }
`;

const FieldMeta = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  b { font-size: 13px; font-weight: 600; color: ${({ theme }) => theme.text}; }
  span { font-size: 11.5px; line-height: 1.5; color: ${({ theme }) => theme.textDim}; }
`;

const RangeWrap = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
`;

const FilledRange = styled.input<{ $pct: number }>`
  width: 130px;
  background: ${({ $pct }) =>
    `linear-gradient(90deg, #d8ff00 0%, #d8ff00 ${$pct}%, rgba(255, 255, 255, 0.12) ${$pct}%)`} !important;
`;

const RangeVal = styled.em`
  font-style: normal;
  font-family: ${({ theme }) => theme.fontMono};
  font-size: 11.5px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  color: ${({ theme }) => theme.textSoft};
  width: 36px;
  text-align: right;
`;

const NumInput = styled.input`
  width: 86px;
  flex: 0 0 auto;
  background: #0e0f12;
  color: ${({ theme }) => theme.text};
  border: 1px solid ${({ theme }) => theme.border};
  border-radius: 10px;
  padding: 7px 10px;
  font-size: 12.5px;
  font-family: ${({ theme }) => theme.fontMono};
  font-variant-numeric: tabular-nums;
  outline: none;
  &:focus { border-color: rgba(216, 255, 0, 0.55); }
`;

const SecretInput = styled.input`
  width: 220px;
  max-width: 52%;
  flex: 0 0 auto;
  background: #0e0f12;
  color: ${({ theme }) => theme.text};
  border: 1px solid ${({ theme }) => theme.border};
  border-radius: 10px;
  padding: 7px 11px;
  font-size: 12px;
  outline: none;
  &:focus { border-color: rgba(216, 255, 0, 0.55); }
  &::placeholder { color: ${({ theme }) => theme.textDim}; font-size: 11px; }
`;

const StyledSelect = styled.select`
  min-width: 136px;
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid ${({ theme }) => theme.border};
  background: #0e0f12;
  color: ${({ theme }) => theme.text};
  font-size: 12.5px;
  font-weight: 550;
  line-height: 1.3;
  outline: none;
  cursor: pointer;
  &:focus { border-color: rgba(216, 255, 0, 0.55); }
`;

const ApplyBtnRow = styled.div`
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid ${({ theme }) => theme.borderSoft};
  display: flex;
  justify-content: flex-end;
`;

const MiniBtn = styled(LiquidButton).attrs({ variant: "glass", size: "xs" })`
  font-size: 11.5px;
`;

const PillNote = styled.div`
  padding: 11px 14px;
  border-radius: 12px;
  background: rgba(216, 255, 0, 0.07);
  border: 1px solid rgba(216, 255, 0, 0.22);
  font-size: 12px;
  line-height: 1.55;
  color: ${({ theme }) => theme.textSoft};
`;

const KbdList = styled.ul`
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 11px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid ${({ theme }) => theme.borderSoft};
    font-size: 12px;
    color: ${({ theme }) => theme.textSoft};
  }
  code {
    font-family: ${({ theme }) => theme.fontMono};
    background: #0e0f12;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 6px;
    padding: 3px 8px;
    font-size: 11px;
    font-weight: 600;
    color: ${({ theme }) => theme.accent};
  }
`;

const Ul = styled.ul`
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  line-height: 1.6;
  color: ${({ theme }) => theme.textSoft};
  li::before {
    content: "•  ";
    color: ${({ theme }) => theme.accent};
  }
`;

const LegalMetaRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: ${({ theme }) => theme.textSoft};
  margin-bottom: 12px;
  svg { color: ${({ theme }) => theme.accent}; flex-shrink: 0; }
`;

const LegalBtnRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
`;

const LegalFoot = styled.p`
  margin: 12px 0 0;
  font-size: 11.5px;
  line-height: 1.55;
  color: ${({ theme }) => theme.textDim};
`;
