# Viewboard

한국 YouTube 주간 통계 대시보드 — 최근 7일 인기 동영상, 구독자 급상승 채널, 일별·카테고리·형식별 조회수.

> 현재 화면의 채널·동영상·광고는 모두 가상의 **샘플 데이터**입니다. YouTube 또는 Google과 관련이 없습니다.

## 실행

```bash
npm install
npm run dev      # http://localhost:5180
npm run build    # dist/ 에 정적 파일 생성
```

## 배포

GitHub Pages는 `gh-pages` 브랜치의 빌드 결과를 서비스합니다. 수정 후 아래 명령으로 다시 배포합니다.

```bash
npm run deploy   # 빌드 후 dist/ 를 gh-pages 브랜치로 push
```

## 실제 데이터 연결

`src/data/source.js`의 `getDashboard()`를 YouTube Data API v3 수집 결과로 바꾸면 됩니다.
API 키는 브라우저에 노출되므로, 서버(또는 GitHub Actions 예약 작업)에서 매일 스냅샷을 수집해 JSON으로 저장하고 그 JSON을 읽는 방식을 권장합니다.

## 사용한 오픈소스

- [Pretendard](https://github.com/orioncactus/pretendard) — 글꼴 (OFL)
- [Chart.js](https://github.com/chartjs/Chart.js) — 차트 (MIT)
- [Lucide](https://github.com/lucide-icons/lucide) — 아이콘 (ISC)
