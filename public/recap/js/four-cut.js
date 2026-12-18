/* 우리 방 네컷: 방 질문 4개의 장면을 사진관 네컷 한 줄(세로 1:3)로 굽고 저장해요.
 * 장면 그림은 지금은 편지 장면(rq-scene.js)을 그대로 써요. 나중에 AI 가 그린 방 장면 주소로 바꿔 끼우면 돼요.
 * cuts = [{ i, label, src? }] (i: 질문 번호 0~13, src: 장면 그림 주소, 없으면 질문 번호로 찾아요) */
import { sceneSrc, sceneCanvas, spriteReady } from "./rq-scene.js";
import { h, icon, toast, track } from "./dom.js";

/* 기준 크기(1배): 2×6인치 사진관 스트립 비율. 저장은 SCALE 배로 구워요 */
const W = 300, H = 900, PAD = 16, GAP = 8, CELL_W = W - PAD * 2, CELL_H = Math.round(CELL_W * 0.75), SCALE = 4;
const FOOT_Y = PAD + CELL_H * 4 + GAP * 3;

/* 틀 세 가지: 사진관 기본(검정) · 편지지(크림) · 크리스마스(초록, 기본으로 써요) */
export const FOUR_CUT_THEMES = {
  classic: { name: "사진관", frame: "#141414", ink: "#f4f1ea", sub: "rgba(244,241,234,.6)", tag: "#f4f1ea", tagInk: "#141414" },
  paper: { name: "편지지", frame: "#f5f1ef", ink: "#4a3a2c", sub: "#8a6e55", tag: "#fffdf8", tagInk: "#4a3a2c", rule: "rgba(138,110,85,.35)" },
  xmas: { name: "크리스마스", frame: "#1d3a25", ink: "#f6efe0", sub: "rgba(246,239,224,.62)", tag: "#a3262b", tagInk: "#f6efe0", snow: true },
};

const FONTS = "https://fonts.googleapis.com/css2?family=Nanum+Gothic+Coding:wght@400;700&family=Nanum+Myeongjo:wght@400;700&family=Nanum+Pen+Script&display=swap";
/* 장면(최대 100KB)·그로롱(214KB) 다섯 장 약 610KB 는 느린 망(1.6Mbps)에서 3초쯤 걸려요. 넉넉히 8초 넘으면 null 로 끝내
 * 코드 장면으로 바꿔요(뒤늦은 onload 는 이미 끝난 Promise 라 무시돼요) */
export const IMG_WAIT_MS = 8000;
export const loadImg = (src) => new Promise((ok) => {
  const img = new Image(); img.decoding = "async"; img.onload = () => ok(img); img.onerror = () => ok(null); img.src = src;
  setTimeout(() => ok(null), IMG_WAIT_MS);
});

async function ready() {
  if (!document.getElementById("lt-fonts")) {
    const l = document.createElement("link"); l.id = "lt-fonts"; l.rel = "stylesheet"; l.href = FONTS; document.head.append(l);
  }
  if (!document.fonts) return;
  await Promise.race([
    Promise.all(["28px 'Great Vibes'", "16px 'Nanum Pen Script'", "11px 'Nanum Gothic Coding'"].map((f) => document.fonts.load(f).catch(() => null))),
    new Promise((ok) => setTimeout(ok, 2500)),
  ]);
}

/** 장면 하나를 그릴 수 있는 그림(img 또는 canvas)으로 */
async function sceneImage(cut) {
  const src = cut.src || sceneSrc(cut.i);
  if (src) { const img = await loadImg(src); if (img) return img; }
  await Promise.race([spriteReady(), new Promise((ok) => setTimeout(ok, 3000))]); // 캔버스는 화면에 안 붙어서 그림이 늦게 오면 다시 칠하지 않아요
  const c = sceneCanvas(cut.i);
  await new Promise((ok) => setTimeout(ok, 600)); // 코드 장면: 그로롱 그림이 오고 한 번 더 칠할 시간
  return c;
}

