// 미니홈피 같은 작은 방: 캐릭터들이 한곳에 모여 왔다 갔다 해요.
//   홈 화면: 내 캐릭터 한 명(말풍선으로 할 일을 알려 줘요)
//   회고 방: 방 사람 수만큼. 지금 열린 카드에 답한 사람은 체크, 아직인 사람은 "…" 말풍선이 떠요.
// 방 그림도 캐릭터도 pixel.js 처럼 코드로 직접 그려요. 움직임 줄이기를 켠 기기에서는 멈춰 있어요.
import { h } from "./dom.js";
import { buddy, px, disc, BUDDIES, toFamily } from "./pixel.js";
import { drawGrorong, isGrorong, grorongCanvas, onGrorongReady, onFamilyReady } from "./grorong.js";
import { brandLogo } from "./brands.js";

// 방 그림 크기(칸), 확대 배수, 벽과 바닥이 만나는 줄, 캐릭터가 서는 줄
// 홈은 방 전체를 비스듬히 위에서(아이소메트릭), 회고 방은 여럿이 들어가게 넓게 그려요.
const SIZES = { home: { W: 80, H: 71, scale: 6, floor: 36, stand: 37 }, room: { W: 120, H: 78, scale: 4, floor: 50, stand: 45 } };
const SW = SIZES.room.W, SH = SIZES.room.H, FLOOR = SIZES.room.floor;
const K = "#2b2233";

// 낮 · 저녁 · 밤: 주소 ?sky=day|dusk|night(미리 보기) > 내 설정(낮 · 밤 고정) > 지금 시각(7~17시 낮, 17~20시 저녁, 그 밖은 밤)
export const SKY_KEY = "growit-room-sky";
export function skyMode() { try { const v = localStorage.getItem(SKY_KEY); return v === "day" || v === "night" ? v : "auto"; } catch { return "auto"; } }
export function skyPhase() {
  const q = new URLSearchParams(location.search).get("sky");
  if (q === "day" || q === "dusk" || q === "night") return q;
  const m = skyMode();
  if (m !== "auto") return m;
  const hr = new Date().getHours();
  return hr >= 7 && hr < 17 ? "day" : hr >= 17 && hr < 20 ? "dusk" : "night";
}
function sky() {
  const p = skyPhase();
  if (p === "day") return { top: "#9fd8ff", low: "#c9ecff", night: false };
  if (p === "dusk") return { top: "#ffb38a", low: "#ffd9a8", night: false };
  return { top: "#1d2450", low: "#2c3570", night: true };
}

/* ---------- 홈: 내 방 전체를 비스듬히 위에서 본 그림(아이소메트릭, 미니홈피처럼) ----------
   벽 두 면과 마룻바닥이 한눈에 보여요. 좌표는 80×68 칸이고, 캔버스를 크게 잡아 선명하게 그려요.
   바닥 자리는 (u, v) 0~36 칸: u는 오른쪽 벽을 따라, v는 왼쪽 벽을 따라 앞으로 나와요(0, 0이 안쪽 구석).
   내 데이터를 불러올수록 방에 물건이 하나씩 생겨요. */
// 안쪽 구석 x · 안쪽 구석 바닥 y · 바닥 한 변 · 벽 높이 · 벽 두께 · 바닥 두께 · 그림 크기(W, H) · 확대 배수
// 홈은 나 혼자 사는 작은 방, 회고 방은 여럿이 모이는 넓은 방(바닥 한 변 52)이에요. 그릴 때마다 ISO 를 그 방 치수로 바꿔 써요
const GEO = {
  home: { cx: 40, by: 25, n: 36, wall: 22, k: 1.6, T: 3.4, W: 80, H: 71, scale: 6 },
  room: { cx: 56, by: 26.5, n: 52, wall: 24, k: 1.6, T: 3.4, W: 112, H: 88, scale: 4.3 },
};
let ISO = GEO.home;
const WALK = () => [ISO.n * 0.25, ISO.n * 0.83]; // 캐릭터가 걸어 다니는 바닥 범위(u, v 모두)
const SPOTS = [[18, 18], [11, 25], [25, 11], [21, 28], [28, 21], [13, 14], [29, 29], [10, 30]]; // 여럿일 때 처음 서는 자리                            // 캐릭터가 걸어 다니는 바닥 범위(u, v 모두)
const CHAR_H = 19;                               // 방 안 그로롱 키(칸)
const iso = (u, v, z = 0) => [ISO.cx + u - v, ISO.by + (u + v) / 2 - z];
function rr(g, x, y, w, h, r, fill) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); }
function lin(g, y0, y1, a, b) { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; }
function softDisc(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
function poly(g, pts, fill) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); }
// 면 위에 그리기: 왼쪽 벽(p 0 앞 → 36 안쪽, q 0 위 → 22 바닥) · 오른쪽 벽(p 0 안쪽 → 36 앞) · 바닥(u, v, 높이 z)
function onLeftWall(g, fn) { g.save(); g.transform(1, -0.5, 0, 1, ISO.cx - ISO.n, ISO.by + ISO.n / 2 - ISO.wall); fn(); g.restore(); }
function onRightWall(g, fn) { g.save(); g.transform(1, 0.5, 0, 1, ISO.cx, ISO.by - ISO.wall); fn(); g.restore(); }
function onFloor(g, fn, z = 0) { g.save(); g.transform(1, 0.5, -1, 0.5, ISO.cx, ISO.by - z); fn(); g.restore(); }
// 바닥에 놓인 상자: 윗면 · 앞 왼쪽 면 · 앞 오른쪽 면
function box(g, u0, v0, du, dv, z0, hz, top, left, right) {
  const u1 = u0 + du, v1 = v0 + dv, z1 = z0 + hz;
  poly(g, [iso(u0, v1, z0), iso(u1, v1, z0), iso(u1, v1, z1), iso(u0, v1, z1)], left);
  poly(g, [iso(u1, v0, z0), iso(u1, v1, z0), iso(u1, v1, z1), iso(u1, v0, z1)], right);
  poly(g, [iso(u0, v0, z1), iso(u1, v0, z1), iso(u1, v1, z1), iso(u0, v1, z1)], top);
}

// 방 무드: 연말 결산 문답 ① 한 단어 갈래에 따라 벽 · 커튼 · 러그 색이 바뀌어요(답이 없거나 직접 쓰기면 기본 분홍)
const MOODS = {
  base: { wallL: ["#fbefdc", "#f4e2c8"], wallR: ["#fff6e8", "#f9ead4"], trim: "#f6b8c6", top: "#f9c3cf", cur: ["#ffc2cf", "#ffdbe3", "#f7a9bb"], rug: ["#ffd3de", "#f7a9bd"] },
  바쁨: { wallL: ["#eaf4f3", "#dcebea"], wallR: ["#f2f9f8", "#e3efee"], trim: "#8fcfc0", top: "#a9dccf", cur: ["#a9d6ee", "#d3ecf9", "#8cc3e3"], rug: ["#cfe8df", "#9fd0bf"] },
  버팀: { wallL: ["#f6e9da", "#ecd8c2"], wallR: ["#fbf0e2", "#f1e0cb"], trim: "#dba77a", top: "#e6bb93", cur: ["#ecbf92", "#f6dcc0", "#dca576"], rug: ["#f3d3b0", "#e2ad7c"] },
  성장: { wallL: ["#f1f7e4", "#e3eecf"], wallR: ["#f6faec", "#e9f2d8"], trim: "#a9d47a", top: "#bfe096", cur: ["#c4e6a3", "#e1f3cd", "#a8d77f"], rug: ["#d6eebd", "#aad785"] },
  쉼표: { wallL: ["#f3eefa", "#e7def4"], wallR: ["#f8f4fc", "#ede6f7"], trim: "#c7b2ea", top: "#d6c6f0", cur: ["#d9c6f3", "#ece2fa", "#c3a9ec"], rug: ["#e4d9f6", "#c6b1ec"] },
};
const moodOf = (gear) => MOODS[(gear && gear.decor && gear.decor.mood) || ""] || MOODS.base;

