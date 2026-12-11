// 사주 궁합 「서로 어떻게 도울 수 있을까」: 두 사람의 사주(일간 오행 · 귀인 · 합/충)와 Recap(올해의 나 칭찬 · 경험 · 2027 목표 · 많이 들은 가수 · 올해의 단어)를 엮어 말해 줘요.
//   · A → B 한두 줄: 관계(귀인 · 오행) 한 줄 + 데이터(A의 강점 · 경험이 B의 목표에) 한 줄
//   · 같이: 같은 목표 갈래 · 같은 가수 · 같은 단어 · 천간합 · 충
//   · Recap이 공개되기 전(traits 없음)에는 사주만으로 말해요
import { STEM_EL, isNoble } from "./saju-match.js";

const EL = ["목", "화", "토", "금", "수"];
// 오행마다 그 사람이 가진 힘(돕는 쪽) · 받으면 좋은 것(받는 쪽)
const GIVE = { 목: "새로 시작하게 하는 힘", 화: "분위기를 띄우는 열정", 토: "든든하게 받쳐 주는 힘", 금: "딱 정리해 주는 결단력", 수: "깊이 생각하는 지혜" };
const GET = { 목: "새 도전", 화: "하고 싶은 일", 토: "꾸준함", 금: "마무리", 수: "생각" };

/** 받침 따라 조사: josa("준석", "이가") → "준석이", josa("광진", "은는") → "광진은" */
export function josa(word, pair) {
  const w = String(word || "").trim(), c = w.slice(-1).charCodeAt(0) - 0xac00;
  const has = c >= 0 && c < 11172 ? c % 28 !== 0 : /[0-9LMNRlmnr]$/.test(w);
  const [a, b] = pair === "이가" ? ["이", "가"] : pair === "은는" ? ["은", "는"] : pair === "을를" ? ["을", "를"] : pair === "과와" ? ["과", "와"] : ["이", ""];
  return w + (has ? a : b);
}
const q = (s) => `‘${s}’`;
const short = (s, n = 18) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };

/** A 가 B 를 돕는 법(최대 두 줄). A, B = { name, s: { d, y } }, tA/tB = 그 사람 Recap 특징(없으면 null) */
export function helpOne(A, B, tA, tB) {
  const out = [];
  const ea = STEM_EL[A.s.d], eb = STEM_EL[B.s.d], ia = EL.indexOf(ea), ib = EL.indexOf(eb);
  const goal = tB && tB.goal && (tB.goal.category || tB.goal.text) ? tB.goal : null;
  // 관계 한 줄
  if (isNoble(A.s, B.s)) out.push(goal ? `${josa(A.name, "은는")} ${B.name}의 귀인이에요. 2027 ${q(short(goal.category || goal.text, 10))} 목표가 막힐 때 길을 열어 줘요.` : `${josa(A.name, "은는")} ${B.name}의 귀인이에요. 막힐 때 먼저 손 내밀어 줘요.`);
  else if ((ia + 1) % 5 === ib) out.push(`${A.name}의 ${josa(GIVE[ea], "이가")} ${B.name}의 ${josa(GET[eb], "을를")} 북돋아 줘요.`);
  else if ((ia + 2) % 5 === ib) out.push(`${josa(B.name, "이가")} 흔들릴 때 ${A.name}의 ${josa(GIVE[ea], "이가")} 중심을 잡아 줘요.`);
  else if (ia === ib) out.push(`같은 ${ea} 기운이라 ${josa(A.name, "은는")} 말하지 않아도 ${B.name}의 마음을 알아줘요.`);
  else out.push(`${A.name}의 ${josa(GIVE[ea], "이가")} ${B.name}에게 없는 걸 채워 줘요.`);
  // 데이터 한 줄: 경험 → 목표 > 강점 → 목표 > 강점만
  if (tA && goal && tA.exp && goal.category && tA.exp === goal.category) out.push(`${josa(A.name, "이가")} 올해 해 본 ${q(tA.exp)} 경험이 ${B.name}의 목표 ${q(short(goal.text || goal.category))}에 바로 도움이 돼요.`);
  else if (tA && tA.praise && goal) out.push(`${A.name}의 ${q(tA.praise)} 힘을 ${B.name}의 2027 목표 ${q(short(goal.text || goal.category))}에 빌려줄 수 있어요.`);
  else if (tA && tA.praise) out.push(`${A.name}의 ${q(tA.praise)} 모습이 ${B.name}에게 좋은 자극이 돼요.`);
  return out;
}

/** 둘이 같이 하면 좋은 것(한 줄, 없으면 "") */
export function together(A, B, tA, tB) {
  const ga = tA && tA.goal && tA.goal.category, gb = tB && tB.goal && tB.goal.category;
  if (ga && gb && ga === gb) return `둘 다 2027 ${q(ga)} 목표예요. 같이 하면 오래 가요.`;
  const art = tA && tB && (tA.artists || []).find((x) => (tB.artists || []).includes(x));
  if (art) return `둘 다 ${josa(art, "을를")} 많이 들었어요. 힘들 땐 같이 들어요.`;
  if (tA && tB && tA.word && tA.word === tB.word) return `올해의 단어가 둘 다 ${q(tA.word)}${josa(tA.word, "이가").endsWith("이") ? "이에요" : "예요"}. 서로를 제일 잘 알아요.`;
  if (Math.abs(A.s.d - B.s.d) === 5) return "천간합이라 둘이 같이 하면 일이 술술 풀려요. 같이 하는 일을 하나 정해 보세요.";
  if ((A.s.y + 6) % 12 === B.s.y) return "생각이 달라 부딪힐 수 있지만, 그만큼 서로 놓친 걸 채워 줘요.";
  if (ga && gb) return `${A.name}의 ${q(ga)}, ${B.name}의 ${q(gb)} 목표를 서로 응원해 주세요.`;
  return "";
}

/** 한 쌍 전체 → { ab: [A→B], ba: [B→A], together } */
export function helpPair(A, B, traits = null) {
  const tA = traits && traits[A.id], tB = traits && traits[B.id];
  return { ab: helpOne(A, B, tA, tB), ba: helpOne(B, A, tB, tA), together: together(A, B, tA, tB) };
}
