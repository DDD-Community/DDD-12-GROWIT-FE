// 그로롱(그로잇 대표 캐릭터)을 코드로 그려요: 픽셀이 아니라 3D 그로롱처럼 말랑하고 둥근 모양.
//   큰 타원 머리 · 동그란 몸 · 짧은 다리 · 공 달린 더듬이 두 개 · 반짝이는 검은 눈 · 작은 웃는 입
//   빛은 왼쪽 위에서 와요(밝은 면 · 그늘 · 바닥 그림자). 얼마나 크게 그려도 선명해요.
// 성격 그로롱 16(MBTI처럼)도 같은 몸에 글자마다 생김새가 드러나요(pixel.js 의 이름·소개·소품을 그대로 써요).
//   E 팔을 번쩍 들고 입을 크게 벌려 웃어요 · I 눈을 반쯤 감고 차분해요
//   S 튼튼한 장화 · N 더듬이 끝이 별 · T 동그란 안경 · F 분홍 볼 · J 나비넥타이 · P 삐죽 솟은 머리카락
//   몸 색은 마음파(NF) 초록 · 생각파(NT) 하늘 · 차곡파(SJ) 귤 · 모험파(SP) 분홍
import { BUDDIES, DEFAULT_LOOK, toFamily } from "./pixel.js";

/* 기본 그로롱은 대표 이미지(손 흔드는 3D 그로롱)를 그대로 오려 낸 그림으로 그려요(public/img/grorong/grorong-default.webp, 279×413).
   걸을 때는 좌우로 뒤뚱, 가만히 있을 때는 숨 쉬듯 살짝 커졌다 작아지고, 내 데이터 소품(헤드폰·머리띠·카메라)은 그림 위에 얹어요.
   그림을 아직 못 불러왔으면 코드로 그린 그로롱으로 대신 보여 줘요. */
const SPRITE = typeof Image === "function" ? new Image() : null;
const SP = { w: 279, h: 413, cx: 137, head: { x: 128, y: 135, rx: 118, ry: 100 }, chest: 272 }; // 그림 속 발 가운데 · 머리 · 가슴 자리(px)
const waiting = [];
if (SPRITE) { SPRITE.onload = () => waiting.splice(0).forEach((fn) => fn()); SPRITE.src = "/recap/img/grorong/grorong-default.webp"; }
const spriteReady = () => !!(SPRITE && SPRITE.complete && SPRITE.naturalWidth);
// 기본 그로롱 그림이 준비되면 한 번 다시 그리게 해요(멈춰 있는 그림·아이콘용)
export function onGrorongReady(fn) { if (spriteReady() || !SPRITE) return; waiting.push(fn); }

/* 그로롱 가족 10: 4방향 그림(아래 POSES)이 오기 전까지 배경을 오려 낸 대표 그림(public/img/grorong/family/<key>-cut.png, 300×300)으로 그려요.
   처음 쓸 때 불러오고, 불러오면 그림에서 캐릭터가 차지한 칸(투명하지 않은 곳)을 한 번 재서 발 · 가운데를 맞춰요.
   다 불러오기 전에는 그 몸 색의 코드 그로롱으로 그려요. */
const CUTS = {};
const cutWait = [];
function cutOf(key) {
  if (typeof Image !== "function") return null;
  let c = CUTS[key];
  if (!c) {
    c = CUTS[key] = { img: new Image(), box: null };
    c.img.onload = () => {
      try { // 알파로 캐릭터 칸 재기
        const w = c.img.naturalWidth, hh = c.img.naturalHeight, cv = document.createElement("canvas"); cv.width = w; cv.height = hh;
        const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(c.img, 0, 0);
        const d = x.getImageData(0, 0, w, hh).data; let x0 = w, y0 = hh, x1 = 0, y1 = 0;
        for (let yy = 0; yy < hh; yy++) for (let xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
        c.box = x1 > x0 ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: w, y1: hh };
      } catch { c.box = { x0: 0, y0: 0, x1: c.img.naturalWidth, y1: c.img.naturalHeight }; }
      cutWait.splice(0).forEach((fn) => fn());
    };
    c.img.src = `/recap/img/grorong/family/${key}-cut.png`;
  }
  return c.box ? c : null;
}
// 가족 그림이 늦게 오면 다시 그리게 해요
export function onFamilyReady(fn) { cutWait.push(fn); }

/* 4방향 그로롱(public/img/grorong/pose/<key>-front · back · left · right.png, 392×392): 서 있기와 걷기를 모두 이 그림으로 해요.
   10종 모두 큰 머리 · 몸 옆에 내린 두 팔 · 짧은 두 다리 모양이라 투명도만 보고 불러올 때 한 번 나눠 둬요.
   · 앞 · 뒷모습: 가랑이(발 사이 빈틈이 끝나는 줄) 아래를 가운데로 나눠 왼다리 · 오른다리, 다리 바깥선보다 바깥은 왼팔 · 오른팔
     팔 · 다리는 몸 안쪽으로 조금 겹치게 잘라 몸 뒤에 그려요. 돌리거나 들어도 이음매가 벌어지지 않아요
   · 옆모습(left · right): 다리가 하나로 겹쳐 보여서 엉덩이 아래만 잘라 앞다리 · (조금 어두운) 뒷다리 두 장으로 써요
   나누기에 실패하면(모양이 예상과 다르면) 원래 그림(family/<key>-cut.png)으로 그려요. */
