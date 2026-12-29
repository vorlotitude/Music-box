# Game Music Box — Legal & Engineering Compliance Notes

> **Document role:** This file records per-game and per-feature **engineering compliance posture** for maintainers and reviewers. For binding user-facing legal terms, risk disclosures, privacy practices, and open-source attributions, see:
> - [`DISCLAIMER.md`](../DISCLAIMER.md) — Legal Notice, Disclaimer & Terms of Use (Chinese + English)
> - [`PRIVACY.md`](../PRIVACY.md) — Privacy & Local-Data Notice (Chinese + English)
> - [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md) — Open-Source Licenses & Font Attributions (MIT / ISC / SIL OFL 1.1 / Chromium)
> - [`LICENSE`](../LICENSE) — MIT License

---

## 0. Product positioning & anti-cheat stance

Game Music Box is a **game companion / accessibility / entertainment utility**, **not a cheat**. The codebase refuses, by design:

- DLL injection into game processes,
- reading or writing game-process memory,
- hooking internal game engine or DirectX/Vulkan rendering functions,
- modifying game executables, libraries, or core client binaries,
- bypassing anti-cheat, EULA, ToS, or platform API restrictions.

**Important honesty rule:** Never claim "100% safe" or guarantee anti-cheat approval for any game or platform. Every feature must accurately disclose its real OS APIs, and every user assumes sole responsibility for complying with current game/platform terms.

---

## 1. Per-game & per-feature compliance matrix

### CS2 (Valve)

| Item | Status / Note |
| --- | --- |
| Supported interface | **Game State Integration (GSI)** — Valve's documented opt-in local HTTP/JSON push on `127.0.0.1`, plus OS process-name check (`Get-Process`). |
| File writes | Optional, user-initiated write of plaintext `gamestate_integration_gmb.cfg` into the CS2 `cfg` directory (after reading `HKCU\Software\Valve\Steam\SteamPath`, common Steam library paths, and `libraryfolders.vdf`). Unused `allplayers_position` is omitted for data minimization. Never touches game binaries or memory. |
| Terms checked | GSI is a publicly documented interface. No case-specific endorsement from Valve has been obtained; users must follow current Valve / Steam / third-party platform (FACEIT, 5E, Perfect World) terms. |
| Anti-cheat considerations | GSI listener is passive loopback HTTP; floating soundboard uses a standard topmost OS window without injection. **Caution:** if the user also enables optional **Hotkey Macros** (see §2), competitive platforms may prohibit macro/input-emulation tools. |
| Data collected | Read-only game state parsed in memory; diagnostic logs stored locally under `userData/logs`. Never uploaded. |
| Known limitations | GSI updates at engine tick/throttle granularity; some events (e.g. exact kill victim or exact flash origin) are not exposed and some timings are inferred. |

### League of Legends (Riot Games / Tencent)

| Item | Status / Note |
| --- | --- |
| Supported interface | **League Client Update (LCU) local API** — reads the client's local ephemeral `lockfile` and sends read-only HTTPS GET requests to `127.0.0.1:<port>` (active in `electron/game/LcuClient.ts`). |
| Terms checked | **Community-documented, unofficial local client interface** — not an official support contract from Riot Games or Tencent, and may change or be restricted without notice. |
| Anti-cheat considerations | Read-only localhost client queries only; no memory reading, no DLL injection, no game-file modification. No guarantee of permanent compatibility with Riot Vanguard or Tencent ACE policies. |
| Data collected | Read-only gameflow phase and end-of-game stats processed in memory; never uploaded. |
| Known limitations | Covers client-level `GAME_START` / `GAME_END` (win/loss + KDA) rather than sub-second in-match live events. |

### VALORANT (Riot Games / Tencent — CN client)

| Item | Status / Note |
| --- | --- |
| Supported interface | **Passive screen capture** of the single window explicitly selected by the user (Windows Graphics Capture via Electron `desktopCapturer` / `getDisplayMedia`) + local in-memory template matching. No game API or process memory access. |
| Terms checked | Not formally re-verified for every client build. Users must follow current Riot Games / Tencent / Vanguard / ACE terms for their region. |
| Anti-cheat considerations | Read-only and hands-off: no injection, no memory reads, no driver install, no network capture, no game-file changes, no drawing over the game. While a VALORANT window title is detected (`ValorantWindowMonitor`), **Safe Mode** automatically unregisters global shortcuts, hides the always-on-top soundboard, and disables Hotkey Macros (unhooking `WH_KEYBOARD_LL`). |
| Data collected | Local-only: calibrated HUD probe rectangles and cropped template thumbnails stored in Chromium `localStorage`; video frames stay in memory and are discarded immediately (never recorded or uploaded). |
| Known limitations | Detection accuracy depends on resolution/HUD calibration. Neither Vanguard nor Tencent ACE can be guaranteed safe for every configuration — always validate in the practice range or a custom game first. |

