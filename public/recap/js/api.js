import { recapFetch, roomIdFromInvite } from "./growit-host.js";
import { deleteRoomHistory, firstLoad, putRoomHistory, roomHistory } from "./room-history.js";
// 서버 호출과 이 기기에 남기는 방 열쇠.
// 방마다 { memberId, key, name, roomName } 를 이 브라우저에 저장해요.
const STORE = "growit-room-v1";
const SEAT_PREFIX = "seat:";
const INVITE_PREFIX = "growit-room-invite-v1:";

function localRooms() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORE) || "{}");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch { return {}; }
}
const seatTime = (record) => record?.savedAt || record?.at || 0;
const hasSeat = (record) => Boolean(record?.memberId && record.key);
export function myRooms() {
  const rooms = localRooms();
  for (const [key, record] of roomHistory) {
    if (!key.startsWith(SEAT_PREFIX) || !hasSeat(record)) continue;
    const id = key.slice(SEAT_PREFIX.length);
    if (!hasSeat(rooms[id]) || seatTime(record) >= seatTime(rooms[id])) rooms[id] = record;
  }
  return rooms;
}
export const seat = (roomId) => myRooms()[roomId] || null;
// v.at을 주면 그 시각을 그대로 써요(별명만 바꿀 때 방 목록 순서가 안 바뀌게)
export async function saveSeat(roomId, v) {
  const all = myRooms();
  const now = Date.now();
  const record = { ...all[roomId], ...v, at: v.at || now, savedAt: now };
  all[roomId] = record;
  const backup = putRoomHistory(SEAT_PREFIX + roomId, record);
  const inviteKey = INVITE_PREFIX + roomId;
  try {
    localStorage.setItem(STORE, JSON.stringify(all));
    if (hasSeat(record)) localStorage.removeItem(inviteKey);
  } catch { /* 같은 기록은 IndexedDB에도 보관해요 */ }
  const cleanup = hasSeat(record) && roomHistory.has(inviteKey) ? deleteRoomHistory(inviteKey) : null;
  await Promise.all([backup, cleanup]);
}

function localInvites() {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(INVITE_PREFIX)).flatMap((key) => {
      try { return [[key, JSON.parse(localStorage.getItem(key))]]; }
      catch { return []; }
    });
  } catch { return []; }
}

export function invitedRooms() {
  const rooms = myRooms();
  const invites = new Map(localInvites());
  for (const [key, record] of roomHistory) {
    if (key.startsWith(INVITE_PREFIX) && record?.openedAt >= (invites.get(key)?.openedAt || 0)) invites.set(key, record);
  }
  return Array.from(invites).flatMap(([key, invite]) => {
    const id = key.slice(INVITE_PREFIX.length);
    return roomIdFromInvite(id) === id && !hasSeat(rooms[id]) && typeof invite?.name === "string" && Number.isFinite(invite.openedAt)
      ? [{ id, name: invite.name, openedAt: invite.openedAt }] : [];
  }).sort((a, b) => b.openedAt - a.openedAt);
}

export async function restoreRoomHistory() {
  await firstLoad;
  for (const [id, record] of Object.entries(myRooms())) {
    const key = SEAT_PREFIX + id;
    if (hasSeat(record) && (!roomHistory.has(key) || seatTime(record) > seatTime(roomHistory.get(key)))) putRoomHistory(key, record);
  }
  for (const { id, name, openedAt } of invitedRooms()) {
    const key = INVITE_PREFIX + id;
    if (openedAt > (roomHistory.get(key)?.openedAt || 0)) putRoomHistory(key, { name, openedAt });
  }
}

export async function openRoomInvite(id) {
  const { preview } = await api({ id });
  if (preview?.id === id && typeof preview.name === "string" && !hasSeat(seat(id))) {
    const key = INVITE_PREFIX + id;
    const record = { name: preview.name, openedAt: Date.now() };
    const backup = putRoomHistory(key, record);
    try { localStorage.setItem(key, JSON.stringify(record)); } catch { /* IndexedDB에서 복원해요 */ }
    await backup;
  }
  return preview;
}

