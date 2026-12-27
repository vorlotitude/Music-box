/**
 * "Write the CS2 GSI config for me" — the one-time setup step, done by the app.
 *
 * CS2 reads `gamestate_integration_*.cfg` from its own install folder, so the
 * file has to land inside Steam's library. This module finds that folder
 * (registry -> libraryfolders.vdf -> drive scan), writes the config, and reports
 * exactly what happened. It is a plain text file: no injection, no memory
 * reads, nothing that touches the game process.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  buildCs2GsiConfig,
  CS2_CFG_FILENAME,
  type Cs2GsiConfigOptions,
} from "../../core/src/adapters/cs2/gsiConfig";

/** Relative path from a Steam library root to CS2's cfg folder. */
const CS2_CFG_SUBPATH = [
  "steamapps",
  "common",
  "Counter-Strike Global Offensive",
  "game",
  "csgo",
  "cfg",
];

export type Cs2InstallResult =
  | { ok: true; path: string; cfgDir: string }
  | {
      ok: false;
      reason: "notFound" | "denied" | "error";
      message?: string;
      /** Directories that were probed, for "save it here yourself" guidance. */
      searched: string[];
    };

function uniq(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/** `HKCU\Software\Valve\Steam\SteamPath` — the canonical Steam install root. */
function registrySteamPath(): string | null {
  try {
    const out = execFileSync(
      "reg",
      ["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"],
      { encoding: "utf8", windowsHide: true, timeout: 1500 },
    );
    const m = out.match(/SteamPath\s+REG_SZ\s+(.+)/i);
    if (!m) return null;
    const value = m[1].trim();
    return value ? path.normalize(value) : null;
  } catch {
    return null;
  }
}

/** Steam roots we can guess without the registry (covers most installs). */
function guessedSteamRoots(): string[] {
  const roots: string[] = [];
  const pf86 = process.env["ProgramFiles(x86)"];
  const pf = process.env["ProgramFiles"];
  if (pf86) roots.push(path.join(pf86, "Steam"));
  if (pf) roots.push(path.join(pf, "Steam"));
  // Secondary libraries are often plain `<drive>:\SteamLibrary` / `<drive>:\Steam`.
  for (const letter of "CDEFGHIJKLMNOPQRSTUVWXYZ") {
    roots.push(`${letter}:\\Steam`, `${letter}:\\SteamLibrary`);
    if (pf86) roots.push(`${letter}:\\${path.basename(pf86)}\\Steam`);
  }
  return roots;
}

/** Extra library roots listed in `<steam>/steamapps/libraryfolders.vdf`. */
function libraryRootsOf(steamRoot: string): string[] {
  const vdf = path.join(steamRoot, "steamapps", "libraryfolders.vdf");
  try {
    const text = fs.readFileSync(vdf, "utf8");
    const found = text.match(/"path"\s+"([^"]+)"/gi) ?? [];
    return found
      .map((line) => line.replace(/^"path"\s+"/i, "").replace(/"$/, ""))
      .map((p) => p.replace(/\\\\/g, "\\"))
      .filter(Boolean)
      .map((p) => path.normalize(p));
  } catch {
    return [];
  }
}

/** Expands Steam roots into every library root they know about. */
function librariesOf(roots: string[]): string[] {
  return uniq(
    roots.flatMap((root) => {
      const out = [root];
      if (fs.existsSync(root)) out.push(...libraryRootsOf(root));
      return out;
    }),
  );
}

/** Every plausible `game/csgo/cfg` location on this machine. */
export function cs2CfgCandidates(): string[] {
  // Explicit override first — also what the tests drive.
  const override = process.env.GMB_CS2_CFG_DIR;
  if (override && override.trim()) return [path.normalize(override.trim())];

  const guessed = librariesOf(uniq(guessedSteamRoots()));
  const guessedDirs = guessed.map((lib) => path.join(lib, ...CS2_CFG_SUBPATH));
  if (guessedDirs.some((dir) => existsDir(dir) || existsDir(path.dirname(dir)))) {
    return guessedDirs;
  }

  // Nothing in the usual places: fall back to the registry for a custom install
  // path. `reg.exe` can be blocked by policy, so this is best-effort only and
  // runs after the cheap filesystem probe has already failed.
  const registered = registrySteamPath();
  if (!registered) return guessedDirs;
  const fromRegistry = librariesOf([registered]).map((lib) =>
    path.join(lib, ...CS2_CFG_SUBPATH),
  );
  return uniq([...guessedDirs, ...fromRegistry]);
}

