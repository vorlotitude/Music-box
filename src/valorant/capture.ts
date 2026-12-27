import { bridge } from "../bridge";
import type { ValorantObservation } from "@core/adapters/valorant/ValorantAdapter";
import {
  getProfileFor,
  hasCalibratedProfile,
  loadGrayFromDataUrl,
  loadProfileSet,
  PROBE_KINDS,
  type ValorantProfileSet,
} from "./profile";
import { inspectFrame, type InspectResult, type LoadedProbe } from "./inspect";

export interface CaptureWindowInfo {
  id: string;
  name: string;
  /** Small preview PNG data URL (same-origin, never leaves the machine). */
  thumbnail: string;
}

export interface ValorantCaptureStatus {
  state: "idle" | "starting" | "running" | "error";
  fps: number;
  width?: number;
  height?: number;
  sourceName?: string;
  /** A matching calibration profile for the current resolution was loaded. */
  calibrated: boolean;
  message?: string;
}

export interface StartCaptureOptions {
  sourceId: string;
  sourceName?: string;
  /** Calibration mode: allow capture before any probe has been saved. */
  allowUncalibrated?: boolean;
}

const FPS = 5;
const LAST_WINDOW_KEY = "gmb.valorant.lastWindowName";

/**
 * Passive VALORANT capture service.
 *
 * Uses Electron's window capture (getDisplayMedia backed by a main-process
 * handler that only serves the window the user explicitly picked). Frames stay
 * in this renderer: they are cropped to the calibrated probes and immediately
 * discarded. Nothing is recorded, uploaded or written to disk.
 */
class ValorantCaptureService {
  private video: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;
  private status: ValorantCaptureStatus = {
    state: "idle",
    fps: FPS,
    calibrated: false,
  };
  private profiles: ValorantProfileSet = loadProfileSet();
  private loadedProbes: LoadedProbe[] = [];
  private observers = new Set<(observation: ValorantObservation) => void>();
  private statusListeners = new Set<(status: ValorantCaptureStatus) => void>();
  private lastInspect: InspectResult | null = null;
  private selectedSourceId: string | null = null;
  private selectedSourceName: string | undefined;

  setObserver(cb: ((observation: ValorantObservation) => void) | null): void {
    this.observers.clear();
    if (cb) this.observers.add(cb);
  }

