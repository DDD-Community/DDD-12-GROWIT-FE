import { recapHistory } from "./growit-host.js";
// 크리스마스 편지(방 질문) 화면: 방 아래 「크리스마스 편지함」 줄과, 편지를 누르면 여는 편지 페이지.
//   · 하루에 한 통, 그로롱이 질문을 편지로 보내요. 나는 답장 편지를 쓰고, 그로롱이 바로 답장을 써 줘요
//   · 친구들 편지는 봉인돼 있다가 모임 날(Recap 공개) 한꺼번에 열려요. 그 뒤엔 마을 우체통에서도 다시 봐요
// 서버 쪽 규칙은 lib/room-q.js · lib/rq-reply.js 에 있어요. 주소: /r/<방>?letter=<질문 번호>
import { h, icon, toast, track } from "./dom.js";
import { api } from "./api.js";
import { sceneArt } from "./rq-scene.js";

const KST = { timeZone: "Asia/Seoul" };
const dayLabel = (iso) => new Date(iso).toLocaleDateString("ko-KR", { month: "long", day: "numeric", ...KST });
const meetLabel = (iso) => new Date(iso).toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short", ...KST });
const FACE = "/recap/img/grorong/ai-card-face.png";
const WAVE = "/recap/img/grorong/grorong-3d.webp";
const dateLine = (iso) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", ...KST }).formatToParts(new Date(iso)).map((x) => [x.type, x.value])); return `${p.year}. ${p.month}. ${p.day}`; };

/* 편지지 꾸밈: 타자기·명조·손글씨 글꼴(처음 열 때 한 번만 불러요) · 클립 사진 */
function loadFonts() {
  if (document.getElementById("lt-fonts")) return;
  document.head.append(h("link", { id: "lt-fonts", rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Nanum+Gothic+Coding:wght@400;700&family=Nanum+Myeongjo:wght@400;700&family=Nanum+Pen+Script&display=swap" }));
}
const svgEl = (html, cls) => { const t = document.createElement("template"); t.innerHTML = html.trim(); const el = t.content.firstChild; if (cls) el.setAttribute("class", cls); return el; };
const CLIP = '<svg viewBox="0 0 14 42" aria-hidden="true"><path d="M4.5 30V9a3.4 3.4 0 0 1 6.8 0v24a5.3 5.3 0 0 1-10.6 0V12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const photo = (src, cls = "") => h("figure", { class: "lt-photo" + cls, "aria-hidden": "true" },
  svgEl(CLIP, "lt-clip"), h("span", { class: "lt-pic" }, h("img", { src, alt: "" })));
/** 편지에 얹는 사진: 그날 질문을 그로롱이 연기하는 한 장면(rq-scene.js: 그려 둔 그림, 없으면 코드 장면). 누르면 크게 봐요 */
const scenePhoto = (x) => h("figure", { class: "lt-photo tag shot", role: "button", tabindex: "0", "aria-label": "사진 크게 보기",
  onclick: (e) => { e.stopPropagation(); zoomPhoto(x.i); },
  onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); zoomPhoto(x.i); } } },
  h("span", { class: "lt-pic" }, sceneArt(x.i)));

/** 사진 크게 보기: 딤 위에 사진 한 장을 잘리지 않게 띄워요. 아무 데나 누르거나 Esc 로 닫아요(편지는 그대로) */
function zoomPhoto(i, src) {
  if (document.querySelector(".lt-zoom")) return;
  track("rq_photo_zoom");
  const art = src ? h("img", { src, alt: "" }) : sceneArt(i, { full: true });
  const back = h("div", { class: "lt-zoom", role: "dialog", "aria-modal": "true", "aria-label": "사진" },
    h("figure", { class: "lt-zoom-photo" }, art),
    h("button", { type: "button", class: "lt-zoom-x", "aria-label": "닫기" }, icon.close(20)));
  const onKey = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); close(); } };
  const close = () => { back.classList.add("out"); document.removeEventListener("keydown", onKey, true); setTimeout(() => back.remove(), 180); };
  back.addEventListener("click", close);
  document.addEventListener("keydown", onKey, true);
  document.body.append(back);
  back.querySelector(".lt-zoom-x").focus({ preventScroll: true });
}
/** 우표 종이: 톱니 가장자리는 mask 라 그림자는 바깥 래퍼에 줘요 */
const sheet = (cls, card, ...more) => h("div", { class: "lt-sheet" + (cls ? " " + cls : "") }, card, ...more);

/* ---------- 답 그림(실험): 각자의 답을 그로롱이 그림 한 장으로 그려 줘요 ----------
 *  지금은 틀만 보는 단계라, 답 글로 장면 그림 14장 중 하나를 골라 임시로 넣어요(같은 답은 늘 같은 그림).
 *  AI 그림이 생기면 서버가 답마다 art(그림 주소)를 실어 주고, 그걸 먼저 써요 */
