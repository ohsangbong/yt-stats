// "최신 데이터로 갱신" button.
// Calls the Supabase Edge Function "refresh", which starts the GitHub Actions collector.
// The server allows one refresh every 5 minutes for everyone; the countdown here mirrors it.
import { supabase } from "./auth.js";

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/refresh`;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const NEXT = "viewboard.refresh.nextAt";      // cooldown end (ms)
const PENDING = "viewboard.refresh.pending";  // generatedAt we're waiting to move past
const DATA_URL = `${import.meta.env.BASE_URL}data/dashboard.json`;

const fmtWhen = (iso) =>
  new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

export function setupRefresh(slot, generatedAt, refreshIcons, toast) {
  if (!supabase || !generatedAt) return; // sample data or no backend configured

  slot.innerHTML = `
    <span class="refresh-when">${fmtWhen(generatedAt)} 기준</span>
    <button class="refresh-btn" type="button">
      <i data-lucide="refresh-cw" width="14" height="14"></i><span class="refresh-label">최신 데이터로 갱신</span>
    </button>`;
  const btn = slot.querySelector(".refresh-btn");
  const label = slot.querySelector(".refresh-label");
  refreshIcons();

  let timer = null;
  const setState = (state, text) => {
    btn.dataset.state = state;
    btn.disabled = state !== "idle";
    label.textContent = text;
  };
  const tick = () => {
    const left = Number(localStorage.getItem(NEXT) || 0) - Date.now();
    if (localStorage.getItem(PENDING)) return; // still collecting
    if (left <= 0) {
      clearInterval(timer); timer = null;
      localStorage.removeItem(NEXT);
      setState("idle", "최신 데이터로 갱신");
      btn.title = "";
      return;
    }
    const s = Math.ceil(left / 1000);
    setState("cooldown", `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} 후 다시 갱신`);
    btn.title = "갱신은 5분에 한 번만 할 수 있어요";
  };
  const startCooldown = (nextAt) => {
    localStorage.setItem(NEXT, String(nextAt));
    tick();
    timer ??= setInterval(tick, 1000);
  };

  async function waitForNewData(since) {
    localStorage.setItem(PENDING, since);
    setState("busy", "수집 중…");
    const until = Date.now() + 6 * 60 * 1000;
    while (Date.now() < until) {
      await new Promise((r) => setTimeout(r, 15000));
      try {
        const d = await (await fetch(`${DATA_URL}?ts=${Date.now()}`, { cache: "no-store" })).json();
        if (d.generatedAt && d.generatedAt > since) {
          localStorage.removeItem(PENDING);
          sessionStorage.setItem("viewboard.refresh.done", "1");
          location.reload();
          return;
        }
      } catch { /* keep waiting */ }
    }
    localStorage.removeItem(PENDING);
    toast("갱신이 예상보다 오래 걸려요. 잠시 후 새로고침해 보세요.");
    timer ??= setInterval(tick, 1000);
    tick();
  }

  btn.addEventListener("click", async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      toast("Slack으로 로그인하면 데이터를 갱신할 수 있어요.");
      return;
    }
    setState("busy", "요청 중…");
    let res, body = {};
    try {
      res = await fetch(FN_URL, {
        method: "POST",
        headers: { authorization: `Bearer ${session.access_token}`, apikey: KEY, "content-type": "application/json" },
        body: "{}",
      });
      body = await res.json().catch(() => ({}));
    } catch {
      setState("idle", "최신 데이터로 갱신");
      toast("갱신 서버에 연결하지 못했어요.");
      return;
    }
    if (res.status === 202) {
      startCooldown(Date.parse(body.nextAt));
      toast("최신 데이터를 모으고 있어요. 1~2분 뒤 자동으로 바뀝니다.");
      waitForNewData(generatedAt);
    } else if (res.status === 429) {
      startCooldown(Date.parse(body.nextAt));
      toast(body.error === "running" ? "이미 갱신이 진행 중이에요." : "갱신은 5분에 한 번만 할 수 있어요.");
    } else if (res.status === 401) {
      setState("idle", "최신 데이터로 갱신");
      toast("로그인이 만료됐어요. 다시 로그인해 주세요.");
    } else {
      setState("idle", "최신 데이터로 갱신");
      toast("지금은 갱신할 수 없어요. 잠시 후 다시 시도해 주세요.");
    }
  });

  // restore state after a reload
  if (sessionStorage.getItem("viewboard.refresh.done")) {
    sessionStorage.removeItem("viewboard.refresh.done");
    setTimeout(() => toast("최신 데이터로 갱신했어요."), 300);
  }
  const pending = localStorage.getItem(PENDING);
  if (pending && pending >= generatedAt) {
    if (Number(localStorage.getItem(NEXT) || 0) > Date.now()) timer ??= setInterval(tick, 1000);
    waitForNewData(pending);
  } else {
    localStorage.removeItem(PENDING);
    if (Number(localStorage.getItem(NEXT) || 0) > Date.now()) startCooldown(Number(localStorage.getItem(NEXT)));
  }
}
