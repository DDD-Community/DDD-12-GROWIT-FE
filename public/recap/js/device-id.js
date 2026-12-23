// 이 기기(브라우저)의 번호. 하루 영상 횟수와 눈송이 1회권을 기기별로 세는 데만 써요(api/video.js ?device=).
// IP 로 세면 같은 와이파이를 쓰는 사람들이 횟수를 같이 쓰게 돼요. 브라우저 데이터를 지우면 새 번호가 돼요
const KEY = "growit-device-v1";
let id = ""; // 저장이 막힌 브라우저에서도 화면을 닫을 때까지는 같은 번호를 써요
export function deviceId() {
  try { id = localStorage.getItem(KEY) || id; } catch { /* 저장이 막혔어요 */ }
  if (!id) {
    // crypto.randomUUID 는 iOS 15.4 전과 http 주소에 없어서 직접 만들어요
    const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    id = hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
    try { localStorage.setItem(KEY, id); } catch { /* 저장이 막혔어요 */ }
  }
  return id;
}
