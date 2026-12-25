import { recapFetch, recapHistory } from "./growit-host.js";
// 내 데이터: 폰에 이미 있는 내 한 해(사진첩, 음악 앱, 카톡, 캘린더, 건강 앱, AI 대화, 유튜브·인스타)를 한 번 불러와 두는 곳.
//   - 이 기기(localStorage)에만 남아요. 서버로는 보내지 않고, 내가 카드에 답으로 올릴 때만 그 방에 올라가요.
//   - 한 번 불러오면 모든 방의 같은 질문 카드에 바로 쓸 수 있어요("내 데이터에서 불러오기", 또는 자동으로 답하기).
//   - 불러온 데이터에 따라 홈의 내 방이 꾸며지고 캐릭터가 소품을 달아요(stage.js, pixel.js).
// 웹·웹앱 모두 다른 앱의 데이터를 알아서 읽을 수는 없어요. 사진·캡처를 고르거나, 카톡 내보내기·캘린더 .ics·ChatGPT·Claude 내보내기 파일을 넣어요(직접 쓰는 칸은 없어요).
import { h, icon, toast, sheet, track } from "./dom.js";
import { shrinkPhoto, readExifDate, readExif } from "./photo.js";
import { putBigSet, keepOnly, getBigSet } from "./photo-store.js";
import { MIN_PHOTOS } from "./video-input.js";
import { summarize, photoLine, photoPreview, MAX_PHOTOS } from "./photo-sum.js";
import { readKakaoFile } from "./kakao.js";
import { senders, guessMe, talkInsights, talkLine } from "./kakao-parse.js";
import { readAiExport, parsePromptAnswer, AI_TOPIC_PROMPT } from "./ai-export.js";
import { QNA_HIDDEN } from "./api.js";

const KEY = "growit-my-data-v1";
const BIG_SIDE = 1440, BIG_BYTES = 380_000; // 릴스용 큰 사진: 10장이어도 서버 요청 한도(4.5MB) 안에 들어가게
const YEAR = 2026;

// key 는 lib/rules.js CARDS 의 data 값과 같아요
export const SOURCES = [
  { key: "photo", emoji: "📷", label: "사진첩", item: "올해의 한 장", kind: "photo", placeholder: "이 사진을 고른 이유 한 줄",
    help: [`사진첩에서 올해 기억에 남는 사진을 최대 ${MAX_PHOTOS}장 골라요. 찍은 날짜·시간·장소를 이 폰 안에서 읽어 정리해 드려요.`] },
  { key: "music", emoji: "🎵", label: "음악 앱", item: "많이 들은 노래", kind: "capture", placeholder: "노래 제목 · 가수",
    help: ["멜론 마이레코드(연말결산) · 스포티파이 Wrapped · 유튜브 뮤직 리캡 · 애플 뮤직 리플레이 화면을 캡처해요.", "결산 화면이 없으면 음악 앱의 최근 재생·보관함 화면도 좋아요."] },
  { key: "kakao", emoji: "🗨️", label: "카카오톡", item: "많이 이야기한 사람", kind: "kakao", placeholder: "누구와, 주로 무슨 이야기를 했는지", mask: true,
    help: ["대화방 → 오른쪽 위 메뉴 → 설정 → 대화 내용 내보내기(텍스트만)로 받은 파일을 넣으면, 2026년에 가장 많이 이야기한 방을 폰 안에서 세어요.", "카톡 목록 맨 위 2~3개 방이면 충분해요. 대화 원문은 이 기기 밖으로 나가지 않아요."] },
  { key: "calendar", emoji: "🗓️", label: "캘린더", item: "기다렸던 날", kind: "ics", placeholder: "몇 월 며칠, 무슨 날이었는지", mask: true,
    help: ["구글 캘린더(컴퓨터) → 설정 → 가져오기/내보내기 → 내보내기로 받은 .ics 파일, 또는 아이폰·맥 캘린더에서 내보낸 .ics 파일을 넣으면 2026년 일정에서 고를 수 있어요.", "파일이 없으면 그 날이 보이는 캘린더 화면을 캡처해도 돼요."] },
  { key: "health", emoji: "👟", label: "건강·운동 앱", item: "내 몸이 한 일", kind: "capture", placeholder: "예: 하루 평균 6,800보, 러닝 42번",
    help: ["아이폰 건강 앱: 걸음 → 위에서 '년' · 삼성 헬스: 걸음 수 → '연' · 나이키 런 클럽·스트라바: 올해 합계 화면을 캡처해요."] },
  { key: "ai", emoji: "🤖", label: "AI 대화", item: "AI에게 물어본 것", kind: "ai", placeholder: "AI가 알려 준 답을 붙여 넣어요",
    help: ["ChatGPT·Claude의 '데이터 내보내기' 파일을 올리거나, 질문을 복사해 내 AI에게 물어 답을 가져와요. 대화 원문은 이 기기 밖으로 나가지 않아요."] },
  { key: "watch", emoji: "▶️", label: "유튜브·인스타", item: "빠져 있던 것", kind: "capture", placeholder: "올해 내가 빠져 있던 것", mask: true,
    help: ["유튜브 시청 기록이나 구독 탭, 인스타 내 프로필의 올해 게시물을 캡처해요.", "넷플릭스·웹툰·게임도 좋아요."] },
];
export const sourceOf = (key) => SOURCES.find((s) => s.key === key) || null;

/* ---------- 저장 ---------- */
// 저장된 다른 칸(extra, askedAuto 등)도 그대로 두고 읽어요. 하나만 고쳐 쓸 때 나머지가 지워지지 않게요
function read() { try { const v = JSON.parse(localStorage.getItem(KEY) || "{}"); return { ...v, items: v.items || {}, auto: !!v.auto, me: v.me || "" }; } catch { return { items: {}, auto: false, me: "" }; } }
function write(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); return true; }
  catch { toast("폰에 저장할 공간이 모자라요. 사진 하나를 빼고 다시 해 주세요."); return false; }
}
export const myData = () => read();
export const dataItem = (key) => read().items[key] || null;
export const filledCount = () => Object.keys(read().items).length;
export function setAuto(on) { const v = read(); v.auto = !!on; v.askedAuto = true; write(v); }

/* 자동 답하기 물어보기: 내 데이터를 하나라도 불러오면 한 번 물어봐요.
   "나중에 할래요"(또는 닫기)를 고르면 다시 묻지 않고, 언제든지 "내 설정"에서 바꿀 수 있어요. */
export function maybeAskAuto() {
  const v = read();
  if (QNA_HIDDEN || v.askedAuto || v.auto || !Object.keys(v.items).length) return; // 카드(질문)를 숨긴 동안은 묻지 않아요
  let decided = false;
  const later = () => { if (decided) return; decided = true; const w = read(); w.askedAuto = true; write(w); toast("언제든지 내 설정에서 바꿀 수 있어요"); };
  const s = sheet({ title: "내 데이터로 자동 답할까요?", sub: "불러온 데이터를 회고 방 카드에 바로 쓸 수 있어요.", onClose: later });
  s.body.append(
    h("ul", { class: "data-help" },
      h("li", {}, "방에 들어가면, 아직 답하지 않은 열린 카드 중 내 데이터가 있는 카드에 답을 올려요."),
      h("li", {}, "올린 답은 나중에 언제든 고칠 수 있어요.")),
    h("button", { class: "btn lg primary block", type: "button", onclick: () => { decided = true; setAuto(true); track("data_auto_on"); s.close(); toast("방에 들어가면 열린 카드에 내 데이터로 답을 올려요"); } }, "자동으로 답하기"),
    h("button", { class: "btn ghost block", type: "button", onclick: () => s.close() }, "나중에 할래요"));
}
export function saveItem(key, item) { const v = read(); v.items[key] = { ...item, at: Date.now() }; return write(v); }

// 릴스 화면에서 사진 빼기 · 더하기. 작은 사진 목록(localStorage)과 영상용 큰 사진 묶음(IndexedDB)을 같은 순서로 같이 바꿔요
//   remove: 뺄 사진 번호 · add: 더할 사진 파일들(최대 MAX_PHOTOS 장까지만)
//   → { ok, added, skipped, removed } | { error }
export async function editPhotos({ remove = null, add = [], source = "" } = {}) {
  const item = dataItem("photo") || {};
  const meta = item.meta || {};
  const previous = Array.isArray(meta.photos) ? meta.photos : [];
  if (!previous.length && !add.length) return { error: "불러온 사진이 없어요." };
  const big = previous.length ? await getBigSet(meta.bigId) : [];
  if (!big || big.length !== previous.length) return { error: "영상용 사진을 찾지 못했어요. 사진첩에서 한 번 더 골라 주세요." };
  const photos = [...previous], bigs = [...big];
  let rep = meta.rep || 0, removed = false;
  if (remove !== null && photos[remove]) {
    if (photos.length <= 1) return { error: "사진은 1장 이상 있어야 해요." };
    photos.splice(remove, 1); bigs.splice(remove, 1); removed = true;
    rep = remove === rep ? 0 : remove < rep ? rep - 1 : rep;
  }
  const room = MAX_PHOTOS - photos.length;
  const files = add.filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name));
  let added = 0, skipped = Math.max(0, files.length - room);
  for (const f of files.slice(0, Math.max(0, room))) {
    try {
      const x = await readExif(f);
      const src = await shrinkPhoto(f, { side: 320, bytes: 60_000 });
      const b = await shrinkPhoto(f, { side: BIG_SIDE, bytes: BIG_BYTES }).catch(() => src); // 크게 못 만들면 작은 사진으로 대신해요
      photos.push({ src, taken: x.taken, ...(source === "video" ? { source } : {}), ...(x.gps ? { gps: { lat: Math.round(x.gps.lat * 100) / 100, lng: Math.round(x.gps.lng * 100) / 100 } } : {}) });
      bigs.push(b); added++;
    } catch { skipped++; }
  }
  if (!removed && !added) return { ok: false, added, skipped, removed };
  const bigId = `ph-${Date.now()}`;
  if (!(await putBigSet(bigId, bigs))) return { error: "사진을 저장하지 못했어요. 폰 저장 공간을 확인해 주세요." };
  const photo = removed && (meta.rep || 0) === remove ? photos[0].src : item.photo || photos[0].src; // 대표 사진을 뺐으면 첫 장으로
  if (!saveItem("photo", { ...item, photo, meta: { ...meta, photos, sum: summarize(photos, YEAR), bigId, rep } })) return { error: "사진을 저장하지 못했어요." };
  keepOnly(bigId);
  return { ok: true, added, skipped, removed, bigId };
}
function dropItem(key) { const v = read(); delete v.items[key]; write(v); }

