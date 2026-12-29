import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Routes, Route, NavLink, useLocation, useNavigate } from "react-router-dom";
import styled from "styled-components";
import {
  Compass,
  Library,
  Box,
  Gamepad2,
  SlidersHorizontal,
  Settings,
  Music2,
  AudioLines,
  BookOpen,
  Radio,
  Keyboard,
  ArrowDownToLine,
} from "lucide-react";
import { HomePage } from "./pages/HomePage";
import { LibraryPage } from "./pages/LibraryPage";
import { MusicBoxesPage } from "./pages/MusicBoxesPage";
import { GamesPage } from "./pages/GamesPage";
import { ValorantPage } from "./pages/ValorantPage";
import { RulesPage } from "./pages/RulesPage";
import { AudioPage } from "./pages/AudioPage";
import { MacrosPage } from "./pages/MacrosPage";
import { SettingsPage } from "./pages/SettingsPage";
import { HelpPage } from "./pages/HelpPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { LegalConsentGate } from "./components/LegalModal";
import { CURRENT_LEGAL_VERSION } from "./legal/legalContent";
import { BottomPlayer } from "./components/BottomPlayer";
import { NoticeHost } from "./components/NoticeHost";
import { NarrativeWorld, chapterFromPath, emitWorldBurst } from "./components/NarrativeWorld";
import { useApp } from "./state/useApp";
import { useT } from "./i18n";
import { setNavigator } from "./navBus";
import { bridge, type UpdateState } from "./bridge";

const CHAPTERS = [
  { to: "/", label: "nav.home", icon: Compass },
  { to: "/library", label: "nav.library", icon: Library },
  { to: "/boxes", label: "nav.boxes", icon: Box },
  { to: "/rules", label: "nav.rules", icon: SlidersHorizontal },
  { to: "/games", label: "nav.games", icon: Gamepad2 },
  { to: "/audio", label: "nav.audio", icon: AudioLines },
  { to: "/macros", label: "nav.macros", icon: Keyboard },
];

