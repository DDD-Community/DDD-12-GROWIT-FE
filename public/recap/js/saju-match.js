// 방 사주 궁합: 방 사람마다 일간(태어난 날의 천간)과 띠(태어난 해의 지지) 두 글자만으로 재미로 보는 간단 궁합이에요.
//   · 생일은 방에 올라가지 않아요. 올리는 건 { d: 일간 0~9, y: 띠 0~11 } 숫자 두 개뿐(본인이 「올리기」를 눌러야 올라가요)
//   · 귀인(천을귀인): 내 일간으로 정해지는 귀인 띠를 가진 친구 = 힘들 때 손 내밀어 주는 사람
//       甲·戊·庚 → 丑·未 / 乙·己 → 子·申 / 丙·丁 → 亥·酉 / 辛 → 寅·午 / 壬·癸 → 巳·卯
//   · 일간끼리: 천간합(甲己 乙庚 丙辛 丁壬 戊癸) · 오행 상생(목→화→토→금→수→목) · 같은 오행 · 상극
//   · 띠끼리: 육합(子丑 寅亥 卯戌 辰酉 巳申 午未) · 삼합(申子辰 亥卯未 寅午戌 巳酉丑) · 충(마주 보는 띠) · 같은 띠
// 이 파일은 서버(api/room.js)와 화면(room-saju.js)이 같이 써요.
export const STEM_KO = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
export const STEM_EL = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"];
export const ANIMAL = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
const EL = ["목", "화", "토", "금", "수"];
// 천을귀인: 일간 → 귀인 지지 두 개
const NOBLE = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [5, 3], [5, 3]];
const SIX = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
const TRINE = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];

/** 올릴 값 다듬기: 알맞지 않으면 null */
export function cleanSaju(v) {
  if (!v || typeof v !== "object") return null;
  const d = Number(v.d), y = Number(v.y);
  return Number.isInteger(d) && d >= 0 && d <= 9 && Number.isInteger(y) && y >= 0 && y <= 11 ? { d, y } : null;
}
/** saju.js 결과 → 올릴 값 */
export const sajuToShare = (s) => (s && s.day && s.year ? cleanSaju({ d: s.day.stem, y: s.year.branch }) : null);
/** 한 사람 소개: "갑목 일간 · 쥐띠" */
export const sajuLabel = (v) => `${STEM_KO[v.d]}${STEM_EL[v.d]} 일간 · ${ANIMAL[v.y]}띠`;

/** a 가 b 의 귀인인가요? (b 의 일간이 정하는 귀인 띠를 a 가 가졌나요) */
export const isNoble = (a, b) => NOBLE[b.d].includes(a.y);

/** 두 사람 궁합 → { score, tags: [짧은 말], line: 한 줄 } */
export function pairMatch(a, b) {
  const tags = []; let score = 0;
  const ea = EL.indexOf(STEM_EL[a.d]), eb = EL.indexOf(STEM_EL[b.d]);
  if (Math.abs(a.d - b.d) === 5) { score += 3; tags.push("천간합 · 찰떡"); }
  else if (ea === eb) { score += 1; tags.push("닮은 기운"); }
  else if ((ea + 1) % 5 === eb || (eb + 1) % 5 === ea) { score += 1.5; tags.push("서로 북돋는 사이"); }
  else { score -= 0.5; tags.push("서로 다잡아 주는 사이"); }
  if (SIX.some(([x, y]) => (x === a.y && y === b.y) || (x === b.y && y === a.y))) { score += 2; tags.push("띠 육합"); }
  else if (a.y !== b.y && TRINE.some((t) => t.includes(a.y) && t.includes(b.y))) { score += 2; tags.push("띠 삼합"); }
  else if ((a.y + 6) % 12 === b.y) { score -= 1; tags.push("띠 충 · 부딪히며 크는 사이"); }
  else if (a.y === b.y) { score += 0.5; tags.push("같은 띠"); }
  const ab = isNoble(a, b), ba = isNoble(b, a);
  if (ab) score += 3; if (ba) score += 3;
  if (ab && ba) tags.unshift("서로의 귀인");
  const line = score >= 5 ? "같이 있으면 일이 술술 풀리는 궁합" : score >= 3 ? "손발이 잘 맞는 궁합" : score >= 1 ? "편하게 잘 지내는 궁합" : score >= 0 ? "서로 배울 게 많은 궁합" : "다르기에 서로를 채워 주는 궁합";
  return { score, tags, line };
}

/**
 * 방 전체: members = [{ id, name, saju }] (saju 없는 사람은 빼고 셈해요)
 * → { people, missing, nobles: [{ from, to }](from 이 to 의 귀인), pairs: 점수 높은 순 [{ a, b, score, tags, line }], best }
 */
export function roomMatch(members) {
  const people = [], missing = [];
  for (const m of members || []) { const s = cleanSaju(m.saju); (s ? people : missing).push(s ? { id: m.id, name: m.name, s } : { id: m.id, name: m.name }); }
  const nobles = [], pairs = [];
  for (let i = 0; i < people.length; i++) for (let j = 0; j < people.length; j++) {
    if (i === j) continue;
    const A = people[i], B = people[j];
    if (isNoble(A.s, B.s)) nobles.push({ from: A, to: B });
    if (i < j) pairs.push({ a: A, b: B, ...pairMatch(A.s, B.s) });
  }
  pairs.sort((x, y) => y.score - x.score || x.a.name.localeCompare(y.a.name));
  return { people, missing, nobles, pairs, best: pairs[0] || null };
}

/** 귀인 한 줄 설명(천을귀인이 무엇인지) */
export const NOBLE_NOTE = "귀인(천을귀인)은 내 일간이 정하는 띠의 사람이에요. 막힐 때 길을 열어 주고, 힘들 때 손 내밀어 주는 사람이라고 해요.";