  subscribe(cb: (status: ValorantCaptureStatus) => void): () => void {
    this.statusListeners.add(cb);
    cb(this.status);
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  getStatus(): ValorantCaptureStatus {
    return this.status;
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  getLastInspect(): InspectResult | null {
    return this.lastInspect;
  }

  isRunning(): boolean {
    return this.status.state === "running";
  }

  /** Re-read calibration from storage (after saving probes). */
  async reloadProfiles(): Promise<void> {
    this.profiles = loadProfileSet();
    if (this.status.state === "running" && this.status.width && this.status.height) {
      await this.loadProbes(this.status.width, this.status.height);
      this.setStatus({ calibrated: this.loadedProbes.length > 0 });
    }
  }

  /** Start the app-level capture using a detected VALORANT window. */
  async startAuto(): Promise<void> {
    const windows = await bridge.listCaptureWindows();
    if (!windows.length) throw new Error("No capturable windows were found.");
    const preferred =
      typeof localStorage !== "undefined" ? localStorage.getItem(LAST_WINDOW_KEY) : null;
    const match =
      (preferred ? windows.find((w) => w.name === preferred) : undefined) ??
      windows.find((w) => /valorant|无畏契约/i.test(w.name));
    if (!match) throw new Error("VALORANT window not found. Open the game first.");
    if (!hasCalibratedProfile(loadProfileSet())) {
      throw new Error("No calibration profile yet. Finish calibration first.");
    }
    await this.start({ sourceId: match.id, sourceName: match.name });
  }

  async start(opts: StartCaptureOptions): Promise<void> {
    if (this.status.state === "running" || this.status.state === "starting") return;
    this.selectedSourceId = opts.sourceId;
    this.selectedSourceName = opts.sourceName;
    this.setStatus({ state: "starting", message: undefined, calibrated: false });

    let stream: MediaStream | null = null;
    try {
      await bridge.selectCaptureSource(opts.sourceId);
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: FPS },
        audio: false,
      });
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();

      const size = await waitForVideoSize(video);
      const profile = getProfileFor(this.profiles, size.width, size.height);
      if (!profile && !opts.allowUncalibrated) {
        throw new Error(
          `No calibration for ${size.width}×${size.height}. Open setup and calibrate this resolution first.`,
        );
      }

      const canvas = document.createElement("canvas");
      canvas.width = size.width;
      canvas.height = size.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Canvas is unavailable in this renderer.");

      this.video = video;
      this.stream = stream;
      this.canvas = canvas;
      this.ctx = ctx;
      this.lastInspect = null;
      this.loadedProbes = [];
      if (profile) await this.loadProbes(size.width, size.height);

      // If the user revokes the capture from the OS UI, stop cleanly.
      for (const track of stream.getVideoTracks()) {
        track.addEventListener("ended", () => this.stop());
      }

      this.timer = setInterval(() => void this.tick(), Math.round(1000 / FPS));
      if (this.selectedSourceName) {
        try {
          localStorage.setItem(LAST_WINDOW_KEY, this.selectedSourceName);
        } catch {
          /* storage unavailable */
        }
      }
      this.setStatus({
        state: "running",
        width: size.width,
        height: size.height,
        sourceName: opts.sourceName,
        calibrated: this.loadedProbes.length > 0,
        message: profile ? undefined : "No calibration for this resolution yet.",
      });
    } catch (err) {
      try {
        stream?.getTracks().forEach((t) => t.stop());
      } catch {
        /* noop */
      }
      this.resetCapture();
      this.setStatus({
        state: "error",
        calibrated: false,
        message: (err as Error).message || "Capture failed.",
      });
    }
  }

  stop(): void {
    const wasRunning = this.status.state === "running";
    this.resetCapture();
    this.setStatus({
      state: "idle",
      width: undefined,
      height: undefined,
      sourceName: undefined,
      calibrated: false,
      message: undefined,
    });
    if (wasRunning) {
      // Tell the adapter the session ended so GAME_END can fire.
      for (const cb of this.observers) cb({ inGame: false });
    }
  }

  /** Freeze the current frame for region calibration (full-res PNG + pixels). */
  snapshot(): { dataUrl: string; frame: ImageData; width: number; height: number } | null {
    const video = this.video;
    const canvas = this.canvas;
    const ctx = this.ctx;
    if (!video || !canvas || !ctx || video.readyState < 2) return null;
    try {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return {
        dataUrl: canvas.toDataURL("image/png"),
        frame,
        width: canvas.width,
        height: canvas.height,
      };
    } catch {
      return null;
    }
  }

  private async loadProbes(width: number, height: number): Promise<void> {
    this.loadedProbes = [];
    const profile = getProfileFor(this.profiles, width, height);
    if (!profile) return;
    for (const kind of PROBE_KINDS) {
      const probe = profile.probes[kind];
      if (!probe) continue;
      const gray = await loadGrayFromDataUrl(probe.template);
      if (!gray) continue;
      this.loadedProbes.push({
        kind,
        region: probe.region,
        threshold: probe.threshold,
        template: gray,
      });
    }
  }

  private async tick(): Promise<void> {
    if (this.busy) return;
    if (!this.video || !this.canvas || !this.ctx) return;
    if (this.video.readyState < 2) return;
    if (!this.loadedProbes.length) return;
    this.busy = true;
    try {
      this.ctx.drawImage(this.video, 0, 0, this.canvas.width, this.canvas.height);
      const frame = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
      const result = inspectFrame(frame, this.loadedProbes);
      this.lastInspect = result;
      for (const cb of this.observers) cb(result.observation);
    } catch {
      // A transient frame read failure must never stop the loop.
    } finally {
      this.busy = false;
    }
  }

  private resetCapture(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    try {
      this.stream?.getTracks().forEach((t) => t.stop());
    } catch {
      /* noop */
    }
    if (this.video) {
      this.video.srcObject = null;
    }
    this.stream = null;
    this.video = null;
    this.canvas = null;
    this.ctx = null;
    this.loadedProbes = [];
    this.lastInspect = null;
    this.selectedSourceId = null;
  }

  private setStatus(patch: Partial<ValorantCaptureStatus>): void {
    this.status = { ...this.status, ...patch, fps: FPS };
    for (const cb of this.statusListeners) cb(this.status);
  }
}

/** Wait until a playing video reports its intrinsic size. */
async function waitForVideoSize(video: HTMLVideoElement): Promise<{ width: number; height: number }> {
  const deadline = Date.now() + 5000;
  while ((!video.videoWidth || !video.videoHeight) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (!video.videoWidth || !video.videoHeight) {
    throw new Error("The selected window did not provide a video frame.");
  }
  return { width: video.videoWidth, height: video.videoHeight };
}

export const valorantCapture = new ValorantCaptureService();
