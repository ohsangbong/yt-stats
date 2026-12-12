// Daily collector: YouTube Data API v3 → data/snapshots/<KST date>.json → public/data/dashboard.json
//
// The API gives lifetime totals (views, subscribers), not "views in the last 7 days".
// So we store one snapshot per day and compute weekly numbers as differences:
//   • a video uploaded within the last 7 days: its whole view count is 7-day views (exact)
//   • an older video: views now − views in the snapshot 7 days ago (needs 7 days of history)
//   • subscriber gain: subscribers now − subscribers in the oldest snapshot of the window
// Quota: about 10–25 units per run out of the free 10,000/day.
//
// Usage: YT_API_KEY=... node scripts/collect.mjs   (or put YT_API_KEY in .env.local)
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, unlinkSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SNAP_DIR = `${ROOT}data/snapshots`;
const OUT = `${ROOT}public/data/dashboard.json`;
const REGION = "KR";
const KEEP_DAYS = 30; // YouTube API policy: don't keep API data longer than 30 days without refreshing

function apiKey() {
  if (process.env.YT_API_KEY) return process.env.YT_API_KEY.trim();
  const f = `${ROOT}.env.local`;
  if (existsSync(f)) {
    const m = readFileSync(f, "utf8").match(/^YT_API_KEY=(.+)$/m);
    if (m) return m[1].trim();
  }
  throw new Error("YT_API_KEY가 없습니다. 환경 변수나 .env.local에 넣어 주세요.");
}
const KEY = apiKey();

async function yt(path, params) {
  const u = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
  for (const [k, v] of Object.entries({ ...params, key: KEY })) u.searchParams.set(k, v);
  const res = await fetch(u);
  const body = await res.json();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${body.error?.message ?? ""}`);
  return body;
}
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

// --- dates in KST -------------------------------------------------------------
const kstDate = (d) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
const addDays = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 864e5);
const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
const dayLabel = (iso) => { const d = new Date(iso + "T00:00:00Z"); return `${d.getUTCMonth() + 1}.${d.getUTCDate()} (${WEEKDAY[d.getUTCDay()]})`; };
const rangeLabel = (a, b) => { const [, am, ad] = a.split("-").map(Number), [, bm, bd] = b.split("-").map(Number); return am === bm ? `${am}월 ${ad}일 – ${bd}일` : `${am}월 ${ad}일 – ${bm}월 ${bd}일`; };

// --- helpers ------------------------------------------------------------------
function seconds(iso) {
  const m = iso?.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0);
}
const clock = (s) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
// No API field says "Short". Treat ≤60s, or ≤3min with #shorts in title/description, as Shorts.
const isShort = (sec, sn) => sec > 0 && (sec <= 60 || (sec <= 180 && /#shorts/i.test(`${sn.title} ${sn.description}`)));
const hueOf = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

// --- load history -------------------------------------------------------------
mkdirSync(SNAP_DIR, { recursive: true });
const now = new Date();
const today = kstDate(now);
const history = readdirSync(SNAP_DIR).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()
  .map((f) => JSON.parse(readFileSync(`${SNAP_DIR}/${f}`, "utf8")))
  .filter((s) => s.date < today && daysBetween(s.date, today) <= KEEP_DAYS);

// --- fetch --------------------------------------------------------------------
const cats = Object.fromEntries((await yt("videoCategories", { part: "snippet", regionCode: REGION, hl: "ko" })).items.map((c) => [c.id, c.snippet.title]));

const trending = [];
let pageToken = "";
do {
  const r = await yt("videos", { part: "snippet,statistics,contentDetails", chart: "mostPopular", regionCode: REGION, maxResults: 50, hl: "ko", ...(pageToken && { pageToken }) });
  trending.push(...r.items);
  pageToken = r.nextPageToken ?? "";
} while (pageToken && trending.length < 200);

// Re-check videos we saw during the past week that are no longer on the chart.
const recent = history.filter((s) => daysBetween(s.date, today) <= 7);
const seen = new Set(trending.map((v) => v.id));
const extraIds = [...new Set(recent.flatMap((s) => Object.keys(s.videos)))].filter((id) => !seen.has(id)).slice(0, 500);
const extra = [];
for (const ids of chunks(extraIds, 50)) extra.push(...(await yt("videos", { part: "snippet,statistics,contentDetails", id: ids.join(","), hl: "ko" })).items);
const allVideos = [...trending, ...extra];

const channelIds = [...new Set([...allVideos.map((v) => v.snippet.channelId), ...recent.flatMap((s) => Object.keys(s.channels))])].slice(0, 600);
const channelInfo = {};
for (const ids of chunks(channelIds, 50)) {
  for (const c of (await yt("channels", { part: "snippet,statistics", id: ids.join(","), hl: "ko" })).items) channelInfo[c.id] = c;
}

// --- snapshot -----------------------------------------------------------------
const snap = {
  date: today,
  fetchedAt: now.toISOString(),
  chart: trending.map((v) => v.id),
  videos: Object.fromEntries(allVideos.map((v) => [v.id, [+(v.statistics.viewCount ?? 0), +(v.statistics.likeCount ?? 0), +(v.statistics.commentCount ?? 0)]])),
  channels: Object.fromEntries(Object.values(channelInfo).filter((c) => !c.statistics.hiddenSubscriberCount).map((c) => [c.id, +c.statistics.subscriberCount])),
};

// --- compute weekly numbers ---------------------------------------------------
const base7 = [...history].reverse().find((s) => daysBetween(s.date, today) >= 7); // most recent snapshot at least 7 days old
const windowStart = addDays(today, -6);
const enoughHistory = !!base7;

const rows = allVideos.map((v) => {
  const sec = seconds(v.contentDetails.duration);
  const views = +(v.statistics.viewCount ?? 0);
  const ageDays = (now - new Date(v.snippet.publishedAt)) / 864e5;
  let week = null;
  if (ageDays <= 7) week = views;
  else if (enoughHistory && base7.videos[v.id]) week = Math.max(0, views - base7.videos[v.id][0]);
  const likes = +(v.statistics.likeCount ?? 0), comments = +(v.statistics.commentCount ?? 0);
  return {
    id: v.id,
    url: `https://www.youtube.com/watch?v=${v.id}`,
    title: v.snippet.title,
    channel: v.snippet.channelTitle,
    channelId: v.snippet.channelId,
    category: cats[v.snippet.categoryId] ?? "기타",
    thumb: v.snippet.thumbnails?.medium?.url ?? v.snippet.thumbnails?.default?.url ?? "",
    shorts: isShort(sec, v.snippet),
    duration: clock(sec),
    views: week,
    totalViews: views,
    likes, comments,
    daysAgo: Math.max(0, Math.floor(ageDays)),
    hue: hueOf(v.id),
  };
}).filter((r) => r.views != null && r.views > 0);

