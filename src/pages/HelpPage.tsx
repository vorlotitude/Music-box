import { useState } from "react";
import styled from "styled-components";
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Box,
  Check,
  FolderOpen,
  Gamepad2,
  HelpCircle,
  Mic,
  RotateCcw,
  Scale,
  Sparkles,
} from "lucide-react";
import { PageHeader, Title, Subtitle, ChapterTag, StoryStage, Card, Muted } from "../components/ui";
import { LiquidButton } from "../components/liquid";
import { LegalModal } from "../components/LegalModal";
import { useT } from "../i18n";
import { bridge, type Cs2InstallResult } from "../bridge";
import { navigateTo } from "../navBus";
import { useApp } from "../state/useApp";

/**
 * In-app tutorial.
 *
 * Written for someone who just received the installer: every step says what to
 * click and what the app does behind it, in the order a first session actually
 * goes. The CS2 step calls the same "write the cfg" IPC the Games page uses, so
 * a new user never has to hand-edit a Steam folder.
 */
export function HelpPage() {
  const t = useT();
  const saveSettings = useApp((s) => s.saveSettings);
  const [cs2, setCs2] = useState<Cs2InstallResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);

  const writeCs2 = async () => {
    setBusy(true);
    try {
      setCs2(await bridge.installCs2Config());
    } finally {
      setBusy(false);
    }
  };

  const pickCs2Folder = async () => {
    setBusy(true);
    try {
      const res = await bridge.installCs2ConfigManual?.();
      if (res) setCs2(res);
    } finally {
      setBusy(false);
    }
  };

  const replay = () => saveSettings({ onboarded: false });

  return (
    <StoryStage>
      <PageHeader>
        <div>
          <ChapterTag>GUIDE</ChapterTag>
          <Title>{t("help.title")}</Title>
          <Subtitle>{t("help.subtitle")}</Subtitle>
        </div>
        <LiquidButton variant="glass" size="sm" onClick={replay}>
          <RotateCcw size={14} /> {t("help.replay")}
        </LiquidButton>
      </PageHeader>

      {/* ————— Quick start ————— */}
      <Card style={{ marginBottom: 18 }}>
        <H><Sparkles size={16} /> {t("help.quickTitle")}</H>
        <Muted style={{ fontSize: 12.5, display: "block", marginBottom: 14 }}>{t("help.quickSub")}</Muted>
        <Steps>
          <Step>
            <Num>1</Num>
            <StepInfo>
              <b>{t("help.s1Title")}</b>
              <span>{t("help.s1Body")}</span>
            </StepInfo>
            <LiquidButton variant="glass" size="xs" onClick={() => navigateTo("/games")}>
              {t("help.go")} <ArrowRight size={12} />
            </LiquidButton>
          </Step>
          <Step>
            <Num>2</Num>
            <StepInfo>
              <b>{t("help.s2Title")}</b>
              <span>{t("help.s2Body")}</span>
            </StepInfo>
            <LiquidButton variant="glass" size="xs" onClick={() => navigateTo("/library")}>
              {t("help.go")} <ArrowRight size={12} />
            </LiquidButton>
          </Step>
          <Step>
            <Num>3</Num>
            <StepInfo>
              <b>{t("help.s3Title")}</b>
              <span>{t("help.s3Body")}</span>
            </StepInfo>
            <LiquidButton variant="glass" size="xs" onClick={() => navigateTo("/boxes")}>
              {t("help.go")} <ArrowRight size={12} />
            </LiquidButton>
          </Step>
        </Steps>
      </Card>

      <Grid>
        {/* ————— CS2 ————— */}
        <Card>
          <H><Gamepad2 size={16} /> {t("help.cs2Title")}</H>
          <P>{t("help.cs2Body")}</P>
          <BtnRow>
            <LiquidButton variant="primary" size="sm" disabled={busy} onClick={writeCs2}>
              <Check size={14} /> {t("help.cs2Write")}
            </LiquidButton>
            {cs2 && !cs2.ok && (
              <LiquidButton variant="glass" size="sm" disabled={busy} onClick={pickCs2Folder}>
                <FolderOpen size={14} /> {t("games.pickCfgDir")}
              </LiquidButton>
            )}
          </BtnRow>
          {cs2 && (
            <Result $ok={cs2.ok}>
              {cs2.ok ? t("help.cs2Ok", { path: cs2.cfgDir }) : t("help.cs2Fail")}
            </Result>
          )}
          <P style={{ marginTop: 12 }}>{t("help.cs2Detail")}</P>
        </Card>

        {/* ————— Music Box & rules ————— */}
        <Card>
          <H><Box size={16} /> {t("help.boxTitle")}</H>
          <P>{t("help.boxBody")}</P>
          <List>
            <li>{t("help.boxB1")}</li>
            <li>{t("help.boxB2")}</li>
            <li>{t("help.boxB3")}</li>
          </List>
          <BtnRow>
            <LiquidButton variant="glass" size="xs" onClick={() => navigateTo("/rules")}>
              {t("help.boxBtn")} <ArrowRight size={12} />
            </LiquidButton>
          </BtnRow>
        </Card>

        {/* ————— Library ————— */}
        <Card>
          <H><FolderOpen size={16} /> {t("help.libTitle")}</H>
          <P>{t("help.libBody")}</P>
          <List>
            <li>{t("help.libB1")}</li>
            <li>{t("help.libB2")}</li>
          </List>
        </Card>

        {/* ————— Soundboard ————— */}
        <Card>
          <H><AudioLines size={16} /> {t("help.boardTitle")}</H>
          <P>{t("help.boardBody")}</P>
          <Kbd><code>Ctrl + Shift + B</code><span>{t("help.boardB1")}</span></Kbd>
          <Kbd><code>Ctrl + Shift + M</code><span>{t("help.boardB2")}</span></Kbd>
          <Kbd><code>Ctrl + Shift + P</code><span>{t("help.boardB3")}</span></Kbd>
        </Card>

        {/* ————— Output ————— */}
        <Card>
          <H><Mic size={16} /> {t("help.micTitle")}</H>
          <P>{t("help.micBody")}</P>
          <BtnRow>
            <LiquidButton variant="glass" size="xs" onClick={() => navigateTo("/audio")}>
              {t("help.micBtn")} <ArrowRight size={12} />
            </LiquidButton>
          </BtnRow>
        </Card>

        {/* ————— FAQ ————— */}
        <Card>
          <H><HelpCircle size={16} /> {t("help.faqTitle")}</H>
          <Faq>
            <dt>{t("help.faq1q")}</dt>
            <dd>{t("help.faq1a")}</dd>
            <dt>{t("help.faq2q")}</dt>
            <dd>{t("help.faq2a")}</dd>
            <dt>{t("help.faq3q")}</dt>
            <dd>{t("help.faq3a")}</dd>
            <dt>{t("help.faq4q")}</dt>
            <dd>{t("help.faq4a")}</dd>
          </Faq>
        </Card>
      </Grid>

      <Foot>
        <BookOpen size={13} />
        <span>{t("help.foot")}</span>
        <FootLegalBtn type="button" onClick={() => setLegalOpen(true)}>
          <Scale size={12} /> {t("help.legalBtn")}
        </FootLegalBtn>
      </Foot>

      <LegalModal open={legalOpen} initialTab="disclaimer" onClose={() => setLegalOpen(false)} />
    </StoryStage>
  );
}

