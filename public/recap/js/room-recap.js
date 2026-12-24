import { recapFetch } from "./growit-host.js";
// 방 친구들끼리 Recap 보기: 내 Recap(그로롱 릴스) 영상을 들어간 방마다 올리고 내려요.
// 올린 영상은 그 방 참여자만, 방(/api/room)을 거쳐서 받아요. 팀 코드는 없어도 돼요(영상 번호는 친구들에게 보내지 않아요).
// BGM이 원곡이라 방 밖으로 내보내는 저장·공유 버튼은 두지 않아요.
import { h, icon, toast, track } from "./dom.js";
import { api, seat, myRooms } from "./api.js";
import { reelsStatus, wasReady } from "./reels-notify.js";
import { myStoryPages } from "./my-story.js";
import { shareStory } from "./story-data.js";
import { openStory } from "./story.js";

const JOB = "growit-reels-v1"; // reels.js 와 같은 열쇠: 지금 내 Recap 영상 번호 { id, at, photos } (24시간)
const KEEP_MS = 24 * 3600e3;

/** 지금 올릴 수 있는 내 Recap(만든 지 24시간 안). 없으면 null */
export function myRecapJob() {
  try {
    const j = JSON.parse(localStorage.getItem(JOB) || "null");
    return j && j.id && Date.now() - j.at < KEEP_MS ? j : null;
  } catch { return null; }
}

// 올릴 내 스토리: 「나의 Recap」에서 보는 것과 같은 장들(사진 · 생일은 빼요). 영상 서버 결과를 못 받으면 결과 없이 만들어요
async function storyFor(roomId, job) {
  let st = null;
  try { st = await reelsStatus(job); } catch { /* 결과 없이 */ }
  const t = st && st.music && st.music.track;
  const playing = t && st.music.bgm === "done" ? t : null;
  try { return shareStory(myStoryPages({ name: (seat(roomId) || {}).name || "나", result: st && st.result, playing, chapters: st && st.chapters })); } catch { return null; }
}
// 방마다 따로: 방에서 「만들기 · 다시 만들기」로 만든 Recap(job.room)은 그 방에만 올라가요. 다른 방 Recap은 그대로예요.
//   방을 정하지 않고(홈 · My) 만든 Recap은 이 방만의 Recap이 없는 방에만 올라가요(방에서 따로 만든 건 덮지 않아요)
const ROOMS = "growit-recap-rooms-v1"; // { [roomId]: { job, own } } 이 기기에서 방마다 올린 내 Recap(own = 그 방에서 만든 것)
function roomsGet() { try { return JSON.parse(localStorage.getItem(ROOMS) || "{}") || {}; } catch { return {}; } }
/** 이 기기에서 방마다 올린 내 Recap 기록 { [roomId]: { job, own } } (내 Recap 목록 창이 써요) */
export const recapRooms = () => roomsGet();
function roomsSet(roomId, job, own) { const m = roomsGet(); m[roomId] = { job, own: !!own }; try { localStorage.setItem(ROOMS, JSON.stringify(m)); } catch { /* 괜찮아요 */ } }
/** 이 Recap(job)이 이 방에 올라갈 Recap인가요 */
export function jobFor(roomId, job, rooms = roomsGet()) {
  if (!job) return false;
  if (job.room) return job.room === roomId;
  const cur = rooms[roomId];
  return !cur || !cur.own || cur.job === job.id;
}

/** → { opened }: 공개 시간이 지났고 내가 마지막으로 올려서 지금 열렸으면 true */
// own: 다른 방 Recap을 골라 이 방에 올렸으면 true(나중에 홈에서 새로 만든 Recap이 덮지 않게)
export async function shareRecap(roomId, job, { auto = false, own = null } = {}) {
  const story = await storyFor(roomId, job);
  const d = await api(null, { roomId, body: { action: "recap_share", roomId, job, story, storyV: STORY_V } });
  autoMark(job, roomId, "up");
  const cur = myRecapJob();
  roomsSet(roomId, job, own ?? !!(cur && cur.id === job && cur.room === roomId));
  track(auto ? "room_recap_auto" : "room_recap_share");
  return { opened: !!(d && d.opened) };
}

