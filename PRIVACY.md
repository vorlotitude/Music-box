# 隐私与本地数据声明 / Privacy & Local-Data Notice

**文档版本 / Version:** `2026-12-29-v1`  
**适用软件 / Software:** Game Music Box（游戏音乐盒）

本软件坚持 **本地优先（Local-First）** 设计原则。我们**不设用户账号体系、不设开发者运营的云端服务器、不收集任何遥测或行为分析数据、不植入第三方广告或统计 SDK，也不向任何第三方出售或共享用户数据**。

**在您首次阅读并勾选同意法律条款之前，本软件不会启动游戏监控、快捷键宏、开机自启项或任何外部更新检查网络请求。**

以下如实披露本软件在您设备上的全部本地数据/系统存取行为与唯一网络请求行为。

---

## 一、本机存储与系统写入清单（仅留在您的电脑）

所有配置与状态均保存在您的 Windows 本地目录中，开发者无法远程访问：

| 存储位置 / 系统项 | 内容说明 | 用途与触发条件 |
| --- | --- | --- |
| `%APPDATA%\game-music-box\game-music-box.json` | 应用设置、音频本地路径与元数据、音乐盒配置、事件规则、快捷键宏配置、法律条款同意版本号与时间戳 | 保存您的个人偏好与规则配置 |
| `%APPDATA%\game-music-box\audio\*.wav` | 您主动使用“从视频导入”功能提取的本地 PCM 音频文件 | 脱离原视频文件进行本机离线播放 |
| `%APPDATA%\game-music-box\logs\gmb-YYYY-MM-DD.log` | 按日期保存的本地诊断日志（单日上限 5 MB；含 GSI/游戏运行状态、规则与音频触发、宏触发名称、更新状态及渲染诊断输出） | 便于本地排查问题。**注意：日志可能包含您的本地文件路径与 Windows 用户名，在公开社区反馈问题前请务必自行脱敏删除隐私路径。** |
| 应用本地 `localStorage`（位于 `userData` 内） | 您在无畏契约校准页手动框选的 HUD 探针矩形坐标与裁剪模板缩略图 | 仅用于本机内存中的 HUD 模板匹配 |
| `%LOCALAPPDATA%\game-music-box-updater\` | `electron-updater` 的本地更新缓存与待安装程序（仅在您主动点击“下载更新”后写入） | 保存待安装的官方更新包 |
| `%TEMP%\gmb-macro-worker-<pid>.ps1` | 仅在您主动开启「快捷键宏」且存在启用宏时生成的临时 PowerShell Win32 辅助脚本 | 执行本机按键监听/发送；正常退出及下次启动时清理 |
| CS2 目录 `gamestate_integration_gmb.cfg` | 仅在您主动点击“一键写入 CS2 配置”时，经查询注册表 `HKCU\Software\Valve\Steam\SteamPath`、扫描常见盘符 Steam 库与读取 `libraryfolders.vdf` 后写入的纯文本配置文件 | 指示 CS2 向本机 `127.0.0.1` 推送对局状态 |
| Windows 开机自启项（可选） | 仅在您主动开启“随 Windows 启动”时，在打包版写入 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`（开发版则在用户 Startup 目录创建 `.lnk` 快捷方式） | 实现用户主动勾选的开机自启；关闭开关即移除 |

## 二、仅在内存中临时处理的数据（不落盘、不上传）

以下数据仅在您同意条款后的程序运行期间于内存中瞬时读取并立即丢弃：
- **CS2 GSI 对局状态**：仅通过 `127.0.0.1` 本地回环端口接收 JSON 推送；
- **英雄联盟 LCU 状态**：仅读取本机 `lockfile` 并请求 `https://127.0.0.1:<port>` 获取客户端级对局阶段与结算状态；
- **无畏契约窗口捕获画面**：仅在您手动启动预览/反应后，对您明确选定的单个窗口进行内存帧采样与模板比对，**不录制视频、不保存完整截图、不上传画面**；
- **系统进程名与窗口标题**：通过本地进程表查询（`powershell.exe -ExecutionPolicy Bypass` 运行 `Get-Process`）与窗口标题轮询检测 CS2 运行及无畏契约安全模式，不读取其他软件内容；
- **音频设备与麦克风权限**：为支持虚拟麦克风路由（Chromium 要求获取一次 `media` 捕获权限后才公开 `audiooutput` 设备名称以匹配 VB-CABLE），应用会在切换设备时短时调用 `getUserMedia({ audio: true })` 并立即停止音轨；**当前版本绝不录音、不保存也不上传任何语音**（注：语音闪避的实时麦克风电平采样在当前版本中仍为占位未激活状态）；
- **剪贴板文本（快捷键宏粘贴模式）**：仅在您主动开启宏并选用“粘贴模式”时，瞬时备份与尽力还原**纯文本**剪贴板内容（**注意：剪贴板中的图片、文件、富文本等非纯文本内容可能被覆盖且无法还原**）；
- **本地“AI 生成音乐盒”功能**：100% 基于本机确定性关键词规则匹配运行，**不调用任何云端大模型 API，零提示词外发**。

## 三、网络通信行为完整披露（零隐瞒）

