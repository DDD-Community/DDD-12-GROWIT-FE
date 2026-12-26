// Recap 마을(3D)의 그로롱: 실제 그로롱 가족 그림을 부풀려 만든 입체 캐릭터예요.
//   · 모양 · 색은 public/img/grorong/model/<key>.bin · webp(scripts/build-grorong-3d.py 가 가족 그림의 앞 · 옆 · 뒤로 만들어요)
//   · 뼈 6개(몸 · 머리 · 두 팔 · 두 다리)로 움직여요. 마을의 노을빛 · 그림자를 집 · 소품과 똑같이 받아요
//   · 걸을 때는 가는 쪽을 보고, 멈추면 얼굴이 보이게 카메라 쪽으로 비스듬히 돌아서요
//   · 옛 캐릭터 번호도 가족 10종 중 하나로 바꿔 보여 줘요(방 화면과 같은 캐릭터)
import * as THREE from "/recap/vendor/three.module.min.js";
import { toFamily, BUDDIES } from "./pixel.js";
import { parseModel, poseFor, faceTo, wrap, REST, BODY, HEAD, ARM_L, ARM_R, LEG_L, LEG_R } from "./grorong-rig.js";
import { ball, cone, cyl, at, mat, box } from "./party.js";

export const GRORONG_H = 1.9; // 마을에서 캐릭터 키(더듬이 끝까지). 이름표 · 말풍선 자리가 이 키에 맞춰져 있어요
const DIR = "/recap/img/grorong/model/";
// 재질: 물방울 · 파도 · 수정은 반들반들, 강철은 금속, 나머지는 말랑한 무광
const SKIN = { bangul: [0.5, 0], pado: [0.5, 0], sujeong: [0.48, 0], gangcheol: [0.36, 0.25], chorong: [0.45, 0] };

/* ---------- 모델 불러오기 ---------- */
// 제 색을 조금 스스로 내요. 노을빛에는 파란빛이 적어서 그만큼 푸르게 채워요(물방울 · 파도가 잿빛이 되지 않고, 그늘은 서늘해 보여요)
const OWN = new THREE.Color().setRGB(0.48, 0.58, 0.68, THREE.LinearSRGBColorSpace);
const models = new Map();
function loadModel(key) { // 같은 캐릭터는 모양 · 색을 같이 써요
  if (!models.has(key)) models.set(key, (async () => {
    const [buf, tex] = await Promise.all([fetch(`${DIR}${key}.bin`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(`${DIR}${key}.webp`)]);
    const M = parseModel(buf), geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(M.pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(M.nor, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(M.uv, 2));
    geo.setAttribute("skinIndex", new THREE.BufferAttribute(M.skinIndex, 4)); geo.setAttribute("skinWeight", new THREE.BufferAttribute(M.skinWeight, 4)); geo.setIndex(new THREE.BufferAttribute(M.idx, 1));
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const [roughness, metalness] = SKIN[key] || [0.62, 0];
    const material = new THREE.MeshStandardMaterial({ map: tex, color: 0xc6c6c6, roughness, metalness, emissive: OWN, emissiveMap: tex });
    return { geo, material, meta: M.meta };
  })().catch((e) => { models.delete(key); throw e; }));
  return models.get(key);
}

/* ---------- 파티 소품(산타 모자 · 목도리 · 고깔) ---------- */
function addHat(head, body, hat, { headTop, neck }) {
  const top = headTop - neck;
  if (hat === 1) { const g = new THREE.Group(), cap = at(cone(0.3, 0.5, 0xe7000b, 18), 0.06, 0.24, 0); cap.rotation.z = -0.3; g.add(cap, at(ball(0.09, 0xffffff, 10), 0.2, 0.48, 0), at(cyl(0.34, 0.34, 0.1, 0xffffff, 20), 0, 0.02, 0)); g.position.y = top + 0.02; head.add(g); }
  if (hat === 2) { const sc = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 10, 28), mat(0xe7000b)); sc.rotation.x = Math.PI / 2; sc.position.y = neck - 0.02; body.add(sc, at(box(0.12, 0.3, 0.06, 0xe7000b), 0.16, neck - 0.18, 0.3)); }
  if (hat === 3) head.add(at(cone(0.2, 0.5, 0xffd84d, 18), 0, top + 0.24, 0), at(ball(0.07, 0xff5d73, 10), 0, top + 0.5, 0));
}

