// 회고 방(시안): 위에서 비스듬히 내려다본(아이소메트릭) 크리스마스 거실. 화면 맨 위(상단 바 뒤)부터 1/3쯤까지 들어가요(아래는 Recap 목록 · 사주 궁합)
// · 타일 바닥 뒤로 벽 두 면이 서 있어요. 바닥과 벽은 화면 밖까지 이어져서 아래는 바닥으로 꽉 차고, 바깥 하늘은 거의 안 보여요
// · 인원이 많으면(5명부터) 방을 조금 멀리서 봐서 바닥이 넓어져요(최대 12명)
// · 왼쪽 벽엔 창(창밖 눈 · 달), 오른쪽 벽엔 벽난로(양말 · 불), 안쪽 구석엔 트리와 선물. 그 앞 바닥을 12명까지 그로롱이 돌아다녀요
// · 그림체: 외곽선 없이 빛(왼쪽 위)에 따라 윗면 · 밝은 면 · 어두운 면을 나눠 칠한 말랑한 입체(점토 장난감 느낌)
// · 모두의 Recap이 공개되면 트리 전구가 켜지고 꼭대기 별이 빛나요
// · 사람마다 대표 아이템(올해 경험 · 2027 목표)을 정해진 자리(벽난로 선반 · 창턱 · 바닥)에 놓아요. 6명까지 2개, 그보다 많으면 1개씩
// · M.flip 이면 방을 좌우로 뒤집어요(창과 벽난로 자리가 바뀌어요). 그로롱 · 아이템은 뒤집지 않고 자리만 옮겨요
// 그림은 모두 코드로 그린 시안이에요. 배경 그림을 받으면 그림으로 바꿔 끼우면 돼요.
import { h } from "./dom.js";
import { drawGrorong, isGrorong, onFamilyReady, onGrorongReady } from "./grorong.js";
import { moodOf } from "./room-mood.js";

const STEM_EL = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"];
export const ELEM_COLOR = { 목: "#8fd14f", 화: "#ff5b4f", 토: "#f5b843", 금: "#dfe3ec", 수: "#4aa3ff" };
const elemOf = (m) => (m.saju && Number.isInteger(m.saju.d) ? STEM_EL[m.saju.d] : m.vibe && m.vibe.elem) || "";

// 대표 아이템: 올해 경험(첫째) · 2027 목표(둘째). 없으면 칭찬 한마디로
const ITEM = {
  exp: { 여행: ["bag", "여행 가방"], "공연·전시": ["ticket", "공연 티켓"], "운동·클래스": ["dumbbell", "아령"], "맛집·카페": ["cup", "커피 잔"], "새로운 배움": ["books", "책 더미"] },
  goal: { "운동·건강": ["ball", "운동 공"], 여행: ["globe", "지구본"], "돈 모으기": ["piggy", "돼지 저금통"], "공부·자격증": ["cap", "학사모"], "이직·커리어": ["case", "서류 가방"] },
  praise: { "끝까지 버텼어": ["trophy", "트로피"], "새로운 걸 도전했어": ["flag", "깃발"], 꾸준했어: ["clock", "탁상시계"], "잘 쉬었어": ["pillow", "쿠션"], "사람들을 챙겼어": ["gift", "선물 상자"] },
};
export function itemsOf(m, max = 2) {
  const v = m.vibe || {}, out = [];
  for (const k of ["exp", "goal", "praise"]) { const it = v[k] && ITEM[k][v[k]]; if (it && out.length < max && !out.some((o) => o.kind === it[0])) out.push({ kind: it[0], label: it[1] }); }
  return out;
}

/* 방 좌표: 바닥 마름모의 (u, v)는 0 ~ 1. u 는 오른쪽 아래로, v 는 왼쪽 아래로 커져요. z 는 높이(바닥 한 변 = 1)
   (0, 0) = 안쪽 구석(벽 두 면이 만나는 곳) · 왼쪽 벽은 u = 0 면 · 오른쪽 벽은 v = 0 면 */
// 아이템 자리. wall: 벽에 붙은 자리(사람보다 늘 뒤) · 나머지는 바닥(사람과 앞뒤로 섞여요)
const SLOTS = [
  { at: "mantel", k: 0.2, wall: 1 }, { at: "mantel", k: 0.8, wall: 1 }, { at: "sill", k: 0.22, wall: 1 }, { at: "sill", k: 0.78, wall: 1 },
  { u: 0.44, v: 0.3 }, { u: 0.22, v: 0.46 }, { u: 0.93, v: 0.36 }, { u: 0.36, v: 0.93 },
  { u: 0.93, v: 0.64 }, { u: 0.64, v: 0.93 }, { u: 0.72, v: 0.22 }, { u: 0.2, v: 0.7 },
];
const OUT = ["#1a2342", "#2a3764"]; // 방 바깥 밤하늘

// 색 섞기: k > 0 이면 흰색 쪽으로, k < 0 이면 검은색 쪽으로(#rrggbb 만 받아요)
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255], to = k < 0 ? 0 : 255, a = Math.abs(k);
  return `rgb(${c.map((x) => Math.round(x + (to - x) * a)).join(",")})`;
}

