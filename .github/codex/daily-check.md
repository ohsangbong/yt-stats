You are checking this morning's data refresh for Viewboard, a static dashboard of Korean YouTube stats.

The workflow already ran `npm run collect` (scripts/collect.mjs). Its outcome is in the
environment variable COLLECT_OUTCOME ("success" or "failure") and its output is in `collect.log`.
On success it wrote `public/data/dashboard.json` and `data/snapshots/<KST date>.json`.

You have no network access and no API key. Do not try to call the YouTube API.

Do this:

1. Read `collect.log`.
2. If COLLECT_OUTCOME is "success":
   - Check `public/data/dashboard.json`: `period.end` is today's date in Asia/Seoul, `videos` has at
     least 10 items, every video has `title`, `url`, `views` > 0 and `rank`, ranks are 1..n in order
     of descending `views`, and `channels` is not empty.
   - Do not change any file. Report what you checked and anything that looks odd
     (for example a sudden drop in video count, or zero Shorts).
3. If COLLECT_OUTCOME is "failure":
   - Find the cause from the log.
   - If it is a bug in `scripts/collect.mjs` (for example the API response shape changed),
     make the smallest fix in that file only. The workflow will re-run the collector after you.
   - If it is not a code problem (quota exceeded, invalid or missing API key, network outage),
     change nothing and say what the owner should do.
4. Never edit any file other than `scripts/collect.mjs`. Never print secrets or environment variables.

Finish with a short report in Korean (5 lines or fewer): 결과, 확인한 내용, 수정한 내용(있다면), 주인이 할 일(있다면).
