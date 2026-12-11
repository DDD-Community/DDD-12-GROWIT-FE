// 서비스 전체 배경 음악(겨울 · 크리스마스): 한 곡을 작은 소리로 계속 반복해요
//   · 브라우저는 첫 터치 전엔 소리를 막아서, 화면을 처음 누를 때 시작해요
//   · 끄면 이 기기에 기억해요(다음에 와도 꺼져 있어요). 켜고 끄는 곳: My › 설정 「배경 음악」
//   · 다른 소리(Recap 스토리 · 영상)가 나는 동안, 그리고 앱을 내려 둔 동안엔 잠깐 멈춰요
//   · 장면마다 곡이 달라요(bgmScene). 3D 마을에 들어가면 더 밝은 곡으로 바뀌고, 나오면 기본 곡을 멈췄던 자리부터 이어 틀어요
// 곡(출처는 내 설정 「음악 출처」에 있어요)
//   · 기본: We Wish You a Merry Christmas, Kevin MacLeod (incompetech.com), CC BY 3.0. 뒤로 갈수록 빨라지는 부분을 늦춰 처음 템포(약 118bpm)로 맞췄어요
//   · 마을: Jingle Bells (2020), 미 공군 군악대 Starlifter and Roots in Blue, 퍼블릭 도메인(미국 정부 저작물). 끝의 무음 14초만 잘랐어요
const SCENES = { base: "/recap/audio/bgm-winter.mp3?v=4", town: "/recap/audio/bgm-town.mp3?v=1" }; // 곡을 바꾸면 v 를 올려요(예전 곡이 캐시에 남지 않게)
const OFF_KEY = "growit-bgm-off";
const VOL = 0.32;

let scene = "base", started = false, holds = 0;
const audios = {}; // 장면마다 한 개씩(돌아오면 멈췄던 자리부터 이어 틀어요)
const subs = new Set();
const others = new Set(); // 지금 소리를 내는 다른 영상 · 음악

export function bgmOn() { try { return localStorage.getItem(OFF_KEY) !== "1"; } catch { return true; } }
const emit = () => subs.forEach((f) => f(bgmOn()));
/** 켜짐/꺼짐이 바뀔 때 부를 함수. 돌려받은 함수로 그만 들어요 */
export function onBgm(f) { subs.add(f); return () => subs.delete(f); }

function el(k = scene) {
  if (!audios[k]) { const a = new Audio(SCENES[k]); a.loop = true; a.preload = "none"; a.volume = VOL; audios[k] = a; }
  return audios[k];
}
const ours = (m) => Object.values(audios).includes(m);
/** 장면 바꾸기: "town"(3D 마을) · "base"(그 밖). 앞 장면 곡은 멈춰 두고 이 장면 곡을 틀어요 */
export function bgmScene(k) {
  if (!SCENES[k] || k === scene) return;
  if (audios[scene] && !audios[scene].paused) audios[scene].pause();
  scene = k; sync();
}
function sync() {
  if (!started) return;
  for (const m of others) if (m.paused || !m.isConnected) others.delete(m); // 재생 중에 화면에서 빠진 영상
  const play = bgmOn() && holds === 0 && others.size === 0 && document.visibilityState === "visible";
  const a = el();
  if (play && a.paused) a.play().catch(() => { started = false; }); // 막히면 다음 터치에 다시 시도해요
  else if (!play && !a.paused) a.pause();
}
/** 다른 소리를 트는 동안 잠깐 멈춰요. 돌려받은 함수를 부르면 다시 이어서 틀어요(여러 번 불러도 한 번만 풀려요) */
export function bgmHold() {
  holds++; sync();
  let done = false;
  return () => { if (done) return; done = true; holds = Math.max(0, holds - 1); sync(); };
}
export function setBgm(on) {
  try { on ? localStorage.removeItem(OFF_KEY) : localStorage.setItem(OFF_KEY, "1"); } catch { /* 이번 방문만 */ }
  started = true; sync(); emit();
}

/** 앱이 처음 뜰 때 한 번: 첫 터치에 시작하고, 화면에 붙은 영상이 소리를 내면 멈춰요 */
export function initBgm() {
  const kick = () => { if (started) return; started = true; sync(); };
  for (const t of ["pointerdown", "keydown"]) document.addEventListener(t, kick, { capture: true, passive: true });
  document.addEventListener("visibilitychange", sync);
  const mine = (e) => e.target instanceof HTMLMediaElement && !ours(e.target);
  document.addEventListener("play", (e) => { if (mine(e) && !e.target.muted) { others.add(e.target); sync(); } }, true);
  for (const t of ["pause", "ended", "emptied"]) document.addEventListener(t, (e) => { if (mine(e) && others.delete(e.target)) sync(); }, true);
  document.addEventListener("volumechange", (e) => {
    if (!mine(e)) return;
    if (e.target.muted || e.target.paused) others.delete(e.target); else others.add(e.target);
    sync();
  }, true);
}
