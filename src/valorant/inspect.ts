import type { GrayImage } from "@core/vision/templateMatch";
import { matchTemplate } from "@core/vision/templateMatch";
import type { ValorantObservation } from "@core/adapters/valorant/ValorantAdapter";
import type { NormRect, ValorantProbeKind } from "./profile";

/** A calibration probe with its template decoded into grayscale. */
export interface LoadedProbe {
  kind: ValorantProbeKind;
  region: NormRect;
  threshold: number;
  template: GrayImage;
}

export interface InspectResult {
  observation: ValorantObservation;
  /** Best ZNCC score per calibrated probe (0 when unavailable). */
  scores: Partial<Record<ValorantProbeKind, number>>;
  /** Whether each probe cleared its threshold this frame. */
  matched: Partial<Record<ValorantProbeKind, boolean>>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Copy a rectangular RGBA region into a grayscale buffer. */
function grayRegion(
  frame: ImageData,
  x: number,
  y: number,
  width: number,
  height: number,
): GrayImage {
  const out = new Uint8ClampedArray(width * height);
  for (let row = 0; row < height; row += 1) {
    let src = ((y + row) * frame.width + x) * 4;
    let dst = row * width;
    for (let col = 0; col < width; col += 1, src += 4, dst += 1) {
      out[dst] =
        (frame.data[src] * 299 + frame.data[src + 1] * 587 + frame.data[src + 2] * 114) /
        1000;
    }
  }
  return { width, height, data: out };
}

/**
 * Run every calibrated probe against one captured frame.
 *
 * Each probe searches a small padded area around its calibrated rectangle, so
 * a pixel or two of HUD jitter does not break detection while keeping the
 * per-frame cost tiny (the HUD is static apart from the calibrated elements).
 */
export function inspectFrame(frame: ImageData, probes: LoadedProbe[]): InspectResult {
  const scores: Partial<Record<ValorantProbeKind, number>> = {};
  const matched: Partial<Record<ValorantProbeKind, boolean>> = {};

  for (const probe of probes) {
    const px = Math.round(probe.region.x * frame.width);
    const py = Math.round(probe.region.y * frame.height);
    const pw = Math.max(1, Math.round(probe.region.w * frame.width));
    const ph = Math.max(1, Math.round(probe.region.h * frame.height));
    // Allow some drift around the calibrated location (HUD animations, aim
    // punch, spectator tint) without scanning the entire screen.
    const pad = clamp(Math.round(Math.min(pw, ph) * 0.25), 3, 24);
    const x = clamp(px - pad, 0, frame.width - 1);
    const y = clamp(py - pad, 0, frame.height - 1);
    const w = clamp(pw + pad * 2, 1, frame.width - x);
    const h = clamp(ph + pad * 2, 1, frame.height - y);

    const search = grayRegion(frame, x, y, w, h);
    // Always keep the best score (even below threshold) so the calibration UI
    // can show how close a probe is; matching itself is threshold-free.
    const result = matchTemplate(search, probe.template, { threshold: -1 });
    scores[probe.kind] = result ? Number(result.score.toFixed(3)) : 0;
    matched[probe.kind] = result != null && result.score >= probe.threshold;
  }

  const hasHudProbe = probes.some((p) => p.kind === "hud");
  const observation: ValorantObservation = {
    inGame: hasHudProbe ? matched.hud === true : true,
    kill: matched.kill === true,
    headshot: matched.headshot === true,
    death: matched.death === true,
    roundWin: matched.roundWin === true,
    roundLoss: matched.roundLoss === true,
  };
  return { observation, scores, matched };
}
