import axios from "axios";

export type LyricSourceType = "qq" | "netease" | "lrclib" | "kugou";

export interface LyricCandidate {
  id: string;
  source: LyricSourceType;
  title: string;
  artist: string;
  album?: string;
  duration?: number; // seconds
  accesskey?: string; // kugou
  syncedLyrics?: string; // lrclib pre-fetched
  plainLyrics?: string; // lrclib pre-fetched
  rankIndex?: number;
}

export interface RawLyricResult {
  rawLrc: string;
  translation?: string;
  romanization?: string;
}

export interface ParsedMusicQuery {
  rawTitle: string;
  cleanQuery: string;
  songTitle: string;
  artistHint: string;
  wantsLive: boolean;
  wantsCover: boolean;
  wantsRemixOrDj: boolean;
  wantsInstrumental: boolean;
}

const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

export function createHttp(timeout = 8000): any {
  const ax = (axios as any).default || axios;
  return ax.create({ timeout });
}

// Pure JS Base64 -> UTF-8 decoder (safe on Hermes / RN / Node without Buffer)
export function decodeBase64Utf8(str: string): string {
  if (!str) return "";
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
  const clean = String(str).replace(/[^A-Za-z0-9+/=]/g, "");
  const bytes: number[] = [];
  let i = 0;
  while (i < clean.length) {
    const e1 = chars.indexOf(clean.charAt(i++));
    const e2 = chars.indexOf(clean.charAt(i++));
    const e3 = chars.indexOf(clean.charAt(i++));
    const e4 = chars.indexOf(clean.charAt(i++));
    if (e1 < 0 || e2 < 0) break;
    bytes.push((e1 << 2) | (e2 >> 4));
    if (e3 !== 64 && e3 >= 0) bytes.push(((e2 & 15) << 4) | (e3 >> 2));
    if (e4 !== 64 && e4 >= 0) bytes.push(((e3 & 3) << 6) | e4);
  }
  let result = "";
  i = 0;
  while (i < bytes.length) {
    const b = bytes[i++];
    let codePoint = 0xfffd;
    if (b < 0x80) {
      codePoint = b;
    } else if ((b >> 5) === 0x06 && i < bytes.length) {
      codePoint = ((b & 0x1f) << 6) | (bytes[i++] & 0x3f);
    } else if ((b >> 4) === 0x0e && i + 1 < bytes.length) {
      codePoint =
        ((b & 0x0f) << 12) |
        ((bytes[i++] & 0x3f) << 6) |
        (bytes[i++] & 0x3f);
    } else if ((b >> 3) === 0x1e && i + 2 < bytes.length) {
      codePoint =
        ((b & 0x07) << 18) |
        ((bytes[i++] & 0x3f) << 12) |
        ((bytes[i++] & 0x3f) << 6) |
        (bytes[i++] & 0x3f);
    }
    try {
      result += String.fromCodePoint(codePoint);
    } catch {
      result += "\ufffd";
    }
  }
  return result;
}

