import { fetchParts } from "./video-parts.js";
import { recapFetch } from "./growit-host.js";
// 그로롱 릴스(/?reels=1): 내 사진·리캡 링크·답으로 준석님 영상 서버가 "그로롱이 대신 살아 본 내 1년" 세로 영상을 만들어요.
//   ① 준비물 확인(사진 3장 이상. 리캡 링크는 선택) → ② 사진마다 한 줄(선택) → ③ 만들기 → 단계 보여 주기 → ④ 앱 안에서 재생
//   영상 BGM이 유튜브 원곡이라 팀 내부 확인용이에요. 저장·공유 버튼은 두지 않아요.
import { h, icon, toast, track } from "./dom.js";
import { houseBackdrop } from "./landing.js";
import { dataItem, editPhotos, saveItem } from "./mydata.js";
import { getBigSet } from "./photo-store.js";
import { photoLine, MAX_PHOTOS } from "./photo-sum.js";
import { QNA, qnaState, answerLine, qnaAnswers, mySaju, mySajuLine } from "./qna.js";
import { myStoryPages } from "./my-story.js";
import { openStory } from "./story.js";
import { markReady, markSeen, askNotify, subscribePush, wasReady } from "./reels-notify.js";
import { bgmChoices, pickBgm, bgmNeedsRefresh, normalizeInstagramLink, videoFields, stageLine, stagePercent, fitsBudget, waitGiveUp, STORY_MAX, REELS_PER_DAY } from "./video-input.js";
import { keepOwner } from "./video-owner.js";
import { deviceId } from "./device-id.js";
import { mountReelsWaitAd } from "./reels-ad.js";
import { videoFrameFiles } from "./reels-video-file.js";

const JOB = "growit-reels-v1";       // 만들던 영상 번호 { id, at, photos } (화면을 나갔다 와도 이어서 기다려요. photos = 실제 사진을 영상에 넣었는지)
const SHOW = "growit-reels-show-photos"; // 「영상에 내 사진도 보여 주기」 켰는지(기본 꺼짐)
const CODE = "growit-video-code";    // 팀 코드(서버에 VIDEO_TEAM_CODE 를 넣었을 때만 필요)
const NOTES = "growit-reels-notes";  // 사진마다 쓴 한 줄 { bigId, notes: [] }
const INSTAGRAM_DRAFT = "growit-reels-instagram-draft";
const BGM = "growit-reels-bgm";      // 고른 BGM 곡 { title, artist }
const POLL_MS = 5000;
const ls = { get: (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* 괜찮아요 */ } } };

async function call(path, init = {}) {
  const code = ls.get(CODE);
  let r;
  try { r = await recapFetch(path, { ...init, cache: "no-store", headers: { ...(init.headers || {}), ...(code ? { "X-Team-Code": code } : {}) } }); }
  catch { throw Object.assign(new Error("인터넷 연결을 확인해 주세요."), { status: 0 }); }
  return r;
}
async function json(r) {
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || "잠시 문제가 생겼어요."), { status: r.status, code: d.code });
  return d;
}
const fetchVideo = (id, file, onState) => fetchParts((n, signal) => call(`/api/video?id=${id}&part=${n}${file ? `&file=${file}` : ""}`, { signal }), { type: file === "bgm" ? "audio/mpeg" : "video/mp4", onState });

// 받은 영상·곡은 이 기기 Cache Storage 에 한 편만 남겨 둬요. 다시 열 때 바로 틀 수 있게(받는 동안 첫 장이 소리 없이 지나가지 않게)
const REELS_CACHE = "growit-reels-v1";
async function cachedFile(id, file = "", onState) {
  const key = `/__reels/${id}/${file || "mp4"}`;
  let c = null;
  try { c = await caches.open(REELS_CACHE); const hit = await c.match(key); if (hit) return await hit.blob(); } catch { /* 캐시를 못 쓰면 그냥 받아요 */ }
  const blob = await fetchVideo(id, file, onState);
  if (c) {
    try {
      for (const req of await c.keys()) if (!new URL(req.url).pathname.startsWith(`/__reels/${id}/`)) await c.delete(req); // 예전 영상은 지워요
      await c.put(key, new Response(blob, { headers: { "Content-Type": blob.type } }));
    } catch { /* 저장 공간이 모자라도 이번엔 틀 수 있어요 */ }
  }
  return blob;
}

