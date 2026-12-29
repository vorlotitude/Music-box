import { describe, it, expect } from "vitest";
import { buildCs2GsiConfig, CS2_CFG_FILENAME } from "./gsiConfig";

describe("buildCs2GsiConfig", () => {
  it("defaults to the 3001 loopback endpoint CS2 must post to", () => {
    const cfg = buildCs2GsiConfig();
    expect(cfg).toContain('"uri"  "http://127.0.0.1:3001"');
    expect(cfg).toContain('"Game Music Box"');
  });

  it("follows the configured GSI port so the file matches the running server", () => {
    expect(buildCs2GsiConfig({ port: 4123 })).toContain("http://127.0.0.1:4123");
  });

  it("falls back to 3001 for a non-port value instead of emitting garbage", () => {
    expect(buildCs2GsiConfig({ port: Number.NaN })).toContain("127.0.0.1:3001");
  });

  it("requests exactly the data blocks the adapters read", () => {
    const cfg = buildCs2GsiConfig();
    for (const block of [
      "provider",
      "map",
      "round",
      "player_id",
      "player_state",
      "player_weapons",
      "player_match_stats",
      "allplayers_id",
      "allplayers_state",
      "allplayers_weapons",
      "allplayers_match_stats",
    ]) {
      expect(cfg).toContain(`"${block}"`);
    }
    expect(cfg).not.toContain('"allplayers_position"');
  });

  it("quotes the shared secret safely (no VDF break-out)", () => {
    const cfg = buildCs2GsiConfig({ secret: 'a"b\\c' });
    expect(cfg).toContain('"token"              "a\\"b\\\\c"');
  });

  it("keeps an empty token when no secret is configured", () => {
    expect(buildCs2GsiConfig()).toContain('"token"              ""');
  });

  it("uses the filename CS2 requires", () => {
    expect(CS2_CFG_FILENAME).toBe("gamestate_integration_gmb.cfg");
    expect(CS2_CFG_FILENAME.startsWith("gamestate_integration_")).toBe(true);
  });
});