// 자동 올리기: Recap 영상이 완성되면 들어간 방마다 알아서 올려요(「올리기」 버튼을 못 찾아도 되게).
//   · 영상마다 방별로 한 번만: up = 올렸어요 · gone = 그 방에 더 못 들어가요(내리기 버튼은 없어요. 예전에 내려 둔 off 방에도 올려요)
//   · 예전 Recap이 올라가 있던 방은 새 Recap으로 바꿔요. 완성 뒤 24시간 안에 새로 들어간 방에도 올려요
//   · 방 시드(memberId · key)가 없는 방(미리보기만 한 방)은 건너뛰어요
const AUTO = "growit-recap-auto-v1"; // { job, rooms: { [roomId]: "up" | "gone" } }
function autoGet(job) {
  try { const a = JSON.parse(localStorage.getItem(AUTO) || "null"); if (a && a.job === job && a.rooms) return a; } catch { /* 새로 */ }
  return { job, rooms: {} };
}
function autoMark(job, roomId, st) {
  if (!job || !roomId) return;
  const a = autoGet(job); a.rooms[roomId] = st;
  try { localStorage.setItem(AUTO, JSON.stringify(a)); } catch { /* 괜찮아요 */ }
}
/** 자동으로 올릴 방: 들어가 있고(시드가 있고) 이 영상으로 아직 아무것도 안 한 방 */
export const autoTargets = (rooms, rec, job = null, map = undefined) => Object.entries(rooms || {}).filter(([id, s]) => s && s.memberId && s.key && !(rec && rec.rooms && (rec.rooms[id] === "up" || rec.rooms[id] === "gone")) && (!job || jobFor(id, job, map))).map(([id]) => id);
let autoBusy = false;
/** 완성된 내 Recap(jobId)을 아직 안 올린 방에 올려요 → 올린 방 번호들. 다 못 올렸으면(인터넷 등) 다음에 다시 해요 */
export async function autoShareRecap(jobId) {
  const job = myRecapJob();
  if (autoBusy || !job || job.id !== jobId) return [];
  autoBusy = true;
  const done = [], names = [], opened = [];
  try {
    const rooms = myRooms();
    for (const roomId of autoTargets(rooms, autoGet(job.id), job)) {
      try {
        const r = await shareRecap(roomId, job.id, { auto: true });
        done.push(roomId); (r.opened ? opened : names).push(rooms[roomId].roomName || "회고 방");
      } catch (e) { if ([403, 404, 410].includes(e.status)) autoMark(job.id, roomId, "gone"); }
    }
  } finally { autoBusy = false; }
  if (opened.length) toast(`${opened.join(", ")}: 모두 올려서 Recap이 공개됐어요 🎬`, 4000);
  else if (names.length) toast(names.length === 1 ? `내 Recap을 「${names[0]}」에 올렸어요` : `내 Recap을 방 ${names.length}곳에 올렸어요`, 4000);
  return done;
}
/** 방장이 모두의 Recap을 지금 열어요. force = 공개 시간이 지났는데 안 올린 사람이 있을 때 「무시하고 열기」 */
export async function openRecapsNow(roomId, { force = false } = {}) {
  await api(null, { roomId, body: { action: "recap_open", roomId, ...(force ? { force: true } : {}) } });
  track(force ? "room_recap_force" : "room_recap_open");
}

