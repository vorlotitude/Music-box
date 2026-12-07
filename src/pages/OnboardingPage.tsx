import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { Music2, Gamepad2, FolderOpen, Package, Check, Sparkles } from "lucide-react";
import { useApp } from "../state/useApp";
import { useT } from "../i18n";
import { bridge } from "../bridge";
import { LiquidButton } from "../components/liquid";
import { v4 as uuid } from "uuid";
import type { MusicBox } from "@core/rules/Rule";

const TOTAL = 5;

/** First-run onboarding. Lean wizard that gets a new user live in ~1 minute. */
export function OnboardingPage() {
  const t = useT();
  const navigate = useNavigate();
  const assets = useApp((s) => s.assets);
  const saveBox = useApp((s) => s.saveBox);
  const importFiles = useApp((s) => s.importFiles);
  const saveSettings = useApp((s) => s.saveSettings);

  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);

  const importAudio = async () => {
    setBusy(true);
    try {
      const files = await bridge.openAudioFiles();
      if (files.length) await importFiles(files);
    } finally {
      setBusy(false);
    }
  };

  const createBox = () => saveBox({
    id: uuid(), name: t("onb.boxName"), description: "",
    game: "cs2", rules: [], volume: 0.8, enabled: true,
    createdAt: Date.now(), updatedAt: Date.now(),
  } as MusicBox);

  const finish = async () => {
    await saveSettings({ onboarded: true });
    navigate("/");
  };

  return (
    <Wrap>
      <Card>
        <Progress>
          {[1, 2, 3, 4, 5].map((n) => (
            <Bar key={n} $on={n <= step} />
          ))}
        </Progress>

        <StepLabel>{t("onb.step", { cur: step, total: TOTAL })}</StepLabel>

        {step === 1 && (
          <Pane>
            <Logo><Music2 size={30} /></Logo>
            <H1>{t("onb.title")}</H1>
            <P>{t("onb.sub")}</P>
            <Btns><Primary onClick={() => setStep(2)}>{t("onb.getStarted")}</Primary></Btns>
          </Pane>
        )}

        {step === 2 && (
          <Pane>
            <H2><Sparkles size={18} /> {t("onb.chooseGameTitle")}</H2>
            <P>{t("onb.chooseGameSub")}</P>
            <GameCard>
              <GameIcon><Gamepad2 size={20} /></GameIcon>
              <div>
                <b>{t("onb.cs2")}</b>
                <span>{t("onb.cs2Desc")}</span>
              </div>
              <CheckBox $on><Check size={15} /></CheckBox>
            </GameCard>
            <Btns>
              <Ghost onClick={() => setStep(1)}>{t("onb.back")}</Ghost>
              <Primary onClick={() => setStep(3)}>{t("onb.next")}</Primary>
            </Btns>
          </Pane>
        )}

        {step === 3 && (
          <Pane>
            <H2><FolderOpen size={18} /> {t("onb.importTitle")}</H2>
            <P>{t("onb.importSub")}</P>
            {assets.length > 0 && (
              <CountPill>{t("onb.importCount", { n: assets.length })}</CountPill>
            )}
            <Btns>
              <Ghost onClick={() => setStep(2)}>{t("onb.back")}</Ghost>
              <Primary onClick={importAudio} disabled={busy}>{t("onb.importBtn")}</Primary>
              <Ghost onClick={() => setStep(4)}>{t("onb.skip")}</Ghost>
            </Btns>
          </Pane>
        )}

        {step === 4 && (
          <Pane>
            <H2><Package size={18} /> {t("onb.boxTitle")}</H2>
            <P>{t("onb.boxSub")}</P>
            <Btns>
              <Ghost onClick={() => setStep(3)}>{t("onb.back")}</Ghost>
              <Primary onClick={createBox}>{t("onb.boxCreate")}</Primary>
              <Ghost onClick={() => setStep(5)}>{t("onb.skip")}</Ghost>
            </Btns>
          </Pane>
        )}

        {step === 5 && (
          <Pane>
            <DoneIcon><Check size={26} /></DoneIcon>
            <H1>{t("onb.doneTitle")}</H1>
            <P>{t("onb.doneSub")}</P>
            <Summary>{t("onb.summary", {
              game: t("onb.cs2"), n: assets.length,
              box: t("onb.boxName"),
            })}</Summary>
            <SummaryHint>{t("onb.emptySummary")}</SummaryHint>
            <Btns>
              <Primary onClick={finish} disabled={busy}>{t("onb.startUsing")}</Primary>
            </Btns>
          </Pane>
        )}
      </Card>
    </Wrap>
  );
}
const Wrap = styled.div`
  height: 100vh; display: grid; place-items: center;
  padding: 24px;
`;
const Card = styled.div`
  position: relative;
  width: min(560px, 92vw); padding: 40px 44px 36px; border-radius: 26px;
  background:
    radial-gradient(130% 80% at 50% -18%, rgba(255,255,255,0.11), transparent 60%),
    rgba(6, 9, 20, 0.16);
  border: 1px solid ${({ theme }) => theme.glassBorder};
  backdrop-filter: ${({ theme }) => theme.blur};
  -webkit-backdrop-filter: ${({ theme }) => theme.blur};
  box-shadow: inset 0 1px 0 ${({ theme }) => theme.glassHi}, 0 30px 80px rgba(0,0,0,0.5);
  animation: pop-in 0.45s cubic-bezier(0.22, 1, 0.36, 1);
`;
const Progress = styled.div`display: flex; gap: 8px; margin-bottom: 26px;`;
const Bar = styled.div<{ $on: boolean }>`
  height: 5px; flex: 1; border-radius: 99px;
  background: ${({ theme, $on }) => ($on
    ? `linear-gradient(90deg, ${theme.accent}, ${theme.accent2})`
    : "rgba(255,255,255,0.09)")};
  box-shadow: ${({ theme, $on }) => ($on ? `0 0 12px rgba(125,242,197,0.45)` : "none")};
  transition: background .3s, box-shadow .3s;
`;
const StepLabel = styled.div`font-size: 11px; letter-spacing: .12em; font-weight: 700; color: ${({ theme }) => theme.textDim}; margin-bottom: 18px;`;
const Pane = styled.div`display: flex; flex-direction: column; align-items: center; text-align: center; gap: 12px;`;
const Logo = styled.div`
  position: relative;
  width: 68px; height: 68px; border-radius: 20px; display: grid; place-items: center; color: #052018;
  background: linear-gradient(135deg, ${({ theme }) => theme.accent}, ${({ theme }) => theme.accent2});
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.5), ${({ theme }) => theme.glow};
  margin-bottom: 6px;
  &::before {
    content: "";
    position: absolute; inset: -4px; border-radius: inherit;
    background: conic-gradient(from 0deg, #7df2c5, #8b8dff, #ff6b8f, #ffa26b, #7df2c5);
    filter: blur(7px); opacity: 0.6;
    animation: spin-slow 10s linear infinite;
    z-index: -1;
  }
`;
const H2 = styled.h2`display: flex; align-items: center; gap: 8px; margin: 0; font-size: 20px;`;
const H1 = styled.h1`margin: 6px 0 0; font-size: 28px; font-family: ${({ theme }) => theme.fontDisplay}; letter-spacing: .01em;`;
const P = styled.p`margin: 0; color: ${({ theme }) => theme.textSoft}; font-size: 14px; line-height: 1.6; max-width: 420px;`;
const Btns = styled.div`display: flex; gap: 12px; margin-top: 22px; flex-wrap: wrap; justify-content: center;`;
const Primary = styled(LiquidButton).attrs({ variant: "primary", size: "lg" })``;
const Ghost = styled(LiquidButton).attrs({ variant: "glass", size: "lg" })``;
const GameCard = styled.div`
  display: flex; align-items: center; gap: 14px; width: 100%; max-width: 420px;
  padding: 16px 18px; border-radius: 16px; border: 1px solid rgba(125,242,197,0.45);
  background: rgba(125,242,197,0.07);
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.15), 0 0 22px rgba(125,242,197,0.12);
  text-align: left; margin-top: 10px;
`;
const GameIcon = styled.div`
  width: 44px; height: 44px; border-radius: 13px; display: grid; place-items: center;
  background: ${({ theme }) => theme.glassStrong}; color: ${({ theme }) => theme.accent};
  border: 1px solid ${({ theme }) => theme.glassBorder};
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.2);
`;
const CheckBox = styled.div<{ $on: boolean }>`
  width: 24px; height: 24px; border-radius: 8px; margin-left: auto; display: grid; place-items: center;
  background: ${({ theme }) => theme.accent}; color: #052018;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.5), 0 0 14px rgba(125,242,197,0.4);
`;
const CountPill = styled.div`
  padding: 8px 16px; border-radius: 999px; background: rgba(94,242,155,0.1);
  border: 1px solid rgba(94,242,155,0.35); font-size: 13px; font-weight: 600; color: ${({ theme }) => theme.success};
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.15);
`;
const DoneIcon = styled.div`
  width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; color: #052018;
  background: linear-gradient(135deg, ${({ theme }) => theme.success}, ${({ theme }) => theme.accent});
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.5), 0 0 30px rgba(94,242,155,0.35);
  margin-bottom: 4px;
`;
const Summary = styled.div`
  margin-top: 8px; padding: 12px 18px; border-radius: 14px;
  background: ${({ theme }) => theme.glass}; border: 1px solid ${({ theme }) => theme.glassBorder};
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.14);
  font-size: 13px; font-weight: 600;
`;
const SummaryHint = styled.div`font-size: 12px; color: ${({ theme }) => theme.textDim};`;