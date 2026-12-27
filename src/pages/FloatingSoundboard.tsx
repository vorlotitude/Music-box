import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styled from "styled-components";
import { Music2, Pin, PinOff, Play, Square, Volume2, X } from "lucide-react";
import type { AudioAsset } from "@core/library/AudioAsset";
import { bridge } from "../bridge";
import { translate, type LangCode } from "../i18n";
import { LiquidButton } from "../components/liquid";

const OPACITY_STEPS = [1, 0.94, 0.78, 0.6] as const;

/**
 * Neo-Arcade Record Shop (潮流音像店) compact always-on-top floating soundboard (?floating=1).
 */
export function FloatingSoundboard() {
  const [assets, setAssets] = useState<AudioAsset[]>([]);
  const [lang, setLang] = useState<LangCode>("en");
  const [pinned, setPinned] = useState(true);
  const [noFocus, setNoFocus] = useState(true);
  const [opacity, setOpacity] = useState(0.94);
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
    setPinned(settings.floatingAlwaysOnTop !== false);
    setNoFocus(settings.floatingNoFocus !== false);
    const op = typeof settings.floatingOpacity === "number" ? settings.floatingOpacity : 0.94;
    setOpacity(Math.min(1, Math.max(0.35, op)));
    setReady(true);
  }, []);

  useEffect(() => {
    void load();
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    const offRefresh = bridge.onSoundboardRefresh?.(() => void load());
    return () => {
      window.removeEventListener("focus", onFocus);
      offRefresh?.();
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

  const togglePin = () => {
    const next = !pinned;
    setPinned(next);
    void bridge.settingsSave({ floatingAlwaysOnTop: next });
  };

  const cycleOpacity = () => {
    const idx = OPACITY_STEPS.findIndex((v) => Math.abs(v - opacity) < 0.05);
    const next = OPACITY_STEPS[(idx + 1) % OPACITY_STEPS.length];
    setOpacity(next);
    void bridge.settingsSave({ floatingOpacity: next });
  };

  return (
    <Wrap $pinned={pinned}>
      <Header>
        <Brand>
          <BrandDot><Music2 size={13} /></BrandDot>
          <b>{t("soundboard.title")}</b>
          <Count>{assets.length}</Count>
        </Brand>
        <Actions>
          <PinBtn
            type="button"
            $pinned={pinned}
            onClick={togglePin}
            title={pinned ? t("soundboard.pinOn") : t("soundboard.pinOff")}
          >
            {pinned ? <Pin size={12} /> : <PinOff size={12} />}
          </PinBtn>
          <OpacityBtn
            type="button"
            onClick={cycleOpacity}
            title={t("soundboard.opacity")}
          >
            {Math.round(opacity * 100)}%
          </OpacityBtn>
          <StopBtn type="button" onClick={stop} title={t("soundboard.stop")}>
            <Square size={10} fill="currentColor" />
          </StopBtn>
          <CloseBtn type="button" onClick={() => void bridge.closeFloating()} title={t("soundboard.close")}>
            <X size={13} />
          </CloseBtn>
        </Actions>
      </Header>

      <StatusStrip>
        <Badge $active={pinned}>
          {pinned ? t("soundboard.pinnedBadge") : t("soundboard.unpinnedBadge")}
        </Badge>
        {noFocus && <Badge $soft>{t("soundboard.noFocusBadge")}</Badge>}
      </StatusStrip>

      <List>
        {assets.map((a) => (
          <SoundRow
            key={a.id}
            type="button"
            $active={activeId === a.id}
            onClick={() => play(a.id)}
            title={a.title}
          >
            <span className="icon">
              {activeId === a.id ? <Volume2 size={13} /> : <Play size={12} fill="currentColor" />}
            </span>
            <span className="title nowrap">{a.title || a.filePath}</span>
            {a.duration ? <span className="dur">{formatDuration(a.duration)}</span> : null}
          </SoundRow>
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

const Wrap = styled.div<{ $pinned: boolean }>`
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #15171c;
  border-radius: 16px;
  border: 2.5px solid #000000;
  box-shadow: inset 0 0 0 1px
    ${({ $pinned }) => ($pinned ? "rgba(216, 255, 0, 0.28)" : "rgba(255, 255, 255, 0.08)")};
  overflow: hidden;
`;

const Header = styled.header`
  -webkit-app-region: drag;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 0 8px 0 10px;
  height: 46px;
  flex: 0 0 auto;
  background: #1a1c21;
  border-bottom: 2px solid #000000;
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: ${({ theme }) => theme.text};
  b {
    font-family: ${({ theme }) => theme.fontDisplay};
    font-size: 12.5px;
    font-weight: 900;
    letter-spacing: 0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const BrandDot = styled.span`
  width: 24px;
  height: 24px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  background: #d8ff00;
  color: #101114;
  border: 2px solid #000000;
  box-shadow: 2px 2px 0 #000000;
`;

const Count = styled.span`
  font-size: 10px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: #101114;
  background: #f4f1e8;
  border: 1.5px solid #000000;
  border-radius: 99px;
  padding: 1px 6px;
  flex: 0 0 auto;
`;

const Actions = styled.div`
  -webkit-app-region: no-drag;
  display: flex;
  align-items: center;
  gap: 5px;
  flex: 0 0 auto;
`;

const PinBtn = styled.button<{ $pinned: boolean }>`
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  border: 2px solid #000000;
  background: ${({ $pinned }) => ($pinned ? "#d8ff00" : "#22252d")};
  color: ${({ $pinned }) => ($pinned ? "#101114" : "#969aa6")};
  box-shadow: ${({ $pinned }) => ($pinned ? "1px 1px 0 #000000" : "2px 2px 0 #000000")};
  transition: transform 0.1s ease, background 0.12s ease, color 0.12s ease;
  &:hover {
    transform: translate(-1px, -1px);
    color: ${({ $pinned }) => ($pinned ? "#101114" : "#f6f4ee")};
  }
  &:active {
    transform: translate(1px, 1px);
  }
`;

const OpacityBtn = styled.button`
  height: 26px;
  padding: 0 6px;
  border-radius: 8px;
  font-size: 10px;
  font-weight: 800;
  font-family: ${({ theme }) => theme.fontMono};
  font-variant-numeric: tabular-nums;
  border: 2px solid #000000;
  background: #22252d;
  color: #d7dae2;
  box-shadow: 2px 2px 0 #000000;
  transition: transform 0.1s ease, background 0.12s ease, color 0.12s ease;
  &:hover {
    background: #2d313c;
    color: #ffffff;
    transform: translate(-1px, -1px);
  }
  &:active {
    transform: translate(1px, 1px);
  }
`;

const StopBtn = styled(LiquidButton).attrs({ variant: "orange", size: "xs", shape: "circle" })`
  width: 26px;
  height: 26px;
`;

const CloseBtn = styled(LiquidButton).attrs({ variant: "glass", size: "xs", shape: "circle" })`
  width: 26px;
  height: 26px;
`;

const StatusStrip = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background: #111215;
  border-bottom: 1.5px solid #000000;
  flex: 0 0 auto;
`;

const Badge = styled.span<{ $active?: boolean; $soft?: boolean }>`
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.03em;
  padding: 2px 7px;
  border-radius: 99px;
  border: 1.5px solid #000000;
  background: ${({ $active, $soft }) =>
    $active ? "#d8ff00" : $soft ? "#22252d" : "#2a2d36"};
  color: ${({ $active, $soft }) =>
    $active ? "#101114" : $soft ? "#b0b4c0" : "#8b909d"};
`;

const List = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 9px;
  display: flex;
  flex-direction: column;
  gap: 7px;
`;

const SoundRow = styled.button<{ $active: boolean }>`
  width: 100%;
  height: 40px;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 0 10px;
  border-radius: 10px;
  text-align: left;
  border: 2px solid #000000;
  background: ${({ $active }) => ($active ? "#d8ff00" : "#22252d")};
  box-shadow: ${({ $active }) => ($active ? "1px 1px 0 #000000" : "3px 3px 0 #000000")};
  transform: ${({ $active }) => ($active ? "translate(2px, 2px)" : "none")};
  transition: transform 0.1s ease, box-shadow 0.1s ease, background 0.12s ease;

  &:hover {
    border-color: ${({ $active }) => ($active ? "#000000" : "#d8ff00")};
    transform: ${({ $active }) => ($active ? "translate(2px, 2px)" : "translate(-1px, -1px)")};
    box-shadow: ${({ $active }) => ($active ? "1px 1px 0 #000000" : "4px 4px 0 #d8ff00")};
  }
  &:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }

  .icon {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    flex: 0 0 auto;
    display: grid;
    place-items: center;
    background: ${({ $active }) => ($active ? "#101114" : "#15171c")};
    color: ${({ $active }) => ($active ? "#d8ff00" : "#f6f4ee")};
    border: 1.5px solid #000000;
  }
  .title {
    flex: 1;
    min-width: 0;
    font-size: 12px;
    font-weight: 800;
    color: ${({ $active }) => ($active ? "#101114" : "#f6f4ee")};
  }
  .dur {
    font-size: 10px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: ${({ $active }) => ($active ? "#101114" : "#969aa6")};
  }
`;

const Empty = styled.div`
  padding: 28px 16px;
  text-align: center;
  font-size: 12px;
  line-height: 1.6;
  color: ${({ theme }) => theme.textDim};
`;

const Footer = styled.footer`
  flex: 0 0 auto;
  padding: 7px 12px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: ${({ theme }) => theme.textDim};
  background: #111215;
  border-top: 2px solid #000000;
`;
