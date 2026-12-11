import { recapFetch, recapUrl } from "./growit-host.js";
// 나의 recap(그로롱 릴스) 만드는 중 지켜보기 + 완성 알림
//   · 만드는 중인 릴스가 있으면 어느 화면에 있든 5초마다 영상 서버에 단계를 물어요(앱 전체에서 한 곳만 물어요)
//   · 완성되면 한 번만: 기기 알림(푸시) + 앱 안 토스트 + 홈 종(알림) 목록 + 「나의 recap 보기」 버튼 배지
//   · 릴스 화면에서 영상을 보면 "봤어요"로 바꿔 배지·알림을 지워요
// 기기 알림: 앱이 열려 있으면 여기서 바로 띄우고, 앱을 닫아 두면 웹 푸시(public/sw.js + api/push.js)가 대신 알려요
import { toast, track } from "./dom.js";
import { stagePercent, waitGiveUp } from "./video-input.js";

const JOB = "growit-reels-v1";        // 만들던 영상 { id, at } — reels.js 와 같이 써요
const DONE = "growit-reels-done";     // 완성 알림 { id, at, seen }
const CODE = "growit-video-code";
const POLL_MS = 5000;
const DAY = 24 * 3600e3;
const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* 괜찮아요 */ } } };

// 지금 만들고 있는(또는 24시간 안에 만든) 릴스
export function reelsJob() {
  const j = ls.get(JOB);
  return j && j.id && Date.now() - j.at < DAY ? j : null;
}
// 이 영상이 이미 완성된 적이 있는지(완성된 영상은 서버가 잠깐 꺼져도 24시간 동안 그만두지 않아요)
export const wasReady = (id) => { const d = ls.get(DONE); return !!(d && d.id === id); };
export async function reelsStatus(id) {
  const code = ls.get(CODE);
  let r;
  try { r = await recapFetch(`/api/video?id=${id}`, { cache: "no-store", headers: code ? { "X-Team-Code": code } : {} }); }
  catch { throw Object.assign(new Error("인터넷 연결을 확인해 주세요."), { status: 0 }); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || "잠시 문제가 생겼어요."), { status: r.status });
  return d;
}

// 완성됐는데 아직 안 본 recap 이 있나요(홈 배지 · 종 알림)
export function recapUnseen() {
  const d = ls.get(DONE), j = reelsJob();
  return !!(d && !d.seen && j && j.id === d.id);
}
export function markSeen(id) {
  const d = ls.get(DONE);
  if (d && d.id === id && !d.seen) { ls.set(DONE, { ...d, seen: true }); emit(last); }
}

// 완성 처리: 같은 영상은 한 번만 알려요. watching=릴스 화면에서 지금 보고 있으면 알림 없이 "봤어요"로
export function markReady(id, { watching = false } = {}) {
  const d = ls.get(DONE);
  if (d && d.id === id) return;
  ls.set(DONE, { id, at: Date.now(), seen: watching });
  if (watching) return;
  track("reels_notify");
  pushNotice();
  if (!document.hidden) toast("🎬 나의 recap이 완성됐어요! 「나의 recap 보기」에서 확인해 보세요", 4000);
}

// 기기 알림 권한: 「이대로 만들기」를 누를 때(사용자 동작 안에서) 한 번 물어요
export function askNotify() {
  try { if ("Notification" in window && Notification.permission === "default") return Notification.requestPermission().catch(() => "default"); } catch { /* 지원 안 하는 브라우저 */ }
  return Promise.resolve(notifyState());
}
export const notifyState = () => ("Notification" in window ? Notification.permission : "unsupported");

