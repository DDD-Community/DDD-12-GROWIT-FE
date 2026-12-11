// Recap 마을: Recap이 공개된 뒤 방 친구들이 함께 돌아다니는 3D 겨울 마을이에요.
//   - 가운데 광장(큰 트리)을 둘러 방 사람마다 집이 하나씩 서 있어요. 집은 그 사람이 올린 Recap으로 꾸며져요
//     (간판: 올해 한 줄 · 머리 위 말풍선: 올해의 단어 · 집 앞 소품: 주크박스 · 달력 · 트로피 · 여행 가방 · 깃발 · 수정 구슬 · 숫자 게시판 · 우체통(방명록)).
//   - 움직이기: 바닥 누르기 · 조이스틱 · 방향키. 화면을 끌면 둘러보고, 휠 · 두 손가락으로 가까이/멀리.
//   - 집 가까이 가면 아래에 그 집 카드가 떠요: 「Recap 보기」 · 「방명록」 · 「구경하기」. 소품을 누르면 그 내용이 보여요.
//   - 아래 버튼으로 안녕 · 짠 · 춤 · 폭죽 · 하트. 「집 찾기」로 친구 집까지 걸어가고, 「사진」으로 기념사진을 남겨요.
//   - 집 안: 문을 누르거나 문으로 걸어 들어가면(카드의 「들어가기」도) 그 친구 방 안이에요. 벽 · 선반이 그 사람 Recap으로 꾸며져 있고
//     (올해 한 줄 액자 · 2026 변천사 · 방명록 게시판 · Recap TV · 트로피 · 여행 가방 · 깃발 · 수정 구슬 · 주크박스), 집주인 캐릭터가 기다려요. 문으로 걸어 나오면 밖이에요.
//   - 같이 접속: 1.2초마다 내 자리를 보내고 친구들 자리를 받아요(파티 방과 같은 방식, 자리는 따로).
// 그림 · 모델 파일 없이 도형으로 만들어요(도형 · 캐릭터 도우미는 party.js 것을 같이 써요).
import * as THREE from "/recap/vendor/three.module.min.js";
import { h, icon, toast, sheet, track } from "./dom.js";
import { api } from "./api.js";
import { textSprite, box, ball, cyl, cone, at, group, mat, MEMBER_COLORS } from "./party.js";
import { ROOM_ACTS, ITEM_ACT, ACT_INFO, roomActs, actLine, luckyHex } from "./town-acts.js";
import { makeGrorong3d } from "./grorong3d.js"; // 사람 · 집주인은 실제 그로롱 그림으로 세워요
import { fetchRecap } from "./room-recap.js"; // 친구 집 주크박스: 그 친구 Recap 영상에 깐 곡 전체를 이 방을 거쳐 받아요
import { bgmHold } from "./bgm.js";
import * as C from "./town-clay.js"; // 점토 · 펠트 느낌 둥근 소품(집 · 광장 · 소품)
const CC = C.COLORS, GOLD_L = C.GOLD;
// 집 색: 방 사람 색을 크림빛으로 부드럽게(k 가 클수록 크림에 가까워요)
const soft = (c, k) => new THREE.Color(c).lerp(new THREE.Color(0xf6ead8), k).getHex();
// 파티 방 도형(빛 받는 평범한 재료)을 점토 재료로 바꿔요: 집 안 · 쪽지처럼 party.js 도형으로 만든 것도 같은 결이 돼요
function clayify(g) { g.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshLambertMaterial) o.material = C.clay(o.material.color.getHex()); }); return g; }
// 그림자: 놓인 것들은 그림자를 드리우고, 바닥 · 받침은 그림자를 받아요
function castShade(g, cast = true) { g.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial) { o.castShadow = cast; o.receiveShadow = true; } }); return g; }

const HALF = 15;            // 걸을 수 있는 마을 반지름(서버 TOWN_HALF 와 같아요)
const SYNC_MS = 1200;
const NOTE_MAX = 40;
const ACTS = [["wave", "안녕"], ["cheers", "짠"], ["dance", "춤"], ["pop", "폭죽"], ["heart", "하트"]]; // 버튼 아이콘: /recap/img/town-acts/<행동>.png(점토 느낌 3D 아이콘)
const PROP = {
  board: "올해 한 줄", music: "주크박스", months: "2026 달력", praise: "올해의 나 트로피", exp: "여행 가방", goal: "2027 깃발", fortune: "수정 구슬", facts: "숫자 게시판", notes: "우체통 · 방명록",
};
const lighten = (c, k) => new THREE.Color(c).lerp(new THREE.Color(0xffffff), k).getHex();

/* ---------- 글자 판(간판 · 게시판) ---------- */
function wrap(g, text, maxW, maxLines) {
  const out = []; let line = "";
  for (const ch of String(text)) {
    if (g.measureText(line + ch).width > maxW && line) { out.push(line); line = ch.trimStart(); if (out.length >= maxLines) break; }
    else line += ch;
  }
  if (out.length < maxLines && line) out.push(line);
  if (out.length === maxLines && g.measureText(out[maxLines - 1]).width > maxW - 20) out[maxLines - 1] = out[maxLines - 1].slice(0, -1) + "…";
  return out;
}
function boardMat(title, body, { bg = "#fffaf0", ink = "#09090b", accent = "#5ea500", w = 512, hgt = 320 } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = hgt;
  const g = c.getContext("2d"), F = (wt, px) => `${wt} ${px}px "Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, hgt, 28); g.fill();
  g.fillStyle = accent; g.font = F(800, 30); g.textBaseline = "top"; g.fillText(wrap(g, title, w - 64, 1)[0] || "", 32, 30);
  g.fillStyle = ink; g.font = F(700, 38);
  wrap(g, body || "", w - 64, 5).forEach((ln, i) => g.fillText(ln, 32, 84 + i * 48));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true });
}

/* ---------- 가림막 흐리기: 카메라와 내 캐릭터 사이에 트리 · 집이 끼면 반투명하게 ---------- */
// 도형 색 재료는 같은 색끼리 같이 써서(party.js mat), 흐릴 덩어리는 재료를 따로 떼어 둬요
function ownMaterials(g) {
  g.traverse((o) => { if (o.isMesh || o.isSprite) { if (o.isMesh) o.material = o.material.clone(); o.material.transparent = true; o.userData.baseOpacity = o.material.opacity; } });
  g.userData.fade = 1;
}
function setFade(g, a) {
  if (Math.abs(g.userData.fade - a) < 0.01) return;
  g.userData.fade = a;
  g.traverse((o) => { if (o.isMesh || o.isSprite) { o.material.opacity = (o.userData.baseOpacity ?? 1) * a; if (o.isMesh) o.material.depthWrite = a > 0.95; } });
}
// 점 (cx, cz) 에서 선분 A→B 까지 거리(바닥 평면)
function segDist(ax, az, bx, bz, cx, cz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / L));
  return Math.hypot(ax + dx * t - cx, az + dz * t - cz);
}

/* ---------- 집 한 채: 앞이 +z ---------- */
function buildHouse(hs, i, pickables) {
  const col = MEMBER_COLORS[i % MEMBER_COLORS.length];
  // 점토 가게 집: 크림빛 벽 · 둥근 지붕판 · 줄무늬 차양 · 불 켜진 창(창가 화분) · 나무 문 · 매달린 등. 빈 집은 회색에 불이 꺼져 있어요
  const wall = hs.empty ? 0xcfc8bf : soft(col, 0.72), roofC = hs.empty ? 0x9d958c : soft(col, 0.12), stripe = hs.empty ? 0xb5ada4 : soft(col, 0.25);
  const g = new THREE.Group();
  const tag = (o, kind) => { o.userData.kind = kind; o.userData.house = hs; pickables.push(o); return o; };
  const F = 1.3; // 앞 벽 자리(z)
  const body = tag(group(
    at(C.rbox(3.5, 0.3, 2.9, 0.12, CC.BRICK), 0, 0.15, 0),                 // 벽돌 받침
    at(C.rbox(3.2, 2.3, 2.6, 0.2, wall), 0, 1.4, 0),                       // 벽
    at(C.rbox(3.55, 0.42, 2.95, 0.19, roofC), 0, 2.72, 0),                 // 둥근 지붕판
    at(C.rbox(3.0, 0.2, 2.4, 0.1, soft(roofC, 0.25)), 0, 3.0, 0),
    at(C.pill(0.22, 0.5, hs.empty ? 0x8d857c : CC.BRICK_D), 0.95, 3.35, -0.55), // 굴뚝
  ), "house");
  // 문(오른쪽): 누르면 들어가요
  const door = at(C.rbox(0.82, 1.5, 0.14, 0.08, hs.empty ? 0x8d857c : CC.WOOD), 0.78, 1.05, F);
  door.userData.kind = "door"; door.userData.house = hs;
  body.add(door, at(C.pill(0.05, 0.22, CC.WOOD_D), 0.5, 1.05, F + 0.1), at(C.rbox(1.0, 0.1, 0.36, 0.04, CC.STONE), 0.78, 0.33, F + 0.2));
  // 창(왼쪽): 나무 틀 + 따뜻한 불빛 + 창가 화분
  const glass = at(new THREE.Mesh(C.rboxGeo(1.15, 0.86, 0.06, 0.05), hs.empty ? C.clay(0x5d5862, { bump: 0 }) : C.litMat(0xffc977)), -0.62, 1.55, F + 0.02);
  body.add(at(C.rbox(1.38, 1.08, 0.12, 0.07, CC.WOOD), -0.62, 1.55, F), glass, at(C.rbox(1.5, 0.1, 0.34, 0.04, CC.WOOD), -0.62, 1.0, F + 0.12));
  if (!hs.empty) {
    body.add(at(C.halo(0xffb860, 2.6), -0.62, 1.55, F + 0.4));
    [[-1.02, 0], [-0.62, 2], [-0.22, 1]].forEach(([x, k]) => { const p = C.potPlant(k, 0.55); p.position.set(x, 1.05, F + 0.14); body.add(p); });
  }
  // 줄무늬 차양 + 매달린 등
  const aw = C.awning(3.4, stripe, hs.empty ? 0xd9d2c9 : CC.CREAM, 0.8); aw.position.set(0, 2.42, F + 0.02); body.add(aw);
  if (!hs.empty) { const pd = C.pendant(0.32); pd.position.set(-0.62, 1.95, F + 0.42); body.add(pd); }
  // 옆: 이끼 화단(왼쪽 벽) · 나무 의자(오른쪽 벽)
  const bed = group(at(C.rbox(0.5, 0.36, 1.9, 0.08, CC.WOOD_D), 0, 0.18, 0), at(C.bush(5, 0.2, i + 3), 0, 0.3, -0.55), at(C.bush(4, 0.2, i + 7), 0, 0.3, 0.45));
  bed.children[1].scale.set(1, 1, 1.6); bed.children[2].scale.set(1, 1, 1.5); bed.position.set(-1.95, 0, 0.1); body.add(bed);
  const st = C.stool(); st.position.set(1.95, 0, 0.65); body.add(st);
  g.add(body);
  // 이름 · 올해의 단어 말풍선
  const name = textSprite(`${hs.name}의 집`, { size: 40, bg: "rgba(60,40,28,.78)" }); name.position.set(0, 4.35, 0.6); g.add(name);
  let balloon = null;
  if (!hs.empty && hs.word) { balloon = textSprite(`“${hs.word}”`, { size: 46, bg: "rgba(255,250,240,.96)", color: "#3c281c", scale: 1.1 }); balloon.position.set(0, 5.1, 0.6); g.add(balloon); }
  if (hs.empty) { const s = textSprite("아직 Recap을 올리지 않았어요", { size: 30, bg: "rgba(255,250,240,.88)", color: "#6b5a4c" }); s.position.set(0, 2.6, 1.9); g.add(s); }
  // 간판: 올해 한 줄(나무 판 위 종이)
  if (!hs.empty) {
    const sign = group(at(C.pill(0.07, 1.4, CC.WOOD_D), 0, 0.75, -0.05), at(C.rbox(1.9, 1.24, 0.12, 0.08, CC.WOOD), 0, 1.75, -0.02),
      at(new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.06), boardMat(hs.title || "올해 한 줄", hs.yearLine || "나의 2026", { accent: "#" + new THREE.Color(col).getHexString() })), 0, 1.75, 0.05));
    sign.position.set(-2.4, 0, 2.0); sign.rotation.y = 0.35; tag(sign, "board"); g.add(sign);
  }
  // 집 앞 소품: 가진 데이터만, 반원으로
  const items = [];
  if (!hs.empty) {
    if (hs.song || hs.artists.length) items.push(["music", () => { // 주크박스: 둥근 몸 + 반달 지붕 + 빛나는 앞판 + 도는 판
      const top = at(C.rcyl(0.37, 0.37, 0.5, 0xe58aa6), 0, 1.0, 0); top.rotation.x = Math.PI / 2;
      const disc = at(C.rcyl(0.2, 0.2, 0.04, 0x2a2020, { bump: 0 }), 0, 0.98, 0.27); disc.rotation.x = Math.PI / 2;
      const jb = group(at(C.rbox(0.74, 1.0, 0.5, 0.14, 0xd9668a), 0, 0.5, 0), top, at(new THREE.Mesh(C.rboxGeo(0.5, 0.36, 0.04, 0.04), C.litMat(0xffd59a)), 0, 0.55, 0.25), disc, at(C.sph(0.05, 0xffe08a, GOLD_L), 0, 0.98, 0.3));
      jb.userData.spin = disc; return jb;
    }]);
    if (hs.months.length) items.push(["months", () => { // 달력: 나무 이젤 위 둥근 판
      const c = group(at(C.pill(0.035, 1.0, CC.WOOD_D), -0.3, 0.55, -0.1), at(C.pill(0.035, 1.0, CC.WOOD_D), 0.3, 0.55, -0.1), at(C.rbox(0.95, 1.0, 0.08, 0.06, 0xfff7ea), 0, 1.05, 0), at(C.rbox(0.95, 0.24, 0.1, 0.06, 0xe0553f), 0, 1.47, 0));
      hs.months.slice(0, 12).forEach((mm, k) => c.add(at(C.rbox(0.16, 0.14, 0.05, 0.03, MEMBER_COLORS[(mm.month - 1) % MEMBER_COLORS.length]), -0.3 + (k % 4) * 0.2, 1.2 - Math.floor(k / 4) * 0.2, 0.05)));
      return c;
    }]);
    if (hs.praise) items.push(["praise", () => group(at(C.rbox(0.62, 0.26, 0.62, 0.08, CC.WOOD), 0, 0.13, 0), at(C.rcyl(0.07, 0.1, 0.36, 0xf2b632, GOLD_L), 0, 0.44, 0), // 금빛 트로피
      at(new THREE.Mesh(C.potGeo(0.34, 0.5), C.clay(0xf2b632, GOLD_L)), 0, 0.6, 0), at(C.torus(0.14, 0.035, 0xf2b632, Math.PI, GOLD_L), -0.36, 0.92, 0), at(C.torus(0.14, 0.035, 0xf2b632, Math.PI, GOLD_L), 0.36, 0.92, 0), at(C.sph(0.1, 0xffe08a, GOLD_L), 0, 1.22, 0))]);
    if (hs.exp) items.push(["exp", () => { // 여행 가방: 둥근 몸 + 손잡이 + 끈 + 스티커
      const hdl = at(C.torus(0.13, 0.035, CC.WOOD_D, Math.PI), 0, 0.66, 0);
      return group(at(C.rbox(0.86, 0.62, 0.38, 0.12, 0x6fa8dc), 0, 0.33, 0), hdl, at(C.rbox(0.1, 0.64, 0.4, 0.03, 0xf3d36b), -0.22, 0.33, 0), at(C.rbox(0.1, 0.64, 0.4, 0.03, 0xf3d36b), 0.22, 0.33, 0), at(C.puck(0.09, 0.02, 0xff8a65, 0.008), 0.05, 0.42, 0.2), at(C.puck(0.07, 0.02, 0xfff1c2, 0.008), 0.33, 0.22, 0.2));
    }]);
    if (hs.goal) items.push(["goal", () => { // 깃발: 나무 깃대 + 펠트 깃발 + 이끼 언덕
      const flag = at(C.rbox(0.7, 0.45, 0.05, 0.04, 0x8cc63f), 0.36, 1.55, 0);
      const f = group(at(C.bush(3, 0.22, 5), 0, 0, 0), at(C.pill(0.045, 1.7, CC.WOOD), 0, 0.95, 0), at(C.sph(0.07, 0xf2b632, GOLD_L), 0, 1.85, 0), flag);
      f.userData.flag = flag; return f;
    }]);
    if (hs.fortune) items.push(["fortune", () => { // 수정 구슬: 나무 받침 + 빛나는 구슬
      const ball2 = at(new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), new THREE.MeshBasicMaterial({ color: 0xd9b8ff, transparent: true, opacity: 0.85 })), 0, 0.74, 0);
      const f = group(at(C.puck(0.3, 0.16, CC.WOOD_D, 0.05), 0, 0.08, 0), at(new THREE.Mesh(C.potGeo(0.26, 0.3), C.clay(CC.WOOD)), 0, 0.14, 0), ball2, at(C.halo(0xcaa2ff, 1.3), 0, 0.74, 0));
      f.userData.glow = ball2; return f;
    }]);
    if (hs.facts.length) items.push(["facts", () => group(at(C.pill(0.045, 1.1, CC.WOOD_D), -0.45, 0.6, -0.03), at(C.pill(0.045, 1.1, CC.WOOD_D), 0.45, 0.6, -0.03), at(C.rbox(1.12, 0.74, 0.08, 0.06, 0x3a2e28), 0, 1.15, 0), // 숫자 칠판
      at(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.62), boardMat("숫자로 본 2026", hs.facts[0], { bg: "#2e2622", ink: "#fff7ea", accent: "#ffc977" })), 0, 1.15, 0.05))]);
  }
  items.forEach(([kind, make], k) => {
    const n = items.length, t = n === 1 ? 0.5 : k / (n - 1), x = -1.9 + t * 3.8, z = 2.55 + Math.sin(t * Math.PI) * 0.5;
    const o = make(); o.position.set(x, 0, z); o.rotation.y = -x * 0.12; tag(o, kind); g.add(o);
  });
  // 우체통(방명록): 빈 집에도 있어요. 쪽지 수만큼 색 종이가 꽂혀요
  const mail = group(at(C.pill(0.05, 0.9, CC.WOOD_D), 0, 0.5, 0), at(C.rbox(0.52, 0.4, 0.4, 0.12, 0xd9493c), 0, 1.15, 0), at(C.rbox(0.56, 0.08, 0.44, 0.04, CC.CREAM), 0, 1.37, 0), at(C.rbox(0.05, 0.22, 0.05, 0.02, 0xf2b632), 0.29, 1.25, 0));
  mail.position.set(2.3, 0, 1.9); tag(mail, "notes"); g.add(mail);
  const paperBox = new THREE.Group(); mail.add(paperBox); g.userData.paperBox = paperBox;
  return { g, balloon, items };
}
/* ---------- 집 안: 마을에서 멀리 떨어진 곳에 방을 하나씩 지어요(처음 들어갈 때) ---------- */
// 방 안 자리는 방 가운데 기준 x -6~6, z -5~5. 앞(+z)에 문, 뒤 벽에 액자들, 왼쪽 벽에 TV, 오른쪽 벽에 소품 선반
const ROOM = { w: 12, d: 10, h: 4, x: 5.4, zMin: -4.3, zMax: 4.5 };
const IN_BASE = 300, IN_GAP = 40;
function listMat(title, lines, { w = 512, hgt = 512, bg = "#fffaf0", ink = "#09090b", accent = "#5ea500", empty = "" } = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = hgt;
  const g = c.getContext("2d"), F = (wt, px) => `${wt} ${px}px "Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, hgt, 26); g.fill();
  g.fillStyle = accent; g.font = F(800, 34); g.textBaseline = "top"; g.fillText(title, 30, 28);
  const rows = lines.length ? lines : [["", empty]];
  const lh = Math.min(46, (hgt - 100) / Math.max(1, rows.length));
  rows.forEach(([b, t], k) => {
    const y = 90 + k * lh; let x = 30;
    if (b) { g.fillStyle = accent; g.font = F(800, Math.min(28, lh * 0.64)); g.fillText(b, x, y); x += g.measureText(b).width + 12; }
    g.fillStyle = ink; g.font = F(600, Math.min(28, lh * 0.64));
    const [ln] = wrap(g, t || "", w - x - 28, 1); g.fillText(ln || "", x, y);
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex });
}
/* ---------- 집 안 꾸밈: 집주인 데이터로 소품이 생겨요(홈 「내 방」과 같은 규칙) ----------
   hs.room = 서버가 준 { mood, exp, praise, goal, elem, has: [불러온 데이터 종류] }. 글 · 사진 · 생일은 없어요(사진 액자는 그림으로)
   mood: 벽 · 걸레받이 · 러그 색(바쁨이면 책상) · has: photo 액자 · calendar 벽 달력 · music 턴테이블 · kakao 말풍선 · health 아령 · 운동화 · ai 로봇 친구
   exp: 경험 포스터(여행이면 캐리어, 배움이면 책 더미) · praise: 트로피 · goal: 깃발 가랜드 + 목표 소품 */
