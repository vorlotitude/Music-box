import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { Music2, Gamepad2, FolderOpen, Package, Check, Sparkles, Film, Globe, Scale, LogOut } from "lucide-react";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { useT, LANGUAGES } from "../i18n";
import { bridge, type Cs2InstallResult } from "../bridge";
import { LiquidButton } from "../components/liquid";
import { NarrativeWorld } from "../components/NarrativeWorld";
import { LegalModal } from "../components/LegalModal";
import { CURRENT_LEGAL_VERSION, type LegalTabId } from "../legal/legalContent";
import { v4 as uuid } from "uuid";
import type { MusicBox } from "@core/rules/Rule";

const TOTAL = 5;

/** First-run onboarding styled as a warm Cream Neo-Arcade Record Shop starter deck. */
export function OnboardingPage() {
  const t = useT();
  const navigate = useNavigate();
  const assets = useApp((s) => s.assets);
  const boxes = useApp((s) => s.boxes);
  const lang = useApp((s) => s.settings.language);
  const legalAcceptedVersion = useApp((s) => s.settings.legalAcceptedVersion);
  const saveBox = useApp((s) => s.saveBox);
  const importFiles = useApp((s) => s.importFiles);
  const importFromVideo = useApp((s) => s.importFromVideo);
  const saveSettings = useApp((s) => s.saveSettings);

  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [cs2, setCs2] = useState<Cs2InstallResult | null>(null);
  const [cs2Busy, setCs2Busy] = useState(false);
  const [createdBoxName, setCreatedBoxName] = useState<string | null>(null);
  const [legalAgreed, setLegalAgreed] = useState(
    () => legalAcceptedVersion === CURRENT_LEGAL_VERSION,
  );
  const [legalTab, setLegalTab] = useState<LegalTabId | null>(null);

  const writeCs2 = async () => {
    setCs2Busy(true);
    try {
      setCs2(await bridge.installCs2Config());
    } finally {
      setCs2Busy(false);
    }
  };

  const pickCs2Folder = async () => {
    setCs2Busy(true);
    try {
      const res = await bridge.installCs2ConfigManual?.();
      if (res) setCs2(res);
    } finally {
      setCs2Busy(false);
    }
  };

  const importAudio = async () => {
    setBusy(true);
    try {
      const files = await bridge.openAudioFiles();
      if (files.length) await importFiles(files);
    } finally {
      setBusy(false);
    }
  };

  const importVideo = async () => {
    setBusy(true);
    try {
      await importFromVideo();
    } finally {
      setBusy(false);
    }
  };

  const createBox = async () => {
    setBusy(true);
    try {
      const existing = boxes[0];
      if (existing) {
        setCreatedBoxName(existing.name);
        setStep(5);
        return;
      }
      const name = t("onb.boxName");
      await saveBox({
        id: uuid(),
        name,
        description: "",
        game: "cs2",
        rules: [],
        volume: 0.8,
        enabled: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      } as MusicBox);
      await controllerRef.current?.reloadRules();
      setCreatedBoxName(name);
      setStep(5);
    } finally {
      setBusy(false);
    }
  };

  const acceptAndStart = async () => {
    if (!legalAgreed) return;
    await saveSettings({
      legalAcceptedVersion: CURRENT_LEGAL_VERSION,
      legalAcceptedAt: Date.now(),
    });
    setStep(2);
  };

  const finish = async (dest = "/") => {
    if (!legalAgreed) return;
    await saveSettings({
      onboarded: true,
      legalAcceptedVersion: CURRENT_LEGAL_VERSION,
      legalAcceptedAt: Date.now(),
    });
    navigate(dest);
  };

  const displayBox = createdBoxName ?? boxes[0]?.name ?? t("onb.boxName");

  return (
    <Wrap>
      <NarrativeWorld chapter="home" playing={false} connected={false} />
      <WizardCard>
        <Progress>
          {[1, 2, 3, 4, 5].map((n) => (
            <Bar key={n} $on={n <= step} />
          ))}
        </Progress>

        <StepHead>
          <StepLabel>{t("onb.step", { cur: step, total: TOTAL })}</StepLabel>
          <HeadTools>
            <LangPill
              type="button"
              onClick={() => void saveSettings({ language: lang === "zh" ? "en" : "zh" })}
              title={t("settings.language")}
            >
              <Globe size={12} />
              <span>{LANGUAGES.find((l) => l.code === lang)?.label ?? lang}</span>
            </LangPill>
            {step <= 2 && (
              <SkipLink
                type="button"
                disabled={!legalAgreed}
                title={!legalAgreed ? t("legal.onbHint") : undefined}
                onClick={() => void finish("/")}
              >
                {t("onb.skip")}
              </SkipLink>
            )}
          </HeadTools>
        </StepHead>

        <Pane key={step}>
          {step === 1 && (
            <>
              <Logo><Music2 size={28} /></Logo>
              <H1>{t("onb.title")}</H1>
              <P>{t("onb.sub")}</P>
              <LegalBox>
                <ul>
                  <li>
                    <strong>{t("legal.summaryAsIsLead")}</strong> {t("legal.summaryAsIs")}
                  </li>
                  <li>
                    <strong>{t("legal.summaryAntiCheatLead")}</strong> {t("legal.summaryAntiCheat")}
                  </li>
                  <li>
                    <strong>{t("legal.summaryCopyrightLead")}</strong> {t("legal.summaryCopyright")}
                  </li>
                  <li>
                    <strong>{t("legal.summarySafetyLead")}</strong> {t("legal.summarySafety")}
                  </li>
                </ul>
                <LegalLinkRow>
                  <LegalDocBtn type="button" onClick={() => setLegalTab("disclaimer")}>
                    <Scale size={12} /> {t("legal.readFullDisclaimer")}
                  </LegalDocBtn>
                  <LegalDocBtn type="button" onClick={() => setLegalTab("privacy")}>
                    {t("legal.tabPrivacy")}
                  </LegalDocBtn>
                  <LegalDocBtn type="button" onClick={() => setLegalTab("licenses")}>
                    {t("legal.tabLicenses")}
                  </LegalDocBtn>
                </LegalLinkRow>
                <ConsentLabel>
                  <input
                    type="checkbox"
                    checked={legalAgreed}
                    onChange={(e) => setLegalAgreed(e.target.checked)}
                    data-testid="onb-legal-consent"
                  />
                  <span>{t("legal.consentCheckbox")}</span>
                </ConsentLabel>
              </LegalBox>
              <Btns>
                <Ghost
                  type="button"
                  onClick={() => void bridge.quitApp?.()}
                  data-testid="onb-legal-decline"
                >
                  <LogOut size={14} /> {t("legal.declineAndExit")}
                </Ghost>
                <Primary
                  disabled={!legalAgreed}
                  onClick={() => void acceptAndStart()}
                >
                  {t("onb.getStarted")}
                </Primary>
              </Btns>
            </>
          )}

          {step === 2 && (
            <>
              <H2><Sparkles size={18} /> {t("onb.chooseGameTitle")}</H2>
              <P>{t("onb.chooseGameSub")}</P>
              <GameCard>
                <GameIcon><Gamepad2 size={20} /></GameIcon>
                <GameInfo>
                  <b>{t("onb.cs2")}</b>
                  <span>{t("onb.cs2Desc")}</span>
                </GameInfo>
                <CheckBox $on><Check size={14} /></CheckBox>
              </GameCard>
              <ConnectRow>
                <LiquidButton variant="cream" size="sm" disabled={cs2Busy} onClick={writeCs2}>
                  <Check size={14} /> {t("help.cs2Write")}
                </LiquidButton>
                {cs2 && !cs2.ok && (
                  <LiquidButton variant="cream" size="sm" disabled={cs2Busy} onClick={pickCs2Folder}>
                    <FolderOpen size={14} /> {t("games.pickCfgDir")}
                  </LiquidButton>
                )}
              </ConnectRow>
              {cs2 && (
                <ConnectResult $ok={cs2.ok}>
                  {cs2.ok ? t("help.cs2Ok", { path: cs2.cfgDir }) : t("help.cs2Fail")}
                </ConnectResult>
              )}
              <Btns>
                <Ghost onClick={() => setStep(1)}>{t("onb.back")}</Ghost>
                <Primary onClick={() => setStep(3)}>{t("onb.next")}</Primary>
              </Btns>
            </>
          )}

          {step === 3 && (
            <>
              <H2><FolderOpen size={18} /> {t("onb.importTitle")}</H2>
              <P>{t("onb.importSub")}</P>
              {assets.length > 0 && (
                <CountPill>{t("onb.importCount", { n: assets.length })}</CountPill>
              )}
              <ImportRow>
                <Primary onClick={importAudio} disabled={busy}>
                  <FolderOpen size={14} /> {t("onb.importBtn")}
                </Primary>
                <Ghost onClick={importVideo} disabled={busy}>
                  <Film size={14} /> {t("onb.importVideoBtn")}
                </Ghost>
              </ImportRow>
              <Btns>
                <Ghost onClick={() => setStep(2)}>{t("onb.back")}</Ghost>
                {assets.length > 0 ? (
                  <Primary onClick={() => setStep(4)}>{t("onb.next")}</Primary>
                ) : (
                  <Ghost onClick={() => setStep(4)}>{t("onb.skip")}</Ghost>
                )}
              </Btns>
            </>
          )}

          {step === 4 && (
            <>
              <H2><Package size={18} /> {t("onb.boxTitle")}</H2>
              <P>{t("onb.boxSub")}</P>
              {boxes.length > 0 && (
                <CountPill>{t("onb.boxExists", { name: boxes[0].name })}</CountPill>
              )}
              <Btns>
                <Ghost onClick={() => setStep(3)}>{t("onb.back")}</Ghost>
                <Primary onClick={() => void createBox()} disabled={busy}>
                  {boxes.length > 0 ? t("onb.next") : t("onb.boxCreate")}
                </Primary>
                <Ghost onClick={() => setStep(5)}>{t("onb.skip")}</Ghost>
              </Btns>
            </>
          )}

          {step === 5 && (
            <>
              <DoneIcon><Check size={26} /></DoneIcon>
              <H1>{t("onb.doneTitle")}</H1>
              <P>{t("onb.doneSub")}</P>
              <Summary>{t("onb.summary", {
                game: t("onb.cs2"),
                n: assets.length,
                box: displayBox,
              })}</Summary>
              <SummaryHint>{t("onb.emptySummary")}</SummaryHint>
              <Btns>
                <Ghost onClick={() => setStep(4)}>{t("onb.back")}</Ghost>
                {boxes.length > 0 && assets.length > 0 && (
                  <Ghost onClick={() => void finish("/rules")} disabled={busy}>
                    {t("onb.goRules")}
                  </Ghost>
                )}
                <Primary onClick={() => void finish("/")} disabled={busy}>{t("onb.startUsing")}</Primary>
              </Btns>
            </>
          )}
        </Pane>
      </WizardCard>
      <LegalModal
        open={legalTab !== null}
        initialTab={legalTab ?? "disclaimer"}
        onClose={() => setLegalTab(null)}
      />
    </Wrap>
  );
}

