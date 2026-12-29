# Game Music Box

> **Game Event → Reaction → Music / SFX**

Game Music Box is a Windows background companion app. It watches your game
using legal, publicly documented, non-invasive state interfaces, then
automatically triggers music, sound effects or voice lines you have bound to
in-game events.

The core idea:

```
GAME → EVENT → EMOTION → REACTION → MUSIC
```

You are not playing the music — **the game is scoring your screen.**

---

## Highlights

- **Phase-1 game: CS2** via official **Game State Integration (GSI)**, an
  opt-in HTTP/JSON hook the game exposes. No memory reading, no injection, no
  client modification, no anti-cheat bypass.
- **Cross-game adapter architecture.** `CS2Adapter` translates CS2 state into a
  **Universal Game Event** model. Adding VALORANT / PUBG / Apex / LoL later
  only means adding a new adapter — the music, rule and audio systems never
  change. A second concrete adapter, `LolAdapter` (real LCU transport: lockfile
  discovery + localhost poll in `electron/game/LcuClient`, wired into the main
  process and GameController on a dedicated channel), already plays audio from a
  League GAME_END in a full app-layer test (§3).
- **Music Boxes & Rules.** `WHEN Event + IF conditions THEN play Audio`, with
  priority, cooldown, ducking, volume, random/sequential playback.
