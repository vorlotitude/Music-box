import styled from "styled-components";
import { useEffect, useState } from "react";
import { Gamepad2, Scale, ChevronDown, Radio } from "lucide-react";
import { useApp } from "../state/useApp";
import { navigateTo } from "../navBus";
import { legalNotesFor } from "@core/adapters/legalNotes";
import { buildCs2GsiConfig } from "@core/adapters/cs2/gsiConfig";
import { PageHeader, Title, Subtitle, ChapterTag, StoryStage, Card, Grid, Pill, Button, Muted, Row } from "../components/ui";
import { emitWorldBurst } from "../components/NarrativeWorld";
import { useT } from "../i18n";
import { bridge, type ValorantWindowStatus } from "../bridge";
import { valorantCapture, type ValorantCaptureStatus } from "../valorant/capture";
import { hasCalibratedProfile, loadProfileSet } from "../valorant/profile";

const GAMES = [
  { id: "cs2", name: "CS2", noteKey: "games.noteCs2", status: "supported", accent: "#ff5a1f" },
  { id: "lol", name: "League of Legends", noteKey: "games.noteLol", status: "supported", accent: "#d8ff00" },
  { id: "valorant", name: "VALORANT", noteKey: "games.noteValorant", status: "supported", accent: "#ff4655" },
  { id: "pubg", name: "PUBG", noteKey: "games.noteWhatever", status: "coming-soon", accent: "#f6c15c" },
  { id: "apex", name: "Apex Legends", noteKey: "games.noteWhatever", status: "coming-soon", accent: "#18e0c2" },
] as const;

