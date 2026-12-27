// Flip Electron fuses on a packaged exe so the shipped binary cannot be turned
// back into a general-purpose Node runtime or loaded from a loose app folder.
//
// usage: node build/flip-fuses.js "release-v8/win-unpacked/Game Music Box.exe"
//
// Notes:
//  - Run this AFTER electron-builder produced the exe and AFTER stamping the
//    icon (both rewrite the binary). The NSIS installer must then be built from
//    this already-fused folder via `--prepackaged`.
//  - Run it BEFORE shipping, not before testing the raw folder: always launch
//    the fused exe once and confirm the window renders (see the exclusions in
//    the flipFuses() call below).
const fs = require("fs");
const path = require("path");
const { flipFuses, FuseVersion, FuseV1Options } = require("@electron/fuses");

const exe = path.resolve(process.argv[2] || "");
if (!exe || !fs.existsSync(exe)) {
  console.error("usage: node build/flip-fuses.js <path-to-exe>");
  process.exit(1);
}

flipFuses(exe, {
  version: FuseVersion.V1,
  // The exe cannot be used as a plain Node runtime, and neither an inspector
  // port nor NODE_OPTIONS can be injected into it.
  [FuseV1Options.RunAsNode]: false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
  [FuseV1Options.EnableNodeCliInspectArguments]: false,
  [FuseV1Options.EnableCookieEncryption]: true,
  // Code is only ever loaded out of resources/app.asar — a `resources/app`
  // folder dropped next to it is ignored.
  [FuseV1Options.OnlyLoadAppFromAsar]: true,
  [FuseV1Options.LoadBrowserProcessSpecificV8Snapshot]: false,

  // DO NOT ENABLE — verified broken on Electron 45.4.1 + electron-builder 25:
  //
  //  EnableEmbeddedAsarIntegrityValidation: true
  //    electron-builder writes the asar hash into the exe during packaging, and
  //    flipping this fuse afterwards rewrites the binary so the stored hash no
  //    longer matches. Every read from app.asar then fails with
  //    ERR_FILE_NOT_FOUND and the window stays black.
  //  GrantFileProtocolExtraPrivileges: false
  //    Also breaks `file://...app.asar/dist/renderer/index.html` (same error).
  //
  // Tamper resistance is instead provided by OnlyLoadAppFromAsar plus the
  // per-machine install into Program Files (non-admin accounts cannot write
  // there). Anyone who can rewrite app.asar can rewrite the exe too, so the
  // integrity fuse adds little on a local, unsigned build.
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: false,
  [FuseV1Options.GrantFileProtocolExtraPrivileges]: true,
})
  .then(() => {
    console.log("fuses flipped:", exe);
  })
  .catch((err) => {
    console.error("fuse flip failed:", err);
    process.exit(1);
  });
