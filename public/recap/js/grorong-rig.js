// 입체 그로롱의 뼈대: 모델 파일 풀기 · 자세 계산(그리기 없이 숫자만). grorong3d.js 가 써요.
export const BODY = 0, HEAD = 1, ARM_L = 2, ARM_R = 3, LEG_L = 4, LEG_R = 5; // L = 화면(앞모습) 왼쪽

/** <key>.bin 풀기 → { pos, nor, uv, idx, skinIndex, skinWeight, meta }. 길이는 캐릭터 키를 1로 본 값이에요 */
export function parseModel(buf) {
  const d = new DataView(buf);
  if (d.getUint32(0, false) !== 0x47523344) throw new Error("그로롱 모델 파일이 아니에요"); // "GR3D"
  const n = d.getUint16(4, true), m = d.getUint16(6, true), f = Array.from({ length: 11 }, (_, k) => d.getFloat32(8 + k * 4, true));
  const [hw, armY, neck, crotch, headTop, x0, y0, size, cx, bot, U] = f;
  let o = 52;
  const p = new Int16Array(buf, o, n * 3); o += n * 6;
  const idx = new Uint16Array(buf, o, m * 3); o += m * 6;
  const q = new Int8Array(buf, o, n * 4);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), skinIndex = new Uint16Array(n * 4), skinWeight = new Float32Array(n * 4);
  const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n; i++) {
    const x = p[i * 3] / 20000, y = p[i * 3 + 1] / 20000, z = p[i * 3 + 2] / 20000;
    pos.set([x, y, z], i * 3); nor.set([q[i * 4] / 127, q[i * 4 + 1] / 127, q[i * 4 + 2] / 127], i * 3);
    uv.set([((x / U + cx - x0) / size + (q[i * 4 + 3] & 1)) / 2, 1 - (bot - y / U - y0) / size], i * 2); // 왼쪽 칸: 앞 · 오른쪽 칸: 뒤통수
    // 뼈: 자리만 보고 정해요. 머리는 따로 뽑은 덩어리예요. 어깨 · 엉덩이는 두 뼈가 나눠 가져서 매끈하게 휘어요
    const wh = q[i * 4 + 3] & 2 ? 1 : 0, wa = (1 - wh) * step(hw - 0.03, hw + 0.03, Math.abs(x)) * step(armY - 0.1, armY - 0.06, y), wl = (1 - wh - wa) * step(crotch + 0.05, crotch - 0.02, y);
    const r = step(-0.02, 0.02, x);
    skinIndex.set([0, wh > 0 ? HEAD : x < 0 ? ARM_L : ARM_R, LEG_L, LEG_R], i * 4);
    skinWeight.set([1 - wh - wa - wl, wh + wa, wl * (1 - r), wl * r], i * 4);
  }
  return { pos, nor, uv, idx, skinIndex, skinWeight, meta: { hw, armY, neck, crotch, headTop } };
}

