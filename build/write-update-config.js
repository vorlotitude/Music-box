// Write `resources/app-update.yml` into a packaged folder.
//
// electron-builder writes this file itself when it builds an installer target,
// but `--dir` (the mode this project uses so the exe can be stamped and
// fuse-flipped afterwards) does not. Without it electron-updater throws
// `ENOENT ... app-update.yml` on every check.
//
// usage: node build/write-update-config.js release-vN/win-unpacked
const fs = require("fs");
const path = require("path");

const cfg = require("../electron-builder.config.js");

const dir = process.argv[2];
if (!dir) {
  console.error("usage: node build/write-update-config.js <win-unpacked dir>");
  process.exit(1);
}

const pub = (cfg.publish || [])[0];
if (!pub || !pub.url) {
  console.error("electron-builder.config.js has no publish[0].url");
  process.exit(1);
}

const cacheName = `${(cfg.productName || "app").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-updater`;

const yml = [
  `provider: ${pub.provider || "generic"}`,
  `url: ${pub.url}`,
  `updaterCacheDirName: ${cacheName}`,
  "",
].join("\n");

const resources = path.join(dir, "resources");
if (!fs.existsSync(resources)) {
  console.error(`missing ${resources}`);
  process.exit(1);
}
const target = path.join(resources, "app-update.yml");
fs.writeFileSync(target, yml, "utf8");
console.log(`wrote ${target}`);
console.log(yml.trim());