const POSES = {};
function poseOf(key, face) {
  if (typeof Image !== "function" || typeof document === "undefined") return null;
  const id = `${key}-${face}`;
  let r = POSES[id];
  if (!r) {
    r = POSES[id] = { ready: false };
    const img = new Image();
    img.onload = () => { try { Object.assign(r, face === "left" || face === "right" ? cutSide(img, face === "left" ? -1 : 1) : cutFB(img), { ready: true }); } catch (e) { r.failed = true; r.why = e && e.message; } cutWait.splice(0).forEach((fn) => fn()); };
    img.onerror = () => { r.failed = true; };
    img.src = `/recap/img/grorong/pose/${id}.png`;
  }
  return r.ready ? r : null;
}
// 그림 픽셀 읽기 + 줄마다 왼쪽 · 오른쪽 끝. 발밑에 떨어진 점 몇 개는 무시하고 진짜 발끝 줄을 찾아요
function scan(img) {
  const w = img.naturalWidth, h = img.naturalHeight, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, w, h).data, on = (i, j) => d[(j * w + i) * 4 + 3] > 40;
  const L = new Array(h).fill(-1), R = new Array(h).fill(-1);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) { if (L[j] < 0) L[j] = i; R[j] = i; }
  const wid = (j) => (L[j] < 0 ? 0 : R[j] - L[j]), solid = (j) => wid(j) >= 12 && wid(j - 1) >= 12 && wid(j - 2) >= 12;
  let top = 0; while (top < h && wid(top) < 4) top++;
  let bot = h - 1; while (bot > top + 3 && !solid(bot)) bot--;
  const part = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); return { c, g, im: g.createImageData(w, h) }; };
  const put = (p, i, j, dark = 1) => { const k = (j * w + i) * 4; p.im.data[k] = d[k] * dark; p.im.data[k + 1] = d[k + 1] * dark; p.im.data[k + 2] = d[k + 2] * dark; p.im.data[k + 3] = d[k + 3]; };
  const done = (p) => { p.g.putImageData(p.im, 0, 0); return p.c; };
  return { w, h, d, on, L, R, wid, top, bot, part, put, done };
}
function cutFB(img) {
  const S = scan(img), { w, on, L, R, wid, top, bot } = S;
  // 발 사이 가운데: 발끝 조금 위 줄에서 두 발 사이 빈칸 가운데
  const jf = bot - 12; let gap = -1, cx = Math.round((L[jf] + R[jf]) / 2);
  for (let i = L[jf]; i <= R[jf]; i++) if (!on(i, jf)) { let e = i; while (e <= R[jf] && !on(e, jf)) e++; if (e - i > gap) { gap = e - i; cx = Math.round((i + e) / 2); } i = e; }
  let crotch = bot - 2; while (crotch > top && !on(cx, crotch)) crotch--;
  if (bot - crotch < 8) throw new Error("다리 사이 빈틈이 없어요");
  // 다리 바깥선(가랑이 조금 아래 줄)에서 손 쪽 점은 빼고 재요: 가운데에서 바깥으로 이어진 칸까지만
  const jl = crotch + 6; let legL = cx, legR = cx;
  while (legL > 0 && !on(legL, jl)) legL--; while (legL > 0 && on(legL - 1, jl)) legL--; // 가운데 빈틈 → 왼다리 안쪽 → 바깥 끝
  while (legR < w - 1 && !on(legR, jl)) legR++; while (legR < w - 1 && on(legR + 1, jl)) legR++;
  const h0 = Math.round(top + (bot - top) * 0.3); let headRow = h0; for (let j = h0; j < top + (bot - top) * 0.65; j++) if (wid(j) > wid(headRow)) headRow = j; // 머리 위 잎 · 더듬이가 넓어도 헷갈리지 않게 몸 가운데 쪽에서만
  let neck = headRow; for (let j = headRow; j < headRow + (crotch - headRow) * 0.6; j++) if (wid(j) < wid(neck)) neck = j; // 머리 아래 위쪽에서 가장 좁은 줄(손 아래 좁아지는 줄과 헷갈리지 않게)
  let armTop = neck; while (armTop < crotch && !(L[armTop] < legL - 3 || R[armTop] > legR + 3)) armTop++;
  if (crotch - armTop < 20) throw new Error("팔을 찾지 못했어요");
  const OV = 6, hip = crotch - 12, handEnd = crotch + 14; // OV: 팔을 몸 안쪽으로 겹쳐 자르는 폭 · hip: 다리를 몸과 겹치게 자르는 줄 · handEnd: 손이 내려오는 끝
  const P = { body: S.part(), armL: S.part(), armR: S.part(), legL: S.part(), legR: S.part() };
  for (let j = top; j <= bot; j++) for (let i = 0; i < w; i++) {
    if (S.d[(j * w + i) * 4 + 3] === 0) continue;
    const armRow = j >= armTop && j <= handEnd, outL = armRow && i < legL, outR = armRow && i > legR;
    const ov = j < hip ? OV : 0; // 다리 높이에서는 손(다리 바깥)만 팔로: 다리 가장자리가 팔에 딸려 나오지 않게
    if (armRow && i < legL + ov) S.put(P.armL, i, j);
    if (armRow && i > legR - ov) S.put(P.armR, i, j);
    if (j >= hip && i >= legL && i <= legR) S.put(i < cx ? P.legL : P.legR, i, j);
    if (!outL && !outR && j <= crotch + 2) S.put(P.body, i, j);
  }
  const out = { top, bot, cx, crotch, size: bot - top, shL: { x: legL + 4, y: armTop + 6 }, shR: { x: legR - 4, y: armTop + 6 } };
  for (const [k, p] of Object.entries(P)) out[k] = S.done(p);
  out.hipL = { x: (legL + cx) / 2, y: hip + 4 }; out.hipR = { x: (legR + cx) / 2, y: hip + 4 }; // 엉덩이(다리가 도는 곳)
  return out;
}
/* 앞 · 뒷모습 걷기. k = 걷는 정도(0~1). 0이면 서서 숨만 쉬어요(앞모습으로 서 있을 때는 대신 대표 포즈를 그려요 · drawGrorong)
   · 다리: 왼발 · 오른발을 번갈아 살짝 들어요(든 발은 바깥으로 조금 벌어져요)
   · 몸: 디딘 발 쪽으로 살짝 기울고, 한 발을 들었을 때 가장 높아요
   · 팔: 내린 채로 다리와 엇갈려 바깥으로 조금씩 흔들어요
   arms: 행동(손 흔들기 · 만세 …)의 팔 각도 { l, r }. 1.25 = 내린 그대로, 0 = 옆으로 쭉, 음수 = 위로 */
