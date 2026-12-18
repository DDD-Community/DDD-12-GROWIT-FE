// 크리스마스 편지에 얹는 사진: 그날 질문을 기본 그로롱(연두빛 3D 그로롱, grorong-3d.webp) 하나가 한 장면으로 연기해요(질문 14개마다 한 장면).
//   · 우표처럼: 장면마다 한 가지 파스텔 단색 바탕 + 왼쪽 위 소인(GROWIT 2026) + 그로롱을 크게(허리 위만 보여도 돼요)
//   · 소품은 질문을 알아볼 만큼 하나둘만, 납작한 그림으로 그려요. 풍선 끈 · 트로피 · 우산 · 깃발은 흔드는 손에 쥐여 줘요
//   · 그림이 늦게 불러와지면 다시 그려요

const W = 150, H = 178; // 사진 칸 비율(74×88)과 같게, 3배로 그려요

// 기본 그로롱 그림: box = 그림 속 캐릭터가 차지한 칸(투명 여백 빼고) · hand = 흔드는 손(칸 안 비율)
const SPR = { src: "/recap/img/grorong/grorong-3d.webp", box: [122, 126, 519, 716], hand: [0.93, 0.52] };
const waiters = new Set();
const IMG = typeof Image === "function" ? new Image() : null;
if (IMG) IMG.onload = () => waiters.forEach((fn) => fn());
let spriteLoad = null;
/** 그로롱 그림은 장면을 처음 그릴 때 받아요(이 파일은 모든 화면에서 불러와요). 다 받으면(또는 실패하면) 풀려요 */
export function spriteReady() {
  if (!IMG) return Promise.resolve();
  return (spriteLoad ||= new Promise((ok) => { IMG.addEventListener("load", ok, { once: true }); IMG.addEventListener("error", ok, { once: true }); IMG.src = SPR.src; }));
}
const BIG = 196; // 그로롱 키(그림 전체). 사진 칸(178)보다 커서 다리 쪽은 잘려요
const sizeOf = (h) => { const [x0, y0, x1, y1] = SPR.box; return ((x1 - x0) / (y1 - y0)) * h; };
/** 그로롱 크게: x 가운데 · top 더듬이 끝 높이 · tilt 기울기(도). 흔드는 손 자리를 돌려줘요 */
function grorong(g, x, top, { h = BIG, tilt = 0 } = {}) {
  const [x0, y0, x1, y1] = SPR.box, w = sizeOf(h), base = top + h;
  if (IMG && IMG.complete && IMG.naturalWidth) {
    g.save(); g.translate(x, base); g.rotate((tilt * Math.PI) / 180);
    g.drawImage(IMG, x0, y0, x1 - x0, y1 - y0, -w / 2, -h, w, h); g.restore();
  }
  return [x + w * (SPR.hand[0] - 0.5), base - h * (1 - SPR.hand[1])];
}
/** 바탕: 단색 + 아래쪽만 살짝 진하게 */
function paper(g, color) {
  g.fillStyle = color; g.fillRect(0, 0, W, H);
  const sh = g.createLinearGradient(0, H * 0.55, 0, H); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(80,40,20,.08)");
  g.fillStyle = sh; g.fillRect(0, 0, W, H);
}
/** 왼쪽 위 소인: 동그라미 + GROWIT 2026 + 물결 줄 */
function postmark(g, ink) {
  g.save(); g.globalAlpha = 0.62; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 1.1;
  g.beginPath(); g.arc(23, 23, 14, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(23, 23, 10.5, 0, Math.PI * 2); g.setLineDash([1.6, 1.6]); g.stroke(); g.setLineDash([]);
  g.font = '800 5.4px "Pretendard", "Apple SD Gothic Neo", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("GROWIT", 23, 20.5); g.font = '700 5px "Pretendard", sans-serif'; g.fillText("2026", 23, 26.5);
  for (const y of [15, 21, 27, 33]) { g.beginPath(); for (let x = 40; x <= 74; x += 1) g.lineTo(x, y + Math.sin((x - 40) / 3.2) * 1.6); g.stroke(); }
  g.restore();
}
function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function heart(g, x, y, s, color) {
  g.fillStyle = color; g.beginPath(); g.moveTo(x, y + s * 0.9);
  g.bezierCurveTo(x - s * 1.4, y, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y, x, y + s * 0.9); g.fill();
}
function star(g, x, y, r, color) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.closePath(); g.fillStyle = color; g.fill();
}
/** 반짝: 네 갈래 빛 */
function twinkle(g, x, y, r, color = "#ffffff") { g.fillStyle = color; g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); }
function note(g, x, y, s, color) { g.fillStyle = color; g.strokeStyle = color; g.lineWidth = s * 0.22; ell(g, x, y, s * 0.5, s * 0.38); g.fill(); g.beginPath(); g.moveTo(x + s * 0.45, y); g.lineTo(x + s * 0.45, y - s * 1.5); g.quadraticCurveTo(x + s * 1.1, y - s * 1.2, x + s * 1.0, y - s * 0.7); g.stroke(); }
function confetti(g, n, seed = 1) {
  const C = ["#ff5b4f", "#ffd84d", "#ffffff", "#8fd14f", "#ff8fc2"];
  for (let i = 0; i < n; i++) { const r = (k) => ((Math.sin((i + 1) * 97.3 * k + seed) + 1) / 2); g.save(); g.translate(r(1) * W, r(2) * H * 0.7); g.rotate(r(3) * 3); g.fillStyle = C[i % C.length]; g.fillRect(-2.2, -1.2, 4.4, 2.6); g.restore(); }
}
function bubble(g, x, y, w, h, text, size = 15, tail = -1) {
  g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
  g.beginPath(); g.moveTo(x + tail * 6, y + h / 2 - 1); g.lineTo(x + tail * 16, y + h / 2 + 9); g.lineTo(x + tail * -4, y + h / 2 - 1); g.fill();
  g.fillStyle = "#4a3a2c"; g.font = `700 ${size}px "Nanum Pen Script", "Apple SD Gothic Neo", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x, y + 1);
}

/* 장면들: 바탕색 · 소인 색 · 그리기 */
const SCENES = [
  // 0 서로의 첫인상(임시: 예전 「잘한 선택」 장면): 「이쪽!」 표지판 옆에서 손 흔들기
  ["#bfe0f5", "#4f7fa8", (g) => {
    g.fillStyle = "#9a6a44"; g.fillRect(126, 44, 5, H);
    g.fillStyle = "#c48a5a"; g.beginPath(); g.moveTo(98, 46); g.lineTo(138, 46); g.lineTo(148, 56); g.lineTo(138, 66); g.lineTo(98, 66); g.closePath(); g.fill();
    g.fillStyle = "#fff6e0"; g.font = '700 11px "Nanum Pen Script", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("이쪽!", 120, 57);
    twinkle(g, 108, 30, 5); twinkle(g, 140, 84, 3.5);
    grorong(g, 62, 54);
  }],
  // 1 서로에게서 새로 알게 된 모습(임시: 예전 「크게 웃은 순간」 장면): 「하하하!」
  ["#ffe27a", "#c48d12", (g) => {
    bubble(g, 108, 34, 64, 26, "하하하!", 16, -1);
    g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 2.4; g.lineCap = "round";
    for (const [x1, y1, x2, y2] of [[14, 92, 24, 98], [12, 108, 24, 108], [16, 122, 26, 116], [136, 96, 128, 102], [140, 112, 128, 112]]) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    grorong(g, 74, 58, { tilt: -5 });
  }],
  // 2 요즘 나를 웃게 하는 작은 것: 작은 화분 꽃
  ["#f9c6d3", "#c45c7a", (g) => {
    heart(g, 112, 40, 7, "#ff7a9c"); heart(g, 132, 26, 5, "#ffffff");
    grorong(g, 60, 50);
    g.strokeStyle = "#5aa04a"; g.lineWidth = 2.6; g.beginPath(); g.moveTo(124, 150); g.quadraticCurveTo(122, 132, 126, 118); g.stroke();
    g.fillStyle = "#6cbf5a"; ell(g, 118, 136, 6, 3); g.fill();
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.fillStyle = "#ffffff"; ell(g, 126 + Math.cos(a) * 6.5, 112 + Math.sin(a) * 6.5, 5.5, 5.5); g.fill(); }
    g.fillStyle = "#ffd84d"; ell(g, 126, 112, 4.5, 4.5); g.fill();
    g.fillStyle = "#d9774a"; g.beginPath(); g.moveTo(106, 148); g.lineTo(144, 148); g.lineTo(139, H); g.lineTo(111, H); g.fill();
    g.fillStyle = "#c2633a"; g.fillRect(104, 146, 42, 7);
  }],
  // 3 올해 새로 좋아하게 된 것: 하트 풍선
  ["#cfe3ff", "#5b80b8", (g) => {
    const top = 56, [hx, hy] = [62 + sizeOf(BIG) * (SPR.hand[0] - 0.5), top + BIG * SPR.hand[1]];
    g.strokeStyle = "#7a6a5a"; g.lineWidth = 1.1; g.beginPath(); g.moveTo(hx, hy - 4); g.quadraticCurveTo(hx + 14, hy - 40, 118, 58); g.stroke();
    heart(g, 118, 40, 22, "#ff5b6e"); g.fillStyle = "rgba(255,255,255,.55)"; ell(g, 108, 30, 5, 3); g.fill();
    grorong(g, 62, top);
  }],
  // 4 올해의 나에게 상을 준다면: 트로피 번쩍
  ["#c9b8f0", "#6a50b0", (g) => {
    confetti(g, 24, 2);
    const [hx, hy] = grorong(g, 58, 64), t = hy - 6, s = 2.3;
    g.save(); g.translate(hx, t); g.scale(s, s);
    g.fillStyle = "#ffd84d"; g.beginPath(); g.moveTo(-8, -18); g.lineTo(8, -18); g.lineTo(5, -5); g.quadraticCurveTo(0, 1, -5, -5); g.fill(); g.fillRect(-2, -3, 4, 5); g.fillRect(-6, 1, 12, 3);
    g.strokeStyle = "#ffd84d"; g.lineWidth = 1.6; g.beginPath(); g.arc(-8, -13, 3.5, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(8, -13, 3.5, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
    g.fillStyle = "rgba(255,255,255,.6)"; g.fillRect(-5, -16, 2.4, 8); g.restore();
    twinkle(g, hx - 26, t - 46, 5); twinkle(g, hx + 20, t - 40, 3.5);
  }],
  // 5 올해 가장 맛있게 먹은 음식: 김 나는 그릇
  ["#ffc98f", "#b8662a", (g) => {
    grorong(g, 58, 44);
    g.fillStyle = "#e9a066"; g.fillRect(0, 164, W, H - 164);
    g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 2.2; g.lineCap = "round";
    for (const dx of [-10, 0, 10]) { g.beginPath(); g.moveTo(112 + dx, 132); g.bezierCurveTo(106 + dx, 122, 118 + dx, 116, 112 + dx, 104); g.stroke(); }
    g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(112, 142, 32, 24, 0, 0, Math.PI); g.fill();
    g.fillStyle = "#f08a4b"; ell(g, 112, 142, 30, 6); g.fill(); g.fillStyle = "#ffd08a"; ell(g, 104, 141, 7, 2.6); g.fill(); ell(g, 120, 143, 6, 2.2); g.fill();
    g.fillStyle = "#e0d4c4"; g.fillRect(100, 163, 24, 4);
  }],
  // 6 이 방 친구들과 가장 기억에 남는 일: 줄 전구 아래 같이 찍은 사진
  ["#b8e0a6", "#4f8a40", (g) => {
    g.strokeStyle = "rgba(60,60,40,.45)"; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-4, 8); g.quadraticCurveTo(W / 2, 30, W + 4, 8); g.stroke();
    const C = ["#ff5b4f", "#ffd84d", "#ffffff", "#4aa3ff"];
    for (let i = 1; i < 10; i++) { const t = i / 10, x = t * W, y = 8 + 44 * t * (1 - t) + 3; g.fillStyle = C[i % 4]; ell(g, x, y, 2.4, 3); g.fill(); }
    for (const [x, y, r] of [[122, 60, 8], [104, 92, -6]]) { g.save(); g.translate(x, y); g.rotate((r * Math.PI) / 180); g.fillStyle = "#ffffff"; g.fillRect(-14, -16, 28, 34); g.fillStyle = "#ffe08a"; g.fillRect(-11, -13, 22, 22); g.fillStyle = "#a6dd7a"; ell(g, -4, 3, 4.5, 5.5); g.fill(); ell(g, 5, 4, 4, 5); g.fill(); g.restore(); }
    grorong(g, 58, 56);
  }],
  // 7 올해 나를 버티게 해 준 것: 빗속의 우산
  ["#a9bdd6", "#46648c", (g) => {
    g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.3; g.lineCap = "round";
    for (let i = 0; i < 18; i++) { const x = (i * 37) % W, y = 40 + ((i * 29) % 120); g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3, y + 8); g.stroke(); }
    const top = 70, [hx, hy] = [66 + sizeOf(BIG) * (SPR.hand[0] - 0.5), top + BIG * SPR.hand[1]], cx = 80, cy = 42, a = Math.atan2(hy - cy, hx - cx) - Math.PI / 2;
    g.save(); g.translate(cx, cy); g.rotate(a);
    g.fillStyle = "#ff6b5b"; g.beginPath(); g.moveTo(-62, 16); g.quadraticCurveTo(0, -44, 62, 16); g.quadraticCurveTo(46, 8, 31, 16); g.quadraticCurveTo(15, 8, 0, 16); g.quadraticCurveTo(-15, 8, -31, 16); g.quadraticCurveTo(-46, 8, -62, 16); g.fill();
    g.fillStyle = "#ff9585"; g.beginPath(); g.moveTo(0, -14); g.quadraticCurveTo(-10, 0, -15, 14); g.quadraticCurveTo(-8, 9, 0, 16); g.quadraticCurveTo(8, 9, 15, 14); g.quadraticCurveTo(10, 0, 0, -14); g.fill();
    g.restore();
    g.strokeStyle = "#5a4a3a"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(hx, hy); g.stroke();
    grorong(g, 66, top);
  }],
  // 8 우리끼리만 아는 유행어(임시: 예전 「잘 산 물건」 장면): 리본 상자
  ["#b9ead8", "#3f8f72", (g) => {
    twinkle(g, 112, 40, 6); twinkle(g, 136, 64, 3.5); twinkle(g, 96, 66, 3);
    grorong(g, 56, 50);
    g.fillStyle = "#4aa3ff"; g.fillRect(98, 120, 46, 58); g.fillStyle = "#2f86e6"; g.fillRect(94, 110, 54, 14);
    g.fillStyle = "#ffd84d"; g.fillRect(117, 110, 8, 68); ell(g, 113, 104, 9, 5.5); g.fill(); ell(g, 129, 104, 9, 5.5); g.fill(); ell(g, 121, 107, 4, 4); g.fill();
  }],
  // 9 올해 처음 해 본 일: 처음 꽂은 깃발
  ["#ffd2b0", "#c06a35", (g) => {
    const top = 52, [hx, hy] = [60 + sizeOf(BIG) * (SPR.hand[0] - 0.5), top + BIG * SPR.hand[1]];
    g.strokeStyle = "#6a4a2a"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(hx + 2, hy + 6); g.lineTo(hx + 10, 22); g.stroke();
    g.fillStyle = "#ff5b4f"; g.beginPath(); g.moveTo(hx + 10, 22); g.lineTo(hx + 40, 30); g.lineTo(hx + 8, 44); g.fill();
    twinkle(g, 136, 64, 4); twinkle(g, 96, 30, 3);
    grorong(g, 60, top);
  }],
  // 10 올해를 노래 한 곡으로: 음표 사이에서 흥얼흥얼
  ["#dccbff", "#7253c4", (g) => {
    note(g, 112, 40, 12, "#ffffff"); note(g, 134, 76, 9, "#7a5ad8"); note(g, 20, 104, 8, "#ffffff"); note(g, 102, 74, 7, "#ff7eb6");
    grorong(g, 66, 54, { tilt: -7 });
  }],
  // 11 올해 가장 많이 한 말: 큰 말풍선
  ["#bfeee6", "#3a9488", (g) => {
    bubble(g, 104, 36, 80, 40, "…!", 26, -1);
    grorong(g, 58, 70);
  }],
  // 12 내년에 이 방 친구들과 꼭 같이 하고 싶은 것: 해돋이
  ["#ffb894", "#c45a30", (g) => {
    g.fillStyle = "#ffe7a8"; ell(g, 76, 112, 52, 52); g.fill(); g.fillStyle = "rgba(255,240,190,.5)"; ell(g, 76, 112, 66, 66); g.fill();
    g.fillStyle = "#6f9fd8"; g.fillRect(0, 140, W, H - 140); g.fillStyle = "rgba(255,240,190,.7)"; for (let i = 0; i < 4; i++) g.fillRect(20 + i * 6, 148 + i * 7, 26, 2);
    grorong(g, 76, 62);
  }],
  // 13 1년 뒤 우리에게 한마디: 「수고했어」 하트
  ["#ffd0d6", "#c4566c", (g) => {
    heart(g, 112, 42, 26, "#ff7a8c"); g.fillStyle = "#ffffff"; g.font = '700 13px "Nanum Pen Script", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("수고했어", 112, 36);
    twinkle(g, 140, 80, 4); twinkle(g, 82, 26, 3);
    grorong(g, 58, 62);
  }],
];

/* 그려 둔 장면 그림(다원님이 만든 그림, 12/10 「우리」 질문 14개에 맞춰 새로 그림): 질문 번호 → [파일, 가로 초점]. 없는 질문은 아래 코드 장면을 써요
   사진 칸이 세로로 길어서(74×88) 정사각 그림의 양옆이 조금 잘려요. 초점은 잘릴 때 남길 가로 위치예요 */
const ART = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i, [`q${String(i + 1).padStart(2, "0")}`, 50]]));

/** 질문 번호(qi)에 맞는 편지 사진: 그려 둔 그림이 있으면 그 그림, 없으면 코드로 그린 장면 */
/** 그려 둔 장면 그림 주소(없으면 null: 코드 장면을 써요) */
export const sceneSrc = (qi) => (ART[qi] ? `/recap/img/letter/scenes/${ART[qi][0]}.jpg` : null);

export function sceneArt(qi, { full = false } = {}) {
  const art = ART[qi];
  if (!art || typeof document === "undefined") return sceneCanvas(qi);
  const img = document.createElement("img");
  img.src = `/recap/img/letter/scenes/${art[0]}.jpg`; img.alt = ""; img.decoding = "async";
  if (!full) img.style.objectPosition = `${art[1]}% 50%`; // 크게 볼 때(full)는 자르지 않아요
  return img;
}

/** 질문 번호(qi)에 맞는 장면 캔버스 */
export function sceneCanvas(qi) {
  const dpr = 3, c = document.createElement("canvas");
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext("2d");
  spriteReady();
  const [bg, ink, scene] = SCENES[((qi % SCENES.length) + SCENES.length) % SCENES.length];
  const paint = () => { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); paper(g, bg); g.save(); scene(g); g.restore(); postmark(g, ink); };
  paint();
  // 그로롱 그림·글꼴이 늦게 와도 다시 그려요
  const again = () => { if (c.isConnected) paint(); };
  waiters.add(again); setTimeout(() => waiters.delete(again), 8000); setTimeout(paint, 400);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
  return c;
}
