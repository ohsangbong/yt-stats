// Sample data for the dashboard. Every channel and video here is fictional.
// The shape matches what src/data/source.js hands to the UI, so a real
// YouTube Data API collector can replace this file without touching the views.

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rng(20261213);
const pick = (a) => a[Math.floor(r() * a.length)];
const between = (a, b) => a + r() * (b - a);

export const CATEGORIES = ["음악", "엔터테인먼트", "게임", "스포츠", "요리", "교육", "브이로그", "뉴스"];

const CHANNELS = [
  ["밤하늘 라디오", "음악"], ["골목식탁", "요리"], ["주말캠핑로그", "브이로그"], ["1분 과학실", "교육"],
  ["동네축구 리그", "스포츠"], ["픽셀 던전", "게임"], ["웃음공장 스튜디오", "엔터테인먼트"], ["오늘의 경제 한 컷", "뉴스"],
  ["피아노 한 소절", "음악"], ["자취생 냉장고", "요리"], ["버스 타고 여행", "브이로그"], ["수학이 쉬워지는 밤", "교육"],
  ["코트 위의 하루", "스포츠"], ["레트로 게임방", "게임"], ["리액션 하우스", "엔터테인먼트"], ["3분 브리핑", "뉴스"],
  ["기타 치는 오후", "음악"], ["엄마 손 반찬", "요리"], ["산책하는 강아지", "브이로그"], ["역사 이야기꾼", "교육"],
  ["러닝 크루 일지", "스포츠"], ["보드게임 연구소", "게임"], ["몰래카메라 연구회", "엔터테인먼트"], ["세계 뉴스 정리", "뉴스"],
  ["노래방 1위곡", "음악"], ["한 그릇 면요리", "요리"], ["시골집 리모델링", "브이로그"], ["영어 한 문장", "교육"],
  ["야구장 직관러", "스포츠"], ["스피드런 채널", "게임"],
];

const TITLES = {
  음악: ["겨울밤에 듣기 좋은 플레이리스트 1시간", "라이브 클립 | 첫눈 오는 날", "커버 | 12월의 노래", "피아노로 듣는 연말 메들리", "새벽 감성 어쿠스틱 모음"],
  엔터테인먼트: ["처음 보는 사람과 24시간 여행하기", "회사 송년회 몰래카메라", "구독자 사연 읽어주기 3탄", "100만원으로 일주일 살기", "말투만 바꿔서 하루 보내기"],
  게임: ["신작 RPG 첫 10시간 솔직 후기", "보스 노히트 클리어 도전", "친구 4명이랑 생존 게임 했더니", "역대급 반전 엔딩 리뷰", "레트로 게임 세계 기록 갱신"],
  스포츠: ["주말 경기 하이라이트 모음", "아마추어 리그 결승전 풀영상", "마라톤 첫 완주 브이로그", "홈런 더비 명장면 TOP 10", "농구 기본기 10분 루틴"],
  요리: ["냉장고 털어서 만드는 김치찌개", "5천원으로 3끼 만들기", "겨울 별미 어묵탕 황금레시피", "자취생 필수 밑반찬 5가지", "칼국수 반죽부터 직접 만들기"],
  교육: ["블랙홀은 왜 검을까?", "10분 만에 이해하는 금리", "중학교 수학 핵심 정리", "조선 왕실의 하루", "영어 회화 필수 표현 30개"],
  브이로그: ["제주도 3박 4일 혼자 여행", "시골집 고친 지 1년 후", "퇴근 후 루틴 브이로그", "강아지랑 첫눈 산책", "캠핑카로 동해안 일주"],
  뉴스: ["이번 주 경제 뉴스 3분 정리", "연말 정산 달라지는 점", "해외 주요 뉴스 브리핑", "부동산 시장 이번 주 흐름", "날씨·교통 주간 브리핑"],
};

export const PERIOD = { start: "2026-12-06", end: "2026-12-12", label: "12월 6일 – 12일" };
export const DAYS = ["12.6 (토)", "12.7 (일)", "12.8 (월)", "12.9 (화)", "12.10 (수)", "12.11 (목)", "12.12 (금)"];

export const channels = CHANNELS.map(([name, category], i) => {
  const subscribers = Math.round(Math.exp(between(Math.log(40_000), Math.log(4_800_000))));
  const base = subscribers * between(0.002, 0.03) / 7;
  const daily = Array.from({ length: 7 }, (_, d) => Math.round(base * between(0.6, 1.5) * (1 + d * between(0, 0.12))));
  return { id: `ch${i + 1}`, name, category, subscribers, daily, gain: daily.reduce((a, b) => a + b, 0) };
});

export const videos = Array.from({ length: 50 }, (_, i) => {
  const ch = channels[Math.floor(r() * channels.length)];
  const shorts = r() < 0.34;
  const views = Math.round(9_800_000 * Math.pow(0.9, i) * between(0.92, 1.08) + between(80_000, 180_000));
  const daysAgo = Math.floor(between(0, 13));
  const prev = r() < 0.22 ? null : Math.max(1, i + 1 + Math.round(between(-6, 9)));
  return {
    id: `v${i + 1}`,
    title: pick(TITLES[ch.category]),
    channel: ch.name,
    category: ch.category,
    shorts,
    duration: shorts ? `0:${String(Math.floor(between(15, 59))).padStart(2, "0")}` : `${Math.floor(between(4, 62))}:${String(Math.floor(between(0, 59))).padStart(2, "0")}`,
    views,
    likes: Math.round(views * between(0.018, 0.065)),
    comments: Math.round(views * between(0.0012, 0.006)),
    daysAgo,
    prevRank: prev,
    hue: Math.floor(between(0, 360)),
  };
}).sort((a, b) => b.views - a.views).map((v, i) => ({ ...v, rank: i + 1 }));

const total = videos.reduce((a, v) => a + v.views, 0);
const shape = [0.86, 0.97, 1.02, 0.95, 1.0, 1.04, 1.16];
const sum = shape.reduce((a, b) => a + b, 0);
export const dailyViews = shape.map((s) => Math.round((total * s) / sum));
export const prevWeekTotal = Math.round(total / between(1.04, 1.12));
