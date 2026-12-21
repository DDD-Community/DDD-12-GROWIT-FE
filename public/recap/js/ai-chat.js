import { recapFetch } from "./growit-host.js";
// 그로롱 AI와 데이터 모으기(대화 화면). 지금은 시뮬레이션이에요: 말과 후보는 ai-chat-brain.js 대본에서 나와요.
//   · 그로롱이 "어떤 것부터 데이터를 모을까요?"라고 묻고 추천 답변 버튼을 여러 개 띄워요. 버튼만 눌러도 저장까지 가요.
//   · 결과 카드의 후보는 내가 고른 선택지로 만든 예시라서 "예시"라고 표시해요. 직접 쓴 답은 내 답으로 저장해요.
//   · 진짜 데이터는 "파일로 직접 넣기"(기존 불러오기)나 "파일로 한 번에"(AI 파일)로 넣어요.
// 배치는 레퍼런스(AI 검색 홈 → 선택지 → 결과, 음악 리캡 대화)의 형식만 참고했어요.
import { h, icon, toast, track as hit } from "./dom.js";
import { greet, reply, linkResult, filledOf, photoState, MIN_PHOTOS, TOPICS, TOTAL, REQUIRED } from "./ai-chat-brain.js";
import { ytGuide, oddCount } from "./chat-guide.js";
import { myData, saveItem } from "./mydata.js";
import { getBigSet } from "./photo-store.js";

// 불러온 뒤 한마디: 사진은 몇 장인지, 나머지는 받침에 맞는 조사로("올해 사진을", "많이 들은 노래를")
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 ? a : b; };
function savedLine(key) {
  const t = TOPICS[key], it = myData().items[key];
  const p = photoState(it), n = p.n;
  // 사진은 넣었어도 Recap(영상)을 만들 수 없으면 왜 그런지 같이 말해요
  if (key === "photo" && n && !p.big) return `${t.emoji} 사진 ${n}장을 넣었는데, 영상용 사진을 이 폰에 저장하지 못했어요. 한 번 더 골라 주세요.`;
  if (key === "photo" && n && n < MIN_PHOTOS) return `${t.emoji} 사진 ${n}장을 넣었어요! Recap 영상에는 ${MIN_PHOTOS}장 이상 필요해요.`;
  if (key === "photo" && n) return `${t.emoji} 사진 ${n}장을 넣었어요!`;
  return `${t.emoji} ${t.label}${josa(t.label, "을", "를")} 넣었어요!`;
}

const filledKeys = () => filledOf(myData().items); // 필수(사진 · 리캡 링크)는 Recap 을 만들 수 있을 때만 모은 걸로 쳐요
// 넣어 둔 사진에 영상용 큰 사진이 없으면 그 장수(다시 골라 달라고 해요). 묶음 번호는 있어도 브라우저가 지웠을 수 있어서 실제로 꺼내 봐요
async function redoCount() {
  const it = myData().items.photo, p = photoState(it);
  if (!p.n) return 0;
  const big = p.big ? await getBigSet(it.meta.bigId) : null;
  return big && big.length === p.n ? 0 : p.n;
}

