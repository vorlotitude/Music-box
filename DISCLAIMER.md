# 法律声明、免责声明与用户使用条款
# Legal Notice, Disclaimer & Terms of Use

**文档版本 / Terms Version:** `2026-12-29-v1`  
**适用软件 / Software:** Game Music Box（游戏音乐盒）  
**官方开源仓库 / Official Repository:** `https://github.com/vorlotitude/Music-box`  
**开源许可 / Open-Source License:** MIT License（详见根目录 `LICENSE`）

---

> **【特别提示 / IMPORTANT NOTICE】**  
> **在下载、安装、运行或使用本软件（Game Music Box）之前，请您务必审慎阅读并充分理解本声明及条款的全部内容，尤其是以加粗或警示形式标注的风险提示、免责条款、责任限制条款及争议解决条款。您下载、安装、点击“同意”或实际使用本软件，即视为您已阅读、理解并自愿接受本声明全部内容的约束。如您不同意本声明的任何内容，请立即停止下载、安装并卸载本软件。**
>
> **BEFORE DOWNLOADING, INSTALLING, RUNNING, OR USING GAME MUSIC BOX, PLEASE READ THIS DOCUMENT CAREFULLY, ESPECIALLY THE BOLD RISK DISCLOSURES, WARRANTY DISCLAIMERS, LIMITATIONS OF LIABILITY, AND DISPUTE RESOLUTION TERMS. BY DOWNLOADING, INSTALLING, CLICKING "I AGREE", OR USING THIS SOFTWARE, YOU CONFIRM THAT YOU HAVE READ, UNDERSTOOD, AND ACCEPTED ALL TERMS HEREIN. IF YOU DO NOT AGREE, STOP IMMEDIATELY AND UNINSTALL THE SOFTWARE.**

---

## 第一部分：中文条款（简体中文）

### 一、软件性质、免费开源与“按现状”提供
1. **个人免费开源项目**：Game Music Box（以下简称“本软件”）是由独立开发者基于个人兴趣维护的免费、开源的桌面游戏伴侣与音频播放工具，源代码依据 MIT 许可证（`LICENSE`）公开发布。
2. **非商业服务承诺**：本软件免费向公众提供，**作者不向用户收取任何软件授权费或服务费，与用户之间不构成任何有偿技术服务合同或商业运维合同关系**。
3. **“按现状”提供（AS IS）**：**本软件按“现状”（AS IS）及“现有”（AS AVAILABLE）状态提供，不附带任何明示或默示的担保，包括但不限于对适销性、特定用途适用性、不侵权、稳定性、兼容性、无缺陷、无中断或永久可用的担保。**
4. **维护与终止权利**：作者不承诺对本软件提供持续技术支持、错误修复、功能更新或适配未来操作系统/游戏版本更新，并保留随时修改、暂停或停止发布更新服务或开源维护的权利，且无需事先通知或承担赔偿责任。

### 二、独立项目声明与第三方商标非关联声明
1. 本软件为完全独立的第三方开源工具，**与下列任何公司、组织、游戏或平台均不存在任何官方关联、合作、赞助、背书、授权或认证关系**：
   - Valve Corporation（Steam、Counter-Strike 2 / CS2、VAC 等）
   - Riot Games, Inc.（VALORANT、League of Legends / 英雄联盟、Vanguard、LCU 等）
   - 腾讯控股有限公司及其关联公司（无畏契约国服、英雄联盟国服、ACE 反作弊系统等）
   - 完美世界竞技平台、5E 对战平台、FACEIT、ESEA 等第三方竞技对战平台
   - KRAFTON（PUBG）、Electronic Arts / Respawn（Apex Legends）
   - Microsoft Corporation（Windows、PowerShell 等）
   - VB-Audio Software（VB-CABLE、VoiceMeeter 等）
2. 上述全部商标、商品名称、游戏名称及标识均归其各自合法权利人所有，本软件仅在客观说明兼容范围或技术机制时作指示性提及。

### 三、技术机制透明披露、反作弊与账号风险特别警示（重点提示）
为保障您的知情权，本软件如实披露各核心功能的本地实现方式，并就潜在风险作出特别警示：

