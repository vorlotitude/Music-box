import type { GrayImage } from "@core/vision/templateMatch";
import { rgbaToGray } from "@core/vision/templateMatch";

/**
 * VALORANT calibration profile.
 *
 * The user frames each HUD probe once per resolution / HUD scale. A probe is a
 * normalized rectangle plus a tiny PNG template cropped from that same frame;
 * at runtime the capture loop searches a small padded area around the rect.
 *
 * Everything stays on this machine: profiles live in localStorage, templates
 * are data URLs, no screenshots are uploaded or written to disk.
 */

export type ValorantProbeKind =
  | "hud"
  | "kill"
  | "headshot"
  | "death"
  | "roundWin"
  | "roundLoss";

export const PROBE_KINDS: readonly ValorantProbeKind[] = [
  "hud",
  "kill",
  "headshot",
  "death",
  "roundWin",
  "roundLoss",
];

/** Rectangle normalized to the captured frame (0..1 on both axes). */
export interface NormRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ValorantProbe {
  region: NormRect;
  /** PNG data URL cropped from the calibrated frame. */
  template: string;
  /** Minimum ZNCC score (0..1) to consider the probe visible. */
  threshold: number;
}

export interface ValorantProfile {
  version: 1;
  /** Native capture size this profile was calibrated for. */
  width: number;
  height: number;
  probes: Partial<Record<ValorantProbeKind, ValorantProbe>>;
  updatedAt: number;
}

export interface ValorantProfileSet {
  version: 1;
  profiles: Record<string, ValorantProfile>;
}

export const DEFAULT_PROBE_THRESHOLD = 0.8;
const STORAGE_KEY = "gmb.valorant.profiles.v1";

export function profileKey(width: number, height: number): string {
  return `${Math.round(width)}x${Math.round(height)}`;
}

function emptySet(): ValorantProfileSet {
  return { version: 1, profiles: {} };
}

/** Read every saved profile. Never throws (storage may be unavailable). */
export function loadProfileSet(): ValorantProfileSet {
  try {
    if (typeof localStorage === "undefined") return emptySet();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptySet();
    const parsed = JSON.parse(raw) as Partial<ValorantProfileSet>;
    if (!parsed || parsed.version !== 1 || typeof parsed.profiles !== "object") return emptySet();
    return { version: 1, profiles: parsed.profiles ?? {} };
  } catch {
    return emptySet();
  }
}

export function saveProfileSet(set: ValorantProfileSet): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(set));
  } catch {
    // Quota/unavailable storage: calibration still works for this session.
  }
}

export function getProfileFor(
  set: ValorantProfileSet,
  width: number,
  height: number,
): ValorantProfile | undefined {
  return set.profiles[profileKey(width, height)];
}

/** Most recently updated profile, used for status text when capture is idle. */
export function latestProfile(set: ValorantProfileSet): ValorantProfile | undefined {
  return Object.values(set.profiles).sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

export function hasCalibratedProfile(set: ValorantProfileSet): boolean {
  return Object.values(set.profiles).some((p) => Object.keys(p.probes).length > 0);
}

export function upsertProfile(
  set: ValorantProfileSet,
  profile: ValorantProfile,
): ValorantProfileSet {
  return {
    version: 1,
    profiles: {
      ...set.profiles,
      [profileKey(profile.width, profile.height)]: profile,
    },
  };
}

export function emptyProfile(width: number, height: number): ValorantProfile {
  return { version: 1, width, height, probes: {}, updatedAt: Date.now() };
}

/** Build a normalized rect from two drag points; null when too small to be useful. */
export function rectFromPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): NormRect | null {
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  const x = clamp(Math.min(x1, x2));
  const y = clamp(Math.min(y1, y2));
  const w = clamp(Math.max(x1, x2)) - x;
  const h = clamp(Math.max(y1, y2)) - y;
  if (w < 0.004 || h < 0.004) return null;
  return { x, y, w, h };
}

/** Crop a PNG data URL (template) out of a captured frame. */
export function cropFrameDataUrl(frame: ImageData, rect: NormRect): string | null {
  const x = Math.round(rect.x * frame.width);
  const y = Math.round(rect.y * frame.height);
  const w = Math.round(rect.w * frame.width);
  const h = Math.round(rect.h * frame.height);
  if (w < 2 || h < 2 || x < 0 || y < 0 || x + w > frame.width || y + h > frame.height) {
    return null;
  }
  try {
    const full = document.createElement("canvas");
    full.width = frame.width;
    full.height = frame.height;
    const fctx = full.getContext("2d");
    if (!fctx) return null;
    fctx.putImageData(frame, 0, 0);
    const crop = document.createElement("canvas");
    crop.width = w;
    crop.height = h;
    const cctx = crop.getContext("2d");
    if (!cctx) return null;
    cctx.drawImage(full, x, y, w, h, 0, 0, w, h);
    return crop.toDataURL("image/png");
  } catch {
    return null;
  }
}

/** Decode a stored template into the grayscale form used by the matcher. */
export function loadGrayFromDataUrl(dataUrl: string): Promise<GrayImage | null> {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") return resolve(null);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx || canvas.width === 0 || canvas.height === 0) return resolve(null);
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        resolve(rgbaToGray(data.data, data.width, data.height));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
