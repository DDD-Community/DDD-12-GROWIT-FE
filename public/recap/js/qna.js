// 알 깨우기 연말 결산 문답(/?qna=1). SNS 연말 결산 문답(백문백답)의 다섯 파트에서 한 문항씩 골라 5문항으로 만들었어요.
//   ① 한 해 총괄 → ② 취향과 기억(좋았던 경험) → ③ 나의 내면 → ④ 안녕 2026 → ⑤ 미리 보는 2027(사주로 보는 내년 운세)
//   · ⑤는 고르는 대신 생일을 받아요(form: "saju"). 생일은 이 기기에만 남고, 영상 서버(AI 운세)엔 사주 여덟 글자만 보내요(saju.js)
//   · 문항마다 두 번 눌러요: 큰 갈래(칩) 하나 → 그 갈래에 맞춰 한 번 더 깊게 묻는 질문에 구체적인 답(문장 버튼) 하나.
//     구체적인 답은 음악 리캡 AI 대화의 추천 답변처럼 세로로 쌓인 알약 버튼이에요(형식만 참고). 고르면 바로 다음 문항으로 가요.
//   · 맞는 답이 없으면 "직접 쓰기"로 써요(그때만 아래 버튼이 나와요).
//   · 답할 때마다 알에 금이 하나씩 가고, 다섯 번째 답에서 그로롱이 깨어나요. 그다음 그로롱 AI와 데이터 더 불러오기로 이어져요.
//   · 답은 이 기기에만 남겨요(growit-room-qna-v1). 데이터 폴더(0/7) 개수에는 들어가지 않아요.
import { shrinkPhoto } from "./photo.js";
import { brandLogo } from "./brands.js";
import { pickFamily, familyOfSaju } from "./hatch-pick.js";
import { BUDDIES } from "./pixel.js";
import { saju, sajuLine, birthLabel, MIN_YEAR, MAX_YEAR } from "./saju.js";
import { h, icon, sheet } from "./dom.js";

const KEY = "growit-room-qna-v1";
const OTHER = "✏️ 직접 쓰기";
const strip = (s) => String(s || "").replace(/^\p{Extended_Pictographic}️?\s*/u, "");

// deep: 고른 갈래마다 한 번 더 묻는 질문(q)과 구체적인 답(opts)
export const QNA = [
  { id: "word", part: "한 해 총괄", q: ["2026년을 한 단어로", "정의한다면?"],
    opts: ["버팀", "설렘", "바쁨", "성장", "쉼표"], other: true,
    react: (p) => `‘${p}’의 한 해였구나!`,
    deep: {
      버팀: { q: "왜 ‘버팀’이었어요?", opts: ["일이 정말 많았어요", "마음이 힘든 시기가 있었어요", "몸이 자주 아팠어요", "돈 때문에 버틴 한 해였어요"] },
      설렘: { q: "뭐가 그렇게 설렜어요?", opts: ["새로운 사람을 만났어요", "처음 가 본 곳이 많았어요", "새로운 일을 시작했어요", "푹 빠진 게 생겼어요"] },
      바쁨: { q: "뭐 때문에 바빴어요?", opts: ["회사·학교 일이 몰렸어요", "이사·이직 같은 큰일이 있었어요", "약속이 정말 많았어요", "하고 싶은 게 많아서 스스로 바빴어요"] },
      성장: { q: "어디서 제일 컸어요?", opts: ["일에서 인정받았어요", "새 기술·자격증을 얻었어요", "생각이 한층 깊어졌어요", "몸이 건강해졌어요"] },
      쉼표: { q: "어떻게 쉬어 갔어요?", opts: ["일을 잠시 쉬었어요", "나를 돌보는 데 집중했어요", "여유롭게 여행했어요", "무리하지 않기로 했어요"] },
    } },
  { id: "exp", part: "취향과 기억", tag: "올해의 경험", q: ["올해 가장 좋았던", "경험은?"],
    opts: ["✈️ 여행", "🎤 공연·전시", "🏃 운동·클래스", "🍽️ 맛집·카페", "📚 새로운 배움"],
    react: () => "좋았겠다! 어떤 거였어요?",
    deep: {
      여행: { q: "어디로 갔어요?", opts: ["일본 (도쿄·오사카·후쿠오카)", "동남아 휴양지 (다낭·발리·방콕)", "유럽", "제주도", "부산·강릉 같은 국내 바다"] },
      "공연·전시": { q: "어떤 거였어요?", opts: ["좋아하는 가수 콘서트", "음악 페스티벌", "뮤지컬·연극", "스포츠 경기 직관", "전시회"] },
      "운동·클래스": { q: "어떤 거였어요?", opts: ["러닝 크루·마라톤 대회", "헬스·PT", "필라테스·요가", "클라이밍", "원데이 클래스"] },
      "맛집·카페": { q: "어떤 곳이었어요?", opts: ["웨이팅해서 간 맛집", "동네 단골 카페", "오마카세·파인다이닝", "여행지에서 먹은 현지 음식"] },
      "새로운 배움": { q: "뭘 배웠어요?", opts: ["외국어", "코딩·디자인 같은 새 기술", "악기", "요리", "자격증 공부"] },
    } },
  { id: "praise", part: "나의 내면", q: ["2026년의 나에게 가장", "칭찬해 주고 싶은 것은?"],
    opts: ["끝까지 버텼어", "새로운 걸 도전했어", "꾸준했어", "잘 쉬었어", "사람들을 챙겼어"], other: true,
    react: () => "맞아요, 정말 잘했어요 👏",
    deep: {
      "끝까지 버텼어": { q: "언제 제일 그랬어요?", opts: ["힘든 프로젝트를 끝까지 해냈을 때", "마음이 무너져도 하루하루 해냈을 때", "포기하고 싶던 걸 마무리했을 때"] },
      "새로운 걸 도전했어": { q: "어떤 도전이었어요?", opts: ["처음 해 본 운동", "이직·창업 도전", "혼자 떠난 여행", "배우고 싶던 걸 시작한 것"] },
      꾸준했어: { q: "뭘 꾸준히 했어요?", opts: ["거의 매일 운동한 것", "꾸준히 공부한 것", "돈을 차곡차곡 모은 것", "일기·기록을 남긴 것"] },
      "잘 쉬었어": { q: "어떻게 잘 쉬었어요?", opts: ["휴가를 제대로 썼어요", "잠을 잘 챙겼어요", "혼자만의 시간을 가졌어요", "좋아하는 걸 실컷 했어요"] },
      "사람들을 챙겼어": { q: "누구를 챙겼어요?", opts: ["가족에게 자주 연락했어요", "친구 생일·기념일을 챙겼어요", "힘든 동료를 도와줬어요", "오랜 친구와 다시 연락했어요"] },
    } },
  { id: "goal", part: "안녕 2026", q: ["2027년에 꼭 이루고 싶은", "목표 하나는?"],
    opts: ["🏃 운동·건강", "✈️ 여행", "💰 돈 모으기", "📚 공부·자격증", "💼 이직·커리어"],
    react: () => "좋아요! 구체적으로는요?",
    deep: {
      "운동·건강": { q: "구체적으로는요?", opts: ["하프 마라톤 완주", "주 3회 운동하기", "목표 몸무게 달성", "술·담배 줄이기"] },
      여행: { q: "어떤 여행이요?", opts: ["처음 가 보는 나라", "혼자 떠나는 여행", "가족과 함께하는 여행", "한 달 살기"] },
      "돈 모으기": { q: "어떻게 모을 거예요?", opts: ["비상금 1,000만 원 만들기", "투자 공부 시작하기", "내 집 마련 준비", "무지출 챌린지"] },
      "공부·자격증": { q: "무엇을 공부할 거예요?", opts: ["외국어 하나 제대로", "자격증 따기", "책 24권 읽기", "새 기술 배우기"] },
      "이직·커리어": { q: "어떤 목표예요?", opts: ["원하는 곳으로 이직", "연봉 올리기", "사이드 프로젝트 출시", "승진하기"] },
    } },
  // 갈래 대신 양력·음력을 고르고, 생일(필수)과 태어난 시간(선택)을 받아요. AI가 사주로 2027 운세를 써서 Recap 마지막에 보여 줘요
  // optional: 예전에 「잘 산 물건」까지 답해 문답을 마친 사람은 이 문항이 비어 있어요. 그래서 Recap 만들기 조건에선 빼요(qnaDone)
  { id: "saju", part: "미리 보는 2027", tag: "2027 운세", q: ["2027년 운세를 봐 줄게요.", "언제 태어났어요?"], form: "saju", optional: true,
    opts: ["☀️ 양력", "🌙 음력"],
    hint: "생일은 이 폰에만 남아요. 운세를 쓸 땐 사주 여덟 글자만 보내요.",
    react: (p) => (p === "음력" ? "음력 생일이구나! 날짜를 알려 줘요" : "좋아요! 날짜를 알려 줘요") },
];