1. **游戏状态接入机制**：
   - **CS2**：通过 Valve 官方公开的 Game State Integration（GSI）机制在本机回环地址（`127.0.0.1`）被动接收 HTTP JSON 状态推送；通过系统进程列表（`Get-Process`）检测游戏运行状态；仅在用户主动点击写入按钮时，向用户本机 Steam/CS2 的 `cfg` 目录写入纯文本配置文件 `gamestate_integration_gmb.cfg`。本软件不修改游戏可执行文件或动态链接库，不读取或修改游戏进程内存。
   - **英雄联盟（League of Legends）**：轮询读取客户端生成的本地 `lockfile` 并向本机回环地址（`127.0.0.1`）的 LCU 本地 HTTPS 接口发起只读查询。**LCU 属于社区记录的非官方本地接口，拳头游戏（Riot Games）或国服运营方可能随时变更、限制或禁止访问。**
   - **无畏契约（VALORANT）**：仅在用户主动选择游戏窗口并手动校准后，通过 Windows 图形捕获（`Windows Graphics Capture` / Electron 窗口捕获接口）进行只读画面帧分析并在内存中完成本地模板匹配。本软件每 5 秒轮询一次系统窗口标题，检测到无畏契约窗口运行时自动启用安全模式，停用置顶悬浮音板、全局快捷键与快捷键宏（**提示：窗口标题轮询存在至多约 5 秒检测窗口期，且可能受本地化窗口标题差异影响，强烈建议运行无畏契约前手动保持快捷键宏关闭**）。
   - **悬浮音效窗**：基于操作系统标准置顶窗口机制（`alwaysOnTop`）实现，不向 DirectX/Vulkan 或游戏进程注入 DLL。
2. **快捷键宏（Hotkey Macros）高风险功能特别披露**：
   - 快捷键宏**默认处于关闭状态（Opt-In）**，为完全可选、由用户自行开启和配置的本地输入辅助功能，设计初衷仅限于非竞技场景的快捷聊天文本发送或常规操作便利。
   - **当用户同意条款后主动开启宏总开关且配置了至少一个启用宏（且未处于无畏契约安全模式）时，本软件会在本机临时目录生成脚本（`%TEMP%\gmb-macro-worker-<pid>.ps1`）并启动后台 Windows PowerShell（`-ExecutionPolicy Bypass`）+ 内联 C# Win32 辅助进程，调用系统级 API**：包括全局低级键盘钩子（`SetWindowsHookEx(WH_KEYBOARD_LL)`）、硬件扫描码/Unicode 按键模拟（`SendInput`）、剪贴板粘贴模式下的临时**纯文本**备份与还原（**注意：非纯文本剪贴板内容如图片、文件、富文本可能被覆盖且无法还原**），以及仅用于检测前台窗口权限等级（UIPI）的 `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` 与令牌查询（不读写任何目标进程内存）。若该辅助进程在绑定生效期间意外退出，程序会尝试自动重启；退出主程序或关闭宏后自动解除钩子并清理临时脚本。
   - **重要警告：诸多游戏厂商及第三方竞技对战平台（包括但不限于 VAC、FACEIT、5E、完美世界竞技平台、Vanguard、ACE、BattlEye、EAC 等）明确禁止在竞技匹配或排位赛中使用任何形式的按键宏、多键序列或模拟输入软件（即使仅用于聊天发送）。强烈建议您在任何竞技匹配、排位赛或第三方反作弊平台中保持快捷键宏关闭。**
3. **零安全性保证与账号风险自担**：
   - **尽管本软件以非作弊、不注入游戏进程、不读写游戏内存为工程设计原则，但作者无法控制且绝不保证任何游戏开发商、运营商、赛事方或反作弊系统的检测规则、启发式策略或服务条款（EULA/ToS）的当前及未来变动。**
   - **使用本软件任何功能（包括但不限于 GSI、LCU、被动窗口捕获、置顶浮窗、虚拟麦克风或快捷键宏）之前，您应自行查阅并遵守目标游戏及平台的最新用户协议与行为规范，并建议先在训练场、人机或自定义房间进行测试。**
   - **因使用本软件导致的任何游戏账号警告、踢出对局、冷却惩罚、信用分/信任因子下降、临时封禁、永久封禁（含 VAC 封禁、游戏封禁、平台封禁、硬件码封禁）、虚拟道具/饰品损失或比赛判负，均由用户自行承担全部后果，作者不承担任何赔偿或申诉义务。**