const DOWN = 1.25;
function drawFB(g, x, base, size, rig, { t, k, hop, arms = null }) {
  const s = size / rig.size, lift = hop * size * 0.14;
  const p = t * 7.2, sn = Math.sin(p), up = Math.max(0, sn), un = Math.max(0, -sn);
  const bob = sn * sn * 3.5 * k, tilt = sn * 0.03 * k, breathe = 1 + Math.sin(t * 2.2) * 0.012 * (1 - k);
  const aL = arms ? DOWN - arms.l : up * 0.16 * k, aR = arms ? DOWN - arms.r : un * 0.16 * k; // 팔이 바깥으로 벌어지는 각도
  g.save();
  g.translate(x, base - lift);
  g.scale(s, s * breathe);
  g.translate(-rig.cx, -rig.bot);
  const turn = (pt, a) => { g.translate(pt.x, pt.y); g.rotate(a); g.translate(-pt.x, -pt.y); };
  const foot = { x: rig.cx, y: rig.bot };
  for (const [leg, hp, lifted, out] of [[rig.legL, rig.hipL, up, -1], [rig.legR, rig.hipR, un, 1]]) {
    g.save(); turn(foot, tilt * 0.4); g.translate(0, -lifted * 8 * k - bob * 0.5); turn(hp, out * lifted * 0.1 * k); g.drawImage(leg, 0, 0); g.restore();
  }
  turn(foot, tilt); g.translate(0, -bob);
  const arm = (cnv, sh, a) => { g.save(); turn(sh, a); g.drawImage(cnv, 0, 0); g.restore(); };
  const frontL = aL > 0.9, frontR = aR > 0.9; // 많이 들어 올린 팔은 머리에 가리지 않게 몸 앞에
  if (!frontL) arm(rig.armL, rig.shL, aL);
  if (!frontR) arm(rig.armR, rig.shR, -aR);
  g.drawImage(rig.body, 0, 0);
  if (frontL) arm(rig.armL, rig.shL, aL);
  if (frontR) arm(rig.armR, rig.shR, -aR);
  g.restore();
}
function cutSide(img, dir) {
  const S = scan(img), { w, h, L, R, wid, top, bot } = S;
  const h0 = Math.round(top + (bot - top) * 0.3); let headRow = h0; for (let j = h0; j < top + (bot - top) * 0.7; j++) if (wid(j) > wid(headRow)) headRow = j;
  let neck = headRow; while (neck < bot && wid(neck) >= wid(headRow) * 0.5) neck++;
  if (bot - neck < 40) throw new Error("목을 찾지 못했어요");
  const hip = Math.round(neck + (bot - neck) * 0.5), cx = Math.round((L[bot - 6] + R[bot - 6]) / 2);
  const piece = (y0, y1, dark) => { const p = S.part(); for (let j = Math.max(0, y0); j <= Math.min(h - 1, y1, bot); j++) for (let i = 0; i < w; i++) S.put(p, i, j, dark); return S.done(p); };
  return { top, bot, cx, hip, dir, size: bot - top, body: piece(top, hip + 2, 1), leg: piece(hip - 4, bot, 1), back: piece(hip - 4, bot, 0.88) };
}
/* 옆으로 걷기: 한 걸음 주기 p(앞모습과 같은 빠르기)에 맞춰
   · 다리: 앞다리 · 뒷다리가 엇갈려 앞뒤로 내딛고, 앞으로 나가는 발은 살짝 들어요
   · 몸: 두 다리가 모일 때 가장 높고, 가는 쪽으로 조금 숙여요
   k = 걷는 정도(0~1). 0이면 옆을 보고 서서 숨만 쉬어요 */
function drawSide(g, x, base, size, sr, { t, k, hop }) {
  const s = size / sr.size, lift = hop * size * 0.14, dir = sr.dir;
  const p = t * 7.2, sn = Math.sin(p), cs = Math.cos(p);
  const bob = cs * cs * 4 * k, lean = dir * 0.05 * k, sw = sn * 0.5 * k;
  const breathe = 1 + Math.sin(t * 2.2) * 0.012 * (1 - k);
  g.save();
  g.translate(x, base - lift);
  g.scale(s, s * breathe);
  g.translate(-sr.cx, -sr.bot);
  g.translate(sr.cx, sr.bot); g.rotate(lean); g.translate(-sr.cx, -sr.bot - bob);
  const leg = (cnv, sh, up) => { // sh: 발끝을 미는 정도(엉덩이 줄 기준 기울이기) · up: 발 드는 정도
    g.save(); g.translate(0, sr.hip); g.scale(1, 1 - up * 0.14 * k); g.transform(1, 0, dir * sh, 1, 0, 0); g.translate(0, -sr.hip); g.drawImage(cnv, 0, 0); g.restore();
  };
  leg(sr.back, -sw, Math.max(0, -cs));
  g.drawImage(sr.body, 0, 0);
  leg(sr.leg, sw, Math.max(0, cs));
  g.restore();
}

// 걷는 자세(그림 한 장을 움직여 걷게 보여요). 예전엔 |cos| 로 통통 튀고 좌우로 크게 기울어서 뚝뚝 끊겨 보였어요.
//   · 위아래: sin² 로 부드럽게(발이 닿을 때 꺾이지 않게) · 발이 닿는 순간 살짝 눌렸다 펴져요
//   · 기울기: 걸음 따라 좌우로 작게 + 가는 쪽으로 조금 숙여요
function walkPose(t, walk, flip, size) {
  if (!walk) return { bob: 0, tilt: 0, squash: 1 };
  const p = t * 7.2, s = Math.sin(p), c = Math.cos(p);
  return { bob: s * s * size * 0.03, tilt: s * 0.04 + (flip ? -0.05 : 0.05), squash: 1 - c * c * 0.035 };
}
function drawCut(g, x, base, size, c, { t, walk, flip, hop, shadow }) {
  const { img, box } = c, bh = box.y1 - box.y0, k = size / bh, lift = hop * size * 0.14;
  if (shadow) { g.fillStyle = "rgba(40, 30, 20, .16)"; ell(g, x, base + size * 0.008, size * (0.3 - hop * 0.07), size * 0.05); g.fill(); }
  g.save();
  const w = walkPose(t, walk, flip, size);
  g.translate(x, base - lift - w.bob);
  if (walk) g.rotate(w.tilt);
  const breathe = walk ? w.squash : 1 + Math.sin(t * 2.2) * 0.012, squash = hop ? 1 + hop * 0.05 : 1;
  g.scale(((flip ? -1 : 1) * k) / Math.sqrt(squash * breathe), k * breathe * squash);
  const cx = (box.x0 + box.x1) / 2;
  g.drawImage(img, -cx, -box.y1);
  g.restore();
}