const ART_POOL = Array.from({ length: 14 }, (_, i) => `q${String(i + 1).padStart(2, "0")}`);
function answerArt(a) {
  if (a && a.art) return a.art;
  let n = 7;
  for (const ch of `${(a && a.id) || ""}:${(a && a.text) || ""}`) n = (n * 31 + ch.codePointAt(0)) >>> 0;
  return `/recap/img/letter/scenes/${ART_POOL[n % ART_POOL.length]}.jpg`;
}
/** 폴라로이드 한 장: 그림 + 아래 흰 여백 글. 누르면 그림을 크게 봐요 */
function artPolaroid(src, cls, ...caption) {
  const open = (e) => { e.stopPropagation(); zoomPhoto(-1, src); };
  return h("figure", { class: "lt-art" + (cls ? " " + cls : ""), role: "button", tabindex: "0", "aria-label": "그림 크게 보기", onclick: open,
    onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(e); } } },
    h("span", { class: "lt-art-pic" }, h("img", { src, alt: "", loading: "lazy", decoding: "async" })),
    caption.length ? h("figcaption", {}, ...caption) : null);
}
/** 공개 뒤 결과 보기: 스크롤하면 내 그림 → 친구 그림 → 그로롱 정리가 차례로 살며시 떠올라요.
 *  막 보낸 그림(fresh)은 제 움직임이 따로 있어서 빼요. 움직임 줄이기 설정이면 그냥 보여요 */
function revealOnScroll(root) {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const els = [...root.querySelectorAll(".lt-art:not(.fresh), .lt-friends .lt-sum:not(.fresh)")];
  if (!els.length) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in"); io.unobserve(e.target);
  }), { threshold: 0.2, rootMargin: "0px 0px -6% 0px" });
  for (const el of els) {
    const li = el.closest(".lt-art-grid > li");
    if (li && [...li.parentNode.children].indexOf(li) % 2) el.style.transitionDelay = ".12s"; // 같은 줄 오른쪽 사진은 살짝 늦게
    el.classList.add("rv");
    io.observe(el);
  }
}
/** 내 편지에 온 그림 답장: 그로롱 글 답장 위에 한 장 */
const myArt = (meId, text, fresh) => artPolaroid(answerArt({ id: meId, text }), "mine" + (fresh ? " fresh" : ""), h("span", { class: "lt-art-by" }, "그로롱이 그린 내 편지"));

/** 오늘 편지에 아직 답장을 안 보냈는지(벽난로 위 액자 · 홈 편지 알림의 빨간 점) */
export const rqTodo = (v) => !!(v.rq && v.rq.list.length && !v.rq.list[0].mine);

/** 방 아래 「크리스마스 편지함」: 오늘 편지가 맨 앞, 지난 편지는 뒤로. o = { getView, refresh } */
/** 편지함 카드 한 장(방 화면 · 편지함 전체 페이지가 같이 써요).
 *  답장 안 한 편지는 끈으로 묶인 편지 그림, 답장한 편지는 풀어서 그 질문의 장면 그림이 보여요 */
const ENV_TIED = "/recap/img/letter/envelope-growit.png";
function envCard(x, k, o) {
  return h("button", {
    type: "button", class: "rq-env" + (x.mine ? " done" : " tied") + (k === 0 ? " today" : ""),
    "aria-label": `${k === 0 ? "오늘의 편지" : dayLabel(x.openAt)}: ${x.q}${x.mine ? "" : " (아직 답장 안 함)"}`,
    onclick: () => rqLetterOpen(x.i, o),
  },
    h("span", { class: "rq-env-pic", "aria-hidden": "true" }, x.mine ? sceneArt(x.i) : h("img", { class: "rq-env-tied", src: ENV_TIED, alt: "", decoding: "async" })),
    h("small", {}, k === 0 ? "오늘의 편지" : dayLabel(x.openAt)),
    h("b", {}, x.q),
    h("span", { class: "rq-meta" }, x.mine ? (x.mine.reply ? "그로롱 답장 도착" : "답장 보냄") : "답장을 기다려요"),
    x.mine ? null : h("i", { class: "rq-dot", "aria-hidden": "true" }));
}

