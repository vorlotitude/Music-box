/**
 * Tiny, dependency-free grayscale template matching.
 *
 * This is the pure core of the passive VALORANT HUD reader: the renderer grabs
 * a frame, crops the calibrated probe regions and hands them here. No DOM APIs
 * are used, so the logic is deterministic and unit-testable in Node.
 *
 * Matching uses zero-mean normalized cross-correlation (ZNCC), which tolerates
 * the brightness shifts a game HUD goes through (flashes, spectator tint).
 */

export interface GrayImage {
  width: number;
  height: number;
  /** Row-major luminance, one byte per pixel. */
  data: Uint8ClampedArray;
}

export interface MatchResult {
  /** ZNCC score in [-1, 1]; 1 = identical. */
  score: number;
  /** Top-left offset of the best match inside the searched image. */
  x: number;
  y: number;
}

export interface MatchOptions {
  /** Minimum score to accept. Default 0.75. */
  threshold?: number;
  /** Only test every Nth pixel (1 = accurate). Default 1. */
  step?: number;
}

/**
 * Convert RGBA bytes to grayscale using the Rec. 601 luma weights.
 * Accepts the raw `ImageData.data` array (4 bytes per pixel).
 */
export function rgbaToGray(
  rgba: Uint8ClampedArray | number[],
  width: number,
  height: number,
): GrayImage {
  const out = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; i < out.length; i += 1, p += 4) {
    out[i] = (rgba[p] * 299 + rgba[p + 1] * 587 + rgba[p + 2] * 114) / 1000;
  }
  return { width, height, data: out };
}

/** Crop a rectangular region; returns null when the rect is out of bounds. */
export function cropGray(
  image: GrayImage,
  x: number,
  y: number,
  width: number,
  height: number,
): GrayImage | null {
  x = Math.round(x);
  y = Math.round(y);
  width = Math.round(width);
  height = Math.round(height);
  if (width <= 0 || height <= 0) return null;
  if (x < 0 || y < 0 || x + width > image.width || y + height > image.height) return null;
  const out = new Uint8ClampedArray(width * height);
  for (let row = 0; row < height; row += 1) {
    const from = (y + row) * image.width + x;
    out.set(image.data.subarray(from, from + width), row * width);
  }
  return { width, height, data: out };
}

interface PreparedTemplate {
  mean: number;
  /** Template pixels with the mean removed. */
  centered: Float32Array;
  /** Σ centered (≈0; kept to correct rounding). */
  centeredSum: number;
  /** Σ centered² */
  energy: number;
  width: number;
  height: number;
  /** Low-variance templates fall back to a mean-absolute-difference score. */
  flat: boolean;
  raw: GrayImage;
}

function prepare(template: GrayImage): PreparedTemplate {
  const n = template.width * template.height;
  let sum = 0;
  for (let i = 0; i < n; i += 1) sum += template.data[i];
  const mean = sum / n;
  const centered = new Float32Array(n);
  let energy = 0;
  let centeredSum = 0;
  for (let i = 0; i < n; i += 1) {
    const v = template.data[i] - mean;
    centered[i] = v;
    energy += v * v;
    centeredSum += v;
  }
  return {
    mean,
    centered,
    centeredSum,
    energy,
    width: template.width,
    height: template.height,
    flat: energy < n * 0.01,
    raw: template,
  };
}

function scoreAt(image: GrayImage, tpl: PreparedTemplate, x: number, y: number, step: number): number {
  // Flat templates (solid-colour patches) have no reliable correlation shape;
  // compare average brightness instead so calibration still yields a score.
  if (tpl.flat) {
    let diff = 0;
    let count = 0;
    for (let ty = 0; ty < tpl.height; ty += step) {
      const rowOff = (y + ty) * image.width + x;
      for (let tx = 0; tx < tpl.width; tx += step) {
        diff += Math.abs(image.data[rowOff + tx] - tpl.raw.data[ty * tpl.width + tx]);
        count += 1;
      }
    }
    return count === 0 ? 0 : 1 - diff / (255 * count);
  }

  let sum = 0;
  let sumSq = 0;
  let cross = 0;
  let count = 0;
  for (let ty = 0; ty < tpl.height; ty += step) {
    const rowOff = (y + ty) * image.width + x;
    const tplOff = ty * tpl.width;
    for (let tx = 0; tx < tpl.width; tx += step) {
      const v = image.data[rowOff + tx];
      const c = tpl.centered[tplOff + tx];
      sum += v;
      sumSq += v * v;
      cross += v * c;
      count += 1;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  // Variance of the sampled window, matching the sampled template energy.
  const variance = sumSq - count * mean * mean;
  if (variance <= 0) return 0;
  const numerator = cross - mean * tpl.centeredSum;
  // `cross` already removed the template mean; the window mean contributes 0
  // because the centered template sums to ~0. Guard the rare rounding residue:
  const denom = Math.sqrt(variance * (tpl.energy * (count / (tpl.width * tpl.height))));
  if (denom <= 0) return 0;
  const score = numerator / denom;
  return Math.max(-1, Math.min(1, score));
}

/**
 * Slide `template` across `search` and return the best match above threshold.
 * The search image should already be cropped to a small region around the
 * expected probe position — this keeps the O(W·H·T) loop cheap at 3–5 FPS.
 */
export function matchTemplate(
  search: GrayImage,
  template: GrayImage,
  opts: MatchOptions = {},
): MatchResult | null {
  if (
    template.width <= 0 ||
    template.height <= 0 ||
    template.width > search.width ||
    template.height > search.height
  ) {
    return null;
  }
  const threshold = opts.threshold ?? 0.75;
  const step = Math.max(1, Math.floor(opts.step ?? 1));
  const tpl = prepare(template);

  let best: MatchResult | null = null;
  const maxX = search.width - template.width;
  const maxY = search.height - template.height;
  for (let y = 0; y <= maxY; y += 1) {
    for (let x = 0; x <= maxX; x += 1) {
      const score = scoreAt(search, tpl, x, y, step);
      if (!best || score > best.score) best = { score, x, y };
    }
  }
  if (!best || best.score < threshold) return null;
  return best;
}
