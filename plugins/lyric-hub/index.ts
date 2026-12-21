import {
  createHttp,
  fetchCandidateLyric,
  LyricCandidate,
  LyricSourceType,
  searchAllSources,
} from "../../shared/lyricCore";

const http = createHttp(8000);

const SOURCE_LABELS: Record<LyricSourceType, string> = {
  qq: "QQ音乐",
  netease: "网易云",
  lrclib: "LRCLIB",
  kugou: "酷狗",
};

function formatAlbumWithSource(cand: LyricCandidate): string {
  const tag = `[${SOURCE_LABELS[cand.source] || cand.source}]`;
  return cand.album ? `${tag} ${cand.album}` : tag;
}

async function search(query: string, page: number, type: string) {
  if (type !== "lyric") {
    return { isEnd: true, data: [] };
  }

  const { candidates, isEnd } = await searchAllSources(query, {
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

async function getLyric(musicItem: any) {
  let source: LyricSourceType | undefined = musicItem._source;
  let rawId: string = musicItem._rawId || "";

  if (!source && typeof musicItem.id === "string" && musicItem.id.includes(":")) {
    const idx = musicItem.id.indexOf(":");
    source = musicItem.id.slice(0, idx) as LyricSourceType;
    rawId = musicItem.id.slice(idx + 1);
  }

  if (!source || !rawId) {
    return null;
  }

  return fetchCandidateLyric(
    {
      id: rawId,
      source,
      title: musicItem.title || "",
      artist: musicItem.artist || "",
      accesskey: musicItem._accesskey,
      syncedLyrics: musicItem._syncedLyrics,
      plainLyrics: musicItem._plainLyrics,
    },
    http
  );
}

module.exports = {
  platform: "正版歌词聚合",
  version: "1.0.0",
  author: "henyuer",
  srcUrl:
    "https://gitee.com/henyuer/myMusicfreePlugins/raw/master/dist/lyric-hub/index.js",
  cacheControl: "no-store",
  supportedSearchType: ["lyric"],
  search,
  getLyric,
};
