import { CURRENT_LEGAL_VERSION } from "@core/legal/version";
import type { LangCode } from "../i18n";

export { CURRENT_LEGAL_VERSION };

export type LegalTabId = "disclaimer" | "privacy" | "licenses";

export interface LegalSection {
  heading: string;
  highlight?: boolean;
  paragraphs: string[];
}

export interface LegalDocument {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

const ZH_DOCS: Record<LegalTabId, LegalDocument> = {
  disclaimer: {
    title: "法律声明、免责声明与使用条款",
    updated: CURRENT_LEGAL_VERSION,
    intro:
      "在安装、运行或使用 Game Music Box（游戏音乐盒）前，请您审慎阅读全部条款，特别是以高亮警示标注的风险披露、免责与责任限制条款。在您勾选同意前，后台监控、快捷键宏、悬浮窗与外部更新检查均不会启动。",
    sections: [
      {
        heading: "一、免费开源性质与“按现状”提供（AS IS）",
        highlight: true,
        paragraphs: [
          "Game Music Box 为独立开发者维护的免费、开源桌面工具（MIT License），不收取任何费用，与用户之间不构成有偿技术服务或商业运维合同。",
          "本软件按“现状”（AS IS）及“现有”（AS AVAILABLE）状态提供，不附带任何明示或默示担保（含适销性、特定用途适用性、稳定性、兼容性、无缺陷或不侵权担保）。作者不承诺持续维护、技术支持或适配游戏/系统未来版本，并有权随时修改、暂停或停止更新服务。",
        ],
      },
      {
        heading: "二、独立项目、商标边界与衍生分发声明",
        paragraphs: [
          "本软件为独立开源项目，与 Valve（Steam / CS2 / VAC）、Riot Games（VALORANT / League of Legends / Vanguard / LCU）、腾讯（无畏契约/英雄联盟国服 / ACE）、完美世界竞技平台、5E、FACEIT、ESEA、KRAFTON、EA/Respawn、Microsoft 及 VB-Audio 均无官方关联、赞助、授权或背书关系。",
          "商标边界：MIT 许可仅授予源代码著作权，不授予“Game Music Box / 游戏音乐盒”名称或图标商标权。任何第三方二次修改或分发版本必须更换名称与图标，并修改或移除官方更新源地址（electron-builder.config.js），不得冒充官方发行版。",
        ],
      },
      {
        heading: "三、技术机制披露、反作弊与账号风险特别警示（重点提示）",
        highlight: true,
        paragraphs: [
          "1. CS2：通过 Valve 公开的 Game State Integration（GSI）在 127.0.0.1 被动接收 HTTP 推送，配合系统进程名检测（powershell.exe -ExecutionPolicy Bypass 执行 Get-Process），并仅在用户主动点击时向 CS2 cfg 目录写入纯文本配置文件（不修改游戏二进制文件，不读写游戏内存）。",
          "2. 英雄联盟（LoL）：读取客户端本地 lockfile 并向 127.0.0.1 的 LCU 本地 HTTPS 接口发起只读查询。LCU 属于社区记录的非官方本地接口，游戏方可能随时变更或限制。",
          "3. 无畏契约（VALORANT）：仅在用户主动选择窗口并校准后，通过 Windows 图形捕获进行只读帧采样与内存模板匹配；每 5 秒轮询窗口标题触发安全模式，自动停用置顶浮窗、全局快捷键及快捷键宏（提示：5 秒轮询存在检测窗口期，启动无畏契约前请手动保持宏关闭）。",
          "4. 快捷键宏（默认关闭，高风险可选功能）：仅在用户主动开启并配置启用宏后（无畏契约安全模式除外），生成临时脚本（%TEMP%\\gmb-macro-worker-<pid>.ps1）并启动后台 PowerShell（-ExecutionPolicy Bypass）+ Win32 辅助进程，调用 WH_KEYBOARD_LL 全局低级键盘钩子、SendInput 按键模拟、粘贴模式临时纯文本剪贴板备份还原（非纯文本内容如图片/文件可能丢失），以及仅用于 UIPI 权限检测的 OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION) 令牌查询（不读写任何目标进程内存）；意外退出时会尝试自动重启。",
          "5. 零保证与账号风险自担：作者绝不保证任何游戏厂商、反作弊系统或竞技平台（VAC、FACEIT、5E、完美世界竞技平台、Vanguard、ACE、BattlEye、EAC 等）允许本软件或其中任何功能。竞技/排位及第三方平台通常禁止一切按键宏或模拟输入软件，强烈建议保持快捷键宏关闭并先在训练场/自定义模式测试。任何封号、踢出、冷却、信任分下降、硬件码封禁或虚拟饰品损失均由用户 100% 自行承担。",
        ],
      },
      {
        heading: "四、用户自定义内容、版权、第三方配置与直播/语音责任",
        highlight: true,
        paragraphs: [
          "本软件为技术中立的本地工具，不预置、不托管、不抓取、不下载也不分发任何受版权保护的第三方音频或视频。",
          "直接导入的音频仅保存本地路径与元数据；主动使用「从视频导入」时，仅在用户本机解码并将提取的 PCM .wav 文件保存在本机 %APPDATA%\\game-music-box\\audio\\ 目录仅供离线播放。导出的 .gmb.json 仅含规则元数据，不含音频文件；对于从第三方获取的 .gmb.json 配置文件，作者不提供审查、监控或担保。",
          "用户须自行保证对其导入、提取、播放、经虚拟麦克风传输或在直播/录屏（Bilibili、抖音、斗鱼、虎牙、Twitch、YouTube 等）中使用的全部音视频及图片享有合法授权或依法合理使用。因用户内容引发的一切版权投诉、DMCA 通知、直播间静音/封禁或第三方索赔由用户独自承担全部法律与经济责任。",
        ],
      },
      {
        heading: "五、虚拟麦克风、第三方驱动与社区行为规范",
        paragraphs: [
          "虚拟麦克风路由需要用户自行从独立第三方（如 VB-Audio Software 的 VB-CABLE）获取并安装驱动。本软件不捆绑、不分发也不担保任何第三方驱动的稳定性、兼容性及授权合规性。",
          "严禁使用本软件（含悬浮音板、虚拟麦克风及快捷发言宏）实施刷屏、恶意高分贝干扰、骚扰、辱骂、仇恨言论、欺诈或任何违反游戏规则与法律法规的行为。",
        ],
      },
      {
        heading: "六、听力安全、未签名程序与唯一官方下载渠道",
        highlight: true,
        paragraphs: [
          "听力安全警示：用户导入的音频可能包含高响度/爆音片段，扬声器与虚拟麦克风配置不当也可能引发声学回授（啸叫）。佩戴耳机前请务必先从低音量测试并核对音频路由，避免听觉不适或损害。",
          "未签名与权限提示：发行包当前未购买商业代码签名证书，Windows SmartScreen 或杀毒软件可能弹出提示或误报本地 PowerShell 进程检测及宏辅助进程。请勿在日常使用中随意以管理员身份运行本软件；如您自行提权，须自行承担相应系统与反作弊风险。",
          "官方渠道：请仅从官方 GitHub Releases（https://github.com/vorlotitude/Music-box/releases）下载并核对 latest.yml 中的 SHA-512 校验和（注：同源校验防文件损坏，不替代商业代码签名）。非官方渠道或第三方二次打包篡改版本造成的任何损失，作者概不负责。",
        ],
      },
      {
        heading: "七、禁止行为、合法竞争与属地合规",
        paragraphs: [
          "本软件恪守合法正当竞争原则，不劫持流量、不屏蔽或篡改第三方软件界面、不植入广告，不实施《反不正当竞争法》第十二条禁止的妨碍破坏行为。",
          "严禁将本软件用于任何作弊、自动瞄准/压枪/身法脚本、规避反作弊、逆向或侵入计算机信息系统、删除开源版权声明、冒充官方进行二次打包或商业倒卖及任何违法用途。用户须自行确认在所在国家/地区使用本软件的合法性。",
        ],
      },
      {
        heading: "八、责任限制、强制性法律保留与责任边界",
        highlight: true,
        paragraphs: [
          "在适用法律允许的最大范围内，作者及贡献者不对任何直接、间接、附带、特殊、惩罚性或后果性损失承担赔偿责任，包括但不限于游戏封号、虚拟饰品损失、直播或商业收益损失、数据丢失、系统崩溃、软件冲突或硬件故障。",
          "强制性法律保留：本声明不排除或限制依据《中华人民共和国民法典》第五百零六条等强制性法律不得免除之责任（例如因故意或重大过失造成的财产损失或依法不可免除的人身损害责任）。鉴于本软件完全免费开源提供，在法律允许的最大范围内，作者累计赔偿责任上限为人民币 0 元。",
          "责任边界、不可抗力与无代理：在适用法律允许范围内，因用户故意或过失违约/违法直接导致作者遭受依法认定的第三方索赔或合理必要费用的，用户应依法承担相应责任。作者不对不可抗力、GitHub 或游戏/系统变更导致的失效担责，不负本地使用监控义务，双方无代理或合伙关系。",
        ],
      },
      {
        heading: "九、未成年人、权利通知、语言效力与争议解决",
        paragraphs: [
          "未成年人：未满 18 周岁用户须在法定监护人知情、同意与指导下使用本软件，并遵守防沉迷规范。服务端不收集未成年人信息，本地文件与权限请监护人妥善协助管理。",
          "权利通知（避风港）：如权利人认为官方仓库内任何文件涉嫌侵权，请通过 GitHub Issues（https://github.com/vorlotitude/Music-box/issues）提交具体路径与善意声明；请勿在公开 Issue 直接张贴身份证号或私密文书（如需核验可注明私下提交）。核实后将及时处理。",
          "条款更新、可分割性、语言效力与管辖：作者有权随版本更新本声明；任何条款无效不影响其余条款效力。本条款适用中华人民共和国法律（不剥夺用户常居地强制性法定保护），协商不成提交开发者所在地有管辖权的人民法院处理（法律另有强制性规定的除外）。中国大陆法域内中英文歧义以简体中文为准；开源代码授权以根目录 MIT LICENSE 英文原文为准。",
        ],
      },
    ],
  },
  privacy: {
    title: "隐私与本地数据声明",
    updated: CURRENT_LEGAL_VERSION,
    intro:
      "Game Music Box 坚持本地优先（Local-First）：无账号系统、无云端业务服务器、无遥测/埋点统计、无广告 SDK，绝不出售或共享用户数据。在您同意条款前不启动任何监控或外网更新检查。",
    sections: [
      {
        heading: "一、本机持久化存储与系统项清单",
        paragraphs: [
          "• %APPDATA%\\game-music-box\\game-music-box.json：保存应用设置、音频本地路径与元数据、音乐盒、规则、宏配置及法律条款确认版本与时间。",
          "• %APPDATA%\\game-music-box\\audio\\*.wav：仅当用户主动使用「从视频导入」时，在本地解码提取并保存的 WAV 音频文件，绝不上传。",
          "• %APPDATA%\\game-music-box\\logs\\gmb-YYYY-MM-DD.log：按日保存的本地诊断日志（单日上限 5 MB）。注意：日志可能包含本地路径与 Windows 用户名，公开反馈问题前请自行脱敏。",
          "• 本地 localStorage：保存用户在无畏契约校准页框选的 HUD 探针矩形坐标与裁剪模板缩略图。",
          "• %LOCALAPPDATA%\\game-music-box-updater\\：仅在点击「下载更新」后保存更新缓存与安装程序；%TEMP%\\gmb-macro-worker-<pid>.ps1 仅在开启宏时生成并自动清理。",
          "• 可选 CS2 cfg 文件（查询 HKCU\\Software\\Valve\\Steam\\SteamPath、常见盘符及 libraryfolders.vdf 后仅在用户点击时写入）与可选开机自启项（开启后写入 HKCU\\...\\Run 或 Startup .lnk）。",
        ],
      },
      {
        heading: "二、仅在内存瞬时处理（不落盘、不上传）",
        paragraphs: [
          "• CS2 GSI 推送（127.0.0.1）、英雄联盟 LCU 本地查询（127.0.0.1）、无畏契约窗口捕获画面帧（比对后立即丢弃，不录屏不存图）。",
          "• 系统进程名（powershell.exe -ExecutionPolicy Bypass 运行 Get-Process）与窗口标题（检测 CS2 与无畏契约安全模式）。",
          "• 音频设备权限：为枚举虚拟声卡输出标签（VB-CABLE），切换设备时会短时调用 getUserMedia({ audio: true }) 并立即停止音轨，绝不录音或上传（当前版本语音闪避实时电平采样为占位未激活状态）。",
          "• 剪贴板粘贴模式宏：仅备份并尽力还原纯文本内容，非纯文本剪贴板数据（图片/文件等）可能被覆盖丢失。",
          "• 内置「AI 生成音乐盒」：100% 本地确定性关键词规则匹配，不调用外部大模型 API，零数据外发。",
        ],
      },
      {
        heading: "三、唯一外部网络请求如实披露",
        highlight: true,
        paragraphs: [
          "1. 渲染进程外网拦截：打包版本强制拦截渲染进程发出的所有 http://*、https://*、ws://* 与 wss://* 外部请求。",
          "2. 自动更新检查（唯一外网连接）：仅在打包安装版且您已同意条款后，启动约 4 秒（及您点击「检查更新」时）向官方 GitHub Releases（https://github.com/vorlotitude/Music-box/releases/latest/download/latest.yml）发起一次轻量只读 HTTPS GET 请求核对版本。",
          "3. 该请求不携带用户数据、设备 ID 或日志；GitHub/CDN 依据标准网络协议接收您的 IP 地址与标准 HTTP 请求头（含 electron-updater 的 User-Agent）并受 GitHub 隐私声明约束。绝不未经点击自动下载或安装更新。",
        ],
      },
      {
        heading: "四、数据删除方式",
        paragraphs: [
          "为避免覆盖升级丢失配置，卸载程序默认保留用户数据目录。如需彻底清除所有本地数据、日志与更新缓存，请在卸载后手动删除 %APPDATA%\\game-music-box\\ 与 %LOCALAPPDATA%\\game-music-box-updater\\，并按需删除 CS2 cfg 目录中的 gamestate_integration_gmb.cfg。",
        ],
      },
    ],
  },
  licenses: {
    title: "开源许可证与第三方组件声明",
    updated: CURRENT_LEGAL_VERSION,
    intro:
      "Game Music Box 本体遵循 MIT 许可证，并完整履行所有内置开源组件、WebGL 渲染模块、字体与辅助工具的许可义务（完整许可原文见安装目录 resources/legal/THIRD_PARTY_NOTICES.md 与 LICENSE）。",
    sections: [
      {
        heading: "Game Music Box — MIT License",
        paragraphs: [
          "Copyright (c) 2026 vorlotitude. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.",
          "THE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY.",
        ],
      },
      {
        heading: "内置 WebGL 玻璃组件归属 (MIT)",
        paragraphs: [
          "src/components/liquid-glass/ 引用或改编自以下 MIT 开源项目：bilalgursen/liquid-glass、0kzh/glisse、Glass-HQ/liquid-glass、iyinchao/liquid-glass-studio（完整版权与 MIT 原文见 resources/legal/THIRD_PARTY_NOTICES.md）。",
        ],
      },
      {
        heading: "运行时平台、依赖与辅助程序",
        paragraphs: [
          "• Electron (MIT) · Node.js (MIT) · Chromium (BSD-3-Clause 及其他开源许可，完整清单见安装目录 LICENSES.chromium.html)。",
          "• Elevate (resources/elevate.exe) — Copyright (c) 2007 Johannes Passing (MIT License，随 electron-builder 分发用于更新 UAC 提权)。",
          "• MIT 依赖：React / React DOM / React Router / styled-components / Howler / Zustand / uuid / dayjs / @dnd-kit/* / electron-updater / builder-util-runtime / fs-extra / js-yaml / lazy-val / lodash.* / tiny-typed-emitter / debug / jsonfile / ms / universalify 及 Vite 打包传递依赖。",
          "• ISC 依赖：lucide-react、semver、graceful-fs、at-least-node。",
          "• Python-2.0 依赖：argparse (Python Software Foundation License v2)。",
          "• BlueOak-1.0.0 依赖：sax (Blue Oak Model License 1.0.0 — 原文见 THIRD_PARTY_NOTICES.md 或 https://blueoakcouncil.org/license/1.0.0)。",
        ],
      },
      {
        heading: "内置字体 — SIL Open Font License 1.1 (Inter & Sora)",
        paragraphs: [
          "• Inter — Copyright 2020 The Inter Project Authors (Reserved Font Name: Inter).",
          "• Sora — Copyright 2020 The Sora Project Authors (Reserved Font Name: Sora).",
          "Both font families are bundled under the SIL Open Font License, Version 1.1 (26 February 2007). Full verbatim OFL 1.1 text is shipped in resources/legal/THIRD_PARTY_NOTICES.md. THE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND.",
        ],
      },
      {
        heading: "内置 UI 占位封面与外部驱动说明",
        paragraphs: [
          "内置 6 张抽象/图形占位封面仅作 UI 视觉装饰，不含第三方游戏截图或商业专辑封面。本软件不捆绑 VB-Audio CABLE、Steam 或任何游戏客户端。",
        ],
      },
    ],
  },
};

const EN_DOCS: Record<LegalTabId, LegalDocument> = {
  disclaimer: {
    title: "Legal Notice, Disclaimer & Terms of Use",
    updated: CURRENT_LEGAL_VERSION,
    intro:
      "Before installing, running, or using Game Music Box, carefully read all terms below—especially the highlighted risk disclosures, warranty disclaimers, and limitations of liability. No background monitors, hotkeys, macros, or update checks run until you explicitly accept.",
    sections: [
      {
        heading: "1. Free Open-Source Software & 'AS IS' Basis",
        highlight: true,
        paragraphs: [
          "Game Music Box is a free, open-source desktop utility maintained by an independent developer under the MIT License. No commercial service contract, SLA, or paid support obligation exists.",
          "THE SOFTWARE IS PROVIDED \"AS IS\" AND \"AS AVAILABLE\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, COMPATIBILITY, UNINTERRUPTED OPERATION, OR NON-INFRINGEMENT. The author may modify, suspend, or discontinue updates at any time without notice.",
        ],
      },
      {
        heading: "2. Independent Project, Trademarks & Fork Boundary",
        paragraphs: [
          "This project is completely independent and is NOT affiliated with, endorsed by, sponsored by, or authorized by Valve (Steam / CS2 / VAC), Riot Games (VALORANT / League of Legends / Vanguard / LCU), Tencent (CN clients / ACE), Perfect World, 5E, FACEIT, ESEA, KRAFTON, EA/Respawn, Microsoft, or VB-Audio. All trademarks belong to their respective owners.",
          "TRADEMARK BOUNDARY: The MIT License grants source-code copyright ONLY—not trademark rights to 'Game Music Box' or its icon. Any fork or modified build MUST rename the app, replace official branding, and change or remove the official GitHub update feed URL (electron-builder.config.js).",
        ],
      },
      {
        heading: "3. Technical Disclosures, Anti-Cheat & Account Risk (CRITICAL)",
        highlight: true,
        paragraphs: [
          "1. CS2: Passive localhost HTTP/JSON listener (127.0.0.1) via Valve GSI, OS process-name check (powershell.exe -ExecutionPolicy Bypass running Get-Process), and optional user-initiated write of plaintext gamestate_integration_gmb.cfg (no binary modification, no DLL injection, no memory reads).",
          "2. League of Legends: Reads local ephemeral lockfile and makes read-only localhost HTTPS requests to LCU (127.0.0.1)—an unofficial, community-documented interface that Riot may change or restrict at any time.",
          "3. VALORANT: Optional user-selected passive window capture (Windows Graphics Capture) with local in-memory template matching. Window-title polling (~5s interval) enables Safe Mode to disable overlays, global shortcuts, and Hotkey Macros while VALORANT is detected (note: up to ~5s detection window—keep macros manually OFF before launching VALORANT).",
          "4. Hotkey Macros (OFF BY DEFAULT — HIGH-RISK OPT-IN): Only after terms acceptance and explicit opt-in with active macros (outside VALORANT Safe Mode), writes %TEMP%\\gmb-macro-worker-<pid>.ps1 and spawns a hidden PowerShell (-ExecutionPolicy Bypass) + Win32 helper calling SetWindowsHookEx(WH_KEYBOARD_LL), SendInput (scancode/Unicode), temporary plain-text clipboard backup/restore in Paste mode (WARNING: non-text clipboard items such as images or files may be overwritten and lost), and OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION) / token check strictly for UIPI detection (never reads/writes game memory). Auto-respawns if unexpectedly killed while armed.",
          "5. NO ANTI-CHEAT GUARANTEE: The author makes NO guarantee that any game publisher, anti-cheat, or competitive platform (VAC, FACEIT, 5E, Perfect World, Vanguard, ACE, BattlEye, EAC) permits this app or any feature. Competitive platforms commonly prohibit ALL macros/input-emulation tools—keep Hotkey Macros OFF in competitive/ranked play and test in offline/practice modes first. Any warning, cooldown, trust-factor drop, temporary/permanent/HWID ban, or virtual-item loss is borne 100% by the user.",
        ],
      },
      {
        heading: "4. User Content, Copyright, Third-Party Configs & Streaming/Voice Liability",
        highlight: true,
        paragraphs: [
          "Game Music Box is a neutral local tool that bundles, hosts, crawls, downloads, and distributes ZERO third-party copyrighted music or video.",
          "Direct audio imports store local paths/metadata only. Using 'From Video' decodes your local video strictly on-device and saves a local PCM .wav copy under %APPDATA%\\game-music-box\\audio\\ for offline playback only—never uploaded. Exported .gmb.json files contain rules/metadata only; the author does not review, monitor, or warrant third-party .gmb.json configs.",
          "You bear 100% sole legal responsibility for owning or licensing all audio, video, cover images, and text you import, extract, play, route through a virtual mic, or broadcast in livestreams/recordings (Twitch, YouTube, Bilibili, Douyin, etc.).",
        ],
      },
      {
        heading: "5. Virtual Microphone, Third-Party Drivers & Conduct",
        paragraphs: [
          "Virtual-mic output requires an independent third-party Windows loopback driver (e.g. VB-Audio CABLE) obtained and licensed separately by you. The author neither bundles nor warrants third-party drivers.",
          "Do not use soundboards, virtual microphones, or chat macros for audio spam, harassment, hate speech, impersonation, or unlawful conduct.",
        ],
      },
      {
        heading: "6. Hearing Safety, Unsigned Builds & Official Downloads",
        highlight: true,
        paragraphs: [
          "HEARING SAFETY: User audio clips may contain sudden loud peaks, and misconfigured speaker/virtual-mic routing can cause acoustic feedback loops. Always test at low volume before wearing headphones.",
          "UNSIGNED BUILDS & ELEVATION: Releases are currently unsigned (no commercial Authenticode certificate); SmartScreen or antivirus/EDR may warn about the installer or local powershell.exe -ExecutionPolicy Bypass helpers. Do not run the main app as Administrator unnecessarily; elevating permissions is solely at your own risk.",
          "OFFICIAL CHANNELS ONLY: Download exclusively from https://github.com/vorlotitude/Music-box/releases and verify SHA-512 hashes in latest.yml (same-origin hashing guards against corruption and does not replace Authenticode code signing). The author bears zero liability for modified or unofficial third-party repacks.",
        ],
      },
      {
        heading: "7. Prohibited Uses & Regional Compliance",
        paragraphs: [
          "The Software respects lawful competition and does not hijack, block, or inject ads into third-party software. Strictly prohibited: cheating, recoil/aim/movement automation, anti-cheat evasion, unauthorized access/interference with game clients or systems, removing license/copyright notices, unofficial commercial resale/repackaging, or any unlawful purpose. You are solely responsible for verifying compliance with local laws in your jurisdiction.",
        ],
      },
      {
        heading: "8. Limitation of Liability, Mandatory Law Carve-Out & Force Majeure",
        highlight: true,
        paragraphs: [
          "TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, THE AUTHOR AND CONTRIBUTORS SHALL NOT BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, PUNITIVE, OR CONSEQUENTIAL DAMAGES (INCLUDING ACCOUNT BANS, VIRTUAL ITEM LOSS, LOST REVENUE, DATA LOSS, OR SYSTEM CONFLICTS).",
          "MANDATORY LAW CARVE-OUT: Nothing herein excludes liability that cannot lawfully be excluded under mandatory statutes (such as intentional misconduct, gross negligence, or non-waivable statutory personal-injury liability, including PRC Civil Code Art. 506). Where permitted by law for free open-source software, aggregate liability shall not exceed USD 0 / RMB 0.",
          "RESPONSIBILITY, FORCE MAJEURE & NO AGENCY: To the extent permitted by law, you bear responsibility for legally adjudicated third-party claims or reasonable necessary costs directly resulting from your intentional or negligent breach of these terms, game/platform rules, copyright, or law. The author is not liable for force majeure, GitHub outages, or OS/game changes, has no duty to monitor local usage, and has no agency/partnership relationship with users.",
        ],
      },
      {
        heading: "9. Minors, Rights Notices, Updates, Language & Governing Law",
        paragraphs: [
          "Minors under 18 (or legal majority) may use this software only with parent/guardian knowledge, guidance, and consent. No minor data is collected server-side.",
          "Rights / Takedown Notices: Submit repository path & good-faith ownership notice via https://github.com/vorlotitude/Music-box/issues. Do NOT post personal IDs, phone numbers, or confidential legal documents publicly in GitHub Issues (request a private verification channel if needed).",
          "Updates, Severability, Language & Forum: The author may update these terms with new versions; if any clause is unenforceable, the remainder stays valid. Governed by PRC law (without depriving users of non-waivable mandatory local consumer rights); unresolved disputes go to a competent court at the developer's domicile unless mandatory law requires otherwise. In mainland China, the Simplified Chinese text prevails; the English MIT LICENSE governs source-code licensing.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy & Local-Data Notice",
    updated: CURRENT_LEGAL_VERSION,
    intro:
      "Game Music Box is local-first: no user accounts, no developer cloud servers, no analytics/telemetry, no ad SDKs, and no sale or sharing of personal data. No background monitors or update checks run before you accept legal terms.",
    sections: [
      {
        heading: "1. Local Persistent Storage & Optional OS Entries",
        paragraphs: [
          "• %APPDATA%\\game-music-box\\game-music-box.json: settings, audio file paths/metadata, music boxes, rules, macros, and legal consent version/timestamp.",
          "• %APPDATA%\\game-music-box\\audio\\*.wav: local PCM WAV files extracted on-device when you use 'From Video' (never uploaded).",
          "• %APPDATA%\\game-music-box\\logs\\gmb-YYYY-MM-DD.log: local diagnostic logs (capped at 5 MB/day). Warning: logs may include local file paths and your Windows username—redact before sharing publicly on GitHub Issues.",
          "• Local localStorage: user-calibrated VALORANT HUD probe coordinates and cropped template thumbnails.",
          "• %LOCALAPPDATA%\\game-music-box-updater\\ (update downloads only when clicked) and %TEMP%\\gmb-macro-worker-<pid>.ps1 (temp script only when macros are enabled; cleaned up on exit/restart).",
          "• Optional CS2 gamestate_integration_gmb.cfg (written only on your click after checking HKCU\\Software\\Valve\\Steam\\SteamPath, common Steam roots, and libraryfolders.vdf) and optional startup entry (HKCU\\...\\Run or Startup .lnk) when Start with Windows is enabled.",
        ],
      },
      {
        heading: "2. Ephemeral In-Memory Processing (Never Saved, Never Uploaded)",
        paragraphs: [
          "CS2 GSI payloads (127.0.0.1), LoL LCU loopback queries (127.0.0.1), VALORANT captured video frames (discarded immediately), OS process names (powershell.exe -ExecutionPolicy Bypass running Get-Process) / window titles, brief getUserMedia({ audio: true }) solely to unlock enumerateDevices() labels for VB-CABLE routing (immediately stopped; never records audio; live ducking mic-metering is currently a placeholder stub), and temporary plain-text clipboard backup/restore during Paste-mode macros (non-text clipboard data such as images/files may be lost).",
          "Built-in 'AI Generate' runs 100% locally via deterministic keyword rules with zero external API calls.",
        ],
      },
      {
        heading: "3. Complete Network Activity Disclosure",
        highlight: true,
        paragraphs: [
          "1. Renderer lockdown: Packaged builds block all outbound http://*, https://*, ws://*, and wss://* requests from the renderer process.",
          "2. Update check (the ONLY outbound request): Only after terms acceptance in packaged builds, the main process performs one lightweight read-only HTTPS GET request ~4 seconds after launch (and when you click Check for updates) to https://github.com/vorlotitude/Music-box/releases/latest/download/latest.yml.",
          "3. No personal data, telemetry, or device IDs are uploaded by the app. Standard connection metadata (IP address and HTTP headers including electron-updater User-Agent) is processed by GitHub/CDN under GitHub's Privacy Statement. Updates are NEVER downloaded or installed without your explicit click.",
        ],
      },
      {
        heading: "4. Deleting Your Data",
        paragraphs: [
          "Uninstalling preserves userData so upgrades do not wipe your settings. To erase all local data, logs, and update cache completely, delete %APPDATA%\\game-music-box\\ and %LOCALAPPDATA%\\game-music-box-updater\\ manually (and remove gamestate_integration_gmb.cfg from CS2 if installed).",
        ],
      },
    ],
  },
  licenses: {
    title: "Open-Source & Third-Party Notices",
    updated: CURRENT_LEGAL_VERSION,
    intro:
      "Game Music Box is licensed under the MIT License and complies with all bundled open-source components, WebGL modules, fonts, and helper binaries (full verbatim texts installed under resources/legal/THIRD_PARTY_NOTICES.md and LICENSE).",
    sections: [
      {
        heading: "Game Music Box — MIT License",
        paragraphs: [
          "Copyright (c) 2026 vorlotitude. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the \"Software\"), to deal in the Software without restriction, subject to retaining the copyright notice and permission notice in all copies or substantial portions of the Software.",
          "THE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY.",
        ],
      },
      {
        heading: "Incorporated WebGL Glass Modules (MIT)",
        paragraphs: [
          "src/components/liquid-glass/ incorporates or adapts MIT-licensed code from bilalgursen/liquid-glass, 0kzh/glisse, Glass-HQ/liquid-glass, and iyinchao/liquid-glass-studio (full notices in resources/legal/THIRD_PARTY_NOTICES.md).",
        ],
      },
      {
        heading: "Platform, Runtime Dependencies & Helper Binary",
        paragraphs: [
          "• Electron (MIT) · Node.js (MIT) · Chromium (BSD-3-Clause & various open-source licenses; see LICENSES.chromium.html in install folder).",
          "• Elevate (resources/elevate.exe) — Copyright (c) 2007 Johannes Passing (MIT License, bundled via electron-builder for per-machine update UAC elevation).",
          "• MIT packages: React / React DOM / React Router / styled-components / Howler / Zustand / uuid / dayjs / @dnd-kit/* / electron-updater / builder-util-runtime / fs-extra / js-yaml / lazy-val / lodash.* / tiny-typed-emitter / debug / jsonfile / ms / universalify and bundled renderer transitive deps.",
          "• ISC packages: lucide-react, semver, graceful-fs, at-least-node.",
          "• Python-2.0 package: argparse (Python Software Foundation License v2).",
          "• BlueOak-1.0.0 package: sax (Blue Oak Model License 1.0.0 — full text in THIRD_PARTY_NOTICES.md and at https://blueoakcouncil.org/license/1.0.0).",
        ],
      },
      {
        heading: "Bundled Fonts — SIL Open Font License 1.1 (Inter & Sora)",
        paragraphs: [
          "• Inter — Copyright 2020 The Inter Project Authors (Reserved Font Name: Inter).",
          "• Sora — Copyright 2020 The Sora Project Authors (Reserved Font Name: Sora).",
          "Licensed under the SIL Open Font License, Version 1.1 (26 February 2007). Full verbatim license text is shipped in resources/legal/THIRD_PARTY_NOTICES.md. Provided \"AS IS\" without warranty of any kind.",
        ],
      },
      {
        heading: "UI Cover Artwork & External Drivers",
        paragraphs: [
          "The 6 bundled decorative cover graphics are placeholder UI assets only (no third-party game screenshots or commercial album covers). External drivers (e.g. VB-Audio CABLE) are NOT bundled.",
        ],
      },
    ],
  },
};

export function getLegalDocs(lang: LangCode): Record<LegalTabId, LegalDocument> {
  return lang === "zh" ? ZH_DOCS : EN_DOCS;
}
