// 시작 흐름
//   앱을 직접 열었을 때: 튜토리얼 3장(데이터 수집 · Recap 생성 · 회고 방) → 약관 동의 → "초대 링크가 있나요?" → (링크) 방 미리보기 → 별명·캐릭터 → 입장 / (없어요) 홈 → 방 만들기
//   초대 링크를 눌러 왔을 때: 튜토리얼 3장(첫 장에 "○○님이 초대했어요") → 약관 동의 → 별명·캐릭터 → 입장
//   로그인은 여기서 받지 않아요. 카카오·구글은 데이터를 불러올 때 "연결"로 물어봐요(그때 선택 동의도 함께).
//   약관 문구는 초안이에요. 공개 전에 법률 검토를 받아요.
import { roomIdFromInvite } from "./growit-host.js";
import { h, sheet } from "./dom.js";
import { mountXmasRoom } from "./xmas-room.js";
import { FAMILY_LOOKS, DEFAULT_LOOK } from "./pixel.js";

/* ---------- 세계관 튜토리얼 ---------- */
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// 세 장: ① 데이터 수집 → ② Recap 생성(그로롱 세로 영상) → ③ 회고 방(친구들과 크리스마스 방에서 Recap 열기)
// 같은 설명이 그림과 글에 두 번 나오지 않게, 그림에는 글자를 거의 넣지 않아요.
// 1장 데이터 수집: 흩어진 데이터 카드가 하나씩 투명한 홀더에 꽂혀요(슬라이드가 보일 때마다 다시, 누르면 처음부터)
const CARDS = [
  { e: "📷", l: "사진첩", c: "#ff9f6b, #ff5f7e", sx: -108, sy: 6, sr: -14, x: -54, y: 70, r: -12 },
  { e: "🗨️", l: "카카오톡", c: "#ffe66b, #ffbf3c", sx: 106, sy: -6, sr: 12, x: 50, y: 66, r: 11 },
  { e: "🗓️", l: "캘린더", c: "#7ee0b0, #2fbf8f", sx: -112, sy: 112, sr: 9, x: -22, y: 80, r: -5 },
  { e: "🎵", l: "음악", c: "#c9a2ff, #8a6bff", sx: 112, sy: 118, sr: -10, x: 24, y: 82, r: 6 },
  { e: "🤖", l: "AI 대화", c: "#8fd3ff, #4a7dff", sx: 0, sy: -34, sr: 5, x: 0, y: 92, r: 0 },
];
function collectArt() {
  const cards = CARDS.map((d, k) => h("span", { class: "dc-card", style: { "--sx": d.sx + "px", "--sy": d.sy + "px", "--sr": d.sr + "deg", "--x": d.x + "px", "--y": d.y + "px", "--r": d.r + "deg", "--k": k, "--c": `linear-gradient(150deg, ${d.c})` } },
    h("span", { class: "dc-face" }, h("i", { "aria-hidden": "true" }, d.e), h("b", {}, d.l))));
  const box = h("div", { class: "dc-stage", role: "img", "aria-label": "사진첩·카카오톡·캘린더·음악·AI 대화 카드가 하나씩 홀더에 모여요" },
    h("span", { class: "dc-holder-back", "aria-hidden": "true" }), ...cards, h("span", { class: "dc-holder-front", "aria-hidden": "true" }),
    h("span", { class: "tut-spark s1", "aria-hidden": "true" }), h("span", { class: "tut-spark s2", "aria-hidden": "true" }));
  const el = h("div", { class: "tut-art tut-collect", onclick: () => play() }, box); // 모으는 장수 세기(흩어진 올해 n/5)는 뺐어요
  let timers = [];
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  function settle() { clear(); cards.forEach((c) => c.classList.add("in", "seated")); box.classList.add("full"); }
  function play() {
    clear();
    if (reduce()) return settle();
    cards.forEach((c) => c.classList.remove("in", "seated")); box.classList.remove("full");
    cards.forEach((c, k) => {
      at(500 + k * 620, () => c.classList.add("in"));
      at(500 + k * 620 + 330, () => c.classList.add("seated"));
    });
    at(500 + cards.length * 620 + 200, () => box.classList.add("full"));
    at(500 + cards.length * 620 + 3200, () => el.isConnected && el.closest(".tut-slide")?.getAttribute("aria-hidden") === "false" && play());
  }
  return { el, play, stop: clear };
}

