// 엔딩 크레딧: 답 하나가 장면 하나가 되는 짧은 픽셀 애니메이션이에요.
//   화면 위: 연도와 이름 · 가운데: 사진처럼 놓인 장면 한 컷(올린 사진이 있으면 그 사진) · 아래: 자막(내 답)
// 캔버스 한 장(720×1280)에 모두 그려서, 그대로 영상 파일로 저장할 수 있어요.
// 그림은 pixel.js 에서 코드로 직접 그려요.
import { h, icon, track, toast } from "./dom.js";
import { SCENES, OUTER, PW, PH, px } from "./pixel.js";

const W = 720, H = 1280, S = 8;                 // 화면 크기, 픽셀 한 칸의 크기
const FRAME = { w: PW * S + 64, h: PH * S + 32 + 88, cy: 610 }; // 사진 틀
const FONT = '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function wrap(ctx, text, maxW, maxLines) {
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const word of para.split(/(\s+)/)) {
      if (ctx.measureText(line + word).width <= maxW) { line += word; continue; }
      if (line.trim()) { out.push(line.trim()); line = ""; }
      if (ctx.measureText(word).width <= maxW) { line = word.trimStart(); continue; }
      for (const ch of word) { if (ctx.measureText(line + ch).width > maxW) { out.push(line); line = ""; } line += ch; }
    }
    if (line.trim()) out.push(line.trim());
  }
  if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] = out[maxLines - 1].slice(0, -1) + "…"; }
  return out;
}

// 대본을 장면 목록으로
function buildScenes(script) {
  const looks = script.looks || script.cast.map((_, i) => i);
  const meIdx = Number.isInteger(script.me) ? script.me : Math.max(0, script.cast.indexOf(script.name));
  const base = { me: looks[meIdx] || 0, friends: looks.filter((_, i) => i !== meIdx) }; // 캐릭터 번호
  const read = (s) => clamp(4 + String(s || "").length * 0.07, 5, 9);
  const list = [{ kind: "title", scene: "title", label: script.roomName, text: `${script.name}의 ${script.year}년`, dur: 4.5, ...base }];
  script.items.forEach((it) => list.push({ kind: "item", scene: SCENES[it.scene] ? it.scene : "meadow", label: it.title, text: it.text || it.title, caption: it.title, photoOf: it.photo ? it.i : null, dur: read(it.text), ...base }));
  script.notes.forEach((n) => list.push({ kind: "note", scene: "friends", label: "친구들이 남긴 한마디", text: `“${n.text}”`, by: n.from, caption: `${n.from}의 한마디`, dur: read(n.text), ...base }));
  list.push({ kind: "cast", scene: "cast", label: "함께한 사람들", text: script.cast.join(" · "), caption: script.roomName, dur: 5, ...base });
  list.push({ kind: "end", scene: "title", label: "", text: "", dur: 2.8, ...base });
  return list;
}