// "직접 쓰기" 입력칸 예시 문장: 고른 갈래에 맞춰 자세히 쓸 수 있게(_는 첫 칩에서 직접 쓰기를 골랐을 때)
const EG = {
  word: { 버팀: "예: 마감이 몰려 주말에도 일했어요", 설렘: "예: 클라이밍에 푹 빠졌어요", 바쁨: "예: 이직 준비랑 사이드 프로젝트", 성장: "예: 처음으로 팀 리드를 맡았어요", 쉼표: "예: 3개월 쉬며 하고 싶던 걸 했어요", _: "예: 도전, 처음 해 본 일이 많았어요" },
  exp: { 여행: "예: 친구들과 간 삿포로 눈 축제", "공연·전시": "예: 처음 가 본 단독 콘서트", "운동·클래스": "예: 첫 10km 마라톤 완주", "맛집·카페": "예: 1시간 웨이팅한 성수 베이글집", "새로운 배움": "예: 퇴근 후 배운 재즈 피아노" },
  praise: { "끝까지 버텼어": "예: 야근해도 프로젝트를 끝냈어", "새로운 걸 도전했어": "예: 혼자 해외여행을 다녀왔어", 꾸준했어: "예: 1년 내내 주 3회 러닝했어", "잘 쉬었어": "예: 주말엔 폰 끄고 푹 쉬었어", "사람들을 챙겼어": "예: 부모님께 매주 전화했어", _: "예: 도움을 청할 줄 알게 됐어" },
  goal: { "운동·건강": "예: 봄에 하프 마라톤 완주하기", 여행: "예: 혼자 2주 포르투갈 여행", "돈 모으기": "예: 매달 50만 원씩 모으기", "공부·자격증": "예: 토익 900점 넘기기", "이직·커리어": "예: 사이드 프로젝트 정식 출시" },
};
// 결산 요약에 보일 이름
export const LABEL = { word: "올해의 한 단어", buy: "잘 산 물건", exp: "좋았던 경험", praise: "나에게 칭찬", goal: "2027 목표", saju: "2027 운세" };
const DEEP_REACT = {
  word: "그랬구나, 정말 고생 많았어요",
  buy: (d) => `${d}, 진짜 잘 샀네요!`,
  exp: (d) => `${d.replace(/\s*\(.*\)$/, "")}! 나도 해 보고 싶어요`,
  praise: "그건 정말 칭찬받을 일이에요 👏",
  goal: "2027년엔 꼭 이뤄질 거예요!",
};

export function qnaState() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return { answers: Array.isArray(v.answers) ? v.answers : [], doneAt: v.doneAt || 0, born: v.born || "" }; } // born: 알에서 나온 그로롱 가족 key
  catch { return { answers: [], doneAt: 0, born: "" }; }
}
function saveState(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 못 남겨도 계속해요 */ } }
// 지금 보기로 다시 보여 줄 수 있는 답인지(문항이 바뀌어 보기에 없는 예전 답 · 예전 장소 문항 답은 세지 않아요)
function isValid(qa, a) {
  if (!qa || !a || a.id !== qa.id) return false;
  if (qa.form === "saju") return qa.opts.includes(a.pick) && !!saju(birthOf(a));
  if (a.pick === OTHER) return !!a.text;
  if (!qa.opts.includes(a.pick)) return false;
  if (qa.deepInput) return !!a.text || !!a.shot; // 물건 문항은 상품 이름이나 캡처 중 하나만 있어도 돼요
  if (a.deep === OTHER) return !!a.text;
  return (qa.deep[strip(a.pick)]?.opts || []).includes(a.deep);
}
// 사주 답 → saju.js 입력
const birthOf = (a) => ({ calendar: strip(a.pick) === "음력" ? "lunar" : "solar", date: a.birth || "", leap: !!a.leap, time: a.time || "" });
// 알에서 나올 캐릭터: 사주를 넣었으면 일간(오행·음양)으로, 아니면 네 문항 점수로(hatch-pick.js)
const pickBorn = () => familyOfSaju(mySaju()) || pickFamily(validAnswers());
/** 내 사주(문항 ⑤에 답했을 때만). 없으면 null */
export function mySaju() {
  const qa = QNA.find((q) => q.id === "saju"), a = qnaState().answers.find((x) => x.id === "saju");
  return isValid(qa, a) ? saju(birthOf(a)) : null;
}
/** 영상 서버로 보낼 사주 한 줄(생일 없이 여덟 글자만). 없으면 "" */
export const mySajuLine = () => sajuLine(mySaju());
const validAnswers = () => qnaState().answers.filter((a) => isValid(QNA.find((q) => q.id === a.id), a));
export const qnaProgress = () => Math.min(validAnswers().length, QNA.length);
/** Recap 을 만들 만큼 답했나요: 꼭 필요한 문항(optional 이 아닌 것)을 다 답했으면 참이에요 */
export const qnaDone = () => { const ids = new Set(validAnswers().map((a) => a.id)); return QNA.every((q) => q.optional || ids.has(q.id)); };

/** 문답 답으로 내 방 꾸미기(그림은 stage.js drawDecor). 답이 하나도 없으면 null
 *  mood: ① 한 단어 갈래(방 색 · 분위기) · buy: ② 잘 산 물건(갈래 · 브랜드) · exp: ③ 경험 갈래 · praise: ④ 칭찬 갈래 · goal: ⑤ 목표 갈래 */
export function roomDecor() {
  const v = Object.fromEntries(validAnswers().map((a) => [a.id, a]));
  if (!Object.keys(v).length) return null;
  const cat = (a) => (a && a.pick !== OTHER ? strip(a.pick) : "");
  return { mood: cat(v.word), buy: v.buy ? { cat: cat(v.buy), brand: v.buy.brand || "", name: v.buy.text || "" } : null, exp: cat(v.exp), praise: cat(v.praise), goal: cat(v.goal) };
}
/** 회고 방에 올릴 내 분위기: 문답 갈래 + 사주 오행(일간). 직접 쓴 글 · 생일은 빼요. 아무것도 없으면 null */
export function myVibe() {
  const d = roomDecor() || {}, s = mySaju();
  const v = { mood: d.mood || "", exp: d.exp || "", praise: d.praise || "", goal: d.goal || "", elem: (s && s.dayMaster && s.dayMaster.element) || "" };
  for (const k of Object.keys(v)) if (!v[k]) delete v[k];
  return Object.keys(v).length ? v : null;
}
// 방 무드에 맞춘 그로롱 한마디(홈에서 아직 데이터를 안 불러왔을 때)
export const MOOD_SAY = {
  바쁨: "정신없이 바빴던 한 해! 벽에 포스트잇이 가득해요",
  버팀: "잘 버텼어요. 오늘은 따뜻하게 쉬어 가요",
  설렘: "설레는 일이 많았던 방이에요 💗",
  성장: "쑥쑥 자란 한 해, 방에도 초록이 가득해요",
  쉼표: "쉬어 가도 괜찮아요. 포근한 방이에요",
};