/** @param {{ onBack: Function, openData: (key: string, done: Function) => void, name: string, nextFromRooms: () => Promise<string> }} o */
export function reelsView(o) {
  track("reels_open");
  const main = h("main", { class: "reels" });
  let timer = null, alive = true, url = "";
  const stop = () => { clearTimeout(timer); timer = null; };
  const gone = () => !alive || !main.isConnected;
  const done = () => { alive = false; stop(); if (url) URL.revokeObjectURL(url); };

  const head = h("header", { class: "aic-top" },
    h("button", { type: "button", class: "icon-btn", "aria-label": "뒤로", onclick: () => { done(); o.onBack(); } }, icon.back(20)),
    h("h2", { class: "aic-title" }, "내 Recap 만들기"));
  const body = h("div", { class: "reels-body" });
  const fill = (...kids) => body.replaceChildren(...kids.filter(Boolean)); // replaceChildren 은 null 을 "null" 글자로 넣어요
  main.append(head, body);

  const qline = (id) => { const qa = QNA.find((q) => q.id === id); return qa ? answerLine(qa, qnaState().answers.find((a) => a.id === id)) : ""; };
  let next = "";
  let refreshed = false; // 링크 다시 읽기는 화면당 한 번만
  let remaking = !!o.fresh; // 「다시 만들기」로 왔어요: 고치는 화면에서 음악(BGM 곡 · 리캡 링크)도 다시 고를 수 있어요
  let mediaBusy = false;
  let sending = false; // 영상을 보내는 중이면 늦게 온 값으로 다시 그리지 않아요(만들기 버튼이 새로 생겨 두 번 보내지 않게)
  // 늦게 온 값(방 답 · 링크 다시 읽기)으로 다시 그릴 때, 사진 한 줄을 쓰는 중이면 다 쓰고 칸을 떠날 때까지 미뤄요
  // (다시 그리면 입력칸이 새로 만들어져서, 쓰던 칸과 키보드가 사라져요)
  let redrawWait = false;
  const typing = () => !!document.activeElement?.matches(".rl-note, .rl-lb-note, #rl-instagram");
  function redrawSoon() {
    if (gone() || sending || mediaBusy || (ls.get(JOB) && !remaking)) return; // 「다시 만들기」 중이면 영상이 있어도 고치는 화면을 다시 그려요
    if (!typing()) return draw();
    if (redrawWait) return;
    redrawWait = true;
    const later = () => setTimeout(() => { if (typing()) return; document.removeEventListener("focusout", later); redrawWait = false; if (!gone() && !sending && !mediaBusy && (!ls.get(JOB) || remaking)) draw(); }, 0);
    document.addEventListener("focusout", later);
  }
  o.nextFromRooms().then((t) => { next = t || ""; redrawSoon(); }).catch(() => {});

  // ---------- ① 준비 화면 ----------
  function draw() {
    stop();
    const photoItem = dataItem("photo"), musicItem = dataItem("music");
    const saved = ls.get(NOTES);
    const bigId = photoItem && photoItem.meta && photoItem.meta.bigId;
    const notes = saved && saved.bigId === bigId && Array.isArray(saved.notes) ? saved.notes : [];
    // BGM: 가장 많이 들은 가수 5명의 대표곡 중 하나(처음엔 1위 가수). 예전에 불러온 링크라 대표곡을 모르면 링크를 한 번 다시 읽어 채워요
    const link = musicItem && musicItem.meta && musicItem.meta.link;
    const choices = bgmChoices(link);
    let bgm = pickBgm(choices, ls.get(BGM));
    if (bgmNeedsRefresh(link) && !refreshed) {
      refreshed = true;
      recapFetch("/api/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: link.url }) }).then((r) => r.json()).then((d) => {
        const safe = (u) => (/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg$/.test(String(u || "")) ? u : "");
        if (!d || gone()) return;
        const artists = Array.isArray(d.artists) ? d.artists.slice(0, 5).map((a) => ({ name: String(a.name || "").slice(0, 40), n: a.n | 0, rep: a.rep && a.rep.title ? { title: String(a.rep.title).slice(0, 80), artist: String(a.rep.artist || "").slice(0, 40), cover: safe(a.rep.cover) } : null })) : [];
        // 곡 목록도 같이 채워요(링크를 처음 불러올 때와 같은 앞 10곡). 그래야 BGM 후보를 영상 서버가 읽는 곡 안에서만 골라요
        const tracks = Array.isArray(d.tracks) ? d.tracks.slice(0, 10).map((t) => ({ title: String((t && t.title) || "").slice(0, 80), artist: String((t && t.artist) || "").slice(0, 40), cover: safe(t && t.cover) })).filter((t) => t.title) : [];
        if (!artists.length && !tracks.length) return;
        const cur = dataItem("music");
        if (!cur || !cur.meta || !cur.meta.link || cur.meta.link.url !== link.url) return;
        saveItem("music", { ...cur, meta: { ...cur.meta, link: { ...cur.meta.link, ...(artists.length ? { artists } : {}), ...(tracks.length ? { tracks } : {}) } } });
        redrawSoon();
      }).catch(() => {});
    }
    const f = videoFields({ photoItem, musicItem, word: qline("word"), goal: qline("goal"), next, name: o.name, notes, answers: qnaAnswers(), bgm });
    const photos = f.count ? photoItem.meta.photos : [];
    const need = (key, label, sub, ok) => h("li", { class: "rl-need" + (ok ? " ok" : "") },
      h("span", { class: "rl-dot", "aria-hidden": "true" }, ok ? icon.check(12) : ""),
      h("div", { class: "grow" }, h("b", {}, label), h("small", {}, sub)),
      ok ? null : h("button", { type: "button", class: "btn sm primary", onclick: () => o.openData(key, () => draw()) }, "불러오기"));
    const photoSub = f.missing.includes("photos") ? `사진 ${f.count}장 · 3장 이상 골라 주세요`
      : f.missing.includes("big") ? "영상용 큰 사진이 없어요. 사진을 한 번 더 골라 주세요" : `사진 ${f.count}장`;
    const recapSub = musicItem ? "링크 주소가 저장돼 있지 않아요. 다시 붙여 넣으면 많이 들은 곡이 깔려요" : "붙이면 올해 많이 들은 곡이 깔려요. 없으면 기본 음악으로 만들어요";

    const hasVideo = photos.some((p) => p.source === "video");
    const mediaLabel = (photo) => photo.source === "video" ? "영상 장면" : "사진";
    const inputs = photos.map((p, i) => h("input", { class: "input rl-note", type: "text", maxlength: STORY_MAX, value: notes[i] || "", placeholder: photoLine(p) || `이 ${mediaLabel(p)}의 한 줄 (선택)`, "aria-label": `${i + 1}번째 ${mediaLabel(p)} 한 줄` }));
    const saveNotes = () => ls.set(NOTES, { bigId, notes: inputs.map((x) => x.value.trim()) });
    // 글자를 칠 때마다 저장해요(change 만 들으면, 칸을 떠나기 전에 화면이 다시 그려질 때 쓴 글이 사라져요)
    inputs.forEach((x) => { x.addEventListener("input", saveNotes); x.addEventListener("change", saveNotes); });

    // 사진과 영상 장면이 같은 목록과 한 줄을 공유해요.
    async function edit(opts) {
      if (mediaBusy || sending) return;
      mediaBusy = true;
      for (const button of [addBtn, addVideo, make, ...body.querySelectorAll(".rl-needs button")]) button.disabled = true;
      if (opts.video) addVideo.textContent = "동영상 장면 읽는 중…";
      if (opts.add) addBtn.lastChild.textContent = "사진 읽는 중…";
      try {
        const frames = opts.video ? await videoFrameFiles(opts.video, MAX_PHOTOS - photos.length) : null;
        if (gone()) return;
        const r = await editPhotos(frames ? { add: frames, source: "video" } : opts);
        if (gone()) return;
        if (r.error) return toast(r.error);
        if (!r.ok) return toast(photos.length >= MAX_PHOTOS ? `장면은 ${MAX_PHOTOS}장까지 넣을 수 있어요` : "추가할 장면을 읽지 못했어요.");
        const kept = inputs.map((x) => x.value.trim());
        if (opts.remove != null) kept.splice(opts.remove, 1);
        ls.set(NOTES, { bigId: r.bigId, notes: kept });
        track(opts.remove != null ? "reels_photo_del" : "reels_photo_add");
        toast(r.removed ? `${mediaLabel(photos[opts.remove])}을 제외했어요`
          : `${frames ? "영상 장면" : "사진"} ${r.added}장을 더했어요${r.skipped ? ` · ${r.skipped}장은 추가하지 못했어요` : ""}`);
      } catch (error) {
        if (!gone()) toast(error.message || "장면을 불러오지 못했어요.");
      } finally {
        mediaBusy = false;
        if (!gone()) draw();
      }
    }
    const full = photos.length >= MAX_PHOTOS;
    const picker = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: () => { const fs = [...picker.files]; picker.value = ""; if (fs.length) edit({ add: fs }); } });
    const addBtn = h("button", { type: "button", class: "btn secondary block rl-add", disabled: full, onclick: () => picker.click() },
      icon.plus(16), h("span", {}, full ? `사진 ${MAX_PHOTOS}장이 다 찼어요` : `사진 더하기 (${photos.length}/${MAX_PHOTOS})`));
    const addRow = h("div", { class: "rl-add-row" }, addBtn, picker);

    const videoPicker = h("input", { type: "file", accept: "video/*,.mp4,.mov,.m4v,.webm", hidden: true, onchange: () => {
      const file = videoPicker.files[0];
      videoPicker.value = "";
      if (file) edit({ video: file });
    } });
    const addVideo = h("button", { type: "button", class: "btn secondary block", disabled: full, onclick: () => videoPicker.click() }, icon.plus(16), "동영상 파일 추가");
    const videoField = h("div", { class: "field" },
      addVideo, videoPicker,
      h("p", { class: "field-desc" }, full
        ? `장면 ${MAX_PHOTOS}장이 찼어요. 기존 장면을 빼면 동영상을 추가할 수 있어요.`
        : "기기에 저장한 인스타 릴스나 동영상을 골라요. 대표 장면을 최대 3장 뽑아 Recap에 써요. MP4·MOV·WebM 파일을 넣을 수 있어요."));

    // 사진 크게 보기: 처음엔 작은 사진, 영상용 큰 사진을 꺼내 오면 바꿔 끼워요. ← → · Esc · 바깥 누르기
    //   아래 칸에 바로 그 사진의 한 줄을 적어요(목록의 칸과 같은 값이에요). 엔터를 누르면 다음 사진으로 넘어가요
    let bigs = null;
    function viewPhoto(start) {
      let i = start;
      const img = h("img", { class: "rl-lb-img", alt: "" });
      const when = h("small", { class: "rl-lb-when" });
      const note = h("input", { class: "input rl-lb-note", type: "text", maxlength: STORY_MAX, enterkeyhint: "next", placeholder: "이 장면의 한 줄을 남겨 주세요 (선택)", autocomplete: "off" });
      note.addEventListener("input", () => { inputs[i].value = note.value; });
      note.addEventListener("change", saveNotes);
      note.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); saveNotes(); if (photos.length > 1 && i < photos.length - 1) go(1); else note.blur(); } });
      const cap = h("div", { class: "rl-lb-cap" }, when, note);
      const count = h("span", { class: "rl-lb-count" });
      const show = () => {
        img.src = (bigs && bigs[i]) || photos[i].src;
        when.textContent = photoLine(photos[i]) || "";
        when.hidden = !when.textContent;
        note.value = inputs[i].value;
        note.setAttribute("aria-label", `${i + 1}번째 ${mediaLabel(photos[i])} 한 줄`);
        count.textContent = `${i + 1} / ${photos.length}`;
      };
      const go = (d) => { i = (i + d + photos.length) % photos.length; show(); };
      // 키보드가 올라오면 칸이 가려지지 않게, 보이는 화면 높이에 맞춰 줄여요
      const vv = window.visualViewport;
      const fit = () => { const kb = !!vv && vv.scale < 1.05 && document.documentElement.clientHeight - vv.height > 120; box.style.top = kb ? `${vv.offsetTop}px` : ""; box.style.height = kb ? `${vv.height}px` : ""; box.style.bottom = kb ? "auto" : ""; };
      vv?.addEventListener("resize", fit); vv?.addEventListener("scroll", fit);
      const close = () => { saveNotes(); box.remove(); document.removeEventListener("keydown", onKey); vv?.removeEventListener("resize", fit); vv?.removeEventListener("scroll", fit); opener && opener.focus(); };
      const onKey = (e) => {
        if (e.key === "Escape") return close();
        if (e.target === note) return; // 글을 쓰는 중엔 ← → 가 글자 사이를 움직여요
        if (e.key === "ArrowLeft") go(-1); else if (e.key === "ArrowRight") go(1);
      };
      const opener = document.activeElement;
      const many = photos.length > 1;
      const box = h("div", { class: "rl-lb", role: "dialog", "aria-modal": "true", "aria-label": "사진 크게 보기", onclick: (e) => { if (e.target === box) close(); } },
        h("div", { class: "rl-lb-top" }, count, h("button", { type: "button", class: "icon-btn rl-lb-x", "aria-label": "닫기", onclick: close }, icon.close(22))),
        h("div", { class: "rl-lb-stage", onclick: (e) => { if (e.target.classList.contains("rl-lb-stage")) close(); } },
          many ? h("button", { type: "button", class: "icon-btn rl-lb-nav prev", "aria-label": "이전 사진", onclick: () => go(-1) }, icon.back(22)) : null,
          img,
          many ? h("button", { type: "button", class: "icon-btn rl-lb-nav next", "aria-label": "다음 사진", onclick: () => go(1) }, icon.back(22)) : null),
        cap);
      // 손가락으로 좌우로 넘기기
      let x0 = null;
      img.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      img.addEventListener("touchend", (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40 && many) go(dx < 0 ? 1 : -1); });
      document.addEventListener("keydown", onKey);
      document.body.append(box);
      show();
      box.querySelector(".rl-lb-x").focus();
      if (!bigs && bigId) getBigSet(bigId).then((b) => { if (b && b.length === photos.length) { bigs = b; if (box.isConnected) show(); } });
    }
    const err = h("p", { class: "form-error", role: "alert", hidden: true });
    const instagramError = h("p", { id: "rl-instagram-error", class: "form-error", role: "alert", hidden: true }, "인스타그램에서 복사한 게시물, 릴스 또는 프로필 링크를 넣어 주세요.");
    const instagram = h("input", {
      id: "rl-instagram", class: "input", type: "url", inputmode: "url", autocomplete: "off", autocapitalize: "none", spellcheck: "false",
      maxlength: 2048, placeholder: "https://www.instagram.com/…", value: ls.get(INSTAGRAM_DRAFT) || "",
      "aria-describedby": "rl-instagram-help", "aria-errormessage": "rl-instagram-error",
      oninput: (e) => {
        ls.set(INSTAGRAM_DRAFT, e.target.value || null);
        instagramError.hidden = true;
        instagram.removeAttribute("aria-invalid");
      },
    });
    const instagramField = h("div", { class: "field" },
      h("label", { for: "rl-instagram" }, "인스타그램 링크 ", h("span", { class: "muted" }, "(선택)")),
      instagram,
      h("p", { id: "rl-instagram-help", class: "field-desc" }, "다시 만들 때 링크를 불러와요. 영상 장면을 쓰려면 동영상 파일을 골라 주세요."),
      instagramError);
    // 하루에 만들 수 있는 수가 정해져 있어서, 누르면 한 번 더 확인해요(사진·한 줄을 다 보고 만들게)
    const once = h("div", { class: "rl-once", role: "note" },
      h("b", {}, `Recap은 하루 ${REELS_PER_DAY}번까지 만들 수 있어요`));
    // 오늘 만든 수는 만들기 버튼에 (n/3)으로 붙여요. 서버에서 못 받으면 숫자 없이 둬요
    let used = null, tickets = 0; // tickets: 홈에서 눈송이로 받은 1회권(하루 한도를 다 쓴 뒤에 써요)
    const makeLabel = () => [icon.play(18), used === null ? "Recap 만들기" : `Recap 만들기 (${used}/${REELS_PER_DAY}${tickets ? ` · 1회권 ${tickets}장` : ""})`];
    recapFetch(`/api/video?quota=1&device=${deviceId()}`, { cache: "no-store" }).then((r) => r.json()).then((d) => { if (Number.isInteger(d.used)) { used = d.used; tickets = Number.isInteger(d.tickets) ? d.tickets : 0; if (!starting && make.isConnected) make.replaceChildren(...makeLabel()); } }).catch(() => {});
    // 만들기 확인 팝업. 한 줄을 안 남긴 사진이 있으면 한 줄이 결과를 다채롭게 한다는 걸 한 번 더 알려요
    function confirmPop() {
      const raw = instagram.value.trim();
      const instagramUrl = normalizeInstagramLink(raw);
      if (raw && !instagramUrl) {
        instagramError.hidden = false;
        instagram.setAttribute("aria-invalid", "true");
        instagram.focus();
        return;
      }
      const empty = inputs.filter((x) => !x.value.trim());
      document.querySelector(".rl-confirm-pop")?.remove();
      const onKey = (e) => { if (e.key === "Escape") close(); };
      const close = (then) => { pop.classList.remove("open"); document.removeEventListener("keydown", onKey); setTimeout(() => { pop.remove(); then && then(); }, 220); };
      const pop = h("div", { class: "egg-pop rl-confirm-pop", onclick: (e) => { if (e.target === e.currentTarget) close(() => make.focus()); } },
        h("div", { class: "egg-pop-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "rl-confirm-t" },
          h("h2", { id: "rl-confirm-t" }, "Recap을 이대로 만들까요?"),
          empty.length ? h("p", {}, "사진마다 한 줄을 남기면", h("br"), "더 다채로운 Recap이 나와요.") : null,
          h("button", { type: "button", class: "btn lg primary block", onclick: () => close(() => start(askNotify(), instagramUrl)) }, "이대로 만들기"),
          h("button", { type: "button", class: "btn ghost block", onclick: () => close(() => { if (empty.length) { empty[0].scrollIntoView({ block: "center" }); empty[0].focus({ preventScroll: true }); } else make.focus(); }) }, empty.length ? "한 줄 남기러 갈게요" : "다시 볼게요")));
      document.body.append(pop);
      document.addEventListener("keydown", onKey);
      requestAnimationFrame(() => pop.classList.add("open"));
      setTimeout(() => pop.querySelector(".btn.primary")?.focus({ preventScroll: true }), 60);
    }
    // 실제 사진 → 그로롱 재연: 켜면 장면마다 내 사진이 1초쯤 나온 뒤 그로롱 그림으로 바뀌어요(기본 꺼짐, 영상 서버 showPhotos)
    const showBox = h("input", { type: "checkbox", role: "switch", "aria-describedby": "rl-show-sub", checked: ls.get(SHOW) === true ? true : null, onchange: (e) => ls.set(SHOW, e.target.checked || null) });
    const showRow = h("label", { class: "rl-show surface" },
      h("span", { class: "grow" }, h("b", {}, hasVideo ? "영상에 선택한 장면도 보여 주기" : "영상에 내 사진도 보여 주기"),
        h("small", { id: "rl-show-sub" }, hasVideo ? "켜면 선택한 사진과 영상 장면이 Recap에 직접 보여요." : "켜면 내 사진 원본이 영상에 그대로 보일 수 있어요.")),
      h("span", { class: "switch" }, showBox, h("i", { "aria-hidden": "true" })));
    const make = h("button", { type: "button", class: "btn lg primary block", disabled: !f.ready, onclick: () => confirmPop() }, ...makeLabel());

    // 다시 만들 때만: 영상에 깔 곡 고르기(리캡 링크에서 많이 들은 가수의 대표곡) · 다른 리캡 링크 불러오기
    const musicSec = remaking && link && (link.url || link.shot) ? h("section", { class: "section rl-music" },
      h("h2", { class: "section-title" }, "영상에 깔 음악"),
      h("p", { class: "field-desc" }, choices.length ? "리캡 링크에서 올해 많이 들은 가수의 곡이에요. 하나를 골라 주세요." : "곡 정보를 아직 못 읽었어요. 리캡 링크를 다시 불러와 주세요."),
      choices.length ? h("div", { class: "rl-bgm", role: "radiogroup", "aria-label": "영상에 깔 음악" }, choices.map((c) => h("label", { class: "rl-bgm-row" },
        h("input", { type: "radio", name: "rl-bgm", checked: bgm && c.title === bgm.title && c.artist === bgm.artist ? true : null,
          onchange: () => { bgm = c; ls.set(BGM, { title: c.title, artist: c.artist }); track("reels_bgm_pick"); } }),
        c.cover ? h("img", { class: "rl-bgm-cover", src: c.cover, alt: "" }) : h("span", { class: "rl-bgm-cover", "aria-hidden": "true" }, "🎵"),
        h("span", { class: "grow" }, h("b", {}, c.title), h("small", {}, c.artist))))) : null,
      h("button", { type: "button", class: "btn secondary block rl-music-re", onclick: () => { saveNotes(); o.openData("music", () => draw()); } }, "다른 리캡 링크 불러오기")) : null;

    const photoOk = !f.missing.includes("photos") && !f.missing.includes("big");
    // 방에서 왔으면: 이 방에 올릴 Recap이에요. 다른 방에 올리려고 만든 Recap이 있으면 새로 만들지 않고 그대로 올릴 수도 있어요
    const prev = ls.get(JOB);
    const reusable = prev && prev.id && o.canReuse && o.canReuse(prev) && wasReady(prev.id) && Date.now() - prev.at < 24 * 3600e3;
    let reusing = false;
    const roomNote = o.room ? h("div", { class: "rl-room surface" },
      h("b", {}, `「${o.room.name}」에 올릴 Recap을 만들어요`),
      h("small", {}, "만들면 이 방에만 올라가요. 다른 방에 올린 Recap은 그대로예요."),
      reusable ? h("button", { type: "button", class: "btn secondary block rl-reuse", onclick: async (e) => {
        if (reusing) return; reusing = true; e.currentTarget.disabled = true; e.currentTarget.textContent = "올리는 중…";
        try { await o.reuse(prev); } catch (x) { reusing = false; e.target.disabled = false; e.target.textContent = "만들어 둔 Recap 그대로 올리기"; toast(x.message || "올리지 못했어요"); }
      } }, "만들어 둔 Recap 그대로 올리기") : null) : null;
    fill(
      h("section", { class: "home-head" }, h("h1", {}, "그로롱이 대신 살아 본 내 1년"), h("p", { class: "sub" }, "내 사진과 답으로 1분쯤 되는 세로 영상을 만들어요. 2~5분쯤 걸려요.")),
      roomNote,
      // 미리 모은 데이터(준비물 · 타임라인 · BGM · 같이 보내는 답)는 보여 주지 않아요. 준비물은 모자랄 때만 「불러오기」로 보여요
      f.ready && f.fields.recap ? null : h("ul", { class: "rl-needs surface" },
        photoOk ? null : need("photo", "📷 사진 3~10장", photoSub, false),
        f.fields.recap ? null : need("music", "🎵 리캡 링크 (선택)", recapSub, false)),
      photos.length ? h("section", { class: "section" }, h("h2", { class: "section-title" }, hasVideo ? "장면마다 한 줄을 남겨 주세요" : "사진마다 한 줄을 남겨 주세요"),
        h("p", { class: "field-desc" }, `한 줄씩 써 두면 올해를 더 잘 기억할 수 있어요. 그로롱이 그 말을 보고 장면을 만들어요. (선택 · ${STORY_MAX}자까지)`),
        h("ol", { class: "rl-photos" }, photos.map((p, i) => h("li", {},
          h("button", { type: "button", class: "rl-thumb", "aria-label": `${i + 1}번째 ${mediaLabel(p)} 크게 보기`, onclick: () => viewPhoto(i) }, h("img", { src: p.src, alt: "" })),
          inputs[i],
          h("button", { type: "button", class: "icon-btn rl-del", "aria-label": `${i + 1}번째 ${mediaLabel(p)} 빼기`, onclick: () => edit({ remove: i }) }, icon.close(16))))),
        addRow) : null,
      videoField,
      musicSec,
      instagramField,
      // 생일(5개 질문 ⑤)을 아직 안 넣었으면: 넣으면 Recap 마지막에 2027 운세가 나와요
      mySaju() || !o.openSaju ? null : h("button", { type: "button", class: "rl-saju surface", onclick: () => { saveNotes(); o.openSaju(); } },
        h("span", { class: "rl-saju-ico", "aria-hidden": "true" }, "🔮"),
        h("span", { class: "grow" }, h("b", {}, "생일을 넣으면 2027 운세도 볼 수 있어요"), h("small", {}, "Recap 마지막 장에 사주로 본 내년 운세가 나와요 (선택)")),
        icon.back(16)),
      photos.length ? showRow : null,
      once, err, make,
      h("p", { class: "muted rl-privacy" }, "만들 때 사진과 동영상에서 뽑은 장면의 줄인 사본, 한 줄과 답이 팀 영상 서버로 가요. BGM이 원곡이라 영상은 방 친구들끼리만 봐 주세요."));

    let starting = false;
    async function start(perm, instagramUrl) {
      if (starting) return; // 「이대로 만들기」를 두 번 눌러도 한 번만 만들어요(하루 횟수가 두 번 줄지 않게)
      starting = true; sending = true;
      saveNotes();
      make.disabled = true; make.textContent = "사진 준비 중…"; err.hidden = true;
      try {
        const big = await getBigSet(bigId);
        if (!big || big.length !== f.count) throw new Error("영상용 사진을 찾지 못했어요. 사진을 한 번 더 골라 주세요.");
        if (!fitsBudget(big)) throw new Error("사진이 너무 커요. 사진 수를 줄여 다시 골라 주세요.");
        const fields = videoFields({ photoItem, musicItem, word: qline("word"), goal: qline("goal"), next, name: o.name, notes: inputs.map((x) => x.value), answers: qnaAnswers(), bgm, saju: mySajuLine() }).fields;
        make.textContent = "보내는 중…";
        const r = await call(`/api/video?device=${deviceId()}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...fields, photos: big, showPhotos: showBox.checked }) });
        const d = await json(r);
        if (used !== null) { if (used >= REELS_PER_DAY && tickets) tickets -= 1; used = Math.min(used + 1, REELS_PER_DAY); }
        remaking = false; sending = false; // 이제 진행 화면이에요. 늦게 온 값이 고치는 화면으로 되돌리지 않게
        keepOwner(d.id, d.ownerToken); // 다시 만든 뒤 이 영상을 안 쓰게 되면 지울 수 있게(이 기기에만)
        ls.set(JOB, { id: d.id, at: Date.now(), ...(showBox.checked ? { photos: true } : {}), ...(o.room ? { room: o.room.id } : {}), ...(instagramUrl ? { instagramUrl } : {}) }); // room: 이 방에만 올라가요
        track("reels_make");
        wait(d.id);
        // 앱을 닫아도 완성 알림이 오게 웹 푸시 등록(안 되면 앱이 열려 있을 때만 알려요)
        subscribePush(d.id, perm).then((r) => { if (r === "on") toast("완성되면 알림을 보내 드릴게요. 앱을 닫아도 괜찮아요", 3200); });
      } catch (e) {
        starting = false; sending = false;
        make.disabled = false; make.replaceChildren(...makeLabel());
        if (e.code === "team") return askCode(() => start(undefined, instagramUrl));
        err.textContent = e.message; err.hidden = false;
      }
    }
  }

  function askCode(retry) {
    const inp = h("input", { class: "input", type: "password", autocomplete: "off", placeholder: "팀 코드", "aria-label": "팀 코드" });
    body.prepend(h("form", { class: "surface rl-code", onsubmit: (e) => { e.preventDefault(); if (!inp.value.trim()) return; ls.set(CODE, inp.value.trim()); e.target.remove(); retry(); } },
      h("b", {}, "팀 코드가 필요해요"), h("small", { class: "muted" }, "내부 테스트용이라 팀 스레드의 코드를 넣어야 만들 수 있어요."), inp, h("button", { class: "btn primary", type: "submit" }, "확인")));
    inp.focus();
  }

  // ---------- ② 기다리는 동안 놀기 ----------
  // 그로롱을 누르면 폴짝 뛰며 지금 무엇을 만드는지 · 내 데이터로 한마디 하고, 떨어지는 눈송이를 눌러 모을 수 있어요(10개마다 그로롱이 고마워해요)
  function waitPlay() {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const photoItem = dataItem("photo"), musicItem = dataItem("music");
    const nPhotos = (photoItem && photoItem.meta && photoItem.meta.photos || []).length;
    const artist = ((musicItem && musicItem.meta && musicItem.meta.link && musicItem.meta.link.artists) || [])[0];
    const word = qline("word"), goal = qline("goal");
    let stage = 1, taps = 0, caught = 0, lastTap = 0;
    const LINES = {
      1: ["이야기 첫 줄을 고민하는 중이야", word ? `올해 단어 ‘${word}’로 시작해 볼까?` : "올해를 한 문장으로 쓰는 중!", goal ? `2027 목표 ‘${goal}’도 꼭 넣을게` : "마지막 장면은 내년 이야기야"],
      2: [nPhotos ? `사진 ${nPhotos}장 속 하루를 하나씩 그리는 중이야` : "장면을 하나씩 그리는 중이야", "이 장면엔 내가 직접 들어가 볼게!", "붓 씻고 다음 장면 그리러 가요"],
      3: [artist && artist.name ? `BGM은 ${artist.name} 노래로 깔아 둘게` : "음악을 깔고 영상을 굽는 중이야", "오븐에서 영상이 노릇노릇 익는 중", "거의 다 됐어, 조금만!"],
      4: ["다 됐다! 보러 가자"],
    };
    const bubble = h("p", { class: "rlp-say", "aria-live": "polite" }, "나를 눌러 봐! 눈송이도 잡아 줘");
    const pet = h("button", { type: "button", class: "rlp-pet", "data-rapid": "", "aria-label": "그로롱 누르기" }, h("img", { src: "/recap/img/grorong/grorong-3d.webp", alt: "", draggable: "false" }));
    const count = h("span", { class: "rlp-count" }, "");
    const field = h("div", { class: "rlp-field", "aria-hidden": "true" });
    const say = (t) => { bubble.textContent = t; bubble.classList.remove("pop"); void bubble.offsetWidth; bubble.classList.add("pop"); };
    pet.addEventListener("click", () => {
      const now = Date.now(), quick = now - lastTap < 700; lastTap = now; taps++;
      pet.classList.remove("hop"); void pet.offsetWidth; pet.classList.add("hop");
      if (quick && taps % 4 === 0) return say("간지러워! 그림 삐뚤어진단 말이야");
      const list = LINES[stage] || LINES[1];
      say(list[taps % list.length]);
      if (taps === 1) track("reels_wait_pet");
    });
    // 눈송이: 1.4초마다 하나씩 떨어져요. 누르면 톡 터지며 하나 모아요
    const drop = () => {
      if (!field.isConnected || document.hidden) return;
      const f = h("span", { class: "rlp-flake", "data-rapid": "", style: { left: `${6 + Math.random() * 82}%`, "--dur": `${5 + Math.random() * 3}s`, "--sz": `${18 + Math.round(Math.random() * 12)}px` } }, "❄");
      f.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (f.classList.contains("got")) return;
        f.classList.add("got"); caught++;
        count.textContent = `눈송이 ${caught}개`;
        if (caught === 1) track("reels_wait_snow");
        if (caught % 10 === 0) { say(`눈송이 ${caught}개! 고마워, 덕분에 힘이 나`); pet.classList.remove("hop"); void pet.offsetWidth; pet.classList.add("hop"); }
        setTimeout(() => f.remove(), 350);
      });
      f.addEventListener("animationend", () => f.remove());
      field.append(f);
    };
    const timer = reduce ? 0 : setInterval(() => { if (!field.isConnected) return clearInterval(timer); drop(); }, 1400);
    const el = h("div", { class: "rlp" }, field, h("div", { class: "rlp-row" }, pet, bubble), count);
    return { el, setStage: (n) => { if (n !== stage) { stage = n; say((LINES[n] || LINES[1])[0]); } } };
  }

  // ---------- ② 기다리기 ----------
  const STEPS = ["이야기 쓰기", "장면 그리기", "영상 굽기", "완성"];
  function wait(id) {
    const line = h("p", { class: "rl-stage", "aria-live": "polite" }, "준비하는 중");
    // 단계 진행 막대: 4칸(이야기 쓰기 · 장면 그리기 · 영상 굽기 · 완성). 지난 칸은 꽉, 지금 칸은 진행만큼(장면은 그린 수 비율) 채워요
    const bar = h("ol", { class: "rl-steps", "aria-label": "만드는 단계" }, STEPS.map((s) => h("li", {}, h("span", { class: "rl-seg", "aria-hidden": "true" }, h("i")), h("span", { class: "rl-seg-label" }, s))));
    const pctEl = h("b", { class: "rl-pct" }, "");
    const t0 = (ls.get(JOB) || {}).at || Date.now();
    const clock = h("small", { class: "muted" }, "");
    const play = waitPlay();
    const cur = ls.get(JOB) || {};
    const other = o.room && cur.room !== o.room.id; // 다른 방(또는 방 없이)에 올릴 Recap을 만드는 중에 이 방에서 들어왔어요
    fill(
      h("section", { class: "home-head" }, h("h1", {}, "그로롱이 영상을 만드는 중"), h("p", { class: "sub" }, "2~5분쯤 걸려요. 화면을 나갔다 와도 이어서 기다리고, 완성되면 알림으로 알려 드려요.")),
      other ? h("p", { class: "rl-room surface" }, h("small", {}, cur.room ? `지금은 「${o.roomName ? o.roomName(cur.room) : "다른 방"}」에 올릴 Recap을 만들고 있어요. 다 만든 뒤 이 방 Recap도 만들 수 있어요.` : "지금 만드는 Recap이 끝나면 이 방에도 올리거나 새로 만들 수 있어요.")) : null,
      h("div", { class: "surface rl-wait" }, play.el, h("div", { class: "rl-stage-row" }, line, pctEl), bar, clock),
      h("button", { type: "button", class: "btn ghost block", onclick: () => { ls.set(JOB, null); draw(); } }, "그만 기다리고 다시 만들기"));
    const mine = () => !gone() && (ls.get(JOB) || {}).id === id; // 다시 만들기를 눌렀으면 이 기다림은 멈춰요
    const sec = () => { const n = Math.round((Date.now() - t0) / 1000); clock.textContent = n < 60 ? `${n}초 지났어요` : `${Math.floor(n / 60)}분 ${n % 60}초 지났어요`; };
    const clockTimer = setInterval(() => (mine() ? sec() : clearInterval(clockTimer)), 1000);
    sec();
    let lastOk = Date.now(); // 마지막으로 영상 서버의 대답을 받은 때(처음엔 기다리기 시작한 때)
    let adMounted = false;
    const tick = async () => {
      if (!mine()) return;
      try {
        const st = await json(await call(`/api/video?id=${id}`));
        if (!mine()) return;
        lastOk = Date.now();
        const s = stageLine(st);
        line.textContent = s.text;
        play.setStage(s.step);
        const pct = stagePercent(st), sc = st.scenes, total = sc ? sc.done + sc.failed + sc.pending : 0;
        pctEl.textContent = pct != null ? `${pct}%` : "";
        [...bar.children].forEach((li, i) => {
          const n = i + 1, done = n < s.step || s.step === 4, on = n === s.step && s.step !== 4;
          // 지금 칸: 장면 그리기는 그린 장면 비율, 나머지는 반쯤 채우고 반짝여요(얼마나 남았는지 서버가 알려 주지 않아요)
          const part = on ? (n === 2 && total ? Math.max(8, Math.round(100 * (sc.done + sc.failed) / total)) : 50) : done ? 100 : 0;
          li.classList.toggle("done", done); li.classList.toggle("on", on);
          li.style.setProperty("--p", `${part}%`);
          if (on) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
        });
        if (st.stage === "ready") { markReady(id, { watching: !document.hidden }); return show(id, st); }
        if (st.stage === "failed") return fail(st.error || "영상 서버에서 만들지 못했어요.");
        if (!adMounted && ["writing", "drawing", "rendering"].includes(st.stage)) {
          adMounted = true;
          mountReelsWaitAd(body);
        }
        const late = waitGiveUp({ startedAt: t0, lastOk: null });
        if (late) return fail(late.text);
      } catch (e) {
        if (!mine()) return;
        if (e.status === 404 || e.status === 400) return fail(e.message);
        // 서버가 잠깐 꺼진 경우엔 계속 기다려요. 오래 닿지 않거나, 만든 지 너무 오래됐으면 그만둬요
        const late = !wasReady(id) && waitGiveUp({ startedAt: t0, lastOk });
        if (late) return fail(late.text);
        line.textContent = e.status === 0 ? "연결이 끊겼어요. 다시 연결되면 이어서 기다려요" : e.message;
      }
      timer = setTimeout(tick, POLL_MS);
    };
    tick();
  }
  function fail(msg) {
    ls.set(JOB, null);
    track("reels_fail");
    fill(h("div", { class: "surface home-empty" }, h("b", {}, "영상을 만들지 못했어요"), h("p", { class: "muted" }, msg),
      h("p", { class: "muted small" }, "오늘 만들 수 있는 횟수는 그대로예요. 다시 만들 때 하나 줄어요."),
      h("button", { class: "btn primary", onclick: () => { remaking = true; draw(); } }, "다시 만들기")));
  }

  // ---------- ③ 보기 ----------
  // 완성: 영상 한 편을 바로 틀지 않고, 인스타 스토리처럼 넘겨 보는 「나의 Recap 스토리」로 보여 줘요(영상은 그 안의 한 장)
  let videoP = null, bgmP = null, videoState = {}; // videoState: 받은 양 · 다시 받는 중 · 못 받은 이유(스토리의 영상 장에 보여 줘요)
  function show(id, st) {
    track("reels_ready");
    const doneJob = ls.get(JOB);
    const instagramUrl = normalizeInstagramLink(doneJob?.id === id ? doneJob.instagramUrl : null);
    if (instagramUrl && normalizeInstagramLink(ls.get(INSTAGRAM_DRAFT)) === instagramUrl) ls.set(INSTAGRAM_DRAFT, null);
    markSeen(id);
    // 영상은 뒤에서 조각으로 받아 두고, 스토리의 영상 장에서 써요
    // 못 받았으면 기억하지 않아요. 영상 장에 가거나 「다시 불러오기」를 누를 때 다시 받아요
    const video = () => videoP || (videoState = {}, videoP = cachedFile(id, "", (s) => { videoState = s; }).then((blob) => { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); return url; }).catch((e) => { videoP = null; videoState = { why: e.message, status: e.status }; return null; }));
    video();
    const r = st.result;
    const song = st.music && st.music.track ? `${st.music.track.title}${st.music.track.artist ? " · " + st.music.track.artist : ""}` : "";
    // 소리는 시작부터 BGM 한 줄기로 깔아요. 영상 서버가 곡을 따로 주지 않아서, 완성 영상의 소리(그 BGM)를 꺼내 틀고 영상 장은 소리 없이 보여 줘요
    const playing = st.music && st.music.track && st.music.bgm === "done" ? st.music.track : null;
    // 곡 전체(mp3)를 받을 수 있으면 그걸로 끝까지 한 곡을, 아니면 영상 소리(37초쯤)를 이어 틀어요
    if (!bgmP) bgmP = cachedFile(id, "bgm").then((blob) => (blob.size > 10000 ? URL.createObjectURL(blob) : null)).catch(() => null);
    const bgmSrc = () => bgmP.then((full) => (full ? { url: full, clip: false } : video().then((v) => (v ? { url: v, clip: true } : null))));
    const code = ls.get(CODE);
    const shareImage = () => import("./polaroid4.js").then((m) => m.polaroidBlob({ id, result: r, name: o.name, headers: code ? { "X-Team-Code": code } : {} }));
    const open = () => document.querySelector("body > .st") || openStory(myStoryPages({ name: o.name, result: r, playing, chapters: st.chapters }), { videoUrl: video, videoState: () => videoState, bgmUrl: bgmSrc, shareImage });
    // 완성 화면: 시작 화면과 같은 연출(눈 오는 밤 그로롱의 집 → 창을 확대하면 차 마시며 트리를 보는 그로롱) 뒤에 문구와 보러 가기가 떠요.
    // 누르는 순간 음악과 함께 스토리를 열어요(저절로 열지 않아요). 화면을 누르면 확대를 건너뛰어요
    const rv = (ms, cls = "") => ({ class: `lb-rv ${cls}`.trim(), style: { "--d": `${ms}ms` } });
    const done = h("section", { class: "rl-done", "aria-label": "나의 2026 Recap 완성" },
      h("button", { type: "button", class: "icon-btn rl-dn-back", "aria-label": "뒤로", onclick: () => o.onBack() }, icon.back(22)),
      h("div", { class: "rl-dn-bottom" },
        h("div", { class: "rl-dn-copy" },
          h("span", rv(0, "rl-dn-badge"), "2026 RECAP"),
          h("h1", rv(140), "나의 2026 Recap이", h("br"), "완성됐어요!"),
          h("p", rv(260), r && r.yearLine ? r.yearLine : "사진 · 음악 · 5개 답으로 만든 나만의 한 해예요.")),
        h("div", { class: "rl-dn-cta" },
          h("button", { ...rv(400, "btn lg block rl-dn-go"), type: "button", onclick: open }, icon.play(20), "지금 보러 가기"),
          // 만든 방에 자동으로 올라가요(app.js → autoShareRecap). 방을 정하지 않고 만들었으면 내 Recap이 아직 없는 방에
          h("p", rv(460, "rl-dn-note"), doneJob && doneJob.room ? `「${o.roomName ? o.roomName(doneJob.room) : "회고 방"}」에 올라가요. 다른 방 Recap은 그대로예요.` : "내 Recap이 아직 없는 회고 방에 올라가요. 방마다 따로 만들려면 방에서 「만들기」를 눌러 주세요."),
          h("p", rv(500, "rl-dn-note"), song ? `🎵 ${song}${st.music.bgm === "failed" ? " (곡을 못 받아 기본 음악)" : ""} · 소리를 켜고 봐 주세요` : "소리를 켜고 봐 주세요"),
          h("p", rv(560, "rl-dn-note small"), "BGM이 원곡이라 영상은 방 친구들끼리만 봐 주세요."),
          // 다시 만들기: 사진 · 한 줄을 고쳐 새로 만들어요(하루 횟수가 하나 줄어요)
          h("button", { ...rv(620, "rl-dn-remake"), type: "button", onclick: () => {
            track("reels_remake");
            if (instagramUrl && !ls.get(INSTAGRAM_DRAFT)) ls.set(INSTAGRAM_DRAFT, instagramUrl);
            remaking = true;
            draw();
            scrollTo(0, 0);
          } }, "다시 만들기"))));
    houseBackdrop(done, { alt: "눈 오는 밤, 따뜻한 창 안에서 차를 마시며 트리를 보는 그로롱", delay: 600 });
    fill(done);
  }
  // 화면에 붙은 뒤에 시작해요(붙기 전엔 gone() 이 참이라 기다리기가 바로 멈춰요)
  Promise.resolve().then(() => {
    const job = ls.get(JOB);
    if (!(job && job.id && Date.now() - job.at < 24 * 3600e3)) { ls.set(JOB, null); draw(); return; }
    // 완성된 Recap이 있어도 「다시 만들기」로 왔거나(fresh) 다른 방에 올리려고 만든 것이면 새로 만드는 화면부터 보여 줘요
    if (wasReady(job.id) && (o.fresh || (o.room && job.room !== o.room.id))) draw(); else wait(job.id);
  });
  return { main, done };
}
