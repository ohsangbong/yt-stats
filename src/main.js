import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./styles.css";
import { createIcons, Music2, Gamepad2, Trophy, ChefHat, GraduationCap, Camera, Newspaper, Clapperboard, ArrowUp, ArrowDown, Minus, X, LogIn, LogOut, Play, RefreshCw } from "lucide";
import { getDashboard } from "./data/source.js";
import { compact, full, pct, signed } from "./format.js";
import { drawDaily, drawCategories } from "./charts.js";
import { setupMusic } from "./music.js";
import { setupAuth, toast } from "./auth.js";
import { setupRefresh } from "./refresh.js";

const ICONS = { 음악: "music-2", 엔터테인먼트: "clapperboard", 게임: "gamepad-2", 스포츠: "trophy", 요리: "chef-hat", 교육: "graduation-cap", 브이로그: "camera", 뉴스: "newspaper" };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const icons = () => createIcons({ icons: { Music2, Gamepad2, Trophy, ChefHat, GraduationCap, Camera, Newspaper, Clapperboard, ArrowUp, ArrowDown, Minus, X, LogIn, LogOut, Play, RefreshCw } });
const link = (url, inner, cls = "") => (url ? `<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener">${inner}</a>` : inner);

const thumb = (v, cls = "") =>
  `<div class="thumb ${v.shorts ? "shorts" : ""} ${cls}" style="--h:${v.hue}">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<i data-lucide="${ICONS[v.category] ?? "play"}"></i>`}<span class="dur">${v.shorts ? "Shorts" : v.duration}</span></div>`;

function move(v) {
  if (v.prevRank === undefined) return ""; // no earlier ranking to compare with yet
  if (v.prevRank == null) return `<span class="move new">NEW</span>`;
  const d = v.prevRank - v.rank;
  if (d === 0) return `<span class="move"><i data-lucide="minus" width="12" height="12"></i></span>`;
  return `<span class="move ${d > 0 ? "up" : "down"}" aria-label="이전 ${v.prevRank}위"><i data-lucide="arrow-${d > 0 ? "up" : "down"}" width="11" height="11"></i>${Math.abs(d)}</span>`;
}

const data = await getDashboard();
const { videos, channels, dailyViews, prevWeekTotal, period, days, categories, status, sample } = data;
const weekTotal = videos.reduce((a, v) => a + v.views, 0);
const uploadsOnly = status.weekMode === "uploads";
const gains = status.channelMode === "gain";

// nav + hero
$("nav-meta").innerHTML = `<span>${period.label}</span>${sample ? `<span class="badge" title="가상의 채널·동영상으로 만든 화면입니다">샘플 데이터</span>` : `<span class="badge live" title="YouTube Data API로 매일 수집">실제 데이터</span>`}<span id="music-slot"></span><span id="auth-slot"></span>`;
$("hero-eyebrow").textContent = `대한민국 · ${period.label}`;
$("hero-value").innerHTML = weekTotal >= 1e8
  ? `${(weekTotal / 1e8).toFixed(2)}<small>억회</small>`
  : `${Math.round(weekTotal / 1e4).toLocaleString("ko-KR")}<small>만회</small>`;
const growth = prevWeekTotal ? weekTotal / prevWeekTotal - 1 : null;
$("hero-caption").innerHTML = `상위 ${videos.length}개 동영상이 최근 7일 동안 모은 조회수` +
  (growth != null ? ` · 지난주보다 <span class="delta ${growth >= 0 ? "up" : "down"}">${growth >= 0 ? "▲" : "▼"} ${pct(Math.abs(growth))}</span>` : "");

const shortsShare = videos.filter((v) => v.shorts).reduce((a, v) => a + v.views, 0) / weekTotal;
const engagement = videos.reduce((a, v) => a + v.likes + v.comments, 0) / weekTotal;
const lead = gains ? [...channels].sort((a, b) => b.gain - a.gain)[0] : [...channels].sort((a, b) => b.subscribers - a.subscribers)[0];
$("tiles").innerHTML = [
  uploadsOnly
    ? ["데이터 수집", `${status.historyDays}일째`, "매일 기록을 쌓아 7일 변화를 계산"]
    : ["이번 주 새로 올라온 영상", `${videos.filter((v) => v.daysAgo <= 6).length}편`, `상위 ${videos.length}개 중 7일 안에 업로드`],
  ["Shorts 조회수 비중", pct(shortsShare, 0), `상위 ${videos.length}개 조회수 기준`],
  ["평균 참여율", pct(engagement, 2), "(좋아요 + 댓글) ÷ 조회수"],
  gains ? ["구독자 최다 증가", signed(lead.gain), esc(lead.name)] : ["구독자 최다 채널", compact(lead.subscribers), esc(lead.name)],
].map(([l, v, n]) => `<div class="tile"><div class="tile-label">${l}</div><div class="tile-value">${v}</div><div class="tile-note">${n}</div></div>`).join("");

// section copy depends on how much history exists
if (!sample) {
  $("videos-desc").textContent = uploadsOnly
    ? `최근 7일 안에 올라온 동영상을 조회수로 줄 세웠습니다. 기록이 7일 쌓이면 그 전에 올라온 영상도 7일 조회수로 함께 비교합니다. (수집 ${status.historyDays}일째)`
    : "지난 7일 동안 쌓인 조회수 기준. 순위 옆 화살표는 전날 순위와의 차이입니다.";
  if (!gains) {
    $("channels-title").textContent = "인기 동영상 속 채널";
    $("channels-desc").textContent = "구독자 증가량은 매일 기록이 쌓이면 표시됩니다. 지금은 이번 주 인기 동영상을 올린 채널을 구독자 순으로 보여 줍니다.";
  }
}

// feature (#1)
const top = videos[0];
$("feature").innerHTML = `${link(top.url, thumb(top), "feature-thumb")}
  <div class="feature-body">
    <div class="feature-rank">이번 주 1위 · ${esc(top.category)}</div>
    <h3 class="feature-title">${link(top.url, esc(top.title))}</h3>
    <div class="feature-channel">${esc(top.channel)} · ${top.daysAgo === 0 ? "오늘" : `${top.daysAgo}일 전`} 업로드</div>
    <dl class="feature-stats">
      <div><dt>7일 조회수</dt><dd>${compact(top.views)}</dd></div>
      <div><dt>좋아요</dt><dd>${compact(top.likes)}</dd></div>
      <div><dt>참여율</dt><dd>${pct((top.likes + top.comments) / top.views)}</dd></div>
    </dl>
  </div>`;

// ranking with filters
const state = { cat: "전체", format: "all", limit: 15 };
$("cat-chips").innerHTML = ["전체", ...categories].map((c) => `<button class="chip" aria-pressed="${c === "전체"}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
function renderRanking() {
  const list = videos.filter((v) => (state.cat === "전체" || v.category === state.cat) && (state.format === "all" || (state.format === "shorts") === v.shorts));
  $("ranking").innerHTML = list.length
    ? list.slice(0, state.limit).map((v) => `<li class="row">
        <div class="rank"><b>${v.rank}</b>${move(v)}</div>
        ${link(v.url, thumb(v))}
        <div><div class="row-title">${link(v.url, esc(v.title))}</div><div class="row-meta"><span>${esc(v.channel)}</span><span class="tag">${esc(v.category)}</span></div></div>
        <div class="num"><b>${compact(v.views)}</b><span>7일 조회수</span></div>
        <div class="num eng"><b>${pct((v.likes + v.comments) / v.views)}</b><span>참여율</span></div>
      </li>`).join("")
    : `<li class="empty">조건에 맞는 동영상이 없어요.</li>`;
  $("more").hidden = list.length <= state.limit;
  icons();
}
$("cat-chips").addEventListener("click", (e) => {
  const b = e.target.closest(".chip");
  if (!b) return;
  state.cat = b.dataset.cat;
  state.limit = 15;
  for (const c of $("cat-chips").children) c.setAttribute("aria-pressed", c === b);
  renderRanking();
});
$("format-seg").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  state.format = b.dataset.format;
  state.limit = 15;
  for (const c of $("format-seg").children) c.setAttribute("aria-checked", c === b);
  renderRanking();
});
$("more").addEventListener("click", () => { state.limit += 15; renderRanking(); });
renderRanking();