/** 방 화면 편지함: 최근 두 통만 나란히. 세 통이 넘으면 「전체 보기」로 편지함 페이지를 열어요 */
const RQ_ROOM_MAX = 2;
export function rqSection(v, o) {
  const list = (v.rq && v.rq.list) || [];
  if (!list.length) return null;
  const more = list.length > RQ_ROOM_MAX;
  return h("section", { class: "section rq" },
    h("div", { class: "rq-head" },
      h("h2", { class: "section-title" }, "크리스마스 편지함"),
      more ? h("button", { type: "button", class: "rq-all", onclick: () => rqListOpen(o) }, `전체 ${list.length}통`, icon.back(16)) : null),
    h("p", { class: "field-desc" }, "하루에 한 통, 그로롱이 질문을 편지로 보내요."),
    h("div", { class: "rq-frames" }, list.slice(0, RQ_ROOM_MAX).map((x, k) => envCard(x, k, o))));
}

/* ---------- 편지함 전체 페이지(?letters=1): 받은 편지를 두 줄 격자로 모두 ----------
 *  편지를 누르면 그 위에 편지 페이지가 열리고(?letters=1&letter=N), 뒤로 가면 다시 이 목록이에요 */
let listPage = null, listPushed = false, LO = null;
export const rqListIsOpen = () => !!listPage;
export function rqListOpen(o, push = true) {
  LO = o;
  const v = o.getView();
  if (!v || !v.rq || !v.rq.list.length) return;
  const url = `/r/${v.room.id}?letters=1`;
  if (push) { recapHistory.pushState(null, "", url); listPushed = true; } else recapHistory.replaceState(null, "", url);
  track("room_rq_list");
  renderList(!listPage);
}
export function rqListClose(fromBack) {
  if (!listPage) return;
  const v = LO && LO.getView();
  listPage.remove(); listPage = null;
  if (!document.querySelector(".sheet-back, .lt-page, .gacha-page, .pt-stage")) document.body.classList.remove("lock");
  if (!fromBack && v) { if (listPushed) history.back(); else recapHistory.replaceState(null, "", `/r/${v.room.id}`); }
  listPushed = false;
}
function renderList(enter) {
  const v = LO.getView();
  const list = (v && v.rq && v.rq.list) || [];
  if (!list.length) return rqListClose(false);
  if (!listPage) {
    listPage = h("div", { class: "lt-page rq-list-page", role: "dialog", "aria-modal": "true", "aria-label": "크리스마스 편지함" });
    document.body.append(listPage); document.body.classList.add("lock");
  }
  listPage.classList.toggle("enter", !!enter);
  const left = list.filter((x) => !x.mine).length;
  listPage.replaceChildren(
    h("header", { class: "lt-top" },
      h("button", { type: "button", class: "icon-btn", "aria-label": "방으로 돌아가기", onclick: () => rqListClose(false) }, icon.back(22)),
      h("b", {}, "크리스마스 편지함"),
      h("span", { class: "lt-top-space" })),
    h("main", { class: "rq-list-body" },
      h("p", { class: "rq-list-count" }, left ? `답장을 기다리는 편지 ${left}통` : "받은 편지에 모두 답장했어요"),
      h("button", { type: "button", class: "rq-all-open", onclick: () => rqAllOpen(LO) }, v.rq.open ? "모두의 편지 한 번에 읽기" : "내가 쓴 편지 한 번에 읽기"),
      h("div", { class: "rq-frames rq-grid" }, list.map((x, k) => envCard(x, k, LO)))));
}
/* ---------- 편지 모아 보기: 이 방에서 주고받은 편지를 한 화면에서 모두 읽어요(마을 우체통 · 편지함) ----------
 *  「질문별」: 질문마다 나와 친구들의 답장을 차례로 · 「친구별」: 한 사람이 쓴 편지를 모아서.
 *  공개 전에는 내 편지만 보이고 친구 편지는 봉인돼 있어요(몇 통인지만). 질문을 누르면 그 편지 페이지가 위에 열려요 */
