// Recap 공개 순간: 공개 전에는 초 단위로 줄어드는 카운트다운, 공개되면 뒤를 어둡게 덮는 팝업으로 알려요.
//   · 카운트다운 카드(방 화면 「우리의 Recap」 위) + 「공개되면 알림 받기」(웹 푸시, api/room.js push_room)
//   · 공개 팝업: 앱(홈)에 들어오거나 방에 들어왔을 때, 아직 안 본 공개가 있으면 한 번만. 「Recap 보러 가기」 → /r/<방>?recaps=1
import { h, icon, toast, track } from "./dom.js";
import { recapFetch } from "./growit-host.js";
import { api, when } from "./api.js";
import { deviceSub } from "./reels-notify.js";
import { myPushPath, outSheet, homeSheet, calButton } from "./outside.js";
import { confetti, party } from "./confetti.js";

const SEEN = "growit-room-reveal-seen-v1"; // { [방]: 본 때 } — 방마다 공개 팝업은 한 번만
const seenAll = () => { try { return JSON.parse(localStorage.getItem(SEEN) || "{}") || {}; } catch { return {}; } };
export const revealSeen = (roomId) => !!seenAll()[roomId];
export function markRevealSeen(roomId) {
  try { localStorage.setItem(SEEN, JSON.stringify({ ...seenAll(), [roomId]: Date.now() })); } catch { /* 괜찮아요 */ }
}

// ---------- 카운트다운 ----------
// 남은 시간 → { d, hh, mm, ss } (두 자리 글자)
export function parts(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const p = (n) => String(n).padStart(2, "0");
  return { d: Math.floor(s / 86400), hh: p(Math.floor(s / 3600) % 24), mm: p(Math.floor(s / 60) % 60), ss: p(s % 60) };
}
/** 칩에 쓰는 짧은 글: "2일 05:12:09" · "05:12:09" */
export function clock(ms) {
  const t = parts(ms);
  return `${t.d ? `${t.d}일 ` : ""}${t.hh}:${t.mm}:${t.ss}`;
}

// 화면의 [data-cd] 들을 1초마다 한 번에 고쳐요. 0이 되면 onZero 를 한 번 불러요(방을 다시 불러와 열린 화면으로 바꿔요)
let ticker = null, zeroFn = null, zeroDone = false;
function tick() {
  const els = document.querySelectorAll("[data-cd]");
  if (!els.length) { clearInterval(ticker); ticker = null; return; }
  const now = Date.now();
  let zero = false;
  els.forEach((el) => {
    const left = Number(el.dataset.cd) - now;
    if (left <= 0) zero = true;
    if (el.dataset.cdKind === "big") {
      const t = parts(left);
      el.querySelector(".cd-d").textContent = String(t.d);
      el.querySelector(".cd-d").parentElement.hidden = !t.d;
      el.querySelector(".cd-h").textContent = t.hh;
      el.querySelector(".cd-m").textContent = t.mm;
      el.querySelector(".cd-s").textContent = t.ss;
    } else el.textContent = `${el.dataset.cdPre || ""}${left > 0 ? clock(left) : "곧 열려요"}`;
  });
  if (zero && !zeroDone && zeroFn) { zeroDone = true; cdDone(); zeroFn(); }
}
// 카운트다운이 끝까지 가면: 카드가 「시간이 됐어요!」로 바뀌며 통 튀고 폭죽이 터져요(그다음 방을 다시 불러와 열리거나 기다려요)
function cdDone() {
  document.querySelectorAll(".rv-count:not(.rv-wait)").forEach((card) => {
    card.classList.add("cd-done");
    const top = card.querySelector(".rv-count-top");
    if (top) top.replaceChildren(h("span", { class: "rv-lock", "aria-hidden": "true" }, icon.unlock(16)), "시간이 됐어요!");
  });
  confetti({ power: 0.9 });
}
/** target = 이 기기 시계로 공개되는 때(ms). onZero = 시간이 되면 한 번 */
export function startCountdown(target, onZero) {
  zeroFn = onZero; zeroDone = Date.now() >= target;
  clearInterval(ticker);
  ticker = setInterval(tick, 1000);
  requestAnimationFrame(tick);
}
/** 칩 안에서 줄어드는 시계 글자 */
export const cdText = (target, pre = "") => h("span", { "data-cd": String(target), "data-cd-pre": pre }, `${pre}${clock(target - Date.now())}`);

