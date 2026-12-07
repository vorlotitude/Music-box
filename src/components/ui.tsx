import styled from "styled-components";
import type { ButtonHTMLAttributes, ComponentPropsWithoutRef, ReactNode } from "react";
import { GlassFill, LiquidButton } from "./liquid";

/**
 * Shared liquid-glass primitives.
 *
 * Material recipe (Apple "Liquid Glass" inspired):
 *  - translucent frosted body  → backdrop-blur + saturate
 *  - specular top edge         → inset 0 1px highlight
 *  - soft ambient shadow       → large blurred drop shadow
 *  - springy press physics     → overshoot cubic-bezier + scale
 */

export const PageHeader = styled.div`
  display: flex; align-items: flex-end; justify-content: space-between;
  padding: 30px 22px 20px;
`;

export const Title = styled.h1`
  font-size: 32px; font-weight: 800; letter-spacing: -0.03em;
`;

export const Subtitle = styled.p`
  color: ${({ theme }) => theme.textSoft}; font-size: 14px; margin-top: 6px;
  max-width: 560px; line-height: 1.5;
`;

export const Row = styled.div`
  display: flex; align-items: center; gap: 12px;
`;

/**
 * Button = the library's LiquidButton (real WebGL refraction, swell on press,
 * colour split at the rim), exposed with the app's old `variant` vocabulary so
 * every existing call site becomes glass without touching its JSX.
 */
export type ButtonProps = {
  variant?: "primary" | "ghost" | "danger";
  size?: "xs" | "sm" | "md" | "lg";
  children?: ReactNode;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className">;

export function Button({ variant = "primary", size = "md", ...rest }: ButtonProps) {
  return <LiquidButton variant={variant === "ghost" ? "glass" : variant} size={size} {...rest} />;
}

const CardBase = styled.div`
  position: relative;
  /* clear glass: corner specular + a whisper of tint so it reads as a pane */
  background:
    linear-gradient(150deg, rgba(255,255,255,0.11), rgba(255,255,255,0.025) 26%, rgba(255,255,255,0) 48%),
    rgba(6, 9, 19, 0.10);
  border: 1px solid ${({ theme }) => theme.glassBorder};
  border-radius: ${({ theme }) => theme.radius};
  padding: 20px;
  backdrop-filter: ${({ theme }) => theme.blur};
  -webkit-backdrop-filter: ${({ theme }) => theme.blur};
  box-shadow:
    inset 0 1px 0 ${({ theme }) => theme.glassHi},
    inset 0 -1px 0 rgba(255,255,255,0.06),
    inset 0 -26px 44px -34px rgba(0,0,0,0.55),
    0 24px 60px rgba(0,0,0,0.34);
  transition: border-color 0.25s, box-shadow 0.25s, transform 0.25s;
  &:hover {
    border-color: rgba(255,255,255,0.34);
    box-shadow:
      inset 0 1px 0 rgba(255,255,255,0.75),
      inset 0 -1px 0 rgba(255,255,255,0.08),
      inset 0 -26px 44px -34px rgba(0,0,0,0.55),
      0 28px 70px rgba(0,0,0,0.40);
  }
`;

/**
 * Card = a pane of real liquid glass. The WebGL layer (refraction + rim) is
 * dropped in as the first child; the CSS above is the stand-in before the first
 * frame and on machines without WebGL2.
 */
export function Card({
  children,
  ...rest
}: ComponentPropsWithoutRef<typeof CardBase>) {
  return (
    <CardBase data-glass-host="" {...rest}>
      <GlassFill tint={0.06} />
      {children}
    </CardBase>
  );
}

export const Grid = styled.div<{ cols?: number }>`
  display: grid;
  grid-template-columns: repeat(${({ cols }) => cols ?? 3}, minmax(0, 1fr));
  gap: 16px;
  padding: 0 22px;
  @media (max-width: 1280px) { grid-template-columns: repeat(2, minmax(0,1fr)); }
`;

export const Muted = styled.span`
  color: ${({ theme }) => theme.textDim};
`;

const pillTone = {
  ok: { bg: "rgba(94,242,155,0.10)", fg: "#5ef29b", bd: "rgba(94,242,155,0.35)" },
  bad: { bg: "rgba(255,107,143,0.10)", fg: "#ff6b8f", bd: "rgba(255,107,143,0.35)" },
  accent: { bg: "rgba(125,242,197,0.10)", fg: "#7df2c5", bd: "rgba(125,242,197,0.35)" },
  dim: { bg: "rgba(255,255,255,0.08)", fg: "#adb4c8", bd: "rgba(255,255,255,0.14)" },
} as const;

export const Pill = styled.span<{ tone?: "ok" | "bad" | "accent" | "dim" }>`
  display: inline-flex; align-items: center; gap: 6px;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 11px; font-weight: 650; letter-spacing: 0.02em;
  backdrop-filter: blur(14px) saturate(150%);
  -webkit-backdrop-filter: blur(14px) saturate(150%);
  background: ${({ tone }) => pillTone[tone ?? "accent"].bg};
  color: ${({ tone }) => pillTone[tone ?? "accent"].fg};
  border: 1px solid ${({ tone }) => pillTone[tone ?? "accent"].bd};
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.18);
`;