let allPage = null, AO = null, allTab = "q";
export const rqAllIsOpen = () => !!allPage;
export function rqAllOpen(o) {
  AO = o;
  const v = o.getView();
  if (!v || !v.rq || !v.rq.list.length) return false;
  if (!allPage) {
    allPage = h("div", { class: "lt-page rq-all-page enter", role: "dialog", "aria-modal": "true", "aria-label": "크리스마스 편지 모아 보기" });
    document.body.append(allPage); document.body.classList.add("lock");
  }
  track("room_rq_all");
  loadFonts();
  renderAll();
  return true;
}
export function rqAllClose() {
  if (!allPage) return;
  allPage.remove(); allPage = null;
  if (!document.querySelector(".sheet-back, .lt-page, .gacha-page, .pt-stage")) document.body.classList.remove("lock");
}
function renderAll() {
  const v = AO.getView();
  const list = [...((v && v.rq && v.rq.list) || [])].sort((a, b) => a.i - b.i);
  if (!list.length) return rqAllClose();
  const me = myName(v), open = !!v.rq.open;
  // 편지 한 통 = { by, name, text, mine, x(질문) }
  const letters = (x) => [...(x.mine ? [{ by: v.me.id, name: me, text: x.mine.text, art: x.mine.art, mine: true, x }] : []), ...((open && x.answers) || []).map((a) => ({ by: a.id, name: a.name, text: a.text, art: a.art, mine: false, x }))];
  const all = list.flatMap(letters);
  const sealed = open ? 0 : list.reduce((n, x) => n + Math.max(0, x.count - (x.mine ? 1 : 0)), 0);
  // 사진첩처럼: 편지마다 그 답의 그림 한 장(폴라로이드) + 아래 여백에 보낸 사람 · 답. 두 줄 격자로 놓여요(누르면 그림 크게)
  const note = (l, head) => h("article", { class: "rq-all-note" }, h("p", { class: "rq-all-from" }, head), h("p", { class: "rq-all-text" }, l.text));
  const album = (ls, cap) => h("ul", { class: "lt-art-grid rq-all-album" }, ls.map((l) => h("li", {}, artPolaroid(answerArt({ id: l.by, text: l.text, art: l.art }), l.mine ? "rq-me" : "",
    h("b", { class: "lt-art-name" }, cap(l)), h("span", { class: "lt-art-text" }, l.text)))));
  const qHead = (x) => h("button", { type: "button", class: "rq-all-q", onclick: () => rqLetterOpen(x.i, AO, "keep"), "aria-label": `${x.i + 1}번째 편지 열기: ${x.q}` },
    h("small", {}, `#${x.i + 1} · ${dayLabel(x.openAt)}`), h("b", {}, x.q), h("span", { class: "rq-all-go", "aria-hidden": "true" }, icon.back(16)));
  const sealLine = (n) => h("p", { class: "rq-all-seal" }, icon.lock(14), n ? `친구들 편지 ${n}통은 모임 날 열려요` : "친구들 편지는 모임 날 열려요");
  let body;
  if (allTab === "q") {
    body = list.map((x) => {
      const ls = letters(x), hidden = open ? 0 : Math.max(0, x.count - (x.mine ? 1 : 0));
      return h("section", { class: "rq-all-day" }, qHead(x),
        ls.length ? album(ls, (l) => `From. ${l.name}${l.mine ? " (나)" : ""}`) : h("p", { class: "rq-all-empty" }, open ? "이 질문에는 아직 편지가 없어요." : "아직 이 질문에 답장하지 않았어요."),
        hidden ? sealLine(hidden) : null,
        open && x.summary ? note({ name: "그로롱", text: x.summary }, `그로롱이 정리한 ${v.room.name} 모두의 편지`) : null);
    });
  } else {
    const people = new Map();
    for (const l of all) { if (!people.has(l.by)) people.set(l.by, { name: l.name, mine: l.mine, ls: [] }); people.get(l.by).ls.push(l); }
    const order = [...people.values()].sort((a, b) => (b.mine - a.mine) || b.ls.length - a.ls.length);
    body = order.map((p) => h("section", { class: "rq-all-day" },
      h("h3", { class: "rq-all-who" }, `${p.name}${p.mine ? " (나)" : ""}`, h("small", {}, `${p.ls.length}통`)),
      album(p.ls, (l) => `#${l.x.i + 1} ${l.x.q}`)));
    if (!open) body.push(sealLine(sealed));
  }
  const tabs = h("div", { class: "rq-all-tabs", role: "tablist" }, [["q", "질문별"], ["p", "친구별"]].map(([k, t]) =>
    h("button", { type: "button", role: "tab", class: allTab === k ? "on" : "", "aria-selected": allTab === k ? "true" : "false", onclick: () => { if (allTab !== k) { allTab = k; allPage.classList.remove("enter"); renderAll(); allPage.scrollTop = 0; } } }, t)));
  allPage.replaceChildren(
    h("header", { class: "lt-top" },
      h("button", { type: "button", class: "icon-btn", "aria-label": document.querySelector(".pt-stage") ? "마을로 돌아가기" : "돌아가기", onclick: () => rqAllClose() }, icon.back(22)),
      h("b", {}, "크리스마스 편지 모아 보기"),
      h("span", { class: "lt-top-space" })),
    h("main", { class: "lt-body rq-all-body" },
      h("p", { class: "rq-all-sum" }, h("b", {}, v.room.name), ` · 질문 ${list.length}개 · 편지 ${all.length}통${sealed ? ` (봉인 ${sealed}통)` : ""}`),
      tabs, body));
}
/** 편지 주소: 편지함 페이지 위에서 열었으면 목록 주소를 같이 남겨요(뒤로 가면 목록) */
const letterUrl = (id, i) => `/r/${id}?${listPage ? "letters=1&" : ""}letter=${i}`;