const ROOM_MOOD = {
  설렘: { wall: 0xfbefdc, trim: 0xf6b8c6, rug: 0xf7a9bd }, 바쁨: { wall: 0xeaf4f3, trim: 0x8fcfc0, rug: 0x9fd0bf }, 버팀: { wall: 0xf6e9da, trim: 0xdba77a, rug: 0xe2ad7c },
  성장: { wall: 0xf1f7e4, trim: 0xa9d47a, rug: 0xaad785 }, 쉼표: { wall: 0xf3eefa, trim: 0xc7b2ea, rug: 0xc6b1ec },
};
const GOAL_COLS = { "운동·건강": [0xff8a8a, 0xffd166, 0x7ed4a8], 여행: [0x6fb3ff, 0xffd166, 0xff9a72], "돈 모으기": [0xffd166, 0x7ed4a8, 0xffb3c7], "공부·자격증": [0x8fb8ff, 0xffd166, 0xb7a6ff], "이직·커리어": [0x6b7a99, 0xffd166, 0x9fd0bf] };
const EXP_ART = { 여행: ["✈️", "여행", "#cfe6ff"], "공연·전시": ["🎤", "공연 · 전시", "#ead9ff"], "운동·클래스": ["🏅", "운동 · 클래스", "#ffe0c7"], "맛집·카페": ["☕", "맛집 · 카페", "#ffe9c2"], "새로운 배움": ["📜", "새로운 배움", "#dff3d2"] };
function canvasPlane(w, h, px, draw) { // 벽에 거는 그림(캔버스로 그린 평면)
  const c = document.createElement("canvas"); c.width = px; c.height = Math.round(px * (h / w)); draw(c.getContext("2d"), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
}
const onLeftWall = (o, z, y) => { o.position.set(-ROOM.w / 2 + 0.05, y, z); o.rotation.y = Math.PI / 2; return o; };
const onRightWall = (o, z, y) => { o.position.set(ROOM.w / 2 - 0.05, y, z); o.rotation.y = -Math.PI / 2; return o; };
function framed(w, h, pic, wood = C.COLORS.WOOD) { const f = C.group(C.at(C.rbox(w + 0.16, h + 0.16, 0.08, 0.04, wood), 0, 0, 0), pic); pic.position.z = 0.05; return f; }
function decorRoom(g, R, wallL, wallR) {
  const has = new Set(Array.isArray(R.has) ? R.has : []), add = (...o) => o.forEach((x) => x && g.add(x)), addL = (o) => wallL.add(o), addR = (o) => wallR.add(o);
  // 📷 사진첩: 왼쪽 벽 안쪽 액자(사진은 내 폰에만 있어서 올해 풍경 그림으로)
  if (has.has("photo")) addL(onLeftWall(framed(1.3, 1.0, canvasPlane(1.3, 1.0, 260, (x, w, h) => {
    const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#9fd3ff"); sky.addColorStop(1, "#ffe1c4"); x.fillStyle = sky; x.fillRect(0, 0, w, h);
    x.fillStyle = "#ffd36b"; x.beginPath(); x.arc(w * 0.75, h * 0.3, h * 0.12, 0, 7); x.fill();
    x.fillStyle = "#8cc76a"; x.beginPath(); x.ellipse(w * 0.3, h * 1.05, w * 0.5, h * 0.45, 0, 0, 7); x.fill(); x.fillStyle = "#6fb35a"; x.beginPath(); x.ellipse(w * 0.85, h * 1.1, w * 0.45, h * 0.4, 0, 0, 7); x.fill();
    x.fillStyle = "#bde8ab"; x.beginPath(); x.ellipse(w * 0.42, h * 0.66, w * 0.06, h * 0.09, 0, 0, 7); x.fill(); // 사진 속 작은 그로롱
  })), -3.3, 2.55));
  // 🗓️ 캘린더: 왼쪽 벽 앞쪽 달력(기다린 날에 빨간 동그라미)
  if (has.has("calendar")) addL(onLeftWall(framed(0.9, 1.1, canvasPlane(0.9, 1.1, 180, (x, w, h) => {
    x.fillStyle = "#fffaf0"; x.fillRect(0, 0, w, h); x.fillStyle = "#e5484d"; x.fillRect(0, 0, w, h * 0.22);
    x.fillStyle = "#fff"; x.font = `800 ${h * 0.14}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("12", w / 2, h * 0.11);
    x.fillStyle = "#c9bfae"; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) x.fillRect(w * (0.07 + c * 0.128), h * (0.3 + r * 0.13), w * 0.08, h * 0.07);
    x.strokeStyle = "#e5484d"; x.lineWidth = w * 0.03; x.beginPath(); x.arc(w * (0.11 + 4 * 0.128), h * (0.335 + 3 * 0.13), w * 0.075, 0, 7); x.stroke();
  }), 0xfffaf0), 2.3, 2.4));
  // 🎵 음악: 뒤 벽 앞 턴테이블(판이 돌아요) + 떠오르는 음표
  if (has.has("music")) {
    const disc = C.group(C.puck(0.3, 0.03, 0x1c1c22, 0.01), C.at(C.puck(0.1, 0.035, 0xe5484d, 0.01), 0, 0.002, 0)); disc.position.set(-0.1, 0.84, 0);
    const tt = C.group(C.at(C.rbox(1.2, 0.72, 0.7, 0.08, C.COLORS.WOOD), 0, 0.36, 0), C.at(C.rbox(1.0, 0.1, 0.62, 0.04, 0x2a2a31), 0, 0.77, 0), disc, C.at(C.pill(0.025, 0.36, 0xd9d9de), 0.33, 0.86, 0.05));
    tt.children[3].rotation.z = 1.2; tt.userData.spin = disc; tt.position.set(-1.9, 0, -4.4); add(tt);
    const note = iconSprite("dance", 0.5); note.position.set(-1.6, 1.5, -4.3); note.userData.bob = { y: 1.5, a: 0.35, s: 1.6, p: 0, r: 0 }; add(note);
  }
  // 🗨️ 카톡: 왼쪽 벽 가까이 둥실 떠 있는 노란 말풍선
  if (has.has("kakao")) {
    const b = C.group(C.rbox(0.95, 0.62, 0.16, 0.2, 0xffe14d), C.at(C.sph(0.09, 0xffe14d), -0.3, -0.33, 0), ...[-0.22, 0, 0.22].map((x) => C.at(C.sph(0.055, 0x3c281c), x, 0.02, 0.09)));
    b.position.set(-5.2, 3.05, 1.0); b.rotation.y = Math.PI / 2; b.userData.bob = { y: 3.05, a: 0.18, s: 1.2, p: 1, r: 0.05 }; addL(b);
  }
  // 👟 건강 · 운동: 아령 + 운동화 한 켤레
  if (has.has("health")) {
    const kb = C.group(C.at(C.sph(0.26, 0x34343c, { rough: 0.5, metal: 0.3 }), 0, 0.26, 0), C.at(C.torus(0.15, 0.045, 0x34343c), 0, 0.55, 0)); kb.position.set(-1.3, 0, 3.0);
    const shoe = (x, rz) => { const s = C.group(C.at(C.rbox(0.52, 0.16, 0.22, 0.07, 0xff8a8a), 0, 0.1, 0), C.at(C.rbox(0.54, 0.05, 0.24, 0.02, 0xffffff), 0, 0.025, 0), C.at(C.rbox(0.22, 0.12, 0.2, 0.06, 0xff8a8a), -0.12, 0.2, 0)); s.position.set(x, 0, 3.4); s.rotation.y = rz; return s; };
    add(kb, shoe(-0.6, 0.3), shoe(-0.55, 0.1));
  }
  // 🤖 AI 대화: 통통 뛰는 작은 로봇 친구
  if (has.has("ai")) {
    const eye = (x) => { const m = C.sph(0.05, 0x6fe3ff); m.material = C.litMat(0x6fe3ff); return C.at(m, x, 0.66, 0.18); };
    const bot = C.group(C.at(C.rbox(0.46, 0.4, 0.36, 0.12, 0xdfe6ee, { rough: 0.5, metal: 0.2 }), 0, 0.24, 0), C.at(C.rbox(0.44, 0.34, 0.34, 0.12, 0xeef2f6, { rough: 0.5, metal: 0.2 }), 0, 0.64, 0),
      eye(-0.09), eye(0.09), C.at(C.pill(0.02, 0.16, 0x9aa4b2), 0, 0.92, 0), C.at(C.sph(0.05, 0xff6b6b), 0, 1.03, 0));
    bot.position.set(0.9, 0, 2.3); bot.rotation.y = -0.4; bot.userData.bob = { y: 0, a: 0.12, s: 3.2, p: 0, r: 0 }; add(bot);
  }
  // 바쁨: 뒤 벽 오른쪽 책상(노트북 · 김 나는 커피)
  if (R.mood === "바쁨") {
    const leg = (x, z) => C.at(C.pill(0.04, 0.62, C.COLORS.WOOD_D), x, 0.36, z);
    const scr = C.rbox(0.62, 0.42, 0.03, 0.03, 0x2a2a31); scr.position.set(0, 1.05, -0.18); scr.rotation.x = -0.25;
    const desk = C.group(C.at(C.rbox(1.6, 0.08, 0.8, 0.03, C.COLORS.WOOD), 0, 0.76, 0), leg(-0.7, -0.3), leg(0.7, -0.3), leg(-0.7, 0.3), leg(0.7, 0.3),
      C.at(C.rbox(0.64, 0.03, 0.42, 0.02, 0xd9d9de), 0, 0.82, 0.02), scr, C.at(C.rcyl(0.07, 0.06, 0.14, 0xffffff), 0.56, 0.87, 0.12), C.at(C.rbox(0.36, 0.06, 0.26, 0.02, 0xfff3a6), -0.5, 0.82, 0.1));
    desk.position.set(3.7, 0, -4.35); add(desk);
  }
  // 좋았던 경험: 오른쪽 벽 포스터 + 여행이면 캐리어, 배움이면 책 더미
  const ex = EXP_ART[R.exp];
  if (ex) {
    addR(onRightWall(framed(1.1, 1.4, canvasPlane(1.1, 1.4, 220, (x, w, h) => {
      x.fillStyle = ex[2]; x.fillRect(0, 0, w, h); x.font = `${h * 0.36}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(ex[0], w / 2, h * 0.42);
      x.fillStyle = "#3c281c"; x.font = `800 ${h * 0.09}px sans-serif`; x.fillText(ex[1], w / 2, h * 0.82);
    }), 0x8a5f48), -2.6, 2.75));
    if (R.exp === "여행") { const sc = C.group(C.at(C.rbox(0.62, 0.86, 0.34, 0.1, 0xff9a72), 0, 0.5, 0), C.at(C.torus(0.12, 0.03, 0xc96a46, Math.PI), 0, 0.93, 0), C.at(C.rbox(0.64, 0.06, 0.36, 0.02, 0xe57a52), 0, 0.6, 0), C.at(C.sph(0.05, 0x3c3c44), -0.2, 0.05, 0.12), C.at(C.sph(0.05, 0x3c3c44), 0.2, 0.05, 0.12)); sc.position.set(-5.0, 0, 3.3); sc.rotation.y = 0.5; add(sc); }
    if (R.exp === "새로운 배움") { const bk = C.group(...[0xff8a8a, 0x8fb8ff, 0xffd166].map((c, k) => { const b = C.at(C.rbox(0.62, 0.14, 0.44, 0.03, c), 0, 0.08 + k * 0.15, 0); b.rotation.y = k * 0.25 - 0.2; return b; })); bk.position.set(-5.0, 0, 3.3); add(bk); }
  }
  // 칭찬: 금빛 트로피
  if (R.praise) {
    const cup = C.group(C.at(C.rbox(0.5, 0.18, 0.5, 0.05, 0x5a3b26), 0, 0.09, 0), C.at(C.rcyl(0.05, 0.08, 0.3, 0xf3c64a, C.GOLD), 0, 0.33, 0), C.at(C.rcyl(0.26, 0.1, 0.36, 0xf3c64a, C.GOLD), 0, 0.66, 0),
      C.at(C.torus(0.11, 0.025, 0xf3c64a, Math.PI, C.GOLD), -0.26, 0.7, 0), C.at(C.torus(0.11, 0.025, 0xf3c64a, Math.PI, C.GOLD), 0.26, 0.7, 0));
    cup.children[3].rotation.z = Math.PI / 2; cup.children[4].rotation.z = -Math.PI / 2;
    const glow = C.halo(0xffe08a, 1.0); glow.position.y = 0.7; cup.add(glow);
    cup.position.set(2.9, 0, 3.1); add(cup);
  }
  // 2027 목표: 오른쪽 벽 위 깃발 가랜드 + 목표 소품
  if (R.goal) {
    const cols = GOAL_COLS[R.goal] || GOAL_COLS["이직·커리어"], tri = new THREE.Shape([new THREE.Vector2(-0.18, 0), new THREE.Vector2(0.18, 0), new THREE.Vector2(0, -0.36)]);
    const gar = C.group(C.at(C.pill(0.012, 8.6, 0x8a5f48), 0, 0, 0)); gar.children[0].rotation.x = Math.PI / 2;
    for (let k = 0; k < 12; k++) { const z = -4.0 + k * 0.72, f = new THREE.Mesh(new THREE.ShapeGeometry(tri), C.clay(cols[k % 3])); f.material = f.material.clone(); f.material.side = THREE.DoubleSide; f.position.set(0, -Math.sin((k / 11) * Math.PI) * 0.25, z); f.rotation.y = Math.PI / 2; gar.add(f); }
    gar.position.set(ROOM.w / 2 - 0.12, 3.75, 0); addR(gar);
    let it = null;
    if (R.goal === "운동·건강") it = C.group(C.at(C.pill(0.03, 0.7, 0x9aa4b2), 0, 0.14, 0), C.at(C.puck(0.14, 0.12, 0x34343c), 0, 0.14, -0.38), C.at(C.puck(0.14, 0.12, 0x34343c), 0, 0.14, 0.38)), it.children.forEach((c) => (c.rotation.x = Math.PI / 2));
    else if (R.goal === "여행") it = C.group(C.at(C.puck(0.2, 0.06, C.COLORS.WOOD_D), 0, 0.03, 0), C.at(C.pill(0.025, 0.3, C.COLORS.WOOD_D), 0, 0.25, 0), C.at(C.sph(0.3, 0x6fb3ff), 0, 0.72, 0), C.at(C.torus(0.34, 0.025, 0xf3c64a, Math.PI, C.GOLD), 0, 0.72, 0));
    else if (R.goal === "돈 모으기") { const pig = C.sph(0.32, 0xffb3c7); pig.scale.set(1.25, 1, 1); it = C.group(C.at(pig, 0, 0.36, 0), C.at(C.rcyl(0.1, 0.1, 0.12, 0xff9ab3), 0.42, 0.38, 0), C.at(C.sph(0.08, 0xffb3c7), -0.12, 0.66, 0.16), C.at(C.sph(0.08, 0xffb3c7), -0.12, 0.66, -0.16), ...[[-0.2, -0.15], [-0.2, 0.15], [0.2, -0.15], [0.2, 0.15]].map(([x, z]) => C.at(C.pill(0.06, 0.08, 0xffb3c7), x, 0.08, z)), C.at(C.rbox(0.2, 0.03, 0.04, 0.01, 0x8a5f48), -0.02, 0.68, 0)); it.children[1].rotation.z = Math.PI / 2; }
    else if (R.goal === "공부·자격증") it = C.group(C.at(C.rbox(0.6, 0.14, 0.42, 0.03, 0x8fb8ff), 0, 0.07, 0), C.at(C.rbox(0.56, 0.14, 0.4, 0.03, 0xb7a6ff), 0, 0.21, 0), C.at(C.rbox(0.5, 0.06, 0.5, 0.01, 0x2a2a31), 0, 0.33, 0), C.at(C.rcyl(0.14, 0.16, 0.12, 0x2a2a31), 0, 0.27, 0));
    else it = C.group(C.at(C.rbox(0.72, 0.5, 0.24, 0.07, 0x8a5f48), 0, 0.27, 0), C.at(C.torus(0.1, 0.03, 0x5a3b26, Math.PI), 0, 0.53, 0), C.at(C.rbox(0.74, 0.05, 0.26, 0.02, 0xf3c64a, C.GOLD), 0, 0.3, 0));
    it.position.set(3.7, 0, 1.4); it.rotation.y = -0.5; add(it);
  }
}
function buildInterior(hs, i, items, owner, pickables) {
  const col = MEMBER_COLORS[i % MEMBER_COLORS.length], accent = "#" + new THREE.Color(col).getHexString();
  const g = new THREE.Group();
  const tag = (o, kind) => { o.userData.kind = kind; o.userData.house = hs; pickables.push(o); return o; };
  const RM = hs.room || {}, MD = ROOM_MOOD[RM.mood] || null; // 집주인 데이터(문답 갈래 · 불러온 데이터 종류)로 꾸며요. 홈 내 방(stage.js)과 같은 규칙
  const wallC = MD ? MD.wall : lighten(col, 0.8), trim = MD ? MD.trim : lighten(col, 0.35);
  // 집 안 행동마다 걸어가 설 자리(방 가운데 기준) · ry = 그 자리에서 바라볼 쪽
  const spots = {
    sit: { x: -1.45, z: -0.6, ry: -Math.PI / 2, seat: { x: -2.35, z: -0.6 } },
    fire: { x: -3.2, z: 3.3, ry: 0 },
    greet: { x: 1.6, z: -2.2, ry: Math.PI },
    word: { x: 0, z: -3.2, ry: Math.PI },
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), mat(0xd2ab7f)); floor.rotation.x = -Math.PI / 2; floor.userData.floor = true; g.add(floor);
  { const n = 12, w = ROOM.w / n, m = new THREE.InstancedMesh(C.rboxGeo(w - 0.04, 0.1, ROOM.d - 0.04, 0.045), C.clay(0xc99a68), n), o = new THREE.Object3D(); // 둥근 나무 마루 널
    for (let k = 0; k < n; k++) { o.position.set(-ROOM.w / 2 + w * (k + 0.5), -0.045, 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, new THREE.Color(k % 3 ? 0xffffff : 0xeadbc8)); }
    m.receiveShadow = true; g.add(m); }
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.3, 40), mat(MD ? MD.rug : lighten(col, 0.3))); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, 0.6); rug.userData.floor = true; g.add(rug);
  // 벽(뒤 · 왼쪽 · 오른쪽 · 문 있는 앞): 카메라가 벽 바깥에 있으면 그 벽은 걷어 내서 방 안이 보여요(인형의 집처럼)
  const W = (test, ...parts) => { const w = group(...parts); g.add(w); walls.push({ g: w, test }); return w; };
  const walls = [];
  W((x, z) => z < -ROOM.d / 2, at(box(ROOM.w + 0.4, ROOM.h, 0.2, wallC), 0, ROOM.h / 2, -ROOM.d / 2 - 0.1));
  W((x) => x < -ROOM.w / 2, at(box(0.2, ROOM.h, ROOM.d, wallC), -ROOM.w / 2 - 0.1, ROOM.h / 2, 0));
  W((x) => x > ROOM.w / 2, at(box(0.2, ROOM.h, ROOM.d, wallC), ROOM.w / 2 + 0.1, ROOM.h / 2, 0));
  W((x, z) => z > ROOM.d / 2, at(box(5.2, ROOM.h, 0.2, wallC), -3.4, ROOM.h / 2, ROOM.d / 2 + 0.1), at(box(5.2, ROOM.h, 0.2, wallC), 3.4, ROOM.h / 2, ROOM.d / 2 + 0.1), at(box(1.6, 1.2, 0.2, wallC), 0, ROOM.h - 0.6, ROOM.d / 2 + 0.1));
  g.add(at(box(ROOM.w, 0.22, 0.06, trim), 0, 0.11, -ROOM.d / 2 + 0.03), at(box(0.06, 0.22, ROOM.d, trim), -ROOM.w / 2 + 0.03, 0.11, 0), at(box(0.06, 0.22, ROOM.d, trim), ROOM.w / 2 - 0.03, 0.11, 0));
  const exit = group(at(box(1.5, 2.8, 0.1, 0x7a4b2a), 0, 1.4, ROOM.d / 2 + 0.02), at(ball(0.07, 0xffd84d, 6), 0.5, 1.4, ROOM.d / 2 - 0.05));
  const mat2 = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), mat(0x8a5f48)); mat2.rotation.x = -Math.PI / 2; mat2.position.set(0, 0.012, ROOM.d / 2 - 0.5); tag(mat2, "exit"); g.add(mat2);
  const exitSign = textSprite("나가는 문", { size: 34, bg: "rgba(9,9,11,.72)", scale: 0.7 }); exitSign.position.set(0, 0.5, ROOM.d / 2 - 0.5); g.add(exitSign); // 문 앞 매트 위에 떠요
  tag(exit, "exit"); g.add(exit); walls.push({ g: exit, test: (x, z) => z > ROOM.d / 2 }); // 앞 벽과 같이 걷혀요
  // 뒤 벽 가운데: 올해 한 줄 큰 액자 + 올해의 단어 현수막
  const frame = group(at(box(3.9, 2.5, 0.08, 0x7a4b2a), 0, 2.2, -ROOM.d / 2 + 0.04),
    at(new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.25), boardMat(hs.empty ? "아직 비어 있어요" : hs.title ? `올해의 나 · ${hs.title}` : "올해 한 줄", hs.empty ? "Recap을 올리면 이 방이 꾸며져요" : hs.yearLine || "나의 2026", { accent })), 0, 2.2, -ROOM.d / 2 + 0.09));
  tag(frame, hs.empty ? "house" : "board"); g.add(frame);
  let banner = null;
  if (!hs.empty && hs.word) { banner = textSprite(`올해의 단어 “${hs.word}”`, { size: 40, bg: accent, color: "#09090b", scale: 0.9 }); banner.position.set(0, 3.7, -ROOM.d / 2 + 0.3); g.add(banner); }
  // 뒤 벽 왼쪽: 2026 변천사
  if (hs.months.length) {
    const m = group(at(box(2.7, 2.7, 0.06, 0xffffff), -4.1, 2.0, -ROOM.d / 2 + 0.04), at(new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.55), listMat("2026 변천사", hs.months.map((x) => [`${x.month}월`, x.text || "사진 한 장"]), { accent })), -4.1, 2.0, -ROOM.d / 2 + 0.08));
    tag(m, "months"); g.add(m); spots.months = { x: -4.1, z: -3.7, ry: Math.PI, obj: m };
  }
  // 뒤 벽 오른쪽: 방명록 게시판(쪽지가 늘면 다시 그려요)
  const cork = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.1), mat(0xffffff));
  const corkG = group(at(box(2.75, 2.3, 0.06, 0xb58a5a), 4.1, 2.0, -ROOM.d / 2 + 0.04), at(cork, 4.1, 2.0, -ROOM.d / 2 + 0.08));
  const paintCork = () => { if (cork.material.map) cork.material.map.dispose(); cork.material = listMat(`방명록 ${hs.notes.length ? hs.notes.length : ""}`.trim(), hs.notes.slice(0, 7).map((n) => [n.name, n.text]), { hgt: 420, bg: "#f6e7c8", accent: "#a5531a", empty: "아직 남긴 한마디가 없어요" }); };
  paintCork(); tag(corkG, "notes"); g.add(corkG);
  // 왼쪽 벽: Recap TV + 소파
  if (!hs.empty) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 300; const cg = c.getContext("2d");
    const grad = cg.createLinearGradient(0, 0, 512, 300); grad.addColorStop(0, "#18181b"); grad.addColorStop(1, accent); cg.fillStyle = grad; cg.fillRect(0, 0, 512, 300);
    cg.fillStyle = "#ffffff"; cg.beginPath(); cg.moveTo(226, 90); cg.lineTo(226, 170); cg.lineTo(290, 130); cg.closePath(); cg.fill();
    cg.font = `800 34px "Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", sans-serif`; cg.textAlign = "center"; cg.fillText(`${hs.name}의 2026 Recap`, 256, 224); cg.font = `600 24px "Pretendard Variable", Pretendard, -apple-system, sans-serif`; cg.fillStyle = "#e4e4e7"; cg.fillText("눌러서 보기", 256, 262);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const tv = group(at(box(0.1, 1.75, 2.9, 0x09090b), 0, 0, 0), at(new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.58), new THREE.MeshBasicMaterial({ map: tex })), 0.06, 0, 0));
    tv.children[1].rotation.y = Math.PI / 2; tv.position.set(-ROOM.w / 2 + 0.06, 2.0, -0.6); tag(tv, "watch"); g.add(tv);
    g.add(at(box(0.5, 0.5, 2.4, 0x3f3f46), -ROOM.w / 2 + 0.4, 0.25, -0.6)); // TV 장
  }
  const sofa = group(at(C.rbox(1.0, 0.45, 2.6, 0.16, soft(col, 0.45)), 0, 0.32, 0), at(C.rbox(0.34, 0.8, 2.6, 0.15, soft(col, 0.45)), 0.42, 0.75, 0), at(C.rbox(1.05, 0.62, 0.3, 0.14, soft(col, 0.2)), 0, 0.45, -1.3), at(C.rbox(1.05, 0.62, 0.3, 0.14, soft(col, 0.2)), 0, 0.45, 1.3), at(C.rbox(0.7, 0.2, 1.1, 0.09, soft(col, 0.7)), -0.05, 0.62, -0.6), at(C.rbox(0.7, 0.2, 1.1, 0.09, soft(col, 0.7)), -0.05, 0.62, 0.6)); // 둥근 소파 + 방석 둘
  sofa.position.set(-2.4, 0, -0.6); tag(sofa, "sofa"); g.add(sofa);
  // 오른쪽 벽: 소품 선반(밖에 있는 소품과 같은 것, 누르면 그 내용)
  const shelf = items.filter(([k]) => k !== "months");
  g.add(at(box(0.9, 0.12, Math.max(2, shelf.length * 1.3), 0x8a5f48), ROOM.w / 2 - 0.5, 0.06, 0));
  shelf.forEach(([kind, make], k) => {
    const o = make(); const z = (k - (shelf.length - 1) / 2) * 1.3;
    o.position.set(ROOM.w / 2 - 0.7, 0.12, z); o.rotation.y = -Math.PI / 2; tag(o, kind); g.add(o);
    spots[kind] = { x: ROOM.w / 2 - 1.9, z, ry: Math.PI / 2, obj: o };
  });
  // 구석 장식: 벽난로 · 화분 · 스탠드
  const fire = at(ball(0.32, 0xff8a3d, 10), 0, 0.45, 0.15); fire.material = new THREE.MeshBasicMaterial({ color: 0xffa94d });
  const fp = group(at(box(1.8, 1.5, 0.6, 0xb8b8c0), 0, 0.75, 0), at(box(1.0, 0.8, 0.3, 0x27272a), 0, 0.5, 0.18), fire, at(box(2.0, 0.12, 0.7, 0x8a5f48), 0, 1.56, 0));
  fp.position.set(-3.2, 0, ROOM.d / 2 - 0.45); fp.rotation.y = Math.PI; tag(fp, "fireplace"); g.add(fp);
  g.add(group(at(cyl(0.3, 0.24, 0.5, 0xc2410c, 10), 4.8, 0.25, 4.2), at(ball(0.55, 0x3f9b4b, 10), 4.8, 0.95, 4.2), at(ball(0.4, 0x4fb35c, 10), 4.6, 1.35, 4.0)));
  const shade = at(cone(0.4, 0.45, 0xfff1c2, 12), 0, 1.75, 0); shade.material = new THREE.MeshBasicMaterial({ color: 0xfff1c2 });
  const lamp = group(at(cyl(0.04, 0.04, 1.6, 0x27272a, 6), 0, 0.8, 0), shade); lamp.position.set(-4.9, 0, -3.6); g.add(lamp);
  decorRoom(g, RM, walls[1].g, walls[2].g); // 벽에 거는 건 그 벽과 같이 걷혀요
  // 집주인 캐릭터(집주인이 이 방에 없을 때만 서 있어요)
  const host = makeGrorong3d(owner ? owner.look : 0, owner ? owner.hat : 0);
  const hl = textSprite(`집주인 ${hs.name}`, { size: 36, bg: "rgba(255,255,255,.92)", color: "#09090b", scale: 0.8 }); hl.position.y = 2.15; host.add(hl);
  host.position.set(1.6, 0, -3.3); host.rotation.y = -0.35; tag(host, "host"); g.add(host);
  const crystal = spots.fortune && spots.fortune.obj.userData.glow;
  // fx: 집 안 행동이 남기는 방의 움직임(남은 초) · 주크박스 빠르게 · 불 크게 · 구슬 빛 · 집주인 손 · 현수막 들썩
  clayify(g); castShade(g);
  return { g, paintCork, host, fire, walls, spots, banner, crystal, fx: { music: 0, fire: 0, glow: 0, host: 0, word: 0, say: 0 }, hostSay: null };
}
function paintNotes(paperBox, n) {
  paperBox.clear();
  for (let k = 0; k < Math.min(n, 6); k++) paperBox.add(at(box(0.18, 0.22, 0.02, [0xfff3a6, 0xc9f0ff, 0xffd6e7, 0xd9ffb0][k % 4]), -0.15 + k * 0.06, 1.42, 0.05 - k * 0.03));
}