export function GamesPage() {
  const t = useT();
  const lang = useApp((s) => s.settings.language);
  const gameConnected = useApp((s) => s.gameConnected);
  const gsiPort = useApp((s) => s.settings.gsiPort);
  const gsiSecret = useApp((s) => s.settings.gsiSharedSecret);
  const lcuConnected = useApp((s) => s.lcuConnected);
  const pushNotice = useApp((s) => s.pushNotice);
  const [openLegal, setOpenLegal] = useState<string | null>(null);
  const [valorant, setValorant] = useState<ValorantWindowStatus>({
    detected: false,
    safeMode: false,
  });
  const [capture, setCapture] = useState<ValorantCaptureStatus>(valorantCapture.getStatus());
  const valorantCalibrated = hasCalibratedProfile(loadProfileSet());

  useEffect(() => {
    let alive = true;
    void bridge
      .valorantStatus()
      .then((s) => {
        if (alive) setValorant(s);
      })
      .catch(() => undefined);
    const off = bridge.onValorantWindow((s) => setValorant(s));
    return () => {
      alive = false;
      off();
    };
  }, []);

  useEffect(() => valorantCapture.subscribe(setCapture), []);

  const startValorant = async () => {
    if (!hasCalibratedProfile(loadProfileSet())) {
      navigateTo("/valorant");
      return;
    }
    try {
      await valorantCapture.startAuto();
    } catch (e) {
      pushNotice({
        kind: "error",
        text: t("valorant.startFail", { msg: (e as Error).message }),
      });
    }
  };

  const cfgText = () => buildCs2GsiConfig({ port: gsiPort, secret: gsiSecret ?? "" });

  const copyCfg = async () => {
    try {
      await navigator.clipboard.writeText(cfgText());
      pushNotice({
        kind: "info",
        text: t("games.cfgCopied", { path: "<Steam>/steamapps/common/Counter-Strike Global Offensive/game/csgo/cfg/" }),
      });
    } catch {
      /* noop */
    }
  };

  const handleCs2Result = (res: Awaited<ReturnType<typeof bridge.installCs2Config>> | null) => {
    if (!res) return;
    if (res.ok) {
      pushNotice({ kind: "info", text: t("games.cfgInstalled", { path: res.path }) });
    } else if (res.reason === "notFound") {
      pushNotice({ kind: "warn", text: t("games.cfgNotFound") });
    } else {
      pushNotice({
        kind: "error",
        text: t("games.cfgWriteFail", { msg: res.message ?? res.reason }),
      });
    }
  };

  const installCfg = async () => {
    try {
      handleCs2Result(await bridge.installCs2Config());
    } catch (e) {
      pushNotice({ kind: "error", text: t("games.cfgWriteFail", { msg: (e as Error).message }) });
    }
  };

  const pickCs2Folder = async () => {
    try {
      const res = await bridge.installCs2ConfigManual?.();
      handleCs2Result(res ?? null);
    } catch (e) {
      pushNotice({ kind: "error", text: t("games.cfgWriteFail", { msg: (e as Error).message }) });
    }
  };

  const renderCard = (g: (typeof GAMES)[number], featured = false) => {
    const isCs2 = g.id === "cs2";
    const isLol = g.id === "lol";
    const isValorant = g.id === "valorant";
    const connected = isCs2
      ? gameConnected
      : isLol
        ? lcuConnected
        : isValorant
          ? valorant.detected || capture.state === "running"
          : false;
    const legal = legalNotesFor(g.id, lang === "zh" ? "zh" : "en");
    const open = openLegal === g.id;

    return (
      <GameCard key={g.id} $live={connected} $featured={featured}>
        <GameRow>
          <GameIcon $accent={g.accent} $live={connected}>
            {featured ? <Radio size={19} /> : <Gamepad2 size={18} />}
          </GameIcon>
          <div style={{ minWidth: 0 }}>
            <Name>{g.name}</Name>
            <Note>{t(g.noteKey)}</Note>
          </div>
          <Right>
            {g.status === "supported" && (
              <Pill tone={connected ? "ok" : "bad"}>
                {connected ? "● " + t("common.connected") : "○ " + t("common.standby")}
              </Pill>
            )}
            {g.status === "coming-soon" && <Pill tone="dim">{t("games.comingSoon")}</Pill>}
          </Right>
        </GameRow>

        {isCs2 && (
          <SetupRow>
            <SetupDesc>{t("games.cs2Setup", { code: "" })}</SetupDesc>
            <Row style={{ flexWrap: "wrap", gap: 8 }}>
              <Button
                size="sm"
                onClick={(e) => {
                  emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
                  void installCfg();
                }}
                data-testid="install-gsi-cfg"
              >
                {t("games.installCfg")}
              </Button>
              <Button size="sm" variant="ghost" onClick={pickCs2Folder} data-testid="pick-gsi-dir">
                {t("games.pickCfgDir")}
              </Button>
              <Button size="sm" variant="ghost" onClick={copyCfg} data-testid="copy-gsi-cfg">
                {t("games.copyCfg")}
              </Button>
            </Row>
          </SetupRow>
        )}

        {isLol && (
          <SetupRow>
            <SetupDesc style={{ marginBottom: 0 }}>{t("games.lolSetup")}</SetupDesc>
          </SetupRow>
        )}

        {isValorant && (
          <SetupRow>
            <SetupDesc>{t("games.valorantSetup")}</SetupDesc>
            <Row style={{ flexWrap: "wrap", gap: 8 }}>
              <Button size="sm" variant="ghost" onClick={() => navigateTo("/valorant")}>
                {t("games.valorantOpen")}
              </Button>
              {capture.state === "running" ? (
                <Button size="sm" variant="danger" onClick={() => valorantCapture.stop()}>
                  {t("games.valorantStop")}
                </Button>
              ) : (
                <Button size="sm" onClick={() => void startValorant()}>
                  {valorantCalibrated
                    ? t("games.valorantStart")
                    : t("games.valorantNoProfile")}
                </Button>
              )}
              {capture.state === "running" && <Pill tone="ok">{t("valorant.running")}</Pill>}
              {valorant.safeMode && <Pill tone="dim">{t("valorant.safetyTitle")}</Pill>}
            </Row>
          </SetupRow>
        )}

        <LegalWrap>
          <LegalToggle type="button" onClick={() => setOpenLegal(open ? null : g.id)} $open={open}>
            <Scale size={13} />
            <span>{t("games.legalToggle")}</span>
            <ChevronDown
              size={14}
              style={{
                marginLeft: "auto",
                transition: "transform 0.2s ease",
                transform: open ? "rotate(180deg)" : "none",
              }}
            />
          </LegalToggle>
          {open && (
            <LegalBody>
              <LegalRow>
                <dt>{t("games.lInterface")}</dt>
                <dd>{legal.interfaceUsed}</dd>
              </LegalRow>
              <LegalRow>
                <dt>{t("games.lNoInjection")}</dt>
                <dd>
                  {legal.injectionFree
                    ? isValorant
                      ? t("games.lYesScreen")
                      : isLol
                        ? t("games.lYesLcu")
                        : isCs2
                          ? t("games.lYesGsi")
                          : t("games.lNotImplemented")
                    : t("games.lNo")}
                </dd>
              </LegalRow>
              <LegalRow>
                <dt>{t("games.lNoMemory")}</dt>
                <dd>{legal.memoryReading ? t("games.lUsesMemory") : t("games.lYes")}</dd>
              </LegalRow>
              <LegalRow>
                <dt>{t("games.lTermsChecked")}</dt>
                <dd>{legal.termsChecked ? t("games.lReviewed") : t("games.lNotReverified")}</dd>
              </LegalRow>
              <LegalNoteBlock>
                <b>{t("games.lAntiCheat")}</b>
                <span>{legal.antiCheatConsiderations}</span>
              </LegalNoteBlock>
              <LegalNoteBlock>
                <b>{t("games.lKnown")}</b>
                <span>{legal.knownLimitations}</span>
              </LegalNoteBlock>
              <LegalDisclaimerNote>{t("games.legalNoGuarantee")}</LegalDisclaimerNote>
            </LegalBody>
          )}
        </LegalWrap>
      </GameCard>
    );
  };

  return (
    <StoryStage>
      <PageHeader>
        <div>
          <ChapterTag>GAME ADAPTERS</ChapterTag>
          <Title>{t("games.title")}</Title>
          <Subtitle>{t("games.subtitle")}</Subtitle>
        </div>
      </PageHeader>

      <SpotlightWrap>{renderCard(GAMES[0], true)}</SpotlightWrap>
      <Grid cols={2}>{GAMES.slice(1).map((g) => renderCard(g, false))}</Grid>
    </StoryStage>
  );
}