/** 「우리의 Recap」 위 카운트다운 카드. v = 방, target = 이 기기 시계로 공개 때 */
export function countdownCard(v, target, { onPush } = {}) {
  const t = parts(target - Date.now());
  const box = (cls, val, unit, hidden = false) => h("span", { class: "cd-box", hidden }, h("b", { class: cls }, val), h("small", {}, unit));
  const up = (v.recaps || []).length, n = v.members.length, all = n > 0 && up >= n;
  return h("div", { class: `rv-count surface${all ? " rv-ready" : ""}`, role: "timer", "aria-label": `Recap 공개까지 남은 시간` },
    all ? h("p", { class: "rv-count-top" }, h("span", { class: "rv-lock", "aria-hidden": "true" }, icon.unlock(16)), `${n}명 모두 올렸어요! 열리기까지`)
      : h("p", { class: "rv-count-top" }, h("span", { class: "rv-lock", "aria-hidden": "true" }, icon.lock(16)), "모두의 Recap이 열리기까지"),
    h("div", { class: "rv-clock", "data-cd": String(target), "data-cd-kind": "big" },
      box("cd-d", String(t.d), "일", !t.d), box("cd-h", t.hh, "시간"), box("cd-m", t.mm, "분"), box("cd-s", t.ss, "초")),
    h("p", { class: "muted rv-count-sub" }, all ? `${when(v.recapReveal.at)}이 되면 바로 열려요` : `${when(v.recapReveal.at)} 공개 · ${up}/${n}명이 올렸어요 · 모두 올려야 열려요`),
    pushButton(v, onPush),
    calButton(v));
}

/** 공개 시간은 지났는데 아직 안 올린 사람이 있을 때: 누구를 기다리는지 보여 줘요. 마지막 사람이 올리면 바로 열려요 */
export function waitCard(v, { onPush } = {}) {
  const upIds = new Set((v.recaps || []).map((r) => r.id));
  const left = v.members.filter((m) => !upIds.has(m.id));
  const meLeft = left.some((m) => m.id === v.me.id);
  return h("div", { class: "rv-count rv-wait surface", role: "status" },
    h("p", { class: "rv-count-top" }, h("span", { class: "rv-lock", "aria-hidden": "true" }, icon.lock(16)), "모두 올리면 바로 열려요"),
    h("p", { class: "rv-wait-big" }, h("b", {}, `${v.members.length - left.length}`), `/${v.members.length}명`),
    h("p", { class: "muted rv-count-sub" }, left.length ? `기다리는 중: ${left.map((m) => (m.id === v.me.id ? `${m.name}(나)` : m.name)).join(", ")}` : "곧 열려요"),
    meLeft ? h("p", { class: "rv-wait-me" }, "내 Recap을 올리면 친구들이 기다리지 않아도 돼요 🙌") : null,
    pushButton(v, onPush));
}

// 공개 시간 전에 모두 올렸을 때 방마다 한 번: 작은 폭죽(이제 열 수 있어요)
const ALLUP = "growit-room-allup-v1";
export function cheerAllUp(roomId) {
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(ALLUP) || "{}") || {}; } catch { /* 새로 */ }
  if (seen[roomId]) return false;
  try { localStorage.setItem(ALLUP, JSON.stringify({ ...seen, [roomId]: Date.now() })); } catch { /* 괜찮아요 */ }
  setTimeout(() => confetti({ power: 0.7 }), 300);
  return true;
}

/** 공개된 뒤 「우리의 Recap」 맨 위 파티 배너. n = 올린 사람 수 */
export function revealBanner(n, total) {
  return h("div", { class: "rv-party", role: "status", onclick: () => confetti({ power: 0.5 }) },
    h("span", { class: "rv-party-bits", "aria-hidden": "true" }, ...[1, 2, 3, 4, 5, 6].map((i) => h("i", { class: `b${i}` }))), // 종이 조각 모양(글자 이모지 대신)
    h("p", { class: "rv-party-kicker" }, "RECAP OPEN"),
    h("p", { class: "rv-party-title" }, "Recap이 공개됐어요!"),
    h("p", { class: "rv-party-sub" }, n >= total ? `${n}명 모두의 2026 Recap이 열렸어요. 하나씩 같이 봐요!` : `${n}명의 2026 Recap이 열렸어요. 나중에 올리는 친구 것도 바로 보여요.`));
}