const Wrap = styled.div`
  height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
`;

const WizardCard = styled.div`
  position: relative;
  width: min(550px, 92vw);
  padding: 34px 38px 32px;
  border-radius: 22px;
  background: #f4f1e8;
  color: #101114;
  border: 2.5px solid #000000;
  box-shadow: 8px 8px 0 #d8ff00;
  animation: pop-in 0.3s cubic-bezier(0.22, 1, 0.36, 1);
`;

const Progress = styled.div`
  display: flex;
  gap: 6px;
  margin-bottom: 18px;
`;

const Bar = styled.div<{ $on: boolean }>`
  height: 6px;
  flex: 1;
  border-radius: 99px;
  border: 1.5px solid #000000;
  background: ${({ $on }) => ($on ? "#d8ff00" : "#e1dcd0")};
  transition: background 0.24s ease;
`;

const StepHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 18px;
`;

const StepLabel = styled.div`
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-weight: 900;
  color: #4f4c45;
`;

const HeadTools = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
`;

const LangPill = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1.5px solid #000000;
  background: #ffffff;
  color: #101114;
  font-size: 11px;
  font-weight: 800;
  box-shadow: 2px 2px 0 #000000;
  &:hover { background: #d8ff00; }
`;

const SkipLink = styled.button`
  border: none;
  background: transparent;
  color: #55514a;
  font-size: 12px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 6px;
  &:hover:not(:disabled) { color: #101114; text-decoration: underline; }
  &:disabled { opacity: 0.4; cursor: not-allowed; }
`;

const LegalBox = styled.div`
  width: 100%;
  margin-top: 6px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #ffffff;
  border: 2px solid #000000;
  box-shadow: 4px 4px 0 #000000;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 9px;
  ul {
    margin: 0;
    padding-left: 16px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 11.5px;
    line-height: 1.5;
    color: #2b2924;
    font-weight: 500;
    strong {
      color: #b42318;
      font-weight: 900;
    }
  }
`;

const LegalLinkRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
`;

const LegalDocBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1.5px solid #000000;
  background: #f4f1e8;
  color: #101114;
  font-size: 11px;
  font-weight: 800;
  &:hover {
    background: #d8ff00;
  }
`;

const ConsentLabel = styled.label`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 10px;
  background: #fff6d6;
  border: 1.5px solid #000000;
  font-size: 11.5px;
  line-height: 1.5;
  font-weight: 750;
  color: #101114;
  cursor: pointer;
  input {
    margin-top: 2px;
    width: 15px;
    height: 15px;
    flex-shrink: 0;
    accent-color: #101114;
  }
`;

const Pane = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
  animation: page-in 0.22s cubic-bezier(0.22, 1, 0.36, 1);
`;

const Logo = styled.div`
  width: 64px;
  height: 64px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  color: #101114;
  background: #d8ff00;
  border: 2.5px solid #000000;
  box-shadow: 4px 4px 0 #000000;
  margin-bottom: 4px;
`;

const H2 = styled.h2`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 21px;
  font-weight: 900;
  color: #101114;
  svg { color: #ff5a1f; }
`;

const H1 = styled.h1`
  margin: 4px 0 0;
  font-size: 27px;
  font-weight: 900;
  color: #101114;
  font-family: ${({ theme }) => theme.fontDisplay};
`;

const P = styled.p`
  margin: 0;
  color: #4a4740;
  font-size: 13.5px;
  line-height: 1.6;
  max-width: 420px;
`;

const ImportRow = styled.div`
  display: flex;
  gap: 10px;
  margin-top: 8px;
  flex-wrap: wrap;
  justify-content: center;
`;

const Btns = styled.div`
  display: flex;
  gap: 10px;
  margin-top: 18px;
  flex-wrap: wrap;
  justify-content: center;
`;

const Primary = styled(LiquidButton).attrs({ variant: "primary", size: "md" })``;
const Ghost = styled(LiquidButton).attrs({ variant: "cream", size: "md" })``;

const GameCard = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  max-width: 420px;
  padding: 15px 16px;
  border-radius: 14px;
  border: 2px solid #000000;
  background: #ffffff;
  box-shadow: 4px 4px 0 #000000;
  text-align: left;
  margin-top: 8px;
`;

const GameInfo = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  b { font-size: 14px; font-weight: 800; color: #101114; }
  span { font-size: 12px; line-height: 1.45; color: #56534b; }
`;

const GameIcon = styled.div`
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  background: #101114;
  color: #d8ff00;
  border: 2px solid #000000;
`;

const CheckBox = styled.div<{ $on: boolean }>`
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  margin-left: auto;
  display: grid;
  place-items: center;
  background: #d8ff00;
  color: #101114;
  border: 2px solid #000000;
`;

const ConnectRow = styled.div`
  margin-top: 8px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
`;

const ConnectResult = styled.div<{ $ok: boolean }>`
  margin-top: 8px;
  max-width: 420px;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.5;
  word-break: break-all;
  padding: 9px 12px;
  border-radius: 10px;
  border: 2px solid #000000;
  color: #101114;
  background: ${({ $ok }) => ($ok ? "#d8ff00" : "#ffd8a8")};
`;

const CountPill = styled.div`
  padding: 6px 14px;
  border-radius: 999px;
  background: #101114;
  color: #d8ff00;
  border: 2px solid #000000;
  font-size: 12.5px;
  font-weight: 800;
`;

const DoneIcon = styled.div`
  width: 60px;
  height: 60px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #101114;
  background: #d8ff00;
  border: 2.5px solid #000000;
  box-shadow: 4px 4px 0 #000000;
  margin-bottom: 4px;
`;

const Summary = styled.div`
  margin-top: 6px;
  padding: 11px 16px;
  border-radius: 12px;
  background: #ffffff;
  border: 2px solid #000000;
  box-shadow: 3px 3px 0 #000000;
  font-size: 13px;
  font-weight: 700;
  color: #101114;
`;

const SummaryHint = styled.div`
  font-size: 12px;
  color: #5c5850;
`;