### 四、用户自定义音频内容、版权与直播/语音责任
1. **技术中立工具定位**：本软件仅为本地音频播放、规则触发与管理工具，**不预置、不托管、不抓取、不下载、不提供、也不分发任何受第三方版权保护的音乐、音效或视频素材**。
2. **本地存储与视频音轨提取说明**：直接导入的音频仅在本机记录文件路径与元数据；用户主动使用“从视频导入”功能时，本软件仅在用户本机浏览器解码器中提取音频轨道，并将生成的本地 PCM `.wav` 文件保存在用户本机数据目录（`%APPDATA%\game-music-box\audio\`）中仅供本机播放，绝不上传至任何服务器或向第三方分发。音乐盒导出文件（`.gmb.json`）仅包含规则与元数据，不包含音频文件本身。
3. **用户合法权利保证**：**用户须自行确保其导入、提取、播放、通过虚拟麦克风传输或在直播/录屏（包括但不限于 Bilibili、抖音、斗鱼、虎牙、Twitch、YouTube 等平台）中使用的全部音频、视频、封面图片及文本内容，均已获得合法著作权、邻接权、表演权、广播权或信息网络传播权授权，或属于依法可合理使用的内容。**
4. **版权纠纷全责承担与第三方配置文件免责**：因用户导入、播放、语音传输或公开直播第三方受保护内容引发的任何版权投诉、DMCA 通知、直播间静音/断流/封禁、平台处罚或第三方侵权索赔，均由用户独立承担全部法律与经济责任。对于用户从第三方社区或他人处获取并导入的 `.gmb.json` 音乐盒配置文件，作者不提供托管、审查、监控或担保义务，导入与使用风险由用户自担。

### 五、虚拟麦克风、第三方驱动程序与社区行为规范
1. **第三方驱动独立责任**：虚拟麦克风输出功能需由用户自行从独立第三方厂商（如 VB-Audio Software 的 VB-CABLE 等）获取并安装 Windows 虚拟声卡驱动。本软件不内置、不捆绑、不分发任何第三方驱动程序，不对第三方驱动的稳定性、系统兼容性、安全风险或授权合规性（例如 VB-Audio 的捐赠许可/商业使用限制）承担任何责任。
2. **禁止骚扰与违规发言**：用户不得利用本软件的音效播放、悬浮音板、虚拟麦克风或快捷发言宏实施刷屏、恶意高分贝干扰、辱骂、仇恨言论、骚扰、欺诈、冒充他人或发布任何违反法律法规及平台社区准则的内容。相关违约、封麦、禁言或法律责任由用户自行承担。

### 六、听力安全、未签名程序、管理员权限与官方下载渠道警示
1. **音量与听力健康警示**：**用户导入的音频文件可能存在高响度、爆音或瞬态峰值；若将虚拟麦克风与扬声器同时配置不当，亦可能引发声学回授（啸叫）。请在佩戴耳机前务必从较低音量开始测试，并合理配置主音量与输出路由。本软件无法控制用户自定义音频素材的电平响度或硬件设备音量，请用户自行防范不当音量造成的听觉不适或损害。**
2. **未签名安装包与安全软件误报**：本软件目前未购买商业代码签名证书，Windows SmartScreen 或杀毒软件/EDR 可能对未签名安装包，或对本地进程检测与可选宏辅助进程所使用的 `powershell.exe -ExecutionPolicy Bypass`（涉及 `Get-Process`、`WH_KEYBOARD_LL` 与 `SendInput`）弹出安全提示或启发式误报。程序安装（写入 `Program Files`）及更新安装（调用 `elevate.exe`）会触发 Windows UAC 权限确认。
3. **管理员权限风险提示**：**普通使用场景下请勿以管理员身份运行本软件主程序。**若用户为解决特定高权限游戏窗口的 UIPI 按键隔离而自行选择以管理员身份运行，应充分知悉提升进程权限所伴随的系统安全与反作弊检测风险，并自行承担相应后果。
4. **唯一官方渠道、校验限制与衍生分支商标边界**：
   - **请仅通过官方 GitHub Releases 页面（`https://github.com/vorlotitude/Music-box/releases`）下载安装包，并核对 `latest.yml` 中公布的 SHA-512 校验和。**（说明：同源 SHA-512 校验主要用于防范下载文件损坏，不能替代商业 Authenticode 代码签名证书。）任何经由非官方站点、网盘、群文件或第三方二次打包、篡改的版本所引发的病毒、木马、账号被盗、数据泄露或财产损失，作者概不负责。
   - **商标与衍生分发边界**：MIT 开源许可证仅授予源代码著作权许可，**不授予“Game Music Box”或“游戏音乐盒”名称、应用图标或官方身份的商标使用权**。任何基于本仓库二次编译、修改或分发衍生版本的第三方，**必须更换软件名称与图标，并修改或移除内置的官方更新源地址（`electron-builder.config.js`）**，不得冒充官方发行版。

