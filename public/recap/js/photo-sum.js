// 불러온 사진 여러 장을 정리해요: 언제(월·일) · 몇 시쯤 · 어디서. 화면 없이 도는 순수 함수예요.
// 위치(GPS)는 이 폰 안에서만 대략적인 지역 이름(시·도, 일본, 해외)으로 바꿔요. 지도 서비스에 보내지 않아서 동네·가게 이름까지는 몰라요.
// 사진 한 장: { taken: "YYYY-MM-DDTHH:MM" | null, gps: { lat, lng } | null }

export const MAX_PHOTOS = 10;

// 시·도 중심과 대략 반경(km). 광역시처럼 작은 곳을 먼저 맞춰 보도록, 반경 대비 거리가 가장 가까운 곳을 골라요
const REGIONS = [
  ["서울", 37.5665, 126.978, 22], ["인천", 37.456, 126.705, 22], ["대전", 36.35, 127.385, 15], ["세종", 36.48, 127.29, 12],
  ["광주", 35.16, 126.85, 15], ["대구", 35.87, 128.6, 20], ["부산", 35.18, 129.075, 22], ["울산", 35.54, 129.31, 20],
  ["경기", 37.41, 127.25, 70], ["강원", 37.75, 128.3, 110], ["충북", 36.8, 127.7, 60], ["충남", 36.55, 126.85, 70],
  ["전북", 35.72, 127.15, 65], ["전남", 34.85, 126.9, 85], ["경북", 36.35, 128.75, 100], ["경남", 35.3, 128.25, 75],
  ["제주", 33.38, 126.55, 60],
];
const km = (a, b, c, d) => {
  const r = Math.PI / 180, x = (d - b) * r * Math.cos(((a + c) / 2) * r), y = (c - a) * r;
  return Math.sqrt(x * x + y * y) * 6371;
};
export function placeOf(gps) {
  if (!gps || !Number.isFinite(gps.lat) || !Number.isFinite(gps.lng)) return "";
  const { lat, lng } = gps;
  let best = null;
  for (const [name, a, b, rad] of REGIONS) {
    const ratio = km(lat, lng, a, b) / rad;
    if (ratio <= 1 && (!best || ratio < best.ratio)) best = { name, ratio };
  }
  if (best) return best.name;
  if (lat >= 33 && lat <= 38.7 && lng >= 124.5 && lng <= 131) return "국내";
  if (lat >= 24 && lat <= 46 && lng >= 129.5 && lng <= 146) return "일본";
  return "해외";
}

export const TIMES = [
  { k: "dawn", label: "새벽", from: 0, to: 5 },
  { k: "morning", label: "아침", from: 6, to: 10 },
  { k: "day", label: "낮", from: 11, to: 16 },
  { k: "evening", label: "저녁", from: 17, to: 20 },
  { k: "night", label: "밤", from: 21, to: 23 },
];
const timeOf = (hour) => TIMES.find((t) => hour >= t.from && hour <= t.to) || null;
const parts = (taken) => {
  const m = String(taken || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  return m ? { y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5] } : null;
};
// 사진 한 장 설명: "8월 14일 저녁 7:20 · 제주"
export function photoLine(p) {
  const t = parts(p && p.taken), place = (p && p.place) || placeOf(p && p.gps);
  const when = t ? `${t.mo}월 ${t.d}일 ${timeOf(t.h).label} ${t.h % 12 || 12}:${String(t.mi).padStart(2, "0")}` : "";
  return [when, place].filter(Boolean).join(" · ");
}
const by = (arr, f) => { const m = new Map(); for (const x of arr) { const k = f(x); if (k) m.set(k, (m.get(k) || 0) + 1); } return m; };

export function summarize(list, year = 2026) {
  const photos = (list || []).map((p) => ({ ...p, t: parts(p.taken), place: p.place || placeOf(p.gps) }));
  const dated = photos.filter((p) => p.t);
  const inYear = dated.filter((p) => p.t.y === year);
  const months = [...by(inYear, (p) => p.t.mo)].map(([m, n]) => ({ m, n })).sort((a, b) => a.m - b.m);
  const topMonth = months.length ? [...months].sort((a, b) => b.n - a.n || a.m - b.m)[0] : null;
  const times = TIMES.map((t) => ({ k: t.k, label: t.label, n: dated.filter((p) => timeOf(p.t.h) === t).length })).filter((t) => t.n);
  const topTime = times.length ? [...times].sort((a, b) => b.n - a.n)[0] : null;
  const places = [...by(photos, (p) => p.place)].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
  const located = photos.filter((p) => p.place).length;
  const sorted = [...inYear].sort((a, b) => a.taken.localeCompare(b.taken));
  const day = (p) => `${p.t.mo}월 ${p.t.d}일`;
  const range = sorted.length ? { from: day(sorted[0]), to: day(sorted.at(-1)) } : null;
  const lines = [];
  if (inYear.length) lines.push(`${year}년 사진 ${inYear.length}장${range && sorted.length > 1 ? ` · ${range.from} ~ ${range.to}` : range ? ` · ${range.from}` : ""}`);
  if (topMonth && months.length > 1) lines.push(`가장 많이 찍은 달은 ${topMonth.m}월(${topMonth.n}장)`);
  if (topTime && dated.length > 1) lines.push(`주로 ${topTime.label}에 찍었어요(${topTime.n}장)`);
  if (places.length) lines.push(`찍은 곳: ${places.slice(0, 3).map((p) => `${p.name} ${p.n}장`).join(" · ")}`);
  return {
    total: photos.length, dated: dated.length, inYear: inYear.length, otherYear: dated.length - inYear.length, noDate: photos.length - dated.length,
    months, topMonth, times, topTime, places, located, range, lines,
  };
}
// 홈·폴더에 보여 줄 짧은 한 줄(26자 안쪽)
export function photoPreview(meta) {
  const ps = meta && Array.isArray(meta.photos) ? meta.photos : null;
  if (!ps || !ps.length) return "";
  const s = meta.sum || summarize(ps);
  const extra = s.topMonth && s.months.length > 1 ? ` · ${s.topMonth.m}월에 가장 많이` : s.places[0] ? ` · ${s.places[0].name}` : "";
  return `사진 ${ps.length}장${extra}`;
}