function existsDir(dir: string): boolean {
  try {
    return fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Locates CS2's cfg folder. Accepts a library root whose `game/csgo` exists even
 * if `cfg` has not been created yet (CS2 is happy with a freshly made folder).
 */
export function findCs2CfgDir(candidates = cs2CfgCandidates()): string | null {
  for (const dir of candidates) {
    try {
      if (fs.statSync(dir).isDirectory()) return dir;
    } catch {
      // `cfg` missing but the game is installed -> create it on write.
      const gameDir = path.dirname(dir);
      try {
        if (fs.statSync(gameDir).isDirectory()) return dir;
      } catch {
        /* keep looking */
      }
    }
  }
  return null;
}

/** Writes {@link CS2_CFG_FILENAME} into the discovered cfg folder. */
export function installCs2Config(options: Cs2GsiConfigOptions = {}): Cs2InstallResult {
  const candidates = cs2CfgCandidates();
  const cfgDir = findCs2CfgDir(candidates);
  if (!cfgDir) return { ok: false, reason: "notFound", searched: candidates };

  return writeCs2ConfigToCfgDir(cfgDir, options);
}

/**
 * Resolve any user-selected folder (Steam root, SteamLibrary, CS2 root,
 * `game/csgo`, or `game/csgo/cfg`) to the concrete `cfg` folder.
 */
export function resolveCs2CfgDirFromSelection(selectedDir: string): string {
  const clean = path.normalize(selectedDir.trim());
  const lower = clean.toLowerCase();
  if (lower.endsWith(`${path.sep}game${path.sep}csgo${path.sep}cfg`) || path.basename(lower) === "cfg") {
    return clean;
  }
  if (lower.endsWith(`${path.sep}game${path.sep}csgo`) || path.basename(lower) === "csgo") {
    return path.join(clean, "cfg");
  }
  const directGameCsgo = path.join(clean, "game", "csgo");
  if (existsDir(directGameCsgo) || existsDir(path.join(clean, "game"))) {
    return path.join(directGameCsgo, "cfg");
  }
  const steamSub = path.join(clean, ...CS2_CFG_SUBPATH);
  if (existsDir(steamSub) || existsDir(path.dirname(steamSub))) {
    return steamSub;
  }
  const commonSub = path.join(clean, "Counter-Strike Global Offensive", "game", "csgo");
  if (existsDir(commonSub)) {
    return path.join(commonSub, "cfg");
  }
  // Fall back to writing directly inside the folder the user explicitly picked.
  return clean;
}

/** Writes {@link CS2_CFG_FILENAME} into a user-chosen CS2 / cfg directory. */
export function installCs2ConfigToDir(
  selectedDir: string,
  options: Cs2GsiConfigOptions = {},
): Cs2InstallResult {
  const cfgDir = resolveCs2CfgDirFromSelection(selectedDir);
  return writeCs2ConfigToCfgDir(cfgDir, options);
}

function writeCs2ConfigToCfgDir(
  cfgDir: string,
  options: Cs2GsiConfigOptions,
): Cs2InstallResult {
  const target = path.join(cfgDir, CS2_CFG_FILENAME);
  try {
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.writeFileSync(target, buildCs2GsiConfig(options), "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    const denied = code === "EACCES" || code === "EPERM" || code === "EROFS";
    return {
      ok: false,
      reason: denied ? "denied" : "error",
      message: err instanceof Error ? err.message : String(err),
      searched: [cfgDir],
    };
  }
  return { ok: true, path: target, cfgDir };
}
