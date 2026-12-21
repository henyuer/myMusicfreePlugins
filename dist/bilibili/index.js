"use strict";
const __shared_lyricCore = (function () {
  const exports = {};
  const module = { exports };
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.findBestOfficialLyric = exports.searchAllSources = exports.fetchCandidateLyric = exports.scoreCandidate = exports.hasUnwantedVariantMarker = exports.getKugouDirectLyric = exports.searchKugouDirect = exports.getLrclibLyric = exports.searchLrclib = exports.getNeteaseLyric = exports.searchNetease = exports.getQQLyric = exports.searchQQ = exports.parseMusicQuery = exports.normalizeText = exports.isMeaningfulLyric = exports.hasTimestamps = exports.cleanLrcText = exports.decodeHtmlEntities = exports.decodeBase64Utf8 = exports.createHttp = void 0;
const axios_1 = __importDefault(require("axios"));
const DEFAULT_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
function createHttp(timeout = 8000) {
    const ax = axios_1.default.default || axios_1.default;
    return ax.create({ timeout });
}
exports.createHttp = createHttp;
function decodeBase64Utf8(str) {
    if (!str)
        return "";
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
    const clean = String(str).replace(/[^A-Za-z0-9+/=]/g, "");
    const bytes = [];
    let i = 0;
    while (i < clean.length) {
        const e1 = chars.indexOf(clean.charAt(i++));
        const e2 = chars.indexOf(clean.charAt(i++));
        const e3 = chars.indexOf(clean.charAt(i++));
        const e4 = chars.indexOf(clean.charAt(i++));
        if (e1 < 0 || e2 < 0)
            break;
        bytes.push((e1 << 2) | (e2 >> 4));
        if (e3 !== 64 && e3 >= 0)
            bytes.push(((e2 & 15) << 4) | (e3 >> 2));
        if (e4 !== 64 && e4 >= 0)
            bytes.push(((e3 & 3) << 6) | e4);
    }
    let result = "";
    i = 0;
    while (i < bytes.length) {
        const b = bytes[i++];
        let codePoint = 0xfffd;
        if (b < 0x80) {
            codePoint = b;
        }
        else if ((b >> 5) === 0x06 && i < bytes.length) {
            codePoint = ((b & 0x1f) << 6) | (bytes[i++] & 0x3f);
        }
        else if ((b >> 4) === 0x0e && i + 1 < bytes.length) {
            codePoint =
                ((b & 0x0f) << 12) |
                    ((bytes[i++] & 0x3f) << 6) |
                    (bytes[i++] & 0x3f);
        }
        else if ((b >> 3) === 0x1e && i + 2 < bytes.length) {
            codePoint =
                ((b & 0x07) << 18) |
                    ((bytes[i++] & 0x3f) << 12) |
                    ((bytes[i++] & 0x3f) << 6) |
                    (bytes[i++] & 0x3f);
        }
        try {
            result += String.fromCodePoint(codePoint);
        }
        catch {
            result += "\ufffd";
        }
    }
    return result;
}
exports.decodeBase64Utf8 = decodeBase64Utf8;
function decodeHtmlEntities(str) {
    if (!str)
        return "";
    return str
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
        try {
            return String.fromCodePoint(parseInt(hex, 16));
        }
        catch {
            return _;
        }
    })
        .replace(/&#(\d+);/g, (_, dec) => {
        try {
            return String.fromCodePoint(parseInt(dec, 10));
        }
        catch {
            return _;
        }
    })
        .replace(/&apos;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&");
}
exports.decodeHtmlEntities = decodeHtmlEntities;
function cleanLrcText(raw) {
    if (!raw || typeof raw !== "string")
        return "";
    let text = decodeHtmlEntities(raw).replace(/\r\n?/g, "\n");
    text = text
        .split("\n")
        .filter((line) => !/^\s*\{"t"\s*:\s*\d+/.test(line))
        .join("\n");
    text = text.replace(/<\d+:\d+(?:\.\d+)?>/g, "");
    return text.trim();
}
exports.cleanLrcText = cleanLrcText;
function hasTimestamps(lrc) {
    return Boolean(lrc && /\[\d+:\d+(?::\d+)?(?:\.\d+)?\]/.test(lrc));
}
exports.hasTimestamps = hasTimestamps;
function isMeaningfulLyric(lrc) {
    if (!lrc)
        return false;
    const lines = lrc
        .split("\n")
        .map((l) => l.replace(/\[\d+:\d+(?::\d+)?(?:\.\d+)?\]/g, "").trim())
        .filter((l) => l && !/^\[[a-zA-Z]+:.*\]$/.test(l));
    if (lines.length === 0)
        return false;
    if (lines.length <= 2 &&
        lines.every((l) => /纯音乐|没有填词|暂无歌词|请欣赏/.test(l))) {
        return false;
    }
    return true;
}
exports.isMeaningfulLyric = isMeaningfulLyric;
function normalizeText(str) {
    return (str || "")
        .toLowerCase()
        .replace(/[\s\-_·・,.，。!！?？'"“”‘’()（）\[\]【】《》「」『』~～\/\\:&+]+/g, "");
}
exports.normalizeText = normalizeText;
function isBracketNoise(inner) {
    const s = inner.trim();
    if (!s)
        return true;
    if (/(4k|8k|2160p|1080p|720p|60fps|hdr|hi-?res|flac|dsd|sq|hq|hd|mv|pv|av|bv|audio|lyrics?|official|music\s*video|full\s*ver|ver\.?|无损|高音质|音质|杜比|全景声|修复|高清|纯享|完整版|动态歌词|歌词版|歌词|字幕|双语|中日|中英|熟肉|搬运|官方|原声|原画|试听|单曲循环|循环|bgm|op|ed|ost|主题曲|插曲|片尾曲|片头曲|推广曲|推荐|必听|神曲|经典|华语|日系|欧美|国风|中国风|催泪|燃向|治愈|高能)/i.test(s)) {
        return true;
    }
    return false;
}
function isVersionKeepTag(inner) {
    return /(live|现场|演唱会|cover|翻唱|remix|dj|慢摇|acoustic|unplugged|伴奏|instrumental|off\s*vocal|tv\s*size|anime\s*edit|钢琴|吉他|合唱|重制|重置)/i.test(inner);
}
const NOISE_PHRASE_RE = /\b(official\s*music\s*video|official\s*video|official\s*mv|official\s*audio|music\s*video|lyric\s*video|lyrics?|full\s*version|full\s*ver\.?|4k|8k|2160p|1080p60|1080p|720p|60fps|hdr|hi-?res|flac|lossless|hd|hq|mv|pv)\b|(?:4K|8K|2160P|1080P|高清)?修复版|无损音质|高音质|无损|杜比全景声|全景声|官方MV|动态歌词|歌词版|纯享版|纯享|完整版|中日双语|中日字幕|中英字幕|双语字幕|中文字幕|字幕版|带歌词|超清|高清|原画|经典中国风|单曲循环/gi;
function parseMusicQuery(rawTitle, rawArtist = "") {
    const raw = decodeHtmlEntities(String(rawTitle || ""))
        .normalize("NFKC")
        .trim();
    const lowerRaw = raw.toLowerCase();
    const wantsLive = /(live|现场|演唱会|音乐节|巡演)/i.test(lowerRaw);
    const wantsCover = /(cover|翻唱|翻弹|翻奏)/i.test(lowerRaw);
    const wantsRemixOrDj = /(dj|慢摇|remix|加速|0\.8x|1\.2x|1\.5x|nightcore|sped\s*up)/i.test(lowerRaw);
    const wantsInstrumental = /(伴奏|纯音乐|instrumental|off\s*vocal|消音|钢琴版|吉他版|二胡|笛子|唢呐)/i.test(lowerRaw);
    let working = raw;
    working = working.replace(/[《「『【\[][^》」』】\]]+[》」』】\]]\s*(?:op\d*|ed\d*|ost|bgm|主题曲|片头曲|片尾曲|插曲|角色歌|印象曲|推广曲|原声带?)/gi, " ");
    working = working
        .replace(/【([^】]*)】/g, (_, inner) => isBracketNoise(inner) && !isVersionKeepTag(inner) ? " " : ` ${inner} `)
        .replace(/〖([^〗]*)〗/g, (_, inner) => isBracketNoise(inner) && !isVersionKeepTag(inner) ? " " : ` ${inner} `)
        .replace(/\[([^\]]*)\]/g, (_, inner) => isBracketNoise(inner) && !isVersionKeepTag(inner) ? " " : ` ${inner} `)
        .replace(/[（(]([^）)]*)[）)]/g, (full, inner) => {
        if (isVersionKeepTag(inner))
            return ` ${inner} `;
        if (isBracketNoise(inner))
            return " ";
        return ` ${inner} `;
    });
    let extractedSong = "";
    let extractedArtist = "";
    const bookMatches = [];
    const bookRe = /[《「『]([^》」』]+)[》」』]/g;
    let m;
    while ((m = bookRe.exec(working)) !== null) {
        const inner = m[1].trim();
        if (inner && !isBracketNoise(inner)) {
            bookMatches.push({ full: m[0], inner, index: m.index });
        }
    }
    if (bookMatches.length > 0) {
        const picked = bookMatches[bookMatches.length - 1];
        extractedSong = picked.inner;
        const rawRemainder = working
            .replace(picked.full, " ")
            .replace(/[‘’'“”"][^‘’'“”"]{2,}[‘’'“”"]/g, " ")
            .replace(NOISE_PHRASE_RE, " ");
        const remParts = rawRemainder
            .split(/[|｜\/\\—–\-]+/)
            .map((s) => s.replace(/[《「『》」』:：,，#]+/g, " ").replace(/\s+/g, " ").trim())
            .filter((s) => s && s.length <= 20 && !isBracketNoise(s));
        if (remParts.length > 0 && bookMatches.length === 1) {
            extractedArtist = remParts[0];
        }
    }
    working = working
        .replace(/[‘’'“”"][^‘’'“”"]{2,}[‘’'“”"]/g, " ")
        .replace(NOISE_PHRASE_RE, " ");
    working = working.replace(/#[^\s#]+/g, " ");
    if (working.includes("|") || working.includes("｜")) {
        const segments = working
            .split(/[|｜]/)
            .map((s) => s.trim())
            .filter((s) => s && !isBracketNoise(s));
        if (segments.length > 0) {
            working = segments[0];
        }
    }
    working = working.replace(/\s+/g, " ").trim();
    if (!extractedSong) {
        const dashParts = working
            .split(/\s*[-–—]\s*/)
            .map((s) => s.trim())
            .filter(Boolean);
        if (dashParts.length >= 2) {
            extractedArtist = dashParts[0];
            extractedSong = dashParts[1];
        }
        else {
            extractedSong = working;
        }
    }
    extractedSong = extractedSong
        .replace(/^[\s\-–—:：/]+|[\s\-–—:：/]+$/g, "")
        .trim();
    extractedArtist = extractedArtist
        .replace(/^[\s\-–—:：/]+|[\s\-–—:：/]+$/g, "")
        .trim();
    let cleanQuery = "";
    if (extractedArtist && extractedSong) {
        const normA = normalizeText(extractedArtist);
        const normS = normalizeText(extractedSong);
        cleanQuery =
            normS.includes(normA) || normA.includes(normS)
                ? extractedSong
                : `${extractedArtist} ${extractedSong}`;
    }
    else {
        cleanQuery = extractedSong || working || raw;
    }
    cleanQuery = cleanQuery.replace(/\s+/g, " ").trim();
    if (cleanQuery.length > 60) {
        cleanQuery = cleanQuery.slice(0, 60).trim();
    }
    return {
        rawTitle: raw,
        cleanQuery: cleanQuery || raw,
        songTitle: extractedSong || cleanQuery || raw,
        artistHint: extractedArtist || "",
        wantsLive,
        wantsCover,
        wantsRemixOrDj,
        wantsInstrumental,
    };
}
exports.parseMusicQuery = parseMusicQuery;
async function searchQQ(query, http = createHttp()) {
    var _a, _b, _c;
    try {
        const res = await http.get("https://c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg", {
            params: { format: "json", key: query },
            headers: {
                "User-Agent": DEFAULT_UA,
                Referer: "https://y.qq.com/",
            },
        });
        const list = (_c = (_b = (_a = res.data) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.song) === null || _c === void 0 ? void 0 : _c.itemlist;
        if (!Array.isArray(list))
            return [];
        return list.map((item, idx) => ({
            id: String(item.mid || item.id),
            source: "qq",
            title: decodeHtmlEntities(String(item.name || "")),
            artist: decodeHtmlEntities(String(item.singer || "")),
            album: "",
            rankIndex: idx,
        }));
    }
    catch {
        return [];
    }
}
exports.searchQQ = searchQQ;
async function getQQLyric(songmid, http = createHttp()) {
    var _a, _b;
    try {
        const res = await http.get("https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg", {
            params: {
                songmid,
                g_tk: 5381,
                format: "json",
                inCharset: "utf8",
                outCharset: "utf-8",
                nobase64: 1,
            },
            headers: {
                "User-Agent": DEFAULT_UA,
                Referer: "https://y.qq.com/",
            },
        });
        const rawLrc = cleanLrcText((_a = res.data) === null || _a === void 0 ? void 0 : _a.lyric);
        const translation = cleanLrcText((_b = res.data) === null || _b === void 0 ? void 0 : _b.trans);
        if (!isMeaningfulLyric(rawLrc))
            return null;
        return {
            rawLrc,
            ...(isMeaningfulLyric(translation) ? { translation } : {}),
        };
    }
    catch {
        return null;
    }
}
exports.getQQLyric = getQQLyric;
async function searchNetease(query, page = 1, limit = 10, http = createHttp()) {
    var _a, _b, _c, _d;
    try {
        const offset = Math.max(0, (page - 1) * limit);
        const res = await http.post("https://music.163.com/api/cloudsearch/pc", null, {
            params: { s: query, type: 1, offset, limit },
            headers: {
                "User-Agent": DEFAULT_UA,
                Referer: "https://music.163.com/",
            },
        });
        const songs = (_b = (_a = res.data) === null || _a === void 0 ? void 0 : _a.result) === null || _b === void 0 ? void 0 : _b.songs;
        const total = Number(((_d = (_c = res.data) === null || _c === void 0 ? void 0 : _c.result) === null || _d === void 0 ? void 0 : _d.songCount) || 0);
        if (!Array.isArray(songs))
            return { items: [], isEnd: true };
        const items = songs.map((s, idx) => {
            var _a;
            return ({
                id: String(s.id),
                source: "netease",
                title: String(s.name || ""),
                artist: Array.isArray(s.ar)
                    ? s.ar.map((a) => a.name).filter(Boolean).join("/")
                    : "",
                album: ((_a = s.al) === null || _a === void 0 ? void 0 : _a.name) ? String(s.al.name) : "",
                duration: s.dt ? Math.round(Number(s.dt) / 1000) : undefined,
                rankIndex: idx,
            });
        });
        return {
            items,
            isEnd: offset + items.length >= total || items.length < limit,
        };
    }
    catch {
        return { items: [], isEnd: true };
    }
}
exports.searchNetease = searchNetease;
async function getNeteaseLyric(songId, http = createHttp()) {
    var _a, _b, _c, _d, _e, _f;
    try {
        const res = await http.get("https://music.163.com/api/song/lyric", {
            params: { id: songId, lv: 1, tv: -1, rv: -1 },
            headers: {
                "User-Agent": DEFAULT_UA,
                Referer: "https://music.163.com/",
            },
        });
        const rawLrc = cleanLrcText((_b = (_a = res.data) === null || _a === void 0 ? void 0 : _a.lrc) === null || _b === void 0 ? void 0 : _b.lyric);
        const translation = cleanLrcText((_d = (_c = res.data) === null || _c === void 0 ? void 0 : _c.tlyric) === null || _d === void 0 ? void 0 : _d.lyric);
        const romanization = cleanLrcText((_f = (_e = res.data) === null || _e === void 0 ? void 0 : _e.romalrc) === null || _f === void 0 ? void 0 : _f.lyric);
        if (!isMeaningfulLyric(rawLrc))
            return null;
        return {
            rawLrc,
            ...(isMeaningfulLyric(translation) ? { translation } : {}),
            ...(isMeaningfulLyric(romanization) ? { romanization } : {}),
        };
    }
    catch {
        return null;
    }
}
exports.getNeteaseLyric = getNeteaseLyric;
async function searchLrclib(query, http = createHttp()) {
    try {
        const res = await http.get("https://lrclib.net/api/search", {
            params: { q: query },
            headers: {
                "User-Agent": "MusicFree-LyricHub/1.0 (+https://github.com/maotoumao/MusicFree)",
            },
        });
        const list = Array.isArray(res.data) ? res.data : [];
        return list
            .filter((item) => item && (item.syncedLyrics || item.plainLyrics))
            .slice(0, 10)
            .map((item, idx) => ({
            id: String(item.id),
            source: "lrclib",
            title: String(item.trackName || ""),
            artist: String(item.artistName || ""),
            album: item.albumName ? String(item.albumName) : "",
            duration: typeof item.duration === "number"
                ? Math.round(item.duration)
                : undefined,
            syncedLyrics: item.syncedLyrics ? String(item.syncedLyrics) : undefined,
            plainLyrics: item.plainLyrics ? String(item.plainLyrics) : undefined,
            rankIndex: idx,
        }));
    }
    catch {
        return [];
    }
}
exports.searchLrclib = searchLrclib;
async function getLrclibLyric(candidate, http = createHttp()) {
    var _a, _b;
    const pre = cleanLrcText(candidate.syncedLyrics || candidate.plainLyrics);
    if (isMeaningfulLyric(pre)) {
        return { rawLrc: pre };
    }
    try {
        const res = await http.get(`https://lrclib.net/api/get/${candidate.id}`, {
            headers: {
                "User-Agent": "MusicFree-LyricHub/1.0 (+https://github.com/maotoumao/MusicFree)",
            },
        });
        const rawLrc = cleanLrcText(((_a = res.data) === null || _a === void 0 ? void 0 : _a.syncedLyrics) || ((_b = res.data) === null || _b === void 0 ? void 0 : _b.plainLyrics));
        if (!isMeaningfulLyric(rawLrc))
            return null;
        return { rawLrc };
    }
    catch {
        return null;
    }
}
exports.getLrclibLyric = getLrclibLyric;
async function searchKugouDirect(query, durationSec, http = createHttp()) {
    var _a;
    const parsed = parseMusicQuery(query);
    const attempts = [];
    if (parsed.artistHint && parsed.songTitle) {
        attempts.push(`${parsed.artistHint} - ${parsed.songTitle}`);
    }
    if (!parsed.artistHint && /\s+/.test(parsed.cleanQuery)) {
        const dashed = parsed.cleanQuery.replace(/\s+/, " - ");
        if (!attempts.includes(dashed)) {
            attempts.push(dashed);
        }
    }
    if (parsed.songTitle && !attempts.includes(parsed.songTitle)) {
        attempts.push(parsed.songTitle);
    }
    if (query && !attempts.includes(query)) {
        attempts.push(query);
    }
    for (const kw of attempts) {
        try {
            const params = {
                ver: 1,
                man: "yes",
                client: "pc",
                keyword: kw,
            };
            if (durationSec && durationSec > 0) {
                params.duration = Math.round(durationSec * 1000);
            }
            const res = await http.get("https://lyrics.kugou.com/search", {
                params,
                headers: {
                    "User-Agent": DEFAULT_UA,
                    Referer: "https://www.kugou.com/",
                },
            });
            const candidates = (_a = res.data) === null || _a === void 0 ? void 0 : _a.candidates;
            if (Array.isArray(candidates) && candidates.length > 0) {
                return candidates.slice(0, 12).map((c, idx) => ({
                    id: String(c.id),
                    accesskey: String(c.accesskey || ""),
                    source: "kugou",
                    title: String(c.song || ""),
                    artist: String(c.singer || ""),
                    album: "",
                    duration: c.duration
                        ? Math.round(Number(c.duration) / 1000)
                        : undefined,
                    rankIndex: idx,
                }));
            }
        }
        catch {
        }
    }
    return [];
}
exports.searchKugouDirect = searchKugouDirect;
async function getKugouDirectLyric(id, accesskey, http = createHttp()) {
    var _a;
    if (!id || !accesskey)
        return null;
    try {
        const res = await http.get("https://lyrics.kugou.com/download", {
            params: {
                ver: 1,
                client: "pc",
                id,
                accesskey,
                fmt: "lrc",
                charset: "utf8",
            },
            headers: {
                "User-Agent": DEFAULT_UA,
                Referer: "https://www.kugou.com/",
            },
        });
        const rawLrc = cleanLrcText(decodeBase64Utf8(((_a = res.data) === null || _a === void 0 ? void 0 : _a.content) || ""));
        if (!isMeaningfulLyric(rawLrc))
            return null;
        return { rawLrc };
    }
    catch {
        return null;
    }
}
exports.getKugouDirectLyric = getKugouDirectLyric;
function hasUnwantedVariantMarker(text, parsed) {
    const s = (text || "").toLowerCase();
    if (!parsed.wantsRemixOrDj &&
        /(dj|慢摇|remix|加速|0\.8x|1\.2x|1\.5x|nightcore|sped\s*up|串烧|蹦迪|电音版)/i.test(s)) {
        return true;
    }
    if (!parsed.wantsInstrumental &&
        /(伴奏|消音|纯音乐|instrumental|off\s*vocal|吉他版|钢琴版|二胡|笛子|唢呐|古筝|小提琴|八音盒|demo)/i.test(s)) {
        return true;
    }
    if (!parsed.wantsCover &&
        /(翻唱|cover|翻弹|翻奏|改编|女声版|男声版|童声版|烟嗓版|戏腔版|粤语版|英文版|日文版|国语版)/i.test(s)) {
        return true;
    }
    if (!parsed.wantsLive &&
        /(live|现场|演唱会|音乐节|巡演|春晚|跨年)/i.test(s)) {
        return true;
    }
    return false;
}
exports.hasUnwantedVariantMarker = hasUnwantedVariantMarker;
function isLikelyKnockoffArtist(artist) {
    if (!artist)
        return true;
    if (/[.\-_]$/.test(artist.trim()))
        return true;
    if (/(lyric|歌词|微博台|搬运|翻唱|music\s*box|bgm|铃声)/i.test(artist)) {
        return true;
    }
    return false;
}
function scoreCandidate(cand, parsed, targetDurationSec) {
    let score = 0;
    const normCandTitle = normalizeText(cand.title);
    const normCandArtist = normalizeText(cand.artist);
    const normSong = normalizeText(parsed.songTitle);
    const normArtistHint = normalizeText(parsed.artistHint);
    const normFull = normalizeText(parsed.cleanQuery);
    if (normCandTitle && normSong) {
        if (normCandTitle === normSong) {
            score += 50;
        }
        else if (normCandTitle.includes(normSong) ||
            normSong.includes(normCandTitle)) {
            const lenRatio = Math.min(normCandTitle.length, normSong.length) /
                Math.max(normCandTitle.length, normSong.length);
            score += Math.round(35 * lenRatio);
        }
        else if (normFull.includes(normCandTitle) && normCandTitle.length >= 2) {
            score += 22;
        }
        else {
            score -= 20;
        }
    }
    if (normArtistHint && normCandArtist) {
        if (normCandArtist === normArtistHint ||
            normCandArtist.includes(normArtistHint) ||
            normArtistHint.includes(normCandArtist)) {
            score += 35;
        }
        else {
            if (normCandTitle === normArtistHint &&
                (normCandArtist.includes(normSong) || normSong.includes(normCandArtist))) {
                score += 75;
            }
            else {
                score -= 10;
            }
        }
    }
    else if (normCandArtist && normFull.includes(normCandArtist)) {
        score += 25;
    }
    if (isLikelyKnockoffArtist(cand.artist)) {
        score -= 35;
    }
    const combinedText = `${cand.title} ${cand.album || ""}`;
    if (hasUnwantedVariantMarker(combinedText, parsed)) {
        score -= 55;
    }
    if (targetDurationSec &&
        targetDurationSec > 20 &&
        cand.duration &&
        cand.duration > 20) {
        const diff = Math.abs(cand.duration - targetDurationSec);
        if (diff <= 4)
            score += 35;
        else if (diff <= 10)
            score += 24;
        else if (diff <= 20)
            score += 10;
        else if (diff <= 35)
            score += 0;
        else if (diff <= 60)
            score -= 18;
        else
            score -= 35;
    }
    const combinedForLang = `${parsed.cleanQuery} ${cand.title}`;
    const isForeignTrack = /[\u3040-\u30ff\uac00-\ud7af]/.test(combinedForLang) ||
        (!/[\u4e00-\u9fff]/.test(cand.title) && /[a-zA-Z]{3,}/.test(cand.title));
    if (cand.source === "qq") {
        const durationComp = !cand.duration && targetDurationSec && targetDurationSec > 20 ? 18 : 0;
        score += (isForeignTrack ? 8 : 24) + durationComp;
    }
    else if (cand.source === "netease") {
        score += isForeignTrack ? 32 : 20;
    }
    else if (cand.source === "lrclib") {
        score += cand.syncedLyrics ? 0 : -15;
    }
    else if (cand.source === "kugou") {
        score += 4;
    }
    if (typeof cand.rankIndex === "number") {
        score -= Math.min(cand.rankIndex, 8) * 1.5;
    }
    return score;
}
exports.scoreCandidate = scoreCandidate;
async function fetchCandidateLyric(cand, http = createHttp()) {
    if (cand.source === "qq") {
        return getQQLyric(cand.id, http);
    }
    if (cand.source === "netease") {
        return getNeteaseLyric(cand.id, http);
    }
    if (cand.source === "lrclib") {
        return getLrclibLyric(cand, http);
    }
    if (cand.source === "kugou") {
        return getKugouDirectLyric(cand.id, cand.accesskey || "", http);
    }
    return null;
}
exports.fetchCandidateLyric = fetchCandidateLyric;
async function searchAllSources(rawQuery, options) {
    const http = (options === null || options === void 0 ? void 0 : options.http) || createHttp();
    const page = (options === null || options === void 0 ? void 0 : options.page) || 1;
    const parsed = parseMusicQuery(rawQuery);
    const q = parsed.cleanQuery;
    if (page > 1) {
        const ne = await searchNetease(q, page, 12, http);
        const sorted = ne.items.sort((a, b) => scoreCandidate(b, parsed, options === null || options === void 0 ? void 0 : options.durationSec) -
            scoreCandidate(a, parsed, options === null || options === void 0 ? void 0 : options.durationSec));
        return { parsed, candidates: sorted, isEnd: ne.isEnd };
    }
    const tasks = [
        searchQQ(q, http),
        searchNetease(q, 1, 10, http).then((r) => r.items),
        searchLrclib(q, http),
    ];
    if (parsed.songTitle && parsed.songTitle !== q) {
        tasks.push(searchQQ(parsed.songTitle, http));
    }
    if (options === null || options === void 0 ? void 0 : options.includeKugou) {
        tasks.push(searchKugouDirect(q, options === null || options === void 0 ? void 0 : options.durationSec, http));
    }
    const settled = await Promise.all(tasks);
    const seen = new Set();
    const all = [];
    for (const list of settled) {
        for (const item of list) {
            const key = `${item.source}:${item.id}`;
            if (!seen.has(key)) {
                seen.add(key);
                all.push(item);
            }
        }
    }
    all.sort((a, b) => scoreCandidate(b, parsed, options === null || options === void 0 ? void 0 : options.durationSec) -
        scoreCandidate(a, parsed, options === null || options === void 0 ? void 0 : options.durationSec));
    return { parsed, candidates: all, isEnd: false };
}
exports.searchAllSources = searchAllSources;
async function findBestOfficialLyric(rawTitle, rawArtist = "", durationSec, http = createHttp()) {
    const parsed = parseMusicQuery(rawTitle, rawArtist);
    let { candidates } = await searchAllSources(parsed.cleanQuery, {
        durationSec,
        includeKugou: false,
        page: 1,
        http,
    });
    const topScore = candidates.length > 0 ? scoreCandidate(candidates[0], parsed, durationSec) : -999;
    if (topScore < 40 &&
        parsed.songTitle &&
        parsed.songTitle !== parsed.cleanQuery) {
        const retry = await searchAllSources(parsed.songTitle, {
            durationSec,
            includeKugou: false,
            page: 1,
            http,
        });
        const seen = new Set(candidates.map((c) => `${c.source}:${c.id}`));
        for (const c of retry.candidates) {
            const k = `${c.source}:${c.id}`;
            if (!seen.has(k)) {
                seen.add(k);
                candidates.push(c);
            }
        }
        candidates.sort((a, b) => scoreCandidate(b, parsed, durationSec) -
            scoreCandidate(a, parsed, durationSec));
    }
    const top = candidates.slice(0, 6);
    let bestTimed = null;
    let fallbackPlain = null;
    for (const cand of top) {
        const sc = scoreCandidate(cand, parsed, durationSec);
        if (sc < 5)
            continue;
        const lrc = await fetchCandidateLyric(cand, http);
        if (!lrc || !isMeaningfulLyric(lrc.rawLrc))
            continue;
        const headerSlice = lrc.rawLrc.slice(0, 220);
        if (hasUnwantedVariantMarker(headerSlice, parsed)) {
            continue;
        }
        if (hasTimestamps(lrc.rawLrc)) {
            const isChineseLrc = /[\u4e00-\u9fff]/.test(lrc.rawLrc) &&
                !/[\u3040-\u30ff\uac00-\ud7af]/.test(lrc.rawLrc);
            if (lrc.translation || isChineseLrc) {
                return lrc;
            }
            if (!bestTimed) {
                bestTimed = lrc;
            }
        }
        else if (!fallbackPlain) {
            fallbackPlain = lrc;
        }
    }
    if (bestTimed) {
        return bestTimed;
    }
    const kgList = await searchKugouDirect(parsed.cleanQuery, durationSec, http);
    kgList.sort((a, b) => scoreCandidate(b, parsed, durationSec) -
        scoreCandidate(a, parsed, durationSec));
    for (const cand of kgList.slice(0, 3)) {
        const lrc = await fetchCandidateLyric(cand, http);
        if (!lrc || !isMeaningfulLyric(lrc.rawLrc))
            continue;
        if (hasUnwantedVariantMarker(lrc.rawLrc.slice(0, 220), parsed))
            continue;
        if (hasTimestamps(lrc.rawLrc))
            return lrc;
        if (!fallbackPlain)
            fallbackPlain = lrc;
    }
    return fallbackPlain;
}
exports.findBestOfficialLyric = findBestOfficialLyric;

  return module.exports;
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dayjs_1 = __importDefault(require("dayjs"));
const he_1 = __importDefault(require("he"));
const crypto_js_1 = __importDefault(require("crypto-js"));
const lyricCore_1 = __shared_lyricCore;
const http = (0, lyricCore_1.createHttp)(8000);
const headers = {
    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    accept: "*/*",
    "accept-encoding": "gzip, deflate, br",
    "accept-language": "zh-CN,zh;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6",
};
let cookie;
function getUserVars() {
    try {
        if (typeof env !== "undefined" && env) {
            if (typeof env.getUserVariables === "function") {
                return env.getUserVariables() || {};
            }
            if (env.userVariables) {
                return env.userVariables;
            }
        }
    }
    catch {
    }
    return {};
}
async function getCid(bvid, aid) {
    const params = bvid ? { bvid } : { aid };
    const cidRes = (await http.get("https://api.bilibili.com/x/web-interface/view", {
        headers,
        params,
    })).data;
    return cidRes;
}
function durationToSec(duration) {
    if (typeof duration === "number") {
        return duration;
    }
    if (typeof duration === "string") {
        const dur = duration.split(":");
        return dur.reduce((prev, curr) => 60 * prev + +curr, 0);
    }
    return 0;
}
const searchHeaders = {
    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    accept: "application/json, text/plain, */*",
    "accept-encoding": "gzip, deflate, br",
    origin: "https://search.bilibili.com",
    "sec-fetch-site": "same-site",
    "sec-fetch-mode": "cors",
    "sec-fetch-dest": "empty",
    referer: "https://search.bilibili.com/",
    "accept-language": "zh-CN,zh;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6",
};
async function getCookie() {
    if (!cookie) {
        cookie = (await http.get("https://api.bilibili.com/x/frontend/finger/spi", {
            headers: {
                "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.3 Mobile/15E148 Safari/604.1 Edg/114.0.0.0",
            },
        })).data.data;
    }
    return cookie;
}
const pageSize = 20;
async function searchBase(keyword, page, searchType) {
    await getCookie();
    const params = {
        context: "",
        page,
        order: "",
        page_size: pageSize,
        keyword,
        duration: "",
        tids_1: "",
        tids_2: "",
        __refresh__: true,
        _extra: "",
        highlight: 1,
        single_column: 0,
        platform: "pc",
        from_source: "",
        search_type: searchType,
        dynamic_offset: 0,
    };
    const res = (await http.get("https://api.bilibili.com/x/web-interface/search/type", {
        headers: {
            ...searchHeaders,
            cookie: `buvid3=${(cookie === null || cookie === void 0 ? void 0 : cookie.b_3) || ""};buvid4=${(cookie === null || cookie === void 0 ? void 0 : cookie.b_4) || ""}`,
        },
        params,
    })).data;
    return res.data;
}
async function getFavoriteList(id) {
    const result = [];
    const ps = 20;
    let page = 1;
    while (true) {
        try {
            const { data: { data: { medias, has_more }, }, } = await http.get("https://api.bilibili.com/x/v3/fav/resource/list", {
                headers,
                params: {
                    media_id: id,
                    platform: "web",
                    ps,
                    pn: page,
                },
            });
            if (Array.isArray(medias)) {
                result.push(...medias);
            }
            if (!has_more) {
                break;
            }
            page += 1;
        }
        catch (error) {
            console.warn(error);
            break;
        }
    }
    return result;
}
function formatMedia(result) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
    const title = he_1.default.decode((_b = (_a = result.title) === null || _a === void 0 ? void 0 : _a.replace(/(<em(.*?)>)|(<\/em>)/g, "")) !== null && _b !== void 0 ? _b : "");
    const parsed = (0, lyricCore_1.parseMusicQuery)(title);
    return {
        id: (_d = (_c = result.cid) !== null && _c !== void 0 ? _c : result.bvid) !== null && _d !== void 0 ? _d : result.aid,
        aid: result.aid,
        bvid: result.bvid,
        artist: (_e = result.author) !== null && _e !== void 0 ? _e : (_f = result.owner) === null || _f === void 0 ? void 0 : _f.name,
        title,
        alias: parsed.songTitle || ((_g = title.match(/《(.+?)》/)) === null || _g === void 0 ? void 0 : _g[1]),
        album: (_h = result.bvid) !== null && _h !== void 0 ? _h : result.aid,
        artwork: ((_j = result.pic) === null || _j === void 0 ? void 0 : _j.startsWith("//"))
            ? "https:".concat(result.pic)
            : result.pic,
        duration: durationToSec(result.duration),
        tags: (_k = result.tag) === null || _k === void 0 ? void 0 : _k.split(","),
        date: dayjs_1.default.unix(result.pubdate || result.created).format("YYYY-MM-DD"),
    };
}
async function searchAlbum(keyword, page) {
    const resultData = await searchBase(keyword, page, "video");
    const albums = ((resultData === null || resultData === void 0 ? void 0 : resultData.result) || []).map(formatMedia);
    return {
        isEnd: ((resultData === null || resultData === void 0 ? void 0 : resultData.numResults) || 0) <= page * pageSize,
        data: albums,
    };
}
async function searchArtist(keyword, page) {
    const resultData = await searchBase(keyword, page, "bili_user");
    const artists = ((resultData === null || resultData === void 0 ? void 0 : resultData.result) || []).map((result) => {
        var _a;
        return ({
            name: result.uname,
            id: result.mid,
            fans: result.fans,
            description: result.usign,
            avatar: ((_a = result.upic) === null || _a === void 0 ? void 0 : _a.startsWith("//"))
                ? `https:${result.upic}`
                : result.upic,
            worksNum: result.videos,
        });
    });
    return {
        isEnd: ((resultData === null || resultData === void 0 ? void 0 : resultData.numResults) || 0) <= page * pageSize,
        data: artists,
    };
}
function getMixinKey(e) {
    const t = [];
    [
        46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
        33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40,
        61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11,
        36, 20, 34, 44, 52,
    ].forEach((r) => {
        if (e.charAt(r))
            t.push(e.charAt(r));
    });
    return t.join("").slice(0, 32);
}
function hmacSha256(key, message) {
    const hmac = crypto_js_1.default.HmacSHA256(message, key);
    return hmac.toString(crypto_js_1.default.enc.Hex);
}
async function getBiliTicket(csrf) {
    const ts = Math.floor(Date.now() / 1000);
    const hexSign = hmacSha256("XgwSnGZ1p", `ts${ts}`);
    const url = "https://api.bilibili.com/bapis/bilibili.api.ticket.v1.Ticket/GenWebTicket";
    const response = await http.post(url, null, {
        params: {
            key_id: "ec02",
            hexsign: hexSign,
            "context[ts]": ts,
            csrf: csrf || "",
        },
        headers: {
            "User-Agent": "Mozilla/5.0 (X11; Linux x86_64; rv:109.0) Gecko/20100101 Firefox/115.0",
        },
    });
    return response.data.data;
}
let img;
let sub;
let syncedTime;
async function getWBIKeys() {
    if (img && sub && syncedTime && syncedTime.getDate() === new Date().getDate()) {
        return { img, sub };
    }
    const data = await getBiliTicket("");
    const imgUrl = data.nav.img;
    img = imgUrl.slice(imgUrl.lastIndexOf("/") + 1, imgUrl.lastIndexOf("."));
    const subUrl = data.nav.sub;
    sub = subUrl.slice(subUrl.lastIndexOf("/") + 1, subUrl.lastIndexOf("."));
    syncedTime = new Date();
    return { img, sub };
}
async function getRid(params) {
    const wbiKeys = await getWBIKeys();
    const npi = (wbiKeys.img || "") + (wbiKeys.sub || "");
    const o = getMixinKey(npi);
    const l = Object.keys(params).sort();
    const c = [];
    const u = /[!'()*]/g;
    for (let d = 0; d < l.length; ++d) {
        let p = params[l[d]];
        if (p && typeof p === "string") {
            p = p.replace(u, "");
        }
        if (p !== null && p !== undefined) {
            c.push(`${encodeURIComponent(l[d])}=${encodeURIComponent(p)}`);
        }
    }
    const f = c.join("&");
    return crypto_js_1.default.MD5(f + o).toString();
}
async function getArtistWorks(artistItem, page, type) {
    var _a, _b, _c, _d;
    const queryHeaders = {
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        accept: "*/*",
        "accept-encoding": "gzip, deflate, br",
        origin: "https://space.bilibili.com",
        "sec-fetch-site": "same-site",
        "sec-fetch-mode": "cors",
        "sec-fetch-dest": "empty",
        referer: `https://space.bilibili.com/${artistItem.id}/video`,
    };
    await getCookie();
    const now = Math.round(Date.now() / 1e3);
    const params = {
        mid: artistItem.id,
        ps: 30,
        tid: 0,
        pn: page,
        web_location: 1550101,
        order_avoided: true,
        order: "pubdate",
        keyword: "",
        platform: "web",
        dm_img_list: "[]",
        dm_img_str: "V2ViR0wgMS4wIChPcGVuR0wgRVMgMi4wIENocm9taXVtKQ",
        dm_cover_img_str: "QU5HTEUgKE5WSURJQSwgTlZJRElBIEdlRm9yY2UgR1RYIDE2NTAgKDB4MDAwMDFGOTEpIERpcmVjdDNEMTEgdnNfNV8wIHBzXzVfMCwgRDNEMTEpR29vZ2xlIEluYy4gKE5WSURJQS",
        dm_img_inter: '{"ds":[],"wh":[0,0,0],"of":[0,0,0]}',
        wts: now.toString(),
    };
    const w_rid = await getRid(params);
    const res = (await http.get("https://api.bilibili.com/x/space/wbi/arc/search", {
        headers: {
            ...queryHeaders,
            cookie: `buvid3=${(cookie === null || cookie === void 0 ? void 0 : cookie.b_3) || ""};buvid4=${(cookie === null || cookie === void 0 ? void 0 : cookie.b_4) || ""}`,
        },
        params: {
            ...params,
            w_rid,
        },
    })).data;
    const resultData = res.data;
    const albums = (((_a = resultData === null || resultData === void 0 ? void 0 : resultData.list) === null || _a === void 0 ? void 0 : _a.vlist) || []).map(formatMedia);
    return {
        isEnd: (((_b = resultData === null || resultData === void 0 ? void 0 : resultData.page) === null || _b === void 0 ? void 0 : _b.pn) || 1) * (((_c = resultData === null || resultData === void 0 ? void 0 : resultData.page) === null || _c === void 0 ? void 0 : _c.ps) || 30) >=
            (((_d = resultData === null || resultData === void 0 ? void 0 : resultData.page) === null || _d === void 0 ? void 0 : _d.count) || 0),
        data: albums,
    };
}
async function getMediaSource(musicItem, quality) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    let cid = musicItem.cid;
    if (!cid) {
        const viewRes = await getCid(musicItem.bvid, musicItem.aid);
        cid = (_a = viewRes === null || viewRes === void 0 ? void 0 : viewRes.data) === null || _a === void 0 ? void 0 : _a.cid;
    }
    const _params = musicItem.bvid
        ? { bvid: musicItem.bvid }
        : { aid: musicItem.aid };
    const res = (await http.get("https://api.bilibili.com/x/player/playurl", {
        headers,
        params: { ..._params, cid, fnval: 16 },
    })).data;
    let url;
    if ((_d = (_c = (_b = res.data) === null || _b === void 0 ? void 0 : _b.dash) === null || _c === void 0 ? void 0 : _c.audio) === null || _d === void 0 ? void 0 : _d.length) {
        const audios = res.data.dash.audio;
        audios.sort((a, b) => a.bandwidth - b.bandwidth);
        const qualityIdx = {
            low: 0,
            standard: 1,
            high: 2,
            super: 3,
        };
        const idx = (_e = qualityIdx[quality]) !== null && _e !== void 0 ? _e : 1;
        const picked = audios[idx] || audios[audios.length - 1];
        url = picked.baseUrl || picked.base_url;
    }
    else if ((_g = (_f = res.data) === null || _f === void 0 ? void 0 : _f.durl) === null || _g === void 0 ? void 0 : _g.length) {
        url = res.data.durl[0].url;
    }
    if (!url)
        return null;
    const hostUrl = url.substring(url.indexOf("/") + 2);
    const _headers = {
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        accept: "*/*",
        host: hostUrl.substring(0, hostUrl.indexOf("/")),
        "accept-encoding": "gzip, deflate, br",
        connection: "keep-alive",
        referer: "https://www.bilibili.com/video/".concat((_h = (musicItem.bvid !== null && musicItem.bvid !== undefined
            ? musicItem.bvid
            : musicItem.aid)) !== null && _h !== void 0 ? _h : ""),
    };
    return {
        url,
        headers: _headers,
    };
}
function formatLrcTimestamp(seconds) {
    const safe = Math.max(0, Number(seconds) || 0);
    const mins = Math.floor(safe / 60);
    const secs = safe - mins * 60;
    const mm = String(mins).padStart(2, "0");
    const ss = secs.toFixed(2).padStart(5, "0");
    return `[${mm}:${ss}]`;
}
function biliSubtitleBodyToLrc(body) {
    if (!Array.isArray(body) || body.length === 0)
        return "";
    const lines = [];
    for (const seg of body) {
        const content = String((seg === null || seg === void 0 ? void 0 : seg.content) || "")
            .replace(/\r?\n/g, " ")
            .trim();
        if (!content)
            continue;
        lines.push(`${formatLrcTimestamp(seg.from)}${content}`);
    }
    return lines.join("\n");
}
async function downloadBiliSubtitle(subtitleUrl) {
    var _a;
    if (!subtitleUrl)
        return "";
    const fullUrl = subtitleUrl.startsWith("//")
        ? `https:${subtitleUrl}`
        : subtitleUrl;
    const res = await http.get(fullUrl, {
        headers: {
            "user-agent": headers["user-agent"],
            referer: "https://www.bilibili.com/",
        },
    });
    return biliSubtitleBodyToLrc((_a = res.data) === null || _a === void 0 ? void 0 : _a.body);
}
async function fetchBiliSubtitles(musicItem, sessdata, allowAi) {
    var _a, _b, _c, _d, _e, _f;
    if (!sessdata)
        return null;
    try {
        let cid = musicItem.cid;
        let bvid = musicItem.bvid;
        let aid = musicItem.aid;
        if (!cid) {
            const view = await getCid(bvid, aid);
            cid = (_a = view === null || view === void 0 ? void 0 : view.data) === null || _a === void 0 ? void 0 : _a.cid;
            bvid = bvid || ((_b = view === null || view === void 0 ? void 0 : view.data) === null || _b === void 0 ? void 0 : _b.bvid);
            aid = aid || ((_c = view === null || view === void 0 ? void 0 : view.data) === null || _c === void 0 ? void 0 : _c.aid);
        }
        if (!cid || (!bvid && !aid))
            return null;
        await getCookie();
        const wts = Math.floor(Date.now() / 1000);
        const params = {
            cid,
            ...(bvid ? { bvid } : { aid }),
            wts,
        };
        const w_rid = await getRid(params);
        const cleanSess = sessdata.trim().replace(/^SESSDATA=/i, "");
        const cookieHeader = [
            `SESSDATA=${cleanSess}`,
            (cookie === null || cookie === void 0 ? void 0 : cookie.b_3) ? `buvid3=${cookie.b_3}` : "",
            (cookie === null || cookie === void 0 ? void 0 : cookie.b_4) ? `buvid4=${cookie.b_4}` : "",
        ]
            .filter(Boolean)
            .join("; ");
        const res = await http.get("https://api.bilibili.com/x/player/wbi/v2", {
            params: { ...params, w_rid },
            headers: {
                ...headers,
                referer: `https://www.bilibili.com/video/${bvid || `av${aid}`}`,
                cookie: cookieHeader,
            },
        });
        const subtitles = ((_f = (_e = (_d = res.data) === null || _d === void 0 ? void 0 : _d.data) === null || _e === void 0 ? void 0 : _e.subtitle) === null || _f === void 0 ? void 0 : _f.subtitles) || [];
        if (!Array.isArray(subtitles) || subtitles.length === 0)
            return null;
        const manual = subtitles.filter((s) => (s === null || s === void 0 ? void 0 : s.subtitle_url) && !String(s.lan || "").startsWith("ai-"));
        const aiSubs = subtitles.filter((s) => (s === null || s === void 0 ? void 0 : s.subtitle_url) && String(s.lan || "").startsWith("ai-"));
        const pool = manual.length > 0 ? manual : allowAi ? aiSubs : [];
        if (pool.length === 0)
            return null;
        const isZh = (lan) => /^zh/i.test(lan) || /ai-zh/i.test(lan);
        const zhTrack = pool.find((s) => isZh(String(s.lan || "")));
        const foreignTrack = pool.find((s) => !isZh(String(s.lan || "")));
        if (manual.length >= 2 && foreignTrack && zhTrack) {
            const [origLrc, transLrc] = await Promise.all([
                downloadBiliSubtitle(foreignTrack.subtitle_url),
                downloadBiliSubtitle(zhTrack.subtitle_url),
            ]);
            if (origLrc) {
                return {
                    rawLrc: origLrc,
                    ...(transLrc ? { translation: transLrc } : {}),
                };
            }
        }
        const picked = zhTrack || pool[0];
        const lrc = await downloadBiliSubtitle(picked.subtitle_url);
        if (!lrc)
            return null;
        if (lrc.split("\n").length < 4)
            return null;
        return { rawLrc: lrc };
    }
    catch {
        return null;
    }
}
async function getLyric(musicItem) {
    const vars = getUserVars();
    const sessdata = (vars.SESSDATA || "").trim();
    const preferSub = (vars.preferBiliSubtitle || "yes").trim().toLowerCase();
    const allowAi = (vars.allowAiSubtitle || "no").trim().toLowerCase() === "yes" ||
        (vars.allowAiSubtitle || "").trim().toLowerCase() === "true";
    if (sessdata && preferSub !== "no" && preferSub !== "false") {
        const manualSub = await fetchBiliSubtitles(musicItem, sessdata, false);
        if (manualSub === null || manualSub === void 0 ? void 0 : manualSub.rawLrc) {
            return manualSub;
        }
    }
    const official = await (0, lyricCore_1.findBestOfficialLyric)(musicItem.title || musicItem.alias || "", musicItem.artist || "", durationToSec(musicItem.duration || 0), http);
    if (official === null || official === void 0 ? void 0 : official.rawLrc) {
        return official;
    }
    if (sessdata && allowAi) {
        const aiSub = await fetchBiliSubtitles(musicItem, sessdata, true);
        if (aiSub === null || aiSub === void 0 ? void 0 : aiSub.rawLrc) {
            return aiSub;
        }
    }
    return null;
}
async function getTopLists() {
    var _a, _b;
    const precious = {
        title: "入站必刷",
        data: [
            {
                id: "popular/precious?page_size=100&page=1",
                title: "入站必刷",
                coverImg: "https://s1.hdslb.com/bfs/static/jinkela/popular/assets/icon_history.png",
            },
        ],
    };
    const weekly = {
        title: "每周必看",
        data: [],
    };
    const weeklyRes = await http.get("https://api.bilibili.com/x/web-interface/popular/series/list", {
        headers: {
            "user-agent": headers["user-agent"],
        },
    });
    weekly.data = (((_b = (_a = weeklyRes.data) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.list) || []).slice(0, 8).map((e) => ({
        id: `popular/series/one?number=${e.number}`,
        title: e.subject,
        description: e.name,
        coverImg: "https://s1.hdslb.com/bfs/static/jinkela/popular/assets/icon_weekly.png",
    }));
    const boardKeys = [
        { id: "ranking/v2?rid=0&type=all", title: "全站" },
        { id: "ranking/v2?rid=3&type=all", title: "音乐" },
        { id: "ranking/v2?rid=1&type=all", title: "动画" },
        { id: "ranking/v2?rid=119&type=all", title: "鬼畜" },
        { id: "ranking/v2?rid=168&type=all", title: "国创相关" },
        { id: "ranking/v2?rid=129&type=all", title: "舞蹈" },
        { id: "ranking/v2?rid=4&type=all", title: "游戏" },
        { id: "ranking/v2?rid=36&type=all", title: "知识" },
        { id: "ranking/v2?rid=188&type=all", title: "科技" },
        { id: "ranking/v2?rid=234&type=all", title: "运动" },
        { id: "ranking/v2?rid=223&type=all", title: "汽车" },
        { id: "ranking/v2?rid=160&type=all", title: "生活" },
        { id: "ranking/v2?rid=211&type=all", title: "美食" },
        { id: "ranking/v2?rid=217&type=all", title: "动物圈" },
        { id: "ranking/v2?rid=155&type=all", title: "时尚" },
        { id: "ranking/v2?rid=5&type=all", title: "娱乐" },
        { id: "ranking/v2?rid=181&type=all", title: "影视" },
        { id: "ranking/v2?rid=0&type=origin", title: "原创" },
        { id: "ranking/v2?rid=0&type=rookie", title: "新人" },
    ];
    const board = {
        title: "排行榜",
        data: boardKeys.map((_) => ({
            ..._,
            coverImg: "https://s1.hdslb.com/bfs/static/jinkela/popular/assets/icon_rank.png",
        })),
    };
    return [weekly, precious, board];
}
async function getTopListDetail(topListItem) {
    var _a, _b;
    const res = await http.get(`https://api.bilibili.com/x/web-interface/${topListItem.id}`, {
        headers: {
            ...headers,
            referer: "https://www.bilibili.com/",
        },
    });
    return {
        ...topListItem,
        musicList: (((_b = (_a = res.data) === null || _a === void 0 ? void 0 : _a.data) === null || _b === void 0 ? void 0 : _b.list) || []).map(formatMedia),
    };
}
async function importMusicSheet(urlLike) {
    var _a, _b, _c, _d;
    let id;
    if (!id)
        id = (_a = urlLike.match(/^\s*(\d+)\s*$/)) === null || _a === void 0 ? void 0 : _a[1];
    if (!id)
        id = (_b = urlLike.match(/^(?:.*)fid=(\d+).*$/)) === null || _b === void 0 ? void 0 : _b[1];
    if (!id)
        id = (_c = urlLike.match(/\/playlist\/pl(\d+)/i)) === null || _c === void 0 ? void 0 : _c[1];
    if (!id)
        id = (_d = urlLike.match(/\/list\/ml(\d+)/i)) === null || _d === void 0 ? void 0 : _d[1];
    if (!id)
        return;
    const musicSheet = await getFavoriteList(id);
    return musicSheet.map((_) => {
        var _a, _b;
        return ({
            id: _.id,
            aid: _.aid,
            bvid: _.bvid,
            artwork: _.cover,
            title: _.title,
            alias: (0, lyricCore_1.parseMusicQuery)(_.title).songTitle,
            artist: (_a = _.upper) === null || _a === void 0 ? void 0 : _a.name,
            album: (_b = _.bvid) !== null && _b !== void 0 ? _b : _.aid,
            duration: durationToSec(_.duration),
        });
    });
}
function formatComment(item) {
    var _a, _b, _c, _d, _e;
    return {
        id: item.rpid,
        nickName: (_a = item.member) === null || _a === void 0 ? void 0 : _a.uname,
        avatar: (_b = item.member) === null || _b === void 0 ? void 0 : _b.avatar,
        comment: (_c = item.content) === null || _c === void 0 ? void 0 : _c.message,
        like: item.like,
        createAt: item.ctime * 1000,
        location: ((_e = (_d = item.reply_control) === null || _d === void 0 ? void 0 : _d.location) === null || _e === void 0 ? void 0 : _e.startsWith("IP属地："))
            ? item.reply_control.location.slice(5)
            : undefined,
    };
}
async function getMusicComments(musicItem) {
    var _a, _b;
    const params = {
        type: 1,
        mode: 3,
        oid: musicItem.aid,
        plat: 1,
        web_location: 1315875,
        wts: Math.floor(Date.now() / 1000),
    };
    const w_rid = await getRid(params);
    const res = (await http.get("https://api.bilibili.com/x/v2/reply/wbi/main", {
        headers,
        params: { ...params, w_rid },
    })).data;
    const data = ((_a = res.data) === null || _a === void 0 ? void 0 : _a.replies) || [];
    const comments = [];
    for (let i = 0; i < data.length; ++i) {
        comments[i] = formatComment(data[i]);
        if ((_b = data[i].replies) === null || _b === void 0 ? void 0 : _b.length) {
            comments[i].replies = data[i].replies.map(formatComment);
        }
    }
    return {
        isEnd: true,
        data: comments,
    };
}
module.exports = {
    platform: "bilibili",
    appVersion: ">=0.0",
    version: "0.3.0",
    author: "猫头猫 / enhanced",
    cacheControl: "no-cache",
    srcUrl: "https://gitee.com/henyuer/myMusicfreePlugins/raw/master/dist/bilibili/index.js",
    primaryKey: ["id", "aid", "bvid", "cid"],
    userVariables: [
        {
            key: "SESSDATA",
            name: "B站 Cookie SESSDATA（可选）",
            hint: "仅用于抓取视频自带的人工 CC 字幕；不填也会自动匹配 QQ/网易云/LRCLIB 正版歌词",
        },
        {
            key: "preferBiliSubtitle",
            name: "优先使用 B 站人工字幕",
            hint: "默认 yes；填 no 则跳过 B 站字幕，直接匹配正版音乐歌词",
        },
        {
            key: "allowAiSubtitle",
            name: "无歌词时降级用 B 站 AI 字幕",
            hint: "默认 no；填 yes 时在正版词库也找不到歌词时回退使用 AI 字幕",
        },
    ],
    hints: {
        importMusicSheet: [
            "bilibili 移动端：APP点击我的，空间，右上角分享，复制链接，浏览器打开切换桌面版网站，点击播放全部视频，复制链接",
            "bilibili H5/PC端：复制收藏夹URL，或者直接输入ID即可",
            "非公开收藏夹无法导入，编辑收藏夹改为公开即可",
            "导入时间和歌单大小有关，请耐心等待",
        ],
    },
    supportedSearchType: ["music", "album", "artist"],
    async search(keyword, page, type) {
        if (type === "album" || type === "music") {
            return await searchAlbum(keyword, page);
        }
        if (type === "artist") {
            return await searchArtist(keyword, page);
        }
        return { isEnd: true, data: [] };
    },
    getMediaSource,
    getLyric,
    async getAlbumInfo(albumItem) {
        var _a;
        const cidRes = await getCid(albumItem.bvid, albumItem.aid);
        const _ref2 = (_a = cidRes === null || cidRes === void 0 ? void 0 : cidRes.data) !== null && _a !== void 0 ? _a : {};
        const cid = _ref2.cid;
        const pages = _ref2.pages || [];
        let musicList;
        if (pages.length <= 1) {
            musicList = [{ ...albumItem, cid }];
        }
        else {
            musicList = pages.map((_) => ({
                ...albumItem,
                cid: _.cid,
                title: _.part,
                alias: (0, lyricCore_1.parseMusicQuery)(_.part).songTitle,
                duration: durationToSec(_.duration),
                id: _.cid,
            }));
        }
        return { musicList };
    },
    getArtistWorks,
    getTopLists,
    getTopListDetail,
    importMusicSheet,
    getMusicComments,
};
