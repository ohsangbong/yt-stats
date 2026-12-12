// Supabase Edge Function: POST /functions/v1/refresh
// Starts the "Daily refresh" GitHub Actions workflow so the site gets fresh YouTube data.
//  - Only signed-in users (Slack via Supabase Auth) may call it.
//  - At most once every 5 minutes for everyone: the cooldown is checked against the
//    newest workflow run on GitHub, so it can't be bypassed from the browser.
// Secrets (set in Supabase → Edge Functions → Secrets): GITHUB_TOKEN = fine-grained PAT
// with "Actions: read and write" on ohsangbong/yt-stats only.
import { createClient } from "npm:@supabase/supabase-js@2";

const REPO = "ohsangbong/yt-stats";
const WORKFLOW = "daily.yml";
const COOLDOWN_MS = 5 * 60 * 1000;
const ORIGINS = ["https://ohsangbong.github.io", "http://localhost:5180"];

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const cors = {
    "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });

  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  // 1) must be a signed-in user
  const auth = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ""));
  if (!user) return json(401, { error: "login_required" });

  const token = Deno.env.get("GITHUB_TOKEN");
  if (!token) return json(500, { error: "not_configured" });
  const gh = (path: string, init: RequestInit = {}) =>
    fetch(`https://api.github.com/repos/${REPO}${path}`, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "viewboard-refresh",
        ...(init.headers ?? {}),
      },
    });

  // 2) global 5-minute cooldown, based on the newest run (scheduled or manual)
  const runsRes = await gh(`/actions/workflows/${WORKFLOW}/runs?per_page=1`);
  if (!runsRes.ok) return json(502, { error: "github_unavailable", status: runsRes.status });
  const last = (await runsRes.json()).workflow_runs?.[0];
  if (last) {
    const nextAt = Date.parse(last.created_at) + COOLDOWN_MS;
    if (nextAt > Date.now() || last.status !== "completed") {
      return json(429, {
        error: last.status !== "completed" ? "running" : "cooldown",
        nextAt: new Date(Math.max(nextAt, Date.now() + 15_000)).toISOString(),
      });
    }
  }

  // 3) start the workflow
  const res = await gh(`/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ref: "main" }),
  });
  if (res.status !== 204) return json(502, { error: "dispatch_failed", status: res.status });

  console.log(`refresh started by ${user.id}`);
  return json(202, { ok: true, nextAt: new Date(Date.now() + COOLDOWN_MS).toISOString() });
});
