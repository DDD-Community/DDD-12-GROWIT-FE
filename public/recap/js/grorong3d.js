// Recap 마을(3D)의 그로롱: 도형으로 만든 캐릭터 대신 실제 그로롱 가족 그림을 마을에 세워요.
//   · 판 하나가 늘 카메라 쪽을 봐요(빌보드). 어느 쪽에서 봐도 그로롱 얼굴이 보여요
//   · 판에는 그때그때 그려요: 4방향 그로롱 그림(앞 · 뒤 · 왼쪽 · 오른쪽)을 나눠 팔다리를 움직여요.
//     카메라를 보면 앞모습, 등을 돌리면 뒷모습, 그 사이는 옆모습. 행동(손 흔들기 · 만세 · 춤)은 팔 각도로
//   · 옛 캐릭터 번호도 가족 10종 중 하나로 바꿔 보여 줘요(방 화면과 같은 캐릭터)
// town.js 의 animate 가 쓰는 자리(inner · head · legL · legR · armL · armR)는 그대로 두어서 다른 코드는 바꾸지 않아도 돼요.
import * as THREE from "/recap/vendor/three.module.min.js";
import { drawGrorong } from "./grorong.js";
import { toFamily, BUDDIES } from "./pixel.js";
import { ball, box, cyl, cone, at, mat } from "./party.js";

const CW = 256, CH = 352, BASE = 338, PX = 284; // 그림판 크기 · 발 자리 · 캐릭터 키(px). 폴짝 뛰어도 머리가 잘리지 않게 위를 넉넉히
export const GRORONG_H = 1.9;                    // 마을에서 캐릭터 키(옛 도형 캐릭터와 같아서 이름표 · 말풍선 자리가 그대로예요)
const U = GRORONG_H / PX;
const UP = new THREE.Vector3(0, 1, 0), tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), yawQ = new THREE.Quaternion();

// 파티 소품(모자 · 목도리 · 고깔): 그림 판에 붙여서 판과 같이 카메라를 봐요
function addHat(head, plane, hat) {
  if (hat === 1) { const cap = at(cone(0.3, 0.5, 0xe7000b, 14), 0.06, 0.62, 0); cap.rotation.z = -0.3; head.add(cap, at(ball(0.09, 0xffffff, 10), 0.2, 0.86, 0), at(cyl(0.34, 0.34, 0.1, 0xffffff, 16), 0, 0.4, 0)); }
  if (hat === 2) { const sc = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 8, 20), mat(0xe7000b)); sc.rotation.x = Math.PI / 2; sc.position.set(0, 0.8, 0.06); plane.add(sc, at(box(0.12, 0.3, 0.06, 0xe7000b), 0.16, 0.64, 0.3)); }
  if (hat === 3) head.add(at(cone(0.2, 0.5, 0xffd84d, 12), 0, 0.66, 0), at(ball(0.07, 0xff5d73, 8), 0, 0.92, 0));
}

/* 리액션 포즈(안녕 · 짠 · 춤 · 폭죽 · 하트): 캐릭터마다 그린 포즈 그림(public/img/grorong/act/<key>-<act>.png, 300×300)
   팔 각도로 흉내 내는 대신 이 그림을 통째로 그리고, 리액션마다 다르게 움직여요(손 흔들기 · 쨍 튀기 · 좌우 춤 · 펑 점프 · 두근두근).
   그림이 아직 안 왔으면 예전처럼 팔 각도로 해요 */