export function decodeHtmlEntities(str: string): string {
  if (!str) return "";
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try {
        return String.fromCodePoint(parseInt(hex, 16));
      } catch {
        return _;
      }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCodePoint(parseInt(dec, 10));
      } catch {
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

export function cleanLrcText(raw?: string): string {
  if (!raw || typeof raw !== "string") return "";
  let text = decodeHtmlEntities(raw).replace(/\r\n?/g, "\n");
  // Strip NetEase JSON credit metadata lines like {"t":0,"c":[{"tx":"作词: ..."}]}
  text = text
    .split("\n")
    .filter((line) => !/^\s*\{"t"\s*:\s*\d+/.test(line))
    .join("\n");
  // Strip enhanced word-level timestamps like <00:01.234> from LRCLIB
  text = text.replace(/<\d+:\d+(?:\.\d+)?>/g, "");
  // Normalize 3-digit fractional seconds to keep standard LRC neat (MusicFree supports both, keep intact)
  return text.trim();
}

export function hasTimestamps(lrc?: string): boolean {
  return Boolean(lrc && /\[\d+:\d+(?::\d+)?(?:\.\d+)?\]/.test(lrc));
}

export function isMeaningfulLyric(lrc?: string): boolean {
  if (!lrc) return false;
  const lines = lrc
    .split("\n")
    .map((l) => l.replace(/\[\d+:\d+(?::\d+)?(?:\.\d+)?\]/g, "").trim())
    .filter((l) => l && !/^\[[a-zA-Z]+:.*\]$/.test(l));
  if (lines.length === 0) return false;
  if (
    lines.length <= 2 &&
    lines.every((l) => /纯音乐|没有填词|暂无歌词|请欣赏/.test(l))
  ) {
    return false;
  }
  return true;
}

export function normalizeText(str: string): string {
  return (str || "")
    .toLowerCase()
    .replace(/[\s\-_·・,.，。!！?？'"“”‘’()（）\[\]【】《》「」『』~～\/\\:&+]+/g, "");
}

function isBracketNoise(inner: string): boolean {
  const s = inner.trim();
  if (!s) return true;
  if (
    /(4k|8k|2160p|1080p|720p|60fps|hdr|hi-?res|flac|dsd|sq|hq|hd|mv|pv|av|bv|audio|lyrics?|official|music\s*video|full\s*ver|ver\.?|无损|高音质|音质|杜比|全景声|修复|高清|纯享|完整版|动态歌词|歌词版|歌词|字幕|双语|中日|中英|熟肉|搬运|官方|原声|原画|试听|单曲循环|循环|bgm|op|ed|ost|主题曲|插曲|片尾曲|片头曲|推广曲|推荐|必听|神曲|经典|华语|日系|欧美|国风|中国风|催泪|燃向|治愈|高能)/i.test(
      s
    )
  ) {
    return true;
  }
  return false;
}

function isVersionKeepTag(inner: string): boolean {
  return /(live|现场|演唱会|cover|翻唱|remix|dj|慢摇|acoustic|unplugged|伴奏|instrumental|off\s*vocal|tv\s*size|anime\s*edit|钢琴|吉他|合唱|重制|重置)/i.test(
    inner
  );
}

const NOISE_PHRASE_RE =
  /\b(official\s*music\s*video|official\s*video|official\s*mv|official\s*audio|music\s*video|lyric\s*video|lyrics?|full\s*version|full\s*ver\.?|4k|8k|2160p|1080p60|1080p|720p|60fps|hdr|hi-?res|flac|lossless|hd|hq|mv|pv)\b|(?:4K|8K|2160P|1080P|高清)?修复版|无损音质|高音质|无损|杜比全景声|全景声|官方MV|动态歌词|歌词版|纯享版|纯享|完整版|中日双语|中日字幕|中英字幕|双语字幕|中文字幕|字幕版|带歌词|超清|高清|原画|经典中国风|单曲循环/gi;

export function parseMusicQuery(
  rawTitle: string,
  rawArtist = ""
): ParsedMusicQuery {
  // Normalize NFKC so fancy Unicode fonts like 𝐇𝐢-𝐑𝐞𝐬 become Hi-Res
  const raw = decodeHtmlEntities(String(rawTitle || ""))
    .normalize("NFKC")
    .trim();
  const lowerRaw = raw.toLowerCase();

  const wantsLive = /(live|现场|演唱会|音乐节|巡演)/i.test(lowerRaw);
  const wantsCover = /(cover|翻唱|翻弹|翻奏)/i.test(lowerRaw);
  const wantsRemixOrDj = /(dj|慢摇|remix|加速|0\.8x|1\.2x|1\.5x|nightcore|sped\s*up)/i.test(
    lowerRaw
  );
  const wantsInstrumental = /(伴奏|纯音乐|instrumental|off\s*vocal|消音|钢琴版|吉他版|二胡|笛子|唢呐)/i.test(
    lowerRaw
  );

  let working = raw;

  // 0. Strip anime/drama title prefixes like 《葬送的芙莉莲》ED / 《非自然死亡》主题曲
  working = working.replace(
    /[《「『【\[][^》」』】\]]+[》」』】\]]\s*(?:op\d*|ed\d*|ost|bgm|主题曲|片头曲|片尾曲|插曲|角色歌|印象曲|推广曲|原声带?)/gi,
    " "
  );

  // 1. Strip noise brackets 【...】, [...], (...), （...）
  working = working
    .replace(/【([^】]*)】/g, (_, inner) =>
      isBracketNoise(inner) && !isVersionKeepTag(inner) ? " " : ` ${inner} `
    )
    .replace(/〖([^〗]*)〗/g, (_, inner) =>
      isBracketNoise(inner) && !isVersionKeepTag(inner) ? " " : ` ${inner} `
    )
    .replace(/\[([^\]]*)\]/g, (_, inner) =>
      isBracketNoise(inner) && !isVersionKeepTag(inner) ? " " : ` ${inner} `
    )
    .replace(/[（(]([^）)]*)[）)]/g, (full, inner) => {
      if (isVersionKeepTag(inner)) return ` ${inner} `;
      if (isBracketNoise(inner)) return " ";
      return ` ${inner} `;
    });

  // 2. Extract song title from 《...》 / 「...」 / 『...』 if present
  let extractedSong = "";
  let extractedArtist = "";

  const bookMatches: { full: string; inner: string; index: number }[] = [];
  const bookRe = /[《「『]([^》」』]+)[》」』]/g;
  let m: RegExpExecArray | null;
  while ((m = bookRe.exec(working)) !== null) {
    const inner = m[1].trim();
    if (inner && !isBracketNoise(inner)) {
      bookMatches.push({ full: m[0], inner, index: m.index });
    }
  }

  if (bookMatches.length > 0) {
    // Usually the last non-noise bracketed title is the song name (e.g., 《我推的孩子》OP《アイドル》)
    const picked = bookMatches[bookMatches.length - 1];
    extractedSong = picked.inner;
    const rawRemainder = working
      .replace(picked.full, " ")
      // Strip quoted lyric snippets like ‘故事的小黄花’ / “xxx” / 'xxx'
      .replace(/[‘’'“”"][^‘’'“”"]{2,}[‘’'“”"]/g, " ")
      .replace(NOISE_PHRASE_RE, " ");
    // Split remainder by pipes/dashes and pick the cleanest short artist segment
    const remParts = rawRemainder
      .split(/[|｜\/\\—–\-]+/)
      .map((s) => s.replace(/[《「『》」』:：,，#]+/g, " ").replace(/\s+/g, " ").trim())
      .filter((s) => s && s.length <= 20 && !isBracketNoise(s));
    if (remParts.length > 0 && bookMatches.length === 1) {
      extractedArtist = remParts[0];
    }
  }

  // 3. Remove generic noise phrases and quoted lyric snippets
  working = working
    .replace(/[‘’'“”"][^‘’'“”"]{2,}[‘’'“”"]/g, " ")
    .replace(NOISE_PHRASE_RE, " ");
  // Remove hashtags and choose best segment across vertical bars (skip empty leading segments)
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

  // 4. Split "Artist - Song" if not already extracted
  if (!extractedSong) {
    const dashParts = working
      .split(/\s*[-–—]\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (dashParts.length >= 2) {
      // Heuristic: usually "Artist - Song", keep both parts
      extractedArtist = dashParts[0];
      extractedSong = dashParts[1];
    } else {
      extractedSong = working;
    }
  }

  // Clean trailing punctuation
  extractedSong = extractedSong
    .replace(/^[\s\-–—:：/]+|[\s\-–—:：/]+$/g, "")
    .trim();
  extractedArtist = extractedArtist
    .replace(/^[\s\-–—:：/]+|[\s\-–—:：/]+$/g, "")
    .trim();

  // Compose clean search query
  let cleanQuery = "";
  if (extractedArtist && extractedSong) {
    const normA = normalizeText(extractedArtist);
    const normS = normalizeText(extractedSong);
    cleanQuery =
      normS.includes(normA) || normA.includes(normS)
        ? extractedSong
        : `${extractedArtist} ${extractedSong}`;
  } else {
    cleanQuery = extractedSong || working || raw;
  }

  // Keep query reasonably concise for search APIs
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

// ============================================================================
// Source 1: QQ Music (smartbox_new + fcg_query_lyric_new)
// ============================================================================
export async function searchQQ(
  query: string,
  http = createHttp()
): Promise<LyricCandidate[]> {
  try {
    const res = await http.get(
      "https://c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg",
      {
        params: { format: "json", key: query },
        headers: {
          "User-Agent": DEFAULT_UA,
          Referer: "https://y.qq.com/",
        },
      }
    );
    const list = res.data?.data?.song?.itemlist;
    if (!Array.isArray(list)) return [];
    return list.map((item: any, idx: number) => ({
      id: String(item.mid || item.id),
      source: "qq" as const,
      title: decodeHtmlEntities(String(item.name || "")),
      artist: decodeHtmlEntities(String(item.singer || "")),
      album: "",
      rankIndex: idx,
    }));
  } catch {
    return [];
  }
}

export async function getQQLyric(
  songmid: string,
  http = createHttp()
): Promise<RawLyricResult | null> {
  try {
    const res = await http.get(
      "https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg",
      {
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
      }
    );
    const rawLrc = cleanLrcText(res.data?.lyric);
    const translation = cleanLrcText(res.data?.trans);
    if (!isMeaningfulLyric(rawLrc)) return null;
    return {
      rawLrc,
      ...(isMeaningfulLyric(translation) ? { translation } : {}),
    };
  } catch {
    return null;
  }
}

// ============================================================================
// Source 2: NetEase Cloud Music (cloudsearch/pc + api/song/lyric)
// ============================================================================
export async function searchNetease(
  query: string,
  page = 1,
  limit = 10,
  http = createHttp()
): Promise<{ items: LyricCandidate[]; isEnd: boolean }> {
  try {
    const offset = Math.max(0, (page - 1) * limit);
    const res = await http.post(
      "https://music.163.com/api/cloudsearch/pc",
      null,
      {
        params: { s: query, type: 1, offset, limit },
        headers: {
          "User-Agent": DEFAULT_UA,
          Referer: "https://music.163.com/",
        },
      }
    );
    const songs = res.data?.result?.songs;
    const total = Number(res.data?.result?.songCount || 0);
    if (!Array.isArray(songs)) return { items: [], isEnd: true };
    const items: LyricCandidate[] = songs.map((s: any, idx: number) => ({
      id: String(s.id),
      source: "netease" as const,
      title: String(s.name || ""),
      artist: Array.isArray(s.ar)
        ? s.ar.map((a: any) => a.name).filter(Boolean).join("/")
        : "",
      album: s.al?.name ? String(s.al.name) : "",
      duration: s.dt ? Math.round(Number(s.dt) / 1000) : undefined,
      rankIndex: idx,
    }));
    return {
      items,
      isEnd: offset + items.length >= total || items.length < limit,
    };
  } catch {
    return { items: [], isEnd: true };
  }
}

export async function getNeteaseLyric(
  songId: string,
  http = createHttp()
): Promise<RawLyricResult | null> {
  try {
    const res = await http.get("https://music.163.com/api/song/lyric", {
      params: { id: songId, lv: 1, tv: -1, rv: -1 },
      headers: {
        "User-Agent": DEFAULT_UA,
        Referer: "https://music.163.com/",
      },
    });
    const rawLrc = cleanLrcText(res.data?.lrc?.lyric);
    const translation = cleanLrcText(res.data?.tlyric?.lyric);
    const romanization = cleanLrcText(res.data?.romalrc?.lyric);
    if (!isMeaningfulLyric(rawLrc)) return null;
    return {
      rawLrc,
      ...(isMeaningfulLyric(translation) ? { translation } : {}),
      ...(isMeaningfulLyric(romanization) ? { romanization } : {}),
    };
  } catch {
    return null;
  }
}

// ============================================================================
// Source 3: LRCLIB (open-source, zero anti-scraping)
// ============================================================================
export async function searchLrclib(
  query: string,
  http = createHttp()
): Promise<LyricCandidate[]> {
  try {
    const res = await http.get("https://lrclib.net/api/search", {
      params: { q: query },
      headers: {
        "User-Agent": "MusicFree-LyricHub/1.0 (+https://github.com/maotoumao/MusicFree)",
      },
    });
    const list = Array.isArray(res.data) ? res.data : [];
    return list
      .filter((item: any) => item && (item.syncedLyrics || item.plainLyrics))
      .slice(0, 10)
      .map((item: any, idx: number) => ({
        id: String(item.id),
        source: "lrclib" as const,
        title: String(item.trackName || ""),
        artist: String(item.artistName || ""),
        album: item.albumName ? String(item.albumName) : "",
        duration:
          typeof item.duration === "number"
            ? Math.round(item.duration)
            : undefined,
        syncedLyrics: item.syncedLyrics ? String(item.syncedLyrics) : undefined,
        plainLyrics: item.plainLyrics ? String(item.plainLyrics) : undefined,
        rankIndex: idx,
      }));
  } catch {
    return [];
  }
}

export async function getLrclibLyric(
  candidate: { id: string; syncedLyrics?: string; plainLyrics?: string },
  http = createHttp()
): Promise<RawLyricResult | null> {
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
    const rawLrc = cleanLrcText(
      res.data?.syncedLyrics || res.data?.plainLyrics
    );
    if (!isMeaningfulLyric(rawLrc)) return null;
    return { rawLrc };
  } catch {
    return null;
  }
}

// ============================================================================
// Source 4: Kugou Direct Lyric DB (lyrics.kugou.com/search + download)
// ============================================================================
export async function searchKugouDirect(
  query: string,
  durationSec?: number,
  http = createHttp()
): Promise<LyricCandidate[]> {
  const parsed = parseMusicQuery(query);
  const attempts: string[] = [];
  if (parsed.artistHint && parsed.songTitle) {
    attempts.push(`${parsed.artistHint} - ${parsed.songTitle}`);
  }
  // Kugou lyrics/search prefers "Artist - Song" when user types "Artist Song"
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
      const params: Record<string, any> = {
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
      const candidates = res.data?.candidates;
      if (Array.isArray(candidates) && candidates.length > 0) {
        return candidates.slice(0, 12).map((c: any, idx: number) => ({
          id: String(c.id),
          accesskey: String(c.accesskey || ""),
          source: "kugou" as const,
          title: String(c.song || ""),
          artist: String(c.singer || ""),
          album: "",
          duration: c.duration
            ? Math.round(Number(c.duration) / 1000)
            : undefined,
          rankIndex: idx,
        }));
      }
    } catch {
      // try next attempt
    }
  }
  return [];
}

export async function getKugouDirectLyric(
  id: string,
  accesskey: string,
  http = createHttp()
): Promise<RawLyricResult | null> {
  if (!id || !accesskey) return null;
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
    const rawLrc = cleanLrcText(decodeBase64Utf8(res.data?.content || ""));
    if (!isMeaningfulLyric(rawLrc)) return null;
    return { rawLrc };
  } catch {
    return null;
  }
}

// ============================================================================
// Candidate Scoring & Auto-Selection
// ============================================================================
export function hasUnwantedVariantMarker(
  text: string,
  parsed: ParsedMusicQuery
): boolean {
  const s = (text || "").toLowerCase();
  if (
    !parsed.wantsRemixOrDj &&
    /(dj|慢摇|remix|加速|0\.8x|1\.2x|1\.5x|nightcore|sped\s*up|串烧|蹦迪|电音版)/i.test(
      s
    )
  ) {
    return true;
  }
  if (
    !parsed.wantsInstrumental &&
    /(伴奏|消音|纯音乐|instrumental|off\s*vocal|吉他版|钢琴版|二胡|笛子|唢呐|古筝|小提琴|八音盒|demo)/i.test(
      s
    )
  ) {
    return true;
  }
  if (
    !parsed.wantsCover &&
    /(翻唱|cover|翻弹|翻奏|改编|女声版|男声版|童声版|烟嗓版|戏腔版|粤语版|英文版|日文版|国语版)/i.test(
      s
    )
  ) {
    return true;
  }
  if (
    !parsed.wantsLive &&
    /(live|现场|演唱会|音乐节|巡演|春晚|跨年)/i.test(s)
  ) {
    return true;
  }
  return false;
}

function isLikelyKnockoffArtist(artist: string): boolean {
  if (!artist) return true;
  // NetEase / LRCLIB common knockoff markers: trailing dot "周杰伦.", "GM Lyric", "微博台"
  if (/[.\-_]$/.test(artist.trim())) return true;
  if (/(lyric|歌词|微博台|搬运|翻唱|music\s*box|bgm|铃声)/i.test(artist)) {
    return true;
  }
  return false;
}

export function scoreCandidate(
  cand: LyricCandidate,
  parsed: ParsedMusicQuery,
  targetDurationSec?: number
): number {
  let score = 0;

  const normCandTitle = normalizeText(cand.title);
  const normCandArtist = normalizeText(cand.artist);
  const normSong = normalizeText(parsed.songTitle);
  const normArtistHint = normalizeText(parsed.artistHint);
  const normFull = normalizeText(parsed.cleanQuery);

  // 1. Title similarity
  if (normCandTitle && normSong) {
    if (normCandTitle === normSong) {
      score += 50;
    } else if (
      normCandTitle.includes(normSong) ||
      normSong.includes(normCandTitle)
    ) {
      const lenRatio =
        Math.min(normCandTitle.length, normSong.length) /
        Math.max(normCandTitle.length, normSong.length);
      score += Math.round(35 * lenRatio);
    } else if (normFull.includes(normCandTitle) && normCandTitle.length >= 2) {
      score += 22;
    } else {
      score -= 20;
    }
  }

  // 2. Artist match
  if (normArtistHint && normCandArtist) {
    if (
      normCandArtist === normArtistHint ||
      normCandArtist.includes(normArtistHint) ||
      normArtistHint.includes(normCandArtist)
    ) {
      score += 35;
    } else {
      // Check if Bilibili title was "Song - Artist" swapped!
      if (
        normCandTitle === normArtistHint &&
        (normCandArtist.includes(normSong) || normSong.includes(normCandArtist))
      ) {
        score += 75;
      } else {
        score -= 10;
      }
    }
  } else if (normCandArtist && normFull.includes(normCandArtist)) {
    score += 25;
  }

  // 3. Knockoff artist penalty
  if (isLikelyKnockoffArtist(cand.artist)) {
    score -= 35;
  }

  // 4. Variant / DJ / Cover / Live mismatch penalty
  const combinedText = `${cand.title} ${cand.album || ""}`;
  if (hasUnwantedVariantMarker(combinedText, parsed)) {
    score -= 55;
  }

  // 5. Duration alignment (huge discriminator for studio original vs DJ/clips)
  if (
    targetDurationSec &&
    targetDurationSec > 20 &&
    cand.duration &&
    cand.duration > 20
  ) {
    const diff = Math.abs(cand.duration - targetDurationSec);
    if (diff <= 4) score += 35;
    else if (diff <= 10) score += 24;
    else if (diff <= 20) score += 10;
    else if (diff <= 35) score += 0;
    else if (diff <= 60) score -= 18;
    else score -= 35;
  }

  // 6. Source & rank preference
  const combinedForLang = `${parsed.cleanQuery} ${cand.title}`;
  const isForeignTrack =
    /[\u3040-\u30ff\uac00-\ud7af]/.test(combinedForLang) ||
    (!/[\u4e00-\u9fff]/.test(cand.title) && /[a-zA-Z]{3,}/.test(cand.title));

  if (cand.source === "qq") {
    // QQ smartbox omits duration; compensate when title & artist match cleanly
    const durationComp =
      !cand.duration && targetDurationSec && targetDurationSec > 20 ? 18 : 0;
    score += (isForeignTrack ? 8 : 24) + durationComp;
  } else if (cand.source === "netease") {
    // NetEase excels on Japanese/Korean/English (with Chinese translation + romanization) and non-Tencent C-Pop
    score += isForeignTrack ? 32 : 20;
  } else if (cand.source === "lrclib") {
    // LRCLIB is an awesome fallback, but lacks translations and often has Traditional Chinese or user uploads
    score += cand.syncedLyrics ? 0 : -15;
  } else if (cand.source === "kugou") {
    score += 4;
  }

  // Small tie-breaker for original search rank
  if (typeof cand.rankIndex === "number") {
    score -= Math.min(cand.rankIndex, 8) * 1.5;
  }

  return score;
}

export async function fetchCandidateLyric(
  cand: LyricCandidate,
  http = createHttp()
): Promise<RawLyricResult | null> {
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

export async function searchAllSources(
  rawQuery: string,
  options?: {
    durationSec?: number;
    includeKugou?: boolean;
    page?: number;
    http?: any;
  }
): Promise<{
  parsed: ParsedMusicQuery;
  candidates: LyricCandidate[];
  isEnd: boolean;
}> {
  const http = options?.http || createHttp();
  const page = options?.page || 1;
  const parsed = parseMusicQuery(rawQuery);
  const q = parsed.cleanQuery;

  if (page > 1) {
    const ne = await searchNetease(q, page, 12, http);
    const sorted = ne.items.sort(
      (a, b) =>
        scoreCandidate(b, parsed, options?.durationSec) -
        scoreCandidate(a, parsed, options?.durationSec)
    );
    return { parsed, candidates: sorted, isEnd: ne.isEnd };
  }

  const tasks: Promise<LyricCandidate[]>[] = [
    searchQQ(q, http),
    searchNetease(q, 1, 10, http).then((r) => r.items),
    searchLrclib(q, http),
  ];

  // If QQ smartbox got nothing on "artist song", also try pure songTitle on QQ
  if (parsed.songTitle && parsed.songTitle !== q) {
    tasks.push(searchQQ(parsed.songTitle, http));
  }

  if (options?.includeKugou) {
    tasks.push(searchKugouDirect(q, options?.durationSec, http));
  }

  const settled = await Promise.all(tasks);
  const seen = new Set<string>();
  const all: LyricCandidate[] = [];
  for (const list of settled) {
    for (const item of list) {
      const key = `${item.source}:${item.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        all.push(item);
      }
    }
  }

  all.sort(
    (a, b) =>
      scoreCandidate(b, parsed, options?.durationSec) -
      scoreCandidate(a, parsed, options?.durationSec)
  );

  return { parsed, candidates: all, isEnd: false };
}

export async function findBestOfficialLyric(
  rawTitle: string,
  rawArtist = "",
  durationSec?: number,
  http = createHttp()
): Promise<RawLyricResult | null> {
  const parsed = parseMusicQuery(rawTitle, rawArtist);
  let { candidates } = await searchAllSources(parsed.cleanQuery, {
    durationSec,
    includeKugou: false,
    page: 1,
    http,
  });

  // Fallback: if artist+song returned no strong candidate, retry with pure songTitle
  const topScore =
    candidates.length > 0 ? scoreCandidate(candidates[0], parsed, durationSec) : -999;
  if (
    topScore < 40 &&
    parsed.songTitle &&
    parsed.songTitle !== parsed.cleanQuery
  ) {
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
    candidates.sort(
      (a, b) =>
        scoreCandidate(b, parsed, durationSec) -
        scoreCandidate(a, parsed, durationSec)
    );
  }

  // Test top candidates; skip unwanted DJ/cover headers inside the downloaded LRC!
  const top = candidates.slice(0, 6);
  let bestTimed: RawLyricResult | null = null;
  let fallbackPlain: RawLyricResult | null = null;

  for (const cand of top) {
    const sc = scoreCandidate(cand, parsed, durationSec);
    if (sc < 5) continue;

    const lrc = await fetchCandidateLyric(cand, http);
    if (!lrc || !isMeaningfulLyric(lrc.rawLrc)) continue;

    // Inspect first 220 chars of LRC for hidden "[ti:... (1.2x DJ 慢摇版)]" traps
    const headerSlice = lrc.rawLrc.slice(0, 220);
    if (hasUnwantedVariantMarker(headerSlice, parsed)) {
      continue;
    }

    if (hasTimestamps(lrc.rawLrc)) {
      // If we got a timed lyric WITH translation (or it's a Chinese song), return immediately
      const isChineseLrc =
        /[\u4e00-\u9fff]/.test(lrc.rawLrc) &&
        !/[\u3040-\u30ff\uac00-\ud7af]/.test(lrc.rawLrc);
      if (lrc.translation || isChineseLrc) {
        return lrc;
      }
      if (!bestTimed) {
        bestTimed = lrc;
      }
    } else if (!fallbackPlain) {
      fallbackPlain = lrc;
    }
  }

  if (bestTimed) {
    return bestTimed;
  }

  // Last resort: Kugou direct lyric DB with exact duration
  const kgList = await searchKugouDirect(parsed.cleanQuery, durationSec, http);
  kgList.sort(
    (a, b) =>
      scoreCandidate(b, parsed, durationSec) -
      scoreCandidate(a, parsed, durationSec)
  );
  for (const cand of kgList.slice(0, 3)) {
    const lrc = await fetchCandidateLyric(cand, http);
    if (!lrc || !isMeaningfulLyric(lrc.rawLrc)) continue;
    if (hasUnwantedVariantMarker(lrc.rawLrc.slice(0, 220), parsed)) continue;
    if (hasTimestamps(lrc.rawLrc)) return lrc;
    if (!fallbackPlain) fallbackPlain = lrc;
  }

  return fallbackPlain;
}
