import { recapFetch } from "./growit-host.js";
// 화면 만들기 도우미: h(), 아이콘, 토스트, 바텀시트, 이벤트 기록
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style" && typeof v === "object") { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith("--")) el.style.setProperty(sk, String(sv)); else el.style[sk] = sv; } }
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "html") el.innerHTML = v;
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : String(kid)); // 글은 언제나 글자로만 넣어요(사용자 글이 코드로 실행되지 않게). 아이콘은 SVG 요소예요
  }
  return el;
}

// 아이콘은 이 파일 안의 고정된 모양(d)으로만 만든 SVG 요소예요. 사용자 글은 여기로 들어오지 않아요
const svg = (d, s = 20, w = 2) => {
  const t = document.createElement("template");
  t.innerHTML = `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  return t.content.firstElementChild;
};
export const icon = {
  back: (s) => svg('<path d="M15 18l-6-6 6-6"/>', s),
  reply: (s) => svg('<path d="M4 5v5a4 4 0 0 0 4 4h12"/><path d="M16 10l4 4-4 4"/>', s), // 추천 답변 앞 화살표
  up: (s) => svg('<path d="M12 19V5M6 11l6-6 6 6"/>', s, 2.2),
  close: (s) => svg('<path d="M18 6L6 18M6 6l12 12"/>', s),
  plus: (s) => svg('<path d="M12 5v14M5 12h14"/>', s),
  check: (s) => svg('<path d="M20 6L9 17l-5-5"/>', s, 2.5),
  photo: (s) => svg('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>', s),
  chat: (s) => svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>', s),
  spark: (s) => svg('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 3v4M17 5h4"/>', s),
  pen: (s) => svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', s),
  lock: (s) => svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', s),
  unlock: (s) => svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>', s),
  copy: (s) => svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>', s),
  paste: (s) => svg('<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M9 11h6M9 15h4"/>', s),
  external: (s) => svg('<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', s),
  share: (s) => svg('<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12M7 8l5-5 5 5"/>', s),
  download: (s) => svg('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 21h16"/>', s),
  play: (s) => svg('<path d="M7 4l13 8-13 8z" fill="currentColor"/>', s),
  pause: (s) => svg('<path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor"/>', s),
  sound: (s) => svg('<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>', s),
  mute: (s) => svg('<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>', s),
  heart: (s) => svg('<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>', s),
  calendar: (s) => svg('<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>', s),
  bell: (s) => svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>', s),
  gear: (s) => svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>', s),
  trash: (s) => svg('<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>', s),
};

let toastTimer;
export function toast(msg, ms = 2400) {
  let el = document.getElementById("toast");
  if (!el) { el = h("div", { id: "toast", class: "toast", role: "status", "aria-live": "polite" }); document.body.append(el); }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

/** 바텀시트. 열면 { el, body, close } 를 돌려줘요 */
// 같은 시트가 겹쳐 뜨지 않게: 제목이 같은 시트가 이미 떠 있으면 예전 것은 바로 닫고 새로 하나만 띄워요(캐릭터를 여러 번 눌러도 「내 정보」는 하나)
const openSheets = new Map(); // 제목 → 닫기
export const sheetOpen = () => openSheets.size > 0;
export function sheet({ title, sub, onClose, wide = false } = {}) {
  const dupKey = title || "";
  if (openSheets.has(dupKey)) openSheets.get(dupKey)(true);
  const body = h("div", { class: "sheet-body" });
  const closeBtn = h("button", { class: "icon-btn", "aria-label": "닫기", onclick: () => close() }, icon.close(22));
  const panel = h("div", { class: "sheet" + (wide ? " wide" : ""), role: "dialog", "aria-modal": "true", "aria-label": title || "" },
    h("div", { class: "sheet-grip", "aria-hidden": "true" }),
    h("div", { class: "sheet-head" }, h("div", {}, title ? h("h2", {}, title) : null, sub ? h("p", { class: "sheet-sub" }, sub) : null), closeBtn),
    body);
  const back = h("div", { class: "sheet-back", onclick: (e) => { if (e.target === back) close(); } }, panel);
  document.body.append(back);
  document.body.classList.add("lock");
  requestAnimationFrame(() => back.classList.add("open"));
  const prevFocus = document.activeElement;
  setTimeout(() => closeBtn.focus({ preventScroll: true }), 50);
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  // 키보드가 올라오면(폰에서 글을 쓸 때) 시트를 보이는 화면 맨 아래(키보드 바로 위)에 붙이고,
  // 그 아래 빈틈은 시트 색으로 덮어요. 안 그러면 iOS 에서 시트와 키보드 사이로 뒤 화면이 비쳐 보여요
  const vv = window.visualViewport;
  const fit = () => {
    const kb = !!vv && vv.scale < 1.05 && document.documentElement.clientHeight - vv.height > 120; // 손가락으로 확대한 건 키보드로 치지 않아요
    back.classList.toggle("kb", kb);
    back.style.top = kb ? `${vv.offsetTop}px` : "";
    back.style.height = kb ? `${vv.height}px` : "";
    back.style.bottom = kb ? "auto" : "";
    panel.style.boxShadow = kb ? `0 60vh 0 0 ${getComputedStyle(panel).backgroundColor}` : "";
  };
  vv?.addEventListener("resize", fit); vv?.addEventListener("scroll", fit);
  let closed = false;
  function close(now = false) {
    if (closed) return; closed = true;
    if (openSheets.get(dupKey) === close) openSheets.delete(dupKey);
    document.removeEventListener("keydown", onKey);
    vv?.removeEventListener("resize", fit); vv?.removeEventListener("scroll", fit);
    back.classList.remove("open");
    const gone = () => { back.remove(); if (!document.querySelector(".sheet-back")) document.body.classList.remove("lock"); if (!now) prevFocus?.focus?.({ preventScroll: true }); };
    if (now === true) gone(); else setTimeout(gone, 220);
    onClose?.();
  }
  openSheets.set(dupKey, close);
  return { el: panel, body, close };
}

// 연속 클릭 막기: 같은 버튼을 0.6초 안에 또 누르면 두 번째는 무시해요(저장 · 보내기 · 만들기가 두 번 되거나 창이 두 번 뜨지 않게).
// 빠르게 여러 번 눌러야 하는 버튼은 data-rapid 를 붙이면 빠져요
const lastTap = new WeakMap();
if (typeof document !== "undefined") document.addEventListener("click", (e) => {
  const b = e.target && e.target.closest && e.target.closest("button, [role=button], a.btn");
  if (!b || b.hasAttribute("data-rapid")) return;
  const now = performance.now(), prev = lastTap.get(b) || -1e9;
  lastTap.set(b, now);
  if (now - prev < 600) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

const sent = new Set();
export function track(e, once = false) {
  if (once) { if (sent.has(e)) return; sent.add(e); }
  try {
    const body = JSON.stringify({ e });
    recapFetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  } catch { /* 기록 실패는 무시 */ }
}

export const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
