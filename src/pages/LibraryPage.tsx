import { useEffect, useMemo, useState } from "react";
import styled from "styled-components";
import { FolderPlus, Plus, Search, Trash2, Play, Square, Star, Pencil, X, Music, Film, Sparkles } from "lucide-react";
import { useApp } from "../state/useApp";
import { bridge } from "../bridge";
import { controllerRef } from "../state/AppProvider";
import { IN_GAME_MUSIC_SCALE } from "../domain/GameController";
import { PageHeader, Title, Subtitle, ChapterTag, StoryStage, Card, Button, Row, Muted } from "../components/ui";
import { LiquidButton } from "../components/liquid";
import { LicenseBadge } from "../components/LicenseBadge";
import { emitWorldBurst } from "../components/NarrativeWorld";
import { useT } from "../i18n";
import type { AudioAsset, AssetCategory } from "@core/library/AudioAsset";
import type { Rule } from "@core/rules/Rule";

type SortKey = "recentAdded" | "recentPlayed" | "mostPlayed" | "title";
type LibraryFilter = "all" | "favorites" | AudioAsset["category"];

function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function referencedAssetIds(rule: Rule): string[] {
  const action = rule.action;
  return action.type === "PLAY_AUDIO" ? [action.assetId] : (action.assetIds ?? []);
}

function TrackCover({ coverPath, size = 36 }: { coverPath?: string; size?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (!coverPath) {
      setUrl(null);
      return;
    }
    bridge.toMediaUrl(coverPath).then((u) => {
      if (live) setUrl(u);
    });
    return () => {
      live = false;
    };
  }, [coverPath]);

  if (!coverPath || !url) {
    return (
      <CoverFallback $size={size} data-testid="cover-fallback">
        <Music size={size * 0.44} />
      </CoverFallback>
    );
  }
  return (
    <img
      data-testid="cover-thumb"
      src={url}
      width={size}
      height={size}
      alt=""
      style={{ borderRadius: 9, objectFit: "cover", flexShrink: 0, border: "1px solid rgba(255,255,255,0.12)" }}
    />
  );
}

