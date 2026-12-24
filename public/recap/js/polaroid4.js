// 마지막 장 「공유하기」 그림: Recap 영상을 만들 때 그린 그로롱 장면 넷을 폴라로이드로 놓은 인스타 스토리 한 장(1080×1920)이에요.
//   넣은 원본 사진은 쓰지 않아요. 글과 사진은 스토리에서 가려지기 쉬운 곳(위 250px · 아래 340px) 안쪽에만 둬요.
import { recapFetch } from "./growit-host.js";
import { loadImg } from "./four-cut.js";

const W = 1080, H = 1920, INK = "#09090b", SUB = "rgba(9, 9, 11, .62)";
const FONT = "'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
const PEN = `'Nanum Pen Script', ${FONT}`;
const PEN_CSS = "https://fonts.googleapis.com/css2?family=Nanum+Pen+Script&display=swap";
export const MIN_CUTS = 3; // 이보다 적으면 null → 스토리가 영상 대표 장면을 대신 공유해요

/** 그림이 있는 장면(photo 가 숫자)에서 넷: 「올해의 장면」(best)은 꼭 넣고, 나머지는 한 해에 고르게. 받은 순서(월 순서)를 지켜요 */
export function pickCuts(scenes, best = null) {
  const all = (scenes || []).filter((s) => s && Number.isInteger(s.photo));
  if (all.length <= 4) return all;
  const star = all.find((s) => s.photo === best), rest = all.filter((s) => s !== star), n = star ? 3 : 4;
  const picks = new Set(Array.from({ length: n }, (_, k) => rest[Math.round((k * (rest.length - 1)) / (n - 1))]));
  return all.filter((s) => s === star || picks.has(s));
}

export const caption = (s) => [s.month >= 1 && s.month <= 12 ? `${s.month}월` : "", s.action || ""].filter(Boolean).join(", ");

/** 폴라로이드 왼쪽 위 자리: 한 줄에 둘, 홀수면 마지막 장은 가운데 */
export function slots(n, cw = 446, ch = 540, gx = 26, gy = 24) {
  const left = (W - cw * 2 - gx) / 2, top = 374;
  return Array.from({ length: n }, (_, k) => ({ x: n % 2 && k === n - 1 ? (W - cw) / 2 : left + (k % 2) * (cw + gx), y: top + (k >> 1) * (ch + gy), w: cw, h: ch }));
}

async function fontsReady(text) {
  if (!document.fonts) return;
  let link = document.getElementById("pen-font");
  if (!link) { link = document.createElement("link"); link.id = "pen-font"; link.rel = "stylesheet"; link.href = PEN_CSS; }
  const css = link.sheet ? null : new Promise((ok) => { link.addEventListener("load", ok, { once: true }); link.addEventListener("error", ok, { once: true }); });
  if (!link.isConnected) document.head.append(link);
  const load = async () => {
    await css;
    // 한글은 글자 묶음마다 파일이 나뉘어 있어서, 쓸 글자를 알려 줘야 그 파일을 받아요
    await Promise.all(["50px 'Nanum Pen Script'", "800 64px 'Pretendard Variable'", "600 28px 'Pretendard Variable'"].map((f) => document.fonts.load(f, text).catch(() => null)));
  };
  await Promise.race([load(), new Promise((ok) => setTimeout(ok, 4000))]); // 못 받으면 기본 글꼴로 그려요
}

// 받은 장면 그림은 이 화면을 쓰는 동안 다시 써요(그로잇 BE 는 no-store 라 브라우저가 기억하지 않아요). 못 받은 것만 다음에 다시 받아요
let keptId = null, kept = new Map();
export function keepScene(id, photo, load) {
  if (keptId !== id) { keptId = id; kept = new Map(); } // 다시 만든 Recap 이면 옛 그림은 버려요
  const mine = kept;
  if (!mine.has(photo)) mine.set(photo, load().then((img) => { if (!img) mine.delete(photo); return img; }));
  return mine.get(photo);
}

