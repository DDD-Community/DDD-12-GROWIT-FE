// Recap 마을 점토 소품: 손으로 빚은 점토 · 펠트 인형 같은 느낌의 3D 소품을 도형만으로 만들어요(그림 · 모델 파일 없이).
//   · 재료(clay): 빛을 부드럽게 받는 무광 재료 + 아주 작은 오돌토돌 결(펠트 결 무늬). 같은 색은 같은 재료를 같이 써요
//   · 모서리가 둥근 상자(rbox) · 둥근 원기둥(puck) · 화분(pot) · 알약(pill) · 이끼 공(moss) 처럼 둥근 도형만 써요
//   · 불빛(lit) · 번짐(halo)은 빛을 안 받는 재료라 저녁에도 따뜻하게 빛나요
// 마을 집 · 광장 · 소품(town.js)이 이 도구로 만들어져요. 파티 방(party.js) 도형은 그대로예요.
import * as THREE from "/recap/vendor/three.module.min.js";

/* ---------- 재료 ---------- */
let grainTex = null;
function grain() { // 펠트 결: 작은 점을 흩뿌린 회색 판(둥근 도형마다 한 장씩 덮여요)
  if (grainTex) return grainTex;
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"); g.fillStyle = "#808080"; g.fillRect(0, 0, 128, 128);
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 2200; k++) { const v = 100 + rnd() * 70 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 0.6 + rnd() * 1.4, 0, 7); g.fill(); }
  grainTex = new THREE.CanvasTexture(c); grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
  return grainTex;
}
const mats = new Map();
// c = 색, rough = 거칠기(낮으면 반들반들), metal = 금속 느낌, bump = 펠트 결 세기(0이면 매끈)
export function clay(c, { rough = 0.9, metal = 0, bump = 1 } = {}) {
  const k = `${c}|${rough}|${metal}|${bump}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...(bump ? { bumpMap: grain(), bumpScale: bump } : {}) }));
  return mats.get(k);
}
const lits = new Map();
export const litMat = (c) => { if (!lits.has(c)) lits.set(c, new THREE.MeshBasicMaterial({ color: c })); return lits.get(c); };
export const GOLD = { rough: 0.38, metal: 0.55, bump: 0.3 };

/* ---------- 둥근 도형 ---------- */
const geos = new Map();
const cached = (k, make) => { if (!geos.has(k)) geos.set(k, make()); return geos.get(k); };

// 모서리가 둥근 상자: 칸을 모서리 쪽에 몰아 둔 상자를 만든 뒤, 안쪽 상자에서 r 만큼 떨어진 자리로 꼭짓점을 옮겨요(옮긴 방향이 곧 빛 받는 방향)
export function rboxGeo(w, h, d, r = 0.1, seg = 3) {
  r = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  return cached(`rb${w}|${h}|${d}|${r}|${seg}`, () => {
    const N = seg * 2 + 1, geo = new THREE.BoxGeometry(w, h, d, N, N, N);
    const pos = geo.attributes.position, nor = geo.attributes.normal, half = [w / 2, h / 2, d / 2];
    const p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
    const place = (v, hf) => { // 고르게 놓인 칸 → 모서리 r 안쪽에 seg 칸, 가운데는 한 칸
      const k = Math.round(((v + hf) / (2 * hf)) * N);
      if (k <= seg) return -hf + (r * k) / seg;
      if (k >= N - seg) return hf - (r * (N - k)) / seg;
      return v;
    };
    for (let i = 0; i < pos.count; i++) {
      p.set(place(pos.getX(i), half[0]), place(pos.getY(i), half[1]), place(pos.getZ(i), half[2]));
      q.set(THREE.MathUtils.clamp(p.x, -half[0] + r, half[0] - r), THREE.MathUtils.clamp(p.y, -half[1] + r, half[1] - r), THREE.MathUtils.clamp(p.z, -half[2] + r, half[2] - r));
      n.subVectors(p, q);
      if (n.lengthSq() < 1e-10) n.set(nor.getX(i), nor.getY(i), nor.getZ(i)); else n.normalize();
      p.copy(q).addScaledVector(n, r);
      pos.setXYZ(i, p.x, p.y, p.z); nor.setXYZ(i, n.x, n.y, n.z);
    }
    return geo;
  });
}
// 옆에서 본 모양(profile: 아래 → 위 [반지름, 높이])을 돌려 깎은 도형. 모서리 r 만큼 둥글게
function lathe(points, seg = 28) { return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), seg); }
function arc(cx, cy, r, a0, a1, n = 5) { const out = []; for (let k = 0; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return out; }
// 둥근 원기둥(바닥 · 접시 · 방석 · 징검돌): 위 · 아래 가장자리가 둥글어요. 가운데가 y 0
export function puckGeo(R, h, r = 0.08, seg = 28) {
  r = Math.min(r, h / 2, R);
  return cached(`pk${R}|${h}|${r}|${seg}`, () => lathe([[0, -h / 2], ...arc(R - r, -h / 2 + r, r, -Math.PI / 2, 0), ...arc(R - r, h / 2 - r, r, 0, Math.PI / 2), [0, h / 2]], seg));
}
// 화분: 아래가 좁고 위에 두툼한 테두리. 바닥이 y 0
export function potGeo(R, h) {
  return cached(`pt${R}|${h}`, () => {
    const b = R * 0.74, lip = Math.min(0.12, h * 0.22);
    return lathe([[0, 0], ...arc(b - 0.05, 0.05, 0.05, -Math.PI / 2, 0, 3), [R * 0.94, h - lip], ...arc(R, h - lip / 2, lip / 2, -Math.PI / 2, Math.PI / 2, 5), [R * 0.86, h], [R * 0.86, h - 0.04], [0, h - 0.04]], 24);
  });
}
// 트리 한 층: 위가 뾰족하고 아래 끝이 둥글게 말린 고깔
export function tierGeo(R, h) {
  return cached(`tr${R}|${h}`, () => lathe([[0, 0.02], [R * 0.78, 0], ...arc(R * 0.86, 0.1, 0.11, -Math.PI / 2, Math.PI / 2.2, 4), [R * 0.18, h * 0.86], ...arc(0, h * 0.86, R * 0.16, 0, Math.PI / 2, 3)], 26));
}

export const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
export function group(...kids) { const g = new THREE.Group(); kids.flat().forEach((k) => k && g.add(k)); return g; }
const M = (geo, c, o) => new THREE.Mesh(geo, typeof c === "number" ? clay(c, o) : c);
export const rbox = (w, h, d, r, c, o) => M(rboxGeo(w, h, d, r), c, o);
export const puck = (R, h, c, r, o) => M(puckGeo(R, h, r), c, o);
export const pill = (r, len, c, o) => M(cached(`pl${r}|${len}`, () => new THREE.CapsuleGeometry(r, len, 5, 14)), c, o);
export const sph = (r, c, o, seg = 20) => M(cached(`sp${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(10, seg - 6))), c, o);
export const rcyl = (r1, r2, h, c, o, seg = 20) => M(cached(`cy${r1}|${r2}|${h}|${seg}`, () => new THREE.CylinderGeometry(r1, r2, h, seg)), c, o);
export const torus = (R, t, c, arcA = Math.PI * 2, o) => M(cached(`to${R}|${t}|${arcA}`, () => new THREE.TorusGeometry(R, t, 10, 28, arcA)), c, o);

