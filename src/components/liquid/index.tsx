import {
  useMemo,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import styled from "styled-components";
import {
  GlassLayer,
  type GlassMaterial,
  type GlassOptics,
} from "../liquid-glass/glass-layer";

/**
 * Thin styled-components hosts around the Liquid Glass engine (engine.ts +
 * glass-layer.tsx, copied verbatim from liquidglass.onemorethink.dev / MIT).
 *
 * The engine only needs a positioned host marked `data-glass-host` with the
 * glass layer as its first child. Everything below is that host, dressed in
 * our aurora tokens; the engine paints the refraction, rim light and the
 * spring-driven swell on top of it.
 */

/** Frosted pane: cards, panels, dock surfaces. Static → cheap. */
const SURFACE: GlassOptics = {
  bendMode: "radial",
  refraction: 1.2,
  bendDepth: 0.92,
  bendCurve: 10,
  saturation: 1.38,
  dispersion: 0.07,
  borderColor: "#ffffff",
  borderAlpha: 0.26,
  borderWidth: 1,
  outlineColor: "#000000",
  outlineAlpha: 0.10,
  outlineWidth: 1,
  rimShine: 0.12,
  light: 1,
  cursorLight: false,
  shadow: 0,
  tintColor: "#05070f",
};

/** Button: a lens that swells, splits colour at the rim and follows a pull. */
const BUTTON: GlassOptics = {
  bendMode: "bezel",
  bendDepth: 0.5,
  refraction: 1.5,
  dispersion: 0.55,
  zoom: 1.02,
  saturation: 1.45,
  rimShine: 0.85,
  borderColor: "#ffffff",
  borderAlpha: 0.2,
  borderWidth: 1,
  outlineColor: "#000000",
  outlineAlpha: 0.22,
  outlineWidth: 1,
  light: 1,
  cursorLight: true,
  shadow: 0,
  tintColor: "#05070f",
};

const Host = styled.div<{ $radius: number }>`
  position: relative;
  border-radius: ${({ $radius }) => $radius}px;
  isolation: isolate;
  /* CSS stand-in before the first glass frame (and without WebGL2) */
  background:
    linear-gradient(155deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.012) 42%, rgba(255, 255, 255, 0.035)),
    rgba(6, 9, 19, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    inset 0 -1px 0 rgba(255, 255, 255, 0.07),
    0 22px 54px rgba(0, 0, 0, 0.30);
`;

export type LiquidSurfaceProps = {  children?: ReactNode;
  radius?: number;
  material?: GlassMaterial;
  /** 0–1 of tint over the backdrop. Keep tiny on the aurora so light reads through. */
  tint?: number;
  /** Frost in px, like CSS blur(). 0 = sharp refraction. */
  blur?: number;
  live?: boolean;
  swell?: boolean;
  optics?: GlassOptics;
  className?: string;
  style?: CSSProperties;
} & Omit<HTMLAttributes<HTMLDivElement>, "children" | "className" | "style">;

export function LiquidSurface({
  children,
  radius = 22,
  material = "clear",
  tint = 0.08,
  blur = 0,
  live = false,
  swell = false,
  optics,
  ...rest
}: LiquidSurfaceProps) {
  const glass = useMemo<GlassOptics>(() => ({ ...SURFACE, ...optics }), [optics]);
  return (
    <Host data-glass-host="" $radius={radius} {...rest}>
      {/* The glass layer must be the host's first child. */}
      <GlassLayer
        material={material}
        tint={tint}
        blur={blur}
        live={live}
        swell={swell}
        pull={false}
        optics={glass}
      />
      {children}
    </Host>
  );
}

/** Drop-in glass for a host you already style yourself (sidebar, dock, sheet). */
export function GlassFill({
  tint = 0.08,
  blur = 0,
  live = false,
  swell = false,
  pull = false,
  optics,
}: {
  tint?: number;
  blur?: number;
  live?: boolean;
  swell?: boolean;
  pull?: boolean;
  optics?: GlassOptics;
}) {
  const glass = useMemo<GlassOptics>(() => ({ ...SURFACE, ...optics }), [optics]);
  return (
    <GlassLayer
      material="clear"
      tint={tint}
      blur={blur}
      live={live}
      swell={swell}
      pull={pull}
      optics={glass}
    />
  );
}

type ButtonVariant = "primary" | "glass" | "danger";
type ButtonSize = "xs" | "sm" | "md" | "lg";
type ButtonShape = "pill" | "circle";

const toneOf = (v: ButtonVariant) =>
  v === "primary"
    ? {
        fg: "#f4fffa",
        glow: "rgba(125,242,197,0.45)",
        tint: 0.26,
        tintColor: "#4ef2b4",
        edge: "rgba(125,242,197,0.46)",
        inner: "inset 0 0 26px rgba(125,242,197,0.22),",
      }
    : v === "danger"
      ? {
          fg: "#ffe3e9",
          glow: "rgba(255,107,143,0.42)",
          tint: 0.2,
          tintColor: "#ff5c7a",
          edge: "rgba(255,107,143,0.44)",
          inner: "inset 0 0 22px rgba(255,107,143,0.18),",
        }
      : {
          fg: "#eef2ff",
          glow: "rgba(139,141,255,0.30)",
          tint: 0.09,
          tintColor: "#0a1226",
          edge: "rgba(255, 255, 255, 0.18)",
          inner: "",
        };

const sizeOf = (s: ButtonSize) =>
  s === "xs"
    ? "height: 26px; padding: 0 11px; font-size: 10.5px; gap: 5px;"
    : s === "sm"
      ? "height: 32px; padding: 0 14px; font-size: 11.5px; gap: 6px;"
      : s === "lg"
        ? "height: 46px; padding: 0 26px; font-size: 13.5px; gap: 9px;"
        : "height: 38px; padding: 0 18px; font-size: 12.5px; gap: 8px;";

const circleOf = (s: ButtonSize) =>
  s === "xs" ? 26 : s === "sm" ? 32 : s === "lg" ? 46 : 38;

const BtnHost = styled.button<{
  $variant: ButtonVariant;
  $size: ButtonSize;
  $shape: ButtonShape;
}>`
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: ${({ $shape }) => ($shape === "circle" ? "50%" : "999px")};
  border: 1px solid ${({ $variant }) => toneOf($variant).edge};
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.12), rgba(255, 255, 255, 0.03) 55%, rgba(255, 255, 255, 0.05));
  color: ${({ $variant }) => toneOf($variant).fg};
  font-weight: 650;
  letter-spacing: 0.01em;
  white-space: nowrap;
  ${({ $size, $shape }) =>
    $shape === "circle"
      ? `width: ${circleOf($size)}px; height: ${circleOf($size)}px; padding: 0;`
      : sizeOf($size)}
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    ${({ $variant }) => toneOf($variant).inner}
    0 10px 26px rgba(0, 0, 0, 0.28),
    0 0 0 0 transparent;
  transition: box-shadow 0.25s, color 0.2s, opacity 0.2s;
  will-change: transform;

  &:hover:not(:disabled) {
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.7),
      ${({ $variant }) => toneOf($variant).inner}
      0 12px 30px rgba(0, 0, 0, 0.32),
      0 0 26px ${({ $variant }) => toneOf($variant).glow};
  }
  &:disabled {
    opacity: 0.42;
    cursor: default;
  }
  svg {
    width: 15px;
    height: 15px;
    flex: 0 0 auto;
  }
`;

export type LiquidButtonProps = {
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Round icon button: width = height, no side padding. */
  shape?: ButtonShape;
  /** Hold and drag: the glass follows the pointer, stretches like gel, swings back. */
  pull?: boolean;
  tint?: number;
  optics?: GlassOptics;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className">;

export function LiquidButton({
  children,
  variant = "glass",
  size = "md",
  shape = "pill",
  pull = true,
  tint,
  optics,
  type = "button",
  ...rest
}: LiquidButtonProps) {
  const tone = toneOf(variant);
  const glass = useMemo<GlassOptics>(
    () => ({ ...BUTTON, tintColor: tone.tintColor, ...optics }),
    [optics, tone.tintColor],
  );
  return (
    <BtnHost data-glass-host="" $variant={variant} $size={size} $shape={shape} type={type} {...rest}>
      <GlassLayer
        material="clear"
        tint={tint ?? tone.tint}
        swell
        pull={pull}
        optics={glass}
      />
      <span style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: "inherit" }}>
        {children}
      </span>
    </BtnHost>
  );
}

