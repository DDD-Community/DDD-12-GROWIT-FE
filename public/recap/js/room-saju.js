// 방 화면 「우리 방 사주 궁합」: 관계도 하나로 보여 줘요(누가 누구의 귀인인지 · 누가 잘 맞는지). 선을 누르면 자세히
//   · 내 사주(이 기기에 넣은 생일로 계산한 것)에서 일간 · 띠 숫자 두 개만, 방을 열면 바로 올라가요(12/10: 올리기 버튼 뺌). 생일을 바꾸면 새 값으로 다시 올라가요
//   · 계산은 saju-match.js(서버와 같이 씀). 재미로 보는 간단 궁합이라고 꼭 알려 줘요
//   · 관계도(SVG): 나를 가운데 두고 친구들이 둘레에. 선 = 궁합(굵고 진할수록 잘 맞음 · 주황 점선은 부딪히며 크는 사이), 금색 화살표 = 귀인(누가 → 누구의)
//     처음엔 내 관계만, 친구를 누르면 그 친구 기준. 선을 누르면 「서로 돕는 법」(help-match.js: 사주 + Recap 공개 뒤엔 각자 Recap 데이터)
import { h, sheet, track } from "./dom.js";
import { api } from "./api.js";
import { mySaju } from "./qna.js";
import { roomMatch, sajuToShare, sajuLabel, isNoble, NOBLE_NOTE } from "./saju-match.js";
import { helpPair } from "./help-match.js";
import { charSrc } from "./story.js";

const sameSaju = (a, b) => !!a && !!b && a.d === b.d && a.y === b.y;

/** v = 방 화면 값, refresh = 다시 불러오기, goSaju = 생일 넣는 화면으로 */
const autoPut = new Set(); // 「방:사주」: 같은 화면에서 한 번만 올려요
export function sajuSection(v, { refresh, goSaju } = {}) {
  const mine = sajuToShare(mySaju());
  const meM0 = v.members.find((m) => m.id === v.me.id) || {};
  // 생일을 넣은 사람은 올리기 버튼 없이 바로 방에 올려요(일간 · 띠 두 글자만). 관계도는 서버 답을 기다리지 않고 바로 그려요
  const members = mine && !sameSaju(mine, meM0.saju) ? v.members.map((m) => (m.id === v.me.id ? { ...m, saju: mine } : m)) : v.members;
  if (mine && !sameSaju(mine, meM0.saju)) {
    const key = `${v.room.id}:${mine.d}:${mine.y}`;
    if (!autoPut.has(key)) {
      autoPut.add(key);
      api(null, { roomId: v.room.id, body: { action: "saju", roomId: v.room.id, saju: mine } })
        .then(() => { track("room_saju_share"); refresh && refresh(); })
        .catch(() => autoPut.delete(key));
    }
  }
  v = { ...v, members };
  const meM = v.members.find((m) => m.id === v.me.id) || {};
  const shared = meM.saju || null;
  const R = roomMatch(v.members);
  const nameOf = (p) => (p.id === v.me.id ? `${p.name}(나)` : p.name);

  // 생일을 아직 안 넣었으면 넣으러 가는 버튼만, 넣었으면 내 사주 한 줄(방에는 일간과 띠만 올라가요)
  const mineCard = shared
    ? h("p", { class: "muted small sj-me-line" }, `내 사주: ${sajuLabel(shared)} · 방에는 일간과 띠만 올라가요`)
    : h("div", { class: "surface pad sj-mine" },
      h("p", {}, h("b", {}, "생일을 넣으면 방 친구들과 궁합을 볼 수 있어요.")),
      h("p", { class: "muted small" }, "생일은 이 기기에만 남고, 방에는 일간과 띠만 올라가요."),
      h("button", { type: "button", class: "btn lg secondary block", onclick: () => { track("room_saju_go"); goSaju && goSaju(); } }, "생일 넣으러 가기"));

  const body = [];
  const traits = v.traits || null;
  const openPair = (p) => pairSheet(p, { traits, nameOf, meId: v.me.id });
  if (R.people.length >= 2) {
    // 관계도
    body.push(h("div", { class: "surface pad sj-map-card" },
      h("p", { class: "sj-kicker" }, "우리 방 관계도"),
      relationMap(R, v, { onPair: openPair, nameOf }),
      h("p", { class: "muted small" }, R.people.length > 2 ? "선을 누르면 어떤 관계인지 알려 줘요. 친구를 누르면 그 친구 기준으로 바뀌고, 다시 누르면 나 기준이에요." : "선을 누르면 어떤 관계인지 알려 줘요.")));
    // 관계도만 보여 줘요. 궁합 · 귀인 · 서로 돕는 법은 선을 누르면 열리는 창에서
    if (!traits) body.push(h("p", { class: "muted small" }, "Recap이 공개되면 각자 Recap(올해의 나 · 경험 · 2027 목표 · 많이 들은 노래)으로 서로 돕는 법을 더 자세히 알려 줘요."));
  } else if (R.people.length === 1) {
    body.push(h("p", { class: "muted" }, "친구가 한 명만 더 생일을 넣으면 궁합 관계도가 보여요."));
  }
  if (R.missing.length && R.people.length) body.push(h("p", { class: "muted small" }, `아직 생일을 안 넣은 친구: ${R.missing.map((m) => nameOf(m)).join(", ")}`));

  return h("section", { class: "section room-saju" },
    h("h2", { class: "section-title" }, "우리 방 사주 궁합"),
    h("p", { class: "muted section-desc" }, "일간과 띠로 재미로 보는 간단 궁합이에요. 누가 누구의 귀인인지 확인해 보세요."),
    mineCard, ...body);
}