// 홈의 방·캐릭터 꾸미기에 쓰는 요약
export function gearOf() {
  const { items } = read();
  const g = Object.fromEntries(SOURCES.map((s) => [s.key, !!items[s.key]]));
  g.photoUrl = items.photo && items.photo.photo ? items.photo.photo : "";
  g.level = Object.keys(items).length;
  return g;
}
export function previewOf(item) {
  if (!item) return "";
  const t = String(item.text || "").replace(/\s+/g, " ").trim();
  if (!t && item.meta && Array.isArray(item.meta.photos) && item.meta.photos.length) return photoPreview(item.meta);
  return t ? (t.length > 26 ? t.slice(0, 26) + "…" : t) : item.photo ? "사진·캡처 1장" : "";
}

/* ---------- .ics (캘린더 내보내기) 읽기 ---------- */
export function parseIcs(text, year = YEAR) {
  const lines = String(text).replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/); // 접힌 줄 펴기
  const out = []; let ev = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") ev = {};
    else if (line === "END:VEVENT") { if (ev && ev.date && ev.title) out.push(ev); ev = null; }
    else if (ev) {
      const m = line.match(/^(DTSTART|SUMMARY)(?:;[^:]*)?:(.*)$/);
      if (!m) continue;
      if (m[1] === "SUMMARY") ev.title = m[2].replace(/\\n/g, " ").replace(/\\([,;\\])/g, "$1").trim().slice(0, 60);
      else { const d = m[2].match(/^(\d{4})(\d{2})(\d{2})/); if (d) ev.date = `${d[1]}-${d[2]}-${d[3]}`; }
    }
  }
  const seen = new Set();
  return out.filter((e) => e.date.startsWith(String(year)) && !seen.has(e.date + e.title) && seen.add(e.date + e.title)).sort((a, b) => a.date.localeCompare(b.date));
}
const dayText = (date) => { const [, m, d] = date.split("-"); return `${+m}월 ${+d}일`; };

/* ---------- 파일 올리는 곳(점선 칸) ----------
   폰에서는 눌러서 고르고, 컴퓨터 웹에서는 파일을 끌어다 놓아도 돼요. */
const canDrag = () => { try { return matchMedia("(pointer: fine)").matches; } catch { return false; } };
export function dropZone({ title, hint = "", accept = "", multiple = false, ico, onFiles }) {
  const input = h("input", { type: "file", accept, multiple: multiple ? true : null, hidden: true, onchange: (e) => { const fs = [...(e.target.files || [])]; e.target.value = ""; if (fs.length) onFiles(fs); } });
  const t = h("b", {}, title);
  const sub = h("small", {}, hint || (canDrag() ? "여기로 끌어다 놓거나 눌러서 골라요" : "눌러서 파일을 골라요"));
  const media = h("span", { class: "drop-media" });
  const inner = h("button", { type: "button", class: "drop-inner", onclick: () => input.click() },
    h("span", { class: "drop-ico", "aria-hidden": "true" }, ico || icon.download(30)), media, t, sub);
  const zone = h("div", { class: "drop-zone" }, inner, input);
  let depth = 0;
  const off = () => { depth = 0; zone.classList.remove("over"); };
  zone.addEventListener("dragenter", (e) => { e.preventDefault(); depth++; zone.classList.add("over"); });
  zone.addEventListener("dragover", (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "copy"; });
  zone.addEventListener("dragleave", () => { if (--depth <= 0) off(); });
  zone.addEventListener("drop", (e) => { e.preventDefault(); off(); const fs = [...((e.dataTransfer && e.dataTransfer.files) || [])]; if (fs.length) onFiles(multiple ? fs : fs.slice(0, 1)); });
  // 고른 뒤: 제목·설명을 바꾸고, 사진이면 칸 안에 미리 보여 줘요
  zone.show = ({ title: nt, hint: nh, img, busy } = {}) => {
    if (nt !== undefined) t.textContent = nt;
    if (nh !== undefined) sub.textContent = nh;
    media.replaceChildren(...(img ? [h("img", { src: img, alt: "" })] : []));
    zone.classList.toggle("filled", !!(img || nt));
    zone.classList.toggle("busy", !!busy);
  };
  return zone;
}

/* ---------- 불러오기 창 ----------
   직접 쓰는 칸은 없어요. 파일·사진에서 불러온 것만 넣어 두고, 불러온 내용은 아래 "불러온 내용"에서 확인해요. */