/* ---------- 편지 페이지 ---------- */
let page = null, pushed = false, keep = false, cur = -1, O = null;

export const rqLetterIsOpen = () => !!page;

/** 편지 페이지 열기. push: 뒤로 가기로 닫히게 주소를 하나 쌓아요(주소로 바로 들어왔으면 false).
 *  "keep": 주소를 건드리지 않아요(마을 우체통처럼 다른 화면 위에 잠깐 띄울 때) */
export function rqLetterOpen(i, o, push = true) {
  O = o;
  const v = o.getView();
  const list = (v && v.rq && v.rq.list) || [];
  if (!list.length) return;
  const x = list.find((y) => y.i === i) || list[0];
  cur = x.i;
  const url = letterUrl(v.room.id, cur);
  keep = push === "keep";
  if (keep) pushed = false;
  else if (push) { recapHistory.pushState(null, "", url); pushed = true; } else recapHistory.replaceState(null, "", url);
  track("room_rq_open");
  loadFonts();
  render({ enter: true });
}

/** 닫기. fromBack: 뒤로 가기로 이미 주소가 바뀌었어요 */
export function rqLetterClose(fromBack) {
  if (!page) return;
  const v = O && O.getView();
  page.remove(); page = null;
  if (!document.querySelector(".sheet-back, .gacha-page, .pt-stage, .rq-list-page, .rq-all-page")) document.body.classList.remove("lock"); // 마을 · 파티 방 · 편지함 · 모아 보기 위에서 열었으면 잠금은 그대로
  if (!fromBack && v && !keep) { if (pushed) history.back(); else recapHistory.replaceState(null, "", listPage ? `/r/${v.room.id}?letters=1` : `/r/${v.room.id}`); }
  if (listPage) renderList(false); // 답장한 편지는 목록에서도 풀린 그림으로
  if (allPage) renderAll(); // 모아 보기에도 방금 쓴 답장이 보여요
  pushed = false; keep = false;
}

function pick(i) {
  const v = O.getView();
  cur = i;
  if (!keep) recapHistory.replaceState(null, "", letterUrl(v.room.id, i));
  render({});
  page.scrollTop = 0;
}

/** st = { enter, editing, sending: 보내는 중인 글, fresh: 방금 도착한 답장 } */
function render(st) {
  const v = O.getView();
  const list = (v && v.rq && v.rq.list) || [];
  const x = list.find((y) => y.i === cur);
  if (!x) return rqLetterClose(false);
  if (!page) {
    page = h("div", { class: "lt-page", role: "dialog", "aria-modal": "true", "aria-label": "크리스마스 편지" });
    document.body.append(page); document.body.classList.add("lock");
  }
  page.classList.toggle("enter", !!st.enter);
  const meName = myName(v);
  const ordered = [...list].sort((a, b) => a.i - b.i);
  const mine = st.sending ? { text: st.sending, reply: null } : x.mine;

  const top = h("header", { class: "lt-top" },
    h("button", { type: "button", class: "icon-btn", "aria-label": keep ? "마을로 돌아가기" : "방으로 돌아가기", onclick: () => rqLetterClose(false) }, icon.back(22)),
    h("b", {}, "크리스마스 편지"),
    h("span", { class: "lt-top-space" }));
  const days = ordered.length > 1 ? h("nav", { class: "lt-days", "aria-label": "편지 고르기" }, ordered.map((y) => h("button", {
    type: "button", class: "lt-day" + (y.i === cur ? " on" : ""), "aria-current": y.i === cur ? "true" : null,
    "aria-label": `${y.i + 1}번째 편지${y.mine ? "" : ", 아직 답장 안 함"}`, onclick: () => { if (y.i !== cur) pick(y.i); },
  }, `#${y.i + 1}`, y.mine ? null : h("i", { "aria-hidden": "true" })))) : null;

  // 답장은 질문 편지의 접힌 아랫단을 펼쳐서 써요. 다 쓴 뒤에도 펼친 채로 두고, 그로롱 답장은 그 아래 와요
  let ask, body;
  if (!mine || st.editing) { ask = null; body = writeForm(v, x, meName, st); }
  else {
    ask = tagCard(v, x, meName, [h("p", { class: "lt-tag-lines lt-tag-text" }, mine.text),
      sign(meName, st.sending ? null : h("button", { type: "button", class: "lt-tag-edit", onclick: () => render({ editing: true }) }, "고쳐 쓰기"))], { answered: true });
    body = h("div", { class: "lt-thread" },
      st.sending
        ? h("div", { class: "lt-typing", role: "status" }, h("span", { class: "lt-dots", "aria-hidden": "true" }, h("i"), h("i"), h("i")), "편지를 부치고 있어요")
        // 내 편지엔 그림 한 장. 그로롱 글 답장은 공개 뒤 모두의 편지를 정리해서 와요(힘든 마음이 담긴 편지에만 바로 돌봄 답장)
        : [myArt(v.me.id, mine.text, st.fresh), mine.reply ? replyCard(meName, mine.reply, st.fresh) : null]);
  }

  page.replaceChildren(...[top, days].filter(Boolean), // 편지가 한 통뿐이면 날짜 줄(days)이 없어요. null 을 그대로 넣으면 글자 "null" 이 찍혀요
    h("main", { class: "lt-body" },
      ask, body, friends(v, x, !!mine)));
  if (v.rq.open) revealOnScroll(page);
  if (days) requestAnimationFrame(() => days.querySelector(".on")?.scrollIntoView({ inline: "center", block: "nearest" }));
}