/* ---------- 마을 ---------- */
// 해 질 녘 떠 있는 점토 섬: 이끼 잔디 위에 벽돌 광장 · 펠트 트리 · 징검돌 길 · 둥근 나무 · 이끼 덤불 · 화분 · 나무 울타리
function buildTown(scene, houses, pickables) {
  const deco = new THREE.Group(); scene.add(deco);
  // 섬: 잔디 윗면(걷는 바닥) + 흙 옆면
  const ground = new THREE.Mesh(C.puckGeo(HALF + 5, 1.2, 0.45, 72), C.clay(0xa9c07f, { bump: 0 })); ground.position.y = -0.6; ground.userData.floor = true; ground.receiveShadow = true; scene.add(ground);
  const soil = new THREE.Mesh(C.puckGeo(HALF + 4.75, 2.2, 0.8, 72), C.clay(0x8a5d40, { bump: 0 })); soil.position.y = -1.7; scene.add(soil);
  // 잔디 무늬: 옅은 동그라미 얼룩
  for (let k = 0; k < 18; k++) { const a = k * 2.39, r = 6.5 + ((k * 37) % 11); const sp = new THREE.Mesh(new THREE.CircleGeometry(0.9 + (k % 3) * 0.5, 24), C.clay(k % 2 ? 0xb4c98a : 0x9db673, { bump: 0 })); sp.rotation.x = -Math.PI / 2; sp.position.set(Math.sin(a) * r, 0.004, Math.cos(a) * r); sp.userData.floor = true; sp.receiveShadow = true; deco.add(sp); }
  // 광장: 크림 벽돌 바닥 + 둥근 벽돌 테두리
  const plaza = new THREE.Mesh(C.puckGeo(4.75, 0.1, 0.04, 56), C.clay(0xead2ae, { bump: 0.6 })); plaza.position.y = 0.0; plaza.userData.floor = true; plaza.receiveShadow = true; scene.add(plaza);
  const tiles = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.32, 48), C.clay(0xd9bb92, { bump: 0 })); tiles.rotation.x = -Math.PI / 2; tiles.position.y = 0.052; deco.add(tiles);
  { const n = 56, geo = C.rboxGeo(0.56, 0.2, 0.34, 0.09), m1 = new THREE.InstancedMesh(geo, C.clay(CC.BRICK), n / 2), m2 = new THREE.InstancedMesh(geo, C.clay(CC.BRICK_D), n / 2), o = new THREE.Object3D();
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; o.position.set(Math.sin(a) * 4.95, 0.1, Math.cos(a) * 4.95); o.rotation.set(0, a + Math.PI / 2, 0); o.updateMatrix(); (k % 2 ? m2 : m1).setMatrixAt(k >> 1, o.matrix); }
    for (const m of [m1, m2]) { m.castShadow = m.receiveShadow = true; deco.add(m); } }
  // 가운데 펠트 트리: 테라코타 큰 화분 + 둥근 층 세 개 + 빛나는 별 · 전구
  const tree = group(at(new THREE.Mesh(C.potGeo(1.05, 0.9), C.clay(CC.TERRA)), 0, 0, 0), at(C.puck(0.95, 0.06, CC.SOIL, 0.02), 0, 0.84, 0),
    at(new THREE.Mesh(C.tierGeo(2.0, 1.9), C.clay(0x4f8d4a)), 0, 0.95, 0), at(new THREE.Mesh(C.tierGeo(1.6, 1.7), C.clay(0x5e9e55)), 0, 2.0, 0), at(new THREE.Mesh(C.tierGeo(1.15, 1.5), C.clay(0x6fae60)), 0, 2.95, 0));
  const star = at(new THREE.Mesh(starGeo(), C.litMat(0xffd36b)), 0, 4.55, 0); tree.add(star, at(C.halo(0xffc04d, 2.2), 0, 4.55, 0.1));
  const bulbs = [], BULB = [0xffd36b, 0xff8a65, 0xfff1c2, 0xff6f91];
  for (let k = 0; k < 30; k++) { const tier = k % 3, a = k * 1.37, y = [1.25, 2.3, 3.2][tier], r = [1.62, 1.28, 0.9][tier]; const b = at(new THREE.Mesh(C.rboxGeo(0.13, 0.13, 0.13, 0.064), C.litMat(BULB[k % 4])), Math.sin(a) * r, y + (k % 2) * 0.12, Math.cos(a) * r); tree.add(b); bulbs.push(b); }
  // 둥근 리본 줄(층마다 한 바퀴)
  [[1.08, 1.72], [2.12, 1.36], [3.04, 0.98]].forEach(([y, r]) => { const t = C.torus(r, 0.035, 0xd9493c); t.rotation.x = Math.PI / 2; t.position.y = y; tree.add(t); });
  const sign = textSprite("2026 RECAP 마을", { size: 40, bg: "rgba(255,226,160,.96)", color: "#3c281c", scale: 0.8 }); sign.position.set(0, 5.4, 0); tree.add(sign); // 트리 꼭대기 간판(트리와 같이 흐려져요)
  castShade(tree); ownMaterials(tree); scene.add(tree);
  // 광장 가로등: 나무 기둥 + 휜 팔 + 매달린 등
  const lamps = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8, x = Math.sin(a) * 5.55, z = Math.cos(a) * 5.55;
    const pd = C.pendant(0.25); pd.position.set(0.42, 2.12, 0);
    const l = group(at(C.puck(0.2, 0.14, CC.WOOD_D, 0.05), 0, 0.07, 0), at(C.pill(0.07, 2.25, CC.WOOD_D), 0, 1.2, 0), at(C.rbox(0.62, 0.08, 0.08, 0.035, CC.WOOD_D), 0.22, 2.4, 0), pd);
    l.position.set(x, 0, z); l.rotation.y = a + Math.PI / 2; castShade(l); deco.add(l); lamps.push(pd.userData.bulb);
  }
  // 집들: 광장을 둘러 광장을 바라봐요
  const n = Math.max(1, houses.length), R = n <= 4 ? 9 : n <= 8 ? 10 : 11.5;
  const stoneGeo = C.puckGeo(0.36, 0.08, 0.035, 18), stones = [];
  const placed = houses.map((hs, i) => {
    const a = Math.PI + (i / n) * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R;
    const b = buildHouse(hs, i, pickables);
    clayify(b.g); castShade(b.g); ownMaterials(b.g);
    b.g.position.set(x, 0, z); b.g.rotation.y = Math.atan2(-x, -z); scene.add(b.g);
    paintNotes(b.g.userData.paperBox, hs.notes.length);
    // 집 앞에서 광장까지 징검돌이 이어져요
    for (let d = 5.6; d < R - 1.4; d += 0.72) { const side = ((d * 10) | 0) % 2 ? 0.14 : -0.14, px = Math.sin(a) * d + Math.cos(a) * side, pz = Math.cos(a) * d - Math.sin(a) * side; stones.push([px, pz, d * 1.7]); }
    const fx = -Math.sin(a), fz = -Math.cos(a); // 집 앞 방향(광장 쪽)
    return { ...b, hs, x, z, front: { x: x + fx * 3.6, z: z + fz * 3.6 } };
  });
  { const m = new THREE.InstancedMesh(stoneGeo, C.clay(CC.STONE, { bump: 0.8 }), stones.length || 1), o = new THREE.Object3D();
    stones.forEach(([x, z, r], k) => { o.position.set(x, 0.035, z); o.rotation.set(0, r, 0); o.scale.set(1.15, 1, 0.85); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
    m.count = stones.length; m.receiveShadow = true; m.userData.floor = true; deco.add(m); }
  // 바깥 정원: 둥근 나무 · 이끼 덤불 · 화분 · 바위(집과 집 사이, 집 뒤)
  const gap = (ang) => houses.length < 2 ? 1 : Math.min(...placed.map((p) => { const d = Math.abs(Math.atan2(Math.sin(ang - Math.atan2(p.x, p.z)), Math.cos(ang - Math.atan2(p.x, p.z)))); return d; }));
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2 + 0.17, r = R + 3.6 + (k % 3) * 1.1, near = gap(a) < 0.32;
    let o;
    if (k % 4 === 0) o = C.roundTree(1.15 + (k % 3) * 0.2, k);
    else if (k % 4 === 1) o = C.bush(3 + (k % 3), 0.42, k);
    else if (k % 4 === 2) o = group(C.potPlant(k % 3, 1.5), at(C.rock(0.32), 0.7, 0, 0.3));
    else o = group(C.rock(0.55), at(C.bush(2, 0.3, k), 0.6, 0, -0.2));
    if (near && k % 4 === 0) o.scale.setScalar(0.8);
    o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.rotation.y = k * 1.1; castShade(o); deco.add(o);
  }
  // 잔디 풀잎 · 작은 꽃: 같은 모양을 한꺼번에 그려요(집 · 길 자리는 비워요)
  { let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const blade = C.rboxGeo(0.05, 0.2, 0.05, 0.024, 2), m1 = new THREE.InstancedMesh(blade, C.clay(0x88a85a), 420), m2 = new THREE.InstancedMesh(blade, C.clay(0x9dbd6c), 420);
    const fl = C.rboxGeo(0.1, 0.1, 0.1, 0.048, 2), fs = [0xfff1c2, 0xffa8b8, 0xffd36b].map((c) => new THREE.InstancedMesh(fl, C.clay(c), 40));
    const o = new THREE.Object3D(); let b1 = 0, b2 = 0; const fn = [0, 0, 0];
    for (let k = 0; k < 160; k++) {
      const a = rnd() * Math.PI * 2, r = 6.3 + rnd() * (HALF + 3 - 6.3); if (gap(a) < 0.24 && r < R + 2.6) continue;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      for (let j = 0; j < 3; j++) { o.position.set(x + (j - 1) * 0.06, 0.08, z + (j % 2) * 0.05); o.rotation.set((j - 1) * 0.35, rnd() * 3, (j - 1) * 0.3); o.scale.setScalar(0.8 + rnd() * 0.5); o.updateMatrix(); const m = j % 2 ? m2 : m1; m.setMatrixAt(j % 2 ? b2++ : b1++, o.matrix); }
      if (k % 3 === 0) { const c = k % 9 === 0 ? 0 : k % 9 === 3 ? 1 : 2; if (fn[c] < 40) { o.position.set(x + 0.18, 0.2, z - 0.1); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); fs[c].setMatrixAt(fn[c]++, o.matrix); } }
    }
    m1.count = b1; m2.count = b2; fs.forEach((m, c) => { m.count = fn[c]; deco.add(m); }); m1.castShadow = m2.castShadow = true; deco.add(m1, m2); }
  // 광장 둘레 이끼 화단 몇 군데(집 길과 안 겹치게)
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8 + 0.32; if (gap(a) < 0.25) continue; const b = C.bush(4, 0.32, k + 11); b.position.set(Math.sin(a) * 6.25, 0, Math.cos(a) * 6.25); castShade(b); deco.add(b); }
  // 섬 가장자리 나무 울타리
  { const n2 = 96, rr = HALF + 3.6, m = new THREE.InstancedMesh(C.rboxGeo(0.16, 0.7, 0.16, 0.07), C.clay(0xe3c9a3), n2), o = new THREE.Object3D();
    for (let k = 0; k < n2; k++) { const a = (k / n2) * Math.PI * 2; o.position.set(Math.sin(a) * rr, 0.35, Math.cos(a) * rr); o.rotation.set(0, a, 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); }
    m.castShadow = true; deco.add(m);
    for (const y of [0.32, 0.6]) { const t = C.torus(rr, 0.05, 0xe3c9a3); t.rotation.x = Math.PI / 2; t.position.y = y; deco.add(t); } }
  // 크리스마스 편지 우체통: 광장 한쪽. 누르면 방 친구들의 편지를 모두 봐요(마을은 Recap 공개 뒤에 열려서 친구 편지도 열려 있어요)
  const MB = { x: 2.7, z: -3.2 };
  const mailbox = group(at(C.puck(0.3, 0.12, CC.WOOD_D, 0.04), 0, 0.06, 0), at(C.pill(0.08, 0.6, 0x3a2e28), 0, 0.45, 0), at(C.rbox(0.66, 0.7, 0.52, 0.2, 0xd23a30), 0, 1.12, 0), at(C.rbox(0.72, 0.12, 0.58, 0.06, CC.CREAM), 0, 1.5, 0),
    at(C.rbox(0.36, 0.06, 0.04, 0.02, 0x3a2e28), 0, 1.24, 0.27), at(C.rbox(0.2, 0.14, 0.03, 0.02, 0xfffdf7), 0, 1.0, 0.27), at(C.sph(0.07, 0xf2b632, GOLD_L), 0, 1.6, 0));
  const mbSign = textSprite("크리스마스 편지", { size: 30, bg: "rgba(255,250,240,.96)", color: "#c8312b", scale: 0.5 }); mbSign.position.set(0, 2.05, 0); mailbox.add(mbSign);
  mailbox.position.set(MB.x, 0, MB.z); mailbox.rotation.y = Math.atan2(-MB.x, -MB.z) + Math.PI; mailbox.userData.kind = "mailbox"; pickables.push(mailbox);
  castShade(mailbox); ownMaterials(mailbox); scene.add(mailbox);
  const occluders = [{ g: tree, x: 0, z: 0, r: 2.0 }, ...placed.map((p) => ({ g: p.g, x: p.x, z: p.z, r: 2.2 }))];
  return { star, bulbs, lamps, placed, tree, sign, occluders, blocks: [[0, 0, 2.1], [MB.x, MB.z, 0.55], ...placed.map((p) => [p.x, p.z, 2.0])] };
}
// 별: 다섯 꼭지 별을 두툼하게 뽑고 모서리를 둥글게
let starG = null;
function starGeo() {
  if (starG) return starG;
  const s = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.17 : 0.38, a = (k / 10) * Math.PI * 2 + Math.PI / 2; k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  starG = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 }); starG.center();
  return starG;
}

