import { desktopCapturer } from "electron";
import { isOwnWindowName } from "./valorantWindow";

/**
 * Window capture plumbing.
 *
 * The renderer may only capture the exact window the user selected via IPC.
 * `setDisplayMediaRequestHandler` in main resolves that selection, so a
 * compromised renderer cannot silently start capturing another window.
 */

export interface CaptureWindowInfo {
  id: string;
  name: string;
  /** Small preview data URL shown in the calibration picker. */
  thumbnail: string;
}

let selectedSourceId: string | null = null;

export function setCaptureSourceId(id: string | null): void {
  selectedSourceId = typeof id === "string" && id.length > 0 ? id : null;
}

export function getCaptureSourceId(): string | null {
  return selectedSourceId;
}

/** List capturable windows (titles + tiny previews), excluding our own UI. */
export async function listCaptureWindows(): Promise<CaptureWindowInfo[]> {
  const sources = await desktopCapturer.getSources({
    types: ["window"],
    thumbnailSize: { width: 320, height: 180 },
    fetchWindowIcons: false,
  });
  return sources
    .filter((s) => s.name.trim().length > 0 && !isOwnWindowName(s.name))
    .map((s) => ({
      id: s.id,
      name: s.name,
      thumbnail: s.thumbnail.isEmpty() ? "" : s.thumbnail.toDataURL(),
    }));
}

/** Resolve the user-selected window into a capture source, if still present. */
export async function resolveSelectedCaptureSource(): Promise<Electron.DesktopCapturerSource | null> {
  if (!selectedSourceId) return null;
  const sources = await desktopCapturer.getSources({
    types: ["window"],
    thumbnailSize: { width: 0, height: 0 },
    fetchWindowIcons: false,
  });
  return sources.find((s) => s.id === selectedSourceId) ?? null;
}