export function dataSheet(key, { onSaved, inChat } = {}) {
  const src = sourceOf(key);
  if (!src) return;
  const cur = dataItem(key);
  const st = { text: cur ? cur.text || "" : "", photo: cur ? cur.photo || "" : "", meta: cur ? cur.meta || null : null };
  // 사진은 고르자마자 저장해요(unsent). 「저장하기」 없이 창을 닫아도 부른 쪽 화면이 새 사진으로 다시 그려지게 닫을 때 알려요
  //   사진을 읽는 중에 창을 닫으면 저장이 닫기보다 늦게 끝나요. 그때는 저장이 끝난 자리에서 바로 알려요
  let unsent = false, closed = false;
  const flush = () => { if (unsent && onSaved && dataItem(key)) { unsent = false; onSaved(dataItem(key)); } };
  const markUnsent = () => { unsent = true; if (closed) flush(); };
  const s = sheet({ title: `${src.emoji} ${src.label}에서 불러오기`, sub: `"${src.item}" 카드에 바로 쓸 수 있게 이 폰에 넣어 둬요.`,
    onClose: () => { closed = true; flush(); } });

  const result = h("div", { class: "data-result", "aria-live": "polite" });
  // 링크(리캡)로 불러온 음악은 상위 10곡 중에서 다시 고를 수 있어요. 고른 곡이 위에 크게, 목록에는 체크 표시
  const songLine = (t) => (t.artist ? `${t.title} · ${t.artist}` : t.title);
  let ready = false, quiet = false; // 처음 그릴 때·곡을 바로 바꿀 때는 저장 버튼을 꺼내지 않아요
  let stored = !!cur;                 // 이미 저장돼 있으면 곡을 다시 고를 때 바로 저장해요
  const showResult = () => {
    if (ready && !quiet && saveBtn) saveBtn.hidden = false; // 새 파일·캡처로 바꿨을 때만 저장 버튼이 나와요
    const m = st.meta || {};
    const songs = m.link && Array.isArray(m.link.tracks) ? m.link.tracks.slice(0, 10) : [];
    const pick = (t) => { // 곡을 다시 고르면 바로 바꿔 둬요(따로 누를 버튼이 없어요)
      st.text = songLine(t); st.meta = { ...m, cover: t.cover || "" };
      if (stored) { saveItem(key, { text: st.text, photo: st.photo, meta: st.meta }); track("data_load"); toast("올해의 노래를 바꿨어요"); if (onSaved) onSaved(dataItem(key)); }
      quiet = true; showResult(); quiet = false;
    };
    const many = Array.isArray(m.photos) && m.photos.length > 0; // 여러 장 사진은 사진 묶음만 보여요
    if (many) { result.replaceChildren(photosCard(m, stored ? removePhoto : null)); err.hidden = true; return; }
    result.replaceChildren(...(st.text || st.photo ? [h("span", { class: "chip soft" }, m.link ? `불러온 내용 · ${m.link.title || "리캡"}` : "불러온 내용"),
      m.cover ? h("div", { class: "dr-song" }, h("span", { class: "cover-crop dr-cover" }, h("img", { src: m.cover, alt: "고른 곡의 앨범 표지", referrerpolicy: "no-referrer" })), h("p", {}, st.text)) : st.text ? h("p", {}, st.text) : h("p", { class: "muted" }, Array.isArray(m.photos) && m.photos.length ? `사진 ${m.photos.length}장` : "사진·캡처 1장"),
      m.talk ? talkCard(m.talk) : null,
      Array.isArray(m.photos) && m.photos.length ? photosCard(m) : null,
      songs.length ? h("p", { class: "dr-top-label" }, m.link.shot ? "캡처에서 읽은 곡 · 눌러서 다시 고를 수 있어요" : "리캡 상위 곡 · 눌러서 다시 고를 수 있어요") : null,
      songs.length ? h("ol", { class: "dr-top", role: "radiogroup", "aria-label": "올해의 노래 다시 고르기" }, songs.map((t) => {
        const on = st.text === songLine(t);
        return h("li", {}, h("button", { type: "button", class: "dr-pick" + (on ? " on" : ""), role: "radio", "aria-checked": on ? "true" : "false", onclick: () => pick(t) },
          t.cover ? h("span", { class: "cover-crop dr-thumb" }, h("img", { src: t.cover, alt: "", loading: "lazy", referrerpolicy: "no-referrer" })) : null,
          h("span", { class: "dr-txt" }, h("b", {}, t.title), t.artist ? h("small", {}, t.artist) : null),
          h("span", { class: "dr-radio", "aria-hidden": "true" }, on ? icon.check(12) : null)));
      })) : null].filter(Boolean) : []));
    err.hidden = true;
  };

  // 사진·캡처(사진첩, 음악·건강·유튜브 캡처, 파일이 없을 때의 대신 캡처)
  const note = h("p", { class: "year-note", role: "status", hidden: true });
  const isPhoto = src.kind === "photo";
  // 사진첩: 여러 장(최대 MAX_PHOTOS)을 한 번에 골라, 찍은 때·위치를 읽고 작게 줄여 둬요. 올해의 한 장만 크게 남겨요
  // 사진 더하기 · 빼기는 한 번에 하나만 해요. 읽는 중(몇 초)에 ✕ 를 누르면, 먼저 읽어 둔 목록으로 저장하면서 뺀 사진이 되살아났어요
  let busy = false;
  const loadPhotos = async (files) => {
    if (busy) return toast("사진 읽는 중이에요. 다 읽은 뒤에 다시 해 주세요");
    busy = true;
    try { return await readPhotos(files); } finally { busy = false; }
  };
  const readPhotos = async (files) => {
    const fs = files.filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name));
    if (!fs.length) return toast("사진을 골라 주세요");
    // 새로 고른 사진은 넣어 둔 사진 뒤에 이어 붙여요(예전엔 새로 고를 때마다 앞서 넣은 사진이 다 지워졌어요).
    //   영상용 큰 사진이 빠진 묶음(bigWarn)은 이어 붙여도 Recap 을 못 만들어서, 그때만 새로 골라요
    const had = st.meta && Array.isArray(st.meta.photos) ? st.meta.photos : [];
    const hadBig = had.length ? await getBigSet(st.meta.bigId) : null;
    const keep = !!hadBig && hadBig.length === had.length;
    const base = keep ? had : [];
    const room = MAX_PHOTOS - base.length;
    // 폰 사진첩 창은 고를 수 있는 장수를 막을 방법이 없어서(브라우저 한계), 넘게 고르면 아무것도 바꾸지 않고 다시 골라 달라고 해요.
    // 앞의 몇 장만 넣으면 어떤 사진이 들어갔는지 알기 어려워요
    if (fs.length > room) {
      track("data_photos_over");
      return toast(!room ? `사진 ${MAX_PHOTOS}장이 다 찼어요. 사진의 ✕ 로 몇 장 뺀 뒤 더해 주세요`
        : base.length ? `지금 ${room}장 더 넣을 수 있어요(최대 ${MAX_PHOTOS}장). ${fs.length}장을 골라서 넣지 않았어요`
        : `사진은 ${MAX_PHOTOS}장까지 고를 수 있어요. ${fs.length}장을 골라서 넣지 않았어요. ${MAX_PHOTOS}장 이하로 다시 골라 주세요`, 4500);
    }
    imageZone.show({ title: "사진 읽는 중…", hint: `${fs.length}장`, busy: true });
    const photos = [], kept = [], big = [];
    for (const f of fs) {
      try {
        const x = await readExif(f);
        const src = await shrinkPhoto(f, { side: 320, bytes: 60_000 });
        // 릴스(영상)용 큰 사진은 localStorage 대신 IndexedDB 에 따로 둬요. 한 장을 크게 못 만들면 그 장만 작은 사진으로 대신해요
        //   (예전엔 한 장 실패에 묶음 전체가 빠져서, 사진을 넣었는데도 Recap 을 못 만들었어요)
        big.push(await shrinkPhoto(f, { side: BIG_SIDE, bytes: BIG_BYTES }).catch(() => src));
        photos.push({ src, taken: x.taken, ...(x.gps ? { gps: { lat: Math.round(x.gps.lat * 100) / 100, lng: Math.round(x.gps.lng * 100) / 100 } } : {}) });
        kept.push(f);
      } catch { /* 못 연 사진은 건너뛰어요 */ }
    }
    if (!photos.length) { toast("사진을 열지 못했어요. 다른 사진으로 골라 주세요"); return base.length ? showZone() : imageZone.show({ title: "사진첩에서 고르기", hint: "사진을 열지 못했어요. 다른 사진으로 골라 주세요" }); }
    let bigId = `ph-${Date.now()}`;
    if (!(await putBigSet(bigId, [...(keep ? hadBig : []), ...big]))) {
      toast("영상용 사진을 이 폰에 저장하지 못했어요. 저장 공간을 확인하거나 사파리·크롬에서 열어 주세요", 4200);
      if (base.length) return showZone(); // 넣어 둔 사진은 그대로 둬요
      bigId = "";
    }
    if (kept.length < fs.length) toast(`${fs.length - kept.length}장은 열지 못해서 뺐어요`);
    const all = [...base, ...photos];
    st.files = [...base.map(() => null), ...kept]; // 대표 사진을 크게 다시 줄일 원본(이번에 고른 것만 있어요)
    st.meta = { via: "photos", photos: all, sum: summarize(all, YEAR), ...(bigId ? { bigId } : {}), rep: base.length ? st.rep || 0 : 0 };
    bigWarn.hidden = !!bigId;
    if (base.length) showZone(); else await setRep(0, true); // 이어 붙일 땐 대표 사진을 그대로 둬요
    // 고르자마자 이 폰에 저장해요. 「저장하기」를 누르기 전에 창이 닫히거나 페이지가 새로 열려도 고른 사진이 남아요
    if (saveItem(key, { text: st.text.trim(), photo: st.photo, meta: st.meta })) {
      stored = true;
      if (bigId) keepOnly(bigId);
      markUnsent();
    }
    const sm = st.meta.sum;
    note.hidden = true; // 여러 장 사진은 날짜 안내도 띄우지 않아요(사진만 보여요)
    note.className = "year-note" + (sm.otherYear ? " warn" : "");
    note.textContent = [sm.otherYear ? `${YEAR}년이 아닌 사진이 ${sm.otherYear}장 섞여 있어요.` : "", sm.noDate ? `찍은 날짜가 없는 사진 ${sm.noDate}장(캡처·메신저로 받은 사진)은 날짜 정리에서 빠져요.` : ""].filter(Boolean).join(" ");
    track("data_photos");
    showResult();
  };
  // 넣어 둔 사진에서 한 장 빼기. 영상용 큰 사진 묶음도 같은 자리를 같이 빼요(editPhotos). 사진첩 원본은 그대로예요
  async function removePhoto(i) {
    if (busy) return toast("사진 읽는 중이에요. 다 읽은 뒤에 다시 해 주세요");
    busy = true;
    const r = await editPhotos({ remove: i }).finally(() => { busy = false; });
    if (r.error) return toast(r.error);
    if (!r.ok) return;
    const it = dataItem(key);
    st.photo = it.photo; st.meta = it.meta; st.rep = it.meta.rep || 0;
    if (st.files) st.files.splice(i, 1);
    markUnsent();
    track("data_photo_del");
    toast("사진을 뺐어요. 사진첩 원본은 그대로예요");
    showZone(); showResult();
  }
  // 대표 사진(첫 번째, 카드·방 미리보기에 써요): 이번에 고른 원본이 있으면 크게 다시 줄이고, 없으면(이미 저장된 것) 작은 사진을 그대로 써요
  async function setRep(i, first) {
    const ps = st.meta && st.meta.photos;
    if (!ps || !ps[i]) return;
    st.rep = i;
    try { st.photo = st.files && st.files[i] ? await shrinkPhoto(st.files[i], { side: 640, bytes: 240_000 }) : ps[i].src; } catch { st.photo = ps[i].src; }
    st.meta = { ...st.meta, rep: i };
    showZone();
    if (!first) { if (stored && !st.files) { saveItem(key, { text: st.text, photo: st.photo, meta: st.meta }); if (onSaved) onSaved(dataItem(key)); } showResult(); }
  }
  // 사진을 넣어 둔 뒤의 사진 칸: 누르면 더 골라 뒤에 이어 붙여요
  const showZone = () => imageZone.show({ title: "사진 더 고르기", hint: `넣어 둔 사진 ${st.meta.photos.length}장 · 최대 ${MAX_PHOTOS}장까지 넣어요`, img: st.photo });
  const imageZone = dropZone({
    title: isPhoto ? `사진첩에서 고르기 (최대 ${MAX_PHOTOS}장)` : "캡처 올리기", accept: "image/*", ico: icon.photo(30), multiple: isPhoto,
    hint: isPhoto ? "찍은 날짜·시간·장소를 이 폰 안에서 정리해 드려요" : "",
    onFiles: async (files) => {
      if (isPhoto) return loadPhotos(files);
      const [f] = files;
      try {
        const taken = isPhoto ? await readExifDate(f) : null;
        st.photo = await shrinkPhoto(f, { side: 640, bytes: 240_000 });
        imageZone.show({ title: "다른 걸로 바꾸기", hint: f.name, img: st.photo });
        if (isMusic) return readShot(f);
        if (isPhoto) {
          const y = taken && taken.getFullYear();
          note.hidden = false; note.className = "year-note" + (y && y !== YEAR ? " warn" : "");
          note.textContent = !taken ? "찍은 날짜가 남아 있지 않은 사진이에요. 올해 사진이 맞다면 그대로 넣어 주세요."
            : y === YEAR ? `${YEAR}년 ${taken.getMonth() + 1}월 ${taken.getDate()}일에 찍은 사진이에요.` : `${y}년에 찍은 사진이에요. 올해 사진으로 바꿔도 돼요.`;
        }
        showResult();
      } catch (x) { toast(x.message || "사진을 열지 못했어요"); }
    },
  });
  if (st.photo) { if (isPhoto && st.meta && Array.isArray(st.meta.photos)) showZone(); else imageZone.show({ title: isPhoto ? "다른 사진으로 다시 고르기" : "다른 걸로 바꾸기", hint: "넣어 둔 사진", img: st.photo }); }
  if (st.meta && Number.isInteger(st.meta.rep)) st.rep = st.meta.rep;

  const fileBox = src.kind === "kakao" ? kakaoBox(st, showResult) : src.kind === "ics" ? icsBox(st, showResult) : src.kind === "ai" ? aiExportBox(st, showResult) : null;
  // AI 대화: 세그먼트로 "내보내기 파일 올리기" / "프롬프트로 가져오기" 중 하나만 보여요
  const card = h("div", { class: "drop-card" }, fileBox || imageZone);
  let seg = null;
  if (src.kind === "ai") {
    const pasteBox = aiPasteBox(st, showResult);
    seg = segmented([["file", "내보내기 파일 올리기"], ["prompt", "프롬프트로 가져오기"]], "file", (k) => { card.replaceChildren(k === "file" ? fileBox : pasteBox); }, "AI 데이터 가져오는 방법");
  }
  const err = h("p", { class: "form-error", role: "alert", hidden: true });
  let saveBtn = null;
  showResult();
  ready = true;

  // 음악 캡처: 서버(/api/shot)가 AI 로 곡 제목 · 가수를 읽어 와요. 리캡 링크와 같은 모양(meta.link, url 대신 shot: true)으로 넣어서
  //   아래 10곡 중 고르기 · 릴스 「영상에 깔 음악」 · 영상 BGM 이 링크 때와 똑같이 이어져요. 못 읽으면 캡처만 넣어 두는 원래 길로 남아요
  let shotSeq = 0; // 캡처를 연달아 고르면 마지막 것만 반영해요(늦게 온 앞 응답이 덮어쓰지 않게)
  async function readShot(f) {
    const my = ++shotSeq;
    const was = saveBtn.hidden;
    note.hidden = false; note.className = "year-note"; note.textContent = "🎵 캡처에서 노래 제목을 읽는 중이에요…";
    saveBtn.disabled = true;
    let data;
    try {
      const image = await shrinkPhoto(f, { side: 1600, bytes: 1_400_000 });
      data = await recapFetch("/api/shot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image }) }).then((r) => r.json());
    } catch { data = { error: "캡처를 읽지 못했어요. 인터넷 연결을 확인해 주세요." }; }
    if (my !== shotSeq) return;
    saveBtn.disabled = false;
    if (!data || data.error || !Array.isArray(data.tracks) || !data.tracks.length) {
      track("data_shot_fail");
      note.className = "year-note warn"; note.textContent = `${(data && data.error) || "캡처에서 곡을 찾지 못했어요."} 이 캡처를 그대로 넣어 둘 수도 있어요.`;
      saveBtn.hidden = was; showResult(); return;
    }
    const tracks = data.tracks.slice(0, 10).map((t) => ({ title: String(t.title || "").slice(0, 80), artist: String(t.artist || "").slice(0, 40), cover: "" }));
    st.text = songLine(tracks[0]);
    st.meta = { via: "shot", link: { url: "", shot: true, title: String(data.title || "캡처에서 읽은 노래").slice(0, 80), total: tracks.length, tracks,
      artists: (data.artists || []).slice(0, 5).map((a) => ({ name: String(a.name || "").slice(0, 40), n: Number(a.n) || 0 })) } };
    if (!saveItem(key, { text: st.text, photo: st.photo, meta: st.meta })) return;
    stored = true; track("data_shot"); toast(`캡처에서 ${tracks.length}곡을 읽었어요`); if (onSaved) onSaved(dataItem(key));
    note.textContent = "잘못 읽은 곡이 있으면 다른 캡처로 다시 넣어 주세요.";
    saveBtn.hidden = true;
    const drop = s.body.querySelector(".data-drop"); if (drop) drop.hidden = false;
    quiet = true; showResult(); quiet = false;
  }

  // 음악: 유튜브 뮤직 리캡 링크 칸. 서버(/api/link)가 재생목록을 읽어 오면 1위 곡으로 바로 넣어 두고, 아래 10곡 중 다시 고를 수 있어요
  const isMusic = key === "music";
  const safeCover = (u) => (/^https:\/\/i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg$/.test(String(u || "")) ? u : "");
  let linkBox = null;
  if (isMusic) {
    const linkIn = h("input", { class: "input", type: "url", inputmode: "url", placeholder: "유튜브 뮤직 리캡 링크 붙여 넣기", "aria-label": "유튜브 뮤직 리캡 링크", autocomplete: "off" });
    const go = h("button", { class: "btn primary", type: "submit" }, "불러오기");
    const linkErr = h("p", { class: "field-desc link-err", role: "alert", hidden: true });
    const readLink = async (e) => {
      e.preventDefault();
      const url = linkIn.value.trim();
      if (!/^https?:\/\//.test(url)) { linkErr.textContent = "리캡 재생목록 링크(https://…)를 붙여 넣어 주세요."; linkErr.hidden = false; return; }
      go.disabled = true; go.textContent = "읽는 중…"; linkErr.hidden = true;
      const data = await recapFetch("/api/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) }).then((r) => r.json()).catch(() => ({ error: "링크를 읽지 못했어요. 인터넷 연결을 확인해 주세요." }));
      go.disabled = false; go.textContent = "불러오기";
      if (!data || data.error || !Array.isArray(data.tracks) || !data.tracks.length) { track("data_link_fail"); linkErr.textContent = (data && data.error) || "링크를 읽지 못했어요."; linkErr.hidden = false; return; }
      const tracks = data.tracks.slice(0, 10).map((t) => ({ title: String(t.title || "").slice(0, 80), artist: String(t.artist || "").slice(0, 40), cover: safeCover(t.cover) }));
      st.text = songLine(tracks[0]); st.photo = "";
      st.meta = { via: "link", cover: tracks[0].cover, link: { url: url.slice(0, 500), title: String(data.title || "").slice(0, 80), total: data.total, tracks, artists: (data.artists || []).slice(0, 5).map((a) => ({ name: String(a.name || "").slice(0, 40), n: a.n | 0, rep: a.rep && a.rep.title ? { title: String(a.rep.title).slice(0, 80), artist: String(a.rep.artist || "").slice(0, 40), cover: safeCover(a.rep.cover) } : null })) } };
      if (!saveItem(key, { text: st.text, photo: "", meta: st.meta })) return;
      stored = true; track("data_link"); toast(`"${st.meta.link.title || "리캡"}"을 불러왔어요`); if (onSaved) onSaved(dataItem(key));
      loadArea.hidden = true; saveBtn.hidden = true; // 불러왔으니 넣는 칸은 접고, 10곡 중 고르기만 남겨요
      const drop = s.body.querySelector(".data-drop"); if (drop) drop.hidden = false;
      quiet = true; showResult(); quiet = false;
    };
    linkBox = h("form", { class: "link-box", onsubmit: readLink },
      h("label", { class: "field-label" }, "🔗 유튜브 뮤직 리캡 링크로 불러오기"),
      h("div", { class: "link-row" }, linkIn, go),
      h("p", { class: "field-desc" }, "유튜브 뮤직 → 2026 Recap 재생목록 → 공유 → 링크 복사"),
      linkErr);
  }
  // 사진 저장: 저장한 뒤 영상용 큰 사진 묶음을 다시 꺼내 장수까지 맞는지 확인해요. 모자라면 닫지 않고 다시 고르라고 해요
  async function savePhotos() {
    const ps = (st.meta && st.meta.photos) || [];
    saveBtn.disabled = true;
    try {
      if (!saveItem(key, { text: st.text.trim(), photo: st.photo, meta: st.meta })) return;
      const big = await getBigSet(st.meta && st.meta.bigId);
      const ok = !!big && big.length === ps.length;
      if (!ok) { // 창을 닫지 않아요(대화 화면에는 다시 골라 저장했을 때 한 번만 알려요)
        bigWarn.hidden = false; bigWarn.scrollIntoView({ block: "center", behavior: "smooth" });
        track("data_photos_nobig");
        return toast("사진은 저장했지만 영상용 사진이 없어요. 「다른 사진으로 다시 고르기」로 한 번 더 골라 주세요", 4200);
      }
      keepOnly(st.meta.bigId);
      track("data_load");
      unsent = false; s.close();
      if (onSaved) onSaved(dataItem(key));
      toast(ps.length >= MIN_PHOTOS ? `사진 ${ps.length}장을 저장했어요. 영상용 사진도 다 들어 있어요` : `사진 ${ps.length}장을 저장했어요. Recap 영상에는 ${MIN_PHOTOS}장 이상 필요해요`, 3200);
      setTimeout(maybeAskAuto, 450);
    } finally { saveBtn.disabled = false; }
  }
  // 넣어 둔 사진에 영상용 큰 사진이 없으면(예전 버전에서 빠졌거나 브라우저가 지웠어요) Recap 을 못 만들어요. 사진은 보여도 다시 골라 달라고 해요
  const bigWarn = h("p", { class: "year-note warn data-big-warn", role: "alert", hidden: true },
    "⚠️ 이 사진들은 영상용 사진이 저장되지 않아서 Recap을 만들 수 없어요. 아래 「다른 사진으로 다시 고르기」를 눌러 같은 사진을 한 번 더 골라 주세요.");
  if (isPhoto && cur && cur.meta && Array.isArray(cur.meta.photos) && cur.meta.photos.length) {
    getBigSet(cur.meta.bigId).then((b) => { if (!b || b.length !== cur.meta.photos.length) { bigWarn.hidden = false; track("data_photos_nobig"); } });
  }
  const loadArea = h("div", { class: "data-load" }, ...[
    h("ul", { class: "data-help" }, src.help.map((x) => h("li", {}, x))),
    bigWarn,
    seg,
    card,
    fileBox ? null : note,
    // 파일로 불러오는 칸(카톡·캘린더)은 파일이 없을 때 캡처로 대신 넣을 수 있어요
    fileBox && src.kind !== "ai" ? h("details", { class: "help-box" }, h("summary", {}, "파일이 없으면: 캡처로 대신 넣기"), imageZone) : null,
    src.mask ? h("p", { class: "mask-note" }, icon.lock(14), "캡처에 다른 사람 이름이나 얼굴이 보이면 사진 편집의 펜으로 가리고 넣어도 돼요.") : null,
    linkBox].filter(Boolean));
  // 이미 넣어 둔 데이터가 있으면 불러오는 칸은 숨겨요. 다른 방법으로 바꾸려면 "이 데이터 빼기"로 비운 뒤 새로 불러와요
  const folded = !!(cur && cur.text && !cur.photo); // 사진·캡처로 넣은 건 그 칸에 사진이 보이니 그대로 둬요
  loadArea.hidden = folded;

  // 파일 올리기는 번거롭고 방법도 여러 가지라, 그로롱 AI와 대화하며 이 데이터부터 불러올 수 있게 해요(/?ai=1&pick=키)
  // 그로롱 AI 대화 안에서 연 창이면 이미 대화 중이라 이 버튼은 빼요
  const aiBtn = cur || inChat ? null : h("button", { type: "button", class: "ai-pick-btn", onclick: () => {
    track("ai_chat_from_sheet");
    recapHistory.pushState(null, "", `/?ai=1&pick=${encodeURIComponent(key)}`);
    dispatchEvent(new PopStateEvent("popstate")); // app.js 의 길 찾기가 창을 닫고 대화 화면을 열어요
  } },
    h("span", { class: "ai-pick-ico", "aria-hidden": "true" }, "💬"),
    h("span", { class: "grow" }, h("b", {}, "그로롱 AI와 대화하며 불러오기"), h("small", {}, "묻는 말에 답하면 가장 쉬운 방법을 골라 안내해 줘요")),
    h("span", { class: "chip primary" }, "추천"));

  s.body.append(...[
    aiBtn,
    aiBtn ? h("p", { class: "ai-pick-or" }, "또는 직접 넣기") : null,
    loadArea,
    result,
    err,
    // 사진첩은 「저장하기」가 늘 보여요(넣어 둔 사진만 보이고 버튼이 없으면 저장됐는지 알 수 없었어요). 누르면 영상용 사진까지 확인하고 저장해요
    saveBtn = h("button", { class: "btn lg primary block", type: "button", hidden: isPhoto ? false : !!cur || isMusic, onclick: async () => {
      if (!st.text.trim() && !st.photo) { err.textContent = fileBox ? "파일을 넣고 하나를 골라 주세요." : "사진이나 캡처를 올려 주세요."; err.hidden = false; return; }
      if (isPhoto) return savePhotos();
      if (!saveItem(key, { text: st.text.trim(), photo: st.photo, meta: st.meta })) return;
      if (st.meta && st.meta.bigId) keepOnly(st.meta.bigId);
      track("data_load");
      s.close(); toast(`${src.label} 데이터를 넣어 뒀어요`); if (onSaved) onSaved(dataItem(key));
      setTimeout(maybeAskAuto, 450);
    } }, isPhoto ? "저장하기" : cur ? "이걸로 바꾸기" : isMusic ? "캡처로 넣어 두기" : "넣어 두기"),
    (cur || isMusic) ? h("button", { class: "btn ghost block data-drop", type: "button", hidden: !cur, onclick: () => { dropItem(key); s.close(); toast("뺐어요. 새로 불러와 주세요"); if (onSaved) onSaved(null); setTimeout(() => dataSheet(key, { onSaved, inChat }), 260); } }, "이 데이터 빼기") : null,
    h("p", { class: "muted data-privacy" }, isPhoto ? "사진과 위치는 이 폰에만 있어요. 위치는 폰 안에서 지역 이름으로만 바꿔요. 카드에 답으로 올릴 때만 그 방 사람들이 봐요." : isMusic ? "캡처는 곡 목록을 읽으려고 서버를 거쳐 AI(Anthropic)에 보내요. 캡처는 저장하지 않고, 읽은 곡 목록은 이 폰에만 있어요." : "넣어 둔 데이터는 이 폰에만 있어요. 카드에 답으로 올릴 때만 그 방 사람들이 봐요.")].filter(Boolean)); // append 는 null 을 글자로 넣어요
}

// 불러온 사진들: 작은 사진 목록 + 언제 · 몇 시쯤 · 어디서 (한 장만 고르지 않고, 고른 사진 전체가 내 데이터예요)
function photosCard(m, onRemove = null) {
  // 불러온 사진은 사진만 보여 줘요. 언제·몇 시쯤·어디서 정리는 화면에 띄우지 않고(meta.sum 으로만 남겨) 릴스에 써요
  return h("div", { class: "tk ph-sum" },
    h("ol", { class: "ph-grid", "aria-label": `불러온 사진 ${m.photos.length}장` }, m.photos.map((p, i) => {
      const line = photoLine(p);
      return h("li", { class: "ph-pick ph-thumb", title: line }, h("img", { src: p.src, alt: `${i + 1}번째 사진${line ? `, ${line}` : ""}` }),
        onRemove && m.photos.length > 1 ? h("button", { type: "button", class: "ph-x", "aria-label": `${i + 1}번째 사진 빼기`, onclick: () => onRemove(i) }, icon.close(12)) : null);
    })));
}

// 카톡 방 하나를 들여다본 결과: 누구와 · 어떤 테마 · 자주 나온 말 · 분위기
function talkCard(t) {
  const row = (k, ...v) => h("div", { class: "tk-row" }, h("span", { class: "tk-k" }, k), h("div", { class: "tk-v" }, ...v));
  const people = (t.people || []).slice(0, 3);
  return h("div", { class: "tk" },
    people.length ? row("누구와", people.map((p) => h("span", { class: "chip" }, `${p.name} ${p.count.toLocaleString()}`))) : null,
    (t.themes || []).length ? row("어떤 테마로", ...t.themes.map((x) => h("span", { class: "tk-theme" + (x.sensitive ? " private" : "") },
      h("span", {}, `${x.emoji} ${x.label}`), h("span", { class: "tk-bar" }, h("i", { style: { width: `${Math.max(8, x.share)}%` } })), h("small", {}, `${x.share}%`)))) : null,
    (t.topics || []).length ? row("자주 나온 말", (t.topics || []).map((x) => h("span", { class: "chip soft" }, x.word))) : null,
    row("분위기", h("span", { class: "tk-mood" }, [t.peakMonth ? `${t.peakMonth}월에 가장 많이 이야기했어요` : "", t.laugh >= 30 ? `웃음(ㅋㅋ) 가득 ${t.laugh}%` : t.laugh >= 10 ? `가끔 웃음 ${t.laugh}%` : ""].filter(Boolean).join(" · ") || "차분한 방")),
    (t.themes || []).some((x) => x.sensitive) ? h("p", { class: "field-desc" }, "🔒 연애·고민 같은 테마는 나만 봐요. 카드 한 줄에는 넣지 않았어요.") : null,
    h("p", { class: "field-desc" }, "낱말을 세서 찾은 대략적인 결과예요. 대화 원문은 이 기기 밖으로 나가지 않아요."));
}

// 카톡 내보내기 파일 여러 개 → 2026년에 가장 많이 이야기한 방
function kakaoBox(st, done) {
  const list = h("div", { class: "rooms" });
  const status = h("p", { class: "muted", role: "status" });
  const zone = dropZone({ title: "카톡 내보내기 파일 올리기", accept: ".txt,.csv,.zip,text/plain,text/csv,application/zip", multiple: true, ico: icon.chat(30), onFiles: async (files) => {
    zone.show({ title: `파일 ${files.length}개 세는 중…`, hint: "폰 안에서 세고 있어요", busy: true }); list.replaceChildren(); status.textContent = "";
    const rooms = [];
    for (const f of files) {
      try { const r = await readKakaoFile(f); const people = senders(r, YEAR); const count = people.reduce((n, p) => n + p.count, 0); if (count) rooms.push({ title: r.title, people, count, parsed: r }); }
      catch (x) { toast(x.message); }
    }
    zone.show({ title: "다른 파일로 다시 세기", hint: files.map((f) => f.name).join(", ") });
    if (!rooms.length) { status.textContent = `${YEAR}년 대화를 찾지 못했어요. 올해 대화가 있는 방을 내보내 주세요.`; return; }
    const me = guessMe(rooms, read().me).name;
    if (me) { const v = read(); v.me = me; write(v); }
    rooms.sort((a, b) => b.count - a.count);
    const label = (r) => r.title || r.people.filter((p) => p.name !== me).slice(0, 2).map((p) => p.name).join(" · ") || "대화방";
    for (const r of rooms) { r.ins = talkInsights(r.parsed, YEAR, me || ""); delete r.parsed; } // 누구와·테마·주제·분위기(기기 안에서만 세요)
    status.textContent = `${rooms.length}개 방을 셌어요. 방을 고르면 누구와 어떤 이야기를 했는지 보여 드려요.`;
    const max = rooms[0].count;
    const pick = (r, btn) => {
      st.text = talkLine(label(r), r.ins);
      const sum = (x) => ({ name: label(x), count: x.count, themes: x.ins.themes, topics: x.ins.topics.slice(0, 4), peakMonth: x.ins.peakMonth, laugh: x.ins.laugh, people: x.ins.people.slice(0, 3) });
      st.meta = { talk: sum(r), rooms: rooms.slice(0, 5).map(sum) };
      list.querySelectorAll(".room-pick").forEach((b) => b.classList.toggle("on", b === btn)); done();
    };
    list.replaceChildren(...rooms.slice(0, 8).map((r) => h("button", { type: "button", class: "room-pick", onclick: (ev) => pick(r, ev.currentTarget) },
      h("b", {}, label(r)), h("span", { class: "room-bar" }, h("i", { style: { width: `${Math.round((r.count / max) * 100)}%` } })), h("span", { class: "muted" }, `${r.count.toLocaleString()}개`),
      r.ins.themes.length ? h("small", { class: "room-themes" }, r.ins.themes.slice(0, 3).map((t) => `${t.emoji} ${t.label}`).join("  ")) : null)));
    pick(rooms[0], list.querySelector(".room-pick"));
  } });
  return h("div", { class: "importer" }, zone, status, list);
}

// 주제 고르기: 파일·프롬프트 둘 다 같은 모양(aiTopics/parsePromptAnswer 결과)으로 보여 줘요.
//   카드에 보일 주제는 3개까지 고르고, 찾은 주제·월별·처음 물어본 분야·한 문장 소개는 모두 내 데이터에 남겨요.
function topicPicker(st, done) {
  const status = h("p", { class: "muted", role: "status" });
  const summary = h("p", { class: "ai-summary", hidden: true });
  const months = h("div", { class: "ai-months", hidden: true });
  const chips = h("div", { class: "topic-chips" });
  const firsts = h("p", { class: "ai-firsts", hidden: true });
  const samples = h("ul", { class: "topic-samples" });
  let res = null, on = [];
  function apply() {
    chips.querySelectorAll(".topic-chip").forEach((b) => { const sel = on.includes(b.dataset.w); b.classList.toggle("on", sel); b.setAttribute("aria-pressed", String(sel)); });
    const picked = res.topics.filter((t) => on.includes(t.word));
    const tail = res.total ? ` (${YEAR}년 ${res.app} 대화 ${res.total.toLocaleString()}개)` : "";
    st.text = picked.length ? `${picked.map((t) => t.word).join(" · ")}${tail}${res.summary ? `\n${res.summary}` : ""}` : "";
    st.meta = { via: res.total ? "export" : "prompt", app: res.app, total: res.total, asks: res.asks, picked: picked.map((t) => t.word),
      topics: res.topics.map((t) => ({ word: t.word, n: t.n, examples: t.titles.slice(0, 3) })), months: res.months, firsts: res.firsts || [], summary: res.summary || "" };
    samples.replaceChildren(...picked.flatMap((t) => t.titles.slice(0, 2).map((x) => h("li", {}, h("b", {}, t.word), " · ", x))));
    done();
  }
  const el = h("div", { class: "topic-picker" }, status, summary, months, chips, firsts, samples);
  el.clear = (msg = "") => { res = null; status.textContent = msg; summary.hidden = true; months.hidden = true; firsts.hidden = true; chips.replaceChildren(); samples.replaceChildren(); };
  el.show = (r, msg) => {
    res = r; status.textContent = msg;
    summary.hidden = !r.summary; summary.textContent = r.summary ? `“${r.summary}”` : "";
    const max = Math.max(...r.months, 0);
    months.hidden = !max;
    if (max) months.replaceChildren(...r.months.map((n, i) => h("span", { class: "ai-month", title: `${i + 1}월` }, h("i", { style: { height: `${Math.max(4, Math.round((n / max) * 100))}%` } }), h("small", {}, i % 3 === 0 ? `${i + 1}월` : ""))));
    firsts.hidden = !(r.firsts && r.firsts.length); firsts.textContent = r.firsts && r.firsts.length ? `올해 처음 물어본 것 · ${r.firsts.join(", ")}` : "";
    chips.replaceChildren(...r.topics.map((t) => h("button", { type: "button", class: "topic-chip", "data-w": t.word, "aria-pressed": "false", onclick: () => {
      on = on.includes(t.word) ? on.filter((w) => w !== t.word) : on.length >= 3 ? [...on.slice(1), t.word] : [...on, t.word]; apply();
    } }, t.word, t.n ? h("small", {}, `${t.n}`) : null)));
    on = r.topics.slice(0, 3).map((t) => t.word); apply();
  };
  return el;
}

// ChatGPT·Claude 내보내기 파일 → 2026년에 가장 많이 물어본 주제
function aiExportBox(st, done) {
  const picker = topicPicker(st, done);
  const zone = dropZone({ title: "ChatGPT·Claude 내보내기 파일 올리기", accept: ".zip,.json,application/zip,application/json", ico: icon.download(30), onFiles: async ([f]) => {
    zone.show({ title: "대화를 세는 중…", hint: "폰 안에서 세고 있어요. 파일이 크면 조금 걸려요.", busy: true });
    picker.clear();
    let res;
    try { res = await readAiExport(f, YEAR); }
    catch (x) { zone.show({ title: "다른 파일 올리기", hint: f.name }); picker.clear(x.message || "파일을 읽지 못했어요."); return; }
    zone.show({ title: `${res.app} 대화를 읽었어요`, hint: `${f.name} · 다른 파일로 바꾸려면 눌러요` });
    if (!res.total) return picker.clear(`${res.app} 대화는 읽었는데 ${YEAR}년 대화가 없어요.`);
    if (!res.topics.length) return picker.clear(`${YEAR}년 ${res.app} 대화 ${res.total}개를 찾았지만, 주제를 뽑기엔 제목이 너무 짧아요.`);
    picker.show(res, `${YEAR}년 대화 ${res.total.toLocaleString()}개 · 질문 ${res.asks.toLocaleString()}번을 셌어요. 카드에 보여 줄 주제를 3개까지 골라 주세요.`);
    track("data_ai_export");
  } });
  return h("div", { class: "importer" }, zone,
    h("details", { class: "help-box" }, h("summary", {}, "내보내기 파일은 어디서 받나요?"),
      h("ul", {},
        h("li", {}, h("b", {}, "ChatGPT"), " 설정 → 데이터 제어 → 데이터 내보내기 → 메일로 온 링크에서 zip을 내려받아요."),
        h("li", {}, h("b", {}, "Claude"), " 설정 → 개인정보 → 데이터 내보내기 → 메일로 온 링크에서 zip을 내려받아요."),
        h("li", {}, "폰에서는 '파일' 앱(다운로드 폴더)에 저장된 zip을 그대로 고르면 돼요. 메일이 오기까지 몇 분 걸릴 수 있어요.")),
      h("p", { class: "muted" }, "zip 안의 conversations.json 만 폰 안에서 읽어요. 대화 원문은 남기지 않고, 찾은 주제와 숫자만 넣어 둬요.")),
    picker);
}

// 세그먼트 컨트롤: 한 번에 하나만 골라요
function segmented(items, cur, onChange, label) {
  const el = h("div", { class: "seg", role: "tablist", "aria-label": label });
  const draw = () => el.replaceChildren(...items.map(([k, t]) => h("button", { type: "button", role: "tab", "aria-selected": String(k === cur), class: k === cur ? "on" : "",
    onclick: () => { if (k === cur) return; cur = k; draw(); onChange(k); } }, t)));
  draw();
  return el;
}

// 프롬프트로 가져오기: 질문을 복사해 내 AI에 묻고, AI가 정리해 준 데이터(주제·횟수·예시·월별·처음 물어본 것·한 문장)를 붙여 넣어요
const AI_PROMPT = AI_TOPIC_PROMPT(YEAR);
function aiPasteBox(st, done) {
  const picker = topicPicker(st, done);
  let timer = 0;
  const take = (raw) => {
    if (!String(raw || "").trim()) { picker.clear(); st.text = ""; done(); return false; }
    try {
      const r = parsePromptAnswer(raw, YEAR);
      picker.show(r, `내 AI가 주제 ${r.topics.length}개를 찾아 줬어요. 카드에 보여 줄 주제를 3개까지 골라 주세요.`);
      track("data_ai_prompt"); return true;
    } catch (x) { picker.clear(x.message); st.text = ""; done(); return false; }
  };
  const area = h("textarea", { class: "textarea short paste-area", placeholder: "AI 답을 통째로 붙여 넣어요", "aria-label": "AI 답 붙여 넣기",
    oninput: (e) => { clearTimeout(timer); timer = setTimeout(() => take(e.target.value), 250); } });
  return h("div", { class: "importer ai-paste" },
    h("ol", { class: "ai-steps" },
      h("li", {}, h("b", {}, "질문 복사"), h("span", {}, "아래 질문을 복사해요.")),
      h("li", {}, h("b", {}, "내 AI에 보내기"), h("span", {}, "평소 쓰는 ChatGPT·Claude에 붙여 넣어요. 그동안 나눈 대화를 기억하는 AI일수록 많이 찾아 줘요.")),
      h("li", {}, h("b", {}, "답 통째로 붙여 넣기"), h("span", {}, "AI 답 전체를 복사해서 아래에 붙여 넣어요. 주제·횟수·예시·월별 기록을 모두 꺼내요."))),
    h("details", { class: "prompt-box" }, h("summary", {}, "보낼 질문 보기"), h("pre", { class: "prompt" }, AI_PROMPT)),
    h("div", { class: "cta-row" },
      h("button", { type: "button", class: "btn secondary", onclick: async () => { try { await navigator.clipboard.writeText(AI_PROMPT); toast("질문을 복사했어요. AI 앱에 붙여 넣어 주세요."); track("ai_copy"); } catch { toast("복사가 막혔어요. '보낼 질문 보기'를 열어 길게 눌러 복사해 주세요."); } } }, icon.copy(16), "질문 복사"),
      h("button", { type: "button", class: "btn primary", onclick: async () => {
        try { const t = await navigator.clipboard.readText(); area.value = t; if (!take(t)) return; toast("AI 답을 읽었어요"); }
        catch { toast("붙여 넣기가 막혔어요. 아래 칸을 길게 눌러 붙여 넣어 주세요."); area.focus(); }
      } }, icon.paste(16), "AI 답 붙여 넣기")),
    area,
    picker,
    h("p", { class: "muted" }, "내 AI와의 대화는 이 앱으로 오지 않아요. 붙여 넣은 답에서 찾은 데이터만 이 폰에 넣어 둬요."));
}

// 캘린더 .ics 파일 → 2026년 일정에서 고르기
function icsBox(st, done) {
  const list = h("div", { class: "ics-list" });
  const status = h("p", { class: "muted", role: "status" });
  let events = [];
  const search = h("input", { class: "input", type: "search", placeholder: "일정 찾기 (예: 여행, 공연)", hidden: true, oninput: () => draw() });
  function draw() {
    const q = search.value.trim();
    const shown = (q ? events.filter((e) => e.title.includes(q)) : events).slice(0, 60);
    list.replaceChildren(...shown.map((e) => h("button", { type: "button", class: "ics-item", onclick: (ev) => {
      st.text = `${dayText(e.date)} · ${e.title}`; st.meta = { date: e.date };
      list.querySelectorAll(".ics-item").forEach((b) => b.classList.toggle("on", b === ev.currentTarget)); done();
    } }, h("span", { class: "ics-date" }, dayText(e.date)), h("span", {}, e.title))));
  }
  const zone = dropZone({ title: "캘린더 .ics 파일 올리기", accept: ".ics,text/calendar", ico: icon.download(30), onFiles: async ([f]) => {
    if (f.size > 20 * 1024 * 1024) return toast("파일이 너무 커요 (20MB까지).");
    events = parseIcs(await f.text());
    zone.show({ title: "다른 파일로 바꾸기", hint: f.name });
    status.textContent = events.length ? `${YEAR}년 일정 ${events.length}개를 찾았어요. 가장 기다렸던 날을 골라 주세요.` : `${YEAR}년 일정을 찾지 못했어요.`;
    search.hidden = events.length < 12; draw();
  } });
  return h("div", { class: "importer" }, zone, status, search, list);
}

/* ---------- AI로 내 데이터 파일 뽑기 ----------
   사용자가 평소 쓰는 AI(ChatGPT·Claude 등)에게 아래 질문과 함께 카톡 내보내기·캘린더 .ics·앱 캡처 같은 파일을 올리면,
   AI가 그 대화와 파일을 읽고 growit-2026.json 파일(또는 json 코드 블록)을 만들어 줘요.
   그 파일을 여기에 넣으면 내 데이터 여러 칸이 한 번에 채워져요. 파일과 대화 원문은 우리 서버로 오지 않아요. */
export const AI_FILE_PROMPT = `너는 내 2026년을 정리하는 데이터 도우미야. 쓸 수 있는 데이터를 최대한 많이, 끝까지 뒤져서 growit-2026.json 파일 하나를 만들어 줘. 많을수록 좋아.

[1단계] 데이터 모으기 — 할 수 있는 건 전부 해 줘
- 너의 메모리·맞춤 설정에 저장된 나에 대한 정보
- 이전 대화 검색(과거 채팅 참고) 기능이 있으면 2026년 1월부터 12월까지 달마다 나눈 대화를 최대한 많이 찾아 읽기
- 대화 속 단서도 모두 근거야: 내가 말한 여행·운동·약속·공연·노래·영상·사람·사진 이야기, 일정 상의, 계획 세운 것, 고민 상담
- 지금 이 대화에 올린 파일 전부: 카톡 대화 내보내기(txt·zip), 캘린더 .ics, 음악 앱 연말결산, 건강·운동 앱, 유튜브·인스타·넷플릭스 기록, 배달·쇼핑·카드 내역, 사진(찍은 날짜·장소)과 각종 캡처
- 파일 속 날짜·횟수·시간·메시지 수는 직접 세어서 숫자로

[2단계] 모든 항목을 채우려고 해 봐
- 파일이 없어도 항목을 빼지 마. 대화·메모리에서 찾은 단서로 채우고 confidence 를 "mid"(대화로 짐작) 또는 "low"(추측)로 표시해
- 사진 항목: 사진 파일이 없으면 대화에서 말한 장면(어디서, 누구와, 무엇을)으로 "올해 사진으로 남겼을 법한 장면"을 채워
- 카톡 항목: 대화 파일이 없으면 대화에 자주 나온 사람·모임을 관계로 적어
- 운동·건강 항목: 기록이 없으면 대화에서 말한 운동·습관·계획을 적어
- 어디에도 단서가 전혀 없을 때만 그 항목을 빼고, missing 에 무엇을 올리면 채울 수 있는지 적어

[3단계] 자세히, 길이 제한 없이
- text: 카드에 보일 대표 답. 한두 문장으로 구체적으로(언제·어디서·누구와·몇 번)
- detail: 길이 제한 없이 자세히. 왜 기억에 남는지, 앞뒤 이야기, 관련된 숫자까지
- candidates: 다른 후보 최대 5개, 각각 text·detail·evidence
- stats: 숫자로 말할 수 있는 건 전부
- evidence: 어떤 파일·대화(몇 월 무슨 대화)·메모리에서 찾았는지

규칙
- 지어내지는 마. 대화나 파일에 단서가 있는 것만, 단서가 약하면 confidence 로 표시해.
- 전화번호·주소·계좌·카드번호·주민번호·비밀번호는 넣지 마. 다른 사람은 이름 대신 별명이나 관계(예: 대학 친구)로 써도 돼.
- 파일을 만들 수 없으면 \`\`\`json 코드 블록 하나로만 답해. 길어져도 중간에 자르지 말고 끝까지 써.

{
  "growit": 3,
  "year": 2026,
  "sources": [ { "type": "memory | chat_history | kakao | calendar | music | health | video | shopping | photo | other", "name": "무엇을 봤는지", "period": "기간", "count": "대화·파일·사진 수" } ],
  "items": {
    "photo":    { "text": "올해 나를 가장 잘 보여 주는 장면", "detail": "", "candidates": [ { "text": "", "detail": "", "evidence": "" } ], "stats": [ { "label": "", "value": "" } ], "evidence": "", "confidence": "high | mid | low" },
    "music":    { "text": "가장 많이 들은 노래 · 가수", "detail": "", "candidates": [], "stats": [], "evidence": "", "confidence": "" },
    "kakao":    { "text": "가장 많이 이야기한 사람(또는 모임) · 얼마나", "detail": "", "candidates": [], "stats": [], "evidence": "", "confidence": "" },
    "calendar": { "text": "가장 기다렸던 날 · 몇 월 며칠 무슨 일", "detail": "", "candidates": [], "stats": [], "evidence": "", "confidence": "" },
    "health":   { "text": "올해 내 몸이 한 일 (운동·걸음·습관)", "detail": "", "candidates": [], "stats": [], "evidence": "", "confidence": "" },
    "ai":       { "text": "올해 AI에게 가장 많이 물어본 주제", "detail": "", "candidates": [], "stats": [], "evidence": "", "confidence": "" },
    "watch":    { "text": "올해 가장 빠져 있던 것 (채널, 콘텐츠, 취미)", "detail": "", "candidates": [], "stats": [], "evidence": "", "confidence": "" }
  },
  "spares": {
    "first":   { "text": "올해 처음 해 본 일", "detail": "", "evidence": "" },
    "steady":  { "text": "작아도 꾸준히 한 것", "detail": "", "evidence": "" },
    "laugh":   { "text": "가장 많이 웃은 순간", "detail": "", "evidence": "" },
    "thanks":  { "text": "가장 고마운 사람", "detail": "", "evidence": "" },
    "spend":   { "text": "돈이나 시간을 가장 잘 쓴 곳", "detail": "", "evidence": "" },
    "through": { "text": "힘들었지만 지나온 일", "detail": "", "evidence": "" }
  },
  "moments": [ { "date": "2026-07-12", "text": "기억에 남는 순간", "with": "누구와", "where": "어디서" } ],
  "timeline": [ { "month": 1, "highlight": "그달의 일" } ],
  "numbers": [ { "label": "올해 걸은 걸음", "value": "2,480,000보" } ],
  "keywords": [ "올해를 보여 주는 낱말" ],
  "missing": [ { "key": "music", "need": "멜론 연말결산 캡처를 올리면 정확히 채울 수 있어요" } ]
}`;

// AI가 준 글(파일 내용, 코드 블록이 섞인 답 전체)에서 내 데이터를 꺼내요. 형식이 맞지 않으면 오류를 던져요.
//   items: 카드 7장용 항목(대표 답 + 후보 + 숫자 + 근거) · extra: 데이터 소스·예비 질문 답·월별·숫자·낱말·더 필요한 것
const SPARE_KEYS = [["first", "🌱", "처음 해 본 일"], ["steady", "🔁", "꾸준히 한 것"], ["laugh", "😆", "가장 많이 웃은 순간"], ["thanks", "🙏", "고마운 사람"], ["spend", "💸", "가장 잘 쓴 곳"], ["through", "⛰️", "지나온 일"]];
const one = (x, n = 120) => (typeof x === "string" || typeof x === "number" ? String(x) : "").replace(/\s+/g, " ").trim().slice(0, n);
const list = (x) => (Array.isArray(x) ? x : []);
export function parseAiFile(raw) {
  const text = String(raw || "").replace(/^﻿/, "");
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  let body = fence ? fence[1] : text;
  const a = body.indexOf("{"), b = body.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("AI 답에서 데이터 파일을 찾지 못했어요. growit-2026.json 파일이나 json 코드 블록을 넣어 주세요.");
  let data;
  try { data = JSON.parse(body.slice(a, b + 1)); } catch { throw new Error("데이터 파일 형식이 깨져 있어요. AI에게 'JSON 형식만 다시 보내 줘'라고 해 주세요."); }
  const items = data && typeof data.items === "object" ? data.items : data;
  const out = {};
  for (const src of SOURCES) {
    const v = items && items[src.key];
    const clean = one(typeof v === "string" ? v : v && v.text, 300);
    if (!clean) continue;
    const it = { text: clean, evidence: one(v && v.evidence, 300) };
    const detail = one(v && v.detail, 2000);
    if (detail) it.detail = detail;
    const cands = list(v && v.candidates).map((c) => ({ text: one(typeof c === "string" ? c : c && c.text, 300), detail: one(c && c.detail, 1000), evidence: one(c && c.evidence, 300) }))
      .filter((c) => c.text && c.text !== clean).map((c) => (c.detail ? c : { text: c.text, evidence: c.evidence })).slice(0, 5);
    const stats = list(v && v.stats).map((x) => ({ label: one(x && x.label, 40), value: one(x && x.value, 60) })).filter((x) => x.label && x.value).slice(0, 12);
    if (cands.length) it.candidates = cands;
    if (stats.length) it.stats = stats;
    if (v && /^(high|mid|low)$/.test(v.confidence)) it.confidence = v.confidence;
    out[src.key] = it;
  }
  const sp = (data && data.spares) || {};
  const extra = {
    sources: list(data && data.sources).map((x) => ({ type: one(x && x.type, 20), name: one(x && x.name, 60), period: one(x && x.period, 40), count: one(x && x.count, 30) })).filter((x) => x.name || x.type).slice(0, 20),
    spares: Object.fromEntries(SPARE_KEYS.map(([k]) => [k, { text: one(sp[k] && (sp[k].text || sp[k]), 300), detail: one(sp[k] && sp[k].detail, 1000), evidence: one(sp[k] && sp[k].evidence, 300) }]).filter(([, v]) => v.text)),
    moments: list(data && data.moments).map((x) => ({ date: one(x && x.date, 20), text: one(x && x.text, 300), with: one(x && x.with, 60), where: one(x && x.where, 60) })).filter((x) => x.text).slice(0, 30),
    timeline: list(data && data.timeline).map((x) => ({ month: Math.round(+(x && x.month)) || 0, text: one(x && (x.highlight || x.text), 300) })).filter((x) => x.month >= 1 && x.month <= 12 && x.text).slice(0, 24),
    numbers: list(data && data.numbers).map((x) => ({ label: one(x && x.label, 40), value: one(x && x.value, 60) })).filter((x) => x.label && x.value).slice(0, 30),
    keywords: list(data && data.keywords).map((x) => one(x, 30)).filter(Boolean).slice(0, 30),
    missing: list(data && data.missing).map((x) => ({ key: one(x && x.key, 20), need: one(x && x.need, 200) })).filter((x) => x.need).slice(0, 12),
  };
  const extraCount = Object.keys(extra.spares).length + extra.timeline.length + extra.numbers.length + extra.moments.length;
  if (!Object.keys(out).length && !extraCount) throw new Error("파일은 읽었는데 채울 항목이 없어요. AI에게 데이터를 더 올리고 다시 만들어 달라고 해 주세요.");
  return { items: out, extra };
}
export function parseAiData(raw) {
  const { items } = parseAiFile(raw);
  if (!Object.keys(items).length) throw new Error("파일은 읽었는데 채울 항목이 없어요. AI에게 데이터를 더 올리고 다시 만들어 달라고 해 주세요.");
  return items;
}
export const myExtra = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}").extra || null; } catch { return null; } };

export function aiFileSheet({ onSaved } = {}) {
  const s = sheet({ title: "🤖 AI로 내 데이터 뽑기", sub: "내 AI가 내 대화와 파일을 읽고 데이터 파일을 만들어 줘요. 그 파일을 넣으면 여러 칸이 한 번에 채워져요." });
  const steps = h("ol", { class: "ai-steps" },
    h("li", {}, h("b", {}, "질문 복사"), h("span", {}, "아래 질문을 복사해요.")),
    h("li", {}, h("b", {}, "내 AI에 보내기"), h("span", {}, "ChatGPT·Claude에 붙여 넣고, 카톡 내보내기·캘린더 .ics·음악 연말결산·건강·유튜브·쇼핑 내역 캡처를 한꺼번에 올려요. 메모리와 '이전 대화 참고'를 켜 두면 AI가 올해 대화까지 뒤져서 훨씬 많이 채워요.")),
    h("li", {}, h("b", {}, "파일 받아 넣기"), h("span", {}, "AI가 만든 growit-2026.json 파일을 내려받아 넣거나, AI 답 전체를 복사해 붙여 넣어요.")));
  const prompt = h("pre", { class: "prompt ai-file-prompt" }, AI_FILE_PROMPT);
  // AI는 내 폰의 사진·카톡·운동 기록을 직접 못 봐요. 같이 올린 파일과 그동안의 대화만 읽어요
  const attach = h("details", { class: "help-box attach-list" }, h("summary", {}, "같이 올리면 더 많이 채워지는 파일"),
    h("p", { class: "muted" }, "AI는 내 폰의 사진첩·카톡·건강 앱을 직접 볼 수 없어요. 질문과 함께 아래 파일을 AI 앱의 + 버튼으로 여러 개 올려 주세요. 안 올리면 그동안 나눈 대화에서 찾은 단서로만 채워요."),
    h("ul", {}, SOURCES.filter((x) => x.key !== "ai").map((x) => h("li", {}, h("b", {}, `${x.emoji} ${x.label}`), " ", x.key === "photo" ? "올해 아끼는 사진 5~10장(찍은 날짜가 남아 있으면 더 정확해요)" : x.help[0]))),
    h("p", { class: "muted" }, "ChatGPT는 설정의 '메모리'와 '이전 대화 참고', Claude는 '이전 대화 검색'을 켜 두면 올해 대화까지 뒤져서 훨씬 많이 채워요."));
  const err = h("p", { class: "form-error", role: "alert", hidden: true });
  const preview = h("div", { class: "ai-preview" });
  const paste = h("textarea", { class: "textarea short", placeholder: "AI 답을 통째로 붙여 넣어도 돼요", "aria-label": "AI 답 붙여 넣기" });
  let parsed = null;

  function show(raw) {
    err.hidden = true; preview.replaceChildren();
    let res;
    try { res = parseAiFile(raw); } catch (x) { parsed = null; err.textContent = x.message; err.hidden = false; return; }
    parsed = res.items;
    const { extra } = res;
    const cur = read().items;
    const picks = {}, choice = {};
    const conf = { high: "직접 센 값", mid: "대화로 짐작", low: "추측" };
    const found = Object.keys(parsed).length;
    preview.append(...[ // append 는 null 을 글자로 넣어서 빈 칸은 걸러요
      extra.sources.length ? h("div", { class: "ai-sources" }, h("b", {}, `AI가 본 데이터 ${extra.sources.length}가지`),
        h("div", { class: "chip-row" }, extra.sources.map((x) => h("span", { class: "chip" }, [x.name || x.type, x.count].filter(Boolean).join(" · "))))) : null,
      found ? h("p", { class: "flow-label" }, `카드 ${found}장에 넣을 데이터를 찾았어요. 넣을 것만 골라 주세요.`) : null,
      ...SOURCES.filter((src) => parsed[src.key]).map((src) => {
        picks[src.key] = true;
        const it = parsed[src.key];
        const optItems = [{ text: it.text, detail: it.detail || "" }, ...(it.candidates || []).map((c) => ({ text: c.text, detail: c.detail || "" }))];
        choice[src.key] = optItems[0];
        const opts = optItems.map((o) => o.text);
        const detailBox = h("p", { class: "ai-detail", hidden: !optItems[0].detail }, optItems[0].detail);
        const optBox = opts.length > 1 ? h("div", { class: "cand-row", role: "radiogroup", "aria-label": `${src.label} 후보` }, opts.map((t, k) => h("button", { type: "button", role: "radio", class: "cand" + (k ? "" : " on"), "aria-checked": String(!k),
          onclick: (e) => { choice[src.key] = optItems[k]; detailBox.hidden = !optItems[k].detail; detailBox.textContent = optItems[k].detail; optBox.querySelectorAll(".cand").forEach((b) => { const on = b === e.currentTarget; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); }); } }, t))) : null;
        return h("div", { class: "check ai-pick" },
          h("input", { type: "checkbox", checked: true, "aria-label": `${src.label} 넣기`, onchange: (e) => { picks[src.key] = e.target.checked; } }),
          h("span", {}, h("b", {}, `${src.emoji} ${src.label}`), cur[src.key] ? h("span", { class: "chip" }, "지금 것을 바꿔요") : null, it.confidence ? h("span", { class: "chip soft" }, conf[it.confidence]) : null,
            optBox || h("span", { class: "ai-pick-text" }, it.text), detailBox,
            it.stats ? h("span", { class: "stat-row" }, it.stats.map((x) => h("span", {}, h("small", {}, x.label), h("b", {}, x.value)))) : null,
            it.evidence ? h("small", { class: "muted" }, `근거: ${it.evidence}`) : null));
      }),
      extra.moments.length ? h("div", { class: "ai-extra" }, h("b", {}, `기억에 남는 순간 ${extra.moments.length}개`), h("ul", {}, extra.moments.map((x) => h("li", {}, [x.date, x.text, x.where, x.with].filter(Boolean).join(" · "))))) : null,
      Object.keys(extra.spares).length ? h("div", { class: "ai-extra" }, h("b", {}, "예비 질문에 쓸 답"), h("ul", {}, SPARE_KEYS.filter(([k]) => extra.spares[k]).map(([k, e, t]) => h("li", {}, `${e} ${t} · `, extra.spares[k].text)))) : null,
      extra.timeline.length ? h("div", { class: "ai-extra" }, h("b", {}, "달마다 한 줄"), h("ul", {}, extra.timeline.sort((x, y) => x.month - y.month).map((x) => h("li", {}, `${x.month}월 · `, x.text)))) : null,
      extra.numbers.length ? h("div", { class: "ai-extra" }, h("b", {}, "올해의 숫자"), h("div", { class: "stat-row" }, extra.numbers.map((x) => h("span", {}, h("small", {}, x.label), h("b", {}, x.value))))) : null,
      extra.missing.length ? h("div", { class: "ai-extra missing" }, h("b", {}, "더 올리면 채워져요"), h("ul", {}, extra.missing.map((x) => h("li", {}, x.need)))) : null,
      h("button", { class: "btn lg primary block", type: "button", onclick: () => {
        const v = read(); let n = 0;
        for (const [k, on] of Object.entries(picks)) if (on) {
          const it = parsed[k];
          v.items[k] = { ...(v.items[k] || {}), text: choice[k].text, meta: { via: "ai", detail: choice[k].detail, evidence: it.evidence, candidates: it.candidates || [], stats: it.stats || [], confidence: it.confidence || "" }, at: Date.now() };
          n++;
        }
        const hasExtra = Object.keys(extra.spares).length || extra.timeline.length || extra.numbers.length || extra.sources.length || extra.moments.length;
        if (!n && !hasExtra) return toast("넣을 항목을 하나 이상 골라 주세요.");
        if (hasExtra) v.extra = { ...extra, at: Date.now() };
        if (!write(v)) return;
        track("data_ai_file");
        s.close(); toast(n ? `AI가 뽑은 데이터 ${n}개${hasExtra ? "와 올해 기록" : ""}을 넣어 뒀어요` : "AI가 뽑은 올해 기록을 넣어 뒀어요"); if (onSaved) onSaved();
        setTimeout(maybeAskAuto, 450);
      } }, "내 데이터에 넣기")].filter(Boolean));
  }

  const file = h("input", { type: "file", accept: ".json,.txt,application/json,text/plain", hidden: true, onchange: async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) return toast("파일이 너무 커요 (2MB까지).");
    show(await f.text());
  } });
  s.body.append(...[steps, attach, h("details", { class: "prompt-box" }, h("summary", {}, "보낼 질문 보기"), prompt),
    h("div", { class: "cta-row" },
      h("button", { type: "button", class: "btn secondary", onclick: async () => { try { await navigator.clipboard.writeText(AI_FILE_PROMPT); toast("질문을 복사했어요. 내 AI에 붙여 넣고 파일을 같이 올려 주세요."); track("ai_copy"); } catch { toast("복사가 막혔어요. 질문을 길게 눌러 복사해 주세요."); } } }, icon.copy(16), "질문 복사"),
      h("button", { type: "button", class: "btn primary", onclick: () => file.click() }, icon.download(16), "AI 파일 넣기"), file),
    h("details", { class: "help-box" }, h("summary", {}, "파일 대신 AI 답을 붙여 넣기"),
      paste, h("button", { type: "button", class: "btn secondary block", onclick: async () => { if (!paste.value.trim()) { try { paste.value = await navigator.clipboard.readText(); } catch { return toast("칸을 길게 눌러 붙여 넣어 주세요."); } } show(paste.value); } }, icon.paste(16), "붙여 넣은 답 읽기")),
    err, preview,
    h("p", { class: "muted data-privacy" }, "올린 파일과 대화는 내 AI 안에서만 읽혀요. 이 앱에는 AI가 만든 데이터 파일만 들어오고, 이 폰에만 저장돼요. 사진은 파일로 옮겨지지 않아서 사진첩 칸에서 따로 골라 주세요.")].filter(Boolean));
}
