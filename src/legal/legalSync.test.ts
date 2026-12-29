import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { CURRENT_LEGAL_VERSION } from "@core/legal/version";
import { legalNotesFor } from "@core/adapters/legalNotes";
import { DEFAULT_SETTINGS } from "../state/useApp";

const ROOT = path.resolve(__dirname, "../..");

describe("Legal & Compliance Sync Guard", () => {
  it("keeps CURRENT_LEGAL_VERSION synchronized across DISCLAIMER.md, PRIVACY.md, and build/installer-license.txt", () => {
    const disclaimer = fs.readFileSync(path.join(ROOT, "DISCLAIMER.md"), "utf8");
    const privacy = fs.readFileSync(path.join(ROOT, "PRIVACY.md"), "utf8");
    const installerBuf = fs.readFileSync(path.join(ROOT, "build/installer-license.txt"));
    const installer = installerBuf.toString("utf8");

    expect(disclaimer).toContain(CURRENT_LEGAL_VERSION);
    expect(privacy).toContain(CURRENT_LEGAL_VERSION);
    expect(installer).toContain(CURRENT_LEGAL_VERSION);
    // NSIS Unicode license viewer requires UTF-8 BOM for CJK rendering
    expect(installerBuf[0]).toBe(0xef);
    expect(installerBuf[1]).toBe(0xbb);
    expect(installerBuf[2]).toBe(0xbf);
  });

  it("keeps Hotkey Macros strictly opt-in (disabled by default)", () => {
    expect(DEFAULT_SETTINGS.macrosEnabled).toBe(false);
  });

  it("ships complete third-party OSS, WebGL glass, helper binary, and SIL OFL 1.1 font attributions", () => {
    const notices = fs.readFileSync(path.join(ROOT, "THIRD_PARTY_NOTICES.md"), "utf8");
    for (const required of [
      "bilalgursen/liquid-glass",
      "0kzh/glisse",
      "Glass-HQ/liquid-glass",
      "iyinchao/liquid-glass-studio",
      "Johannes Passing",
      "Python-2.0",
      "BlueOak-1.0.0",
      "https://blueoakcouncil.org/license/1.0.0",
      "SIL OPEN FONT LICENSE Version 1.1",
      "The Inter Project Authors",
      "The Sora Project Authors",
    ]) {
      expect(notices).toContain(required);
    }
  });

  it("maintains 100% EN/ZH key parity in src/i18n.ts", () => {
    const src = fs.readFileSync(path.join(ROOT, "src/i18n.ts"), "utf8");
    const enBlock = src.match(/const en: Dict = \{([\s\S]*?)\r?\n\};/)?.[1] ?? "";
    const zhBlock = src.match(/const zh: Dict = \{([\s\S]*?)\r?\n\};/)?.[1] ?? "";
    const keysOf = (block: string) =>
      [...block.matchAll(/^\s*"([^"]+)":/gm)].map((m) => m[1]);
    const enKeys = new Set(keysOf(enBlock));
    const zhKeys = new Set(keysOf(zhBlock));

    expect(enKeys.size).toBeGreaterThan(600);
    expect([...enKeys].filter((k) => !zhKeys.has(k))).toEqual([]);
    expect([...zhKeys].filter((k) => !enKeys.has(k))).toEqual([]);
  });

  it("provides localized Simplified Chinese game legal notes for PRC Civil Code Art. 496 clarity", () => {
    const cs2Zh = legalNotesFor("cs2", "zh");
    const valZh = legalNotesFor("valorant", "zh");
    const lolZh = legalNotesFor("lol", "zh");
    expect(cs2Zh.interfaceUsed).toContain("GSI");
    expect(cs2Zh.antiCheatConsiderations).toContain("用户自行承担");
    expect(valZh.antiCheatConsiderations).toContain("安全模式");
    expect(lolZh.interfaceUsed).toContain("LCU");
  });
});