// 2장 Recap 생성: 그로롱이 대신 살아 본 1년 장면이 세로 영상처럼 바로 재생돼요(위쪽 막대가 장면마다 차요). 누르면 처음부터
// 장면 그림은 그로롱 14장면 중 네 장(도예를 시작한 날 · 별을 보는 취미 · 친구들과 네컷사진 · 수고했어 그로롱)을 세로로 잘랐어요
const SHOTS = [1, 2, 3, 4].map((n) => `/recap/img/onboarding/recap-${n}.jpg`);
const SHOT_MS = 1900;
function recapArt() {
  const phone = h("div", { class: "rc-phone" },
    h("span", { class: "rc-bars" }, SHOTS.map((_, k) => h("span", { style: { "--k": k } }, h("i")))),
    ...SHOTS.map((src, k) => h("img", { class: "rc-shot", src, alt: "", style: { "--k": k } })),
    h("span", { class: "rc-shade" }));
  const el = h("div", { class: "tut-art tut-recap", role: "img", "aria-label": "그로롱이 대신 살아 본 1년 장면이 세로 영상 Recap으로 재생돼요", onclick: () => play() },
    h("div", { class: "rc-stage" }, phone, h("span", { class: "tut-spark s1" }), h("span", { class: "tut-spark s2" })));
  let timer = 0;
  function play() {
    clearTimeout(timer);
    phone.classList.remove("live"); void phone.offsetWidth; phone.classList.add("live");
    if (!reduce()) timer = setTimeout(() => el.isConnected && el.closest(".tut-slide")?.getAttribute("aria-hidden") === "false" && play(), SHOTS.length * SHOT_MS + 900);
  }
  return { el, play, stop: () => clearTimeout(timer) };
}

// 3장: 실제 회고 방과 같은 크리스마스 거실. 친구들이 돌아다니다가, 모두 Recap을 올리면 트리에 불이 켜져요
function roomArt() {
  const looks = FAMILY_LOOKS.length ? FAMILY_LOOKS : [DEFAULT_LOOK];
  const members = ["나", "민준", "지수", "하늘"].map((name, k) => ({ id: "t" + k, name, look: looks[(k * 3) % looks.length] }));
  const people = members.map((m) => ({ ...m, me: false, say: "" })); // 진짜 방의 「눌러서 상태 적기」 안내는 여기선 안 띄워요
  let xr = null, timers = [];
  const box = h("div", { class: "tut-xr" });
  const el = h("div", { class: "tut-art tut-room", role: "img", "aria-label": "친구 그로롱들이 크리스마스 거실을 돌아다니고, 모두 Recap을 올리면 트리에 불이 켜져요" }, box);
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  function play() {
    clear();
    if (!xr) { xr = mountXmasRoom({ roomId: "tutorial01", members, people, hung: ["t0"], open: false }); box.append(xr.el); }
    xr.update({ members, people, hung: ["t0"], open: false });
    xr.start();
    if (reduce()) return xr.update({ members, people, hung: members.map((m) => m.id), open: true });
    members.slice(1).forEach((m, k) => at(900 + k * 700, () => xr.update({ members, people, hung: members.slice(0, k + 2).map((x) => x.id), open: false })));
    at(900 + 3 * 700 + 500, () => xr.update({ members, people, hung: members.map((x) => x.id), open: true }));
    at(900 + 3 * 700 + 6000, () => el.isConnected && el.closest(".tut-slide")?.getAttribute("aria-hidden") === "false" && play());
  }
  return { el, play, stop: () => { clear(); if (xr) { xr.destroy(); xr.el.remove(); xr = null; } } }; // 안 보이는 동안은 방 그리기를 멈춰요
}

