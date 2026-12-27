import { createGlobalStyle } from "styled-components";
import { GLASS_CSS } from "./components/liquid-glass/glass-layer";

/**
 * Game Music Box design tokens — "Neo-Arcade Record Shop (潮流音像店)".
 *
 * High-contrast matte asphalt obsidian + warm cream record-sleeve showcase slabs,
 * electric acid-lime (#d8ff00) & street-tangerine (#ff5a1f) physical push-down
 * buttons with bold black ink borders and tactile offset drop shadows.
 */
export const theme = {
  // Matte asphalt-obsidian & street-crate surfaces
  bg: "#111215",
  bgElev: "#1a1c21",
  bgElev2: "#22252d",
  panel: "#1a1c21",
  cream: "#f4f1e8",
  creamDark: "#e9e4d7",
  inkDark: "#101114",
  border: "#0a0b0d",
  borderSoft: "rgba(255, 255, 255, 0.08)",

  // High-contrast crisp typography
  text: "#f6f4ee",
  textSoft: "#b0b4c0",
  textDim: "#7c8190",

  // Signature Record-Shop Accents (Acid-Lime · Arcade Cyan · Street Orange · Crimson)
  accent: "#d8ff00",
  accent2: "#18e0c2",
  accentWarm: "#ff5a1f",
  success: "#2ce67a",
  danger: "#ff4655",
  warning: "#ffbe2e",

  // Legacy-compatible surface tokens mapped to tactile matte vinyl craft
  glass: "#1a1c21",
  glassStrong: "#15171c",
  glassBorder: "#000000",
  glassHi: "rgba(255, 255, 255, 0.14)",
  blur: "none",

  fontDisplay: "'Sora', 'PingFang SC', 'Microsoft YaHei UI', system-ui, sans-serif",
  fontBody: "'Inter', 'PingFang SC', 'Microsoft YaHei UI', system-ui, sans-serif",
  fontMono: "'JetBrains Mono', 'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, monospace",

  radius: "16px",
  radiusSm: "11px",
  radiusXs: "8px",
  shadow: "4px 4px 0 #000000",
  shadowLg: "6px 6px 0 #000000",
  glow: "3px 3px 0 #d8ff00",
} as const;

export type Theme = typeof theme;

export const GlobalStyle = createGlobalStyle`
  :root {
    color-scheme: dark;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #root { height: 100%; }
  body {
    font-family: ${theme.fontBody};
    font-feature-settings: "cv02", "cv03", "cv04", "cv11";
    background-color: ${theme.bg};
    color: ${theme.text};
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  /* ——— Tactile Record-Shop motion keyframes ——— */
  @keyframes aurora-a {
    from { transform: translate3d(-1%, -1%, 0); }
    to   { transform: translate3d(1%, 1%, 0); }
  }
  @keyframes aurora-b {
    from { transform: translate3d(1%, 1%, 0); }
    to   { transform: translate3d(-1%, -1%, 0); }
  }
  @keyframes gentle-bob {
    0%, 100% { transform: translateY(0px); }
    50%      { transform: translateY(-3px); }
  }
  @keyframes page-in {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: none; }
  }
  @keyframes pop-in {
    0%   { opacity: 0; transform: translateY(10px) scale(0.96); }
    100% { opacity: 1; transform: none; }
  }
  @keyframes toast-in {
    0%   { opacity: 0; transform: translateX(24px) rotate(1.5deg); }
    100% { opacity: 1; transform: none; }
  }
  @keyframes spin-slow { to { transform: rotate(360deg); } }
  @keyframes spin-reverse { to { transform: rotate(-360deg); } }
  @keyframes eq {
    0%, 100% { transform: scaleY(0.24); }
    50%      { transform: scaleY(1); }
  }
  @keyframes dot-breathe {
    0%, 100% { opacity: 1; transform: scale(1); }
    50%      { opacity: 0.5; transform: scale(0.84); }
  }
  @keyframes ripple-ring {
    0%   { transform: scale(0.94); opacity: 0.65; }
    100% { transform: scale(1.68); opacity: 0; }
  }
  @keyframes pad-flash {
    0%   { box-shadow: 0 0 0 0 rgba(216, 255, 0, 0.7); }
    100% { box-shadow: 0 0 0 14px rgba(216, 255, 0, 0); }
  }

  ::-webkit-scrollbar { width: 8px; height: 8px; }
  ::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.16);
    border-radius: 99px;
    border: 2px solid transparent;
    background-clip: padding-box;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: #d8ff00;
    background-clip: padding-box;
  }
  ::-webkit-scrollbar-track { background: transparent; }

  ::selection { background: #d8ff00; color: #101114; }

  h1, h2, h3, h4 {
    font-family: ${theme.fontDisplay};
    letter-spacing: -0.025em;
  }
  button { font-family: inherit; cursor: pointer; }
  input, select, textarea { font-family: inherit; }

  select option {
    background-color: #1a1c21;
    color: #f6f4ee;
  }

  :focus-visible {
    outline: 2px solid #d8ff00;
    outline-offset: 2px;
  }

  .nowrap { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* ——— Chunky Record-Shop Acid-Lime Slider ——— */
  input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    height: 8px;
    border-radius: 99px;
    background: #0a0b0d;
    border: 1.5px solid #2b2f3a;
    outline: none;
    cursor: pointer;
    transition: border-color 0.15s ease;
  }
  input[type="range"]:hover {
    border-color: rgba(216, 255, 0, 0.55);
  }
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #d8ff00;
    border: 2px solid #000000;
    box-shadow: 0 2px 0 #000000;
    transition: transform 0.14s cubic-bezier(0.22, 1, 0.36, 1);
  }
  input[type="range"]::-webkit-slider-thumb:hover {
    transform: scale(1.16);
  }
  input[type="range"]:active::-webkit-slider-thumb {
    transform: scale(1.04);
  }

  ${GLASS_CSS}
`;