function drawSprite(g, x, base, size, { t, walk, flip, hop, gear, shadow }) {
  const k = size / SP.h, lift = hop * size * 0.14;
  if (shadow) { g.fillStyle = "rgba(40, 30, 20, .16)"; ell(g, x, base + size * 0.008, size * (0.27 - hop * 0.07), size * 0.045); g.fill(); }
  g.save();
  const w = walkPose(t, walk, flip, size);
  g.translate(x, base - lift - w.bob);
  if (walk) g.rotate(w.tilt);
  const breathe = walk ? w.squash : 1 + Math.sin(t * 2.2) * 0.012, squash = hop ? 1 + hop * 0.05 : 1;
  g.scale(((flip ? -1 : 1) * k) / Math.sqrt(squash * breathe), k * breathe * squash);
  g.drawImage(SPRITE, -SP.cx, -SP.h, SP.w, SP.h);
  const hd = SP.head, hx = hd.x - SP.cx, hy = hd.y - SP.h;
  if (gear && gear.health) { g.strokeStyle = "#ff4d6d"; g.lineWidth = 12; g.lineCap = "round"; g.beginPath(); g.ellipse(hx, hy + 18, hd.rx - 8, hd.ry - 10, 0, 1.13 * Math.PI, 1.87 * Math.PI); g.stroke(); }
  if (gear && gear.music) {
    g.strokeStyle = "#c9ced6"; g.lineWidth = 11; g.lineCap = "round"; g.beginPath(); g.ellipse(hx, hy + 8, hd.rx + 8, hd.ry + 10, 0, 1.06 * Math.PI, 1.94 * Math.PI); g.stroke();
    for (const sx of [-1, 1]) { blob(g, hx + sx * (hd.rx + 6), hy + 14, 17, 30, "#c9ced6", 0, 0.28); g.fillStyle = "#8e96a3"; ell(g, hx + sx * (hd.rx + 9), hy + 14, 7, 15); g.fill(); }
  }
  if (gear && gear.photo) {
    const cy = SP.chest - SP.h;
    g.strokeStyle = "#16201b"; g.lineWidth = 4; g.beginPath(); g.moveTo(-34, cy - 40); g.lineTo(-14, cy - 8); g.moveTo(26, cy - 40); g.lineTo(10, cy - 8); g.stroke();
    rr2(g, -24, cy - 14, 46, 32, 7, "#2b2f38"); g.fillStyle = "#9ad0ff"; ell(g, -1, cy + 2, 10, 10); g.fill(); g.fillStyle = "#ffffff"; ell(g, -4, cy - 1, 3, 3); g.fill();
  }
  g.restore();
}

const GROUP_BODY = { NF: "#7fd99a", NT: "#9ccaf5", SJ: "#ffcf7a", SP: "#ffadc8" };
const INK = "#16201b";

// 모든 캐릭터를 이 그림으로 그려요. 0~4번 옛 친구(민트·꽃잎·불꽃·라떼·늘보)도 그로롱 몸에 특징만 남겼어요.
export const isGrorong = (look) => !!BUDDIES[look];
const OLD = {
  mint: { color: "#a9ecb0" },
  flower: { color: "#a9ecb0", petals: true },   // 얼굴 둘레 꽃잎
  flame: { color: "#ff9a6b", flame: true },      // 머리 위 불꽃
  latte: { color: "#f1dcaa", latte: true },      // 머리 위 라떼 아트 · 감은 눈 · 두 손에 든 잔
  sloth: { color: "#c08d5a", mask: true },       // 눈가 밝은 털 · 느긋한 눈
};

function mix(hex, to, k) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
  const c = (sh) => Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k);
  return `rgb(${c(16)}, ${c(8)}, ${c(0)})`;
}
function ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2); }
// 말랑한 덩어리: 위 왼쪽이 밝고 아래 오른쪽이 어두운 방사 그라데이션
function blob(g, x, y, rx, ry, base, rot = 0, dark = 0.28) {
  const gr = g.createRadialGradient(x - rx * 0.35, y - ry * 0.45, Math.min(rx, ry) * 0.08, x, y, Math.max(rx, ry) * 1.05);
  gr.addColorStop(0, mix(base, "#ffffff", 0.45)); gr.addColorStop(0.45, base); gr.addColorStop(1, mix(base, "#1d3b2a", dark));
  g.fillStyle = gr; ell(g, x, y, rx, ry, rot); g.fill();
}
function rr2(g, x, y, w, h, r, fill) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); }
function star(g, x, y, r, color) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fillStyle = color; g.fill();
}

