// 방 초대장 그림(1200×630): 링크 미리보기(카톡 · 아이메시지)와 초대 창 미리보기에 같이 써요.
// 폰에서 캔버스로 그려요. 방장이 초대 창을 열면 서버에 올려 두고(/api/room action invite_img), 미리보기 봇이 그 그림을 가져가요.
import { meetLabel, ART_V } from "./invite-text.js";

export const W = 1200, H = 630;
const FONT = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

const imgCache = new Map();
function load(src) {
  if (!imgCache.has(src)) imgCache.set(src, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }));
  return imgCache.get(src);
}

// 글자를 maxW 안에 최대 lines 줄로(한글은 띄어쓰기가 없어도 글자 단위로 나눠요). 넘치면 마지막 줄 끝에 …
function wrap(g, text, maxW, lines) {
  const out = [];
  let cur = "";
  // 띄어쓰기 단위로 먼저 나누고, 한 낱말이 한 줄보다 길 때만 글자 단위로 나눠요
  const words = String(text).split(/(?<=\s)/);
  for (const w of words) {
    if (out.length === lines) break;
    if (g.measureText(cur + w).width <= maxW) { cur += w; continue; }
    if (cur.trim()) { out.push(cur.trimEnd()); cur = ""; if (out.length === lines) { cur = w; break; } }
    for (const ch of w) {
      if (g.measureText(cur + ch).width > maxW && cur) { out.push(cur); cur = ch.trimStart(); if (out.length === lines) break; }
      else cur += ch;
    }
  }
  if (out.length < lines) out.push(cur);
  else { let last = out[lines - 1]; while (last && g.measureText(last + "…").width > maxW) last = last.slice(0, -1); out[lines - 1] = last + "…"; }
  return out.filter(Boolean);
}

// 크리스마스 편지(room-q.js 의 지붕 꼬리표 편지지)와 같은 글꼴 · 색
const LT_FONTS = "https://fonts.googleapis.com/css2?family=Nanum+Gothic+Coding:wght@400;700&family=Nanum+Myeongjo:wght@400;700&family=Nanum+Pen+Script&display=swap";
const MYEONG = '"Nanum Myeongjo", "AppleMyungjo", serif', PEN = '"Nanum Pen Script", cursive', CODE = '"Nanum Gothic Coding", ui-monospace, monospace', SCRIPT = '"Great Vibes", cursive';
const C = { bg: "#1d3a25", cream: "#f6efe0", paper: "#f5f1ef", ink: "#4a3a2c", sub: "#8a6e55", rule: "rgba(138,110,85,.75)", wine: "#a3262b" };
export const ASK = "올해 우리, 같이 돌아볼래?";
export const NOTE = "카드 10장에 답하고\n모임 날 엔딩 크레딧 같이 열자!";

async function fonts(texts) {
  if (!document.fonts || !document.fonts.load) return;
  if (!document.getElementById("lt-fonts")) { const l = document.createElement("link"); l.id = "lt-fonts"; l.rel = "stylesheet"; l.href = LT_FONTS; document.head.append(l); }
  const all = texts.join("");
  const want = [`700 30px ${MYEONG}`, `400 40px ${PEN}`, `400 18px ${CODE}`, `400 40px ${SCRIPT}`, `700 20px ${FONT}`];
  const go = async () => { for (let k = 0; k < 20; k++) { await Promise.all(want.map((f) => document.fonts.load(f, all).catch(() => []))); if (want.every((f) => document.fonts.check(f, all))) return; await new Promise((r) => setTimeout(r, 150)); } };
  await Promise.race([go(), new Promise((r) => setTimeout(r, 4000))]);
}

export const THEMES = ["red", "tag"];
export const DEFAULT_THEME = "tag";
export { ART_V }; // 판 번호는 invite-text.js 에 있어요(초대 창이 이 파일을 늦게 받아도 바로 쓰게)

/** { name, host, meetAt, theme } → 캔버스. theme: "red"(빨간 바탕 + 우표 편지지 카드) | "tag"(초록 바탕 + 지붕 꼬리표 편지지) */
export async function inviteCanvas(info = {}) {
  return (info.theme || DEFAULT_THEME) === "tag" ? tagCanvas(info) : redCanvas(info);
}

