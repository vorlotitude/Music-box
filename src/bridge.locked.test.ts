// @vitest-environment jsdom
/**
 * The locked flag decides whether developer-only UI exists at all, so it is
 * worth pinning down: it must come from the preload bridge (set by the main
 * process for packaged builds) and from nowhere else — a browser/mock session
 * always counts as unlocked.
 */
import { describe, it, expect, afterEach, vi } from "vitest";

async function importBridge() {
  vi.resetModules();
  return import("./bridge");
}

describe("isLockedBuild", () => {
  afterEach(() => {
    delete (window as { gmb?: unknown }).gmb;
    vi.resetModules();
  });

  it("is true when the preload reports a packaged build", async () => {
    (window as { gmb?: unknown }).gmb = { locked: true };
    const { isLockedBuild } = await importBridge();
    expect(isLockedBuild).toBe(true);
  });

  it("is false when the preload reports an unlocked build", async () => {
    (window as { gmb?: unknown }).gmb = { locked: false };
    const { isLockedBuild } = await importBridge();
    expect(isLockedBuild).toBe(false);
  });

  it("is false in a plain browser where the bridge is absent", async () => {
    const { isLockedBuild } = await importBridge();
    expect(isLockedBuild).toBe(false);
  });
});
