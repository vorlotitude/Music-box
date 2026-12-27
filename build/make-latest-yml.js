// Build `latest.yml` next to an installer — the file electron-updater reads.
//
// electron-builder normally writes this during an nsis build, but this project
// packages with `--prepackaged` (so the exe can be icon-stamped and fuse-flipped
// first), which skips that step. Running this keeps the feed honest: the hash
// and size always describe the exact installer being published.
//
// usage: node build/make-latest-yml.js dist-installer/Game-Music-Box-Setup-0.1.0.exe
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const installer = process.argv[2];
if (!installer) {
  console.error("usage: node build/make-latest-yml.js <installer .exe>");
  process.exit(1);
}
if (!fs.existsSync(installer)) {
  console.error(`missing ${installer}`);
  process.exit(1);
}

const pkg = require("../package.json");
const buf = fs.readFileSync(installer);
const sha512 = crypto.createHash("sha512").update(buf).digest("base64");
const name = path.basename(installer);

// releaseDate is informational; ISO 8601 is what electron-builder emits.
const yml = [
  `version: ${pkg.version}`,
  "files:",
  `  - url: ${name}`,
  `    sha512: ${sha512}`,
  `    size: ${buf.length}`,
  `path: ${name}`,
  `sha512: ${sha512}`,
  `releaseDate: '${new Date().toISOString()}'`,
  "",
].join("\n");

const out = path.join(path.dirname(installer), "latest.yml");
fs.writeFileSync(out, yml, "utf8");
console.log(`wrote ${out}`);
console.log(`  version ${pkg.version} · ${(buf.length / 1048576).toFixed(1)} MB · sha512 ${sha512.slice(0, 16)}…`);