// 친구가 올린 영상을 3.5MB 조각으로 받아 이어 붙여요(/api/video 와 같은 방식)
const seatHeaders = (roomId) => { const s = seat(roomId); return s ? { "X-Member": s.memberId, "X-Key": s.key } : {}; };
export async function fetchRecap(roomId, member, onPart, isAlive, file = "") {
  const headers = seatHeaders(roomId);
  const parts = [];
  let total = null, got = 0;
  for (let n = 0; n < 20 && isAlive(); n++) {
    let r;
    try { r = await recapFetch(`/api/room?${new URLSearchParams({ id: roomId, recap: member, part: String(n), ...(file ? { file } : {}) })}`, { headers, cache: "no-store" }); }
    catch { throw new Error("인터넷 연결을 확인해 주세요."); }
    if (r.status === 416) break;
    if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || "영상을 받지 못했어요."); }
    const b = await r.arrayBuffer();
    total = total || Number(r.headers.get("X-Total")) || null;
    parts.push(b); got += b.byteLength;
    onPart(total ? got / total : 0);
    if (!b.byteLength || (total && got >= total)) break;
  }
  return new Blob(parts, { type: file === "bgm" ? "audio/mpeg" : "video/mp4" });
}

// 친구 Recap 스토리: 「나의 Recap」과 같은 스토리 화면으로 열어요. 영상 장과 BGM 은 이 방을 거쳐 받아요
async function openRoomStory(roomId, r) {
  const q = new URLSearchParams({ id: roomId, recap: r.id, story: "1" });
  const res = await recapFetch(`/api/room?${q}`, { headers: seatHeaders(roomId), cache: "no-store" });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d.error || "스토리를 받지 못했어요.");
  if (!Array.isArray(d.story) || !d.story.length) return false;
  let alive = true;
  const urls = [];
  const keep = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
  const videoP = fetchRecap(roomId, r.id, () => {}, () => alive).then(keep).catch(() => null);
  const bgmP = fetchRecap(roomId, r.id, () => {}, () => alive, "bgm").then((b) => (b.size > 10000 ? keep(b) : null)).catch(() => null);
  // 곡 전체를 받으면 끝까지 한 곡, 아니면 영상 소리를 이어 틀어요(reels.js 와 같아요)
  const bgmUrl = () => bgmP.then((full) => (full ? { url: full, clip: false } : videoP.then((v) => (v ? { url: v, clip: true } : null))));
  openStory(d.story, { look: Number.isInteger(r.look) ? r.look : undefined, videoUrl: () => videoP, bgmUrl, share: false, onClose: () => { alive = false; setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 500); } });
  return true;
}

/** 친구(또는 내)가 올린 Recap 영상 보기. r = { id, name, yearLine, song } */
export function playRoomRecap(roomId, r, { mine = false } = {}) {
  track("room_recap_play");
  if (r.story) { // 스토리로 올린 Recap 은 스토리로, 예전에 영상만 올린 건 영상으로 봐요
    openRoomStory(roomId, r).then((ok) => { if (!ok) playRoomVideo(roomId, r, { mine }); }).catch((e) => toast(e.message));
    return;
  }
  playRoomVideo(roomId, r, { mine });
}
function playRoomVideo(roomId, r, { mine = false } = {}) {
  let alive = true, url = "";
  const status = h("p", { class: "rr-status", "aria-live": "polite" }, "영상을 받는 중…");
  const bar = h("i");
  const load = h("div", { class: "rr-load" }, h("div", { class: "spinner" }), status, h("span", { class: "rr-bar", "aria-hidden": "true" }, bar));
  const video = h("video", { class: "rr-video", controls: true, playsinline: true, preload: "auto", hidden: true });
  const opener = document.activeElement;
  const onKey = (e) => { if (e.key === "Escape") close(); };
  function close() {
    alive = false;
    document.removeEventListener("keydown", onKey);
    video.pause();
    if (url) URL.revokeObjectURL(url);
    box.remove();
    document.body.classList.remove("lock");
    opener && opener.focus && opener.focus({ preventScroll: true });
  }
  const box = h("div", { class: "rr-player", role: "dialog", "aria-modal": "true", "aria-label": `${r.name}의 2026 Recap` },
    h("header", { class: "rr-top" },
      h("div", { class: "grow" }, h("b", {}, mine ? "내가 올린 2026 Recap" : `${r.name}의 2026 Recap`), r.yearLine ? h("small", {}, r.yearLine) : null),
      h("button", { type: "button", class: "icon-btn rr-x", "aria-label": "닫기", onclick: close }, icon.close(22))),
    h("div", { class: "rr-stage" }, load, video),
    h("footer", { class: "rr-foot" },
      r.song ? h("p", {}, `🎵 ${r.song} · 소리를 켜고 봐 주세요`) : null,
      h("p", { class: "muted" }, "BGM이 원곡이라 이 방 안에서만 봐 주세요.")));
  document.addEventListener("keydown", onKey);
  document.body.append(box);
  document.body.classList.add("lock");
  box.querySelector(".rr-x").focus();
  fetchRecap(roomId, r.id, (p) => { const n = Math.round(p * 100); status.textContent = `영상을 받는 중 ${n}%`; bar.style.width = `${n}%`; }, () => alive)
    .then((blob) => {
      if (!alive) return;
      url = URL.createObjectURL(blob);
      video.src = url;
      load.remove(); video.hidden = false;
      video.play().catch(() => { /* 소리 때문에 자동 재생이 막히면 재생 버튼을 눌러요 */ });
    })
    .catch((e) => { if (!alive) return; load.querySelector(".spinner")?.remove(); status.textContent = e.message; bar.parentElement.remove(); });
}