// 손에 드는 소품(오른손 쪽). (x, y)는 손 자리, u는 크기 단위
const PROPS = {
  notebook(g, x, y, u) { g.fillStyle = "#4aa3ff"; g.fillRect(x - 6 * u, y - 9 * u, 12 * u, 16 * u); g.fillStyle = "#f6f1e4"; g.fillRect(x - 4 * u, y - 8 * u, 9 * u, 14 * u); g.fillStyle = "#c9c2b0"; for (let i = 0; i < 3; i++) g.fillRect(x - 2 * u, y - 5 * u + i * 4 * u, 6 * u, 1.2 * u); },
  scarf(g, x, y, u, c) { g.fillStyle = "#ff8fa3"; g.beginPath(); g.roundRect(c.x - 26 * u, c.neck - 4 * u, 52 * u, 9 * u, 4 * u); g.fill(); g.fillRect(c.x + 10 * u, c.neck, 9 * u, 18 * u); g.fillStyle = "#ffffff"; for (let i = 0; i < 3; i++) g.fillRect(c.x + 10 * u, c.neck + 6 * u + i * 4 * u, 9 * u, 1.4 * u); },
  candle(g, x, y, u) { g.fillStyle = "#fff3c4"; g.fillRect(x - 3 * u, y - 8 * u, 6 * u, 15 * u); const gl = g.createRadialGradient(x, y - 13 * u, 0, x, y - 13 * u, 10 * u); gl.addColorStop(0, "rgba(255,210,90,.8)"); gl.addColorStop(1, "rgba(255,210,90,0)"); g.fillStyle = gl; g.fillRect(x - 10 * u, y - 23 * u, 20 * u, 20 * u); g.fillStyle = "#ffb84d"; ell(g, x, y - 12 * u, 2.6 * u, 4.4 * u); g.fill(); },
  map(g, x, y, u) { g.fillStyle = "#f3dfb8"; g.fillRect(x - 8 * u, y - 7 * u, 16 * u, 13 * u); g.strokeStyle = "#c9a878"; g.lineWidth = 1.2 * u; g.beginPath(); g.moveTo(x - 6 * u, y + 3 * u); g.lineTo(x - 1 * u, y - 2 * u); g.lineTo(x + 4 * u, y + 1 * u); g.stroke(); g.fillStyle = "#e8604c"; ell(g, x + 4 * u, y - 3 * u, 1.8 * u, 1.8 * u); g.fill(); },
  wrench(g, x, y, u) { g.strokeStyle = "#9aa3ad"; g.lineWidth = 3.4 * u; g.lineCap = "round"; g.beginPath(); g.moveTo(x - 2 * u, y + 8 * u); g.lineTo(x + 3 * u, y - 7 * u); g.stroke(); g.beginPath(); g.arc(x + 4 * u, y - 9 * u, 4 * u, Math.PI * 1.1, Math.PI * 2.6); g.stroke(); },
  palette(g, x, y, u) { g.fillStyle = "#f3dfb8"; ell(g, x, y, 10 * u, 7 * u); g.fill(); ["#e8604c", "#4aa3ff", "#ffd84d", "#6fe38c"].forEach((c, i) => { g.fillStyle = c; ell(g, x - 5 * u + i * 3.4 * u, y - 2 * u + (i % 2) * 3 * u, 1.8 * u, 1.8 * u); g.fill(); }); },
  diary(g, x, y, u) { g.fillStyle = "#c58bff"; g.beginPath(); g.roundRect(x - 6 * u, y - 9 * u, 12 * u, 16 * u, 2 * u); g.fill(); g.fillStyle = "#ff7eb6"; ell(g, x, y - 2 * u, 3 * u, 2.6 * u); g.fill(); },
  magnifier(g, x, y, u) { g.strokeStyle = "#8a5a3a"; g.lineWidth = 3 * u; g.lineCap = "round"; g.beginPath(); g.moveTo(x + 3 * u, y + 3 * u); g.lineTo(x + 8 * u, y + 9 * u); g.stroke(); g.fillStyle = "rgba(191,229,255,.75)"; ell(g, x - 1 * u, y - 2 * u, 6 * u, 6 * u); g.fill(); g.strokeStyle = "#6b7280"; g.lineWidth = 2 * u; g.stroke(); },
  board(g, x, y, u, c) { g.fillStyle = "#e8604c"; g.beginPath(); g.roundRect(c.x - 26 * u, c.base - 3 * u, 52 * u, 5 * u, 2.5 * u); g.fill(); g.fillStyle = "#2b2233"; ell(g, c.x - 18 * u, c.base + 3 * u, 3 * u, 3 * u); g.fill(); ell(g, c.x + 18 * u, c.base + 3 * u, 3 * u, 3 * u); g.fill(); },
  partyhat(g, x, y, u, c) { g.fillStyle = "#ff7eb6"; g.beginPath(); g.moveTo(c.x - 9 * u, c.top + 4 * u); g.lineTo(c.x + 9 * u, c.top + 4 * u); g.lineTo(c.x + 2 * u, c.top - 18 * u); g.closePath(); g.fill(); g.fillStyle = "#ffd84d"; ell(g, c.x + 2 * u, c.top - 19 * u, 3 * u, 3 * u); g.fill(); g.fillStyle = "#ffffff"; ell(g, c.x - 1 * u, c.top - 5 * u, 1.6 * u, 1.6 * u); g.fill(); },
  star(g, x, y, u) { g.strokeStyle = "#c58bff"; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(x, y + 8 * u); g.lineTo(x + 2 * u, y - 6 * u); g.stroke(); star(g, x + 2 * u, y - 10 * u, 7 * u, "#ffd84d"); },
  bulb(g, x, y, u) { const gl = g.createRadialGradient(x, y - 5 * u, 0, x, y - 5 * u, 13 * u); gl.addColorStop(0, "rgba(255,244,168,.9)"); gl.addColorStop(1, "rgba(255,244,168,0)"); g.fillStyle = gl; g.fillRect(x - 13 * u, y - 18 * u, 26 * u, 26 * u); g.fillStyle = "#fff4a8"; ell(g, x, y - 5 * u, 6.5 * u, 7 * u); g.fill(); g.fillStyle = "#9aa3ad"; g.fillRect(x - 3 * u, y + 1.5 * u, 6 * u, 4 * u); },
  clipboard(g, x, y, u) { g.fillStyle = "#a8683a"; g.beginPath(); g.roundRect(x - 7 * u, y - 10 * u, 14 * u, 18 * u, 2 * u); g.fill(); g.fillStyle = "#f6f1e4"; g.fillRect(x - 5 * u, y - 7 * u, 10 * u, 13 * u); g.fillStyle = "#9aa3ad"; g.fillRect(x - 3 * u, y - 11 * u, 6 * u, 3 * u); g.fillStyle = "#6fe38c"; for (let i = 0; i < 3; i++) g.fillRect(x - 3 * u, y - 4 * u + i * 3.6 * u, 6 * u, 1.3 * u); },
  cake(g, x, y, u) { g.fillStyle = "#ffd0dc"; g.beginPath(); g.roundRect(x - 8 * u, y - 4 * u, 16 * u, 10 * u, 2 * u); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(x - 8 * u, y - 6 * u, 16 * u, 4 * u, 2 * u); g.fill(); g.fillStyle = "#e8604c"; ell(g, x, y - 8 * u, 2.4 * u, 2.4 * u); g.fill(); },
  megaphone(g, x, y, u) { g.fillStyle = "#ffd84d"; g.beginPath(); g.moveTo(x - 6 * u, y - 3 * u); g.lineTo(x + 8 * u, y - 9 * u); g.lineTo(x + 8 * u, y + 7 * u); g.lineTo(x - 6 * u, y + 2 * u); g.closePath(); g.fill(); g.fillStyle = "#e8604c"; g.fillRect(x - 9 * u, y - 3 * u, 4 * u, 6 * u); },
  flag(g, x, y, u) { g.strokeStyle = "#8a5a3a"; g.lineWidth = 2 * u; g.beginPath(); g.moveTo(x, y + 8 * u); g.lineTo(x, y - 24 * u); g.stroke(); g.fillStyle = "#e8604c"; g.beginPath(); g.moveTo(x, y - 24 * u); g.lineTo(x + 13 * u, y - 19 * u); g.lineTo(x, y - 14 * u); g.closePath(); g.fill(); },
};
const PROP_OF = { ISTJ: "notebook", ISFJ: "scarf", INFJ: "candle", INTJ: "map", ISTP: "wrench", ISFP: "palette", INFP: "diary", INTP: "magnifier", ESTP: "board", ESFP: "partyhat", ENFP: "star", ENTP: "bulb", ESTJ: "clipboard", ESFJ: "cake", ENFJ: "megaphone", ENTJ: "flag" };