### 七、禁止行为与合法合规原则
1. 本软件恪守合法正当竞争原则，不劫持流量、不屏蔽或篡改第三方软件界面、不植入弹窗广告，亦不实施《中华人民共和国反不正当竞争法》第十二条所禁止的妨碍、破坏其他经营者合法提供的网络产品或者服务正常运行的行为。
2. 使用本软件即表示您承诺不得将本软件（或其修改版本）用于以下任何行为：
   - 任何形式的游戏作弊、自动瞄准、压枪脚本、身法自动化、破坏竞技公平性或规避反作弊检测；
   - 对任何游戏客户端或受保护进程实施逆向工程、内存注入、网络封包篡改或违反《中华人民共和国网络安全法》《中华人民共和国刑法》相关规定的侵入、干扰计算机信息系统行为；
   - 冒充官方名义进行二次打包、植入广告/恶意程序、删除开源许可及版权声明，或违背相关法律法规进行商业转售与欺诈传播；
   - 侵犯他人著作权、商标权、隐私权、名誉权或其他合法权益的行为。
3. **属地合法性义务**：不同国家或地区对屏幕捕获、语音通信录制/转播、开源工具或游戏辅助规范可能存在差异。用户应自行确认在其所在国家或地区下载与使用本软件的合法性。

### 八、免责条款、责任限制与强制性法律保留（重点提示）
1. **损害赔偿免除**：**在适用法律允许的最大范围内，无论基于合同、侵权（含过失）、严格责任或其他任何法律理论，作者及项目贡献者均不对因下载、安装、使用、无法使用本软件或依赖本软件任何输出而引起的任何直接、间接、附带、特殊、惩罚性或后果性损害承担责任，包括但不限于：游戏账号封禁、虚拟财产或饰品损失、直播/商业收益损失、数据丢失、系统崩溃、硬件故障、软件冲突、杀毒软件误报或业务中断，即使作者已被告知发生此类损害的可能性。**
2. **强制性法律保留（《中华人民共和国民法典》合规条款）**：**本声明的任何条款均不旨在排除或限制适用法律明确禁止排除或限制的责任（例如依据《中华人民共和国民法典》第五百零六条，因故意或者重大过失造成对方财产损失，或依法不可免除的人身损害责任）。若某些司法管辖区限制默示担保的排除或责任限制范围，则作者的责任应限制在该法域法律允许的最小范围内；鉴于本软件系免费开源提供，在法律允许的最大范围内，作者承担的累计赔偿责任总额不超过人民币 0 元（RMB 0）。**
3. **用户独立承担与责任边界**：在适用法律允许的范围内，如因用户故意或过失违反本声明、第三方游戏或平台服务条款、侵犯第三方知识产权或其他违法违规行为，直接导致作者遭受依法认定的第三方索赔、行政处罚或合理必要的维权费用支出，用户应依法承担相应赔偿与法律责任。
4. **不可抗力与无代理关系**：对于因不可抗力、第三方平台（如 GitHub / 游戏厂商 / 操作系统厂商）服务中断、接口变更或政策调整导致的功能失效或无法更新，作者不承担责任。本声明不构成作者与用户之间的任何代理、合伙、雇佣或合资关系，作者亦不承担对用户本地行为进行主动监控的义务。

### 九、未成年人使用提示
未满 18 周岁（或所在法域规定的成年年龄）的未成年人，应在父母或其他法定监护人的知情、指导与同意下阅读本声明并使用本软件，并严格遵守国家未成年人保护及网络游戏防沉迷相关规定。开发者服务端不收集任何未成年人个人信息；所有音频引用、日志及系统权限均仅留存在本地设备，请监护人妥善协助管理。