/** 칸을 꽉 채우게 가운데를 잘라 그려요(object-fit: cover) */
function cover(g, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k;
  g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function rounded(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/* 크리스마스 틀의 눈송이: 매번 같은 자리에 오게 고정된 난수 */
function snow(g, color) {
  let s = 7;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  g.fillStyle = color;
  for (let k = 0; k < 70; k++) {
    const x = rnd() * W, y = rnd() * FOOT_Y, r = .6 + rnd() * 1.4; // 아래 글씨 띠에는 눈을 뿌리지 않아요
    g.globalAlpha = .25 + rnd() * .45; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

/**
 * 네컷 한 장을 canvas 로 구워요.
 * o = { cuts, room, date, theme }  room: 방 이름, date: "2026. 12. 25" 같은 글
 */
export async function drawFourCut(o) {
  const t = FOUR_CUT_THEMES[o.theme] || FOUR_CUT_THEMES.xmas; // 기본: 크리스마스 틀
  const cuts = (o.cuts || []).slice(0, 4);
  const [, imgs, grorong] = await Promise.all([ready(), Promise.all(cuts.map(sceneImage)), loadImg("/recap/img/grorong/grorong-3d.webp")]);

  const c = document.createElement("canvas");
  c.width = W * SCALE; c.height = H * SCALE;
  const g = c.getContext("2d");
  g.scale(SCALE, SCALE);
  g.fillStyle = t.frame; g.fillRect(0, 0, W, H);
  if (t.snow) snow(g, "#fff");

  cuts.forEach((cut, k) => {
    const x = PAD, y = PAD + k * (CELL_H + GAP);
    g.save(); rounded(g, x, y, CELL_W, CELL_H, 3); g.clip();
    g.fillStyle = "#ddd"; g.fillRect(x, y, CELL_W, CELL_H);
    if (imgs[k]) cover(g, imgs[k], x, y, CELL_W, CELL_H);
    g.restore();
    if (t.rule) { g.strokeStyle = t.rule; g.lineWidth = 1; rounded(g, x + .5, y + .5, CELL_W - 1, CELL_H - 1, 3); g.stroke(); }
    // 칸 왼쪽 위 질문 쪽지: 번호 + 짧은 질문
    if (cut.label) {
      g.font = "15px 'Nanum Pen Script', cursive";
      const text = `${String(k + 1).padStart(2, "0")}  ${cut.label}`;
      const tw = Math.min(g.measureText(text).width, CELL_W - 36);
      g.save(); g.translate(x + 8, y + 8); g.rotate(-.025);
      g.fillStyle = t.tag; rounded(g, 0, 0, tw + 14, 21, 3); g.fill();
      g.fillStyle = t.tagInk; g.textBaseline = "middle"; g.fillText(text, 7, 11.5, CELL_W - 36);
      g.restore();
    }
  });

  // 아래 띠: 그로롱 · GROWIT · 방 이름과 날짜
  const fy = FOOT_Y, fh = H - FOOT_Y;
  if (grorong) {
    const gh = 54, gw = gh * (grorong.naturalWidth / grorong.naturalHeight);
    g.drawImage(grorong, W - PAD - gw + 4, fy + (fh - gh) / 2 + 2, gw, gh);
  }
  g.fillStyle = t.ink; g.textBaseline = "alphabetic"; g.textAlign = "left";
  g.font = "30px 'Great Vibes', cursive";
  g.fillText("Growit", PAD + 2, fy + 32);
  g.fillStyle = t.sub; g.font = "10px 'Nanum Gothic Coding', monospace";
  g.fillText([o.room, o.date].filter(Boolean).join("  ·  "), PAD + 4, fy + 52, W - PAD * 2 - 60);
  return c;
}

/** 구운 네컷을 사진으로 저장해요(휴대폰은 공유 시트로 사진첩에 저장) */
export async function saveFourCut(canvas, name = "growit-4cut.jpg") {
  const blob = await new Promise((ok) => canvas.toBlob(ok, "image/jpeg", .92));
  if (!blob) return false;
  const file = new File([blob], name, { type: "image/jpeg" });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file] }); return true; } catch { /* 닫으면 아래로 내려받기 */ }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
}

/** 네컷 보기: 딤 위에 현상 중 → 네컷 한 줄, 아래 이미지 저장. 아무 데나 누르거나 X · Esc 로 닫아요
 *  o = { cuts, room, date, theme } (drawFourCut 과 같아요) */
export function openFourCut(o) {
  if (document.querySelector(".fc-pop")) return;
  track("room_4cut_open");
  const stage = h("div", { class: "fc-stage" }, h("p", { class: "fc-wait" }, "네컷 현상 중"));
  const save = h("button", { type: "button", class: "btn primary fc-save", disabled: true }, icon.download(18), "이미지 저장");
  const back = h("div", { class: "fc-pop", role: "dialog", "aria-modal": "true", "aria-label": "우리 방 네컷" },
    h("button", { type: "button", class: "lt-zoom-x fc-x", "aria-label": "닫기" }, icon.close(20)),
    stage, save);
  const onKey = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); close(); } };
  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    back.classList.add("out"); setTimeout(() => back.remove(), 180);
    if (!document.querySelector(".sheet-back, .lt-page, .lt-pop-back, .gacha-page, .pt-stage")) document.body.classList.remove("lock");
  };
  back.addEventListener("click", (e) => { if (e.target === back || e.target.closest(".fc-x")) close(); });
  document.addEventListener("keydown", onKey, true);
  document.body.append(back); document.body.classList.add("lock");

  let canvas = null;
  drawFourCut(o).then((c) => {
    if (!back.isConnected) return;
    canvas = c; c.className = "fc-strip"; c.setAttribute("role", "img"); c.setAttribute("aria-label", `${o.room || "우리 방"} 네컷`);
    stage.replaceChildren(c); save.disabled = false;
  }).catch(() => { stage.replaceChildren(h("p", { class: "fc-wait" }, "네컷을 만들지 못했어요. 잠시 뒤에 다시 열어 주세요")); });
  save.addEventListener("click", async () => {
    if (!canvas) return;
    track("room_4cut_save");
    const day = (o.date || "").replace(/\D/g, "") || "2026";
    if (await saveFourCut(canvas, `growit-4cut-${day}.jpg`)) toast("네컷을 저장했어요");
  });
}
