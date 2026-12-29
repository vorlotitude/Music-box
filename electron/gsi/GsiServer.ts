import http, { IncomingMessage, ServerResponse, Server } from "node:http";

/**
 * CS2 Game State Integration HTTP listener.
 *
 * CS2 posts a JSON snapshot to http://127.0.0.1:<port> (any path) roughly each
 * GSI tick once the user places a gamestate_integration_gmb.cfg in their cfg
 * folder. We only listen on loopback and never expose external endpoints.
 *
 * This uses Valve's publicly documented GSI interface: no injection and no
 * memory reading. (No third-party tool can guarantee future anti-cheat policy.)
 */
export interface GsiServerCallbacks {
  onPayload: (body: Record<string, unknown>) => void;
  onFirstContact?: () => void;
  onError?: (err: Error) => void;
}

const MAX_BODY = 4 * 1024 * 1024; // 4 MB safety cap
const WINDOW_MS = 1000;
const MAX_REQUESTS_PER_WINDOW = 20;

export class GsiServer {
  private server: Server | null = null;
  private port: number;
  private received = false;
  private callbacks: GsiServerCallbacks;
  private sharedSecret?: string;
  private windowStarted = Date.now();
  private requestsInWindow = 0;

  constructor(port: number, callbacks: GsiServerCallbacks, sharedSecret?: string) {
    this.port = port;
    this.callbacks = callbacks;
    this.sharedSecret = sharedSecret?.trim() || undefined;
  }

  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => this.handle(req, res));
      this.server.on("error", (err) => {
        this.callbacks.onError?.(err);
        reject(err);
      });
      this.server.listen(this.port, "127.0.0.1", () => {
        resolve();
      });
    });
  }

  stop(): Promise<void> {
    return new Promise((resolve) => {
      const server = this.server;
      if (!server) return resolve();
      this.server = null;
      server.close(() => resolve());
    });
  }

  get isRunning(): boolean {
    return this.server !== null;
  }

  get lastContacted(): boolean {
    return this.received;
  }

  private handle(req: IncomingMessage, res: ServerResponse): void {
    const now = Date.now();
    if (now - this.windowStarted >= WINDOW_MS) { this.windowStarted = now; this.requestsInWindow = 0; }
    if (++this.requestsInWindow > MAX_REQUESTS_PER_WINDOW) { res.writeHead(429); res.end(); req.resume(); return; }
    if (req.method !== "POST") {
      res.writeHead(405, { "Content-Type": "text/plain" });
      res.end("GSI listener expects POST");
      return;
    }
    if (this.sharedSecret && req.headers["x-gmb-token"] !== this.sharedSecret) {
      res.writeHead(401); res.end("Unauthorized"); req.resume(); return;
    }
    const contentType = req.headers["content-type"];
    if (contentType && !contentType.toLowerCase().startsWith("application/json")) { res.writeHead(415); res.end(); req.resume(); return; }
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        // Too large => drop so we stay harmless; don't let it crash us.
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("OK");
      try {
        const raw = Buffer.concat(chunks).toString("utf-8");
        const body: unknown = JSON.parse(raw);
        if (!body || typeof body !== "object" || Array.isArray(body)) return;
        const record = body as Record<string, unknown>;
        if (!record.provider || typeof record.provider !== "object") return;
        const first = !this.received;
        this.received = true;
        if (first) this.callbacks.onFirstContact?.();
        this.callbacks.onPayload(record);
      } catch {
        // Ignore malformed JSON — a single bad push should never crash the app.
      }
    });
    req.on("error", () => {
      try {
        res.writeHead(400);
        res.end();
      } catch {
        /* noop */
      }
    });
  }
}
