// Morning report for Viewboard, run by the Codex cloud scheduled task (07:30 KST).
//
//   node scripts/daily-report.mjs              → check today's run and print a summary (no Slack)
//   node scripts/daily-report.mjs --send       → same, then DM the summary via the Youtube통계 Slack app
//   node scripts/daily-report.mjs --send --note "수정 PR: https://..."   → append a line
//
// Needs network access to api.github.com, ohsangbong.github.io and slack.com.
// SLACK_BOT_TOKEN / SLACK_NOTIFY_USER come from the environment (Codex secrets or .env.local);
// they are never printed.
import { readFileSync, existsSync } from "node:fs";

const REPO = "ohsangbong/yt-stats";
const SITE = "https://ohsangbong.github.io/yt-stats/";

const env = { ...process.env };
if (existsSync(new URL("../.env.local", import.meta.url))) {
  for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !env[m[1]]) env[m[1]] = m[2];
  }
}

const args = process.argv.slice(2);
const send = args.includes("--send");
const noteIdx = args.indexOf("--note");
const note = noteIdx >= 0 ? args[noteIdx + 1] : "";

const kstToday = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const fmt = (n) => (n >= 1e8 ? `${(n / 1e8).toFixed(1)}억` : n >= 1e4 ? `${Math.round(n / 1e4).toLocaleString("ko-KR")}만` : n.toLocaleString("ko-KR"));

async function getJson(url) {
  const r = await fetch(url, { headers: { "user-agent": "viewboard-report", accept: "application/json" } });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.json();
}

const lines = [];
let healthy = true;

// 1) Today's GitHub Actions run
let run = null;
try {
  const { workflow_runs } = await getJson(`https://api.github.com/repos/${REPO}/actions/workflows/daily.yml/runs?per_page=5`);
  run = workflow_runs.find((r) => new Date(Date.parse(r.created_at) + 9 * 3600e3).toISOString().slice(0, 10) === kstToday) ?? null;
} catch (e) {
  lines.push(`• GitHub 실행 기록 조회 실패: ${e.message}`);
}
if (!run) {
  healthy = false;
  lines.push(`• 오늘(${kstToday}) 자동 수집 실행 기록이 없습니다.`);
} else if (run.status !== "completed") {
  lines.push(`• 오늘 자동 수집이 아직 진행 중입니다 (${run.status}). <${run.html_url}|실행 보기>`);
} else {
  if (run.conclusion !== "success") healthy = false;
  lines.push(`• 자동 수집: ${run.conclusion === "success" ? "성공" : `실패 (${run.conclusion})`} · <${run.html_url}|실행 보기>`);
}

// 2) Published dashboard
try {
  const d = await getJson(`${SITE}data/dashboard.json?ts=${Date.now()}`);
  const fresh = d.period?.end === kstToday;
  if (!fresh) healthy = false;
  const top = d.videos?.[0];
  const ch = [...(d.channels ?? [])].sort((a, b) => (b.gain ?? 0) - (a.gain ?? 0))[0];
  lines.push(`• 사이트 데이터: ${d.period?.label ?? d.period?.end} ${fresh ? "(오늘 반영됨)" : "(⚠️ 오늘 데이터 아님)"} · 동영상 ${d.videos?.length ?? 0}개 · 채널 ${d.channels?.length ?? 0}개 · 수집 ${d.status?.historyDays ?? "?"}일째`);
  if (top) lines.push(`• 이번 주 1위: <${top.url}|${top.title.slice(0, 60)}> — ${top.channel}, ${fmt(top.views)}회`);
  if (ch && d.status?.channelMode === "gain" && ch.gain > 0) lines.push(`• 구독자 급상승: ${ch.name} +${fmt(ch.gain)}`);
} catch (e) {
  healthy = false;
  lines.push(`• 사이트 데이터 확인 실패: ${e.message}`);
}

if (note) lines.push(`• ${note}`);
const header = `${healthy ? "✅" : "⚠️"} Viewboard 아침 리포트 · ${kstToday}`;
const text = [header, ...lines, `<${SITE}|사이트 열기>`].join("\n");
console.log(text);

if (send) {
  const token = env.SLACK_BOT_TOKEN;
  // DM to the user plus any channels (comma-separated ids or names, e.g. "C012…,youtube-stats")
  const targets = [env.SLACK_NOTIFY_USER, ...(env.SLACK_NOTIFY_CHANNEL ?? "").split(",")].map((s) => s?.trim()).filter(Boolean);
  if (!token || !targets.length) {
    console.error("SLACK_BOT_TOKEN / SLACK_NOTIFY_USER / SLACK_NOTIFY_CHANNEL not set — message not sent.");
    process.exit(2);
  }
  let failed = 0;
  for (const channel of targets) {
    const r = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8", authorization: `Bearer ${token}` },
      body: JSON.stringify({ channel, text, unfurl_links: false }),
    });
    const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
    const label = channel.startsWith("U") ? "DM" : `channel ${channel}`;
    console.log(j.ok ? `Slack ${label}: sent` : `Slack ${label}: failed (${j.error})`);
    if (!j.ok) failed++;
  }
  if (failed) process.exit(3);
}
process.exitCode = healthy ? 0 : 1;