- **User-imported local music.** MP3 / WAV / FLAC / OGG / M4A (plus optional
  local audio extraction from user-selected videos into `%APPDATA%\game-music-box\audio\`).
  Direct audio imports store *file references + metadata only* — the app never
  uploads or re-distributes your files, and never bundles third-party copyrighted
  music. Duration is probed from each file's own headers (WAV/FLAC exact, MP3
  VBR/CBR, OGG last-page granule, M4A `moov/mvhd`).
- **Dark, premium, audio-centric UI.** Spotify-style library IA +
  SFX/DAW density + gaming HUD vibes.
- **Local-first & private.** Configuration, rules and game state stay on your
  machine. No telemetry or analytics; packaged builds perform only one
  lightweight read-only version check (`latest.yml` on GitHub Releases) after
  launch and never download or install updates without your click. See
  [`PRIVACY.md`](PRIVACY.md).

---

## 项目简介（中文）

Game Music Box（游戏音乐盒）是一款 Windows 桌面应用：通过 CS2 官方
Game State Integration（GSI）读取对局事件，把回合胜利、回合失败、投掷物、
击杀等事件映射到自己的音乐盒，自动播放本地音频。应用只在本机运行，不上传
数据、不读取游戏内存、不修改游戏客户端。

### 环境要求

- Windows 10 / 11
- Node.js 18 / 20 / 22（推荐 20）
- CS2（可选；配置 GSI 后启用自动触发）

### 安装与运行

```bash
npm install          # 安装依赖（首次会下载 Electron）
npm run dev:app      # 编译主进程并启动应用（使用已构建的界面）
```

修改界面后需要重新构建 renderer：

```bash
npm run build:renderer
```

生产构建（安装包 / 免安装目录，输出到 `release/`）：

```bash
npm run build
npm run build:dir
```

### 测试与检查

```bash
npm test             # 单元与集成测试
npm run typecheck    # 严格 TypeScript 检查
```

CS2 的 GSI 配置文件安装方法见下方 “Enabling CS2 GSI”。

---

## Quick Start (development)

Requirements: **Node.js 18/20/22**, npm.

```bash
npm install          # installs deps (downloads Electron binary on first run)
npm run dev:app      # compile + launch the app (loads the built renderer)
```

If you want React hot-reload in a browser during UI work:

```bash
npm run dev          # concurrently runs Vite (http://localhost:5173) + tsc watch
```

> The app reads `dist/renderer` for its UI. After UI changes run
> `npm run build:renderer` (or `npm run dev:app`) to refresh the view.

### Full production build

```bash
npm run build        # typecheck + renderer + electron + NSIS installer
npm run build:dir    # same but unpacked folder (no installer)
```

Output lands in `release/` (`release/win-unpacked/Game Music Box.exe` for the
unpacked build, `release/*.exe` for the NSIS installer). On a machine without a
code-signing cert, disable certificate auto-discovery to produce an unsigned
build:

```bash
export CSC_IDENTITY_AUTO_DISCOVERY=false   # PowerShell: $env:CSC_IDENTITY_AUTO_DISCOVERY="false"
npm run build
```

---

## Verify & test

```bash
npm test             # unit + integration tests (engines, CS2 adapter, closed loop)
npm run test:watch
npm run typecheck    # strict TS check of renderer + core + electron
```

Status: **247 tests passing** — unit tests (event / rule / audio engines, CS2
adapter incl. GAME_START/END, MATCH_POINT, edge-triggered LOW_HP, MULTIKILL /
KILLSTREAK streak detection, GRENADE_THROW / FLASH_THROW / SMOKE_THROW throw
detection from weapon ammo-reserve drops, and CLUTCH from the opt-in
`allplayers_state` optic, audio router incl. sequential
crossfade and true random selection for `PLAY_RANDOM`, and the cross-game
`LolAdapter` — LCU lockfile discovery + localhost HTTPS poll (`electron/game/
LcuClient`, transport + mapper both unit-tested) mapping the flat game-stats
shape onto GAME_START / GAME_END with win-loss + KDA) plus closed-loop
integration tests that prove the real
pipeline end-to-end with a fake audio backend, application-layer tests
(GameController, incl. sequential handoff, cooldown reset at match boundaries,
notice emission for audio-unavailable / game-disconnect, and playback-history /
recently-played stats for PLAY_AUDIO / PLAY_RANDOM / PLAY_SEQUENTIAL), Music Box
import/export tests, folder-scan IPC tests, notice-host UI tests and UI tests
(§26 hardens: the audio engine also swallows a missing/unavailable *output
device* and resumes playback once it returns — no crash, no active track); UI tests
for Home, Library, Music Boxes, Rules (visual rule builder), Audio, Settings
and Games pages:

```text
CS2 GSI payload → CS2Adapter → EventEngine → RuleEngine → AudioEngine → playback
```

Covered scenarios: binding an asset to a win, silence when unbound, priority
conflict resolution, cooldown blocking (and reset at GAME_START/GAME_END
match boundaries), `winStreak >= 3` conditions, ducking
while the mic is active, rule audio-routing (`SELF_ONLY` / `TEAMMATES` /
`BOTH`) flowing into delivery sinks (speaker vs voice-chat virtual mic), and
`PLAY_SEQUENTIAL` advancing track-by-track on natural end while halting on
interrupt.

### Run the app (smoke test)

```bash
npm run build:renderer && npm run build:electron
npm start            # launches the Electron app
```

The app boots to the Home dashboard, puts an icon in the system tray, and opens
a loopback GSI listener on `127.0.0.1:3001` (configurable). Sending a real CS2
GSI payload to that port is accepted (`HTTP 200`) and logged as "first contact"
without any crash, which verifies the 
`CS2 → GSI → adapter → engine → audio` pipeline is live before a match starts.

---

## Shipping a release & pushing updates

Shipped builds update themselves through **electron-updater + NSIS**. The whole
flow is designed so one person can publish a new version and every installed
copy can pick it up without reinstalling.

### Where updates come from

`electron-builder.config.js` → `publish[0].url`. The app reads it from
`resources/app-update.yml` at runtime, which `build/write-update-config.js`
writes during packaging. Any static HTTPS folder that serves these two files
works:

```
latest.yml
Game-Music-Box-Setup-<version>.exe
```

A public GitHub repo's `releases/latest/download/` URL behaves exactly like such
a folder, which is why the config points to this repository's official Releases
URL (`https://github.com/vorlotitude/Music-box/releases/latest/download`).
**If you fork or redistribute a modified build, you must rename the app and
point `publish[0].url` at your own hosting (or remove it).**

> The feed URL lives inside the package, not in a local config file. That is
> deliberate: if the URL were user-writable, anything able to edit a text file
> could redirect updates to an arbitrary executable.

### Release checklist

```bash
# 1. bump the version (this is what clients compare against)
npm version patch --no-git-tag-version

# 2. build + package (--dir, so the exe can still be stamped)
npm run build:renderer && npm run build:electron
npx electron-builder --dir --config electron-builder.config.js --config.directories.output=release-vN

# 3. stamp icon, then flip fuses (order matters: both rewrite the exe)
node build/stamp-icon.js "release-vN/win-unpacked/Game Music Box.exe"
node build/flip-fuses.js "release-vN/win-unpacked/Game Music Box.exe"

# 4. write app-update.yml (--dir does not create it)
node build/write-update-config.js release-vN/win-unpacked

# 5. build the installer from that folder — this also emits latest.yml
npx electron-builder --prepackaged release-vN/win-unpacked \
  --config electron-builder.config.js --config.directories.output=dist-installer

# 6. publish BOTH files (the .blockmap enables delta downloads; without it the
#    updater falls back to a full download)
gh release create v0.1.1 dist-installer/Game-Music-Box-Setup-0.1.1.exe \
  dist-installer/Game-Music-Box-Setup-0.1.1.exe.blockmap dist-installer/latest.yml \
  --title "v0.1.1" --notes "..."
```

`node build/make-latest-yml.js <installer>` regenerates `latest.yml` with a
fresh hash if you ever need to verify or repair it.

### What the user sees

Settings → **更新 (Updates)**: current version, a *Check for updates* button, and
then exactly one of: *up to date*, *version X available* → *Download update* →
*Restart and install*. Packaged builds perform one quiet read-only version check
(`latest.yml`) ~4 seconds after startup so you see an in-app badge when a new
release ships, and **never download or install anything without your explicit
click**.

Two constraints worth knowing:

- The installer is **per-machine** (`C:\Program Files`), so applying an update
  raises a UAC prompt. That is the price of keeping the app files unwritable for
  standard accounts.
- The **portable ZIP has no updater** (there is no installer to replace). Anyone
  on the portable build must download the new ZIP manually.

---

## Enabling CS2 GSI

Game State Integration is opt-in. Use the app's one-click **"Install CS2 config"** button, or manually create/edit:

```
<Steam>/steamapps/common/Counter-Strike Global Offensive/game/csgo/cfg/gamestate_integration_gmb.cfg
```

with:

```
"Game Music Box"
{
    "uri"  "http://127.0.0.1:3001"
    "timeout" "5.0"
    "buffer" "0.1"
    "throttle" "0.1"
    "heartbeat" "10.0"
    "auth"
    {
        "token"              ""
    }
    "data"
    {
        "provider"           "1"
        "map"                "1"
        "round"              "1"
        "player_id"          "1"
        "player_state"       "1"
        "player_weapons"     "1"
        "player_match_stats" "1"
        "allplayers_id"      "1"
        "allplayers_state"   "1"
        "allplayers_weapons" "1"
        "allplayers_match_stats" "1"
    }
}
```

Restart CS2. Game Music Box listens on **127.0.0.1:3001** and will show
**CS2 · Connected** once the game sends its heartbeat, along with live
`ROUND_WIN` / `ROUND_LOSS` / `PLAYER_KILL` / etc. events.

> Non-invasive by design: GSI only lets the game *push* state to us. We never
> read memory or touch the game process.

---

## Manual event testing (Developer Mode)

In the app, open **Rules → Developer Mode** and fire test events
(`TEST ROUND WIN`, `TEST KILL`, …) to exercise the whole pipeline
`Event → Rule → Audio` without launching CS2, while watching a live event /
rule / audio log.

## Errors never crash the app

Every layer degrades gracefully and the UI surfaces the state (§26): a matched
rule whose audio file is missing shows an **"Audio unavailable"** toast, a lost
game connection shows a **"Game disconnected"** toast, and unbound events are
simply ignored. Audio load/device failures log and end cleanly instead of
throwing. You can tap the toast to dismiss it.

## Persistent runtime log

All runtime activity — GSI first-contact, game process changes, Engine events,
rule matches, and audio decisions — is written to a dated file under the app
user-data directory (`userData/logs/gmb-<YYYY-MM-DD>.log`) in addition to the
in-app Event Log. Rendering logs are forwarded over IPC and never crash the app
if the disk is unavailable. This gives you a traceable record for debugging
matches (Developer Mode / Event logging) outside the UI (§2 / §16).

---

## Architecture (layered)

```
React UI
   ▲  typed IPC bridge (window.gmb)
Application Layer (GameController)
   ▲
Game Adapter Layer (CS2Adapter)  ──► EventEngine ──► RuleEngine ──► AudioEngine
   │                                                                   ▲
Electron Main (GSI server, process monitor, JsonStore, tray)     AudioBackend (Howler/HTML5)
```
- `core/` — game-agnostic engines & adapters (pure TypeScript, unit-tested).
- `electron/` — main process: GSI listener, CS2 process monitor, JSON store,
  tray, and the `appmedia://` scheme for local audio playback.
- `src/` — React renderer (pages, state, theme).

Details in [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md).

---

## Legal, Disclaimer & Privacy / 法律声明、免责声明与隐私

> **重要提示 / IMPORTANT:** 使用、安装或分发本软件前，请先仔细阅读完整法律文件：
> - **[`DISCLAIMER.md`](DISCLAIMER.md)** — 完整法律声明、免责声明与用户使用条款（含反作弊/快捷键宏高风险警示、用户音频版权与直播责任、听力安全、未签名程序与责任限制）
> - **[`PRIVACY.md`](PRIVACY.md)** — 隐私与本地数据声明（完整披露本地存储文件、日志及唯一只读更新检查请求）
> - **[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)** — 第三方开源组件、字体（SIL OFL 1.1）与辅助程序许可声明
> - **[`docs/LEGAL.md`](docs/LEGAL.md)** — 各游戏与功能的工程合规说明矩阵
> - **[`LICENSE`](LICENSE)** — MIT 开源许可证

- **Free & AS-IS**: Provided free of charge under the MIT License without warranty of any kind.
- **No Anti-Cheat Guarantee**: CS2 uses official GSI (`127.0.0.1`), LoL uses unofficial local LCU (`127.0.0.1`), VALORANT uses optional passive window capture (with Safe Mode), and optional **Hotkey Macros** (**OFF by default**, opt-in) use Windows `WH_KEYBOARD_LL` + `SendInput`. **No game or anti-cheat approval is guaranteed — keep Hotkey Macros disabled in competitive/ranked matches and on third-party anti-cheat platforms (FACEIT / 5E / Perfect World / VAC / Vanguard / ACE). All account risks are borne solely by the user.**
- **Zero Bundled Copyrighted Media**: The app does not bundle, host, crawl, download, or distribute third-party copyrighted music or videos. Users bear sole legal responsibility for rights to all media they import, extract, play, route via virtual mic, or stream.
- **No Affiliation**: Independent open-source project; not affiliated with, endorsed by, or authorized by Valve, Riot Games, Tencent, Perfect World, 5E, FACEIT, Microsoft, or VB-Audio. All trademarks belong to their respective owners.
- **Official Downloads Only**: Download installers exclusively from [GitHub Releases](https://github.com/vorlotitude/Music-box/releases) and verify SHA-512 checksums against `latest.yml`.

---

## License

MIT — see [`LICENSE`](LICENSE) and [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).