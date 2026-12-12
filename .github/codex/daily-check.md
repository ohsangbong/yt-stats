# Viewboard 아침 점검 (Codex 클라우드 예약 작업, 매일 07:30 KST)

저장소: ohsangbong/yt-stats. 매일 07:00 KST에 GitHub Actions "Daily refresh"가 YouTube 데이터를 수집해 배포한다.

0. 먼저 최신 코드를 받는다: `git fetch origin main && git checkout -B work origin/main`
   네트워크 명령은 Node 프록시를 켜고 실행한다: 앞에 `NODE_USE_ENV_PROXY=1` 을 붙인다.
1. `NODE_USE_ENV_PROXY=1 node scripts/daily-report.mjs` 로 오늘 실행 결과와 배포된 데이터를 확인한다.
2. 결과가 ✅ 이면 바로 4번으로 간다.
3. ⚠️ 이면 원인을 조사한다.
   - 실행 로그는 `https://api.github.com/repos/ohsangbong/yt-stats/actions/runs/<id>/jobs` 로 확인한다.
   - 원인이 `scripts/collect.mjs` 코드 문제라면 그 파일만 최소한으로 고치고 PR을 연다 (main에 직접 push 금지).
   - API 키·할당량·YouTube 장애처럼 코드로 고칠 수 없는 문제는 고치지 말고 원인만 정리한다.
4. `NODE_USE_ENV_PROXY=1 node scripts/daily-report.mjs --send --note "<한 줄 요약: 원인/조치/PR 링크, 정상이면 '이상 없음'>"` 으로 Slack DM을 보낸다.

규칙: 시크릿(SLACK_BOT_TOKEN 등)을 출력하거나 파일에 쓰지 않는다. 데이터 파일(data/, public/data/)은 수정하지 않는다. 최종 답변은 한국어 3줄 이내.
