// 나의 Recap 스토리 보기: 영상 한 편을 재생하는 대신, 인스타 스토리처럼 한 장씩 넘겨 봐요
//   · 오른쪽(화면의 2/3)을 누르면 다음, 왼쪽(1/3)을 누르면 이전 · 아래로 쓸거나 ✕ 면 닫기
//   · 길게 누르면: 오른쪽 절반은 누르는 동안 2배속(영상 장도), 왼쪽 절반은 누르는 동안 멈춤
//   · 영상 장도 똑같이 탭으로 넘기고 돌아갈 수 있어요(실수로 돌아가도 영상을 끝까지 볼 필요 없어요)
//   · 키보드: → / Space 다음, ← 이전, Esc 닫기
//   · 장마다 정해진 시간이 지나면 저절로 넘어가요(퀴즈는 답할 때까지, 영상은 끝날 때까지 기다려요)
// 장의 내용은 story-data.js 의 buildStory() 가 정해요. 여기서는 그리기와 넘기기만 해요
import { h, icon, track, toast } from "./dom.js";
import { nodeToBlob, shareBlob, videoFrame } from "./snap.js";
import { BUDDIES, DEFAULT_LOOK, toFamily } from "./pixel.js";
import { bgmHold } from "./bgm.js";
import { recapUrl } from "./growit-host.js";

const GRORONG = "/recap/img/grorong/grorong-3d.webp"; // 그로롱 대표 캐릭터: 그로롱이 말해 주는 장(첫 장 · 숫자로 본 2026)에만
const LOOK_KEY = "growit-room-look-v1"; // app.js 와 같은 열쇠: 내가 고른 캐릭터
/** 이 Recap 주인의 캐릭터 그림(배경을 오려 낸 그림). look 이 없으면 이 기기에서 고른 내 캐릭터 */
export function charSrc(look) {
  let n = Number.isInteger(look) ? look : NaN;
  if (Number.isNaN(n)) { try { const v = localStorage.getItem(LOOK_KEY); n = v === null ? NaN : Number(v); } catch { /* 기본 */ } }
  const b = Number.isInteger(n) && BUDDIES[toFamily(n)] && BUDDIES[toFamily(n)].img ? BUDDIES[toFamily(n)] : BUDDIES[DEFAULT_LOOK];
  return b.img.replace(/\.jpg$/, "-cut.png");
}
const VIDEO_ENDING_SEC = 6; // growit-recap src/lib/video.ts 의 ENDING 과 같아야 해요
// 마지막 장에서 공유할 대표 장면(초): 오프닝의 「올해의 장면」 그림 + 제목. 실제 사진(showPhotos)은 이 앞에서 끝나고 다음 장면은 이 뒤에 시작해요(src/lib/video.ts)
export const THUMB_SEC = 2;
/** 대표 장면과 같이 보내는 초대 문구. 링크는 첫 화면이라 내 Recap · 방은 열리지 않아요 */
export const shareText = () => `내 1년을 그로롱이 대신 살아 봤대 👀 네 1년도 맡겨 볼래?\n${location.origin}${recapUrl("/").replace(/\/index\.html$/, "")}`; // 그로잇에서는 짧게 grow-it.me/recap
// 영상 안 장면 넘기기: 영상 서버가 장면 시작 시각(chapters, 초)을 주면 그대로 쓰고, 없으면 영상 구성(첫 화면 3초 · 장면 3.6초 · 겹침 0.4초)으로 어림해요
const VIDEO_OPENING_SEC = 3, VIDEO_BEAT_SEC = 3.6, VIDEO_FADE_SEC = 0.4;
/** 영상 안 장면 시작 시각(초). 엔딩 화면(끝 6초) 앞까지만 */
export function videoStarts(duration, chapters) {
  const end = Math.max(1, duration - VIDEO_ENDING_SEC);
  if (Array.isArray(chapters) && chapters.length > 1) return chapters.map(Number).filter((t) => t >= 0 && t < end).sort((a, b) => a - b);
  const out = [0];
  for (let t = VIDEO_OPENING_SEC - VIDEO_FADE_SEC; t < end - 1; t += VIDEO_BEAT_SEC - VIDEO_FADE_SEC) out.push(Math.round(t * 10) / 10);
  return out;
}
/** 지금 시각 t 에서 한 칸 옮긴 자리. null 이면 영상 밖(앞 장 · 다음 장)으로 넘겨요 */
export function videoStep(starts, t, dir) {
  if (dir > 0) { const n = starts.find((s) => s > t + 0.25); return n == null ? null : n; }
  let k = 0; starts.forEach((s, j) => { if (s <= t + 0.05) k = j; });
  if (t - starts[k] > 1.2) return starts[k]; // 장면 한가운데면 그 장면 처음으로(인스타 스토리처럼)
  return k > 0 ? starts[k - 1] : null;
}
const BGM_WAIT_MS = 6000;
// 0.1초짜리 무음 WAV(8kHz · 8bit · 모노)
const SILENT_WAV = "data:audio/wav;base64," + btoa("RIFF" + String.fromCharCode(68, 3, 0, 0) + "WAVEfmt " + String.fromCharCode(16, 0, 0, 0, 1, 0, 1, 0, 64, 31, 0, 0, 64, 31, 0, 0, 1, 0, 8, 0) + "data" + String.fromCharCode(32, 3, 0, 0) + String.fromCharCode(128).repeat(800));
const DUR = { intro: 4500, word: 6500, quiz: 0, music: 7000, year: 9000, photos: 6500, facts: 8000, exp: 6500, praise: 6500, goal: 6500, video: 0, fortune: 10000, outro: 0 };

