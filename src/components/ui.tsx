import styled from "styled-components";
import { type ButtonHTMLAttributes, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { LiquidButton } from "./liquid";

/**
 * Shared Neo-Arcade Record Shop (潮流音像店) UI primitives:
 * Bold black ink frames, tactile offset drop shadows, crisp typography,
 * and electric acid-lime / street-tangerine accents.
 */

export const PageHeader = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 22px 0 22px;
`;

export const Title = styled.h1`
  font-size: clamp(24px, 2.5vw, 31px);
  font-weight: 900;
  letter-spacing: -0.03em;
  line-height: 1.15;
  color: ${({ theme }) => theme.text};
`;

export const Subtitle = styled.p`
  color: ${({ theme }) => theme.textSoft};
  font-size: 13.5px;
  margin-top: 6px;
  max-width: 600px;
  line-height: 1.6;
`;

export const ChapterTag = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #101114;
  background: #d8ff00;
  border: 1.5px solid #000000;
  box-shadow: 2px 2px 0 #000000;
`;

export const Row = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export type ButtonProps = {
  variant?: "primary" | "ghost" | "danger" | "cream" | "orange";
  size?: "xs" | "sm" | "md" | "lg";
  children?: ReactNode;
  className?: string;
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className">;

export function Button({ variant = "primary", size = "md", ...rest }: ButtonProps) {
  return <LiquidButton variant={variant === "ghost" ? "glass" : variant} size={size} {...rest} />;
}

const CardBase = styled.div`
  position: relative;
  background: #1a1c21;
  border: 2px solid #000000;
  border-radius: ${({ theme }) => theme.radius};
  padding: 20px 22px;
  box-shadow: 4px 4px 0 #000000;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s cubic-bezier(0.22, 1, 0.36, 1);

  &:hover {
    border-color: #2b2f3a;
    box-shadow: 5px 5px 0 #000000;
  }
`;

export function Card({ children, ...rest }: ComponentPropsWithoutRef<typeof CardBase>) {
  return <CardBase {...rest}>{children}</CardBase>;
}

/** Centered studio workspace container with balanced side margins. */
export const StoryStage = styled.div`
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 28px 40px;
`;

export const Grid = styled.div<{ cols?: number }>`
  display: grid;
  grid-template-columns: repeat(${({ cols }) => cols ?? 3}, minmax(0, 1fr));
  gap: 16px;
  @media (max-width: 820px) {
    grid-template-columns: ${({ cols }) => ((cols ?? 3) >= 3 ? "repeat(2, minmax(0, 1fr))" : "1fr")};
  }
  @media (max-width: 600px) {
    grid-template-columns: 1fr;
  }
`;

export const Muted = styled.span`
  color: ${({ theme }) => theme.textDim};
`;

const pillTone = {
  ok: { bg: "#d8ff00", fg: "#101114", bd: "#000000" },
  bad: { bg: "#ff4655", fg: "#ffffff", bd: "#000000" },
  accent: { bg: "#ff5a1f", fg: "#ffffff", bd: "#000000" },
  dim: { bg: "#262932", fg: "#b0b4c0", bd: "#000000" },
} as const;

export const Pill = styled.span<{ tone?: "ok" | "bad" | "accent" | "dim" }>`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.02em;
  line-height: 1.35;
  white-space: nowrap;
  background: ${({ tone }) => pillTone[tone ?? "accent"].bg};
  color: ${({ tone }) => pillTone[tone ?? "accent"].fg};
  border: 1.5px solid ${({ tone }) => pillTone[tone ?? "accent"].bd};
  box-shadow: 2px 2px 0 #000000;
`;

export const ToggleSwitch = styled.input.attrs({ type: "checkbox" })`
  -webkit-appearance: none;
  appearance: none;
  position: relative;
  width: 44px;
  height: 24px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: #2c303b;
  border: 2px solid #000000;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5);
  cursor: pointer;
  outline: none;
  transition: background 0.18s ease;

  &::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #f4f1e8;
    border: 1.5px solid #000000;
    transition: transform 0.2s cubic-bezier(0.34, 1.5, 0.64, 1), background 0.16s ease;
  }

  &:checked {
    background: #d8ff00;
  }
  &:checked::after {
    transform: translateX(20px);
    background: #101114;
  }
  &:disabled {
    opacity: 0.36;
    cursor: default;
  }
`;