/** 한 답을 요약 한 줄로: 한 단어는 "설렘 · 새로운 사람을 만났어요", 나머지는 구체적인 답("무선 이어폰·헤드폰") */
// 영상(릴스)에 보낼 답 목록: 다섯 문항 중 답한 것만 { label, value } 로
export function qnaAnswers() {
  const st = qnaState();
  // 생일은 보내지 않아요(사주는 mySajuLine 으로 여덟 글자만 따로)
  return QNA.filter((qa) => qa.id !== "saju").map((qa) => ({ label: LABEL[qa.id] || qa.id, value: answerLine(qa, st.answers.find((a) => a.id === qa.id)) })).filter((x) => x.value);
}

export function answerLine(qa, a) {
  if (!a) return "";
  if (qa.form === "saju") return birthLabel(birthOf(a));
  const pick = a.pick === OTHER ? "" : strip(a.pick);
  const deep = qa.deepInput ? [a.brand, a.text].filter(Boolean).join(" ") : a.deep === OTHER ? a.text : a.deep;
  const main = a.pick === OTHER ? a.text : deep || pick;
  return qa.id === "word" && pick && deep ? `${pick} · ${deep}` : main || "";
}

// 브랜드 로고 칸: 찾으면 로고, 못 찾거나 못 불러오면 첫 글자
function logoTile(brand, cls = "qna-logo") {
  const letter = (brand || "?").trim().charAt(0).toUpperCase() || "?";
  const hit = brandLogo(brand);
  const tile = h("span", { class: cls + (hit ? " has-logo" : " mono"), "aria-hidden": "true" });
  if (!hit) { tile.textContent = letter; return tile; }
  const img = h("img", { src: hit.src, alt: "", referrerpolicy: "no-referrer", loading: "lazy" });
  img.onerror = () => { tile.className = cls + " mono"; tile.replaceChildren(letter); };
  tile.append(img);
  return tile;
}

// 이름표 왼쪽 위 스티커: 깨어난 그로롱 가족마다 다른 모양(같은 스티커 그림체: 흰 테두리 + 색 + 진한 선 + 점 눈 두 개)
//   d: 몸 모양 · c: 채움 · l: 선 · e: 두 눈 [x1, y1, x2, y2] · x: 덧그림(선만)
const STICKERS = {
  chorong: { d: "M12 15C12 11 16 9 22 9S32 11 32 15V28C32 32 28 34 22 34S12 32 12 28Z M17 5H27V9H17Z M18 34H26V38H18Z", c: "#ffe2a8", l: "#d9a520", e: [18, 22, 26, 22], x: "M14 19H30M14 27H30" }, // 초롱(등)
  bulssi: { d: "M22 4C25 11 34 15 34 26A12 12 0 0 1 10 26C10 20 14 17 16 13C17 17 19 18 21 18C20 13 21 9 22 4Z", c: "#ffa077", l: "#d9542e", e: [18, 28, 26, 28] }, // 불꽃
  bangul: { d: "M22 4C16 13 9 20 9 27A13 13 0 0 0 35 27C35 20 28 13 22 4Z", c: "#bfdcff", l: "#5b8fd6", e: [18, 28, 26, 28] }, // 물방울
  kkotbong: { d: "M11 12L16 16L22 8L28 16L33 12V22C33 29 28 33 22 33S11 29 11 22Z", c: "#ffc2d6", l: "#d45d86", e: [18, 24, 26, 24], x: "M22 33V41M22 38C25 35 29 35 31 36" }, // 꽃봉오리
  pado: { d: "M5 37C5 23 13 12 26 11C35 11 40 17 38 23C36 28 29 28 28 23C31 25 34 22 32 19C26 15 19 22 19 37Z", c: "#8cc8ff", l: "#2f6fb8", e: [9, 31, 14, 31] }, // 파도
  namu: { d: "M22 5A12 12 0 0 1 34 19A9 9 0 0 1 28 34H16A9 9 0 0 1 10 19A12 12 0 0 1 22 5Z", c: "#a9dc78", l: "#4f8a2a", e: [18, 21, 26, 21], x: "M20 34V40H24V34" }, // 나무
  chalheuk: { d: "M9 31C5 23 11 12 21 11C30 10 37 16 36 24C40 27 38 34 32 35C26 36 23 33 19 34C14 35 11 34 9 31Z", c: "#eda283", l: "#b05a3c", e: [18, 23, 26, 23], x: "M25 28C27 30 30 30 31 28" }, // 찰흙 덩이
  morae: { d: "M11 5H33V9C33 16 26 19 26 22S33 28 33 35V39H11V35C11 28 18 25 18 22S11 16 11 9Z", c: "#f3d39a", l: "#b8863a", e: [18, 13, 26, 13], x: "M15 35H29" }, // 모래시계
  sujeong: { d: "M12 8H32L40 18L22 38L4 18Z", c: "#e4d6fb", l: "#8a6cc9", e: [18, 24, 26, 24], x: "M4 18H40M17 8L13 18M27 8L31 18" }, // 수정
  gangcheol: { d: "M22 4L38 13V31L22 40L6 31V13Z", c: "#d6dbe3", l: "#6b7480", e: [18, 22, 26, 22], x: "M12 16L22 10" }, // 강철 너트
};
function famSticker(key) {
  const t = STICKERS[key] || STICKERS.chorong;
  const [a, b, c, d] = t.e;
  return `<svg viewBox="0 0 44 44" aria-hidden="true">`
    + `<path d="${t.d}${t.x ? " " + t.x : ""}" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`
    + `<path d="${t.d}" fill="${t.c}" stroke="${t.l}" stroke-width="2" stroke-linejoin="round"/>`
    + (t.x ? `<path d="${t.x}" fill="none" stroke="${t.l}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` : "")
    + `<circle cx="${a}" cy="${b}" r="1.6" fill="#3d2a14"/><circle cx="${c}" cy="${d}" r="1.6" fill="#3d2a14"/></svg>`;
}

// 알: 답한 개수(0~5)만큼 금이 가요
function eggArt() {
  return h("div", { class: "qna-egg", "aria-hidden": "true" },
    h("span", { class: "qna-egg-shell" },
      h("i", { class: "egg-spot a" }), h("i", { class: "egg-spot b" }), h("i", { class: "egg-spot c" }),
      h("span", { class: "qna-crack-wrap", html: `<svg class="qna-crack" viewBox="0 0 96 120" fill="none" stroke="#b8935a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="c1" d="M30 30l7 9-4 8 8 6"/><path class="c2" d="M70 52l-8 6 3 9-7 5"/><path class="c3" d="M14 66l12 2 6-7 9 6 8-6 10 7 9-6 8 5 10-3"/><path class="c4" d="M48 8l-3 10 6 6-4 9"/></svg>` })),
    h("img", { class: "qna-baby", src: "/recap/img/onboarding/invite-host.png", alt: "" }));
}

