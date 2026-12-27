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
 * Neo-Arcade Record Shop (潮流音像店) tactile hardware controls & surfaces:
 * Bold 2px pitch-black ink borders, crisp hard offset drop shadows that physically
 * collapse on press, electric acid-lime (#d8ff00) & street-tangerine (#ff5a1f)
 * highlights, zero blurry AI-glass mushiness.
 */

const SURFACE: GlassOptics = {
  bendMode: "radial",
  refraction: 0.4,
  bendDepth: 0.15,
  bendCurve: 6,
  saturation: 1.1,
  dispersion: 0.01,
  borderColor: "#000000",
  borderAlpha: 0.9,
  borderWidth: 2,
  outlineColor: "#000000",
  outlineAlpha: 0.2,
  outlineWidth: 1,
  rimShine: 0.08,
  light: 0.5,
  cursorLight: false,
  shadow: 0,
  tintColor: "#1a1c21",
};

const Host = styled.div<{ $radius: number }>`
  position: relative;
  border-radius: ${({ $radius }) => $radius}px;
  isolation: isolate;
  background: #1a1c21;
  border: 2px solid #000000;
  box-shadow: 4px 4px 0 #000000;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
`;

export type LiquidSurfaceProps = {
  children?: ReactNode;
  radius?: number;
  material?: GlassMaterial;
  tint?: number;
  blur?: number;
  live?: boolean;
  swell?: boolean;
  webgl?: boolean;
  optics?: GlassOptics;
  className?: string;
  style?: CSSProperties;
} & Omit<HTMLAttributes<HTMLDivElement>, "children" | "className" | "style">;

export function LiquidSurface({
  children,
  radius = 16,
  material = "clear",
  tint = 0.32,
  blur = 14,
  live = false,
  swell = false,
  webgl = false,
  optics,
  ...rest
}: LiquidSurfaceProps) {
  const glass = useMemo<GlassOptics>(() => ({ ...SURFACE, ...optics }), [optics]);
  return (
    <Host data-glass-host={webgl ? "" : undefined} $radius={radius} {...rest}>
      {webgl && (
        <GlassLayer
          material={material}
          tint={tint}
          blur={blur}
          live={live}
          swell={swell}
          pull={false}
          optics={glass}
        />
      )}
      {children}
    </Host>
  );
}

export function GlassFill({
  tint = 0.32,
  blur = 14,
  live = false,
  swell = false,
  pull = false,
  enabled = false,
  optics,
}: {
  tint?: number;
  blur?: number;
  live?: boolean;
  swell?: boolean;
  pull?: boolean;
  enabled?: boolean;
  optics?: GlassOptics;
}) {
  const glass = useMemo<GlassOptics>(() => ({ ...SURFACE, ...optics }), [optics]);
  if (!enabled) return null;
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

type ButtonVariant = "primary" | "glass" | "danger" | "cream" | "orange";
type ButtonSize = "xs" | "sm" | "md" | "lg";
type ButtonShape = "pill" | "circle";

const toneOf = (v: ButtonVariant) =>
  v === "primary"
    ? {
        fg: "#101114",
        bg: "#d8ff00",
        bgHover: "#e4ff47",
        border: "#000000",
        shadow: "3px 3px 0 #000000",
        shadowHover: "4px 4px 0 #000000",
      }
    : v === "orange"
      ? {
          fg: "#ffffff",
          bg: "#ff5a1f",
          bgHover: "#ff703d",
          border: "#000000",
          shadow: "3px 3px 0 #000000",
          shadowHover: "4px 4px 0 #000000",
        }
      : v === "cream"
        ? {
            fg: "#101114",
            bg: "#f4f1e8",
            bgHover: "#ffffff",
            border: "#000000",
            shadow: "3px 3px 0 #000000",
            shadowHover: "4px 4px 0 #000000",
          }
        : v === "danger"
          ? {
              fg: "#ffffff",
              bg: "#ff4655",
              bgHover: "#ff5f6d",
              border: "#000000",
              shadow: "3px 3px 0 #000000",
              shadowHover: "4px 4px 0 #000000",
            }
          : {
              fg: "#f6f4ee",
              bg: "#262932",
              bgHover: "#303440",
              border: "#000000",
              shadow: "3px 3px 0 #000000",
              shadowHover: "4px 4px 0 #d8ff00",
            };

const sizeOf = (s: ButtonSize) =>
  s === "xs"
    ? "height: 30px; padding: 0 11px; font-size: 11.5px; gap: 5px; border-radius: 8px;"
    : s === "sm"
      ? "height: 35px; padding: 0 14px; font-size: 12.5px; gap: 6px; border-radius: 9px;"
      : s === "lg"
        ? "height: 44px; padding: 0 22px; font-size: 14px; gap: 8px; border-radius: 12px;"
        : "height: 39px; padding: 0 17px; font-size: 13px; gap: 7px; border-radius: 10px;";

const circleOf = (s: ButtonSize) =>
  s === "xs" ? 30 : s === "sm" ? 35 : s === "lg" ? 44 : 38;

const BtnHost = styled.button<{
  $variant: ButtonVariant;
  $size: ButtonSize;
  $shape: ButtonShape;
}>`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 2px solid ${({ $variant }) => toneOf($variant).border};
  background: ${({ $variant }) => toneOf($variant).bg};
  color: ${({ $variant }) => toneOf($variant).fg};
  font-weight: 800;
  letter-spacing: -0.01em;
  white-space: nowrap;
  ${({ $size, $shape }) =>
    $shape === "circle"
      ? `width: ${circleOf($size)}px; height: ${circleOf($size)}px; padding: 0; border-radius: 50%;`
      : sizeOf($size)}
  box-shadow: ${({ $variant }) => toneOf($variant).shadow};
  transition:
    transform 0.11s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.11s cubic-bezier(0.22, 1, 0.36, 1),
    background 0.14s ease,
    border-color 0.14s ease,
    opacity 0.14s ease;

  &:hover:not(:disabled) {
    background: ${({ $variant }) => toneOf($variant).bgHover};
    transform: translate(-1px, -1px);
    box-shadow: ${({ $variant }) => toneOf($variant).shadowHover};
  }
  &:active:not(:disabled) {
    transform: translate(2px, 2px);
    box-shadow: 1px 1px 0 #000000;
  }
  &:disabled {
    opacity: 0.38;
    cursor: default;
    box-shadow: 2px 2px 0 #000000;
  }
  svg {
    width: 14px;
    height: 14px;
    flex: 0 0 auto;
  }
`;

export type LiquidButtonProps = {
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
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
  pull: _pull,
  tint: _tint,
  optics: _optics,
  type = "button",
  ...rest
}: LiquidButtonProps) {
  return (
    <BtnHost $variant={variant} $size={size} $shape={shape} type={type} {...rest}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: "inherit" }}>
        {children}
      </span>
    </BtnHost>
  );
}

