// Renders build/icon.svg into PNG sizes + a multi-resolution Windows .ico.
// Run: env -u ELECTRON_RUN_AS_NODE npx electron build/render-icon.js
const { app, BrowserWindow, nativeImage } = require("electron");
const fs = require("fs");
const path = require("path");

const SVG = fs.readFileSync(path.join(__dirname, "icon.svg"), "utf8").replace(/<\?xml[^>]*\?>/g, "");
const OUT = path.join(__dirname, "icons");
const TARGETS = [16, 24, 32, 48, 64, 128, 256, 512, 1024];

const page = `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}
svg{display:block;width:100vw;height:100vh}</style></head><body>${SVG}</body></html>`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buildIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const entries = [];
  let offset = 6 + 16 * pngs.length;
  for (const p of pngs) {
    const e = Buffer.alloc(16);
    e.writeUInt8(p.size >= 256 ? 0 : p.size, 0);
    e.writeUInt8(p.size >= 256 ? 0 : p.size, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(p.buf.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += p.buf.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...pngs.map((p) => p.buf)]);
}

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });

  const win = new BrowserWindow({
    width: 1024,
    height: 1024,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    resizable: false,
    webPreferences: { backgroundThrottling: false },
  });

  await win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(page));
  await sleep(500);

  const results = [];
  for (const size of TARGETS) {
    const renderSize = Math.min(size * 4, 1024);
    win.setContentSize(renderSize, renderSize);
    await sleep(260);
    const img = await win.webContents.capturePage();
    const scaled = renderSize === size ? img : img.resize({ width: size, height: size, quality: "best" });
    const buf = scaled.toPNG();
    fs.writeFileSync(path.join(OUT, `icon-${size}.png`), buf);
    const bmp = scaled.toBitmap();
    results.push({ size, buf });
    console.log(`size=${size} render=${renderSize} bytes=${buf.length} cornerAlpha=${bmp[3]}`);
  }

  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const ico = buildIco(results.filter((r) => icoSizes.includes(r.size)));
  fs.writeFileSync(path.join(__dirname, "icon.ico"), ico);
  fs.copyFileSync(path.join(OUT, "icon-512.png"), path.join(__dirname, "icon.png"));
  console.log("ico bytes:", ico.length);
  win.destroy();
  app.quit();
}).catch((e) => {
  console.error("FATAL", e);
  app.exit(1);
});
