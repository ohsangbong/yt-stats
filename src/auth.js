// Sign in with Slack through Supabase Auth (provider "slack_oidc").
// Config comes from Vite env vars (see .env.example). The anon key is a public,
// browser-safe key; access to data is controlled by Row Level Security in Supabase.
import { createClient } from "@supabase/supabase-js";

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = URL_ && KEY
  ? createClient(URL_, KEY, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } })
  : null;

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const here = () => location.origin + location.pathname;

function profile(user) {
  const m = user.user_metadata ?? {};
  const claims = m.custom_claims ?? {};
  return {
    name: m.full_name || m.name || user.email?.split("@")[0] || "Slack 사용자",
    email: user.email ?? "",
    avatar: m.avatar_url || m.picture || "",
    team: claims["https://slack.com/team_name"] || "",
  };
}

export function setupAuth(slot, refreshIcons) {
  // Error coming back from the provider, e.g. ?error=access_denied&error_description=...
  const params = new URLSearchParams(location.search + "&" + location.hash.slice(1));
  const err = params.get("error_description");
  if (err) toast(`로그인하지 못했어요: ${err.replace(/\+/g, " ")}`);
  if (params.has("code") || params.has("error")) {
    // supabase-js exchanges ?code= on load; then drop the query string from the address bar.
    setTimeout(() => history.replaceState(null, "", here()), 0);
  }

  if (!supabase) {
    if (import.meta.env.DEV) {
      slot.innerHTML = `<button class="auth-btn" type="button" disabled title=".env.local에 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY를 넣으면 켜집니다"><i data-lucide="log-in" width="14" height="14"></i><span>로그인 (설정 필요)</span></button>`;
      refreshIcons();
    }
    return;
  }

  const render = (session) => {
    if (!session) {
      slot.innerHTML = `<button class="auth-btn" type="button" data-act="login"><i data-lucide="log-in" width="14" height="14"></i><span>Slack으로 로그인</span></button>`;
    } else {
      const p = profile(session.user);
      const face = p.avatar
        ? `<img src="${esc(p.avatar)}" alt="" referrerpolicy="no-referrer">`
        : `<span>${esc(p.name[0])}</span>`;
      slot.innerHTML = `
        <div class="auth-menu">
          <button class="auth-avatar" type="button" aria-haspopup="true" aria-expanded="false" aria-label="${esc(p.name)} 계정 메뉴">${face}</button>
          <div class="auth-pop" role="menu" hidden>
            <div class="auth-who"><b>${esc(p.name)}</b>${p.email ? `<span>${esc(p.email)}</span>` : ""}${p.team ? `<span>Slack · ${esc(p.team)}</span>` : ""}</div>
            <button type="button" role="menuitem" data-act="logout"><i data-lucide="log-out" width="14" height="14"></i>로그아웃</button>
          </div>
        </div>`;
    }
    refreshIcons();
  };

  slot.addEventListener("click", async (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.act === "login") {
      t.disabled = true;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "slack_oidc",
        options: { redirectTo: here() },
      });
      if (error) { t.disabled = false; toast(`로그인을 시작하지 못했어요: ${error.message}`); }
    } else if (t.dataset.act === "logout") {
      await supabase.auth.signOut();
      toast("로그아웃했어요.");
    } else if (t.classList.contains("auth-avatar")) {
      const pop = slot.querySelector(".auth-pop");
      pop.hidden = !pop.hidden;
      t.setAttribute("aria-expanded", !pop.hidden);
    }
  });
  document.addEventListener("click", (e) => {
    if (!slot.contains(e.target)) slot.querySelector(".auth-pop")?.setAttribute("hidden", "");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") slot.querySelector(".auth-pop")?.setAttribute("hidden", "");
  });

  let greet = params.has("code"); // just came back from Slack
  supabase.auth.onAuthStateChange((event, session) => {
    render(session);
    if (greet && session) { toast(`${profile(session.user).name}님, 환영해요.`); greet = false; }
  });
}

export function toast(msg) {
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.textContent = msg;
  document.body.append(el);
  setTimeout(() => el.remove(), 4000);
}
