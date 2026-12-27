// One-off: download the latin subsets of Sora + Inter so the renderer can
// self-host them instead of calling fonts.googleapis.com at runtime.
const fs = require("fs");
const path = require("path");
const https = require("https");

const css = fs.readFileSync("build/fonts-google.css", "utf8");
const chunks = [...css.matchAll(/\/\*\s*([a-z-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g)];
const keep = new Set(["latin", "latin-ext"]);
const picked = chunks.filter((m) => keep.has(m[1]));
console.log("blocks", chunks.length, "picked", picked.length);

const download = (url, dest) =>
  new Promise((res, rej) => {
    https
      .get(url, (r) => {
        if (r.statusCode !== 200) return rej(new Error(url + " " + r.statusCode));
        const f = fs.createWriteStream(dest);
        r.pipe(f).on("finish", () => f.close(res)).on("error", rej);
      })
      .on("error", rej);
  });

(async () => {
  const out = [];
  for (const m of picked) {
    const subset = m[1];
    let block = m[2];
    const fam = /font-family:\s*'([^']+)'/.exec(block)[1].toLowerCase();
    const weight = /font-weight:\s*(\d+)/.exec(block)[1];
    const url = /url\((https:[^)]+)\)/.exec(block)[1];
    const name = fam + "-" + weight + "-" + subset + ".woff2";
    const dest = path.join("src/assets/fonts", name);
    if (!fs.existsSync(dest)) await download(url, dest);
    block = block.replace(/url\(https:[^)]+\)/, 'url("../assets/fonts/' + name + '")');
    out.push(block);
  }
  fs.writeFileSync(
    "src/styles/fonts.css",
    "/* Self-hosted Sora + Inter (latin / latin-ext). Bundled so the app never calls out to Google Fonts. */\n\n" +
      out.join("\n\n") +
      "\n",
  );
  console.log("wrote", out.length, "faces");
})();
