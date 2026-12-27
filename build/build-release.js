/**
 * One-command Windows release & auto-update artifact builder.
 *
 * Pipeline:
 *   1. typecheck + build:renderer + build:electron
 *   2. electron-builder --dir  -> release-v<version>/win-unpacked
 *   3. stamp icon (when rcedit cache exists)
 *   4. write resources/app-update.yml (from electron-builder.config.js publish[0])
 *   5. flip Electron security fuses
 *   6. electron-builder --win nsis --prepackaged -> dist-installer/Game-Music-Box-Setup-<version>.exe
 *   7. generate dist-installer/latest.yml with matching sha512 & byte size
 *
 * Usage: npm run build:installer
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const pkg = require(path.join(root, "package.json"));
const version = pkg.version;
const unpackedOutDir = `release-v${version}`;
const unpackedDir = path.join(root, unpackedOutDir, "win-unpacked");
const exePath = path.join(unpackedDir, "Game Music Box.exe");
const installerDir = path.join(root, "dist-installer");
const installerExe = path.join(installerDir, `Game-Music-Box-Setup-${version}.exe`);

const ebCli = require.resolve("electron-builder/out/cli/cli.js");

function run(cmd, args) {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  if (cmd === "node") {
    execFileSync(process.execPath, args, { cwd: root, stdio: "inherit" });
    return;
  }
  if (cmd === "electron-builder") {
    execFileSync(process.execPath, [ebCli, ...args], { cwd: root, stdio: "inherit" });
    return;
  }
  execFileSync(cmd, args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
}

run("npm", ["run", "typecheck"]);
run("npm", ["run", "build:renderer"]);
run("npm", ["run", "build:electron"]);

fs.rmSync(path.join(root, unpackedOutDir), { recursive: true, force: true });

const dirArgs = [
  "--config",
  "electron-builder.config.js",
  "--dir",
  `-c.directories.output=${unpackedOutDir}`,
  "-c.electronDist=node_modules/electron/dist",
];
if (process.env.GITHUB_ACTIONS === "true") {
  dirArgs.push("-c.win.signAndEditExecutable=true");
}
run("electron-builder", dirArgs);

if (process.env.GITHUB_ACTIONS !== "true") {
  try {
    run("node", ["build/stamp-icon.js", exePath]);
  } catch (err) {
    console.warn("stamp-icon skipped (rcedit cache unavailable):", err.message);
  }
}

run("node", ["build/write-update-config.js", unpackedDir]);
run("node", ["build/flip-fuses.js", exePath]);

fs.mkdirSync(installerDir, { recursive: true });
run("electron-builder", [
  "--config",
  "electron-builder.config.js",
  "--win",
  "nsis",
  `--prepackaged=${unpackedDir}`,
  "-c.directories.output=dist-installer",
]);

if (!fs.existsSync(installerExe)) {
  console.error("Expected installer not found:", installerExe);
  process.exit(1);
}

run("node", ["build/make-latest-yml.js", installerExe]);

console.log("\n=== Release artifacts ready ===");
console.log("  Unpacked :", exePath);
console.log("  Installer:", installerExe);
console.log("  Feed YAML:", path.join(installerDir, "latest.yml"));