/* ---------- 포즈 ---------- */
export const REST = { y: 0, yaw: 0, roll: 0, pitch: 0, sx: 1, sy: 1, headX: 0, headZ: 0, upL: -1.05, upR: -1.05, swL: 0, swR: 0, inL: 0, inR: 0, legL: 0, legR: 0 };
const wave = (t, w) => Math.sin(t * w);
/** 지금 할 몸짓. up = 팔 들기(0 옆으로 쭉 · + 위 · - 아래), sw = 앞뒤로 흔들기, in = 앞으로 모으기, leg = 다리 앞뒤 (모두 라디안) */
export function poseFor({ t = 0, ph = 0, walk = 0, act = "", actT = 0, hop = 0, reduce = false } = {}) {
  const P = { ...REST }, T = actT, still = reduce;
  if (!still) { P.sy = 1 + wave(t, 2.2) * 0.012; P.headZ = wave(t, 1.1) * 0.025; } // 숨쉬기
  if (act === "flag") { P.upR = 0.1 + (still ? 0 : wave(T, 10) * 0.12); P.inR = 0.5; P.roll = still ? 0 : wave(T, 5) * 0.04; }
  else if (act === "wave") { P.upR = 0.4 + (still ? 0 : wave(T, 13) * 0.3); P.inR = 0.35; P.roll = still ? 0.08 : 0.08 + wave(T, 6.5) * 0.05; P.headZ = 0.1; }
  else if (act === "cheers") { const b = still ? 0 : Math.abs(wave(T, 8.5)); P.upL = P.upR = 0.35 + b * 0.2; P.inL = P.inR = 0.4; P.y = b * 0.17; P.sy = 1 + (b - 0.5) * 0.08; }
  else if (act === "dance" || act === "music") { const s = still ? 0.6 : wave(T, 6.5); P.yaw = s * 0.55; P.roll = -s * 0.14; P.headZ = s * 0.16; P.y = still ? 0 : Math.abs(Math.cos(T * 6.5)) * 0.12; P.upL = -0.25 + s * 0.7; P.upR = -0.25 - s * 0.7; P.legL = Math.max(0, s) * -0.5; P.legR = Math.max(0, -s) * -0.5; }
  else if (act === "pop") { // 쪼그렸다가 펑! 뛰어올라요(두 번)
    const c = still ? 0.5 : T % 1.1, k = (a, b) => Math.sin(((c - a) / (b - a)) * Math.PI);
    if (c < 0.22) { P.sy = 1 - k(0, 0.22) * 0.18; P.upL = P.upR = -0.9; }
    else if (c < 0.82) { const u = k(0.22, 0.82); P.y = still ? 0 : u * 0.42; P.sy = 1 + u * 0.06; P.upL = P.upR = 0.5; P.inL = P.inR = 0.3; P.legL = -u * 0.5; P.legR = u * 0.4; }
    else { P.sy = 1 - k(0.82, 1.1) * 0.1; P.upL = P.upR = 0.2; }
  }
  else if (act === "heart") { const b = still ? 0 : Math.pow(Math.max(0, wave(T, 7)), 4); P.upL = P.upR = -0.35; P.inL = P.inR = 1.45; P.headZ = still ? 0.12 : wave(T, 2.6) * 0.14; P.sx = 1 + b * 0.05; P.sy = 1 + b * 0.05; }
  else if (act === "trophy" || act === "word" || act === "greet") { P.upL = P.upR = 0.45; P.inL = P.inR = 0.4; P.y = still ? 0 : Math.abs(wave(T, 8)) * 0.06; }
  else if (act === "fire") { P.upL = P.upR = -0.2; P.inL = P.inR = 1.2 + (still ? 0 : wave(T, 3) * 0.08); P.headX = 0.1; }
  else if (act === "sit") { P.legL = P.legR = -1.45; P.y = 0.4; P.upL = P.upR = -0.95; }
  if (walk > 0 && act !== "sit") { // 걷기: 다리는 번갈아 내딛고, 팔은 엇갈려 흔들고, 디딘 발 쪽으로 뒤뚱해요
    const s = Math.sin(ph), c = Math.cos(ph), mix = (k, v) => { P[k] += (v - P[k]) * walk; };
    mix("legL", -s * 0.75); mix("legR", s * 0.75); mix("swL", s * 0.6); mix("swR", -s * 0.6); mix("upL", -1.1); mix("upR", -1.1); mix("inL", 0); mix("inR", 0);
    mix("y", c * c * 0.05); mix("roll", s * 0.07); mix("yaw", s * 0.08); mix("pitch", 0.07); mix("headZ", -s * 0.05); mix("headX", -0.04); mix("sy", 1 - s * s * 0.03);
  }
  if (hop) { P.y += hop * 0.27; P.sy *= 1 + hop * 0.04; }
  return P;
}
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** 몸이 볼 쪽. ry = 가던 쪽, cam = 카메라가 있는 쪽. 카메라에서 lim 보다 더 돌아가 있으면 그만큼만 남기고 돌아서요 */
export function faceTo(ry, cam, lim) { const d = wrap(ry - cam); return Math.abs(d) <= lim ? ry : cam + Math.sign(d) * lim; }
