// 축하 폭죽: 화면 전체에 종이 조각을 뿌려요(Recap 공개 · 카운트다운 끝 · 모두 올렸을 때).
//   · 양옆 아래에서 쏘아 올리고(대포) 위에서 흩날려요. 끝나면 캔버스를 지워요
//   · 화면 위 모든 것보다 위(z-index 1400)지만 누르는 건 막지 않아요
//   · 움직임 줄이기를 켠 기기에서는 뿌리지 않아요
const COLORS = ["#bbf451", "#5ea500", "#ffd43b", "#fe9a00", "#ff6fa8", "#2b7fff", "#a78bfa", "#ffffff"];
let live = null;

/** power: 0.3(작게) ~ 1.5(크게). 이미 뿌리는 중이면 조각만 더해요 */
export function confetti({ power = 1, cannons = true, rain = true } = {}) {
  try { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; } catch { /* 그냥 뿌려요 */ }
  const W = innerWidth, H = innerHeight;
  if (!live) {
    const c = document.createElement("canvas");
    c.className = "fx-confetti"; c.setAttribute("aria-hidden", "true");
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr;
    document.body.append(c);
    const g = c.getContext("2d"); g.scale(dpr, dpr);
    live = { c, g, bits: [], raf: 0, W, H };
  }
  const L = live, n = Math.round(90 * power);
  const add = (x, y, vx, vy) => L.bits.push({
    x, y, vx, vy, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
    w: 6 + Math.random() * 6, h: 3 + Math.random() * 5, shape: Math.random() < 0.18 ? 1 : Math.random() < 0.12 ? 2 : 0,
    color: COLORS[(Math.random() * COLORS.length) | 0], wob: Math.random() * 6, life: 0,
  });
  if (cannons) for (let i = 0; i < n; i++) {
    const left = i % 2 === 0, sp = 9 + Math.random() * 9, ang = (left ? -60 : -120) + (Math.random() - 0.5) * 40;
    add(left ? -10 : L.W + 10, L.H * 0.78, Math.cos(ang * Math.PI / 180) * sp, Math.sin(ang * Math.PI / 180) * sp);
  }
  if (rain) for (let i = 0; i < n * 0.7; i++) add(Math.random() * L.W, -20 - Math.random() * L.H * 0.4, (Math.random() - 0.5) * 2, 1 + Math.random() * 2);
  if (!L.raf) L.raf = requestAnimationFrame(step);
}

function step() {
  const L = live;
  if (!L) return;
  const { g, W, H } = L;
  g.clearRect(0, 0, W, H);
  L.bits = L.bits.filter((b) => b.y < H + 30 && b.life < 420);
  for (const b of L.bits) {
    b.life++;
    b.vy += 0.22; b.vx *= 0.985; b.vy = Math.min(b.vy, 4.2);
    b.wob += 0.12; b.x += b.vx + Math.sin(b.wob) * 0.6; b.y += b.vy; b.r += b.vr;
    g.save(); g.translate(b.x, b.y); g.rotate(b.r);
    g.globalAlpha = b.life > 330 ? Math.max(0, (420 - b.life) / 90) : 1;
    g.fillStyle = b.color;
    if (b.shape === 1) { g.beginPath(); g.arc(0, 0, b.h * 0.7, 0, Math.PI * 2); g.fill(); }
    else if (b.shape === 2) star(g, b.w * 0.8);
    else { g.scale(1, Math.cos(b.wob)); g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); }
    g.restore();
  }
  if (L.bits.length) L.raf = requestAnimationFrame(step);
  else { L.c.remove(); live = null; }
}
function star(g, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  g.closePath(); g.fill();
}

/** 크게 한 번 + 조금 뒤에 한 번 더(파티 느낌) */
export function party() {
  confetti({ power: 1.2 });
  setTimeout(() => confetti({ power: 0.6, rain: false }), 650);
  setTimeout(() => confetti({ power: 0.5, cannons: false }), 1300);
}
