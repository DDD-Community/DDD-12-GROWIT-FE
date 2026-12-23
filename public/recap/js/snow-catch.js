// 홈 눈송이 잡기: 홈 화면에 큰 눈송이가 가끔 내려와요. 눌러서 잡고, SNOW_GOAL 개를 모으면 Recap(릴스) 1회권을 받아요.
// 잡은 수는 이 폰에만 세요. 서버는 1회권을 기기마다 하루 한 장까지만 줘요(api/video.js ?snow=1). 1회권은 하루 한도를 다 쓴 뒤에 써요
import { h, toast, track } from "./dom.js";
import { REELS_PER_DAY } from "./video-input.js";
import { recapFetch } from "./growit-host.js";
import { deviceId } from "./device-id.js";

export const SNOW_GOAL = 100;
const KEY = "growit-snow-v1";
const MAX_ON_SCREEN = 3, EVERY_MS = 1700;
const DONE_MSG = "1회권은 하루에 한 장까지 받을 수 있어요. 모은 눈송이는 그대로 있어서, 내일 하나만 더 잡으면 받아요.";

const FLAKE = '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">'
  + '<path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5"/>'
  + '<path d="M9.6 4.4 12 6.6l2.4-2.2M9.6 19.6 12 17.4l2.4 2.2M4.1 10.3l3.1 1-.7-3.2M19.9 13.7l-3.1-1 .7 3.2M4.1 13.7l3.1-1-.7 3.2M19.9 10.3l-3.1 1 .7-3.2"/></g></svg>';
const svg = (cls) => { const t = document.createElement("template"); t.innerHTML = FLAKE; const el = t.content.firstChild; el.setAttribute("class", cls); return el; };

const load = () => { try { const n = JSON.parse(localStorage.getItem(KEY) || "{}").n; return Number.isInteger(n) ? Math.max(0, Math.min(SNOW_GOAL, n)) : 0; } catch { return 0; } };
const save = (n) => { try { localStorage.setItem(KEY, JSON.stringify({ n })); } catch { /* 저장이 막혀도 이번 화면에선 세요 */ } };

/** main 위에 눈송이 층과 모은 수 칩을 붙여요. main 이 화면에서 빠지면 저절로 멈춰요 */
export function mountSnowCatch(main) {
  let n = load(), busy = false, doneDay = ""; // doneDay: 1회권을 이미 받은 날(한국 날짜). 날이 바뀌면 다시 받아요
  const kstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const done = () => doneDay === kstDay();
  const num = h("b", {}, String(n));
  const chip = h("button", { type: "button", class: "snow-count", "aria-label": `눈송이 ${n}개 모음, ${SNOW_GOAL}개면 Recap 1회권`, onclick: () => toast(done() ? DONE_MSG : `눈송이 ${SNOW_GOAL}개를 모으면 Recap 1회권을 받아요`) },
    svg("snow-count-ico"), num, h("small", {}, `/${SNOW_GOAL}`));
  const layer = h("div", { class: "snow-catch", "aria-hidden": "true" });
  main.append(layer, chip);
  const paint = () => { num.textContent = String(n); chip.setAttribute("aria-label", `눈송이 ${n}개 모음, ${SNOW_GOAL}개면 Recap 1회권`); chip.classList.toggle("full", n >= SNOW_GOAL); };
  paint();

  async function claim() {
    if (busy) return;
    busy = true;
    try {
      const r = await recapFetch(`/api/video?snow=1&device=${deviceId()}`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (r.ok) { n = 0; save(n); paint(); track("snow_ticket"); toast(`Recap 1회권을 받았어요! 하루 ${REELS_PER_DAY}개를 다 만든 뒤에 쓸 수 있어요`, 3200); }
      else if (r.status === 429) { doneDay = kstDay(); toast(DONE_MSG, 3600); }
      else toast("1회권을 받지 못했어요. 눈송이를 하나 더 잡으면 다시 받아 볼게요.");
    } catch { toast("1회권을 받지 못했어요. 눈송이를 하나 더 잡으면 다시 받아 볼게요."); }
    busy = false;
  }

  function catchIt(el, e) {
    if (el.classList.contains("got")) return;
    e.preventDefault(); e.stopPropagation();
    el.classList.add("got");
    setTimeout(() => el.remove(), 420);
    if (n < SNOW_GOAL) {
      n += 1; save(n); paint();
      if (n === 1) track("snow_first");
      const box = layer.getBoundingClientRect(), r = el.getBoundingClientRect();
      const plus = h("span", { class: "snow-plus", style: { left: `${r.left - box.left + r.width / 2}px`, top: `${r.top - box.top}px` } }, "+1");
      layer.append(plus); setTimeout(() => plus.remove(), 800);
      chip.classList.remove("bump"); void chip.offsetWidth; chip.classList.add("bump");
    }
    if (n >= SNOW_GOAL && !done()) claim();
  }

  function spawn() {
    if (!layer.isConnected) return clearInterval(timer);
    if (document.hidden || document.querySelector(".sheet-back, .lt-pop-back, .lt-page, .rv-back")) return;
    if (layer.querySelectorAll(".snow-flake:not(.got)").length >= MAX_ON_SCREEN) return;
    const size = 30 + Math.random() * 14, dur = 7 + Math.random() * 4;
    const el = h("button", { type: "button", class: "snow-flake", tabindex: "-1",
      style: { left: `${6 + Math.random() * 84}%`, width: `${size}px`, height: `${size}px`, "--dur": `${dur.toFixed(1)}s`, "--sway": `${(Math.random() * 40 - 20).toFixed(0)}px`, "--spin": `${Math.random() < 0.5 ? -1 : 1}` } },
      svg("snow-flake-ico"));
    el.addEventListener("pointerdown", (e) => catchIt(el, e));
    el.addEventListener("animationend", (e) => { if (e.animationName === "snow-fall") el.remove(); });
    layer.append(el);
  }
  const timer = setInterval(spawn, EVERY_MS);
  setTimeout(spawn, 600);
}
