// The single place the UI gets its numbers from.
// Real data: public/data/dashboard.json, written daily by scripts/collect.mjs from the
// YouTube Data API v3. If that file is missing (e.g. a fresh clone), the fictional sample
// in ./sample.js is shown instead and the page says so.
import { CATEGORIES, PERIOD, DAYS, channels, videos, dailyViews, prevWeekTotal } from "./sample.js";

export async function getDashboard() {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/dashboard.json`, { cache: "no-cache" });
    if (res.ok) {
      const d = await res.json();
      if (d?.videos?.length) return { ...d, sample: false };
    }
  } catch {
    /* fall through to sample */
  }
  return {
    sample: true,
    region: "KR",
    period: PERIOD,
    days: DAYS,
    categories: CATEGORIES,
    channels,
    videos,
    dailyViews,
    prevWeekTotal,
    status: { weekMode: "delta", channelMode: "gain", historyDays: 7 },
  };
}
