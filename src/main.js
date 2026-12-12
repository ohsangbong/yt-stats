import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./styles.css";
import { createIcons, Music2, Gamepad2, Trophy, ChefHat, GraduationCap, Camera, Newspaper, Clapperboard, ArrowUp, ArrowDown, Minus, Play, Pause } from "lucide";
import { getDashboard, IS_SAMPLE } from "./data/source.js";
import { compact, full, pct, signed } from "./format.js";
import { drawDaily, drawCategories } from "./charts.js";
import { setupMusic } from "./music.js";

const ICONS = { 음악: "music-2", 엔터테인먼트: "clapperboard", 게임: "gamepad-2", 스포츠: "trophy", 요리: "chef-hat", 교육: "graduation-cap", 브이로그: "camera", 뉴스: "newspaper" };
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const icons = () => createIcons({ icons: { Music2, Gamepad2, Trophy, ChefHat, GraduationCap, Camera, Newspaper, Clapperboard, ArrowUp, ArrowDown, Minus, Play, Pause } });

const thumb = (v, cls = "") =>
  `<div class="thumb ${v.shorts ? "shorts" : ""} ${cls}" style="--h:${v.hue}"><i data-lucide="${ICONS[v.category]}"></i><span class="dur">${v.shorts ? "Shorts" : v.duration}</span></div>`;

function move(v) {
  if (v.prevRank == null) return `<span class="move new">NEW</span>`;
  const d = v.prevRank - v.rank;
  if (d === 0) return `<span class="move"><i data-lucide="minus" width="12" height="12"></i></span>`;
  return `<span class="move ${d > 0 ? "up" : "down"}" aria-label="지난주 ${v.prevRank}위"><i data-lucide="arrow-${d > 0 ? "up" : "down"}" width="11" height="11"></i>${Math.abs(d)}</span>`;
}

const data = await getDashboard();
const { videos, channels, dailyViews, prevWeekTotal, period, days, categories } = data;
const weekTotal = dailyViews.reduce((a, b) => a + b, 0);
const growth = weekTotal / prevWeekTotal - 1;

// nav + hero
$("nav-meta").innerHTML = `<span>${period.label}</span>${IS_SAMPLE ? `<span class="badge" title="가상의 채널·동영상으로 만든 화면입니다">샘플 데이터</span>` : ""}<span id="music-slot"></span>`;
$("hero-eyebrow").textContent = `대한민국 · ${period.label}`;
$("hero-value").innerHTML = weekTotal >= 1e8
  ? `${(weekTotal / 1e8).toFixed(2)}<small>억회</small>`
  : `${Math.round(weekTotal / 1e4).toLocaleString("ko-KR")}<small>만회</small>`;
$("hero-caption").innerHTML = `상위 50개 동영상이 7일 동안 모은 조회수 · 지난주보다 <span class="delta ${growth >= 0 ? "up" : "down"}">${growth >= 0 ? "▲" : "▼"} ${pct(Math.abs(growth))}</span>`;

const fresh = videos.filter((v) => v.daysAgo <= 6).length;
const shortsShare = videos.filter((v) => v.shorts).reduce((a, v) => a + v.views, 0) / weekTotal;
const engagement = videos.reduce((a, v) => a + v.likes + v.comments, 0) / weekTotal;
const topGain = [...channels].sort((a, b) => b.gain - a.gain)[0];
$("tiles").innerHTML = [
  ["이번 주 새로 올라온 영상", `${fresh}편`, "상위 50개 중 7일 안에 업로드"],
  ["Shorts 조회수 비중", pct(shortsShare, 0), "상위 50개 조회수 기준"],
  ["평균 참여율", pct(engagement, 2), "(좋아요 + 댓글) ÷ 조회수"],
  ["구독자 최다 증가", signed(topGain.gain), esc(topGain.name)],
].map(([l, v, n]) => `<div class="tile"><div class="tile-label">${l}</div><div class="tile-value">${v}</div><div class="tile-note">${n}</div></div>`).join("");

// feature (#1)
const top = videos[0];
$("feature").innerHTML = `${thumb(top)}
  <div class="feature-body">
    <div class="feature-rank">이번 주 1위 · ${top.category}</div>
    <h3 class="feature-title">${esc(top.title)}</h3>
    <div class="feature-channel">${esc(top.channel)} · ${top.daysAgo === 0 ? "오늘" : `${top.daysAgo}일 전`} 업로드</div>
    <dl class="feature-stats">
      <div><dt>7일 조회수</dt><dd>${compact(top.views)}</dd></div>
      <div><dt>좋아요</dt><dd>${compact(top.likes)}</dd></div>
      <div><dt>참여율</dt><dd>${pct((top.likes + top.comments) / top.views)}</dd></div>
    </dl>
  </div>`;

