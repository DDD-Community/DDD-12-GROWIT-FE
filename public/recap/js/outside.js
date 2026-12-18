// 카톡 밖에서 공개 알림 받기: 카톡 안 브라우저 → 바깥 브라우저, iPhone Safari → 홈 화면에 추가, 「캘린더에 추가」(.ics)
//   웹 푸시는 카톡 안 브라우저에선 안 되고, iPhone 은 홈 화면에 추가한 웹앱(iOS 16.4+)에서만 돼요
import { h, toast, track, sheet } from "./dom.js";
import { recapUrl } from "./growit-host.js";

/** 이 브라우저가 공개 알림을 어떻게 받을 수 있나요. → "kakao" | "ios-tab"(홈 화면에 추가해야 해요) | "ok"(바로 구독해 봐요) */
export function pushPath(ua = "", { standalone = false, touch = 0 } = {}) {
  if (/KAKAOTALK/i.test(ua)) return "kakao";
  return isIos(ua, touch) && !standalone ? "ios-tab" : "ok";
}
export const isIos = (ua = "", touch = 0) => /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1); // iPadOS Safari 는 Mac 처럼 보여요
const here = () => pushPath(navigator.userAgent, {
  standalone: !!navigator.standalone || !!(window.matchMedia && matchMedia("(display-mode: standalone)").matches),
  touch: navigator.maxTouchPoints || 0,
});
export const myPushPath = here;

/** 카톡 안 브라우저에서 이 주소를 기본 브라우저로 여는 주소 */
export const kakaoOut = (url) => `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 옛 방식으로 */ }
  const t = h("textarea", { style: { position: "fixed", opacity: "0" } }); t.value = text; document.body.append(t); t.select();
  try { return document.execCommand("copy"); } catch { return false; } finally { t.remove(); } // 실패해도 「복사하지 못했어요」 안내까지 가요
}

/** 카톡 안: 바깥 브라우저로 열자고 안내해요. why = 맨 위 한 줄(알림 · 캘린더에 따라 달라요) */
export function outSheet(why) {
  track("room_kakao_out_sheet");
  const url = location.href;
  const s = sheet({ title: "바깥 브라우저에서 열어 주세요", sub: why });
  s.body.append(
    h("p", { class: "muted" }, "카카오톡 안에서는 알림과 캘린더 추가가 잘 안 돼요. Safari·Chrome 같은 기본 브라우저에서 이 방을 열면 받을 수 있어요."),
    h("button", { type: "button", class: "btn lg primary block", onclick: () => { track("room_kakao_out_go"); location.href = kakaoOut(url); } }, "바깥 브라우저로 열기"),
    h("button", { type: "button", class: "btn lg ghost block", onclick: async () => {
      toast(await copyText(url) ? "방 주소를 복사했어요. Safari·Chrome 주소창에 붙여 넣어 주세요" : "복사하지 못했어요. 오른쪽 아래 ⋯ 메뉴에서 「다른 브라우저로 열기」를 눌러 주세요", 4200);
    } }, "방 주소 복사"),
    h("p", { class: "muted" }, "버튼을 눌러도 안 열리면 오른쪽 아래 ⋯ 메뉴의 「다른 브라우저로 열기」를 써 주세요."));
  return s;
}

/** iPhone Safari 탭: 홈 화면에 추가하면 알림을 받을 수 있어요 */
export function homeSheet() {
  track("room_ios_home_sheet");
  const s = sheet({ title: "홈 화면에 추가하면 알려 드려요", sub: "iPhone은 홈 화면에 추가한 앱에서만 알림을 받을 수 있어요" });
  s.body.append(
    h("ol", { class: "rv-steps" },
      h("li", {}, "아래쪽(또는 위쪽) 공유 버튼 ", h("b", {}, "⬆︎"), "을 눌러요"),
      h("li", {}, h("b", {}, "홈 화면에 추가"), "를 골라요"),
      h("li", {}, "홈 화면에 생긴 그로잇 아이콘으로 이 방에 들어와 ", h("b", {}, "공개되면 알림 받기"), "를 다시 눌러요")),
    h("p", { class: "muted" }, "iOS 16.4 이상에서 돼요. 알림 대신 「캘린더에 추가」를 써도 공개 시간에 울려요."),
    h("button", { type: "button", class: "btn lg primary block", onclick: () => s.close() }, "알겠어요"));
  return s;
}

// ---------- 캘린더(.ics) ----------
const icsText = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r\n|\r|\n/g, "\\n");
const icsTime = (ms) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// 한 줄 75바이트 넘으면 다음 줄에 공백 하나 붙여 이어요(RFC 5545 3.1). 글자 중간에서 자르지 않아요
function fold(line) {
  const enc = new TextEncoder();
  const out = []; let cur = "", n = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ""; n = 0; }
    cur += ch; n += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}
/** 공개 시간 일정 한 개. { id: 방, name: 방 이름, at: 공개 시간(ISO), url: 방 주소, now } → .ics 글 */
export function revealIcs({ id, name, at, url, now = Date.now() }) {
  const start = Date.parse(at);
  const title = `「${name}」 Recap 공개`;
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//growit//recap-room//KO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:room-${id}@growit-recap`, // 방마다 같아서, 다시 추가하면 캘린더가 같은 일정으로 알아볼 수 있어요
    `DTSTAMP:${icsTime(now)}`, `DTSTART:${icsTime(start)}`, `DTEND:${icsTime(start + 30 * 60e3)}`,
    `SUMMARY:${icsText(title)}`,
    `DESCRIPTION:${icsText(`방 친구들이 모두 올렸다면 지금 Recap이 열려요. ${url}`)}`,
    `URL:${url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsText(title)}`, "TRIGGER:-PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
}