/** 그로롱이 보낸 질문 편지: 지붕 모양 꼬리표 편지지(윗단 그림은 growit 편지지).
 *  지붕 안에 어느 방에서 온 편지인지(작게)와 받는 사람(To.)을 써요. 사진은 그날 질문을 기본 그로롱이 연기하는 장면
 *  flap = null 이면 아랫단이 뒤로 접혀 있어요. 답장할 땐 아랫단을 펼쳐 그 안에 flap(글칸·서명)을 넣어요
 *  o.unfold: 펼치는 움직임을 보여 줘요(처음 펼칠 때만) · o.answered: 답장을 쓴 뒤라 장면 사진을 안 붙여요 */
const TAG_TOP = "/recap/img/letter/tag-top.png";
function tagCard(v, x, meName, flap, o = {}) {
  return h("div", { class: "lt-tag" + (flap ? " open" : "") + (o.unfold ? " unfold" : "") },
    h("article", { class: "lt-tag-paper" },
      h("div", { class: "lt-tag-head" }, h("img", { class: "lt-tag-top", src: TAG_TOP, alt: "" }),
        h("p", { class: "lt-tag-src" }, `${v.room.name}에서 온 편지`),
        h("p", { class: "lt-tag-to" }, h("i", {}, "To."), ` ${meName}`)),
      h("h2", { class: "lt-tag-lines lt-tag-q" }, x.q),
      h("p", { class: "lt-tag-sign lt-tag-dated" }, h("span", { class: "lt-tag-date" }, h("span", { class: "sr-only" }, `${x.i + 1}번째 편지, `), dateLine(x.openAt)))),
    flap ? h("div", { class: "lt-tag-flap" }, ...flap) : h("span", { class: "lt-tag-fold", "aria-hidden": "true" }),
    o.answered ? null : scenePhoto(x)); // 답장을 쓰면 장면 사진은 떼요(그 자리엔 아래 「그로롱이 그린 내 편지」가 와요)
}
/** 편지 아랫단 맨 끝 줄: 글자 수나 고쳐 쓰기만(보낸 사람은 위 To 와 겹쳐서 적지 않아요). 둘 다 없으면 줄도 없어요 */
const sign = (name, side) => (side ? h("div", { class: "lt-tag-sign foot" }, side) : null);
const typing = (msg = "편지를 부치고 있어요") => h("div", { class: "lt-typing", role: "status" }, h("span", { class: "lt-dots", "aria-hidden": "true" }, h("i"), h("i"), h("i")), msg);
function replyCard(meName, text, fresh, cls = "") {
  return sheet("lt-reply" + (fresh ? " fresh" : "") + cls, h("article", { class: "lt-card" },
    photo(FACE, " small"),
    h("p", { class: "lt-to" }, `To. ${meName}`),
    h("p", { class: "lt-text lt-lined" }, text),
    h("p", { class: "lt-from" }, "From. 그로롱")));
}
const myName = (v) => (v.members.find((m) => m.id === v.me.id) || v.me || {}).name || "나";

/* ---------- 홈 편지 팝업: 딤 위에 편지를 바로 펼쳐 읽고, 그 자리에서 답장해요 ----------
 *  위에 어느 방에서 온 편지인지 적어요. items = [{ id, i, v }] (v: 홈이 이미 불러 둔 방 정보)
 *  o = { onAnswered(item), onRoom(item) } */
