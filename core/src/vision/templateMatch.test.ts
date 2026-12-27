import { describe, it, expect } from "vitest";
import { cropGray, matchTemplate, rgbaToGray, type GrayImage } from "./templateMatch";

function makeGray(width: number, height: number, fn: (x: number, y: number) => number): GrayImage {
  const data = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      data[y * width + x] = fn(x, y);
    }
  }
  return { width, height, data };
}

/** A deterministic, non-periodic high-variance pattern. */
const pattern = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h >>> 24) % 160) + 40;
};

describe("templateMatch", () => {
  it("converts RGBA to luminance", () => {
    const gray = rgbaToGray(new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]), 2, 1);
    expect(gray.width).toBe(2);
    expect(gray.data[0]).toBe(76); // red ≈ 76
    expect(gray.data[1]).toBe(150); // green ≈ 150
  });

  it("crops a region and rejects out-of-bounds rects", () => {
    const img = makeGray(10, 10, pattern);
    const crop = cropGray(img, 2, 3, 4, 5);
    expect(crop).not.toBeNull();
    expect(crop!.width).toBe(4);
    expect(crop!.data[0]).toBe(img.data[3 * 10 + 2]);
    expect(cropGray(img, 8, 8, 4, 4)).toBeNull();
  });

  it("finds an exact template at its source position", () => {
    const search = makeGray(40, 30, pattern);
    const template = cropGray(search, 11, 7, 9, 6)!;
    const match = matchTemplate(search, template);
    expect(match).not.toBeNull();
    expect(match!.x).toBe(11);
    expect(match!.y).toBe(7);
    expect(match!.score).toBeGreaterThan(0.999);
  });

  it("is robust to a uniform brightness shift", () => {
    const base = makeGray(32, 24, pattern);
    const shifted = makeGray(32, 24, (x, y) => pattern(x, y) + 35);
    const template = cropGray(base, 5, 4, 8, 8)!;
    const match = matchTemplate(shifted, template);
    expect(match).not.toBeNull();
    expect(match!.x).toBe(5);
    expect(match!.y).toBe(4);
    expect(match!.score).toBeGreaterThan(0.99);
  });

  it("rejects an inverted pattern below threshold", () => {
    const search = makeGray(24, 24, (x, y) => 255 - pattern(x, y));
    const template = cropGray(makeGray(24, 24, pattern), 0, 0, 8, 8)!;
    expect(matchTemplate(search, template, { threshold: 0.9 })).toBeNull();
  });

  it("returns null when the template is larger than the search area", () => {
    const search = makeGray(4, 4, pattern);
    const template = makeGray(5, 5, pattern);
    expect(matchTemplate(search, template)).toBeNull();
  });

  it("scores flat templates through brightness similarity", () => {
    const search = makeGray(10, 10, () => 100);
    const template = makeGray(3, 3, () => 100);
    const match = matchTemplate(search, template);
    expect(match).not.toBeNull();
    expect(match!.x).toBe(0);
    expect(match!.score).toBeCloseTo(1, 5);
  });
});
