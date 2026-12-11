import { recapUrl } from "./growit-host.js";
// 홈 화면 B안: 우주에 떠 있는 행성 하나가 회고 방 하나예요. (레퍼런스 영상의 움직임을 따랐어요)
//   - 가운데 행성 = 지금 고른 방. 내 캐릭터가 반짝이는 꼬리를 남기며 행성 둘레를 돌아요.
//   - 위로 밀면(또는 왼쪽 눈금·방향키) 다음 행성으로: 지금 행성은 왼쪽 아래로 작아지며 물러나고, 캐릭터가 꼬리를 그리며 새 행성으로 날아가요.
//   - 행성 아래 이름표(└ 방 이름 · 내 답 막대), 위에는 할 일 말풍선, 아래에는 정보·들어가기·초대 버튼.
// 행성 그림 20종과 이름은 피그마 「그로잇_연말 리마인더」의 행성 목록이에요(public/planets/01~20.png).
// 방마다 방 아이디로 행성 하나가 정해져서, 같은 방은 누구에게나 같은 행성으로 보여요.
import { h, icon, toast, sheet } from "./dom.js";
import { api, dropSeat, summarize } from "./api.js";
import { buddyIcon } from "./stage.js";
import { snowfall } from "./globe.js";

// 회고 방 탭 B안(스노우볼형, 구 행성형): 행성 대신 방마다 스노우볼 하나. 유리 안 눈밭에 그 방 친구들 캐릭터가 서 있어요.
const GLOBES = [
  { name: "포근한 밤하늘 스노우볼", sky: ["#2b3f73", "#5b78b8"], base: "#17402a" },
  { name: "분홍 노을 스노우볼", sky: ["#ff9fb8", "#ffd3c2"], base: "#7a2f45" },
  { name: "민트 숲 스노우볼", sky: ["#79d6b8", "#c9f2df"], base: "#1e5a43" },
  { name: "레몬 햇살 스노우볼", sky: ["#ffd45e", "#fff1b8"], base: "#8a5a12" },
  { name: "보라 꿈 스노우볼", sky: ["#9c86e8", "#d9cdfb"], base: "#3e2f7a" },
  { name: "복숭아 오후 스노우볼", sky: ["#ffb088", "#ffe2cc"], base: "#8a3e22" },
  { name: "청량한 얼음 스노우볼", sky: ["#6fc3f2", "#d5efff"], base: "#1b4f7a" },
  { name: "루비 불빛 스노우볼", sky: ["#d9536b", "#ffb5a6"], base: "#5e1b2a" },
];
export function globeOf(roomId) { const p = planetOf(roomId); return GLOBES[(p.n - 1) % GLOBES.length]; }
// 작은 스노우볼 그림: 하늘색 유리 · 나무 두 그루 · 눈밭 위 친구들 · 유리 반짝임 · 받침대
function globeArt(roomId, looks, cls) {
  const g = globeOf(roomId);
  const folk = h("span", { class: "rg-folk" }, (looks || []).slice(0, 4).map((l) => buddyIcon(l, 2)));
  return h("span", { class: "rg" + (cls ? " " + cls : ""), style: { "--sky1": g.sky[0], "--sky2": g.sky[1], "--base": g.base } },
    h("span", { class: "rg-ball" }, h("i", { class: "rg-tree a" }), h("i", { class: "rg-tree b" }), h("span", { class: "rg-drift" }), folk, h("span", { class: "rg-shine" })),
    h("span", { class: "rg-base" }));
}

export const PLANETS = [
  "초심가득 데이지 행성", "온화한 핑크솜사탕 행성", "달콤한 핑크하모니 행성", "평화로운 지구 행성", "고요한 미스트블루 행성",
  "투명한 워터드롭 행성", "희망가득 레몬샤인 행성", "과몰입 실버스피릿 행성", "열정폭발 마그마 행성", "싱그러운 그린리프 행성",
  "신비로운 블랙스파클 행성", "자신만만 골드샤인 행성", "욕망 가득 주얼코어 행성", "청량한 아쿠아 행성", "강렬한 루비글로우 행성",
  "꿈꾸는 보라솜사탕 행성", "처음처럼 민들레 행성", "냉철한 다크포스 행성", "순정파 핑크드롭 행성", "해맑은 피치링 행성",
].map((name, i) => ({ n: i + 1, name, src: `/recap/planets/${String(i + 1).padStart(2, "0")}.png`, flip: [3, 8, 12, 15].includes(i + 1) })); // 3·8·12·15번은 디자인에서 좌우를 뒤집어 써요