// channels
function spark(values) {
  if (!values || values.length < 2) return "";
  const w = 112, h = 36, max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - ((v - min) / (max - min || 1)) * (h - 8)]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  const last = pts.at(-1);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="area" d="${line}L${w},${h}L0,${h}Z"/><path class="line" d="${line}"/><circle cx="${last[0]}" cy="${last[1]}" r="4"/></svg>`;
}
const avatar = (c) => `<div class="avatar" style="--h:${(c.name.charCodeAt(0) * 37) % 360}">${c.avatar ? `<img src="${esc(c.avatar)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : esc(c.name[0])}</div>`;
$("channel-grid").innerHTML = channels.slice(0, 9).map((c, i) => `
  <article class="channel">
    <span class="pos">${i + 1}</span>
    ${avatar(c)}
    <div class="channel-name">${link(c.url, esc(c.name))}</div>
    <div class="channel-cat">${esc(c.category)}</div>
    ${gains
      ? `<div class="channel-gain">${signed(c.gain)}<small>명</small></div>
         <div class="channel-foot"><span>구독자 ${compact(c.subscribers)} · 주간 ${pct(c.gain / Math.max(1, c.subscribers - c.gain))}</span>${spark(c.daily)}</div>`
      : `<div class="channel-gain">${compact(c.subscribers)}<small>구독자</small></div>
         <div class="channel-foot"><span>증가량은 기록이 쌓이면 표시</span></div>`}
  </article>`).join("");

// stats
if (dailyViews.length >= 2) {
  const avg = dailyViews.reduce((a, b) => a + b, 0) / dailyViews.length;
  $("daily-sub").textContent = `${days[0]} – ${days.at(-1)} · 하루 평균 ${compact(avg)}회`;
  drawDaily($("daily-chart"), days, dailyViews);
  $("daily-table").innerHTML = `<tr><th>날짜</th><th>조회수</th></tr>` + days.map((d, i) => `<tr><td>${d}</td><td>${full(dailyViews[i])}</td></tr>`).join("");
} else {
  $("daily-sub").textContent = "수집한 동영상의 하루 조회수 증가량 합계";
  $("daily-chart").closest(".chart-box").outerHTML = `<div class="chart-empty">기록이 이틀 이상 쌓이면 여기에 일별 그래프가 그려집니다.<br><small>매일 한 번 수집 · 현재 ${status.historyDays}일째</small></div>`;
  $("daily-table").closest("details").hidden = true;
}

const byCat = categories.map((c) => ({ c, v: videos.filter((x) => x.category === c).reduce((a, x) => a + x.views, 0) })).sort((a, b) => b.v - a.v);
drawCategories($("cat-chart"), byCat.map((x) => x.c), byCat.map((x) => x.v));
$("cat-table").innerHTML = `<tr><th>카테고리</th><th>조회수</th></tr>` + byCat.map((x) => `<tr><td>${esc(x.c)}</td><td>${full(x.v)}</td></tr>`).join("");

const long = videos.filter((v) => !v.shorts), shorts = videos.filter((v) => v.shorts);
const lv = long.reduce((a, v) => a + v.views, 0), sv = shorts.reduce((a, v) => a + v.views, 0);
const ls = lv / (lv + sv);
const label = (s) => (s >= 0.08 ? pct(s, 0) : "");
$("format-split").innerHTML = `
  <div class="split" role="img" aria-label="동영상 ${pct(ls, 0)}, Shorts ${pct(1 - ls, 0)}">
    <div style="flex:${ls};background:var(--series-1)">${label(ls)}</div>
    ${sv ? `<div style="flex:${1 - ls};background:var(--series-2)">${label(1 - ls)}</div>` : ""}
  </div>
  <div class="legend"><span><i style="background:var(--series-1)"></i>동영상 ${pct(ls, 0)}</span><span><i style="background:var(--series-2)"></i>Shorts ${pct(1 - ls, 0)}</span></div>`;
const eng = (l) => (l.length ? pct(l.reduce((a, v) => a + v.likes + v.comments, 0) / l.reduce((a, v) => a + v.views, 0), 2) : "–");
const avgViews = (l, t) => (l.length ? compact(t / l.length) : "–");
$("format-facts").innerHTML = [
  ["동영상 편수", `${long.length}편`], ["Shorts 편수", `${shorts.length}편`],
  ["동영상 평균 조회수", avgViews(long, lv)], ["Shorts 평균 조회수", avgViews(shorts, sv)],
  ["동영상 참여율", eng(long)], ["Shorts 참여율", eng(shorts)],
].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
$("format-table").innerHTML = `<tr><th>형식</th><th>편수</th><th>조회수</th></tr><tr><td>동영상</td><td>${long.length}</td><td>${full(lv)}</td></tr><tr><td>Shorts</td><td>${shorts.length}</td><td>${full(sv)}</td></tr>`;

const when = data.generatedAt ? new Date(data.generatedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "long", timeStyle: "short" }) : "";
$("foot-note").textContent = sample
  ? "화면의 채널과 동영상은 모두 가상의 샘플 데이터입니다."
  : `데이터: YouTube Data API v3 (대한민국 인기 동영상) · ${when} 기준. 7일 조회수와 구독자 증가는 매일 수집한 기록의 차이로 계산하며, Shorts 여부는 영상 길이로 추정합니다. 제목·썸네일의 권리는 각 채널에 있습니다.`;

icons();
setupMusic($("music-slot"), icons);
setupAuth($("auth-slot"), icons);
if (!sample) setupRefresh($("refresh-slot"), data.generatedAt, icons, toast);
