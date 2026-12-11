// 파티 방: 엔딩 크레딧을 모두 완성하면 열리는 3D 연말 거실이에요.
//   - 내 캐릭터를 뒤쪽 위에서 따라가는 3인칭 화면. 조이스틱·바닥 누르기·방향키로 움직여요.
//   - 방의 소품은 회고 답으로 만들어져요(사진 → 벽 액자, 노래 → 턴테이블 …). 누르면 누구의 어떤 답인지 보여요.
//   - 아래 버튼 4개로 건배·춤·폭죽·선물 주기. "누구의 답일까?" 퀴즈와 기념사진이 있어요.
//   - 같이 접속: 1.2초마다 내 자리를 보내고 친구들 자리를 받아, 사이는 부드럽게 이어 그려요(WebSocket 없음).
// 방·가구·캐릭터는 모두 여기서 도형으로 직접 만들어요(그림·모델 파일 없음). 도형 · 캐릭터 · 글자 도우미는 Recap 마을(town.js)도 같이 써요.
import * as THREE from "/recap/vendor/three.module.min.js";
import { h, icon, toast, sheet, track } from "./dom.js";
import { api, photo } from "./api.js";
import { BUDDIES } from "./pixel.js";

const HALF_X = 6, HALF_Z = 5;                 // 방 크기의 절반
const SYNC_MS = 1200;
const HAT_NAMES = ["없음", "산타 모자", "목도리", "고깔모자"];
const ACTS = [["cheers", "🥂", "건배"], ["dance", "💃", "춤"], ["pop", "🎉", "폭죽"], ["gift", "🎁", "선물"]];
const PROP_TITLE = { frame: "벽 액자", turntable: "턴테이블", cushion: "소파 쿠션", calendar: "벽 달력", shoes: "현관 운동화", robot: "책상 위 로봇", tv: "TV", ornament: "트리 오너먼트", gift: "선물 상자", stocking: "벽난로 양말" };
const LOOKS = [
  { body: 0xbdf2b4, face: 0xbdf2b4, tip: 0xbdf2b4 },
  { body: 0xbdf2b4, face: 0xbdf2b4, tip: 0xbdf2b4, petals: true },
  { body: 0xff9a6b, face: 0xffc79a, tip: 0xffc24a, flame: true },
  { body: 0xf6e3b4, face: 0xf6e3b4, tip: 0xf6e3b4, latte: true },
  { body: 0xb98552, face: 0xf3dfb8, tip: 0xb98552, sloth: true },
  { body: 0x6fe38c, face: 0x6fe38c, tip: 0x6fe38c }, // 픽셀 그로롱
];
// 성격 그로롱 16: 픽셀 그림과 같은 색(몸·더듬이 끝)
const hexNum = (c) => parseInt(String(c).slice(1), 16);
BUDDIES.filter((b) => b.type).forEach((b) => LOOKS.push({ body: hexNum(b.ink.d), face: hexNum(b.ink.g), tip: hexNum(b.ink.t) }));
// 그로롱 가족 10: 몸 색 하나로
BUDDIES.filter((b) => b.family).forEach((b) => LOOKS.push({ body: hexNum(b.color), face: hexNum(b.color), tip: hexNum(b.color) }));
export const MEMBER_COLORS = [0x7ccf00, 0x4aa3ff, 0xff8a5b, 0xc58bff, 0xffd84d, 0xff7eb6, 0x45d6c0, 0xf06a6a];

/* ---------- 도형 도우미 ---------- */
const mats = new Map();
export const mat = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c })); return mats.get(c); };
export const box = (w, hh, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat(c));
export const ball = (r, c, seg = 16) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)), mat(c));
export const cyl = (r1, r2, hh, c, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, hh, seg), mat(c));
export const cone = (r, hh, c, seg = 16) => new THREE.Mesh(new THREE.ConeGeometry(r, hh, seg), mat(c));
export const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
export function group(...kids) { const g = new THREE.Group(); kids.forEach((k) => k && g.add(k)); return g; }