### 十、知识产权投诉与权利通知（避风港机制）
依据《信息网络传播权保护条例》及通行 DMCA 通知原则，若任何权利人认为本软件官方开源仓库中的任何代码、图标、默认封面图或文档涉嫌侵犯其著作权、商标权或其他合法权益，请通过官方仓库 Issues（`https://github.com/vorlotitude/Music-box/issues`）提交通知，列明涉嫌侵权文件的具体仓库路径、权属说明及善意声明。**请勿在公开的 GitHub Issues 中直接张贴个人身份证件、手机号、家庭住址或其他涉密法律文书**；如需递交私密权属证明，请在 Issue 中说明以便另行核验。作者核实后将在合理期限内采取删除、替换或断开链接等必要措施。

### 十一、适用法律、争议解决、可分割性与条款更新
1. **可分割性**：若本声明中的任何条款被有管辖权的法院认定为无效、违法或不可执行，该条款应在法律允许的最小范围内进行修改或删除，**其余条款的法律效力不受任何影响，仍持续完全有效**。
2. **适用法律与管辖**：本声明的订立、效力、解释、履行及争议解决均适用**中华人民共和国法律**（不含冲突法规则），但不剥夺用户依据其常居地强制性消费者保护法所享有的不可放弃之法定权利。因本软件引起的任何争议，双方应首先友好协商解决；协商不成的，任何一方均有权向**开发者所在地有管辖权的人民法院**提起诉讼（法律对管辖另有强制性规定的除外）。
3. **版本更新与语言效力**：作者保留随软件版本迭代更新本声明的权利，更新后的条款将在仓库及应用内公示。本声明提供简体中文与英文版本；在中国大陆法域内适用时，如中英文表述存在歧义，**以简体中文版本为准**；开源代码授权条款以根目录 `LICENSE`（MIT License）英文原文为准。

---

## Part II: English Terms

### 1. Nature of Software, Free Open Source & "AS IS" Basis
1. **Independent Free Open-Source Project**: Game Music Box ("the Software") is a free, open-source desktop companion and local audio playback utility maintained by an independent developer and released under the MIT License (`LICENSE`).
2. **No Commercial Service Contract**: The Software is provided free of charge. No paid license, commercial SLA, technical support contract, or perpetual maintenance obligation exists between the author and the user.
3. **"AS IS" Warranty Disclaimer**: **THE SOFTWARE IS PROVIDED "AS IS" AND "AS AVAILABLE", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT, COMPATIBILITY, UNINTERRUPTED OPERATION, OR ERROR-FREE PERFORMANCE.**
4. **Right to Modify or Discontinue**: The author reserves the right to modify, suspend, or discontinue any feature, update feed, or maintenance effort at any time without prior notice or liability.

### 2. Independent Project & Trademark Non-Affiliation
Game Music Box is an independent project and is **not affiliated with, endorsed by, sponsored by, authorized by, or certified by** Valve Corporation (Steam, Counter-Strike 2 / CS2, VAC), Riot Games, Inc. (VALORANT, League of Legends, Vanguard, LCU), Tencent Holdings Limited (CN clients, ACE Anti-Cheat), Perfect World Arena, 5E Arena, FACEIT, ESEA, KRAFTON (PUBG), Electronic Arts / Respawn (Apex Legends), Microsoft Corporation (Windows, PowerShell), or VB-Audio Software (VB-CABLE, VoiceMeeter). All trademarks belong solely to their respective owners.

### 3. Technical Transparency, Anti-Cheat & Account Risk Disclosure (CRITICAL)
1. **Game State Integration Mechanisms**:
   - **CS2**: Passive local HTTP/JSON listener (`127.0.0.1`) using Valve's documented Game State Integration (GSI), OS process-name detection (`Get-Process`), and optional user-initiated write of plaintext `gamestate_integration_gmb.cfg` into CS2's `cfg` folder. No game binary modification, DLL injection, or memory reading/writing.
   - **League of Legends**: Reads the local `lockfile` and queries the client's localhost HTTPS LCU API (`127.0.0.1`). **LCU is an unofficial, community-documented interface that Riot Games may change or restrict at any time without notice.**
   - **VALORANT**: Optional, user-selected passive window capture (Windows Graphics Capture) with local in-memory template matching. Window-title polling (~5s interval) triggers Safe Mode to disable the floating overlay, global shortcuts, and Hotkey Macros while VALORANT is detected (**note: polling has up to a ~5s window and depends on window title text—keep Hotkey Macros turned OFF manually before launching VALORANT**).
   - **Floating Soundboard**: Standard topmost OS window (`alwaysOnTop`), without DirectX/Vulkan hooking or DLL injection.
