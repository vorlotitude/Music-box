import { useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Film, Play, Plus, Search, Trash2, X } from "lucide-react";
import { useApp } from "../state/useApp";
import { controllerRef } from "../state/AppProvider";
import { Button, Card, ChapterTag, StoryStage, Pill, Muted, ToggleSwitch } from "../components/ui";
import { LiquidButton } from "../components/liquid";
import { emitWorldBurst } from "../components/NarrativeWorld";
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

const TOTAL_EVENTS = EVENT_GROUPS.reduce((sum, g) => sum + g.events.length, 0);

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

  const [onlyBound, setOnlyBound] = useState(false);
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [flashEvent, setFlashEvent] = useState<GameEventType | null>(null);
  const flashTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    };
  }, []);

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

  const boundCount = useMemo(() => {
    let n = 0;
    for (const r of ruleByEvent.values()) {
      if (trackIds(r).length > 0) n += 1;
    }
    return n;
  }, [ruleByEvent]);

  const [pending, setPending] = useState<GameEventType | null>(null);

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

      if (ids.length === 0) {
        if (existing) {
          await removeRule(existing.id);
          await saveBox({ ...box, rules: (box.rules ?? []).filter((id) => id !== existing.id) });
          await controllerRef.current?.reloadRules();
        }
        return;
      }

      const rule: Rule = existing
        ? { ...existing, game: box.game, action: actionFor(ids, random), enabled, updatedAt: Date.now() }
        : {
            id: uuid(),
            name: EVENT_LABELS[event],
            game: box.game,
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

  const pulseCard = (event: GameEventType) => {
    setFlashEvent(event);
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlashEvent(null), 650);
  };

  const preview = (event: GameEventType) => {
    const rule = ruleByEvent.get(event);
    const ids = trackIds(rule);
    if (!ids.length) return;
    const id = rule?.action.type === "PLAY_RANDOM"
      ? ids[Math.floor(Math.random() * ids.length)]
      : ids[0];
    pulseCard(event);
    void controllerRef.current?.playAssetNow(id);
  };

  const clearEvent = (event: GameEventType) => {
    if (!trackIds(ruleByEvent.get(event)).length) return;
    if (confirm(t("rules.clearConfirm", { event: EVENT_LABELS[event] }))) {
      void patchEvent(event, { ids: [] });
    }
  };

  const createFirstBox = async () => {
    const now = Date.now();
    const created = {
      id: uuid(),
      name: t("onb.boxName"),
      description: "",
      game: "cs2" as const,
      rules: [],
      volume: 0.8,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    };
    await saveBox(created);
    await controllerRef.current?.reloadRules();
    setParams({ box: created.id });
  };

  const setBoxParam = (id: string) => setParams({ box: id });
  const q = search.trim().toLowerCase();
  const coveragePct = Math.round((boundCount / TOTAL_EVENTS) * 100);

  return (
    <StoryStage>
      <TopRow>
        <Button variant="ghost" size="sm" onClick={() => navigate("/boxes")}>
          <ArrowLeft />{t("rules.back")}
        </Button>
        {boxes.length > 0 && (
          <BoxSelect value={boxId} onChange={(e) => setBoxParam(e.target.value)} aria-label={t("rules.title")}>
            {boxes.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </BoxSelect>
        )}
      </TopRow>

      {!box ? (
        <EmptyBoxCard>
          <Muted>{t("rules.noBox")}</Muted>
          <Button size="sm" onClick={() => void createFirstBox()}>
            <Plus />{t("rules.createFirstBox")}
          </Button>
        </EmptyBoxCard>
      ) : (
        <ComposerWrap>
          <ComposerHead>
            <div>
              <ChapterTag>TRIGGER COMPOSER</ChapterTag>
              <FrameTitle>{box.name}</FrameTitle>
              <FrameHint>{t("rules.hint")}</FrameHint>
            </div>
            <HeadRight>
              <CoverageBox>
                <div className="meta">
                  <span>{boundCount} / {TOTAL_EVENTS}</span>
                  <b>{coveragePct}%</b>
                </div>
                <div className="bar"><i style={{ width: `${coveragePct}%` }} /></div>
              </CoverageBox>
              <MiniSearch>
                <Search size={13} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("rules.searchPlaceholder")}
                />
                {search && (
                  <ClearBtn type="button" onClick={() => setSearch("")} aria-label="Clear">
                    <X size={11} />
                  </ClearBtn>
                )}
              </MiniSearch>
            </HeadRight>
          </ComposerHead>

          <FilterStrip>
            <FilterChip
              type="button"
              $active={!onlyBound && groupFilter === "all"}
              onClick={() => {
                setOnlyBound(false);
                setGroupFilter("all");
              }}
            >
              {t("rules.filterAll", { n: TOTAL_EVENTS })}
            </FilterChip>
            <FilterChip
              type="button"
              $active={onlyBound}
              onClick={() => {
                setOnlyBound(true);
                setGroupFilter("all");
              }}
            >
              {t("rules.filterBound", { n: boundCount })}
            </FilterChip>
            <DividerDot />
            {EVENT_GROUPS.map((g) => (
              <FilterChip
                key={g.key}
                type="button"
                $active={!onlyBound && groupFilter === g.key}
                onClick={() => {
                  setOnlyBound(false);
                  setGroupFilter(g.key);
                }}
              >
                {t(g.key)} · {g.events.length}
              </FilterChip>
            ))}
          </FilterStrip>

          {EVENT_GROUPS.filter((g) => groupFilter === "all" || groupFilter === g.key).map((group) => {
            const events = group.events.filter((ev) => {
              if (onlyBound && trackIds(ruleByEvent.get(ev)).length === 0) return false;
              if (!q) return true;
              return EVENT_LABELS[ev].toLowerCase().includes(q) || ev.toLowerCase().includes(q);
            });
            if (events.length === 0) return null;
            return (
              <GroupSection key={group.key}>
                <GroupTitle>{t(group.key)}</GroupTitle>
                <EventGrid>
                  {events.map((event) => {
                    const rule = ruleByEvent.get(event);
                    const ids = trackIds(rule);
                    const random = rule?.action.type === "PLAY_RANDOM";
                    const label = EVENT_LABELS[event];
                    const isFlashing = flashEvent === event;
                    return (
                      <EventItem
                        key={event}
                        data-testid={`event-${event}`}
                        $active={ids.length > 0}
                        $flashing={isFlashing}
                      >
                        <EventTop>
                          <EventName>{label}</EventName>
                          {ids.length > 0 && (
                            <Pill tone={rule?.enabled ? "ok" : "dim"}>
                              {t("rules.trackCount", { n: ids.length })}
                            </Pill>
                          )}
                          <Spacer />
                          <EnableToggle>
                            <SmallSwitch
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
                                    <TrackInfo
                                      onClick={() => {
                                        pulseCard(event);
                                        void controllerRef.current?.playAssetNow(id);
                                      }}
                                      title={t("rules.preview")}
                                    >
                                      <TrackTitle $missing={!asset}>{asset?.title ?? id}</TrackTitle>
                                      {asset && <TrackMeta>{fmtDuration(asset.duration)}</TrackMeta>}
                                    </TrackInfo>
                                    <IconBtn
                                      type="button"
                                      disabled={random || i === 0}
                                      aria-label={`${t("rules.moveUp")} ${asset?.title ?? id}`}
                                      onClick={() => move(event, i, i - 1)}
                                    >
                                      <ArrowUp size={12} />
                                    </IconBtn>
                                    <IconBtn
                                      type="button"
                                      disabled={random || i === ids.length - 1}
                                      aria-label={`${t("rules.moveDown")} ${asset?.title ?? id}`}
                                      onClick={() => move(event, i, i + 1)}
                                    >
                                      <ArrowDown size={12} />
                                    </IconBtn>
                                    <IconBtn
                                      type="button"
                                      aria-label={`${t("rules.removeTrack")} ${asset?.title ?? id}`}
                                      onClick={() => void patchEvent(event, { ids: ids.filter((x) => x !== id) })}
                                    >
                                      <X size={12} />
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
                          <ActionGroup>
                            <MiniBtn type="button" onClick={() => void importInto(event)}>
                              <Plus size={12} />{t("rules.upload")}
                            </MiniBtn>
                            <MiniBtn type="button" onClick={() => void importVideoInto(event)}>
                              <Film size={12} />{t("rules.importVideo")}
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
                          </ActionGroup>
                          <ActionGroup>
                            <RandomToggle>
                              <SmallSwitch
                                checked={random}
                                disabled={!rule}
                                aria-label={`${label} ${t("rules.random")}`}
                                onChange={(e) => void patchEvent(event, { random: e.target.checked })}
                              />
                              <span>{t("rules.random")}</span>
                            </RandomToggle>
                            <Spacer />
                            <MiniBtn
                              type="button"
                              disabled={!ids.length}
                              onClick={(e) => {
                                emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
                                preview(event);
                              }}
                            >
                              <Play size={12} />{t("rules.preview")}
                            </MiniBtn>
                            <MiniBtn type="button" disabled={!ids.length} onClick={() => clearEvent(event)}>
                              <Trash2 size={12} />{t("rules.clear")}
                            </MiniBtn>
                          </ActionGroup>
                        </CardActions>
                      </EventItem>
                    );
                  })}
                </EventGrid>
              </GroupSection>
            );
          })}
        </ComposerWrap>
      )}
    </StoryStage>
  );
}

const TopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 16px;
  margin-bottom: 14px;
`;

const EmptyBoxCard = styled(Card)`
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
`;

const BoxSelect = styled.select`
  height: 34px;
  padding: 0 13px;
  border-radius: 10px;
  border: 1px solid ${({ theme }) => theme.border};
  background: #1a1c21;
  color: ${({ theme }) => theme.text};
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.3;
  outline: none;
  cursor: pointer;
  &:focus { border-color: rgba(216, 255, 0, 0.55); }
`;

const ComposerWrap = styled(Card)`
  padding: 22px 24px;
`;

const ComposerHead = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding-bottom: 18px;
  border-bottom: 1px solid ${({ theme }) => theme.borderSoft};
`;

const HeadRight = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
`;

const CoverageBox = styled.div`
  width: 128px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  .meta {
    display: flex;
    justify-content: space-between;
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
    span { color: ${({ theme }) => theme.textDim}; }
    b { color: ${({ theme }) => theme.accent}; font-weight: 700; }
  }
  .bar {
    height: 5px;
    border-radius: 99px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
    i {
      display: block;
      height: 100%;
      border-radius: 99px;
      background: linear-gradient(90deg, #d8ff00, #18e0c2);
      transition: width 0.3s ease;
    }
  }
`;

const FrameTitle = styled.h2`
  font-size: 25px;
  font-weight: 800;
`;

const FrameHint = styled.p`
  font-size: 12.5px;
  color: ${({ theme }) => theme.textSoft};
  margin-top: 5px;
  max-width: 600px;
  line-height: 1.6;
`;

const FilterStrip = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 15px;
`;

const DividerDot = styled.span`
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.22);
  margin: 0 3px;
`;

const FilterChip = styled.button<{ $active: boolean }>`
  height: 30px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 800;
  border: 2px solid #000000;
  background: ${({ $active }) => ($active ? "#d8ff00" : "#22252d")};
  color: ${({ $active }) => ($active ? "#101114" : "#b0b4c0")};
  box-shadow: ${({ $active }) => ($active ? "1px 1px 0 #000000" : "2px 2px 0 #000000")};
  transition: transform 0.1s ease, background 0.14s ease, color 0.14s ease;
  &:hover {
    background: ${({ $active }) => ($active ? "#e4ff47" : "#2c303b")};
    color: ${({ $active }) => ($active ? "#101114" : "#ffffff")};
  }
`;

const MiniSearch = styled.div`
  display: flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  padding: 0 11px;
  border-radius: 10px;
  background: #0e0f12;
  border: 1px solid ${({ theme }) => theme.border};
  color: ${({ theme }) => theme.textDim};
  width: 196px;
  transition: border-color 0.16s ease;
  &:focus-within {
    border-color: rgba(216, 255, 0, 0.55);
  }
  input {
    width: 100%;
    border: none;
    outline: none;
    background: transparent;
    color: ${({ theme }) => theme.text};
    font-size: 12px;
    &::placeholder { color: ${({ theme }) => theme.textDim}; }
  }
`;

const ClearBtn = styled.button`
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.12);
  color: ${({ theme }) => theme.textSoft};
  &:hover { background: rgba(255, 255, 255, 0.24); color: #fff; }
`;

const GroupSection = styled.section`
  margin-top: 22px;
`;

const GroupTitle = styled.h3`
  font-size: 11px;
  font-weight: 700;
  color: ${({ theme }) => theme.accentWarm};
  margin-bottom: 11px;
  text-transform: uppercase;
  letter-spacing: 0.11em;
`;

const EventGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  @media (max-width: 900px) { grid-template-columns: 1fr; }
`;

const EventItem = styled.div<{ $active: boolean; $flashing: boolean }>`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 15px 16px;
  border-radius: 14px;
  border: 2px solid ${({ $active, $flashing }) => ($flashing || $active ? "#d8ff00" : "#000000")};
  background: ${({ $flashing }) => ($flashing ? "#262b1c" : "#14161b")};
  box-shadow: ${({ $active, $flashing }) =>
    $flashing ? "4px 4px 0 #d8ff00" : $active ? "4px 4px 0 #d8ff00" : "3px 3px 0 #000000"};
  transition: border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease, transform 0.14s ease;

  &:hover {
    border-color: #d8ff00;
    transform: translateY(-1px);
  }
`;

const EventTop = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const EventName = styled.span`
  font-size: 14.5px;
  font-weight: 750;
  color: ${({ theme }) => theme.text};
`;

const Spacer = styled.span`flex: 1;`;

const SmallSwitch = styled(ToggleSwitch)`
  width: 30px;
  height: 18px;
  &::after {
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
  }
  &:checked::after {
    transform: translateX(12px);
  }
`;

const EnableToggle = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: ${({ theme }) => theme.textSoft};
  cursor: pointer;
  input:disabled + span { opacity: 0.45; }
`;

const RandomToggle = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: ${({ theme }) => theme.accent};
  cursor: pointer;
  white-space: nowrap;
  input:disabled + span { color: ${({ theme }) => theme.textDim}; opacity: 0.65; }
`;

const OrderHint = styled.div`
  font-size: 11px;
  color: ${({ theme }) => theme.textDim};
`;

const TrackList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;
`;

const TrackRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  background: #0e0f12;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  padding: 6px 9px;
  transition: border-color 0.15s ease, background 0.15s ease;
  &:hover {
    border-color: rgba(216, 255, 0, 0.28);
    background: rgba(14, 18, 28, 0.85);
  }
`;

const Index = styled.span<{ $dim: boolean }>`
  width: 18px;
  text-align: center;
  font-size: 10.5px;
  font-weight: 700;
  font-family: ${({ theme }) => theme.fontMono};
  font-variant-numeric: tabular-nums;
  color: ${({ theme, $dim }) => ($dim ? theme.textDim : theme.accentWarm)};
`;

const TrackInfo = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
  cursor: pointer;
`;

const TrackTitle = styled.span<{ $missing: boolean }>`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 550;
  color: ${({ theme, $missing }) => ($missing ? theme.textDim : theme.text)};
`;

const TrackMeta = styled.span`
  font-size: 10px;
  font-family: ${({ theme }) => theme.fontMono};
  font-variant-numeric: tabular-nums;
  color: ${({ theme }) => theme.textDim};
`;

const IconBtn = styled(LiquidButton).attrs({ variant: "glass", size: "xs", shape: "circle" })`
  width: 24px;
  height: 24px;
  color: ${({ theme }) => theme.textSoft};
  svg { width: 12px; height: 12px; }
  &:hover:not(:disabled) { color: ${({ theme }) => theme.accent}; }
`;

const EmptyTrack = styled.div`
  font-size: 12px;
  color: ${({ theme }) => theme.textDim};
  border: 1px dashed rgba(255, 255, 255, 0.11);
  border-radius: 10px;
  padding: 10px 12px;
  background: #0e0f12;
`;

const CardActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid ${({ theme }) => theme.borderSoft};
  padding-top: 10px;
  margin-top: auto;
`;

const ActionGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

const MiniBtn = styled(LiquidButton).attrs({ variant: "glass", size: "xs" })`
  font-size: 11px;
  gap: 5px;
`;

const LibrarySelect = styled.select`
  flex: 1;
  min-width: 132px;
  max-width: 215px;
  height: 28px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid ${({ theme }) => theme.border};
  background: #0e0f12;
  color: ${({ theme }) => theme.textSoft};
  font-size: 11px;
  line-height: 1.3;
  outline: none;
  cursor: pointer;
  transition: border-color 0.15s ease, color 0.15s ease;
  &:hover { border-color: rgba(255, 255, 255, 0.20); color: ${({ theme }) => theme.text}; }
  &:focus { border-color: rgba(216, 255, 0, 0.55); }
`;