export async function api(params, { body, roomId } = {}) {
  const s = roomId ? seat(roomId) : null;
  const headers = { ...(body ? { "Content-Type": "application/json" } : {}), ...(s ? { "X-Member": s.memberId, "X-Key": s.key } : {}) };
  const qs = params ? "?" + new URLSearchParams(params) : "";
  // 읽기(GET)는 느린 망에서 무한정 기다리지 않게 15초에 끊어요. 보내기(POST)는 끊지 않아요: 서버가 이미 처리했는데 끊으면 방 · 자리가 두 번 생길 수 있어요
  const ctl = !body && typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl && setTimeout(() => ctl.abort(), 15000);
  let r, data;
  try {
    r = await recapFetch("/api/room" + qs, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: ctl?.signal });
    data = await r.json().catch((e) => { if (ctl?.signal.aborted) throw e; return {}; });
  } catch {
    throw new Error(ctl?.signal.aborted ? "응답이 너무 늦어요. 잠시 뒤 다시 해 주세요." : navigator.onLine === false ? "인터넷이 끊겼어요. 연결되면 다시 해 주세요." : "인터넷 연결을 확인해 주세요.");
  } finally { clearTimeout(timer); }
  if (!r.ok) throw Object.assign(new Error(data.error || "잠시 문제가 생겼어요."), { status: r.status });
  return data;
}

const photoCache = new Map();
export async function photo(roomId, card, of) {
  const k = `${roomId}:${card}:${of}`;
  if (!photoCache.has(k)) photoCache.set(k, api({ id: roomId, photo: card, of }, { roomId }).then((d) => d.data).catch((e) => { photoCache.delete(k); throw e; }));
  return photoCache.get(k);
}
export const forgetPhoto = (roomId, card, of) => photoCache.delete(`${roomId}:${card}:${of}`);

/* ---------- 시간 글 ---------- */
const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
export function when(iso) {
  const d = new Date(iso);
  const h = d.getHours(), m = d.getMinutes();
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]}) ${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${String(m).padStart(2, "0")}`;
}
export function until(ms) {
  if (ms <= 0) return "곧";
  const min = Math.ceil(ms / 60e3);
  if (min < 60) return `${min}분 뒤`;
  const hr = Math.floor(min / 60), rm = min % 60;
  if (hr < 24) return rm ? `${hr}시간 ${rm}분 뒤` : `${hr}시간 뒤`;
  const day = Math.floor(hr / 24), rh = hr % 24;
  return rh ? `${day}일 ${rh}시간 뒤` : `${day}일 뒤`;
}

// 팀 테스트(12/7)에서는 회고 질문(뽑기 · 뽑은 질문 · 엔딩 크레딧)을 잠시 숨기고, 방에서는 「우리의 Recap」만 봐요.
// 방장이 정한 공개 시간(meetAt)에 모두의 Recap이 한꺼번에 열려요. 다시 켜려면 false 로 바꿔요
export const QNA_HIDDEN = true;

// 방 상태를 홈 화면에 보여 줄 한 줄로 (목록형 홈과 행성형 홈이 같이 써요)
export function summarize(v) {
  const now = Date.parse(v.now);
  if (QNA_HIDDEN) {
    const rv = v.recapReveal || { open: true, at: null };
    const up = (v.recaps || []).length;
    const chip = rv.open ? { text: up ? `Recap ${up}개 열림` : "Recap 공개됨", cls: up ? "primary" : "" }
      : rv.at ? { text: `Recap 공개 ${until(Date.parse(rv.at) - now)}`, cls: "soft" }
      : { text: "공개 시간 미정", cls: "" };
    return { members: v.members.length, looks: v.members.map((m) => m.look), mine: 0, todo: 0, credits: false, party: false, chip, recapText: `Recap ${up}/${v.members.length}명 올림` };
  }
  const mine = v.cards.filter((c) => c.mine).length;
  const todo = v.cards.filter((c) => c.open && !c.mine).length;
  const my = v.credits.find((c) => c.id === v.me.id);
  const credits = !!(my && my.canView);
  const nextLocked = v.cards.find((c) => !c.open);
  const chip = v.party && v.party.open ? { text: "파티 방 열림", cls: "primary" }
    : credits ? { text: "크레딧 열림", cls: "primary" }
    : todo ? { text: `답할 카드 ${todo}장`, cls: "soft" }
    : nextLocked ? { text: `다음 카드 ${until(Date.parse(nextLocked.openAt) - now)}`, cls: "" }
    : v.room.meetAt && Date.parse(v.room.meetAt) > now ? { text: `모임 ${until(Date.parse(v.room.meetAt) - now)}`, cls: "" }
    : { text: "모두 답했어요", cls: "" };
  return { members: v.members.length, looks: v.members.map((m) => m.look), mine, todo, credits, party: !!(v.party && v.party.open), chip };
}
