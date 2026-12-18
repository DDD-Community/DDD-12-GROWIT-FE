// 시작 화면(랜딩): 글자로 된 새해 트리 카드에서 한 곳을 계속 확대하다 보면,
// 트리에 걸린 귤빛 그로롱 장식(둘레가 밝게 빛나요) 속에 숨어 있던 그로롱이 책상에서 일하는 장면이 화면 가득 나타나요. 그다음 제목과 버튼이 떠요.
//   · 확대가 끝나면 그로롱이 깜짝 놀랐다가(!) 곧 고민하는 얼굴(?)로 바뀌어요(desk-surprised.png → desk-thinking.png).
//   · 트리 카드는 이 파일에서 코드로 그려요(주황 그라데이션, 손글씨 인사, 별, 초록 글자 트리, 그로롱 얼굴 장식) — 얼마나 확대해도 선명해요.
//   · 그로롱 장면은 /recap/img/grorong/desk.png (배경을 지운 투명 그림) — 주황 카드 위에 그대로 앉아 있어요.
//   · 움직임 줄이기 설정이면 확대 없이 마지막 화면부터 보여 줘요. 화면을 누르면 확대를 건너뛰어요.
// B안(비교용, 위 A/B 버튼): 눈 오는 밤 그로롱이 사는 집(지붕에 그로롱 더듬이)의 현관문을 확대하면, 문이 열리고
//   집 안 식탁에서 노트북 하던 그로롱(laptop.png)이 깜짝 놀랐다가 고민해요. 집 그림도 코드로 그려요(레퍼런스는 배치만 참고).
// 캐릭터 쓰임: 시작 화면은 3D 그로롱, 홈과 회고 방은 픽셀 그로롱(pixel.js), 엔딩 크레딧은 AI 영상 결과를 보고 정해요.
import { h, track } from "./dom.js";
import { snowfall } from "./globe.js";

const SCENE_SRC = "/recap/img/grorong/desk.png"; // 배경을 지운 그림(투명)
// 확대가 끝나면 그로롱이 깜짝 놀랐다가(!) 곧 고민하는(?) 얼굴로 바뀌어요. 같은 그림에서 눈과 입만 다시 그린 두 장이에요.
const FACE_SRC = { surprised: "/recap/img/grorong/desk-surprised.png", thinking: "/recap/img/grorong/desk-thinking.png" };
const SURPRISE_MS = 1300;
const GLYPHS = "@#%&$8BWMQOo0*+=~-_:;!?/|()[]{}<>^'.,yzcvxrtnu";
const ZOOM_MS = 3600, HOLD_MS = 1300;

// 0~1 난수(같은 화면이면 같은 트리)
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* ---------- 트리 카드: 글자 위치를 한 번 만들어 두고, 확대할 때마다 다시 그려요 ---------- */
function buildCard(W, H) {
  const r = rng(2026);
  const apex = { x: W * 0.68, y: H * 0.25 }, base = H * 1.02, half = W * 0.5;
  const fs = Math.max(5, Math.round(W / 62)), lh = fs * 1.05, cw = fs * 0.62;
  const target = { x: apex.x - W * 0.04, y: H * 0.66 }; // 확대할 자리: 트리에 걸린 귤빛 그로롱 장식의 한가운데
  const hole = W * 0.016;                                // 장식 속에 숨은 장면의 크기(장식 몸통 반지름은 이 두 배)
  // 트리에 걸린 그로롱 장식: [높이 0~1, 좌우 -1~1, 색]. 확대할 틈(왼쪽 가운데)은 비워 둬요
  const widthAt = (k) => half * k * 0.9;
  const ORN = [[0.17, 0.3, "#6fe38c"], [0.3, -0.48, "#8ec5ff"], [0.38, 0.5, "#ff9fc3"], [0.5, 0.58, "#ffc866"],
    [0.64, -0.62, "#6fe38c"], [0.7, 0.24, "#8ec5ff"], [0.84, -0.18, "#ff9fc3"], [0.86, 0.66, "#6fe38c"]];
  const ornaments = ORN.map(([k, f, color]) => ({ x: apex.x + f * widthAt(k), y: apex.y + k * (base - apex.y), r: W * (0.024 + k * 0.014), color }));
  const glyphs = [];
  for (let y = apex.y; y < base; y += lh) {
    const k = (y - apex.y) / (base - apex.y);
    const tier = 0.55 + 0.45 * ((k * 7) % 1);            // 가지가 층층이 퍼지는 가문비나무 모양
    const w = half * k * (0.78 + 0.22 * tier);
    for (let x = apex.x - w; x <= apex.x + w; x += cw) {
      const d = Math.abs(x - apex.x) / Math.max(1, w);
      if (r() > 0.97 - d * d * 0.55) continue;                          // 가장자리는 듬성듬성
      if (Math.hypot(x - target.x, y - (target.y - hole * 0.6)) < hole * 3.2) continue; // 귤빛 장식과 빛 둘레는 비워요
      if (ornaments.some((o) => Math.hypot(x - o.x, y - o.y) < o.r * 1.25)) continue; // 장식 뒤도 비워요
      const dense = d < 0.55 && k > 0.2;
      glyphs.push({ x: x + (r() - 0.5) * cw * 0.4, y, c: GLYPHS[Math.floor(r() * (dense ? 14 : GLYPHS.length))], g: 0.55 + r() * 0.45 });
    }
  }
  return { W, H, fs, apex, target, hole, glyphs, ornaments };
}

// 그로롱 얼굴 장식 하나: 금색 고리와 줄 · 둥근 몸(빛 반사) · 더듬이 · 눈과 웃는 입
function ornament(g, o) {
  const { x, y, r, color } = o;
  g.strokeStyle = "#ffd977"; g.lineWidth = r * 0.08;
  g.beginPath(); g.moveTo(x, y - r * 2.1); g.lineTo(x, y - r * 1.15); g.stroke();       // 걸린 줄
  g.fillStyle = "#e9b949"; g.fillRect(x - r * 0.26, y - r * 1.2, r * 0.52, r * 0.24); // 금색 꼭지
  g.lineWidth = r * 0.1; g.strokeStyle = color; g.lineCap = "round";                     // 더듬이
  for (const sx of [-1, 1]) {
    g.beginPath(); g.moveTo(x + sx * r * 0.35, y - r * 0.85); g.lineTo(x + sx * r * 0.62, y - r * 1.25); g.stroke();
    g.beginPath(); g.arc(x + sx * r * 0.66, y - r * 1.3, r * 0.17, 0, Math.PI * 2); g.fillStyle = color; g.fill();
  }
  const body = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  body.addColorStop(0, "#ffffff"); body.addColorStop(0.18, color); body.addColorStop(1, color);
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = body; g.fill();
  g.globalAlpha *= 0.18; g.beginPath(); g.arc(x, y + r * 0.08, r, 0.15 * Math.PI, 0.85 * Math.PI); g.lineWidth = r * 0.16; g.strokeStyle = "#0f2a20"; g.stroke(); g.globalAlpha /= 0.18; // 아래쪽 그늘
  g.fillStyle = "#0f2a20";                                                               // 눈
  for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(x + sx * r * 0.3, y - r * 0.05, r * 0.11, r * 0.15, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#ffffff";
  for (const sx of [-1, 1]) { g.beginPath(); g.arc(x + sx * r * 0.3 + r * 0.035, y - r * 0.11, r * 0.035, 0, Math.PI * 2); g.fill(); }
  g.beginPath(); g.arc(x, y + r * 0.16, r * 0.2, 0.15 * Math.PI, 0.85 * Math.PI); g.lineWidth = r * 0.07; g.strokeStyle = "#0f2a20"; g.stroke(); // 웃는 입
}

// 확대할 장식: 다른 그로롱 장식과 똑같은 모양에 귤빛. 둘레가 밝게 숨 쉬듯 빛나고 작은 별빛이 반짝여요.
// 이 장식의 몸통 안을 계속 확대하면 그로롱이 나와요.
const BULB_R = 2; // hole 기준 몸통 반지름(옆 장식들과 비슷한 크기)
const BULB_COLOR = "#ffab4a";
function bulb(g, card, t) {
  const { x, y } = card.target, r = card.hole * BULB_R;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);                                         // 숨 쉬듯 밝아졌다 어두워졌다
  const R = r * (3 + pulse * 0.9);
  const halo = g.createRadialGradient(x, y, r * 0.6, x, y, R);
  halo.addColorStop(0, `rgba(255, 236, 150, ${0.55 + 0.35 * pulse})`); halo.addColorStop(0.45, `rgba(255, 200, 90, ${0.25 + 0.2 * pulse})`); halo.addColorStop(1, "rgba(255, 190, 80, 0)");
  g.fillStyle = halo; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
  g.save(); g.translate(x, y); g.rotate(t * 0.35); g.fillStyle = `rgba(255, 246, 200, ${0.35 + 0.4 * pulse})`; // 둘레로 퍼지는 빛줄기
  for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(-r * 0.12, r * 1.25); g.lineTo(0, r * (2.2 + (i % 2 ? 0.4 : 1) * pulse)); g.lineTo(r * 0.12, r * 1.25); g.fill(); }
  g.restore();
  for (let i = 0; i < 4; i++) {                                                         // 작은 별빛 반짝
    const a = i * 1.7 + t * 0.6, d = r * (2 + (i % 2) * 0.7), tw = Math.max(0, Math.sin(t * 3.4 + i * 1.9));
    if (tw < 0.05) continue;
    const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d, k = r * 0.32 * tw;
    g.fillStyle = `rgba(255, 252, 230, ${tw})`; g.beginPath();
    g.moveTo(sx, sy - k); g.lineTo(sx + k * 0.25, sy); g.lineTo(sx, sy + k); g.lineTo(sx - k * 0.25, sy); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(sx - k, sy); g.lineTo(sx, sy + k * 0.25); g.lineTo(sx + k, sy); g.lineTo(sx, sy - k * 0.25); g.closePath(); g.fill();
  }
  ornament(g, { x, y, r, color: BULB_COLOR });                                         // 그로롱 얼굴 장식(다른 친구들과 같은 그림)
}

// s: 확대 배율, (ox, oy): 카드 원점이 화면에 놓이는 자리, fade: 카드 그림의 진하기, dpr: 화면 배율
function drawCard(g, card, s, ox, oy, fade, dpr) {
  const { W, H } = card;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#c07a2e"); bg.addColorStop(1, "#eeaa52");
  g.globalAlpha = 1; g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
  g.globalAlpha = fade;
  g.textBaseline = "top";
  g.fillStyle = "#ffd977";
  g.font = `${W * 0.1}px "Great Vibes", "Snell Roundhand", cursive`;
  g.fillText("Happy", W * 0.06, H * 0.05);
  g.fillText("New Year", W * 0.06, H * 0.05 + W * 0.11);
  const { x: sx, y: sy } = card.apex, R = W * 0.085; // 꼭대기 별(여덟 갈래)
  g.beginPath();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? R * 0.18 : R; g.lineTo(sx + Math.cos(a) * rr, sy - R * 1.1 + Math.sin(a) * rr); }
  g.closePath(); g.fill();
  g.font = `700 ${card.fs}px ui-monospace, "SF Mono", Menlo, monospace`;
  const x0 = -ox / s - card.fs, x1 = (W - ox) / s + card.fs, y0 = -oy / s - card.fs, y1 = (H - oy) / s + card.fs;
  for (const p of card.glyphs) { // 화면 밖 글자는 건너뛰어요
    if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
    g.fillStyle = `rgb(${Math.round(20 + 30 * p.g)}, ${Math.round(110 + 40 * p.g)}, ${Math.round(30 + 10 * p.g)})`;
    g.fillText(p.c, p.x, p.y);
  }
  for (const o of card.ornaments) if (o.x + o.r > x0 && o.x - o.r < x1 && o.y + o.r * 2.2 > y0 && o.y - o.r * 2.2 < y1) ornament(g, o);
  g.globalAlpha = 1;
  bulb(g, card, performance.now() / 1000); // 반짝반짝
}


