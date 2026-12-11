// 나의 Recap 스토리: 어떤 장(page)을 어떤 순서로, 무엇을 담아 보여 줄지 정해요(화면 없이 도는 순수 함수)
//   인스타 스토리처럼 탭해서 넘겨 봐요. 5개 질문 답은 문항마다 어울리는 그래픽 장으로 요약해요
//   intro → word(한 단어 · 말풍선) → quiz(가장 많이 들은 가수 맞히기) → music(가수 순위) → year(12달 달력)
//   → photos(사진 모음) → facts(숫자로 본 2026) → exp(티켓) → praise(상장) → goal(2027 다짐) → video(그로롱 재연 영상) → fortune(2027 운세) → outro
//   · fortune 은 생일(5개 질문 ⑤)을 넣었을 때 나와요. 영상 서버 AI 운세가 없으면 사주로 쓴 기본 운세(localFortune)를 써요
//   · 변천사 달력에는 장면마다 그로롱의 한마디(mascotLine)를, 음악 장에는 음악 한 줄(musicLine)을 붙여요

// 갈래마다 색 분위기(배경 그라데이션 두 색 + 강조색)
const MOOD = {
  버팀: ["#c9d3ff", "#e9e4ff", "#4b4fd6"], 설렘: ["#ffd3e6", "#fff0d6", "#e0457b"], 바쁨: ["#ffd9b8", "#ffeeb0", "#e2621b"],
  성장: ["#d6f7b8", "#c9f0e6", "#3f8f12"], 쉼표: ["#cdeffb", "#e4f7ee", "#1f8aa8"],
  여행: ["#c8e6ff", "#e3f6ff", "#1f6fd1"], "공연·전시": ["#e2d4ff", "#ffd8ef", "#7a3fd1"], "운동·클래스": ["#ffdcc2", "#fff1c9", "#e2621b"],
  "맛집·카페": ["#ffe7b5", "#ffd9c7", "#b5641b"], "새로운 배움": ["#cfe0ff", "#e5f9d8", "#2f5fd0"],
  "운동·건강": ["#ffdcc2", "#d6f7b8", "#e2621b"], "돈 모으기": ["#fff0b3", "#d6f7b8", "#8a6d00"], "공부·자격증": ["#cfe0ff", "#eee4ff", "#2f5fd0"], "이직·커리어": ["#dfe4ee", "#e9e4ff", "#3a3f8f"],
};
const DEFAULT_MOOD = ["#e9f9cf", "#e7e2ff", "#4a7d0c"];
export const moodOf = (pick) => MOOD[pick] || DEFAULT_MOOD;

// "업무도 많았고, 이직준비, 사이드프로젝트하느라 바빴어요" → ["업무", "이직준비", "사이드프로젝트"]
export function keywords(text, max = 5) {
  const out = [];
  for (let part of String(text || "").split(/[,·、/]|그리고|\s+및\s+/)) {
    part = part.trim().replace(/(하느라|하면서|해서|하고|이랑|랑)?\s*(바빴어요|했어요|였어요|이었어요|많았고|많았어요|있었어요|했고|였고)$/u, "").replace(/(도|은|는|이|가|을|를)$/u, "").trim();
    if (part && part.length <= 14 && !out.includes(part)) out.push(part);
    if (out.length >= max) break;
  }
  return out;
}

