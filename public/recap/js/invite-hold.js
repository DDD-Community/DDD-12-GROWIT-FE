// 초대 창(app.js inviteSheet)의 링크 보내기 잠금. 화면 없이 시험할 수 있게 따로 둬요
// set(true) 로 잠그고, 돌려준 풀기 함수를 부르거나 ms 가 지나면 한 번만 set(false) 로 풀어요(올리기가 늦거나 실패해도 링크는 보낼 수 있어요)
export function startHold(set, ms, timer = setTimeout) {
  let held = true;
  set(true);
  const release = () => { if (!held) return; held = false; set(false); };
  timer(release, ms);
  return release;
}
