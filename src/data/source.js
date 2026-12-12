// The single place the UI gets its numbers from.
// Today it serves the fictional sample in ./sample.js. To use real data, write a
// collector that calls the YouTube Data API v3 (videos.list chart=mostPopular,
// regionCode=KR; channels.list for subscriber counts), stores a daily snapshot,
// and returns the same shape from getDashboard() — weekly views and subscriber
// gains are differences between snapshots.
import { CATEGORIES, PERIOD, DAYS, channels, videos, dailyViews, prevWeekTotal } from "./sample.js";

export const IS_SAMPLE = true;

export async function getDashboard() {
  return { region: "KR", period: PERIOD, days: DAYS, categories: CATEGORIES, channels, videos, dailyViews, prevWeekTotal };
}