const shuffleBy = (list, seed) => list.map((x, i) => [((i + 1) * 9301 + seed * 49297) % 233280, x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);

/**
 * @param {object} o
 * @param {string} o.name 별명
 * @param {object} o.qa qnaParts() 결과
 * @param {Array} o.photos 작은 사진 [{ src, taken, gps }]
 * @param {Array} o.months 사진마다 찍은 달(1~12|null)
 * @param {Array} o.notes 사진마다 쓴 한 줄
 * @param {Array} o.answers 영상에 보낸 답 [{label, value}] (지금은 쓰지 않아요. 달력은 사진에서만 만들어요)
 * @param {object} o.link 리캡 링크 { total, artists:[{name,n,rep}], tracks }
 * @param {object} o.bgm 고른 BGM { title, artist }
 * @param {object} o.result 영상 서버 결과 { yearLine, outro, scenes }
 * @param {boolean} o.video 완성 영상이 있나요
 * @param {number[]} o.chapters 영상 안 장면 시작 시각(초, 영상 서버 chapters). 있으면 탭 한 번에 다음 장면으로 정확히 넘겨요
 * @param {object} o.saju 내 사주(saju.js) — 운세 장에 띠 · 여덟 글자를 보여 줘요
 */
export function buildStory({ name = "나", qa = {}, photos = [], months = [], notes = [], answers = [], link = null, bgm = null, result = null, video = false, chapters = null, saju = null, seed = 7 } = {}) {
  const pages = [];
  pages.push({ type: "intro", name });

  if (qa.word) pages.push({ type: "word", pick: qa.word.pick || qa.word.detail, detail: qa.word.pick ? qa.word.detail : "", keywords: keywords(qa.word.detail), mood: moodOf(qa.word.pick) });

  const artists = (link && Array.isArray(link.artists) ? link.artists : []).filter((a) => a && a.name);
  if (artists.length >= 3) {
    const options = shuffleBy(artists.slice(0, 4), seed).map((a) => a.name);
    pages.push({ type: "quiz", q: "올해 내가 가장 많이 들은 가수는?", options, answer: artists[0].name, rep: artists[0].rep || null, n: artists[0].n | 0 });
  }
  if (artists.length) pages.push({ type: "music", total: (link && link.total) | 0, artists: artists.slice(0, 5).map((a) => ({ name: a.name, n: a.n | 0 })), bgm: bgm && bgm.title ? bgm : (artists[0].rep || null),
    line: (result && result.musicLine) || "" }); // 영상 서버 AI가 쓴 음악 한 줄

  if (photos.length) {
    const rows = yearRows({ photos, months, notes, result });
    if (rows.length) pages.push({ type: "year", rows });
    pages.push({ type: "photos", photos: photos.slice(0, 10).map((p, i) => ({ src: p.src, month: months[i] || null })) });
  }
  // 숫자로 본 2026: 영상 서버가 코드로 센 사실(사진 수 · 달 · 장소 · 곡 수 …)로 그로롱이 쓴 관찰
  const obs = (result && Array.isArray(result.observations) ? result.observations : []).filter((x) => typeof x === "string" && x.trim()).slice(0, 5);
  if (obs.length) pages.push({ type: "facts", items: obs });

  if (qa.exp) pages.push({ type: "exp", category: qa.exp.pick, emoji: qa.exp.emoji, text: qa.exp.detail || qa.exp.line, mood: moodOf(qa.exp.pick) });
  if (qa.praise) pages.push({ type: "praise", title: qa.praise.pick || "올해의 나", text: qa.praise.detail || qa.praise.line, name });
  if (qa.goal) pages.push({ type: "goal", category: qa.goal.pick, emoji: qa.goal.emoji, text: qa.goal.detail || qa.goal.line, mood: moodOf(qa.goal.pick) });

  if (video) pages.push({ type: "video", ...(Array.isArray(chapters) && chapters.length > 1 ? { chapters } : {}) });
  const fo = (result && result.fortune) || localFortune(saju); // AI 운세가 없으면(사주 없이 만든 영상 · 영상 서버가 운세를 못 썼을 때) 사주로 기본 운세를 써요
  if (fo && fo.title && fo.text) pages.push({ type: "fortune", title: fo.title, text: fo.text, luckyMonth: fo.luckyMonth || null, luckyColor: fo.luckyColor || "", tip: fo.tip || "",
    born: saju ? `${saju.year.ko}년생 ${saju.animal}띠` : "", pillars: saju ? [saju.year, saju.month, saju.day, saju.hour].filter(Boolean).map((x) => x.hanja).join(" ") : "" });
  pages.push({ type: "outro", name, ...yearTitle({ name, qa, photos, months, link, result }), yearLine: (result && result.yearLine) || "", outro: (result && result.outro) || "" });
  return pages;
}

// ---------- 2027 운세(기본): 영상 서버 AI 운세가 없을 때 ----------
// 2027년은 정미년(丁未) — 불(丁)과 흙(未)의 해예요. 내 일간(태어난 날의 오행)이 불 · 흙과 만나는 관계로 한 해를 풀어요(재미로 보는 운세)
const LOCAL_FORTUNE = {
  목: { title: "재능이 결실로 이어지는 해", text: "나무가 불을 키우듯, 올해 쌓은 아이디어와 재능을 마음껏 보여 줄수록 기회가 커져요. 흙의 기운은 나무에게 재물이라, 꾸준히 한 일이 눈에 보이는 성과로 돌아오기 좋아요.", luckyMonth: 5, luckyColor: "초록", tip: "말이 앞서지 않게, 시작한 일은 끝까지 마무리해요" },
  화: { title: "내 사람들과 함께 빛나는 해", text: "같은 불의 해라 자신감과 추진력이 커져요. 혼자보다 함께할 때 일이 술술 풀리고, 흙의 기운 덕에 내가 만든 것들이 단단하게 자리를 잡아요.", luckyMonth: 3, luckyColor: "빨강", tip: "의욕이 넘칠 땐 쉬는 날도 꼭 챙겨요" },
  토: { title: "든든한 응원 속에 단단해지는 해", text: "불이 흙을 데워 주듯 주변의 도움과 배움이 나를 받쳐 줘요. 새로 배우는 것, 자격증 · 공부처럼 오래 쌓는 일에 특히 힘이 붙는 한 해예요.", luckyMonth: 9, luckyColor: "노랑", tip: "고집보다 귀를 열면 운이 두 배로 와요" },
  금: { title: "책임만큼 인정받는 해", text: "불의 기운이 쇠를 단련해요. 맡는 일이 늘고 조금 바빠지지만, 흙의 기운이 뒤를 받쳐 줘서 해낸 만큼 확실히 인정받아요. 성장하는 느낌이 가장 큰 해예요.", luckyMonth: 10, luckyColor: "하양", tip: "모든 걸 혼자 떠안지 말고 나눠 맡아요" },
  수: { title: "기회와 결단이 함께 오는 해", text: "물에게 불은 재물, 흙은 책임이에요. 반가운 기회가 여러 번 찾아오고, 고르는 만큼 내 것이 돼요. 마음이 가는 한 가지에 힘을 모으면 크게 남는 한 해예요.", luckyMonth: 11, luckyColor: "파랑", tip: "결정은 빠르게, 돈 쓰는 건 한 번 더 생각해요" },
};
export function localFortune(saju) {
  const el = saju && saju.dayMaster && saju.dayMaster.element;
  return LOCAL_FORTUNE[el] || null;
}

// ---------- 마무리 장: 모든 데이터를 합친 "올해의 나" 한 줄 ----------
// 한 단어(word) + 칭찬(praise)으로 꾸밈말, 가장 좋았던 경험(exp)으로 "나는 어떤 사람"을 정하고,
// 음악 · 사진 · 재연 장면 · 2027 목표는 숫자 한 줄씩(facts)으로 받쳐 줘요. 예) "바빠도 끝까지 버틴 배움 수집가"
const LEAD = { 버팀: "힘들어도", 설렘: "설레는 마음으로", 바쁨: "바빠도", 성장: "한 뼘씩 자라며", 쉼표: "쉼표를 찍어 가며" };
const DID = { "끝까지 버텼어": "끝까지 버틴", "새로운 걸 도전했어": "새로운 걸 도전한", 꾸준했어: "꾸준히 해낸", "잘 쉬었어": "잘 쉬어 갈 줄 안", "사람들을 챙겼어": "사람들을 챙긴" };
const WHO = { 여행: "길 위의 여행자", "공연·전시": "현장 수집가", "운동·클래스": "땀 흘린 도전자", "맛집·카페": "맛집 탐험가", "새로운 배움": "배움 수집가" };
const WHO_GOAL = { "운동·건강": "건강 챙기는 도전자", 여행: "떠날 준비된 여행자", "돈 모으기": "차곡차곡 모으는 사람", "공부·자격증": "배움 수집가", "이직·커리어": "커리어 개척자" };
const WORD_ONLY = { 버팀: "끝까지 버틴", 설렘: "설렘 가득한", 바쁨: "누구보다 바빴던", 성장: "쑥 자란", 쉼표: "잘 쉬어 간" };
const hasBatchim = (w) => { const c = String(w).trim().slice(-1).charCodeAt(0); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };

export function yearTitle({ name = "나", qa = {}, photos = [], months = [], link = null, result = null } = {}) {
  const word = qa.word && qa.word.pick, praise = qa.praise && qa.praise.pick;
  const did = DID[praise] || "";
  const lead = did ? LEAD[word] || "" : WORD_ONLY[word] || ""; // 칭찬이 없으면 한 단어만으로 꾸며요
  const who = (qa.exp && WHO[qa.exp.pick]) || (qa.goal && WHO_GOAL[qa.goal.pick]) || "2026의 주인공";
  const title = [lead, did, who].filter(Boolean).join(" ");

  const facts = [];
  const top = link && Array.isArray(link.artists) && link.artists.find((a) => a && a.name);
  if (top) facts.push({ icon: "🎧", text: `${link.total ? `${link.total}곡 · ` : ""}최애 가수 ${top.name}` });
  const shown = new Set(months.filter((m) => m >= 1 && m <= 12));
  if (photos.length) facts.push({ icon: "📸", text: `사진 ${photos.length}장${shown.size ? ` · ${shown.size}개의 달` : ""}` });
  const scenes = result && Array.isArray(result.scenes) ? result.scenes.length : 0;
  if (scenes) facts.push({ icon: "🎬", text: `그로롱 재연 장면 ${scenes}개` });
  if (qa.goal && (qa.goal.detail || qa.goal.pick)) facts.push({ icon: "🎯", text: `2027 목표 · ${qa.goal.detail || qa.goal.pick}` });
  return { kicker: `2026년의 ${name}${hasBatchim(name) ? "은" : "는"}`, title, facts };
}

// ---------- 12달 달력: 사진에서 뽑은 것만 ----------
// 영상 서버가 사진을 하나씩 보고 만든 장면(result.scenes: 달 · 한 줄 · 한 일)을 달마다 모아요.
// 찍은 날이 없는 사진도 서버가 계절로 달을 짐작해 줘서 빠지지 않아요. 5개 질문 답은 달과 상관없어서 넣지 않아요(각자 장이 따로 있어요).
// 장면엔 사진 번호가 없어서, 그 사진에 내가 쓴 한 줄(notes)과 글자가 가장 많이 겹치는 사진을 찾아 썸네일로 붙여요.
const pairs = (t) => { const s = String(t || "").replace(/\s+/g, ""); const out = new Set(); for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2)); return out; };
const overlap = (a, b) => { const A = pairs(a), B = pairs(b); if (!A.size || !B.size) return 0; let n = 0; for (const x of A) if (B.has(x)) n++; return (2 * n) / (A.size + B.size); };

