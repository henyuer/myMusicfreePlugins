import dayjs from "dayjs";
import he from "he";
import CryptoJs from "crypto-js";
import {
  createHttp,
  findBestOfficialLyric,
  parseMusicQuery,
  RawLyricResult,
} from "../../shared/lyricCore";

const http = createHttp(8000);

const headers = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  accept: "*/*",
  "accept-encoding": "gzip, deflate, br",
  "accept-language": "zh-CN,zh;q=0.9,en;q=0.8,en-GB;q=0.7,en-US;q=0.6",
};

let cookie: { b_3: string; b_4: string } | undefined;

function getUserVars(): Record<string, string> {
  try {
    if (typeof env !== "undefined" && env) {
      if (typeof env.getUserVariables === "function") {
        return env.getUserVariables() || {};
      }
      if (env.userVariables) {
        return env.userVariables;
      }
    }
  } catch {
    // ignore
  }
  return {};
}

/** 获取cid */
async function getCid(bvid?: string, aid?: string | number) {
  const params = bvid ? { bvid } : { aid };
  const cidRes = (
    await http.get("https://api.bilibili.com/x/web-interface/view", {
      headers,
      params,
    })
  ).data;
  return cidRes;
}

/** 格式化时长为秒 */
function durationToSec(duration: string | number): number {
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
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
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
    cookie = (
      await http.get("https://api.bilibili.com/x/frontend/finger/spi", {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.3 Mobile/15E148 Safari/604.1 Edg/114.0.0.0",
        },
      })
    ).data.data;
  }
  return cookie;
}

const pageSize = 20;

async function searchBase(keyword: string, page: number, searchType: string) {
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
  const res = (
    await http.get("https://api.bilibili.com/x/web-interface/search/type", {
      headers: {
        ...searchHeaders,
        cookie: `buvid3=${cookie?.b_3 || ""};buvid4=${cookie?.b_4 || ""}`,
      },
      params,
    })
  ).data;
  return res.data;
}