/** 한 쌍 자세히: 궁합 + 서로 돕는 법(A → B, B → A, 같이) */
function pairSheet(p, { traits, nameOf }) {
  track("room_saju_pair");
  const hp = helpPair(p.a, p.b, traits);
  const s = sheet({ title: `${nameOf(p.a)} × ${nameOf(p.b)}`, sub: p.line });
  const way = (from, to, lines, noble) => h("div", { class: "sj-way" },
    h("p", { class: "sj-way-head" }, h("b", {}, nameOf(from)), h("span", { class: "sj-arrow", "aria-hidden": "true" }, "→"), h("b", {}, nameOf(to)), noble ? h("span", { class: "chip soft sj-tag" }, "귀인") : null),
    h("ul", {}, lines.map((t) => h("li", {}, t))));
  // 이 선이 뜻하는 관계: 선 모양 그대로 + 이름 · 뜻, 귀인 화살표가 있으면 그것도
  const t = tier(p.score), nobleWays = [[p.a, p.b], [p.b, p.a]].filter(([x, y]) => isNoble(x.s, y.s));
  const sample = (cls, arrow) => { const g = S("svg", { viewBox: "0 0 44 12", class: `sj-rel-line ${cls}`, "aria-hidden": "true" }); if (arrow) g.append(S("path", { d: "M2,6 L34,6", class: "noble" }), S("path", { d: "M32,1 L42,6 L32,11 z", class: "head" })); else g.append(S("line", { x1: 3, y1: 6, x2: 41, y2: 6 })); return g; };
  s.body.append(h("div", { class: "sj-rel" },
    h("div", { class: "sj-rel-row" }, sample(t), h("div", {}, h("b", {}, TIER[t].name), h("p", {}, TIER[t].mean))),
    ...nobleWays.map(([x, y]) => h("div", { class: "sj-rel-row" }, sample("noble", true), h("div", {}, h("b", {}, `귀인 · ${nameOf(x)} → ${nameOf(y)}`), h("p", {}, `${nameOf(x)}${josaEN(x.name)} ${nameOf(y)}의 귀인이에요. 막힐 때 길을 열어 주는 사람이에요.`))))));
  s.body.append(
    h("div", { class: "chip-row sj-sheet-tags" }, p.tags.map((t) => h("span", { class: "chip soft" }, t))),
    h("p", { class: "sj-kicker" }, "서로 이렇게 도울 수 있어요"),
    way(p.a, p.b, hp.ab, isNoble(p.a.s, p.b.s)),
    way(p.b, p.a, hp.ba, isNoble(p.b.s, p.a.s)),
    nobleWays.length ? h("p", { class: "muted small sj-noble-note" }, NOBLE_NOTE) : null,
    hp.together ? h("div", { class: "sj-way together" }, h("p", { class: "sj-way-head" }, h("b", {}, "같이")), h("p", {}, hp.together)) : null,
    h("p", { class: "muted small" }, traits ? "사주(일간 · 띠)와 각자 Recap에 담긴 올해의 나 · 경험 · 2027 목표 · 많이 들은 노래로 봤어요. 재미로만 봐 주세요."
      : "지금은 사주(일간 · 띠)로만 봤어요. Recap이 공개되면 각자 Recap 데이터로 더 자세히 알려 줘요. 재미로만 봐 주세요."));
}