/* ---------- B안: 그로롱이 사는 눈 오는 밤의 집 → 현관문을 확대하면 집 안에서 노트북 하던 그로롱이 깜짝 ---------- */
const LIGHTS = ["#ff9fc3", "#6fe38c", "#8ec5ff", "#ffc866"]; // 그로롱 가족 색 전구
function buildHouse(W, H) {
  const r = rng(1225);
  const cx = W * 0.52, x0 = cx - W * 0.2, x1 = cx + W * 0.2, yTop = H * 0.47, yBot = H * 0.84;
  const dw = W * 0.085, dh = W * 0.15, dx = cx - W * 0.1, dBot = yBot - W * 0.035;
  const target = { x: dx, y: dBot - dh / 2 };         // 확대할 자리: 현관문 한가운데
  const hole = dw * 0.35;                             // 문 너머로 보이는 장면의 크기(문 폭보다 작게, 끝나면 문이 화면을 덮어요)
  const flakes = Array.from({ length: 80 }, () => ({ x: r(), y: r(), r: 0.6 + r() * 1.6, v: 0.025 + r() * 0.04, ph: r() * 6.28 }));
  const tree = (x, base, hgt, flip) => {
    const tiers = 5, lights = [];
    for (let i = 0; i < 14; i++) { const k = 0.15 + (i / 14) * 0.8; lights.push({ k, f: ((i * 0.37) % 1) * 2 - 1, c: LIGHTS[i % 4], ph: r() * 6.28 }); }
    return { x, base, hgt, tiers, flip, lights };
  };
  return { W, H, cx, x0, x1, yTop, yBot, door: { x: dx, w: dw, h: dh, bot: dBot }, target, hole, flakes,
    trees: [tree(W * 0.12, H * 0.87, H * 0.42, false), tree(W * 0.9, H * 0.86, H * 0.34, true)] };
}
function glow(g, x, y, rad, rgb, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, rad);
  gr.addColorStop(0, `rgba(${rgb}, ${a})`); gr.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
}
function snowCap(g, x0, x1, y, hgt) { // 지붕·창틀 위에 소복이 쌓인 눈
  const n = Math.max(2, Math.round((x1 - x0) / (hgt * 2.2)));
  g.fillStyle = "#e9eeff";
  g.beginPath(); g.moveTo(x0, y + hgt * 0.3);
  for (let i = 0; i <= n; i++) { const xx = x0 + ((x1 - x0) * i) / n; g.quadraticCurveTo(xx - (x1 - x0) / n / 2, y - hgt * (0.7 + (i % 2) * 0.35), xx, y); }
  g.lineTo(x1, y + hgt * 0.3); g.closePath(); g.fill();
  g.fillStyle = "rgba(120, 140, 220, .35)"; g.fillRect(x0, y + hgt * 0.05, x1 - x0, hgt * 0.25);
}
function spruce(g, T, t) {
  const { x, base, hgt, tiers } = T;
  g.fillStyle = "#3b2d3a"; g.fillRect(x - hgt * 0.025, base - hgt * 0.12, hgt * 0.05, hgt * 0.12); // 줄기
  for (let i = 0; i < tiers; i++) {
    const k0 = i / tiers, k1 = (i + 1.25) / tiers;
    const yA = base - hgt + k0 * hgt * 0.92, yB = base - hgt + Math.min(1, k1) * hgt * 0.88, w = hgt * (0.05 + 0.15 * Math.min(1, k1));
    g.fillStyle = i % 2 ? "#23503f" : "#1d4536";
    g.beginPath(); g.moveTo(x, yA); g.quadraticCurveTo(x - w * 0.4, yB - (yB - yA) * 0.3, x - w, yB); g.quadraticCurveTo(x, yB - hgt * 0.03, x + w, yB); g.quadraticCurveTo(x + w * 0.4, yB - (yB - yA) * 0.3, x, yA); g.fill();
    g.fillStyle = "rgba(200, 215, 120, .18)"; // 한쪽으로 비치는 집 불빛
    g.beginPath(); g.moveTo(x, yA); g.quadraticCurveTo(x + (T.flip ? -1 : 1) * w * 0.4, yB - (yB - yA) * 0.3, x + (T.flip ? -1 : 1) * w, yB); g.lineTo(x, yB - hgt * 0.02); g.fill();
  }
  for (const L of T.lights) { // 반짝이는 줄전구
    const y = base - hgt + L.k * hgt * 0.9, w = hgt * (0.05 + 0.15 * L.k) * 0.8, xx = x + L.f * w, tw = 0.55 + 0.45 * Math.sin(t * 2.4 + L.ph);
    glow(g, xx, y, hgt * 0.03, L.c === "#ff9fc3" ? "255, 159, 195" : L.c === "#6fe38c" ? "111, 227, 140" : L.c === "#8ec5ff" ? "142, 197, 255" : "255, 200, 102", 0.55 * tw);
    g.fillStyle = L.c; g.beginPath(); g.arc(xx, y, hgt * 0.009, 0, Math.PI * 2); g.fill();
  }
}
function doorPath(g, x, y, w, h) { // 위가 둥근 현관문 모양 (x, y: 문 한가운데)
  const top = y - h / 2, bot = y + h / 2, l = x - w / 2, rr = w / 2;
  g.beginPath(); g.moveTo(l, bot); g.lineTo(l, top + rr); g.arc(x, top + rr, rr, Math.PI, 0); g.lineTo(l + w, bot); g.closePath();
}
function drawDoorPanel(g, x, y, w, h, open) { // 문짝: open 0 닫힘 → 1 활짝(왼쪽 경첩으로 접혀요)
  const k = 1 - open;
  if (k <= 0.01) return;
  g.save(); doorPath(g, x, y, w, h); g.clip();
  g.translate(x - w / 2, 0); g.scale(k, 1); g.translate(-(x - w / 2), 0);
  g.fillStyle = "#2c5a62"; g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle = "rgba(0, 0, 0, .18)"; g.fillRect(x - w / 2 + w * 0.12, y - h * 0.05, w * 0.76, h * 0.42); // 아래쪽 판
  g.fillStyle = "#ffd98a"; doorPath(g, x, y - h * 0.3, w * 0.5, h * 0.2); g.fill();                    // 문 위쪽 작은 창(불빛)
  g.strokeStyle = "#3b7a4a"; g.lineWidth = w * 0.09; g.beginPath(); g.arc(x, y + h * 0.02, w * 0.2, 0, Math.PI * 2); g.stroke(); // 리스
  for (let i = 0; i < 5; i++) { const a = i * 1.26; g.fillStyle = LIGHTS[i % 4]; g.beginPath(); g.arc(x + Math.cos(a) * w * 0.2, y + h * 0.02 + Math.sin(a) * w * 0.2, w * 0.04, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#e9c46a"; g.beginPath(); g.arc(x + w * 0.32, y + h * 0.08, w * 0.05, 0, Math.PI * 2); g.fill(); // 손잡이
  g.restore();
}
function drawHouse(g, card, s, ox, oy, fade, dpr) {
  const { W, H, cx, x0, x1, yTop, yBot, door } = card, t = performance.now() / 1000;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1;
  const sky = g.createRadialGradient(W * 0.7, H * 0.12, 0, W * 0.6, H * 0.3, H * 0.9); // 눈 오는 밤하늘
  sky.addColorStop(0, "#3a4a72"); sky.addColorStop(0.55, "#1a2036"); sky.addColorStop(1, "#08090f");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  g.setTransform(s * dpr, 0, 0, s * dpr, ox * dpr, oy * dpr);
  g.globalAlpha = fade;
  // 뒤쪽 앙상한 나무
  g.strokeStyle = "#2a2848"; g.lineCap = "round";
  for (const [bx, bh] of [[W * 0.3, H * 0.3], [W * 0.75, H * 0.28]]) { g.lineWidth = W * 0.012; g.beginPath(); g.moveTo(bx, yBot); g.lineTo(bx, yBot - bh); g.stroke(); g.lineWidth = W * 0.006; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(bx, yBot - bh * i / 4); g.lineTo(bx + (i % 2 ? 1 : -1) * W * 0.06, yBot - bh * i / 4 - W * 0.05); g.stroke(); } }
  // 굴뚝
  g.fillStyle = "#2f2b45"; g.fillRect(cx - W * 0.17, H * 0.25, W * 0.05, H * 0.1); snowCap(g, cx - W * 0.18, cx - W * 0.11, H * 0.25, W * 0.025);
  // 지붕(어두운 판) + 그로롱 더듬이 두 개
  g.fillStyle = "#24243a"; g.beginPath(); g.moveTo(x0 - W * 0.02, yTop); g.lineTo(x0 + W * 0.05, H * 0.33); g.lineTo(x1 - W * 0.05, H * 0.33); g.lineTo(x1 + W * 0.02, yTop); g.fill();
  g.strokeStyle = "rgba(255, 255, 255, .05)"; g.lineWidth = W * 0.003; for (let i = 1; i < 6; i++) { const xx = x0 + (x1 - x0) * i / 6; g.beginPath(); g.moveTo(xx, H * 0.335); g.lineTo(xx + (i - 3) * W * 0.012, yTop); g.stroke(); }
  g.strokeStyle = "#6fe38c"; g.lineWidth = W * 0.012;
  for (const [bx, tx, ty] of [[cx - W * 0.08, cx - W * 0.12, H * 0.245], [cx + W * 0.07, cx + W * 0.11, H * 0.25]]) {
    g.beginPath(); g.moveTo(bx, H * 0.335); g.quadraticCurveTo(bx, H * 0.28, tx, ty); g.stroke();
    glow(g, tx, ty, W * 0.06, "111, 227, 140", 0.35 + 0.15 * Math.sin(t * 2));
    g.fillStyle = "#6fe38c"; g.beginPath(); g.arc(tx, ty, W * 0.022, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(255, 255, 255, .55)"; g.beginPath(); g.arc(tx - W * 0.007, ty - W * 0.007, W * 0.006, 0, Math.PI * 2); g.fill();
  }
  snowCap(g, x0 + W * 0.04, x1 - W * 0.04, H * 0.333, W * 0.035);
  // 몸체 + 앞쪽 박공
  g.fillStyle = "#6a5049"; g.fillRect(x0, yTop - H * 0.01, x1 - x0, yBot - yTop + H * 0.01);
  g.fillStyle = "rgba(0, 0, 0, .12)"; g.fillRect(x1 - W * 0.06, yTop, W * 0.06, yBot - yTop); // 오른쪽 그늘
  g.fillStyle = "#6a5049"; g.beginPath(); g.moveTo(x0 - W * 0.03, yTop + H * 0.005); g.lineTo(cx - W * 0.03, H * 0.375); g.lineTo(x1 - W * 0.02, yTop + H * 0.005); g.fill();
  g.strokeStyle = "#a6835f"; g.lineWidth = W * 0.014; g.lineJoin = "round";
  g.beginPath(); g.moveTo(x0 - W * 0.04, yTop + H * 0.008); g.lineTo(cx - W * 0.03, H * 0.372); g.lineTo(x1 - W * 0.01, yTop + H * 0.008); g.stroke();
  g.fillStyle = "#a6835f"; g.fillRect(x0 - W * 0.05, yTop + H * 0.004, x1 - x0 + W * 0.09, W * 0.018);
  snowCap(g, x0 - W * 0.05, x0 + W * 0.06, yTop + H * 0.004, W * 0.03); snowCap(g, cx + W * 0.04, x1 + W * 0.04, yTop + H * 0.004, W * 0.04);
  // 창문들(따뜻한 불빛)
  const win = (x, y, w, hh) => { glow(g, x + w / 2, y + hh / 2, hh * 1.1, "255, 205, 110", 0.25); g.fillStyle = "#3a2c26"; g.fillRect(x - w * 0.15, y - w * 0.15, w * 1.3, hh + w * 0.3); g.fillStyle = "#ffd98a"; g.fillRect(x, y, w, hh); g.fillStyle = "#fff3cf"; g.fillRect(x, y + hh * 0.55, w, hh * 0.45); };
  win(cx - W * 0.075, H * 0.5, W * 0.028, W * 0.11);
  win(cx - W * 0.16, H * 0.535, W * 0.034, W * 0.08);
  g.fillStyle = "#ffd98a"; g.beginPath(); g.arc(cx - W * 0.03, H * 0.43, W * 0.014, 0, Math.PI * 2); g.fill(); // 다락 동그란 창
  // 오른쪽 큰 창: 노란 불빛, 그로롱 가족 색 깃발
  const bx0 = cx + W * 0.035, bx1 = x1 - W * 0.02, by0 = H * 0.56, by1 = yBot - W * 0.06;
  g.fillStyle = "rgba(255, 196, 92, .22)"; g.beginPath(); g.moveTo(bx0, by1); g.lineTo(bx1, by1); g.lineTo(bx1 + W * 0.12, H); g.lineTo(bx0 - W * 0.1, H); g.fill(); // 눈 위에 떨어진 불빛
  glow(g, (bx0 + bx1) / 2, (by0 + by1) / 2, (by1 - by0) * 0.9, "255, 200, 100", 0.3);
  g.fillStyle = "#3a2c26"; g.fillRect(bx0 - W * 0.01, by0 - W * 0.01, bx1 - bx0 + W * 0.02, by1 - by0 + W * 0.02);
  const bay = g.createLinearGradient(0, by0, 0, by1); bay.addColorStop(0, "#ffcf6e"); bay.addColorStop(1, "#ffefc0");
  g.fillStyle = bay; g.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
  g.fillStyle = "#3a2c26"; for (let i = 1; i < 3; i++) g.fillRect(bx0 + (bx1 - bx0) * i / 3 - W * 0.003, by0, W * 0.006, by1 - by0);
  for (let i = 0; i < 7; i++) { const fx = bx0 + (bx1 - bx0) * (i + 0.5) / 7; g.fillStyle = LIGHTS[i % 4]; g.beginPath(); g.moveTo(fx - W * 0.012, by0 + W * 0.02); g.lineTo(fx + W * 0.012, by0 + W * 0.02); g.lineTo(fx, by0 + W * 0.045); g.fill(); }
  g.fillStyle = "#b5523e"; g.fillRect(bx0 + (bx1 - bx0) * 0.55, by1 - W * 0.05, W * 0.05, W * 0.05); g.fillStyle = "#ffc866"; g.fillRect(bx0 + (bx1 - bx0) * 0.55 + W * 0.022, by1 - W * 0.05, W * 0.006, W * 0.05); // 선물 상자
  snowCap(g, bx0 - W * 0.02, bx1 + W * 0.02, by1 + W * 0.01, W * 0.03);
  // 현관: 문틀 · 문(안쪽 장면은 확대할 때 따로 그려요) · 계단
  g.fillStyle = "#8a6a4c"; doorPath(g, door.x, door.bot - door.h / 2 - W * 0.006, door.w + W * 0.02, door.h + W * 0.012); g.fill();
  g.fillStyle = "#ffe2a0"; doorPath(g, door.x, door.bot - door.h / 2, door.w, door.h); g.fill(); // 문틈 사이 불빛(열리면 보여요)
  drawDoorPanel(g, door.x, door.bot - door.h / 2, door.w, door.h, 0);
  g.fillStyle = "#7d6a5e"; g.fillRect(door.x - door.w * 0.8, door.bot, door.w * 1.6, W * 0.018); g.fillRect(door.x - door.w * 0.95, door.bot + W * 0.018, door.w * 1.9, W * 0.018);
  // 눈 덮인 땅과 현관으로 이어진 길
  const gr = g.createLinearGradient(0, yBot, 0, H); gr.addColorStop(0, "#dfe5ff"); gr.addColorStop(1, "#aab4ec");
  g.fillStyle = gr; g.beginPath(); g.moveTo(-W * 0.1, H * 0.87); g.quadraticCurveTo(W * 0.15, H * 0.82, W * 0.35, H * 0.85); g.quadraticCurveTo(W * 0.6, H * 0.83, W * 0.8, H * 0.855); g.quadraticCurveTo(W * 0.95, H * 0.83, W * 1.1, H * 0.86); g.lineTo(W * 1.1, H * 1.05); g.lineTo(-W * 0.1, H * 1.05); g.fill();
  g.fillStyle = "rgba(110, 120, 210, .45)"; g.beginPath(); g.moveTo(door.x - door.w * 0.9, door.bot + W * 0.036); g.lineTo(door.x + door.w * 0.9, door.bot + W * 0.036); g.lineTo(door.x + W * 0.2, H * 1.05); g.lineTo(door.x - W * 0.22, H * 1.05); g.fill(); // 발자국 난 길
  for (const T of card.trees) spruce(g, T, t);
  g.globalAlpha = 1;
  // 내리는 눈(화면 기준, 확대할수록 옅어져요)
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = fade * Math.max(0, 1 - (s - 1) / 6);
  for (const f of card.flakes) { const y = ((f.y + t * f.v) % 1) * H, x = (f.x + Math.sin(t * 0.7 + f.ph) * 0.01) * W; g.fillStyle = "rgba(200, 215, 255, .85)"; g.beginPath(); g.arc(x, y, f.r * W / 260, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1;
}


// B안 집 안: 문을 열고 들어오면 보이는 실내. 확대할 때 문 너머로 보이고, 끝나면 시작 화면 배경이 돼요.
//   크림색 벽지 · 눈 오는 밤이 보이는 아치 창 · 그로롱 가족 색 깃발과 줄전구 · 나무 판벽과 마루 · 둥근 러그
//   (sx, sy, ss): 그로롱 장면이 놓일 자리(가운데, 크기) — 마루 높이를 책상에 맞춰요
function drawInterior(c, W, H, dpr, sx, sy, ss) {
  c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
  const g = c.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = rng(77);
  const floorY = Math.min(H * 0.86, sy - ss / 2 + ss * 0.8), wain = floorY - ss * 0.2;
  // 벽지
  const wall = g.createLinearGradient(0, 0, 0, wain); wall.addColorStop(0, "#f7e7cb"); wall.addColorStop(1, "#efd2a2");
  g.fillStyle = wall; g.fillRect(0, 0, W, wain);
  g.fillStyle = "rgba(196, 140, 80, .08)"; for (let x = 0; x < W; x += 22) g.fillRect(x, 0, 9, wain); // 줄무늬
  // 아치 창: 눈 오는 밤
  const wx = W / 2, ww = Math.min(W * 0.62, ss * 0.95), wt = Math.max(H * 0.24, sy - ss / 2 - ss * 0.02), wb = wain - ss * 0.06, ar = ww / 2;
  const arch = () => { g.beginPath(); g.moveTo(wx - ar, wb); g.lineTo(wx - ar, wt + ar); g.arc(wx, wt + ar, ar, Math.PI, 0); g.lineTo(wx + ar, wb); g.closePath(); };
  g.save(); g.shadowColor = "rgba(120, 70, 20, .35)"; g.shadowBlur = 18; g.fillStyle = "#8a5a3c"; g.translate(0, 0);
  g.beginPath(); g.moveTo(wx - ar - 10, wb + 10); g.lineTo(wx - ar - 10, wt + ar); g.arc(wx, wt + ar, ar + 10, Math.PI, 0); g.lineTo(wx + ar + 10, wb + 10); g.closePath(); g.fill(); g.restore();
  g.save(); arch(); g.clip();
  const night = g.createLinearGradient(0, wt, 0, wb); night.addColorStop(0, "#1b2340"); night.addColorStop(1, "#3c4d80"); g.fillStyle = night; g.fillRect(wx - ar, wt, ww, wb - wt);
  g.fillStyle = "#24453a"; for (let i = 0; i < 5; i++) { const tx = wx - ar + (ww * (i + 0.3)) / 5, th = (wb - wt) * (0.28 + r() * 0.18), tb = wb - (wb - wt) * 0.12; g.beginPath(); g.moveTo(tx, tb - th); g.lineTo(tx + th * 0.28, tb); g.lineTo(tx - th * 0.28, tb); g.fill(); }
  g.fillStyle = "#dfe6ff"; g.beginPath(); g.moveTo(wx - ar, wb); g.quadraticCurveTo(wx - ar * 0.3, wb - (wb - wt) * 0.2, wx + ar * 0.2, wb - (wb - wt) * 0.1); g.quadraticCurveTo(wx + ar * 0.7, wb - (wb - wt) * 0.18, wx + ar, wb - (wb - wt) * 0.08); g.lineTo(wx + ar, wb); g.fill();
  g.fillStyle = "rgba(255, 255, 255, .85)"; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(wx - ar + r() * ww, wt + r() * (wb - wt) * 0.85, 0.8 + r() * 1.6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#fff3c4"; g.beginPath(); g.arc(wx - ar * 0.55, wt + ar * 0.6, ar * 0.1, 0, Math.PI * 2); g.fill(); // 달(생각 풍선과 안 겹치게 왼쪽)
  g.restore();
  g.strokeStyle = "#8a5a3c"; g.lineWidth = 6; g.beginPath(); g.moveTo(wx, wt); g.lineTo(wx, wb); g.moveTo(wx - ar, wt + ar * 1.15); g.lineTo(wx + ar, wt + ar * 1.15); g.stroke(); // 창살
  g.fillStyle = "#e9dcc4"; g.fillRect(wx - ar - 16, wb + 4, ww + 32, 10); g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(wx - ar * 0.4, wb + 4, ar * 0.35, 6, 0, Math.PI, 0); g.fill(); // 창턱과 쌓인 눈
  // 깃발 줄과 줄전구
  const garland = (y0, sag, fn) => { g.strokeStyle = "rgba(120, 80, 40, .55)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-10, y0); g.quadraticCurveTo(W / 2, y0 + sag, W + 10, y0); g.stroke(); for (let i = 0; i <= 14; i++) { const t = i / 14, x = -10 + (W + 20) * t, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag) + t * t * y0; fn(x, y, i); } };
  garland(H * 0.2, H * 0.05, (x, y, i) => { g.fillStyle = LIGHTS[i % 4]; g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.lineTo(x, y + 16); g.fill(); });
  garland(wt - 8, H * 0.035, (x, y, i) => { if (i % 2) return; glow(g, x, y + 3, 14, "255, 214, 120", 0.5); g.fillStyle = "#ffe39a"; g.beginPath(); g.arc(x, y + 3, 3, 0, Math.PI * 2); g.fill(); });
  // 왼쪽 액자 · 오른쪽 벽등
  g.fillStyle = "#8a5a3c"; g.fillRect(W * 0.04, wt + ss * 0.08, W * 0.13, W * 0.16); g.fillStyle = "#a9d8b8"; g.fillRect(W * 0.05, wt + ss * 0.08 + W * 0.01, W * 0.11, W * 0.14);
  g.fillStyle = "#6fe38c"; g.beginPath(); g.arc(W * 0.105, wt + ss * 0.08 + W * 0.09, W * 0.03, 0, Math.PI * 2); g.fill(); // 액자 속 그로롱
  glow(g, W * 0.9, wt + ss * 0.12, W * 0.18, "255, 210, 120", 0.45); g.fillStyle = "#c99a52"; g.fillRect(W * 0.88, wt + ss * 0.1, W * 0.04, W * 0.06);
  // 판벽 · 마루 · 러그
  g.fillStyle = "#c08a58"; g.fillRect(0, wain, W, floorY - wain); g.fillStyle = "rgba(90, 50, 20, .18)"; for (let x = 8; x < W; x += W / 6) g.fillRect(x, wain + 6, W / 6 - 16, floorY - wain - 12);
  g.fillStyle = "#8a5a3c"; g.fillRect(0, wain - 4, W, 6);
  const fl = g.createLinearGradient(0, floorY, 0, H); fl.addColorStop(0, "#dcae78"); fl.addColorStop(1, "#c79158");
  g.fillStyle = fl; g.fillRect(0, floorY, W, H - floorY);
  g.strokeStyle = "rgba(120, 70, 30, .18)"; g.lineWidth = 1; for (let y = floorY + 14; y < H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.fillStyle = "rgba(242, 201, 160, .9)"; g.beginPath(); g.ellipse(W / 2, Math.min(H - 20, floorY + ss * 0.16), W * 0.42, ss * 0.11, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(255, 159, 195, .7)"; g.lineWidth = 3; g.beginPath(); g.ellipse(W / 2, Math.min(H - 20, floorY + ss * 0.16), W * 0.36, ss * 0.08, 0, 0, Math.PI * 2); g.stroke();
  // 따뜻한 불빛과 가장자리 그늘
  const warm = g.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, H * 0.75); warm.addColorStop(0, "rgba(255, 226, 160, .25)"); warm.addColorStop(0.7, "rgba(255, 226, 160, 0)"); warm.addColorStop(1, "rgba(90, 50, 20, .28)");
  g.fillStyle = warm; g.fillRect(0, 0, W, H);
  return c;
}

// 두 시안: A 글자 트리의 귤빛 장식 속 · B 눈 오는 밤 그로롱의 집 현관문 너머
const VARIANTS = {
  a: { build: buildCard, draw: drawCard, src: SCENE_SRC, faces: FACE_SRC, inside: ["#c07a2e", "#eeaa52"], warm: "255, 186, 72",
    clip: (g, card, ax, ay, s) => { g.beginPath(); g.arc(ax, ay, card.hole * BULB_R * s, 0, Math.PI * 2); },
    label: "책상에서 올해를 떠올리다 깜짝 놀라고, 곧 고민에 빠지는 그로롱" },
  b: { build: buildHouse, draw: drawHouse, src: "/recap/img/grorong/laptop.png", faces: { surprised: "/recap/img/grorong/laptop-surprised.png", thinking: "/recap/img/grorong/laptop-thinking.png" },
    inside: ["#f7e4c2", "#e9b97a"], warm: "255, 214, 140", interior: true,
    clip: (g, card, ax, ay, s) => doorPath(g, ax, ay, card.door.w * s, card.door.h * s),
    over: (g, card, ax, ay, s, show) => drawDoorPanel(g, ax, ay, card.door.w * s, card.door.h * s, show), // 문이 열리며 안이 보여요
    label: "눈 오는 밤, 집 안 식탁에서 노트북을 하다 깜짝 놀라고, 곧 고민에 빠지는 그로롱" },
};

/* ---------- 확대 연출 ---------- */
function zoomIntro(main, V) {
  const canvas = main.querySelector(".zoom-canvas");
  const scene = main.querySelector(".zoom-scene");
  const room = main.querySelector(".house-bg");
  const img = new Image(); img.src = V.src;
  const faces = Object.fromEntries(Object.entries(V.faces).map(([k, src]) => { const im = new Image(); im.src = src; return [k, im]; })); // 미리 받아 둬요
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let card = null, raf = 0, t0 = 0, done = false, end = null;

  function layout() {
    const r = main.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    card = V.build(r.width, r.height);
    const sr = scene.getBoundingClientRect(); // 마지막에 장면이 놓일 자리
    end = { x: sr.left - r.left + sr.width / 2, y: sr.top - r.top + sr.height / 2, size: sr.width, dpr };
    if (V.interior && room) drawInterior(room, r.width, r.height, dpr, end.x, end.y, end.size); // 집 안 그림(문 너머 · 마지막 배경)
  }
  function frame(now) {
    if (!main.isConnected || done) return;
    const g = canvas.getContext("2d");
    const p = Math.min(1, Math.max(0, (now - t0 - HOLD_MS) / ZOOM_MS));
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; // 천천히 → 빠르게 → 천천히
    const s = Math.exp(Math.log(end.size / card.hole) * e);
    const ax = card.target.x + (end.x - card.target.x) * e, ay = card.target.y + (end.y - card.target.y) * e; // 확대할 자리가 장면 자리로 옮겨 가요
    V.draw(g, card, s, ax - card.target.x * s, ay - card.target.y * s, 1 - Math.max(0, (e - 0.8) / 0.2) * 0.7, end.dpr);
    const size = card.hole * s; // 숨은 장면: 처음엔 점만 하다가 화면 가득해져요
    const pic = p >= 1 && faces.surprised.complete && faces.surprised.naturalWidth ? faces.surprised : img; // 마지막 장면은 놀란 얼굴로 넘겨요
    if (pic.complete && pic.naturalWidth && size > 1 && e > 0.12) {
      g.save(); g.setTransform(end.dpr, 0, 0, end.dpr, 0, 0);
      V.clip(g, card, ax, ay, s); g.clip();                                             // 장식 몸통(A)·현관문(B) 속에서만 보여요
      const show = Math.min(1, Math.max(0, (e - 0.12) / 0.33));                       // 처음엔 장식 얼굴·닫힌 문이 보이다가, 확대될수록 안쪽 장면이 떠올라요
      const inside = g.createLinearGradient(0, 0, 0, card.H);                          // 안쪽은 마지막 화면과 같은 배경색으로 차올라요
      inside.addColorStop(0, V.inside[0]); inside.addColorStop(1, V.inside[1]);
      g.globalAlpha = show; g.fillStyle = inside; g.fillRect(0, 0, card.W, card.H);
      if (room && room.width) g.drawImage(room, 0, 0, card.W, card.H);                // B안: 문 너머로 집 안이 보여요
      g.drawImage(pic, ax - size / 2, ay - size / 2, size, size);
      g.globalAlpha = 1;
      const warm = Math.max(0, 0.4 * show * (1 - e * 1.3));                            // 불빛에 살짝 물들어 있다가 또렷해져요
      if (warm > 0) { g.fillStyle = `rgba(${V.warm}, ${warm})`; g.fillRect(0, 0, card.W, card.H); }
      if (V.over) V.over(g, card, ax, ay, s, show);
      g.restore();
    }
    if (p >= 1) return finish();
    raf = requestAnimationFrame(frame);
  }
  function finish() {
    if (done) return; done = true; cancelAnimationFrame(raf);
    main.classList.add("zoom-done");
    const face = scene.querySelector("img");
    scene.dataset.face = "surprised"; face.src = V.faces.surprised;                // 깜짝!
    setTimeout(() => { if (main.isConnected) { scene.dataset.face = "thinking"; face.src = V.faces.thinking; } }, SURPRISE_MS); // 음… 뭐 했더라?
  }
  function start() {
    if (reduce) return finish();
    t0 = performance.now(); raf = requestAnimationFrame(frame);
  }
  // 글꼴을 기다리는 동안에도 카드부터 바로 보여 줘요
  layout();
  V.draw(canvas.getContext("2d"), card, 1, 0, 0, 1, end.dpr);
  main.addEventListener("click", (e) => { if (!done && !e.target.closest("button")) finish(); });
  addEventListener("resize", () => { if (!done) layout(); }, { passive: true });
  if (reduce) { layout(); return finish(); }
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const imgReady = img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Promise.race([Promise.all([fonts, imgReady]), wait(800)]).then(() => { if (!done) { V.draw(canvas.getContext("2d"), card, 1, 0, 0, 1, end.dpr); requestAnimationFrame(start); } });
}

/* ---------- 화면 ---------- */
/* ---------- A안: 피그마 시안(96:2133) 그대로 + 움직임 ----------
   하늘색 그라데이션 · 새해 카운트다운 · 녹아내리는 연두 2026 촛불(불꽃은 코드로 그려 일렁여요) · 번지는 불빛
   · 가끔 흘러내리는 촛농 · 앞에 선 그로롱과 "올해도 고생했다롱" 말풍선 · 공 두 개 · 흰 "시작하기"
   좌표는 피그마 390×844 프레임 기준에서 상태 바(62)를 뺀 값이에요. 브라우저 도구 막대(92)도 빼고 아래 여백을 맞췄어요. */
const NEW_YEAR = new Date("2027-01-01T00:00:00+09:00");
// 남은 시간 → 하루보다 많으면 "28일 23시간 56분", 마지막 날은 "23시간 56분 12초"
function countdown(target, now = Date.now()) {
  const left = Math.max(0, target - now);
  const d = Math.floor(left / 864e5), hr = Math.floor((left % 864e5) / 36e5), m = Math.floor((left % 36e5) / 6e4), sec = Math.floor((left % 6e4) / 1e3);
  const two = (n) => String(n).padStart(2, "0");
  if (left <= 0) return { done: true, text: "HAPPY 2027", label: "2027년 새해가 밝았어요", left };
  return d >= 1
    ? { text: `${d}일 ${hr}시간 ${m}분`, label: `2027년 새해까지 ${d}일 ${hr}시간 ${m}분`, left }
    : { text: `${hr}시간 ${m}분 ${sec}초`, label: `2027년 새해까지 ${hr}시간 ${m}분 ${sec}초`, left, last: true };
}
// 촛불 그림 안 자리(392×312 상자, 원본 784px 그림을 가로 0.5 · 세로 0.398로 늘인 좌표)
const SX = 392 / 784, SY = 312 / 784;
const WICK = { x: 391 * SX, y: 240 * SY };          // 심지 꼭대기
const DRIP_SPOTS = [[150, 269], [190, 279], [240, 299], [300, 317], [470, 284], [520, 309], [560, 326], [610, 307], [650, 284], [690, 318]].map(([x, y]) => ({ x: x * SX, y: y * SY + 3 }));

// o: W·H 캔버스 크기, wick 심지 자리, k 불꽃 크기 배수, drips 촛농 여부, lit 처음 불 세기(0이면 꺼진 채로 시작)
function candleFx(canvas, box, reduce, o = {}) {
  const g = canvas.getContext("2d");
  const W = o.W || 392, H = o.H || 312, K = o.k || 1, wick = o.wick || WICK, dripsOn = o.drips !== false, dpr = Math.min(2, window.devicePixelRatio || 1);
  let lit = o.lit ?? 1, igniteFrom = 0, igniteMs = 0;
  canvas.width = W * dpr; canvas.height = H * dpr;
  const drips = [];
  let nextDrip = performance.now() + 1800, raf = 0, flare = 0;
  function flame(t) {
    const flick = 1 + 0.06 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 13.7 + 1) + 0.025 * Math.sin(t * 23.3 + 2);
    if (lit <= 0.01) return;
    const grow = lit < 1 ? lit * (1 + 0.25 * Math.sin(lit * Math.PI)) : 1;     // 불이 붙을 때 살짝 크게 일었다가 자리 잡아요
    const h = 74 * K * grow * flick * (1 + flare * 0.25), w = 25 * K * grow * (1 + 0.05 * Math.sin(t * 7.3 + 2)) * (1 + flare * 0.15);
    const sway = (2.2 * Math.sin(t * 3.1) + 1.1 * Math.sin(t * 7.9 + 1)) * K;
    const bx = wick.x, by = wick.y + 2;
    g.save();
    g.globalCompositeOperation = "lighter";                                    // 불꽃 둘레 따뜻한 빛
    const halo = g.createRadialGradient(bx, by - h * 0.45, 2, bx, by - h * 0.45, h * 0.95);
    halo.addColorStop(0, `rgba(255, 196, 110, ${0.34 + 0.06 * Math.sin(t * 5)})`); halo.addColorStop(1, "rgba(255, 170, 80, 0)");
    g.fillStyle = halo; g.fillRect(bx - h, by - h * 1.5, h * 2, h * 2);
    g.restore();
    const path = (k) => {                                                       // 물방울 모양 불꽃(k: 크기 비율)
      const hh = h * k, ww = w * k, tipX = bx + sway * k, tipY = by - hh;
      g.beginPath(); g.moveTo(bx, by);
      g.bezierCurveTo(bx - ww * 0.66, by - hh * 0.06, bx - ww * 0.46 + sway * 0.25, by - hh * 0.58, tipX, tipY);
      g.bezierCurveTo(bx + ww * 0.46 + sway * 0.25, by - hh * 0.58, bx + ww * 0.66, by - hh * 0.06, bx, by);
    };
    g.save(); g.shadowColor = "rgba(255, 150, 50, .85)"; g.shadowBlur = 14 * K;
    path(1);
    const body = g.createLinearGradient(0, by, 0, by - h);
    body.addColorStop(0, "#ffb347"); body.addColorStop(0.35, "#ffcf5c"); body.addColorStop(0.8, "#ff9a2e"); body.addColorStop(1, "rgba(255, 110, 30, .7)");
    g.fillStyle = body; g.fill(); g.restore();
    path(0.62); const core = g.createLinearGradient(0, by, 0, by - h * 0.62);   // 하얗게 빛나는 속불
    core.addColorStop(0, "rgba(255, 255, 240, .95)"); core.addColorStop(1, "rgba(255, 244, 190, .55)");
    g.fillStyle = core; g.fill();
    g.fillStyle = "rgba(120, 150, 255, .28)"; g.beginPath(); g.ellipse(bx, by - 4 * K, 5 * K, 4 * K, 0, 0, Math.PI * 2); g.fill(); // 아래쪽 푸른 기운
    g.fillStyle = "rgba(255, 120, 40, .9)"; g.beginPath(); g.arc(bx, by + K, 2.2 * K, 0, Math.PI * 2); g.fill();   // 심지 불씨
  }
  function drawDrip(d, t) {
    const p = Math.min(1, (t - d.t0) / 1.9), e = 1 - Math.pow(1 - p, 3);
    const hold = (t - d.t0 - 1.9) - 1.6, alpha = hold > 0 ? Math.max(0, 1 - hold / 1.2) : 1;
    if (alpha <= 0) return false;
    const len = d.len * e, x = d.x, y = d.y, wd = d.w;
    g.save(); g.globalAlpha = alpha;
    const grad = g.createLinearGradient(x - wd, 0, x + wd, 0);
    grad.addColorStop(0, "#9fd067"); grad.addColorStop(0.35, "#e8fac4"); grad.addColorStop(1, "#86b852");
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(x - wd / 2, y); g.lineTo(x - wd / 2, y + len); g.arc(x, y + len, wd / 2 + 0.9, Math.PI, 0, true); g.lineTo(x + wd / 2, y); g.closePath(); g.fill();
    g.fillStyle = "rgba(255, 255, 255, .7)"; g.beginPath(); g.ellipse(x - wd * 0.15, y + len - 0.6, 0.9, 1.4, 0, 0, Math.PI * 2); g.fill(); // 반짝이는 촛농 끝
    g.restore();
    return true;
  }
  function frame(now) {
    if (!box.isConnected) return;
    const t = now / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    flare = Math.max(0, flare - 0.02);
    if (igniteMs) { lit = Math.min(1, (now - igniteFrom) / igniteMs); if (lit >= 1) igniteMs = 0; }
    if (dripsOn && !reduce && now > nextDrip) {                                             // 가끔 촛농이 흘러내려요
      const s = DRIP_SPOTS[Math.floor(Math.random() * DRIP_SPOTS.length)];
      drips.push({ x: s.x + (Math.random() - 0.5) * 4, y: s.y, len: 9 + Math.random() * 14, w: 3.4 + Math.random() * 1.4, t0: t });
      nextDrip = now + 3200 + Math.random() * 4200;
    }
    for (let i = drips.length - 1; i >= 0; i--) if (!drawDrip(drips[i], t)) drips.splice(i, 1);
    flame(t);
    if (!reduce) raf = requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { flare() { flare = 1; }, ignite(ms = 600) { igniteFrom = performance.now(); igniteMs = ms; } };
}

function candleLanding({ onStart, ab }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const q = Number(new URLSearchParams(location.search).get("cd"));            // ?cd=초 : 남은 시간을 흉내 내서 미리 보기
  const target = Number.isFinite(q) && q > 0 ? new Date(Date.now() + q * 1000) : NEW_YEAR;
  const text = h("p", { class: "cd-timer-text" });
  const tip = h("span", { class: "cd-timer-tip", "aria-hidden": "true" }, "2027년 1월 1일 0시까지");
  const timer = h("button", { type: "button", class: "cd-timer", "aria-live": "off" }, text, tip);
  let prev = "", fx = null, celebrated = false;
  function render() {
    const c = countdown(target);
    timer.setAttribute("aria-label", c.label);
    timer.classList.toggle("last", !!c.last);
    timer.classList.toggle("final", !!c.last && c.left <= 10000);
    if (c.done) {
      if (!celebrated) { celebrated = true; timer.classList.add("done"); text.textContent = c.text; if (fx) fx.flare(); burst(); }
      return;
    }
    // 바뀐 숫자만 아래에서 굴러 올라와요
    if (c.text.length !== prev.length) text.replaceChildren(...[...c.text].map((ch) => h("span", { class: /\d/.test(ch) ? "cd-dg" : ch === " " ? "cd-sp" : "cd-unit" }, ch)));
    else [...c.text].forEach((ch, i) => { if (ch !== prev[i]) { const sp = text.children[i]; sp.textContent = ch; if (!reduce) { sp.classList.remove("roll"); void sp.offsetWidth; sp.classList.add("roll"); } } });
    prev = c.text;
  }
  timer.addEventListener("click", () => { timer.classList.remove("tapped"); void timer.offsetWidth; timer.classList.add("tapped"); });
  const fxCanvas = h("canvas", { class: "cd-fx", "aria-hidden": "true" });
  const confetti = h("canvas", { class: "cd-confetti", "aria-hidden": "true" });
  const candleBox = h("div", { class: "cd-candle2" }, h("img", { src: "/recap/img/landing/candle-green-body.webp", alt: "" }), fxCanvas);
  // 시작 연출(피그마 130:4557): 아직 녹지 않은 멀쩡한 초를 크게 보여 주고 → 성냥이 다가와 불을 붙이면 → 화면이 물러나며 지금의 시작 화면이 나와요
  const playIntro = !reduce;
  const introCanvas = h("canvas", { class: "cd-intro-fx", "aria-hidden": "true" });
  const introLayer = playIntro ? h("div", { class: "cd-intro", "aria-hidden": "true" }, h("img", { src: "/recap/img/landing/candle-intact.webp", alt: "" }), introCanvas) : null;
  // 성냥: 그림(match-lit.png) 오른쪽 끝에서 잘린 나무 막대를 같은 각도·굵기로 이어 붙여, 왼쪽으로 와도 끝이 보이지 않아요
  const match = playIntro ? h("div", { class: "cd-match", "aria-hidden": "true" }, h("img", { src: "/recap/img/landing/match-lit.png", alt: "" }), h("span", { class: "cd-stick" })) : null;
  const scene = h("div", { class: "cd-scene", "aria-hidden": "false" },
    h("img", { class: "cd-paper1", src: "/recap/img/landing/floor-paper.svg", alt: "" }),
    h("img", { class: "cd-sh-grorong", src: "/recap/img/landing/shadow-grorong.svg", alt: "" }),
    h("img", { class: "cd-sh-ball2", src: "/recap/img/landing/shadow-ball2.svg", alt: "" }),
    h("div", { class: "cd-paper2" }, h("div", {}, h("img", { src: "/recap/img/landing/floor-paper2.svg", alt: "" }))),
    h("div", { class: "cd-glowwrap" },
      h("img", { class: "cd-glow2", src: "/recap/img/landing/candle-glow2.svg", alt: "" }),
      h("img", { class: "cd-glow2 ring", src: "/recap/img/landing/candle-glow2.svg", alt: "" })),
    candleBox,
    introLayer,
    timer,
    // 그로롱: 몸과 든 팔을 두 겹으로 나눠(grorong-stand.png를 자른 그림) 어깨를 축으로 손을 흔들며 인사해요
    h("div", { class: "cd-grorong", role: "img", "aria-label": "손을 흔들며 인사하는 그로롱" },
      h("img", { class: "gr-body", src: "/recap/img/landing/grorong-stand-body.png", alt: "" }),
      h("img", { class: "gr-arm", src: "/recap/img/landing/grorong-stand-arm.png", alt: "" })),
    h("div", { class: "cd-bubble" }, h("span", {}, "올해도 고생했다롱"), h("img", { src: "/recap/img/landing/bubble-arrow.svg", alt: "" })),
    h("img", { class: "cd-sh-ball1", src: "/recap/img/landing/shadow-ball1.svg", alt: "" }),
    h("div", { class: "cd-ball red" }, h("img", { src: "/recap/img/landing/ball-red.svg", alt: "" })),
    h("div", { class: "cd-ball blue" }, h("img", { src: "/recap/img/landing/ball-blue.svg", alt: "" })),
    confetti,
    match);
  const main = h("main", { class: `landing candle sky${playIntro ? " pre" : ""}` },
    ab ? h("div", { class: "cd-ab" }, ab) : null,
    scene,
    h("div", { class: "cd-bottom" },
      h("section", { class: "cd-copy" },
        h("h1", { class: "cd-title" }, "우리 26년에 뭐했지?", h("span", {}, "친구들과 올해를 엔딩 크레딧으로 공유해요"))),
      h("button", { type: "button", class: "cd-start white", onclick: onStart }, "시작하기")));
  // 새해가 되면 폭죽 한 번
  function burst() {
    if (reduce) return;
    const g = confetti.getContext("2d"), W = 390, H = 440, dpr = Math.min(2, devicePixelRatio || 1);
    confetti.width = W * dpr; confetti.height = H * dpr;
    const cols = ["#6fe38c", "#8ec5ff", "#ffc866", "#ff9fc3", "#ffffff", "#bbf451"];
    const ps = Array.from({ length: 120 }, () => ({ x: W / 2, y: 60, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 7 - 2, r: 2 + Math.random() * 3, c: cols[Math.floor(Math.random() * cols.length)], a: Math.random() * 6 }));
    const t0 = performance.now();
    (function step(now) {
      const k = (now - t0) / 1000; if (k > 3.2 || !confetti.isConnected) { g.clearRect(0, 0, confetti.width, confetti.height); return; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      for (const p of ps) { p.vy += 0.18; p.x += p.vx; p.y += p.vy; p.a += 0.2; g.globalAlpha = Math.max(0, 1 - k / 3.2); g.fillStyle = p.c; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); }
      requestAnimationFrame(step);
    })(t0);
  }
  // 시작 화면 요소가 하나씩 자연스럽게 나타나는 순서(ms). pop은 아래에서 톡 튀어나와요
  const REVEAL = [[".cd-glowwrap", 0], [".cd-timer", 180], [".cd-paper1", 300], [".cd-paper2", 300], [".cd-sh-grorong", 360], [".cd-sh-ball1", 380], [".cd-sh-ball2", 380],
    [".cd-ball.red", 420, "pop"], [".cd-ball.blue", 500, "pop"], [".cd-grorong", 520, "pop"], [".cd-bubble", 820, "pop"], [".cd-title", 960], [".cd-title span", 1100], [".cd-start", 1240], [".cd-ab", 1400]];
  for (const [sel, d, pop] of REVEAL) { const el = main.querySelector(sel); if (el) { el.classList.add("cd-rv"); if (pop) el.classList.add("pop"); el.style.setProperty("--d", `${d}ms`); } }
  const timers = [], anims = [];
  let introFx = null, finished = !playIntro;
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  function finish(skip) {                                                        // 연출 끝(또는 건너뛰기) → 시작 화면 요소가 차례로 나타나요
    if (finished) return; finished = true;
    timers.forEach(clearTimeout);
    if (skip) { anims.forEach((a) => a.cancel()); introLayer?.remove(); match?.remove(); }
    else setTimeout(() => { introLayer?.remove(); match?.remove(); }, 700);     // 녹은 초로 바뀌는 동안은 남겨 둬요
    main.classList.add("revealing"); main.classList.remove("pre");
    track("landing_intro_done");
    setTimeout(() => main.classList.remove("revealing"), 2400);
  }
  if (playIntro) {
    const ease = "cubic-bezier(.45, 0, .2, 1)";
    // 성냥: 오른쪽 위에서 들어와(시안 자리) → 심지까지 내려와 불꽃을 대고 → 불이 붙으면 빠져나가요. 초는 그 자리에 가만히 있어요
    anims.push(match.animate([
      { transform: "translate(300px, -190px)", opacity: 1, offset: 0 },
      { transform: "translate(0, 0)", opacity: 1, offset: 0.36, easing: ease },
      { transform: "translate(0, 0)", opacity: 1, offset: 0.46, easing: ease },
      { transform: "translate(-122px, 96px)", opacity: 1, offset: 0.66 },
      { transform: "translate(-122px, 96px)", opacity: 1, offset: 0.8, easing: "cubic-bezier(.5, 0, .8, .4)" },
      { transform: "translate(260px, -220px)", opacity: 0, offset: 1 },
    ], { duration: 2900, delay: 200, fill: "both" }));
    at(2200, () => introFx?.ignite(650));                                       // 심지에 불이 붙어요
    // 멀쩡한 초가 시작 화면의 초 자리·크기로 물러나요(392×312 상자의 녹은 초와 받침 중심·바닥을 맞췄어요)
    // 초: 불이 붙을 때까지 시안 자리에 가만히 있다가 → 시작 화면의 초 자리·크기로 물러나요(392×312 상자의 녹은 초와 받침 중심·바닥을 맞춘 값)
    anims.push(introLayer.animate([
      { transform: "translate(0, 0) scale(1)" },
      { transform: "translate(224.65px, -22.2px) scale(.6373)" },
    ], { duration: 1300, delay: 2900, easing: "cubic-bezier(.6, 0, .25, 1)", fill: "both" }));
    at(3950, () => { main.classList.add("lit"); introLayer.classList.add("out"); });   // 녹아내린 초로 바뀌며
    at(4150, () => finish());                                                            // 나머지 요소가 나타나요
    main.addEventListener("click", () => { if (!finished) { main.classList.add("lit"); finish(true); } }); // 누르면 건너뛰어요
  }
  render();
  queueMicrotask(() => {
    fx = candleFx(fxCanvas, candleBox, reduce);
    if (playIntro && !finished) introFx = candleFx(introCanvas, introLayer, false, { W: 597, H: 476, wick: { x: 298.1, y: 148 }, k: 1.57, drips: false, lit: 0 });
  });
  const iv = setInterval(() => { if (!main.isConnected) return clearInterval(iv); render(); }, 1000);
  return main;
}

/* ---------- B안: 피그마 시안(96:817 → 96:2923) — 눈 오는 밤 그로롱의 집 → 큰 창을 확대하면 차 마시는 그로롱 ----------
   1) 집 전체(house-night-fg.webp)가 화면을 채우고 눈이 내려요. 지붕 더듬이 전구는 숨 쉬듯 빛나요.
   2) 오른쪽 큰 창으로 천천히 확대돼요(시안 96:2923의 940×2034 자리까지).
   3) 확대 끝에 창 안 그림(grorong-tea-wide.webp, 피그마 145:5739)으로 자연스럽게 바뀌고, 문구 → 제목 → 부제 → "시작하기" 순서로 나타나요.
   좌표는 시안 390×844에서 상태 바(62)를 뺀 본문 기준이에요. 화면을 누르면 건너뛰고, 움직임 줄이기면 마지막 화면부터 보여요. */
// 집 확대 끝 자리: 차 마시는 그림(853×2944 → 476×1643, 상자 -41·-239)의 창살 간격(318px)과 집 그림 창살 간격(121px)이 2.628배라
// 집 상자(0,-62)를 scale 2.9333 · translate(-591.9, -1631)로 키우면 두 그림이 겹쳐요
// 피그마 145:5739에서 창 그림을 양옆·위아래로 넓힌 새 그림(1070×1470 → 694×953, 상자 -178·-228)으로 바꿨어요.
// 새 그림은 옛 그림과 같은 장면을 아래로 조금 내려 놓은 것이라(옛 본문 좌표 p → 새 자리 HB_MOVE.a·p + b, 두 그림을 겹쳐 맞춰 잰 값),
// 집 확대 끝 자리도 같은 만큼 옮겨요: t' = a·t + b + (a-1)·집 상자 원점, s' = a·s
const HB_MOVE = { a: 0.990099, bx: 2.97, by: 54.46 };
const HB_END = (() => {
  const t = { x: -591.9, y: -1631 }, s = 2.93326, bh = { x: 0, y: -62 }, { a, bx, by } = HB_MOVE;
  return { x: a * t.x + bx + (a - 1) * bh.x, y: a * t.y + by + (a - 1) * bh.y, s: a * s };
})();
// 같은 확대를 차 마시는 그림에 거꾸로 적용한 시작 자리(상자 원점 기준, transform-origin 0 0)
const HB_TEA0 = (() => {
  const bh = { x: 0, y: -62 }, bt = { x: -178, y: -228 }, k = 1 / HB_END.s;
  return { x: +(bh.x - bt.x - k * (bh.x + HB_END.x - bt.x)).toFixed(2), y: +(bh.y - bt.y - k * (bh.y + HB_END.y - bt.y)).toFixed(2) };
})();
// 차 마시는 그로롱 그림 + 움직이는 조각: 컵 밑 메움 · 컵과 두 손(호록 마셔요) · 감은 눈(깜빡) · 김 · 컵 앞을 지나는 창살
// 조각 자리는 옛 그림(853×2944, 상자 -41·-239 476×1643) 좌표로 적어 두고, 새 그림 상자(-178·-228 694×953)의 %로 바꿔요
function teaArt(alt) {
  const { a, bx, by } = HB_MOVE;
  const X = (px) => ((a * (-41 + px * 476 / 853) + bx + 178) / 694 * 100), Y = (py) => ((a * (-239 + py * 1643 / 2944) + by + 228) / 953 * 100);
  const at = (x0, y0, x1, y1) => ({ left: `${X(x0).toFixed(3)}%`, top: `${Y(y0).toFixed(3)}%`, width: `${(X(x1) - X(x0)).toFixed(3)}%`, height: `${(Y(y1) - Y(y0)).toFixed(3)}%` });
  const part = (cls, src, box) => h("img", { class: `tw ${cls}`, src, alt: "", style: at(...box) });
  return [
    h("img", { src: "/recap/img/landing-b/grorong-tea-wide-cross.jpg", alt }), // 창살(세로 막대 둘)이 감옥 같다는 의견에 십자 창틀로 바꾼 그림
    part("tw-under", "/recap/img/landing-b/tea-cup-under-cross.png", [232, 754, 354, 852]),
    part("tw-cup", "/recap/img/landing-b/tea-cup-cross.png", [244, 766, 342, 842]),
    part("tw-eyes", "/recap/img/landing-b/tea-eyes-closed.png", [255, 712, 337, 752]),
    h("span", { class: "tw tw-steam", style: at(266, 690, 302, 774) }, h("i"), h("i")),
  ];
}

/* 시작 화면 집: 초록 그로롱의 집(1086×1448). 위로 하늘 278px(위 띠를 뒤집어 이음) · 아래로 눈밭 293px을 이어 그려 1086×2019 → 본문 390×725.
   좌표는 본문 기준: 그림 픽셀 (x, y) → (x·390/1086, (y+278)·390/1086) */
const HB_GREEN = {
  src: "/recap/img/landing-b/house-snow.webp",
  s: 3.2, win: { x: 235.9, y: 442.8 }, // 큰 아치 창 가운데(그림 657·955)
  balls: [[168.1, 227.7], [230.9, 226.6]], // 지붕 더듬이 공
  lights: [[64.6, 354.4], [73.6, 361.6], [86.2, 363.1], [90.5, 391.8], [84.4, 399.0], [57.5, 404.7], [71.5, 405.1], [48.8, 408.3], [53.5, 438.8], [101.3, 442.1], [60.0, 446.4], [90.5, 449.3], [75.1, 451.0],
    [332.5, 394.3], [323.6, 399.3], [312.8, 399.7], [335.8, 427.3], [304.5, 431.7], [326.1, 433.5], [313.9, 435.2], [345.5, 466.5], [303.1, 468.3], [340.1, 471.2], [314.9, 474.4], [328.2, 475.5]], // 양쪽 트리 줄전구 25개
};
function greenHouse() {
  const at = ([x, y]) => ({ left: `${x}px`, top: `${y}px` });
  return h("div", { class: "hb-house hb-green", "aria-hidden": "true" },
    h("img", { src: HB_GREEN.src, alt: "" }),
    HB_GREEN.balls.map((p, i) => h("span", { class: "hb-bulb" + (i ? " late" : ""), style: at(p) })),
    // 전구마다 빠르기 · 시작을 엇갈려 반짝반짝(같은 값이 다시 나오게 정해 둔 수열)
    HB_GREEN.lights.map((p, i) => h("span", { class: "hb-light", style: { ...at(p), "--tw": `${(1.3 + ((i * 7) % 9) * 0.17).toFixed(2)}s`, "--td": `${(-((i * 0.61) % 2.4)).toFixed(2)}s` } })),
    h("span", { class: "hb-winpt" })); // 창 가운데 표시(방 안으로 들어갈 때 이 점 쪽으로 커져요)
}
/** 덮개(.bd-intro)가 창 가운데 쪽으로 커지며 걷히도록 기준점을 지금 창 자리에 맞춰요 */
function introToWindow(intro) {
  const pt = intro.querySelector(".hb-winpt");
  if (!pt) return;
  const a = intro.getBoundingClientRect(), b = pt.getBoundingClientRect();
  intro.style.transformOrigin = `${(b.left - a.left).toFixed(1)}px ${(b.top - a.top).toFixed(1)}px`;
}

/** 눈 오는 밤 그로롱의 집 → 큰 창을 확대하면 차 마시는 그로롱(B안 시작 연출). 시작 화면과 Recap 완성 화면이 같이 써요.
 *  host 맨 앞에 장면과 눈을 깔고, 확대가 끝나면(또는 누르면) host 의 .pre 를 떼고 .revealing 을 붙여 .lb-rv 글자를 차례로 띄워요.
 *  @param {HTMLElement} host  position 이 있는 상자(화면 가득)
 *  @param {{ alt?: string, delay?: number, onDone?: () => void }} opt  delay: 확대를 시작할 때(ms) */
export function houseBackdrop(host, { alt = "", delay = 1400, onDone, art = "tea" } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const green = art === "green"; // 시작 화면: 초록 집 그림(창 안 차 마시는 그림 없이 창으로 다가가기만 해요)
  const house = green ? greenHouse() : h("div", { class: "hb-house", "aria-hidden": "true" },
    h("img", { src: "/recap/img/landing-b/house-night-fg-cross.jpg", alt: "" }),
    h("span", { class: "hb-bulb", style: { left: "156px", top: "207px" } }),
    h("span", { class: "hb-bulb late", style: { left: "245px", top: "211px" } }));
  const tea = green ? null : h("div", { class: "hb-tea" }, ...teaArt(alt));
  const win = green ? null : h("div", { class: "hb-tea hb-win", "aria-hidden": "true" }, ...teaArt(""));   // 확대하는 동안 창 안만 먼저 보여 주는 같은 그림
  const snow = h("canvas", { class: "hb-snow", "aria-hidden": "true" });
  // 집·창 그림은 390 폭 시안 좌표 그대로 한 장면(scene)에 담고, 화면 가운데에 놓은 뒤 화면이 더 넓거나 길면 그만큼 키워요(위쪽 가운데 기준)
  const scene = h("div", { class: "hb-scene" }, tea, house, win);
  host.classList.add("hb");
  if (!reduce) host.classList.add("pre");
  host.prepend(scene, snow);
  snowfall(snow, host, { count: 60, size: 1.1, floor: 1.02, speed: 0.8, alpha: 0.85 });
  // 새 창 그림은 본문 y 725까지, 집 그림은 폭 390까지 그려져 있어요 → 그보다 큰 화면이면 장면을 키워 빈 곳이 없게
  const fit = () => { if (!host.isConnected) return removeEventListener("resize", fit); const r = host.getBoundingClientRect(); scene.style.setProperty("--hb-k", Math.max(1, r.width / 390, r.height / 725).toFixed(4)); };
  addEventListener("resize", fit); requestAnimationFrame(fit);
  const anims = [], timers = [];
  let finished = reduce;
  function finish(skip) {
    if (finished) return; finished = true;
    timers.forEach(clearTimeout);
    if (skip) anims.forEach((a) => a.finish());
    host.classList.add("revealing"); host.classList.remove("pre");
    if (onDone) onDone();
    setTimeout(() => host.classList.remove("revealing"), 1800);
  }
  if (reduce) return { finish };
  const d = delay - 1400; // 아래 시각은 시작 화면(1400ms 뒤 확대) 기준이에요
  // 집 → 큰 창(시안 96:817 → 96:2923). 끝 자리는 창살·창턱·선물 상자·눈 언덕이 차 마시는 그림과 딱 겹치게 맞췄어요
  const zoom = { duration: 2800, delay, easing: "cubic-bezier(.55, 0, .25, 1)", fill: "both" };
  if (green) { // 큰 아치 창 가운데가 화면 가운데(본문 x 195 · y 340)로 오며 3.2배까지 다가가요
    const { s, win: w } = HB_GREEN;
    anims.push(house.animate([{ transform: "translate(0, 0) scale(1)" }, { transform: `translate(${195 - s * w.x}px, ${340 - s * w.y}px) scale(${s})` }], zoom));
    timers.push(setTimeout(() => finish(), 4300 + d));
    host.addEventListener("click", (e) => { if (!finished && !e.target.closest("button")) finish(true); });
    return { finish };
  }
  anims.push(house.animate([
    { transform: "translate(0, 0) scale(1)" },
    { transform: `translate(${HB_END.x}px, ${HB_END.y}px) scale(${HB_END.s})` },
  ], zoom));
  // 차 마시는 그림도 집과 똑같이 움직여요(확대 끝 = 제자리). 그래서 창 안 그로롱이 집 그림에 붙어서 함께 커져요
  const teaFrom = { transform: `translate(${HB_TEA0.x}px, ${HB_TEA0.y}px) scale(${1 / HB_END.s})` }, teaTo = { transform: "translate(0, 0) scale(1)" };
  for (const el of [tea, win]) anims.push(el.animate([teaFrom, teaTo], zoom));
  anims.push(win.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 2000 + d, easing: "ease-in-out", fill: "both" }));   // 다가가는 동안 창 안에 그로롱이 비쳐요
  anims.push(house.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 3700 + d, easing: "ease-in-out", fill: "both" })); // 끝에 창 밖 풍경까지 차 마시는 그림으로
  anims.push(tea.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: 3690 + d, fill: "both" }));   // 집이 걷히기 직전 아래에 깔아 둬요(둘 다 반투명이면 화면이 흐려 보여요)
  timers.push(setTimeout(() => finish(), 4300 + d));
  host.addEventListener("click", (e) => { if (!finished && !e.target.closest("button")) finish(true); }); // 누르면 건너뛰어요
  return { finish };
}

/* ---------- 시작 화면: 눈 오는 밤 그로롱의 집 → 침대 속 그로롱(피그마 252:1754 · 252:1797) ----------
   1) 집 외관에서 큰 창으로 줌인(houseBackdrop 을 덮개로 깔아요. 창 안 책상 그로롱 그림은 숨겨요)
   2) 창이 커지는 도중에 그대로 창 안으로 들어가며 덮개가 걷히고, 이불 속에서 폰을 보는 그로롱(253:1851)이 나타나요
   3) 그로롱은 가끔 눈을 깜빡여요(눈 감은 그림 252:1797 을 잠깐 겹쳐요). 잠깐 뒤 아래에서 문구 → 제목 → 버튼이 올라와요
   4) 시작하기를 누르면 그 위로 약관 시트가 올라와요(249:1625)
   좌표는 시안 그대로 상태 바(62)를 뺀 390 폭 기준이에요. 그림이 아래로 길게(시안 y 794까지) 그려져 있어서 키 큰 화면에서도 잘리지 않아요. */
const BD_OPEN = "/recap/img/landing-bed/bed-open.webp";          // 눈 뜨고 폰 보는 그로롱(1086×1448, 피그마 253:1851 image 649)
const BD_TALL = "/recap/img/landing-bed/bed-closed-tall.webp";   // 아래 이불을 늘려 그린 눈 감은 그림(1086×1957, image 648) — 바탕 · 깜빡임용

function bedLanding({ onStart, ab }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 시안 그대로: 늘린 그림(바탕) 위에 눈 뜬 그림을 얹고, 깜빡일 땐 눈 뜬 그림과 같은 비율로 맞춘 눈 감은 그림을 두 눈 자리에만 겹쳐요
  const stage = h("div", { class: "bd-stage" },
    h("img", { class: "bd-base", src: BD_TALL, alt: "" }),
    h("img", { class: "bd-art", src: BD_OPEN, alt: "" }),
    h("img", { class: "bd-peel", src: "/recap/img/landing-bed/peel.png", alt: "" }), // 이불 위 귤껍질(깨알 디테일)
    h("img", { class: "bd-shut", src: BD_TALL, alt: "" }));
  const room = h("div", { class: "bd-room", "aria-hidden": "true" }, stage);
  const main = h("main", { class: "landing bd" + (reduce ? "" : " pre"), "aria-label": "눈 오는 밤, 이불 속에서 폰을 보며 웃는 그로롱" },
    room, ab,
    h("div", { class: "bd-fade", "aria-hidden": "true" }),
    h("div", { class: "hb-bottom" },
      h("section", { class: "hb-copy" },
        h("p", { class: "hb-say lb-rv", style: { "--d": "0ms" } }, h("span", { class: "hb-mini" }, h("img", { src: "/recap/img/landing-b/grorong-mini.png", alt: "" })), ": 올해도 고생했다롱"),
        h("h1", { class: "hb-title" },
          h("span", { class: "lb-rv", style: { "--d": "160ms" } }, "우리 26년에 뭐했지?"),
          h("span", { class: "hb-sub lb-rv", style: { "--d": "320ms" } }, "친구들과 올해를 엔딩 크레딧으로 공유해요"))),
      h("button", { type: "button", class: "hb-start lb-rv", style: { "--d": "480ms" }, onclick: onStart }, "시작하기")));
  // 늘린 그림 끝(시안 y 794)이 아래 하늘색이 꽉 차는 곳(바닥 위 134)까지만 닿으면 돼요 → 화면이 그보다 길거나 390보다 넓을 때만 키워요
  const fit = () => { if (!main.isConnected) return removeEventListener("resize", fit); stage.style.setProperty("--k", Math.max(1, main.clientWidth / 390, (main.clientHeight - 134) / 794).toFixed(4)); };
  addEventListener("resize", fit); requestAnimationFrame(fit);

  let shown = false;
  const reveal = () => {
    if (shown) return; shown = true;
    track("landing_intro_done");
    main.classList.add("revealing"); main.classList.remove("pre");
    setTimeout(() => main.classList.remove("revealing"), 1800);
  };
  if (reduce) { requestAnimationFrame(reveal); return main; }
  const intro = h("div", { class: "bd-intro" });
  main.append(intro);
  let inHouse = true;
  const enterRoom = () => {
    if (!inHouse) return; inHouse = false;
    introToWindow(intro);
    const go = { duration: 1000, easing: "cubic-bezier(.5, 0, .3, 1)", fill: "both" };
    intro.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.7)", opacity: 0 }], go).finished.then(() => intro.remove(), () => intro.remove());
    room.animate([{ transform: "scale(1.3)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], go);
    setTimeout(reveal, 2000);
    setTimeout(blink, 1300);
  };
  // 눈 깜빡임: 2.4–4.4초마다 0.13초 눈을 감아요. 가끔은 두 번 연달아 깜빡여요
  const blink = () => {
    if (!main.isConnected) return;
    const twice = Math.random() < 0.25;
    main.classList.add("blink");
    setTimeout(() => main.classList.remove("blink"), 130);
    if (twice) setTimeout(() => { main.classList.add("blink"); setTimeout(() => main.classList.remove("blink"), 120); }, 300);
    setTimeout(blink, 2400 + Math.random() * 2000);
  };
  houseBackdrop(intro, { alt: "", onDone: enterRoom, art: "green" }); // 누르면(건너뛰기) 바로 방 안으로
  setTimeout(enterRoom, 2700); // 집 확대(1.4초부터 2.8초 동안)가 절반쯤 와서 창이 화면을 채워 갈 때 창 안으로 들어가요
  main.addEventListener("click", (e) => { if (!inHouse && !shown && !e.target.closest("button")) reveal(); }); // 집 장면에선 누르면 줌인을 건너뛰고, 방 안에선 문구가 바로 나와요
  return main;
}

/* ---------- 시작 화면 B(비교용): 책상 앞 그로롱 ----------
   A안처럼 먼저 눈 오는 밤 그로롱의 집 외관에서 창으로 줌인하다가(houseBackdrop 덮개), 창 안으로 들어가면
   피그마 264:1961(책상에서 노트북 두드리는 그로롱, 넓게) → 249:1607(얼굴 쪽으로 다가가 땀 한 방울, 아래 문구 · 시작하기). 눈 깜빡임은 281:2164(눈 감음).
   좌표는 시안 그대로 상태 바(62)를 뺀 390×690 판 기준이에요. 그림 한 장(넓은 그림)을 시안 구도까지 그대로 키워요(바꿔 끼우는 그림이 없어 겹침이 없어요).
   피그마 249:1607(다가간 구도) 그림은 넓은 그림(264:1966)을 같은 배율로 y 648부터 잘라 낸 것과 같아요(두 그림을 겹쳐 맞췄어요).
   그래서 넓은 그림 한 장을 1.666배 키우면 그대로 시안 구도가 돼요. 눈 감은 조각은 281:2164 그림의 감은 눈 선을 뜬 눈 자리에 옮겨 그렸어요. */
const DK_WIDE = "/recap/img/landing-desk/desk-wide.webp";   // 넓게(1620×2875, image 648 · 264:1966). 땀방울은 지우고(나중에 맺혀요) 키워도 덜 흐리게 원본 크기 그대로
const DK_SWEAT = "/recap/img/landing-desk/sweat.png";      // 넓은 그림 x 936 · y 1289 · 66×97 에서 오려 낸 땀방울(아래 테두리까지)
const DK_BLINK = "/recap/img/landing-desk/desk-blink.png"; // 다가간 그림 x 596 · y 768 · 320×110: 뜬 눈을 얼굴색으로 메우고, 옆으로 옮긴 눈 자리에 감은 눈 선(281:2164)을 얹은 조각(가장자리 8px 투명)
// 딴생각하는 눈(피그마 281:2211): 줌 도중 두 눈이 옆(창 쪽)으로 16.8px(넓은 그림 픽셀) 살짝 옮겨 가요
const DK_NOEYE = "/recap/img/landing-desk/desk-noeye.png";   // 같은 자리 · 크기에서 뜬 눈만 얼굴색으로 메운 조각(눈동자가 옮겨 가면 비는 곳을 채워요)
const DK_PUPILS = "/recap/img/landing-desk/desk-pupils.png"; // 281:2211 Object(두 눈, 264×71) — 다가간 그림 x 605.42 · y 779 자리, 처음엔 원래 눈 자리(+16.8 · +1.8)에서 시작
const DK_LOOK_AT = 0.5; // 줌이 절반쯤 왔을 때 눈을 옆으로 옮기기 시작해요
// 노트북 위 팔: 넓은 그림 x 725 · y 1570 · 295×225 에서 팔 테두리를 따라(위쪽은 얼굴색을 조금 더) 오려 낸 조각. 줌 전 ~ 줌 초반에 톡톡 눌러 타자 치는 것처럼 보여요
const DK_PAW = "/recap/img/landing-desk/paw.png";
// 왼손: 노트북 뚜껑 위로 반쯤 보이는 손(넓은 그림 x 330 · y 1432 · 172×95, 뚜껑 윗선까지). 오른팔과 번갈아 들었다 내리며 양손으로 타자 쳐요
const DK_PAW_L = "/recap/img/landing-desk/paw-left.png";
// 타자를 멈추면 움직임 선(머리 양옆 · 손 옆)이 사라져요: 선만 바탕색으로 메운 덮개 3개(넓은 그림 왼쪽 x 392 · y 1212, 오른쪽 x 1108 · y 1172, 손 옆 x 870 · y 1745)
const DK_CALM = ["l", "r", "p"].map((k) => `/recap/img/landing-desk/calm-${k}.png`);
// 다가간 시안(249:1607) 그림의 책상 아랫부분(다가간 그림 y 1170~1948 = 넓은 그림 y 1818~2596): 넓은 그림의 책상 앞 모서리 선이 없고 주황이 이어져요.
// 다가가는 동안 이 조각으로 바뀌어서, 아래 문구("올해도 고생했다롱") 뒤로 책상 선이 지나가지 않아요
const DK_FRONT = "/recap/img/landing-desk/desk-front.jpg";
const DK_TYPE_END = 0.35; // 줌이 이만큼(35%) 진행될 때까지 타자를 쳐요
// 줌: 넓은 그림(판 x −23 · y −42.77 · 0.26975배, 264:1966) → 249:1607 구도(판 x −165.21 · y −383.86 · 0.44940배) = 1.666배.
// 얼굴(두 눈 가운데쯤, 넓은 그림 픽셀 752 · 1440)이 판 (179.9, 345.7) → (172.7, 263.3) 로 가요
const DK_ZOOM = { s: 1.66597, px: 752, py: 1440, x0: -23, y0: -42.77, k0: 0.269753, x1: -165.21, y1: -383.86, k1: 0.449401 };
const DK_ZOOM_MS = 2200; // 얼굴로 다가가는 시간(1.1초는 너무 빨라서 두 배로)

function deskLanding({ onStart, ab }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 넓은 그림과 손 조각을 한 상자에 담아 같이 키워요(손은 상자 안에서만 톡톡 움직여요)
  const wide = h("div", { class: "dk-wide" }, h("img", { src: DK_WIDE, alt: "" }),
    h("img", { class: "dk-noeye", src: DK_NOEYE, alt: "" }), h("img", { class: "dk-pupils", src: DK_PUPILS, alt: "" }), // 처음엔 원래 그림과 똑같이 겹쳐 있어요
    h("img", { class: "dk-paw-l", src: DK_PAW_L, alt: "" }), h("img", { class: "dk-paw", src: DK_PAW, alt: "" }),
    DK_CALM.map((src, i) => h("img", { class: `dk-calm dk-calm-${"lrp"[i]}`, src, alt: "" })),
    h("img", { class: "dk-calm dk-front", src: DK_FRONT, alt: "" }));
  const stage = h("div", { class: "dk-stage" }, wide, h("img", { class: "dk-shut", src: DK_BLINK, alt: "" }), h("img", { class: "dk-sweat", src: DK_SWEAT, alt: "" }));
  // 눈 깜빡임(얼굴로 다 다가간 뒤부터): 2.4–4.4초마다 0.13초 눈을 감아요. 가끔은 두 번 연달아 깜빡여요
  const blink = () => {
    if (!main.isConnected) return;
    const twice = Math.random() < 0.25;
    main.classList.add("blink");
    setTimeout(() => main.classList.remove("blink"), 130);
    if (twice) setTimeout(() => { main.classList.add("blink"); setTimeout(() => main.classList.remove("blink"), 120); }, 300);
    setTimeout(blink, 2400 + Math.random() * 2000);
  };
  const fade = h("div", { class: "dk-fade", "aria-hidden": "true" });
  const room = h("div", { class: "dk-room", "aria-hidden": "true" }, stage);
  const main = h("main", { class: "landing dk" + (reduce ? "" : " pre"), "aria-label": "눈 오는 밤 그로롱의 집 창 안, 연말까지 책상 앞에서 노트북을 두드리던 그로롱이 얼굴 가득 땀 한 방울 흘리며 우리를 봐요" },
    room, ab, fade,
    h("div", { class: "hb-bottom" },
      h("section", { class: "hb-copy" },
        h("p", { class: "hb-say lb-rv", style: { "--d": "0ms" } }, h("span", { class: "hb-mini" }, h("img", { src: "/recap/img/landing-b/grorong-mini.png", alt: "" })), ": 올해도 고생했다롱"),
        h("h1", { class: "hb-title" },
          h("span", { class: "lb-rv", style: { "--d": "120ms" } }, "우리 26년에 뭐했지?"),
          h("span", { class: "hb-sub lb-rv", style: { "--d": "240ms" } }, "친구들과 올해를 엔딩 크레딧으로 공유해요"))),
      h("button", { type: "button", class: "hb-start lb-rv", style: { "--d": "360ms" }, onclick: onStart }, "시작하기")));
  // 가까운 그림(판 아래 끝 690)이 화면 맨 아래까지 꽉 차게 키워요(그라데이션은 문구 직전에야 깔려서, 그 전에 아래가 비면 잘려 보여요)
  // 화면이 판(690)보다 짧으면 판 아래 끝을 화면 아래에 맞춰요(위 초록 벽을 조금 잘라요) → 아래 문구와 책상 · 노트북 사이가 시안 그대로라 문구가 그림 선에 걸리지 않아요
  const fit = () => {
    if (!main.isConnected) return removeEventListener("resize", fit);
    const W = main.clientWidth, H = main.clientHeight, k = Math.max(1, W / 390, H / 690);
    stage.style.setProperty("--k", k.toFixed(4)); stage.style.setProperty("--dy", `${Math.min(0, H - 690 * k).toFixed(2)}px`);
  };
  addEventListener("resize", fit); requestAnimationFrame(fit);
  // 얼굴을 기준점으로 키워요. 얼굴 자리(P → Q)는 줌 앞쪽에서 거의 다 옮겨 두고 끝으로 갈수록 잦아들어요
  const Z = DK_ZOOM, L = { x: Z.px * Z.k0, y: Z.py * Z.k0 }; // 넓은 그림 안 얼굴 자리(요소 좌표)
  const P = { x: Z.x0 + L.x, y: Z.y0 + L.y }, Q = { x: Z.x1 + Z.px * Z.k1, y: Z.y1 + Z.py * Z.k1 };
  wide.style.transformOrigin = `${L.x}px ${L.y}px`;
  const zoomAt = (sc, x, y) => `translate(${x - P.x}px, ${y - P.y}px) scale(${sc})`; // 얼굴을 (x, y)에 두고 sc 배
  let stage2 = false, shown = false;
  const reveal = () => {
    if (shown) return; shown = true;
    track("landing_intro_done");
    main.classList.add("revealing"); main.classList.remove("pre");
    setTimeout(() => main.classList.remove("revealing"), 1800);
  };
  const toClose = (skip) => {
    if (stage2) return; stage2 = true;
    main.classList.add("near");
    if (skip || reduce) { main.classList.remove("typing"); main.classList.add("look", "still"); wide.style.transform = zoomAt(Z.s, Q.x, Q.y); main.classList.add("wet"); if (!reduce) setTimeout(blink, 1200); return; } // 건너뛰면 바로 다 다가간 구도
    // 다 다가가면(DK_ZOOM_MS) 땀이 맺혀 삐질 흘러내려요(1.3초). 그림은 가만히, 땀방울만 움직여요
    setTimeout(() => main.classList.add("look"), DK_ZOOM_MS * DK_LOOK_AT); // 다가가는 도중 눈이 스르르 옆으로(딴생각)
    setTimeout(() => main.classList.add("sweating"), DK_ZOOM_MS + 50);
    setTimeout(() => main.classList.add("wet"), DK_ZOOM_MS + 50 + 1300);
    setTimeout(blink, DK_ZOOM_MS + 50 + 1300 + 500); // 땀이 다 흘러내리고 잠깐 뒤 첫 깜빡임
    // 천천히 다가가요: 처음과 끝만 부드럽게 늦추고 가운데는 고른 속도로
    const go = { duration: DK_ZOOM_MS, easing: "cubic-bezier(.45, 0, .35, 1)", fill: "both" };
    // 크기는 곱으로 커져야 일정한 속도로 다가가 보여요 → 중간 단계를 로그 간격으로 촘촘히 넣어요(그림 한 장만 키워요)
    const steps = 24;
    const frame = (k) => { const p = k / steps, u = 1 - (1 - p) * (1 - p); return { sc: Math.pow(Z.s, p), x: P.x + (Q.x - P.x) * u, y: P.y + (Q.y - P.y) * u }; };
    wide.animate(Array.from({ length: steps + 1 }, (_, k) => { const f = frame(k); return { transform: zoomAt(f.sc, f.x, f.y) }; }), go);
  };
  if (reduce) { toClose(true); requestAnimationFrame(reveal); return main; }
  // 1) 집 외관 → 창으로 줌인(A안과 같은 덮개). 창이 화면을 채워 갈 때 창 안(책상 그로롱)으로 들어가요
  const intro = h("div", { class: "bd-intro dk-intro" });
  main.append(intro);
  let inHouse = true;
  const timers = [];
  const enterRoom = () => {
    if (!inHouse) return; inHouse = false;
    introToWindow(intro);
    const go = { duration: 1000, easing: "cubic-bezier(.5, 0, .3, 1)", fill: "both" };
    intro.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.7)", opacity: 0 }], go).finished.then(() => intro.remove(), () => intro.remove());
    room.animate([{ transform: "scale(1.3)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }], go);
    // 2) 노트북 두드리기(들어와서 2초) → 얼굴로 천천히 다가가기(DK_ZOOM_MS) → 땀 삐질(1.3초) → 문구
    main.classList.add("typing"); // 들어오자마자 타닥타닥 → 줌이 35% 갈 때까지
    timers.push(setTimeout(() => toClose(), 2000), setTimeout(() => { main.classList.remove("typing"); main.classList.add("still"); }, 2000 + DK_ZOOM_MS * DK_TYPE_END), setTimeout(reveal, 2000 + DK_ZOOM_MS + 50 + 650)); // 땀이 흘러내리는 중에 문구 · 버튼이 올라오기 시작해요
  };
  houseBackdrop(intro, { alt: "", onDone: enterRoom, art: "green" }); // 집 장면에서 누르면 줌인을 건너뛰고 바로 창 안으로
  timers.push(setTimeout(enterRoom, 2700));
  // 창 안에서 누르면 남은 연출을 건너뛰고 끝 화면으로
  main.addEventListener("click", (e) => { if (inHouse || shown || e.target.closest("button")) return; timers.forEach(clearTimeout); toClose(true); reveal(); });
  return main;
}

export function landingView({ onStart, onHow, variant = "a", onVariant }) {
  const V = VARIANTS[variant] || VARIANTS.a;
  // 시작하기 연출 비교 토글(맨 위 가운데): A = 지금 시작 화면(그로롱의 집 · 침대), B = 책상 앞 그로롱
  const ab = onVariant ? h("div", { class: "ab-toggle land-ab land-ab-top", role: "group", "aria-label": "시작하기 연출 시안 고르기" }, [["b", "A", "A안: 그로롱의 집"], ["d", "B", "B안: 책상 앞 그로롱"]].map(([k, label, name]) => h("button", {
    type: "button", "aria-pressed": String(k === variant), "aria-label": name,
    onclick: (e) => { e.stopPropagation(); if (k !== variant) onVariant(k); },
  }, label))) : null;
  if (variant === "c") return officeLanding({ onStart });     // C안: 사무실에서 일하다 12월인 걸 알아채는 그로롱
  if (variant === "d") return deskLanding({ onStart, ab });     // B안(비교): 책상 앞 그로롱(피그마 264:1961 → 249:1607)
  if (variant === "b") return bedLanding({ onStart, ab });      // 그로롱의 집: 집 외관 → 창 줌인 → 침대 속 그로롱(피그마 252:1754 · 252:1797)
  return candleLanding({ onStart }); // A안: 촛불(피그마 96:2133 + 130:4557 시작 연출). B안(레일)은 지웠어요
  /* 예전 B안(코드로 그린 집 → 현관문 확대 → 노트북 그로롱)은 아래에 남겨 두지만 쓰지 않아요 */
  const main = h("main", { class: "landing zoom" + (variant === "b" ? " house" : "") },
    variant === "b" ? h("canvas", { class: "house-bg", "aria-hidden": "true" }) : null,
    h("canvas", { class: "zoom-canvas", "aria-hidden": "true" }),
    h("header", { class: "land-top zoom-ui" },
      h("span", { class: "land-logo" }, h("span", { class: "logo-mark", "aria-hidden": "true" }), "그로잇"), ab),
    h("section", { class: "land-hero zoom-ui" },
      h("p", { class: "land-kicker" }, "그로잇 × 2026 연말 회고"),
      h("h1", {}, "우리 26년에 뭐했지?", h("br"), h("span", {}, "친구들과 올해를 엔딩 크레딧으로"))),
    h("div", { class: "zoom-scene", role: "img", "aria-label": V.label },
      h("img", { src: V.src, alt: "" }),
      h("span", { class: "zoom-mark", "aria-hidden": "true" }, "!"),
      h("span", { class: "zoom-think", "aria-hidden": "true" }, h("i"), h("i"), h("b", {}, "?"))),
    h("button", { type: "button", class: "land-how zoom-ui", onclick: onHow }, "어떻게 하는 건가요?"),
    h("div", { class: "land-cta single zoom-ui" },
      h("button", { type: "button", class: "land-btn primary", onclick: onStart }, "시작하기")),
    h("p", { class: "zoom-hint", "aria-hidden": "true" }, "화면을 누르면 건너뛰어요"));
  requestAnimationFrame(() => requestAnimationFrame(() => zoomIntro(main, V)));
  return main;
}

/* ---------- 시작 화면 C: 사무실의 그로롱 ----------
   구도: 맨 앞 가운데 그로롱이 우리를 보고 앉아 긴 작업대에서 서류를 처리해요. 뒤로는 줄지어 앉은 동료 그로롱들의 뒷모습이
   멀어지고, 양쪽 끝엔 가까운 동료가 크게 잘려 보여요. 벽 일력이 1월 → 12월로 점점 빠르게 뜯겨 나가다 12월에서 멈추면,
   그로롱이 깜짝 놀라고(!) → "올해 뭐했지?" 생각에 잠겨요. 그다음 아래에서 문구 → 제목 → 버튼이 올라와요(누르면 건너뛰기).
   장면은 390×844 시안 좌표 그대로 한 판(.of-stage)에 그리고, 화면이 더 크면 그만큼 키워요(위쪽 가운데 기준).
   그로롱은 기본 그로롱 그림(landing-rail/grorong.webp). 뒷모습 그림은 없어서 동료들은 같은 모양(초록 둥근 머리 · 더듬이)을 SVG로 그려요. */
const OF_IMG = "/recap/img/landing-rail/grorong.webp"; // 기본 그로롱(600×801)
const OF_FLIP = [520, 430, 360, 300, 250, 220, 200, 200, 230, 300, 420]; // 1월→2월 … 11월→12월 사이(ms): 점점 빨라지다 연말에 느려져요
const OF_BACK = '<svg viewBox="0 0 100 124" aria-hidden="true"><defs><radialGradient id="ofg" cx="42%" cy="32%" r="72%"><stop offset="0" stop-color="#d9efc5"/><stop offset="1" stop-color="#a5cd87"/></radialGradient></defs>'
  + '<path d="M38 34 L27 8 M62 34 L73 8" stroke="#b2d796" stroke-width="5.5" stroke-linecap="round"/><circle cx="26" cy="7" r="7.5" fill="url(#ofg)"/><circle cx="74" cy="7" r="7.5" fill="url(#ofg)"/>'
  + '<path d="M20 124 C19 88 30 74 50 74 C70 74 81 88 80 124 Z" fill="url(#ofg)"/><ellipse cx="50" cy="52" rx="41" ry="37" fill="url(#ofg)"/></svg>';

function officeLanding({ onStart }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 동료 뒷모습: x · y 는 발밑 가운데(시안 좌표), w 는 폭, d 는 타자 박자 어긋남
  const back = (x, y, w, d, cls = "") => { const el = h("div", { class: "of-back" + (cls ? " " + cls : ""), style: { left: `${x - w / 2}px`, top: `${y - w * 1.24}px`, width: `${w}px`, "--d": `${d}s` } }); el.innerHTML = OF_BACK; return el; };
  const table = (y, hgt, cls = "") => h("div", { class: "of-tbl" + (cls ? " " + cls : ""), style: { top: `${y}px`, height: `${hgt}px` } });
  const calNum = h("b", {}, "1"), calPage = h("div", { class: "of-cal-page" }, calNum, h("small", {}, "월"));
  const cal = h("div", { class: "of-cal" }, h("span", { class: "of-cal-ring" }), h("div", { class: "of-cal-head" }, "2026"), calPage);
  const think = h("div", { class: "of-think" }, h("i"), h("i"), h("p", {}, "올해 뭐했지?"));
  const hero = h("div", { class: "of-hero working" }, h("img", { src: OF_IMG, alt: "" }), think);
  const line = h("div", { class: "of-line" }); // 작업대 위로 서류가 왼쪽 → 오른쪽으로 지나가요
  const stage = h("div", { class: "of-stage" },
    h("div", { class: "of-wall" }, h("i", { class: "of-crack a" }), h("i", { class: "of-crack b" })),
    h("div", { class: "of-lamp" }, h("i")), cal,
    // 맨 뒤 줄 → 가운데 줄 → 양쪽 끝 가까운 동료(앞쪽일수록 크고 또렷해요)
    table(330, 16, "far"), back(38, 370, 62, -0.2, "far"), back(118, 370, 62, -0.6, "far"), back(272, 370, 62, -0.4, "far"), back(352, 370, 62, -0.1, "far"),
    table(388, 22, "mid"), back(66, 466, 96, -0.5, "mid"), back(324, 466, 96, -0.3, "mid"),
    table(460, 26), back(-6, 620, 168, -0.15, "near"), back(398, 620, 168, -0.45, "near"),
    hero,
    h("div", { class: "of-desk" }, line));
  const main = h("main", { class: "landing of" + (reduce ? "" : " pre"), "aria-label": "사무실에서 정신없이 일하던 그로롱이 벽 달력이 12월인 걸 보고, 올해 뭐했지 생각해요" },
    h("div", { class: "of-room", "aria-hidden": "true" }, stage),
    h("div", { class: "of-fade", "aria-hidden": "true" }),
    h("div", { class: "hb-bottom" },
      h("section", { class: "hb-copy" },
        h("p", { class: "hb-say lb-rv", style: { "--d": "0ms" } }, h("span", { class: "hb-mini" }, h("img", { src: "/recap/img/landing-b/grorong-mini.png", alt: "" })), ": 벌써 12월이라롱…?"),
        h("h1", { class: "hb-title" },
          h("span", { class: "lb-rv", style: { "--d": "160ms" } }, "우리 26년에 뭐했지?"),
          h("span", { class: "hb-sub lb-rv", style: { "--d": "320ms" } }, "친구들과 올해를 엔딩 크레딧으로 공유해요"))),
      h("button", { type: "button", class: "hb-start lb-rv", style: { "--d": "480ms" }, onclick: onStart }, "시작하기")));
  // 화면이 390×844 보다 넓거나 길면 장면을 그만큼 키워요
  const fit = () => { if (!main.isConnected) return removeEventListener("resize", fit); stage.style.setProperty("--k", Math.max(1, main.clientWidth / 390, main.clientHeight / 844).toFixed(4)); };
  addEventListener("resize", fit); requestAnimationFrame(fit);

  const timers = [];
  let month = 1, finished = false, paperT = 0;
  const setMonth = (m) => { month = m; calNum.textContent = String(m); cal.classList.toggle("dec", m === 12); };
  // 일력 한 장을 뜯어요: 지금 장을 복제해 떨어뜨리고, 아래 장의 숫자를 바꿔요
  function flip() {
    const torn = calPage.cloneNode(true); torn.classList.add("torn");
    torn.style.setProperty("--r", `${(month % 2 ? 1 : -1) * (18 + month * 2)}deg`);
    cal.append(torn); setTimeout(() => torn.remove(), 900);
    setMonth(month + 1);
    if (month < 12) timers.push(setTimeout(flip, OF_FLIP[month - 1]));
    else timers.push(setTimeout(realize, 260));
  }
  // 서류 한 장이 작업대를 지나가요. 그로롱 앞(가운데)을 지날 때 도장이 찍혀요(CSS 애니메이션 한 번)
  function paper(at = 0) {
    const p = h("span", { class: "of-paper", style: { "animation-delay": `${-at}s` } }, h("i"), h("i"), h("i"), h("b", { class: "of-stamp" }));
    line.append(p);
    setTimeout(() => p.remove(), (1.9 - at) * 1000);
  }
  function realize() {
    clearInterval(paperT);
    line.classList.add("stop"); hero.classList.remove("working"); hero.classList.add("startle");
    hero.append(h("span", { class: "of-mark" }, "!"));
    timers.push(setTimeout(() => { hero.classList.remove("startle"); hero.classList.add("ponder"); hero.querySelector(".of-mark")?.remove(); think.classList.add("on"); }, 1000));
    timers.push(setTimeout(() => finish(), 1900));
  }
  function finish(skip) {
    if (finished) return; finished = true;
    timers.forEach(clearTimeout); clearInterval(paperT);
    if (skip || month < 12) {
      setMonth(12); line.classList.add("stop");
      hero.classList.remove("working", "startle"); hero.classList.add("ponder"); hero.querySelector(".of-mark")?.remove();
      if (!line.childElementCount) [0.35, 0.95, 1.55].forEach((t) => paper(t));
    }
    track("landing_intro_done");
    main.classList.add("revealing"); main.classList.remove("pre");
    // 같은 말이 한 화면에 두 번 보이지 않게, 제목("우리 26년에 뭐했지?")이 올라오면 생각 풍선은 걷혀요
    think.classList.remove("on");
    setTimeout(() => main.classList.remove("revealing"), 1800);
  }
  if (reduce) requestAnimationFrame(() => finish(true));
  else {
    [0.4, 1.0, 1.6].forEach((t) => paper(t));
    paperT = setInterval(() => paper(), 600);
    timers.push(setTimeout(flip, 900));
  }
  main.addEventListener("click", (e) => { if (!finished && !e.target.closest("button")) finish(true); }); // 누르면 건너뛰어요
  return main;
}