// 서비스 워커(웹 푸시 받기). 지원하지 않으면 null
let swReg = null;
async function sw() {
  if (swReg) return swReg;
  if (!("serviceWorker" in navigator)) return null;
  try { swReg = await navigator.serviceWorker.register("/recap/sw.js", { type: "module" }); await navigator.serviceWorker.ready; return swReg; } catch { return null; }
}
// 이 기기의 웹 푸시 주소. { sub } 또는 { state: "off"(서버에 키 없음) | "denied" | "unsupported" | "fail" }
export async function deviceSub(permission) {
  try {
    const perm = await (permission || askNotify());
    if (perm !== "granted") return { state: perm === "unsupported" ? "unsupported" : "denied" };
    const reg = await sw();
    if (!reg || !reg.pushManager) return { state: "unsupported" };
    const k = await recapFetch("/api/push", { cache: "no-store" });
    if (!k.ok) return { state: "off" };
    const { key } = await k.json();
    let sub = await reg.pushManager.getSubscription();
    if (sub && sub.options && sub.options.applicationServerKey && b64u(sub.options.applicationServerKey) !== key) { await sub.unsubscribe(); sub = null; } // 서버 키가 바뀌었어요
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(key) });
    return { sub: sub.toJSON() };
  } catch { return { state: "fail" }; }
}
// 이 영상이 완성되면 앱을 닫아 둬도 알려 달라고 서버에 등록해요. 결과: "on" | "off"(서버에 키 없음) | "denied" | "unsupported" | "fail"
export async function subscribePush(jobId, permission) {
  const d = await deviceSub(permission);
  if (!d.sub) return d.state;
  try {
    const r = await recapFetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: jobId, sub: d.sub }) });
    if (!r.ok) return "fail";
    track("reels_push_on");
    return "on";
  } catch { return "fail"; }
}
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function pushNotice() {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const opts = { body: "그로롱이 대신 살아 본 내 1년 릴스를 확인해 보세요.", icon: "/recap/img/grorong/ai-face.png", tag: "growit-recap", data: { url: "/?reels=1" } };
    const reg = swReg || (await sw());
    if (reg) return reg.showNotification("나의 recap이 완성됐어요 🎬", opts); // 모바일은 서비스 워커로만 띄울 수 있어요
    const n = new Notification("나의 recap이 완성됐어요 🎬", opts);
    n.onclick = () => { window.focus(); n.close(); location.href = recapUrl("/?reels=1"); };
  } catch { /* 알림을 못 띄워도 토스트·배지는 보여요 */ }
}

// ---------- 지켜보기 ----------
// 받는 값: null(만드는 릴스 없음) | { id, pct, stage, failed }
const subs = new Set();
let last = null, timer = null, polling = false;
let okAt = { id: null, at: 0 }; // 영상마다 마지막으로 영상 서버의 대답을 받은 때
function emit(x) { last = x; subs.forEach((f) => f(x)); }
export function onReels(cb) {
  subs.add(cb);
  if (last) cb(last);
  watchReels();
  return () => subs.delete(cb);
}
export function watchReels() {
  if (timer || polling) return;
  tick();
}
async function tick() {
  timer = null;
  const job = reelsJob();
  if (!job) return emit(null);
  const d = ls.get(DONE);
  if (d && d.id === job.id) return emit({ id: job.id, pct: 100, stage: "ready" }); // 이미 완성(더 묻지 않아요)
  if (onReelsPage()) { timer = setTimeout(tick, POLL_MS); return; } // 릴스 화면은 스스로 물어봐요(두 번 묻지 않게)
  polling = true;
  try {
    const st = await reelsStatus(job.id);
    if ((reelsJob() || {}).id !== job.id) return; // 그새 다시 만들기를 눌렀어요
    okAt = { id: job.id, at: Date.now() };
    const p = stagePercent(st);
    if (st.stage === "failed" || (st.stage !== "ready" && waitGiveUp({ startedAt: job.at, lastOk: null }))) return emit({ id: job.id, pct: null, stage: "failed", failed: true });
    emit({ id: job.id, pct: p, stage: st.stage });
    if (st.stage === "ready") { markReady(job.id, { watching: onReelsPage() }); return emit({ id: job.id, pct: 100, stage: "ready" }); }
  } catch (e) {
    if (e.status === 404 || e.status === 400) return emit({ id: job.id, pct: null, stage: "failed", failed: true });
    // 서버가 잠깐 꺼졌으면 계속 물어봐요. 오래 닿지 않거나 만든 지 너무 오래됐으면 그만둬요(릴스 화면에서 다시 만들 수 있어요)
    if (okAt.id !== job.id) okAt = { id: job.id, at: Date.now() };
    if (waitGiveUp({ startedAt: job.at, lastOk: okAt.at })) return emit({ id: job.id, pct: null, stage: "failed", failed: true });
  } finally { polling = false; }
  timer = setTimeout(tick, POLL_MS);
}
const onReelsPage = () => !document.hidden && new URLSearchParams(location.search).get("reels") === "1";