export function rqLetterPop(items, o = {}) {
  if (!items.length) return;
  loadFonts();
  let k = 0;
  const back = h("div", { class: "lt-pop-back", role: "dialog", "aria-modal": "true", "aria-label": "크리스마스 편지" });
  const onKey = (e) => { if (e.key === "Escape") close(); };
  const close = () => {
    back.remove(); document.removeEventListener("keydown", onKey);
    if (!document.querySelector(".sheet-back, .lt-page, .gacha-page, .pt-stage")) document.body.classList.remove("lock");
  };
  back.addEventListener("click", (e) => { if (e.target === back) close(); });
  document.addEventListener("keydown", onKey);
  document.body.append(back); document.body.classList.add("lock");
  track("home_letter_pop");

  /** st = { mode: "read" | "write" | "sending" | "done", text, reply } */
  const draw = (st = { mode: "read" }) => {
    const it = items[k], v = it.v;
    const x = v.rq.list.find((y) => y.i === it.i) || v.rq.list[0];
    const me = myName(v);
    // 어느 방에서 온 편지인지는 편지지 지붕 안(To. 위)에 적어요
    const head = h("div", { class: "lt-pop-head" },
      h("button", { type: "button", class: "lt-pop-x", "aria-label": "닫기", onclick: close }, icon.close(18)));
    let rest;
    if (st.mode === "read") {
      rest = [tagCard(v, x, me, null), h("button", { type: "button", class: "lt-pop-cta", onclick: () => { track("home_letter_write"); draw({ mode: "write" }); } },
        "편지로 답장하기", svgEl('<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'))];
    } else if (st.mode === "write") {
      const box = h("textarea", { class: "lt-tag-lines lt-tag-input", rows: "4", maxlength: "200", placeholder: "그로롱에게 답장을 적어 주세요", "aria-label": "답장 쓰기" });
      if (st.text) box.value = st.text;
      const count = h("span", { class: "lt-count" }, `${box.value.length}/200`);
      // 아무것도 안 적었으면(공백만 있어도) 보내기 버튼은 꺼 둬요
      const send = h("button", { type: "submit", class: "btn lg primary block", disabled: !box.value.trim() }, icon.pen(16), "편지 보내기");
      box.addEventListener("input", () => { count.textContent = `${box.value.length}/200`; send.disabled = !box.value.trim(); });
      const form = h("form", { class: "lt-write", onsubmit: async (e) => {
        e.preventDefault();
        const text = box.value.trim();
        if (!text) return box.focus();
        draw({ mode: "sending", text });
        try {
          const r = await api(null, { roomId: v.room.id, body: { action: "rq", roomId: v.room.id, q: x.i, text } });
          track("room_rq_answer");
          if (o.onAnswered) o.onAnswered(it);
          if (back.isConnected) draw({ mode: "done", text, reply: r.reply });
          if (r && r.onlyMe) toast("이 편지는 나만 볼 수 있게 두었어요");
        } catch (err) {
          toast(err.message || "보내지 못했어요. 잠시 뒤 다시 해 주세요.");
          if (back.isConnected) draw({ mode: "write", text });
        }
      } },
        tagCard(v, x, me, [box, sign(me, count)], { unfold: !st.text }),
        send);
      rest = [form];
      setTimeout(() => { if (!box.isConnected) return; form.scrollIntoView({ block: "end", behavior: "smooth" }); box.focus({ preventScroll: true }); }, st.text ? 60 : 650);
    } else if (st.mode === "sending") {
      rest = [tagCard(v, x, me, [h("p", { class: "lt-tag-lines lt-tag-text" }, st.text), sign(me)], { answered: true }), typing()];
    } else {
      const next = k + 1 < items.length;
      rest = [
        tagCard(v, x, me, [h("p", { class: "lt-tag-lines lt-tag-text" }, st.text), sign(me)], { answered: true }),
        myArt(v.me.id, st.text, true),
        st.reply ? replyCard(me, st.reply, true) : null, // 돌봄 답장만(힘든 마음이 담긴 편지)
        friends(v, x, true),
        h("button", { type: "button", class: "lt-pop-cta", onclick: () => { if (next) { k += 1; draw(); back.scrollTop = 0; } else close(); } }, next ? `다음 편지 읽기 (${items.length - k - 1}통 더)` : "닫기"),
        o.onRoom ? h("button", { type: "button", class: "lt-pop-link", onclick: () => { close(); o.onRoom(it); } }, `${v.room.name} 방에서 보기`) : null,
      ];
    }
    // 질문 편지는 늘 한 장만: 읽을 땐 아랫단이 접혀 있고, 답장부터는 펼친 아랫단에 내 글이 남아요
    back.replaceChildren(h("div", { class: "lt-pop" }, head, ...rest));
    if (v.rq.open) revealOnScroll(back);
  };
  draw();
}