/* ————————————————————————— Tabs with a travelling lens ————————————————————————— */

const TabHost = styled.div<{ $radius: number }>`
  position: relative;
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  align-items: center;
  padding: 4px;
  border-radius: ${({ $radius }) => $radius}px;
  isolation: isolate;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.42);
`;

const Lens = styled.div<{ $index: number; $count: number; $radius: number }>`
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc((100% - 8px) / ${({ $count }) => $count});
  border-radius: ${({ $radius }) => Math.max(6, $radius - 4)}px;
  transform: translateX(calc(${({ $index }) => $index} * 100%));
  transition: transform 0.5s cubic-bezier(0.22, 1.4, 0.36, 1);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.14), rgba(160, 190, 255, 0.05));
  border: 1px solid rgba(255, 255, 255, 0.26);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.6),
    inset 0 -6px 12px rgba(0, 0, 0, 0.14),
    0 6px 18px rgba(0, 0, 0, 0.30),
    0 0 18px rgba(125, 242, 197, 0.12);
  backdrop-filter: blur(8px) saturate(190%) brightness(1.15);
  -webkit-backdrop-filter: blur(8px) saturate(190%) brightness(1.15);
  pointer-events: none;
  z-index: 0;

  /* a travelling highlight, so the lens reads as glass */
  &::after {
    content: "";
    position: absolute;
    inset: 1px;
    border-radius: inherit;
    background: radial-gradient(120% 80% at 30% -20%, rgba(255, 255, 255, 0.45), transparent 60%);
  }
`;

const TabBtn = styled.button<{ $active: boolean }>`
  position: relative;
  z-index: 1;
  width: 100%;
  justify-content: center;
  height: 32px;
  padding: 0 16px;
  border: none;
  background: none;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.02em;
  color: ${({ $active }) => ($active ? "#f6fbff" : "rgba(214,224,244,0.62)")};
  transition: color 0.25s;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  &:hover { color: #fff; }
`;

export type LiquidTabItem = { id: string; label: ReactNode; icon?: ReactNode };

export function LiquidTabs({
  items,
  value,
  onChange,
  radius = 999,
}: {
  items: LiquidTabItem[];
  value: string;
  onChange: (id: string) => void;
  radius?: number;
}) {
  const index = Math.max(0, items.findIndex((i) => i.id === value));
  return (
    <TabHost $radius={radius} role="tablist">
      <Lens $index={index} $count={items.length} $radius={radius} />
      {items.map((it) => (
        <TabBtn
          key={it.id}
          $active={it.id === value}
          role="tab"
          aria-selected={it.id === value}
          onClick={() => onChange(it.id)}
        >
          {it.icon}
          {it.label}
        </TabBtn>
      ))}
    </TabHost>
  );
}