rows.sort((a, b) => b.views - a.views);
const top = rows.slice(0, 50);
const prevSnap = history.at(-1);
const prevRanks = prevSnap?.ranking ? Object.fromEntries(prevSnap.ranking.map((id, i) => [id, i + 1])) : null;
const videos = top.map((v, i) => ({ ...v, rank: i + 1, prevRank: prevRanks ? prevRanks[v.id] ?? null : undefined }));
snap.ranking = videos.map((v) => v.id);

// Channels: gain over the window, with daily increments for the sparkline.
const series = [...recent.filter((s) => s.date >= addDays(today, -7)), snap];
const channelRows = Object.values(channelInfo).filter((c) => !c.statistics.hiddenSubscriberCount).map((c) => {
  const pts = series.map((s) => s.channels[c.id]).filter((x) => x != null);
  const daily = pts.slice(1).map((x, i) => x - pts[i]);
  const gain = pts.length >= 2 ? pts.at(-1) - pts[0] : null;
  const topVideo = allVideos.find((v) => v.snippet.channelId === c.id);
  return {
    id: c.id,
    name: c.snippet.title,
    url: `https://www.youtube.com/channel/${c.id}`,
    avatar: c.snippet.thumbnails?.default?.url ?? "",
    category: topVideo ? cats[topVideo.snippet.categoryId] ?? "기타" : "기타",
    subscribers: +c.statistics.subscriberCount,
    daily,
    gain,
  };
});
const haveGains = channelRows.some((c) => c.gain != null);
const channels = haveGains
  ? channelRows.filter((c) => c.gain != null).sort((a, b) => b.gain - a.gain).slice(0, 30)
  : channelRows.filter((c) => allVideos.some((v) => v.snippet.channelId === c.id && trending.includes(v))).sort((a, b) => b.subscribers - a.subscribers).slice(0, 30);

// Daily views: sum of view increases between consecutive snapshots, over videos present in both.
const daySeries = [...recent, snap].filter((s) => s.date >= addDays(today, -7));
const dailyViews = [], days = [];
for (let i = 1; i < daySeries.length; i++) {
  const a = daySeries[i - 1], b = daySeries[i];
  let sum = 0;
  for (const [id, [v]] of Object.entries(b.videos)) if (a.videos[id]) sum += Math.max(0, v - a.videos[id][0]);
  dailyViews.push(sum);
  days.push(dayLabel(b.date));
}

const categories = [...new Set(videos.map((v) => v.category))];
const firstDate = history[0]?.date ?? today;

const dashboard = {
  source: "youtube",
  region: REGION,
  generatedAt: now.toISOString(),
  period: { start: windowStart, end: today, label: rangeLabel(windowStart, today) },
  status: {
    historyDays: daysBetween(firstDate, today) + 1,
    weekMode: enoughHistory ? "delta" : "uploads", // uploads = only videos uploaded within 7 days are ranked
    channelMode: haveGains ? "gain" : "subscribers",
  },
  days,
  dailyViews,
  prevWeekTotal: null,
  categories,
  videos,
  channels,
};

writeFileSync(`${SNAP_DIR}/${today}.json`, JSON.stringify(snap));
for (const f of readdirSync(SNAP_DIR)) {
  const d = f.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(d) && daysBetween(d, today) > KEEP_DAYS) unlinkSync(`${SNAP_DIR}/${f}`);
}
mkdirSync(`${ROOT}public/data`, { recursive: true });
writeFileSync(OUT, JSON.stringify(dashboard));
console.log(`수집 완료 ${today}: 인기 ${trending.length}개 + 재확인 ${extra.length}개 동영상, 채널 ${Object.keys(channelInfo).length}개 → 순위 ${videos.length}개 (${dashboard.status.weekMode}, ${dashboard.status.channelMode})`);
