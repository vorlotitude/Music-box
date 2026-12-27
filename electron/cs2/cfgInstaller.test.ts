import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  cs2CfgCandidates,
  findCs2CfgDir,
  installCs2Config,
  installCs2ConfigToDir,
} from "./cfgInstaller";
import { CS2_CFG_FILENAME } from "../../core/src/adapters/cs2/gsiConfig";

let tmp: string;

function makeDir(...segments: string[]): string {
  const dir = path.join(tmp, ...segments);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gmb-cs2-"));
});

afterEach(() => {
  delete process.env.GMB_CS2_CFG_DIR;
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("installCs2Config", () => {
  it("writes the cfg into an existing CS2 cfg folder", () => {
    const cfgDir = makeDir("Counter-Strike Global Offensive", "game", "csgo", "cfg");
    process.env.GMB_CS2_CFG_DIR = cfgDir;

    const res = installCs2Config({ port: 3001, secret: "" });

    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.cfgDir).toBe(cfgDir);
    expect(res.path).toBe(path.join(cfgDir, CS2_CFG_FILENAME));
    const written = fs.readFileSync(res.path, "utf8");
    expect(written).toContain("http://127.0.0.1:3001");
    expect(written).toContain('"Game Music Box"');
  });

  it("creates the cfg folder when CS2 is installed but cfg is missing", () => {
    const csgo = makeDir("Counter-Strike Global Offensive", "game", "csgo");
    const cfgDir = path.join(csgo, "cfg");
    process.env.GMB_CS2_CFG_DIR = cfgDir;

    const res = installCs2Config();

    expect(res.ok).toBe(true);
    expect(fs.existsSync(path.join(cfgDir, CS2_CFG_FILENAME))).toBe(true);
  });

  it("reports notFound with every probed directory when CS2 is absent", () => {
    const missing = path.join(tmp, "nowhere", "game", "csgo", "cfg");
    process.env.GMB_CS2_CFG_DIR = missing;

    const res = installCs2Config();

    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.reason).toBe("notFound");
    expect(res.searched).toEqual([missing]);
  });

  it("uses the override as the only candidate (no drive scan)", () => {
    const cfgDir = makeDir("cfg");
    process.env.GMB_CS2_CFG_DIR = cfgDir;
    expect(cs2CfgCandidates()).toEqual([cfgDir]);
    expect(findCs2CfgDir()).toBe(cfgDir);
  });

  it("overwrites a stale cfg left by an older port", () => {
    const cfgDir = makeDir("cfg");
    process.env.GMB_CS2_CFG_DIR = cfgDir;
    const target = path.join(cfgDir, CS2_CFG_FILENAME);
    fs.writeFileSync(target, "old", "utf8");

    const res = installCs2Config({ port: 3999 });

    expect(res.ok).toBe(true);
    expect(fs.readFileSync(target, "utf8")).toContain("http://127.0.0.1:3999");
  });

  it("installCs2ConfigToDir resolves Steam root, CS2 root, and direct cfg folder", () => {
    const steamRoot = makeDir("MySteam");
    const cs2Root = makeDir("MySteam", "steamapps", "common", "Counter-Strike Global Offensive");
    makeDir("MySteam", "steamapps", "common", "Counter-Strike Global Offensive", "game", "csgo");

    const r1 = installCs2ConfigToDir(steamRoot, { port: 3001 });
    expect(r1.ok).toBe(true);
    if (r1.ok) expect(r1.cfgDir).toBe(path.join(cs2Root, "game", "csgo", "cfg"));

    const r2 = installCs2ConfigToDir(cs2Root, { port: 3002 });
    expect(r2.ok).toBe(true);
    if (r2.ok) {
      expect(r2.cfgDir).toBe(path.join(cs2Root, "game", "csgo", "cfg"));
      expect(fs.readFileSync(r2.path, "utf8")).toContain("http://127.0.0.1:3002");
    }
  });
});