### Future titles (planning — NOT implemented)

- **PUBG / Apex Legends** — no adapter implemented. Any future adapter must use a public/documented state interface or passive capture under the same non-invasive constraints, and must undergo terms review before shipping.

---

## 2. Hotkey Macros (Optional High-Risk Feature)

| Item | Accurate Technical Disclosure |
| --- | --- |
| Scope & intent | **Disabled by default (`macrosEnabled: false`, strict opt-in).** User-created key sequences / quick-chat helpers (`electron/macro/keySender.ts`, `MacroManager.ts`). Intended solely for non-competitive chat/utility convenience — **not** for cheating, recoil control, aiming, or movement automation. |
| OS APIs actually used | Only after legal terms acceptance and explicit user opt-in with >= 1 active macro (outside VALORANT Safe Mode), writes `%TEMP%\gmb-macro-worker-<pid>.ps1` (cleaned up on exit/restart) and spawns a hidden Windows `powershell.exe -ExecutionPolicy Bypass` + inline C# Win32 helper calling: `SetWindowsHookEx(WH_KEYBOARD_LL)`, `SendInput` (`KEYEVENTF_SCANCODE` & `KEYEVENTF_UNICODE`), temporary plain-text `Clipboard.GetText` / `SetDataObject` save-and-restore in Paste mode (**non-text clipboard data such as images/files may be overwritten**), and `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION)` + `OpenProcessToken` / `GetTokenInformation` (solely for UIPI elevation detection; never reads or writes process memory). Auto-respawns if unexpectedly terminated while armed. |
| Safety guardrails | Gated behind main-process legal acceptance (`CURRENT_LEGAL_VERSION`), OFF by default, unhooked and disabled while VALORANT Safe Mode is active (note: 5-second window-title poll has an inherent detection window; users should manually keep macros OFF before launching VALORANT), when no macros are enabled, when recording keys, or while the Game Music Box window itself is focused. Ignores synthetic `LLKHF_INJECTED` events. |
| Anti-cheat & security risks | **HIGH RISK:** Competitive platforms and anti-cheats (VAC, FACEIT, 5E, Perfect World, Vanguard, ACE, BattlEye, EAC) may prohibit **any** macro or input-emulation software (even chat macros). Antivirus/EDR tools may also heuristically flag inline C# PowerShell scripts using `WH_KEYBOARD_LL` / `SendInput`. Users are prominently warned in-app (`MacrosPage.tsx`) and in `DISCLAIMER.md` to disable macros in competitive matches and assume 100% of account/ban risk. |

---

## 3. User-imported audio & video extraction

- **Local Audio Import**: Users pick local audio files via native file/folder dialogs. The app stores **local file paths and metadata only** and never uploads, hosts, or redistributes them.
- **Local Video Audio Extraction ("From Video")**: When explicitly invoked by the user, the app decodes the audio track of the user's local video file strictly on-device (`src/audio/videoExtract.ts`) and saves a local PCM `.wav` copy into `%APPDATA%\game-music-box\audio\` (`gmb:audio:save-extracted`) solely for local playback. It is never uploaded or redistributed.
- **Export / Import (`.gmb.json`)**: Contains only box metadata and rule definitions — never audio files.
- **Zero bundled copyrighted media**: The app does not crawl, stream, download, or bundle third-party copyrighted music or videos. Users bear sole legal responsibility for rights/licenses to all audio, video, cover images, voice-chat transmissions, and livestream broadcasts.

---

## 4. Future official Music Packs — license attribution fields

If official music packs are ever shipped, every track must carry verified licensing metadata (`core/src/pack/TrackLicense.ts`: Track, Artist, Album, Copyright Owner, License Type, Territory, Start/End Date, Commercial Use, Distribution, Synchronization, and Public Performance / Communication Rights) confirmed by qualified legal counsel before displaying "Licensed for Game Music Box".