export function textSprite(text, { size = 44, color = "#ffffff", bg = "rgba(9,9,11,.7)", pad = 14, scale = 1 } = {}) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  const font = `700 ${size}px "Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + pad * 2, hh = size + pad * 1.4;
  c.width = w; c.height = hh;
  g.font = font;
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, hh, hh / 2); g.fill(); }
  g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, hh / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set((w / 150) * scale, (hh / 150) * scale, 1); s.renderOrder = 10;
  return s;
}

/* ---------- 그로잇 캐릭터 (더듬이 둘, 둥근 머리, 작은 몸) ---------- */
export function makeBuddy(look, hat) {
  const L = LOOKS[look] || LOOKS[0];
  const g = new THREE.Group();
  const body = at(cyl(0.26, 0.3, 0.5, L.body), 0, 0.5, 0);
  const legL = at(cyl(0.11, 0.12, 0.3, L.latte ? 0x8a5a3a : L.body), -0.14, 0.15, 0), legR = at(cyl(0.11, 0.12, 0.3, L.latte ? 0x8a5a3a : L.body), 0.14, 0.15, 0);
  const armL = at(ball(0.12, L.body, 10), -0.36, 0.56, 0), armR = at(ball(0.12, L.body, 10), 0.36, 0.56, 0);
  const head = new THREE.Group(); head.position.y = 1.12;
  const skull = ball(0.5, L.body, 24); skull.scale.set(1, 0.92, 0.95); head.add(skull);
  if (L.face !== L.body) { const face = ball(0.4, L.face, 20); face.scale.set(1, 0.8, 0.5); face.position.set(0, -0.04, 0.3); head.add(face); }
  for (const sx of [-1, 1]) {
    const stem = at(cyl(0.03, 0.03, 0.34, L.tip, 8), sx * 0.26, 0.56, 0); stem.rotation.z = -sx * 0.35; head.add(stem);
    head.add(at(ball(0.09, L.tip, 10), sx * 0.32, 0.74, 0));
    const eye = at(ball(0.055, 0x1c1c22, 10), sx * 0.17, 0.02, 0.44); head.add(eye);
    if (L.latte) eye.scale.set(1.5, 0.3, 0.6);
    if (L.sloth) { const patch = at(ball(0.12, 0xa87848, 10), sx * 0.19, 0.02, 0.4); patch.scale.set(1.3, 0.9, 0.5); head.add(patch); eye.position.z = 0.47; }
    const blush = at(ball(0.07, 0xff9fb0, 8), sx * 0.3, -0.12, 0.38); blush.scale.set(1, 0.6, 0.4); head.add(blush);
  }
  const mouth = at(ball(0.05, L.sloth ? 0x5a3a22 : 0xe0607a, 8), 0, -0.13, 0.46); mouth.scale.set(1.2, 0.7, 0.5); head.add(mouth);
  if (L.petals) [[0, 0.5, 0xcdf7c4], [1.25, 0.25, 0xffdcc6], [2.3, -0.2, 0xffdcc6], [-1.25, 0.25, 0xcdf7c4], [-2.3, -0.2, 0xcdf7c4]].forEach(([a, , c]) => { const p = at(ball(0.3, c, 14), Math.sin(a) * 0.48, Math.cos(a) * 0.44, -0.12); head.add(p); });
  if (L.flame) { head.add(at(cone(0.3, 0.5, 0xff8a66, 12), 0, 0.55, 0)); const mark = at(ball(0.1, 0xffc79a, 8), 0, 0.5, 0.27); mark.scale.set(1, 1.3, 0.3); g.add(mark); }
  if (L.latte) { const foam = ball(0.42, 0xd9a86c, 16); foam.scale.set(1, 0.35, 1); foam.position.y = 0.36; head.add(foam); g.add(at(cyl(0.09, 0.07, 0.12, 0xffffff, 10), 0, 0.6, 0.3)); }
  // 파티 소품
  if (hat === 1) { const cap = at(cone(0.3, 0.5, 0xe7000b, 14), 0.06, 0.62, 0); cap.rotation.z = -0.3; head.add(cap, at(ball(0.09, 0xffffff, 10), 0.2, 0.86, 0)); const brim = at(cyl(0.34, 0.34, 0.1, 0xffffff, 16), 0, 0.4, 0); head.add(brim); }
  if (hat === 2) { const sc = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 8, 20), mat(0xe7000b)); sc.rotation.x = Math.PI / 2; sc.position.y = 0.78; g.add(sc, at(box(0.12, 0.3, 0.06, 0xe7000b), 0.16, 0.62, 0.26)); }
  if (hat === 3) { head.add(at(cone(0.2, 0.5, 0xffd84d, 12), 0, 0.66, 0), at(ball(0.07, 0xff5d73, 8), 0, 0.92, 0)); }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
  const inner = group(body, legL, legR, armL, armR, head);
  g.add(shadow, inner);
  g.userData = { inner, head, legL, legR, armL, armR, emote: null };
  return g;
}

/* ---------- 방과 가구. 소품마다 userData.item(답)을 달아 둬요 ---------- */
function buildRoom(scene, props, members, pickables) {
  const by = (kind) => props.filter((p) => p.prop === kind);
  const colorOf = (id) => MEMBER_COLORS[Math.max(0, members.findIndex((m) => m.id === id)) % MEMBER_COLORS.length];
  const tag = (obj, kind, items) => { obj.userData.kind = kind; obj.userData.items = items; pickables.push(obj); return obj; };

  // 바닥과 벽
  const floor = at(box(HALF_X * 2, 0.2, HALF_Z * 2, 0xd9a86c), 0, -0.1, 0); floor.userData.floor = true; scene.add(floor);
  for (let i = -5; i <= 5; i += 2) scene.add(at(box(0.04, 0.01, HALF_Z * 2, 0xc4935a), i, 0.006, 0));
  scene.add(at(box(HALF_X * 2, 5, 0.2, 0xf3e6cc), 0, 2.5, -HALF_Z - 0.1), at(box(0.2, 5, HALF_Z * 2, 0xeadcc0), -HALF_X - 0.1, 2.5, 0), at(box(0.2, 5, HALF_Z * 2, 0xeadcc0), HALF_X + 0.1, 2.5, 0));
  scene.add(at(box(HALF_X * 2, 0.25, 0.06, 0xb98552), 0, 0.12, -HALF_Z + 0.03));
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 40), mat(0xe2725b)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.012, 0.8); scene.add(rug);
  const rug2 = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.05, 40), mat(0xfff0d0)); rug2.rotation.x = -Math.PI / 2; rug2.position.set(0, 0.016, 0.8); scene.add(rug2);
  // 줄 전구
  for (let i = 0; i < 16; i++) { const x = -5.6 + i * 0.75; const b = at(ball(0.09, [0xff5d73, 0xffd84d, 0x7ccf00, 0x4aa3ff][i % 4], 8), x, 4.3 - Math.sin((i / 15) * Math.PI) * 0.35, -HALF_Z + 0.15); b.material = new THREE.MeshBasicMaterial({ color: b.material.color }); scene.add(b); }

  // 1 📷 벽 액자: 뒷벽 위쪽에 한 사람에 한 장
  const frames = by("frame");
  frames.forEach((it, i) => {
    const x = (i - (frames.length - 1) / 2) * Math.min(2, 10 / Math.max(1, frames.length));
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.82), new THREE.MeshBasicMaterial({ color: colorOf(it.owner) }));
    const f = group(box(1.3, 1.02, 0.08, 0x6b4a3a), at(pic, 0, 0, 0.05)); f.position.set(x, 3.25, -HALF_Z + 0.08); f.rotation.z = (i % 2 ? 1 : -1) * 0.03;
    f.userData.pic = pic; tag(f, "frame", [it]); scene.add(f);
  });

  // 10 💌 벽난로 + 양말(타임캡슐)
  const fire = group(box(2.6, 1.7, 0.7, 0xb5553c), at(box(1.5, 1.0, 0.5, 0x2a1a14), 0, -0.3, 0.14), at(box(3.0, 0.16, 0.9, 0x6b4a3a), 0, 0.93, 0));
  const flame = at(cone(0.3, 0.7, 0xffb347, 10), 0, -0.45, 0.25); flame.material = new THREE.MeshBasicMaterial({ color: 0xffb347 }); fire.add(flame);
  fire.position.set(-1.6, 0.85, -HALF_Z + 0.4); scene.add(fire);
  const glow = new THREE.PointLight(0xff9a4a, 6, 6); glow.position.set(-1.6, 0.8, -HALF_Z + 1.2); scene.add(glow);
  by("stocking").forEach((it, i, arr) => {
    const s = group(at(box(0.2, 0.42, 0.1, colorOf(it.owner)), 0, 0, 0), at(box(0.34, 0.16, 0.1, colorOf(it.owner)), 0.07, -0.26, 0), at(box(0.24, 0.1, 0.12, 0xffffff), 0, 0.22, 0));
    s.position.set(-1.6 + (i - (arr.length - 1) / 2) * 0.42, 1.5, -HALF_Z + 0.9); tag(s, "stocking", [it]); scene.add(s);
  });

  // 7 ▶️ TV
  const tv = group(at(box(2.4, 0.5, 0.6, 0x6b4a3a), 0, 0.25, 0), at(box(2.1, 1.25, 0.1, 0x18181b), 0, 1.25, 0));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.05), new THREE.MeshBasicMaterial({ color: by("tv").length ? 0x6aa8ff : 0x27272a })); screen.position.set(0, 1.25, 0.06); tv.add(screen);
  tv.position.set(3.4, 0, -HALF_Z + 0.5); tag(tv, "tv", by("tv")); scene.add(tv);

  // 3 🗨️ 소파와 말풍선 쿠션
  const sofa = group(at(box(3, 0.5, 1.1, 0x4a6fa5), 0, 0.4, 0), at(box(3, 0.8, 0.3, 0x3f5f8f), 0, 0.85, 0.5), at(box(0.3, 0.7, 1.1, 0x3f5f8f), -1.5, 0.55, 0), at(box(0.3, 0.7, 1.1, 0x3f5f8f), 1.5, 0.55, 0));
  sofa.position.set(3.4, 0, -1.3); scene.add(sofa);
  by("cushion").forEach((it, i, arr) => {
    const c = at(box(0.5, 0.42, 0.18, colorOf(it.owner)), 3.4 + (i - (arr.length - 1) / 2) * 0.62, 0.88, -1.02); c.rotation.x = -0.25;
    c.add(at(ball(0.07, 0xffffff, 8), -0.1, 0.02, 0.1), at(ball(0.07, 0xffffff, 8), 0.1, 0.02, 0.1));
    tag(c, "cushion", [it]); scene.add(c);
  });

  // 8 ✍️ 트리와 오너먼트, 9 💬 선물 상자
  const tree = group(at(cyl(0.16, 0.2, 0.5, 0x7a4b2a), 0, 0.25, 0), at(cone(1.25, 1.3, 0x2f7d3b, 18), 0, 1.0, 0), at(cone(1.0, 1.2, 0x379447, 18), 0, 1.75, 0), at(cone(0.7, 1.0, 0x43a853, 18), 0, 2.45, 0));
  const top = at(ball(0.16, 0xffd84d, 10), 0, 3.05, 0); top.material = new THREE.MeshBasicMaterial({ color: 0xffd84d }); tree.add(top);
  tree.position.set(-4.3, 0, -3.5); scene.add(tree);
  by("ornament").forEach((it, i) => {
    const a = i * 2.1 + 0.6, yy = 0.9 + (i % 4) * 0.5, r = 1.02 - (i % 4) * 0.2;
    const o = at(ball(0.15, colorOf(it.owner), 12), -4.3 + Math.sin(a) * r, yy, -3.5 + Math.abs(Math.cos(a)) * r); tag(o, "ornament", [it]); scene.add(o);
  });
  by("gift").forEach((it, i) => {
    const c = colorOf(it.owner);
    const gft = group(box(0.5, 0.42, 0.5, c), at(box(0.52, 0.08, 0.12, 0xffffff), 0, 0.2, 0), at(box(0.12, 0.44, 0.52, 0xffffff), 0, 0, 0), at(ball(0.09, 0xffffff, 8), 0, 0.28, 0));
    gft.position.set(-3.3 + (i % 3) * 0.65, 0.21, -2.3 + Math.floor(i / 3) * 0.6); gft.rotation.y = i * 0.5; tag(gft, "gift", [it]); scene.add(gft);
  });

  // 4 🗓️ 왼쪽 벽 달력
  const cal = group(box(0.06, 1.5, 1.3, 0xffffff), at(box(0.07, 0.3, 1.3, 0xff6b6b), 0, 0.6, 0));
  by("calendar").forEach((it, i) => cal.add(at(box(0.08, 0.2, 0.2, colorOf(it.owner)), 0.01, 0.2 - Math.floor(i / 4) * 0.3, -0.45 + (i % 4) * 0.3)));
  cal.position.set(-HALF_X + 0.05, 2.5, -1.6); tag(cal, "calendar", by("calendar")); scene.add(cal);

  // 6 🤖 책상 위 작은 로봇
  const desk = group(at(box(1.1, 0.1, 2.2, 0x8a5f48), 0, 0.95, 0), at(box(0.1, 0.95, 0.1, 0x6b4a3a), -0.45, 0.47, -1), at(box(0.1, 0.95, 0.1, 0x6b4a3a), -0.45, 0.47, 1), at(box(0.1, 0.95, 0.1, 0x6b4a3a), 0.45, 0.47, -1), at(box(0.1, 0.95, 0.1, 0x6b4a3a), 0.45, 0.47, 1));
  desk.position.set(-HALF_X + 0.7, 0, 1.8); scene.add(desk);
  const robot = group(at(box(0.5, 0.45, 0.4, 0xcfd6e6), 0, 0.22, 0), at(box(0.4, 0.34, 0.34, 0xe6ebf5), 0, 0.62, 0), at(cyl(0.02, 0.02, 0.2, 0x9aa3b5, 6), 0, 0.88, 0), at(ball(0.06, 0xff5d73, 8), 0, 1.0, 0));
  for (const sx of [-1, 1]) { const e = at(ball(0.06, 0x3fb950, 8), 0.18, 0.64, sx * 0.09); e.material = new THREE.MeshBasicMaterial({ color: 0x3fb950 }); robot.add(e); }
  robot.position.set(-HALF_X + 0.7, 1.0, 1.8); tag(robot, "robot", by("robot")); scene.add(robot);

  // 2 🎵 턴테이블 (노래는 틀지 않고 제목만 보여 줘요)
  const side = group(at(box(1.0, 0.8, 1.0, 0x8a5f48), 0, 0.4, 0), at(box(0.8, 0.12, 0.8, 0x27272a), 0, 0.86, 0));
  const disc = at(cyl(0.32, 0.32, 0.03, 0x111111, 24), 0, 0.94, 0); const label = at(cyl(0.1, 0.1, 0.04, 0xff5d73, 16), 0, 0.95, 0); side.add(disc, label);
  side.position.set(HALF_X - 0.7, 0, -3.2); tag(side, "turntable", by("turntable")); scene.add(side);

  // 5 👟 현관과 운동화
  scene.add(at(box(0.08, 3.2, 1.6, 0x7a4b2a), HALF_X - 0.02, 1.6, 1.8), at(ball(0.08, 0xffd84d, 8), HALF_X - 0.1, 1.5, 1.2), at(box(1.0, 0.03, 1.8, 0x7f8ea3), HALF_X - 0.65, 0.02, 1.8));
  const shoes = new THREE.Group();
  (by("shoes").length ? by("shoes") : []).forEach((it, i) => { for (const sz of [-0.12, 0.12]) shoes.add(at(box(0.36, 0.14, 0.16, colorOf(it.owner)), 0, 0.09, (i - (by("shoes").length - 1) / 2) * 0.5 + sz)); });
  shoes.position.set(HALF_X - 0.65, 0, 1.8); tag(shoes, "shoes", by("shoes")); scene.add(shoes);

  return { flame, glow, disc: label, screen, top };
}
// 걸어서 지나갈 수 없는 곳 (원)
const BLOCKS = [[-4.3, -3.5, 1.2], [3.4, -1.3, 1.5], [-1.6, -4.5, 1.2], [3.4, -4.5, 1.2], [-5.3, 1.8, 0.9], [5.3, -3.2, 0.8]];

export async function openParty(roomId, { onExit } = {}) {
  let data;
  try { data = await api({ id: roomId, party: 1 }, { roomId }); } catch (e) { toast(e.message); return null; }
  const { props, members, me } = data;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 화면 틀 ---------- */
  const canvas = h("canvas", { class: "pt-canvas", "aria-label": `${data.room.name} 파티 방. 방향키나 조이스틱으로 움직이고, 소품을 누르면 친구들의 답이 보여요.`, tabindex: "0" });
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" }); }
  catch { toast("이 브라우저에서는 3D 파티 방을 열 수 없어요. 다른 브라우저로 열어 주세요."); return null; }
  let lite = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x191736);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
  scene.add(new THREE.AmbientLight(0xfff1dd, 1.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(3, 8, 6); scene.add(sun);
  const pickables = [];
  const fx = buildRoom(scene, props, members, pickables);
  // 액자에 사진 걸기
  pickables.filter((o) => o.userData.kind === "frame" && o.userData.items[0].photo).forEach((f) => {
    const it = f.userData.items[0];
    photo(roomId, it.card, it.owner).then((d) => { if (!d) return; new THREE.TextureLoader().load(d, (tex) => { tex.colorSpace = THREE.SRGBColorSpace; f.userData.pic.material = new THREE.MeshBasicMaterial({ map: tex }); }); }).catch(() => {});
  });

  const who = h("span", { class: "pt-who" }, "나 혼자 있어요");
  const joy = h("div", { class: "pt-joy", "aria-hidden": "true" }, h("i", {}));
  const actBar = h("div", { class: "pt-acts", role: "group", "aria-label": "행동" }, ACTS.map(([k, emo, label]) => h("button", { type: "button", onclick: () => doAct(k) }, h("span", { "aria-hidden": "true" }, emo), label)));
  const top = h("div", { class: "pt-top" },
    h("button", { class: "icon-btn pt-btn", "aria-label": "방으로 돌아가기", onclick: () => close() }, icon.back(22)),
    h("div", { class: "pt-title" }, h("b", {}, data.room.name), who),
    h("div", { class: "pt-tools" },
      h("button", { class: "pt-tool", type: "button", onclick: () => quiz() }, icon.spark(18), "퀴즈"),
      h("button", { class: "pt-tool", type: "button", onclick: () => snap() }, icon.photo(18), "사진"),
      h("button", { class: "pt-tool", type: "button", onclick: () => dress() }, icon.heart(18), "꾸미기")));
  const hint = h("p", { class: "pt-hint" }, "바닥을 누르거나 조이스틱으로 움직여요 · 소품을 눌러 보세요");
  const stage = h("div", { class: "pt-stage", role: "dialog", "aria-modal": "true", "aria-label": "파티 방" }, canvas, top, hint, joy, actBar);
  document.body.append(stage);
  document.body.classList.add("lock");
  setTimeout(() => hint.classList.add("gone"), 6000);

  /* ---------- 사람들 ---------- */
  const avatars = new Map(); // id → { g, tx, tz, try, act, actAt, walking }
  function addAvatar(m, x, z) {
    const g = makeBuddy(m.look, m.hat);
    const label = textSprite(m.name, { size: 40, bg: m.id === me.id ? "rgba(187,244,81,.95)" : "rgba(9,9,11,.7)", color: m.id === me.id ? "#09090b" : "#ffffff" });
    label.position.y = 2.2; g.add(label);
    g.position.set(x, 0, z); scene.add(g);
    const a = { id: m.id, g, look: m.look, hat: m.hat, name: m.name, tx: x, tz: z, try: 0, actAt: 0, act: "", actT: 9, walking: false };
    avatars.set(m.id, a); return a;
  }
  function removeAvatar(id) { const a = avatars.get(id); if (a) { scene.remove(a.g); avatars.delete(id); } }
  const mine = addAvatar(me, 0, 2.6);
  const keys = new Set(); let joyV = { x: 0, z: 0 }, goal = null;

  /* ---------- 행동 ---------- */
  const bits = []; // 폭죽·하트 조각
  function emote(a, text) {
    if (a.emote) a.g.remove(a.emote);
    a.emote = textSprite(text, { size: 72, bg: "", scale: 1.3 }); a.emote.position.y = 2.75; a.g.add(a.emote);
  }
  function play(a, act) {
    a.act = act; a.actT = 0;
    emote(a, act === "cheers" ? "🥂 짠!" : act === "dance" ? "💃" : act === "pop" ? "🎉" : "🎁");
    if ((act === "pop" || act === "gift") && !lite && !reduce) {
      const n = act === "pop" ? 26 : 8;
      for (let i = 0; i < n; i++) {
        const m = act === "pop" ? box(0.09, 0.09, 0.02, MEMBER_COLORS[i % MEMBER_COLORS.length]) : ball(0.08, 0xff5d73, 6);
        m.position.set(a.g.position.x, 1.6, a.g.position.z);
        const sp = act === "pop" ? 3.4 : 1.2, ang = Math.random() * Math.PI * 2;
        bits.push({ m, vx: Math.cos(ang) * sp * Math.random(), vy: 3 + Math.random() * 3, vz: Math.sin(ang) * sp * Math.random(), life: 1.8 });
        scene.add(m);
      }
    }
  }
  function doAct(k) { mine.actAt = Date.now(); play(mine, k); track("party_action"); sync(); }

  /* ---------- 소품 보기 ---------- */
  function showItems(kind, items) {
    track("party_item_view");
    const s = sheet({ title: PROP_TITLE[kind] || "소품", sub: items.length ? `${items[0].emoji} ${items[0].title}` : "" });
    if (!items.length) { s.body.append(h("p", { class: "muted" }, "아직 이 소품에 걸린 답이 없어요.")); return; }
    for (const it of items) {
      const boxEl = h("div", { class: "answer" }, h("div", { class: "answer-head" }, h("b", {}, kind === "gift" ? `${it.name}의 선물` : it.name)));
      if (it.locked) boxEl.append(h("p", { class: "muted" }, `내년의 ${it.name}에게 쓴 한 줄이 들어 있어요. 내년 연말에 열리는 타임캡슐이에요.`));
      else {
        if (it.photo) { const ph = h("div", { class: "answer-photo loading-ph" }); boxEl.append(ph); photo(roomId, it.card, it.owner).then((d) => { if (d) ph.replaceChildren(h("img", { src: d, alt: `${it.name}님이 올린 사진` })); ph.classList.remove("loading-ph"); }).catch(() => ph.remove()); }
        if (it.text) boxEl.append(h("p", { class: "answer-text" }, it.text));
        if (kind === "turntable") boxEl.append(h("p", { class: "muted" }, "노래는 틀지 않고 제목만 보여 줘요."));
      }
      s.body.append(boxEl);
    }
  }

  /* ---------- 퀴즈: 누구의 답일까? ---------- */
  function quiz() {
    const pool = props.filter((p) => p.text && !p.locked && p.owner !== me.id && p.prop !== "gift");
    if (pool.length < 1 || members.length < 3) return toast(members.length < 3 ? "퀴즈는 3명 이상인 방에서 할 수 있어요." : "아직 퀴즈로 낼 친구들의 답이 없어요.");
    const rounds = [...pool].sort(() => Math.random() - 0.5).slice(0, 5);
    let n = 0, score = 0;
    const s = sheet({ title: "누구의 답일까?", sub: "방에 걸린 답 하나를 보고, 누구의 답인지 맞혀 보세요." });
    const draw = () => {
      if (n >= rounds.length) {
        track("party_quiz_done");
        s.body.replaceChildren(h("div", { class: "quiz-end" }, h("b", {}, `${rounds.length}문제 중 ${score}개 맞혔어요`), h("p", { class: "muted" }, score === rounds.length ? "친구들을 정말 잘 아네요!" : "방을 돌아다니며 소품을 눌러 보면 더 잘 알게 돼요.")),
          h("button", { class: "btn lg primary block", onclick: () => s.close() }, "파티로 돌아가기"));
        return;
      }
      const q = rounds[n];
      const others = members.filter((m) => m.id !== me.id);
      const choices = [others.find((m) => m.id === q.owner), ...others.filter((m) => m.id !== q.owner).sort(() => Math.random() - 0.5)].slice(0, 4).sort(() => Math.random() - 0.5);
      const note = h("p", { class: "quiz-note", role: "status" });
      const btns = choices.map((m) => h("button", { class: "btn lg secondary block", onclick: (e) => {
        const ok = m.id === q.owner, picked = e.currentTarget; if (ok) score++;
        btns.forEach((b, i) => { b.disabled = true; if (choices[i].id === q.owner) b.classList.add("right"); else if (b === picked) b.classList.add("wrong"); });
        note.textContent = ok ? "맞았어요!" : `${q.name}의 답이었어요.`;
        setTimeout(() => { n++; draw(); }, 1300);
      } }, m.name));
      s.body.replaceChildren(h("p", { class: "muted" }, `${n + 1} / ${rounds.length} · ${q.emoji} ${q.title}`), h("blockquote", { class: "quiz-q" }, q.text), ...btns, note);
    };
    draw();
  }

  /* ---------- 꾸미기: 파티 소품 하나 ---------- */
  function dress() {
    const s = sheet({ title: "파티 소품 고르기", sub: "내 캐릭터에 하나만 씌울 수 있어요. 캐릭터는 홈에서 바꿔요." });
    s.body.append(h("div", { class: "pt-hats", role: "radiogroup", "aria-label": "파티 소품" }, HAT_NAMES.map((name, i) => h("button", { type: "button", role: "radio", "aria-checked": String(i === mine.hat), class: "btn lg secondary", onclick: async () => {
      s.close();
      const x = mine.g.position.x, z = mine.g.position.z, ry = mine.g.rotation.y;
      removeAvatar(me.id); me.hat = i; const a = addAvatar(me, x, z); a.g.rotation.y = ry; Object.assign(mine, a); avatars.set(me.id, mine);
      try { await api(null, { roomId, body: { action: "look", roomId, hat: i } }); } catch { /* 다음에 */ }
    } }, name))),
      h("label", { class: "check" }, h("input", { type: "checkbox", checked: lite ? true : null, onchange: (e) => setLite(e.target.checked) }), h("span", {}, "가벼운 모드 ", h("span", { class: "muted" }, "화면이 끊기면 켜 주세요. 폭죽 조각을 끄고 덜 선명하게 그려요."))));
  }
  function setLite(v) { lite = v; renderer.setPixelRatio(v ? 1 : Math.min(devicePixelRatio || 1, 2)); resize(); }

  /* ---------- 기념사진 ---------- */
  async function snap() {
    renderer.render(scene, camera);
    const shot = document.createElement("canvas"); shot.width = canvas.width; shot.height = canvas.height;
    const g = shot.getContext("2d"); g.drawImage(canvas, 0, 0);
    const bar = Math.round(shot.height * 0.09);
    g.fillStyle = "rgba(9,9,11,.6)"; g.fillRect(0, shot.height - bar, shot.width, bar);
    g.fillStyle = "#ffffff"; g.font = `700 ${Math.round(bar * 0.38)}px "Pretendard Variable", Pretendard, sans-serif`; g.textBaseline = "middle";
    g.fillText(`${data.room.name} · 2026 파티 방`, bar * 0.4, shot.height - bar / 2);
    g.fillStyle = "#bbf451"; g.textAlign = "right"; g.fillText("그로잇", shot.width - bar * 0.4, shot.height - bar / 2);
    const blob = await new Promise((r) => shot.toBlob(r, "image/jpeg", 0.9));
    if (!blob) return toast("사진을 만들지 못했어요.");
    track("party_photo_save");
    const file = new File([blob], `growit-party-${data.room.name}.jpg`, { type: "image/jpeg" });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "파티 방 기념사진" }); return; } } catch { /* 닫으면 내려받기로 */ }
    const url = URL.createObjectURL(file); const a = h("a", { href: url, download: file.name }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000); toast("기념사진을 저장했어요");
  }

  /* ---------- 입력 ---------- */
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let down = null;
  canvas.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10 || performance.now() - down.t > 500) { down = null; return; }
    down = null;
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(scene.children, true).find((x) => !x.object.isSprite);
    if (!hit) return;
    let o = hit.object; while (o && !o.userData.kind && !o.userData.floor) o = o.parent;
    if (o && o.userData.kind) return showItems(o.userData.kind, o.userData.items);
    goal = { x: THREE.MathUtils.clamp(hit.point.x, -HALF_X + 0.6, HALF_X - 0.6), z: THREE.MathUtils.clamp(hit.point.z, -HALF_Z + 0.9, HALF_Z - 0.4) };
  });
  const onKeyDown = (e) => { if (e.key === "Escape" && !document.querySelector(".sheet-back")) return close(); if (document.querySelector(".sheet-back")) return; const k = e.key.toLowerCase(); if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(k)) { keys.add(k); goal = null; e.preventDefault(); } };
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

  /* ---------- 같이 접속: 자리 주고받기 ---------- */
  let closed = false, syncing = false, timer = 0;
  async function sync() {
    if (closed || syncing || document.hidden) return;
    syncing = true;
    try {
      const r = await api(null, { roomId, body: { action: "party_sync", roomId, x: mine.g.position.x, z: mine.g.position.z, ry: mine.g.rotation.y, act: mine.act, actAt: mine.actAt } });
      const seen = new Set();
      for (const o of r.others) {
        seen.add(o.id);
        let a = avatars.get(o.id);
        const m = members.find((x) => x.id === o.id) || { id: o.id, name: "친구" };
        if (a && (a.look !== o.look || a.hat !== o.hat)) { removeAvatar(o.id); a = null; }
        if (!a) a = addAvatar({ ...m, look: o.look, hat: o.hat }, o.x, o.z);
        a.tx = o.x; a.tz = o.z; a.try = o.ry;
        if (o.actAt && o.actAt !== a.actAt) { const fresh = r.now - o.actAt < 6000; a.actAt = o.actAt; if (fresh && o.act) play(a, o.act); }
      }
      for (const id of [...avatars.keys()]) if (id !== me.id && !seen.has(id)) removeAvatar(id);
      const n = avatars.size;
      who.textContent = n > 1 ? `지금 ${n}명이 같이 있어요` : "지금은 나 혼자 있어요";
    } catch { /* 다음에 다시 */ }
    syncing = false;
  }
  timer = setInterval(sync, SYNC_MS); sync();

  /* ---------- 그리기 ---------- */
  function resize() {
    const w = stage.clientWidth, hh = stage.clientHeight;
    renderer.setSize(w, hh, false); camera.aspect = w / Math.max(1, hh); camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize); resize();
  const camPos = new THREE.Vector3(0, 6, 11), look = new THREE.Vector3();
  let prev = 0, raf = 0, t = 0;
  function pushOut(p) {
    for (const [bx, bz, br] of BLOCKS) { const dx = p.x - bx, dz = p.z - bz, d = Math.hypot(dx, dz); if (d < br && d > 0.001) { p.x = bx + (dx / d) * br; p.z = bz + (dz / d) * br; } }
    p.x = THREE.MathUtils.clamp(p.x, -HALF_X + 0.6, HALF_X - 0.6); p.z = THREE.MathUtils.clamp(p.z, -HALF_Z + 0.9, HALF_Z - 0.4);
  }
  function animate(a, dt) {
    const u = a.g.userData, speed = a.walking ? 9 : 2.4;
    a.actT += dt;
    const dancing = a.act === "dance" && a.actT < 3.2, cheering = a.act === "cheers" && a.actT < 2.2;
    const bob = reduce ? 0 : a.walking ? Math.abs(Math.sin(t * speed)) * 0.07 : Math.sin(t * speed) * 0.015;
    u.inner.position.y = bob + (dancing && !reduce ? Math.abs(Math.sin(a.actT * 7)) * 0.22 : 0);
    u.inner.rotation.y = dancing && !reduce ? Math.sin(a.actT * 5) * 0.9 : 0;
    u.legL.position.z = a.walking && !reduce ? Math.sin(t * speed) * 0.12 : 0; u.legR.position.z = -u.legL.position.z;
    u.armR.position.y = cheering ? 1.0 : 0.56; u.armR.position.x = cheering ? 0.42 : 0.36;
    u.armL.position.y = dancing ? 0.9 + Math.sin(a.actT * 7) * 0.1 : 0.56;
    if (a.emote && a.actT > 2.6) { a.g.remove(a.emote); a.emote = null; }
  }
  let loop = 0; // 그리기 고리 번호: 다시 시작하면 예전 고리는 스스로 멈춰요(겹쳐 돌지 않게)
  function tick(now, id = loop) {
    if (closed || id !== loop) return;
    const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0; prev = now; t += dt;
    // 내 움직임
    let vx = joyV.x + (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0);
    let vz = joyV.z + (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0);
    const p = mine.g.position;
    if (goal && !vx && !vz) { const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz); if (d < 0.12) goal = null; else { vx = dx / d; vz = dz / d; } }
    const len = Math.hypot(vx, vz);
    mine.walking = len > 0.05;
    if (mine.walking) {
      const k = Math.min(1, len) / len, before = { x: p.x, z: p.z };
      p.x += vx * k * 3.2 * dt; p.z += vz * k * 3.2 * dt; pushOut(p);
      if (goal && dt > 0 && Math.hypot(p.x - before.x, p.z - before.z) < 0.004) goal = null; // 가구에 막히면 멈춰요
      mine.g.rotation.y = Math.atan2(vx, vz);
    }
    animate(mine, dt);
    // 친구들: 받은 자리로 부드럽게
    for (const a of avatars.values()) {
      if (a === mine) continue;
      const q = a.g.position, dx = a.tx - q.x, dz = a.tz - q.z, d = Math.hypot(dx, dz);
      a.walking = d > 0.06;
      if (a.walking) { const stepLen = Math.min(d, Math.max(3.2, d * 2.2) * dt); q.x += (dx / d) * stepLen; q.z += (dz / d) * stepLen; a.g.rotation.y = Math.atan2(dx, dz); }
      else a.g.rotation.y += (a.try - a.g.rotation.y) * Math.min(1, dt * 6);
      animate(a, dt);
    }
    // 조각들
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; b.vy -= 7 * dt; b.m.position.x += b.vx * dt; b.m.position.y = Math.max(0.05, b.m.position.y + b.vy * dt); b.m.position.z += b.vz * dt; b.m.rotation.x += dt * 6; if (b.life <= 0) { scene.remove(b.m); bits.splice(i, 1); } }
    // 방의 작은 움직임
    if (!reduce) { fx.flame.scale.y = 1 + Math.sin(t * 9) * 0.15; fx.glow.intensity = 6 + Math.sin(t * 11) * 1.2; fx.disc.rotation.y += dt * 2; fx.top.scale.setScalar(1 + Math.sin(t * 3) * 0.12); }
    // 카메라: 뒤쪽 위에서 따라가요
    const portrait = camera.aspect < 0.8;
    camPos.lerp(new THREE.Vector3(p.x * 0.75, portrait ? 5.8 : 5.2, p.z + (portrait ? 8.2 : 7.6)), reduce ? 1 : Math.min(1, dt * 4));
    camera.position.copy(camPos); look.set(p.x * 0.85, 1.1, p.z - 1.2); camera.lookAt(look);
    renderer.render(scene, camera);
    raf = requestAnimationFrame((n) => tick(n, id));
  }
  // 탭이 뒤로 가면 그리기와 통신을 멈추고, 돌아오면 이어 가요
  const onVis = () => { cancelAnimationFrame(raf); loop++; prev = 0; if (!document.hidden && !closed) { raf = requestAnimationFrame((n) => tick(n, loop)); sync(); } };
  document.addEventListener("visibilitychange", onVis);
  track("party_enter");
  tick(performance.now()); // 첫 장면을 바로 그리고, 여기서부터 매 프레임 이어져요

  function close() {
    if (closed) return; closed = true;
    clearInterval(timer); cancelAnimationFrame(raf);
    document.removeEventListener("keydown", onKeyDown); document.removeEventListener("keyup", onKeyUp); document.removeEventListener("visibilitychange", onVis);
    removeEventListener("resize", resize);
    renderer.dispose(); stage.remove();
    if (!document.querySelector(".sheet-back")) document.body.classList.remove("lock");
    if (onExit) onExit();
  }
  stage._party = { scene, camera, avatars, pickables, mine }; // 화면 확인용 손잡이
  return { close, setLite };
}
