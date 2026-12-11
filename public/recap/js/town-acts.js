// Recap 마을 집 안 행동: 밖(안녕 · 짠 · 춤 · 폭죽 · 하트)과 달라요.
//   · 이 집만의 행동: 집주인 Recap 소품으로 만들어져요. 소품이 있는 것만 보여요
//       주크박스 → 음악 틀기 · 트로피 → 트로피 들기 · 여행 가방 → 가방 열기 · 깃발 → 깃발 흔들기
//       수정 구슬 → 구슬 보기 · 달력 → 달력 넘기기 · 숫자 게시판 → 숫자 뽑기 · 올해의 단어 → 단어 외치기
//   · 어느 방에나 있는 행동: 소파 앉기 · 불 쬐기 · 집주인과 하이파이브(내 집에서는 없어요)
//   · 같은 방 친구들도 같은 장면을 봐요. 달력 · 숫자처럼 하나를 고르는 건 행동한 시각(actAt)으로 골라서 모두 같은 걸 봐요
// 서버(lib/town.js 의 TOWN_ACTS)와 화면(town.js)이 같이 써요.
export const ITEM_ACT = { music: "music", praise: "trophy", exp: "suitcase", goal: "flag", fortune: "fortune", months: "calendar", facts: "fact" };
export const COMMON_ACTS = ["sit", "fire", "greet"];
export const ROOM_ACTS = [...Object.values(ITEM_ACT), "word", ...COMMON_ACTS];
export const ACT_INFO = {
  music: { label: "음악 틀기", ico: "♪" }, trophy: { label: "트로피 들기", ico: "1st" }, suitcase: { label: "가방 열기", ico: "Go" },
  flag: { label: "깃발 흔들기", ico: "27" }, fortune: { label: "구슬 보기", ico: "◎" }, calendar: { label: "달력 넘기기", ico: "12" },
  fact: { label: "숫자 뽑기", ico: "#" }, word: { label: "단어 외치기", ico: "“”" },
  sit: { label: "소파 앉기", ico: "앉기" }, fire: { label: "불 쬐기", ico: "불" }, greet: { label: "하이파이브", ico: "Hi5" },
};

const cut = (s, n) => { const t = String(s == null ? "" : s).replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };
const pick = (arr, seed) => arr[Math.abs(Math.floor(Number(seed) || 0)) % arr.length];

/** 이 집에서 할 수 있는 행동 → { own: [이 집만의], common: [어느 방에나] }. own = 내 집인지 */
export function roomActs(hs, own = false) {
  const mine = [];
  if (hs && !hs.empty) {
    if (hs.song || (hs.artists && hs.artists.length)) mine.push("music");
    if (hs.praise) mine.push("trophy");
    if (hs.exp) mine.push("suitcase");
    if (hs.goal) mine.push("flag");
    if (hs.fortune) mine.push("fortune");
    if (hs.months && hs.months.length) mine.push("calendar");
    if (hs.facts && hs.facts.length) mine.push("fact");
    if (hs.word) mine.push("word");
  }
  return { own: mine, common: COMMON_ACTS.filter((a) => !(a === "greet" && own)) };
}

/**
 * 행동 하나가 보여 줄 말. seed = 행동한 시각(같은 방 친구들이 같은 걸 보게)
 * → { bubble: 머리 위 짧은 말, title, text: 아래 카드(행동한 사람만), host: 집주인이 하는 말 }
 */
export function actLine(act, hs, seed = 0) {
  const h = hs || {};
  switch (act) {
    case "music": { const song = h.song || (h.artists && h.artists[0]) || "신나는 노래"; return { bubble: `♪ ${cut(song, 16)}`, title: `${h.name}의 주크박스`, text: [h.song ? `영상에 깐 곡 · ${h.song}` : "", h.artists && h.artists.length ? `많이 들은 가수 · ${h.artists.join(", ")}` : ""].filter(Boolean).join("\n") || "올해 들은 노래" }; }
    case "trophy": return { bubble: `${cut(h.praise && h.praise.title, 12)}!`, title: `올해의 나 트로피 · ${h.praise && h.praise.title}`, text: (h.praise && h.praise.text) || "" };
    case "suitcase": return { bubble: `${cut(h.exp && h.exp.category, 10)} 추억`, title: `여행 가방 속 · ${h.exp && h.exp.category}`, text: (h.exp && h.exp.text) || "" };
    case "flag": return { bubble: `2027 ${cut(h.goal && h.goal.category, 8)} 가자!`, title: `2027 깃발 · ${h.goal && h.goal.category}`, text: (h.goal && h.goal.text) || "" };
    case "fortune": return { bubble: cut(h.fortune && h.fortune.title, 16), title: `수정 구슬 · ${h.fortune && h.fortune.title}`, text: [(h.fortune && h.fortune.text) || "", h.fortune && h.fortune.color ? `행운의 색 · ${h.fortune.color}` : ""].filter(Boolean).join("\n") };
    case "calendar": { const m = pick(h.months && h.months.length ? h.months : [{ month: 1, text: "" }], seed); return { bubble: `${m.month}월 · ${cut(m.text || "사진 한 장", 12)}`, title: `${h.name}의 ${m.month}월`, text: m.text || "사진 한 장" }; }
    case "fact": { const f = pick(h.facts && h.facts.length ? h.facts : ["2026"], seed); return { bubble: cut(f, 18), title: "숫자로 본 2026", text: f }; }
    case "word": return { bubble: `“${cut(h.word, 10)}”!`, title: "올해의 단어", text: `${h.name}의 올해의 단어는 “${h.word}”`, host: `“${cut(h.word, 10)}”!` };
    case "greet": { const lines = [h.yearLine && cut(h.yearLine, 22), h.word && `올해 단어는 “${cut(h.word, 8)}”!`, h.praise && `${cut(h.praise.title, 10)} 받았어!`, "놀러 와 줘서 고마워!"].filter(Boolean); const host = pick(lines, seed); return { bubble: "하이파이브!", title: `집주인 ${h.name}`, text: host, host }; }
    case "fire": return { bubble: "따뜻해~", title: "", text: "" };
    case "sit": return { bubble: "편하다~", title: "", text: "" };
    default: return { bubble: "!", title: "", text: "" };
  }
}

/** 행운의 색 이름 → 색 값(구슬 빛) */
export function luckyHex(name) {
  const s = String(name || "");
  const table = [["초록", 0x7ccf00], ["연두", 0xbbf451], ["빨", 0xff4d4f], ["파랑", 0x2b7fff], ["하늘", 0x7cc8ff], ["남색", 0x3b4ccf], ["노랑", 0xffd43b], ["금", 0xffc83d], ["주황", 0xfe9a00], ["보라", 0xa78bfa], ["분홍", 0xff6fa8], ["핑크", 0xff6fa8], ["흰", 0xffffff], ["하양", 0xffffff], ["은", 0xd4d4d8], ["검", 0x52525c], ["갈색", 0xa0663a]];
  const hit = table.find(([k]) => s.includes(k));
  return hit ? hit[1] : 0xd9b8ff;
}
