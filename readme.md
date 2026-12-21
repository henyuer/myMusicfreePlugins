# myMusicfreePlugins

面向开源播放器 [MusicFree](https://github.com/maotoumao/MusicFree) 的增强插件集，专门解决 **B 站音源找不到稳定正版歌词** 以及 **B 站脏标题导致自动匹配失败** 的问题。

## 包含插件

| 插件 | 目录 / 产物 | 说明 |
| :--- | :--- | :--- |
| **bilibili（增强版）** | `dist/bilibili/index.js` | 在官方 `bilibili` 音源插件基础上内置 `getLyric`：<br>1. 支持选填 `SESSDATA` 经 WBI 签名抓取 B 站**人工 CC 字幕**（自动跳过 `ai-*` 机翻字幕，双语人工字幕自动配对原文+译文）；<br>2. 自动清洗 B 站脏标题（`【4K修复】`/`Hi-Res`/`MV`/引号歌词片段/番剧 `OP/ED` 等）并结合视频时长，并发匹配 **QQ音乐 + 网易云音乐 + LRCLIB + 酷狗直查**正版原唱歌词（支持外语**中文翻译 + 罗马音**），自动降权 DJ/慢摇/吉他版/伴奏/翻唱。 |
| **正版歌词聚合** | `dist/lyric-hub/index.js` | 独立歌词插件（`supportedSearchType: ["lyric"]`），用于手动「搜索歌词」面板与自动补全：同时聚合 **QQ音乐 / 网易云 / LRCLIB**，自动清洗查询词、过滤野鸡翻唱/DJ、展示来源标签与时长、返回原文 + 译文 + 罗马音。 |
| **酷狗音乐（v2.0）** | `dist/kugou/index.js` | 重写升级版：改走 `lyrics.kugou.com/search` 官方词库直查（不再被 `songsearch` 的吉他版/空 hash 坑），返回纯歌名 + 时长，覆盖 2 秒沙箱超时。 |

## 在 MusicFree 中安装

### 方式一：本地文件直接安装（立即可用）
把 `dist/bilibili/index.js`、`dist/lyric-hub/index.js`（以及可选的 `dist/kugou/index.js`）传到手机，在 MusicFree 里：
**侧边栏 → 插件管理 → 右下角「+」→ 从本地安装插件**。

> 注意：增强版 `bilibili` 插件沿用了 `platform: "bilibili"`，安装后会直接替代/无缝接管原版 B 站插件，**你已收藏的 B 站歌单和播放记录无需迁移**（如果原版还在，建议先卸载官方 `bilibili` 插件再装这个）。

### 方式二：推送到你自己的 Gitee / GitHub 后网络订阅安装
推送本仓库后，在 MusicFree 的「从网络安装插件」直接填入 `plugins.json` 原始链接即可一键导入全部插件：
- Gitee：`https://gitee.com/henyuer/myMusicfreePlugins/raw/master/plugins.json`
- 或单独填单个插件的 raw 链接（如 `.../raw/master/dist/bilibili/index.js`）。

## 可选配置：开启 B 站视频人工 CC 字幕

不配置任何变量也能直接正常获取 QQ/网易云/LRCLIB 正版歌词。

如果你听的歌在 B 站有 **UP 主/粉丝手动上传的 CC 字幕**（比如冷门 Vocaloid、日文翻唱、官方双语字幕 MV）：
1. 浏览器登录 `bilibili.com`，F12 → Application → Cookies → 复制 `SESSDATA` 的值。
2. 在 MusicFree 里打开 **插件管理 → `bilibili` → 插件变量（用户变量）**：
   - `SESSDATA`：粘贴你的 `SESSDATA`
   - `preferBiliSubtitle`：默认 `yes`（优先人工 CC 字幕，没有人工字幕则自动回退正版歌词；填 `no` 可跳过 B 站字幕）
   - `allowAiSubtitle`：默认 `no`（跳过不准的 AI 语音识别字幕；填 `yes` 则在正版词库也没搜到时兜底使用 AI 字幕）

## 本地构建与实测

零外部 `npm` 依赖，直接使用系统 `tsc` + Node.js：

```bash
# 编译并打包单文件产物到 dist/，同时生成 plugins.json
node scripts/build.mjs

# 在模拟 MusicFree 沙箱（含 2s 默认 axios 超时与模块白名单）中跑全链路实测
node tests/verify.mjs
```