const CAL = "growit-room-cal-v1"; // { [방]: 넣은 공개 시간 } — 공개 시간이 바뀌면 「다시 추가」를 보여 줘요
const calAll = () => { try { return JSON.parse(localStorage.getItem(CAL) || "{}") || {}; } catch { return {}; } };
/** 넣은 적 없음 → "new", 같은 시간으로 넣음 → "same", 넣은 뒤 공개 시간이 바뀜 → "moved" */
export function calState(saved, at) {
  if (!saved) return "new";
  return Date.parse(saved) === Date.parse(at) ? "same" : "moved";
}

// 모든 기기에서 파일로 받아요. iPhone 은 「다운로드」 뒤 파일을 열면 캘린더에 추가돼요(data: 로 이동하면 막히거나 방 화면을 떠나요)
function saveIcs(text, file) {
  const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" })), download: file });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10e3);
}

/** 「캘린더에 추가」 버튼과 바뀐 시간 안내. v = 방(v.recapReveal.at 이 있어야 해요) */
export function calButton(v) {
  const at = v.recapReveal.at;
  const st = calState(calAll()[v.room.id], at);
  const btn = h("button", { type: "button", class: "btn sm ghost rv-cal" }, st === "moved" ? "바뀐 시간으로 다시 추가" : st === "same" ? "일정 파일 받음 · 다시 받기" : "캘린더에 추가");
  btn.addEventListener("click", () => {
    if (here() === "kakao") return outSheet("공개 시간을 캘린더에 넣으려면");
    const url = location.origin + recapUrl(`/r/${v.room.id}?recaps=1`);
    saveIcs(revealIcs({ id: v.room.id, name: v.room.name, at, url }), `recap-${v.room.id}.ics`);
    try { localStorage.setItem(CAL, JSON.stringify({ ...calAll(), [v.room.id]: at })); } catch { /* 괜찮아요 */ }
    btn.textContent = "일정 파일 받음 · 다시 받기"; note.textContent = "공개 시간이 바뀌면 여기서 다시 추가할 수 있어요.";
    track("room_reveal_cal");
    toast(isIos(navigator.userAgent, navigator.maxTouchPoints || 0) ? "받은 파일을 열고 「캘린더에 추가」를 눌러 주세요. 공개 시간에 알림이 울려요" : "받은 파일을 열어 캘린더에 저장해 주세요. 공개 시간에 알림이 울려요", 4200);
  });
  const note = h("p", { class: "muted rv-cal-note" }, st === "moved" ? "방장이 공개 시간을 바꿨어요. 전에 넣은 일정은 예전 시간 그대로라, 다시 추가해 주세요." : "공개 시간이 바뀌면 여기서 다시 추가할 수 있어요.");
  return h("div", { class: "rv-cal-wrap" }, btn, note);
}