2. **Hotkey Macros — High-Risk Optional Feature (OFF by Default)**:
   - Hotkey Macros are **disabled by default (opt-in)** and are strictly optional, user-configured local convenience shortcuts intended only for non-competitive chat/utility use.
   - **When explicitly enabled by you with at least one active macro (outside VALORANT Safe Mode and after terms acceptance), the app writes a temporary script (`%TEMP%\gmb-macro-worker-<pid>.ps1`) and runs a local Windows PowerShell (`-ExecutionPolicy Bypass`) + inline C# Win32 helper calling `SetWindowsHookEx(WH_KEYBOARD_LL)`, `SendInput` (scancode/Unicode), temporary plain-text clipboard backup/restore in Paste mode (WARNING: non-text clipboard items such as images, files, or RTF may be overwritten and lost), and `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` / token elevation check solely for UIPI detection (never reads or writes game memory). If the worker exits unexpectedly while armed, it attempts to restart; disabling macros or exiting removes the hook and cleans up the temp script.**
   - **WARNING: Many game publishers and competitive platforms (including VAC, FACEIT, 5E, Perfect World, Vanguard, ACE, BattlEye, and EAC) prohibit ANY macro, key-sequence, or input-emulation software in competitive or ranked play—even for chat. Keep Hotkey Macros disabled during competitive matches and on third-party anti-cheat platforms.**
3. **No Anti-Cheat Guarantee & Sole Assumption of Account Risk**:
   - **The author makes NO guarantee that any game publisher, anti-cheat vendor, or tournament platform permits this Software or any of its features now or in the future.**
   - **You are solely responsible for checking and complying with current game EULA/ToS and platform rules, and for testing in offline/practice/custom modes first. Any warning, kick, cooldown, trust-factor drop, temporary suspension, permanent ban (VAC, game ban, platform ban, or HWID ban), or loss of virtual items/skins is borne 100% by the user.**