// frame · onFrame: 예전 벽난로 위 액자(12/10에 뺐어요). 넘겨도 그리지 않아요
export function mountXmasRoom({ roomId = "", members = [], people = [], hung = [], open = false, frame = null, onTap = null, onItem = null } = {}) {
  const M = moodOf(roomId); // 방마다 다른 거실(벽지 · 바닥 · 창과 벽난로 좌우)
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = h("canvas", { class: "xr-canvas", role: "img" });
  const tags = h("div", { class: "stage-tags", "aria-hidden": "true" });
  const el = h("div", { class: "xr", "data-mood": M.key, style: { background: OUT[0] } }, canvas, tags);
  const ctx = canvas.getContext("2d");
  let W = 360, H = 320, T = 0, dpr = 1, L = null, bg = null, t = 0, prev = 0, raf = 0, running = false;
  let S = { members, hung: new Set(hung), open, frame }, actors = [], items = [];

  // 방 크기에 맞춘 자리 계산: 트리 꼭대기 별이 상단 바 아래에 보이고, 맨 앞줄 이름표가 잘리지 않게
  function layout() {
    const n = Math.max(1, S.members.length), zoom = n <= 4 ? 1 : n <= 8 ? 0.84 : 0.7; // 인원이 많으면 방을 멀리서 봐요(같은 화면에 바닥이 더 넓게 보여요)
    const U = H - T, R = Math.max(70, Math.min(W * 0.6, (H - 36 - T) / 1.24) * zoom); // R = 바닥 한 칸(1)이 화면에서 차지하는 길이
    const fy0 = T + 8 + 0.385 * R; // 안쪽 구석이 놓이는 높이: 트리 꼭대기 별이 상단 바 바로 아래에 와요. 그 아래로 화면 끝까지 바닥
    L = { U, R, cx: W / 2, fy0, th: 0.035, len: 4 }; // len: 바닥 · 벽을 화면 밖까지 이어 그리는 길이
    L.Z = Math.max(0.42, (fy0 + W / 4 + 12 - T * 0.4) / R); // 벽 높이: 화면 양옆에서도 벽 윗단이 상단 바 뒤까지 올라가게
    L.walk = { s0: 0.8, s1: (2 * (H - 28 - fy0)) / R, dmax: (W / 2 - 34) / R }; // 다니는 바닥(깊이 u + v, 좌우 u - v)
    L.charH = Math.min(W * 0.2, R * 0.4);
    L.lw = Math.max(1.6, Math.min(2.6, W / 180)); // 아이템 외곽선 굵기(외곽선 있는 무드만)
  }
  const P = (u, v, z = 0) => [L.cx + (u - v) * L.R, L.fy0 + ((u + v) * L.R) / 2 - z * L.R];
  const mx = (x) => (M.flip ? W - x : x); // 방을 뒤집었을 때 그로롱 · 아이템 자리
  // 면 위에 그리기: 그 면의 좌표(바닥 단위)로 바꿔요. 선 굵기도 같이 커지니 칠만 해요
  const onFloor = (g, z = 0) => g.transform(L.R, L.R / 2, -L.R, L.R / 2, L.cx, L.fy0 - z * L.R); // (u, v)
  const onWallV = (g, v0) => g.transform(L.R, L.R / 2, 0, -L.R, L.cx - v0 * L.R, L.fy0 + (v0 * L.R) / 2); // v = v0 면, (u, z)
  const onWallU = (g, u0) => g.transform(-L.R, L.R / 2, 0, -L.R, L.cx + u0 * L.R, L.fy0 + (u0 * L.R) / 2); // u = u0 면, (v, z)

  const slotXY = (s) => {
    const p = s.at === "mantel" ? P(0.52 + 0.26 * s.k, 0.066, 0.308) : s.at === "sill" ? P(0.024, 0.44 + 0.32 * s.k, 0.114) : P(s.u, s.v, 0);
    return [mx(p[0]), p[1]];
  };
  function setItems() {
    const per = S.members.length <= 6 ? 2 : 1;
    items = [];
    for (let k = 0; k < per; k++) S.members.forEach((m) => { const it = itemsOf(m, per)[k]; if (it && items.length < SLOTS.length) items.push({ ...it, id: m.id, name: m.name, slot: SLOTS[items.length] }); });
  }
  function setPeople(list) {
    const old = new Map(actors.map((a) => [a.id, a]));
    actors = list.map((p, i) => {
      // 처음 자리: 다니는 바닥을 칸으로 나눠 고르게(줄마다 조금씩 엇갈리게)
      const n = list.length, cols = Math.max(1, Math.ceil(Math.sqrt(n * 1.8))), rows = Math.ceil(n / cols), c = i % cols, r = Math.floor(i / cols);
      const fx = Math.max(0.05, Math.min(0.95, (c + 0.5 + (r % 2 ? 0.25 : -0.1)) / cols)), fy = rows === 1 ? (c % 2 ? 0.85 : 0.4) : Math.min(1, 0.2 + (0.78 * r) / (rows - 1) + (c % 2 ? 0.12 : 0)); // 옆 사람과 앞뒤로 엇갈려 말풍선이 덜 겹쳐요
      const a = old.get(p.id) || { fx, fy, tx: null, ty: null, wait: 0.6 + (i * 1.3) % 3, dir: i % 2 ? -1 : 1, hop: 0 };
      return Object.assign(a, { id: p.id, name: p.name, look: p.look || 0, me: !!p.me, say: p.say || "" });
    });
    // 이름표 + 말풍선(지금 상태). 내 상태가 비어 있으면 「눌러서 상태 적기」를 옅게 보여 줘요
    tags.replaceChildren(...actors.flatMap((a) => {
      a.tag = h("span", { class: "stage-tag" + (a.me ? " me" : "") }, a.name);
      a.bub = a.say || a.me ? h("span", { class: "xr-say" + (a.say ? "" : " hint") }, a.say || "눌러서 상태 적기") : null;
      return a.bub ? [a.tag, a.bub] : [a.tag];
    }));
    canvas.setAttribute("aria-label", `${M.name}에 모인 ${list.length}명: ${list.map((p) => p.name).join(", ")}`);
  }
  // 다니는 바닥: fy 는 깊이(트리 · 선물 앞 ~ 화면 아래), fx 는 좌우. 안쪽일수록 좁아요(창 · 벽난로 벽에 붙지 않게)
  const floorAt = (fx, fy) => {
    const { s0, s1, dmax } = L.walk, s = s0 + (s1 - s0) * fy, d = (2 * fx - 1) * Math.min(dmax, s - 0.6);
    return [mx(L.cx + d * L.R), L.fy0 + (s * L.R) / 2];
  };
  const posOf = (a) => floorAt(a.fx, a.fy);
  const sizeOf = () => L.charH; // 위에서 내려다본 방이라 앞뒤 크기는 같아요

  function step(dt) {
    for (const a of actors) {
      if (a.hop > 0) a.hop = Math.max(0, a.hop - dt);
      const walking = a.tx != null, ease = (v, g) => v + Math.max(-dt * 7, Math.min(dt * 7, g - v));
      a.wk = (a.wk || 0) + Math.max(-dt * 6, Math.min(dt * 6, (walking ? 1 : 0) - (a.wk || 0)));
      a.sd = ease(a.sd || 0, walking ? a.sideGoal || 0 : 0); a.bk = ease(a.bk || 0, walking ? a.backGoal || 0 : 0);
      if (!walking) {
        a.wait -= dt;
        if (a.wait <= 0) { if (Math.random() < 0.2) { a.hop = 0.5; a.wait = 1 + Math.random() * 2; } else { a.tx = Math.random(); a.ty = Math.random(); } }
        continue;
      }
      const [x0, y0] = posOf(a), [x1, y1] = floorAt(a.tx, a.ty);
      const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
      if (Math.abs(dx) > 2) a.dir = dx < 0 ? -1 : 1;
      a.sideGoal = Math.abs(dx) > 0.6 * d ? 1 : 0; a.backGoal = !a.sideGoal && dy < 0 ? 1 : 0; // 옆으로 가면 옆모습, 위(안쪽)로 가면 뒷모습
      if (d < 2) { a.tx = a.ty = null; a.wait = 1.5 + Math.random() * 4; continue; }
      const sp = Math.min(1, (L.charH * 0.9 * dt) / d); // 1초에 키만큼쯤 걸어요
      a.fx += (a.tx - a.fx) * sp; a.fy += (a.ty - a.fy) * sp;
    }
  }

  /* ---------- 그리기 ---------- */
  const rr = (g, x, y, w, hh, r) => { g.beginPath(); g.roundRect(x, y, w, hh, r); };
  const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };
  const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  // 아이템 칠: 외곽선 없이(M.ink 가 있으면 외곽선도)
  const ink = (g, fill, lw = L.lw) => {
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (M.ink || !fill) { g.lineWidth = lw; g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = M.ink || M.line; g.stroke(); }
  };
  const rnd = (i) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); }; // 늘 같은 「무작위」(다시 그려도 그대로)
  // 상자: 윗면(가장 밝게) · 왼쪽 앞면(빛 받는 면) · 오른쪽 앞면(그늘). 윗면 앞 모서리에 얇은 빛 테를 둘러 말랑하게
  function box(g, u0, v0, z0, du, dv, dz, c) {
    const z1 = z0 + dz;
    poly(g, [P(u0 + du, v0, z0), P(u0 + du, v0 + dv, z0), P(u0 + du, v0 + dv, z1), P(u0 + du, v0, z1)]); g.fillStyle = shade(c, -0.2); g.fill();
    poly(g, [P(u0, v0 + dv, z0), P(u0 + du, v0 + dv, z0), P(u0 + du, v0 + dv, z1), P(u0, v0 + dv, z1)]); g.fillStyle = c; g.fill();
    poly(g, [P(u0, v0, z1), P(u0 + du, v0, z1), P(u0 + du, v0 + dv, z1), P(u0, v0 + dv, z1)]); g.fillStyle = shade(c, 0.2); g.fill();
    g.beginPath(); g.moveTo(...P(u0, v0 + dv, z1)); g.lineTo(...P(u0 + du, v0 + dv, z1)); g.lineTo(...P(u0 + du, v0, z1));
    g.lineWidth = Math.max(1, L.R * 0.006); g.lineJoin = "round"; g.strokeStyle = "rgba(255, 255, 255, .3)"; g.stroke();
  }
  // 바닥에 닿은 그늘(가운데가 진하고 가장자리로 갈수록 옅게)
  function shadow(g, u, v, r, a = 0.3) {
    const [x, y] = P(u, v, 0), rx = r * L.R * 1.2, gr = g.createRadialGradient(x, y, 0, x, y, rx);
    gr.addColorStop(0, `rgba(0, 0, 0, ${a})`); gr.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.save(); g.translate(x, y); g.scale(1, 0.5); g.translate(-x, -y); ell(g, x, y, rx, rx); g.fillStyle = gr; g.fill(); g.restore();
  }
  function gift(g, u0, v0, du, dv, dz, c, rb) {
    shadow(g, u0 + du / 2, v0 + dv / 2, du * 0.75, 0.25);
    box(g, u0, v0, 0, du, dv, dz, c);
    box(g, u0 + du / 2 - 0.007, v0 - 0.002, 0, 0.014, dv + 0.004, dz + 0.002, rb);
    box(g, u0 - 0.002, v0 + dv / 2 - 0.007, 0, du + 0.004, 0.014, dz + 0.002, rb);
    const [x, y] = P(u0 + du / 2, v0 + dv / 2, dz + 0.004), s = L.R * 0.024;
    g.fillStyle = shade(rb, 0.12);
    ell(g, x - s * 0.62, y - s * 0.35, s * 0.62, s * 0.38, -0.5); g.fill(); ell(g, x + s * 0.62, y - s * 0.35, s * 0.62, s * 0.38, 0.5); g.fill();
    g.fillStyle = shade(rb, -0.1); ell(g, x, y - s * 0.2, s * 0.26, s * 0.22); g.fill();
  }
  // 트리 한 층: 위는 둥근 꼭지, 아래 가장자리는 몽글몽글한 물결
  function tierPath(g, x, top, base, hw) {
    const hh = base - top, bump = hh * 0.13, n = 5;
    g.beginPath(); g.moveTo(x, top);
    g.bezierCurveTo(x + hw * 0.3, top + hh * 0.18, x + hw * 0.98, base - hh * 0.3, x + hw, base);
    for (let i = 0; i < n; i++) { const x0 = x + hw - (2 * hw * i) / n, x1 = x + hw - (2 * hw * (i + 1)) / n; g.quadraticCurveTo((x0 + x1) / 2, base + bump, x1, base); }
    g.bezierCurveTo(x - hw * 0.98, base - hh * 0.3, x - hw * 0.3, top + hh * 0.18, x, top);
    g.closePath();
  }
  function paintTier(g, x, top, base, hw) {
    const hh = base - top;
    tierPath(g, x, top, base, hw);
    const gr = g.createLinearGradient(x - hw, top, x + hw * 0.8, base);
    gr.addColorStop(0, "#5fae6b"); gr.addColorStop(0.5, M.tree.leaves[2]); gr.addColorStop(1, M.tree.leaves[1]);
    g.fillStyle = gr; g.fill();
    g.save(); tierPath(g, x, top, base, hw); g.clip();
    const hx = x - hw * 0.35, hy = top + hh * 0.42, hl = g.createRadialGradient(hx, hy, 0, hx, hy, hw * 0.75);
    hl.addColorStop(0, "rgba(255, 255, 255, .24)"); hl.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = hl; g.fillRect(x - hw, top, hw * 2, hh * 1.2);
    g.restore();
  }

  function paintBack() { // 움직이지 않는 것: 밤하늘 · 바닥 판 · 벽 · 창 · 벽난로 · 트리 · 선물
    bg = document.createElement("canvas"); bg.width = Math.round(W * dpr); bg.height = Math.round(H * dpr);
    const g = bg.getContext("2d"); g.scale(dpr, dpr);
    // 방 바깥: 밤하늘과 옅은 별
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, OUT[0]); sky.addColorStop(1, OUT[1]);
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fff";
    for (let i = 0; i < 46; i++) { g.globalAlpha = 0.18 + 0.4 * rnd(i + 7); ell(g, rnd(i) * W, rnd(i + 300) * H, 0.7 + rnd(i + 600), 0.7 + rnd(i + 600)); g.fill(); }
    g.globalAlpha = 1;
    g.save(); if (M.flip) { g.translate(W, 0); g.scale(-1, 1); }
    paintRoom(g);
    g.restore();
  }

  function paintRoom(g) {
    const { R, Z, th, len } = L, wall = M.wall[0], cap = "#f2e5ce", floorC = M.floor.c;
    // 벽 두 면: 왼쪽 벽(u = 0)은 그늘, 오른쪽 벽(v = 0)은 빛 받는 면. 위로 갈수록 살짝 밝게 + 옅은 세로 줄무늬 · 아래 걸레받이
    for (const [face, k] of [[(gg) => onWallU(gg, 0), -0.12], [(gg) => onWallV(gg, 0), 0.03]]) {
      g.save(); face(g);
      const gr = g.createLinearGradient(0, 0, 0, Z); gr.addColorStop(0, shade(wall, k - 0.05)); gr.addColorStop(1, shade(wall, k + 0.07));
      g.fillStyle = gr; g.fillRect(0, 0, len, Z);
      g.fillStyle = "rgba(255, 255, 255, .045)"; for (let s = 0.02; s < len; s += 0.06) g.fillRect(s, 0, 0.026, Z);
      g.fillStyle = shade(wall, -0.4); g.fillRect(0, 0, len, 0.032);
      g.fillStyle = "rgba(255, 255, 255, .12)"; g.fillRect(0, 0.032, len, 0.004);
      g.restore();
    }
    // 벽 윗단(두께): 넓은 화면에서만 보여요
    g.save(); onFloor(g, Z); g.fillStyle = cap; g.fillRect(-th, -th, th, len + th); g.fillRect(-th, -th, len + th, th);
    g.fillStyle = "rgba(255, 255, 255, .5)"; g.fillRect(-0.006, 0, 0.006, len); g.fillRect(0, -0.006, len, 0.006); g.restore();
    // 바닥: 두 가지 초록 타일 + 옅은 줄눈, 벽 밑은 그늘. 화면 밖까지 이어져요
    g.save(); onFloor(g);
    const N = 8, NN = N * len;
    g.fillStyle = shade(floorC, 0.06); g.fillRect(0, 0, len, len);
    g.fillStyle = floorC; for (let i = 0; i < NN; i++) for (let j = 0; j < NN; j++) if ((i + j) % 2) g.fillRect(i / N, j / N, 1 / N, 1 / N);
    g.fillStyle = "rgba(255, 255, 255, .07)"; for (let i = 1; i < NN; i++) { g.fillRect(i / N - 0.002, 0, 0.004, len); g.fillRect(0, i / N - 0.002, len, 0.004); }
    let ao = g.createLinearGradient(0, 0, 0.16, 0); ao.addColorStop(0, "rgba(0, 0, 0, .3)"); ao.addColorStop(1, "rgba(0, 0, 0, 0)"); g.fillStyle = ao; g.fillRect(0, 0, 0.16, len);
    ao = g.createLinearGradient(0, 0, 0, 0.16); ao.addColorStop(0, "rgba(0, 0, 0, .3)"); ao.addColorStop(1, "rgba(0, 0, 0, 0)"); g.fillStyle = ao; g.fillRect(0, 0, len, 0.16);
    g.restore();

    // 창(왼쪽 벽): 나무 창틀 · 밤하늘 · 달무리 · 큰 달. 창살 · 눈은 움직이는 그림에서(눈이 창살 뒤로 내려요)
    g.save(); onWallU(g, 0);
    g.fillStyle = "#8a5a3a"; rr(g, 0.42, 0.112, 0.36, 0.236, 0.012); g.fill();
    g.fillStyle = "#a8714b"; g.fillRect(0.42, 0.33, 0.36, 0.018);
    const sk = g.createLinearGradient(0, 0.33, 0, 0.13); sk.addColorStop(0, "#22305f"); sk.addColorStop(1, "#4b62a8");
    g.fillStyle = sk; g.fillRect(0.44, 0.13, 0.32, 0.2);
    g.save(); g.beginPath(); g.rect(0.44, 0.13, 0.32, 0.2); g.clip();
    [[0.1, 0.07], [0.075, 0.09], [0.058, 0.12]].forEach(([r, a]) => { g.globalAlpha = a; g.beginPath(); g.arc(0.68, 0.27, r, 0, Math.PI * 2); g.fillStyle = "#c9d3f0"; g.fill(); });
    g.globalAlpha = 1; g.beginPath(); g.arc(0.68, 0.27, 0.042, 0, Math.PI * 2); g.fillStyle = M.sky.moon; g.fill();
    g.fillStyle = "rgba(0, 0, 0, .22)"; g.fillRect(0.44, 0.31, 0.32, 0.02); // 창 위쪽 안 그늘
    g.restore(); g.restore();
    box(g, 0, 0.412, 0.098, 0.048, 0.376, 0.016, "#a8714b"); // 창턱

    // 벽난로(오른쪽 벽): 크림색 몸통 + 아치 입구 + 돌 바닥 + 나무 선반 + 양말
    shadow(g, 0.65, 0.12, 0.2, 0.22);
    box(g, 0.47, 0.1, 0, 0.36, 0.05, 0.014, "#b9a88c");
    box(g, 0.5, 0, 0, 0.3, 0.1, 0.28, M.fire.brick);
    g.save(); onWallV(g, 0.1);
    const arch = (a, b, top) => { g.beginPath(); g.moveTo(a, 0); g.lineTo(a, top - 0.06); g.bezierCurveTo(a, top + 0.005, b, top + 0.005, b, top - 0.06); g.lineTo(b, 0); g.closePath(); };
    arch(0.56, 0.74, 0.19); g.fillStyle = shade(M.fire.brick, -0.14); g.fill();
    const mo = g.createLinearGradient(0, 0, 0, 0.17); mo.addColorStop(0, "#7c2f1d"); mo.addColorStop(0.45, M.fire.mouth); mo.addColorStop(1, "#2a100e");
    arch(0.575, 0.725, 0.175); g.fillStyle = mo; g.fill();
    g.restore();
    box(g, 0.475, 0, 0.28, 0.35, 0.135, 0.028, "#8a4b2c"); // 선반
    g.save(); onWallV(g, 0.137);
    [M.red, M.leaf, M.red].forEach((c, i) => {
      const s = 0.55 + i * 0.1, w = 0.034, top = 0.279, hh = 0.086;
      g.beginPath(); g.moveTo(s - w / 2, top); g.lineTo(s + w / 2, top); g.lineTo(s + w / 2, top - hh * 0.6);
      g.quadraticCurveTo(s + w * 1.55, top - hh * 0.64, s + w * 1.35, top - hh); g.lineTo(s - w * 0.05, top - hh);
      g.quadraticCurveTo(s - w / 2, top - hh, s - w / 2, top - hh * 0.74); g.closePath(); g.fillStyle = c; g.fill();
      g.fillStyle = "#f6efe2"; rr(g, s - w / 2 - 0.004, top - 0.024, w + 0.008, 0.024, 0.006); g.fill();
    });
    g.restore();

    // 트리: 빨간 트리 받침(크림색 테) · 화분 · 둥근 세 층 잎 · 빨간 반짝이 줄 · 반짝이는 구슬. 전구는 움직이는 그림에서
    const tu = 0.22, tv = 0.22;
    g.save(); onFloor(g);
    g.beginPath(); g.arc(tu, tv, 0.155, 0, Math.PI * 2); g.fillStyle = "#efe2c8"; g.fill();
    const sg = g.createRadialGradient(tu - 0.03, tv - 0.03, 0.01, tu, tv, 0.14); sg.addColorStop(0, shade(M.red, 0.12)); sg.addColorStop(1, shade(M.red, -0.15));
    g.beginPath(); g.arc(tu, tv, 0.138, 0, Math.PI * 2); g.fillStyle = sg; g.fill();
    g.restore();
    const [bx, by] = P(tu, tv, 0), pr = R * 0.05, ph = R * 0.055;
    shadow(g, tu, tv, 0.07, 0.35);
    const pg = g.createLinearGradient(bx - pr, 0, bx + pr, 0); pg.addColorStop(0, shade("#b8442f", 0.15)); pg.addColorStop(1, shade("#b8442f", -0.25));
    g.fillStyle = pg; g.beginPath(); g.moveTo(bx - pr, by - ph); g.lineTo(bx - pr * 0.82, by); g.ellipse(bx, by, pr * 0.82, pr * 0.41, 0, Math.PI, 0, true); g.lineTo(bx + pr, by - ph); g.closePath(); g.fill();
    ell(g, bx, by - ph, pr, pr * 0.5); g.fillStyle = "#5b2d1c"; g.fill();
    const tH = R * 0.46, hw0 = R * 0.17, b0 = by - ph - R * 0.012;
    g.fillStyle = M.tree.trunk; g.fillRect(bx - R * 0.018, b0 - R * 0.03, R * 0.036, R * 0.045);
    const TIERS = [[b0, b0 - tH * 0.5, hw0], [b0 - tH * 0.3, b0 - tH * 0.75, hw0 * 0.76], [b0 - tH * 0.56, b0 - tH, hw0 * 0.52]];
    L.lights = [];
    TIERS.forEach(([base, top, hw], k) => {
      if (k) { // 위층이 아래층에 드리우는 그늘
        const [pb, pt, phw] = TIERS[k - 1];
        g.save(); tierPath(g, bx, pt, pb, phw); g.clip(); ell(g, bx, base + (base - top) * 0.1, hw * 1.05, (base - top) * 0.2); g.fillStyle = "rgba(0, 30, 10, .28)"; g.fill(); g.restore();
      }
      paintTier(g, bx, top, base, hw);
      g.save(); tierPath(g, bx, top, base, hw); g.clip();
      // 빨간 반짝이 줄: 통통한 관 모양(아래 그늘 + 위 빛)
      const hh = base - top, y0 = base - hh * 0.42, y1 = base - hh * 0.2, xa = bx - hw * 0.95, xb = bx + hw * 0.95, cy = base - hh * 0.02, d = k % 2 ? -1 : 1;
      const ya = d > 0 ? y0 : y1, yb = d > 0 ? y1 : y0;
      for (const [w, c, off] of [[R * 0.026, shade(M.tree.tinsel, -0.25), R * 0.004], [R * 0.022, M.tree.tinsel, 0], [R * 0.007, "rgba(255, 255, 255, .45)", -R * 0.006]]) {
        g.beginPath(); g.moveTo(xa, ya + off); g.quadraticCurveTo(bx, cy + off, xb, yb + off); g.lineWidth = w; g.lineCap = "round"; g.strokeStyle = c; g.stroke();
      }
      // 줄 위 전구 자리(줄 위쪽으로 살짝 띄워요)
      for (let i = 1; i <= 5; i++) { const q = i / 6, x = (1 - q) * (1 - q) * xa + 2 * (1 - q) * q * bx + q * q * xb, y = (1 - q) * (1 - q) * ya + 2 * (1 - q) * q * cy + q * q * yb; L.lights.push([x, y - R * 0.026, (i + k) % 4]); }
      // 구슬: 금 · 흰 · 빨강, 왼쪽 위에 반짝 빛
      [[-0.5, 0.62, "#f3c64a"], [0.42, 0.72, "#f4efe6"], [0.05, 0.86, "#e2523f"]].forEach(([kx, ky, c], j) => {
        if (k === 2 && j === 2) return;
        const x = bx + hw * kx, y = top + hh * ky, r = R * (0.018 - k * 0.002), og = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
        og.addColorStop(0, shade(c, 0.55)); og.addColorStop(0.5, c); og.addColorStop(1, shade(c, -0.3));
        ell(g, x, y, r, r); g.fillStyle = og; g.fill();
      });
      g.restore();
    });
    L.star = { x: bx, y: b0 - tH - R * 0.022, r: R * 0.056 };
    // 트리 밑 선물: 빨강(초록 리본) · 크림(빨강 리본) · 청록(빨강 리본)
    gift(g, 0.35, 0.1, 0.085, 0.085, 0.075, M.red, M.leaf);
    gift(g, 0.33, 0.24, 0.06, 0.06, 0.05, M.cream, M.red);
    gift(g, 0.09, 0.36, 0.075, 0.075, 0.065, M.teal, M.red);
  }

  function drawItem(g, it, x, y, s) { // 바닥(x, y) 위에 선 크기 s 아이템
    g.save(); g.translate(x, y);
    g.fillStyle = "rgba(0, 0, 0, .22)"; ell(g, 0, 0, s * 0.42, s * 0.12); g.fill();
    const k = it.kind, f = (c) => ink(g, c, L.lw * 0.8);
    if (k === "bag") { rr(g, -s * 0.38, -s * 0.72, s * 0.76, s * 0.7, 6); f("#4aa3ff"); rr(g, -s * 0.14, -s * 0.86, s * 0.28, s * 0.16, 4); g.lineWidth = 3; g.strokeStyle = "#2b6db3"; g.stroke(); g.fillStyle = "#2b6db3"; g.fillRect(-s * 0.38, -s * 0.45, s * 0.76, 4); }
    else if (k === "ticket") { rr(g, -s * 0.42, -s * 0.5, s * 0.84, s * 0.42, 5); f("#ffd84d"); g.fillStyle = "#d8584c"; g.fillRect(-s * 0.1, -s * 0.5, 3, s * 0.42); }
    else if (k === "dumbbell") { g.fillStyle = "#555"; g.fillRect(-s * 0.3, -s * 0.24, s * 0.6, s * 0.08); [-1, 1].forEach((d) => { rr(g, d * s * 0.3 - s * 0.08, -s * 0.38, s * 0.16, s * 0.36, 4); f("#3a3a3a"); }); }
    else if (k === "cup") { rr(g, -s * 0.24, -s * 0.5, s * 0.48, s * 0.48, [4, 4, 12, 12]); f("#fff6e6"); g.lineWidth = 4; g.strokeStyle = "#fff6e6"; g.beginPath(); g.arc(s * 0.28, -s * 0.28, s * 0.1, -1.4, 1.4); g.stroke(); g.fillStyle = "#7a4a2a"; g.fillRect(-s * 0.2, -s * 0.47, s * 0.4, 4); }
    else if (k === "books") { ["#d8584c", "#5aa45a", "#4aa3ff"].forEach((c, i) => { rr(g, -s * 0.36 + i * 3, -s * 0.2 * (i + 1), s * 0.7, s * 0.18, 3); f(c); }); }
    else if (k === "ball") { ell(g, 0, -s * 0.3, s * 0.3, s * 0.3); f("#ff8a3d"); g.strokeStyle = "#a04a14"; g.lineWidth = 2; g.beginPath(); g.moveTo(-s * 0.3, -s * 0.3); g.lineTo(s * 0.3, -s * 0.3); g.moveTo(0, -s * 0.6); g.lineTo(0, 0); g.stroke(); }
    else if (k === "globe") { g.fillStyle = "#a8683f"; g.fillRect(-s * 0.2, -s * 0.06, s * 0.4, s * 0.06); g.fillRect(-2, -s * 0.2, 4, s * 0.16); ell(g, 0, -s * 0.5, s * 0.3, s * 0.3); f("#4aa3ff"); g.fillStyle = "#8fd14f"; ell(g, -s * 0.08, -s * 0.56, s * 0.12, s * 0.08); g.fill(); ell(g, s * 0.12, -s * 0.4, s * 0.08, s * 0.06); g.fill(); }
    else if (k === "piggy") { ell(g, 0, -s * 0.3, s * 0.36, s * 0.26); f("#ff9ec4"); ell(g, s * 0.34, -s * 0.32, s * 0.08, s * 0.07); f("#ff7eb6"); g.fillStyle = "#333"; ell(g, s * 0.16, -s * 0.38, 2, 2); g.fill(); g.fillStyle = "#c2557f"; g.fillRect(-s * 0.06, -s * 0.56, s * 0.14, 3); }
    else if (k === "cap") { g.beginPath(); g.moveTo(-s * 0.42, -s * 0.42); g.lineTo(0, -s * 0.58); g.lineTo(s * 0.42, -s * 0.42); g.lineTo(0, -s * 0.28); g.closePath(); f("#333"); rr(g, -s * 0.22, -s * 0.38, s * 0.44, s * 0.3, [0, 0, 8, 8]); f("#333"); g.fillStyle = "#ffd84d"; g.fillRect(s * 0.3, -s * 0.44, 3, s * 0.26); }
    else if (k === "case") { rr(g, -s * 0.4, -s * 0.56, s * 0.8, s * 0.54, 6); f("#8a5a34"); g.lineWidth = 3; g.strokeStyle = "#6a4024"; rr(g, -s * 0.12, -s * 0.68, s * 0.24, s * 0.14, 4); g.stroke(); g.fillStyle = "#ffd84d"; g.fillRect(-4, -s * 0.36, 8, 6); }
    else if (k === "trophy") { g.fillStyle = "#e0a92e"; g.fillRect(-s * 0.18, -s * 0.12, s * 0.36, s * 0.1); g.fillRect(-3, -s * 0.3, 6, s * 0.2); rr(g, -s * 0.24, -s * 0.66, s * 0.48, s * 0.38, [2, 2, 14, 14]); f("#ffd84d"); }
    else if (k === "flag") { g.fillStyle = "#7a4a2a"; g.fillRect(-2, -s * 0.9, 4, s * 0.9); g.beginPath(); g.moveTo(2, -s * 0.9); g.lineTo(s * 0.42, -s * 0.76); g.lineTo(2, -s * 0.62); f("#d8584c"); }
    else if (k === "clock") { ell(g, 0, -s * 0.32, s * 0.3, s * 0.3); f("#8fd14f"); ell(g, 0, -s * 0.32, s * 0.22, s * 0.22); f("#fff"); g.strokeStyle = "#333"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -s * 0.32); g.lineTo(0, -s * 0.46); g.moveTo(0, -s * 0.32); g.lineTo(s * 0.1, -s * 0.28); g.stroke(); }
    else if (k === "pillow") { rr(g, -s * 0.4, -s * 0.4, s * 0.8, s * 0.38, s * 0.16); f("#c58bff"); }
    else { rr(g, -s * 0.3, -s * 0.56, s * 0.6, s * 0.54, 5); f("#45d6c0"); g.fillStyle = "#fff"; g.fillRect(-3, -s * 0.56, 6, s * 0.54); }
    g.restore();
  }

  // 움직이는 방 그림(방 좌표 그대로, 뒤집힌 방이면 같이 뒤집어요): 창밖 눈 · 창살 · 벽난로 불 · 벽 전구 · 트리 전구 · 별
  function drawRoomFx(g, tw2) {
    const { R } = L;
    g.save(); onWallU(g, 0);
    g.save(); g.beginPath(); g.rect(0.44, 0.13, 0.32, 0.2); g.clip(); g.fillStyle = "#fff";
    for (let i = 0; i < 14; i++) {
      const s = 0.44 + ((i * 0.0537 + Math.sin(tw2 * 0.8 + i) * 0.006 + 1) % 0.32), z = 0.33 - ((i * 0.0313 + tw2 * (0.018 + (i % 4) * 0.006)) % 0.2), r = 0.004 + (i % 3) * 0.0018;
      g.globalAlpha = 0.9; g.beginPath(); g.arc(s, z, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.beginPath(); g.moveTo(0.44, 0.13); g.lineTo(0.44, 0.155);
    for (let k = 0; k < 6; k++) g.quadraticCurveTo(0.44 + (0.32 * (k + 0.5)) / 6, k % 2 ? 0.17 : 0.163, 0.44 + (0.32 * (k + 1)) / 6, 0.155);
    g.lineTo(0.76, 0.13); g.closePath(); g.fillStyle = "#f4f6fb"; g.fill();
    g.restore();
    g.fillStyle = "#8a5a3a"; g.fillRect(0.596, 0.13, 0.008, 0.2); g.fillRect(0.44, 0.226, 0.32, 0.008);
    g.restore();
    // 벽난로 불: 장작 위로 일렁이는 불꽃 + 둘레 불빛
    { const [x, y] = P(0.65, 0.075, 0), fl = (k) => 1 + Math.sin(tw2 * 9 + k) * 0.08;
      const gl = g.createRadialGradient(x, y - R * 0.04, 0, x, y - R * 0.04, R * 0.1); gl.addColorStop(0, "rgba(255, 160, 70, .45)"); gl.addColorStop(1, "rgba(255, 160, 70, 0)");
      g.fillStyle = gl; ell(g, x, y - R * 0.04, R * 0.1, R * 0.08); g.fill();
      g.fillStyle = "#ff7a35"; ell(g, x, y - R * 0.045 * fl(0), R * 0.034, R * 0.05 * fl(1)); g.fill();
      g.fillStyle = "#ffd24d"; ell(g, x, y - R * 0.03 * fl(2), R * 0.018, R * 0.03 * fl(3)); g.fill();
      g.fillStyle = "#6b3a1c"; rr(g, x - R * 0.05, y - R * 0.012, R * 0.1, R * 0.018, R * 0.009); g.fill();
      g.fillStyle = "#83492a"; rr(g, x - R * 0.035, y - R * 0.022, R * 0.07, R * 0.016, R * 0.008); g.fill(); }
    // 벽 위 점 전구: 창 · 벽난로 위로 두 벽을 따라 늘어진 한 줄(흰 · 금색 번갈아, 살짝 깜빡여요)
    const dot = (x, y, i) => { g.globalAlpha = 0.72 + 0.28 * Math.sin(tw2 * 2.2 + i * 1.7); g.fillStyle = i % 2 ? "#f6d264" : "#fbf6ea"; ell(g, x, y, R * 0.009, R * 0.009); g.fill(); };
    for (let i = 0, s = 0.03; s < L.len; s += 0.034, i++) { const z = 0.5 - 0.03 * Math.abs(Math.sin(s * Math.PI * 4)); dot(...P(0, s, z), i); dot(...P(s, 0, z), i + 1); }
    g.globalAlpha = 1;
    // 트리 전구: 공개되면 알록달록 켜지고 둘레가 빛나요. 그 전엔 꺼진 크림색 알
    const LC = ["#ffd75a", "#ff6b5b", "#fff3d6", "#8fd0ff"];
    for (const [x, y, k] of L.lights) {
      if (S.open) {
        const R0 = R * (0.026 + 0.004 * Math.sin(tw2 * 3 + x)), gr = g.createRadialGradient(x, y, 0, x, y, R0);
        gr.addColorStop(0, LC[k]); gr.addColorStop(1, "rgba(255, 240, 200, 0)"); g.globalAlpha = 0.55; g.fillStyle = gr; ell(g, x, y, R0, R0); g.fill(); g.globalAlpha = 1;
        g.fillStyle = LC[k]; ell(g, x, y, R * 0.008, R * 0.008); g.fill();
      } else { g.fillStyle = "rgba(250, 240, 220, .7)"; ell(g, x, y, R * 0.007, R * 0.007); g.fill(); }
    }
    // 꼭대기 별: 공개 전엔 크림색, 공개되면 금빛 별이 빛나요
    { const { x, y, r } = L.star, star = () => { g.beginPath(); for (let k = 0; k < 10; k++) { const r2 = k % 2 ? r * 0.48 : r, a = -Math.PI / 2 + (k * Math.PI) / 5; g.lineTo(x + r2 * Math.cos(a), y + r2 * Math.sin(a)); } g.closePath(); };
      if (S.open) { const R0 = r * (2 + 0.2 * Math.sin(tw2 * 3)), gr = g.createRadialGradient(x, y, 0, x, y, R0); gr.addColorStop(0, "rgba(255, 220, 90, .5)"); gr.addColorStop(1, "rgba(255, 220, 90, 0)"); g.fillStyle = gr; ell(g, x, y, R0, R0); g.fill(); }
      const sg = g.createLinearGradient(x - r, y - r, x + r, y + r), c = S.open ? M.gold : M.cream;
      sg.addColorStop(0, shade(c, 0.35)); sg.addColorStop(1, shade(c, -0.18)); star(); g.fillStyle = sg; g.fill();
      g.fillStyle = "rgba(255, 255, 255, .55)"; ell(g, x - r * 0.25, y - r * 0.25, r * 0.16, r * 0.1, -0.6); g.fill(); }
  }

  function draw() {
    if (!L) return;
    const g = ctx; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.drawImage(bg, 0, 0, W, H);
    g.save(); if (M.flip) { g.translate(W, 0); g.scale(-1, 1); }
    drawRoomFx(g, reduce ? 0 : t);
    g.restore();
    // 벽 자리 아이템(늘 뒤) → 바닥 아이템과 사람을 앞뒤 순서대로
    const isz = Math.min(W * 0.09, L.R * 0.15);
    for (const it of items) if (it.slot.wall) { const [x, y] = slotXY(it.slot); it.at = [x, y, isz * 0.8]; drawItem(g, it, x, y, isz * 0.8); }
    const list = [...items.filter((it) => !it.slot.wall).map((it) => { const [x, y] = slotXY(it.slot); it.at = [x, y, isz]; return { y, it }; }), ...actors.map((a) => ({ y: posOf(a)[1], a }))].sort((p, q) => p.y - q.y);
    for (const o of list) {
      if (o.it) { drawItem(g, o.it, o.it.at[0], o.it.at[1], o.it.at[2]); continue; }
      const a = o.a, [x, y] = posOf(a), sz = sizeOf(a), hop = a.hop > 0 ? Math.sin((a.hop / 0.5) * Math.PI) : 0;
      if (isGrorong(a.look)) drawGrorong(g, x, y, sz, { look: a.look, t: t + actors.indexOf(a), walk: a.tx != null ? Math.max(a.wk || 0, 0.01) : a.wk || 0, side: a.sd || 0, back: a.bk || 0, flip: a.dir < 0, hop });
      if (a.tag) { a.tag.style.left = `${(x / W) * 100}%`; a.tag.style.top = `${((y + 4) / H) * 100}%`; }
      if (a.bub) { a.bub.style.left = `${(Math.min(W - 60, Math.max(60, x)) / W) * 100}%`; a.bub.style.top = `${((y - sz * 0.98 - hop * sz * 0.2) / H) * 100}%`; a.bub.style.zIndex = String(Math.round(y)); }
    }
  }

  function resize() {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    W = r.width; H = r.height; T = parseFloat(getComputedStyle(el).paddingTop) || 0; dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    layout(); paintBack();
    draw();
  }
  const ro = new ResizeObserver(resize); ro.observe(el);

  function tick(now) {
    if (!el.isConnected) { running = false; return; }
    const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0; prev = now; t += dt;
    if (L) { step(dt); draw(); }
    raf = requestAnimationFrame(tick);
  }
  function start() {
    resize(); onGrorongReady(draw); onFamilyReady(draw);
    if (reduce || running) return;
    running = true; prev = 0; raf = requestAnimationFrame(tick);
  }
  function update(next) {
    if (next.members) { S.members = next.members; setItems(); }
    if (next.hung) S.hung = new Set(next.hung);
    if ("open" in next) S.open = !!next.open;
    if ("frame" in next) S.frame = next.frame;
    if (next.people) setPeople(next.people);
    if (L) { if (next.members) { layout(); paintBack(); } draw(); }
  }
  // 누른 곳: 사람 → 아이템 순서로 찾아요
  canvas.addEventListener("click", (e) => {
    if (!L) return;
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    const who = [...actors].reverse().find((a) => { const [ax, ay] = posOf(a), s = sizeOf(a); return Math.abs(x - ax) < s * 0.32 && y > ay - s && y < ay + 6; });
    if (who) { who.hop = 0.5; if (onTap) onTap(who.id, "char"); if (reduce) draw(); return; }
    const it = items.find((o) => o.at && Math.abs(x - o.at[0]) < o.at[2] * 0.5 && y > o.at[1] - o.at[2] && y < o.at[1] + 6);
    if (it) { if (onItem) onItem(it); return; }
  });
  canvas.style.cursor = "pointer";
  setItems(); setPeople(people);
  return { el, mood: M, update, start, destroy() { cancelAnimationFrame(raf); running = false; ro.disconnect(); } };
}
