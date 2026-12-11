// 카톡 "대화 내보내기" 글 읽기 (아이폰·안드로이드·PC·맥 형식). 화면과 상관없는 순수 함수라 테스트하기 쉬워요.
const EN_MON = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
const TIME = String.raw`(?:(?:오전|오후)\s*)?\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?`;
const KO_LINE = new RegExp(String.raw`^(\d{4})\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})\s*[.일]?\s*(?:\S+요일\s*)?${TIME},\s*(.+?)\s:\s?(.*)$`);
const EN_LINE = new RegExp(String.raw`^([A-Z][a-z]{2})\s(\d{1,2}),\s(\d{4})(?:\sat)?\s${TIME},\s*(.+?)\s:\s?(.*)$`);
const KO_DAY = /^(?:-+\s*)?(\d{4})\s*[.년]\s*(\d{1,2})\s*[.월]\s*(\d{1,2})\s*[.일]?\s*(?:\S+요일)?\s*-*\s*$/;
const PC_MSG = new RegExp(String.raw`^\[(.+?)\]\s\[${TIME}\]\s?(.*)$`);
const CSV = /^(\d{4})-(\d{2})-(\d{2})[ T]\d{2}:\d{2}(?::\d{2})?,"((?:[^"]|"")*)","((?:[^"]|"")*)"?\s*$/;
const NOISE = /^(?:사진|동영상|이모티콘|\(이모티콘\)|삭제된 메시지입니다\.?|파일:.*|사진 \d+장|음성메시지|송금.*|샵검색.*|Photo|Video|Emoticon)$/;

/** @returns {{ messages: {y:number,m:number,who:string,text:string}[] }} */
export function parseKakao(text) {
  const lines = String(text).replace(/^\uFEFF/, "").split(/\r?\n/);
  const messages = [];
  let cur = null, day = null;
  const push = (y, m, who, t) => { cur = { y: +y, m: +m, who: who.trim(), text: t }; messages.push(cur); };
  for (const line of lines) {
    let x;
    if ((x = line.match(KO_LINE))) push(x[1], x[2], x[4], x[5]);
    else if ((x = line.match(EN_LINE))) push(x[3], EN_MON[x[1]] || 0, x[4], x[5]);
    else if ((x = line.match(CSV))) push(x[1], x[2], x[4].replace(/""/g, '"'), x[5].replace(/""/g, '"'));
    else if ((x = line.match(KO_DAY))) { day = { y: +x[1], m: +x[2] }; cur = null; }
    else if (day && (x = line.match(PC_MSG))) push(day.y, day.m, x[1], x[2]);
    else if (cur && line.trim() && !/^저장한 날짜|^Date Saved|^.+ 님과 카카오톡 대화$|^Talk_/.test(line)) cur.text += "\n" + line;
  }
  return { messages: messages.filter((mm) => mm.m >= 1 && mm.m <= 12) };
}

/** 그 해에 말한 사람과 메시지 수 (많은 순) */
export function senders(parsed, year) {
  const c = new Map();
  for (const m of parsed.messages) if (m.y === year) c.set(m.who, (c.get(m.who) || 0) + 1);
  return [...c.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

const clean = (t) => t.replace(/https?:\/\/\S+/g, "").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "").replace(/\b0\d{1,2}[-. ]?\d{3,4}[-. ]?\d{4}\b/g, "").replace(/\s+/g, " ").trim();
const boring = (t) => t.length < 8 || NOISE.test(t) || /^[ㅋㅎㅠㅜ?!.~ \d]+$/.test(t) || (t.match(/[ㅋㅎ]/g) || []).length > t.length / 2;

/** 내가 쓴 말만, 달마다 골라요 (긴 말 먼저, 한 달 최대 perMonth 줄) */
export function mine(parsed, me, year, perMonth = 40) {
  const by = new Map();
  for (const msg of parsed.messages) {
    if (msg.y !== year || msg.who !== me) continue;
    const t = clean(msg.text);
    if (boring(t)) continue;
    if (!by.has(msg.m)) by.set(msg.m, new Set());
    by.get(msg.m).add(t.slice(0, 140));
  }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([month, set]) => {
    const arr = [...set];
    const score = (t) => -Math.abs(Math.min(t.length, 120) - 60);
    return { month, lines: arr.sort((a, b) => score(b) - score(a)).slice(0, perMonth) };
  });
}

/** 위험 신호 문장이 있는지 (있으면 그 말은 보내지 않아요) */
export const CRISIS = /(죽고\s*싶|자살|극단적\s*(?:선택|생각)|사라지고\s*싶|자해|살기\s*싫|살고\s*싶지\s*않|목숨을?\s*끊|뛰어내리고)/;
export function dropCrisis(months) {
  let found = false;
  const out = months.map((m) => ({ ...m, lines: m.lines.filter((l) => (CRISIS.test(l) ? ((found = true), false) : true)) })).filter((m) => m.lines.length);
  return { months: out, found };
}

/** 내보내기 글 맨 위 "OOO 님과 카카오톡 대화"에서 대화방 이름을 꺼내요 (없으면 "") */
export function roomTitle(text) {
  const m = String(text).slice(0, 600).replace(/^﻿/, "").match(/^(.+?)\s*님과 카카오톡 대화/m);
  return m ? m[1].trim().slice(0, 30) : "";
}

/**
 * 여러 대화방에서 "나"를 짐작해요. 내가 내보낸 방에는 모두 내가 있으니, 모든 방에 나오는 이름이 나예요.
 * @param {{people:{name:string,count:number}[]}[]} rooms  대화방마다 그해 말한 사람
 * @param {string} [hint] 예전에 고른 "나"
 * @returns {{name:string|null, sure:boolean, candidates:string[]}}
 */
export function guessMe(rooms, hint = "") {
  const seen = new Map(); // 이름 → [방 수, 메시지 수]
  for (const r of rooms) for (const p of r.people) { const s = seen.get(p.name) || [0, 0]; seen.set(p.name, [s[0] + 1, s[1] + p.count]); }
  const candidates = [...seen.entries()].sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).map(([n]) => n);
  if (hint && seen.has(hint)) return { name: hint, sure: true, candidates };
  if (rooms.length < 2) return { name: null, sure: false, candidates };
  const inAll = candidates.filter((n) => seen.get(n)[0] === rooms.length);
  if (inAll.length === 1) return { name: inAll[0], sure: true, candidates };
  return { name: inAll[0] || null, sure: false, candidates };
}

/* ---------- 대화방 들여다보기: 누구와 · 어떤 테마로 · 무슨 주제로 · 어떤 분위기로 ----------
   모두 이 기기 안에서 세요(서버·AI로 보내지 않아요). 말뜻을 이해하는 게 아니라 낱말을 세는 방식이라 대략적인 결과예요. */
// 테마: 낱말 묶음으로 메시지마다 한 번씩 세요. sensitive 는 나만 보기 원칙을 지키려고 표시만 해 둬요
export const THEMES = [
  { id: "food", label: "맛집·먹을 것", emoji: "🍜", re: /맛집|배고|밥\s?먹|점심|저녁|야식|치킨|피자|떡볶이|카페|커피|디저트|빵|맛있|술\s?한잔|회식|메뉴|배달/ },
  { id: "trip", label: "여행·나들이", emoji: "✈️", re: /여행|비행기|공항|숙소|호텔|에어비앤비|제주|부산|강릉|일본|도쿄|오사카|해외|캠핑|바다|놀러|투어|기차|ktx/i },
  { id: "work", label: "일·회사", emoji: "💼", re: /회사|출근|퇴근|야근|회의|팀장|상사|보고서|업무|프로젝트|연봉|이직|면접|월급|휴가|연차|클라이언트|마감/ },
  { id: "study", label: "공부·시험", emoji: "📚", re: /시험|공부|과제|수업|교수|학점|도서관|자격증|토익|강의|논문|중간고사|기말|졸업/ },
  { id: "plan", label: "약속·모임", emoji: "📅", re: /약속|만나|모임|몇\s?시|언제\s?(?:봐|볼|만나)|주말에|금요일|토요일|일요일|예약|다음\s?주|생일\s?파티|송년회|신년회/ },
  { id: "fan", label: "덕질·콘텐츠", emoji: "🎬", re: /드라마|영화|넷플|유튜브|웹툰|콘서트|아이돌|앨범|굿즈|티켓팅|직캠|애니|예능|노래\s?(?:들|추천)|덕질|최애/ },
  { id: "game", label: "게임", emoji: "🎮", re: /게임|롤|배그|발로|겜|랭크|스팀|닌텐도|플스|접속|파티\s?구함|한판/ },
  { id: "health", label: "운동·건강", emoji: "🏃", re: /운동|헬스|러닝|요가|필라테스|등산|다이어트|병원|아파|감기|약\s?먹|살\s?빠|수영|축구|자전거/ },
  { id: "money", label: "돈·쇼핑", emoji: "🛍️", re: /쇼핑|샀어|사고\s?싶|할인|세일|주문|택배|배송|쿠팡|돈|적금|주식|코인|월세|카드값|정산|n빵|엔빵/ },
  { id: "family", label: "가족", emoji: "🏠", re: /엄마|아빠|부모님|동생|언니|오빠|누나|형|할머니|할아버지|명절|추석|설날|집에\s?가|본가/ },
  { id: "pet", label: "반려동물", emoji: "🐾", re: /강아지|고양이|댕댕|냥이|산책\s?시키|사료|동물병원|멍멍|야옹/ },
  { id: "love", label: "연애·설렘", emoji: "💗", re: /연애|남친|여친|남자친구|여자친구|소개팅|썸|데이트|고백|사귀|헤어졌|결혼|커플/, sensitive: true },
  { id: "worry", label: "고민·위로", emoji: "🫂", re: /고민|힘들|우울|걱정|스트레스|위로|불안|속상|지쳐|버티|괜찮아\?|힘내/, sensitive: true },
];
// 자주 나온 말에서 뺄 낱말(말버릇·대명사·흔한 동사)
const STOP = new Set("진짜 너무 그냥 이거 그거 저거 근데 그래서 그러니까 아니 오늘 내일 어제 지금 우리 나도 너도 나는 너는 내가 니가 제가 저는 이제 일단 완전 엄청 약간 조금 많이 정말 혹시 다들 이번 저번 뭐야 뭐해 뭐지 그럼 그래 그치 맞아 아니야 있어 없어 했어 해서 하고 하는 하면 해요 했는데 있는데 없는데 같아 같은 같이 알아 몰라 이렇게 그렇게 저렇게 어떻게 왜냐 사진 이모티콘 동영상 삭제된 메시지입니다 ㅋㅋㅋ ㅎㅎㅎ 감사합니다 고마워 미안 수고 안녕 좋아 좋은 좋다 괜찮 웃겨 대박 헐 아직 벌써 계속 다시 먼저 나중 하나 두개 우리끼리 얘들아 여기 거기 가자 하자 보자 먹자 놀자 만나자 해봐 가요 갈까 할까 볼까 먹을까 어디 언제 누가 무슨 어떤".split(" "));
const JOSA = /(?:이랑|에서|에게|한테|까지|부터|으로|처럼|보다|하고|이는|는|은|이|가|을|를|에|도|랑|로|의|와|과|야|아|요)$/;
function words(text) {
  const out = [];
  for (let w of String(text).match(/[가-힣A-Za-z]{2,12}/g) || []) {
    if (/^[가-힣]+$/.test(w) && w.length > 2) w = w.replace(JOSA, "");
    if (w.length < 2 || STOP.has(w) || /(?:했|해|하|었|았|겠|네|지|요|다|죠|까|래|냐|니|게|데|면|고|서)$/.test(w) && w.length <= 3) continue;
    out.push(w);
  }
  return out;
}

/**
 * @param {{messages:{y:number,m:number,who:string,text:string}[]}} parsed
 * @param {number} year
 * @param {string} [me]  "나"의 이름(빼고 세요)
 * @returns {{ count:number, people:{name:string,count:number}[], themes:{id:string,label:string,emoji:string,share:number,sensitive?:boolean}[], topics:{word:string,count:number}[], peakMonth:number, laugh:number }}
 */
export function talkInsights(parsed, year, me = "") {
  const msgs = parsed.messages.filter((m) => m.y === year);
  const people = new Map(), themeHit = new Map(), wordHit = new Map(), month = new Map();
  let talky = 0, laugh = 0;
  for (const m of msgs) {
    people.set(m.who, (people.get(m.who) || 0) + 1);
    month.set(m.m, (month.get(m.m) || 0) + 1);
    const t = clean(m.text);
    if (/ㅋㅋ|ㅎㅎ|ㅋㅋㅋ/.test(m.text)) laugh++;
    if (NOISE.test(t) || CRISIS.test(t)) continue;      // 위험 신호 문장은 세지도 않아요
    talky++;
    for (const th of THEMES) if (th.re.test(t)) themeHit.set(th.id, (themeHit.get(th.id) || 0) + 1);
    for (const w of new Set(words(t))) wordHit.set(w, (wordHit.get(w) || 0) + 1);
  }
  const names = new Set([...people.keys()].flatMap((n) => [n, ...n.split(/\s+/)]));
  const themeTotal = [...themeHit.values()].reduce((a, b) => a + b, 0) || 1;
  const themes = [...themeHit.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 4)
    .map(([id, n]) => { const th = THEMES.find((x) => x.id === id); return { id, label: th.label, emoji: th.emoji, share: Math.round((n / themeTotal) * 100), ...(th.sensitive ? { sensitive: true } : {}) }; });
  const minHits = Math.max(2, Math.round(talky * 0.004));
  const topics = [...wordHit.entries()].filter(([w, n]) => n >= minHits && !names.has(w)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([word, count]) => ({ word, count }));
  const peak = [...month.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    count: msgs.length,
    people: [...people.entries()].filter(([n]) => n !== me).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5),
    themes, topics, peakMonth: peak ? peak[0] : 0, laugh: msgs.length ? Math.round((laugh / msgs.length) * 100) : 0,
  };
}

/** 카드에 올릴 한 줄: "민지와 주로 여행·맛집 이야기 (7월에 가장 많이)" — 민감한 테마는 한 줄에 넣지 않아요 */
export function talkLine(room, ins) {
  const who = room || (ins.people[0] && ins.people[0].name) || "친구들";
  const th = ins.themes.filter((t) => !t.sensitive).slice(0, 2).map((t) => t.label.split("·")[0]);
  const topic = ins.topics[0] ? ` · '${ins.topics[0].word}' 얘기` : "";
  const c = who.slice(-1).charCodeAt(0), wa = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "과" : "와"; // 받침 있으면 "과"
  return `${who}${wa} 주로 ${th.length ? th.join("·") + " 이야기" : "일상 수다"}${topic}${ins.peakMonth ? ` · ${ins.peakMonth}월에 가장 많이` : ""}`.slice(0, 120);
}
