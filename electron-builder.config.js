// Packaging config for the *shared* build.
//
// Goals, in order:
//   1. Ship only compiled output — no sources, no source maps, no tests,
//      no node_modules (the main process is fully compiled by tsc).
//   2. Make the installed app tamper-resistant: everything lives inside
//      app.asar, the exe refuses to run as Node / with an inspector, and it
//      only ever loads code from the asar (fuses applied by build/flip-fuses.js).
//   3. Install per-machine under Program Files so a standard Windows account
//      cannot edit the app files.
//
// `signAndEditExecutable` is ON so rcedit stamps product name, version and icon
// into the exe. If the winCodeSign cache is missing, set it to false and run
// `node build/stamp-icon.js "<exe>"` afterwards.
module.exports = {
  appId: "com.game.musicbox",
  productName: "Game Music Box",
  copyright: "Copyright © 2026 vorlotitude (Game Music Box)",

  directories: {
    output: "release",
    buildResources: "build",
  },

  asar: true,
  compression: "maximum",

  files: [
    "dist/**/*",
    "!dist/**/*.map",
    "!dist/**/*.test.js",
    "!dist/**/*.test.js.map",
    "!node_modules/**/*",
    // The only runtime third-party dependency. Its full flattened dependency
    // tree is inlined because `!node_modules/**/*` above is a blanket exclusion
    // and electron-builder's automatic dependency collection does not apply to
    // explicitly listed globs. Keep this list in sync with
    // `npm ls electron-updater --all` when upgrading it.
    "node_modules/{electron-updater,builder-util-runtime,fs-extra,js-yaml,lazy-val,lodash.escaperegexp,lodash.isequal,semver,tiny-typed-emitter,debug,argparse,at-least-node,graceful-fs,jsonfile,ms,sax,universalify}/**/*",
    "package.json",
  ],

  // Where the packaged app looks for new versions. Any static HTTPS folder
  // serving `latest.yml` + the installer works; a public GitHub repo's
  // `releases/latest/download` URL behaves exactly like one. Change this and
  // re-package to point the fleet somewhere else.
  publish: [
    {
      provider: "generic",
      url: "https://github.com/vorlotitude/Music-box/releases/latest/download",
    },
  ],

  // `--dir` builds do not get electron-builder's helper binaries, but
  // electron-updater needs `resources/elevate.exe` to raise UAC when it runs the
  // per-machine installer. Ship our own copy so `--dir` + `--prepackaged` works.
  // Also ship all legal notices, disclaimers, privacy notice, and third-party
  // open-source / SIL OFL 1.1 font licenses alongside every packaged binary.
  extraResources: [
    { from: "build/bin/elevate.exe", to: "elevate.exe" },
    { from: "LICENSE", to: "legal/LICENSE" },
    { from: "DISCLAIMER.md", to: "legal/DISCLAIMER.md" },
    { from: "PRIVACY.md", to: "legal/PRIVACY.md" },
    { from: "THIRD_PARTY_NOTICES.md", to: "legal/THIRD_PARTY_NOTICES.md" },
  ],

  win: {
    target: [{ target: "nsis", arch: ["x64"] }],
    icon: "build/icon.ico",
    // winCodeSign cannot be unpacked on this machine (symlink privilege), so
    // rcedit never runs. The icon/version are stamped afterwards by
    // build/stamp-icon.js, then build/flip-fuses.js hardens the binary, and the
    // installer is built from that folder with `--prepackaged`.
    signAndEditExecutable: false,
  },

  // Fuses are NOT configured here: electron-builder 25 has no `electronFuses`
  // option (it rejects the property outright). They are applied afterwards by
  // build/flip-fuses.js — see that file for the two fuses that must stay off
  // on Electron 45, otherwise every asar read fails with ERR_FILE_NOT_FOUND.

  nsis: {
    oneClick: false,
    perMachine: true,
    allowElevation: true,
    // A fixed Program Files location is what keeps the app files read-only for
    // non-admin accounts; letting the user pick a writable folder defeats it.
    allowToChangeInstallationDirectory: false,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: "Game Music Box",
    runAfterFinish: true,
    deleteAppDataOnUninstall: false,
    installerIcon: "build/icon.ico",
    uninstallerIcon: "build/icon.ico",
    installerHeaderIcon: "build/icon.ico",
    license: "build/installer-license.txt",
  },

  artifactName: "Game-Music-Box-Setup-${version}.${ext}",
};