export function App() {
  const loc = useLocation();
  const t = useT();
  const navigate = useNavigate();
  const paused = useApp((s) => s.paused);
  const playing = useApp((s) => s.playing);
  const gameConnected = useApp((s) => s.gameConnected);
  const gsiPort = useApp((s) => s.settings.gsiPort);
  const onboarded = useApp((s) => s.settings.onboarded);
  const legalAcceptedVersion = useApp((s) => s.settings.legalAcceptedVersion);
  const lang = useApp((s) => s.settings.language);
  const pushNotice = useApp((s) => s.pushNotice);

  const [updateInfo, setUpdateInfo] = useState<UpdateState | null>(null);
  const announcedVerRef = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const handleUpdate = (s: UpdateState) => {
      if (!alive) return;
      setUpdateInfo(s);
      if (s.phase === "available" && s.version && announcedVerRef.current !== s.version) {
        announcedVerRef.current = s.version;
        pushNotice({ kind: "info", text: t("update.noticeAvailable", { version: s.version }) });
      }
    };
    void bridge.updateState().then(handleUpdate);
    const off = bridge.onUpdateState(handleUpdate);
    return () => {
      alive = false;
      off();
    };
  }, [pushNotice, t]);

  const chapter = chapterFromPath(loc.pathname);
  const scrollRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  useEffect(() => {
    setNavigator(navigate);
    return () => setNavigator(null);
  }, [navigate]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [loc.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const num = Number(e.key);
      if (num >= 1 && num <= CHAPTERS.length) {
        e.preventDefault();
        navigate(CHAPTERS[num - 1].to);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  const activeIdx = CHAPTERS.findIndex((ch) =>
    ch.to === "/"
      ? loc.pathname === "/"
      : loc.pathname.startsWith(ch.to) || (ch.to === "/games" && loc.pathname.startsWith("/valorant")),
  );

  const measureIndicator = useCallback(() => {
    const nav = navRef.current;
    const el = activeIdx >= 0 ? linkRefs.current[activeIdx] : null;
    if (!nav || !el) {
      setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    const navRect = nav.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    setIndicator({
      left: elRect.left - navRect.left,
      width: elRect.width,
      ready: true,
    });
  }, [activeIdx]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator, lang, onboarded]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measureIndicator());
    ro.observe(nav);
    window.addEventListener("resize", measureIndicator);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measureIndicator);
    };
  }, [measureIndicator]);

  if (!onboarded) return <OnboardingPage />;
  if (legalAcceptedVersion !== CURRENT_LEGAL_VERSION) return <LegalConsentGate />;

  return (
    <WorldShell>
      <NarrativeWorld chapter={chapter} playing={!!playing && !paused} connected={gameConnected} />

      {/* ————————— Neo-Arcade Record Shop Top Bar ————————— */}
      <TopBar>
        <TopBarInner>
          <BrandCrest
            type="button"
            onClick={(e) => {
              emitWorldBurst(e.clientX, e.clientY, "#d8ff00");
              navigate("/");
            }}
          >
            <CrestBadge $live={!paused}>
              <Music2 size={16} />
            </CrestBadge>
            <CrestWord>
              <b>GAME MUSIC BOX</b>
              <StatusDot $paused={paused}>
                <i />
                <span>{paused ? t("status.paused") : t("status.live")}</span>
              </StatusDot>
            </CrestWord>
          </BrandCrest>

          <ChapterRibbon ref={navRef} aria-label="Chapters">
            <ActivePill
              aria-hidden
              $ready={indicator.ready}
              style={{
                transform: `translate3d(${indicator.left}px, 0, 0)`,
                width: `${indicator.width}px`,
              }}
            />
            {CHAPTERS.map((ch, idx) => (
              <ChapterLink
                key={ch.to}
                ref={(node) => {
                  linkRefs.current[idx] = node;
                }}
                to={ch.to}
                end={ch.to === "/"}
                className={({ isActive }) =>
                  isActive || (ch.to === "/games" && loc.pathname.startsWith("/valorant")) ? "active" : ""
                }
                title={`${t(ch.label)} (Alt+${idx + 1})`}
              >
                <ch.icon size={14} />
                <span>{t(ch.label)}</span>
              </ChapterLink>
            ))}
          </ChapterRibbon>

          <AmbientTools>
            {(updateInfo?.phase === "available" || updateInfo?.phase === "downloaded") && updateInfo.version && (
              <UpdatePill
                type="button"
                onClick={() => navigate("/settings?focus=update")}
                title={t("update.noticeAvailable", { version: updateInfo.version })}
              >
                <ArrowDownToLine size={13} />
                <span>
                  {updateInfo.phase === "downloaded"
                    ? t("update.badgeReady", { version: updateInfo.version })
                    : t("update.badgeAvailable", { version: updateInfo.version })}
                </span>
              </UpdatePill>
            )}

            <SignalBeacon
              type="button"
              $live={gameConnected}
              onClick={() => navigate("/games")}
              title={`CS2 · ${gameConnected ? t("common.connected") : t("common.standby")} · ${t("nav.gsiBadge", { port: gsiPort || 3001 })}`}
            >
              <span className="led" />
              <b>CS2</b>
            </SignalBeacon>

            <SoundboardBtn
              type="button"
              onClick={(e) => {
                emitWorldBurst(e.clientX, e.clientY, "#ff5a1f");
                void bridge.openFloating();
              }}
              title={t("soundboard.openHint")}
            >
              <Radio size={13} />
              <span>{t("soundboard.open")}</span>
            </SoundboardBtn>

            <ToolOrb
              to="/help"
              className={({ isActive }) => (isActive ? "active" : "")}
              title={t("nav.help")}
              aria-label={t("nav.help")}
            >
              <BookOpen size={15} />
            </ToolOrb>

            <ToolOrb
              to="/settings"
              className={({ isActive }) => (isActive ? "active" : "")}
              title={t("nav.settings")}
              aria-label={t("nav.settings")}
            >
              <Settings size={15} />
            </ToolOrb>
          </AmbientTools>
        </TopBarInner>
      </TopBar>

      {/* ————————— Scrollable Main Workspace ————————— */}
      <StageScroll ref={scrollRef}>
        <ChapterView key={loc.pathname}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/boxes" element={<MusicBoxesPage />} />
            <Route path="/games" element={<GamesPage />} />
            <Route path="/valorant" element={<ValorantPage />} />
            <Route path="/rules" element={<RulesPage />} />
            <Route path="/audio" element={<AudioPage />} />
            <Route path="/macros" element={<MacrosPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Routes>
        </ChapterView>
      </StageScroll>

      {/* ————————— Docked Cassette/Vinyl Transport Deck ————————— */}
      <BottomPlayer />

      <NoticeHost />
    </WorldShell>
  );
}

/* ————————————————————————— Shell Layout ————————————————————————— */

const WorldShell = styled.div`
  position: relative;
  height: 100vh;
  width: 100vw;
  overflow: hidden;
  display: flex;
  flex-direction: column;
`;

const TopBar = styled.header`
  flex: 0 0 auto;
  z-index: 40;
  height: 66px;
  padding: 0 22px;
  background: #15171c;
  border-bottom: 2px solid #000000;
`;

const TopBarInner = styled.div`
  height: 100%;
  max-width: 1280px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const BrandCrest = styled.button`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 8px 4px 2px;
  border-radius: 12px;
  border: none;
  background: transparent;
  color: ${({ theme }) => theme.text};
  transition: transform 0.12s ease;

  &:hover {
    transform: translateY(-1px);
  }
  &:active {
    transform: translateY(1px);
  }
`;

const CrestBadge = styled.span<{ $live: boolean }>`
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: ${({ $live }) => ($live ? "#d8ff00" : "#3a3e4a")};
  color: ${({ $live }) => ($live ? "#101114" : "#b0b4c0")};
  border: 2px solid #000000;
  box-shadow: 3px 3px 0 #000000;
  transition: background 0.2s ease, color 0.2s ease;
