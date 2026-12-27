import { describe, it, expect } from "vitest";
import {
  isOwnWindowName,
  isValorantWindowName,
  pickValorantWindow,
} from "./valorantWindow";

describe("valorantWindow", () => {
  it("matches both the global and Chinese client titles", () => {
    expect(isValorantWindowName("VALORANT")).toBe(true);
    expect(isValorantWindowName("无畏契约")).toBe(true);
    expect(isValorantWindowName("VALORANT  (64-bit, DX11)")).toBe(true);
    expect(isValorantWindowName("League of Legends")).toBe(false);
    expect(isValorantWindowName("")).toBe(false);
    expect(isValorantWindowName(undefined)).toBe(false);
  });

  it("never mistakes the companion app's own windows for the game", () => {
    expect(isOwnWindowName("Game Music Box")).toBe(true);
    expect(isOwnWindowName("Soundboard")).toBe(true);
    expect(pickValorantWindow([{ name: "Game Music Box" }, { name: "VALORANT" }])?.name).toBe(
      "VALORANT",
    );
    expect(pickValorantWindow([{ name: "" }, { name: "Desktop" }])).toBeUndefined();
  });
});
