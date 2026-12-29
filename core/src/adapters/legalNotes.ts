import type { GameId } from "../events/GameEvent";

/**
 * Per-game LEGAL / COMPATIBILITY NOTES (§20).
 *
 * Every game adapter must record how it reads game state and its posture toward
 * the game's EULA / ToS / anti-cheat. The app surfaces these notes in the UI
 * (localized in both English and Simplified Chinese so PRC Civil Code Art. 496
 * conspicuous notice applies clearly to Chinese users).
 *
 * Positions encoded here are factual technical disclosures, not an endorsement
 * by any game publisher or a guarantee against anti-cheat enforcement.
 */
export interface AdapterLegalNotes {
  interfaceUsed: string;
  injectionFree: boolean;
  memoryReading: boolean;
  termsChecked: boolean;
  antiCheatConsiderations: string;
  knownLimitations: string;
}

const UNKNOWN_EN: AdapterLegalNotes = {
  interfaceUsed: "No supported public status interface identified yet",
  injectionFree: true,
  memoryReading: false,
  termsChecked: false,
  antiCheatConsiderations:
    "No adapter implemented. A future adapter must use a public/exposed interface only — no injection, no memory reads, no client modification.",
  knownLimitations:
    "Event detection not yet implemented for this game.",
};

const UNKNOWN_ZH: AdapterLegalNotes = {
  interfaceUsed: "尚未接入公开状态接口",
  injectionFree: true,
  memoryReading: false,
  termsChecked: false,
  antiCheatConsiderations:
    "当前尚未实现该游戏的适配器。后续仅在存在公开或非侵入式状态方案时接入 —— 不注入、不读内存、不修改客户端。",
  knownLimitations:
    "暂未实现该游戏的实时事件检测。",
};

export const GAME_LEGAL_NOTES: Record<string, AdapterLegalNotes> = {
  cs2: {
    interfaceUsed: "Valve Game State Integration (official HTTP status push on 127.0.0.1)",
    injectionFree: true,
    memoryReading: false,
    termsChecked: false,
    antiCheatConsiderations:
      "GSI is a passive localhost HTTP push endpoint with no DLL injection and no memory reads. However, no third-party tool is endorsed by Valve or third-party platforms (FACEIT, 5E, Perfect World), and optional Hotkey Macros (SendInput/WH_KEYBOARD_LL) may violate competitive platform rules — disable Hotkey Macros in competitive play. All account risk rests solely with the user.",
    knownLimitations:
      "Requires user to add gamestate_integration_gmb.cfg to their CS2 cfg folder. Some events (e.g. exact kill victim) are not exposed by GSI. Exclusive fullscreen hides non-injected OS overlays.",
  },
  valorant: {
    ...UNKNOWN_EN,
    interfaceUsed:
      "Passive screen capture of the game's own HUD (Windows Graphics Capture) + local template matching — no game API, no process access",
    termsChecked: false,
    antiCheatConsiderations:
      "Read-only window capture only: no DLL injection, no memory reads, no driver install, no network capture, and no game-file modification. Safe Mode automatically disables global hotkeys, Hotkey Macros, and the floating overlay while VALORANT is detected (window-title polling every 5s). Riot Games / Vanguard / Tencent ACE provide no official endorsement or safety guarantee — test in the practice range first and assume all account risk.",
    knownLimitations:
      "Detection accuracy depends on the user's calibration (resolution / HUD scale). Neither Vanguard nor the Chinese ACE anti-cheat can be guaranteed compatible in every configuration — verify in the practice range first. Only events with a visible, user-calibrated HUD element can be detected; kills faster than the kill-feed refresh may merge.",
  },
  pubg: {
    ...UNKNOWN_EN,
    interfaceUsed: "PUBG APIs are server/post-match oriented — no live adapter implemented",
    knownLimitations: "No official in-match state stream; detection is not implemented.",
  },
  apex: {
    ...UNKNOWN_EN,
    interfaceUsed: "Respawn/EA expose no public in-match state stream — no live adapter implemented",
    knownLimitations: "No official in-match state interface; detection is not implemented.",
  },
  lol: {
    ...UNKNOWN_EN,
    interfaceUsed: "League Client local API (LCU on 127.0.0.1) — unofficial, community-documented interface",
    termsChecked: false,
    antiCheatConsiderations:
      "Read-only localhost HTTPS requests using the client's local lockfile; no DLL injection and no memory reading. LCU is NOT officially contracted or endorsed by Riot Games or Tencent, and Vanguard / ACE compatibility cannot be guaranteed. Disable optional Hotkey Macros during matches; all account risk rests solely with the user.",
    knownLimitations:
      "LCU is not an official support contract and can change or be restricted without notice; currently covers client-level game start/end states rather than sub-second in-match events.",
  },
};