`;

const CrestWord = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.1;
  white-space: nowrap;
  b {
    font-family: ${({ theme }) => theme.fontDisplay};
    font-size: 12px;
    font-weight: 900;
    letter-spacing: 0.03em;
  }
`;

const StatusDot = styled.div<{ $paused: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: ${({ $paused }) => ($paused ? "#ff5a1f" : "#d8ff00")};
  }
  span {
    font-size: 10px;
    font-weight: 700;
    color: ${({ $paused }) => ($paused ? "#ff5a1f" : "#d8ff00")};
    letter-spacing: 0.03em;
  }
`;

const ChapterRibbon = styled.nav`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border-radius: 999px;
  border: 2px solid #262932;
  background: #0b0c0f;
  flex: 0 1 auto;
  min-width: 0;
`;

const ActivePill = styled.div<{ $ready: boolean }>`
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 0;
  border-radius: 999px;
  background: #d8ff00;
  border: 1.5px solid #000000;
  pointer-events: none;
  opacity: ${({ $ready }) => ($ready ? 1 : 0)};
  transition:
    transform 0.28s cubic-bezier(0.22, 1.18, 0.36, 1),
    width 0.28s cubic-bezier(0.22, 1.18, 0.36, 1),
    opacity 0.16s ease;
`;

const ChapterLink = styled(NavLink)`
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 13px;
  border-radius: 999px;
  text-decoration: none;
  font-size: 12.5px;
  font-weight: 700;
  white-space: nowrap;
  color: ${({ theme }) => theme.textSoft};
  transition: color 0.15s ease;

  &:hover:not(.active) {
    color: #ffffff;
  }
  &.active {
    color: #101114;
    font-weight: 800;
  }
  &.active svg {
    color: #101114;
  }

  @media (max-width: 1120px) {
    padding: 0 9px;
    font-size: 11.5px;
    gap: 5px;
  }
`;

const AmbientTools = styled.div`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
`;

const UpdatePill = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 34px;
  padding: 0 11px;
  border-radius: 9px;
  white-space: nowrap;
  border: 2px solid #000000;
  background: #d8ff00;
  color: #101114;
  font-size: 11.5px;
  font-weight: 900;
  box-shadow: 3px 3px 0 #000000;
  transition: transform 0.11s ease, box-shadow 0.11s ease, background 0.14s ease;

  &:hover {
    background: #e4ff47;
    transform: translate(-1px, -1px);
    box-shadow: 4px 4px 0 #000000;
  }
  &:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
`;

const SignalBeacon = styled.button<{ $live: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border-radius: 9px;
  white-space: nowrap;
  border: 2px solid #000000;
  background: ${({ $live }) => ($live ? "#262932" : "#1c1e24")};
  color: #f6f4ee;
  font-size: 12px;
  font-weight: 800;
  box-shadow: 3px 3px 0 #000000;
  transition: transform 0.11s ease, box-shadow 0.11s ease, border-color 0.14s ease;

  &:hover {
    transform: translate(-1px, -1px);
    box-shadow: 4px 4px 0 ${({ $live }) => ($live ? "#d8ff00" : "#000000")};
  }
  &:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
  .led {
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    border-radius: 50%;
    background: ${({ $live }) => ($live ? "#d8ff00" : "#6c7280")};
    border: 1px solid #000000;
    animation: ${({ $live }) => ($live ? "dot-breathe 2.2s ease-in-out infinite" : "none")};
  }
  b { font-weight: 900; letter-spacing: 0.02em; }
`;

const SoundboardBtn = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 13px;
  border-radius: 9px;
  white-space: nowrap;
  border: 2px solid #000000;
  background: #ff5a1f;
  color: #ffffff;
  font-size: 12px;
  font-weight: 800;
  box-shadow: 3px 3px 0 #000000;
  transition: transform 0.11s ease, box-shadow 0.11s ease, background 0.14s ease;

  svg { color: #ffffff; flex: 0 0 auto; }
  &:hover {
    background: #ff6e3a;
    transform: translate(-1px, -1px);
    box-shadow: 4px 4px 0 #000000;
  }
  &:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
`;

const ToolOrb = styled(NavLink)`
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  border-radius: 9px;
  display: grid;
  place-items: center;
  text-decoration: none;
  color: #f6f4ee;
  border: 2px solid #000000;
  background: #262932;
  box-shadow: 3px 3px 0 #000000;
  transition: transform 0.11s ease, box-shadow 0.11s ease, background 0.14s ease, color 0.14s ease;

  &:hover {
    transform: translate(-1px, -1px);
    box-shadow: 4px 4px 0 #d8ff00;
  }
  &:active {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
  &.active {
    background: #d8ff00;
    color: #101114;
  }
`;

const StageScroll = styled.main`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  scroll-behavior: smooth;
`;

const ChapterView = styled.div`
  min-height: 100%;
  animation: page-in 0.22s cubic-bezier(0.22, 1, 0.36, 1);
`;
