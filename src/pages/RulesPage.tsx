import { useMemo, useState } from "react";
import styled from "styled-components";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Film, Play, Plus, Trash2, X } from "lucide-react";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { Button, Card, Pill, Muted } from "../components/ui";
import { useT } from "../i18n";
import { GameEventType } from "@core/events/GameEvent";
import { Rule, RuleAction } from "@core/rules/Rule";
import { v4 as uuid } from "uuid";
import { bridge } from "../bridge";

const EVENT_LABELS: Record<GameEventType, string> = {
  GAME_START: "游戏开始", GAME_END: "游戏结束",
  ROUND_START: "新回合开始", HALFTIME: "半场换边", FREEZETIME_START: "回合准备阶段",
  ROUND_WIN: "回合胜利", ROUND_LOSS: "回合失败",
  PLAYER_KILL: "击杀", PLAYER_DEATH: "阵亡", PLAYER_ASSIST: "助攻",
  HEADSHOT_KILL: "爆头击杀", CLUTCH: "残局翻盘", MVP: "MVP",
  ROUND_KILL_1: "第 1 杀", ROUND_KILL_2: "第 2 杀", ROUND_KILL_3: "第 3 杀",
  ROUND_KILL_4: "第 4 杀", ROUND_KILL_5: "第 5 杀",
  GRENADE_THROW: "投掷手雷", FLASH_THROW: "投掷闪光弹", SMOKE_THROW: "投掷烟雾弹",
  BOMB_PLANTED: "成功下包", BOMB_DEFUSED: "成功拆包", MATCH_POINT: "赛点",
  LOW_HP: "低血量", KILLSTREAK: "连续击杀", MULTIKILL: "短时间多杀", FIVE_KILL: "五杀",
};

/** Trigger areas, grouping every canonical event so the board stays readable. */
const EVENT_GROUPS: { key: string; events: GameEventType[] }[] = [
  { key: "rules.gResult", events: ["ROUND_WIN", "ROUND_LOSS"] },
  { key: "rules.gSession", events: ["GAME_START", "GAME_END", "HALFTIME", "MATCH_POINT"] },
  { key: "rules.gRound", events: ["ROUND_START", "FREEZETIME_START", "BOMB_PLANTED", "BOMB_DEFUSED"] },
  {
    key: "rules.gPerformance",
    events: ["PLAYER_KILL", "HEADSHOT_KILL", "ROUND_KILL_1", "ROUND_KILL_2", "ROUND_KILL_3", "ROUND_KILL_4", "ROUND_KILL_5", "PLAYER_DEATH", "PLAYER_ASSIST", "CLUTCH", "MVP", "FIVE_KILL", "KILLSTREAK", "MULTIKILL", "LOW_HP"],
  },
  { key: "rules.gUtility", events: ["GRENADE_THROW", "FLASH_THROW", "SMOKE_THROW"] },
];

function trackIds(rule?: Rule): string[] {
  if (!rule) return [];
  const action = rule.action;
  return action.type === "PLAY_AUDIO" ? (action.assetId ? [action.assetId] : []) : action.assetIds ?? [];
}

function actionFor(ids: string[], random: boolean): RuleAction {
  if (random) return { type: "PLAY_RANDOM", assetIds: ids };
  if (ids.length === 1) return { type: "PLAY_AUDIO", assetId: ids[0] };
  return { type: "PLAY_SEQUENTIAL", assetIds: ids };
}

function fmtDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return "--:--";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function RulesPage() {
  const t = useT();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const boxes = useApp((s) => s.boxes);
  const rules = useApp((s) => s.rules);
  const assets = useApp((s) => s.assets);
  const saveRule = useApp((s) => s.saveRule);
  const removeRule = useApp((s) => s.removeRule);
  const saveBox = useApp((s) => s.saveBox);
  const importFiles = useApp((s) => s.importFiles);
  const importFromVideo = useApp((s) => s.importFromVideo);
  const pushNotice = useApp((s) => s.pushNotice);

  const boxId = params.get("box") ?? boxes[0]?.id ?? "";
  const box = boxes.find((b) => b.id === boxId);

  const ruleByEvent = useMemo(() => {
    const map = new Map<GameEventType, Rule>();
    if (!box) return map;
    for (const id of box.rules ?? []) {
      const rule = rules.find((r) => r.id === id);
      if (rule && !map.has(rule.event)) map.set(rule.event, rule);
    }
    return map;
  }, [box, rules]);

  const [pending, setPending] = useState<GameEventType | null>(null);

  /** Persist one trigger area: its audio list, playback mode and enabled flag. */
  const patchEvent = async (
    event: GameEventType,
    patch: { ids?: string[]; random?: boolean; enabled?: boolean },
  ) => {
    if (!box || pending) return;
    setPending(event);
    try {
      const existing = ruleByEvent.get(event);
      const ids = patch.ids ?? trackIds(existing);
      const random = patch.random ?? existing?.action.type === "PLAY_RANDOM";
      const enabled = patch.enabled ?? existing?.enabled ?? true;

      // Removing the last track removes the trigger altogether.
      if (ids.length === 0) {
        if (existing) {
          await removeRule(existing.id);
          await saveBox({ ...box, rules: (box.rules ?? []).filter((id) => id !== existing.id) });
          await controllerRef.current?.reloadRules();
        }
        return;
      }

      const rule: Rule = existing
        ? { ...existing, action: actionFor(ids, random), enabled, updatedAt: Date.now() }
        : {
            id: uuid(),
            name: EVENT_LABELS[event],
            game: "cs2",
            event,
            conditions: [],
            action: actionFor(ids, random),
            priority: 50,
            cooldownMs: 5000,
            route: "SELF_ONLY",
            enabled,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
      await saveRule(rule);
      if (!(box.rules ?? []).includes(rule.id)) {
        await saveBox({ ...box, rules: [...(box.rules ?? []), rule.id] });
      }
      await controllerRef.current?.reloadRules();
    } finally {
      setPending(null);
    }
  };

  const importInto = async (event: GameEventType) => {
    const files = await bridge.openAudioFiles();
    if (!files.length) return;
    const added = await importFiles(files);
    await patchEvent(event, { ids: [...trackIds(ruleByEvent.get(event)), ...added.map((a) => a.id)] });
  };

  const importVideoInto = async (event: GameEventType) => {
    const before = new Set(useApp.getState().assets.map((a) => a.id));
    const res = await importFromVideo();
    if (res.failed.length) {
      pushNotice({ kind: "error", text: t("library.videoImportFail", { names: res.failed.join(", ") }) });
    }
    if (!res.ok) return;
    const added = useApp.getState().assets.filter((a) => !before.has(a.id)).map((a) => a.id);
    await patchEvent(event, { ids: [...trackIds(ruleByEvent.get(event)), ...added] });
    pushNotice({ kind: "info", text: t("library.videoImportOk", { n: res.ok }) });
  };

  const move = (event: GameEventType, from: number, to: number) => {
    const ids = [...trackIds(ruleByEvent.get(event))];
    if (to < 0 || to >= ids.length) return;
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    void patchEvent(event, { ids });
  };

  const preview = (event: GameEventType) => {
    const rule = ruleByEvent.get(event);
    const ids = trackIds(rule);
    if (!ids.length) return;
    const id = rule?.action.type === "PLAY_RANDOM"
      ? ids[Math.floor(Math.random() * ids.length)]
      : ids[0];
    void controllerRef.current?.playAssetNow(id);
  };

  const clearEvent = (event: GameEventType) => {
    if (!trackIds(ruleByEvent.get(event)).length) return;
    if (confirm(t("rules.clearConfirm", { event: EVENT_LABELS[event] }))) {
      void patchEvent(event, { ids: [] });
    }
  };

  const setBoxParam = (id: string) => setParams({ box: id });

  return (
    <Page>
      <BackBar>
        <Button variant="ghost" onClick={() => navigate("/boxes")}>
          <ArrowLeft />{t("rules.back")}
        </Button>
        {boxes.length > 0 && (
          <BoxSelect value={boxId} onChange={(e) => setBoxParam(e.target.value)} aria-label={t("rules.title")}>
            {boxes.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </BoxSelect>
        )}
      </BackBar>

      {!box ? (
        <Card style={{ margin: "12px 20px" }}><Muted>{t("rules.noBox")}</Muted></Card>
      ) : (
        <BoxFrame>
          <FrameHead>
            <div>
              <FrameTitle>{box.name}</FrameTitle>
              <FrameHint>{t("rules.hint")}</FrameHint>
            </div>
          </FrameHead>

          {EVENT_GROUPS.map((group) => (
            <GroupSection key={group.key}>
              <GroupTitle>{t(group.key)}</GroupTitle>
              <EventGrid>
                {group.events.map((event) => {
                  const rule = ruleByEvent.get(event);
                  const ids = trackIds(rule);
                  const random = rule?.action.type === "PLAY_RANDOM";
                  const label = EVENT_LABELS[event];
                  return (
                    <EventItem key={event} data-testid={`event-${event}`} $active={ids.length > 0}>
                      <EventTop>
                        <EventName>{label}</EventName>
                        {ids.length > 0 && (
                          <Pill tone={rule?.enabled ? "ok" : "dim"}>
                            {t("rules.trackCount", { n: ids.length })}
                          </Pill>
                        )}
                        <Spacer />
                        <EnableToggle>
                          <input
                            type="checkbox"
                            checked={rule?.enabled ?? true}
                            disabled={!rule}
                            aria-label={`${label} ${t("rules.enabledEvent")}`}
                            onChange={(e) => void patchEvent(event, { enabled: e.target.checked })}
                          />
                          <span>{t("rules.enabledEvent")}</span>
                        </EnableToggle>
                      </EventTop>

                      {ids.length > 0 ? (
                        <>
                          {ids.length > 1 && (
                            <OrderHint>{random ? t("rules.randomHint") : t("rules.orderHint")}</OrderHint>
                          )}
                          <TrackList>
                            {ids.map((id, i) => {
                              const asset = assets.find((a) => a.id === id);
                              return (
                                <TrackRow key={`${id}-${i}`} data-testid={`track-${event}-${i}`}>
                                  <Index $dim={random}>{i + 1}</Index>
                                  <TrackInfo>
                                    <TrackTitle $missing={!asset}>{asset?.title ?? id}</TrackTitle>
                                    {asset && <TrackMeta>{fmtDuration(asset.duration)}</TrackMeta>}
                                  </TrackInfo>
                                  <IconBtn
                                    type="button"
                                    disabled={random || i === 0}
                                    aria-label={`${t("rules.moveUp")} ${asset?.title ?? id}`}
                                    onClick={() => move(event, i, i - 1)}
                                  >
                                    <ArrowUp size={13} />
                                  </IconBtn>
                                  <IconBtn
                                    type="button"
                                    disabled={random || i === ids.length - 1}
                                    aria-label={`${t("rules.moveDown")} ${asset?.title ?? id}`}
                                    onClick={() => move(event, i, i + 1)}
                                  >
                                    <ArrowDown size={13} />
                                  </IconBtn>
                                  <IconBtn
                                    type="button"
                                    aria-label={`${t("rules.removeTrack")} ${asset?.title ?? id}`}
                                    onClick={() => void patchEvent(event, { ids: ids.filter((x) => x !== id) })}
                                  >
                                    <X size={13} />
                                  </IconBtn>
                                </TrackRow>
                              );
                            })}
                          </TrackList>
                        </>
                      ) : (
                        <EmptyTrack>{t("rules.noTracks")}</EmptyTrack>
                      )}

                      <CardActions>
                        <MiniBtn type="button" onClick={() => void importInto(event)}>
                          <Plus size={13} />{t("rules.upload")}
                        </MiniBtn>
                        <MiniBtn type="button" onClick={() => void importVideoInto(event)}>
                          <Film size={13} />{t("rules.importVideo")}
                        </MiniBtn>
                        <LibrarySelect
                          value=""
                          data-testid={`add-${event}`}
                          aria-label={`${label} ${t("rules.addFromLibrary")}`}
                          onChange={(e) => {
                            const id = e.target.value;
                            if (id) void patchEvent(event, { ids: [...ids, id] });
                          }}
                        >
                          <option value="">{t("rules.addFromLibrary")}</option>
                          {assets.filter((a) => !ids.includes(a.id)).map((a) => (
                            <option key={a.id} value={a.id}>{a.title}</option>
                          ))}
                        </LibrarySelect>
                        <RandomToggle>
                          <input
                            type="checkbox"
                            checked={random}
                            disabled={!rule}
                            aria-label={`${label} ${t("rules.random")}`}
                            onChange={(e) => void patchEvent(event, { random: e.target.checked })}
                          />
                          <span>{t("rules.random")}</span>
                        </RandomToggle>
                        <MiniBtn type="button" disabled={!ids.length} onClick={() => preview(event)}>
                          <Play size={13} />{t("rules.preview")}
                        </MiniBtn>
                        <MiniBtn type="button" disabled={!ids.length} onClick={() => clearEvent(event)}>
                          <Trash2 size={13} />{t("rules.clear")}
                        </MiniBtn>
                      </CardActions>
                    </EventItem>
                  );
                })}
              </EventGrid>
            </GroupSection>
          ))}
        </BoxFrame>
      )}
    </Page>
  );
}

const Page = styled.div`padding-bottom: 24px;`;
const BackBar = styled.div`
  display: flex; align-items: center; justify-content: space-between;
  padding: 18px 20px 0;
`;
const BoxSelect = styled.select`
  background: ${({ theme }) => theme.bgElev2}; color: ${({ theme }) => theme.text};
  border: 1px solid ${({ theme }) => theme.border}; border-radius: ${({ theme }) => theme.radiusSm};
  padding: 9px 12px; font-size: 13px; outline: none;
  &:focus { border-color: ${({ theme }) => theme.accent}; }
`;
const BoxFrame = styled.div`
  margin: 14px 20px 0; padding: 20px;
  border: 1px solid ${({ theme }) => theme.border}; border-radius: ${({ theme }) => theme.radius};
  background: ${({ theme }) => theme.bgElev};
`;
const FrameHead = styled.div`
  display: flex; align-items: flex-start; justify-content: space-between;
  padding-bottom: 16px; border-bottom: 1px solid ${({ theme }) => theme.border};
`;
const FrameTitle = styled.h2`font-size: 24px; font-weight: 800;`;
const FrameHint = styled.p`font-size: 12px; color: ${({ theme }) => theme.textDim}; margin-top: 6px; max-width: 720px; line-height: 1.5;`;
const GroupSection = styled.section`margin-top: 18px;`;
const GroupTitle = styled.h3`
  font-size: 12px; color: ${({ theme }) => theme.accentWarm}; margin-bottom: 10px;
  text-transform: uppercase; letter-spacing: .06em;
`;
const EventGrid = styled.div`
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px;
  @media (max-width: 900px) { grid-template-columns: 1fr; }
`;
const EventItem = styled.div<{ $active: boolean }>`
  display: flex; flex-direction: column; gap: 9px;
  padding: 14px; border: 1px solid ${({ theme }) => theme.border};
  border-radius: ${({ theme }) => theme.radiusSm};
  background: ${({ theme, $active }) => ($active ? theme.bgElev2 : "transparent")};
`;
const EventTop = styled.div`display: flex; align-items: center; gap: 8px; flex-wrap: wrap;`;
const EventName = styled.span`font-size: 15px; font-weight: 800;`;
const Spacer = styled.span`flex: 1;`;
const EnableToggle = styled.label`
  display: inline-flex; align-items: center; gap: 5px; font-size: 11px;
  color: ${({ theme }) => theme.textDim}; cursor: pointer;
  input { accent-color: ${({ theme }) => theme.accent}; }
  input:disabled + span { opacity: .5; }
`;
const RandomToggle = styled.label`
  display: inline-flex; align-items: center; gap: 5px; font-size: 12px;
  color: ${({ theme }) => theme.accent}; cursor: pointer; white-space: nowrap;
  input { accent-color: ${({ theme }) => theme.accent}; }
  input:disabled + span { color: ${({ theme }) => theme.textDim}; }
`;
const OrderHint = styled.div`font-size: 11px; color: ${({ theme }) => theme.textDim};`;
const TrackList = styled.div`display: flex; flex-direction: column; gap: 5px;`;
const TrackRow = styled.div`
  display: flex; align-items: center; gap: 8px; font-size: 12px;
  background: ${({ theme }) => theme.bg}; border: 1px solid ${({ theme }) => theme.border};
  border-radius: ${({ theme }) => theme.radiusSm}; padding: 6px 9px;
`;
const Index = styled.span<{ $dim: boolean }>`
  width: 16px; text-align: center; font-size: 10px; font-weight: 700;
  color: ${({ theme, $dim }) => ($dim ? theme.textDim : theme.accent)};
`;
const TrackInfo = styled.span`flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px;`;
const TrackTitle = styled.span<{ $missing: boolean }>`
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  color: ${({ theme, $missing }) => ($missing ? theme.textDim : theme.text)};
`;
const TrackMeta = styled.span`font-size: 10px; color: ${({ theme }) => theme.textDim};`;
const IconBtn = styled.button`
  display: grid; place-items: center; padding: 4px; background: none; border: none;
  color: ${({ theme }) => theme.textSoft}; border-radius: 6px;
  &:hover:not(:disabled) { color: ${({ theme }) => theme.accent}; background: ${({ theme }) => theme.bgElev2}; }
  &:disabled { opacity: .3; cursor: default; }
`;
const EmptyTrack = styled.div`
  font-size: 12px; color: ${({ theme }) => theme.textDim};
  border: 1px dashed ${({ theme }) => theme.border}; border-radius: ${({ theme }) => theme.radiusSm};
  padding: 8px 10px;
`;
const CardActions = styled.div`
  display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
  border-top: 1px solid ${({ theme }) => theme.borderSoft}; padding-top: 9px; margin-top: auto;
`;
const MiniBtn = styled.button`
  display: inline-flex; align-items: center; gap: 5px;
  padding: 6px 9px; font-size: 11px; font-weight: 600; white-space: nowrap;
  color: ${({ theme }) => theme.textSoft}; background: transparent;
  border: 1px solid ${({ theme }) => theme.border}; border-radius: ${({ theme }) => theme.radiusSm};
  &:hover:not(:disabled) { color: ${({ theme }) => theme.accent}; border-color: ${({ theme }) => theme.accent}; }
  &:disabled { opacity: .4; cursor: default; }
`;
const LibrarySelect = styled.select`
  background: ${({ theme }) => theme.bg}; color: ${({ theme }) => theme.textSoft};
  border: 1px solid ${({ theme }) => theme.border}; border-radius: ${({ theme }) => theme.radiusSm};
  padding: 6px 8px; font-size: 11px; outline: none; max-width: 170px;
  &:focus { border-color: ${({ theme }) => theme.accent}; }
`;