export function qnaView({ onBack, onHatch, onAi, onHome, onAnswer, only = "", flow = false, onEdited, onAnswerOne, nick = "", onNick } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const st = qnaState();
  const firstOpen = QNA.findIndex((q) => !isValid(q, st.answers.find((a) => a.id === q.id)));
  // only: 요약 창에서 "고치기"로 들어오면 그 문항 하나만 답하고 돌아가요
  const onlyAt = only ? QNA.findIndex((q) => q.id === only) : -1;
  let i = onlyAt >= 0 ? onlyAt : st.doneAt ? QNA.length : firstOpen < 0 ? QNA.length - 1 : firstOpen;
  let leaving = 0; // 다음 문항으로 넘어가는 중(두 번 눌림 막기)
  // flow: My 에서 「고치기」로 들어오면 그 문항부터 실제 문답처럼 [이전] [다음]으로 이어서 고쳐요. 답은 넘어갈 때마다 저장하고,
  //       중간에 나가도(뒤로 · 이전) 다 채운 답은 저장해 둬요. 마지막 문항에서 「완료」를 누르면 돌아가요
  const editFlow = onlyAt >= 0 && flow;
  let flush = () => {}; // 지금 문항에 다 채운 답이 있으면 저장(step 마다 바뀌어요)

  const egg = eggArt();
  const say = h("p", { class: "qna-say", "aria-live": "polite" });
  const bars = QNA.map(() => h("i"));
  const count = h("span", { class: "qna-count num" });
  const body = h("section", { class: "qna-body" });
  const next = h("button", { type: "button", class: "btn lg primary block qna-next", disabled: true });
  // 고치기일 땐 [이전] [다음·저장] 한 줄: My 에서 오면 [이전] [다음]으로 이어 고치고, 요약 창에서 오면 [이전] [저장]
  const prevBtn = h("button", { type: "button", class: "btn lg qna-prev", hidden: true, onclick: () => { if (i > 0) { flush(); scrollTo(0, 0); step(i - 1); } } }, icon.back(18), "이전");
  const foot = h("div", { class: "qna-cta" }, onlyAt >= 0 ? h("div", { class: "qna-cta-row" }, prevBtn, next) : next);
  const top = h("header", { class: "qna-top" },
    h("button", { type: "button", class: "icon-btn", "aria-label": "뒤로", onclick: () => { if (onlyAt < 0 && i > 0 && i < QNA.length) return step(i - 1); flush(); onBack && onBack(); } }, icon.back(20)),
    h("div", { class: "qna-bars", "aria-hidden": "true" }, bars), count);
  const root = h("main", { class: "qna" }, top, h("section", { class: "qna-hero" }, egg, say), body, foot);

  const setCrack = (n) => { egg.dataset.crack = String(n); bars.forEach((b, k) => b.classList.toggle("on", k < n)); };
  const wiggle = () => { const s = egg.querySelector(".qna-egg-shell"); s.classList.remove("wiggle"); void s.offsetWidth; s.classList.add("wiggle"); };
  const speak = (t) => { say.textContent = t; say.classList.remove("pop"); void say.offsetWidth; say.classList.add("pop"); };

  function step(n) {
    i = n; clearTimeout(leaving); leaving = 0;
    const qa = QNA[i];
    // 이미 답한 문항이면 고른 칩 · 구체적인 답을 그대로 보여 줘요. 문항이 바뀌어 지금 보기에 없는 예전 답이면 새로 물어요
    const old = qnaState().answers.find((x) => x.id === qa.id) || null;
    const allOpts = [...qa.opts, ...(qa.other ? [OTHER] : [])];
    const prev = isValid(qa, old) ? old : null;
    const a = prev ? { ...prev } : { id: qa.id, pick: "", deep: "", text: "", brand: "", shot: "", birth: "", time: "", leap: false };
    count.textContent = `${i + 1}/${QNA.length}`;
    setCrack(validAnswers().filter((x) => QNA.slice(0, i).some((q) => q.id === x.id)).length);
    speak(prev ? "이렇게 답했어요. 바꿔도 돼요!" : i === 0 ? "안녕… 알 속에서 듣고 있어요. 올해 이야기를 들려줘요!" : "음음, 그다음은요?");

    const textIn = h("input", { class: "qna-input", type: "text", maxlength: "40", autocomplete: "off", enterkeyhint: "done", placeholder: "한 단어나 한 줄로 써 주세요", value: a.text || "",
      oninput: () => { a.text = textIn.value.trim(); sync(); },
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); if (!next.disabled) next.click(); } } });
    // 물건 문항: 브랜드(몰라도 돼요) + 상품 이름(필수) + 캡처(선택)
    // 브랜드를 쓰면 입력칸 오른쪽에 로고를 찾아 보여 줘요(잠깐 멈췄을 때)
    const logoSlot = h("span", { class: "qna-brand-logo" });
    let logoT = 0;
    const showLogo = () => { const b = a.brand; const hit = brandLogo(b); logoSlot.replaceChildren(...(b && hit ? [logoTile(b)] : [])); brandIn.classList.toggle("with-logo", !!(b && hit)); };
    const brandIn = h("input", { class: "qna-input", type: "text", maxlength: "24", autocomplete: "off", enterkeyhint: "next", value: a.brand || "",
      oninput: () => { a.brand = brandIn.value.trim(); sync(); clearTimeout(logoT); logoT = setTimeout(showLogo, 300); },
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); textIn.focus(); } } });
    const shotFile = h("input", { type: "file", accept: "image/*", class: "qna-shot-file", onchange: async () => {
      const f = shotFile.files && shotFile.files[0]; shotFile.value = "";
      if (!f) return;
      try { a.shot = await shrinkPhoto(f, { side: 640, bytes: 220_000 }); speak("캡처 고마워요! 나중에 어떤 상품인지 찾아볼게요"); }
      catch { speak("이 사진은 못 열었어요. 다른 캡처로 해 볼까요?"); }
      draw();
    } });
    function shotBox() {
      if (a.shot) return h("div", { class: "qna-shot has" },
        h("img", { src: a.shot, alt: "올린 캡처" }),
        h("div", { class: "qna-shot-text" }, h("b", {}, "캡처를 올렸어요"), h("small", {}, "AI가 어떤 상품인지 알아보고 리캡에 보여 줘요")),
        h("button", { type: "button", class: "qna-change", onclick: () => { a.shot = ""; draw(); } }, "빼기"));
      return h("label", { class: "qna-shot" },
        h("span", { class: "qna-shot-ico", "aria-hidden": "true" }, icon.photo(20)),
        h("div", { class: "qna-shot-text" }, h("b", {}, "구매 내역 · 상품 캡처 올리기 ", h("em", {}, "선택")), h("small", {}, "AI가 어떤 상품인지 알아보고 리캡에 상품 이미지로 보여 줘요")),
        shotFile);
    }
    // 사주 문항: 생일(년·월·일 고르기) + 윤달(음력일 때) + 태어난 시간(선택)
    const num = (n) => String(n).padStart(2, "0");
    const [by, bm, bd] = (a.birth || "--").split("-");
    const sel = (label, from, to, cur, unit, desc = false) => {
      const list = []; for (let k = from; k <= to; k++) list.push(k);
      if (desc) list.reverse();
      return h("select", { class: "qna-input qna-select", "aria-label": label },
        h("option", { value: "" }, label), list.map((k) => h("option", { value: String(k), selected: cur !== "" && +cur === k }, `${k}${unit}`)));
    };
    const ySel = sel("년", MIN_YEAR, MAX_YEAR, by, "년", true), mSel = sel("월", 1, 12, bm, "월"), dSel = sel("일", 1, 31, bd, "일");
    const leapIn = h("input", { type: "checkbox", checked: !!a.leap });
    // 태어난 시간: 기기 시간 입력(type=time)은 iOS 에서 글자가 위로 붙고 칸이 커져서, 날짜처럼 시 · 분 고르기로 받아요
    const [th, tm] = (a.time || ":").split(":");
    const hSel = sel("시", 0, 23, th === undefined ? "" : th, "시"), minSel = sel("분", 0, 59, tm === undefined ? "" : tm, "분");
    hSel.setAttribute("aria-label", "태어난 시"); minSel.setAttribute("aria-label", "태어난 분");
    const timeOf = () => (hSel.value ? `${num(hSel.value)}:${num(minSel.value || 0)}` : "");
    const sajuMsg = h("p", { class: "qna-saju-msg", "aria-live": "polite" });
    const readBirth = () => {
      a.birth = ySel.value && mSel.value && dSel.value ? `${ySel.value}-${num(mSel.value)}-${num(dSel.value)}` : "";
      a.leap = strip(a.pick) === "음력" && leapIn.checked; a.time = timeOf();
      const s = a.birth ? saju(birthOf(a)) : null;
      sajuMsg.className = "qna-saju-msg" + (a.birth && !s ? " bad" : "");
      sajuMsg.textContent = !a.birth ? "" : s ? `${s.year.ko}년생 ${s.animal}띠 · 사주 ${[s.year, s.month, s.day, s.hour].filter(Boolean).map((x) => x.ko).join(" ")}`
        : strip(a.pick) === "음력" ? "그해 음력에 없는 날짜예요. 날짜나 윤달을 확인해 주세요" : "없는 날짜예요. 다시 골라 주세요";
      sync();
    };
    [ySel, mSel, dSel, leapIn, hSel, minSel].forEach((x) => x.addEventListener("change", readBirth));
    const sajuForm = () => [
      h("p", { class: "qna-deep-q" }, "태어난 날"),
      h("div", { class: "qna-date" }, ySel, mSel, dSel),
      strip(a.pick) === "음력" ? h("label", { class: "qna-check" }, leapIn, "윤달이에요") : null,
      h("label", { class: "qna-field" }, h("span", {}, "태어난 시간 ", h("em", {}, "모르면 비워 두세요")),
        h("div", { class: "qna-time" }, hSel, minSel, h("button", { type: "button", class: "qna-change qna-unknown", onclick: () => { hSel.value = ""; minSel.value = ""; readBirth(); } }, "몰라요"))),
      sajuMsg].filter(Boolean);
    // 1단계: 큰 갈래 칩. 하나 고르면 나머지는 접히고, 고른 칩 옆 "바꾸기"로 다시 펼쳐요
    const opts = allOpts.map((o) =>
      h("button", { type: "button", class: "qna-opt", "aria-pressed": "false", onclick: () => choose(o) }, o));
    const change = h("button", { type: "button", class: "qna-change", onclick: () => { a.pick = ""; a.deep = ""; a.text = ""; a.brand = ""; a.shot = ""; draw(); } }, "바꾸기");
    const optBox = h("div", { class: "qna-opts", role: "group", "aria-label": qa.q.join(" ") }, opts, change);
    // 2단계: 한 번 더 깊게 묻는 질문 + 구체적인 답(세로 알약)
    const deepBox = h("div", { class: "qna-deep", "aria-live": "polite" });

    function choose(o) {
      if (leaving) return;
      a.pick = o; a.deep = ""; a.text = ""; a.brand = ""; a.shot = ""; a.leap = false; // 생일·시간은 양력↔음력을 바꿔도 남겨요
      wiggle();
      if (o !== OTHER) speak(qa.react(strip(o)));
      draw();
      requestAnimationFrame(() => deepBox.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" }));
      if (o === OTHER || qa.deepInput) setTimeout(() => (qa.deepInput ? brandIn : textIn).focus({ preventScroll: true }), 80);
    }
    function chooseDeep(d) {
      if (leaving) return;
      a.deep = d; if (d !== OTHER) a.text = "";
      if (d === OTHER) { draw(); setTimeout(() => textIn.focus({ preventScroll: true }), 80); return; }
      const r = DEEP_REACT[qa.id];
      speak(typeof r === "function" ? r(d) : r);
      wiggle();
      leaving = setTimeout(save, reduce ? 150 : 750); // 고르면 잠깐 반응을 보여 주고 다음 문항으로
      draw();
    }
    function draw() {
      const picked = !!a.pick;
      optBox.classList.toggle("picked", picked);
      opts.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === a.pick)));
      const sub = a.pick && a.pick !== OTHER && qa.deep ? qa.deep[strip(a.pick)] : null;
      if (!qa.deepInput) textIn.placeholder = (EG[qa.id] || {})[a.pick === OTHER ? "_" : strip(a.pick)] || "한 단어나 한 줄로 써 주세요";
      if (qa.form === "saju") { leapIn.checked = !!a.leap; deepBox.replaceChildren(...(a.pick ? sajuForm() : [])); if (a.pick) readBirth(); }
      else if (a.pick === OTHER) deepBox.replaceChildren(h("label", { class: "qna-sub" }, "직접 쓰기", textIn));
      else if (sub && qa.deepInput) {
        brandIn.placeholder = sub.brand; textIn.placeholder = sub.ph;
        deepBox.replaceChildren(
          h("p", { class: "qna-deep-q" }, sub.q),
          h("label", { class: "qna-field" }, h("span", {}, "브랜드 ", h("em", {}, "몰라도 돼요")), h("div", { class: "qna-brand-wrap" }, brandIn, logoSlot)),
          h("label", { class: "qna-field" }, h("span", {}, "상품 이름", a.shot ? h("em", {}, " 캡처가 있으면 안 써도 돼요") : null), textIn),
          shotBox());
        showLogo();
      }
      else if (sub) {
        deepBox.replaceChildren(...[
          h("p", { class: "qna-deep-q" }, sub.q),
          h("div", { class: "qna-sugs", role: "group", "aria-label": sub.q },
            [...sub.opts, OTHER].map((d) => h("button", { type: "button", class: "qna-sug" + (d === OTHER ? " other" : ""), "aria-pressed": String(a.deep === d), onclick: () => chooseDeep(d) },
              h("span", { class: "qna-sug-ico", "aria-hidden": "true" }, d === OTHER ? icon.pen(16) : icon.reply(16)),
              h("span", {}, d === OTHER ? "직접 쓰기" : d)))),
          a.deep === OTHER ? h("label", { class: "qna-sub" }, "직접 쓰기", textIn) : null].filter(Boolean));
      } else deepBox.replaceChildren();
      sync();
    }
    // 아래 버튼은 직접 쓸 때나, 이미 답한 문항을 다시 볼 때만 보여요(구체적인 답을 새로 고르면 저절로 넘어가요)
    function sync() {
      const writing = a.pick === OTHER || a.deep === OTHER || ((qa.deepInput || qa.form) && !!a.pick);
      const complete = isComplete();
      const skip = editFlow && qa.optional && !a.pick; // 이어 고치기: 비어 있는 선택 문항(사주)은 답하지 않고 넘어가도 돼요
      next.disabled = !complete && !skip;
      if (onlyAt >= 0) { // 고치기: 이전 버튼은 늘, 다음(저장) 버튼은 고를 게 남았을 때만 숨겨요
        prevBtn.hidden = i === 0 || !editFlow; // 한 문항만 고칠 땐 다른 문항으로 넘어가는 [이전]이 없어요
        next.hidden = !(writing || complete || skip);
        foot.hidden = (!!leaving && !editFlow) || (prevBtn.hidden && next.hidden);
      } else foot.hidden = !!leaving || !(writing || complete);
    }
    function isComplete() {
      return qa.form === "saju" ? !!a.pick && !!a.birth && !!saju(birthOf(a))
        : qa.deepInput && a.pick !== OTHER ? !!a.pick && (!!a.text || !!a.shot) // 캡처를 올렸으면 상품 이름 없이도 다음으로
        : a.pick === OTHER ? !!a.pick && !!a.text : !!a.deep && (a.deep !== OTHER || !!a.text);
    }
    // 나가거나 이전으로 갈 때: 다 채운 답이면 저장해요(고르던 중이면 예전 답 그대로)
    flush = () => { clearTimeout(leaving); leaving = 0; if (editFlow && isComplete()) persist(); };
    function save() {
      leaving = 0;
      persist();
      if (editFlow) { // 이어 고치기: 다음 문항으로, 마지막이면 돌아가요
        setCrack(validAnswers().length);
        if (i < QNA.length - 1) { wiggle(); scrollTo(0, 0); setTimeout(() => step(i + 1), reduce ? 0 : 260); }
        else { speak("고쳤어요! 방도 바꿔 둘게요"); setTimeout(() => onEdited && onEdited(qa.id), reduce ? 0 : 500); }
        return;
      }
      if (onlyAt >= 0) { setCrack(validAnswers().length); speak("고쳤어요! 방도 바꿔 둘게요"); setTimeout(() => onEdited && onEdited(qa.id), reduce ? 0 : 500); return; }
      if (i < QNA.length - 1) { setCrack(i + 1); wiggle(); scrollTo(0, 0); setTimeout(() => step(i + 1), reduce ? 0 : 260); }
      else hatch();
    }
    function persist() {
      const s = qnaState();
      const clean = { id: qa.id, pick: a.pick, deep: a.deep || "", text: (a.text || "").slice(0, 40) };
      if (qa.deepInput) { clean.brand = (a.brand || "").slice(0, 24); if (a.shot) clean.shot = a.shot; }
      if (qa.form === "saju") Object.assign(clean, { birth: a.birth, time: a.time || "", leap: !!a.leap });
      s.answers = [...s.answers.filter((x) => x.id !== qa.id), clean].sort((x, y) => QNA.findIndex((q) => q.id === x.id) - QNA.findIndex((q) => q.id === y.id));
      saveState(s);
      onAnswer && onAnswer(qa.id);
      // 문답을 마친 뒤 사주를 넣거나 고치면, 캐릭터도 사주로 다시 정해요
      if (qa.form === "saju" && s.born) { const b = pickBorn().key; if (b !== s.born) { const s2 = qnaState(); s2.born = b; saveState(s2); onHatch && onHatch(b); } }
    }

    body.replaceChildren(...[
      h("p", { class: "qna-part" }, `PART ${i + 1} · ${qa.part}`, qa.tag ? h("span", { class: "qna-tag" }, qa.tag) : null),
      h("h1", { class: "qna-q" }, qa.q[0], h("br"), qa.q[1]),
      qa.hint ? h("p", { class: "qna-hint" }, qa.hint) : null,
      optBox, deepBox].filter(Boolean));
    next.textContent = editFlow ? (i === QNA.length - 1 ? "완료" : "다음") : onlyAt >= 0 ? "저장" : i === QNA.length - 1 ? "🐣 그로롱 깨우기" : "다음";
    // 직접 쓴 물건 이름에도 그로롱이 한마디 하고 넘어가요
    next.onclick = () => {
      if (next.disabled || leaving) return;
      if (editFlow && qa.optional && !a.pick) { // 비어 있는 선택 문항은 그냥 넘어가요(마지막이면 돌아가요)
        if (i < QNA.length - 1) { scrollTo(0, 0); step(i + 1); } else onEdited && onEdited(qa.id);
        return;
      }
      if (qa.form === "saju") { speak("고마워요! 2027년 운세는 Recap 마지막에 보여 줄게요 🔮"); wiggle(); leaving = setTimeout(save, reduce ? 150 : 900); sync(); return; }
      if (qa.deepInput) { const r = DEEP_REACT[qa.id]; speak(typeof r === "function" ? r([a.brand, a.text].filter(Boolean).join(" ") || "캡처한 그 상품") : r); wiggle(); leaving = setTimeout(save, reduce ? 150 : 700); sync(); return; }
      save();
    };
    draw();
  }

  // 다섯 번째 답: 화면에 알만 가운데 남아(다른 글은 모두 숨김) 크게 흔들리며 깨지고 그로롱이 폴짝.
  //   그로롱만 잠깐 보여 준 뒤, 그로롱이 위로 올라가면서 인사 → 닉네임 → 답한 내용 → 버튼이 차례로 나타나요
  function hatch() {
    setCrack(QNA.length);
    // 5개 답으로 알에서 나올 그로롱 가족 캐릭터를 골라요(hatch-pick.js). 한 번 정하면 답을 고쳐도 그대로예요
    const s = qnaState(); s.doneAt = Date.now();
    if (!s.born) s.born = pickBorn().key;
    saveState(s);
    onHatch && onHatch(s.born);
    foot.hidden = true;
    if (reduce) return done();
    root.classList.add("hatch-solo");
    scrollTo(0, 0);
    setTimeout(() => egg.classList.add("hatching"), 700);
    setTimeout(() => done(true), 700 + 1500);
  }
  function done(fresh = false) {
    i = QNA.length;
    root.classList.add("is-done");
    egg.classList.remove("hatching"); egg.classList.add("hatched");
    bars.forEach((b) => b.classList.add("on")); count.textContent = "완료";
    // 캐릭터 고르기 전에 문답을 마친 사람: 결산 화면을 처음 볼 때 한 번 골라 줘요
    let st2 = qnaState();
    if (!st2.born && validAnswers().length) { st2.born = pickBorn().key; saveState(st2); onHatch && onHatch(st2.born); st2 = qnaState(); }
    const ans = st2.answers;
    const fam = st2.born ? BUDDIES.find((b) => b.key === "f-" + st2.born) : null;
    const why = st2.born ? pickBorn() : null;
    if (fam) { const baby = egg.querySelector(".qna-baby"); baby.src = fam.img.replace(/\.jpg$/, "-cut.png"); baby.classList.add("family"); } // 배경을 오려 낸 그림
    // 말풍선: 그로롱이 어떤 특성의 캐릭터인지 직접 소개해요(같은 소개는 아래에 다시 쓰지 않아요)
    const batchim = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 > 0; };
    speak(fam ? `나는 ${fam.about}${batchim(fam.about) ? "이야" : "야"}!` : "닉네임을 입력해줘.");
    // 왜 이 그로롱이 나왔는지는 그 근거가 된 답(사주면 태어난 날짜 · 시간) 바로 밑에 작게, 브랜드 색으로 적어요
    const whyOk = why && why.key === st2.born && why.reasons.length;
    const famName = fam ? `${fam.name}${batchim(fam.name) ? "이" : "가"}` : "그로롱이";
    const whyOf = (id) => { const r = whyOk && why.reasons.find((x) => x.id === id); return r ? h("small", { class: "qna-sum-why" }, id === "saju" ? `사주 ‘${r.cat}’에서 ${famName} 나왔어요` : `이 답에서 ${famName} 나왔어요`) : null; };
    // 깨어난 캐릭터와 처음 마주한 자리에서 내 닉네임을 정해요(방에서 쓰는 이름 · 이 폰에 저장). 저장하면 그로롱이 그 이름으로 불러 줘요
    let saved = (nick || "").trim();
    const nickIn = h("input", { class: "qna-input qna-nick-in", id: "qna-nick", maxlength: "12", autocomplete: "nickname", enterkeyhint: "done", placeholder: "친구들이 알아볼 이름", "aria-label": "닉네임", value: saved });
    const nickMsg = h("p", { class: "qna-nick-msg", "aria-live": "polite" }, saved ? "방에서도 이 이름을 써요." : "방에 들어가면 친구들이 이 이름으로 알아봐요.");
    const saveNick = () => {
      const v = nickIn.value.trim();
      if (!v || v === saved) return;
      saved = v; nickIn.blur();
      onNick && onNick(v);
      nickMsg.textContent = "저장했어요. 방에서도 이 이름을 써요.";
      speak(`반가워, ${v}! 👋`); wiggle();
    };
    // 저장 버튼 없이 입력만: 다 쓰고 완료(엔터)를 누르거나 칸을 벗어나면 저장해요. 아래 버튼으로 넘어갈 때도 저장해요
    nickIn.addEventListener("blur", () => saveNick());
    // 닉네임을 쓰기 전에는 아래 버튼(AI · 홈)을 못 눌러요. 한 글자라도 쓰면 바로 눌러져요(누를 때 저장)
    const home = h("button", { type: "button", class: "btn ghost block", onclick: () => { saveNick(); onHome && onHome(); } }, "홈으로 갈게요");
    const syncFoot = () => { const off = !!onNick && !nickIn.value.trim(); next.disabled = off; home.disabled = off; };
    nickIn.addEventListener("input", syncFoot);
    // 이름표: 깨어난 그로롱이 위에서 두 손으로 들고 있는 카드에 이름을 써요(양 모서리 스티커 · 점선 · 오른쪽 아래 작은 얼굴 낙서)
    const SHELL = '<svg viewBox="0 0 48 40" aria-hidden="true"><path d="M5 18c0 11 8.5 18 19 18s19-7 19-18l-5 4-5-6-5 6-4-6-4 6-5-6-5 6z" fill="#fff7e2" stroke="#fff" stroke-width="6" stroke-linejoin="round" paint-order="stroke"/><path d="M5 18c0 11 8.5 18 19 18s19-7 19-18l-5 4-5-6-5 6-4-6-4 6-5-6-5 6z" fill="none" stroke="#c9a76a" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="28" r="3" fill="#cdeec0"/><circle cx="31" cy="30" r="2.2" fill="#cdeec0"/></svg>';
    const nickBox = onNick ? h("form", { class: "qna-nick hold", style: { "--fc": fam ? fam.color : "#cdeec0" }, onsubmit: (e) => { e.preventDefault(); saveNick(); } },
      h("span", { class: "qna-paw l", "aria-hidden": "true" }), h("span", { class: "qna-paw r", "aria-hidden": "true" }),
      h("span", { class: "qna-stk star", html: famSticker(st2.born) }), h("span", { class: "qna-stk shell", html: SHELL }),
      h("img", { class: "qna-nick-doodle", src: "/recap/img/grorong/face-mini.png", alt: "" }),
      h("div", { class: "qna-nick-row" }, nickIn), nickMsg) : null;
    body.replaceChildren(...[
      nickBox, // 그로롱이 들고 있는 이름표가 맨 먼저(그로롱 바로 아래)
      fam ? null : h("p", { class: "qna-hint" }, "네 2026년 이야기 5개를 들었어요"),
      h("ul", { class: "qna-sum" }, QNA.map((qa) => {
        const a = ans.find((x) => x.id === qa.id);
        if (qa.deepInput && a) return h("li", { class: "qna-sum-buy" }, h("span", {}, LABEL[qa.id]),
          h("div", { class: "qna-buy" },
            // 캡처가 있으면 캡처 + 모서리에 작은 로고, 없으면 로고(못 찾으면 첫 글자)
            a.shot ? h("span", { class: "qna-buy-pic" }, h("img", { class: "qna-buy-img", src: a.shot, alt: "" }), a.brand ? logoTile(a.brand, "qna-logo sm") : null)
              : logoTile(a.brand || a.text, "qna-logo qna-buy-img"),
            h("b", {}, a.brand ? h("small", {}, a.brand) : null, a.text || (a.shot ? "캡처로 올린 상품" : "—"))));
        // 비어 있는 선택 문항(사주)은 여기서 바로 답하러 가요
        if (!a && qa.optional && onAnswerOne) return h("li", {}, h("span", {}, LABEL[qa.id]),
          h("button", { type: "button", class: "qna-sum-go", onclick: () => onAnswerOne(qa.id) }, "생일 넣고 운세 보기 ›"));
        // 답마다 「고치기」: 잘못 고른 답을 그 자리에서 한 문항만 다시 골라요(데모데이 피드백 #65 · 고치기 안내 부족)
        return h("li", {}, h("span", {}, LABEL[qa.id]), h("div", { class: "qna-sum-a" }, h("b", {}, answerLine(qa, a) || "—"), whyOf(qa.id),
          a && onAnswerOne ? h("button", { type: "button", class: "qna-sum-edit", "aria-label": `${LABEL[qa.id]} 답 고치기`, onclick: () => onAnswerOne(qa.id) }, "고치기") : null));
      })),
      h("p", { class: "qna-edit-hint" }, "답은 언제든 고칠 수 있어요. 나중에는 아래 탭 My에서 고쳐요.")].filter(Boolean));
    next.className = "btn lg primary block ai-glow qna-next";
    next.replaceChildren(h("img", { class: "egg-pop-face", src: "/recap/img/grorong/face-mini.png", alt: "", width: "28", height: "24" }), "사진 · 리캡 넣고 Recap 만들기");
    // 이름을 써 놓고 저장을 안 눌렀어도, 다음으로 넘어갈 때 저장해요
    next.onclick = () => { saveNick(); onAi && onAi(); };
    foot.hidden = false;
    foot.replaceChildren(next, home);
    syncFoot();
    // 「○○가 깨어났어요!」는 깨어나는 장면(그로롱 아래)에만 보여 주고, 결과 화면에서는 빼요
    if (fresh) reveal(fam ? `${fam.name}${"" + (/[가-힣]$/.test(fam.name) && (fam.name.charCodeAt(fam.name.length - 1) - 0xac00) % 28 ? "이" : "가")} 깨어났어요!` : "내 그로롱이 깨어났어요!");
  }
  // 깨어난 그로롱과 「○○가 깨어났어요!」만 잠깐 보여 주고(2초), 제목이 사라지면 그로롱이 제자리(위)로 올라가면서 나머지가 하나씩 나타나요
  function reveal(title) {
    const born = h("p", { class: "qna-born", role: "status" }, title);
    egg.append(born);
    const hero = root.querySelector(".qna-hero");
    const items = [say, ...[...body.children].flatMap((el) => (el.matches(".qna-sum") ? [el, ...el.children] : [el])), foot];
    items.forEach((el, k) => { el.classList.add("qna-rise"); el.style.setProperty("--d", `${520 + k * 140}ms`); }); // 그로롱이 위로 다 올라간 뒤부터(0.52초)
    root.classList.add("revealing"); // 다 나타나기 전까지는 숨겨 둬요
    setTimeout(() => born.classList.add("out"), 2000);
    setTimeout(() => {
      born.remove();
      const a = hero.getBoundingClientRect();
      root.classList.remove("hatch-solo");
      const b = hero.getBoundingClientRect();
      hero.animate([{ transform: `translateY(${a.top + a.height / 2 - (b.top + b.height / 2)}px)` }, { transform: "none" }], { duration: 650, easing: "cubic-bezier(.2, .8, .2, 1)" });
      requestAnimationFrame(() => root.classList.replace("revealing", "rising"));
      setTimeout(() => { root.classList.remove("rising"); items.forEach((el) => el.classList.remove("qna-rise")); }, 520 + items.length * 140 + 600);
    }, 2250);
  }

  if (i >= QNA.length) { setCrack(QNA.length); done(); } else step(i);
  return root;
}