// 그리는 도구: 재생기(playCredits)와 미리보기 컷(creditsStills)이 같이 써요
function makePainter(script, scenes, reduce, photo, onPhoto) {
  const canvas = h("canvas", { class: "cr-canvas", width: String(W), height: String(H), "aria-hidden": "true" });
  const ctx = canvas.getContext("2d");
  const pic = Object.assign(document.createElement("canvas"), { width: PW, height: PH });
  const pg = pic.getContext("2d");
  const bg = Object.assign(document.createElement("canvas"), { width: W / S, height: H / S });
  const bgg = bg.getContext("2d");
  const photos = new Map(); // 카드 번호 → 불러온 사진
  scenes.forEach((s) => { if (s.photoOf != null && photo) photo(s.photoOf).then((d) => { if (!d) return; const img = new Image(); img.onload = () => { photos.set(s.photoOf, img); if (onPhoto) onPhoto(s.photoOf); }; img.src = d; }).catch(() => {}); });

  function drawOuter(s, t) {
    const [top, bottom] = OUTER[s.scene] || OUTER.title;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top); g.addColorStop(0.62, bottom); g.addColorStop(1, "#07080d");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 픽셀 별과 언덕 실루엣
    bgg.clearRect(0, 0, bg.width, bg.height);
    for (let i = 0; i < 22; i++) { const x = (i * 41 + 7) % bg.width, y = (i * 29 + 5) % 96; if (Math.floor(t * 1.2 + i) % 5) px(bgg, x, y, 1, 1, "rgba(255,255,255,.55)"); }
    for (let x = 0; x < bg.width; x++) { const hh = Math.round(6 + Math.sin(x * 0.13) * 4 + Math.sin(x * 0.41 + 2) * 2); px(bgg, x, 118 - hh, 1, hh + 6, "rgba(0,0,0,.28)"); }
    px(bgg, 0, 122, bg.width, 40, "rgba(0,0,0,.35)");
    for (let x = 3; x < bg.width; x += 9) px(bgg, x, 121, 2, 1, "rgba(187,244,81,.35)");
    ctx.imageSmoothingEnabled = false; ctx.drawImage(bg, 0, 0, W, H);
  }

  function drawFrame(s, t, lt, n) {
    const enter = reduce ? 1 : clamp(lt / 0.5, 0, 1), ease = 1 - Math.pow(1 - enter, 3);
    const tilt = (n % 2 ? 1.6 : -2.2) * Math.PI / 180;
    ctx.save();
    ctx.translate(W / 2, FRAME.cy + (1 - ease) * 36);
    ctx.rotate(tilt);
    const x0 = -FRAME.w / 2, y0 = -FRAME.h / 2;
    ctx.fillStyle = "rgba(0,0,0,.38)"; ctx.fillRect(x0 + 12, y0 + 18, FRAME.w, FRAME.h);
    ctx.fillStyle = "#f6f1e4"; ctx.fillRect(x0, y0, FRAME.w, FRAME.h);
    ctx.fillStyle = "#e7dfcc"; ctx.fillRect(x0, y0 + FRAME.h - 8, FRAME.w, 8);
    const px0 = x0 + 32, py0 = y0 + 32, pw = PW * S, ph = PH * S;
    const img = s.photoOf != null ? photos.get(s.photoOf) : null;
    if (img) {
      // 올린 사진·캡처는 틀을 꽉 채우게(위쪽 기준) 잘라 넣어요
      const r = Math.max(pw / img.width, ph / img.height), sw = pw / r, sh = ph / r;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, (img.width - sw) / 2, Math.max(0, (img.height - sh) * 0.3), sw, sh, px0, py0, pw, ph);
    } else {
      pg.clearRect(0, 0, PW, PH);
      SCENES[s.scene](pg, reduce ? 1.2 : lt, { me: s.me, friends: s.friends, f: reduce ? 0 : Math.floor(t * 2.5) % 2 });
      ctx.imageSmoothingEnabled = false; ctx.drawImage(pic, px0, py0, pw, ph);
    }
    if (s.caption) {
      ctx.fillStyle = "#3a3340"; ctx.font = `600 30px ${FONT}`; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(wrap(ctx, s.caption, pw - 110, 1)[0] || "", px0, py0 + ph + 46);
      ctx.fillStyle = "#b7ad98"; ctx.textAlign = "right"; ctx.font = `600 26px ${FONT}`;
      ctx.fillText(`’${String(script.year).slice(2)}`, px0 + pw, py0 + ph + 46);
    }
    ctx.restore();
  }

  function drawText(s, n) {
    ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff"; ctx.font = `800 76px ${FONT}`; ctx.fillText(String(script.year), 48, 150);
    ctx.fillStyle = "rgba(255,255,255,.72)"; ctx.font = `500 30px ${FONT}`;
    const items = scenes.filter((x) => x.kind === "item" || x.kind === "note").length;
    const meta = s.kind === "title" ? script.roomName : s.kind === "cast" ? `${script.name} · 함께한 사람들` : `${script.name} · 장면 ${Math.min(n, items)}/${items}`;
    ctx.fillText(wrap(ctx, meta, W - 96, 1)[0] || "", 50, 200);
    // 아래 자막
    const shade = ctx.createLinearGradient(0, 900, 0, H);
    shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(0.5, "rgba(0,0,0,.55)"); shade.addColorStop(1, "rgba(0,0,0,.86)");
    ctx.fillStyle = shade; ctx.fillRect(0, 900, W, H - 900);
    ctx.textAlign = "center";
    let size = 46; ctx.font = `700 ${size}px ${FONT}`;
    let lines = wrap(ctx, s.text, W - 120, 3);
    if (lines.length === 3 && lines[2].endsWith("…")) { size = 36; ctx.font = `700 ${size}px ${FONT}`; lines = wrap(ctx, s.text, W - 110, 5); }
    const lh = Math.round(size * 1.42), block = lines.length * lh + (s.by ? 46 : 0);
    let y = 1085 - block / 2 + size;
    if (s.kind !== "item") { ctx.fillStyle = "#bbf451"; ctx.font = `600 28px ${FONT}`; ctx.fillText(s.label, W / 2, y - size - 22); ctx.font = `700 ${size}px ${FONT}`; }
    ctx.fillStyle = "#ffffff"; ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
    for (const line of lines) { ctx.fillText(line, W / 2, y); y += lh; }
    if (s.by) { ctx.fillStyle = "rgba(255,255,255,.72)"; ctx.font = `500 30px ${FONT}`; ctx.fillText(`— ${s.by}`, W / 2, y + 6); }
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  }

  function drawEnd(lt) {
    ctx.fillStyle = "#07080d"; ctx.fillRect(0, 0, W, H);
    const a = reduce ? 1 : clamp(lt / 0.8, 0, 1);
    ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.font = `600 30px ${FONT}`; ctx.fillText("T H E   E N D", W / 2, 560);
    ctx.fillStyle = "#ffffff"; ctx.font = `800 56px ${FONT}`; ctx.fillText(`${script.name}의 ${script.year}년`, W / 2, 650);
    ctx.fillStyle = "#bbf451"; ctx.font = `600 30px ${FONT}`; ctx.fillText("그로잇 회고 방", W / 2, 720);
    ctx.globalAlpha = 1;
  }

  return { canvas, ctx, drawOuter, drawFrame, drawText, drawEnd };
}