/* ————————————————————————— Tabs (Sliding Tangerine/Lime Pill) ————————————————————————— */

const TabHost = styled.div<{ $radius: number }>`
  position: relative;
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  align-items: center;
  padding: 3px;
  border-radius: ${({ $radius }) => $radius}px;
  isolation: isolate;
  background: #0b0c0f;
  border: 2px solid #262932;
`;

const Lens = styled.div<{ $index: number; $count: number; $radius: number }>`
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 3px;
  width: calc((100% - 6px) / ${({ $count }) => $count});
  border-radius: ${({ $radius }) => Math.max(6, $radius - 3)}px;
  transform: translateX(calc(${({ $index }) => $index} * 100%));
  transition: transform 0.28s cubic-bezier(0.22, 1.24, 0.36, 1);
  background: #ff5a1f;
  border: 1.5px solid #000000;
  pointer-events: none;
  z-index: 0;
`;

const TabBtn = styled.button<{ $active: boolean }>`
  position: relative;
  z-index: 1;
  width: 100%;
  justify-content: center;
  height: 30px;
  padding: 0 14px;
  border: none;
  background: none;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 800;
  color: ${({ $active }) => ($active ? "#ffffff" : "#969aa6")};
  transition: color 0.16s ease;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  &:hover { color: #ffffff; }
`;

export type LiquidTabItem = { id: string; label: ReactNode; icon?: ReactNode };

export function LiquidTabs({
  items,
  value,
  onChange,
  radius = 10,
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
