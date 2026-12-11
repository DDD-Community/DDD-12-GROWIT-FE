import { recapFetch } from "./growit-host.js";
// 옛 Recap 영상 지우기: 다시 만들면 영상 번호가 새로 생겨서, 쓰지 않게 된 옛 영상은 영상 서버에서 지워요(준석님 DELETE API).
//   · 영상을 만들 때 받은 ownerToken 을 영상 번호와 함께 이 기기에만 남겨요(방 친구가 번호를 알아도 못 지우게)
//   · 지금 내 Recap 이 완성된 뒤에만 지워요(새 것이 실패했는데 옛 것까지 지우지 않게)
//   · 지금 내 Recap, 그리고 방에 올라가 있는 Recap(방마다 따로 만든 것 포함)은 지우지 않아요
//   · 409(아직 만드는 중) · 인터넷 문제는 다음에 다시, 403(토큰이 틀림)은 다시 해도 안 되니 잊어요
// 이번 변경 전에 만든 영상은 토큰이 없어서 지울 수 없어요(목록에 없어요).
const OWN = "growit-video-owner-v1";      // { [영상 번호]: { token, at } }
const JOB = "growit-reels-v1";            // 지금 내 Recap 영상 { id, at } — reels.js 와 같은 열쇠
const DONE = "growit-reels-done";         // 완성된 영상 { id } — reels-notify.js 와 같은 열쇠
const ROOMS = "growit-recap-rooms-v1";    // { [방]: { job } } 방마다 올린 내 Recap — room-recap.js 와 같은 열쇠
const CODE = "growit-video-code";
const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 공간이 없어도 괜찮아요 */ } };

/** 영상을 만들 때 받은 토큰을 남겨요 */
export function keepOwner(id, token) {
  if (!id || typeof token !== "string" || !token) return;
  set(OWN, { ...(get(OWN) || {}), [id]: { token, at: Date.now() } });
}

/** 지워도 되는 옛 영상 번호들. own = 토큰 목록, job = 지금 내 Recap, done = 완성된 영상, rooms = 방마다 올린 Recap */
export function staleIds(own, job, done, rooms) {
  if (!own || !job || !job.id || !done || done.id !== job.id) return []; // 지금 Recap 이 완성되기 전에는 아무것도 안 지워요
  const keep = new Set([job.id, ...Object.values(rooms || {}).map((r) => r && r.job).filter(Boolean)]);
  return Object.keys(own).filter((id) => !keep.has(id));
}

let busy = false;
/** 옛 영상을 지워요 → 지운 개수. 앱이 열릴 때와 새 Recap 이 방에 올라간 뒤에 불러요 */
export async function sweepOldVideos() {
  if (busy) return 0;
  busy = true;
  let n = 0;
  try {
    const own = get(OWN) || {};
    const code = get(CODE);
    for (const id of staleIds(own, get(JOB), get(DONE), get(ROOMS))) {
      let r;
      for (let i = 0; i < 2; i++) { // 500(파일 정리 실패)이면 한 번 더: 남은 파일을 정리하고 끝나요
        try { r = await recapFetch("/api/video", { method: "DELETE", headers: { "Content-Type": "application/json", ...(code ? { "X-Team-Code": code } : {}) }, body: JSON.stringify({ id, ownerToken: own[id].token }) }); }
        catch { r = null; }
        if (!r || r.status !== 502) break;
      }
      if (!r) break; // 인터넷이 끊겼으면 다음에
      if (r.ok || r.status === 403 || r.status === 400) { const cur = get(OWN) || {}; delete cur[id]; set(OWN, cur); if (r.ok) n++; }
      // 409(아직 만드는 중) · 502 · 503(영상 서버 꺼짐) · 429 는 남겨 두고 다음에 다시
    }
  } finally { busy = false; }
  return n;
}