async function getFavoriteList(id: number | string) {
  const result: any[] = [];
  const ps = 20;
  let page = 1;

  while (true) {
    try {
      const {
        data: {
          data: { medias, has_more },
        },
      } = await http.get("https://api.bilibili.com/x/v3/fav/resource/list", {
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
    } catch (error) {
      console.warn(error);
      break;
    }
  }
  return result;
}

function formatMedia(result: any) {
  const title = he.decode(
    result.title?.replace(/(<em(.*?)>)|(<\/em>)/g, "") ?? ""
  );
  const parsed = parseMusicQuery(title);
  return {
    id: result.cid ?? result.bvid ?? result.aid,
    aid: result.aid,
    bvid: result.bvid,
    artist: result.author ?? result.owner?.name,
    title,
    alias: parsed.songTitle || title.match(/《(.+?)》/)?.[1],
    album: result.bvid ?? result.aid,
    artwork: result.pic?.startsWith("//")
      ? "https:".concat(result.pic)
      : result.pic,
    duration: durationToSec(result.duration),
    tags: result.tag?.split(","),
    date: dayjs.unix(result.pubdate || result.created).format("YYYY-MM-DD"),
  };
}

async function searchAlbum(keyword: string, page: number) {
  const resultData = await searchBase(keyword, page, "video");
  const albums = (resultData?.result || []).map(formatMedia);
  return {
    isEnd: (resultData?.numResults || 0) <= page * pageSize,
    data: albums,
  };
}

async function searchArtist(keyword: string, page: number) {
  const resultData = await searchBase(keyword, page, "bili_user");
  const artists = (resultData?.result || []).map((result: any) => ({
    name: result.uname,
    id: result.mid,
    fans: result.fans,
    description: result.usign,
    avatar: result.upic?.startsWith("//")
      ? `https:${result.upic}`
      : result.upic,
    worksNum: result.videos,
  }));
  return {
    isEnd: (resultData?.numResults || 0) <= page * pageSize,
    data: artists,
  };
}

function getMixinKey(e: string): string {
  const t: string[] = [];
  [
    46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
    33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40,
    61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11,
    36, 20, 34, 44, 52,
  ].forEach((r) => {
    if (e.charAt(r)) t.push(e.charAt(r));
  });
  return t.join("").slice(0, 32);
}

function hmacSha256(key: string, message: string): string {
  const hmac = CryptoJs.HmacSHA256(message, key);
  return hmac.toString(CryptoJs.enc.Hex);
}

async function getBiliTicket(csrf: string) {
  const ts = Math.floor(Date.now() / 1000);
  const hexSign = hmacSha256("XgwSnGZ1p", `ts${ts}`);
  const url =
    "https://api.bilibili.com/bapis/bilibili.api.ticket.v1.Ticket/GenWebTicket";

  const response = await http.post(url, null, {
    params: {
      key_id: "ec02",
      hexsign: hexSign,
      "context[ts]": ts,
      csrf: csrf || "",
    },
    headers: {
      "User-Agent":
        "Mozilla/5.0 (X11; Linux x86_64; rv:109.0) Gecko/20100101 Firefox/115.0",
    },
  });
  return response.data.data;
}

let img: string | undefined;
let sub: string | undefined;
let syncedTime: Date | undefined;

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

async function getRid(params: Record<string, any>): Promise<string> {
  const wbiKeys = await getWBIKeys();
  const npi = (wbiKeys.img || "") + (wbiKeys.sub || "");
  const o = getMixinKey(npi);
  const l = Object.keys(params).sort();
  const c: string[] = [];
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
  return CryptoJs.MD5(f + o).toString();
}

async function getArtistWorks(artistItem: any, page: number, type: string) {
  const queryHeaders = {
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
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
    dm_cover_img_str:
      "QU5HTEUgKE5WSURJQSwgTlZJRElBIEdlRm9yY2UgR1RYIDE2NTAgKDB4MDAwMDFGOTEpIERpcmVjdDNEMTEgdnNfNV8wIHBzXzVfMCwgRDNEMTEpR29vZ2xlIEluYy4gKE5WSURJQS",
    dm_img_inter: '{"ds":[],"wh":[0,0,0],"of":[0,0,0]}',
    wts: now.toString(),
  };

  const w_rid = await getRid(params);
  const res = (
    await http.get("https://api.bilibili.com/x/space/wbi/arc/search", {
      headers: {
        ...queryHeaders,
        cookie: `buvid3=${cookie?.b_3 || ""};buvid4=${cookie?.b_4 || ""}`,
      },
      params: {
        ...params,
        w_rid,
      },
    })
  ).data;

  const resultData = res.data;
  const albums = (resultData?.list?.vlist || []).map(formatMedia);

  return {
    isEnd:
      (resultData?.page?.pn || 1) * (resultData?.page?.ps || 30) >=
      (resultData?.page?.count || 0),
    data: albums,
  };
}

/** 获取音源 */
async function getMediaSource(musicItem: any, quality: string) {
  let cid = musicItem.cid;
  if (!cid) {
    const viewRes = await getCid(musicItem.bvid, musicItem.aid);
    cid = viewRes?.data?.cid;
  }

  const _params = musicItem.bvid
    ? { bvid: musicItem.bvid }
    : { aid: musicItem.aid };

  const res = (
    await http.get("https://api.bilibili.com/x/player/playurl", {
      headers,
      params: { ..._params, cid, fnval: 16 },
    })
  ).data;

  let url: string | undefined;
  if (res.data?.dash?.audio?.length) {
    const audios = res.data.dash.audio;
    audios.sort((a: any, b: any) => a.bandwidth - b.bandwidth);
    const qualityIdx: Record<string, number> = {
      low: 0,
      standard: 1,
      high: 2,
      super: 3,
    };
    const idx = qualityIdx[quality] ?? 1;
    const picked = audios[idx] || audios[audios.length - 1];
    url = picked.baseUrl || picked.base_url;
  } else if (res.data?.durl?.length) {
    url = res.data.durl[0].url;
  }

  if (!url) return null;

  const hostUrl = url.substring(url.indexOf("/") + 2);
  const _headers = {
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    accept: "*/*",
    host: hostUrl.substring(0, hostUrl.indexOf("/")),
    "accept-encoding": "gzip, deflate, br",
    connection: "keep-alive",
    referer: "https://www.bilibili.com/video/".concat(
      (musicItem.bvid !== null && musicItem.bvid !== undefined
        ? musicItem.bvid
        : musicItem.aid) ?? ""
    ),
  };
  return {
    url,
    headers: _headers,
  };
}

// ============================================================================
// Bilibili CC Subtitle Extraction (WBI + Optional SESSDATA) -> LRC
// ============================================================================
function formatLrcTimestamp(seconds: number): string {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  const mm = String(mins).padStart(2, "0");
  const ss = secs.toFixed(2).padStart(5, "0");
  return `[${mm}:${ss}]`;
}

function biliSubtitleBodyToLrc(body: any[]): string {
  if (!Array.isArray(body) || body.length === 0) return "";
  const lines: string[] = [];
  for (const seg of body) {
    const content = String(seg?.content || "")
      .replace(/\r?\n/g, " ")
      .trim();
    if (!content) continue;
    lines.push(`${formatLrcTimestamp(seg.from)}${content}`);
  }
  return lines.join("\n");
}

async function downloadBiliSubtitle(subtitleUrl: string): Promise<string> {
  if (!subtitleUrl) return "";
  const fullUrl = subtitleUrl.startsWith("//")
    ? `https:${subtitleUrl}`
    : subtitleUrl;
  const res = await http.get(fullUrl, {
    headers: {
      "user-agent": headers["user-agent"],
      referer: "https://www.bilibili.com/",
    },
  });
  return biliSubtitleBodyToLrc(res.data?.body);
}

async function fetchBiliSubtitles(
  musicItem: any,
  sessdata: string,
  allowAi: boolean
): Promise<RawLyricResult | null> {
  if (!sessdata) return null;
  try {
    let cid = musicItem.cid;
    let bvid = musicItem.bvid;
    let aid = musicItem.aid;
    if (!cid) {
      const view = await getCid(bvid, aid);
      cid = view?.data?.cid;
      bvid = bvid || view?.data?.bvid;
      aid = aid || view?.data?.aid;
    }
    if (!cid || (!bvid && !aid)) return null;

    await getCookie();
    const wts = Math.floor(Date.now() / 1000);
    const params: Record<string, any> = {
      cid,
      ...(bvid ? { bvid } : { aid }),
      wts,
    };
    const w_rid = await getRid(params);

    const cleanSess = sessdata.trim().replace(/^SESSDATA=/i, "");
    const cookieHeader = [
      `SESSDATA=${cleanSess}`,
      cookie?.b_3 ? `buvid3=${cookie.b_3}` : "",
      cookie?.b_4 ? `buvid4=${cookie.b_4}` : "",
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

    const subtitles: any[] = res.data?.data?.subtitle?.subtitles || [];
    if (!Array.isArray(subtitles) || subtitles.length === 0) return null;

    const manual = subtitles.filter(
      (s) => s?.subtitle_url && !String(s.lan || "").startsWith("ai-")
    );
    const aiSubs = subtitles.filter(
      (s) => s?.subtitle_url && String(s.lan || "").startsWith("ai-")
    );

    const pool = manual.length > 0 ? manual : allowAi ? aiSubs : [];
    if (pool.length === 0) return null;

    const isZh = (lan: string) => /^zh/i.test(lan) || /ai-zh/i.test(lan);
    const zhTrack = pool.find((s) => isZh(String(s.lan || "")));
    const foreignTrack = pool.find((s) => !isZh(String(s.lan || "")));

    // If both foreign (e.g. ja/en) and Chinese manual subtitles exist, pair them as original + translation!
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
    if (!lrc) return null;
    // Skip very short 1-2 line subtitle stubs (often just credits)
    if (lrc.split("\n").length < 4) return null;
    return { rawLrc: lrc };
  } catch {
    return null;
  }
}

/**
 * 智能获取歌词：
 * 1. 若用户填写了 SESSDATA 且未关闭优先字幕，优先抓取 B 站人工 CC 字幕（自动跳过 AI 字幕）
 * 2. 自动清洗 B 站脏标题 + 时长对齐 + 并发查询 QQ音乐 / 网易云 / LRCLIB / 酷狗直查，返回正版原唱歌词（含翻译/罗马音）
 * 3. 若用户显式开启了 allowAiSubtitle 且正版词库也没搜到，最后降级使用 B 站 AI 字幕
 */
async function getLyric(musicItem: any): Promise<RawLyricResult | null> {
  const vars = getUserVars();
  const sessdata = (vars.SESSDATA || "").trim();
  const preferSub = (vars.preferBiliSubtitle || "yes").trim().toLowerCase();
  const allowAi =
    (vars.allowAiSubtitle || "no").trim().toLowerCase() === "yes" ||
    (vars.allowAiSubtitle || "").trim().toLowerCase() === "true";

  // Step 1: Optional Bilibili manual CC subtitle
  if (sessdata && preferSub !== "no" && preferSub !== "false") {
    const manualSub = await fetchBiliSubtitles(musicItem, sessdata, false);
    if (manualSub?.rawLrc) {
      return manualSub;
    }
  }

  // Step 2: Smart official multi-source lyrics (QQ + NetEase + LRCLIB + Kugou direct)
  const official = await findBestOfficialLyric(
    musicItem.title || musicItem.alias || "",
    musicItem.artist || "",
    durationToSec(musicItem.duration || 0),
    http
  );
  if (official?.rawLrc) {
    return official;
  }

  // Step 3: Optional AI subtitle fallback if explicitly enabled
  if (sessdata && allowAi) {
    const aiSub = await fetchBiliSubtitles(musicItem, sessdata, true);
    if (aiSub?.rawLrc) {
      return aiSub;
    }
  }

  return null;
}

async function getTopLists() {
  const precious = {
    title: "入站必刷",
    data: [
      {
        id: "popular/precious?page_size=100&page=1",
        title: "入站必刷",
        coverImg:
          "https://s1.hdslb.com/bfs/static/jinkela/popular/assets/icon_history.png",
      },
    ],
  };

  const weekly: any = {
    title: "每周必看",
    data: [],
  };

  const weeklyRes = await http.get(
    "https://api.bilibili.com/x/web-interface/popular/series/list",
    {
      headers: {
        "user-agent": headers["user-agent"],
      },
    }
  );

  weekly.data = (weeklyRes.data?.data?.list || []).slice(0, 8).map((e: any) => ({
    id: `popular/series/one?number=${e.number}`,
    title: e.subject,
    description: e.name,
    coverImg:
      "https://s1.hdslb.com/bfs/static/jinkela/popular/assets/icon_weekly.png",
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
      coverImg:
        "https://s1.hdslb.com/bfs/static/jinkela/popular/assets/icon_rank.png",
    })),
  };
  return [weekly, precious, board];
}

async function getTopListDetail(topListItem: any) {
  const res = await http.get(
    `https://api.bilibili.com/x/web-interface/${topListItem.id}`,
    {
      headers: {
        ...headers,
        referer: "https://www.bilibili.com/",
      },
    }
  );
  return {
    ...topListItem,
    musicList: (res.data?.data?.list || []).map(formatMedia),
  };
}

async function importMusicSheet(urlLike: string) {
  let id: string | undefined;
  if (!id) id = urlLike.match(/^\s*(\d+)\s*$/)?.[1];
  if (!id) id = urlLike.match(/^(?:.*)fid=(\d+).*$/)?.[1];
  if (!id) id = urlLike.match(/\/playlist\/pl(\d+)/i)?.[1];
  if (!id) id = urlLike.match(/\/list\/ml(\d+)/i)?.[1];
  if (!id) return;

  const musicSheet = await getFavoriteList(id);
  return musicSheet.map((_) => ({
    id: _.id,
    aid: _.aid,
    bvid: _.bvid,
    artwork: _.cover,
    title: _.title,
    alias: parseMusicQuery(_.title).songTitle,
    artist: _.upper?.name,
    album: _.bvid ?? _.aid,
    duration: durationToSec(_.duration),
  }));
}

function formatComment(item: any) {
  return {
    id: item.rpid,
    nickName: item.member?.uname,
    avatar: item.member?.avatar,
    comment: item.content?.message,
    like: item.like,
    createAt: item.ctime * 1000,
    location: item.reply_control?.location?.startsWith("IP属地：")
      ? item.reply_control.location.slice(5)
      : undefined,
  };
}

async function getMusicComments(musicItem: any) {
  const params = {
    type: 1,
    mode: 3,
    oid: musicItem.aid,
    plat: 1,
    web_location: 1315875,
    wts: Math.floor(Date.now() / 1000),
  };
  const w_rid = await getRid(params);
  const res = (
    await http.get("https://api.bilibili.com/x/v2/reply/wbi/main", {
      headers,
      params: { ...params, w_rid },
    })
  ).data;

  const data = res.data?.replies || [];
  const comments: any[] = [];
  for (let i = 0; i < data.length; ++i) {
    comments[i] = formatComment(data[i]);
    if (data[i].replies?.length) {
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
  srcUrl:
    "https://gitee.com/henyuer/myMusicfreePlugins/raw/master/dist/bilibili/index.js",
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
  async search(keyword: string, page: number, type: string) {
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
  async getAlbumInfo(albumItem: any) {
    const cidRes = await getCid(albumItem.bvid, albumItem.aid);
    const _ref2 = cidRes?.data ?? {};
    const cid = _ref2.cid;
    const pages = _ref2.pages || [];

    let musicList: any[];
    if (pages.length <= 1) {
      musicList = [{ ...albumItem, cid }];
    } else {
      musicList = pages.map((_: any) => ({
        ...albumItem,
        cid: _.cid,
        title: _.part,
        alias: parseMusicQuery(_.part).songTitle,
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