export function planetOf(roomId) {
  let x = 0;
  for (const ch of String(roomId)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return PLANETS[x % PLANETS.length];
}
function planetImg(p, cls) {
  return h("img", { class: "planet-img" + (p.flip ? " flip" : "") + (cls ? " " + cls : ""), src: p.src, alt: "", width: "480", height: "480", decoding: "async", draggable: "false" });
}

const SEL_KEY = "growit-room-planet-sel";
const TRAVEL_MS = 1100;

export function renderHomeB({ $app, rooms, nick, look, go, fab, toggle, onProfile, onCreate, onIntro, onSettings, into = null, mode = "planet" }) {
  const globes = mode === "globe"; // 회고 방 탭 B안: 행성 대신 스노우볼
  const art = (id, cls) => (globes ? globeArt(id, (info.get(id) && info.get(id) !== "gone" && info.get(id).looks) || [look], cls) : planetImg(planetOf(id), cls));
  const nameOf = (id) => (globes ? globeOf(id).name : planetOf(id).name);
  const mount = (...kids) => (into ? into.replaceChildren(...kids) : $app.replaceChildren(...kids, fab));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let sel = 0;
  try { const saved = sessionStorage.getItem(SEL_KEY); const i = rooms.findIndex(([id]) => id === saved); if (i >= 0) sel = i; } catch { /* 처음 방부터 */ }
  const info = new Map(); // 방 아이디 → 요약 또는 "gone"

  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = globes ? h("canvas", { class: "sp-snow", "aria-hidden": "true" }) : h("div", { class: "sp-stars", "aria-hidden": "true" }, Array.from({ length: 60 }, () => h("i", { style: { left: `${(rnd() * 100).toFixed(1)}%`, top: `${(rnd() * 100).toFixed(1)}%`, "--s": `${(1 + rnd() * 2.2).toFixed(1)}px`, "--d": `${(rnd() * 5).toFixed(1)}s` } })));

  const top = into ? null : h("header", { class: "sp-top" },
    h("button", { class: "sp-me", type: "button", onclick: onProfile, "aria-label": `내 캐릭터 ${nick}, 눌러서 바꾸기` }, buddyIcon(look, 2), h("span", {}, h("b", {}, nick), h("small", {}, rooms.length ? `내 행성 ${rooms.length}개` : "행성 없음"))),
    h("div", { class: "sp-top-right" }, toggle, h("button", { class: "btn sm ghost sp-intro", onclick: onIntro }, "소개"),
      onSettings ? h("button", { class: "icon-btn sp-gear", "aria-label": "내 설정", onclick: onSettings }, icon.gear(20)) : null));

  if (!rooms.length) {
    mount(h("div", { class: "space" + (globes ? " globes" : "") + (into ? " embed" : "") }, stars, top,
      h("main", { class: "sp-main" }, h("section", { class: "sp-center sp-empty-box" },
        h("button", { class: "sp-empty", type: "button", onclick: onCreate, "aria-label": "방 만들기" }, icon.plus(40)),
        h("h1", {}, globes ? "아직 내 스노우볼이 없어요" : "아직 내 행성이 없어요"),
        h("p", { class: "sp-sub" }, globes ? "방을 만들면 우리만의 스노우볼이 생겨요. 친구들을 불러 같이 올해를 돌아봐요." : "방을 만들면 우주에 우리만의 행성이 생겨요. 친구들을 불러 같이 올해를 돌아봐요."),
        h("button", { class: "btn lg primary", onclick: onCreate }, icon.plus(18), "방 만들기")))));
    if (globes) snowfall(stars, stars.parentElement, { count: 50, size: 1.1, floor: 1.02 });
    return;
  }

  /* ---------- 행성들 (지금 행성은 가운데, 바로 전 행성은 왼쪽 아래에 작게) ---------- */
  const planets = rooms.map(([id, s]) => {
    const el = h("button", { type: "button", class: "sp-planet", tabindex: "-1", "aria-hidden": "true", onclick: () => { if (moved) return; enter(); } }, art(id));
    return { id, s, el };
  });
  const world = h("div", { class: "sp-world" }, ...planets.map((p) => p.el));
  const trail = h("canvas", { class: "sp-trail", "aria-hidden": "true" });
  const rider = h("span", { class: "sp-rider", "aria-hidden": "true" }, buddyIcon(look, 3));
  const bubble = h("button", { type: "button", class: "sp-bubble", hidden: true, onclick: () => enter() });
  const label = h("div", { class: "sp-label" });
  const banner = h("div", { class: "sp-banner", "aria-hidden": "true" }, globes ? "다음 스노우볼로!" : "다음 행성으로!");
  const live = h("p", { class: "sr", "aria-live": "polite" });

  // 왼쪽 눈금자: 행성마다 눈금 하나, 위로 갈수록 다음 행성
  const ruler = h("nav", { class: "sp-ruler", "aria-label": globes ? "내 스노우볼(회고 방) 고르기" : "내 행성(회고 방) 고르기" },
    h("span", { class: "sp-ruler-line", "aria-hidden": "true" }),
    ...planets.map((p, i) => h("button", { type: "button", class: "sp-tick", style: { "--k": String(i), "--n": String(planets.length) }, "aria-label": `${p.s.roomName || "회고 방"} ${globes ? "스노우볼" : "행성"}으로`, onclick: () => goTo(i) },
      h("span", { class: "sp-tick-dot" }, art(p.id, "mini")))));

  const actions = h("div", { class: "sp-actions" },
    h("button", { type: "button", class: "sp-act", onclick: () => infoSheet() }, h("span", { "aria-hidden": "true" }, icon.spark(22)), "정보"),
    h("button", { type: "button", class: "sp-act primary", onclick: () => enter() }, h("span", { "aria-hidden": "true" }, icon.play(22)), "들어가기"),
    h("button", { type: "button", class: "sp-act", onclick: () => invite() }, h("span", { "aria-hidden": "true" }, icon.share(22)), "초대"));

  const stage = h("div", { class: "sp-stage", tabindex: "0", "aria-label": globes ? "스노우볼 진열장. 위아래로 밀거나 방향키로 다른 스노우볼로 가요." : "행성 우주. 위아래로 밀거나 방향키로 다른 행성으로 가요." }, world, trail, rider, bubble, label, banner);
  mount(h("div", { class: "space b2" + (globes ? " globes" : "") + (into ? " embed" : "") }, stars, top, ruler, stage, actions, live));
  if (globes) snowfall(stars, stars.parentElement, { count: 60, size: 1.1, floor: 1.02 });

  /* ---------- 자리 잡기 ---------- */
  function layout() {
    planets.forEach((p, i) => {
      p.el.classList.toggle("cur", i === sel);
      p.el.classList.toggle("prev", i === sel - 1);
      p.el.classList.toggle("next", i === sel + 1);
      p.el.classList.toggle("far-below", i < sel - 1);
      p.el.classList.toggle("far-above", i > sel + 1);
    });
    ruler.querySelectorAll(".sp-tick").forEach((t, i) => { t.classList.toggle("on", i === sel); t.setAttribute("aria-current", i === sel ? "true" : "false"); });
    drawLabel();
  }
  function drawLabel() {
    const p = planets[sel], st = info.get(p.id), pl = { name: nameOf(p.id) };
    const gone = st === "gone";
    label.replaceChildren(
      h("p", { class: "sp-name" }, h("span", { class: "sp-elbow", "aria-hidden": "true" }), p.s.roomName || "회고 방", st && !gone ? (st.recapText ? null : h("small", {}, ` Lv.${st.mine + 1}`)) : null),
      h("div", { class: "sp-meter" },
        h("span", {}, gone ? (globes ? "사라진 스노우볼이에요" : "사라진 행성이에요") : st ? `${st.recapText || `내 답 ${st.mine}/10`} · ${st.members}명` : pl.name),
        h("i", {}, h("b", { style: { width: `${st && !gone ? st.mine * 10 : 0}%` } }))));
    // 할 일 말풍선
    if (st && !gone && (st.todo || st.credits || st.party)) {
      bubble.hidden = false;
      bubble.replaceChildren(st.party ? "🎉 파티 방" : st.credits ? "🎬 크레딧" : `✏️ ${st.todo}장`);
      bubble.setAttribute("aria-label", st.party ? "파티 방이 열렸어요, 들어가기" : st.credits ? "엔딩 크레딧이 열렸어요, 들어가기" : `답할 카드 ${st.todo}장, 들어가기`);
    } else bubble.hidden = true;
    live.textContent = `${p.s.roomName || "회고 방"}, ${pl.name}${st && !gone ? `, ${st.chip.text}` : ""}`;
  }

  /* ---------- 다른 행성으로 ---------- */
  let travel = null, lastWheel = 0;
  function goTo(i) {
    i = Math.max(0, Math.min(planets.length - 1, i));
    if (i === sel) return;
    const from = riderPos();
    sel = i;
    try { sessionStorage.setItem(SEL_KEY, planets[i].id); } catch { /* 괜찮아요 */ }
    layout();
    if (reduce) { travel = null; return; }
    travel = { from, t0: null }; // 출발 시각은 다음 그림 그릴 때 잡아요(같은 시계를 쓰게)
    banner.classList.remove("show"); void banner.offsetWidth; banner.classList.add("show");
  }
  function enter() { const p = planets[sel]; if (info.get(p.id) === "gone") return toast(globes ? "60일이 지나 사라진 스노우볼이에요." : "60일이 지나 사라진 행성이에요."); go(`/r/${p.id}`); }
  async function invite() {
    const url = location.origin + recapUrl(`/r/${planets[sel].id}`);
    try {
      if (navigator.share) await navigator.share({ title: planets[sel].s.roomName || "회고 방", text: "같이 올해를 돌아보자!", url });
      else { await navigator.clipboard.writeText(url); toast("초대 링크를 복사했어요"); }
    } catch { /* 닫음 */ }
  }
  function infoSheet() {
    const p = planets[sel], st = info.get(p.id);
    const s = sheet({ title: p.s.roomName || "회고 방", sub: nameOf(p.id) });
    s.body.append(
      h("div", { class: "sp-info-planet" }, art(p.id)),
      st && st !== "gone" ? h("div", { class: "sp-info-rows" },
        h("p", {}, h("span", {}, "함께하는 사람"), h("b", {}, `${st.members}명`)),
        st.recapText ? h("p", {}, h("span", {}, "Recap"), h("b", {}, st.recapText)) : h("p", {}, h("span", {}, "내 답"), h("b", {}, `${st.mine}/10`)),
        h("p", {}, h("span", {}, "지금"), h("b", {}, st.chip.text)),
        h("div", { class: "sp-info-avas" }, st.looks.slice(0, 8).map((l) => buddyIcon(l, 2)))) : h("p", { class: "muted" }, st === "gone" ? "마지막으로 쓴 날부터 60일이 지나 사라졌어요." : "불러오는 중이에요."),
      h("button", { class: "btn lg primary block", onclick: () => { s.close(); enter(); } }, globes ? "스노우볼로 들어가기" : "행성으로 들어가기"));
  }

  // 밀기·휠·방향키
  let down = null, moved = false;
  stage.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; moved = false; });
  stage.addEventListener("pointermove", (e) => { if (down && Math.abs(e.clientY - down.y) > 12) moved = true; });
  stage.addEventListener("pointerup", (e) => {
    if (!down) return;
    const dy = e.clientY - down.y; down = null;
    if (dy < -40) goTo(sel + 1); else if (dy > 40) goTo(sel - 1);
    setTimeout(() => { moved = false; }, 0);
  });
  stage.addEventListener("wheel", (e) => { const now = performance.now(); if (Math.abs(e.deltaY) < 20 || now - lastWheel < 900) return; lastWheel = now; e.preventDefault(); goTo(sel + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });
  stage.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") { e.preventDefault(); goTo(sel + 1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); goTo(sel - 1); }
    else if (e.key === "Enter") enter();
  });

  /* ---------- 궤도와 꼬리 ---------- */
  const ctx = trail.getContext("2d");
  const pts = []; // 지나간 자리 (꼬리)
  let ang = -Math.PI * 0.85, prevT = 0, raf = 0, dpr = 1;
  function size() { dpr = Math.min(2, devicePixelRatio || 1); const r = stage.getBoundingClientRect(); trail.width = Math.round(r.width * dpr); trail.height = Math.round(r.height * dpr); }
  function planetBox() {
    const sr = stage.getBoundingClientRect(), pr = planets[sel].el.getBoundingClientRect();
    return { cx: pr.left - sr.left + pr.width / 2, cy: pr.top - sr.top + pr.height / 2, r: pr.width / 2 };
  }
  function orbit(b, a) {
    // 살짝 기운 타원 궤도
    const rx = b.r * 1.32, ry = b.r * 0.62, tilt = -0.32;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return { x: b.cx + x * Math.cos(tilt) - y * Math.sin(tilt), y: b.cy + x * Math.sin(tilt) + y * Math.cos(tilt), front: Math.sin(a) > 0 };
  }
  let riderXY = null;
  const riderPos = () => riderXY || orbit(planetBox(), ang);
  function frame(now) {
    if (!stage.isConnected) return; // 다른 화면으로 가면 멈춰요
    const dt = prevT ? Math.min(0.05, (now - prevT) / 1000) : 0; prevT = now;
    const b = planetBox();
    ang += dt * 0.9;
    let p = orbit(b, ang);
    if (travel) {
      if (travel.t0 === null) travel.t0 = now;
      const k = Math.max(0, Math.min(1, (now - travel.t0) / TRAVEL_MS)), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      // 이전 자리에서 새 행성 궤도로, 위로 휘어지는 길
      const mx = (travel.from.x + p.x) / 2 + b.r * 1.2, my = Math.min(travel.from.y, p.y) - b.r * 0.9;
      p = { x: (1 - e) * (1 - e) * travel.from.x + 2 * (1 - e) * e * mx + e * e * p.x, y: (1 - e) * (1 - e) * travel.from.y + 2 * (1 - e) * e * my + e * e * p.y, front: true };
      if (k >= 1) travel = null;
    }
    riderXY = p;
    pts.push({ x: p.x, y: p.y, t: now });
    while (pts.length && now - pts[0].t > (travel ? 1400 : 900)) pts.shift();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, trail.width, trail.height);
    for (let i = 0; i < pts.length; i += 2) {
      const q = pts[i], age = (now - q.t) / (travel ? 1400 : 900), a = 1 - age;
      ctx.globalAlpha = Math.max(0, a * 0.9);
      ctx.fillStyle = age < 0.25 ? "#ffd84d" : age < 0.5 ? "#fff3c4" : "#ffffff";
      const r = age < 0.25 ? 2.6 : 1.6; ctx.beginPath(); ctx.arc(q.x + Math.sin(i) * 1.5, q.y + Math.cos(i) * 1.5, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    rider.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -60%)`;
    rider.classList.toggle("behind", !travel && !p.front); // 행성 뒤로 돌 때는 조금 흐리게
    // 말풍선·이름표는 행성을 따라가요
    bubble.style.transform = `translate(${b.cx}px, ${b.cy - b.r * 1.18}px) translate(-50%, -100%)`;
    label.style.transform = `translate(${b.cx - b.r * 0.55}px, ${b.cy + b.r * 1.02}px)`;
    raf = requestAnimationFrame(frame);
  }

  rooms.forEach(([id]) => {
    api({ id }, { roomId: id }).then((v) => {
      if (v.preview) return;
      info.set(id, summarize(v));
      if (globes) { const pl = planets.find((q) => q.id === id); if (pl) pl.el.replaceChildren(art(id)); ruler.querySelectorAll(".sp-tick-dot")[planets.findIndex((q) => q.id === id)]?.replaceChildren(art(id, "mini")); } // 친구들이 스노우볼 안에 나타나요
    }).catch((e) => { if (e.status === 404) { dropSeat(id); info.set(id, "gone"); } })
      .finally(() => { if (stage.isConnected && planets[sel].id === id) drawLabel(); });
  });

  layout(); size();
  addEventListener("resize", size);
  if (reduce) { const b = planetBox(), p = orbit(b, -Math.PI / 2); rider.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -60%)`; bubble.style.transform = `translate(${b.cx}px, ${b.cy - b.r * 1.18}px) translate(-50%, -100%)`; label.style.transform = `translate(${b.cx - b.r * 0.55}px, ${b.cy + b.r * 1.02}px)`; }
  else raf = requestAnimationFrame(frame);
  stage.focus({ preventScroll: true });
}
