import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// Lightweight faithful MusicFree sandbox shim (zero npm deps needed)
function makeAxiosShim(defaultTimeout = 2000) {
  function createInstance(cfg = {}) {
    const baseTimeout = cfg.timeout ?? defaultTimeout;
    async function request(method, url, data, options = {}) {
      const u = new URL(url);
      if (options.params) {
        for (const [k, v] of Object.entries(options.params)) {
          if (v !== undefined && v !== null) {
            u.searchParams.set(k, String(v));
          }
        }
      }
      const timeout = options.timeout ?? baseTimeout;
      const headers = { ...(cfg.headers || {}), ...(options.headers || {}) };
      const init = {
        method,
        headers,
        signal: AbortSignal.timeout(timeout),
      };
      if (data !== undefined && data !== null && method !== "GET") {
        init.body = typeof data === "string" ? data : JSON.stringify(data);
      }
      const res = await fetch(u.toString(), init);
      const text = await res.text();
      let parsed = text;
      try {
        parsed = JSON.parse(text);
      } catch {
        // leave as string
      }
      return { status: res.status, data: parsed, headers: Object.fromEntries(res.headers.entries()) };
    }
    const inst = {
      defaults: { timeout: baseTimeout },
      get: (url, opts) => request("GET", url, undefined, opts),
      post: (url, data, opts) => request("POST", url, data, opts),
      create: (subCfg) => createInstance({ ...cfg, ...(subCfg || {}) }),
    };
    inst.default = inst;
    return inst;
  }
  return createInstance({ timeout: defaultTimeout });
}

const cryptoJsShim = {
  HmacSHA256: (msg, key) => ({
    toString: () => crypto.createHmac("sha256", key).update(msg).digest("hex"),
  }),
  MD5: (msg) => ({
    toString: () => crypto.createHash("md5").update(msg).digest("hex"),
  }),
  enc: { Hex: "hex" },
};
cryptoJsShim.default = cryptoJsShim;

const heShim = {
  decode: (s) =>
    String(s || "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'"),
};
heShim.default = heShim;

const dayjsShim = {
  unix: (sec) => ({
    format: () => new Date((sec || 0) * 1000).toISOString().slice(0, 10),
  }),
};
dayjsShim.default = dayjsShim;

function loadPluginInMusicFreeSandbox(relPath, userVars = {}) {
  const source = fs.readFileSync(path.join(rootDir, relPath), "utf8");
  const modules = {
    axios: makeAxiosShim(2000), // Matches MusicFree's real 2s default!
    "crypto-js": cryptoJsShim,
    he: heShim,
    dayjs: dayjsShim,
  };
  const pluginRequire = (name) => {
    if (Object.prototype.hasOwnProperty.call(modules, name)) {
      return modules[name];
    }
    throw new Error(`[sandbox] Forbidden module: ${name}`);
  };
  const envObj = {
    getUserVariables: () => userVars,
    get userVariables() {
      return userVars;
    },
    appVersion: "0.6.0",
    os: "android",
    lang: "zh-CN",
  };
  const module_ = { exports: {} };
  const factory = Function(
    "'use strict';return function(require,__musicfree_require,module,exports,console,env,URL,process){" +
      source +
      "\n}"
  )();
  factory(
    pluginRequire,
    pluginRequire,
    module_,
    module_.exports,
    console,
    envObj,
    URL,
    { platform: "android", version: "0.6.0", env: envObj }
  );
  return module_.exports;
}

const bili = loadPluginInMusicFreeSandbox("dist/bilibili/index.js");
const hub = loadPluginInMusicFreeSandbox("dist/lyric-hub/index.js");
const kugou = loadPluginInMusicFreeSandbox("dist/kugou/index.js");

console.log("=== Loaded Plugins in MusicFree Sandbox ===");
console.log("bilibili:", bili.platform, bili.version, "methods:", Object.keys(bili).filter((k) => typeof bili[k] === "function"));
console.log("lyric-hub:", hub.platform, hub.version, "supportedSearchType:", hub.supportedSearchType);
console.log("kugou:", kugou.platform, kugou.version, "supportedSearchType:", kugou.supportedSearchType);