/* ---------- 빨간 카드: 우표처럼 가장자리에 반원 구멍이 난 편지 답장지(.lt-card) 위에 빨간 선 그림 + 초대 글 ---------- */
const RED = { bg: "#b3262c", line: "#b3262c", paper: "#f6efe0", ink: "#a3262b" };
// 선 그림(빨간 펜으로 그린 느낌): 굵기 · 끝을 둥글게
const pen = (g, w = 4) => { g.strokeStyle = RED.line; g.fillStyle = RED.line; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; };
function star5(g, x, y, r) {
  g.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.stroke();
}
function sparkle(g, x, y, r) {
  g.beginPath(); g.moveTo(x, y - r);
  g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r);
  g.stroke();
}
function tree(g, cx, top, h) {
  const w = h * 0.62, tiers = [[0, 0.34, 0.5], [0.24, 0.62, 0.78], [0.5, 0.86, 1]]; // [윗끝, 아래 끝, 폭 비율]
  pen(g, 4.5);
  star5(g, cx, top - 4, h * 0.07);
  g.beginPath(); g.moveTo(cx, top + h * 0.04);
  for (const [, y1, ww] of tiers) { g.lineTo(cx + (w / 2) * ww, top + h * y1); g.lineTo(cx + (w / 2) * ww * 0.55, top + h * y1); }
  g.lineTo(cx + w * 0.09, top + h * 0.86); g.lineTo(cx + w * 0.09, top + h * 0.98); g.lineTo(cx - w * 0.09, top + h * 0.98); g.lineTo(cx - w * 0.09, top + h * 0.86);
  for (const [, y1, ww] of [...tiers].reverse()) { g.lineTo(cx - (w / 2) * ww * 0.55, top + h * y1); g.lineTo(cx - (w / 2) * ww, top + h * y1); }
  g.closePath(); g.stroke();
  // 나무 안 장식 점(짧은 빗금)
  g.lineWidth = 4;
  const dots = [[0, 0.16], [-0.06, 0.25], [0.07, 0.29], [-0.12, 0.42], [0.02, 0.46], [0.14, 0.5], [-0.2, 0.62], [-0.06, 0.66], [0.09, 0.7], [0.22, 0.74], [-0.14, 0.78], [0.02, 0.8]];
  for (const [dx, dy] of dots) { const x = cx + dx * w, y = top + h * dy; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y + 9); g.stroke(); }
}
function ball(g, x, y, r) {
  pen(g, 4);
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
  g.strokeRect(x - r * 0.22, y - r - r * 0.22, r * 0.44, r * 0.22);
  g.beginPath(); g.arc(x, y - r - r * 0.36, r * 0.14, Math.PI * 0.15, Math.PI * 1.85, true); g.stroke();
  g.beginPath(); g.moveTo(x - r * 0.92, y - r * 0.2); g.lineTo(x + r * 0.92, y - r * 0.2); g.moveTo(x - r * 0.92, y + r * 0.25); g.lineTo(x + r * 0.92, y + r * 0.25); g.stroke();
  for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(x + k * r * 0.34, y + r * 0.03, 2.6, 0, Math.PI * 2); g.fill(); }
}
function drop(g, x, y, r) {
  pen(g, 4);
  g.beginPath(); g.moveTo(x, y - r * 1.75); g.lineTo(x, y - r * 1.05); g.stroke();
  g.strokeRect(x - r * 0.26, y - r * 1.05, r * 0.52, r * 0.2);
  g.beginPath(); g.moveTo(x, y - r * 0.85);
  g.bezierCurveTo(x + r * 1.3, y - r * 0.5, x + r * 1.1, y + r * 0.5, x, y + r * 1.25);
  g.bezierCurveTo(x - r * 1.1, y + r * 0.5, x - r * 1.3, y - r * 0.5, x, y - r * 0.85); g.stroke();
  g.beginPath(); for (let k = -2; k <= 2; k++) g.arc(x + k * r * 0.3, y + r * 0.02, r * 0.12, Math.PI, 0); g.stroke();
}
function heart(g, x, y, r) {
  pen(g, 3.5);
  g.beginPath(); g.moveTo(x, y + r * 0.9);
  g.bezierCurveTo(x - r * 1.4, y, x - r * 0.6, y - r * 1.1, x, y - r * 0.35);
  g.bezierCurveTo(x + r * 0.6, y - r * 1.1, x + r * 1.4, y, x, y + r * 0.9);
  g.quadraticCurveTo(x + r * 1.6, y + r * 1.2, x + r * 2.6, y + r * 0.9); g.stroke();
}
function noise(g, x, y, w, h, n, color) {
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = color; for (let k = 0; k < n; k++) g.fillRect(x + rnd() * w, y + rnd() * h, 1.4, 1.4);
}

