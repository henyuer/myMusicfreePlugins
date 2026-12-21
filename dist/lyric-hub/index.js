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
Object.defineProperty(exports, "__esModule", { value: true });
const lyricCore_1 = __shared_lyricCore;
const http = (0, lyricCore_1.createHttp)(8000);
const SOURCE_LABELS = {
    qq: "QQ音乐",
    netease: "网易云",
    lrclib: "LRCLIB",
    kugou: "酷狗",
};
function formatAlbumWithSource(cand) {
    const tag = `[${SOURCE_LABELS[cand.source] || cand.source}]`;
    return cand.album ? `${tag} ${cand.album}` : tag;
}
async function search(query, page, type) {
    if (type !== "lyric") {
        return { isEnd: true, data: [] };
    }
    const { candidates, isEnd } = await (0, lyricCore_1.searchAllSources)(query, {
        page: page || 1,
        includeKugou: false,
        http,
    });
    const data = candidates.map((cand) => ({
        id: `${cand.source}:${cand.id}`,
        title: cand.title,
        artist: cand.artist,
        album: formatAlbumWithSource(cand),
        duration: cand.duration,
        _source: cand.source,
        _rawId: cand.id,
        _accesskey: cand.accesskey,
        _syncedLyrics: cand.syncedLyrics,
        _plainLyrics: cand.plainLyrics,
    }));
    return { isEnd, data };
}
async function getLyric(musicItem) {
    let source = musicItem._source;
    let rawId = musicItem._rawId || "";
    if (!source && typeof musicItem.id === "string" && musicItem.id.includes(":")) {
        const idx = musicItem.id.indexOf(":");
        source = musicItem.id.slice(0, idx);
        rawId = musicItem.id.slice(idx + 1);
    }
    if (!source || !rawId) {
        return null;
    }
    return (0, lyricCore_1.fetchCandidateLyric)({
        id: rawId,
        source,
        title: musicItem.title || "",
        artist: musicItem.artist || "",
        accesskey: musicItem._accesskey,
        syncedLyrics: musicItem._syncedLyrics,
        plainLyrics: musicItem._plainLyrics,
    }, http);
}
module.exports = {
    platform: "正版歌词聚合",
    version: "1.0.0",
    author: "henyuer",
    srcUrl: "https://gitee.com/henyuer/myMusicfreePlugins/raw/master/dist/lyric-hub/index.js",
    cacheControl: "no-store",
    supportedSearchType: ["lyric"],
    search,
    getLyric,
};
