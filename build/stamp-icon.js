// Stamps build/icon.ico into a packaged Windows exe's resources.
// electron-builder runs with signAndEditExecutable:false here, so rcedit never
// touches the binary — this script does that one step manually.
//
// Usage: node build/stamp-icon.js [path-to-exe]
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const DEFAULT_EXE = path.resolve(__dirname, "..", "release", "win-unpacked-new", "Game Music Box.exe");
const exe = path.resolve(process.argv[2] || DEFAULT_EXE);
const ico = path.resolve(__dirname, "icon.ico");

if (!fs.existsSync(exe)) {
  console.error("exe not found:", exe);
  process.exit(1);
}
if (!fs.existsSync(ico)) {
  console.error("icon not found:", ico);
  process.exit(1);
}

function findRcedit() {
  const cache = path.join(process.env.LOCALAPPDATA || "", "electron-builder", "Cache", "winCodeSign");
  if (!fs.existsSync(cache)) return null;
  for (const dir of fs.readdirSync(cache)) {
    const candidate = path.join(cache, dir, "rcedit-x64.exe");
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

const rcedit = findRcedit();
if (!rcedit) {
  console.error("rcedit-x64.exe not found in electron-builder cache");
  process.exit(1);
}

execFileSync(rcedit, [exe, "--set-icon", ico], { stdio: "inherit" });
const size = fs.statSync(exe).size;
console.log(`icon stamped -> ${exe} (${size} bytes, rcedit: ${path.basename(path.dirname(rcedit))})`);