const SLIDES = [
  { key: "collect", title: "흩어진 나의 2026년을\n한곳에 모아요",
    body: "앱마다 남아 있는 올해 기록을 하나씩 꽂아 두면, 그로롱이 한곳에 모아 줘요.", art: collectArt },
  { key: "recap", title: "그로롱이 대신 살아 본\n나의 2026년 Recap",
    body: "모은 데이터로 그로롱이 내 1년을 살아 보고, 한 편의 세로 영상으로 만들어 줘요.", art: recapArt },
  { key: "room", title: "친구들과 회고 방에서\n서로의 Recap을 열어요",
    body: "링크 하나로 친한 친구들이 모여요. 하루 한 통 그로롱 편지에 답하고, 모임 날 트리에 불이 켜지면 다 같이 Recap을 봐요.", art: roomArt },
];

export function tutorialView({ onDone, onBack, invite, onSkip = onDone }) { // onSkip: 「건너뛰기」(기본은 끝까지 본 것과 같아요)
  let i = 0;
  const track = h("div", { class: "tut-track", "aria-live": "polite" });
  const dots = h("div", { class: "tut-dots", "aria-hidden": "true" });
  const next = h("button", { type: "button", class: "land-btn primary tut-next" });
  const skip = h("button", { type: "button", class: "tut-skip", onclick: () => onSkip() }, "건너뛰기");
  const arts = SLIDES.map((s) => s.art());
  const slides = SLIDES.map((s, k) => h("section", { class: "tut-slide " + s.key, "aria-roledescription": "slide" },
    k === 0 && invite ? h("p", { class: "tut-invite" }, h("b", {}, `${invite.host}님`), `이 '${invite.name}'에 초대했어요`) : null,
    arts[k].el,
    h("h1", {}, ...s.title.split("\n").flatMap((t, k) => (k ? [h("br"), t] : [t]))),
    h("p", { class: "tut-body" }, s.body)));
  track.append(...slides);
  function go(n) {
    i = Math.max(0, Math.min(SLIDES.length - 1, n));
    track.scrollTo({ left: track.clientWidth * i, behavior: reduce() ? "auto" : "smooth" });
    sync();
  }
  let shown = -1;
  function sync() {
    if (shown !== i) { if (shown >= 0) arts[shown].stop(); shown = i; requestAnimationFrame(() => arts[i].play()); }
    dots.replaceChildren(...SLIDES.map((_, k) => h("i", { class: k === i ? "on" : "" })));
    next.textContent = i === SLIDES.length - 1 ? "시작하기" : "다음";
    skip.hidden = i === SLIDES.length - 1;
    slides.forEach((el, k) => el.setAttribute("aria-hidden", String(k !== i)));
  }
  next.onclick = () => (i === SLIDES.length - 1 ? onDone() : go(i + 1));
  let t = 0;
  track.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(() => { const n = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (n !== i) { i = n; sync(); } }, 80); });
  sync();
  return h("main", { class: "landing tutorial" },
    h("header", { class: "land-top" },
      h("button", { type: "button", class: "icon-btn land-info", "aria-label": invite ? "방 목록으로" : "시작 화면으로", onclick: () => (i > 0 ? go(i - 1) : onBack()), html: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>' }),
      skip),
    track, dots,
    h("div", { class: "land-cta single" }, next));
}

/* ---------- 약관 동의 ---------- */
export const CONSENT_KEY = "growit-room-consent-v1";
export const CONSENT_VERSION = "2026-12-28";

const DOCS = {
  terms: { title: "이용약관", body: [
    ["무엇을 하는 서비스인가요", "그로잇 Recap은 올해 사진과 유튜브 뮤직 리캡 링크로 나만의 연말 Recap 영상을 만들고, 친한 친구들과 회고 방에서 한 해를 돌아보는 서비스예요."],
    ["이용", "가입 없이 쓸 수 있어요. 만 14세 미만은 쓸 수 없어요. 데이터를 불러오거나 기록을 오래 지키고 싶을 때 카카오·구글 계정을 연결할 수 있어요."],
    ["만들기 횟수", "Recap 영상은 한 사람이 하루에 만들 수 있는 횟수가 정해져 있어요. 횟수는 이 브라우저 기준으로 세요."],
    ["내가 올린 내용", "답과 사진은 내가 올린 것이고, 그 방 사람들만 볼 수 있어요. 다른 사람의 개인정보나 권리를 침해하는 내용은 올리지 않아요."],
    ["Recap 영상의 음악", "Recap 영상에는 음악이 깔려서, 앱 밖으로 내려받거나 공유할 수 없어요."],
    ["서비스 변경과 중단", "기능이 바뀌거나 멈출 수 있어요. 중요한 변경은 미리 알려 드려요."],
    ["문의", "juneseok0107@naver.com"],
  ] },
  privacy: { title: "개인정보 수집·이용", body: [
    ["모으는 것", "별명, 고른 캐릭터, 회고 질문에 올린 답과 사진, 유튜브 뮤직 리캡 링크와 거기서 읽은 곡 목록, 음악 앱 결산 캡처를 올리면 그 그림(곡 목록만 읽고 저장하지 않아요), 만든 Recap 영상, 들어간 방과 모임 시간, 사주 궁합을 켜면 사주 여덟 글자와 띠(생일 자체는 이 폰에만 있어요), 알림을 켜면 알림을 보낼 주소, 하루 만들기 횟수와 1회권을 세기 위한 기기 번호, 링크 읽기 같은 요청을 너무 많이 보낼 때 막기 위한 IP 주소."],
    ["쓰는 곳", "Recap 영상과 회고 방, 엔딩 크레딧, 파티 방을 보여 주는 데와 이용 현황을 합계로 세는 데만 써요. 내 데이터에 넣어 둔 것은 이 폰에만 있고, 답이나 영상을 만들 때만 서버로 가요. 화면을 얼마나 썼는지는 날짜별 횟수로만 세고, 누가 했는지는 남기지 않아요. 방, 참여한 사람, 편지를 쓴 사람, Recap 영상을 올린 사람도 전체와 날짜별 숫자로만 세고, 누구인지는 따로 뽑지 않아요."],
    ["맡겨서 처리하는 곳", "서버와 저장소는 Amazon Web Services(서울)를 써요. 영상은 운영팀 영상 서버에서 만들고, 이때 OpenAI(미국)에 별명, 사진, 답과 사진 이야기, 곡 목록, 사주를 켰으면 사주 여덟 글자를 보내 글과 그림을 만들어요. 음악 앱 결산 캡처도 OpenAI로 읽어요. 완성된 영상 파일은 Backblaze B2(미국)에 저장해요. OpenAI에 보낸 내용의 보관 기간은 OpenAI의 개인정보 처리방침을 따라요."],
    ["보관 기간", "방은 마지막으로 쓴 날부터 60일, 모임 날이 그보다 늦으면 모임 날부터 30일 뒤에 지워요. Recap 영상과 영상에 쓴 사진은 만든 날부터 120일 뒤에 지워요. 하루 횟수와 1회권 기록은 30일 안에 사라져요. 카카오·구글을 연결해 기록을 지키기로 하면 연결을 끊거나 탈퇴할 때까지 보관해요."],
    ["동의하지 않으면", "회고 방과 Recap 만들기를 쓸 수 없어요. 동의를 거두거나 내 데이터를 지우고 싶으면 문의 메일로 알려 주세요."],
    ["개인정보 보호책임자", "이준석 · juneseok0107@naver.com"],
  ] },
};
function docSheet(key) {
  const d = DOCS[key];
  const s = sheet({ title: d.title });
  s.body.append(h("dl", { class: "terms-doc" }, d.body.flatMap(([t, b]) => [h("dt", {}, t), h("dd", {}, b)])));
}

// 약관 동의 바텀시트(피그마 02-4): 시작 화면에서 시작하기를 누르면 그 위로 올라와요(초대 링크로 왔으면 튜토리얼 마지막 장 위로). 닫으면 그 화면에 그대로 머물러요.
export function termsSheet({ onAgree }) {
  const items = [
    { k: "age14", label: "만 14세 이상이에요", req: true },
    { k: "terms", label: "이용약관", req: true, doc: "terms" },
    { k: "privacy", label: "개인정보 수집·이용", req: true, doc: "privacy" },
  ];
  const st = Object.fromEntries(items.map((x) => [x.k, false]));
  const s = sheet({ title: "이용 약관에 동의해주세요" });
  const go = h("button", { type: "button", class: "btn lg primary block terms-go", disabled: true }, "동의하고 시작하기");
  const allBox = h("input", { type: "checkbox", id: "c-all", onchange: (e) => { items.forEach((x) => (st[x.k] = e.target.checked)); sync(); } });
  const boxes = {};
  const list = h("ul", { class: "terms-list" }, items.map((x) => {
    boxes[x.k] = h("input", { type: "checkbox", id: "c-" + x.k, onchange: (e) => { st[x.k] = e.target.checked; sync(); } });
    return h("li", {},
      h("label", { class: "check", for: "c-" + x.k }, boxes[x.k], h("span", {}, h("b", { class: "req" }, x.req ? "[필수] " : "[선택] "), x.label)),
      x.doc ? h("button", { type: "button", class: "terms-view", onclick: () => docSheet(x.doc) }, "보기") : null);
  }));
  function sync() {
    items.forEach((x) => (boxes[x.k].checked = st[x.k]));
    allBox.checked = items.every((x) => st[x.k]);
    go.disabled = !items.filter((x) => x.req).every((x) => st[x.k]);
  }
  go.onclick = () => { try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ v: CONSENT_VERSION, at: new Date().toISOString(), ...st })); } catch { /* 못 남겨도 계속 */ } s.close(); setTimeout(onAgree, 230); };
  s.el.classList.add("terms-sheet");
  s.body.append(
    h("div", { class: "terms-card" },
      h("label", { class: "check terms-all", for: "c-all" }, allBox, h("span", {}, "모두 동의해요")),
      list),
    go);
  return s;
}
export function hasConsent() { try { const v = JSON.parse(localStorage.getItem(CONSENT_KEY) || "null"); return !!(v && v.v === CONSENT_VERSION && v.age14 && v.terms && v.privacy); } catch { return false; } } // 문구가 바뀌면(버전이 다르면) 다시 동의받아요

