import { desktopCapturer } from "electron";
import { isValorantWindowName } from "./valorantWindow";

/**
 * Polls the OS window list for a VALORANT window.
 *
 * Only titles are read. This deliberately avoids process scanning / memory
 * inspection, and powers the app's safe mode: while the game is up, global
 * hotkeys and the always-on-top overlay are disabled so the companion cannot
 * interfere with the game window.
 */
export class ValorantWindowMonitor {
  private timer: ReturnType<typeof setInterval> | null = null;
  private polling = false;
  private last: boolean | null = null;

  constructor(
    private onChange: (detected: boolean) => void,
    private onError?: (err: Error) => void,
  ) {}

  start(intervalMs = 5000): void {
    if (this.timer) return;
    this.timer = setInterval(() => void this.poll(), intervalMs);
    void this.poll();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async poll(): Promise<void> {
    if (this.polling) return;
    this.polling = true;
    try {
      const sources = await desktopCapturer.getSources({
        types: ["window"],
        thumbnailSize: { width: 0, height: 0 },
        fetchWindowIcons: false,
      });
      const detected = sources.some((s) => isValorantWindowName(s.name));
      if (detected !== this.last) {
        this.last = detected;
        this.onChange(detected);
      }
    } catch (e) {
      this.onError?.(e as Error);
    } finally {
      this.polling = false;
    }
  }
}