const SpotlightWrap = styled.div`
  margin-bottom: 16px;
`;

const GameCard = styled(Card)<{ $live: boolean; $featured: boolean }>`
  display: flex;
  flex-direction: column;
  border: 2px solid ${({ $live, $featured }) => ($live ? "#d8ff00" : $featured ? "#ff5a1f" : "#000000")};
  box-shadow: ${({ $live, $featured }) =>
    $live ? "5px 5px 0 #d8ff00" : $featured ? "5px 5px 0 #ff5a1f" : "4px 4px 0 #000000"};
  background: #1a1c21;
`;

const GameRow = styled.div`
  display: flex;
  align-items: center;
  gap: 13px;
`;

const GameIcon = styled.div<{ $accent: string; $live: boolean }>`
  width: 42px;
  height: 42px;
  border-radius: 12px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  background: ${({ $live, $accent }) => ($live ? `${$accent}26` : "rgba(255, 255, 255, 0.05)")};
  border: 1px solid ${({ $live, $accent }) => ($live ? `${$accent}66` : "rgba(255, 255, 255, 0.10)")};
  color: ${({ $accent }) => $accent};
`;

const Name = styled.h3`
  font-size: 17px;
  font-weight: 800;
`;

const Note = styled(Muted)`
  display: block;
  font-size: 12px;
  margin-top: 2px;
`;

const Right = styled.div`
  margin-left: auto;
  flex: 0 0 auto;
`;

const SetupRow = styled.div`
  border-top: 1px solid ${({ theme }) => theme.borderSoft};
  margin-top: 15px;
  padding-top: 14px;
`;

const SetupDesc = styled(Muted)`
  font-size: 12.5px;
  display: block;
  line-height: 1.6;
  margin-bottom: 12px;
  color: ${({ theme }) => theme.textSoft};
`;

const LegalWrap = styled.div`
  margin-top: auto;
  padding-top: 14px;
`;

const LegalToggle = styled.button<{ $open: boolean }>`
  display: flex;
  align-items: center;
  width: 100%;
  height: 34px;
  padding: 0 12px;
  gap: 8px;
  border-radius: 10px;
  border: 1px solid ${({ $open }) => ($open ? "rgba(216, 255, 0, 0.34)" : "rgba(255, 255, 255, 0.09)")};
  background: ${({ $open }) => ($open ? "rgba(216, 255, 0, 0.08)" : "rgba(255, 255, 255, 0.03)")};
  color: ${({ theme, $open }) => ($open ? theme.accent : theme.textSoft)};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  text-align: left;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
  &:hover {
    background: rgba(255, 255, 255, 0.07);
    color: ${({ theme }) => theme.text};
  }
`;

const LegalBody = styled.div`
  margin-top: 10px;
  padding: 13px;
  border-radius: 12px;
  background: #0e0f12;
  border: 1px solid ${({ theme }) => theme.borderSoft};
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: pop-in 0.18s cubic-bezier(0.22, 1, 0.36, 1);
`;

const LegalRow = styled.div`
  display: flex;
  gap: 12px;
  font-size: 12px;
  line-height: 1.5;
  dt {
    width: 120px;
    flex-shrink: 0;
    color: ${({ theme }) => theme.textDim};
    text-transform: uppercase;
    letter-spacing: 0.04em;
    font-size: 10.5px;
    font-weight: 650;
    padding-top: 1px;
  }
  dd { color: ${({ theme }) => theme.textSoft}; }
`;

const LegalNoteBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  line-height: 1.55;
  border-top: 1px solid ${({ theme }) => theme.borderSoft};
  padding-top: 8px;
  b {
    color: ${({ theme }) => theme.textDim};
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  span { color: ${({ theme }) => theme.textSoft}; }
`;

const LegalDisclaimerNote = styled.div`
  margin-top: 2px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 90, 31, 0.08);
  border: 1px solid rgba(255, 90, 31, 0.28);
  font-size: 11.5px;
  line-height: 1.5;
  color: #ffb193;
`;