### 4. User-Supplied Content, Copyright & Streaming/Voice Liability
1. **Neutral Local Tool**: The Software bundles, hosts, crawls, downloads, and distributes **zero** third-party copyrighted audio, music, or video files.
2. **Local References & Video Extraction**: Imported audio files are stored as local path references and metadata only. When you explicitly use **"From Video"**, the Software decodes your local video strictly on-device and saves a local PCM `.wav` copy into your local AppData directory (`%APPDATA%\game-music-box\audio\`) for local playback only—never uploaded or redistributed. Exported `.gmb.json` files contain rules and metadata only, not audio files.
3. **Sole User Responsibility & Third-Party Configs**: **You warrant that you own or hold all necessary rights and licenses for any audio, video, cover image, or text you import, extract, play, transmit via virtual microphone, or broadcast in livestreams/recordings (Twitch, YouTube, Bilibili, Douyin, etc.). Any copyright claim, DMCA strike, stream mute/ban, or third-party dispute is 100% your sole responsibility.** The author does not host, review, monitor, or warrant third-party `.gmb.json` configuration files obtained from external communities.

### 5. Virtual Microphone, Third-Party Drivers & Conduct
1. Virtual microphone routing requires an independent third-party Windows loopback driver (e.g., VB-Audio CABLE) downloaded and licensed separately by you. The author neither bundles nor warrants third-party drivers and bears no liability for driver issues or third-party license compliance.
2. Do not use soundboards, virtual microphones, or chat macros for audio spam, harassment, hate speech, impersonation, or violation of community guidelines or applicable law.

### 6. Audio Safety, Unsigned Binaries, Elevation & Official Channels
1. **Hearing Safety**: **Sudden loud or clipped user audio or acoustic feedback loops between speakers and a virtual microphone can cause discomfort or hearing harm. Always verify output levels at low volume before wearing headphones.**
2. **Unsigned Releases & Security Alerts**: Builds are currently unsigned (no commercial Authenticode certificate). Windows SmartScreen or antivirus/EDR tools may warn about the unsigned installer or heuristically flag local `powershell.exe -ExecutionPolicy Bypass` usage (`Get-Process` detection and optional `WH_KEYBOARD_LL` / `SendInput` macro helper). Per-machine installation and updates (`elevate.exe`) request Windows UAC elevation. **Do not run the main app as Administrator unnecessarily; elevating permissions is solely at your own risk.**
3. **Official Downloads Only & Fork Trademark Boundary**: Download exclusively from `https://github.com/vorlotitude/Music-box/releases` and verify the SHA-512 hash in `latest.yml` (note: same-origin SHA-512 checks protect against file corruption and do not replace commercial Authenticode signing). The author disclaims all liability for unofficial, modified, or repacked copies. **The MIT License grants source-code copyright only—NOT trademark rights to the "Game Music Box" name or icon. Any third-party fork or modified build MUST rename the application, replace official branding, and change or remove the official GitHub update feed URL (`electron-builder.config.js`).**

### 7. Prohibited Uses & Regional Compliance
The Software is designed to respect lawful competition and does not hijack, block, or inject ads into third-party software. You must not use the Software for cheating, recoil/aim/movement automation, anti-cheat evasion, unauthorized access/interference with game clients or computer systems, removing license/copyright notices, commercial resale disguised as an official build, malware redistribution, harassment, or any unlawful activity. You are solely responsible for verifying compliance with local laws and regulations in your country or region.

### 8. Limitation of Liability, Mandatory Law Carve-Out & Responsibility
1. **Exclusion of Damages**: **TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL THE AUTHOR OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, PUNITIVE, OR CONSEQUENTIAL DAMAGES (INCLUDING ACCOUNT BANS, LOSS OF VIRTUAL ITEMS/SKINS, LOST STREAMING REVENUE, SYSTEM INSTABILITY, DATA LOSS, OR HARDWARE/SOFTWARE CONFLICTS) ARISING OUT OF OR IN CONNECTION WITH THE SOFTWARE, HOWEVER CAUSED AND UNDER ANY THEORY OF LIABILITY, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.**
2. **Mandatory Law Carve-Out**: Nothing herein excludes or limits liability that cannot be lawfully excluded or limited under mandatory applicable statutes (including intentional misconduct, gross negligence, or non-waivable statutory liability for personal injury under applicable law such as PRC Civil Code Art. 506). Where limitations are restricted by law, liability is limited to the minimum permitted extent, and aggregate liability shall not exceed RMB 0 / USD 0 to the fullest extent permitted by law.
3. **User Responsibility, Force Majeure & No Agency**: To the extent permitted by applicable law, you bear responsibility for legally adjudicated third-party claims, penalties, or reasonable necessary costs directly resulting from your intentional or negligent breach of these terms, game/platform rules, copyright, or law. The author is not liable for force majeure events, GitHub outages, or breaking OS/game updates, has no duty to monitor local usage, and has no agency or partnership relationship with users.

### 9. Minors
Users under the age of 18 (or the legal age of majority in their jurisdiction) must review these terms and use the Software only with the knowledge, guidance, and consent of a parent or legal guardian. No minor personal data is collected server-side; all local media, logs, and OS permissions remain on-device under guardian supervision.

### 10. Rights & Takedown Notices
If any rights holder believes content in the official repository infringes copyright, trademark, or other lawful rights, please submit a notice identifying the specific repository path and good-faith ownership statement via `https://github.com/vorlotitude/Music-box/issues`. **Do NOT post sensitive personal IDs, phone numbers, or confidential legal documents publicly in GitHub Issues**—request a private verification channel if confidential proof is needed. Confirmed issues will be promptly addressed.

### 11. Governing Law, Disputes, Severability & Updates
1. **Severability**: If any provision is held invalid or unenforceable, it shall be severed or narrowed to the minimum extent required without affecting the validity of remaining provisions.
2. **Governing Law & Forum**: Governed by the laws of the People's Republic of China (excluding conflict-of-law rules), without depriving users of non-waivable mandatory protections under their local law. Disputes shall first be addressed through good-faith negotiation, and failing resolution, submitted to a competent people's court at the developer's domicile unless mandatory law requires otherwise.
3. **Language & Precedence**: For matters within mainland China, the Simplified Chinese text prevails in case of ambiguity; the English MIT `LICENSE` governs source-code licensing.