/* ---------- 내 방을 누르면: 연말 결산 문답 5개 요약 ----------
   답마다 키워드 아이콘(잘 산 물건은 브랜드 로고)을 보여 주고, "고치기"로 그 문항만 다시 답할 수 있어요 */
// 답 키워드 → 아이콘(브랜드 로고 칸처럼 보여 줘요). 구체적인 답이 있으면 그것, 없으면 고른 갈래, 그것도 없으면 문항 기본 아이콘
const KEY_ICON = {
  // 한 단어
  버팀: "🕯️", 설렘: "💗", 바쁨: "⏰", 성장: "🌱", 쉼표: "☕",
  // 경험
  여행: "✈️", "공연·전시": "🎤", "운동·클래스": "🏃", "맛집·카페": "🍽️", "새로운 배움": "📚",
  "일본 (도쿄·오사카·후쿠오카)": "🗼", "동남아 휴양지 (다낭·발리·방콕)": "🏝️", 유럽: "🏰", 제주도: "🍊", "부산·강릉 같은 국내 바다": "🌊",
  "좋아하는 가수 콘서트": "🎤", "음악 페스티벌": "🎪", "뮤지컬·연극": "🎭", "스포츠 경기 직관": "🏟️", 전시회: "🖼️",
  "러닝 크루·마라톤 대회": "🏃", "헬스·PT": "🏋️", "필라테스·요가": "🧘", 클라이밍: "🧗", "원데이 클래스": "🎨",
  "웨이팅해서 간 맛집": "🍜", "동네 단골 카페": "☕", "오마카세·파인다이닝": "🍣", "여행지에서 먹은 현지 음식": "🥘",
  외국어: "🗣️", "코딩·디자인 같은 새 기술": "💻", 악기: "🎸", 요리: "🍳", "자격증 공부": "📝",
  // 칭찬
  "끝까지 버텼어": "💪", "새로운 걸 도전했어": "🚀", 꾸준했어: "📅", "잘 쉬었어": "🛋️", "사람들을 챙겼어": "🤝",
  "힘든 프로젝트를 끝까지 해냈을 때": "🏁", "마음이 무너져도 하루하루 해냈을 때": "🏆", "포기하고 싶던 걸 마무리했을 때": "✅",
  "처음 해 본 운동": "🏄", "이직·창업 도전": "🚀", "혼자 떠난 여행": "🎒", "배우고 싶던 걸 시작한 것": "✏️",
  "거의 매일 운동한 것": "👟", "꾸준히 공부한 것": "📖", "돈을 차곡차곡 모은 것": "🪙", "일기·기록을 남긴 것": "📔",
  "휴가를 제대로 썼어요": "🏖️", "잠을 잘 챙겼어요": "😴", "혼자만의 시간을 가졌어요": "🎧", "좋아하는 걸 실컷 했어요": "🎮",
  "가족에게 자주 연락했어요": "📞", "친구 생일·기념일을 챙겼어요": "🎂", "힘든 동료를 도와줬어요": "🤝", "오랜 친구와 다시 연락했어요": "💌",
  // 목표
  "운동·건강": "💪", "돈 모으기": "💰", "공부·자격증": "📚", "이직·커리어": "💼",
  "하프 마라톤 완주": "🏅", "주 3회 운동하기": "🏋️", "목표 몸무게 달성": "⚖️", "술·담배 줄이기": "🚭",
  "처음 가 보는 나라": "🌍", "혼자 떠나는 여행": "🎒", "가족과 함께하는 여행": "🧳", "한 달 살기": "🏡",
  "비상금 1,000만 원 만들기": "💰", "투자 공부 시작하기": "📈", "내 집 마련 준비": "🏠", "무지출 챌린지": "🐷",
  "외국어 하나 제대로": "🗣️", "자격증 따기": "📝", "책 24권 읽기": "📚", "새 기술 배우기": "💻",
  "원하는 곳으로 이직": "💼", "연봉 올리기": "💸", "사이드 프로젝트 출시": "🚀", "승진하기": "🎖️",
};
const Q_ICON = { word: "🗓️", exp: "⭐", praise: "👏", goal: "🎯", saju: "🔮" };
function keyIcon(qa, a) {
  const pick = a.pick === OTHER ? "" : strip(a.pick);
  if (qa.id === "word") return KEY_ICON[pick] || Q_ICON.word;
  if (qa.form) return Q_ICON[qa.id]; // 한 단어는 고른 단어가 곧 키워드예요
  const deep = a.deep && a.deep !== OTHER ? a.deep : "";
  return KEY_ICON[deep] || KEY_ICON[pick] || Q_ICON[qa.id] || "✨";
}
/** 문답 답 목록(답마다 아이콘 · 답 · 고치기). 요약 창과 My 탭이 같이 써요. skip: 뺄 문항 id */
export function qnaList({ onEdit, skip = [] } = {}) {
  const ans = validAnswers();
  return h("ol", { class: "qsum" }, QNA.filter((qa) => !skip.includes(qa.id)).map((qa) => {
    const k = QNA.indexOf(qa);
    const a = ans.find((x) => x.id === qa.id);
    const lead = !a ? h("span", { class: "qsum-no num" }, String(k + 1))
      : qa.deepInput ? h("span", { class: "qsum-logo" }, a.shot && !a.brand ? h("span", { class: "qna-logo qsum-shot", "aria-hidden": "true" }, h("img", { src: a.shot, alt: "" })) : logoTile(a.brand || a.text))
      : h("span", { class: "qsum-logo" }, h("span", { class: "qna-logo qsum-ico", "aria-hidden": "true" }, keyIcon(qa, a))); // 답 키워드 아이콘(로고 칸처럼)
    return h("li", { class: "qsum-row" + (a ? "" : " is-empty") },
      lead,
      h("div", { class: "qsum-main" },
        h("span", { class: "qsum-q" }, qa.q.join(" ")),
        a ? h("b", { class: "qsum-a" }, qa.deepInput && a.brand ? h("small", {}, a.brand + " ") : null, qa.deepInput ? a.text || "캡처로 올린 상품" : answerLine(qa, a)) : h("b", { class: "qsum-a muted" }, "아직 답하지 않았어요")),
      h("button", { type: "button", class: "qsum-edit", onclick: () => onEdit && onEdit(qa.id) }, a ? "고치기" : "답하기"));
  }));
}
export function qnaSummarySheet({ onEdit } = {}) {
  const n = validAnswers().length;
  const s = sheet({ title: "내 2026 연말 결산", sub: n >= QNA.length ? "답한 이야기로 방을 꾸몄어요" : `${n}/${QNA.length}개 답했어요 · 답할수록 방에 소품이 생겨요` });
  s.body.append(qnaList({ onEdit: (id) => { s.close(); onEdit && onEdit(id); } }));
  return s;
}
/** 내가 넣은 생일 한 줄(예: "양력 1995.03.14 · 14:30"). 없으면 "" */
export function myBirthLabel() {
  const qa = QNA.find((q) => q.id === "saju"), a = qnaState().answers.find((x) => x.id === "saju");
  return isValid(qa, a) ? answerLine(qa, a) : "";
}

// 스토리(나의 Recap)용: 문항마다 고른 갈래 · 이모지 · 자세한 답을 나눠서 돌려줘요
//   { word: { pick:"바쁨", emoji:"", detail:"업무도 많았고…", brand:"", line:"바쁨 · …" }, buy: {…}, … }
export function qnaParts() {
  const out = {};
  for (const qa of QNA) {
    const a = qnaState().answers.find((x) => x.id === qa.id);
    if (!isValid(qa, a)) continue;
    const other = a.pick === OTHER;
    const emoji = other ? "" : (String(a.pick).match(/^\p{Extended_Pictographic}/u) || [""])[0];
    const deep = qa.deepInput ? a.text : a.deep === OTHER ? a.text : a.deep;
    out[qa.id] = { pick: other ? "" : strip(a.pick), emoji, detail: other ? a.text : deep || "", brand: a.brand || "", line: answerLine(qa, a) };
  }
  return out;
}
