import { useEffect } from "react";
import { Routes, Route, NavLink, useLocation, useNavigate } from "react-router-dom";
import styled from "styled-components";
import {
  Home,
  Library,
  Box,
  Gamepad2,
  SlidersHorizontal,
  Settings,
  Music2,
  AudioLines,
  Pause,
  Radio,
} from "lucide-react";
import { HomePage } from "./pages/HomePage";
import { LibraryPage } from "./pages/LibraryPage";
import { MusicBoxesPage } from "./pages/MusicBoxesPage";
import { GamesPage } from "./pages/GamesPage";
import { RulesPage } from "./pages/RulesPage";
import { AudioPage } from "./pages/AudioPage";
import { SettingsPage } from "./pages/SettingsPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { BottomPlayer } from "./components/BottomPlayer";
import { NoticeHost } from "./components/NoticeHost";
import { Aurora } from "./components/Aurora";
import { GlassFill, LiquidButton } from "./components/liquid";
import { useApp } from "./state/useApp";
import { useT } from "./i18n";
import { setNavigator } from "./navBus";
import { bridge } from "./bridge";

const NAV = [
  { to: "/", label: "nav.home", icon: Home },
  { to: "/library", label: "nav.library", icon: Library },
  { to: "/boxes", label: "nav.boxes", icon: Box },
  { to: "/games", label: "nav.games", icon: Gamepad2 },
  { to: "/rules", label: "nav.rules", icon: SlidersHorizontal },
  { to: "/audio", label: "nav.audio", icon: AudioLines },
  { to: "/settings", label: "nav.settings", icon: Settings },
];