const H = styled.h3`
  display: flex; align-items: center; gap: 8px; margin: 0 0 12px;
  font-size: 15px; color: ${({ theme }) => theme.accentWarm};
  svg { color: ${({ theme }) => theme.accent}; }
`;
const P = styled.p`margin: 0 0 10px; font-size: 12.5px; line-height: 1.65; color: ${({ theme }) => theme.textSoft};`;
const Steps = styled.div`display: flex; flex-direction: column; gap: 10px;`;
const Step = styled.div`
  display: flex; align-items: center; gap: 14px;
  padding: 12px 14px; border-radius: 12px;
  background: rgba(255,255,255,0.03);
  border: 1px solid ${({ theme }) => theme.borderSoft};
  transition: border-color 0.16s ease, background 0.16s ease;
  &:hover {
    background: rgba(255,255,255,0.05);
    border-color: rgba(255,255,255,0.12);
  }
`;
const StepInfo = styled.div`
  flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px;
  b { font-size: 13px; color: ${({ theme }) => theme.text}; }
  span { font-size: 12px; line-height: 1.5; color: ${({ theme }) => theme.textDim}; }
`;
const Num = styled.div`
  flex: 0 0 auto; width: 28px; height: 28px; border-radius: 8px;
  display: grid; place-items: center; font-size: 12px; font-weight: 800;
  color: #101114;
  background: linear-gradient(135deg, ${({ theme }) => theme.accent}, ${({ theme }) => theme.accent2});
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.45), 0 0 12px rgba(216, 255, 0,0.28);
`;
const Grid = styled.div`
  display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 18px; margin-bottom: 18px;
`;
const BtnRow = styled.div`display: flex; gap: 10px; flex-wrap: wrap; margin-top: 12px;`;
const List = styled.ul`
  list-style: none; display: flex; flex-direction: column; gap: 7px;
  font-size: 12.5px; color: ${({ theme }) => theme.textSoft}; line-height: 1.55;
  li::before { content: "•  "; color: ${({ theme }) => theme.accent}; }
`;
const Kbd = styled.div`
  display: flex; align-items: center; gap: 10px; margin-top: 8px;
  font-size: 12px; color: ${({ theme }) => theme.textSoft};
  code {
    flex: 0 0 auto;
    background: rgba(5,8,16,0.5); border: 1px solid ${({ theme }) => theme.border};
    border-radius: 6px; padding: 3px 8px; font-size: 11px; color: ${({ theme }) => theme.accent};
  }
`;
const Result = styled.div<{ $ok: boolean }>`
  margin-top: 12px; font-size: 12px; line-height: 1.5;
  padding: 10px 12px; border-radius: 12px;
  word-break: break-all;
  color: ${({ theme, $ok }) => ($ok ? theme.success : theme.warning)};
  background: ${({ $ok }) => ($ok ? "rgba(94,242,155,0.08)" : "rgba(255,209,102,0.08)")};
  border: 1px solid ${({ $ok }) => ($ok ? "rgba(94,242,155,0.3)" : "rgba(255,209,102,0.3)")};
`;
const Faq = styled.dl`
  margin: 0; display: flex; flex-direction: column; gap: 6px;
  dt { font-size: 12.5px; font-weight: 650; color: ${({ theme }) => theme.text}; }
  dd { margin: 0 0 8px; font-size: 12px; line-height: 1.55; color: ${({ theme }) => theme.textDim}; }
`;
const Foot = styled.div`
  display: flex; align-items: center; gap: 10px; padding: 0 24px 18px;
  font-size: 11.5px; color: ${({ theme }) => theme.textDim};
  flex-wrap: wrap;
`;
const FootLegalBtn = styled.button`
  margin-left: auto;
  display: inline-flex; align-items: center; gap: 5px;
  height: 28px; padding: 0 11px; border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.04);
  color: ${({ theme }) => theme.textSoft};
  font-size: 11.5px; font-weight: 700;
  &:hover {
    border-color: rgba(216, 255, 0, 0.45);
    color: ${({ theme }) => theme.accent};
  }
`;
