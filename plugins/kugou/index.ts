import {
  createHttp,
  getKugouDirectLyric,
  parseMusicQuery,
  scoreCandidate,
  searchKugouDirect,
} from "../../shared/lyricCore";

const http = createHttp(8000);

async function search(query: string, page: number, type: string) {
  if (type !== "lyric") {
    return { isEnd: true, data: [] };
  }
  if ((page || 1) > 1) {
    return { isEnd: true, data: [] };
  }

  const parsed = parseMusicQuery(query);
  const candidates = await searchKugouDirect(parsed.cleanQuery, undefined, http);

  const rankKugou = (c: any) => {
    const base = scoreCandidate(c, parsed);
    const durBonus = c.duration && c.duration >= 175 && c.duration <= 420 ? 15 : 0;
    return base + durBonus;
  };
  candidates.sort((a, b) => rankKugou(b) - rankKugou(a));

  const data = candidates.map((cand) => ({
    id: cand.id,
    title: cand.title,
    artist: cand.artist,
    album: cand.album || "[酷狗词库]",
    duration: cand.duration,
    accesskey: cand.accesskey,
  }));

  return { isEnd: true, data };
}

async function getLyric(musicItem: any) {
  if (!musicItem?.id || !musicItem?.accesskey) {
    return null;
  }
  return getKugouDirectLyric(
    String(musicItem.id),
    String(musicItem.accesskey),
    http
  );
}

module.exports = {
  platform: "酷狗音乐",
  version: "2.0.0",
  author: "henyuer",
  srcUrl:
    "https://gitee.com/henyuer/myMusicfreePlugins/raw/master/dist/kugou/index.js",
  cacheControl: "no-store",
  supportedSearchType: ["lyric"],
  search,
  getLyric,
};
