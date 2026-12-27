import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { Plus, Trash2, Copy, Settings2, Download, Upload, Sparkles, X, Play, Gamepad2 } from "lucide-react";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { PageHeader, Title, Subtitle, ChapterTag, StoryStage, Button, Grid, Card, Pill, Muted, Row } from "../components/ui";
import { LiquidButton } from "../components/liquid";
import { emitWorldBurst } from "../components/NarrativeWorld";
import { pickRecordCover } from "../assets/covers";
import { useT } from "../i18n";
import { v4 as uuid } from "uuid";
import type { MusicBox, Rule } from "@core/rules/Rule";
import type { AudioRoute } from "@core/events/GameEvent";
import { generateMusicBoxFromPrompt, type AIGenResult } from "@core/ai/promptToMusicBox";

export function MusicBoxesPage() {
  const t = useT();
  const boxes = useApp((s) => s.boxes);
  const rules = useApp((s) => s.rules);
  const assets = useApp((s) => s.assets);
  const saveBox = useApp((s) => s.saveBox);
  const saveRule = useApp((s) => s.saveRule);
  const removeBox = useApp((s) => s.removeBox);
  const exportBox = useApp((s) => s.exportBox);
  const importBoxFromFile = useApp((s) => s.importBoxFromFile);
  const pushNotice = useApp((s) => s.pushNotice);
  const navigate = useNavigate();
  const [gameFilter, setGameFilter] = useState("all");
  const games = Array.from(new Set(boxes.map((b) => b.game).filter(Boolean)));
  const visibleBoxes = gameFilter === "all" ? boxes : boxes.filter((b) => b.game === gameFilter);

  const statsOf = (b: MusicBox) => {
    const ids = new Set<string>();
    for (const id of b.rules ?? []) {
      const rule = rules.find((r) => r.id === id);
      if (!rule) continue;
      const action = rule.action;
      const list = action.type === "PLAY_AUDIO" ? [action.assetId] : action.assetIds ?? [];
      list.forEach((assetId) => { if (assetId) ids.add(assetId); });
    }
    const seconds = [...ids].reduce(
      (sum, id) => sum + (assets.find((a) => a.id === id)?.duration ?? 0),
      0,
    );
    return { tracks: ids.size, minutes: Math.round(seconds / 60) };
  };

  const previewBox = (b: MusicBox) => {
    for (const id of b.rules ?? []) {
      const rule = rules.find((r) => r.id === id);
      if (!rule) continue;
      const action = rule.action;
      const list = action.type === "PLAY_AUDIO" ? [action.assetId] : action.assetIds ?? [];
      const assetId = list.find(Boolean);
      if (assetId) {
        void controllerRef.current?.playAssetNow(assetId);
        return;
      }
    }
    pushNotice({ kind: "info", text: t("boxes.noAudio") });
  };

  const [aiOpen, setAiOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [draft, setDraft] = useState<AIGenResult | null>(null);

  const createBox = async () => {
    const now = Date.now();
    const box: MusicBox = {
      id: uuid(), name: t("boxes.newName", { n: boxes.length + 1 }), description: "",
      game: "cs2", rules: [], volume: 0.8, enabled: true, createdAt: now, updatedAt: now,
    };
    await saveBox(box);
    navigate(`/rules?box=${box.id}`);
  };

  const toggleBoxEnabled = async (b: MusicBox) => {
    await saveBox({ ...b, enabled: !b.enabled, updatedAt: Date.now() });
    await controllerRef.current?.reloadRules();
  };

  const duplicate = async (b: MusicBox) => {
    const now = Date.now();
    const ruleMap = new Map(rules.map((r) => [r.id, r]));
    const newRuleIds: string[] = [];
    for (const id of b.rules ?? []) {
      const src = ruleMap.get(id);
      if (!src) continue;
      const copy = { ...src, id: uuid(), name: t("boxes.copySuffix", { name: src.name }), createdAt: now, updatedAt: now };
      await saveRule(copy);
      newRuleIds.push(copy.id);
    }
    await saveBox({
      ...b, id: uuid(), name: t("boxes.copySuffix", { name: b.name }),
      rules: newRuleIds,
      createdAt: now, updatedAt: now,
    });
  };

  const onDelete = async (b: MusicBox) => {
    if (confirm(t("boxes.deleteConfirm", { name: b.name }))) await removeBox(b.id);
  };

  const generate = () => {
    if (!prompt.trim()) return;
    setDraft(generateMusicBoxFromPrompt(prompt));
  };

  const applyAiBox = async () => {
    if (!draft) return;
    const now = Date.now();
    const assetIds = assets.filter((a) => a.category === "music").map((a) => a.id);
    const box: MusicBox = {
      id: uuid(), name: draft.name, description: draft.description, game: "cs2",
      rules: [], enabled: true, createdAt: now, updatedAt: now,
    };
    const ruleIds: string[] = [];
    for (const g of draft.rules) {
      const rule: Rule = {
        id: uuid(), name: g.name, game: "cs2", event: g.event,
        conditions: g.condition ? [g.condition] : [],
        action: { type: "PLAY_RANDOM", assetIds },
        priority: g.priority, cooldownMs: g.cooldownMs, route: "SELF_ONLY" as AudioRoute,
        enabled: true, createdAt: now, updatedAt: now,
      };
      await saveRule(rule);
      ruleIds.push(rule.id);
    }
    await saveBox({ ...box, rules: ruleIds });
    setAiOpen(false);
    setPrompt("");
    setDraft(null);
    navigate(`/rules?box=${box.id}`);
  };

  return (
    <StoryStage>
      <PageHeader>
        <div>
          <ChapterTag>RECORD SHELF</ChapterTag>
          <Title>{t("boxes.title")}</Title>
          <Subtitle>{t("boxes.subtitle")}</Subtitle>
        </div>
        <Row>
          <GameSelect
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            aria-label={t("boxes.filter")}
          >
            <option value="all">{t("boxes.allGames")}</option>
            {games.map((g) => <option key={g} value={g}>{g.toUpperCase()}</option>)}
          </GameSelect>
          <Button variant="ghost" size="sm" onClick={importBoxFromFile}><Upload />{t("boxes.import")}</Button>
          <Button variant="orange" size="sm" onClick={() => setAiOpen(true)}><Sparkles />{t("boxes.aiGenerate")}</Button>
          <Button size="sm" onClick={createBox}><Plus />{t("boxes.new")}</Button>
        </Row>
      </PageHeader>

      {boxes.length === 0 ? (
        <Card>
          <Muted>{t("boxes.empty")}</Muted>
        </Card>
      ) : (
        <Grid cols={2}>
          {visibleBoxes.map((b, idx) => {
            const stats = statsOf(b);
            const cover = pickRecordCover(b.id, idx);
            return (
              <BoxCard key={b.id} $enabled={b.enabled} data-testid={`box-card-${b.id}`}>
                <SleeveRow>
                  <PeekWrap>
                    <PeekDisc $enabled={b.enabled} aria-hidden />
                    <SleeveCover>
                      <img src={cover} alt="" />
                    </SleeveCover>
                  </PeekWrap>

                  <SleeveInfo>
                    <TopLine>
                      <GameChip>
                        <Gamepad2 size={12} />
                        <span>{t("boxes.gameLabel", { game: b.game ? b.game.toUpperCase() : t("boxes.allGames") })}</span>
                      </GameChip>
                      <StatusToggle
                        type="button"
                        $enabled={b.enabled}
                        onClick={() => void toggleBoxEnabled(b)}
                        title={b.enabled ? t("boxes.active") : t("boxes.off")}
                      >
                        <span className="dot" />
                        {b.enabled ? t("boxes.active") : t("boxes.off")}
                      </StatusToggle>
                    </TopLine>
                    <BoxTitle>{b.name}</BoxTitle>
                    <BoxStats>{t("boxes.statsTracks", { tracks: stats.tracks, minutes: stats.minutes })}</BoxStats>
                  </SleeveInfo>
                </SleeveRow>

                <Actions>
                  <Button
                    size="xs"
                    onClick={(e) => {
                      emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
                      previewBox(b);
                    }}
                  >
                    <Play fill="currentColor" />{t("boxes.play")}
                  </Button>
                  <Button variant="cream" size="xs" onClick={() => navigate(`/rules?box=${b.id}`)}><Settings2 />{t("boxes.edit")}</Button>
                  <Button variant="ghost" size="xs" onClick={() => duplicate(b)}><Copy />{t("boxes.copy")}</Button>
                  <Button variant="ghost" size="xs" onClick={() => exportBox(b.id)}><Download />{t("boxes.export")}</Button>
                  <Button variant="danger" size="xs" onClick={() => onDelete(b)}><Trash2 />{t("boxes.delete")}</Button>
                </Actions>
              </BoxCard>
            );
          })}
        </Grid>
      )}
      <Note>{t("boxes.tip")}</Note>

      {aiOpen && (
        <ModalOverlay onClick={() => setAiOpen(false)}>
          <ModalCard onClick={(e) => e.stopPropagation()}>
            <AiHead>
              <div>
                <AiTitle><Sparkles size={15} /> {t("boxes.aiTitle")}</AiTitle>
                <AiSub>{t("boxes.aiSubtitle")}</AiSub>
              </div>
              <CloseBtn aria-label="close" onClick={() => setAiOpen(false)}><X size={15} /></CloseBtn>
            </AiHead>
            <AiBody>
              <PromptInput
                data-testid="ai-prompt"
                placeholder={t("boxes.aiPlaceholder")}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
              <Row style={{ justifyContent: "flex-end" }}>
                <Button variant="cream" size="sm" onClick={generate} disabled={!prompt.trim()}>{t("boxes.generate")}</Button>
              </Row>

              {draft && (
                <PrevCard data-testid="ai-preview">
                  <PrevTitle><strong>{draft.name}</strong></PrevTitle>
                  {draft.rules.map((r) => (
                    <PrevRow key={r.event}>
                      <code>{r.event}</code>
                      <span>{t("boxes.priority", { n: r.priority })}</span>
                      <span>{t("boxes.cooldown", { n: Math.round(r.cooldownMs / 1000) })}</span>
                      {r.condition && <Pill tone="accent">{r.condition.field} {r.condition.operator} {r.condition.value}</Pill>}
                    </PrevRow>
                  ))}
                </PrevCard>
              )}

              <AiActions>
                <Button variant="ghost" size="sm" onClick={() => setAiOpen(false)}>{t("boxes.cancel")}</Button>
                <Button size="sm" data-testid="ai-apply" onClick={applyAiBox} disabled={!draft}>{t("boxes.apply")}</Button>
              </AiActions>
            </AiBody>
          </ModalCard>
        </ModalOverlay>
      )}
    </StoryStage>
  );
}

const PeekDisc = styled.div<{ $enabled: boolean }>`
  position: absolute;
  top: 6px;
  right: -12px;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    ${({ $enabled }) => ($enabled ? "#ff5a1f" : "#555966")} 0 24%,
    #111215 25% 58%,
    #252832 59% 63%,
    #111215 64%
  );
  border: 2px solid #000000;
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
`;

const BoxCard = styled(Card)<{ $enabled: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 16px;
  border: 2px solid ${({ $enabled }) => ($enabled ? "#d8ff00" : "#000000")};
  box-shadow: ${({ $enabled }) => ($enabled ? "5px 5px 0 #d8ff00" : "4px 4px 0 #000000")};
  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.16s ease, box-shadow 0.16s ease;

  &:hover {
    transform: translateY(-3px);
    border-color: #d8ff00;
    box-shadow: 6px 6px 0 #d8ff00;
  }
  &:hover ${PeekDisc} {
    transform: translateX(22px) rotate(42deg);
  }
`;

const SleeveRow = styled.div`
  display: flex;
  align-items: center;
  gap: 28px;
`;

const PeekWrap = styled.figure`
  position: relative;
  width: 108px;
  height: 108px;
  flex: 0 0 auto;
`;

const SleeveCover = styled.span`
  display: block;
  position: relative;
  z-index: 2;
  width: 108px;
  height: 108px;
  border-radius: 12px;
  overflow: hidden;
  border: 2.5px solid #000000;
  box-shadow: 4px 4px 0 #000000;
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
`;

const SleeveInfo = styled.section`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const TopLine = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
`;

const GameChip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: 999px;
  background: #101114;
  color: #b0b4c0;
  border: 1.5px solid #2b2f3a;
  font-size: 10.5px;
  font-weight: 800;
`;

const StatusToggle = styled.button<{ $enabled: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  border: 1.5px solid #000000;
  background: ${({ $enabled }) => ($enabled ? "#d8ff00" : "#262932")};
  color: ${({ $enabled }) => ($enabled ? "#101114" : "#b0b4c0")};
  box-shadow: 2px 2px 0 #000000;
  transition: transform 0.1s ease, box-shadow 0.1s ease;

  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: ${({ $enabled }) => ($enabled ? "#101114" : "#7c8190")};
  }
  &:hover {
    transform: translate(-1px, -1px);
    box-shadow: 3px 3px 0 #000000;
  }
  &:active {
    transform: translate(1px, 1px);
    box-shadow: 1px 1px 0 #000000;
  }
`;

const BoxTitle = styled.h3`
  font-size: 20px;
  font-weight: 900;
  color: #f6f4ee;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const BoxStats = styled(Muted)`
  font-size: 12.5px;
  font-weight: 600;
`;

const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 7px;
  padding-top: 12px;
  border-top: 1.5px solid rgba(255, 255, 255, 0.07);
  flex-wrap: wrap;
`;

const GameSelect = styled.select`
  height: 35px;
  padding: 0 12px;
  border-radius: 9px;
  border: 2px solid #000000;
  background: #22252d;
  color: ${({ theme }) => theme.text};
  font-size: 12px;
  font-weight: 800;
  box-shadow: 3px 3px 0 #000000;
  outline: none;
  cursor: pointer;
  &:focus { border-color: #d8ff00; }
`;

const Note = styled(Muted)`
  font-size: 12px;
  display: block;
  margin-top: 18px;
`;

const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  background: rgba(8, 9, 12, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 60;
`;

const ModalCard = styled.div`
  width: min(540px, 92vw);
  border-radius: 20px;
  background: #f4f1e8;
  color: #101114;
  border: 2.5px solid #000000;
  box-shadow: 7px 7px 0 #d8ff00;
  display: flex;
  flex-direction: column;
  max-height: 84vh;
  overflow: hidden;
  animation: pop-in 0.22s cubic-bezier(0.22, 1, 0.36, 1);
`;

const AiHead = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 18px 22px;
  border-bottom: 2px solid #000000;
  background: #ece7da;
`;

const CloseBtn = styled(LiquidButton).attrs({ variant: "cream", size: "xs", shape: "circle" })`
  svg { width: 13px; height: 13px; }
`;

const AiTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 900;
  font-size: 16px;
  color: #101114;
`;

const AiSub = styled.span`
  font-size: 12px;
  margin-top: 4px;
  max-width: 400px;
  display: block;
  line-height: 1.5;
  color: #4f4c45;
`;

const AiBody = styled.div`
  padding: 18px 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: auto;
`;

const PromptInput = styled.textarea`
  width: 100%;
  min-height: 82px;
  resize: vertical;
  padding: 12px 14px;
  border-radius: 12px;
  border: 2px solid #000000;
  background: #ffffff;
  color: #101114;
  font: inherit;
  font-size: 13.5px;
  font-weight: 600;
  outline: none;
  &:focus { box-shadow: 3px 3px 0 #d8ff00; }
`;

const PrevCard = styled.div`
  border: 2px solid #000000;
  background: #1a1c21;
  color: #f6f4ee;
  border-radius: 12px;
  padding: 14px;
  box-shadow: 3px 3px 0 #000000;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const PrevTitle = styled.div`
  font-size: 13.5px;
  strong { color: #d8ff00; font-weight: 800; }
`;

const PrevRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  flex-wrap: wrap;
  code {
    padding: 2px 8px;
    border-radius: 6px;
    background: #d8ff00;
    color: #101114;
    font-weight: 800;
    font-size: 11px;
  }
`;

const AiActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 6px;
`;
