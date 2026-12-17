// 방 초대장 글귀: 서버(링크 미리보기)와 화면(초대장 그림)이 같이 써요. DOM 을 쓰지 않아요.

// 초대장 그림 판. 그림 모양을 바꾸면 올려 둔 초대장을 다시 그리게 판을 올려요.
// 초대 창(app.js inviteSheet)이 그림 모듈(invite-card.js)을 받기 전에 "새로 올릴까"를 정해야 해서 여기 둬요
export const ART_V = "tag-2";

/** 모임 날짜 → "12월 28일 (일)" (한국 시간). 없거나 잘못됐으면 "" */
export function meetLabel(iso) {
  const ms = Date.parse(iso || "");
  if (Number.isNaN(ms)) return "";
  const p = Object.fromEntries(new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", weekday: "short" })
    .formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return `${p.month}월 ${p.day}일 (${p.weekday})`;
}

/** 링크 미리보기 제목 · 설명 */
export function inviteMeta({ name, host, meetAt } = {}) {
  const room = String(name || "").trim() || "회고 방";
  const when = meetLabel(meetAt);
  return {
    title: `「${room}」 회고 방에 초대받았어요`,
    description: `${host ? `${host}님이 초대했어요. ` : ""}${when ? `${when} 모임 전까지 ` : ""}카드 10장에 답하고, 모임 날 서로의 엔딩 크레딧을 같이 열어요.`,
  };
}