---

## 5. Virtual microphone, hearing safety & third-party drivers

- Virtual-mic routing (`TEAMMATES` / `BOTH`) requires an **independent, separately installed third-party Windows loopback driver** (such as VB-Audio CABLE). Game Music Box does not bundle, redistribute, endorse, or warrant any third-party driver; users must comply with the driver vendor's own license and game/community voice-chat conduct rules.
- **Audio & hearing safety**: Users are warned to test at low volume before wearing headphones and avoid acoustic feedback loops between speakers and virtual microphone devices.

---

## 6. Privacy, local storage & auto-update network disclosure

- **Local-first & consent-gated startup**: No background monitors (CS2 GSI, `powershell.exe -ExecutionPolicy Bypass` `Get-Process`, LoL LCU, VALORANT window poll), login items (`HKCU\...\Run`), hotkeys, macros, or auto-update checks start until the user accepts `CURRENT_LEGAL_VERSION` in-app. Audio references, extracted WAVs, JSON store, local logs (`userData/logs/gmb-YYYY-MM-DD.log`, capped at 5 MB/day), update cache (`%LOCALAPPDATA%\game-music-box-updater\`), and VALORANT HUD templates (`localStorage`) stay strictly on the user's device. Uninstalling preserves `userData` (`deleteAppDataOnUninstall: false`).
- **Renderer permissions & network lockdown**: Packaged builds block all renderer `http://*`, `https://*`, `ws://*`, and `wss://*` outbound requests (`hardenForDistribution`), restrict `media` / `display-capture` to local `file:` URLs, briefly invoke `getUserMedia({ audio: true })` only to unlock `enumerateDevices()` labels for VB-CABLE routing (immediately stopped; live ducking mic metering is currently a placeholder stub), and synthesize a single benign `"X"` input event inside the app's own Chromium window (`gmb:grant-activation`) solely to satisfy Chromium's `setSinkId` user-gesture requirement.
- **Auto-updater (the ONLY outbound request)**: Only after legal acceptance, packaged builds execute one lightweight read-only HTTPS GET check ~4 seconds after startup (and on manual user click) to `https://github.com/vorlotitude/Music-box/releases/latest/download/latest.yml`. No telemetry or personal identifiers are uploaded by the app; standard HTTP metadata (IP and `User-Agent`) is governed by GitHub's Privacy Statement. Downloads and installations (which trigger Windows UAC via bundled `elevate.exe`) never happen without explicit user clicks.
- **Binary hardening note**: `build/flip-fuses.js` leaves `EnableEmbeddedAsarIntegrityValidation: false` and `GrantFileProtocolExtraPrivileges: true` due to an Electron 45 `ERR_FILE_NOT_FOUND` constraint; packaged releases are currently unsigned and rely on Windows per-machine `Program Files` ACLs rather than commercial Authenticode signing.
- **Built-in "AI Generate"**: Deterministic local keyword matcher (`core/src/ai/promptToMusicBox.ts`) — zero cloud API calls, zero data egress.

---

## 7. Open-source & asset license compliance

- Project source code: **MIT License** (`LICENSE`). Trademark rights to "Game Music Box" / app branding are NOT granted by MIT; forks must rename and change/remove the official update feed URL.
- Bundled third-party components: WebGL glass code (`bilalgursen/liquid-glass`, `0kzh/glisse`, `Glass-HQ/liquid-glass`, `iyinchao/liquid-glass-studio` — MIT), fonts (**Inter** & **Sora** — **SIL OFL 1.1**), **`elevate.exe`** (Johannes Passing — MIT), and runtime/transitive npm dependencies (**MIT**, **ISC** for `lucide-react`/`semver`/`graceful-fs`/`at-least-node`, **Python-2.0** for `argparse`, **BlueOak-1.0.0** for `sax`) are documented in [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md) and bundled into `resources/legal/` in packaged installers (`electron-builder.config.js`).
- Installer & in-app clickwrap: NSIS displays [`build/installer-license.txt`](../build/installer-license.txt) requiring explicit user acceptance before installation, and both the renderer UI and Electron main process enforce acceptance of `CURRENT_LEGAL_VERSION` before any background monitoring, macros, floating soundboard, or update checks start.