let blobTex = null;
function contactShadow() { // 발밑 그늘(가운데가 진하고 가장자리가 풀려요). 햇빛 그림자를 끈 가벼운 모드 · 집 안에서도 발이 바닥에 붙어 보여요
  if (!blobTex) {
    const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, "rgba(40,24,14,.62)"); r.addColorStop(0.5, "rgba(40,24,14,.3)"); r.addColorStop(1, "rgba(40,24,14,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.95), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.06; return m;
}

/**
 * 그로롱 한 명. 돌려준 그룹의 userData:
 *   inner = 몸과 같이 도는 자리(손에 든 소품을 여기에 달아요)
 *   pose({ dt, t, ph, walk, act, actT, hop, lim, camera, reduce }) = 매 장면 부르면 자세 · 보는 쪽이 부드럽게 바뀌어요
 *   dispose() = 마을을 떠날 때 뼈 자료를 비워요
 */
export function makeGrorong3d(look, hat) {
  const b = BUDDIES[toFamily(look)], key = b.key.slice(2);
  const g = new THREE.Group(), inner = new THREE.Group(), shadow = contactShadow();
  g.add(shadow, inner);
  const bones = Array.from({ length: 6 }, () => new THREE.Bone()), S = GRORONG_H;
  let skeleton = null;
  loadModel(key).then(({ geo, material, meta: m }) => {
    const put = (k, x, y, parent) => { bones[k].position.set(x, y, 0); parent.add(bones[k]); };
    const mesh = new THREE.SkinnedMesh(geo, material);
    mesh.add(bones[BODY]);
    put(HEAD, 0, m.neck, bones[BODY]); put(ARM_L, -m.hw + 0.01, m.armY, bones[BODY]); put(ARM_R, m.hw - 0.01, m.armY, bones[BODY]);
    put(LEG_L, -m.hw / 2, m.crotch + 0.03, bones[BODY]); put(LEG_R, m.hw / 2, m.crotch + 0.03, bones[BODY]);
    for (const x of bones) x.rotation.set(0, 0, 0); // 받는 동안 움직이던 뼈를 바로 세우고 묶어요
    mesh.updateMatrixWorld(true); skeleton = new THREE.Skeleton(bones); mesh.bind(skeleton);
    mesh.scale.setScalar(S); mesh.castShadow = true; mesh.frustumCulled = false; // 팔을 들거나 뛰면 처음 잰 크기를 벗어나요
    const U = { headTop: m.headTop * S, neck: m.neck * S }, un = (o) => { o.scale.setScalar(1 / S); return o; };
    if (hat) { const hh = un(new THREE.Group()), hb = un(new THREE.Group()); bones[HEAD].add(hh); bones[BODY].add(hb); addHat(hh, hb, hat, U); for (const o of [hh, hb]) o.traverse((x) => { if (x.isMesh) x.castShadow = true; }); }
    inner.add(mesh);
  }).catch(() => { // 모델을 못 받으면 원래 그림을 한 장 세워요
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.TextureLoader().load(`/recap/img/grorong/family/${key}-cut.png`, (t) => { t.colorSpace = THREE.SRGBColorSpace; }) }));
    s.scale.setScalar(GRORONG_H * 1.08); s.position.y = GRORONG_H / 2; inner.add(s);
    if (hat) { const hh = at(new THREE.Group(), 0, 0.8, 0); inner.add(hh); addHat(hh, inner, hat, { headTop: 1.5, neck: 0.8 }); } // 모자 · 목도리는 그림에도 씌워요
  });
  let face = null, turn = 0; const cur = { ...REST };
  function pose({ dt = 0, lim = 0.5, camera = null, ...o } = {}) {
    const P = poseFor(o), k = o.reduce ? 1 : Math.min(1, dt * 16);
    for (const n in cur) cur[n] += (P[n] - cur[n]) * k;
    // 보는 쪽: 걸을 때는 가는 쪽, 서 있을 때는 얼굴이 보이게
    const ry = g.rotation.y, cam = camera ? Math.atan2(camera.position.x - g.position.x - (g.parent ? g.parent.position.x : 0), camera.position.z - g.position.z - (g.parent ? g.parent.position.z : 0)) : ry;
    const want = o.walk > 0.5 ? ry : faceTo(ry, cam, lim);
    face = face === null || o.reduce ? want : face + wrap(want - face) * Math.min(1, dt * 9);
    inner.rotation.set(cur.pitch, face - ry + cur.yaw, cur.roll, "YXZ"); inner.position.y = cur.y; inner.scale.set(cur.sx / Math.sqrt(cur.sy), cur.sy, cur.sx / Math.sqrt(cur.sy));
    shadow.scale.setScalar(Math.max(0.5, 1 - cur.y * 0.8)); shadow.visible = o.act !== "sit";
    const headTo = o.walk > 0.5 ? 0 : Math.max(-0.75, Math.min(0.75, wrap(cam - face) * 0.6)); // 서 있을 때는 고개도 이쪽으로 조금 돌려요
    turn += (headTo - turn) * Math.min(1, o.reduce ? 1 : dt * 6);
    bones[HEAD].rotation.set(cur.headX, turn, cur.headZ, "YXZ");
    bones[ARM_L].rotation.set(cur.swL, cur.inL, -cur.upL, "XYZ"); bones[ARM_R].rotation.set(cur.swR, -cur.inR, cur.upR, "XYZ");
    bones[LEG_L].rotation.x = cur.legL; bones[LEG_R].rotation.x = cur.legR;
  }
  g.userData = { inner, pose, dispose() { if (skeleton) skeleton.dispose(); } };
  return g;
}
