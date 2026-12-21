import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const buildDir = path.join(rootDir, ".build");
const distDir = path.join(rootDir, "dist");

const ALLOWED_REQUIRES = new Set([
  "axios",
  "cheerio",
  "crypto-js",
  "dayjs",
  "big-integer",
  "qs",
  "he",
  "webdav",
  "@react-native-cookies/cookies",
]);

const PLUGINS = ["bilibili", "lyric-hub", "kugou"];

fs.rmSync(buildDir, { recursive: true, force: true });
execFileSync("tsc", ["-p", path.join(rootDir, "tsconfig.json")], {
  stdio: "inherit",
});

const sharedCode = fs
  .readFileSync(path.join(buildDir, "shared", "lyricCore.js"), "utf8")
  .replace(/^"use strict";\s*/, "");

const manifestPlugins = [];

for (const name of PLUGINS) {
  const compiledPath = path.join(buildDir, "plugins", name, "index.js");
  let pluginCode = fs
    .readFileSync(compiledPath, "utf8")
    .replace(/^"use strict";\s*/, "");

  const hasSharedRef = /require\(["']\.\.\/\.\.\/shared\/lyricCore["']\)/.test(
    pluginCode
  );

  let bundled = '"use strict";\n';
  if (hasSharedRef) {
    bundled +=
      "const __shared_lyricCore = (function () {\n" +
      "  const exports = {};\n" +
      "  const module = { exports };\n" +
      sharedCode +
      "\n  return module.exports;\n" +
      "})();\n";
    pluginCode = pluginCode.replace(
      /require\(["']\.\.\/\.\.\/shared\/lyricCore["']\)/g,
      "__shared_lyricCore"
    );
  }
  bundled += pluginCode;

  // Verify every require(...) is allowed by MusicFree sandbox
  const requireMatches = [...bundled.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g)];
  for (const m of requireMatches) {
    const modName = m[1];
    if (!ALLOWED_REQUIRES.has(modName)) {
      throw new Error(
        `[${name}] Forbidden require("${modName}") detected! MusicFree sandbox will reject it.`
      );
    }
  }

  const outDir = path.join(distDir, name);
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "index.js");
  fs.writeFileSync(outPath, bundled, "utf8");

  // Extract metadata for plugins.json
  const platformMatch = bundled.match(/platform:\s*["']([^"']+)["']/);
  const versionMatch = bundled.match(/version:\s*["']([^"']+)["']/);
  const srcUrlMatch = bundled.match(/srcUrl:\s*["']([^"']+)["']/);
  manifestPlugins.push({
    name: platformMatch ? platformMatch[1] : name,
    url: srcUrlMatch
      ? srcUrlMatch[1]
      : `https://gitee.com/henyuer/myMusicfreePlugins/raw/master/dist/${name}/index.js`,
    version: versionMatch ? versionMatch[1] : "1.0.0",
  });

  console.log(
    `Built dist/${name}/index.js (${bundled.length} bytes, requires: ${[
      ...new Set(requireMatches.map((m) => m[1])),
    ].join(", ")})`
  );
}

const manifest = {
  desc: "MusicFree 自用增强插件集（B站内置正版歌词/CC字幕 + 多源正版歌词聚合 + 酷狗词库）",
  plugins: manifestPlugins,
};
fs.writeFileSync(
  path.join(rootDir, "plugins.json"),
  JSON.stringify(manifest, null, 2) + "\n",
  "utf8"
);
console.log("Generated plugins.json");