export function yearRows({ photos = [], months = [], notes = [], result = null } = {}) {
  const scenes = (result && Array.isArray(result.scenes) ? result.scenes : []).filter((s) => s && s.month >= 1 && s.month <= 12);
  const items = []; // { month, text, short, src }
  if (scenes.length) {
    const used = new Set();
    for (const s of scenes) {
      let best = -1, score = 0;
      photos.forEach((p, i) => {
        if (used.has(i) || !p || !p.src) return;
        const v = overlap(notes[i], `${s.line || ""} ${s.action || ""}`) + (months[i] === s.month ? 0.15 : 0);
        if (v > score) { score = v; best = i; }
      });
      if (best >= 0 && score >= 0.15) used.add(best); else best = -1;
      items.push({ month: s.month, text: s.line || s.action || "", short: s.action || s.line || "", src: best >= 0 ? photos[best].src : null, say: s.mascotLine || "" });
    }
  } else {
    photos.forEach((p, i) => { if (months[i] >= 1 && months[i] <= 12) items.push({ month: months[i], text: notes[i] || "", short: notes[i] || "", src: p.src, say: "" }); });
  }
  const rows = [];
  for (let m = 1; m <= 12; m++) {
    const here = items.filter((x) => x.month === m);
    if (!here.length) continue;
    rows.push({ month: m, kind: "photo", srcs: here.map((x) => x.src).filter(Boolean).slice(0, 3), count: here.length,
      text: here.length === 1 ? here[0].text : here.map((x) => x.short).filter(Boolean).join(" · "),
      say: (here.find((x) => x.say) || {}).say || "" }); // 그 달 장면에서 그로롱이 한 말(영상 말풍선과 같은 글)
  }
  return rows;
}

// ---------- 방 친구들에게 올리는 스토리 ----------
// 사진은 내 폰을 떠나지 않아요: 사진 모음 장은 빼고, 변천사 달력은 사진 없이 글만 남겨요.
// 생일도 올리지 않아요: 운세 장에서 「OO년생 O띠」 · 여덟 글자를 지워요(운세 글은 남겨요)
export const SHARE_TYPES = ["intro", "word", "quiz", "music", "year", "facts", "exp", "praise", "goal", "video", "fortune", "outro"];
export function shareStory(pages) {
  return (pages || []).filter((p) => p && SHARE_TYPES.includes(p.type)).map((p) => {
    if (p.type === "year") return { ...p, rows: (p.rows || []).map((r) => ({ ...r, srcs: [] })) };
    if (p.type === "fortune") { const { born, pillars, ...rest } = p; return rest; }
    return p;
  }).filter((p) => p.type !== "year" || p.rows.length);
}
