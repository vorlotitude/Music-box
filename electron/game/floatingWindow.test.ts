import { describe, it, expect } from "vitest";
import {
  boundsEqual,
  clampFloatingBounds,
  clampOpacity,
  defaultFloatingBounds,
  parseFloatingConfig,
} from "./floatingWindow";

describe("floatingWindow helpers", () => {
  it("defaults to always-on-top, non-focus-stealing, 94% opacity", () => {
    expect(parseFloatingConfig({})).toEqual({
      alwaysOnTop: true,
      noFocus: true,
      opacity: 0.94,
    });
    expect(parseFloatingConfig(undefined)).toEqual({
      alwaysOnTop: true,
      noFocus: true,
      opacity: 0.94,
    });
  });

  it("respects explicit boolean and clamped opacity settings", () => {
    expect(
      parseFloatingConfig({
        floatingAlwaysOnTop: false,
        floatingNoFocus: false,
        floatingOpacity: 0.2,
      }),
    ).toEqual({
      alwaysOnTop: false,
      noFocus: false,
      opacity: 0.35,
    });

    expect(clampOpacity(1.5)).toBe(1);
    expect(clampOpacity(0.72)).toBe(0.72);
    expect(clampOpacity(Number.NaN)).toBe(0.94);
  });

  it("pulls a 2560x1440 floating window back inside a 4:3 1280x960 screen", () => {
    const desktop = { x: 0, y: 0, width: 2560, height: 1440 };
    const initial = defaultFloatingBounds(desktop);
    expect(initial.x).toBe(2244);

    // CS2 switches display mode to 4:3 1280x960
    const cs2FourByThree = { x: 0, y: 0, width: 1280, height: 960 };
    const clamped = clampFloatingBounds(initial, cs2FourByThree);

    expect(clamped.x + clamped.width).toBeLessThanOrEqual(cs2FourByThree.width);
    expect(clamped.y + clamped.height).toBeLessThanOrEqual(cs2FourByThree.height);
    expect(clamped.x).toBe(1280 - 300 - 16);
    expect(clamped.y).toBe(56);
  });

  it("shrinks height gracefully on compact 4:3 resolutions like 800x600", () => {
    const small = { x: 0, y: 0, width: 800, height: 420 };
    const clamped = clampFloatingBounds({ x: 700, y: 500, width: 300, height: 460 }, small);

    expect(clamped.height).toBe(420 - 32);
    expect(clamped.x + clamped.width).toBeLessThanOrEqual(800);
    expect(clamped.y + clamped.height).toBeLessThanOrEqual(420);
  });

  it("leaves already-visible bounds unchanged", () => {
    const display = { x: 0, y: 0, width: 1920, height: 1080 };
    const b = { x: 100, y: 120, width: 300, height: 460 };
    expect(boundsEqual(clampFloatingBounds(b, display), b)).toBe(true);
  });
});