// ranking with filters
const state = { cat: "전체", format: "all", limit: 15 };
$("cat-chips").innerHTML = ["전체", ...categories].map((c) => `<button class="chip" aria-pressed="${c === "전체"}" data-cat="${c}">${c}</button>`).join("");
function renderRanking() {
  const list = videos.filter((v) => (state.cat === "전체" || v.category === state.cat) && (state.format === "all" || (state.format === "shorts") === v.shorts));
  $("ranking").innerHTML = list.length
    ? list.slice(0, state.limit).map((v) => `<li class="row">
        <div class="rank"><b>${v.rank}</b>${move(v)}</div>
        ${thumb(v)}
        <div><div class="row-title">${esc(v.title)}</div><div class="row-meta"><span>${esc(v.channel)}</span><span class="tag">${v.category}</span></div></div>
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
  const w = 112, h = 36, max = Math.max(...values), min = Math.min(...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - ((v - min) / (max - min || 1)) * (h - 8)]);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
  const last = pts.at(-1);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path class="area" d="${line}L${w},${h}L0,${h}Z"/><path class="line" d="${line}"/><circle cx="${last[0]}" cy="${last[1]}" r="4"/></svg>`;
}
$("channel-grid").innerHTML = [...channels].sort((a, b) => b.gain - a.gain).slice(0, 9).map((c, i) => `
  <article class="channel">
    <span class="pos">${i + 1}</span>
    <div class="avatar" style="--h:${(c.name.charCodeAt(0) * 37) % 360}">${esc(c.name[0])}</div>
    <div class="channel-name">${esc(c.name)}</div>
    <div class="channel-cat">${c.category}</div>
    <div class="channel-gain">${signed(c.gain)}<small>명</small></div>
    <div class="channel-foot"><span>구독자 ${compact(c.subscribers)} · 주간 ${pct(c.gain / (c.subscribers - c.gain))}</span>${spark(c.daily)}</div>
  </article>`).join("");

// stats
$("daily-sub").textContent = `${period.label} · 하루 평균 ${compact(weekTotal / 7)}회`;
drawDaily($("daily-chart"), days, dailyViews);
$("daily-table").innerHTML = `<tr><th>날짜</th><th>조회수</th></tr>` + days.map((d, i) => `<tr><td>${d}</td><td>${full(dailyViews[i])}</td></tr>`).join("");

const byCat = categories.map((c) => ({ c, v: videos.filter((x) => x.category === c).reduce((a, x) => a + x.views, 0) })).sort((a, b) => b.v - a.v);
drawCategories($("cat-chart"), byCat.map((x) => x.c), byCat.map((x) => x.v));
$("cat-table").innerHTML = `<tr><th>카테고리</th><th>조회수</th></tr>` + byCat.map((x) => `<tr><td>${x.c}</td><td>${full(x.v)}</td></tr>`).join("");

const long = videos.filter((v) => !v.shorts), shorts = videos.filter((v) => v.shorts);
const lv = long.reduce((a, v) => a + v.views, 0), sv = shorts.reduce((a, v) => a + v.views, 0);
const ls = lv / (lv + sv);
$("format-split").innerHTML = `
  <div class="split" role="img" aria-label="동영상 ${pct(ls, 0)}, Shorts ${pct(1 - ls, 0)}">
    <div style="flex:${ls};background:var(--series-1)">${pct(ls, 0)}</div>
    <div style="flex:${1 - ls};background:var(--series-2)">${pct(1 - ls, 0)}</div>
  </div>
  <div class="legend"><span><i style="background:var(--series-1)"></i>동영상</span><span><i style="background:var(--series-2)"></i>Shorts</span></div>`;
const eng = (l) => l.reduce((a, v) => a + v.likes + v.comments, 0) / l.reduce((a, v) => a + v.views, 0);
$("format-facts").innerHTML = [
  ["동영상 편수", `${long.length}편`], ["Shorts 편수", `${shorts.length}편`],
  ["동영상 평균 조회수", compact(lv / long.length)], ["Shorts 평균 조회수", compact(sv / shorts.length)],
  ["동영상 참여율", pct(eng(long), 2)], ["Shorts 참여율", pct(eng(shorts), 2)],
].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
$("format-table").innerHTML = `<tr><th>형식</th><th>편수</th><th>조회수</th></tr><tr><td>동영상</td><td>${long.length}</td><td>${full(lv)}</td></tr><tr><td>Shorts</td><td>${shorts.length}</td><td>${full(sv)}</td></tr>`;

$("foot-note").textContent = IS_SAMPLE
  ? "화면의 채널과 동영상은 모두 가상의 샘플 데이터입니다. YouTube Data API를 연결하면 실제 한국 인기 동영상과 채널 통계로 바뀝니다."
  : "데이터: YouTube Data API v3 · 매일 수집한 스냅샷의 차이로 7일 조회수와 구독자 증가를 계산합니다.";

icons();
setupMusic($("music-slot"), icons);