1. **渲染进程外网拦截**：打包发行版本中，主进程强制拦截渲染进程发起的所有 `http://*`、`https://*`、`ws://*` 与 `wss://*` 外部请求。
2. **自动更新检查（唯一的外部网络请求）**：
   - 仅在**打包安装版且您已同意法律条款后**，主进程会在启动约 4 秒后执行一次轻量只读版本检查（以及您手动点击“检查更新”时），通过 HTTPS 向官方发布源 `https://github.com/vorlotitude/Music-box/releases/latest/download/latest.yml` 发起 GET 请求以比对版本号；
   - 本软件**不上传任何个人身份信息、机器码、游戏对局、音频列表或日志**；但按互联网协议，GitHub 及其 CDN 服务商（如 Fastly）会接收到您的网络出口 IP 地址以及标准 HTTP 请求头（包括 `electron-updater` 发送的 `User-Agent` / 应用与系统基础版本头），该部分受 GitHub 官方隐私声明约束；
   - **本软件绝不在后台自动下载或静默安装更新**：仅在您主动点击“下载更新”与“重启并安装”后，才会从官方 GitHub Releases 渠道下载安装程序。
3. **本机回环通信（不离开本机）**：CS2 GSI 监听与英雄联盟 LCU 查询严格限定在 `127.0.0.1`。

## 四、数据控制与彻底删除

- 您可以随时在应用内删除音频引用、音乐盒、规则、宏与校准模板，或手动清理 `%APPDATA%\game-music-box\logs\` 下的日志文件。
- 为防止覆盖升级丢失配置，卸载程序默认保留用户数据目录（`deleteAppDataOnUninstall: false`）。如需彻底清除所有本地数据、日志与更新缓存，请在卸载后手动删除：
  1. `%APPDATA%\game-music-box\`
  2. `%LOCALAPPDATA%\game-music-box-updater\`
  3. （如曾启用 CS2 配置）CS2 `cfg` 目录中的 `gamestate_integration_gmb.cfg`。

---

## English Summary — Privacy & Local-Data Notice

Game Music Box is built **local-first**: **no user accounts, no developer-operated cloud servers, no analytics/telemetry, no ad SDKs, and no sale or sharing of personal data**. **No game monitoring, hotkeys, macros, login items, or outbound update checks run until you explicitly accept the active legal terms.**

### 1. Local Storage & Optional OS Entries (Stays on Your PC)
- `%APPDATA%\game-music-box\game-music-box.json`: settings, audio path references/metadata, boxes, rules, macros, and legal acceptance version/timestamp.
- `%APPDATA%\game-music-box\audio\*.wav`: local PCM WAV copies extracted on-device when you use **"From Video"** (never uploaded).
- `%APPDATA%\game-music-box\logs\gmb-YYYY-MM-DD.log`: local diagnostic logs (capped at 5 MB/day). **Notice: logs may contain local file paths and your Windows username—redact them before sharing publicly on GitHub Issues.**
- Local `localStorage` (inside `userData`): user-calibrated VALORANT HUD probe coordinates and cropped template thumbnails.
- `%LOCALAPPDATA%\game-music-box-updater\`: local download cache written only when you click *Download update*.
- `%TEMP%\gmb-macro-worker-<pid>.ps1`: temporary helper script written only if you explicitly enable Hotkey Macros with active bindings (cleaned up on exit/restart).
- Optional CS2 `gamestate_integration_gmb.cfg`: written only on your click after checking `HKCU\Software\Valve\Steam\SteamPath`, common Steam library paths, and `libraryfolders.vdf`.
- Optional Windows startup entry (`HKCU\...\Run` in packaged builds, or Startup `.lnk` in dev) written only when you enable *Start with Windows*.

### 2. Ephemeral In-Memory Processing (Never Saved, Never Uploaded)
CS2 GSI payloads (`127.0.0.1`), LoL LCU loopback queries (`127.0.0.1`), VALORANT captured frames, OS process names (`powershell.exe -ExecutionPolicy Bypass` running `Get-Process`) / window titles, brief `getUserMedia({ audio: true })` access solely to unlock `enumerateDevices()` labels for VB-CABLE routing (immediately stopped; never records audio; live ducking mic-metering is currently a placeholder stub), and temporary plain-text clipboard backup/restore during Paste-mode macros (**non-text clipboard data such as images or copied files may be overwritten and lost**). Built-in **"AI Generate"** runs 100% locally via deterministic keyword rules with zero external API calls.

### 3. Complete Network Activity Disclosure
- **Renderer lockdown**: Packaged builds block all renderer `http://*`, `https://*`, `ws://*`, and `wss://*` outbound requests.
- **Update check (the ONLY outbound request)**: Only in packaged builds **after legal terms acceptance**, the main process makes one lightweight read-only HTTPS GET request ~4 seconds after startup (and when you click *Check for updates*) to `https://github.com/vorlotitude/Music-box/releases/latest/download/latest.yml`. No personal data, telemetry, or machine IDs are uploaded by the app; standard HTTP metadata (IP address and `User-Agent` / updater headers) is handled by GitHub/CDN under GitHub's Privacy Statement. Updates are **never** downloaded or installed without your explicit click.
- **Loopback only (`127.0.0.1`)**: CS2 GSI and LoL LCU stay strictly on localhost.

### 4. Deleting Your Data
Uninstalling preserves user data so upgrades do not erase your rules. To delete everything completely, remove `%APPDATA%\game-music-box\`, `%LOCALAPPDATA%\game-music-box-updater\`, and (if installed) `gamestate_integration_gmb.cfg`.
