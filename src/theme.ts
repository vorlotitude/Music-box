import { createGlobalStyle } from "styled-components";
import { GLASS_CSS } from "./components/liquid-glass/glass-layer";

/**
 * Game Music Box design tokens — "Aurora Liquid Glass".
 *
 * A deep-space canvas lit by slowly drifting aurora light, with Apple-style
 * liquid-glass materials layered on top: translucent frosted surfaces,
 * specular top-edge highlights, pill controls with springy press physics.
 */
export const theme = {
  // Canvas
  bg: "#05060d",
  bgElev: "rgba(255,255,255,0.04)",
  bgElev2: "rgba(255,255,255,0.07)",
  panel: "rgba(255,255,255,0.03)",
  border: "rgba(255,255,255,0.14)",
  borderSoft: "rgba(255,255,255,0.07)",

  // Ink
  text: "#f4f7ff",
  textSoft: "#b3bace",
  textDim: "#7b82a0",

  // Aurora accents (mint → periwinkle → coral)
  accent: "#7df2c5",
  accent2: "#8b8dff",
  accentWarm: "#ffa26b",
  success: "#5ef29b",
  danger: "#ff6b8f",
  warning: "#ffd166",

  // Liquid-glass material — kept deliberately close to clear so the aurora
  // reads *through* every surface; separation comes from the rim + brightness.
  glass: "rgba(255,255,255,0.032)",
  glassStrong: "rgba(255,255,255,0.055)",
  glassBorder: "rgba(255,255,255,0.22)",
  glassHi: "rgba(255,255,255,0.62)",
  blur: "blur(30px) saturate(175%) brightness(1.08)",

  fontDisplay: "'Sora', system-ui, sans-serif",
  fontBody: "'Inter', system-ui, sans-serif",

  radius: 20,
  radiusSm: 12,
  shadow: "0 24px 70px rgba(0,0,0,0.55)",
  glow: "0 0 28px rgba(125,242,197,0.35)",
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
    background:
      radial-gradient(64% 54% at 50% 112%, rgba(26, 36, 74, 0.9), transparent 60%),
      linear-gradient(165deg, #070b1a 0%, #05060d 46%, #0a0716 100%);
    color: ${theme.text};
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
  }

  /* ——— Aurora keyframes. The fields themselves are real DOM nodes (see <Aurora/>),
         because the liquid-glass engine rasterises the page and cannot sample
         ::before/::after — a real element is what the glass gets to bend. ——— */
  @keyframes aurora-a {
    from { transform: translate3d(-4%, -3%, 0) rotate(-4deg) scale(1); }
    to   { transform: translate3d(5%, 4%, 0) rotate(5deg) scale(1.12); }
  }
  @keyframes aurora-b {
    from { transform: translate3d(4%, 3%, 0) scale(1.08); }
    to   { transform: translate3d(-5%, -4%, 0) scale(1); }
  }

  ::-webkit-scrollbar { width: 8px; height: 8px; }
  ::-webkit-scrollbar-thumb {
    background: rgba(255,255,255,0.14);
    border-radius: 99px;
    border: 2px solid transparent;
    background-clip: padding-box;
  }
  ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.26); background-clip: padding-box; }
  ::-webkit-scrollbar-track { background: transparent; }

  ::selection { background: rgba(125,242,197,0.28); color: #fff; }

  h1,h2,h3,h4 { font-family: ${theme.fontDisplay}; letter-spacing: -0.02em; }
  button { font-family: inherit; cursor: pointer; }
  input, select, textarea { font-family: inherit; }

  :focus-visible { outline: 2px solid rgba(125,242,197,0.55); outline-offset: 2px; }

  .nowrap { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* ——— Motion vocabulary ——— */
  @keyframes page-in {
    from { opacity: 0; transform: translateY(14px) scale(0.995); }
    to   { opacity: 1; transform: none; }
  }
  @keyframes pop-in {
    0%   { opacity: 0; transform: translateY(10px) scale(0.92); }
    60%  { opacity: 1; transform: translateY(-2px) scale(1.02); }
    100% { opacity: 1; transform: none; }
  }
  @keyframes spin-slow { to { transform: rotate(360deg); } }
  @keyframes eq {
    0%, 100% { transform: scaleY(0.3); }
    50%      { transform: scaleY(1); }
  }

  /* ——— Glass range slider (volume etc.) ——— */
  input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    height: 5px;
    border-radius: 99px;
    background: rgba(255,255,255,0.14);
    outline: none;
    cursor: pointer;
  }
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 15px; height: 15px;
    border-radius: 50%;
    background: linear-gradient(180deg, #ffffff, #cfd6e6);
    border: none;
    box-shadow: 0 2px 8px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.4);
    transition: transform .12s;
  }
  input[type="range"]::-webkit-slider-thumb:hover { transform: scale(1.2); }

  /* ——— Liquid Glass engine stylesheet (copied from liquidglass.onemorethink.dev, MIT) ——— */
  ${GLASS_CSS}
`;
