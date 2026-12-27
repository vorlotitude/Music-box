/**
 * VALORANT window matching (pure helpers).
 *
 * Detection only looks at window titles exposed by the OS. It does not inspect
 * the game process, its memory or its files — the lightest possible footprint
 * for "is the game window up?".
 */

/** Global client titles include "VALORANT" and the Chinese "无畏契约". */
export const VALORANT_WINDOW_PATTERN = /valorant|无畏契约/i;

/** The app's own windows must never be mistaken for the game. */
export const OWN_WINDOW_PATTERN = /game music box|soundboard/i;

export function isValorantWindowName(name: string | undefined | null): boolean {
  return typeof name === "string" && VALORANT_WINDOW_PATTERN.test(name);
}

export function isOwnWindowName(name: string | undefined | null): boolean {
  return typeof name === "string" && OWN_WINDOW_PATTERN.test(name.trim());
}

/** The first non-empty source whose title looks like the game window. */
export function pickValorantWindow<T extends { name: string }>(
  sources: readonly T[],
): T | undefined {
  return sources.find(
    (s) => s.name.trim().length > 0 && isValorantWindowName(s.name) && !isOwnWindowName(s.name),
  );
}