// 「공개되면 알림 받기」: 이 기기를 이 방 공개 알림에 등록해요. 다시 누르면 꺼요
function pushButton(v, onChange) {
  const on = !!(v.revealPush && v.revealPush.on);
  const btn = h("button", { type: "button", class: `btn sm ${on ? "ghost" : "secondary"} rv-push` }, icon.bell(14), on ? "공개 알림 켜짐" : "공개되면 알림 받기");
  // 아직 알림을 받을 수 없는 곳(그로잇 앱 화면 안 · 알림 서버 키가 없을 때)에서는 버튼을 띄우지 않아요(12/19 다원님: "준비중인건 표출하지마")
  if (!on && window.ReactNativeWebView) btn.hidden = true;
  else if (!on) recapFetch("/api/push", { cache: "no-store" }).then((r) => { if (!r.ok) btn.hidden = true; }).catch(() => {});
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      if (on) {
        await api(null, { roomId: v.room.id, body: { action: "push_room_off", roomId: v.room.id } });
        toast("공개 알림을 껐어요. 앱에 들어오면 팝업으로는 알려 드려요");
      } else {
        // 카톡 안 · iPhone Safari 탭은 구독이 안 돼요: 바깥 브라우저 · 홈 화면 추가를 먼저 안내해요(그로잇 앱 화면은 아래 안내 그대로)
        const path = window.ReactNativeWebView ? "ok" : myPushPath();
        if (path !== "ok") { btn.disabled = false; return path === "kakao" ? outSheet("공개 알림을 받으려면") : homeSheet(); }
        const d = await deviceSub();
        if (!d.sub) {
          btn.disabled = false;
          return toast({
            off: "지금은 알림을 켤 수 없어요. 공개되면 앱에 들어올 때 팝업으로 알려 드려요",
            denied: "브라우저 알림이 꺼져 있어요. 설정에서 켜 주세요. 앱에 들어오면 팝업으로도 알려 드려요",
            unsupported: window.ReactNativeWebView // 그로잇 앱 화면 안: 홈 화면에 추가해도 웹 푸시를 못 받아요
              ? "앱 화면에서는 아직 공개 알림을 받을 수 없어요. 공개되면 방에 들어올 때 팝업으로 알려 드려요"
              : "이 브라우저는 알림을 받을 수 없어요. 공개되면 방에 들어올 때 팝업으로 알려 드려요",
          }[d.state] || "알림을 켜지 못했어요. 잠시 뒤 다시 해 주세요", 4200);
        }
        await api(null, { roomId: v.room.id, body: { action: "push_room", roomId: v.room.id, sub: d.sub } });
        track("room_reveal_push");
        toast("공개되면 이 기기로 알려 드릴게요 🔔");
      }
      onChange && onChange();
    } catch (e) { toast(e.message); btn.disabled = false; }
  });
  return btn;
}

// ---------- 공개 팝업 ----------
let popOpen = false;
/** 공개 팝업(뒤를 어둡게). faces = 올린 사람 캐릭터, names = 올린 사람 이름, onGo = 「Recap 보러 가기」 */
export function revealPopup({ roomId, roomName, names = [], faces = [], onGo }) {
  if (popOpen || document.querySelector(".sheet-back")) return false; // 다른 창이 떠 있으면 다음에 들어올 때 보여 줘요
  popOpen = true;
  markRevealSeen(roomId);
  track("room_reveal_pop");
  const who = names.length > 2 ? `${names.slice(0, 2).join(", ")} 외 ${names.length - 2}명` : names.join(", ");
  const opener = document.activeElement;
  const onKey = (e) => { if (e.key === "Escape") close(); };
  function close() {
    document.removeEventListener("keydown", onKey);
    back.classList.remove("open");
    setTimeout(() => { back.remove(); popOpen = false; if (!document.querySelector(".sheet-back")) document.body.classList.remove("lock"); opener?.focus?.({ preventScroll: true }); }, 220);
  }
  const goBtn = h("button", { type: "button", class: "btn lg primary block", onclick: () => { track("room_reveal_go"); close(); onGo && onGo(); } }, icon.play(18), "Recap 보러 가기");
  const pop = h("div", { class: "rv-pop", role: "dialog", "aria-modal": "true", "aria-labelledby": "rv-pop-title" },
    h("div", { class: "rv-burst", "aria-hidden": "true" }, h("span", { class: "rv-rays" }), h("span", { class: "rv-spark s1" }, "✦"), h("span", { class: "rv-spark s2" }, "✧"), h("span", { class: "rv-spark s3" }, "✦"), h("span", { class: "rv-film" }, "🎬")),
    faces.length ? h("span", { class: "ava-stack rv-faces many", "aria-hidden": "true" }, ...faces.slice(0, 4)) : null,
    h("h2", { id: "rv-pop-title" }, `「${roomName}」`, h("br"), "Recap이 공개됐어요!"),
    h("p", { class: "rv-pop-sub" }, names.length ? `${who}의 2026 Recap이 한꺼번에 열렸어요. 방 친구들과 같이 봐요.` : "이제 올리면 바로 방 친구들이 볼 수 있어요. 내 Recap을 올려 보세요."),
    goBtn,
    h("button", { type: "button", class: "btn lg ghost block", onclick: close }, "나중에 볼게요"));
  const back = h("div", { class: "rv-back", onclick: (e) => { if (e.target === back) close(); } }, pop);
  document.body.append(back);
  document.body.classList.add("lock");
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => back.classList.add("open"));
  setTimeout(party, 180); // 공개 순간: 크게 폭죽
  setTimeout(() => goBtn.focus({ preventScroll: true }), 60);
  return true;
}