export function playCredits(script, { mine, proud, photo, onProud, onShare, start = 0 }) {
  track("credits_open");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scenes = buildScenes(script);
  const last = scenes.length - 1;

  /* ---------- 그리기 ---------- */
  const { canvas, drawOuter, drawFrame, drawText, drawEnd, ctx } = makePainter(script, scenes, reduce, photo);

  function draw() {
    const s = scenes[idx];
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
    if (s.kind === "end") return drawEnd(lt);
    const vlt = started ? lt : 1.2; // 재생 전에는 첫 장면을 미리보기처럼 보여 줘요
    drawOuter(s, anim);
    drawFrame(s, anim, vlt, idx);
    drawText(s, idx);
    const fade = reduce ? 0 : 1 - clamp(Math.min(vlt / 0.35, (s.dur - vlt) / 0.35), 0, 1); // 장면 사이는 잠깐 어두워져요
    if (fade > 0) { ctx.fillStyle = `rgba(7,8,13,${fade})`; ctx.fillRect(0, 0, W, H); }
  }

  /* ---------- 화면 틀 ---------- */
  const live = h("p", { class: "sr", "aria-live": "polite" });
  const segs = h("div", { class: "cr-segs", "aria-hidden": "true" }, scenes.slice(0, last).map(() => h("i", {}, h("b", {}))));
  const pauseBtn = h("button", { class: "icon-btn cr-ctl", "aria-label": "멈추기", onclick: () => toggle() });
  const poster = h("button", { class: "cr-poster", "aria-label": "엔딩 크레딧 재생", onclick: () => play() }, h("span", {}, icon.play(44)));
  const zones = h("div", { class: "cr-zones" },
    h("button", { "aria-label": "이전 장면", onclick: () => seek(idx - 1) }),
    h("button", { "aria-label": "재생·멈춤", onclick: () => toggle() }),
    h("button", { "aria-label": "다음 장면", onclick: () => seek(idx + 1) }));

  const canRecord = !!(canvas.captureStream && window.MediaRecorder);
  const proudBtn = h("button", { class: "btn lg primary block", disabled: proud ? true : null, onclick: () => { proudBtn.disabled = true; proudBtn.replaceChildren("뿌듯해요를 남겼어요"); burst(); onProud(); } },
    proud ? "뿌듯해요를 남겼어요" : [icon.heart(18), "올해 나, 뿌듯해요"]);
  const end = h("section", { class: "cr-end", hidden: true },
    h("p", { class: "cr-the-end" }, "THE END"),
    h("h2", {}, mine ? "올해도 꽤 잘 살았어요" : `${script.name}의 한 해였어요`),
    h("p", { class: "cr-end-sub" }, mine ? `${script.items.length}개의 장면이 ${script.name}님의 ${script.year}년이었어요.` : "친구에게 잘 봤다고 한마디 건네 보세요."),
    h("div", { class: "cr-actions" },
      mine ? proudBtn : null,
      canRecord ? h("button", { class: "btn lg secondary block", onclick: () => record() }, icon.download(18), "영상으로 저장") : null,
      h("button", { class: "btn lg secondary block", onclick: onShare }, icon.share(18), "친구에게 알리기"),
      h("div", { class: "cta-row" },
        h("button", { class: "btn ghost", onclick: () => { seek(0); play(); } }, "처음부터 다시"),
        h("button", { class: "btn ghost", onclick: () => close() }, "방으로 돌아가기"))));
  const recBox = h("div", { class: "cr-rec", hidden: true, role: "status" });

  const stage = h("div", { class: "cr-stage", role: "dialog", "aria-modal": "true", "aria-label": `${script.name}의 ${script.year} 엔딩 크레딧` },
    h("div", { class: "cr-screen" }, canvas, zones, poster,
      h("div", { class: "cr-top" }, segs, h("div", { class: "cr-top-row" }, pauseBtn, h("button", { class: "icon-btn cr-ctl", "aria-label": "닫기", onclick: () => close() }, icon.close(22)))),
      end, recBox),
    live);
  document.body.append(stage);
  document.body.classList.add("lock");
  const prevFocus = document.activeElement;
  setTimeout(() => poster.focus({ preventScroll: true }), 30);

  /* ---------- 재생 ---------- */
  let idx = 0, lt = 0, anim = 0, playing = false, started = false, ended = false, closed = false, raf = 0, prevT = 0, rec = null;

  function announce() {
    const s = scenes[idx];
    live.textContent = s.kind === "end" ? "크레딧이 끝났어요." : `${s.label}. ${s.text}${s.by ? `, ${s.by}` : ""}`;
  }
  function sync() {
    pauseBtn.replaceChildren(playing ? icon.pause(20) : icon.play(20));
    pauseBtn.setAttribute("aria-label", playing ? "멈추기" : "이어서 보기");
    poster.hidden = playing || ended;
    stage.classList.toggle("rec", !!rec);
    [...segs.children].forEach((el, i) => { el.firstChild.style.width = i < idx ? "100%" : i > idx ? "0%" : `${clamp(lt / scenes[idx].dur, 0, 1) * 100}%`; });
  }
  function play() { if (ended) seek(0); started = true; playing = true; sync(); }
  function toggle() { if (rec) return; if (!started || ended) return play(); playing = !playing; sync(); }
  function seek(i) {
    if (rec) return;
    idx = clamp(i, 0, last); lt = 0; ended = false; end.hidden = true; started = true;
    if (idx === last) { lt = scenes[last].dur; finish(); } else announce();
    draw(); sync();
  }
  function finish() {
    if (ended) return;
    ended = true; playing = false;
    if (rec) { stopRecord(); return; }
    track("credits_end");
    end.hidden = false; announce(); sync();
    setTimeout(() => end.querySelector("button:not([disabled])")?.focus({ preventScroll: true }), 50);
  }
  function tick(now) {
    if (closed) return;
    const dt = prevT ? Math.min(0.1, (now - prevT) / 1000) : 0;
    prevT = now;
    if (playing && !ended) {
      anim += dt; lt += dt;
      if (lt >= scenes[idx].dur) {
        if (idx < last) { idx++; lt = 0; announce(); } else { lt = scenes[idx].dur; finish(); }
      }
    }
    draw();
    if (playing) [...segs.children].forEach((el, i) => { if (i === idx) el.firstChild.style.width = `${clamp(lt / scenes[idx].dur, 0, 1) * 100}%`; else if (i < idx) el.firstChild.style.width = "100%"; });
    raf = requestAnimationFrame(tick);
  }

  /* ---------- 영상으로 저장: 처음부터 끝까지 한 번 재생하면서 녹화해요 ---------- */
  function record() {
    const mime = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch { return false; } });
    if (!mime) return toast("이 브라우저에서는 영상으로 저장할 수 없어요. 화면 녹화를 써 주세요.");
    const total = scenes.reduce((n, s) => n + s.dur, 0);
    const chunks = [];
    let recorder;
    try { recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: mime, videoBitsPerSecond: 5_000_000 }); }
    catch { return toast("영상 만들기를 시작하지 못했어요."); }
    track("video_save");
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = async () => {
      const cancelled = rec && rec.cancelled;
      clearInterval(rec && rec.timer); rec = null; recBox.hidden = true;
      if (cancelled || closed) return;
      const type = mime.split(";")[0], ext = type === "video/mp4" ? "mp4" : "webm";
      const file = new File(chunks, `growit-${script.year}-${script.name}.${ext}`, { type });
      end.hidden = false; sync();
      if (!file.size) return toast("영상이 만들어지지 않았어요. 화면을 켜 둔 채로 다시 해 주세요.");
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: `${script.name}의 ${script.year} 엔딩 크레딧` }); return; }
      } catch { /* 공유를 닫으면 내려받기로 */ }
      const url = URL.createObjectURL(file);
      const a = h("a", { href: url, download: file.name }); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast("영상을 저장했어요");
    };
    rec = { recorder, cancelled: false, timer: 0 };
    idx = 0; lt = 0; anim = 0; ended = false; end.hidden = true; started = true; playing = true;
    const label = h("b", {}, "영상 만드는 중 · 0%");
    recBox.replaceChildren(h("span", { class: "rec-dot", "aria-hidden": "true" }), label,
      h("button", { class: "btn sm secondary", onclick: () => { if (rec) { rec.cancelled = true; stopRecord(); playing = false; seek(last); } } }, "그만두기"));
    recBox.hidden = false;
    const t0 = performance.now();
    rec.timer = setInterval(() => { label.textContent = `영상 만드는 중 · ${Math.min(99, Math.round(((performance.now() - t0) / 1000 / total) * 100))}%`; }, 500);
    draw(); recorder.start(1000); sync();
  }
  function stopRecord() { try { if (rec && rec.recorder.state !== "inactive") rec.recorder.stop(); } catch { rec = null; recBox.hidden = true; } }

  /* ---------- 그 밖 ---------- */
  function burst() {
    if (reduce) return;
    const box = h("div", { class: "cr-burst", "aria-hidden": "true" }, Array.from({ length: 14 }, (_, k) => h("i", { style: { "--a": `${(k / 14) * 360}deg`, "--r": `${70 + (k % 3) * 26}px` } })));
    stage.append(box);
    setTimeout(() => box.remove(), 1200);
  }
  const onKey = (e) => {
    if (e.key === "Escape") close();
    else if (rec) return;
    else if (e.key === "ArrowRight") seek(idx + 1);
    else if (e.key === "ArrowLeft") seek(idx - 1);
    else if (e.key === " " && !e.target.closest(".cr-end, .cr-top")) { e.preventDefault(); toggle(); }
  };
  document.addEventListener("keydown", onKey);
  function close() {
    if (closed) return; closed = true;
    if (rec) { rec.cancelled = true; stopRecord(); }
    cancelAnimationFrame(raf);
    document.removeEventListener("keydown", onKey);
    stage.remove();
    if (!document.querySelector(".sheet-back")) document.body.classList.remove("lock");
    prevFocus?.focus?.({ preventScroll: true });
  }

  announce(); draw(); sync();
  if (start > 0) { seek(start); play(); } // 미리보기 컷을 눌렀으면 그 장면부터 바로 재생해요
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!closed) draw(); });
  raf = requestAnimationFrame(tick);
  return { close };
}