export const GAME_LEGAL_NOTES_ZH: Record<string, AdapterLegalNotes> = {
  cs2: {
    interfaceUsed: "Valve 游戏状态集成（GSI，仅限本机 127.0.0.1 HTTP 被动推送）",
    injectionFree: true,
    memoryReading: false,
    termsChecked: false,
    antiCheatConsiderations:
      "GSI 为只读本机 HTTP 推送接口，无 DLL 注入且不读取游戏内存。但 Valve 及第三方竞技平台（FACEIT、5E、完美世界竞技平台等）均未对本软件作出背书或授权；若启用可选的「快捷键宏」（SendInput / WH_KEYBOARD_LL），可能违反竞技平台规则，请务必在竞技/排位赛中关闭快捷键宏。一切账号风险均由用户自行承担。",
    knownLimitations:
      "需要用户在 CS2 的 cfg 目录写入 gamestate_integration_gmb.cfg。部分细节事件（如精确击杀目标）GSI 不提供；Windows 独占全屏模式会隐藏所有非注入置顶浮窗。",
  },
  valorant: {
    ...UNKNOWN_ZH,
    interfaceUsed: "被动窗口捕获游戏可见 HUD（Windows 图形捕获）+ 本机内存模板匹配 —— 无游戏接口、不访问游戏进程",
    termsChecked: false,
    antiCheatConsiderations:
      "只读画面捕获：无 DLL 注入、不读游戏内存、不装驱动、不抓包、不改动游戏文件。检测到无畏契约窗口标题（每 5 秒轮询）时，安全模式会自动停用全局快捷键、快捷键宏与置顶浮窗。Riot Games / Vanguard / 腾讯 ACE 均未提供官方认可或安全保证 —— 请先在训练场或自定义房间验证，并自行承担全部账号风险。",
    knownLimitations:
      "识别精度依赖当前分辨率与 HUD 校准质量。任何配置下均无法保证 Vanguard 或国服 ACE 不触发误判或策略拦截。仅能识别用户已框选校准的可见 HUD 元素；短时间连续击杀可能合并。",
  },
  pubg: {
    ...UNKNOWN_ZH,
    interfaceUsed: "PUBG 官方 API 面向赛后统计 —— 尚未实现实时适配器",
    knownLimitations: "无官方局内实时状态流，当前未实现事件检测。",
  },
  apex: {
    ...UNKNOWN_ZH,
    interfaceUsed: "Respawn/EA 未提供公开局内状态流 —— 尚未实现实时适配器",
    knownLimitations: "无官方局内状态接口，当前未实现实时事件检测。",
  },
  lol: {
    ...UNKNOWN_ZH,
    interfaceUsed: "英雄联盟客户端本机 API（LCU，127.0.0.1）—— 社区记录的非官方本地接口",
    termsChecked: false,
    antiCheatConsiderations:
      "仅通过本机 lockfile 向 127.0.0.1 发起只读 HTTPS 请求，无 DLL 注入且不读游戏内存。LCU 并非 Riot Games 或腾讯的官方授权协议接口，无法保证与 Vanguard / ACE 的长期兼容性。对局中请关闭可选快捷键宏，一切账号风险由用户自行承担。",
    knownLimitations:
      "LCU 非官方支持契约，游戏方可能随时变更或限制访问；目前仅覆盖客户端级开局/结算事件，不含秒级局内事件。",
  },
};

export function legalNotesFor(gameId: GameId | string, lang: "en" | "zh" = "en"): AdapterLegalNotes {
  if (lang === "zh") {
    return GAME_LEGAL_NOTES_ZH[gameId] ?? UNKNOWN_ZH;
  }
  return GAME_LEGAL_NOTES[gameId] ?? UNKNOWN_EN;
}