console.log("\n=== Test 1: Bilibili getLyric on Real Messy Bilibili Titles ===");
const biliCases = [
  {
    title: "【4K修复】周杰伦 - 青花瓷MV 2160P修复版 经典中国风",
    artist: "zyl2012",
    duration: 242,
    expectContain: "素胚勾勒出青花",
  },
  {
    title: "YOASOBI「アイドル」Official Music Video",
    artist: "Ayase / YOASOBI",
    duration: 213,
    expectContain: "無敵の笑顔",
    expectTrans: true,
  },
  {
    title: "【中日双语】米津玄师 - Lemon (《非自然死亡》主题曲) Hi-Res无损",
    artist: "某音乐搬运UP",
    duration: 256,
    expectContain: "夢ならば",
    expectTrans: true,
  },
  {
    title: "《葬送的芙莉莲》ED Anytime Anywhere - milet【完整版】",
    artist: "动漫音乐馆",
    duration: 230,
    expectContain: "Anytime",
  },
  {
    title: "【纯享】陈奕迅《十年》无损音质 动态歌词",
    artist: "华语金曲",
    duration: 205,
    expectRegex: /如果那[两兩][个個]字/,
  },
  {
    title: "【洛天依原创】权御天下【官方PV】",
    artist: "ilem",
    duration: 250,
    expectContain: "东汉末",
  },
  {
    title: "Taylor Swift - Cruel Summer (Official Audio)",
    artist: "欧美音乐控",
    duration: 178,
    expectContain: "Fever dream",
    expectTrans: true,
  },
];

let failures = 0;
for (const tc of biliCases) {
  const t0 = Date.now();
  const res = await bili.getLyric(tc);
  const ms = Date.now() - t0;
  const raw = res?.rawLrc || "";
  const okContain = tc.expectRegex
    ? tc.expectRegex.test(raw)
    : raw.toLowerCase().includes(tc.expectContain.toLowerCase());
  const okTrans = !tc.expectTrans || Boolean(res?.translation);
  const hasBadInline = /<\d+:\d+\.\d+>/.test(raw) || /^\s*\{"t"\s*:/m.test(raw);
  const pass = Boolean(raw) && okContain && okTrans && !hasBadInline;
  if (!pass) failures++;
  console.log(
    `[${pass ? "PASS" : "FAIL"}] (${ms}ms) ${tc.title}\n` +
      `   len=${raw.length} trans=${res?.translation?.length || 0} roma=${res?.romanization?.length || 0} badTag=${hasBadInline}\n` +
      `   sample: ${raw.split("\n").slice(0, 6).join(" | ").slice(0, 180)}`
  );
}

console.log("\n=== Test 2: Live Bilibili Search + Alias + getLyric ===");
const biliSearch = await bili.search("周杰伦 晴天", 1, "music");
const firstVideo = biliSearch.data?.[0];
console.log("Bili search #1:", firstVideo ? { title: firstVideo.title, alias: firstVideo.alias, artist: firstVideo.artist, duration: firstVideo.duration } : null);
if (firstVideo) {
  const lrc = await bili.getLyric(firstVideo);
  const ok = Boolean(lrc?.rawLrc && /故事的小[黄黃]花/.test(lrc.rawLrc));
  if (!ok) failures++;
  console.log(
    `[${ok ? "PASS" : "FAIL"}] Live Bili #1 getLyric len=${lrc?.rawLrc?.length || 0} sample=${(lrc?.rawLrc || "").split("\n").slice(0, 6).join(" | ").slice(0, 160)}`
  );
}

console.log("\n=== Test 3: Standalone lyric-hub Search & getLyric ===");
for (const q of ["【4K修复】周杰伦 - 青花瓷MV", "YOASOBI アイドル"]) {
  const sr = await hub.search(q, 1, "lyric");
  console.log(`lyric-hub search("${q}") -> ${sr.data.length} items, top 3:`);
  for (const item of sr.data.slice(0, 3)) {
    console.log(`   - ${item.title} | ${item.artist} | ${item.album} | ${item.duration ?? "?"}s | id=${item.id}`);
  }
  const top = sr.data[0];
  const lrc = top ? await hub.getLyric(top) : null;
  const ok = Boolean(lrc?.rawLrc);
  if (!ok) failures++;
  console.log(`   [${ok ? "PASS" : "FAIL"}] getLyric top1 len=${lrc?.rawLrc?.length || 0} trans=${lrc?.translation?.length || 0}`);
}

console.log("\n=== Test 4: Upgraded Kugou Plugin ===");
const kgSearch = await kugou.search("周杰伦 青花瓷", 1, "lyric");
console.log("kugou search top 3:", kgSearch.data.slice(0, 3).map((x) => ({ title: x.title, artist: x.artist, duration: x.duration })));
if (kgSearch.data[0]) {
  const kgLrc = await kugou.getLyric(kgSearch.data[0]);
  const ok = Boolean(kgLrc?.rawLrc);
  if (!ok) failures++;
  console.log(`[${ok ? "PASS" : "FAIL"}] kugou getLyric len=${kgLrc?.rawLrc?.length || 0} sample=${(kgLrc?.rawLrc || "").slice(0, 120).replace(/\n/g, " | ")}`);
}

console.log(`\n=== Summary: ${failures === 0 ? "ALL PASSED" : `${failures} FAILED`} ===`);
if (failures > 0) process.exit(1);
