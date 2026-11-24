import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { Music2, Play, Square, Volume2, X } from "lucide-react";
import type { AudioAsset } from "@core/library/AudioAsset";
import { bridge } from "../bridge";
import { translate, type LangCode } from "../i18n";

/**
 * Compact always-on-top soundboard rendered in its own frameless window
 * (?floating=1). It never owns an audio engine: clicks are relayed through the
 * main process to the main window's GameController, so volume, output routing
 * and playback history stay consistent with reaction playback.
 */
export function FloatingSoundboard() {
  const [assets, setAssets] = useState<AudioAsset[]>([]);
  const [lang, setLang] = useState<LangCode>("en");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const flashTimer = useRef<number | null>(null);

  const t = useMemo(
    () => (key: string) => translate(lang, key),
    [lang],
  );

  const load = useCallback(async () => {
    const [rows, settings] = await Promise.all([
      bridge.storeAll("assets"),
      bridge.settingsGet(),
    ]);
    const list = (rows as AudioAsset[])
      .filter((a) => a && typeof a.id === "string")
      .sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
    setAssets(list);
    setLang(settings.language === "zh" ? "zh" : "en");
    setReady(true);
  }, []);

  useEffect(() => {
    void load();
    // Refresh when the user imports tracks in the main window and comes back.
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    };
  }, [load]);

  const play = (id: string) => {
    setActiveId(id);
    void bridge.manualPlay(id);
    if (flashTimer.current !== null) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setActiveId(null), 900);
  };

  const stop = () => {
    setActiveId(null);
    void bridge.manualStop();
  };

  return (
    <Wrap>
      <Header>
        <Brand>
          <Music2 size={14} />
          <b>{t("soundboard.title")}</b>
          <Count>{assets.length}</Count>
        </Brand>
        <Actions>
          <IconBtn type="button" onClick={stop} title={t("soundboard.stop")}>
            <Square size={12} />
          </IconBtn>
          <IconBtn type="button" onClick={() => void bridge.closeFloating()} title={t("soundboard.close")}>
            <X size={14} />
          </IconBtn>
        </Actions>
      </Header>

      <List>
        {assets.map((a) => (
          <Row
            key={a.id}
            type="button"
            $active={activeId === a.id}
            onClick={() => play(a.id)}
            title={a.title}
          >
            <span className="icon">
              {activeId === a.id ? <Volume2 size={13} /> : <Play size={13} />}
            </span>
            <span className="title nowrap">{a.title || a.filePath}</span>
            {a.duration ? <span className="dur">{formatDuration(a.duration)}</span> : null}
          </Row>
        ))}
        {ready && assets.length === 0 && <Empty>{t("soundboard.empty")}</Empty>}
      </List>

      <Footer>{t("soundboard.hint")}</Footer>
    </Wrap>
  );
}

function formatDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec)) return "";
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const Wrap = styled.div`
  height: 100%;
  display: flex;
  flex-direction: column;
  background: ${({ theme }) => theme.bg};
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.border};
  overflow: hidden;
`;

const Header = styled.header`
  -webkit-app-region: drag;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 8px 0 12px;
  height: 42px;
  flex: 0 0 auto;
  background: ${({ theme }) => theme.bgElev};
  border-bottom: 1px solid ${({ theme }) => theme.border};
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: ${({ theme }) => theme.text};
  svg { color: ${({ theme }) => theme.accent}; flex: 0 0 auto; }
  b {
    font-family: ${({ theme }) => theme.fontDisplay};
    font-size: 12px;
    letter-spacing: 0.04em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const Count = styled.span`
  font-size: 10px;
  font-weight: 700;
  color: ${({ theme }) => theme.textDim};
  background: ${({ theme }) => theme.bgElev2};
  border-radius: 99px;
  padding: 1px 7px;
`;

const Actions = styled.div`
  -webkit-app-region: no-drag;
  display: flex;
  align-items: center;
  gap: 4px;
`;

const IconBtn = styled.button`
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: ${({ theme }) => theme.textSoft};
  display: grid;
  place-items: center;
  &:hover { background: ${({ theme }) => theme.bgElev2}; color: ${({ theme }) => theme.text}; }
`;

const List = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const Row = styled.button<{ $active: boolean }>`
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 10px;
  border-radius: ${({ theme }) => theme.radiusSm};
  border: 1px solid ${({ $active, theme }) => ($active ? theme.accent : "transparent")};
  background: ${({ $active, theme }) => ($active ? "rgba(155,108,255,0.16)" : "transparent")};
  color: ${({ $active, theme }) => ($active ? theme.text : theme.textSoft)};
  text-align: left;
  transition: background .12s, color .12s, border-color .12s;
  &:hover { background: ${({ theme }) => theme.bgElev2}; color: ${({ theme }) => theme.text}; }
  .icon {
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    color: ${({ $active, theme }) => ($active ? theme.accent : theme.textDim)};
  }
  .title { flex: 1; min-width: 0; font-size: 12px; font-weight: 500; }
  .dur { flex: 0 0 auto; font-size: 10px; color: ${({ theme }) => theme.textDim}; }
`;

const Empty = styled.div`
  padding: 26px 16px;
  text-align: center;
  font-size: 12px;
  line-height: 1.6;
  color: ${({ theme }) => theme.textDim};
`;

const Footer = styled.footer`
  flex: 0 0 auto;
  padding: 7px 12px;
  font-size: 10px;
  letter-spacing: 0.02em;
  color: ${({ theme }) => theme.textDim};
  background: ${({ theme }) => theme.bgElev};
  border-top: 1px solid ${({ theme }) => theme.borderSoft};
`;