/**
 * @param {Array} pages buildStory() 결과
 * @param {object} o { videoUrl?: () => Promise<string|null>, bgmUrl?: () => Promise<string|null>, shareImage?: () => Promise<Blob|null>, share?: boolean, onClose?, onReplay? }
 *   share: false 면 마지막 장의 「공유하기」를 숨겨요. 친구 Recap 을 볼 때 써요
 *   shareImage: 공유할 그림(폴라로이드 4장, polaroid4.js). 없거나 null 이면 영상 대표 장면을 공유해요
 *   bgmUrl: 스토리 내내 깔 BGM → { url, clip }. 처음부터 끝까지 한 줄기로 틀고, 영상 장은 소리 없이 보여 줘요
 *           clip=true 면 영상에서 꺼낸 짧은 소리라 앞뒤 페이드를 건너뛰며 이어 틀어요. 곡 전체면 그냥 처음부터 끝까지 틀어요
 */
export function openStory(pages, o = {}) {
  let i = 0, t0 = 0, spent = 0, paused = false, raf = 0, holdTimer = 0, held = false, closed = false;
  let rate = 1; // 오른쪽을 길게 누르는 동안 2(2배속)
  const elapsed = () => spent + (paused ? 0 : (performance.now() - t0) * rate);
  let muted = false;
  const resumeBgm = bgmHold(); // 스토리를 보는 동안 서비스 배경 음악은 쉬어요
  const bars = pages.map(() => h("span", { class: "st-bar" }, h("i")));
  const stage = h("div", { class: "st-stage" });
  const setIcon = (btn, svg) => btn.replaceChildren(svg);
  const pauseBtn = h("button", { type: "button", class: "st-ic", "aria-label": "멈추기", onclick: (e) => { e.stopPropagation(); setPaused(!paused); } }, icon.pause(20));
  // ---------- BGM: 열자마자 깔고, 멈추면 같이 멈추고, 닫으면 끝나요 ----------
  const bgm = new Audio();
  bgm.preload = "auto";
  let bgmReady = false, needTap = false, clip = false;
  // 영상 소리를 쓰면 앞(1초 페이드인)·뒤(2초 페이드아웃)가 조용해요. 끝나 가면 1초 지점으로 돌려 끊김 없이 이어요
  // 영상 소리(37초 남짓)는 스토리보다 짧아서 돌려 써요. 툭 끊기지 않게 끝 1.5초는 줄이고, 돌아간 뒤 1초는 키워요(iOS 는 볼륨을 못 바꿔 그대로예요)
  let looped = false;
  bgm.addEventListener("timeupdate", () => {
    if (!clip || !(bgm.duration > 6)) return;
    const t = bgm.currentTime, end = bgm.duration - 2.3;
    if (t > end) { bgm.currentTime = 1; looped = true; bgm.volume = 0; return; }
    const v = Math.min(1, (end - t) / 1.5, looped ? (t - 1) / 1 : 1);
    bgm.volume = Math.max(0, v);
  });
  bgm.addEventListener("ended", () => { bgm.currentTime = clip ? 1 : 0; playBgm(); }); // 곡이 스토리보다 짧으면 처음부터 한 번 더
  let waitBgm = !!o.bgmUrl; // 음악이 준비될 때까지(최대 BGM_WAIT_MS) 첫 장을 넘기지 않고 기다려요
  const openedAt = performance.now();
  function playBgm() {
    if (!bgmReady || muted || paused || closed) return;
    bgm.play().then(() => { needTap = false; if (waitBgm) { waitBgm = false; t0 = performance.now(); spent = 0; } })
      .catch(() => { needTap = true; waitBgm = false; }); // 탭 없이 저절로 열렸으면 첫 탭에 시작해요
  }
  // 누른 순간(사용자 동작 안)에 소리 없는 짧은 소리를 한 번 틀어 두면, 곡을 받은 뒤 조금 늦게 틀어도 iOS 가 막지 않아요
  if (o.bgmUrl && navigator.userActivation && navigator.userActivation.isActive) {
    bgm.src = SILENT_WAV; bgm.play().then(() => { if (bgm.src === SILENT_WAV) bgm.pause(); }).catch(() => {});
  }
  const setSound = (on) => { setIcon(soundBtn, on ? icon.sound(20) : icon.mute(20)); soundBtn.setAttribute("aria-label", on ? "소리 끄기" : "소리 켜기"); };
  const soundBtn = h("button", { type: "button", class: "st-ic", "aria-label": "소리 끄기", hidden: true, onclick: (e) => {
    e.stopPropagation(); muted = !muted; setSound(!muted);
    if (muted) bgm.pause(); else playBgm();
  } }, icon.sound(20));
  if (o.bgmUrl) o.bgmUrl().then((src) => {
    const url = src && (typeof src === "string" ? src : src.url);
    if (!url || closed) return;
    clip = !!(src && src.clip);
    bgm.src = url; bgmReady = true; soundBtn.hidden = false;
    playBgm();
  }).catch(() => {});
  const live = h("p", { class: "sr-only", "aria-live": "polite" });
  const fastTag = h("span", { class: "st-fast", "aria-hidden": "true" }, "2배속 ▶▶"); // 오른쪽을 길게 누르는 동안 보여요
  const frame = h("div", { class: "st-frame" },
    h("div", { class: "st-top" },
      h("div", { class: "st-bars" }, bars),
      h("div", { class: "st-head" },
        h("span", { class: "st-brand" }, h("b", {}, "growit"), " recap 2026"),
        h("span", { class: "st-head-btns" }, soundBtn, pauseBtn,
          h("button", { type: "button", class: "st-ic", "aria-label": "닫기", onclick: (e) => { e.stopPropagation(); close(); } }, icon.close(22))))),
    stage, fastTag, live);
  // ---------- 지금 장을 그림으로 저장 · 공유(아래 가운데 떠 있는 버튼) ----------
  let saving = false;
  const shareBtn = h("button", { type: "button", class: "st-share", "aria-label": "이 장을 사진으로 저장 · 공유", onclick: (e) => { e.stopPropagation(); savePage(); } },
    icon.download(18), h("span", {}, "사진 저장"));
  frame.append(shareBtn);
  async function savePage() {
    if (saving) return;
    saving = true;
    const was = paused; setPaused(true);
    root.classList.add("st-snapping"); shareBtn.disabled = true;
    const p = pages[i] || {};
    try {
      await new Promise((r) => setTimeout(r, 30)); // 버튼을 숨긴 모습이 스타일에 반영되게
      const blob = await nodeToBlob(frame, { scale: 2, bg: "#f4f4f7" });
      const name = `growit-recap-2026-${String(i + 1).padStart(2, "0")}-${p.type || "page"}.jpg`;
      root.classList.remove("st-snapping");
      const how = await shareBlob(blob, name, "나의 2026 Recap");
      if (how === "saved") toast("사진을 저장했어요.");
      track("story_save_" + how);
    } catch { toast("이 장은 사진으로 만들지 못했어요. 화면을 캡처해 주세요."); }
    finally { root.classList.remove("st-snapping"); shareBtn.disabled = false; saving = false; if (!was && !closed) setPaused(false); }
  }
  // ---------- 그림 한 장 공유(마지막 장): 폴라로이드, 못 만들면 영상 대표 장면 ----------
  // iOS 는 누른 직후에만 공유 창을 열어 줘서, 스토리를 열 때 미리 만들어 둬요. 못 만들었으면 마지막 장에서 한 번 더 해 봐요
  let thumbP = null, retryP = null;
  let shot = null; // 지금 공유할 그림 { blob, url, standIn }. standIn: 폴라로이드 대신 영상 대표 장면이에요
  const shotUrls = [];
  const keepShot = (blob, standIn) => { const url = URL.createObjectURL(blob); shotUrls.push(url); return (shot = { blob, url, standIn }); };
  const frameShot = () => Promise.resolve(o.videoUrl ? o.videoUrl() : null).then((url) => (url && !closed ? videoFrame(url, THUMB_SEC) : null));
  const drawn = () => Promise.resolve(o.shareImage ? o.shareImage() : null).catch(() => null);
  const thumb = () => thumbP || (thumbP = (async () => {
    if (o.share === false) return null;
    const art = await drawn(), blob = art || await frameShot().catch(() => null);
    return blob && !closed ? keepShot(blob, !art) : null;
  })().catch(() => null).then((made) => { if (!made) thumbP = null; return made; }));
  /** 대표 장면으로 대신했으면 폴라로이드를 세 번까지 더 해 봐요(BE 가 새로 깨어나는 중이면 처음 몇 번은 못 받아요). 마지막 장을 나갔다 와도 하던 걸 같이 기다려요 */
  const retry = () => retryP || (retryP = (async () => {
    let art = await drawn();
    for (let left = 2; !art && !closed && left > 0; left--) { await new Promise((ok) => setTimeout(ok, 4000)); if (!closed) art = await drawn(); }
    retryP = null;
    if (art && !closed) keepShot(art, false);
  })());
  /** 공유할 그림을 그대로 보여 주고(모르는 사진이 나가지 않게) 버튼을 붙여요. 그림이 없으면 숨어 있어요 */
  function thumbShare() {
    const box = h("div", { class: "st-thumb", hidden: true });
    thumb().then((made) => {
      if (!made || closed || !box.isConnected) return;
      let shown = shot; // 미리보기에 보이는 그림 = 나가는 그림
      const img = h("img", { src: shown.url, alt: "공유할 그림 미리보기" });
      const swap = () => { if (shown !== shot && !btn.disabled) { shown = shot; img.src = shown.url; } }; // 공유하는 중이면 끝난 뒤에 바꿔요
      const btn = h("button", { type: "button", class: "btn lg primary block", onclick: async (e) => {
        e.stopPropagation(); btn.disabled = true;
        try {
          const how = await shareBlob(shown.blob, "growit-recap-2026.jpg", undefined, shareText()); // 제목은 안 줘요: 문구 옆에 따로 붙는 앱이 있어요
          if (how === "saved") toast("사진을 저장했어요. 안 보이면 그림을 길게 눌러 저장해 주세요.", 4000);
          track("story_save_" + how); // 「사진 저장」과 같은 이름으로 세요(api/track.js 허용 목록)
        } finally { btn.disabled = false; swap(); }
      } }, icon.share(18), "공유하기");
      box.append(img, h("div", {}, h("p", {}, "이 그림 한 장과 초대 문구가 공유돼요"), btn));
      box.hidden = false;
      box.nextElementSibling.classList.replace("primary", "secondary"); // 강조 버튼은 「공유하기」 하나만
      if (shown.standIn && o.shareImage) retry().then(swap);
    });
    return box;
  }
  const root = h("div", { class: "st", role: "dialog", "aria-modal": "true", "aria-label": "나의 Recap 스토리" }, frame);

  // ---------- 넘기기 ----------
  function show(n) {
    if (n < 0) n = 0;
    if (n >= pages.length) return; // 마지막 장(outro)은 저절로 닫지 않아요
    stopMedia();
    i = n; spent = 0; t0 = performance.now();
    bars.forEach((b, k) => b.firstChild.style.width = k < i ? "100%" : "0%");
    const p = pages[i];
    const el = render(p);
    el.classList.add("st-page", `st-p-${p.type}`);
    stage.replaceChildren(el);
    soundBtn.hidden = !bgmReady;
    live.textContent = `${i + 1} / ${pages.length}`;
    if (i === pages.length - 1) track("story_done");
  }
  const next = () => (i < pages.length - 1 ? show(i + 1) : null);
  const prev = () => show(i - 1);
  // 탭 · 화살표: 영상 장이면 영상 안 장면을 한 칸씩, 영상 처음 · 끝을 넘어가면 앞 장 · 다음 장으로(옆으로 쓸기는 영상째 넘겨요)
  function step(dir) {
    const v = pages[i] && pages[i].type === "video" ? stage.querySelector("video") : null;
    if (v && v.duration) {
      const to = videoStep(videoStarts(v.duration, pages[i].chapters), v.currentTime, dir);
      if (to != null) { v.currentTime = to; if (!paused) v.play().catch(() => {}); track(dir > 0 ? "story_video_next" : "story_video_prev", true); return; }
    }
    if (dir > 0) next(); else prev();
  }
  // 영상 끝 6초는 영상 서버가 붙인 엔딩 화면(한 해 한 줄 · 그로롱 인사)이에요. 바로 다음 마무리 장과 내용이 같아서 그 앞에서 넘겨요
  const duration = () => { const p = pages[i]; if (p.type === "video") { const v = stage.querySelector("video"); return v && v.duration ? Math.max(1, v.duration - VIDEO_ENDING_SEC) * 1000 : p.waitMs || 0; } return p.waitMs != null ? p.waitMs : DUR[p.type] || 6000; };
  function loop(now) {
    if (closed) return;
    const d = duration();
    if (waitBgm && performance.now() - openedAt > BGM_WAIT_MS) { waitBgm = false; t0 = performance.now(); spent = 0; }
    if (!paused && d && !waitBgm) {
      const p = pages[i];
      const v = p.type === "video" ? stage.querySelector("video") : null;
      const done = v ? v.currentTime * 1000 : spent + (now - t0) * rate;
      bars[i].firstChild.style.width = `${Math.min(100, (done / d) * 100)}%`;
      if (done >= d) { if (v) v.pause(); next(); }
    }
    raf = requestAnimationFrame(loop);
  }
  function setPaused(on) {
    if (on === paused) return;
    if (on) spent += (performance.now() - t0) * rate; else t0 = performance.now();
    paused = on;
    root.classList.toggle("paused", on);
    setIcon(pauseBtn, on ? icon.play(20) : icon.pause(20));
    pauseBtn.setAttribute("aria-label", on ? "이어 보기" : "멈추기");
    const v = stage.querySelector("video"); if (v) on ? v.pause() : v.play().catch(() => {});
    if (on) bgm.pause(); else playBgm();
  }
  // 2배속: 지난 시간을 지금까지의 빠르기로 접어 두고 바꿔요. 영상 장이면 영상도 2배로, BGM 은 그대로
  function setRate(r) {
    if (r === rate) return;
    if (!paused) { const now = performance.now(); spent += (now - t0) * rate; t0 = now; }
    rate = r;
    root.classList.toggle("fast", r > 1);
    const v = stage.querySelector("video"); if (v) v.playbackRate = r;
    if (r > 1) track("story_fast", true);
  }
  function stopMedia() { const v = stage.querySelector("video"); if (v) v.pause(); }
  function close() {
    if (closed) return;
    closed = true; cancelAnimationFrame(raf); stopMedia();
    bgm.pause(); bgm.removeAttribute("src"); bgm.load(); resumeBgm();
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("popstate", close);
    document.body.classList.remove("lock");
    root.remove();
    shotUrls.forEach((u) => URL.revokeObjectURL(u));
    if (o.onClose) o.onClose();
  }

  // 누르기: 짧게 누르면 넘기기, 길게(0.25초 넘게) 누르면 오른쪽은 누르는 동안 2배속 · 왼쪽은 멈춤 · 아래로 쓸면 닫기
  // 영상 장도 같아요(예전엔 영상 위를 누르면 아무 일도 없어서 끝까지 봐야 했어요)
  let x0 = 0, y0 = 0, holdFast = false;
  const endHold = () => { if (!held) return false; held = false; if (holdFast) setRate(1); else setPaused(false); holdFast = false; return true; };
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button, a, input, .st-noflip")) return;
    x0 = e.clientX; y0 = e.clientY; held = false;
    const r = stage.getBoundingClientRect();
    const right = e.clientX - r.left > r.width / 2;
    holdTimer = setTimeout(() => { held = true; holdFast = right && !paused; if (holdFast) setRate(2); else setPaused(true); }, 250);
  });
  stage.addEventListener("pointerup", (e) => {
    clearTimeout(holdTimer);
    if (endHold()) return;
    if (e.target.closest("button, a, input, .st-noflip")) return;
    if (e.clientY - y0 > 90 && Math.abs(e.clientX - x0) < 60) return close();
    if (Math.abs(e.clientX - x0) > 50) return e.clientX < x0 ? next() : prev();
    const r = stage.getBoundingClientRect();
    step(e.clientX - r.left < r.width / 3 ? -1 : 1);
  });
  stage.addEventListener("pointercancel", () => { clearTimeout(holdTimer); endHold(); });
  stage.addEventListener("contextmenu", (e) => { if (!e.target.closest(".st-thumb img")) e.preventDefault(); }); // 공유할 그림은 길게 눌러 저장할 수 있게
  // 브라우저가 소리 자동 재생을 막았으면, 스토리 안 첫 탭·키에 BGM 을 시작해요
  root.addEventListener("pointerdown", () => { if (needTap) playBgm(); }, true);
  const onKey = (e) => {
    if (needTap) playBgm();
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft") step(-1);
  };
  document.addEventListener("keydown", onKey);
  window.addEventListener("popstate", close); // 뒤로 가기(다른 화면으로)면 닫아요

  // 변천사 달력: 달이 많아 다 안 보이면 목록만 위아래로 쓸어 볼 수 있어요
  //   · 쓸어 보는 동안은 장이 넘어가지 않게 멈추고, 손을 떼고 2초 뒤 다시 흘러가요(내가 멈춘 건 그대로 둬요)
  //   · 손대지 않으면 3초 뒤부터 천천히 끝까지 내려가며 나머지 달을 보여 줘요
  //   · 아래에 더 있으면 끝을 흐리게 하고 「위로 쓸어 올려 나머지 n달 보기」를 띄워요
  function calScroll(list, hint) {
    let touched = false, mine = false, resume = 0;
    const rowH = () => (list.firstElementChild ? list.firstElementChild.offsetHeight : 60);
    const paint = () => {
      const left = list.scrollHeight - list.clientHeight - list.scrollTop;
      const more = left > 4;
      list.classList.toggle("more", more);
      list.classList.toggle("scrolled", list.scrollTop > 4);
      const n = Math.max(1, Math.round(left / rowH()));
      hint.hidden = !more;
      hint.textContent = n > 0 ? `위로 쓸어 올려 나머지 ${n}달 보기` : "";
    };
    const hold = () => {
      touched = true; clearTimeout(resume);
      if (!paused) { mine = true; setPaused(true); }
    };
    const release = () => { clearTimeout(resume); resume = setTimeout(() => { if (mine && list.isConnected) { mine = false; setPaused(false); } }, 2000); };
    list.addEventListener("pointerdown", hold);
    list.addEventListener("pointerup", release);
    list.addEventListener("pointercancel", release);
    list.addEventListener("wheel", () => { hold(); release(); }, { passive: true });
    list.addEventListener("scroll", paint, { passive: true });
    requestAnimationFrame(() => requestAnimationFrame(paint));
    if (typeof ResizeObserver === "function") new ResizeObserver(paint).observe(list); // 붙고 · 달이 들어오고 · 화면이 바뀌면 다시 재요
    setTimeout(paint, 1200);
    setTimeout(() => {
      if (touched || !list.isConnected) return;
      let last = performance.now();
      const step = (now) => {
        if (touched || !list.isConnected) return;
        const dt = Math.min(64, now - last); last = now;
        if (!paused && list.scrollTop < list.scrollHeight - list.clientHeight - 1) list.scrollTop += dt * 0.035; // 초당 35px
        else if (!paused) return;
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, 3000);
  }

  // ---------- 장 그리기 ----------
  function bg(p, extra = "") {
    const m = p.mood || ["#e9f9cf", "#e7e2ff", "#4a7d0c"];
    return `--c1:${m[0]};--c2:${m[1]};--ac:${m[2]};${extra}`;
  }
  const title = (text) => h("h2", { class: "st-title" }, text);
  const pill = (text) => h("span", { class: "st-pill" }, text);
  const mascot = (cls = "") => h("img", { class: `st-mascot ${cls}`, src: GRORONG, alt: "", draggable: "false" }); // 그로롱이 알려 주는 장
  const OWN = charSrc(o.look);
  const me = (cls = "") => h("img", { class: `st-mascot st-own ${cls}`, src: OWN, alt: "", draggable: "false" }); // 그 밖의 장: Recap 주인의 캐릭터

  function render(p) {
    switch (p.type) {
      case "intro": return h("section", { style: bg({ mood: ["#e6fbc4", "#ddd6ff", "#4a7d0c"] }) },
        h("p", { class: "st-kicker st-in" }, "2026 RECAP"),
        h("h1", { class: "st-hero st-in", style: "--d:120ms" }, `${p.name}의 2026,`, h("br"), "그로롱이 정리해 봤어"),
        mascot("st-wave st-in"),
        h("p", { class: "st-hint st-in", style: "--d:600ms" }, "화면을 탭해서 넘겨 보세요 →"),
        h("p", { class: "st-hint st-hint-sub st-in", style: "--d:800ms" }, "오른쪽을 꾹 누르면 2배속, 왼쪽을 꾹 누르면 멈춰요"));

      case "word": {
        // 긴 낱말일수록 큰 구슬(b2 > b1 > b4 > b3 > b5)에, 너무 길면 글씨를 줄여요
        const rest = p.keywords.filter((k) => k !== p.pick).slice(0, 5).sort((a, b) => b.length - a.length);
        const slots = ["b2", "b1", "b4", "b3", "b5"];
        const fit = (w) => (w.length >= 7 ? "font-size:11px;" : w.length >= 5 ? "font-size:12px;" : "");
        return h("section", { style: bg(p) },
          h("div", { class: "st-box st-in" }, "올해 나를 한 단어로 말하면"),
          h("div", { class: "st-bubbles" },
            h("span", { class: "st-bubble main", style: `--d:150ms;${p.pick.length >= 5 ? "font-size:24px;" : ""}` }, p.pick),
            rest.map((w, k) => h("span", { class: `st-bubble ${slots[k]}`, style: `--d:${260 + k * 110}ms;${fit(w)}` }, w))),
          p.detail ? h("div", { class: "st-box st-in", style: "--d:900ms" }, p.detail) : null);
      }

      case "quiz": {
        const res = h("p", { class: "st-quiz-res", "aria-live": "polite" });
        const hint = h("p", { class: "st-hint" }, "하나를 골라 보세요");
        let answered = false;
        p.waitMs = 0; // 답할 때까지 기다려요
        const opts = p.options.map((name) => h("button", { type: "button", class: "st-opt", onclick: (e) => {
          e.stopPropagation();
          if (answered) return;
          answered = true;
          hint.hidden = true;
          const ok = name === p.answer;
          opts.forEach((b) => { b.disabled = true; b.classList.toggle("right", b.dataset.name === p.answer); });
          e.currentTarget.classList.add(ok ? "picked" : "wrong");
          res.replaceChildren(h("b", {}, ok ? "정답이에요! 🎉" : "아쉽지만 오답이에요"), h("span", {}, `정답은 ${p.answer} · 리캡에 ${p.n}곡${p.rep ? ` · 대표곡 「${p.rep.title}」` : ""}`));
          track(ok ? "story_quiz_ok" : "story_quiz_no");
          p.waitMs = elapsed() + 3500; // 결과를 3.5초 보여 주고 넘어가요
        } }, h("span", { class: "st-check", "aria-hidden": "true" }), name));
        opts.forEach((b, k) => { b.dataset.name = p.options[k]; });
        return h("section", { style: bg({ mood: ["#d9d4ff", "#c9f0ff", "#4b4fd6"] }) },
          h("div", { class: "st-oval st-in" }, p.q),
          h("div", { class: "st-quiz st-noflip st-in", style: "--d:150ms" }, opts, res),
          hint);
      }

      case "music": return h("section", { style: bg({ mood: ["#ffe1ec", "#e3dcff", "#c2407a"] }) },
        h("div", { class: "st-oval st-in" }, "가장 많이 들은 가수"),
        h("ol", { class: "st-rank" }, p.artists.map((a, k) => h("li", { class: "st-in", style: `--d:${150 + k * 120}ms` },
          h("b", { class: "st-rank-n" }, String(k + 1)), h("span", { class: "grow" }, a.name), h("small", {}, `${a.n}곡`)))),
        h("div", { class: "st-stat st-in", style: "--d:850ms" }, h("b", {}, String(p.total || "")), h("span", {}, "곡이 담긴 내 리캡")),
        p.bgm ? h("p", { class: "st-bgm st-in", style: "--d:1000ms" }, "🎵 ", h("b", {}, p.bgm.title), ` · ${p.bgm.artist || ""}`) : null,
        p.line ? h("p", { class: "st-say st-in", style: "--d:1150ms" }, p.line) : null);

      case "year": {
        if (p.rows.length > 6) p.waitMs = DUR.year + (p.rows.length - 6) * 1500; // 달이 많으면 천천히 내려 볼 시간을 더 줘요
        const hint = h("p", { class: "st-hint st-cal-more", hidden: true });
        const list = h("ol", { class: "st-cal-rows st-noflip" }, p.rows.map((r, k) => h("li", { class: `st-in ${r.kind}`, style: `--d:${300 + Math.min(k, 6) * 110}ms;--k:${k}` },
            h("b", { class: "st-cal-m" }, `${r.month}월`),
            h("span", { class: `st-cal-pics n${r.srcs.length}`, "aria-hidden": "true" }, r.srcs.map((src) => h("img", { src, alt: "" }))),
            h("span", { class: "grow" }, r.text || "사진 한 장"), // 그로롱 멘트(r.say)는 AI 영상에서만 보여 줘요
            r.count > 1 ? h("small", { class: "st-cal-n" }, `${r.count}장`) : null)));
        calScroll(list, hint);
        return h("section", { class: "st-year", style: bg({ mood: ["#d4ecff", "#eef7ff", "#e2453c"] }) },
          h("div", { class: "st-oval st-in" }, "나의 2026 변천사"),
          h("div", { class: "st-cal st-in", style: "--d:120ms" },
            h("div", { class: "st-cal-head" }, h("span", { class: "st-cal-rings", "aria-hidden": "true" }), h("b", {}, "2026")),
            list),
          hint);
      }

      case "photos": return h("section", { style: bg({ mood: ["#fff3c9", "#e6fbc4", "#4a7d0c"] }) },
        h("div", { class: "st-oval st-in" }, `올해 남긴 사진 ${p.photos.length}장`),
        h("div", { class: `st-collage n${Math.min(p.photos.length, 10)}` }, p.photos.map((ph, k) => h("figure", { class: "st-pop", style: `--d:${100 + k * 70}ms;--r:${((k * 37) % 11) - 5}deg` },
          h("img", { src: ph.src, alt: "" }), ph.month ? h("figcaption", {}, `${ph.month}월`) : null))));

      case "facts": {
        // 한 줄씩 천천히(0.9초 간격) 나오고, 줄 안의 숫자는 크게 강조해요. 줄 수만큼 머무는 시간도 늘려요
        p.waitMs = Math.max(DUR.facts, 2600 + p.items.length * 1500);
        const NUM = /(\d[\d,.]*\s*(?:장|곡|개|번|곳|달|일|시간|분|명|권|km|%)?)/;
        const line = (t) => String(t).split(NUM).map((part, k) => (k % 2 ? h("b", { class: "st-num" }, part) : part));
        return h("section", { style: bg({ mood: ["#e3f6ff", "#e9e4ff", "#2f5fd0"] }) },
          h("div", { class: "st-oval st-in" }, "숫자로 본 2026"),
          h("ul", { class: "st-obs" }, p.items.map((t, k) => h("li", { class: "st-in st-obs-in", style: `--d:${300 + k * 900}ms` }, line(t)))),
          h("p", { class: "st-cap st-in", style: `--d:${500 + p.items.length * 900}ms` }, "그로롱이 1년을 세어 보고 적었어요"),
          mascot("st-wave small"));
      }

      case "exp": return h("section", { style: bg(p) },
        h("div", { class: "st-oval st-in" }, "올해 가장 좋았던 경험"),
        h("div", { class: "st-ticket st-in", style: "--d:150ms" },
          h("p", { class: "st-tk-kind" }, `${p.emoji || "🎟️"} ${p.category || "경험"}`),
          h("div", { class: "st-tk-oval" }, "ADMIT ONE · 2026"),
          h("p", { class: "st-tk-text" }, p.text),
          h("p", { class: "st-tk-no" }, "No. 2026-BEST")),
        h("p", { class: "st-cap st-in", style: "--d:700ms" }, "다시 가고 싶은 그날로 한 장 끊어 둘게요"));

      case "praise": return h("section", { style: bg({ mood: ["#fff1c2", "#ffe0c7", "#b5841b"] }) },
        h("div", { class: "st-cert st-in" },
          h("p", { class: "st-cert-k" }, "상 장"),
          h("h3", {}, `「${p.title}」상`),
          h("p", { class: "st-cert-name" }, `${p.name} 님`),
          h("p", { class: "st-cert-text" }, `위 사람은 2026년 한 해 동안 ${p.text ? `“${p.text}”` : "자기 자리를 지키며"} 스스로를 잘 돌보았기에 이 상을 드립니다.`),
          h("p", { class: "st-cert-from" }, "2026. 12. 그로롱"),
          h("span", { class: "st-stamp", "aria-hidden": "true" }, "참 잘했어요")),
        me("st-cheer"));

      case "goal": return h("section", { style: bg(p) },
        h("div", { class: "st-oval st-in" }, "2027년의 나에게"),
        h("div", { class: "st-flip st-in", style: "--d:150ms" },
          h("div", { class: "st-flip-top" }, h("span", {}, "20"), h("span", {}, "27")),
          h("div", { class: "st-flip-body" }, h("p", { class: "st-flip-k" }, `${p.emoji || "🚩"} ${p.category || "목표"}`), h("p", { class: "st-flip-goal" }, p.text))),
        h("p", { class: "st-cap st-in", style: "--d:600ms" }, "그로롱이 내년에 꼭 확인하러 올게요!"),
        me("st-wave small"));

      case "fortune": return h("section", { class: "st-fortune", style: bg({ mood: ["#ffe1d2", "#efe0ff", "#c2412d"] }) },
        h("div", { class: "st-oval st-in" }, "2027 정미년, 나의 운세"),
        h("div", { class: "st-fo-card st-in", style: "--d:150ms" },
          p.born ? h("p", { class: "st-fo-born" }, p.born, p.pillars ? h("span", {}, p.pillars) : null) : null,
          h("h3", { class: "st-fo-title" }, p.title),
          h("p", { class: "st-fo-text" }, p.text),
          p.luckyMonth || p.luckyColor ? h("div", { class: "st-fo-luck" },
            p.luckyMonth ? h("span", { class: "st-pop", style: "--d:650ms" }, h("small", {}, "행운의 달"), h("b", {}, `${p.luckyMonth}월`)) : null,
            p.luckyColor ? h("span", { class: "st-pop", style: "--d:750ms" }, h("small", {}, "행운의 색"), h("b", {}, p.luckyColor)) : null) : null,
          p.tip ? h("p", { class: "st-fo-tip" }, "💡 ", p.tip) : null),
        h("p", { class: "st-cap st-in", style: "--d:900ms" }, "재미로 보는 운세예요. 좋은 건 믿고, 나머진 흘려 들어요!"),
        me("st-wave small"));

      case "video": {
        const wrap = h("div", { class: "st-video" });
        const sec = h("section", { class: "st-dark" }, h("div", { class: "st-oval st-in light" }, "그로롱이 대신 살아 본 나의 1년"), wrap,
          h("p", { class: "st-privacy" }, "BGM이 원곡이라 팀 안에서만 봐 주세요"));
        const load = () => {
          const line = h("p", { role: "status" }, "그로롱 재연 영상을 불러오는 중…");
          wrap.replaceChildren(h("div", { class: "spinner" }), line);
          const show = setInterval(() => { // 얼마나 받았는지 보여 줘요(멈춘 건지 느린 건지 알 수 있게)
            if (closed || line.parentNode !== wrap) return clearInterval(show);
            const s = o.videoState ? o.videoState() : {};
            const text = s.retrying ? `연결이 불안정해서 다시 받고 있어요… ${s.percent}%` : s.percent ? `그로롱 재연 영상을 불러오는 중… ${s.percent}%` : "그로롱 재연 영상을 불러오는 중…";
            if (line.textContent !== text) line.textContent = text;
          }, 400);
          pages[i].waitMs = 0; t0 = performance.now(); spent = 0;
          (o.videoUrl ? o.videoUrl() : Promise.resolve(null)).then((url) => {
            clearInterval(show);
            if (!sec.isConnected) return;
            if (!url) {
              const s = o.videoState ? o.videoState() : {};
              wrap.replaceChildren(...[h("p", {}, "영상을 불러오지 못했어요. 탭해서 넘어가 주세요."),
                s.why ? h("p", { class: "st-vwhy" }, `${s.why}${s.status ? ` (${s.status})` : ""}`) : null,
                o.videoUrl ? h("button", { type: "button", class: "btn secondary", onclick: (e) => { e.stopPropagation(); load(); } }, "다시 불러오기") : null].filter(Boolean)); // null 을 그대로 넣으면 「null」 글자가 보여요
              pages[i].waitMs = 8000; t0 = performance.now(); spent = 0; return; // 누를 시간을 두고 넘어가요
            }
            pages[i].waitMs = 0;
            const v = h("video", { src: url, playsinline: true, autoplay: true, controlslist: "nodownload nofullscreen", disablepictureinpicture: true });
            v.muted = true; // 소리는 처음부터 깔린 BGM 이 맡아요(영상 소리를 겹쳐 틀지 않아요)
            v.playbackRate = rate;
            v.addEventListener("ended", () => { if (stage.contains(v)) next(); }); // 막대가 먼저 넘겼으면 두 번 넘기지 않아요
            wrap.replaceChildren(v, h("p", { class: "st-vhint", "aria-hidden": "true" }, "탭하면 다음 장면, 옆으로 밀면 영상 건너뛰기"));
            v.play().catch(() => {});
          });
        };
        load();
        return sec;
      }

      case "outro": return h("section", { style: bg({ mood: ["#e6fbc4", "#ddd6ff", "#4a7d0c"] }) },
        me("st-wave st-in"),
        h("p", { class: "st-kicker st-in", style: "--d:100ms" }, p.kicker),
        h("h2", { class: "st-hero small st-title-end st-in", style: "--d:200ms" }, p.title),
        p.facts.length ? h("ul", { class: "st-facts" }, p.facts.map((f, k) => h("li", { class: "st-in", style: `--d:${380 + k * 120}ms` }, h("span", { "aria-hidden": "true" }, f.icon), f.text))) : null,
        p.outro ? h("p", { class: "st-cap st-in", style: `--d:${420 + p.facts.length * 120}ms` }, `“${p.outro}”`) : null,
        h("div", { class: "st-end st-noflip st-in", style: "--d:450ms" },
          thumbShare(),
          h("button", { type: "button", class: "btn lg primary block", onclick: (e) => { e.stopPropagation(); show(0); } }, "처음부터 다시 보기"),
          h("button", { type: "button", class: "btn lg secondary block", onclick: (e) => { e.stopPropagation(); close(); } }, "닫기")));
    }
    return h("section", {});
  }

  document.body.append(root);
  document.body.classList.add("lock");
  track("story_open");
  show(0);
  thumb();
  raf = requestAnimationFrame(loop);
  root.focus?.();
  return { close };
}