async function redCanvas({ name = "", host = "", meetAt = null } = {}) {
  const when = meetLabel(meetAt);
  const roomName = String(name).trim() || "회고 방";
  const from = String(host || "").trim();
  const buddy = await load("/recap/img/grorong/grorong-default.webp");
  await fonts([roomName, from, ASK, when, "회고 방에 초대합니다카드 10장에 답하고 모임 날 엔딩 크레딧을 같이 열어요방 : 초대한 사람 : 모임그로잇 회고 방0123456789()"]);

  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = RED.bg; g.fillRect(0, 0, W, H);
  noise(g, 0, 0, W, H, 9000, "rgba(0,0,0,.07)");
  // 우표 편지지: 크림색 종이 + 네 변에 반원 구멍
  const px = 54, py = 40, pw = W - px * 2, ph = H - py * 2, hole = 9, step = 26;
  g.save(); g.shadowColor = "rgba(0,0,0,.28)"; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.fillStyle = RED.paper; g.fillRect(px, py, pw, ph); g.restore();
  noise(g, px, py, pw, ph, 5000, "rgba(163,38,43,.06)");
  g.fillStyle = RED.bg;
  const holes = (x0, y0, len, horiz) => { const n = Math.round(len / step), d = len / n; for (let k = 0; k <= n; k++) { g.beginPath(); g.arc(horiz ? x0 + k * d : x0, horiz ? y0 : y0 + k * d, hole, 0, Math.PI * 2); g.fill(); } };
  holes(px, py, pw, true); holes(px, py + ph, pw, true); holes(px, py, ph, false); holes(px + pw, py, ph, false);

  // 왼쪽: 빨간 선 그림(트리 · 장식 공 · 방울 장식 · 반짝이 · 하트) + 기본 그로롱
  tree(g, 272, 132, 330);
  ball(g, 132, 200, 38);
  drop(g, 462, 190, 34);
  pen(g, 3.5); sparkle(g, 400, 112, 18); sparkle(g, 128, 330, 14); sparkle(g, 168, 372, 9); sparkle(g, 488, 318, 12);
  heart(g, 120, 470, 16);
  if (buddy) { const bh = 190, bw = bh * (279 / 413); g.drawImage(buddy, 478 - bw / 2, 552 - bh, bw, bh); }

  // 오른쪽: 초대 글(빨간 글씨)
  const cx = 830;
  g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = RED.ink;
  g.font = `800 58px ${FONT}`; g.fillText("회고 방에 초대합니다", cx, 190);
  g.font = `500 25px ${FONT}`; g.globalAlpha = 0.92;
  g.fillText(ASK, cx, 248); g.fillText("카드 10장에 답하고 모임 날 엔딩 크레딧을 같이 열어요", cx, 284); g.globalAlpha = 1;
  let y = 370;
  if (when) { g.font = `800 46px ${FONT}`; g.fillText(`${when} 모임`, cx, y); y += 66; } else y += 10;
  g.font = `700 24px ${MYEONG}`;
  const detail = [`방 : ${roomName}`, from ? `초대한 사람 : ${from}` : null].filter(Boolean);
  for (const ln of detail) { g.fillText(wrap(g, ln, 520, 1)[0], cx, y); y += 40; }
  g.font = `400 34px ${SCRIPT}`; g.globalAlpha = 0.85; g.fillText("Growit Recap", cx, 548); g.globalAlpha = 1;
  return c;
}