/* ---------- 미리보기 컷: 엔딩 크레딧의 몇 장면을 9:16 썸네일로 ----------
   첫 화면(제목) + 앞쪽 장면들을 고정된 한 컷으로 그려요. 사진이 있는 장면은 사진이 불러와지면 다시 그려요. */
export function creditsStills(script, { photo, max = 6, onTap } = {}) {
  const scenes = buildScenes(script);
  const items = scenes.map((s, i) => (s.kind === "item" ? i : -1)).filter((i) => i > 0);
  // 서로 다른 장면(제목)이 먼저 오도록 골라요. 같은 제목은 다 고른 뒤에야 채워요
  const seen = new Set(), first = [], rest = [];
  for (const i of items) (seen.has(scenes[i].caption) ? rest : (seen.add(scenes[i].caption), first)).push(i);
  const picks = [0, ...[...first, ...rest].slice(0, max - 1).sort((a, b) => a - b)];
  const tiles = picks.map((i) => {
    const c = h("canvas", { width: String(W / 2), height: String(H / 2), "aria-hidden": "true" });
    const s = scenes[i];
    const label = s.kind === "title" ? "처음부터 보기" : s.caption || s.label;
    const btn = h("button", { type: "button", class: "cr-still" + (i === 0 ? " first" : ""), "aria-label": i === 0 ? "엔딩 크레딧 처음부터 보기" : `${label} 장면부터 보기`, onclick: () => onTap && onTap(i) },
      c, i === 0 ? h("span", { class: "cr-still-label" }, icon.play(14), label) : null);
    return { i, c, btn };
  });
  const P = makePainter(script, scenes, true, photo, (k) => tiles.forEach((t) => { if (scenes[t.i].photoOf === k) paint(t); }));
  function paint(t) {
    const s = scenes[t.i];
    P.ctx.setTransform(1, 0, 0, 1, 0, 0); P.ctx.globalAlpha = 1;
    P.drawOuter(s, 1.2); P.drawFrame(s, 1.2, 1.2, t.i); P.drawText(s, t.i);
    const g = t.c.getContext("2d"); g.imageSmoothingEnabled = true; g.drawImage(P.canvas, 0, 0, t.c.width, t.c.height);
  }
  const paintAll = () => tiles.forEach(paint);
  paintAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(paintAll);
  return { tiles: tiles.map((t) => t.btn), total: items.length };
}