/**
 * 그로롱 한 명을 그려요.
 * (x, base): 발 가운데 바닥 자리 · size: 키(더듬이 공 끝까지)
 * opts: look(캐릭터 번호) · t(초, 움직임) · walk(걷는 중) · flip(왼쪽 보기) · hop(0~1 폴짝) · gear(내 데이터 소품 { music, health, photo }) · shadow · arms(가족 그로롱 팔 각도 { l, r }, 3D 마을 행동용) · side(0~1 옆모습으로 돌아선 정도, flip 쪽을 봐요) · back(0~1 뒤로 돌아선 정도)
 */
export function drawGrorong(g, x, base, size, { look = DEFAULT_LOOK, t = 0, walk = false, flip = false, hop = 0, gear = null, shadow = true, arms = null, side = 0, back = 0 } = {}) {
  look = toFamily(look);
  const b = BUDDIES[look] || BUDDIES[DEFAULT_LOOK];
  const type = b.type || "";
  const [E, S, T, J] = type ? type.split("") : ["", "", "", ""];
  const old = OLD[b.key] || (b.family ? { color: b.color } : null); // 그로롱 가족 10: 배경 없는 그림이 오기 전까지 몸 색으로 그려요
  if (b.family) {
    // 4방향 그림: 앞모습은 늘, 뒷모습 · 옆모습은 쓸 때 불러요. 다 오기 전에는 원래 그림(family cut)으로
    const key = b.key.slice(2), k = Math.max(0, Math.min(1, Number(walk) || 0));
    const sd = arms ? 0 : Math.max(0, Math.min(1, Number(side) || 0)), bk = Math.max(0, Math.min(1, Number(back) || 0));
    const F = poseOf(key, "front"), B = bk > 0 ? poseOf(key, "back") : null, Sd = sd > 0 || k > 0 ? poseOf(key, flip ? "left" : "right") : null; // 걷기 시작하면 옆모습도 미리
    if (F) {
      if (shadow) { g.fillStyle = "rgba(40, 30, 20, .16)"; ell(g, x, base + size * 0.008, size * (0.3 - hop * 0.07), size * 0.05); g.fill(); }
      const o = { t, k, hop, arms };
      // 가만히 서 있으면 그 캐릭터의 대표 포즈(family cut: 두 손 모으기 · 허리에 손 …), 걷기 시작하면 4방향 그림으로 걸어요. 행동(팔 각도)은 4방향 그림으로
      const cut = !arms && k < 1 ? cutOf(key) : null, still = () => drawCut(g, x, base, size, cut, { t, walk: false, flip, hop, shadow: false });
      // 두 그림은 손 모양이 달라서 겹치면 얼굴이 두 겹으로 보여요. 걷기 시작(0.17초) 중간에 한 번에 바꿔요
      const front = () => (cut && k < 0.35 ? still() : drawFB(g, x, base, size, F, o));
      // 돌아설 때도 겹치지 않고 반쯤(0.07초) 돌았을 때 그림을 바꿔요. 다음 방향 그림이 아직 안 왔으면 지금 그림 그대로
      if (Sd && sd >= 0.5) drawSide(g, x, base, size, Sd, o);
      else if (B && bk >= 0.5) drawFB(g, x, base, size, B, o);
      else front();
      return;
    }
    const c = cutOf(key);
    if (c) return drawCut(g, x, base, size, c, { t, walk: !!walk, flip, hop, shadow });
  }
  const ref = !type && !old; // 기본 그로롱(대표 이미지): 연한 민트 몸 · 또렷한 두 다리 · 분홍 볼 · 활짝 웃는 입 · 가끔 손 흔들기
  if (ref && spriteReady()) return drawSprite(g, x, base, size, { t, walk, flip, hop, gear, shadow });
  const color = type ? GROUP_BODY[b.group] : old ? old.color : "#bde8ab";
  const dk = ref ? 0.18 : 0.28; // 기본 그로롱은 파스텔처럼 그늘을 옅게
  const u = size / 112;
  const step = walk ? Math.sin(t * 9) : 0, bob = walk ? Math.abs(Math.cos(t * 9)) * 2.2 * u : Math.sin(t * 2.2) * 1.1 * u;
  const lift = hop * 16 * u;
  if (shadow) { g.fillStyle = "rgba(40, 30, 20, .16)"; ell(g, x, base + 1 * u, (30 - hop * 8) * u, 5 * u); g.fill(); }
  g.save();
  g.translate(x, base - lift);
  if (flip) g.scale(-1, 1);
  const c = { x: 0, base: 0, neck: -29 * u - bob, top: -96 * u - bob }; // 목: 큰 머리 바로 아래
  const by = -bob; // 몸·머리가 숨 쉬듯 살짝 오르내려요
  // 다리(걸을 때 번갈아 들어요)
  const foot = S === "S" ? "#9a6a44" : color;
  if (ref) for (const sx of [-1, 1]) { // 두 다리: 아래가 둥근 짧은 기둥
    const up = walk ? Math.max(0, sx * step) * 4 * u : 0, lx = sx * 9.5 * u;
    const gr = g.createLinearGradient(lx - 6.5 * u, 0, lx + 6.5 * u, 0); gr.addColorStop(0, mix(color, "#ffffff", 0.25)); gr.addColorStop(0.5, color); gr.addColorStop(1, mix(color, "#1d3b2a", 0.14));
    g.fillStyle = gr; g.beginPath(); g.roundRect(lx - 6.5 * u, -21 * u - up + by, 13 * u, 21 * u - by, [3 * u, 3 * u, 6.5 * u, 6.5 * u]); g.fill();
  }
  else for (const sx of [-1, 1]) {
    const up = walk ? Math.max(0, sx * step) * 4 * u : 0;
    blob(g, sx * 12 * u, -6.5 * u - up, 11.5 * u, 7 * u, foot, 0, 0.12); // 말랑한 발
    if (S === "S") { g.fillStyle = "#c48a52"; g.beginPath(); g.roundRect(sx * 12 * u - 10 * u, -14 * u - up, 20 * u, 4.5 * u, 2.2 * u); g.fill(); } // 장화 윗단
  }
  // 몸
  if (ref) blob(g, 0, -28 * u + by, 21 * u, 14 * u, color, 0, dk); else blob(g, 0, -27 * u + by, 23 * u, 21 * u, color);
  // 팔(E는 번쩍 든 팔)
  const armUp = E === "E";
  const swing = walk ? step * 0.25 : Math.sin(t * 2.2) * 0.05;
  const wave = ref && !walk && !hop && t % 6 < 2.4; // 가만히 있을 때 가끔 오른손을 흔들어요(대표 이미지처럼)
  if (ref) for (const sx of [-1, 1]) { if (!(wave && sx === 1)) blob(g, sx * 21 * u, -27 * u + by, 5.6 * u, 10 * u, color, sx * (-0.4) + swing * sx, 0.14); }
  else if (!armUp) for (const sx of [-1, 1]) blob(g, sx * 24 * u, -24 * u + by, 6.5 * u, 11 * u, color, sx * (-0.35) + swing * sx, 0.18);
  // 소품: 머리/몸에 다는 것, 손에 드는 것
  const prop = PROP_OF[type];
  const hand = { x: armUp ? 47 * u : 27 * u, y: (armUp ? -62 : -20) * u + by };
  if (prop === "board") PROPS.board(g, 0, 0, u, c);
  // 머리 뒤 더듬이
  const sway = Math.sin(t * 2.6) * 0.08 + (walk ? step * 0.06 : 0);
  for (const sx of [-1, 1]) {
    const bx = sx * 15 * u, bY = -86 * u + by, tx = sx * 22 * u + Math.sin(sway) * 6 * u, ty = -104 * u + by;
    g.strokeStyle = mix(color, "#1d3b2a", 0.08); g.lineWidth = 4.2 * u; g.lineCap = "round";
    g.beginPath(); g.moveTo(bx, bY); g.quadraticCurveTo(sx * 17 * u, -97 * u + by, tx, ty); g.stroke();
    if (S === "N") { star(g, tx, ty - 2 * u, 8.5 * u, "#fff3b0"); g.fillStyle = "#ffffff"; ell(g, tx - 2 * u, ty - 4 * u, 1.4 * u, 1.4 * u); g.fill(); }
    else blob(g, tx, ty - 1 * u, 7.5 * u, 7.5 * u, color);
  }
  if (old && old.petals) for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.48; blob(g, Math.cos(a) * 45 * u, -63 * u + by + Math.sin(a) * 38 * u, 11 * u, 8.5 * u, i % 2 ? "#ffd7c2" : "#c9f5c0", a, 0.1); } // 꽃잎
  if (old && old.flame) { g.fillStyle = "#ff7a4c"; g.beginPath(); g.moveTo(-14 * u, -88 * u + by); g.quadraticCurveTo(-12 * u, -104 * u + by, -2 * u, -116 * u + by); g.quadraticCurveTo(2 * u, -104 * u + by, 6 * u, -110 * u + by); g.quadraticCurveTo(10 * u, -100 * u + by, 15 * u, -88 * u + by); g.fill(); g.fillStyle = "#ffc24a"; g.beginPath(); g.moveTo(-6 * u, -90 * u + by); g.quadraticCurveTo(-3 * u, -102 * u + by, 2 * u, -106 * u + by); g.quadraticCurveTo(4 * u, -98 * u + by, 8 * u, -90 * u + by); g.fill(); } // 불꽃
  // 머리
  blob(g, 0, -63 * u + by, 40 * u, ref ? 31 * u : 33 * u, color, 0, dk);
  if (old && old.latte) { g.fillStyle = "#d9a86c"; ell(g, 0, -88 * u + by, 16 * u, 5 * u); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(0, -84.5 * u + by); g.bezierCurveTo(-7 * u, -89 * u + by, -3 * u, -93 * u + by, 0, -89.5 * u + by); g.bezierCurveTo(3 * u, -93 * u + by, 7 * u, -89 * u + by, 0, -84.5 * u + by); g.fill(); } // 라떼 아트(하트)
  if (old && old.mask) { g.fillStyle = "#f3dfb8"; ell(g, 2 * u, -58 * u + by, 27 * u, 14 * u); g.fill(); } // 늘보 눈가 털
  g.fillStyle = "rgba(255, 255, 255, .35)"; ell(g, -15 * u, -80 * u + by, 11 * u, 5 * u, -0.35); g.fill(); // 윗빛
  if (J === "P") { g.fillStyle = color; g.beginPath(); g.moveTo(-3 * u, -94 * u + by); g.quadraticCurveTo(-1 * u, -106 * u + by, 6 * u, -108 * u + by); g.quadraticCurveTo(2 * u, -101 * u + by, 4 * u, -94 * u + by); g.fill(); } // 삐죽 머리카락
  // 눈
  const ey = -61 * u + by;
  for (const sx of [-1, 1]) {
    const ex = sx * 13 * u + 2 * u;
    if (old && old.latte) { g.strokeStyle = INK; g.lineWidth = 2 * u; g.lineCap = "round"; g.beginPath(); g.arc(ex, ey + 1 * u, 5 * u, 1.1 * Math.PI, 1.9 * Math.PI); g.stroke(); continue; } // 행복하게 감은 눈
    if (E === "I" || (old && old.mask)) { // 반쯤 감은 차분한 눈: 아래 반만 보이고 위는 눈꺼풀 선
      g.fillStyle = INK; g.beginPath(); g.ellipse(ex, ey - 0.5 * u, 5.6 * u, 6.4 * u, 0, 0, Math.PI); g.closePath(); g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.8 * u; g.lineCap = "round"; g.beginPath(); g.moveTo(ex - 6.6 * u, ey); g.quadraticCurveTo(ex, ey - 3 * u, ex + 6.6 * u, ey); g.stroke();
      g.fillStyle = "#ffffff"; ell(g, ex + 2 * u, ey + 1.6 * u, 1.3 * u, 1.3 * u); g.fill();
    } else {
      const er = ref ? 1.2 : 1;
      g.fillStyle = INK; ell(g, ex, ey, 5.6 * u * er, 7.6 * u * er); g.fill();
      g.fillStyle = "#ffffff"; ell(g, ex + 1.8 * u, ey - 3 * u, 1.9 * u * er, 2.2 * u * er); g.fill();
    }
  }
  // 볼(F)
  if (T === "F" || ref) { g.fillStyle = "rgba(255, 130, 160, .5)"; for (const sx of [-1, 1]) { ell(g, sx * 25 * u + 2 * u, -51 * u + by, 6 * u, 3.4 * u); g.fill(); } }
  // 입
  const mx = 2 * u, my = -50 * u + by;
  if (E === "E" || ref) {
    const mk = ref ? 1.25 : 1;
    g.fillStyle = INK; g.beginPath(); g.ellipse(mx, my, 6 * u * mk, 5 * u * mk, 0, 0, Math.PI); g.fill();
    g.fillStyle = "#ff8f9e"; ell(g, mx, my + 3 * u * mk, 3.4 * u * mk, 1.6 * u * mk); g.fill();
  } else { g.strokeStyle = INK; g.lineWidth = 2.2 * u; g.lineCap = "round"; g.beginPath(); g.arc(mx, my - 2.5 * u, 5.5 * u, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke(); }
  // 안경(T)
  if (T === "T") {
    g.strokeStyle = "#8a4a1c"; g.lineWidth = 2.6 * u;
    for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 13 * u + 2 * u, ey, 10 * u, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(-1 * u, ey - 2 * u); g.quadraticCurveTo(2 * u, ey - 5 * u, 5 * u, ey - 2 * u); g.stroke();
  }
  // 나비넥타이(J)
  if (J === "J") {
    const nx = 0, ny = c.neck + 2 * u;
    g.fillStyle = "#e8604c";
    g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx - 9 * u, ny - 5 * u); g.lineTo(nx - 9 * u, ny + 5 * u); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + 9 * u, ny - 5 * u); g.lineTo(nx + 9 * u, ny + 5 * u); g.closePath(); g.fill();
    g.fillStyle = "#c9304a"; ell(g, nx, ny, 2.8 * u, 2.8 * u); g.fill();
  }
  if (armUp) for (const sx of [-1, 1]) blob(g, sx * 41 * u, -52 * u + by + (walk ? sx * step * 2 * u : 0), 6.5 * u, 12.5 * u, color, sx * 0.42, 0.18); // E: 머리 옆으로 번쩍 든 두 팔
  if (wave) { const ang = 0.95 + Math.sin(t * 9) * 0.22, len = 11 * u; blob(g, 20 * u + Math.sin(ang) * len, -31 * u + by - Math.cos(ang) * len, 5.8 * u, 11 * u, color, ang, 0.22); } // 흔드는 손(머리 옆으로 번쩍)
  if (prop && prop !== "board") PROPS[prop](g, hand.x, hand.y, u, c);
  if (old && old.latte) { rr2(g, -8 * u, -30 * u + by, 16 * u, 13 * u, 3 * u, "#ffffff"); g.fillStyle = "#9a6a3c"; ell(g, 0, -29 * u + by, 6 * u, 1.6 * u); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 2 * u; g.beginPath(); g.arc(9 * u, -24 * u + by, 3.4 * u, -Math.PI / 2, Math.PI / 2); g.stroke(); } // 두 손에 든 잔
  if (old && old.flame) { g.fillStyle = "#ffc79a"; g.beginPath(); g.moveTo(-5 * u, -18 * u + by); g.quadraticCurveTo(0, -32 * u + by, 2 * u, -28 * u + by); g.quadraticCurveTo(6 * u, -24 * u + by, 5 * u, -18 * u + by); g.closePath(); g.fill(); } // 배의 불꽃 무늬
  // 내 데이터로 다는 소품: 음악 → 은색 헤드폰, 건강 → 머리띠, 사진 → 목에 건 카메라
  if (gear && gear.health) { g.strokeStyle = "#ff4d6d"; g.lineWidth = 4 * u; g.beginPath(); g.arc(0, -63 * u + by, 38 * u, 1.12 * Math.PI, 1.88 * Math.PI); g.stroke(); }
  if (gear && gear.music) {
    g.strokeStyle = "#c9ced6"; g.lineWidth = 3.6 * u; g.beginPath(); g.arc(0, -63 * u + by, 41 * u, 1.05 * Math.PI, 1.95 * Math.PI); g.stroke();
    for (const sx of [-1, 1]) { blob(g, sx * 40 * u, -62 * u + by, 6 * u, 10 * u, "#c9ced6"); g.fillStyle = "#8e96a3"; ell(g, sx * 41 * u, -62 * u + by, 2.6 * u, 5 * u); g.fill(); }
  }
  if (gear && gear.photo) {
    g.strokeStyle = INK; g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(-10 * u, c.neck); g.lineTo(-4 * u, -20 * u + by); g.moveTo(10 * u, c.neck); g.lineTo(4 * u, -20 * u + by); g.stroke();
    g.fillStyle = "#2b2f38"; g.beginPath(); g.roundRect(-8 * u, -22 * u + by, 16 * u, 11 * u, 2 * u); g.fill(); g.fillStyle = "#9ad0ff"; ell(g, 0, -16.5 * u + by, 3.4 * u, 3.4 * u); g.fill();
  }
  g.restore();
}

// 고르기 창·탭·목록에 쓰는 작은 그로롱(캔버스 하나). w×h 는 화면 크기(px)
export function grorongCanvas(look, w, h) {
  const dpr = Math.min(3, (typeof devicePixelRatio === "number" && devicePixelRatio) || 1) * 2;
  const c = document.createElement("canvas");
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  const paint = () => { g.clearRect(0, 0, w, h); drawGrorong(g, w / 2, h * 0.96, h * 0.98, { look, shadow: false }); };
  paint(); onGrorongReady(paint); // 기본 그로롱 그림이 늦게 오면 다시 그려요
  return c;
}