// 회고 방 오른쪽 벽: 카드 10장 보드(잠김 · 열림 · 모두 공개)와 위에 걸린 줄 전구
function roomBoard(g, t, board, n = 36, off = 0) {
  // 줄 전구는 벽 끝에서 끝까지(넓은 방이면 더 길게)
  const x0 = 1 - off, x1 = n - 1 - off, cnt = Math.round((x1 - x0) / 3.9);
  g.strokeStyle = "#a08a70"; g.lineWidth = 0.18; g.beginPath(); g.moveTo(x0, 1.6); g.quadraticCurveTo((x0 + x1) / 2, 4, x1, 1.6); g.stroke();
  const bulbs = ["#ff9a72", "#ffd45e", "#8ed649", "#6fb3ff", "#ff8fb1"];
  for (let i = 0; i < cnt; i++) { const x = x0 + 1.4 + i * 3.9, y = 1.6 + Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 2.3 + 0.7, on = (Math.floor(t * 2) + i) % 3; softDisc(g, x, y, on ? 0.75 : 0.95, on ? bulbs[i % 5] : "#fff4c2"); if (!on) softDisc(g, x, y, 1.6, "rgba(255, 244, 194, .28)"); }
  rr(g, 4.4, 5.2, 27.2, 12.4, 1.2, "#9a6c48"); rr(g, 5.4, 6.2, 25.2, 10.4, 0.7, "#e2b47c");
  (board || []).slice(0, 10).forEach((st, i) => {
    const x = 6.6 + (i % 5) * 4.85, y = 7.1 + Math.floor(i / 5) * 4.85;
    rr(g, x + 0.15, y + 0.25, 4, 4.1, 0.45, "rgba(90, 55, 25, .18)");
    rr(g, x, y, 4, 4.1, 0.45, st === 2 ? "#c7f36b" : st === 1 ? "#ffffff" : "#c99a63");
    if (st === 2) { g.strokeStyle = "#3f6b00"; g.lineWidth = 0.4; g.lineCap = "round"; g.beginPath(); g.moveTo(x + 1.1, y + 2.2); g.lineTo(x + 1.8, y + 2.9); g.lineTo(x + 3, y + 1.4); g.stroke(); }
    else if (st === 1) { g.fillStyle = "#d4d4d8"; g.fillRect(x + 0.7, y + 1.3, 2.6, 0.35); g.fillRect(x + 0.7, y + 2.2, 2.1, 0.35); g.fillRect(x + 0.7, y + 3.1, 1.5, 0.35); }
    else { softDisc(g, x + 2, y + 2.3, 0.55, "rgba(255, 255, 255, .45)"); }
    softDisc(g, x + 2, y + 0.2, 0.35, "#e5484d");
  });
}
function drawHomeSoft(g, t, gear, photoImg, board = null) { // board가 있으면 회고 방: 오른쪽 벽에 카드 보드 · 줄 전구
  const { W, H, n, wall, k, T } = ISO, f = n / 36, off = (n - 36) / 2; // f: 홈 방보다 몇 배 큰지 · off: 벽 장식을 가운데로 미는 만큼
  const s = sky(), d = gear || {}, M = moodOf(gear), D = d.decor || {};
  const M2 = d.mood2 ? MOODS[d.mood2] || MOODS.base : M; // 회고 방: 두 번째로 많이 고른 한 단어 색으로 오른쪽 벽을 칠해요(설렘은 기본 분홍, 모두 같으면 같은 색)
  g.clearRect(0, 0, W, H); // 방 바깥은 투명: 홈 화면 배경이 그대로 보여요
  const B = iso(0, 0), L = iso(0, n), R = iso(n, 0), F = iso(n, n), TB = iso(0, 0, wall), TL = iso(0, n, wall), TR = iso(n, 0, wall);
  // 바닥에 붙은 부드러운 그림자(방 밑동을 따라 아래로 번져요)
  const [shx, shy] = iso((n - k) / 2, (n - k) / 2, -T);
  g.save(); g.translate(shx, shy + 2.2); g.scale(f, 0.5 * f);
  const sh = g.createRadialGradient(0, 0, 0, 0, 0, 44);
  sh.addColorStop(0, "rgba(70, 60, 140, .3)"); sh.addColorStop(0.62, "rgba(70, 60, 140, .16)"); sh.addColorStop(0.85, "rgba(70, 60, 140, .05)"); sh.addColorStop(1, "rgba(70, 60, 140, 0)");
  g.fillStyle = sh; g.fillRect(-46, -46, 92, 92); g.restore();
  // 바닥 판의 두께: 위쪽은 마루 단면, 아래는 크림색 받침(왼쪽 앞면은 밝게, 오른쪽 앞면은 어둡게)
  const slab = (pts, wood, base) => {
    const [a0, a1, b1, b0] = pts; // a: 위 모서리(z 0) · b: 아래 모서리(z -T)
    const mid = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    const m0 = mid(a0, b0, 1.1 / T), m1 = mid(a1, b1, 1.1 / T);
    poly(g, [m0, m1, b1, b0], base); poly(g, [a0, a1, m1, m0], wood);
  };
  slab([iso(-k, n), iso(n, n), iso(n, n, -T), iso(-k, n, -T)], "#d9ac74", lin(g, F[1], F[1] + T, "#f6ecde", "#eadcc8"));
  slab([iso(n, n), iso(n, -k), iso(n, -k, -T), iso(n, n, -T)], "#c39058", lin(g, F[1], F[1] + T, "#e6d4bc", "#d6c1a5"));
  g.strokeStyle = "rgba(255, 255, 255, .55)"; g.lineWidth = 0.35; g.beginPath(); g.moveTo(...iso(-k, n)); g.lineTo(...F); g.lineTo(...iso(n, -k)); g.stroke();
  // 마룻바닥: 판자 줄, 벽 쪽은 살짝 그늘
  onFloor(g, () => {
    g.fillStyle = "#ecc898"; g.fillRect(0, 0, n, n);
    g.strokeStyle = "rgba(150, 95, 45, .2)"; g.lineWidth = 0.3;
    for (let v = 4.5, i = 0; v < n; v += 4.5, i++) {
      g.beginPath(); g.moveTo(0, v); g.lineTo(n, v); g.stroke();
      for (let u = (i % 2) * 6 + 5; u < n; u += 12) { g.beginPath(); g.moveTo(u, v - 4.5); g.lineTo(u, v); g.stroke(); }
    }
    for (const [x0, y0, x1, y1] of [[0, 0, 7, 0], [0, 0, 0, 7]]) { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, "rgba(120, 70, 30, .16)"); gr.addColorStop(1, "rgba(120, 70, 30, 0)"); g.fillStyle = gr; g.fillRect(0, 0, n, n); }
    // 러그
    const rc = n * 0.54, rk = n > 36 ? 1.45 : 1;
    g.fillStyle = M.rug[0]; g.beginPath(); g.arc(rc, rc, 10.5 * rk, 0, Math.PI * 2); g.fill();
    g.strokeStyle = M.rug[1]; g.lineWidth = 0.7; g.beginPath(); g.arc(rc, rc, 8.4 * rk, 0, Math.PI * 2); g.stroke();
  });
  // 왼쪽 벽: 창문(시간에 따라 하늘이 바뀌어요)과 분홍 커튼
  onLeftWall(g, () => {
    g.fillStyle = lin(g, 0, wall, ...M.wallL); g.fillRect(0, 0, n, wall);
    g.fillStyle = "rgba(200, 160, 110, .07)"; for (let p = 2; p < n; p += 6) g.fillRect(p, 0, 2.6, wall);
    g.save(); g.translate(off, (wall - 22) / 2); // 넓은 방이면 창문을 벽 가운데로
    rr(g, 9, 4, 18, 13, 1.6, "#b07f55");
    g.save(); g.beginPath(); g.roundRect(10.3, 5.3, 15.4, 10.4, 1); g.clip();
    g.fillStyle = lin(g, 5, 16, s.top, s.low); g.fillRect(10, 5, 16, 11);
    if (s.night) { for (let i = 0; i < 6; i++) softDisc(g, 11.5 + ((i * 5.3) % 13), 6.5 + ((i * 3.7) % 7), 0.3, `rgba(255, 247, 194, ${0.5 + 0.5 * Math.sin(t * 2 + i)})`); softDisc(g, 22.5, 8, 1.6, "#fff3c4"); }
    else { const cx = 9 + ((t * 1.1) % 20); g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(cx, 8.5, 2.6, 1, 0, 0, Math.PI * 2); g.ellipse(cx + 1.2, 7.8, 1.5, 1, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.moveTo(11, 15.7); g.lineTo(16, 5.3); g.lineTo(18, 5.3); g.lineTo(13, 15.7); g.fill();
    g.restore();
    g.fillStyle = "#b07f55"; g.fillRect(17.3, 5.3, 1.4, 10.4); g.fillRect(10.3, 10, 15.4, 1);
    rr(g, 8, 16.4, 20, 1.5, 0.7, "#c8966a");
    for (const [cx, dir] of [[8.8, 1], [27.2, -1]]) {
      const cur = g.createLinearGradient(cx - 2.4, 0, cx + 2.4, 0); cur.addColorStop(0, M.cur[0]); cur.addColorStop(0.5, M.cur[1]); cur.addColorStop(1, M.cur[2]);
      g.fillStyle = cur; g.beginPath(); g.moveTo(cx - 2.4, 2.8); g.lineTo(cx + 2.4, 2.8); g.quadraticCurveTo(cx + dir * 1.2, 11, cx + 2, 17.6); g.lineTo(cx - 2, 17.6); g.quadraticCurveTo(cx - dir * 0.4, 10, cx - 2.4, 2.8); g.fill();
    }
    rr(g, 6, 2, 24, 1.2, 0.6, "#9a6c48");
    leftWallDecor(g, t, D);
    g.restore();
    g.fillStyle = M.trim; g.fillRect(0, wall - 1.5, n, 1.5); // 걸레받이
    g.fillStyle = M.top; g.fillRect(0, 0, n, 1.2);        // 벽 윗단
  });
  // 오른쪽 벽: 액자(내 사진) · 선반과 책 · 벽 달력
  onRightWall(g, () => {
    g.fillStyle = lin(g, 0, wall, ...M2.wallR); g.fillRect(0, 0, n, wall);
    g.fillStyle = "rgba(200, 160, 110, .06)"; for (let p = 2; p < n; p += 6) g.fillRect(p, 0, 2.6, wall);
    if (board) { g.save(); g.translate(off, (wall - 22) / 2); roomBoard(g, t, board, n, off); g.restore(); }
    else {
    g.save(); g.translate(off, (wall - 22) / 2); // 넓은 방이면 액자 · 선반을 벽 가운데로(홈은 그대로)
    rr(g, 5, 4, 12, 10, 1.4, "#9a6c48");
    g.save(); g.beginPath(); g.roundRect(6.2, 5.2, 9.6, 7.6, 0.6); g.clip();
    if (d.photo && photoImg) g.drawImage(photoImg, 6.2, 5.2, 9.6, 7.6);
    else { g.fillStyle = lin(g, 5, 13, "#cfe8ff", "#e9f6ff"); g.fillRect(6, 5, 10, 8); g.fillStyle = "#9fd88f"; g.beginPath(); g.ellipse(9.5, 13.4, 6.5, 3.4, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#7cc56c"; g.beginPath(); g.ellipse(14.5, 13.6, 4.5, 2.8, 0, 0, Math.PI * 2); g.fill(); softDisc(g, 13.6, 7.2, 1.1, "#ffe27a"); }
    g.restore();
    rr(g, 20, 9, 13.5, 1.3, 0.5, "#a8774e");
    rr(g, 21.5, 4, 2.2, 5, 0.5, "#ff9a72"); rr(g, 24.2, 4.8, 2.2, 4.2, 0.5, "#6fb3ff"); rr(g, 26.9, 3.4, 2.2, 5.6, 0.5, "#ffd45e");
    g.save(); g.translate(31, 9); g.rotate(-0.25); rr(g, -1.1, -4.6, 2.2, 4.6, 0.5, "#b9a3ff"); g.restore();
    if (d.calendar) { // 🗓️ 기다린 날에 동그라미
      rr(g, 17.5, 10.6, 6.4, 5.8, 0.7, "#ffffff"); rr(g, 17.5, 10.6, 6.4, 1.8, 0.7, "#ff7a7a");
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) softDisc(g, 18.9 + c * 1.8, 13.4 + r * 1.7, 0.5, "#dfe6ee");
      softDisc(g, 20.7, 15.1, 0.65 + 0.1 * Math.sin(t * 4), "#8ed649");
    }
    g.restore();
    }
    g.save(); g.translate(off, (wall - 22) / 2); rightWallDecor(g, t, D); g.restore();
    g.fillStyle = M2.trim; g.fillRect(0, wall - 1.5, n, 1.5);
    g.fillStyle = M2.top; g.fillRect(0, 0, n, 1.2);
  });
  // 두 벽이 만나는 구석의 그늘
  g.strokeStyle = "rgba(160, 120, 80, .18)"; g.lineWidth = 0.4; g.beginPath(); g.moveTo(TB[0], TB[1] + 1.2); g.lineTo(B[0], B[1]); g.stroke();
  // 벽 두께: 윗면(밝은 크림) · 앞으로 잘린 단면(왼쪽 벽 끝은 밝게, 오른쪽 벽 끝은 조금 어둡게). 테두리 선 없이 면으로만 입체를 보여요
  poly(g, [iso(-k, n, 0), iso(0, n, 0), iso(0, n, wall), iso(-k, n, wall)], lin(g, TL[1], L[1], "#f7ead6", "#eedcc2"));
  poly(g, [iso(n, -k, 0), iso(n, 0, 0), iso(n, 0, wall), iso(n, -k, wall)], lin(g, TR[1], R[1], "#ead7bb", "#dcc5a6"));
  poly(g, [iso(-k, -k, wall), iso(0, -k, wall), iso(0, n, wall), iso(-k, n, wall)], "#fffaf2");
  poly(g, [iso(-k, -k, wall), iso(n, -k, wall), iso(n, 0, wall), iso(0, 0, wall)], "#fffaf2");
  g.strokeStyle = "rgba(190, 150, 110, .28)"; g.lineWidth = 0.25; g.beginPath(); g.moveTo(...TL); g.lineTo(...TB); g.lineTo(...TR); g.stroke(); // 벽 윗면과 안쪽 벽이 만나는 아주 옅은 모서리
  // 안쪽 구석 화분
  const [px0, py0] = iso(3.6, 3.6);
  g.fillStyle = "#6fbf5a"; for (const [lx, ly, rx, ry, rot] of [[-1.4, -9, 2, 4, -0.4], [1.4, -9.6, 1.9, 4.3, 0.35], [0, -11.6, 1.6, 3.6, 0.05], [-2.6, -6.8, 1.7, 2.8, -0.9], [2.6, -7, 1.6, 2.6, 0.9]]) { g.beginPath(); g.ellipse(px0 + lx, py0 + ly, rx, ry, rot, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#8fd877"; g.beginPath(); g.ellipse(px0 + 0.2, py0 - 10.4, 0.8, 2.4, 0.1, 0, Math.PI * 2); g.fill();
  g.fillStyle = lin(g, py0 - 5.4, py0, "#e58a62", "#c96a46"); g.beginPath(); g.moveTo(px0 - 3.6, py0 - 5.4); g.lineTo(px0 + 3.6, py0 - 5.4); g.lineTo(px0 + 2.6, py0); g.lineTo(px0 - 2.6, py0); g.closePath(); g.fill();
  rr(g, px0 - 4, py0 - 6, 8, 1.4, 0.6, "#f0a07a");
  if (D.mood === "바쁨") { g.save(); g.translate(off, off / 2); busyDesk(g, t); g.restore(); } // 넓은 방이면 오른쪽 벽을 따라 가운데로
  // ▶️ 빠져 있던 것: 왼쪽 벽 앞 TV
  if (d.watch) {
    box(g, 0.8, 20, 5.6, 13, 0, 3.6, "#d2a476", "#a8774e", "#b98a5e");
    box(g, 2.2, 21.4, 1.4, 10.2, 3.6, 8, "#5a5a66", "#3a3a44", "#2e2e36");
    const col = ["#6fb3ff", "#ff9a72", "#c9a2ff"][Math.floor(t * 0.8) % 3];
    poly(g, [iso(3.62, 22.4, 4.6), iso(3.62, 30.6, 4.6), iso(3.62, 30.6, 10.6), iso(3.62, 22.4, 10.6)], col);
    const [tx, ty] = iso(3.62, 26.5, 7.6); g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(tx - 0.9, ty - 1.6); g.lineTo(tx + 1.3, ty - 0.3); g.lineTo(tx - 0.9, ty + 1.2); g.closePath(); g.fill();
  }
  // 🎵 음악: 오른쪽 벽 앞 턴테이블과 떠오르는 음표
  if (d.music) {
    box(g, 25, 0.6, 9, 6.6, 0, 5, "#d2a476", "#a8774e", "#b98a5e");
    box(g, 25.8, 1.3, 7.4, 5.2, 5, 1.4, "#4a4a56", "#33333c", "#2a2a32");
    onFloor(g, () => { g.fillStyle = "#1e1e24"; g.beginPath(); g.arc(29.3, 3.9, 2.2, 0, Math.PI * 2); g.fill(); softDisc(g, 29.3, 3.9, 0.6, "#ff6b81"); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 0.3; g.beginPath(); g.arc(29.3, 3.9, 1.5, t * 3, t * 3 + 1.2); g.stroke(); }, 6.4);
    const [nx, ny] = iso(29.5, 4, 9);
    for (let k = 0; k < 2; k++) { const ph = (t * 0.5 + k / 2) % 1, yy = ny - ph * 13, xx = nx - 2 + k * 4 + Math.sin(t * 2 + k) * 1.3; g.globalAlpha = 1 - ph; const c = k ? "#6fb3ff" : "#ff6b81"; softDisc(g, xx, yy + 2.6, 0.9, c); g.fillStyle = c; g.fillRect(xx + 0.6, yy, 0.45, 2.8); g.globalAlpha = 1; }
  }
  // 🗨️ 카톡: 창문 위로 떠오르는 노란 말풍선
  if (d.kakao) { const [bx, by0] = iso(0, 6, wall + 1.5), yy = by0 + Math.sin(t * 1.6) * 0.8; rr(g, bx - 4, yy - 3, 7, 4.6, 1.6, "#ffe14d"); poly(g, [[bx - 2.4, yy + 1.2], [bx - 3, yy + 3], [bx - 0.8, yy + 1.4]], "#ffe14d"); softDisc(g, bx - 1.5, yy - 0.7, 0.45, "#3a2a1a"); softDisc(g, bx + 0.7, yy - 0.7, 0.45, "#3a2a1a"); }
}

/* ---------- 연말 결산 문답으로 꾸미는 방 ----------
   ① 한 단어 → 방 색(MOODS) + 바쁨이면 책상 · 노트북 · 포스트잇 · 빨리 도는 벽시계
   ② 잘 산 물건 → 브랜드 로고가 붙은 쇼핑백 + 갈래 소품(운동 용품이면 요가 매트 …)
   ③ 좋았던 경험 → 왼쪽 벽 안쪽 액자(새로운 배움이면 수료증) + 바닥 소품
   ④ 칭찬 → 트로피   ⑤ 2027 목표 → 오른쪽 벽 위 깃발 가랜드 + 목표 소품(이직·커리어면 서류 가방) */
const GOAL_COL = { "운동·건강": ["#ff8a8a", "#ffd166", "#7ed4a8"], 여행: ["#6fb3ff", "#ffd166", "#ff9a72"], "돈 모으기": ["#ffd166", "#7ed4a8", "#ffb3c7"], "공부·자격증": ["#9fa8ff", "#ffd166", "#7ed4a8"], "이직·커리어": ["#4f7cff", "#ffd166", "#bbf451"] };
function leftWallDecor(g, t, D) {
  if (D.mood === "바쁨") { // 빨리 도는 벽시계
    softDisc(g, 3.3, 7.4, 2.3, "#5f6b7a"); softDisc(g, 3.3, 7.4, 1.9, "#ffffff");
    g.strokeStyle = "#2b2233"; g.lineCap = "round"; g.lineWidth = 0.28;
    for (const [len, sp] of [[1.4, 2.4], [1, 0.4]]) { const a = t * sp - Math.PI / 2; g.beginPath(); g.moveTo(3.3, 7.4); g.lineTo(3.3 + Math.cos(a) * len, 7.4 + Math.sin(a) * len); g.stroke(); }
    softDisc(g, 3.3, 7.4, 0.28, "#ff6b6b");
  }
  // 경험 액자: 창문 커튼 안쪽(p 30.5~35.5)
  const x = 30.6, y = 3.6;
  if (!D.exp) return;
  if (D.exp === "새로운 배움") { // 수료증
    rr(g, x, y, 5, 6.4, 0.4, "#c9a26b"); rr(g, x + 0.5, y + 0.5, 4, 5.4, 0.2, "#fffdf6");
    g.fillStyle = "#c9b48c"; g.fillRect(x + 1.1, y + 1.3, 2.8, 0.45); g.fillStyle = "#e2d6bf"; g.fillRect(x + 1.1, y + 2.3, 2.8, 0.3); g.fillRect(x + 1.1, y + 3, 2.2, 0.3);
    softDisc(g, x + 3.3, y + 4.6, 0.75, "#e5484d"); poly(g, [[x + 2.9, y + 5.1], [x + 2.6, y + 6.2], [x + 3.2, y + 5.8]], "#e5484d"); poly(g, [[x + 3.7, y + 5.1], [x + 4, y + 6.2], [x + 3.4, y + 5.8]], "#e5484d");
  } else if (D.exp === "여행") { // 비행기 엽서
    rr(g, x, y, 5, 6.4, 0.4, "#ffffff"); rr(g, x + 0.4, y + 0.4, 4.2, 5.6, 0.3, "#bfe3ff");
    g.strokeStyle = "#ffffff"; g.lineWidth = 0.25; g.setLineDash([0.5, 0.4]); g.beginPath(); g.moveTo(x + 0.9, y + 5); g.quadraticCurveTo(x + 2.2, y + 1.6, x + 4, y + 2); g.stroke(); g.setLineDash([]);
    poly(g, [[x + 4.3, y + 1.9], [x + 3.3, y + 1.5], [x + 3.5, y + 2.4]], "#ff6b6b");
  } else if (D.exp === "공연·전시") { // 공연 포스터
    rr(g, x, y, 5, 6.8, 0.4, "#2b2a4a"); for (let i = 0; i < 5; i++) softDisc(g, x + 1 + i * 0.75, y + 1 + (i % 2) * 0.5, 0.2, `rgba(255, 230, 140, ${0.5 + 0.5 * Math.sin(t * 3 + i)})`);
    poly(g, [[x + 2.5, y + 2.2], [x + 3, y + 3.4], [x + 4.2, y + 3.5], [x + 3.2, y + 4.2], [x + 3.6, y + 5.5], [x + 2.5, y + 4.8], [x + 1.4, y + 5.5], [x + 1.8, y + 4.2], [x + 0.8, y + 3.5], [x + 2, y + 3.4]], "#ffd166");
  } else if (D.exp === "운동·클래스") { // 메달
    poly(g, [[x + 1, y], [x + 2.2, y], [x + 2.9, y + 3], [x + 2.1, y + 3]], "#4f7cff"); poly(g, [[x + 4, y], [x + 2.8, y], [x + 2.1, y + 3], [x + 2.9, y + 3]], "#ff6b6b");
    softDisc(g, x + 2.5, y + 4.4, 1.7, "#e8b931"); softDisc(g, x + 2.5, y + 4.4, 1.1, "#ffd95a");
  } else if (D.exp === "맛집·카페") { // 메뉴판
    rr(g, x, y, 5, 6.4, 0.5, "#3f3a36"); g.fillStyle = "#f6efe2"; for (let i = 0; i < 3; i++) g.fillRect(x + 0.9, y + 2.4 + i * 1.1, 3.2 - (i % 2) * 0.9, 0.3);
    softDisc(g, x + 2.5, y + 1.3, 0.7, "#ff9a72");
  }
}
function rightWallDecor(g, t, D) {
  if (D.mood === "바쁨") // 포스트잇: 액자 왼쪽에 잔뜩
    for (const [x, y, c, r] of [[0.9, 4.2, "#ffe066", -0.08], [2.2, 7.4, "#ffb3c7", 0.1], [0.8, 10.6, "#9be7c4", -0.05], [2.6, 12.9, "#ffe066", 0.12]]) {
      g.save(); g.translate(x + 1.2, y + 1.2); g.rotate(r + Math.sin(t * 2 + x) * 0.02); rr(g, -1.2, -1.2, 2.4, 2.4, 0.2, c); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(-0.8, -0.4, 1.6, 0.2); g.fillRect(-0.8, 0.2, 1.1, 0.2); g.restore();
    }
  if (D.goal) { // 2027 목표 깃발 가랜드
    const cols = GOAL_COL[D.goal] || GOAL_COL["이직·커리어"];
    g.strokeStyle = "#a08a70"; g.lineWidth = 0.18; g.beginPath(); g.moveTo(1.5, 1.6); g.quadraticCurveTo(18, 3.4, 34.5, 1.6); g.stroke();
    for (let i = 0; i < 9; i++) { const x = 2.6 + i * 3.6, y = 1.6 + Math.sin((x / 36) * Math.PI) * 1.75, sw = Math.sin(t * 2 + i) * 0.15; poly(g, [[x - 1, y], [x + 1, y], [x + sw, y + 2.2]], cols[i % 3]); }
  }
}
// 바쁨: 오른쪽 벽에 붙은 책상(노트북 · 서류 · 김 나는 커피) — 캐릭터보다 늘 뒤에 있어요
function busyDesk(g, t) {
  box(g, 7.6, 0.6, 11.6, 5.4, 0, 5.4, "#f7f4ee", "#d8d0c2", "#e7e0d3");
  box(g, 9.6, 1.4, 5.2, 3.4, 5.4, 0.35, "#cfd4de", "#aab1c2", "#b9c0cc");
  poly(g, [iso(9.6, 1.4, 5.75), iso(14.8, 1.4, 5.75), iso(14.8, 1.4, 9.7), iso(9.6, 1.4, 9.7)], "#3a3f4c");
  poly(g, [iso(10, 1.5, 6.2), iso(14.4, 1.5, 6.2), iso(14.4, 1.5, 9.3), iso(10, 1.5, 9.3)], "#203048");
  for (let i = 0; i < 4; i++) { const w = [3.2, 2.2, 2.8, 1.6][i], blink = i === Math.floor(t * 1.5) % 4 ? 1 : 0.65; g.globalAlpha = blink; poly(g, [iso(10.4, 1.55, 8.7 - i * 0.7), iso(10.4 + w, 1.55, 8.7 - i * 0.7), iso(10.4 + w, 1.55, 8.4 - i * 0.7), iso(10.4, 1.55, 8.4 - i * 0.7)], ["#7fd3ff", "#bbf451", "#ffd166", "#7fd3ff"][i]); g.globalAlpha = 1; }
  box(g, 15.6, 1.2, 2.6, 2.2, 5.4, 1.4, "#ffffff", "#e6e6e6", "#f0f0f0");
  const [cx, cy] = iso(17.2, 4.6, 5.4);
  rr(g, cx - 0.9, cy - 2, 1.8, 2, 0.4, "#ff8a65"); g.strokeStyle = "#ff8a65"; g.lineWidth = 0.3; g.beginPath(); g.arc(cx + 1, cy - 1.1, 0.5, -1.2, 1.2); g.stroke();
  g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 0.25;
  for (let k = 0; k < 2; k++) { const ph = (t * 0.7 + k * 0.5) % 1; g.globalAlpha = 1 - ph; g.beginPath(); g.moveTo(cx - 0.3 + k * 0.6, cy - 2.2 - ph * 3); g.quadraticCurveTo(cx + 0.4 + k * 0.6, cy - 3 - ph * 3, cx - 0.2 + k * 0.6, cy - 3.8 - ph * 3); g.stroke(); g.globalAlpha = 1; }
}
// 바닥 소품(캐릭터와 앞뒤가 바뀌어요)
function shade(g, x, y, rx) { g.fillStyle = "rgba(40, 30, 20, .14)"; g.beginPath(); g.ellipse(x, y, rx, rx * 0.32, 0, 0, Math.PI * 2); g.fill(); }
function decorFront(D, logoImg) {
  const list = [];
  if (!D) return list;
  if (D.buy) list.push({ key: 6 + 13, at: [6, 13], draw(g, t) { // ② 쇼핑백(브랜드 로고) + 갈래 소품
    const [x, y] = iso(6, 13);
    shade(g, x, y, 3.6);
    if (D.buy.cat === "운동 용품") { // 돌돌 만 요가 매트(뒤에 세워 둬요)
      rr(g, x - 5.2, y - 8.6, 2.6, 8.4, 1.3, "#8b7cf6"); g.fillStyle = "#6d5ee0"; g.beginPath(); g.ellipse(x - 3.9, y - 8.4, 1.3, 0.55, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#b7adff"; g.lineWidth = 0.25; g.beginPath(); g.ellipse(x - 3.9, y - 8.4, 0.7, 0.28, 0, 0, Math.PI * 2); g.stroke();
    } else if (D.buy.cat === "전자기기") { rr(g, x - 5.6, y - 4, 3.4, 4, 0.4, "#f2f2f2"); rr(g, x - 4.8, y - 3.4, 1.8, 2.8, 0.4, "#2b2233"); }
    else if (D.buy.cat === "옷·신발") { rr(g, x - 6, y - 3, 4.2, 3, 0.3, "#ff9a5c"); rr(g, x - 6.2, y - 3.4, 4.6, 0.9, 0.3, "#ffb27f"); }
    else if (D.buy.cat === "취미 용품") { rr(g, x - 5.8, y - 3.6, 3.8, 2.8, 0.5, "#3a3a44"); softDisc(g, x - 3.9, y - 2.2, 1, "#9fb4c9"); softDisc(g, x - 3.9, y - 2.2, 0.5, "#2b2233"); }
    else if (D.buy.cat === "생활·인테리어") { const a = t * 0.6; const [rx, ry] = iso(6 + Math.cos(a) * 1.2, 17 + Math.sin(a) * 1.2); g.fillStyle = "#dfe5f0"; g.beginPath(); g.ellipse(rx, ry - 0.6, 2.2, 1.1, 0, 0, Math.PI * 2); g.fill(); softDisc(g, rx, ry - 1, 0.35, "#3fb950"); }
    const bob = Math.sin(t * 1.4) * 0.15;
    g.strokeStyle = "#7a5a3c"; g.lineWidth = 0.35; g.beginPath(); g.arc(x, y - 7 + bob, 1.4, Math.PI, 0); g.stroke();
    rr(g, x - 2.8, y - 7 + bob, 5.6, 7, 0.5, "#f4ead8"); rr(g, x - 2.8, y - 7 + bob, 1.2, 7, 0.4, "#e6d8bf");
    rr(g, x - 1.3, y - 5.4 + bob, 3.6, 3.6, 0.7, "#ffffff");
    if (logoImg) g.drawImage(logoImg, x - 0.85, y - 4.95 + bob, 2.7, 2.7);
    else { g.fillStyle = "#2b2233"; g.font = "700 2.4px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(((D.buy.brand || D.buy.name || "?").trim().charAt(0) || "?").toUpperCase(), x + 0.5, y - 3.5 + bob); }
  } });
  if (D.exp === "새로운 배움" || D.exp === "여행") list.push({ key: 30 + 9, at: [30, 9], draw(g) { // ③ 책 더미 · 캐리어
    const [x, y] = iso(30, 9); shade(g, x, y, 3);
    if (D.exp === "여행") { rr(g, x - 2.4, y - 7, 4.8, 6.6, 1, "#ff9a72"); rr(g, x - 1, y - 8.4, 2, 1.6, 0.5, "#c96a46"); g.fillStyle = "#e57a52"; g.fillRect(x - 0.9, y - 6.4, 0.4, 5.6); g.fillRect(x + 0.6, y - 6.4, 0.4, 5.6); return; }
    for (const [dy, w, c] of [[0, 5.6, "#4f7cff"], [1.3, 5, "#ffd166"], [2.6, 5.4, "#7ed4a8"], [3.9, 4.4, "#ff8a8a"]]) rr(g, x - w / 2 + (dy % 2.6 ? 0.3 : 0), y - 1.3 - dy, w, 1.2, 0.3, c);
  } });
  if (D.praise) list.push({ key: 31 + 15, at: [31, 15], draw(g, t) { // ④ 트로피
    const [x, y] = iso(31, 15); shade(g, x, y, 2.4);
    rr(g, x - 2, y - 1.4, 4, 1.4, 0.3, "#8a6a4a"); rr(g, x - 0.5, y - 3.2, 1, 1.9, 0.2, "#e8b931");
    g.fillStyle = "#ffd95a"; g.beginPath(); g.moveTo(x - 2, y - 6.6); g.lineTo(x + 2, y - 6.6); g.quadraticCurveTo(x + 1.9, y - 3.2, x, y - 3.1); g.quadraticCurveTo(x - 1.9, y - 3.2, x - 2, y - 6.6); g.fill();
    softDisc(g, x - 0.7, y - 5.6, 0.3 + 0.15 * Math.sin(t * 4), "rgba(255,255,255,.9)");
  } });
  if (D.goal) list.push({ key: 21 + 30, at: [21, 30], draw(g, t) { // ⑤ 목표 소품
    const [x, y] = iso(21, 30); shade(g, x, y, 3);
    if (D.goal === "이직·커리어") { // 서류 가방 + 반짝이는 별
      rr(g, x - 3.2, y - 5, 6.4, 4.8, 0.8, "#7a5236"); rr(g, x - 3.2, y - 5, 6.4, 1.6, 0.8, "#8f6342"); g.strokeStyle = "#5a3a24"; g.lineWidth = 0.45; g.beginPath(); g.roundRect(x - 1.2, y - 6.4, 2.4, 1.6, 0.6); g.stroke();
      rr(g, x - 0.5, y - 3.8, 1, 0.8, 0.2, "#ffd166");
      const sp = 0.7 + 0.3 * Math.sin(t * 3); g.fillStyle = "#ffd166"; g.globalAlpha = sp; poly(g, [[x + 3.6, y - 7.6], [x + 4, y - 6.8], [x + 4.8, y - 6.6], [x + 4, y - 6.4], [x + 3.6, y - 5.6], [x + 3.2, y - 6.4], [x + 2.4, y - 6.6], [x + 3.2, y - 6.8]], "#ffd166"); g.globalAlpha = 1;
    } else if (D.goal === "돈 모으기") { g.fillStyle = "#ffb3c7"; g.beginPath(); g.ellipse(x, y - 2.6, 3, 2.3, 0, 0, Math.PI * 2); g.fill(); softDisc(g, x + 2.6, y - 2.8, 0.9, "#ff9db6"); rr(g, x - 0.8, y - 5, 1.6, 0.4, 0.2, "#c46a84"); softDisc(g, x, y - 6.2 + Math.abs(Math.sin(t * 2)) * -1, 0.8, "#ffd166"); }
    else if (D.goal === "여행") { rr(g, x - 2.4, y - 7, 4.8, 6.6, 1, "#6fb3ff"); rr(g, x - 1, y - 8.4, 2, 1.6, 0.5, "#3f86d9"); }
    else if (D.goal === "공부·자격증") { for (const [dy, c] of [[0, "#9fa8ff"], [1.3, "#ffd166"], [2.6, "#7ed4a8"]]) rr(g, x - 2.6, y - 1.3 - dy, 5.2, 1.2, 0.3, c); }
    else if (D.goal === "운동·건강") { softDisc(g, x, y - 2.2, 2.2, "#3a3f4c"); g.strokeStyle = "#3a3f4c"; g.lineWidth = 0.7; g.beginPath(); g.arc(x, y - 4.4, 1.2, Math.PI, 0); g.stroke(); }
  } });
  return list;
}

/* ---------- 회고 방: 모두의 문답과 사주 오행으로 꾸미는 방(team-vibe.js) ----------
   홈 방(36칸) 기준 소품은 넓은 방(52칸)에서 가까운 벽을 따라 가운데로 옮겨요.
   오행은 방 사람 중 누군가 그 기운이면 소품 하나: 🌳 목 큰 화분 · 🔥 화 촛대 · 🪨 토 도자기 · 🔔 쇠 종 · 💧 수 어항(캐릭터가 걷는 가운데는 비워요) */
function shiftFront(it, off) {
  if (!off || !it.at) return it;
  const [u, v] = it.at, alongV = u < v; // 왼쪽 벽 가까이면 v 쪽으로, 오른쪽 벽 가까이면 u 쪽으로 밀어요
  return { key: it.key + off, draw(g, t) { g.save(); g.translate(alongV ? -off : off, off / 2); it.draw(g, t); g.restore(); } };
}
const ELEM_AT = { 목: [47, 4], 화: [4, 24], 토: [4, 44], 금: [47, 25], 수: [25, 47] };
function elemFront(elems) {
  return (elems || []).filter((e) => ELEM_AT[e.k]).map((e) => { const [u, v] = ELEM_AT[e.k]; return { key: u + v, draw(g, t) {
    const [x, y] = iso(u, v); shade(g, x, y, 3);
    if (e.k === "목") { // 큰 몬스테라 화분
      g.fillStyle = "#4fae55"; for (const [lx, ly, rx, ry, rot] of [[-2, -10, 2.4, 4.6, -0.5], [2, -10.6, 2.3, 4.8, 0.45], [0, -13, 2, 4.2, 0], [-3.4, -7, 2, 3.2, -1], [3.4, -7.2, 2, 3, 1]]) { g.beginPath(); g.ellipse(x + lx, y + ly + Math.sin(t * 1.3 + lx) * 0.15, rx, ry, rot, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = "#7fd27a"; g.beginPath(); g.ellipse(x, y - 12, 0.8, 2.6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = lin(g, y - 5, y, "#f2f0ea", "#d9d4c8"); g.beginPath(); g.moveTo(x - 3.2, y - 5); g.lineTo(x + 3.2, y - 5); g.lineTo(x + 2.4, y); g.lineTo(x - 2.4, y); g.closePath(); g.fill();
    } else if (e.k === "화") { // 촛대 세 개, 불꽃이 일렁여요
      rr(g, x - 3.6, y - 1.2, 7.2, 1.2, 0.5, "#c9a26b");
      [[-2.3, 4.4], [0, 6], [2.3, 3.6]].forEach(([dx, hgt], i) => {
        rr(g, x + dx - 0.7, y - 1.2 - hgt, 1.4, hgt, 0.4, "#fff4e0");
        const f = 1 + 0.18 * Math.sin(t * 9 + i * 2);
        softDisc(g, x + dx, y - 2.6 - hgt, 2.2, "rgba(255, 190, 90, .22)");
        g.fillStyle = "#ffb347"; g.beginPath(); g.ellipse(x + dx, y - 2.2 - hgt, 0.6, 1.1 * f, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#fff3b0"; g.beginPath(); g.ellipse(x + dx, y - 1.9 - hgt, 0.3, 0.55 * f, 0, 0, Math.PI * 2); g.fill();
      });
    } else if (e.k === "토") { // 도자기 항아리 둘
      g.fillStyle = "#c9875a"; g.beginPath(); g.ellipse(x - 1.4, y - 3.2, 2.6, 3.2, 0, 0, Math.PI * 2); g.fill(); rr(g, x - 2.6, y - 7.2, 2.4, 1.4, 0.4, "#b4744a");
      g.fillStyle = "#e3b17f"; g.beginPath(); g.ellipse(x + 2.2, y - 2, 1.8, 2, 0, 0, Math.PI * 2); g.fill(); rr(g, x + 1.4, y - 4.6, 1.6, 0.9, 0.3, "#cf9a68");
      g.strokeStyle = "rgba(255,255,255,.4)"; g.lineWidth = 0.3; g.beginPath(); g.ellipse(x - 1.4, y - 3.4, 2, 0.6, 0, 0, Math.PI); g.stroke();
    } else if (e.k === "금") { // 금빛 종(살짝 흔들려요)
      rr(g, x - 2.4, y - 1, 4.8, 1, 0.4, "#8a6a4a"); rr(g, x - 0.25, y - 9, 0.5, 8, 0.2, "#8a6a4a"); rr(g, x - 2.4, y - 9.4, 4.8, 0.6, 0.3, "#8a6a4a");
      g.save(); g.translate(x, y - 8.8); g.rotate(Math.sin(t * 2.4) * 0.18);
      g.fillStyle = "#e8b931"; g.beginPath(); g.moveTo(-1.8, 4.4); g.quadraticCurveTo(-1.8, 0.6, 0, 0.5); g.quadraticCurveTo(1.8, 0.6, 1.8, 4.4); g.closePath(); g.fill();
      softDisc(g, 0, 4.7, 0.5, "#c9971f"); softDisc(g, -0.7, 2, 0.3, "rgba(255,255,255,.8)"); g.restore();
    } else if (e.k === "수") { // 어항과 헤엄치는 물고기
      rr(g, x - 3, y - 1, 6, 1, 0.4, "#a8774e");
      g.fillStyle = "rgba(160, 215, 255, .75)"; g.beginPath(); g.ellipse(x, y - 4.4, 3.4, 3.4, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.ellipse(x, y - 7.6, 2.4, 0.6, 0, 0, Math.PI * 2); g.fill();
      const fx = x + Math.sin(t * 1.5) * 1.6, dir = Math.cos(t * 1.5) > 0 ? 1 : -1;
      g.fillStyle = "#ff8a3d"; g.beginPath(); g.ellipse(fx, y - 4.2, 1, 0.6, 0, 0, Math.PI * 2); g.fill(); poly(g, [[fx - dir * 0.9, y - 4.2], [fx - dir * 1.8, y - 4.9], [fx - dir * 1.8, y - 3.5]], "#ff8a3d");
      for (let k = 0; k < 2; k++) { const ph = (t * 0.6 + k / 2) % 1; g.globalAlpha = 1 - ph; softDisc(g, x + 1 - k, y - 5 - ph * 3, 0.3, "#ffffff"); g.globalAlpha = 1; }
    }
  } }; });
}
function teamFront(team, off) {
  if (!team) return [];
  return [...decorFront(team.decor).map((it) => shiftFront(it, off)), ...elemFront(team.elems)];
}

// 바닥에 놓여 캐릭터와 앞뒤가 바뀌는 물건(바닥 자리 u+v가 클수록 앞)
function homeFront(gear, logoImg) {
  const d = gear || {}, list = [...decorFront(d.decor, logoImg)];
  if (d.ai) list.push({ key: 13 + 31, draw(g, t) { // 🤖 통통 뛰는 작은 로봇 친구
    const [x, y] = iso(13, 31), hop = Math.abs(Math.sin(t * 3)) * 1.2;
    g.fillStyle = "rgba(40, 30, 20, .14)"; g.beginPath(); g.ellipse(x, y, 3.4, 1.1, 0, 0, Math.PI * 2); g.fill();
    rr(g, x - 3.4, y - 6.4 - hop, 6.8, 5.8, 1.8, "#dfe5f0"); softDisc(g, x - 1.4, y - 3.8 - hop, 0.7, "#3fb950"); softDisc(g, x + 1.4, y - 3.8 - hop, 0.7, "#3fb950");
    g.strokeStyle = "#aab1c2"; g.lineWidth = 0.45; g.beginPath(); g.moveTo(x, y - 6.4 - hop); g.lineTo(x, y - 8 - hop); g.stroke(); softDisc(g, x, y - 8.4 - hop, 0.65, "#ff6b81");
  } });
  if (d.health) list.push({ key: 31 + 27, draw(g) { // 👟 운동화와 아령
    for (const [u, v] of [[31, 21], [32.5, 24.5]]) { const [x, y] = iso(u, v); rr(g, x - 2.2, y - 1.9, 4.4, 1.9, 0.9, "#ff5d77"); rr(g, x - 2.4, y - 0.7, 4.8, 0.8, 0.4, "#ffffff"); }
    const [x, y] = iso(27, 31); rr(g, x - 3, y - 2.6, 1.4, 2.6, 0.5, "#4a5170"); rr(g, x - 1.8, y - 1.7, 3.6, 0.8, 0.4, "#aab1c2"); rr(g, x + 1.6, y - 2.6, 1.4, 2.6, 0.5, "#4a5170");
  } });
  return list;
}

function drawRoom(g, t, theme, board) {
  // 벽
  px(g, 0, 0, SW, FLOOR, theme === "home" ? "#f3ecdc" : "#f5ead2");
  for (let x = 6; x < SW; x += 12) px(g, x, 0, 1, FLOOR, theme === "home" ? "#ece3cf" : "#eee0c2");
  // 창문
  const s = sky();
  px(g, 8, 8, 30, 26, "#8a5a3a"); px(g, 10, 10, 26, 22, s.top); px(g, 10, 22, 26, 10, s.low);
  if (s.night) { for (let i = 0; i < 6; i++) if (Math.floor(t * 1.3 + i) % 4) px(g, 12 + (i * 7) % 22, 12 + (i * 5) % 9, 1, 1, "#fff7c2"); disc(g, 30, 15, 2, "#fff3c4"); }
  else { const cx = 10 + ((t * 1.5) % 30); px(g, Math.min(30, cx), 14, 6, 2, "#ffffff"); px(g, Math.min(31, cx + 1), 13, 3, 1, "#ffffff"); }
  px(g, 22, 10, 2, 22, "#8a5a3a"); px(g, 10, 20, 26, 1, "#8a5a3a");
  px(g, 6, 7, 34, 2, "#6b4a3a"); px(g, 7, 9, 4, 24, "#ffb7c5"); px(g, 35, 9, 4, 24, "#ffb7c5"); px(g, 7, 30, 4, 1, "#f28aa0"); px(g, 35, 30, 4, 1, "#f28aa0");
  if (theme === "home") {
    // 액자와 선반
    px(g, 52, 10, 20, 16, "#6b4a3a"); px(g, 54, 12, 16, 12, "#cfe8ff"); px(g, 54, 20, 16, 4, "#8ed486"); disc(g, 65, 15, 2, "#ffe27a");
    px(g, 82, 18, 26, 2, "#8a5a3a"); px(g, 85, 11, 4, 7, "#ff8a5b"); px(g, 90, 12, 3, 6, "#4aa3ff"); px(g, 94, 10, 4, 8, "#ffd84d"); px(g, 101, 13, 5, 5, "#c96f4a"); px(g, 102, 10, 3, 3, "#5fae32");
  } else {
    // 회고 카드 보드: 카드 10장의 상태 (잠김 · 열림 · 모두 공개)
    px(g, 48, 7, 50, 28, "#6b4a3a"); px(g, 50, 9, 46, 24, "#d9a86c");
    (board || []).slice(0, 10).forEach((st, i) => {
      const x = 52 + (i % 5) * 9, y = 11 + Math.floor(i / 5) * 11;
      px(g, x, y, 7, 9, st === 2 ? "#bbf451" : st === 1 ? "#ffffff" : "#c4935a");
      if (st === 2) { px(g, x + 2, y + 5, 1, 2, "#3f6b00"); px(g, x + 3, y + 6, 1, 1, "#3f6b00"); px(g, x + 4, y + 3, 1, 3, "#3f6b00"); }
      else if (st === 1) { px(g, x + 1, y + 2, 5, 1, "#d4d4d8"); px(g, x + 1, y + 4, 4, 1, "#d4d4d8"); px(g, x + 1, y + 6, 3, 1, "#d4d4d8"); }
      px(g, x + 3, y - 1, 1, 1, "#e7000b");
    });
    // 줄 전구
    for (let x = 0; x < SW; x += 8) { const sag = Math.round(Math.sin((x / SW) * Math.PI) * 3); px(g, x, 2 + sag, 8, 1, "#8a7a66"); px(g, x + 3, 3 + sag, 2, 2, Math.floor(t * 2 + x) % 3 ? ["#ff8a5b", "#ffd84d", "#7ccf00", "#4aa3ff"][(x / 8) % 4 | 0] : "#fff7c2"); }
  }
  // 바닥
  px(g, 0, FLOOR, SW, SH - FLOOR, "#e2b46a"); px(g, 0, FLOOR, SW, 2, "#b98552");
  for (let y = FLOOR + 8; y < SH; y += 8) px(g, 0, y, SW, 1, "#d3a257");
  for (let i = 0; i < 6; i++) px(g, 10 + i * 20 + (i % 2) * 6, FLOOR + 2 + (i % 3) * 8, 1, 6, "#d3a257");
  // 러그, 화분
  const rug = ["#bfe0ff", "#8fc2f2"];
  px(g, 34, 62, 52, 10, rug[0]); px(g, 32, 64, 56, 6, rug[0]); px(g, 38, 64, 44, 1, rug[1]); px(g, 38, 69, 44, 1, rug[1]);
  px(g, 104, 44, 10, 8, "#c96f4a"); px(g, 103, 43, 12, 2, "#de8a63"); px(g, 108, 34, 2, 9, "#5fae32"); px(g, 104, 36, 4, 3, "#7cc94a"); px(g, 110, 33, 5, 3, "#7cc94a"); px(g, 106, 31, 3, 3, "#a6e85a");
}

// 입체 방 말풍선: todo = 하얀 말풍선에 … 이 하나씩, done = 머리 위로 음표가 떠올라요
function softBubble(g, x, y, mood, t, seed = 0) {
  if (mood === "done") {
    for (let k = 0; k < 2; k++) {
      const ph = (t * 0.55 + k / 2 + seed * 0.37) % 1, yy = y + 1 - ph * 8, xx = x - 1.6 + k * 3.4 + Math.sin(t * 2.4 + k + seed) * 0.9, c = ["#ff6b81", "#6fb3ff", "#8ed649"][(k + seed) % 3];
      g.globalAlpha = Math.min(1, (1 - ph) * 1.6); softDisc(g, xx, yy + 1.9, 0.75, c); g.fillStyle = c; g.fillRect(xx + 0.45, yy, 0.38, 2); g.fillRect(xx + 0.45, yy, 1.1, 0.38); g.globalAlpha = 1;
    }
    return;
  }
  const bob = Math.sin(t * 2 + seed) * 0.3;
  g.save(); g.shadowColor = "rgba(60, 40, 90, .18)"; g.shadowBlur = 0.8; g.shadowOffsetY = 0.3;
  rr(g, x - 3.6, y - 4 + bob, 7.2, 4, 2, "#ffffff"); poly(g, [[x - 0.9, y - 0.2 + bob], [x, y + 1.1 + bob], [x + 0.9, y - 0.2 + bob]], "#ffffff"); g.restore();
  for (let i = 0; i < 3; i++) softDisc(g, x - 1.6 + i * 1.6, y - 2 + bob, 0.45, (t * 2.5) % 4 > i ? "#2b2233" : "#d4d4d8");
}

// 말풍선: done = 미션을 마치고 노래 부르는 중(음표), todo = 아직 답하는 중(… 이 하나씩 찍혀요)
function note(g, x, y, c) { px(g, x, y + 3, 2, 2, c); px(g, x + 1, y, 1, 4, c); px(g, x + 2, y, 2, 1, c); px(g, x + 3, y + 1, 1, 1, c); }
function pixBubble(g, x, y, mood, t, seed = 0) {
  if (mood === "done") {
    const bob = Math.round(Math.sin(t * 4 + seed) * 1);
    px(g, x + 1, y + bob, 9, 7, "#ffffff"); px(g, x, y + 1 + bob, 11, 5, "#ffffff"); px(g, x + 2, y + 7 + bob, 2, 1, "#ffffff");
    note(g, x + 3, y + 1 + bob, ["#ff5d73", "#4aa3ff", "#7ccf00"][Math.floor(t * 1.5 + seed) % 3]);
    // 머리 위로 떠오르는 음표
    for (let n = 0; n < 2; n++) { const ph = (t * 0.6 + n / 2 + seed * 0.37) % 1; note(g, x + 9 + n * 4 + Math.round(Math.sin(t * 3 + n) * 1.5), y - 2 - Math.round(ph * 10), ph > 0.75 ? "#ffd84d" : n ? "#4aa3ff" : "#ff5d73"); }
    return;
  }
  px(g, x + 1, y, 9, 7, "#ffffff"); px(g, x, y + 1, 11, 5, "#ffffff"); px(g, x + 4, y + 7, 2, 1, "#ffffff");
  for (let i = 0; i < 3; i++) if ((t * 2.5) % 4 > i) px(g, x + 2 + i * 3, y + 3, 1, 2, K);
}

export function mountStage({ theme = "room", people = [], board = null, speech = "", gear = null, team = null, onTap = null, onRoom = null, soft: softOpt } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 홈은 말랑한 입체 방(그로롱)으로 선명하게. 회고 방도 soft: true면 홈과 같은 입체 방에 카드 보드를 걸어요(튜토리얼 그림은 픽셀 그대로)
  const soft = softOpt ?? theme === "home";
  const geo = theme === "home" ? GEO.home : GEO.room; // 입체 방 치수: 홈은 작은 방, 회고 방은 넓은 방
  const useGeo = () => { ISO = geo; };
  const Z = soft ? geo : SIZES[theme] || SIZES.room, W = Z.W, H = Z.H;
  const hd = soft ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const canvas = h("canvas", { class: "stage-canvas" + (soft ? " soft" : ""), width: String(W * Z.scale * hd), height: String(H * Z.scale * hd), role: "img" });
  const ctx = canvas.getContext("2d");
  const low = Object.assign(document.createElement("canvas"), { width: W, height: H });
  const g = low.getContext("2d");
  const tags = h("div", { class: "stage-tags", "aria-hidden": "true" });
  const say = h("p", { class: "stage-say", hidden: !speech }, speech);
  const el = h("div", { class: "stage " + theme + (soft && theme !== "home" ? " soft-room" : "") }, canvas, tags, say);
  let actors = [], t = 0, prev = 0, raf = 0, running = false, state = { board, gear, team, photoImg: null, logoImg: null, logoKey: "" }; // team: 회고 방 분위기(team-vibe.js teamVibe)
  // 잘 산 물건 쇼핑백에 붙일 브랜드 로고(못 불러오면 첫 글자)
  function loadLogo(gear) {
    const brand = (gear && gear.decor && gear.decor.buy && gear.decor.buy.brand) || "";
    if (brand === state.logoKey) return;
    state.logoKey = brand; state.logoImg = null;
    const hit = brandLogo(brand); if (!hit) return;
    const img = new Image(); img.referrerPolicy = "no-referrer"; img.onload = () => { if (state.logoKey === brand) { state.logoImg = img; draw(); } }; img.src = hit.src;
  }
  loadLogo(gear);
  function loadPhoto(url) { state.photoImg = null; if (!url) return; const img = new Image(); img.onload = () => { state.photoImg = img; draw(); }; img.src = url; }
  if (gear) loadPhoto(gear.photoUrl);

  let charH = CHAR_H;
  function setPeople(list) {
    const old = new Map(actors.map((a) => [a.id, a]));
    const n = list.length;
    if (soft && theme !== "home") charH = n <= 4 ? CHAR_H : n <= 6 ? 16.5 : 14.5; // 회고 방은 넓은 방이라 4명까지는 그대로, 더 많으면 조금씩 작게
    actors = list.map((p, i) => {
      const sk = geo.n / 36, [su, sv] = (n === 1 ? [19.5, 19.5] : SPOTS[i % SPOTS.length]).map((x) => x * sk);
      const a = old.get(p.id) || { x: n === 1 ? (W - 14) / 2 : 8 + ((W - 30) * (i + 0.5)) / n, u: su, v: sv, tu: null, tv: null, wait: 1 + (i * 1.7) % 4, dir: i % 2 ? -1 : 1, hop: 0, tx: null };
      // 여럿이면 앞뒤로 조금씩 엇갈려 서요
      return Object.assign(a, { id: p.id, name: p.name, look: p.look || 0, mood: p.mood || "", me: !!p.me, y: Z.stand + (n === 1 ? 0 : (i * 4) % 8) });
    });
    tags.replaceChildren(...actors.map((a) => (a.tag = h("span", { class: "stage-tag" + (a.me ? " me" : "") + (a.mood === "todo" ? " todo" : "") }, a.name, a.mood === "todo" ? h("small", {}, " · 답변 중") : null))));
    canvas.setAttribute("aria-label", theme === "home" ? `내 캐릭터 ${list[0] ? list[0].name : ""}의 방` : `방에 모인 ${n}명: ${list.map((p) => `${p.name}${p.mood === "done" ? "(열린 미션 다 함, 노래하며 돌아다녀요)" : p.mood === "todo" ? "(답변 중)" : ""}`).join(", ")}`);
  }

  function step(dt) {
    for (const a of actors) {
      if (a.hop > 0) a.hop = Math.max(0, a.hop - dt);
      { const goal = (soft ? a.tu != null : a.tx != null) ? 1 : 0, wk = a.wk || 0; a.wk = wk + Math.max(-dt * 6, Math.min(dt * 6, goal - wk)); } // 걷는 정도: 걷기 시작 · 멈출 때 0.17초 동안 바뀌어요
      { const walking = soft && a.tu != null, ease = (v, goal) => v + Math.max(-dt * 7, Math.min(dt * 7, goal - v)); a.sd = ease(a.sd || 0, walking ? a.sideGoal || 0 : 0); a.bk = ease(a.bk || 0, walking ? a.backGoal || 0 : 0); } // 옆 · 뒤로 돌아선 정도: 0.14초 동안 돌아서요. 멈추면 다시 앞을 봐요
      // 아직 답하는 중인 사람은 제자리에 가만히 서 있어요
      if (a.mood === "todo") { a.tx = null; a.wait = 0.5; continue; }
      // 미션을 마친 사람은 노래하며 더 자주 돌아다니고, 가끔 신나서 폴짝 뛰어요
      if (a.mood === "done" && a.tx == null && a.wait > 1.2) a.wait = 1.2;
      if (soft) { // 홈: 방바닥(u, v) 위를 이리저리 걸어요
        if (a.tu == null) {
          a.wait -= dt;
          if (a.wait <= 0) { if (Math.random() < 0.25) { a.hop = 0.5; a.wait = 1 + Math.random() * 2; } else { useGeo(); const [w0, w1] = WALK(); a.tu = w0 + Math.random() * (w1 - w0); a.tv = w0 + Math.random() * (w1 - w0); } }
        } else {
          const du = a.tu - a.u, dv = a.tv - a.v, dist = Math.hypot(du, dv);
          if (Math.abs(du - dv) > 0.2) a.dir = du - dv < 0 ? -1 : 1; // 화면에서 왼쪽으로 가면 왼쪽을 봐요
          { const sx = du - dv, sy = (du + dv) / 2; a.sideGoal = Math.abs(sx) > 0.6 * Math.hypot(sx, sy) ? 1 : 0; a.backGoal = !a.sideGoal && sy < 0 ? 1 : 0; } // 화면에서 옆으로 가면 옆모습, 아래로 오면 앞모습, 위로 가면 뒷모습
          if (dist < 0.5) { a.tu = a.tv = null; a.wait = 1.5 + Math.random() * 4; } else { const k = Math.min(1, (8 * dt) / dist); a.u += du * k; a.v += dv * k; }
        }
        continue;
      }
      if (a.tx == null) {
        a.wait -= dt;
        if (a.wait <= 0) { if (Math.random() < 0.25) { a.hop = 0.5; a.wait = 1 + Math.random() * 2; } else a.tx = 6 + Math.random() * (W - 26); }
      } else {
        const d = a.tx - a.x; a.dir = d < 0 ? -1 : 1;
        if (Math.abs(d) < 0.6) { a.tx = null; a.wait = 1.5 + Math.random() * 4; } else a.x += a.dir * 9 * dt;
      }
    }
  }

  function drawSoft() {
    useGeo();
    const k = canvas.width / W;
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.imageSmoothingEnabled = true;
    const roomMode = theme !== "home";
    const tg = roomMode ? state.team : null, off = (ISO.n - 36) / 2;
    drawHomeSoft(ctx, t, roomMode ? (tg && tg.decor ? { decor: tg.decor, mood2: tg.mood2 } : null) : state.gear, state.photoImg, roomMode ? state.board : null);
    // 바닥 물건과 캐릭터를 앞뒤 순서(u+v)대로 그려요
    const list = [...(roomMode ? teamFront(tg, off) : homeFront(state.gear, state.logoImg)), ...actors.map((a) => ({ key: a.u + a.v, a }))].sort((p, q) => p.key - q.key);
    for (const it of list) {
      if (!it.a) { it.draw(ctx, t); continue; }
      const a = it.a, [fx, fy] = iso(a.u, a.v), walking = a.tu != null, hop = a.hop > 0 ? Math.sin((a.hop / 0.5) * Math.PI) : 0;
      if (isGrorong(a.look)) drawGrorong(ctx, fx, fy, charH, { look: a.look, t: t + actors.indexOf(a), walk: walking ? Math.max(a.wk || 0, 0.01) : a.wk || 0, side: a.sd || 0, back: a.bk || 0, flip: a.dir < 0, hop, gear: a.me ? state.gear : null });
      else { // 옛 픽셀 친구는 픽셀 그대로
        const lowc = Object.assign(document.createElement("canvas"), { width: 18, height: 21 });
        buddy(lowc.getContext("2d"), 2, 2, { look: a.look, f: walking ? Math.floor(t * 6) % 2 : Math.floor(t * 2.2) % 2, flip: a.dir < 0, walk: walking, gear: a.me ? state.gear : null });
        ctx.imageSmoothingEnabled = false; ctx.drawImage(lowc, fx - 9 * 0.8, fy - 19 * 0.8 - hop * 3, 18 * 0.8, 21 * 0.8); ctx.imageSmoothingEnabled = true;
      }
      if (a.mood) softBubble(ctx, fx, fy - charH - 2.2 - hop * 3, a.mood, t, actors.indexOf(a));
      if (a.tag) { a.tag.style.left = `${(fx / W) * 100}%`; a.tag.style.top = `${((fy + 0.8) / H) * 100}%`; }
    }
    if (!say.hidden && actors[0]) { const [fx, fy] = iso(actors[0].u, actors[0].v); say.style.left = `${clampPct((fx / W) * 100)}%`; say.style.top = `${((fy - charH - 1.5) / H) * 100}%`; }
  }
  function draw() {
    if (soft) return drawSoft();
    drawRoom(g, t, theme, state.board);
    const f = Math.floor(t * 2.2) % 2;
    for (const a of [...actors].sort((p, q) => p.y - q.y)) {
      const walking = a.tx != null, hop = a.hop > 0 ? Math.round(Math.sin((a.hop / 0.5) * Math.PI) * 4) : 0;
      const x = Math.round(a.x), y = a.y - hop;
      px(g, x + 3, a.y + 16, 8, 1, "rgba(0,0,0,.14)");
      buddy(g, x, y, { look: a.look, f: walking ? Math.floor(t * 6) % 2 : f, flip: a.dir < 0, walk: walking, gear: a.me ? state.gear : null });
      if (a.mood) pixBubble(g, x + 2, y - 9, a.mood, t, actors.indexOf(a));
      if (a.tag) { a.tag.style.left = `${((a.x + 7) / W) * 100}%`; a.tag.style.top = `${((a.y + 18.5) / H) * 100}%`; }
    }
    if (!say.hidden && actors[0]) { say.style.left = `${clampPct(((actors[0].x + 7) / W) * 100)}%`; say.style.top = `${((actors[0].y - 3) / H) * 100}%`; }
    ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, W * Z.scale, H * Z.scale);
  }
  const clampPct = (v) => (theme === "home" ? Math.max(30, Math.min(70, v)) : Math.max(30, Math.min(70, v))); // 말풍선이 방 밖으로 나가지 않게

  function tick(now) {
    if (!el.isConnected) { running = false; return; } // 화면에서 빠지면 멈춰요
    const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0;
    prev = now; t += dt; step(dt); draw();
    raf = requestAnimationFrame(tick);
  }
  function start() {
    draw(); onGrorongReady(draw); onFamilyReady(draw); // 기본 그로롱 그림이 늦게 오면(움직임 줄이기일 때도) 다시 그려요
    if (reduce || running) return;
    running = true; prev = 0; raf = requestAnimationFrame(tick);
  }
  function update(next) {
    if (next.people) setPeople(next.people);
    if ("board" in next) state.board = next.board;
    if ("team" in next) state.team = next.team;
    if ("gear" in next) { const old = state.gear && state.gear.photoUrl; state.gear = next.gear; loadLogo(next.gear); if (!next.gear || next.gear.photoUrl !== old) loadPhoto(next.gear && next.gear.photoUrl); }
    if ("speech" in next) { say.textContent = next.speech || ""; say.hidden = !next.speech; }
    if (next.hop) for (const a of actors) if (a.me) a.hop = 0.5; // 레벨 업 같은 때 내 캐릭터가 폴짝
    draw();
  }
  // 누른 자리에 캐릭터가 있으면 그 캐릭터를 돌려줘요(스노우볼은 캐릭터가 아닌 곳을 누르면 흔들려요)
  function hitAt(e) {
    useGeo();
    const r = canvas.getBoundingClientRect(), cx = ((e.clientX - r.left) / r.width) * W, cy = ((e.clientY - r.top) / r.height) * H;
    if (soft) return actors.find((a) => { const [fx, fy] = iso(a.u, a.v); return Math.abs(cx - fx) <= 7 && cy >= fy - charH - 1 && cy <= fy + 1.5; }) || null;
    return actors.find((a) => cx >= a.x - 2 && cx <= a.x + 16 && cy >= a.y - 4 && cy <= a.y + 19) || null;
  }
  // 홈 방 모양(벽 위 끝 ~ 바닥 판 아래 끝) 안을 눌렀는지
  function inRoom(e) {
    if (!soft) return true;
    useGeo();
    const r = canvas.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    const { n, wall, k, T } = ISO, P = [iso(-k, n, wall), iso(-k, -k, wall), iso(n, -k, wall), iso(n, -k, -T), iso(n, n, -T), iso(-k, n, -T)];
    let inside = false;
    for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const [xa, ya] = P[a], [xb, yb] = P[b]; if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside; }
    return inside;
  }
  if (onTap || onRoom) {
    canvas.style.cursor = "pointer";
    canvas.addEventListener("click", (e) => {
      const hit = hitAt(e);
      if (hit && onTap) { hit.hop = 0.5; onTap(hit.id); if (reduce) draw(); }
      else if (!hit && onRoom && inRoom(e)) onRoom(); // 캐릭터가 아닌 방을 누르면
    });
  }
  setPeople(people);
  queueMicrotask(start);
  return { el, update, start, hits: (e) => !!hitAt(e), destroy() { cancelAnimationFrame(raf); running = false; } };
}

// 캐릭터 한 명을 작은 그림으로 (캐릭터 고르기 버튼용)
export function buddyIcon(look, scale = 3) {
  look = toFamily(look); // 예전 캐릭터 번호도 그로롱 10종으로
  const fam = BUDDIES[look] && BUDDIES[look].family ? BUDDIES[look] : null;
  if (fam) { // 그로롱 가족 10: 작은 아이콘(scale < 6)은 배경 있는 정사각형, 큰 그림은 배경을 오려 낸 그림
    const sz = 18 * scale, cut = scale >= 6;
    return h("img", { class: "buddy-icon family" + (cut ? " cut" : ""), src: cut ? fam.img.replace(/\.jpg$/, "-cut.png") : fam.img, alt: "", width: String(sz), height: String(sz), "aria-hidden": "true", decoding: "async" });
  }
  if (isGrorong(look)) { // 그로롱 가족은 말랑한 그로롱 그림으로(크기는 예전 아이콘과 같아요)
    const gc = grorongCanvas(look, 18 * scale, 19 * scale);
    gc.className = "buddy-icon smooth"; gc.setAttribute("aria-hidden", "true");
    return gc;
  }
  const c = h("canvas", { class: "buddy-icon", width: String(18 * scale), height: String(19 * scale), "aria-hidden": "true" });
  const lowc = Object.assign(document.createElement("canvas"), { width: 18, height: 19 });
  buddy(lowc.getContext("2d"), 2, 1, { look });
  const cx = c.getContext("2d"); cx.imageSmoothingEnabled = false; cx.drawImage(lowc, 0, 0, 18 * scale, 19 * scale);
  return c;
}
