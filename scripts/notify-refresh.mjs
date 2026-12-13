// Posts a short "data refreshed" message to the Slack channel after a manual refresh
// (the site's "최신 데이터로 갱신" button). Run by .github/workflows/daily.yml.
//
//   RESULT=success|failure  RUN_URL=...  SLACK_BOT_TOKEN=xoxb-...  SLACK_NOTIFY_CHANNEL=C0...
//   node scripts/notify-refresh.mjs
//
// The token is never printed.
import { readFileSync, existsSync } from "node:fs";

const SITE = "https://ohsangbong.github.io/yt-stats/";
const { SLACK_BOT_TOKEN: token, SLACK_NOTIFY_CHANNEL: channels = "", RESULT = "success", RUN_URL = "" } = process.env;

const fmt = (n) => (n >= 1e8 ? `${(n / 1e8).toFixed(1)}억` : n >= 1e4 ? `${Math.round(n / 1e4).toLocaleString("ko-KR")}만` : n.toLocaleString("ko-KR"));
const kstTime = (iso) =>
  new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

const lines = [];
if (RESULT === "success") {
  const file = new URL("../public/data/dashboard.json", import.meta.url);
  const d = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
  lines.push(`🔄 Viewboard 데이터를 갱신했어요${d?.generatedAt ? ` · ${kstTime(d.generatedAt)} 기준` : ""}`);
  if (d) {
    const total = (d.videos ?? []).reduce((s, v) => s + (v.views ?? 0), 0);
    lines.push(`• 상위 ${d.videos?.length ?? 0}개 동영상 조회수 합계 ${fmt(total)}회`);
    const top = d.videos?.[0];
    if (top) lines.push(`• 1위: <${top.url}|${top.title.slice(0, 60)}> — ${top.channel}, ${fmt(top.views)}회`);
  }
  lines.push(`사이트에는 1분 안에 반영돼요 · <${SITE}|사이트 열기>`);
} else {
  lines.push(`⚠️ Viewboard 데이터 갱신에 실패했어요 (${RESULT})`);
  lines.push(`사이트는 이전 데이터를 그대로 보여 줍니다.${RUN_URL ? ` <${RUN_URL}|실행 기록 보기>` : ""}`);
}
const text = lines.join("\n");
console.log(text);

const targets = channels.split(",").map((s) => s.trim()).filter(Boolean);
if (!token || !targets.length) {
  console.log("SLACK_BOT_TOKEN / SLACK_NOTIFY_CHANNEL not set — skipped.");
  process.exit(0);
}
for (const channel of targets) {
  const r = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8", authorization: `Bearer ${token}` },
    body: JSON.stringify({ channel, text, unfurl_links: false }),
  });
  const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
  console.log(j.ok ? `Slack ${channel}: sent` : `Slack ${channel}: failed (${j.error})`);
  if (!j.ok) process.exitCode = 1;
}