async function loadScene(id, photo, headers) {
  try {
    const r = await recapFetch(`/api/video?id=${encodeURIComponent(id)}&scene=${photo}`, { headers, signal: AbortSignal.timeout(10_000) }); // 하나가 멈춰도 나머지로 그리거나 대표 장면으로 넘어가게
    if (!r.ok) return null;
    const url = URL.createObjectURL(await r.blob());
    try { return await loadImg(url); } finally { URL.revokeObjectURL(url); }
  } catch { return null; }
}

/** 글이 maxW 에 들어갈 때까지 줄이고, 가장 작아도 넘치면 끝을 「…」로 */
function fitText(g, text, x, y, maxW, from, min, weight, font) {
  let px = from;
  const over = (s) => { g.font = `${weight} ${px}px ${font}`; return g.measureText(s).width > maxW; };
  while (px > min && over(text)) px -= 2;
  let out = text;
  while (out && over(out === text ? out : out + "…")) out = [...out].slice(0, -1).join("");
  g.fillText(out === text ? out : out.trimEnd() + "…", x, y);
}

function draw(g, name, cuts, icon) {
  g.fillStyle = "#f4f2ee"; g.fillRect(0, 0, W, H);
  g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = INK;
  fitText(g, `${name}의 2026`, W / 2, 326, 900, 64, 40, 800, FONT);
  const side = 24, foot = 98, tilt = [-0.026, 0.02, 0.018, -0.024];
  slots(cuts.length).forEach((s, k) => {
    const { img, scene } = cuts[k], pw = s.w - side * 2, ph = s.h - side - foot;
    g.save(); g.translate(s.x + s.w / 2, s.y + s.h / 2); g.rotate(tilt[k]); g.translate(-s.w / 2, -s.h / 2);
    g.shadowColor = "rgba(60, 45, 25, .2)"; g.shadowBlur = 26; g.shadowOffsetY = 9;
    g.fillStyle = "#fffefb"; g.fillRect(0, 0, s.w, s.h); g.shadowColor = "transparent";
    // 칸을 꽉 채워 잘라요. 세로 그림 속 그로롱은 가운데보다 조금 아래(61%)에 있어요
    const iw = img.naturalWidth, ih = img.naturalHeight, z = Math.max(pw / iw, ph / ih), sw = pw / z, sh = ph / z;
    g.drawImage(img, (iw - sw) / 2, Math.min(ih - sh, Math.max(0, ih * 0.61 - sh / 2)), sw, sh, side, side, pw, ph);
    g.fillStyle = "#3f3a34"; fitText(g, caption(scene), s.w / 2, s.h - 34, pw, 50, 34, 400, PEN);
    g.restore();
  });
  const app = "그로잇 리캡", url = "grow-it.me/recap", y = 1552, box = icon ? 62 : 0;
  g.textAlign = "left";
  g.font = `700 32px ${FONT}`; const aw = g.measureText(app).width;
  g.font = `600 28px ${FONT}`; const x = (W - box - aw - 16 - g.measureText(url).width) / 2;
  g.fillStyle = SUB; g.fillText(url, x + box + aw + 16, y);
  g.fillStyle = INK; g.font = `700 32px ${FONT}`; g.fillText(app, x + box, y);
  if (icon) g.drawImage(icon, x, y - 35, 48, 48);
}

/** 공유할 그림(JPG Blob). 쓸 수 있는 장면이 MIN_CUTS 보다 적으면 null. headers: 팀 코드가 있을 때 */
export async function polaroidBlob({ id, result, name, headers = {} }) {
  const picks = pickCuts(result && result.scenes, result ? result.sceneOfYear : null);
  if (picks.length < MIN_CUTS) return null;
  const who = String(name || "").trim() || "나";
  const [icon, , ...imgs] = await Promise.all([
    loadImg("/recap/img/app-icon/icon-192.png"),
    fontsReady(`${who}의 2026 그로잇 리캡 grow-it.me/recap … ${picks.map(caption).join(" ")}`),
    ...picks.map((s) => keepScene(id, s.photo, () => loadScene(id, s.photo, headers))),
  ]);
  const cuts = picks.map((scene, k) => ({ scene, img: imgs[k] })).filter((c) => c.img);
  if (cuts.length < MIN_CUTS) return null;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  draw(c.getContext("2d"), who, cuts, icon);
  return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.92));
}
