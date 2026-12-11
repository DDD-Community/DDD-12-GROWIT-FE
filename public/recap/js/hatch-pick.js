// 알이 깨어날 때 나올 그로롱 가족(10) 고르기: 연말 결산 문답 답으로 점수를 매겨 가장 높은 캐릭터가 나와요.
//   · 2026-12-06 「잘 산 물건」 문항을 빼고 사주(생일) 문항을 넣었어요.
//   · 사주를 넣은 사람은 점수 대신 사주의 일간(태어난 날의 천간)으로 정해요(familyOfSaju). 가족 10 = 오행 5 × 음양 2 = 천간 10
//   · 문항마다 고른 갈래(첫 칩)가 캐릭터에 점수를 줘요(SCORE 표). ① 한 단어는 한 해 전체를 말해서 점수가 가장 커요(3+1).
//   · "직접 쓰기"로 답한 문항은 갈래가 없어서 점수를 주지 않아요.
//   · 동점이면 ① 한 단어가 가장 크게 밀어 준 캐릭터 → 그래도 같으면 답 글자로 만든 고정 값(같은 답이면 늘 같은 캐릭터).
//   · 점수가 모두 0(다 직접 쓰기)이면 답 글자 고정 값으로 10 중 하나.
// 노션 문서 "그로롱 가족 10 · 알에서 나올 캐릭터 고르기"에 같은 내용이 있어요. 표를 바꾸면 문서도 같이 고쳐 주세요.

export const CHAR = {
  chorong: "초롱", bulssi: "불씨", bangul: "방울", kkotbong: "꽃봉", pado: "파도",
  namu: "나무", chalheuk: "찰흙", morae: "모래", sujeong: "수정", gangcheol: "강철",
};
export const ORDER = Object.keys(CHAR);

// 문항 → 갈래 → [캐릭터, 점수]
export const SCORE = {
  word: { // ① 2026년을 한 단어로
    버팀: [["gangcheol", 3], ["chorong", 1]],
    설렘: [["pado", 3], ["bulssi", 1]],
    바쁨: [["bulssi", 3], ["morae", 1]],
    성장: [["kkotbong", 3], ["namu", 1]],
    쉼표: [["chorong", 3], ["bangul", 1]],
  },
  exp: { // ③ 올해 가장 좋았던 경험
    여행: [["pado", 2]],
    "공연·전시": [["sujeong", 1], ["pado", 1]],
    "운동·클래스": [["bulssi", 2]],
    "맛집·카페": [["chalheuk", 2]],
    "새로운 배움": [["bangul", 2]],
  },
  praise: { // ④ 2026년의 나에게 칭찬
    "끝까지 버텼어": [["gangcheol", 2]],
    "새로운 걸 도전했어": [["bulssi", 1], ["kkotbong", 1]],
    꾸준했어: [["namu", 2], ["morae", 1]],
    "잘 쉬었어": [["chorong", 2]],
    "사람들을 챙겼어": [["chalheuk", 1], ["chorong", 1]],
  },
  goal: { // ⑤ 2027년 목표
    "운동·건강": [["namu", 1], ["bulssi", 1]],
    여행: [["pado", 2]],
    "돈 모으기": [["morae", 2]],
    "공부·자격증": [["bangul", 2]],
    "이직·커리어": [["gangcheol", 1], ["morae", 1]],
  },
};

const strip = (s) => String(s || "").replace(/^[^\p{L}\p{N}]+/u, "").trim(); // "📚 새로운 배움" → "새로운 배움"
// 답 글자로 만드는 고정 값(FNV-1a)
function hash(str) { let x = 0x811c9dc5; for (const ch of str) { x ^= ch.codePointAt(0); x = Math.imul(x, 0x01000193) >>> 0; } return x; }

/** answers: [{ id, pick, deep, text, brand }] → { key, name, scores, reasons: [{ id, cat, points }] } */
export function pickFamily(answers = []) {
  const scores = Object.fromEntries(ORDER.map((k) => [k, 0]));
  const by = {}; // 캐릭터별로 점수를 준 답
  for (const a of answers) {
    const table = SCORE[a.id]; if (!table) continue;
    const cat = strip(a.pick), list = table[cat];
    if (!list) continue; // 직접 쓰기 · 모르는 갈래
    for (const [k, p] of list) { scores[k] += p; (by[k] = by[k] || []).push({ id: a.id, cat, points: p }); }
  }
  const seed = hash(answers.map((a) => [a.id, a.pick, a.deep, a.text, a.brand].join("|")).join("/"));
  const top = Math.max(...Object.values(scores));
  let tied = ORDER.filter((k) => scores[k] === top);
  if (tied.length > 1 && top > 0) { // ① 한 단어가 가장 크게 밀어 준 캐릭터 먼저
    const w = answers.find((a) => a.id === "word"), wl = w && SCORE.word[strip(w.pick)];
    const firstWord = wl && wl.map(([k]) => k).find((k) => tied.includes(k));
    if (firstWord) tied = [firstWord];
  }
  const key = tied[seed % tied.length];
  return { key, name: CHAR[key], scores, reasons: (by[key] || []).sort((x, y) => y.points - x.points) };
}

// 천간(갑~계) → 그로롱 가족. 오행과 음양이 같은 캐릭터예요
//   갑 양목 나무 · 을 음목 꽃봉 · 병 양화 불씨 · 정 음화 초롱 · 무 양토 모래 · 기 음토 찰흙 · 경 양금 강철 · 신 음금 수정 · 임 양수 파도 · 계 음수 방울
export const STEM_FAMILY = ["namu", "kkotbong", "bulssi", "chorong", "morae", "chalheuk", "gangcheol", "sujeong", "pado", "bangul"];
const STEM_KO = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
const STEM_EL = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"];

/** 사주(saju.js 결과) → 일간으로 고른 캐릭터. 사주가 없으면 null
 * @returns {{ key, name, scores: null, reasons: [{ id: "saju", cat, points: 0 }] } | null} */
export function familyOfSaju(s) {
  const i = s && s.day ? s.day.stem : -1;
  if (!(i >= 0 && i < 10)) return null;
  const key = STEM_FAMILY[i];
  return { key, name: CHAR[key], scores: null, reasons: [{ id: "saju", cat: `${STEM_KO[i]}${STEM_EL[i]}(${i % 2 ? "음" : "양"}${STEM_EL[i]}) 일간`, points: 0 }] };
}