export function App() {
  const loc = useLocation();
  const t = useT();
  const navigate = useNavigate();
  const paused = useApp((s) => s.paused);
  const onboarded = useApp((s) => s.settings.onboarded);

  // Let the main process (tray / global shortcuts) trigger route changes.
  useEffect(() => {
    setNavigator(navigate);
    return () => setNavigator(null);
  }, [navigate]);

  // First run: show a lean onboarding wizard instead of the full shell.
  if (!onboarded) return <OnboardingPage />;

  return (
    <Shell>
      <Aurora />
      <Sidebar data-glass-host="">
        <GlassFill tint={0.05} pull={false} />
        <Brand>
          <BrandOrb>
            <BrandIcon><Music2 size={17} /></BrandIcon>
          </BrandOrb>
          <BrandText>
            <span>GAME</span>
            <br />
            <em>MUSIC BOX</em>
          </BrandText>
        </Brand>

        <NavList>
          {NAV.map((n) => (
            <NavItem key={n.to} to={n.to} className={({ isActive }) => (isActive ? "active" : "")}>
              <n.icon size={17} />
              <span>{t(n.label)}</span>
            </NavItem>
          ))}
        </NavList>

        <SidebarFooter>
          <FooterRow>
            <span className="label">REACTION</span>
            <span className={`state ${paused ? "warn" : "ok"}`}>
              {paused ? t("status.paused") : t("status.live")}
            </span>
          </FooterRow>
          <ConnectionBadge>
            <span className="dot" />
            <div>
              <b>CS2</b>
              <span>{t("nav.gsiBadge", { port: 3001 })}</span>
            </div>
          </ConnectionBadge>
          <SoundboardBtn
            type="button"
            onClick={() => void bridge.openFloating()}
            title={t("soundboard.openHint")}
          >
            <AudioLines size={15} />
            <span>{t("soundboard.open")}</span>
          </SoundboardBtn>
        </SidebarFooter>
      </Sidebar>

      <Right>
        <Main>
          <Content key={loc.pathname}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/boxes" element={<MusicBoxesPage />} />
              <Route path="/games" element={<GamesPage />} />
              <Route path="/rules" element={<RulesPage />} />
              <Route path="/audio" element={<AudioPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </Content>
        </Main>

        <Dock data-glass-host="">
          <GlassFill tint={0.06} />
          <SystemStatus />
          <BottomPlayer />
        </Dock>
      </Right>

      <NoticeHost />
    </Shell>
  );
}

/** Thin bottom system-status strip: current game + audio output + now playing. */
function SystemStatus() {
  const t = useT();
  const gameConnected = useApp((s) => s.gameConnected);
  const paused = useApp((s) => s.paused);
  const playing = useApp((s) => s.playing);
  const outputTarget = useApp((s) => s.settings.outputTarget);

  return (
    <StatusBar>
      <StatusItem>
        <StatusIcon live={gameConnected}><Radio size={13} /></StatusIcon>
        <span>{t("status.game")}</span>
        <b className="sig">CS2</b>
        <StatusPill live={gameConnected}>
          {gameConnected ? `● ${t("common.connected")}` : `○ ${t("common.disconnected")}`}
        </StatusPill>
      </StatusItem>
      <StatusItem>
        <span>{t("status.output")}</span>
        <b>{outputTarget === "virtualMic" ? t("status.mic") : t("status.speakers")}</b>
      </StatusItem>
      <StatusItem right>
        <StatusIcon live={!!playing && !paused}><Pause size={13} /></StatusIcon>
        <span>{t("status.nowPlaying")}</span>
        <b className="nowrap sig">
          {paused ? t("status.paused") : playing ? playing.title : t("player.idle")}
        </b>
      </StatusItem>
    </StatusBar>
  );
}

/* ————————————————————————— Shell layout ————————————————————————— */

const Shell = styled.div`
  height: 100vh;
  display: flex;
  gap: 14px;
  padding: 14px;
`;

const Sidebar = styled.aside`
  flex: 0 0 244px;
  display: flex;
  flex-direction: column;
  padding: 22px 16px 16px;
  gap: 26px;
  border-radius: 26px;
  background:
    radial-gradient(120% 52% at 50% -8%, rgba(255,255,255,0.10), transparent 62%),
    linear-gradient(180deg, rgba(255,255,255,0.028), rgba(255,255,255,0.006));
  border: 1px solid ${({ theme }) => theme.glassBorder};
  backdrop-filter: ${({ theme }) => theme.blur};
  -webkit-backdrop-filter: ${({ theme }) => theme.blur};
  box-shadow:
    inset 0 1px 0 ${({ theme }) => theme.glassHi},
    inset 0 -1px 0 rgba(255,255,255,0.06),
    0 24px 60px rgba(0,0,0,0.34);
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 6px;
`;

const BrandOrb = styled.div`
  position: relative;
  width: 42px; height: 42px;
  border-radius: 14px;
  display: grid; place-items: center;

  /* slowly rotating conic aurora ring */
  &::before {
    content: "";
    position: absolute;
    inset: -3px;
    border-radius: inherit;
    background: conic-gradient(from 0deg, #7df2c5, #8b8dff, #ff6b8f, #ffa26b, #7df2c5);
    filter: blur(6px);
    opacity: 0.7;
    animation: spin-slow 9s linear infinite;
    z-index: -1;
  }
`;

const BrandIcon = styled.div`
  width: 42px; height: 42px; border-radius: 14px;
  background: linear-gradient(135deg, #7df2c5, #8b8dff);
  display: grid; place-items: center; color: #052018;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.5), inset 0 -6px 12px rgba(0,0,0,0.18);
`;

const BrandText = styled.div`
  font-family: ${({ theme }) => theme.fontDisplay};
  font-weight: 800; font-size: 13px; line-height: 1.15; letter-spacing: 0.08em;
  em { font-style: italic; color: ${({ theme }) => theme.accent}; font-weight: 700; }
`;

const NavList = styled.nav`
  display: flex; flex-direction: column; gap: 5px; flex: 1;
`;

const NavItem = styled(NavLink)`
  position: relative;
  display: flex; align-items: center; gap: 12px;
  padding: 11px 14px;
  border-radius: 15px;
  border: 1px solid transparent;
  color: ${({ theme }) => theme.textSoft}; text-decoration: none;
  font-size: 13.5px; font-weight: 550;
  transition: background 0.2s, color 0.2s, border-color 0.2s, transform 0.15s cubic-bezier(0.34,1.56,0.64,1);

  &:hover {
    background: ${({ theme }) => theme.glass};
    color: ${({ theme }) => theme.text};
    transform: translateY(-1px);
  }
  &:active { transform: scale(0.97); }
  &.active {
    background: linear-gradient(135deg, rgba(125,242,197,0.16), rgba(139,141,255,0.16));
    border-color: rgba(255,255,255,0.22);
    color: ${({ theme }) => theme.text};
    box-shadow: inset 0 1px 0 rgba(255,255,255,0.25), 0 8px 22px rgba(0,0,0,0.25);
  }
  &.active svg {
    color: ${({ theme }) => theme.accent};
    filter: drop-shadow(0 0 7px rgba(125,242,197,0.65));
  }
`;

const SidebarFooter = styled.div`
  display: flex; flex-direction: column; gap: 10px;
`;

const FooterRow = styled.div`
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 14px; font-size: 11px;
  .label { color: ${({ theme }) => theme.textDim}; letter-spacing: .08em; font-weight: 600; }
  .state { font-weight: 700; }
  .state.ok { color: ${({ theme }) => theme.success}; }
  .state.warn { color: ${({ theme }) => theme.warning}; }
`;

const ConnectionBadge = styled.div`
  display: flex; align-items: center; gap: 10px;
  padding: 12px 14px;
  border-radius: 15px;
  background: ${({ theme }) => theme.glass};
  border: 1px solid ${({ theme }) => theme.glassBorder};
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.14);
  .dot {
    width: 8px; height: 8px; border-radius: 50%;
    background: ${({ theme }) => theme.danger};
    box-shadow: 0 0 10px currentColor;
    animation: dot-breathe 2.4s ease-in-out infinite;
  }
  div { display: flex; flex-direction: column; line-height: 1.25; }
  b { font-size: 13px; }
  span { font-size: 11px; color: ${({ theme }) => theme.textDim}; }

  @keyframes dot-breathe {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.45; }
  }
`;

const SoundboardBtn = styled(LiquidButton).attrs({ variant: "glass", size: "sm" })`
  width: 100%;
  justify-content: flex-start;
  gap: 10px;
  padding: 0 14px;
  font-size: 12px;
  svg { color: ${({ theme }) => theme.accent}; }
  span { flex: 1; justify-content: flex-start; }
`;

/* ————————————————————————— Main column ————————————————————————— */

const Right = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const Main = styled.main`
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
`;

const Content = styled.div`
  height: 100%;
  overflow-y: auto;
  padding: 0 8px 8px;
  animation: page-in 0.34s cubic-bezier(0.22, 1, 0.36, 1);
`;

/** Floating glass dock: system status strip on top, player bar below. */
const Dock = styled.div`
  border-radius: 22px;
  background:
    radial-gradient(120% 60% at 50% -20%, rgba(255,255,255,0.09), transparent 62%),
    linear-gradient(180deg, rgba(255,255,255,0.026), rgba(255,255,255,0.008));
  border: 1px solid ${({ theme }) => theme.glassBorder};
  backdrop-filter: ${({ theme }) => theme.blur};
  -webkit-backdrop-filter: ${({ theme }) => theme.blur};
  box-shadow:
    inset 0 1px 0 ${({ theme }) => theme.glassHi},
    inset 0 -1px 0 rgba(255,255,255,0.06),
    0 24px 60px rgba(0,0,0,0.38);
  overflow: hidden;
`;

const StatusBar = styled.div`
  height: 42px;
  display: flex;
  align-items: center;
  gap: 28px;
  padding: 0 24px;
  font-size: 12px;
  border-bottom: 1px solid ${({ theme }) => theme.borderSoft};
`;

const StatusItem = styled.div<{ right?: boolean }>`
  display: flex; align-items: center; gap: 8px; color: ${({ theme }) => theme.textSoft};
  ${({ right }) => (right ? "margin-left:auto;" : "")}
  .sig { color: ${({ theme }) => theme.text}; font-weight: 700; }
`;

const StatusIcon = styled.span<{ live?: boolean }>`
  display: grid; place-items: center;
  color: ${({ theme, live }) => (live ? theme.success : theme.textDim)};
  ${({ live }) => (live ? "filter: drop-shadow(0 0 6px rgba(94,242,155,0.6));" : "")}
`;

const StatusPill = styled.span<{ live?: boolean }>`
  font-size: 11px; font-weight: 700;
  color: ${({ theme, live }) => (live ? theme.success : theme.textDim)};
`;
