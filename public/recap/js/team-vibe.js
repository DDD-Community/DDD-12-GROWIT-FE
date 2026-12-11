// 회고 방 분위기: 방 사람들의 연말 결산 문답(갈래만)과 사주 오행을 모아 방 하나의 무드 · 소품으로 섞어요.
// 내 공간(홈)이 내 답으로 방 색과 소품이 바뀌는 것처럼, 회고 방은 모두의 답으로 바뀌어요.
// 서버에는 고른 갈래 글자와 불러온 데이터 종류 이름만 올라가요(직접 쓴 글 · 생일 · 브랜드 · 데이터 내용은 내 폰에만 있어요).

// 서버(api/room.js)와 같은 목록: 이 안에 있는 갈래만 받아요
export const VIBE_KEYS = {
  mood: ["버팀", "설렘", "바쁨", "성장", "쉼표"],
  exp: ["여행", "공연·전시", "운동·클래스", "맛집·카페", "새로운 배움"],
  praise: ["끝까지 버텼어", "새로운 걸 도전했어", "꾸준했어", "잘 쉬었어", "사람들을 챙겼어"],
  goal: ["운동·건강", "여행", "돈 모으기", "공부·자격증", "이직·커리어"],
  elem: ["목", "화", "토", "금", "수"],
};
// 불러온 데이터 종류(mydata.js SOURCES 의 key): 내용은 올리지 않고 「불러왔는지」만. 마을 집 안에 홈 내 방처럼 소품을 놓아요
export const HAS_KEYS = ["photo", "music", "kakao", "calendar", "health", "ai", "watch"];
export const ELEM_LABEL = { 목: "🌳 나무", 화: "🔥 불", 토: "🪨 흙", 금: "🔔 쇠", 수: "💧 물" };

/** 알맞은 갈래만 남긴 분위기 { mood, exp, praise, goal, elem }. 하나도 없으면 null */
export function cleanVibe(v) {
  if (!v || typeof v !== "object") return null;
  const out = {};
  for (const [k, list] of Object.entries(VIBE_KEYS)) if (list.includes(v[k])) out[k] = v[k];
  if (Array.isArray(v.has)) { const has = HAS_KEYS.filter((k) => v.has.includes(k)); if (has.length) out.has = has; } // 불러온 데이터 종류(내용 없이 이름만): 마을 집 안 소품
  return Object.keys(out).length ? out : null;
}

// 많이 고른 순(같으면 먼저 들어온 사람 것 먼저)
function rank(vals) {
  const n = new Map();
  vals.forEach((x) => { if (x) n.set(x, (n.get(x) || 0) + 1); });
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([k, c]) => ({ k, c }));
}

/** 방 사람들(들어온 순) → 방 분위기.
 *  moods: 많이 고른 한 단어 순(첫째는 왼쪽 벽 · 커튼 · 러그, 둘째는 오른쪽 벽 색) · decor: 갈래마다 가장 많이 고른 것(소품)
 *  elems: 방 사람들의 오행(있는 것마다 소품 하나) · who: 누가 무엇을 채웠는지(방 분위기 시트) */
export function teamVibe(members) {
  const list = (members || []).map((m) => ({ name: m.name, vibe: cleanVibe(m.vibe) }));
  const vibes = list.map((m) => m.vibe).filter(Boolean);
  const top = (k) => (rank(vibes.map((v) => v[k]))[0] || {}).k || "";
  const moods = rank(vibes.map((v) => v.mood));
  return {
    count: vibes.length,
    moods,
    decor: vibes.length ? { mood: top("mood"), exp: top("exp"), praise: top("praise"), goal: top("goal") } : null,
    mood2: (moods[1] || moods[0] || {}).k || "",
    elems: rank(vibes.map((v) => v.elem)),
    who: list,
  };
}

/** 방 분위기 한 줄: "설렘 2 · 성장 1 무드 · 🌳 나무 · 🔥 불 기운". 아무도 안 채웠으면 "" */
export function vibeLine(tv) {
  if (!tv || !tv.count) return "";
  const m = tv.moods.map((x) => `${x.k}${x.c > 1 ? ` ${x.c}` : ""}`).join(" · ");
  const e = tv.elems.map((x) => ELEM_LABEL[x.k]).join(" · ");
  return [m ? `${m} 무드` : "", e ? `${e} 기운` : ""].filter(Boolean).join(" · ");
}