function writeForm(v, x, meName, st) {
  const box = h("textarea", { class: "lt-tag-lines lt-tag-input", rows: "5", maxlength: "200", placeholder: "그로롱에게 답장을 적어 주세요", "aria-label": "답장 쓰기" });
  if (x.mine) box.value = x.mine.text;
  const count = h("span", { class: "lt-count" }, `${box.value.length}/200`);
  const btn = h("button", { type: "submit", class: "btn lg primary block", disabled: !box.value.trim() }, icon.pen(16), x.mine ? "고쳐 보내기" : "편지 보내기");
  box.addEventListener("input", () => { count.textContent = `${box.value.length}/200`; btn.disabled = !box.value.trim(); }); // 빈 답장은 못 보내요
  const form = h("form", { class: "lt-write", onsubmit: async (e) => {
    e.preventDefault();
    const text = box.value.trim();
    if (!text) return box.focus();
    btn.disabled = true;
    const editing = !!x.mine;
    render({ sending: text });
    try {
      const r = await api(null, { roomId: v.room.id, body: { action: "rq", roomId: v.room.id, q: x.i, text } });
      track(editing ? "room_rq_edit" : "room_rq_answer");
      await O.refresh();
      if (page) render({ fresh: true });
      if (r && r.onlyMe) toast("이 편지는 나만 볼 수 있게 두었어요");
    } catch (err) {
      toast(err.message || "보내지 못했어요. 잠시 뒤 다시 해 주세요.");
      if (page) { render({ editing: true }); const b = page.querySelector(".lt-tag-input"); if (b) b.value = text; }
    }
  } },
    tagCard(v, x, meName, [box, sign(meName, count)], { unfold: !x.mine, answered: !!x.mine }),
    btn,
    st.editing && x.mine ? h("button", { type: "button", class: "btn lg ghost block", onclick: () => render({}) }, "취소") : null);
  setTimeout(() => { if (box.isConnected && matchMedia("(hover: hover)").matches) box.focus(); }, 300);
  return form;
}

/** 친구들 편지: 공개 전에는 봉인(몇 통인지만), 공개 뒤에는 모두 */
/** 공개 뒤 친구들 사진 아래: 그로롱이 모두의 편지를 모아 정리한 한 통(To. 방 이름).
 *  아직 정리가 없으면 그 자리에서 부탁하고(rq_sum), 오면 그 자리에 끼워요 */
const sumAsked = new Map(); // "방:질문" → Promise(같은 화면에서 여러 번 부탁하지 않게)
function summaryCard(v, x) {
  const to = `${v.room.name} 모두`;
  if (x.summary) return replyCard(to, x.summary, false, " lt-sum");
  if (!x.canSum) return null;
  const slot = h("div", { class: "lt-sum-slot" }, typing("그로롱이 모두의 편지를 정리하고 있어요"));
  const key = `${v.room.id}:${x.i}`;
  if (!sumAsked.has(key)) sumAsked.set(key, api(null, { roomId: v.room.id, body: { action: "rq_sum", roomId: v.room.id, q: x.i } }).catch(() => null));
  sumAsked.get(key).then((r) => {
    if (!slot.isConnected) return;
    if (r && r.summary) { x.summary = r.summary; slot.replaceWith(replyCard(to, r.summary, true, " lt-sum")); track("room_rq_sum"); }
    else { sumAsked.delete(key); slot.remove(); }
  });
  return slot;
}

function friends(v, x, sent) {
  if (v.rq.open) {
    const list = x.answers || [];
    return h("section", { class: "lt-friends" },
      h("h3", {}, "친구들의 편지"),
      // 같은 질문, 다른 그림: 친구마다 답 그림 한 장 + 이름과 답(답이 달라도 나란히 놓여 한눈에 비교돼요)
      list.length ? h("ul", { class: "lt-art-grid" }, list.map((a) => h("li", {}, artPolaroid(answerArt(a), "",
        h("b", { class: "lt-art-name" }, `From. ${a.name}`), h("span", { class: "lt-art-text" }, a.text)))))
        : h("p", { class: "muted" }, "이 편지에는 친구들 답장이 없어요."),
      summaryCard(v, x));
  }
  const n = Math.max(0, x.count - (x.mine ? 1 : 0));
  const meet = v.room.meetAt;
  return h("div", { class: "lt-seal" + (sent ? "" : " quiet") },
    h("span", { class: "lt-wax", "aria-hidden": "true" }, icon.lock(16)),
    h("p", {},
      h("b", {}, n ? `친구들 편지 ${n}통은 봉인돼 있어요` : "친구들 편지는 봉인돼 있어요"),
      h("span", {}, meet ? `${meetLabel(meet)} 모임 날 한꺼번에 열리고, 마을 우체통에서도 볼 수 있어요.` : "모임 날 한꺼번에 열리고, 마을 우체통에서도 볼 수 있어요.")));
}