function makeSnow(scene, n) {
  const pos = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { pos[k * 3] = (Math.random() - 0.5) * 40; pos[k * 3 + 1] = Math.random() * 14; pos[k * 3 + 2] = (Math.random() - 0.5) * 40; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff6ea, size: 0.08, transparent: true, opacity: 0.8 }));
  scene.add(pts); return pts;
}

/* ---------- 리액션(안녕 · 짠 · 춤 · 폭죽 · 하트): 머리 위에 3D 아이콘이 톡 튀어나와 리액션마다 다르게 움직여요 ---------- */
const actTex = new Map();
function iconSprite(k, size, own = false) {
  if (!actTex.has(k)) { const t = new THREE.TextureLoader().load(`/recap/img/town-acts/${k}.png`); t.colorSpace = THREE.SRGBColorSpace; actTex.set(k, t); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: actTex.get(k), transparent: true, depthWrite: false }));
  s.scale.setScalar(size); s.renderOrder = 5; if (own) s.userData.own = true; return s;
}
const REACT_GLOW = { wave: 0xd9f2a6, cheers: 0xffe08a, dance: 0xb4e08a, pop: 0xffc9a0, heart: 0xa8e08a };
function reactEmote(act) {
  const g = new THREE.Group(); g.position.y = 3.05; // 이름표(2.2) 위
  const glow = C.halo(REACT_GLOW[act] || 0xffffff, 1.5); glow.material = glow.material.clone(); glow.material.opacity = 0.75;
  const ring = C.halo(0xffffff, 0.2); ring.material = ring.material.clone(); // 튀어나올 때 퍼지는 빛 고리
  const icon2 = iconSprite(act, 0.95);
  g.add(glow, ring, icon2); g.userData.react = { act, glow, ring, icon: icon2 };
  g.scale.setScalar(0.01); return g;
}
const backOut = (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function animReact(g, e, reduce) {
  const { act, glow, ring, icon: ic } = g.userData.react, END = 2.6;
  const inK = Math.min(1, e / 0.38), outK = Math.max(0, Math.min(1, (END - e) / 0.35));
  g.scale.setScalar(reduce ? 1 : Math.max(0.01, backOut(inK)) * (0.6 + outK * 0.4));
  ic.material.opacity = outK; glow.material.opacity = 0.75 * outK * (0.8 + Math.sin(e * 5) * 0.2);
  ring.scale.setScalar(0.2 + Math.min(1, e / 0.5) * 2.4); ring.material.opacity = Math.max(0, 1 - e / 0.5) * 0.9;
  if (reduce) return;
  let y = Math.sin(e * 2.4) * 0.05, rot = 0, sc = 1;
  if (act === "wave") rot = Math.sin(e * 13) * 0.38 * Math.min(1, e * 3);                          // 손을 좌우로 흔들어요
  else if (act === "cheers") { rot = e < 0.9 ? Math.sin(e * 26) * 0.16 : 0; sc = 1 + Math.max(0, Math.sin(e * 26)) * 0.06 * (e < 0.9); } // 쨍! 부딪히며 떨려요
  else if (act === "dance") { y += Math.abs(Math.sin(e * 7)) * 0.2; rot = Math.sin(e * 7) * 0.25; }   // 박자 맞춰 통통
  else if (act === "pop") { rot = -0.25 + (e < 0.5 ? Math.sin(e * 30) * 0.1 : 0); sc = e < 0.35 ? 1 + Math.sin((e / 0.35) * Math.PI) * 0.25 : 1; } // 펑! 크게 부풀었다가
  else if (act === "heart") sc = 1 + Math.pow(Math.max(0, Math.sin(e * 8)), 3) * 0.22;              // 두근두근
  ic.material.rotation = rot; ic.position.y = y; ic.scale.setScalar(0.95 * sc);
}

/**
 * roomId = 방, onWatch(memberId) = 그 친구 Recap 열기(스토리), onExit = 닫힌 뒤
 */
export async function openTown(roomId, { onWatch, onExit, onLetters } = {}) {
  let data;
  try { data = await api({ id: roomId, town: 1 }, { roomId }); } catch (e) { toast(e.message); return null; }
  const { members, me, houses } = data;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 화면 틀 ---------- */
  const canvas = h("canvas", { class: "pt-canvas", "aria-label": `${data.room.name} Recap 마을. 방향키나 조이스틱으로 움직이고, 친구 집 앞 소품을 누르면 그 친구의 2026이 보여요.`, tabindex: "0" });
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" }); }
  catch { toast("이 브라우저에서는 3D 마을을 열 수 없어요. 다른 브라우저로 열어 주세요."); return null; }
  let lite = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // 해 질 녘 하늘: 위는 저녁 푸른빛, 아래(지평선)는 노을 살구빛. 멀리 있는 섬 가장자리는 노을빛 안개에 묻혀요
  const sky = document.createElement("canvas"); sky.width = 2; sky.height = 256;
  { const g2 = sky.getContext("2d"), gr = g2.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#34507a"); gr.addColorStop(0.5, "#8c87ad"); gr.addColorStop(0.82, "#e9a98a"); gr.addColorStop(1, "#f4c48f"); g2.fillStyle = gr; g2.fillRect(0, 0, 2, 256); }
  const skyTex = new THREE.CanvasTexture(sky); skyTex.colorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = skyTex; scene.fog = new THREE.Fog(0xd9a88f, 30, 62);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 90);
  scene.add(new THREE.HemisphereLight(0xffe6cf, 0x6b4f3c, 0.95));
  // 낮게 비추는 노을 햇빛: 부드러운 그림자를 드리워요(가벼운 모드에서는 그림자를 꺼요)
  const sun = new THREE.DirectionalLight(0xffc68c, 2.5); sun.position.set(13, 11, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 50 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  scene.add(sun);
  const pickables = [];
  const town = buildTown(scene, houses, pickables);
  const snow = reduce ? null : makeSnow(scene, 360);

  const who = h("span", { class: "pt-who" }, "지금은 나 혼자 있어요");
  const joy = h("div", { class: "pt-joy", "aria-hidden": "true" }, h("i", {}));
  // 리액션 줄: 친구 가까이(2.8 안)에 가면 그 친구에게 보내는 리액션 5종이 올라와요
  const rxHead = h("p", { class: "tw-rx-head" });
  // 혼자일 때도 리액션 4개(안녕 · 춤 · 폭죽 · 하트)는 늘 떠 있어요. 친구 · 집주인 곁에서는 5개(짠 포함)가 그 사람에게 가요
  const SOLO_ACTS = ["wave", "dance", "pop", "heart"];
  const actBar = h("div", { class: "pt-acts tw-acts", role: "group", "aria-label": "리액션", hidden: true }, rxHead, ACTS.map(([k, label]) => h("button", { type: "button", "data-act": k, onclick: () => doAct(k) }, h("img", { class: "tw-act-ico", src: `/recap/img/town-acts/${k}.png`, alt: "", "aria-hidden": "true" }), label)));
  const near = h("div", { class: "tw-near", hidden: true, role: "status" });
  const inBar = h("div", { class: "pt-acts tw-acts tw-in-acts", role: "group", "aria-label": "집 안 행동", hidden: true });
  const say = h("div", { class: "tw-say", role: "status", hidden: true });
  const top = h("div", { class: "pt-top" },
    h("button", { class: "icon-btn pt-btn", "aria-label": "방으로 돌아가기", onclick: () => close() }, icon.back(22)),
    h("div", { class: "pt-title" }, h("b", {}, `${data.room.name} · Recap 마을`), who),
    h("div", { class: "pt-tools" },
      h("button", { class: "pt-tool", type: "button", onclick: () => findHouse() }, icon.home ? icon.home(18) : icon.spark(18), "집 찾기"),
      h("button", { class: "pt-tool", type: "button", onclick: () => snap() }, icon.photo(18), "사진")));
  const hint = h("p", { class: "pt-hint" }, "바닥을 누르거나 조이스틱으로 걸어요 · 끌어서 둘러보기 · 친구 집 앞 소품을 눌러 보세요");
  const stage = h("div", { class: "pt-stage tw-stage", role: "dialog", "aria-modal": "true", "aria-label": "Recap 마을" }, canvas, top, hint, say, near, joy, actBar, inBar);
  document.body.append(stage);
  document.body.classList.add("lock");
  setTimeout(() => hint.classList.add("gone"), 7000);

  /* ---------- 사람들 ---------- */
  const avatars = new Map();
  function addAvatar(m, x, z) {
    const g = makeGrorong3d(m.look, m.hat);
    const label = textSprite(m.name, { size: 40, bg: m.id === me.id ? "rgba(187,244,81,.95)" : "rgba(9,9,11,.7)", color: m.id === me.id ? "#09090b" : "#ffffff" });
    label.position.y = 2.2; g.add(label);
    g.position.set(x, 0, z); scene.add(g);
    const a = { id: m.id, g, look: m.look, hat: m.hat, name: m.name, tx: x, tz: z, try: 0, actAt: 0, act: "", actT: 9, walking: false, emote: null, space: "" };
    avatars.set(m.id, a); return a;
  }
  function removeAvatar(id) { const a = avatars.get(id); if (a) { scene.remove(a.g); avatars.delete(id); } }
  // 처음엔 내 집 앞(없으면 광장 앞)에서 시작해요
  const myHouse = town.placed.find((p) => p.hs.id === me.id);
  const start = myHouse ? myHouse.front : { x: 0, z: 6 };
  const mine = addAvatar(me, start.x, start.z);
  // 카메라: 광장 쪽에서 내 집을 보되, 가운데 트리에 가리지 않게 옆으로 비껴 서요
  let yaw = Math.atan2(start.x, start.z) + Math.PI + 0.9;
  const keys = new Set(); let joyV = { x: 0, z: 0 }, goal = null, dist = 10;

  /* ---------- 집 안 ---------- */
  let inside = null; // { p: 마을의 그 집, o: 방 가운데 자리, room }
  const interiors = new Map();
  const originOf = (id) => { const k = town.placed.findIndex((x) => x.hs.id === id); return k < 0 ? null : { x: IN_BASE + k * IN_GAP, z: 0 }; };
  const space = () => (inside ? inside.p.hs.id : "");
  function roomOf(p) {
    let r = interiors.get(p.hs.id);
    if (!r) {
      const k = town.placed.indexOf(p), o = originOf(p.hs.id);
      r = buildInterior(p.hs, k, p.items, members.find((m) => m.id === p.hs.id), pickables);
      r.g.position.set(o.x, 0, o.z); r.g.visible = false; scene.add(r.g); interiors.set(p.hs.id, r);
    }
    return r;
  }
  const blink = () => { stage.classList.remove("tw-blink"); void stage.offsetWidth; stage.classList.add("tw-blink"); };
  function enterHouse(p) {
    if (!p || inside) return;
    const room = roomOf(p), o = originOf(p.hs.id);
    blink();
    interiors.forEach((r) => { r.g.visible = r === room; });
    inside = { p, o, room };
    mine.g.position.set(o.x, 0, o.z + 2.4); mine.g.rotation.y = Math.PI; goal = null; keys.clear();
    yaw = 0; dist = 9; first = true; nearId = "";
    buddy = null; paintInBar(p); actBar.hidden = true; inBar.hidden = false; stage.classList.add("in-on"); stage.classList.remove("rx-on");
    track("town_house_in"); toast(`${p.hs.name}${isMe(p.hs) ? "(나)" : ""}의 집에 들어왔어요 · 초록 버튼은 이 집에서만 할 수 있어요`);
    sync(true);
  }
  function exitHouse() {
    if (!inside) return;
    stopSong();
    const p = inside.p;
    blink();
    inside.room.g.visible = false; inside = null; pending = null;
    clearHeld(mine); if (ROOM_ACTS.includes(mine.act)) mine.act = "";
    inBar.hidden = true; buddy = null; actBar.hidden = true; stage.classList.remove("rx-on", "in-on"); say.hidden = true;
    const fx = p.front.x - p.x, fz = p.front.z - p.z, L = Math.hypot(fx, fz) || 1;
    mine.g.position.set(p.front.x, 0, p.front.z); mine.g.rotation.y = Math.atan2(fx, fz); goal = null; keys.clear();
    yaw = Math.atan2(fx / L, fz / L); dist = 10; first = true; nearId = "";
    sync(true);
  }

  /* ---------- 행동 ---------- */
  const bits = [];
  function play(a, act, target = null) {
    if (ROOM_ACTS.includes(act)) return roomPlay(a, act);
    if (target && target !== a) { if (reduce) { setTimeout(() => landed({ from: a, to: target, act }), 300); } else launch(a, target, act); }
    clearHeld(a);
    a.act = act; a.actT = 0;
    if (a.emote) a.g.remove(a.emote);
    a.emote = reactEmote(act); a.g.add(a.emote);
    if (lite || reduce) return;
    // 아이콘 둘레로 튀는 작은 조각들(리액션마다 다르게)
    const p = a.g.position, Y = 3.05;
    const spr = (k, size, x, y, z) => { const m = iconSprite(k, size, true); m.position.set(x, y, z); scene.add(m); return m; };
    const add = (m, o) => bits.push({ m, life: 1.6, fade: 0.5, float: true, vx: 0, vy: 0, vz: 0, ...o });
    if (act === "heart") for (let k = 0; k < 7; k++) { const ang = (k / 7) * Math.PI * 2; add(spr("heart", 0.26 + Math.random() * 0.14, p.x + Math.cos(ang) * 0.35, Y - 0.2, p.z + Math.sin(ang) * 0.35), { vx: Math.cos(ang) * 0.35, vy: 0.9 + Math.random() * 0.6, vz: Math.sin(ang) * 0.35, sway: 2 + k, life: 1.6 + Math.random() * 0.5, delay: k * 0.07 }); }
    if (act === "dance") for (let k = 0; k < 6; k++) { const ang = Math.random() * Math.PI * 2; add(spr("dance", 0.24 + Math.random() * 0.12, p.x + Math.cos(ang) * 0.5, 1.4 + Math.random() * 0.6, p.z + Math.sin(ang) * 0.5), { vy: 0.7 + Math.random() * 0.4, sway: 3 + k, spinR: (Math.random() - 0.5) * 3, life: 1.8 + Math.random() * 0.4, delay: k * 0.18 }); }
    if (act === "cheers" || act === "wave") for (let k = 0; k < (act === "cheers" ? 10 : 5); k++) { const ang = (k / 10) * Math.PI * 2 + Math.random(), sp = act === "cheers" ? 1.6 : 0.9; const m = C.halo(act === "cheers" ? 0xffe08a : 0xd9f2a6, 0.32); m.material = m.material.clone(); m.position.set(p.x, Y + 0.1, p.z); scene.add(m); add(m, { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp * 0.8 + 0.4, vz: Math.sin(ang * 1.7) * sp * 0.6, life: 0.9, fade: 0.6, drag: 3, delay: act === "cheers" ? 0.22 : 0.1 }); }
    if (act === "pop") {
      const CONF = [0x8cc63f, 0xf4e6cf, 0xffd36b, 0xff8fa3, 0x6fa8dc, 0xb4e08a];
      for (let k = 0; k < 30; k++) { const m = C.rbox(0.13, 0.13, 0.04, 0.03, CONF[k % CONF.length]); m.position.set(p.x + 0.25, Y - 0.1, p.z); scene.add(m); const ang = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * 2.4; bits.push({ m, vx: Math.cos(ang) * sp, vy: 3.2 + Math.random() * 2.6, vz: Math.sin(ang) * sp, life: 1.9, float: false, delay: 0.15 }); }
    }
  }
  function doAct(k) {
    pending = null; if (mine.act === "sit") mine.act = "";
    const b = buddy && (buddy.host || avatars.has(buddy.id)) ? buddy : null;
    if (b) mine.g.rotation.y = Math.atan2(b.g.position.x - mine.g.position.x, b.g.position.z - mine.g.position.z); // 친구 쪽을 보고
    mine.to = b && !b.host ? b.id : ""; mine.actAt = Date.now(); play(mine, k, b); track(b ? (b.host ? "town_react_host" : "town_react") : "town_action"); sync();
    if (b && b.host) { clearTimeout(hostTimer); hostTimer = setTimeout(() => { if (buddy === b) hostRxOff(); }, 4000); } // 몇 번 더 보낼 수 있게, 4초 쉬면 집 안 행동 줄로 돌아가요
  }
  /* ---------- 서로 리액션: 가까운 친구 찾기 · 아이콘이 날아가 친구 머리 위에서 터져요 ---------- */
  let buddy = null;
  function paintActBar() { // buddy 가 있으면 그 사람에게(5개), 없으면 혼자 하는 리액션(4개)
    const solo = !buddy;
    actBar.classList.toggle("solo", solo);
    for (const b of actBar.querySelectorAll("button[data-act]")) b.hidden = solo && !SOLO_ACTS.includes(b.dataset.act);
    rxHead.hidden = solo;
    if (buddy) rxHead.replaceChildren(h("b", {}, buddy.host ? `집주인 ${buddy.name}` : buddy.name), "에게 리액션 보내기",
      buddy.host ? h("button", { type: "button", class: "tw-rx-x", "aria-label": "리액션 닫기", onclick: () => hostRxOff() }, icon.close(14)) : null);
    actBar.setAttribute("aria-label", buddy ? `${buddy.name}에게 리액션` : "리액션");
  }
  // 집 안에서 집주인 그로롱을 누르면: 집 안 행동 줄 대신 집주인에게 보내는 리액션 줄이 올라와요(보내거나 ✕ 를 누르면 돌아가요)
  function hostRx(hs) {
    if (!inside || !inside.room.host.visible) return false;
    const host = inside.room.host, pos = new THREE.Vector3();
    host.getWorldPosition(pos);
    buddy = { id: `host:${hs.id}`, name: hs.name, host: true, g: { position: pos }, room: inside.room };
    paintActBar(); actBar.hidden = false; inBar.hidden = true; stage.classList.add("rx-on");
    inside.room.fx.host = 1.2; // 눌리면 두 팔을 번쩍
    track("town_host_tap");
    return true;
  }
  let hostTimer = 0;
  function hostRxOff() {
    clearTimeout(hostTimer);
    if (!buddy || !buddy.host) return;
    buddy = null; actBar.hidden = true; stage.classList.remove("rx-on");
    if (inside) inBar.hidden = false;
  }
  const HOST_RX = { wave: "안녕! 와 줘서 고마워", cheers: "짠! 올해도 수고했어", dance: "나도 같이 출래!", pop: "와아, 축하 고마워!", heart: "나도 하트 뿅!" };
  function updateBuddy() {
    if (inside) return; // 집 안: 집주인 리액션 줄은 hostRx 가 열고 닫아요
    let best = null, bd = Infinity;
    for (const a of avatars.values()) {
      if (a === mine || (a.space || "") !== "") continue;
      const d = Math.hypot(a.g.position.x - mine.g.position.x, a.g.position.z - mine.g.position.z);
      if (d < (a === buddy ? 3.4 : 2.8) && d < bd) { bd = d; best = a; } // 한 번 잡은 친구는 조금 멀어져도 유지(줄이 깜빡이지 않게)
    }
    if (best === buddy && !actBar.hidden) return;
    buddy = best;
    paintActBar(); actBar.hidden = false; stage.classList.add("rx-on");
  }
  const flyers = [];
  function launch(from, to, act) { // from 머리 위에서 to 머리 위로 포물선을 그리며 날아가요
    const m = iconSprite(act, 0.55, true); m.renderOrder = 6; scene.add(m);
    flyers.push({ m, from, to, act, t: 0, T: 0.8 });
  }
  function landed(f) {
    const p = f.to.g.position;
    if (!lite && !reduce) {
      const ring = C.halo(REACT_GLOW[f.act] || 0xffffff, 0.3); ring.material = ring.material.clone(); ring.position.set(p.x, 3.0, p.z); scene.add(ring);
      bits.push({ m: ring, life: 0.5, fade: 0.5, float: true, vx: 0, vy: 0, vz: 0, grow: 5 });
      for (let k = 0; k < 6; k++) { const ang = (k / 6) * Math.PI * 2, m = iconSprite(f.act, 0.22, true); m.position.set(p.x, 3.0, p.z); scene.add(m); bits.push({ m, life: 0.9, fade: 0.5, float: true, vx: Math.cos(ang) * 1.3, vy: 0.5 + Math.sin(ang) * 0.9, vz: Math.sin(ang) * 1.3, drag: 2.5 }); }
    }
    f.to.hopT = 0; // 받은 친구가 폴짝
    if (f.to.host && inside && inside.room === f.to.room) { inside.room.fx.host = 2.6; hostSays(inside.room, HOST_RX[f.act] || "고마워!"); } // 집주인은 두 팔 번쩍 + 한마디
    if (f.to === mine) rxToast(f.from.name, f.act);
  }
  const RX_WORD = { wave: "인사를", cheers: "건배를", dance: "춤을", pop: "축하 폭죽을", heart: "하트를" };
  function rxToast(name, act) { // 내가 받았을 때: 위쪽에 짧은 카드(아이콘 + 누가 무엇을 보냈는지)
    const el = h("div", { class: "tw-rx-toast", role: "status" }, h("img", { src: `/recap/img/town-acts/${act}.png`, alt: "" }), h("span", {}, h("b", {}, name), `님이 ${RX_WORD[act] || "리액션을"} 보냈어요`));
    stage.append(el); setTimeout(() => el.remove(), 2600);
  }
  /* ---------- 집 안 행동: 이 집 소품으로 만든 것 + 어느 방에나 있는 것 ---------- */
  let pending = null, sayTimer = 0;
  function paintInBar(p) {
    const { own, common } = roomActs(p.hs, isMe(p.hs));
    const IMG = ["music", "trophy", "flag", "fact", "word"]; // 3D 아이콘 그림이 있는 행동(나머지는 글자 아이콘)
    const btn = (k, cls) => h("button", { type: "button", class: cls, onclick: () => doInAct(k) },
      IMG.includes(k) ? h("img", { class: "tw-act-ico", src: `/recap/img/town-acts/${k}.png`, alt: "", "aria-hidden": "true" }) : h("span", { class: "tw-act-ico", "aria-hidden": "true" }, h("b", {}, ACT_INFO[k].ico)), ACT_INFO[k].label);
    inBar.replaceChildren(...own.map((k) => btn(k, "own")), ...common.map((k) => btn(k, "")),
      h("button", { type: "button", onclick: () => doAct("wave") }, h("img", { class: "tw-act-ico", src: "/recap/img/town-acts/wave.png", alt: "", "aria-hidden": "true" }), "안녕"),
      h("button", { type: "button", onclick: () => doAct("heart") }, h("img", { class: "tw-act-ico", src: "/recap/img/town-acts/heart.png", alt: "", "aria-hidden": "true" }), "하트"));
    inBar.scrollLeft = 0;
  }
  const spotOf = (act) => { if (!inside) return null; const S = inside.room.spots, k = Object.keys(ITEM_ACT).find((x) => ITEM_ACT[x] === act); return S[k || act] || null; };
  const worldOf = (sp) => ({ x: inside.o.x + sp.x, z: inside.o.z + sp.z });
  // 주크박스: 「음악 틀기」를 누르면 그 집 주인의 Recap 영상에 깐 곡(전체)을 받아 틀어요. 누른 사람에게만 들려요
  //   · 다시 누르거나 집을 나가면 꺼져요. 트는 동안 마을 배경 음악은 쉬어요
  //   · 아이폰은 터치 직후가 아니면 소리를 막아서, 누른 순간 빈 소리로 먼저 열어 두고(unlock) 곡을 받으면 같은 플레이어로 틀어요
  let jukebox = null; // { id, audio, url, release, alive }
  const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
  function stopSong() {
    const j = jukebox; if (!j) return;
    jukebox = null; j.alive = false;
    if (j.audio) { j.audio.pause(); j.audio.removeAttribute("src"); j.audio.load(); }
    if (j.url) URL.revokeObjectURL(j.url);
    if (j.release) j.release();
  }
  function unlockSong(hs) { // 터치한 그 순간에 불러요
    if (jukebox && jukebox.id === hs.id) { stopSong(); toast("노래를 껐어요"); track("town_song_stop"); return false; }
    stopSong();
    const audio = new Audio(SILENT);
    audio.play().catch(() => {});
    jukebox = { id: hs.id, audio, alive: true };
    return true;
  }
  async function playSong(hs) {
    const j = jukebox; if (!j || j.id !== hs.id || j.url) return;
    const name = `${hs.name}님의 노래`;
    toast(`${name}를 불러오는 중이에요…`);
    try {
      const blob = await fetchRecap(roomId, hs.id, () => {}, () => j.alive && !closed, "bgm");
      if (!j.alive) return;
      if (blob.size < 10000) throw new Error("곡 파일이 없어요");
      j.url = URL.createObjectURL(blob);
      j.release = bgmHold();
      j.audio.src = j.url; j.audio.volume = 0.8;
      j.audio.onended = () => { if (jukebox === j) stopSong(); };
      await j.audio.play();
      if (jukebox !== j) return;
      r_musicFx();
      toast(`♪ ${hs.song || name}`); track("town_song_play");
    } catch (e) {
      if (jukebox !== j) return;
      stopSong();
      track("town_song_fail");
      toast(e && e.name === "NotAllowedError" ? "소리를 틀지 못했어요. 「음악 틀기」를 한 번 더 눌러 주세요" : "이 집 노래는 아직 들을 수 없어요. 영상에 곡이 깔린 Recap만 틀 수 있어요", 3200);
    }
  }
  function r_musicFx() { if (inside) inside.room.fx.music = Math.max(inside.room.fx.music, 4.5); }
  function doInAct(act) {
    if (!inside) return;
    if (act === "music" && inside.p.hs.song && !unlockSong(inside.p.hs)) return;
    const sp = spotOf(act), p = mine.g.position;
    if (act === "greet" && !inside.room.host.visible) return toast("집주인이 지금 이 방에 있어요. 직접 인사해 보세요!");
    if (sp) { const w = worldOf(sp); if (Math.hypot(w.x - p.x, w.z - p.z) > 0.6) { goal = w; pending = act; keys.clear(); return; } }
    perform(act);
  }
  function perform(act) {
    const sp = spotOf(act);
    if (sp) { mine.g.rotation.y = sp.ry; if (sp.seat) { const w = worldOf(sp.seat); mine.g.position.set(w.x, 0, w.z); } }
    mine.actAt = Date.now(); play(mine, act); track("town_room_act"); sync(true);
    if (act === "music" && inside && jukebox && jukebox.id === inside.p.hs.id) playSong(inside.p.hs);
  }
  function clearHeld(a) { if (a.held) { a.g.remove(a.held); a.held = null; } }
  function bubbleOn(g, text, y = 2.85) { const b = textSprite(text, { size: 46, bg: "rgba(255,255,255,.96)", color: "#09090b", scale: 1.0 }); b.position.y = y; g.add(b); return b; }
  function floatBits(x, y, z, n, make, sp = 0.6, life = 2.6) {
    if (lite || reduce) return;
    for (let k = 0; k < n; k++) { const m = make(k); m.position.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4); const ang = Math.random() * Math.PI * 2; bits.push({ m, vx: Math.cos(ang) * sp * Math.random(), vy: 0.6 + Math.random() * 0.8, vz: Math.sin(ang) * sp * Math.random(), life: life * (0.7 + Math.random() * 0.5), float: true }); scene.add(m); }
  }
  function roomPlay(a, act) {
    clearHeld(a);
    a.act = act; a.actT = 0;
    const here = a === mine || (a.space || "") === space();
    if (!inside || !here) return;
    const hs = inside.p.hs, r = inside.room, L = actLine(act, hs, a.actAt), gp = a.g.position;
    if (a.emote) a.g.remove(a.emote);
    a.emote = bubbleOn(a.g, L.bubble);
    const objPos = (kind) => { const sp = r.spots[kind]; if (!sp || !sp.obj) return null; const v = new THREE.Vector3(); sp.obj.getWorldPosition(v); return v; };
    const makerOf = (kind) => { const it = inside.p.items.find(([k]) => k === kind); return it ? it[1] : null; };
    switch (act) {
      case "music": { r.fx.music = 4.5; const v = objPos("music"); if (v) floatBits(v.x, 1.3, v.z, 9, (k) => textSprite(k % 2 ? "♪" : "♫", { size: 40, bg: "rgba(255,255,255,0)", color: "#" + new THREE.Color(MEMBER_COLORS[k % MEMBER_COLORS.length]).getHexString(), scale: 0.6 }), 0.5, 3); break; }
      case "trophy": { const mk = makerOf("praise"); if (mk) { a.held = mk(); a.held.scale.setScalar(0.45); a.held.position.set(0, 1.95, 0.1); a.g.add(a.held); } floatBits(gp.x, 2.4, gp.z, 26, (k) => box(0.08, 0.08, 0.02, MEMBER_COLORS[k % MEMBER_COLORS.length]), 1.6, 1.8); break; }
      case "suitcase": { const v = objPos("exp"); if (v) floatBits(v.x, 1.0, v.z, 1, () => textSprite(`${cut(hs.exp.category, 8)} 엽서`, { size: 40, bg: "rgba(255,250,235,.96)", color: "#7a4b2a", scale: 0.8 }), 0.05, 3.2); break; }
      case "flag": { const mk = makerOf("goal"); if (mk) { a.held = mk(); a.held.scale.setScalar(0.55); a.held.position.set(0.42, 0.3, 0.12); a.g.add(a.held); } break; }
      case "fortune": { r.fx.glow = 4.5; if (r.crystal) r.crystal.material.color.setHex(luckyHex(hs.fortune && hs.fortune.color)); const v = objPos("fortune"); if (v) floatBits(v.x, 1.0, v.z, 14, () => { const m = ball(0.05, 0xffffff, 6); m.material = new THREE.MeshBasicMaterial({ color: luckyHex(hs.fortune && hs.fortune.color) }); return m; }, 0.5, 2.4); break; }
      case "word": r.fx.word = 2.8; hostSays(r, L.host); for (const o of avatars.values()) if (o !== a && (o === mine || (o.space || "") === space())) { if (o.emote) o.g.remove(o.emote); o.emote = bubbleOn(o.g, L.bubble); o.act = "word"; o.actT = 0; } break; // 방에 있는 모두가 같이 외쳐요
      case "fire": r.fx.fire = 4.5; floatBits(inside.o.x - 3.2, 0.9, inside.o.z + 4.3, 8, () => { const m = ball(0.05, 0xffb347, 6); m.material = new THREE.MeshBasicMaterial({ color: 0xffb347 }); return m; }, 0.2, 1.6); break;
      case "greet": if (r.host.visible) { r.fx.host = 2.6; hostSays(r, L.host); floatBits((gp.x + r.host.getWorldPosition(new THREE.Vector3()).x) / 2, 1.6, gp.z - 0.5, 10, (k) => box(0.07, 0.07, 0.02, MEMBER_COLORS[k % MEMBER_COLORS.length]), 1.0, 1.4); } break;
      default: break;
    }
    if (a === mine && L.title) showSay(act, L);
  }
  function hostSays(r, text) { if (!text || !r.host.visible) return; if (r.hostSay) r.host.remove(r.hostSay); r.hostSay = bubbleOn(r.host, text, 2.75); r.fx.say = 3.4; }
  const cut = (s, n) => { const x = String(s || ""); return x.length > n ? x.slice(0, n - 1) + "…" : x; };
  function showSay(act, L) {
    const kind = Object.keys(ITEM_ACT).find((x) => ITEM_ACT[x] === act);
    say.replaceChildren(h("b", {}, L.title), h("p", {}, L.text || ""),
      kind && inside ? h("button", { type: "button", class: "btn sm secondary", onclick: () => { say.hidden = true; itemSheet(kind, inside.p.hs); } }, "자세히") : null);
    say.hidden = false; clearTimeout(sayTimer); sayTimer = setTimeout(() => { say.hidden = true; }, 6500);
  }


  /* ---------- 집 · 소품 보기 ---------- */
  const isMe = (hs) => hs.id === me.id;
  function itemBody(kind, hs) {
    const P = (t, cls = "answer-text") => h("p", { class: cls }, t);
    switch (kind) {
      case "board": return [P(hs.title ? `올해의 나: ${hs.title}` : "올해 한 줄", "muted"), P(hs.yearLine || "나의 2026")];
      case "music": return [hs.song ? P(`영상에 깐 곡 · ${hs.song}`) : null, hs.artists.length ? P(`많이 들은 가수 · ${hs.artists.join(", ")}`) : null, hs.musicLine ? P(hs.musicLine, "muted") : null, hs.song ? P("「음악 틀기」를 누르면 이 곡을 들을 수 있어요. 나한테만 들려요.", "muted small") : null];
      case "months": return [h("ol", { class: "tw-months" }, hs.months.map((m) => h("li", {}, h("b", {}, `${m.month}월`), h("span", {}, m.text || "사진 한 장"))))];
      case "praise": return [P(hs.praise.title, "tw-big"), P(hs.praise.text)];
      case "exp": return [P(hs.exp.category, "tw-big"), P(hs.exp.text)];
      case "goal": return [P(hs.goal.category, "tw-big"), P(hs.goal.text)];
      case "fortune": return [P(hs.fortune.title, "tw-big"), P(hs.fortune.text), hs.fortune.color ? P(`행운의 색 · ${hs.fortune.color}`, "muted") : null];
      case "facts": return [h("ul", { class: "tw-facts" }, hs.facts.map((f) => h("li", {}, f)))];
      default: return [];
    }
  }
  function showItem(kind, hs) {
    if (kind === "mailbox") { track("town_mailbox"); return onLetters ? onLetters() : null; }
    if (kind === "notes") return noteSheet(hs);
    if (kind === "house") return houseSheet(hs);
    if (kind === "door") return enterHouse(town.placed.find((x) => x.hs === hs));
    if (kind === "exit") return exitHouse();
    if (kind === "watch") return watch(hs);
    if (inside) { // 방 안에서 소품 · 가구를 누르면 그걸로 행동해요(내용은 아래 카드의 「자세히」)
      if (kind === "host") return isMe(hs) ? watch(hs) : hostRx(hs) || doInAct("greet");
      const act = kind === "sofa" ? "sit" : kind === "fireplace" ? "fire" : ITEM_ACT[kind];
      if (act) return doInAct(act);
    }
    if (kind === "sofa" || kind === "fireplace" || kind === "host") return;
    itemSheet(kind, hs);
  }
  function itemSheet(kind, hs) {
    track("town_item_view");
    const s = sheet({ title: PROP[kind] || "소품", sub: `${hs.name}${isMe(hs) ? "(나)" : ""}의 집` });
    s.body.append(h("div", { class: "answer" }, ...itemBody(kind, hs).filter(Boolean)), houseButtons(hs, s));
  }
  function houseButtons(hs, s) {
    return h("div", { class: "tw-sheet-acts" },
      !hs.empty ? h("button", { type: "button", class: "btn lg primary block", onclick: () => { s && s.close(); watch(hs); } }, icon.play(18), isMe(hs) ? "내 Recap 보기" : `${hs.name}의 Recap 보기`) : null,
      h("button", { type: "button", class: "btn lg secondary block", onclick: () => { s && s.close(); setTimeout(() => noteSheet(hs), 260); } }, `방명록 ${hs.notes.length ? `(${hs.notes.length})` : ""}`.trim()),
      !inside ? h("button", { type: "button", class: "btn lg ghost block", onclick: () => { s && s.close(); enterHouse(town.placed.find((x) => x.hs === hs)); } }, "집 안으로 들어가기") : null);
  }
  function houseSheet(hs) {
    track("town_house_view");
    const s = sheet({ title: `${hs.name}${isMe(hs) ? "(나)" : ""}의 집`, sub: hs.empty ? "아직 Recap을 올리지 않았어요. 올리면 이 집이 꾸며져요." : hs.yearLine || "나의 2026" });
    if (!hs.empty) for (const kind of ["music", "months", "praise", "exp", "goal", "fortune", "facts"]) {
      if (!(kind === "music" ? hs.song || hs.artists.length : kind === "months" || kind === "facts" ? hs[kind].length : hs[kind])) continue;
      s.body.append(h("div", { class: "answer" }, h("div", { class: "answer-head" }, h("b", {}, PROP[kind])), ...itemBody(kind, hs).filter(Boolean)));
    }
    s.body.append(houseButtons(hs, s));
  }
  function watch(hs) { track("town_watch"); if (onWatch) onWatch(hs.id); }
  function noteSheet(hs) {
    track("town_notes_open");
    const s = sheet({ title: `${hs.name}${isMe(hs) ? "(나)" : ""}의 방명록`, sub: isMe(hs) ? "친구들이 내 집 앞에 남긴 한마디예요." : "집 앞에 한마디 남겨요. 한 집에 하나씩, 다시 쓰면 바뀌어요." });
    const list = h("ul", { class: "tw-notes" });
    const paint = () => list.replaceChildren(...(hs.notes.length ? hs.notes.map((n) => h("li", { class: n.from === me.id ? "mine" : "" }, h("b", {}, n.from === me.id ? `${n.name}(나)` : n.name), h("span", {}, n.text)))
      : [h("li", { class: "empty muted" }, isMe(hs) ? "아직 남긴 친구가 없어요." : "첫 한마디를 남겨 보세요.")]));
    paint();
    s.body.append(list);
    if (isMe(hs)) return;
    const mineNote = hs.notes.find((n) => n.from === me.id);
    const input = h("input", { class: "input", type: "text", maxlength: String(NOTE_MAX), placeholder: "예) 올해 진짜 멋졌어! 내년에도 같이 가자", value: mineNote ? mineNote.text : "" });
    const count = h("small", { class: "muted" }, `${input.value.length}/${NOTE_MAX}`);
    input.addEventListener("input", () => { count.textContent = `${input.value.length}/${NOTE_MAX}`; });
    const send = h("button", { type: "button", class: "btn lg primary block" }, mineNote ? "고쳐 남기기" : "남기기");
    send.addEventListener("click", async () => {
      send.disabled = true;
      try {
        const r = await api(null, { roomId, body: { action: "town_note", roomId, to: hs.id, text: input.value } });
        hs.notes = hs.notes.filter((n) => n.from !== me.id);
        if (r.text) hs.notes.unshift({ from: me.id, name: me.name, text: r.text, at: new Date().toISOString() });
        const p = town.placed.find((x) => x.hs === hs); if (p) paintNotes(p.g.userData.paperBox, hs.notes.length);
        const room = interiors.get(hs.id); if (room) room.paintCork();
        track("town_note"); toast(r.text ? `${hs.name}의 집에 남겼어요` : "방명록을 지웠어요");
        paint(); send.textContent = r.text ? "고쳐 남기기" : "남기기";
      } catch (e) { toast(e.message); }
      send.disabled = false;
    });
    s.body.append(...[h("div", { class: "field tw-note-form" }, input, count), send,
      mineNote ? h("button", { type: "button", class: "btn lg ghost block", onclick: () => { input.value = ""; send.click(); } }, "내 한마디 지우기") : null].filter(Boolean));
  }
  // 집 찾기: 고르면 그 집 앞까지 걸어가요
  function findHouse() {
    const s = sheet({ title: "집 찾기", sub: "고르면 그 친구 집 앞까지 걸어가요." });
    s.body.append(h("ul", { class: "tw-find" }, town.placed.map((p) => h("li", {}, h("button", { type: "button", class: "btn lg secondary block", onclick: () => { s.close(); goal = { ...p.front }; track("town_find"); } },
      h("b", {}, `${p.hs.name}${isMe(p.hs) ? "(나)" : ""}의 집`), h("small", { class: "muted" }, p.hs.empty ? "아직 Recap을 올리지 않았어요" : p.hs.yearLine || "나의 2026"))))));
  }
  // 집 가까이 가면 아래 카드
  let nearId = null;
  function paintNear(p) {
    const id = p ? (inside ? "in:" : "") + p.hs.id : null;
    if (id === nearId) return;
    nearId = id; near.hidden = !p;
    if (!p) return;
    const hs = p.hs;
    if (inside) return near.replaceChildren(
      h("div", { class: "tw-near-text" }, h("b", {}, `${hs.name}${isMe(hs) ? "(나)" : ""}의 집 안`), h("small", {}, hs.empty ? "아직 Recap을 올리지 않았어요" : "초록 버튼 · 선반 소품을 누르면 이 집만의 행동")),
      h("div", { class: "tw-near-btns" },
        !hs.empty ? h("button", { type: "button", class: "btn sm primary", onclick: () => watch(hs) }, icon.play(14), "Recap") : null,
        h("button", { type: "button", class: "btn sm secondary", onclick: () => noteSheet(hs) }, "방명록"),
        h("button", { type: "button", class: "btn sm secondary", onclick: () => exitHouse() }, "나가기")));
    near.replaceChildren(
      h("div", { class: "tw-near-text" }, h("b", {}, `${hs.name}${isMe(hs) ? "(나)" : ""}의 집`), h("small", {}, hs.empty ? "아직 Recap을 올리지 않았어요" : hs.yearLine || hs.title || "나의 2026")),
      h("div", { class: "tw-near-btns" },
        !hs.empty ? h("button", { type: "button", class: "btn sm primary", onclick: () => watch(hs) }, icon.play(14), "Recap") : null,
        h("button", { type: "button", class: "btn sm secondary", onclick: () => noteSheet(hs) }, "방명록"),
        h("button", { type: "button", class: "btn sm secondary", onclick: () => enterHouse(p) }, "들어가기")));
  }

  /* ---------- 기념사진: 「사진」을 누르면 촬영 화면(저장될 4:5 틀 · 촬영 버튼)이 열리고, 찍으면 미리 보고 저장해요 ---------- */
  const CAM_RATIO = 4 / 5; // 저장되는 사진 비율(세로 4:5, 인스타 피드와 같아요)
  const camFrame = h("div", { class: "tw-cam-frame", "aria-hidden": "true" }, h("i", { class: "tl" }), h("i", { class: "tr" }), h("i", { class: "bl" }), h("i", { class: "br" }));
  const camFlash = h("div", { class: "tw-cam-flash", "aria-hidden": "true" });
  const camPv = h("div", { class: "tw-cam-pv", hidden: true });
  const cam = h("div", { class: "tw-cam", hidden: true, role: "group", "aria-label": "기념사진 촬영" },
    camFrame, camFlash,
    h("div", { class: "tw-cam-top" }, h("button", { class: "icon-btn pt-btn", type: "button", "aria-label": "촬영 닫기", onclick: () => camOff() }, icon.close(22)), h("b", {}, "기념사진"), h("span", { class: "tw-cam-gap" })),
    h("p", { class: "tw-cam-tip" }, "끌어서 구도를 잡고, 두 손가락으로 가까이 · 멀리"),
    h("div", { class: "tw-cam-bottom" }, h("button", { class: "tw-cam-shot", type: "button", "aria-label": "사진 촬영하기", onclick: () => shoot() }, h("i")), h("span", {}, "사진 촬영하기")),
    camPv);
  stage.append(cam);
  function camLayout() { // 틀: 위(닫기 줄) · 아래(촬영 버튼) 자리를 빼고 남은 곳에 가장 크게
    const W = stage.clientWidth, H = stage.clientHeight, top = 70, bottom = 150;
    let fw = Math.min(W - 24, 520), fh = fw / CAM_RATIO;
    if (fh > H - top - bottom) { fh = H - top - bottom; fw = fh * CAM_RATIO; }
    Object.assign(camFrame.style, { width: `${fw}px`, height: `${fh}px`, left: `${(W - fw) / 2}px`, top: `${top + (H - top - bottom - fh) / 2}px` });
  }
  function snap() { // 「사진」 버튼: 촬영 화면 열기
    if (!cam.hidden) return;
    cam.hidden = false; camPv.hidden = true; stage.classList.add("cam-on"); camLayout(); track("town_cam_open");
    setTimeout(() => cam.querySelector(".tw-cam-shot")?.focus({ preventScroll: true }), 60);
  }
  let pvUrl = "", pvFile = null;
  function camOff() { cam.hidden = true; stage.classList.remove("cam-on"); camPv.hidden = true; if (pvUrl) URL.revokeObjectURL(pvUrl); pvUrl = ""; pvFile = null; }
  async function shoot() {
    renderer.render(scene, camera);
    const cr = canvas.getBoundingClientRect(), fr = camFrame.getBoundingClientRect(), k = canvas.width / cr.width;
    const sx = Math.round((fr.left - cr.left) * k), sy = Math.round((fr.top - cr.top) * k), sw = Math.round(fr.width * k), sh = Math.round(fr.height * k);
    const shot = document.createElement("canvas"); shot.width = sw; shot.height = sh;
    const g = shot.getContext("2d"); g.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    const bar = Math.round(sh * 0.08);
    g.fillStyle = "rgba(9,9,11,.55)"; g.fillRect(0, sh - bar, sw, bar);
    g.fillStyle = "#ffffff"; g.font = `700 ${Math.round(bar * 0.36)}px "Pretendard Variable", Pretendard, sans-serif`; g.textBaseline = "middle";
    g.fillText(`${data.room.name} · 2026 Recap 마을`, bar * 0.4, sh - bar / 2, sw * 0.7);
    g.fillStyle = "#bbf451"; g.textAlign = "right"; g.fillText("그로잇", sw - bar * 0.4, sh - bar / 2);
    camFlash.classList.remove("go"); void camFlash.offsetWidth; camFlash.classList.add("go"); // 찰칵
    const blob = await new Promise((r) => shot.toBlob(r, "image/jpeg", 0.92));
    if (!blob) return toast("사진을 만들지 못했어요.");
    track("town_photo");
    if (pvUrl) URL.revokeObjectURL(pvUrl);
    pvFile = new File([blob], `growit-recap-town-${data.room.name}.jpg`, { type: "image/jpeg" }); pvUrl = URL.createObjectURL(blob);
    camPv.replaceChildren(h("div", { class: "tw-cam-pv-card" }, h("img", { src: pvUrl, alt: "찍은 기념사진" }),
      h("div", { class: "tw-cam-pv-btns" },
        h("button", { type: "button", class: "btn lg secondary", onclick: () => { camPv.hidden = true; } }, "다시 찍기"),
        h("button", { type: "button", class: "btn lg primary", onclick: () => savePhoto() }, "저장하기"))));
    camPv.hidden = false;
  }
  async function savePhoto() {
    const file = pvFile; if (!file) return;
    track("town_photo_save");
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "Recap 마을 기념사진" }); camOff(); return; } } catch { /* 닫으면 내려받기로 */ }
    const a = h("a", { href: pvUrl, download: file.name }); document.body.append(a); a.click(); a.remove();
    toast("기념사진을 저장했어요"); const u = pvUrl; pvUrl = ""; setTimeout(() => URL.revokeObjectURL(u), 60_000); camOff();
  }

  /* ---------- 입력: 누르기(걷기 · 소품) · 끌기(둘러보기) · 휠/두 손가락(가까이) ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const touches = new Map(); let down = null, pinch0 = 0, dist0 = dist;
  canvas.addEventListener("pointerdown", (e) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { const [p1, p2] = [...touches.values()]; pinch0 = Math.hypot(p1.x - p2.x, p1.y - p2.y); dist0 = dist; down = null; return; }
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, t: performance.now(), drag: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2 && pinch0) { const [p1, p2] = [...touches.values()]; dist = THREE.MathUtils.clamp(dist0 * (pinch0 / Math.max(20, Math.hypot(p1.x - p2.x, p1.y - p2.y))), inside ? 5 : 5, inside ? 12 : 15); return; }
    if (!down) return;
    if (!down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) down.drag = true;
    if (down.drag) { yaw -= (e.clientX - down.lx) * 0.008; down.lx = e.clientX; }
  });
  const up = (e) => {
    touches.delete(e.pointerId); if (touches.size < 2) pinch0 = 0;
    const d = down; down = null;
    if (!d || d.drag || performance.now() - d.t > 500 || e.type === "pointercancel") return;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; }; // 걷어 낸 벽 · 안 보이는 방은 건너뛰어요
    const hit = ray.intersectObjects(scene.children, true).find((x) => !x.object.isSprite && !x.object.isPoints && shown(x.object));
    if (!hit) return;
    let o = hit.object; while (o && !o.userData.kind && !o.userData.floor) o = o.parent;
    if (o && o.userData.kind) return showItem(o.userData.kind, o.userData.house);
    if (inside) { const o = inside.o; goal = { x: o.x + THREE.MathUtils.clamp(hit.point.x - o.x, -ROOM.x, ROOM.x), z: o.z + THREE.MathUtils.clamp(hit.point.z - o.z, ROOM.zMin, ROOM.zMax) }; return; }
    const L = Math.hypot(hit.point.x, hit.point.z), k = L > HALF - 0.5 ? (HALF - 0.5) / L : 1;
    goal = { x: hit.point.x * k, z: hit.point.z * k };
  };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); dist = THREE.MathUtils.clamp(dist + Math.sign(e.deltaY) * 0.8, inside ? 5 : 5, inside ? 12 : 15); }, { passive: false });
  const onKeyDown = (e) => { if (document.querySelector(".st, .lt-page")) return; /* 스토리(친구 Recap) · 편지가 위에 떠 있으면 그쪽 키예요 */ if (e.key === "Escape" && !cam.hidden) return camOff(); if (!cam.hidden) return; if (e.key === "Escape" && !document.querySelector(".sheet-back")) return inside ? exitHouse() : close(); if (document.querySelector(".sheet-back")) return; const k = e.key.toLowerCase(); if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d", "q", "e"].includes(k)) { keys.add(k); goal = null; e.preventDefault(); } };
  const onKeyUp = (e) => keys.delete(e.key.toLowerCase());
  document.addEventListener("keydown", onKeyDown); document.addEventListener("keyup", onKeyUp);
  let joyId = null;
  const joyMove = (e) => {
    const r = joy.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy), max = r.width / 2, k = len > max ? max / len : 1;
    joy.firstChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    joyV = len < 8 ? { x: 0, z: 0 } : { x: (dx * k) / max, z: (dy * k) / max }; goal = null;
  };
  joy.addEventListener("pointerdown", (e) => { joyId = e.pointerId; joy.setPointerCapture(joyId); joyMove(e); });
  joy.addEventListener("pointermove", (e) => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = () => { joyId = null; joyV = { x: 0, z: 0 }; joy.firstChild.style.transform = ""; };
  joy.addEventListener("pointerup", joyEnd); joy.addEventListener("pointercancel", joyEnd);

  /* ---------- 같이 접속 ---------- */
  let closed = false, syncing = false, timer = 0;
  async function sync(force) {
    if (closed || document.hidden || (syncing && !force)) return;
    syncing = true;
    try {
      const mp = mine.g.position, lx = inside ? mp.x - inside.o.x : mp.x, lz = inside ? mp.z - inside.o.z : mp.z;
      const r = await api(null, { roomId, body: { action: "town_sync", roomId, x: lx, z: lz, in: space(), ry: mine.g.rotation.y, act: mine.act, actAt: mine.actAt, to: mine.to || "" } });
      const seen = new Set();
      for (const o of r.others) {
        seen.add(o.id);
        let a = avatars.get(o.id);
        const m = members.find((x) => x.id === o.id) || { id: o.id, name: "친구" };
        if (a && (a.look !== o.look || a.hat !== o.hat)) { removeAvatar(o.id); a = null; }
        const sp = o.in && originOf(o.in) ? o.in : "", off = sp ? originOf(sp) : { x: 0, z: 0 };
        const wx = off.x + o.x, wz = off.z + o.z;
        if (!a) a = addAvatar({ ...m, look: o.look, hat: o.hat }, wx, wz);
        if (a.space !== sp) { a.space = sp; a.g.position.set(wx, 0, wz); } // 집에 들고 나면 걷지 않고 바로 옮겨요
        a.tx = wx; a.tz = wz; a.try = o.ry;
        if (a.act === "sit" && o.act !== "sit") a.act = ""; // 친구가 소파에서 일어났어요
        if (o.actAt && o.actAt !== a.actAt) { const fresh = r.now - o.actAt < 6000; a.actAt = o.actAt; if (fresh && o.act) play(a, o.act, o.to ? avatars.get(o.to) || null : null); }
      }
      for (const id of [...avatars.keys()]) if (id !== me.id && !seen.has(id)) removeAvatar(id);
      const here = [...avatars.values()].filter((a) => a !== mine && (a.space || "") === space()).length;
      who.textContent = (avatars.size > 1 ? `지금 ${avatars.size}명이 마을에 있어요` : "지금은 나 혼자 있어요") + (inside && here ? ` · 이 집에 ${here + 1}명` : "");
    } catch { /* 다음에 다시 */ }
    syncing = false;
  }
  timer = setInterval(sync, SYNC_MS); sync();

  /* ---------- 그리기 ---------- */
  function resize() { const w = stage.clientWidth, hh = stage.clientHeight; renderer.setSize(w, hh, false); camera.aspect = w / Math.max(1, hh); camera.updateProjectionMatrix(); if (!cam.hidden) camLayout(); }
  addEventListener("resize", resize); resize();
  const camPos = new THREE.Vector3(), lookAt = new THREE.Vector3();
  let prev = 0, raf = 0, t = 0, first = true;
  function pushOut(p) {
    if (inside) { // 방 안: 벽 안쪽 · 소파 · 집주인 피해서
      const o = inside.o;
      for (const [bx, bz, br] of [[-2.4, -0.6, 0.0], [1.6, -3.3, 0.6]]) { if (!br) continue; const dx = p.x - o.x - bx, dz = p.z - o.z - bz, d = Math.hypot(dx, dz); if (d < br && d > 0.001) { p.x = o.x + bx + (dx / d) * br; p.z = o.z + bz + (dz / d) * br; } }
      { const sx = p.x - o.x; if (sx < -1.75 && sx > -3.1 && Math.abs(p.z - o.z + 0.6) < 1.5) p.x = o.x - 1.75; } // 소파 앞까지만
      p.x = THREE.MathUtils.clamp(p.x, o.x - ROOM.x, o.x + ROOM.x); p.z = THREE.MathUtils.clamp(p.z, o.z + ROOM.zMin, o.z + ROOM.zMax);
      return;
    }
    for (const [bx, bz, br] of town.blocks) { const dx = p.x - bx, dz = p.z - bz, d = Math.hypot(dx, dz); if (d < br && d > 0.001) { p.x = bx + (dx / d) * br; p.z = bz + (dz / d) * br; } }
    const L = Math.hypot(p.x, p.z); if (L > HALF) { p.x *= HALF / L; p.z *= HALF / L; }
  }
  function animate(a, dt) {
    const u = a.g.userData;
    a.actT += dt;
    if (a.act === "sit" && a.walking && a === mine) a.act = ""; // 내가 일어나 걸으면 앉기 끝(친구는 서버 값으로)
    const T = a.actT, R = a.act;
    const dancing = (R === "dance" && T < 3.2) || (R === "music" && T < 3.6), cheering = R === "cheers" && T < 2.2, waving = (R === "wave" && T < 2.2) || (R === "flag" && T < 3.2);
    const armsUp = (R === "trophy" || R === "word" || R === "greet") && T < 2.8, warm = R === "fire" && T < 4.5, sitting = R === "sit";
    // 걷기: 걸음 위상(ph)은 걷는 동안만 흘러가고, 걷기 정도(amt)는 서서히 0↔1 로 바뀌어서 출발 · 멈춤이 뚝 끊기지 않아요.
    //   몸은 sin² 로 부드럽게 오르내리고 좌우로 살짝 흔들리며 앞으로 조금 숙여요. 앞으로 나가는 발은 살짝 들고, 팔은 발과 엇갈려 흔들어요
    a.amt = (a.amt || 0) + ((a.walking && !reduce ? 1 : 0) - (a.amt || 0)) * Math.min(1, dt * 10);
    if (a.walking) a.ph = (a.ph || 0) + dt * 8.5;
    const ph = a.ph || 0, ws = Math.sin(ph), amt = a.amt;
    const bob = reduce ? 0 : ws * ws * 0.06 * amt + (1 - amt) * Math.sin(t * 2.4) * 0.015;
    u.inner.position.y = sitting ? 0.3 : bob + (dancing && !reduce ? Math.abs(Math.sin(a.actT * 7)) * 0.22 : 0);
    u.inner.rotation.y = dancing && !reduce ? Math.sin(a.actT * 5) * 0.9 : 0;
    u.inner.rotation.z = sitting ? 0 : ws * 0.06 * amt;
    u.inner.rotation.x = sitting ? 0 : 0.08 * amt;
    if (sitting) { for (const l of [u.legL, u.legR]) { l.rotation.x = Math.PI / 2; l.position.y = 0.27; l.position.z = 0.18; } }
    else {
      u.legL.rotation.x = u.legR.rotation.x = 0;
      u.legL.position.z = ws * 0.14 * amt; u.legR.position.z = -u.legL.position.z;
      u.legL.position.y = 0.15 + Math.max(0, Math.cos(ph)) * 0.05 * amt; u.legR.position.y = 0.15 + Math.max(0, -Math.cos(ph)) * 0.05 * amt;
    }
    u.armR.position.y = cheering || waving || armsUp ? 1.0 + (waving && !reduce ? Math.sin(a.actT * 14) * 0.08 : 0) : warm ? 0.7 : 0.56;
    u.armR.position.x = cheering || waving ? 0.42 + (waving && !reduce ? Math.sin(a.actT * 14) * 0.06 : 0) : warm ? 0.24 : 0.36;
    u.armL.position.y = dancing ? 0.9 + Math.sin(a.actT * 7) * 0.1 : armsUp ? 1.0 : warm ? 0.7 : 0.56;
    u.armL.position.x = warm ? -0.24 : -0.36;
    u.armR.position.z = u.armL.position.z = warm ? 0.32 + (reduce ? 0 : Math.sin(T * 3) * 0.03) : 0;
    if (!warm && !sitting && !cheering && !waving && !armsUp && !dancing) { u.armL.position.z = -ws * 0.09 * amt; u.armR.position.z = ws * 0.09 * amt; }
    if (a.held) { if (R === "flag") { a.held.position.y = 0.3 + (u.armR.position.y - 0.56); a.held.rotation.z = reduce ? 0 : Math.sin(T * 10) * 0.35; } if (T > 3.2) clearHeld(a); }
    if (u.sprite) { // 그로롱 그림: 팔다리 · 몸은 그림 안에서 움직이고, 판은 늘 카메라를 봐요
      u.inner.rotation.set(0, 0, 0); u.inner.position.y = sitting ? 0.22 : 0;
      const rel = a.g.rotation.y - Math.atan2(camera.position.x - a.g.position.x, camera.position.z - a.g.position.z), side = Math.sin(rel); // side: 화면에서 오른쪽(+) · 왼쪽(-)으로 보는 정도
      if (side > 0.25) a.flip = false; else if (side < -0.25) a.flip = true;
      // 걸을 때: 카메라 쪽을 보면 앞모습, 등을 돌리면 뒷모습, 그 사이는 옆모습. 멈추면 앞을 보고 대표 포즈로 서요. 0.14초 동안 돌아서요
      const c = Math.cos(rel), moving = !!a.walking && !sitting, ease = (v, goal) => v + Math.max(-dt * 7, Math.min(dt * 7, goal - v));
      a.sd = ease(a.sd || 0, !moving || Math.abs(c) > 0.6 ? 0 : 1); a.bk = ease(a.bk || 0, moving && c < -0.6 ? 1 : 0);
      const beat = Math.sin(T * 7), wave = Math.sin(T * 14) * 0.35;
      const arms = dancing ? { l: 0.3 + (reduce ? 0 : beat * 0.9), r: 0.3 - (reduce ? 0 : beat * 0.9) } : cheering ? { l: -0.9, r: -0.9 } : waving ? { l: 1.25, r: -0.7 + (reduce ? 0 : wave) } : armsUp ? { l: -1.0, r: -1.0 } : warm ? { l: 0.5, r: 0.5 } : null;
      if (a.hopT !== undefined) a.hopT += dt; const got = !reduce && a.hopT < 0.5 ? Math.sin((a.hopT / 0.5) * Math.PI) * 0.45 : 0; // 리액션을 받으면 폴짝
      const hop = Math.max(got, reduce ? 0 : dancing ? Math.abs(beat) * 0.5 : cheering ? Math.abs(Math.sin(T * 9)) * 0.6 : 0);
      const POSE_T = { wave: 2.2, cheers: 2.2, dance: 3.2, pop: 2.3, heart: 2.4 }; // 리액션 포즈 그림을 보여 주는 시간(걷기 시작하면 바로 끝)
      const pose = POSE_T[R] && T < POSE_T[R] && !moving ? R : "";
      u.sprite.update({ t: amt > 0.01 ? ph / 7.2 : t, walk: amt, side: arms ? 0 : a.sd, back: a.bk, flip: dancing && !reduce ? beat > 0 : !!a.flip, hop, arms, act: pose, actT: reduce ? -1 : T, camera });
    }
    if (a.emote && a.emote.userData.react) animReact(a.emote, a.actT, reduce);
    if (a.emote && a.actT > (ROOM_ACTS.includes(R) ? 3.6 : 2.6)) { a.g.remove(a.emote); a.emote = null; }
  }
  let loop = 0;
  function tick(now, id = loop) {
    if (closed || id !== loop) return;
    const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0; prev = now; t += dt;
    if (keys.has("q")) yaw += dt * 1.8; if (keys.has("e")) yaw -= dt * 1.8;
    // 화면 기준 입력 → 마을 방향(카메라가 보는 쪽이 앞)
    const ix = joyV.x + (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0);
    const iz = joyV.z + (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0);
    let vx = ix * Math.cos(yaw) + iz * Math.sin(yaw), vz = -ix * Math.sin(yaw) + iz * Math.cos(yaw);
    const p = mine.g.position;
    if (goal && !ix && !iz) { const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz); if (d < 0.15) goal = null; else { vx = dx / d; vz = dz / d; } }
    const len = Math.hypot(vx, vz);
    mine.walking = len > 0.05;
    if (mine.walking) {
      const k = Math.min(1, len) / len, before = { x: p.x, z: p.z };
      p.x += vx * k * 3.6 * dt; p.z += vz * k * 3.6 * dt; pushOut(p);
      if (goal && dt > 0 && Math.hypot(p.x - before.x, p.z - before.z) < 0.004) goal = null;
      mine.g.rotation.y = Math.atan2(vx, vz);
      // 문으로 걸어 나가기 · 들어가기
      if (inside) { if (p.z - inside.o.z >= ROOM.zMax - 0.02 && Math.abs(p.x - inside.o.x) < 0.8 && vz > 0.3) exitHouse(); }
      else for (const pl of town.placed) {
        const fx = (pl.front.x - pl.x) / 3.6, fz = (pl.front.z - pl.z) / 3.6, rx = p.x - pl.x, rz = p.z - pl.z;
        const lz = rx * fx + rz * fz, lx = rx * fz - rz * fx;
        if (lz > 1.7 && lz < 2.25 && Math.abs(lx) < 0.55 && vx * fx + vz * fz < -0.5) { enterHouse(pl); break; }
      }
    }
    if (pending && (ix || iz)) pending = null; // 직접 움직이면 하려던 행동은 그만
    if (pending && !goal) { const sp = spotOf(pending), w = sp && worldOf(sp); const act = pending; pending = null; if (!w || Math.hypot(w.x - p.x, w.z - p.z) < 1.1) perform(act); }
    animate(mine, dt);
    for (const a of avatars.values()) {
      if (a === mine) continue;
      a.g.visible = (a.space || "") === space(); // 같은 곳(마을 · 같은 집)에 있는 친구만 보여요
      const q = a.g.position, dx = a.tx - q.x, dz = a.tz - q.z, d = Math.hypot(dx, dz);
      a.walking = d > 0.06;
      if (a.walking) { const stepLen = Math.min(d, Math.max(3.6, d * 2.2) * dt); q.x += (dx / d) * stepLen; q.z += (dz / d) * stepLen; a.g.rotation.y = Math.atan2(dx, dz); }
      else a.g.rotation.y += (a.try - a.g.rotation.y) * Math.min(1, dt * 6);
      animate(a, dt);
    }
    for (let k = bits.length - 1; k >= 0; k--) {
      const b = bits[k];
      if (b.delay > 0) { b.delay -= dt; b.m.visible = false; continue; } b.m.visible = true; // 조금 늦게 튀어나오는 조각
      b.life -= dt; b.age = (b.age || 0) + dt;
      if (!b.float) b.vy -= 7 * dt;
      if (b.drag) { const f = Math.max(0, 1 - b.drag * dt); b.vx *= f; b.vy *= f; b.vz *= f; }
      const sw = b.sway ? Math.cos(b.age * b.sway) * 0.6 * dt : 0; // 하트 · 음표는 좌우로 살랑
      b.m.position.x += b.vx * dt + sw; b.m.position.y = Math.max(0.05, b.m.position.y + b.vy * dt); b.m.position.z += b.vz * dt;
      if (b.grow) b.m.scale.multiplyScalar(1 + b.grow * dt);
      if (b.m.isSprite && !b.grow) { if (b.spinR) b.m.material.rotation += b.spinR * dt; if (b.fade) b.m.material.opacity = Math.min(1, b.life / b.fade); if (b.age < 0.2) b.m.scale.setScalar((b.size || (b.size = b.m.scale.x)) * (0.4 + (b.age / 0.2) * 0.6)); }
      else if (b.grow) { b.m.material.opacity = Math.min(1, b.life / b.fade); } else b.m.rotation.x += dt * 6;
      if (b.life <= 0) { scene.remove(b.m); if (b.m.isSprite) b.m.material.dispose(); bits.splice(k, 1); }
    }
    for (let k = flyers.length - 1; k >= 0; k--) { // 날아가는 리액션
      const f = flyers[k]; f.t += dt; const u = Math.min(1, f.t / f.T), e = u * u * (3 - 2 * u);
      const A = f.from.g.position, B = f.to.g.position;
      f.m.position.set(A.x + (B.x - A.x) * e, 3.05 + (3.0 - 3.05) * e + Math.sin(u * Math.PI) * 1.1, A.z + (B.z - A.z) * e);
      f.m.material.rotation = Math.sin(u * Math.PI * 2) * 0.4; f.m.scale.setScalar(0.55 + Math.sin(u * Math.PI) * 0.25);
      if (u >= 1 || !avatars.has(f.to.id) && f.to !== mine && !f.to.host) { scene.remove(f.m); f.m.material.dispose(); flyers.splice(k, 1); if (u >= 1) landed(f); }
    }
    updateBuddy();
    // 마을의 작은 움직임
    if (!reduce) {
      town.star.scale.setScalar(1 + Math.sin(t * 3) * 0.15);
      town.bulbs.forEach((b, k) => { b.visible = lite || Math.sin(t * 3 + k) > -0.6; });
      for (const pl of town.placed) {
        if (pl.balloon) pl.balloon.position.y = 5.1 + Math.sin(t * 1.6 + pl.x) * 0.12;
        pl.g.traverse((o) => { if (o.userData.spin) o.userData.spin.rotation.y += dt * 3; if (o.userData.flag) o.userData.flag.rotation.y = Math.sin(t * 3 + pl.z) * 0.25; if (o.userData.glow) o.userData.glow.material.opacity = 0.7 + Math.sin(t * 2.4) * 0.2; });
      }
      if (snow && !lite) { const a = snow.geometry.attributes.position; for (let k = 0; k < a.count; k++) { let y = a.getY(k) - dt * 0.9; if (y < 0) y = 14; a.setY(k, y); a.setX(k, a.getX(k) + Math.sin(t + k) * dt * 0.08); } a.needsUpdate = true; }
    }
    // 가까운 집
    let best = null, bd = 3.4;
    if (inside) {
      best = inside.p;
      const r = inside.room, hostHere = [...avatars.values()].some((a) => a.id === inside.p.hs.id && (a === mine || a.space === space()));
      r.host.visible = !hostHere;
      const fx = r.fx; for (const k in fx) fx[k] = Math.max(0, fx[k] - dt);
      r.fire.scale.setScalar((reduce ? 1 : 1 + Math.sin(t * 9) * 0.12) * (fx.fire > 0 ? 1.7 : 1));
      if (!reduce) r.host.userData.inner.position.y = Math.sin(t * 2) * 0.03;
      const hu = r.host.userData; hu.armR.position.y = fx.host > 0 ? 1.0 : 0.56; hu.armL.position.y = fx.host > 0 ? 1.0 : 0.56;
      if (hu.sprite) { hu.inner.position.y = 0; hu.sprite.update({ t, arms: fx.host > 0 ? { l: -0.9, r: -0.9 } : null, camera }); } // 집주인 그로롱: 반기면 두 팔을 번쩍
      if (r.hostSay && fx.say <= 0) { r.host.remove(r.hostSay); r.hostSay = null; }
      if (r.banner) r.banner.position.y = 3.7 + (fx.word > 0 && !reduce ? Math.abs(Math.sin(t * 10)) * 0.18 : 0);
      if (r.crystal) { if (fx.glow > 0) { r.crystal.scale.setScalar(1.3 + (reduce ? 0 : Math.sin(t * 8) * 0.12)); r.crystal.material.opacity = 0.95; } else { r.crystal.scale.setScalar(1); r.crystal.material.color.setHex(0xd9b8ff); r.crystal.material.opacity = reduce ? 0.85 : 0.7 + Math.sin(t * 2.4) * 0.2; } }
      r.g.traverse((o) => { if (reduce) return; if (o.userData.spin) o.userData.spin.rotation.y += dt * (fx.music > 0 ? 14 : 3); const b = o.userData.bob; if (b) { o.position.y = b.y + Math.abs(Math.sin(t * b.s + b.p)) * b.a; if (b.r) o.rotation.z = Math.sin(t * b.s + b.p) * b.r; } });
    } else for (const pl of town.placed) { const d = Math.hypot(pl.front.x - p.x, pl.front.z - p.z); if (d < bd) { bd = d; best = pl; } }
    paintNear(best);
    // 카메라: 내 뒤 위에서, 끌어서 돌린 방향으로
    const want = new THREE.Vector3(p.x + Math.sin(yaw) * dist, 3.2 + dist * 0.42, p.z + Math.cos(yaw) * dist);
    if (inside) want.y += 1.2; // 방 안: 벽 너머 조금 높은 데서 내려다봐요
    if (first) { camPos.copy(want); first = false; } else camPos.lerp(want, reduce ? 1 : Math.min(1, dt * 5));
    camera.position.copy(camPos); lookAt.set(p.x, 1.3, p.z); camera.lookAt(lookAt);
    if (inside) for (const w of inside.room.walls) w.g.visible = !w.test(camPos.x - inside.o.x, camPos.z - inside.o.z); // 카메라 쪽 벽은 걷어 내요(인형의 집처럼)
    if (!inside) for (const o of town.occluders) { // 카메라와 나 사이를 가리면 흐리게(가까이 붙으면 더 흐리게)
      const d = segDist(camPos.x, camPos.z, p.x, p.z, o.x, o.z), behind = Math.hypot(o.x - p.x, o.z - p.z) > 1.2;
      const want = behind && d < o.r ? 0.22 : 1, cur = o.g.userData.fade;
      setFade(o.g, cur + (want - cur) * Math.min(1, dt * 8));
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame((n) => tick(n, id));
  }
  const onVis = () => { cancelAnimationFrame(raf); loop++; prev = 0; if (!document.hidden && !closed) { raf = requestAnimationFrame((n) => tick(n, loop)); sync(); } };
  document.addEventListener("visibilitychange", onVis);
  track("town_enter");
  tick(performance.now());

  function setLite(v) { lite = v; sun.castShadow = !v; renderer.setPixelRatio(v ? 1 : Math.min(devicePixelRatio || 1, 2)); resize(); }
  function close() {
    if (closed) return; closed = true;
    stopSong();
    clearInterval(timer); cancelAnimationFrame(raf);
    document.removeEventListener("keydown", onKeyDown); document.removeEventListener("keyup", onKeyUp); document.removeEventListener("visibilitychange", onVis);
    removeEventListener("resize", resize);
    renderer.dispose(); stage.remove();
    if (!document.querySelector(".sheet-back")) document.body.classList.remove("lock");
    if (onExit) onExit();
  }
  stage._town = { scene, camera, avatars, pickables, mine, town, goTo: (x, z) => { goal = { x, z }; }, setYaw: (y) => { yaw = y; }, enter: (id) => enterHouse(town.placed.find((x) => x.hs.id === id)), exit: () => exitHouse(), inside: () => space(), act: (k) => doInAct(k), step: () => { cancelAnimationFrame(raf); loop++; prev = performance.now() - 50; tick(performance.now(), loop); } }; // 화면 확인용 손잡이
  return { close, setLite };
}