export const POSE_ACTS = ["wave", "cheers", "dance", "pop", "heart"];
const ACT_IMG = {};
function actPose(key, act) {
  if (typeof Image !== "function") return null;
  const id = `${key}-${act}`;
  let r = ACT_IMG[id];
  if (!r) {
    r = ACT_IMG[id] = { ready: false };
    const img = new Image();
    img.onload = () => { // 발끝 줄 · 발 가운데 · 키(투명하지 않은 칸)를 한 번 재요
      try {
        const w = img.naturalWidth, h = img.naturalHeight, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, w, h).data, on = (i, j) => d[(j * w + i) * 4 + 3] > 40;
        let top = -1, bot = -1;
        for (let j = 0; j < h && top < 0; j++) for (let i = 0; i < w; i++) if (on(i, j)) { top = j; break; }
        for (let j = h - 1; j >= 0 && bot < 0; j--) { let n = 0; for (let i = 0; i < w; i++) if (on(i, j)) n++; if (n >= 6) bot = j; }
        // 발 가운데: 발끝에서 조금 위(키의 8%) 줄들의 칠해진 칸 평균
        let sum = 0, cnt = 0; for (let j = Math.round(bot - (bot - top) * 0.08); j <= bot; j++) for (let i = 0; i < w; i++) if (on(i, j)) { sum += i; cnt++; }
        Object.assign(r, { img, top, bot, cx: cnt ? sum / cnt : w / 2, ready: bot > top });
      } catch { r.failed = true; }
    };
    img.onerror = () => { r.failed = true; };
    img.src = `/recap/img/grorong/act/${id}.png`;
  }
  return r.ready ? r : null;
}
// 리액션별 움직임: e = 시작하고 지난 초. 돌려주는 값 { lift(px), rot(라디안, 발 기준), sx, sy(늘였다 줄이기), flip }
function actMotion(act, e) {
  if (e < 0) return { lift: 0, rot: 0, sx: 1, sy: 1, flip: false }; // 움직임 줄이기: 포즈만
  const pop = e < 0.14 ? 1 - Math.sin((e / 0.14) * Math.PI) * 0.12 : 1; // 포즈가 바뀌는 순간 살짝 눌렸다 펴져요
  let lift = 0, rot = 0, sx = 1, sy = pop, flip = false;
  if (act === "wave") { rot = Math.sin(e * 7) * 0.07; lift = Math.abs(Math.sin(e * 7)) * 4; }
  else if (act === "cheers") { const b = Math.abs(Math.sin(e * 8.5)); lift = b * 26; sy *= 1 + (b - 0.5) * 0.08; sx = 2 - sy; rot = Math.sin(e * 8.5) * 0.05; }
  else if (act === "dance") { const s = Math.sin(e * 6.5); rot = s * 0.16; lift = Math.abs(Math.cos(e * 6.5)) * 18; flip = s < 0; }
  else if (act === "pop") {
    const c = e % 1.1; // 쪼그렸다가 펑! 뛰어올라 착지(두 번)
    if (c < 0.22) { const k = Math.sin((c / 0.22) * Math.PI); sy = 1 - k * 0.2; sx = 1 + k * 0.14; }
    else if (c < 0.82) { const k = (c - 0.22) / 0.6; lift = Math.sin(k * Math.PI) * 60; sy = 1 + Math.sin(k * Math.PI) * 0.08 * (k < 0.5 ? 1 : 0.3); sx = 2 - sy; rot = Math.sin(k * Math.PI * 2) * 0.06; }
    else { const k = Math.sin(((c - 0.82) / 0.28) * Math.PI); sy = 1 - k * 0.12; sx = 1 + k * 0.08; }
  }
  else if (act === "heart") { const beat = Math.pow(Math.max(0, Math.sin(e * 7)), 4); sx = sy = 1 + beat * 0.06; rot = Math.sin(e * 2.6) * 0.06; lift = beat * 5; }
  return { lift, rot, sx, sy: sy * (act === "cheers" ? 1 : pop), flip };
}

export function makeGrorong3d(look, hat) {
  const fam = BUDDIES[toFamily(look)], famKey = fam && fam.family ? fam.key.slice(2) : "";
  const lk = toFamily(look);
  const c = document.createElement("canvas"); c.width = CW; c.height = CH;
  const g2 = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(CW * U, CH * U); geo.translate(0, (CH * U) / 2 - (CH - BASE) * U, 0); // 판 아래쪽 발 자리가 바닥(0)에 오게
  const plane = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide }));
  const head = new THREE.Group(); head.position.set(0, 1.12, 0.04); plane.add(head);
  addHat(head, plane, hat);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
  const inner = new THREE.Group(); inner.add(plane);
  const g = new THREE.Group(); g.add(shadow, inner);
  let last = -1;
  /* 한 장면 그리기. t(초) · walk(걷는 정도 0~1) · side(옆모습으로 돌아선 정도 0~1) · back(뒤로 돌아선 정도 0~1) · flip(왼쪽 보기) · hop(0~1 폴짝) · arms(팔 각도 { l, r } 또는 null) · camera(판을 돌릴 카메라)
     판 돌리기는 매번, 그림은 1/30초에 한 번만 새로 그려요 */
  function update({ t = 0, walk = 0, side = 0, back = 0, flip = false, hop = 0, arms = null, act = "", actT = 0, camera = null, force = false } = {}) {
    if (camera && plane.parent) {
      plane.getWorldPosition(tmpV); plane.parent.getWorldQuaternion(tmpQ);
      yawQ.setFromAxisAngle(UP, Math.atan2(camera.position.x - tmpV.x, camera.position.z - tmpV.z));
      plane.quaternion.copy(tmpQ.invert().multiply(yawQ));
    }
    const now = performance.now();
    if (!force && now - last < 33) return;
    last = now;
    g2.clearRect(0, 0, CW, CH);
    const P = act && famKey && POSE_ACTS.includes(act) ? actPose(famKey, act) : null;
    if (P) { // 리액션 포즈 그림: 발끝을 바닥(BASE)에 맞추고 키를 PX 에 맞춰 그려요
      const m = actMotion(act, actT), s = (PX * 0.97) / (P.bot - P.top);
      g2.save(); g2.translate(CW / 2, BASE - m.lift); g2.rotate(m.rot); g2.scale(s * m.sx * (m.flip ? -1 : 1), s * m.sy);
      g2.drawImage(P.img, -P.cx, -P.bot); g2.restore();
      tex.needsUpdate = true; return;
    }
    drawGrorong(g2, CW / 2, BASE, PX, { look: lk, t, walk, side, back, flip, hop, arms, shadow: false });
    tex.needsUpdate = true;
  }
  update({ force: true });
  if (famKey) for (const k of POSE_ACTS) actPose(famKey, k); // 포즈 그림은 미리 받아 둬요(누르는 순간 바로 바뀌게)
  // 옛 도형 캐릭터 자리(팔다리)는 빈 자리로 남겨요. 움직임은 그림 안에서 해요
  const spot = () => new THREE.Object3D();
  const legL = spot(), legR = spot(), armL = spot(), armR = spot();
  inner.add(legL, legR, armL, armR);
  g.userData = { inner, head, legL, legR, armL, armR, emote: null, sprite: { update, plane } };
  return g;
}
