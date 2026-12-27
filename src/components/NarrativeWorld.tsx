import { useEffect, useRef } from "react";
import styled from "styled-components";

export type StoryChapter = "home" | "library" | "boxes" | "rules" | "games" | "audio" | "macros" | "help" | "settings";

export function chapterFromPath(pathname: string): StoryChapter {
  if (pathname.startsWith("/library")) return "library";
  if (pathname.startsWith("/boxes")) return "boxes";
  if (pathname.startsWith("/rules")) return "rules";
  if (pathname.startsWith("/games") || pathname.startsWith("/valorant")) return "games";
  if (pathname.startsWith("/audio")) return "audio";
  if (pathname.startsWith("/macros")) return "macros";
  if (pathname.startsWith("/help")) return "help";
  if (pathname.startsWith("/settings")) return "settings";
  return "home";
}

/** Emit a crisp Neo-Arcade shockwave ring in the halftone backdrop on trigger/play. */
export function emitWorldBurst(x?: number, y?: number, color?: string) {
  window.dispatchEvent(new CustomEvent("gmb:world-burst", { detail: { x, y, color } }));
}

type Ripple = {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
};

/**
 * Neo-Arcade Record Shop (潮流音像店) ambient floor:
 * Matte asphalt obsidian + crisp street halftone dot-matrix texture +
 * snappy acid-lime / street-tangerine geometric click shockwaves.
 */
export function NarrativeWorld({
  chapter: _chapter,
  playing,
  connected,
}: {
  chapter: StoryChapter;
  playing: boolean;
  connected: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ripples: Ripple[] = [];
    let raf = 0;

    const step = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += (rp.maxR - rp.r) * 0.11 + 2.2;
        rp.alpha *= 0.90;
        if (rp.alpha < 0.015 || rp.r >= rp.maxR) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = rp.alpha;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      if (ripples.length > 0 && !reduce) {
        raf = requestAnimationFrame(step);
      } else {
        raf = 0;
      }
    };

    const onBurst = (e: Event) => {
      if (reduce) return;
      const d = (e as CustomEvent<{ x?: number; y?: number; color?: string }>).detail ?? {};
      const bx = typeof d.x === "number" ? d.x : width * 0.5;
      const by = typeof d.y === "number" ? d.y : height * 0.45;
      const col = d.color && d.color !== "#34e3a8" ? d.color : "#d8ff00";
      ripples.push({ x: bx, y: by, r: 10, maxR: 150, alpha: 0.65, color: col });
      if (!raf) raf = requestAnimationFrame(step);
    };

    window.addEventListener("resize", resize);
    window.addEventListener("gmb:world-burst", onBurst);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("gmb:world-burst", onBurst);
    };
  }, []);

  return (
    <Backdrop aria-hidden>
      <HalftoneFloor $playing={playing} $connected={connected} />
      <EffectCanvas ref={canvasRef} />
    </Backdrop>
  );
}

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
  background: #111215;
`;

const HalftoneFloor = styled.div<{ $playing: boolean; $connected: boolean }>`
  position: absolute;
  inset: 0;
  background-image: radial-gradient(
    ${({ $playing }) => ($playing ? "rgba(216, 255, 0, 0.09)" : "rgba(255, 255, 255, 0.055)")} 1px,
    transparent 1px
  );
  background-size: 18px 18px;
  transition: background-image 0.35s ease;
`;

const EffectCanvas = styled.canvas`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
`;
