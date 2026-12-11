// 스노우볼: 홈의 내 방(픽셀 그림)을 둥근 유리구슬 안에 넣어요.
//   · 유리 안에는 눈이 천천히 내리고, 바닥에는 눈이 소복이 쌓여 있어요.
//   · 캐릭터를 누르면 캐릭터 고르기가 열려요(유리를 눌러 흔드는 건 뺐어요).
//   · 받침대에는 그로잇 로고. 스노우볼은 눈이 소복이 쌓인 언덕 위에 놓여 있고, 바깥에도 눈이 내려요(snowfall).
//   · 움직임 줄이기 설정이면 눈이 멈춰 있어요.
//   · 홈 위쪽 겨울 풍경은 시간에 따라 낮·저녁·밤으로 바뀌어요(skyPhase). ?sky=day|dusk|night 로 미리 볼 수 있어요.
// 레퍼런스는 배치(구슬 + 받침대 + 눈 쌓인 바닥)만 참고했어요. 그림은 모두 코드로 그려요.
import { h } from "./dom.js";

const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// 캔버스에 눈을 내려요. host 크기에 맞춰 그리고, host가 화면에서 빠지면 멈춰요.
//   count: 눈송이 수, size: 눈송이 크기 배수, floor: 이 높이(0~1)에 닿으면 다시 위에서 내려와요
export function snowfall(canvas, host, { count = 46, size = 1, floor = 0.9, speed = 1, alpha = 1 } = {}) {
  const g = canvas.getContext("2d");
  let w = 0, hgt = 0, dpr = 1, flakes = [], raf = 0, prev = 0;
  const rand = (a, b) => a + Math.random() * (b - a);
  const flake = (top) => ({ x: Math.random(), y: top ? rand(-0.1, 0) : Math.random() * floor, r: rand(0.6, 1.8), v: rand(0.035, 0.08) * speed, ph: rand(0, 6.28), vx: 0, vy: 0 });
  function fit() {
    const r = host.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
    w = r.width; hgt = r.height; canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr);
  }
  function draw(t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hgt);
    const unit = Math.min(w, 420) / 220 * size;
    for (const f of flakes) {
      g.globalAlpha = (0.55 + f.r * 0.25) * alpha;
      g.beginPath(); g.arc((f.x + Math.sin(t * 0.8 + f.ph) * 0.012) * w, f.y * hgt, f.r * unit * 1.4, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill();
    }
    g.globalAlpha = 1;
  }
  function tick(now) {
    if (!host.isConnected) return;
    const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 0; prev = now;
    for (const f of flakes) {
      f.vx *= 0.97; f.vy *= 0.97;
      f.x += f.vx * dt; f.y += (f.v + f.vy) * dt;
      if (f.x < 0.02 || f.x > 0.98) f.vx *= -1;
      if (f.y > floor) Object.assign(f, flake(true)); // 바닥에 닿으면 다시 위에서 내려와요
      if (f.y < -0.15) f.y = -0.15;
    }
    draw(now / 1000);
    raf = requestAnimationFrame(tick);
  }
  function start() {
    fit(); flakes = Array.from({ length: count }, () => flake(false)); draw(0);
    if (!reduce()) { prev = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
  }
  queueMicrotask(() => requestAnimationFrame(start));
  addEventListener("resize", () => { if (host.isConnected) { fit(); draw(performance.now() / 1000); } }, { passive: true });
  return {
    burst() { for (const f of flakes) { f.vx = rand(-0.5, 0.5); f.vy = rand(-0.9, -0.2); } }, // 위로 휘날렸다가 천천히 내려와요
  };
}

export function snowGlobe(stage, { label = "그로잇" } = {}) {
  const snow = h("canvas", { class: "globe-snow", "aria-hidden": "true" });
  const ball = h("div", { class: "globe-ball" },
    stage.el,
    h("div", { class: "globe-drift", "aria-hidden": "true" }),
    snow,
    h("div", { class: "globe-shine", "aria-hidden": "true" }));
  const el = h("div", { class: "globe" },
    h("div", { class: "snow-bank", "aria-hidden": "true" }),
    ball,
    h("div", { class: "globe-base", "aria-hidden": "true" },
      h("span", { class: "globe-rim" }),
      h("span", { class: "globe-label" }, h("span", { class: "logo-mark" }), label)),
    h("div", { class: "snow-lip", "aria-hidden": "true" }));
  snowfall(snow, ball); // 유리를 눌러 흔드는 건 뺐어요. 캐릭터를 누르면 캐릭터 고르기만 열려요
  return { el };
}

// 홈 위쪽 겨울 풍경: 하늘빛 배경 + 바깥에 내리는 눈 + 눈 언덕 위 스노우볼
// 지금 시간으로 하늘을 골라요: 낮 7~17시 · 저녁 17~20시(방 창문 노을과 같은 시간) · 밤. ?sky=day|dusk|night 로 미리 보기
export function skyPhase(now = new Date()) {
  const q = new URLSearchParams(location.search).get("sky");
  if (q === "day" || q === "dusk" || q === "night") return q;
  const hr = now.getHours();
  return hr >= 7 && hr < 17 ? "day" : hr >= 17 && hr < 20 ? "dusk" : "night";
}
export function winterScene(globe, ...rest) {
  const sky = h("canvas", { class: "winter-snow", "aria-hidden": "true" });
  const el = h("section", { class: `my-home winter sky-${skyPhase()}` }, sky, globe.el, ...rest);
  snowfall(sky, el, { count: 70, size: 1.25, floor: 1.02, speed: 0.9 });
  return el;
}