export function LibraryPage() {
  const t = useT();
  const assets = useApp((s) => s.assets);
  const rules = useApp((s) => s.rules);
  const playing = useApp((s) => s.playing);
  const paused = useApp((s) => s.paused);
  const importFiles = useApp((s) => s.importFiles);
  const importFromVideo = useApp((s) => s.importFromVideo);
  const pushNotice = useApp((s) => s.pushNotice);
  const updateAsset = useApp((s) => s.updateAsset);
  const removeAsset = useApp((s) => s.removeAsset);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [sort, setSort] = useState<SortKey>("recentAdded");
  const [editing, setEditing] = useState<AudioAsset | null>(null);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);

  useEffect(() => {
    if (!playing) setActiveTrackId(null);
  }, [playing]);

  const recencyText = (ts: number): string => {
    const mins = Math.max(1, Math.round((Date.now() - ts) / 60_000));
    if (mins < 60) return t("library.minAgo", { n: mins });
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return t("library.hoursAgo", { n: hrs });
    const d = Math.round(hrs / 24);
    return d === 1 ? t("library.yesterday") : t("library.daysAgo", { n: d });
  };

  const usedByCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rules) {
      for (const id of referencedAssetIds(r)) map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [rules]);

  const list = useMemo(() => {
    let l = assets;
    if (filter !== "all") {
      l = filter === "favorites" ? l.filter((a) => a.favorite) : l.filter((a) => a.category === filter);
    }
    if (q.trim()) l = l.filter((a) => a.title.toLowerCase().includes(q.toLowerCase()));
    switch (sort) {
      case "recentPlayed":
        return [...l].sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0));
      case "mostPlayed":
        return [...l].sort((a, b) => b.playCount - a.playCount);
      case "title":
        return [...l].sort((a, b) => a.title.localeCompare(b.title));
      default:
        return [...l].sort((a, b) => b.addedAt - a.addedAt);
    }
  }, [assets, q, filter, sort]);

  const countByCategory = (c: AudioAsset["category"] | "favorites") =>
    c === "favorites" ? assets.filter((a) => a.favorite).length : assets.filter((a) => a.category === c).length;

  const onImport = async () => {
    const files = await bridge.openAudioFiles();
    if (files.length) await importFiles(files);
  };

  const onImportFolder = async () => {
    const dir = await bridge.pickDirectory();
    if (!dir) return;
    const files = await bridge.scanDirectory(dir);
    if (files.length) await importFiles(files);
  };

  const onImportVideo = async () => {
    const { ok, failed } = await importFromVideo();
    if (failed.length) {
      pushNotice({
        kind: "error",
        text: t("library.videoImportFail", { names: failed.join(", ") }),
      });
    }
    if (ok > 0) {
      pushNotice({ kind: "info", text: t("library.videoImportOk", { n: ok }) });
    }
  };

  const toggleFavorite = (a: AudioAsset) => updateAsset(a.id, { favorite: !a.favorite });

  return (
    <StoryStage>
      <PageHeader>
        <div>
          <ChapterTag>AUDIO LIBRARY</ChapterTag>
          <Title>{t("library.title")}</Title>
          <Subtitle>{t("library.subtitle")}</Subtitle>
        </div>
        <Row>
          <Button variant="ghost" size="sm" onClick={onImportFolder}><FolderPlus />{t("library.importFolder")}</Button>
          <Button variant="ghost" size="sm" onClick={onImportVideo}><Film />{t("library.importVideo")}</Button>
          <Button size="sm" onClick={onImport}><Plus />{t("library.importFiles")}</Button>
        </Row>
      </PageHeader>

      <HintBanner>
        <Sparkles size={14} />
        <span>{t("library.workflowHint")}</span>
      </HintBanner>

      <FilterDock>
        <SearchBox>
          <Search size={14} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("library.searchPlaceholder")} />
          {q && (
            <ClearSearch type="button" onClick={() => setQ("")} aria-label="Clear search">
              <X size={12} />
            </ClearSearch>
          )}
        </SearchBox>
        <Chips>
          <ChipBtn type="button" $active={filter === "all"} onClick={() => setFilter("all")}>{t("library.all", { n: assets.length })}</ChipBtn>
          <ChipBtn type="button" $active={filter === "favorites"} onClick={() => setFilter("favorites")}>{t("library.favorites", { n: countByCategory("favorites") })}</ChipBtn>
          <ChipBtn type="button" $active={filter === "music"} onClick={() => setFilter("music")}>{t("library.music", { n: countByCategory("music") })}</ChipBtn>
          <ChipBtn type="button" $active={filter === "sfx"} onClick={() => setFilter("sfx")}>{t("library.sfx", { n: countByCategory("sfx") })}</ChipBtn>
          <ChipBtn type="button" $active={filter === "voice"} onClick={() => setFilter("voice")}>{t("library.voice", { n: countByCategory("voice") })}</ChipBtn>
          <ChipBtn type="button" $active={filter === "imported"} onClick={() => setFilter("imported")}>{t("library.imported", { n: countByCategory("imported") })}</ChipBtn>
        </Chips>
        <SortSelect aria-label={t("library.sortAria")} value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
          <option value="recentAdded">{t("library.sortAdded")}</option>
          <option value="recentPlayed">{t("library.sortPlayed")}</option>
          <option value="mostPlayed">{t("library.sortMostPlayed")}</option>
          <option value="title">{t("library.sortAlphabet")}</option>
        </SortSelect>
      </FilterDock>

      <ShelfCard>
        <TableScroll>
          <Table>
            <thead>
              <tr>
                <th style={{ width: 42 }}></th>
                <th>{t("library.hName")}</th>
                <th>{t("library.hCategory")}</th>
                <th>{t("library.hDur")}</th>
                <th className="col-artist">{t("library.hArtist")}</th>
                <th>{t("library.hUsed")}</th>
                <th>{t("library.hTags")}</th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const isPlayingRow = !paused && (activeTrackId === a.id || (!!playing && playing.title === a.title));
                return (
                  <TrackTr key={a.id} $playing={isPlayingRow}>
                    <td>
                      <StarBtn $active={a.favorite} onClick={() => toggleFavorite(a)}>
                        <Star size={14} fill={a.favorite ? "currentColor" : "none"} />
                      </StarBtn>
                    </td>
                    <td>
                      <TitleTd>
                        <TrackCover coverPath={a.coverPath} />
                        <PlayBtn
                          $playing={isPlayingRow}
                          onClick={(e) => {
                            if (isPlayingRow) {
                              setActiveTrackId(null);
                              controllerRef.current?.stopAll();
                            } else {
                              emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
                              setActiveTrackId(a.id);
                              void quickPlay(a.id);
                            }
                          }}
                        >
                          {isPlayingRow ? <Square size={10} fill="currentColor" /> : <Play size={11} fill="currentColor" style={{ marginLeft: 1 }} />}
                        </PlayBtn>
                        <TitleInfo>
                          <TitleLine>
                            {isPlayingRow && (
                              <RowEq aria-hidden>
                                <i /><i /><i />
                              </RowEq>
                            )}
                            <span className="name nowrap">{a.title}</span>
                          </TitleLine>
                          <StatLine>
                            {a.lastPlayedAt
                              ? t("library.playedX", { n: a.playCount, recency: recencyText(a.lastPlayedAt) })
                              : t("library.notPlayed")}
                          </StatLine>
                        </TitleInfo>
                        <LicenseBadge asset={a} />
                      </TitleTd>
                    </td>
                    <td><CatBadge $cat={a.category}>{a.category}</CatBadge></td>
                    <td><NumMuted>{typeof a.duration === "number" ? fmtDuration(a.duration) : "—"}</NumMuted></td>
                    <td className="col-artist"><Muted className="nowrap">{a.artist || "—"}</Muted></td>
                    <td><UsedCount $used={(usedByCount.get(a.id) ?? 0) > 0}>{usedByCount.get(a.id) ?? 0}</UsedCount></td>
                    <td><Tags>{a.tags.length ? a.tags.map((tg) => <Tag key={tg}>{tg}</Tag>) : <Muted>—</Muted>}</Tags></td>
                    <td>
                      <Row style={{ gap: 6, justifyContent: "flex-end" }}>
                        <IconBtn onClick={() => setEditing(a)}><Pencil size={13} /></IconBtn>
                        <IconBtn $danger onClick={() => removeAsset(a.id)}><Trash2 size={13} /></IconBtn>
                      </Row>
                    </td>
                  </TrackTr>
                );
              })}
            </tbody>
          </Table>
        </TableScroll>
        {list.length === 0 && <Empty>{t("library.empty")}</Empty>}
      </ShelfCard>

      {editing && (
        <ModalOverlay onClick={() => setEditing(null)}>
          <ModalContent onClick={(e) => e.stopPropagation()}>
            <ModalHeader>
              <div>
                <ModalTitle>{t("library.editTitle", { name: editing.title })}</ModalTitle>
                <ModalSub>{t("library.editSubtitle", { path: editing.filePath })}</ModalSub>
              </div>
              <CloseBtn onClick={() => setEditing(null)}><X size={15} /></CloseBtn>
            </ModalHeader>

            <ModalBody>
              <RowGrid>
                <Field label={t("library.fTitle")}>
                  <TextInput value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
                </Field>
                <Field label={t("library.fArtist")}>
                  <TextInput value={editing.artist || ""} placeholder={t("library.phArtist")} onChange={(e) => setEditing({ ...editing, artist: e.target.value })} />
                </Field>
                <Field label={t("library.fAlbum")}>
                  <TextInput value={editing.album || ""} placeholder={t("library.phAlbum")} onChange={(e) => setEditing({ ...editing, album: e.target.value })} />
                </Field>
                <Field label={t("library.fGenre")}>
                  <TextInput value={editing.genre || ""} placeholder={t("library.phGenre")} onChange={(e) => setEditing({ ...editing, genre: e.target.value })} />
                </Field>
                <Field label={t("library.fCategory")}>
                  <CatSelect value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as AssetCategory })}>
                    <option value="music">{t("library.catMusic")}</option>
                    <option value="sfx">{t("library.catSfx")}</option>
                    <option value="voice">{t("library.catVoice")}</option>
                    <option value="imported">{t("library.catImported")}</option>
                  </CatSelect>
                </Field>
                <Field label={t("library.fDefaultVolume", { n: Math.round(editing.volume * 100) })}>
                  <Slider
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    $pct={Math.round(editing.volume * 100)}
                    value={editing.volume}
                    onChange={(e) => setEditing({ ...editing, volume: Number(e.target.value) })}
                  />
                </Field>
                <Field label={t("library.fFadeIn")}>
                  <TextInput
                    type="number"
                    min="0"
                    step="100"
                    value={editing.fadeInMs ?? ""}
                    placeholder={t("library.phFade")}
                    onChange={(e) => setEditing({ ...editing, fadeInMs: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </Field>
                <Field label={t("library.fFadeOut")}>
                  <TextInput
                    type="number"
                    min="0"
                    step="100"
                    value={editing.fadeOutMs ?? ""}
                    placeholder={t("library.phFade")}
                    onChange={(e) => setEditing({ ...editing, fadeOutMs: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </Field>
                <Field label={t("library.fCover")}>
                  <Row style={{ gap: 6 }}>
                    <TextInput
                      style={{ flex: 1 }}
                      value={editing.coverPath || ""}
                      placeholder={t("library.phCover")}
                      data-testid="cover-path"
                      onChange={(e) => setEditing({ ...editing, coverPath: e.target.value || undefined })}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      data-testid="cover-browse"
                      onClick={async () => {
                        const picked = await bridge.pickImage();
                        if (picked) setEditing({ ...editing, coverPath: picked });
                      }}
                    >
                      {t("library.browse")}
                    </Button>
                  </Row>
                </Field>
                <Field label={t("library.fTags")}>
                  <TextInput
                    value={(editing.tags ?? []).join(", ")}
                    placeholder={t("library.phTags")}
                    onChange={(e) => {
                      const tags = e.target.value.split(/\s*,\s*/).filter((s) => s);
                      setEditing({ ...editing, tags });
                    }}
                  />
                </Field>
              </RowGrid>
              <SaveRow>
                <Button variant="ghost" onClick={() => setEditing(null)}>{t("library.cancel")}</Button>
                <Button onClick={async () => {
                  await updateAsset(editing.id, {
                    title: editing.title,
                    artist: editing.artist,
                    album: editing.album,
                    genre: editing.genre,
                    category: editing.category,
                    volume: editing.volume,
                    fadeInMs: editing.fadeInMs,
                    fadeOutMs: editing.fadeOutMs,
                    coverPath: editing.coverPath,
                    tags: editing.tags,
                  });
                  setEditing(null);
                }}>{t("library.saveChanges")}</Button>
              </SaveRow>
            </ModalBody>
          </ModalContent>
        </ModalOverlay>
      )}
    </StoryStage>
  );

  async function quickPlay(id: string) {
    const ra = controllerRef.current?.resolveAsset(id);
    if (!ra) return;
    await controllerRef.current?.audio.play([
      { action: { type: "PLAY_AUDIO", assetId: ra.mediaUrl }, priority: 50, volumeOverride: IN_GAME_MUSIC_SCALE, route: "SELF_ONLY" },
    ]);
  }
}

const HintBanner = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  padding: 11px 15px;
  border-radius: 12px;
  font-size: 12.5px;
  line-height: 1.5;
  color: ${({ theme }) => theme.textSoft};
  background: rgba(216, 255, 0, 0.06);
  border: 1px solid rgba(216, 255, 0, 0.16);
  svg {
    flex: 0 0 auto;
    color: ${({ theme }) => theme.accent};
  }
`;

const FilterDock = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: 14px;
  background: #1a1c21;
  border: 2px solid #000000;
  box-shadow: 4px 4px 0 #000000;
`;

const SearchBox = styled.div`
  display: flex;
  align-items: center;
  gap: 7px;
  background: #0e0f12;
  border: 1px solid ${({ theme }) => theme.border};
  padding: 0 10px;
  height: 32px;
  border-radius: 9px;
  width: 172px;
  flex: 0 1 172px;
  color: ${({ theme }) => theme.textDim};
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
  &:focus-within {
    border-color: rgba(216, 255, 0, 0.52);
    box-shadow: 0 0 0 3px rgba(216, 255, 0, 0.10);
  }
  input {
    background: transparent;
    border: none;
    outline: none;
    color: ${({ theme }) => theme.text};
    width: 100%;
    font-size: 12px;
    &::placeholder { color: ${({ theme }) => theme.textDim}; }
  }
`;

const ClearSearch = styled.button`
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.10);
  color: ${({ theme }) => theme.textSoft};
  &:hover { background: rgba(255, 255, 255, 0.22); color: #fff; }
`;

const Chips = styled.div`
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  align-items: center;
  flex: 1;
  min-width: 0;
`;

const ChipBtn = styled.button<{ $active?: boolean }>`
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  font-size: 11.5px;
  font-weight: 800;
  white-space: nowrap;
  border: 2px solid #000000;
  background: ${({ $active }) => ($active ? "#d8ff00" : "#22252d")};
  color: ${({ $active }) => ($active ? "#101114" : "#b0b4c0")};
  box-shadow: ${({ $active }) => ($active ? "1px 1px 0 #000000" : "2px 2px 0 #000000")};
  transition: transform 0.1s ease, box-shadow 0.1s ease, background 0.14s ease, color 0.14s ease;
  &:hover {
    background: ${({ $active }) => ($active ? "#e4ff47" : "#2d313c")};
    color: ${({ $active }) => ($active ? "#101114" : "#ffffff")};
    transform: translate(-1px, -1px);
  }
  &:active {
    transform: translate(1px, 1px);
    box-shadow: 1px 1px 0 #000000;
  }
`;

const SortSelect = styled.select`
  height: 32px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid ${({ theme }) => theme.border};
  background: #0e0f12;
  color: ${({ theme }) => theme.textSoft};
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.3;
  outline: none;
  cursor: pointer;
  flex: 0 0 auto;
  transition: border-color 0.16s ease, color 0.16s ease;
  &:hover { border-color: rgba(255, 255, 255, 0.20); color: ${({ theme }) => theme.text}; }
  &:focus { border-color: rgba(216, 255, 0, 0.55); }
`;

const ShelfCard = styled(Card)`
  padding: 6px 0 8px;
  overflow: hidden;
`;

const TableScroll = styled.div`
  width: 100%;
  overflow-x: auto;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  th {
    text-align: left;
    color: ${({ theme }) => theme.textDim};
    font-size: 10.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    padding: 11px 10px;
    border-bottom: 1px solid ${({ theme }) => theme.border};
    white-space: nowrap;
  }
  th:first-child, td:first-child { padding-left: 16px; }
  th:last-child, td:last-child { padding-right: 16px; }
  td {
    padding: 10px 10px;
    border-bottom: 1px solid ${({ theme }) => theme.borderSoft};
    vertical-align: middle;
    white-space: nowrap;
  }
  tbody tr:last-child td { border-bottom: none; }
  @media (max-width: 960px) {
    th.col-artist, td.col-artist { display: none; }
  }
`;

const TrackTr = styled.tr<{ $playing: boolean }>`
  transition: background 0.16s ease;
  background: ${({ $playing }) => ($playing ? "rgba(216, 255, 0, 0.08)" : "transparent")};
  &:hover td {
    background: ${({ $playing }) => ($playing ? "rgba(216, 255, 0, 0.11)" : "rgba(255, 255, 255, 0.035)")};
  }
`;

const TitleTd = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
`;

const TitleInfo = styled.div`
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  .name {
    font-weight: 650;
    color: ${({ theme }) => theme.text};
  }
`;

const TitleLine = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
`;

const RowEq = styled.span`
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 11px;
  flex: 0 0 auto;
  i {
    width: 2px;
    height: 100%;
    border-radius: 2px;
    background: #d8ff00;
    transform-origin: bottom;
    animation: eq 0.78s ease-in-out infinite;
  }
  i:nth-child(2) { animation-delay: 0.18s; animation-duration: 0.65s; }
  i:nth-child(3) { animation-delay: 0.08s; animation-duration: 0.88s; }
`;

const CoverFallback = styled.div<{ $size: number }>`
  width: ${(p) => p.$size}px;
  height: ${(p) => p.$size}px;
  border-radius: 9px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.09);
  color: ${({ theme }) => theme.textSoft};
`;

const StatLine = styled.div`
  font-size: 11px;
  color: ${({ theme }) => theme.textDim};
  margin-top: 2px;
`;

const catPalette: Record<string, { bg: string; fg: string; bd: string }> = {
  music: { bg: "rgba(216, 255, 0, 0.12)", fg: "#d8ff00", bd: "rgba(216, 255, 0, 0.28)" },
  sfx: { bg: "rgba(255, 90, 31, 0.13)", fg: "#fbc583", bd: "rgba(255, 90, 31, 0.30)" },
  voice: { bg: "rgba(24, 224, 194, 0.14)", fg: "#a8b2ff", bd: "rgba(24, 224, 194, 0.32)" },
  imported: { bg: "rgba(255, 255, 255, 0.06)", fg: "#a4aec2", bd: "rgba(255, 255, 255, 0.12)" },
};

const CatBadge = styled.span<{ $cat: string }>`
  display: inline-flex;
  align-items: center;
  padding: 2.5px 9px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  background: ${({ $cat }) => (catPalette[$cat] ?? catPalette.imported).bg};
  color: ${({ $cat }) => (catPalette[$cat] ?? catPalette.imported).fg};
  border: 1px solid ${({ $cat }) => (catPalette[$cat] ?? catPalette.imported).bd};
`;

const NumMuted = styled(Muted)`
  font-family: ${({ theme }) => theme.fontMono};
  font-variant-numeric: tabular-nums;
  font-size: 12px;
`;

const UsedCount = styled.span<{ $used: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 22px;
  padding: 0 7px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: ${({ $used }) => ($used ? "rgba(216, 255, 0, 0.14)" : "rgba(255, 255, 255, 0.04)")};
  color: ${({ $used, theme }) => ($used ? theme.accent : theme.textDim)};
  border: 1px solid ${({ $used }) => ($used ? "rgba(216, 255, 0, 0.30)" : "rgba(255, 255, 255, 0.08)")};
`;

const PlayBtn = styled(LiquidButton).attrs<{ $playing?: boolean }>(({ $playing }) => ({
  variant: $playing ? "danger" : "primary",
  size: "xs",
  shape: "circle",
}))<{ $playing?: boolean }>`
  flex: 0 0 auto;
  svg { width: 11px; height: 11px; }
`;

const StarBtn = styled(LiquidButton).attrs<{ $active: boolean }>({ variant: "glass", size: "xs", shape: "circle" })`
  flex: 0 0 auto;
  color: ${({ theme, $active }) => ($active ? theme.warning : theme.textDim)};
  opacity: ${({ $active }) => ($active ? 1 : 0.65)};
  svg { width: 13px; height: 13px; }
`;

const IconBtn = styled(LiquidButton).attrs<{ $danger?: boolean }>({ variant: "glass", size: "xs", shape: "circle" })`
  color: ${({ theme, $danger }) => ($danger ? theme.danger : theme.textSoft)};
  opacity: 0.82;
  svg { width: 13px; height: 13px; }
  &:hover:not(:disabled) { opacity: 1; }
`;

const Tags = styled.div`
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
`;

const Tag = styled.span`
  background: rgba(255, 255, 255, 0.055);
  border: 1px solid rgba(255, 255, 255, 0.11);
  color: ${({ theme }) => theme.textSoft};
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 11px;
  white-space: nowrap;
`;

const Empty = styled.div`
  padding: 40px 20px;
  text-align: center;
  color: ${({ theme }) => theme.textDim};
  font-size: 13px;
`;

const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(6, 8, 12, 0.76);
  backdrop-filter: blur(10px);
`;

const ModalContent = styled(Card)`
  width: min(640px, 92vw);
  max-height: 86vh;
  overflow: auto;
  background: #1a1c21;
  animation: pop-in 0.22s cubic-bezier(0.22, 1, 0.36, 1);
`;

const ModalHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid ${({ theme }) => theme.borderSoft};
`;

const ModalTitle = styled.h2`
  font-size: 19px;
  font-weight: 800;
`;

const ModalSub = styled.p`
  font-size: 11.5px;
  color: ${({ theme }) => theme.textDim};
  margin-top: 4px;
  word-break: break-all;
`;

const CloseBtn = styled(LiquidButton).attrs({ variant: "glass", size: "xs", shape: "circle" })`
  color: ${({ theme }) => theme.textSoft};
  svg { width: 13px; height: 13px; }
`;

const ModalBody = styled.div`margin-top: 16px;`;
const RowGrid = styled.div`display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px;`;
const FieldLabel = styled.label`
  display: block;
  font-size: 10.5px;
  font-weight: 700;
  color: ${({ theme }) => theme.textSoft};
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-bottom: 6px;
`;
function Field({ label, children }: any) {
  return <div><FieldLabel>{label}</FieldLabel>{children}</div>;
}
const TextInput = styled.input`
  background: #0e0f12;
  color: ${({ theme }) => theme.text};
  border: 1px solid ${({ theme }) => theme.border};
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 13px;
  outline: none;
  width: 100%;
  transition: border-color 0.16s ease;
  &:focus { border-color: rgba(216, 255, 0, 0.55); }
`;
const CatSelect = styled.select`
  background: #0e0f12;
  color: ${({ theme }) => theme.text};
  border: 1px solid ${({ theme }) => theme.border};
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 13px;
  outline: none;
  width: 100%;
  &:focus { border-color: rgba(216, 255, 0, 0.55); }
`;
const Slider = styled.input<{ $pct: number }>`
  width: 100%;
  margin-top: 10px;
  background: ${({ $pct }) =>
    `linear-gradient(90deg, #d8ff00 0%, #d8ff00 ${$pct}%, rgba(255, 255, 255, 0.12) ${$pct}%)`} !important;
`;
const SaveRow = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 22px;
  padding-top: 14px;
  border-top: 1px solid ${({ theme }) => theme.borderSoft};
`;
