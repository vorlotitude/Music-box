/**
 * Pure configuration and display-bounds helpers for the always-on-top floating
 * soundboard window.
 *
 * Designed specifically for gamers running 4:3 resolutions (e.g. CS2 at
 * 1280x960 or 1440x1080 on a 2560x1440 monitor): when Windows switches display
 * resolution, a floating window anchored near the right edge of the desktop
 * would otherwise end up completely off-screen.
 */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FloatingWindowConfig {
  /** Keep the floating soundboard pinned at the highest OS topmost tier. */
  alwaysOnTop: boolean;
  /** Open and receive clicks without stealing foreground focus from a game. */
  noFocus: boolean;
  /** Window opacity in [0.35, 1]. */
  opacity: number;
}

export const FLOATING_DEFAULTS = {
  width: 300,
  height: 460,
  minWidth: 240,
  minHeight: 240,
  margin: 16,
  topMargin: 56,
  opacity: 0.94,
} as const;

export function clampOpacity(value: unknown, fallback = FLOATING_DEFAULTS.opacity): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(1, Math.max(0.35, Math.round(n * 100) / 100));
}

export function parseFloatingConfig(settings: Record<string, unknown> | undefined | null): FloatingWindowConfig {
  const s = settings ?? {};
  return {
    alwaysOnTop: s.floatingAlwaysOnTop !== false,
    noFocus: s.floatingNoFocus !== false,
    opacity: clampOpacity(s.floatingOpacity, FLOATING_DEFAULTS.opacity),
  };
}

/**
 * Compute default top-right bounds inside the given display rectangle.
 */
export function defaultFloatingBounds(display: Rect): Rect {
  const maxW = Math.max(FLOATING_DEFAULTS.minWidth, display.width - FLOATING_DEFAULTS.margin * 2);
  const maxH = Math.max(FLOATING_DEFAULTS.minHeight, display.height - FLOATING_DEFAULTS.margin * 2);
  const width = Math.min(FLOATING_DEFAULTS.width, maxW);
  const height = Math.min(FLOATING_DEFAULTS.height, maxH);
  const x = Math.round(display.x + Math.max(FLOATING_DEFAULTS.margin, display.width - width - FLOATING_DEFAULTS.margin));
  const y = Math.round(
    display.y + Math.min(FLOATING_DEFAULTS.topMargin, Math.max(FLOATING_DEFAULTS.margin, display.height - height - FLOATING_DEFAULTS.margin)),
  );
  return { x, y, width: Math.round(width), height: Math.round(height) };
}

/**
 * Clamp a floating window's bounds so it always stays completely visible inside
 * `display` (even when a 4:3 fullscreen/borderless game shrinks the desktop
 * from 2560x1440 down to 1280x960 or 1024x768).
 */
export function clampFloatingBounds(bounds: Rect, display: Rect): Rect {
  const margin = FLOATING_DEFAULTS.margin;
  const availW = Math.max(180, display.width - margin * 2);
  const availH = Math.max(180, display.height - margin * 2);

  const width = Math.round(Math.min(Math.max(bounds.width, Math.min(FLOATING_DEFAULTS.minWidth, availW)), availW));
  const height = Math.round(Math.min(Math.max(bounds.height, Math.min(FLOATING_DEFAULTS.minHeight, availH)), availH));

  const minX = display.x + margin;
  const maxX = Math.max(minX, display.x + display.width - width - margin);
  const minY = display.y + margin;
  const maxY = Math.max(minY, display.y + display.height - height - margin);

  const x = Math.round(Math.min(maxX, Math.max(minX, bounds.x)));
  const y = Math.round(Math.min(maxY, Math.max(minY, bounds.y)));

  return { x, y, width, height };
}

export function boundsEqual(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}
