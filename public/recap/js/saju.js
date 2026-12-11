// 사주 여덟 글자(년·월·일·시 기둥) 계산. 화면 없이 도는 순수 함수예요.
//   · 생일은 이 기기 밖으로 보내지 않아요. 영상 서버(AI 운세)에는 여기서 만든 여덟 글자 한 줄(sajuLine)만 보내요.
//   · 음력 → 양력은 한국천문연구원 자료로 만든 korean-lunar-calendar(MIT, public/vendor)로 바꿔요.
//   · 년·월 기둥은 절기(태양 황경)로 나눠요. 입춘(315°)에 해가 바뀌고, 절기마다 달이 바뀌어요.
//     태양 황경은 Meeus 의 간단한 식(오차 0.01° ≈ 15분)이라, 절기가 바뀌는 바로 그 시각 근처에 태어났으면 한 달 어긋날 수 있어요.
//   · 시는 한국 표준시 기준으로 30분 늦춰 나눠요(자시 23:30~01:29). 23:30 이후는 다음 날 일주로 봐요.
//   · 1954~1961 · 1987~1988 처럼 표준시나 서머타임이 달랐던 해도 따로 고치지 않아요(재미로 보는 운세라서).
import KoreanLunarCalendar from "../vendor/korean-lunar-calendar.js";

export const STEMS = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
export const STEMS_HANJA = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
export const BRANCHES = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
export const BRANCHES_HANJA = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const ELEMENT = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"]; // 천간 → 오행
const ANIMAL = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];

export const MIN_YEAR = 1930, MAX_YEAR = 2025;
const KST = 9; // 시간대(시간)

const pad = (n) => String(n).padStart(2, "0");
const pillar = (stem, branch) => ({ stem, branch, ko: STEMS[stem] + BRANCHES[branch], hanja: STEMS_HANJA[stem] + BRANCHES_HANJA[branch] });
const mod = (n, m) => ((n % m) + m) % m;

/** "1995-03-14" → { y, m, d } (없는 날짜면 null) */
export function parseDate(s) {
  const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? { y, m: mo, d } : null;
}
/** "14:30" → { hh, mm } (비었거나 잘못이면 null) */
export function parseTime(s) {
  const m = String(s || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return { hh: +m[1], mm: +m[2] };
}

/** 입력 → 양력 날짜. 음력은 윤달까지 봐요. 바꿀 수 없으면 null
 * @param {{ calendar: "solar"|"lunar", date: string, leap?: boolean }} b */
export function toSolar(b) {
  const d = parseDate(b && b.date);
  if (!d || d.y < MIN_YEAR || d.y > MAX_YEAR) return null;
  if (b.calendar !== "lunar") return d;
  const cal = new KoreanLunarCalendar();
  if (!cal.setLunarDate(d.y, d.m, d.d, !!b.leap)) return null;
  const s = cal.getSolarCalendar();
  // 없는 음력 날짜(예: 그해에 없는 윤달, 30일이 없는 달)면 라이브러리가 엉뚱한 날을 돌려줘요. 다시 음력으로 바꿔 같은지 봐요
  const back = new KoreanLunarCalendar();
  back.setSolarDate(s.year, s.month, s.day);
  const l = back.getLunarCalendar();
  if (l.year !== d.y || l.month !== d.m || l.day !== d.d || !!l.intercalation !== !!b.leap) return null;
  return { y: s.year, m: s.month, d: s.day };
}

// 율리우스일(UTC 기준)
const julianDay = (ms) => ms / 86400000 + 2440587.5;
/** 태양의 겉보기 황경(도, 0~360). Meeus 「Astronomical Algorithms」 25장 간단식 */
export function sunLongitude(ms) {
  const T = (julianDay(ms) - 2451545) / 36525;
  const rad = Math.PI / 180;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = (357.52911 + 35999.05029 * T - 0.0001537 * T * T) * rad;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const omega = (125.04 - 1934.136 * T) * rad;
  return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(omega), 360);
}

// 1900-01-01 은 갑술(甲戌, 60갑자 10번째)일이에요
const dayIndex = (y, m, d) => mod(10 + Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 1)) / 86400000), 60);

/** 양력 날짜(+시각) → 네 기둥. 시를 모르면 hour 는 null(년·월은 그날 정오로 봐요)
 * @returns {{ year, month, day, hour: object|null }} */
export function pillars({ y, m, d }, time = null) {
  const hh = time ? time.hh : 12, mm = time ? time.mm : 0;
  const ms = Date.UTC(y, m - 1, d, hh - KST, mm);
  const L = sunLongitude(ms);
  // 절기 달: 입춘(315°)부터 30°마다. 0=인월 … 10=자월, 11=축월
  const term = Math.floor(mod(L - 315, 360) / 30);
  const solarYear = m <= 2 && term >= 10 ? y - 1 : y; // 입춘 전 1~2월은 지난해
  const yi = mod(solarYear - 4, 60); // 1984 = 갑자년
  const year = pillar(yi % 10, yi % 12);
  const month = pillar(mod((year.stem % 5) * 2 + 2 + term, 10), mod(2 + term, 12));
  // 23:30 이후는 다음 날 자시: 일주도 다음 날로
  const late = time && hh * 60 + mm >= 23 * 60 + 30;
  const di = dayIndex(y, m, d) + (late ? 1 : 0);
  const day = pillar(di % 10, di % 12);
  let hour = null;
  if (time) {
    const hb = Math.floor((hh * 60 + mm + 30) / 120) % 12;
    hour = pillar(mod((day.stem % 5) * 2 + hb, 10), hb);
  }
  return { year, month, day, hour };
}

/** 입력 하나로 다 계산해요. 바꿀 수 없으면 null
 * @param {{ calendar: "solar"|"lunar", date: string, leap?: boolean, time?: string }} b */
export function saju(b) {
  const solar = toSolar(b);
  if (!solar) return null;
  const time = parseTime(b.time);
  const p = pillars(solar, time);
  return { solar, ...p, dayMaster: { stem: STEMS[p.day.stem], element: ELEMENT[p.day.stem], yang: p.day.stem % 2 === 0 }, animal: ANIMAL[p.year.branch] };
}

/** 영상 서버(AI)로 보낼 한 줄: 생일 없이 여덟 글자만. 예) "을해년 기묘월 갑자일 신미시 · 일간 갑(양목)" */
export function sajuLine(s) {
  if (!s) return "";
  const parts = [`${s.year.ko}년(${s.year.hanja})`, `${s.month.ko}월(${s.month.hanja})`, `${s.day.ko}일(${s.day.hanja})`];
  parts.push(s.hour ? `${s.hour.ko}시(${s.hour.hanja})` : "태어난 시 모름");
  return `${parts.join(" ")} · 일간 ${s.dayMaster.stem}(${s.dayMaster.yang ? "양" : "음"}${s.dayMaster.element})`;
}

/** 화면에 보일 생일 한 줄. 예) "양력 1995.03.14 · 14:30" / "음력(윤) 1995.08.02 · 시간 모름" */
export function birthLabel(b) {
  const d = parseDate(b && b.date);
  if (!d) return "";
  const cal = b.calendar === "lunar" ? (b.leap ? "음력(윤)" : "음력") : "양력";
  const t = parseTime(b.time);
  return `${cal} ${d.y}.${pad(d.m)}.${pad(d.d)} · ${t ? `${pad(t.hh)}:${pad(t.mm)}` : "시간 모름"}`;
}
