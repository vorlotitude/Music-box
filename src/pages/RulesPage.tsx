import { useMemo, useState } from "react";
import styled from "styled-components";
import { useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { PageHeader, Title, Subtitle, Button, Card, Pill, Muted } from "../components/ui";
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
    events: ["PLAYER_KILL", "HEADSHOT_KILL", "PLAYER_DEATH", "PLAYER_ASSIST", "CLUTCH", "MVP", "FIVE_KILL", "KILLSTREAK", "MULTIKILL", "LOW_HP"],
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

export function RulesPage() {
  const t = useT();
  const [params] = useSearchParams();
  const boxes = useApp((s) => s.boxes);
  const rules = useApp((s) => s.rules);
  const assets = useApp((s) => s.assets);
  const saveRule = useApp((s) => s.saveRule);
  const removeRule = useApp((s) => s.removeRule);
  const saveBox = useApp((s) => s.saveBox);
  const importFiles = useApp((s) => s.importFiles);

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

  const move = (event: GameEventType, from: number, to: number) => {
    const ids = [...trackIds(ruleByEvent.get(event))];
    if (to < 0 || to >= ids.length) return;
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    void patchEvent(event, { ids });
  };

  const setBoxParam = (id: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("box", id);
    window.history.replaceState({}, "", url);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  return (
    <div>
      <PageHeader>
        <div>
          <Title>{t("rules.title")}</Title>
          <Subtitle>{t("rules.subtitle")}</Subtitle>
        </div>
        {boxes.length > 0 && (
          <BoxSelect value={boxId} onChange={(e) => setBoxParam(e.target.value)} aria-label={t("rules.title")}>
            {boxes.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </BoxSelect>
        )}
      </PageHeader>

      {!box ? (
        <Card style={{ margin: "0 20px" }}><Muted>{t("rules.noBox")}</Muted></Card>
      ) : (
        <>
          <Card style={{ margin: "0 20px 16px", padding: "12px 16px" }}>
            <Muted>{t("rules.hint")}</Muted>
          </Card>

          <Groups>
            {EVENT_GROUPS.map((group) => (
              <GroupCard key={group.key}>
                <GroupTitle>{t(group.key)}</GroupTitle>
                {group.events.map((event) => {
                  const rule = ruleByEvent.get(event);
                  const ids = trackIds(rule);
                  const random = rule?.action.type === "PLAY_RANDOM";
                  const label = EVENT_LABELS[event];
                  return (
                    <EventBlock key={event} $active={ids.length > 0} data-testid={`event-${event}`}>
                      <EventHead>
                        <EventName>{label}</EventName>
                        {ids.length > 0 && (
                          <Pill tone={rule?.enabled ? "ok" : "dim"}>
                            {t("rules.trackCount", { n: ids.length })}
                          </Pill>
                        )}
                        <RandomToggle>
                          <input
                            type="checkbox"
                            checked={random}
                            disabled={!rule || ids.length < 2}
                            aria-label={`${label} ${t("rules.random")}`}
                            onChange={(e) => void patchEvent(event, { random: e.target.checked })}
                          />
                          <span>{t("rules.random")}</span>
                        </RandomToggle>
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
                        <Spacer />
                        <Button variant="ghost" onClick={() => void importInto(event)}>
                          <Plus />{t("rules.importInto")}
                        </Button>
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
                      </EventHead>

                      {ids.length > 0 ? (
                        <>
                          <OrderHint>{random ? t("rules.randomHint") : t("rules.orderHint")}</OrderHint>
                          <TrackList>
                            {ids.map((id, i) => {
                              const asset = assets.find((a) => a.id === id);
                              return (
                                <TrackRow key={`${id}-${i}`} data-testid={`track-${event}-${i}`}>
                                  <Index $dim={random}>{i + 1}</Index>
                                  <TrackTitle $missing={!asset}>{asset?.title ?? id}</TrackTitle>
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
                    </EventBlock>
                  );
                })}
              </GroupCard>
            ))}
          </Groups>
        </>
      )}
    </div>
  );
}

const Groups = styled.div`
  display: flex; flex-direction: column; gap: 14px; margin: 0 20px 24px;
`;
const GroupCard = styled(Card)`
  padding: 16px 16px 6px;
`;
const GroupTitle = styled.h3`
  font-size: 14px; color: ${({ theme }) => theme.accentWarm}; margin-bottom: 12px;
  text-transform: uppercase; letter-spacing: .06em;
`;
const EventBlock = styled.div<{ $active: boolean }>`
  border-top: 1px solid ${({ theme }) => theme.borderSoft};
  padding: 10px 0;
  &:first-of-type { border-top: none; }
  opacity: ${({ $active }) => ($active ? 1 : 0.86)};
`;
const EventHead = styled.div`
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
`;
const EventName = styled.span`
  font-size: 13px; font-weight: 700; min-width: 92px;
`;
const Spacer = styled.span`flex: 1;`;
const RandomToggle = styled.label`
  display: inline-flex; align-items: center; gap: 6px; font-size: 12px;
  color: ${({ theme }) => theme.accent}; cursor: pointer;
  input:disabled + span { color: ${({ theme }) => theme.textDim}; }
`;
const EnableToggle = styled.label`
  display: inline-flex; align-items: center; gap: 6px; font-size: 12px;
  color: ${({ theme }) => theme.textDim}; cursor: pointer;
`;
const LibrarySelect = styled.select`
  background: ${({ theme }) => theme.bgElev2}; color: ${({ theme }) => theme.text};
  border: 1px solid ${({ theme }) => theme.border}; border-radius: ${({ theme }) => theme.radiusSm};
  padding: 7px 10px; font-size: 12px; outline: none; max-width: 180px;
  &:focus { border-color: ${({ theme }) => theme.accent}; }
`;
const OrderHint = styled.div`
  font-size: 11px; color: ${({ theme }) => theme.textDim}; margin: 8px 0 6px;
`;
const TrackList = styled.div`display: flex; flex-direction: column; gap: 6px;`;
const TrackRow = styled.div`
  display: flex; align-items: center; gap: 8px; font-size: 12px;
  background: ${({ theme }) => theme.bgElev2}; border: 1px solid ${({ theme }) => theme.border};
  border-radius: ${({ theme }) => theme.radiusSm}; padding: 6px 10px;
`;
const Index = styled.span<{ $dim: boolean }>`
  width: 18px; text-align: center; font-size: 10px; font-weight: 700;
  color: ${({ theme, $dim }) => ($dim ? theme.textDim : theme.accent)};
`;
const TrackTitle = styled.span<{ $missing: boolean }>`
  flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  color: ${({ theme, $missing }) => ($missing ? theme.textDim : theme.text)};
`;
const IconBtn = styled.button`
  display: grid; place-items: center; padding: 4px; background: none; border: none;
  color: ${({ theme }) => theme.textSoft}; border-radius: 6px;
  &:hover:not(:disabled) { color: ${({ theme }) => theme.accent}; background: ${({ theme }) => theme.bg}; }
  &:disabled { opacity: .35; cursor: default; }
`;
const EmptyTrack = styled.div`
  font-size: 12px; color: ${({ theme }) => theme.textDim};
  border: 1px dashed ${({ theme }) => theme.border}; border-radius: ${({ theme }) => theme.radiusSm};
  padding: 8px 10px; margin-top: 8px;
`;
const BoxSelect = styled.select`
  background: ${({ theme }) => theme.bgElev2}; color: ${({ theme }) => theme.text};
  border: 1px solid ${({ theme }) => theme.border}; border-radius: ${({ theme }) => theme.radiusSm};
  padding: 9px 12px; font-size: 13px; outline: none;
  &:focus { border-color: ${({ theme }) => theme.accent}; }
`;