/* ---------- 관계도(SVG) ---------- */
const NS = "http://www.w3.org/2000/svg";
function S(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, val] of Object.entries(attrs)) { if (val == null) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), val); else e.setAttribute(k, val); }
  for (const c of kids.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
const NODE_BG = ["#e9f9cf", "#ffe4ec", "#e2ecff", "#fff1cc", "#efe6ff", "#d9f6f0", "#ffe7d6", "#eceef2"];
let mapSeq = 0; // 관계도마다 다른 id(clipPath · 화살촉이 다른 그림과 섞이지 않게)
const TIER = {
  best: { name: "찰떡", mean: "가장 굵은 초록 선이에요. 같이 있으면 일이 술술 풀리는 사이예요." },
  good: { name: "잘 맞아요", mean: "초록 선이에요. 손발이 잘 맞는 사이예요." },
  ok: { name: "편해요", mean: "연한 초록 선이에요. 편하게 잘 지내는 사이예요." },
  meh: { name: "배울 게 많아요", mean: "회색 점선이에요. 서로 달라서 배울 게 많은 사이예요." },
  clash: { name: "부딪히며 커요", mean: "주황 점선이에요. 부딪힐 때도 있지만 서로 놓친 걸 채워 주는 사이예요." },
};
const josaEN = (name) => { const c = String(name).trim().slice(-1).charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? "은" : "는"; };
const tier = (sc) => (sc >= 5 ? "best" : sc >= 3 ? "good" : sc >= 1 ? "ok" : sc >= 0 ? "meh" : "clash");
/* 나를 기준으로 그려요: 나는 가운데(조금 크게), 친구들은 둘레에 같은 간격으로 서요(바로 아래는 비워서 내 이름표에 선이 덜 지나가요).
   · 처음엔 내 관계만: 나 ↔ 친구 선, 나와 얽힌 귀인 화살표, 나와 가장 잘 맞는 친구에 찰떡(베스트) 배지
   · 친구를 누르면 그 친구를 가운데에 두고 다시 그려요(그 친구의 선 · 귀인 · 배지). 가운데 친구를 다시 누르면 나 기준
   · 이름표 · 배지 · 귀인 글자는 서로 겹치지 않는 자리를 골라요(이름표는 맨 위에, 흰 테두리로 선과 떨어져 보여요)
   내 사주를 아직 안 올렸으면 첫 사람을 가운데 둬요. */
const textW = (s, px) => [...String(s)].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e80 ? px : px * 0.6), 0);
const hits = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const boxAt = (x, y, w, hh) => ({ x0: x - w / 2, y0: y - hh / 2, x1: x + w / 2, y1: y + hh / 2 });
function relationMap(R, v, { onPair, nameOf, center: want = null }) {
  const n = R.people.length, W = 320, uid = `sjm${++mapSeq}`;
  const home = R.people.some((p) => p.id === v.me.id) ? v.me.id : R.people[0].id, center = want && R.people.some((p) => p.id === want) ? want : home;
  const others = R.people.filter((p) => p.id !== center), k = others.length;
  const NR = k > 5 ? 21 : 24, MR = n === 2 ? NR + 2 : NR + 4, rad = n === 2 ? 0 : k === 2 ? 118 : 126 - (k > 5 ? 0 : 4); // 둘레를 넓게: 나 ↔ 친구 선에 배지 · 귀인 글자가 들어갈 자리
  const cx = W / 2, pos = new Map();
  if (n === 2) { pos.set(center, { x: 70, y: 0, r: MR, i: 0, up: false }); pos.set(others[0].id, { x: 250, y: 0, r: NR, i: 1, up: false }); }
  else {
    pos.set(center, { x: cx, y: 0, r: MR, i: 0, up: false });
    others.forEach((p, i) => { const a = Math.PI / 2 + ((i + 0.5) / k) * Math.PI * 2, s = Math.sin(a); pos.set(p.id, { x: cx + Math.cos(a) * rad, y: s * rad, r: NR, i: i + 1, up: s < -0.35 }); });
  }
  // 그림 높이는 내용(동그라미 + 이름표)에 딱 맞게
  const ys = [...pos.values()].flatMap((P) => [P.y - P.r - (P.up ? 22 : 6), P.y + P.r + (P.up ? 6 : 22)]), top = Math.min(...ys) - 6, H = Math.max(...ys) - top + 6;
  for (const P of pos.values()) P.y -= top;
  const look = (id) => { const m = v.members.find((x) => x.id === id); return m ? m.look : undefined; };
  const trim = (A, B, ra, rb) => { const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1; return [A.x + (dx / L) * ra, A.y + (dy / L) * ra, B.x - (dx / L) * rb, B.y - (dy / L) * rb]; };
  const meName = (p) => nameOf(p);
  // 자리 잡기: 동그라미 · 이름표 칸은 늘 피해요
  const fixed = [];
  const nameY = (P) => (P.up ? P.y - P.r - 7 : P.y + P.r + 15);
  for (const p of R.people) { const P = pos.get(p.id), w = textW(meName(p), 12) + 6; fixed.push(boxAt(P.x, P.y, P.r * 2 + 4, P.r * 2 + 4), boxAt(P.x, nameY(P) - 4, w, 16)); }
  const svg = S("svg", { viewBox: `0 0 ${W} ${H}`, class: "sj-map focusing", role: "img", "aria-label": `우리 방 관계도(${meName(R.people.find((p) => p.id === center))} 기준): ${R.pairs.filter((p) => p.a.id === center || p.b.id === center).slice(0, 3).map((p) => `${p.a.name}와 ${p.b.name} ${p.line}`).join(", ")}` },
    S("defs", {}, S("marker", { id: `${uid}-arrow`, viewBox: "0 0 10 10", refX: "8.5", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse" }, S("path", { d: "M0,0 L10,5 L0,10 z", fill: "#f0a800" }))));
  const gEdges = S("g", {}), gNoble = S("g", {}), gBadge = S("g", {}), gNodes = S("g", {}), gNames = S("g", { class: "sj-names" });
  svg.append(gEdges, gNoble, gBadge, gNodes, gNames);
  const key = (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), true);
  // 궁합 선(누르기 쉽게 투명한 굵은 선을 같이 깔아요). 보이는 건 지금 기준인 사람의 선만
  for (const p of R.pairs) {
    const A = pos.get(p.a.id), B = pos.get(p.b.id), [x1, y1, x2, y2] = trim(A, B, A.r + 2, B.r + 2), t = tier(p.score);
    gEdges.append(S("g", { class: `sj-edge ${t}`, "data-a": p.a.id, "data-b": p.b.id, onclick: () => onPair(p), tabindex: "0", role: "button", "aria-label": `${p.a.name}와 ${p.b.name}: ${p.line}`, onkeydown: (e) => key(e) && onPair(p) },
      S("line", { x1, y1, x2, y2, class: "hit" }), S("line", { x1, y1, x2, y2, class: "vis" })));
  }
  // 사람마다 가장 잘 맞는 한 쌍에 배지(그 사람 기준일 때만 보여요)
  const badgeBox = new Map();
  for (const p of R.people) {
    const top = R.pairs.find((pp) => pp.a.id === p.id || pp.b.id === p.id);
    if (!top) continue;
    const A = pos.get(top.a.id), B = pos.get(top.b.id), [x1, y1, x2, y2] = trim(A, B, A.r, B.r), bw = 40, bh = 20;
    let best = null;
    for (const f of [0.5, 0.42, 0.58, 0.34, 0.66]) { const x = x1 + (x2 - x1) * f, y = y1 + (y2 - y1) * f, b = boxAt(x, y, bw, bh); const bad = fixed.filter((q) => hits(q, b)).length; if (!best || bad < best.bad) best = { x, y, b, bad }; if (!bad) break; }
    badgeBox.set(p.id, best.b);
    gBadge.append(S("g", { class: "sj-badge", "data-owner": p.id, onclick: () => onPair(top) },
      S("rect", { x: best.x - bw / 2, y: best.y - bh / 2, width: bw, height: bh, rx: bh / 2 }), S("text", { x: best.x, y: best.y + 4, "text-anchor": "middle" }, top.score >= 5 ? "찰떡" : "베스트")));
  }
  // 귀인 화살표: 살짝 굽은 금색 선(서로 귀인이면 양쪽으로 굽어 겹치지 않아요). 글자는 두 사람 기준 그림에서 다른 글자 · 배지와 겹치지 않는 자리에
  const placed = new Map(R.people.map((p) => [p.id, []])); // 사람 기준마다 이미 놓은 글자 칸
  for (const nb of R.nobles) {
    const A = pos.get(nb.from.id), B = pos.get(nb.to.id), [x1, y1, x2, y2] = trim(A, B, A.r + 4, B.r + 6);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, bend = 20;
    const qx = mx + (-dy / L) * bend, qy = my + (dx / L) * bend;
    const pair = R.pairs.find((pp) => (pp.a.id === nb.from.id && pp.b.id === nb.to.id) || (pp.a.id === nb.to.id && pp.b.id === nb.from.id));
    const d = `M${x1},${y1} Q${qx},${qy} ${x2},${y2}`;
    const at = (f, off) => ({ x: (1 - f) ** 2 * x1 + 2 * (1 - f) * f * qx + f * f * x2 + (-dy / L) * off, y: (1 - f) ** 2 * y1 + 2 * (1 - f) * f * qy + f * f * y2 + (dx / L) * off }); // 글자는 곡선 바깥쪽으로 살짝(선 위 배지와 안 겹치게)
    const near = [...placed.get(nb.from.id), ...placed.get(nb.to.id), badgeBox.get(nb.from.id), badgeBox.get(nb.to.id)].filter(Boolean);
    let label = null;
    for (const off of [9, 17]) { for (const f of [0.5, 0.38, 0.62, 0.28, 0.72, 0.2, 0.8]) { const c = at(f, off), b = boxAt(c.x, c.y, 26, 14); if (!fixed.some((q) => hits(q, b)) && !near.some((q) => hits(q, b))) { label = { ...c, b }; break; } } if (label) break; }
    if (!label) for (const f of [0.5, 0.38, 0.62, 0.28, 0.72]) { const c = at(f, 9), b = boxAt(c.x, c.y, 26, 14); if (!fixed.some((q) => hits(q, b))) { label = { ...c, b }; break; } } // 자리가 없으면 다른 글자 · 배지와 겹치는 것까지는 봐줘요(동그라미 · 이름표만 피해요). 그래도 없으면 화살표만
    if (label) { placed.get(nb.from.id).push(label.b); placed.get(nb.to.id).push(label.b); }
    gNoble.append(S("g", { class: "sj-noble", "data-a": nb.from.id, "data-b": nb.to.id, onclick: () => pair && onPair(pair) },
      S("path", { d, class: "hit" }),
      S("path", { d, class: "vis", "marker-end": `url(#${uid}-arrow)` }),
      label ? S("text", { x: label.x, y: label.y + 3.5, "text-anchor": "middle" }, "귀인") : null));
  }
  // 사람: 캐릭터 동그라미(이름표는 맨 위 층에 따로)
  const focus = center;
  const paint = () => {
    svg.querySelectorAll("[data-a]").forEach((el) => el.classList.toggle("on", el.dataset.a === focus || el.dataset.b === focus));
    svg.querySelectorAll("[data-owner]").forEach((el) => el.classList.toggle("own", el.dataset.owner === focus));
    svg.querySelectorAll(".sj-node").forEach((el) => el.classList.toggle("on", el.dataset.id === focus));
  };
  // 친구를 누르면 그 친구를 가운데에 두고 다시 그려요. 가운데 친구를 다시 누르면 나 기준으로
  const setFocus = (id) => { const next = id === center ? home : id; if (next !== center) svg.replaceWith(relationMap(R, v, { onPair, nameOf, center: next })); };
  for (const p of R.people) {
    const P = pos.get(p.id), me = p.id === v.me.id, cid = `${uid}-clip-${P.i}`;
    gNodes.append(S("g", { class: `sj-node${me ? " me" : ""}`, "data-id": p.id, onclick: () => setFocus(p.id), tabindex: "0", role: "button", "aria-label": p.id === center ? (center === home ? `${p.name} 기준` : "나 기준으로 돌아가기") : `${p.name} 기준으로 보기`, onkeydown: (e) => key(e) && setFocus(p.id) },
      S("clipPath", { id: cid }, S("circle", { cx: P.x, cy: P.y, r: P.r })),
      S("circle", { cx: P.x, cy: P.y, r: P.r, fill: NODE_BG[P.i % NODE_BG.length], class: "bg" }),
      S("image", { href: charSrc(look(p.id)), x: P.x - P.r * 0.92, y: P.y - P.r * 0.8, width: P.r * 1.84, height: P.r * 1.84, "clip-path": `url(#${cid})`, preserveAspectRatio: "xMidYMid slice" }),
      S("circle", { cx: P.x, cy: P.y, r: P.r, class: "ring" })));
    gNames.append(S("text", { x: P.x, y: nameY(P), "text-anchor": "middle", class: `name${me ? " me" : ""}`, "data-id": p.id }, meName(p)));
  }
  paint();
  return svg;
}