/* ---------- 불빛 번짐(가로등 · 창문 · 별) ---------- */
let haloTex = null;
export function halo(color, size) {
  if (!haloTex) {
    const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(0.35, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); haloTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  s.scale.setScalar(size); s.userData.halo = true; return s;
}

/* ---------- 작은 소품 ---------- */
const WOOD = 0x9a6a45, WOOD_D = 0x6e4a32, TERRA = 0xd27a4a, SOIL = 0x5b3e2c;
export const COLORS = { WOOD, WOOD_D, TERRA, SOIL, CREAM: 0xf4e6cf, MOSS: 0x7fa055, MOSS_L: 0x9dba6a, BRICK: 0xc98a5e, BRICK_D: 0xb3744c, STONE: 0xb9ab98 };

// 이끼 공 덤불: 둥근 공 몇 개를 붙여요(seed 로 모양이 조금씩 달라요)
export function bush(n = 3, r = 0.45, seed = 1, c = COLORS.MOSS) {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const g = new THREE.Group();
  for (let k = 0; k < n; k++) {
    const rr = r * (0.7 + rnd() * 0.45), a = (k / n) * Math.PI * 2 + rnd(), d = k ? r * 0.75 : 0;
    const b = sph(rr, rnd() < 0.5 ? c : COLORS.MOSS_L, { bump: 1.6 }); b.scale.y = 0.85; b.position.set(Math.cos(a) * d, rr * 0.8, Math.sin(a) * d); g.add(b);
  }
  return g;
}
// 화분 식물: 다육이(긴 잎) · 둥근 선인장 · 꽃
export function potPlant(kind = 0, size = 1) {
  const R = 0.28 * size, H = 0.42 * size;
  const g = group(M(potGeo(R, H), TERRA), at(puck(R * 0.84, 0.03, SOIL, 0.01, { bump: 2 }), 0, H - 0.05, 0));
  if (kind === 0) for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, tilt = k ? 0.55 : 0.05, L = (0.32 + (k % 3) * 0.06) * size; const leaf = pill(0.07 * size, L, k % 2 ? 0x8fb35a : 0x7ea24b); leaf.position.set(Math.cos(a) * 0.06 * size, H + L * 0.45, Math.sin(a) * 0.06 * size); leaf.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt); leaf.position.x += Math.cos(a) * L * 0.25 * (tilt > 0.1); leaf.position.z += Math.sin(a) * L * 0.25 * (tilt > 0.1); g.add(leaf); }
  else if (kind === 1) { const c = sph(0.22 * size, 0x86ad5a, { bump: 2 }); c.scale.y = 1.15; c.position.y = H + 0.2 * size; g.add(c, at(sph(0.05 * size, 0xff8fa3), 0, H + 0.46 * size, 0)); }
  else { g.add(at(rcyl(0.015 * size, 0.015 * size, 0.4 * size, 0x6d9a45), 0, H + 0.2 * size, 0)); const fl = new THREE.Group(); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; fl.add(at(sph(0.06 * size, 0xf5a23c), Math.cos(a) * 0.08 * size, 0, Math.sin(a) * 0.08 * size)); } fl.add(at(sph(0.05 * size, 0xb2562a), 0, 0.01, 0)); fl.position.y = H + 0.42 * size; fl.rotation.x = 0.5; g.add(fl); }
  return g;
}
// 둥근 나무: 줄기 + 펠트 공 세 덩이
export function roundTree(h = 1, seed = 1) {
  const g = group(at(rcyl(0.11 * h, 0.15 * h, 1.0 * h, WOOD), 0, 0.5 * h, 0));
  const cs = [[0, 1.45, 0, 0.62], [-0.32, 1.2, 0.12, 0.42], [0.3, 1.25, -0.1, 0.45]];
  cs.forEach(([x, y, z, r], k) => g.add(at(sph(r * h, (seed + k) % 2 ? COLORS.MOSS : COLORS.MOSS_L, { bump: 1.8 }), x * h, y * h, z * h)));
  return g;
}
export const rock = (r = 0.4, c = COLORS.STONE) => { const m = sph(r, c, { bump: 1.2 }, 14); m.scale.set(1.15, 0.62, 0.95); m.position.y = r * 0.3; return m; };
// 둥근 나무 의자
export function stool(c = WOOD) {
  const g = group(at(puck(0.28, 0.1, c, 0.04), 0, 0.62, 0));
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2, l = at(rcyl(0.035, 0.045, 0.62, c, undefined, 8), Math.cos(a) * 0.17, 0.31, Math.sin(a) * 0.17); l.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); g.add(l); }
  g.add(at(torus(0.17, 0.02, c), 0, 0.25, 0)); g.children[g.children.length - 1].rotation.x = Math.PI / 2;
  return g;
}
// 매달린 등: 줄 + 둥근 갓 + 전구(불빛)
export function pendant(len = 0.5, shade = TERRA) {
  const dome = new THREE.Mesh(cached("dome", () => new THREE.SphereGeometry(0.24, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2)), clay(shade)); dome.material.side = THREE.DoubleSide;
  const bulb = at(new THREE.Mesh(cached("bulb", () => new THREE.SphereGeometry(0.08, 12, 8)), litMat(0xffe3a8)), 0, -0.02, 0);
  const g = group(at(rcyl(0.012, 0.012, len, 0x3a2a20, undefined, 6), 0, len / 2, 0), dome, bulb, at(halo(0xffc56b, 1.1), 0, -0.08, 0));
  g.userData.bulb = bulb; return g;
}
// 줄무늬 차양: 위판 + 둥근 물결 가장자리(두 색이 번갈아요). 앞(+z)으로 기울어져요. 가운데 위 끝이 (0, 0, 0)
export function awning(w, c1, c2 = COLORS.CREAM, depth = 0.85) {
  const n = Math.max(4, Math.round(w / 0.42)), sw = w / n, g = new THREE.Group();
  for (let k = 0; k < n; k++) {
    const c = k % 2 ? c2 : c1, x = -w / 2 + sw * (k + 0.5);
    const strip = at(rbox(sw + 0.005, 0.07, depth, 0.03, c), x, 0, depth / 2); g.add(strip);
    const sc = pill(sw / 2 - 0.004, 0.12, c); sc.scale.set(1, 1, 0.55); sc.position.set(x, -0.12, depth - 0.01); g.add(sc); // 물결 한 칸: 세운 알약을 납작하게
  }
  g.rotation.x = 0.42; return g;
}