const upgraded = new Set(); // 이번에 스토리로 다시 올린 방
// 올리는 스토리 판: 스토리 장이 바뀌면 올려요(2: 2027 운세 장이 늘 들어가요 · 3: 그로롱 한마디 · 숫자로 본 2026). 방에 이보다 낮은 판이 올라가 있으면 다시 올려요
export const STORY_V = 3;
// 방에 올린 내 Recap 이 지금 Recap 보다 먼저 올린 것(예전 Recap)인지
export const isStale = (shared, job) => !!(shared && job && Date.parse(shared.at || 0) < job.at);

/** 이 방 내 줄의 상태: "making"(이 방에 올릴 Recap을 만드는 중) · "ready"(완성돼서 곧 올라가요) · "" */
export function myRecapState(roomId) {
  const job = myRecapJob();
  if (!job || !jobFor(roomId, job)) return "";
  return wasReady(job.id) ? "ready" : "making";
}
/** 방 화면의 「우리의 Recap」 내 줄에 붙일 버튼. 올리기 · 내리기는 없어요(만든 방에 자동으로 올라가요).
 *  · 이 방 Recap이 없으면 「만들기」, 올라가 있으면 「다시 만들기」(이 방 것만 새로 바뀌어요) → goMake(fresh)
 *  · 이 방에 올릴 Recap이 완성됐는데 아직 안 올라가 있으면(또는 예전 것이면) 지금 자동으로 올려요. onChange 는 방을 다시 불러와요 */
export function myRecapActions(roomId, shared, onChange, goMake) {
  const job = myRecapJob(), mine = job && jobFor(roomId, job);
  const rm = roomsGet()[roomId];
  const sameJob = mine && (rm ? rm.job === job.id : !job.room && !isStale(shared, job)); // 방에 올라간 게 지금 이 Recap인가요
  if (shared && (shared.story || 0) < STORY_V && sameJob && !upgraded.has(roomId)) { // 영상만 올렸거나 예전 스토리면 지금 스토리로 한 번 다시 올려요
    upgraded.add(roomId);
    shareRecap(roomId, job.id).then(onChange).catch(() => {});
  }
  const stale = shared && mine && (job.room === roomId ? !sameJob && Date.parse(shared.at || 0) < job.at : isStale(shared, job));
  if ((!shared || stale) && mine && wasReady(job.id)) autoShareRecap(job.id).then((ids) => { if (ids.includes(roomId)) onChange(); }).catch(() => {});
  if (mine && !wasReady(job.id)) return []; // 이 방에 올릴 Recap을 만드는 중이에요
  if (!shared) return [h("button", { type: "button", class: "btn sm secondary", onclick: () => goMake(false) }, "만들기")];
  return [h("button", { type: "button", class: "btn sm ghost rr-remake", onclick: () => goMake(true) }, "다시 만들기")];
}