/* ---------- 초록 꼬리표: 크리스마스 편지처럼 지붕 꼬리표 편지지에 질문, 접힌 아랫단에 방장의 손글씨 답장 ---------- */
async function tagCanvas({ name = "", host = "", meetAt = null } = {}) {
  const when = meetLabel(meetAt);
  const roomName = String(name).trim() || "회고 방";
  const from = String(host || "").trim();
  const [top, buddy] = await Promise.all([load("/recap/img/letter/tag-top.png"), load("/recap/img/grorong/grorong-default.webp")]);
  await fonts([roomName, from, ASK, NOTE, when, "에서 온 편지To.친구들From.모임You're invited그로잇 회고 방2026+0123456789"]);

  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d");
  // 바탕: 편지함과 같은 짙은 초록 + 눈송이 점
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 140; k++) { g.fillStyle = `rgba(255,255,255,${0.06 + rnd() * 0.12})`; g.beginPath(); g.arc(rnd() * W, rnd() * H, 1 + rnd() * 2.2, 0, Math.PI * 2); g.fill(); }

  // 편지지: 지붕(그림) + 줄 편지지 + 접힌 선 + 아랫단(답장)
  const tw = 470, s = tw / 350, row = Math.round(34 * s), pad = 22 * s; // 앱의 편지(폭 350 · 줄 34px)를 키운 비율
  const roofH = tw * (311 / 720);
  g.save();
  g.translate(408, 18); g.rotate(-0.025);
  const x0 = -tw / 2;
  g.shadowColor = "rgba(0,0,0,.38)"; g.shadowBlur = 28; g.shadowOffsetY = 14;
  const bodyH = row * 3 + 30 + row * 4 + 18;
  g.fillStyle = C.paper; g.fillRect(x0, roofH - 2, tw, bodyH + 2);
  g.shadowColor = "transparent";
  if (top) g.drawImage(top, x0, 0, tw, roofH);
  // 지붕 안: 어느 방에서 온 편지인지(작게) · To. 친구들
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = C.sub; g.globalAlpha = 0.9; g.font = `600 ${Math.round(12 * s)}px ${FONT}`;
  const mk = (r) => `「${r}」에서 온 편지`;
  let rn = roomName;
  while (g.measureText(mk(rn)).width > tw * 0.62 && rn.length > 2) rn = rn.slice(0, -1);
  g.fillText(mk(rn === roomName ? rn : rn.slice(0, -1) + "…"), 0, roofH * 0.64 - 4); g.globalAlpha = 1;
  g.font = `400 ${Math.round(23 * s)}px ${SCRIPT}`; const toW = g.measureText("To. ").width;
  g.font = `700 ${Math.round(16 * s)}px ${MYEONG}`; const nameW = g.measureText("친구들").width;
  g.textAlign = "left"; let tx = -(toW + nameW) / 2;
  g.font = `400 ${Math.round(23 * s)}px ${SCRIPT}`; g.fillText("To.", tx, roofH * 0.8); tx += toW;
  g.font = `700 ${Math.round(16 * s)}px ${MYEONG}`; g.fillText("친구들", tx, roofH * 0.8);
  // 줄 긋기
  const rules = (yTop, n) => { g.fillStyle = C.rule; for (let k = 1; k <= n; k++) g.fillRect(x0, yTop + k * row - 1.4, tw, 1.4); };
  let y = roofH;
  rules(y, 3);
  g.textAlign = "center"; g.fillStyle = C.ink; g.font = `700 ${Math.round(18 * s)}px ${MYEONG}`;
  g.fillText(ASK, 0, y + row * 1.5 + 1);
  y += row * 3;
  g.fillStyle = C.sub; g.globalAlpha = 0.85; g.font = `400 ${Math.round(12 * s)}px ${CODE}`;
  if (when) g.fillText(`${when} 모임`, 0, y + 15); g.globalAlpha = 1; // 모임 날이 없으면 비워 둬요(오른쪽 「그로잇 회고 방」과 겹치지 않게)
  y += 30;
  // 접힌 자국(아랫단을 펼친 편지처럼)
  const crease = g.createLinearGradient(0, y - 5, 0, y + 7);
  crease.addColorStop(0, "rgba(74,52,34,0)"); crease.addColorStop(0.5, "rgba(74,52,34,.16)"); crease.addColorStop(1, "rgba(74,52,34,0)");
  g.fillStyle = crease; g.fillRect(x0, y - 5, tw, 12);
  // 아랫단: 방장의 손글씨 답장
  rules(y, 3);
  g.textAlign = "left"; g.fillStyle = C.ink; g.font = `400 ${Math.round(23 * s)}px ${PEN}`;
  NOTE.split("\n").forEach((ln, k) => g.fillText(ln, x0 + pad, y + row * (k + 1.5) + 2));
  y += row * 3;
  if (from) {
    g.textAlign = "right";
    g.font = `700 ${Math.round(15 * s)}px ${MYEONG}`; const fw = g.measureText(from).width;
    g.fillStyle = C.sub; g.fillText(from, tw / 2 - pad, y + row * 0.55);
    g.font = `400 ${Math.round(22 * s)}px ${SCRIPT}`; g.fillText("From. ", tw / 2 - pad - fw, y + row * 0.55);
  }
  g.restore();

  // 오른쪽: 필기체 한 줄 + 방 친구들 그로롱(최대 4명, 더 많으면 +N)
  g.textAlign = "center"; g.textBaseline = "alphabetic";
  g.fillStyle = C.cream; g.font = `400 76px ${SCRIPT}`;
  g.fillText("You're invited", 925, 150);
  g.fillStyle = "rgba(246,239,224,.62)"; g.font = `700 22px ${FONT}`;
  g.fillText("그로잇 회고 방", 925, 196);
  // 기본 그로롱 한 마리가 손을 흔들어요(279×413 그림)
  if (buddy) {
    const bh = 330, bw = bh * (279 / 413), bx = 925;
    g.fillStyle = "rgba(0,0,0,.3)"; g.beginPath(); g.ellipse(bx, 604, bw * 0.36, 11, 0, 0, Math.PI * 2); g.fill();
    g.drawImage(buddy, bx - bw / 2, 606 - bh, bw, bh);
  }
  return c;
}

/** 초대장 → JPEG Blob */
export async function inviteBlob(info, quality = 0.86) {
  const c = await inviteCanvas(info);
  return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("초대장을 그리지 못했어요."))), "image/jpeg", quality));
}

/** 초대장 → JPEG data URL(서버에 올릴 때) */
export async function inviteDataUrl(info, quality = 0.86) {
  return (await inviteCanvas(info)).toDataURL("image/jpeg", quality);
}