export function aiChatView({ look = 0, onBack, onHome, onRecap, onQna, qnaDone, onFile, onAiFile, onSaved, isReady } = {}) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
  // 말하는 쪽은 내 캐릭터가 아니라 AI 그로롱(초록 얼굴)이에요. 배경 없이 얼굴만
  const face = () => h("span", { class: "aic-face ai", "aria-hidden": "true" }, h("img", { src: "/recap/img/grorong/ai-face.png", alt: "" }));
  let state = null, busy = false, turn = 0;

  let sugs = null, started = false; // 지금 떠 있는 추천 답변 묶음 · 대화를 시작했는지
  const log = h("div", { class: "aic-log", role: "log", "aria-live": "polite" });
  const input = h("input", { class: "input aic-input", type: "text", maxlength: "300", placeholder: "그로롱 AI에게 말하기", "aria-label": "그로롱 AI에게 보낼 말", autocomplete: "off", enterkeyhint: "send" });
  const sendBtn = h("button", { class: "aic-send", type: "submit", "aria-label": "보내기" }, icon.up(20));
  // 필수(음악 · 사진 · 5개 문답)를 다 모았으면 입력창 위에 「Recap 만들기」를 늘 띄워요. 데이터를 더 안 불러와도 바로 만들 수 있게
  const makeBtn = h("button", { type: "button", class: "btn lg primary block aic-make", hidden: true, onclick: () => { hit("ai_chat_make"); if (onRecap) onRecap(); } }, "🎬 Recap 만들기");
  const ready = () => !!(isReady && isReady()) && !(state && state.redo); // 영상용 사진이 빠졌으면(redo) 아직 못 만들어요
  const paintMake = () => { const on = ready(); if (on && makeBtn.hidden) hit("ai_chat_make_show"); makeBtn.hidden = !on; };
  const form = h("form", { class: "aic-form", onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (!t || busy) return; input.value = ""; hit("ai_chat_text"); say({ text: t }, t); } }, input, sendBtn);

  input.addEventListener("paste", (e) => {
    const t = (e.clipboardData || window.clipboardData).getData("text");
    if (!t || !/\n/.test(t) || busy) return; // 한 줄이면 평소처럼 입력창에 들어가요
    e.preventDefault(); hit("ai_chat_text"); say({ text: t.slice(0, 2000) }, t.trim().split(/\n/).slice(0, 3).join(" / ").slice(0, 80) + "…");
  });
  const bottom = () => { if (started) requestAnimationFrame(() => { log.scrollTop = log.scrollHeight; }); }; // 첫 화면에서는 인사말이 보이게 맨 위에 둬요
  const add = (el) => { log.append(el); bottom(); return el; };
  const bot = (text, first) => add(h("div", { class: "aic-row bot" + (first ? " first" : "") }, first ? face(30) : h("span", { class: "aic-face gap" }), h("p", { class: "aic-bubble" }, text)));
  const me = (text) => add(h("div", { class: "aic-row me" }, h("p", { class: "aic-bubble" }, text)));
  const clearChips = () => { if (sugs) { sugs.remove(); sugs = null; } log.querySelectorAll(".aic-cand").forEach((x) => { x.disabled = true; }); };
  // 추천 답변은 입력창 바로 위에 붙여요. lead 가 true 면 첫 버튼(가장 권하는 것)을 primary 로
  // 클립보드에 복사해 둔 링크·답을 대신 붙여 넣어요. 브라우저가 막으면 입력창에 직접 붙여 넣게 안내해요
  async function pasteClip() {
    let t = "";
    try { t = (await navigator.clipboard.readText()).trim(); } catch { /* 권한이 없으면 아래 안내로 */ }
    if (t) return say({ text: t.slice(0, 2000) }, t.split(/\n/).slice(0, 3).join(" / ").slice(0, 80) + (t.length > 80 ? "…" : ""));
    toast("입력창을 길게 눌러 붙여 넣어 주세요"); input.focus();
  }
  // 추천 답변: 대화 안에 세로로 쌓는 알약 버튼(앞에 동그란 아이콘 — 앱 이모지가 있으면 그것, 없으면 화살표).
  // lead 가 true 면 첫 버튼(가장 권하는 것)을 채운 색으로. 그만두는 버튼(quiet)은 아래 작은 글자 줄로 따로 둬요
  const EMOJI = /^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*\uFE0F?)\s*/u;
  const chipRow = (chips0, lead) => {
    const chips = ready() ? chips0.filter((c) => c.value !== "recap") : chips0; // 아래 「Recap 만들기」가 떠 있으면 같은 버튼을 또 두지 않아요
    if (!chips.length) return;
    const go = (c) => { hit("ai_chat_chip"); if (c.value === "clip") return pasteClip(); if (c.value === "song") return songAgain(c.label); say({ chip: c.value }, c.label); };
    const btn = (c, i) => {
      const m = c.label.match(EMOJI), text = m ? c.label.slice(m[0].length) : c.label;
      return h("button", { type: "button", class: "aic-sug" + (lead && i === 0 ? " lead" : ""), onclick: () => go(c) },
        h("span", { class: "aic-sug-ico", "aria-hidden": "true" }, m ? m[1] : icon.reply(20)),
        h("span", { class: "aic-sug-txt" }, h("b", {}, text), c.sub ? h("small", {}, c.sub) : null));
    };
    const quiet = chips.filter((c) => c.quiet), main = chips.filter((c) => !c.quiet);
    if (sugs) sugs.remove();
    sugs = add(h("div", { class: "aic-sugs" }, ...[
      main.length ? h("div", { class: "aic-sug-list", role: "group", "aria-label": "추천 답변" }, main.map(btn)) : null,
      quiet.length ? h("div", { class: "aic-quiet", role: "group", "aria-label": "다른 선택" }, quiet.map((c) => h("button", { type: "button", class: "btn ghost sm", onclick: () => go(c) }, c.label))) : null].filter(Boolean))); // null 이 "null" 글자로 찍히지 않게
  };
  const card = (c) => add(h("section", { class: "surface aic-card", "aria-label": `${c.title} 후보` },
    h("header", {}, h("span", { class: "aic-card-emoji", "aria-hidden": "true" }, c.emoji), h("b", {}, c.title), c.sim ? h("span", { class: "chip soft" }, "예시") : null),
    h("div", { class: "aic-cands" }, c.candidates.map((t) => h("button", { type: "button", class: "aic-cand", onclick: () => { hit("ai_chat_chip"); say({ chip: "cand:" + t }, t); } }, c.covers && c.covers[t] ? h("span", { class: "cover-crop aic-cover" }, h("img", { src: c.covers[t], alt: "", loading: "lazy", referrerpolicy: "no-referrer" })) : null, h("span", {}, t), h("span", { class: "btn sm primary", "aria-hidden": "true" }, "저장")))),
    h("p", { class: "field-desc" }, c.note ? c.note : c.sim ? "고른 선택지로 만든 예시예요. 진짜 내 데이터는 '다른 방법으로'에서 불러올 수 있어요." : "내 AI가 정리한 답이에요. 고른 한 줄만 이 기기에 저장해요.")));
  // 내 AI에 보낼 질문 카드: 복사하거나, 질문이 채워진 채로 ChatGPT·Claude를 열어요(질문에는 내 정보가 들어 있지 않아요)
  const promptCard = (p) => add(h("section", { class: "surface aic-card aic-prompt", "aria-label": "내 AI에 보낼 질문" },
    h("header", {}, h("b", {}, p.title)),
    h("p", { class: "aic-prompt-text" }, p.text),
    h("div", { class: "aic-prompt-btns" },
      h("button", { type: "button", class: "btn primary", onclick: async () => { try { await navigator.clipboard.writeText(p.text); toast("질문을 복사했어요. 내 AI에 붙여 넣어 주세요"); } catch { toast("복사하지 못했어요. 질문을 길게 눌러 복사해 주세요"); } hit("ai_copy"); } }, "질문 복사"),
      h("a", { class: "btn outline", href: "https://chatgpt.com/?q=" + encodeURIComponent(p.text), target: "_blank", rel: "noopener" }, "ChatGPT 열기"),
      h("a", { class: "btn outline", href: "https://claude.ai/new?q=" + encodeURIComponent(p.text), target: "_blank", rel: "noopener" }, "Claude 열기")),
    h("p", { class: "field-desc" }, "답을 받으면 아래 입력창에 붙여 넣어 주세요.")));
  // Recap 에 필요한 세 가지: 무엇을 어디서 넣는지 한 줄씩(넣은 것은 체크)
  const needList = (needs) => h("ol", { class: "aic-needs", "aria-label": "Recap에 필요한 세 가지" }, needs.map((n, i) => h("li", { class: n.done ? "ok" : "" },
    h("i", { "aria-hidden": "true" }, n.done ? icon.check(11) : String(i + 1)),
    h("div", {}, h("b", {}, n.title, n.done ? h("span", { class: "aic-need-done" }, "넣었어요") : null), h("small", {}, n.desc)))));
  async function typing(label, ms) {
    const el = add(h("div", { class: "aic-row bot first" }, face(30), h("p", { class: "aic-think", role: "status", "aria-label": label || "그로롱이 쓰는 중" }, label ? h("span", { class: "aic-shine" }, label) : h("i", { class: "aic-shine bar" }))));
    await wait(ms); el.remove();
  }

  // 한 번의 대답을 화면에 풀어 놓아요: 입력 중 점 → 말풍선 → 결과 카드 → 추천 버튼
  async function show(r) {
    const my = ++turn;
    busy = true; form.classList.add("is-busy");
    state = r.state;
    const firstSave = !!r.save && !filledKeys().length; // 첫 데이터면 홈의 알이 깨져요
    if (r.save) { saveItem(r.save.key, { text: r.save.text, meta: r.save.meta }); hit("ai_chat_save"); if (onSaved) onSaved(r.save.key); if (state.step === "done") hit("ai_chat_done"); }
    if (r.thinking) await typing(r.thinking, 1500); else if (r.messages.length && started) await typing("", 620);
    if (my !== turn || !log.isConnected) return;
    if (!started) { // 시작 화면: 인사와 질문을 큰 글로 두고, 아래에 추천 답변을 세로로 쌓아요
      // 첫 화면에도 말하는 AI 그로롱을 보여 줘요(홈 AI 카드와 같은 그림 · 12/19 다원님 요청)
      add(h("div", { class: "aic-start" }, h("img", { class: "aic-start-face", src: "/recap/img/grorong/ai-card-face.png", alt: "", "aria-hidden": "true", width: "88", height: "88" }),
        r.messages.map((m, i) => h(i === r.messages.length - 1 ? "h1" : "p", {}, m)).flatMap((el, i) => (i === 0 && r.needs ? [el, needList(r.needs)] : [el]))));
    } else for (const [i, m] of r.messages.entries()) { if (i) await wait(380); bot(m, i === 0); }
    if (firstSave) { await wait(380); bot("🐣 첫 데이터를 넣었어요! 홈에 가면 알에서 깨어난 내 그로롱을 만날 수 있어요."); r = { ...r, chips: [{ label: "🏠 내 그로롱 만나러 가기", value: "home" }, ...r.chips] }; }
    if (r.prompt) { await wait(260); promptCard(r.prompt); input.placeholder = "내 AI의 답을 여기에 붙여 넣어요"; } else input.placeholder = state.step === "link" ? "리캡 링크를 여기에 붙여 넣어요" : "그로롱 AI에게 말하기";
    if (r.guide === "yt") { await wait(260); add(h("div", { class: "aic-row bot" }, h("span", { class: "aic-face gap" }), h("div", { class: "aic-bubble aic-guide" }, ytGuide()))); }
    if (r.card) { await wait(260); card(r.card); }
    paintMake();
    if (r.chips.length) chipRow(r.chips, !!r.save || !!r.lead);
    setTimeout(bottom, 360); // 카드·버튼이 다 나온 뒤 한 번 더 맨 아래로
    busy = false; form.classList.remove("is-busy");
    if (r.action === "home") return onHome && onHome();
    if (r.action === "recap") return onRecap ? onRecap() : onHome && onHome();
    if (r.action === "qna") return onQna ? onQna() : onHome && onHome();
    if (r.action && r.action.link) { // 링크는 서버가 대신 읽어요(브라우저는 다른 사이트를 직접 못 읽어요)
      busy = true; form.classList.add("is-busy");
      const [data] = await Promise.all([
        recapFetch("/api/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: r.action.link }) }).then((x) => x.json()).catch(() => ({ error: "링크를 읽지 못했어요. 인터넷 연결을 확인해 주세요." })),
        typing("링크를 읽는 중", 900)]);
      busy = false; form.classList.remove("is-busy");
      hit(data && !data.error ? "data_link" : "data_link_fail");
      return show(linkResult(state, data));
    }
    const back = async (odd = 0) => { const redo = await redoCount(); const filled = filledKeys().filter((k) => k !== "photo" || !redo); state = { ...state, filled, redo, odd }; show(reply({ ...state, step: "pick", key: null }, { chip: "resume" })); };
    if (r.action === "aiFile" && onAiFile) setTimeout(() => onAiFile(() => { clearChips(); bot(`넣었어요! 지금 ${TOTAL}곳 중 ${filledKeys().length}곳이에요.`, true); back(); }), 500);
    if (r.action && r.action.file && onFile) setTimeout(() => onFile(r.action.file, () => { clearChips(); bot(savedLine(r.action.file), true); back(r.action.file === "photo" ? oddCount(myData().items.photo) : 0); }), 500);
  }
  // 올해의 노래 다시 고르기: 저장해 둔 리캡 링크의 곡 목록으로 후보를 다시 보여 줘요(링크를 다시 읽지 않아요)
  function songAgain(label) {
    const L = ((myData().items.music || {}).meta || {}).link;
    if (!L || !Array.isArray(L.tracks) || !L.tracks.length) return say({ chip: "req:music" }, label);
    if (busy) return;
    if (!started) { started = true; log.querySelector(".aic-start")?.remove(); }
    clearChips(); me(label); hit("ai_chat_song_again");
    show(linkResult({ ...state, linkUrl: L.url || "" }, { title: L.title, total: L.total || L.tracks.length, tracks: L.tracks, artists: L.artists || [] }, true));
  }
  function say(inp, label) {
    if (busy) return;
    if (!started) { started = true; log.querySelector(".aic-start")?.remove(); }
    clearChips();
    if (label) me(label);
    show(reply(state, inp));
  }

  const main = h("main", { class: "aic" },
    h("header", { class: "aic-top" },
      h("button", { type: "button", class: "icon-btn", "aria-label": "뒤로", onclick: () => onBack && onBack() }, icon.back(20)),
      h("h2", { class: "aic-title" }, "그로롱 AI 데이터 모으기")),
    log, makeBtn, form,
    h("p", { class: "field-desc aic-foot" }, "그로롱 AI의 말은 대본이에요. 실제 AI는 아직 연결하지 않았어요."));
  hit("ai_chat_open");
  const qs = new URLSearchParams(location.search);
  const pickKey = qs.get("pick"); // 불러오기 창에서 왔으면 그 데이터부터 시작해요
  const needKey = REQUIRED.includes(qs.get("need")) ? qs.get("need") : null; // 「나의 recap 보기」 팝업에서 왔으면 방법을 묻지 않고 바로 열어요
  queueMicrotask(async () => {
    const redo = await redoCount();
    const g = greet(filledKeys().filter((k) => k !== "photo" || !redo), { redo, qna: qnaDone ? !!qnaDone() : true });
    if (needKey) { state = g.state; started = true; me(needKey === "photo" ? "📷 올해 사진 넣을래요" : "🔗 리캡 링크 넣을래요"); return show(reply(state, { chip: `req:${needKey}` })); }
    if (!pickKey || !TOPICS[pickKey]) return show(g);
    state = g.state; started = true;
    me(`${TOPICS[pickKey].emoji} ${TOPICS[pickKey].src} 데이터를 불러올래요`);
    await show(reply(state, { chip: `pick:${pickKey}` }));
  });
  return main;
}
