/**
 * CS2 Game State Integration config text.
 *
 * CS2 only pushes round/match telemetry to an HTTP endpoint listed in a
 * `gamestate_integration_*.cfg` file inside its own `game/csgo/cfg/` folder.
 * Keeping the template here (core, not the renderer) means the UI's "copy"
 * button and the main process's "write it for me" path always produce the same
 * bytes, and the port/secret always match what the GSI server is listening on.
 */

/** Filename CS2 requires inside `game/csgo/cfg/` (prefix is mandatory). */
export const CS2_CFG_FILENAME = "gamestate_integration_gmb.cfg";

export interface Cs2GsiConfigOptions {
  /** Port the app's GSI server listens on (loopback only). */
  port?: number;
  /** Optional shared secret; CS2 echoes it back as `auth.token`. */
  secret?: string;
}

/** Escapes a value for a VDF/KeyValues quoted string. */
function vdfString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]/g, "");
}

/**
 * The exact contents to save as {@link CS2_CFG_FILENAME}.
 *
 * Requests only the blocks the adapters actually read (map/round/player/all
 * players) so CS2 sends the smallest payload that still supports every rule.
 */
export function buildCs2GsiConfig(options: Cs2GsiConfigOptions = {}): string {
  const port = Number.isFinite(options.port) ? Math.trunc(options.port as number) : 3001;
  const token = vdfString(options.secret ?? "");
  return `"Game Music Box"
{
    "uri"  "http://127.0.0.1:${port}"
    "timeout" "5.0"
    "buffer" "0.1"
    "throttle" "0.1"
    "heartbeat" "10.0"
    "auth"
    {
        "token"              "${token}"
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
        "allplayers_position" "1"
    }
}`;
}