// 이미 쓰던 사람(시작한 적 있거나 들어간 방이 있음)인데 지금 버전 동의가 없으면 다시 동의 창을 띄워요.
// 처음 온 사람은 시작·초대 흐름에서 동의받으니 여기서는 묻지 않아요.
export function needsReconsent({ started, roomCount = 0 } = {}) {
  return !hasConsent() && Boolean(started || roomCount > 0);
}

/* ---------- 초대 링크가 있나요? ---------- */
export const parseRoomLink = (raw) => roomIdFromInvite(String(raw || ""));
// 초대 링크 화면(피그마 136:5074 "02-5 초대 링크가 있나요?"): 시작 화면 A·B안과 상관없이 같은 어두운 화면이에요.
//   봉투 그림 → 제목(링크로 방을 찾으면 "○○님이 '방 이름' 방에 초대했어요") → 링크 칸 → "이 방에 들어가기" · 오른쪽 위 "건너뛰기"(링크 없이 방 만들기로)
//   링크 칸은 누르면 복사해 둔 링크를 바로 붙여 넣어요(브라우저가 막으면 길게 눌러 붙여 넣기)
export function linkView({ preview, onJoin, onNone }) {
  let id = null, timer = 0, seq = 0, hero = null;
  const title = h("h1", { class: "inv-title" });
  const note = h("p", { class: "inv-note", "aria-live": "polite" });
  // 올바른 초대 링크로 방을 찾으면 봉투 자리에 초대한 사람의 캐릭터가 나와요(피그마 147:5752). 지금은 기본 그로롱 그림이에요
  const setTitle = (p) => { if (hero) hero.classList.toggle("met", !!p); return title.replaceChildren(...(p
    ? [`${p.members[0] || "친구"}님이`, h("br"), h("em", {}, `‘${p.name}’`), " 방에", h("br"), "초대했어요"]
    : ["초대 링크가 있나요?"])); };
  const say = (t, err) => { note.textContent = t || ""; note.classList.toggle("err", !!err); };
  const join = h("button", { type: "button", class: "btn lg primary block inv-join", disabled: true, onclick: () => id && onJoin(id) }, "이 방에 들어가기");
  // 링크 칸: 비어 있으면 꽉 찬 너비, 링크가 들어가면 글자 길이만큼 줄어들어요(피그마 136:5074 → 147:5752).
  // 칸보다 긴 링크는 가운데 정렬로 여러 줄에 걸쳐 다 보여요(줄바꿈 입력은 막아요)
  const measure = h("span", { class: "inv-measure", "aria-hidden": "true" });
  const fit = () => {
    const v = input.value, field = input.parentElement;
    if (v && field) { measure.textContent = v; input.style.width = `${Math.min(Math.ceil(measure.getBoundingClientRect().width) + 40, field.clientWidth)}px`; }
    else input.style.width = "";
    input.style.height = "auto"; input.style.height = `${input.scrollHeight + 2}px`;
  };
  const input = h("textarea", { class: "inv-input", id: "l-invite", rows: "1", maxlength: "200", inputmode: "url", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "초대 링크", placeholder: "초대 링크 붙여넣기",
    onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); if (id) onJoin(id); } },
    oninput: () => { input.value = input.value.replace(/\s*\n\s*/g, ""); fit(); clearTimeout(timer); timer = setTimeout(check, 250); },
    onclick: async () => { // 비어 있으면 복사해 둔 링크를 바로 붙여 넣어요
      if (input.value.trim()) return;
      try { const t = (await navigator.clipboard.readText()).trim(); if (t && parseRoomLink(t)) { input.value = t.slice(0, 200); fit(); check(); } } catch { /* 권한이 없으면 직접 붙여 넣어요 */ }
    } });
  async function check() {
    const v = input.value.trim(); id = null; join.disabled = true; setTitle(null);
    if (!v) return say("");
    const found = parseRoomLink(v);
    if (!found) return say("링크를 알아보지 못했어요. 친구가 보낸 링크를 그대로 붙여 넣어 주세요.", true);
    const n = ++seq;
    say("방을 찾는 중…");
    let p = null;
    try { p = await preview(found); } catch { p = null; }
    if (n !== seq) return;
    if (!p) return say("방을 찾지 못했어요. 친구에게 링크를 다시 받아 주세요.", true);
    setTitle(p);
    if (p.full) return say("방이 다 찼어요. 방장에게 물어봐 주세요.", true);
    say(""); id = found; join.disabled = false;
  }
  setTitle(null);
  requestAnimationFrame(fit);
  // 봉투 연출: 닫힌 봉투 그림이 톡 흔들리고 → 열린 봉투로 바뀌며 → 편지지가 쏙 올라와요(열린 봉투 그림 한 장을 앞주머니/윗부분으로 나눠 써요). 누르면 다시
  const ENV = "/recap/img/onboarding/invite-envelope.png";
  const art = h("button", { type: "button", class: "inv-art", "aria-label": "초대장 봉투 열기", onclick: () => { art.classList.remove("play"); void art.offsetWidth; art.classList.add("play"); } },
    h("span", { class: "env-up", "aria-hidden": "true" }, h("img", { src: ENV, alt: "" })),
    h("img", { class: "env-front", src: ENV, alt: "", "aria-hidden": "true" }),
    h("img", { class: "env-closed", src: "/recap/img/onboarding/invite-envelope-closed.png", alt: "", "aria-hidden": "true" }));
  requestAnimationFrame(() => art.classList.add("play"));
  hero = h("div", { class: "inv-hero" }, art,
    h("span", { class: "inv-host", "aria-hidden": "true" }, h("img", { src: "/recap/img/onboarding/invite-host.png", alt: "" })));
  return h("main", { class: "landing link-step inv" },
    h("header", { class: "land-top inv-top" }, h("button", { type: "button", class: "tut-skip", onclick: onNone }, "건너뛰기")),
    h("section", { class: "inv-body" },
      hero,
      h("div", { class: "inv-copy" }, title, h("div", { class: "inv-field" }, measure, input, note))),
    h("div", { class: "inv-cta" }, join));
}
