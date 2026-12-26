import { recapHistory, recapPath, recapUrl, roomIdFromInvite } from "./growit-host.js";
// 그로잇 회고 방: 방 만들기 → 초대 → 카드에 답하기 → 모두 답하면 공개 → 엔딩 크레딧
import { h, icon, toast, sheet, sheetOpen, track } from "./dom.js";
import { api, seat, saveSeat, myRooms, invitedRooms, openRoomInvite, restoreRoomHistory, photo, forgetPhoto, when, until, summarize, QNA_HIDDEN } from "./api.js";
import { loadRoomHistory } from "./room-history.js";
import { freshReplies } from "./reply-seen.js";
import { startHold } from "./invite-hold.js";
import { shrinkPhoto, readExifDate } from "./photo.js";
import { tutorialView, termsSheet, linkView, hasConsent, needsReconsent } from "./onboarding.js";
import { qnaView, qnaProgress, qnaDone, QNA, roomDecor, MOOD_SAY, qnaSummarySheet, qnaList, mySaju, myBirthLabel, myVibe } from "./qna.js";
import { teamVibe, vibeLine, cleanVibe, ELEM_LABEL } from "./team-vibe.js";
import { familyOfSaju } from "./hatch-pick.js";
import { mountStage, buddyIcon, skyPhase, skyMode, SKY_KEY } from "./stage.js";
import { BUDDIES, SCENES, PW, PH, DEFAULT_LOOK, FAMILY_LOOKS, toFamily } from "./pixel.js";
import { SOURCES, sourceOf, myData, dataItem, dataSheet, aiFileSheet, gearOf, previewOf, setAuto, filledCount, maybeAskAuto } from "./mydata.js";
import { myRecapJob, myRecapActions, myRecapState, playRoomRecap, openRecapsNow, autoShareRecap, shareRecap, recapRooms } from "./room-recap.js";
import { sajuSection } from "./room-saju.js";
import { rqSection, rqTodo, rqLetterOpen, rqLetterClose, rqLetterIsOpen, rqLetterPop, rqListOpen, rqListClose, rqListIsOpen, rqAllOpen } from "./room-q.js";
import { cleanSaju, pairMatch, isNoble, sajuLabel } from "./saju-match.js";
import { reelsJob, onReels, recapUnseen, watchReels } from "./reels-notify.js";
import { confetti } from "./confetti.js";
import { countdownCard, waitCard, startCountdown, revealPopup, revealSeen, markRevealSeen, cheerAllUp } from "./room-reveal.js";
import { videoFields, stagePercent, hasSongs } from "./video-input.js";
import { drawGrorong } from "./grorong.js";
import { mountXmasRoom } from "./xmas-room.js";
import { sweepOldVideos } from "./video-owner.js";
import { initBgm, bgmOn, setBgm, bgmScene } from "./bgm.js";
import { shareBlob } from "./snap.js";
import { mountSnowCatch } from "./snow-catch.js";
import { ART_V } from "./invite-text.js";

const $app = document.getElementById("app");
// 첫 화면에 안 쓰는 화면(시작 · AI · 릴스)은 들어갈 때 받아요. 받는 동안 다른 화면으로 옮겨 가면 늦게 온 화면은 그리지 않아요
let lazyGen = 0;
function lazyScreen(load, draw) {
  const at = location.href, gen = ++lazyGen; // 주소가 같아도(A → B → 뒤로 A) 마지막으로 부른 것만 그려요
  const current = () => gen === lazyGen && location.href === at;
  if (!$app.querySelector(".boot")) $app.replaceChildren(h("main", {}, h("div", { class: "loading" }, h("div", { class: "spinner" }), "불러오는 중")));
  load().then((m) => { if (current()) draw(m); },
    () => { if (current()) errorScreen("인터넷 연결을 확인하고 다시 열어 주세요.", "화면을 불러오지 못했어요"); });
}
const $cta = document.getElementById("cta");
const roomIdFromPath = () => (recapPath().match(/^\/r\/([A-Za-z0-9_-]{8,24})(?:\/(?:party|town))?\/?$/) || [])[1] || null;
const onPartyPath = () => /\/party\/?$/.test(recapPath());
const onTownPath = () => /\/town\/?$/.test(recapPath());
let party = null;      // 열려 있는 파티 방
let town = null;       // 열려 있는 Recap 마을

let view = null;       // 지금 방 상태 (서버가 준 그대로)
let artDemo = null; // 답 그림 실험 미리보기(?artdemo=1): 공개된 편지처럼 꾸미는 함수
let poll = null;
let aiReturnCard = -1; // AI 그로롱과 답하고 돌아온 카드: 열면 모은 답을 바로 채워요
let openSheet = null;  // 열려 있는 카드 시트 (다시 그릴 때 닫지 않으려고)
let openField = null;  // 열려 있는 방 설정 창의 「Recap 지금 열기」 칸: 방 정보가 바뀌면 이 칸만 새로 그려요(입력 중인 다른 칸은 그대로)
let profilePending = false; // 홈 캐릭터를 눌러 「내 정보」를 여는 중(여러 번 눌러도 한 번만)
let roomTap = null;    // 방 화면의 입체 방을 누르면 열 것(파티 방 시트). 무대는 다시 쓰니까 늘 최신 방 정보로 열게 따로 둬요
let roomStage = null;  // 방 화면의 캐릭터 무대 (새로 고쳐도 캐릭터 자리가 유지되게)
let tadaRoom = null;   // 🎉 를 이미 흔든 방
let xmasRoom = null;   // 회고 방(시안): 위쪽 1/3쯤의 크리스마스 거실 { id, stage }
let vibeSent = "";     // 방에 올린 내 분위기(같은 걸 또 보내지 않게): "<방>:<분위기>"
const LOOK_KEY = "growit-room-look-v1"; // 내가 고른 캐릭터 번호
function myLook() { let v = null; try { v = localStorage.getItem(LOOK_KEY); } catch { /* 기본 캐릭터 */ } const n = v === null ? NaN : Number(v); if (Number.isInteger(n) && n >= 0 && n < BUDDIES.length) return toFamily(n);
  // 고른 적이 없으면 알에서 나온 캐릭터, 그것도 없으면 기본(초롱)
  try { const born = JSON.parse(localStorage.getItem("growit-room-qna-v1") || "{}").born; const i = born ? BUDDIES.findIndex((b) => b.key === "f-" + born) : -1; if (i >= 0) return i; } catch { /* 기본 */ }
  return DEFAULT_LOOK; }

/* ---------- 공통 ---------- */
const STARTED = "growit-room-started-v1";
// 내 닉네임: 이 폰에 남겨요. 홈 이름표에 쓰고, 방 만들기 · 들어가기 별명 칸에 미리 채워요(이미 들어간 방의 별명은 그대로)
const NICK_KEY = "growit-room-nick";
function myNick() { let v = ""; try { v = localStorage.getItem(NICK_KEY) || ""; } catch { /* 없으면 빈 칸 */ } return v || (Object.values(myRooms())[0] || {}).name || ""; }
function go(path) { recapHistory.pushState(null, "", path); route(); scrollTo(0, 0); }
function nav(right, back, title) {
  return h("header", { class: "nav" },
    back ? h("button", { class: "icon-btn", "aria-label": typeof back === "string" ? "방 목록으로" : "홈으로", onclick: () => go(typeof back === "string" ? back : "/") }, icon.back(22)) : null, // back 에 주소를 주면 그쪽으로(방 화면 → 회고 방 목록)
    title ? h("h1", { class: "nav-title nav-page" }, title) // 탭 화면(My · 회고 방)은 로고 대신 화면 제목
    : back ? null : h("a", { class: "logo", href: recapUrl(), onclick: (e) => { e.preventDefault(); go("/"); } }, h("span", { class: "logo-mark", "aria-hidden": "true" }), "그로잇 회고 방"), // 뒤로 버튼이 있는 화면(방 화면)은 로고를 빼요
    right || null);
}
function setCta(...kids) { $cta.replaceChildren(...kids.filter(Boolean)); $cta.hidden = !kids.filter(Boolean).length; }
function avatar(name, i, size = 36) {
  const hue = [88, 200, 28, 330, 160, 260, 50, 0, 120, 300, 180, 230][i % 12];
  return h("span", { class: "ava", style: { width: size + "px", height: size + "px", "--hue": hue }, "aria-hidden": "true" }, [...(name || "?")][0]);
}
function inviteUrl(id) { return location.origin + recapUrl(`/r/${id}`); }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = h("textarea", { style: { position: "fixed", opacity: "0" } }); t.value = text; document.body.append(t); t.select();
    const ok = document.execCommand("copy"); t.remove(); return ok;
  }
}
function safetyCard() {
  track("safety_shown", true);
  return h("div", { class: "safety", role: "note" },
    h("b", {}, "많이 힘든 시간을 지나왔다면"),
    h("p", {}, "방금 쓴 답은 친구들에게 보이지 않게 나만 보기로 두었어요. 혼자 견디지 않아도 괜찮아요. 지금도 마음이 무겁다면 24시간 이야기를 들어 주는 곳이 있어요."),
    h("div", { class: "cta-row" },
      h("a", { class: "btn secondary", href: "tel:109" }, "자살예방 상담 109"),
      h("a", { class: "btn secondary", href: "tel:15770199" }, "정신건강 상담 1577-0199")));
}

/* ---------- 시작 화면: 처음 온 사람에게 한 번 보여 주는 소개 ---------- */
function start() {
  stopPoll(); view = null;
  document.title = "그로잇 회고 방 · 친한 친구들과 올해를 엔딩 크레딧으로";
  // 시작 화면(랜딩)은 그로롱(3D)으로 정했어요. 홈과 회고 방에서는 픽셀 그로롱이 나와요.
  // 시작 화면은 그로롱의 집(집 → 창 안 그로롱)이 기본이에요. 촛불은 ?v=a, 사무실은 ?v=c 로 봐요. 시안 고르는 버튼은 없어요(onVariant 없음)
  // 시작하기 연출은 A안(그로롱의 집 → 창 안 침대 속 그로롱)으로 확정했어요(12/19 다원님). 비교 토글(A·B)은 뺐어요
  const pick = ({ a: "a", c: "c" })[new URLSearchParams(location.search).get("v")] || "b";
  lazyScreen(() => import("./landing.js"), ({ landingView }) => $app.replaceChildren(landingView({
    variant: pick, // ?v=a 촛불 · ?v=c 사무실(팀 확인용)
    // 시작하기를 누르면 그 자리에서 약관 동의 바텀시트가 올라와요(동의하면 튜토리얼로)
    // My › 「처음부터 다시 보기」(?again=1)로 왔으면 동의했어도 동의 · 튜토리얼부터 다시 봐요. 모은 데이터와 방은 그대로예요
    onStart: () => (hasConsent() && new URLSearchParams(location.search).get("again") !== "1" ? (lsSet(STARTED, "1"), go("/")) : termsSheet({ onAgree: () => { track("terms_agree"); onboarding(); } })),
    onHow: () => howSheet(),
  })));
  setCta();
}
/* 처음 시작
   앱을 직접 열었을 때: 시작하기 → 약관 동의 바텀시트(시작 화면 위) → 튜토리얼 3장 → "초대 링크가 있나요?" → 방 입장 / 건너뛰면 홈
   초대 링크를 눌러 왔을 때(invite): 튜토리얼 3장(첫 장에 초대 안내) → 약관 동의 → 별명·캐릭터 → 입장
   로그인은 데이터를 불러올 때 "연결"로 따로 물어봐요. */
function onboarding(step = "tutorial", invite = null) {
  scrollTo(0, 0); setCta();
  document.documentElement.dataset.land = "b"; // 온보딩 배경을 시작 화면(그로롱의 집) 색에 맞춰요
  if (step === "tutorial") {
    track("tutorial_open");
    // 이미 동의했으면(시작 화면에서 동의함) 튜토리얼이 끝나면 바로 다음 단계로, 아니면(초대 링크로 옴) 마지막 장 위로 약관 동의 바텀시트
    const next = () => { lsSet(STARTED, "1"); if (invite) joinScreen(invite.id); else onboarding("link"); };
    const again = !invite && new URLSearchParams(location.search).get("again") === "1"; // My › 「처음부터 다시 보기」로 왔으면 건너뛰기는 바로 홈으로(초대 링크 화면 없이)
    $app.replaceChildren(tutorialView({ invite, onDone: () => (hasConsent() ? next() : termsSheet({ onAgree: () => { track("terms_agree"); next(); } })),
      onSkip: again ? () => { lsSet(STARTED, "1"); track("replay_skip"); go("/"); } : undefined,
      onBack: () => (invite ? go("/?tab=rooms") : start()) }));
  } else {
    $app.replaceChildren(linkView({
      preview: async (id) => (await api({ id })).preview || null,
      onJoin: (id) => { track("invite_link_join"); go(`/r/${id}`); },
      onNone: () => { lsSet(STARTED, "1"); track("invite_link_skip"); go("/"); }, // 건너뛰면 홈(내 그로롱)으로 가요. 방 만들기는 홈에서 따로
      onBack: () => onboarding("tutorial"),
    }));
    setTimeout(() => document.getElementById("l-invite")?.focus({ preventScroll: true }), 120);
  }
}
// 초대 링크로 처음 온 사람: 방 이름을 먼저 찾아 튜토리얼 첫 장에 보여 줘요
async function inviteOnboarding(id) {
  let p = null;
  try { p = await openRoomInvite(id); }
  catch (e) { if (roomIdFromPath() === id) errorScreen(e.message); return; }
  if (roomIdFromPath() !== id) return;
  if (!p) return errorScreen("방을 찾지 못했어요.");
  onboarding("tutorial", { id, name: p.name, host: p.members[0] || "친구" });
}
function howSheet() {
  const s = sheet({ title: "어떻게 하는 건가요?", sub: "가입 없이, 친한 친구들끼리만 봐요." });
  s.body.append(h("ol", { class: "ai-steps" },
    h("li", {}, h("b", {}, "방 만들고 친구 부르기"), h("span", {}, "링크 하나로 친구들이 들어와요.")),
    h("li", {}, h("b", {}, "회고 질문에 답하기"), h("span", {}, "사진첩·카톡·AI 대화에서 불러오거나, 질문을 뽑아 답해요.")),
    h("li", {}, h("b", {}, "모임 날 엔딩 크레딧 보기"), h("span", {}, "각자의 한 해가 짧은 영화가 되고, 파티 방에서 같이 놀아요."))),
    h("p", { class: "muted" }, "답과 사진은 그 방 사람들만 볼 수 있고, 마지막으로 쓴 날부터 60일 뒤에 지워져요."));
}
function lsGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { /* 못 남겨도 계속해요 */ } }
function lsDel(k) { try { localStorage.removeItem(k); } catch { /* 못 지워도 계속해요 */ } }

/* ---------- 아래 탭: 내 캐릭터(홈) / 회고 방(내가 들어간 방 목록) / My(캐릭터 · 사주 · 문답 고치기) ----------
   폰에서는 화면을 가로로 밀어도 옆 탭으로 넘어가요. */
const TABS = [["me", "/"], ["rooms", "/?tab=rooms"], ["my", "/?tab=my"]];
let curTab = null, slideDir = 0; // 지금 탭, 넘어온 방향(-1 왼쪽에서, 1 오른쪽에서)
function goTab(k) {
  const from = TABS.findIndex(([t]) => t === curTab), to = TABS.findIndex(([t]) => t === k);
  if (to < 0 || to === from) return;
  slideDir = to > from ? 1 : -1;
  go(TABS[to][1]);
}
// 아래 탭(피그마 130:4792): 화면 아래에 떠 있는 어두운 알약 막대 · 내 공간(그로롱 얼굴) · 방 목록 · My(사람 아이콘)
function tabBar(cur) {
  curTab = cur;
  const tab = (k, ico, label) => h("button", { type: "button", role: "tab", "data-tab": k, "aria-selected": String(k === cur), onclick: () => goTab(k) }, ico, h("span", { class: "tab-label" }, label));
  const home = () => h("span", { class: "tab-ico tab-svg", "aria-hidden": "true" });
  const bar = h("nav", { class: "tabbar", role: "tablist", "aria-label": "홈 탭" },
    tab("me", h("span", { class: "tab-ico tab-me", "aria-hidden": "true" }, h("img", { src: (BUDDIES[myLook()] || BUDDIES[DEFAULT_LOOK]).img.replace(/\.jpg$/, "-cut.png"), alt: "" })), "내 공간"), // 내 캐릭터(그로롱 10종)
    tab("rooms", home(), "방 목록"),
    tab("my", h("span", { class: "tab-ico tab-svg tab-svg-my", "aria-hidden": "true" }), "My"));
  // 넘어온 방향으로 화면이 살짝 밀려 들어와요
  if (slideDir) { const d = slideDir; slideDir = 0; requestAnimationFrame(() => { const m = document.querySelector("main"); if (m) m.classList.add(d > 0 ? "slide-in-r" : "slide-in-l"); }); }
  return bar;
}
// 회고 방 탭 아이콘 위에 답할 카드 수를 띄워요
function tabBadge(k, n) {
  const b = document.querySelector(`.tabbar [data-tab="${k}"]`);
  if (!b) return;
  let el = b.querySelector(".badge");
  if (!n) { if (el) el.remove(); return; }
  if (!el) b.append(el = h("span", { class: "badge", "aria-label": `답할 카드 ${n}장` }));
  el.textContent = String(n);
}
// 가로로 밀기: 세로 스크롤과 헷갈리지 않게, 옆으로 충분히(60px) 빠르게 민 것만 탭을 넘겨요
(function swipeTabs() {
  let x0 = 0, y0 = 0, t0 = 0, ok = false;
  addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    ok = !!curTab && e.touches.length === 1 && document.querySelector(".tabbar") && !document.querySelector(".sheet-back")
      && !e.target.closest("input, textarea, select, .fab-wrap, .tabbar, [data-noswipe]");
    x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
  }, { passive: true });
  addEventListener("touchend", (e) => {
    if (!ok) return; ok = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Date.now() - t0 > 700 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const i = TABS.findIndex(([k]) => k === curTab), next = TABS[i + (dx < 0 ? 1 : -1)];
    if (next) { track("tab_swipe"); goTab(next[0]); }
  }, { passive: true });
})();

/* ---------- My 탭: 내 캐릭터 · 사주 정보 · 연말 결산 문답 답을 한곳에서 보고 고쳐요(다 이 폰에만 저장돼요) ---------- */
function myView() {
  stopPoll(); view = null; roomStage = null; xmasRoom = null; tadaRoom = null;
  document.title = "My · 그로잇";
  const look = myLook(), b = BUDDIES[look] || BUDDIES[DEFAULT_LOOK];
  const s = mySaju(), fromSaju = familyOfSaju(s);
  const sajuIdx = fromSaju ? BUDDIES.findIndex((x) => x.key === "f-" + fromSaju.key) : -1;
  const edit = (id) => { track("my_qna_edit"); go(`/?qna=1&q=${id}&from=my`); };
  const row = (title, sub, onclick, cls = "") => h("button", { type: "button", class: "setting-row " + cls, onclick },
    h("span", { class: "grow" }, h("b", {}, title), sub ? h("small", {}, sub) : null),
    h("span", { class: "method-go", "aria-hidden": "true" }, icon.back(16)));

  // 내 캐릭터: 큰 그림 · 이름 · 소개 + 바꾸기. 사주를 넣었는데 지금 캐릭터가 사주 캐릭터와 다르면 되돌리는 버튼도 보여요
  const charCard = h("section", { class: "surface my-card my-char" },
    h("div", { class: "my-char-head" },
      h("span", { class: "my-char-art" }, buddyIcon(look, 6)),
      h("span", { class: "grow" },
        h("b", { class: "my-char-name" }, b.name),
        h("small", {}, b.about || (b.type ? `${b.groupLabel} · ${b.type}` : "그로잇 친구")))),
    h("button", { type: "button", class: "btn lg primary block", onclick: () => { track("my_look_open"); lookSheet(() => myView()); } }, "캐릭터 바꾸기"),
    sajuIdx >= 0 && sajuIdx !== look
      ? h("button", { type: "button", class: "btn ghost block", onclick: () => { lsSet(LOOK_KEY, String(sajuIdx)); track("my_look_saju"); toast(`사주 캐릭터 ${BUDDIES[sajuIdx].name}(으)로 돌아왔어요`); myView(); } },
          `사주 캐릭터(${BUDDIES[sajuIdx].name})로 돌아가기`)
      : null);

  // 사주 정보: 넣은 생일 · 여덟 글자 · 일간. 바꾸면 2027 운세와 사주 캐릭터가 다시 정해져요
  const sajuCard = h("section", { class: "surface my-card" },
    h("div", { class: "my-card-head" }, h("h2", { class: "section-title" }, "🔮 사주 정보"),
      h("button", { type: "button", class: "qsum-edit" + (s ? "" : " is-go"), onclick: () => { track("my_saju_edit"); go("/?qna=1&q=saju&from=my"); } }, s ? "바꾸기" : "넣기")),
    s ? h("div", { class: "my-saju" },
          h("b", {}, myBirthLabel()),
          h("p", { class: "my-saju-pillars" }, [s.year, s.month, s.day, s.hour].filter(Boolean).map((p) => h("span", {}, h("i", {}, p.hanja), p.ko))),
          h("small", {}, `${s.year.ko}년생 ${s.animal}띠 · 일간 ${s.dayMaster.stem}(${s.dayMaster.yang ? "양" : "음"}${s.dayMaster.element})${fromSaju ? ` → ${BUDDIES[sajuIdx] ? BUDDIES[sajuIdx].name : ""}` : ""}`))
      : h("p", { class: "muted" }, "생일을 넣으면 Recap 마지막에 2027 운세를 볼 수 있고, 사주로 캐릭터도 정해져요."));

  // 연말 결산 문답 답(사주는 위에서 따로)
  const done = QNA.filter((q) => q.id !== "saju").length;
  const qnaCard = h("section", { class: "surface my-card" },
    h("div", { class: "my-card-head" }, h("h2", { class: "section-title" }, "📝 연말 결산 문답"), h("span", { class: "chip soft" }, `${Math.min(qnaProgress() - (s ? 1 : 0), done)}/${done}`)),
    qnaList({ onEdit: edit, skip: ["saju"] }));

  // 두 묶음: 내 캐릭터(캐릭터 · 사주, 사주로 캐릭터가 정해져요) · 내 Recap(보러 가기 + 재료인 문답). 설정은 오른쪽 위 톱니
  const gear = h("div", { class: "nav-right" },
    h("button", { type: "button", class: "icon-btn", "aria-label": "설정", onclick: () => { track("my_settings_open"); mySettingsSheet(); } }, icon.gear(22)));
  $app.replaceChildren(
    nav(gear, false, "My"),
    h("main", { class: "home my-tab" },
      h("section", { class: "my-group" }, h("h2", { class: "section-title" }, "내 캐릭터"), charCard, sajuCard),
      h("section", { class: "my-group" }, h("h2", { class: "section-title" }, "내 Recap"),
        row("2026 Recap 보러 가기", recapUpSub(), () => { track("my_recap_list"); recapSheet(); }, "my-recap"), qnaCard)),
    tabBar("my"));
  setCta();
}

/* 배경 낮 · 밤: 자동(지금 시각에 따라 낮 · 저녁 · 밤)이 기본이고, 낮이나 밤으로 고정할 수 있어요. 방 창밖 하늘도 같이 바뀌어요 */
function skyRow(onChange) {
  const OPTS = [["auto", "자동"], ["day", "낮"], ["night", "밤"]];
  const note = () => skyMode() === "auto" ? "지금 시각에 따라 낮 · 저녁 · 밤으로 바뀌어요" : skyMode() === "day" ? "늘 낮 배경으로 보여요" : "늘 밤 배경으로 보여요";
  const sub = h("small", {}, note());
  const seg = h("div", { class: "ab-toggle sky-seg", role: "group", "aria-label": "배경 낮 밤 고르기" });
  const draw = () => seg.replaceChildren(...OPTS.map(([k, label]) => h("button", {
    type: "button", "aria-pressed": String(skyMode() === k),
    onclick: () => {
      if (skyMode() === k) return;
      if (k === "auto") lsDel(SKY_KEY); else lsSet(SKY_KEY, k);
      track("sky_" + k); draw(); sub.textContent = note();
      if (onChange) onChange();
    },
  }, label)));
  draw();
  return h("div", { class: "setting-row sky-row" }, h("span", { class: "grow" }, h("b", {}, "배경 낮 · 밤"), sub), seg);
}
/* 내 Recap 목록 창: My 「2026 Recap 보러 가기」와 방의 「만들기」가 같이 써요.
   · 맨 위: 만들기(만드는 중 · 최근 것이 있으면 그걸 보러 가요)
   · 아래: 들어간 방마다 그 방에 올라간 내 Recap. 방에 들어가지 않고 바로 봐요
   · room 을 주면(방에서 열면) 다른 방에 올린 Recap을 이 방에도 올릴 수 있어요(이 폰에 영상 번호가 남은 것만) */
const upRooms = () => { const map = recapRooms(), mine = myRooms(); return Object.keys(map).filter((id) => mine[id] && map[id] && map[id].job); };
const recapUpSub = () => { const n = upRooms().length; return n ? `방 ${n}곳에 올렸어요` : "사진과 아래 문답으로 만들어요"; };
function recapSheet({ room = null, fresh = false, onChange = null } = {}) {
  const s = sheet({ title: "내 Recap", sub: room ? `「${room.name || "이 방"}」에 올릴 Recap을 골라요` : "" });
  const map = recapRooms();
  const make = room
    ? h("button", { type: "button", class: "setting-row my-recap", onclick: () => { s.close(true); track(fresh ? "room_recap_remake" : "room_recap_make"); go(`/?reels=1&room=${encodeURIComponent(room.id)}${fresh ? "&new=1" : ""}`); } },
        h("span", { class: "grow" }, h("b", {}, fresh ? "이 방 Recap 새로 만들기" : "새로 만들기"), h("small", {}, "사진과 문답으로 이 방에 올릴 Recap을 만들어요")),
        h("span", { class: "method-go", "aria-hidden": "true" }, icon.back(16)))
    : h("button", { type: "button", class: "setting-row my-recap", onclick: () => { s.close(true); openRecap(); } },
        h("span", { class: "grow" }, h("b", {}, reelsJob() ? "만들고 있는 Recap 보기" : myRecapJob() ? "최근에 만든 Recap 보기" : "새로 만들기"), h("small", {}, "사진과 문답으로 만들어요")),
        h("span", { class: "method-go", "aria-hidden": "true" }, icon.back(16)));
  const rooms = Object.entries(myRooms()).filter(([id, x]) => x.memberId && x.key && (!room || id !== room.id)).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
  const here = room && map[room.id] && map[room.id].job;
  const line = (id, x) => {
    const act = h("span", { class: "rrl-act" }, h("small", { class: "rrl-wait" }, "확인 중"));
    const sub = h("small", {}, "\u00a0");
    const li = h("li", {}, h("span", { class: "grow" }, h("b", {}, x.roomName || "회고 방"), sub), act);
    api({ id }, { roomId: id }).then((v) => {
      if (!li.isConnected) return;
      const r = v.preview ? null : (v.recaps || []).find((y) => v.me && y.id === v.me.id);
      if (!r) {
        sub.textContent = v.preview ? "더 들어갈 수 없는 방이에요" : "아직 올라간 Recap이 없어요";
        act.replaceChildren(v.preview || room ? "" : h("button", { type: "button", class: "qsum-edit", onclick: () => { s.close(true); track("my_room_recap_go"); go(`/r/${id}?recaps=1`); } }, "방으로"));
        return;
      }
      // 영상 번호는 방 정보로 오지 않아서, 따로 만들었는지 · 가져올 수 있는지는 이 폰 기록으로만 알아요
      const d = r.at ? new Date(r.at) : null, day = d && !isNaN(d) ? `${d.getMonth() + 1}월 ${d.getDate()}일` : "";
      const rec = map[id];
      // 같은 Recap이 올라간 다른 방이 있으면 그 방 이름을, 이 방에서만 만든 거면 「따로 만든」을 보여요
      const rn = myRooms(), twin = rec && rec.job ? Object.keys(map).find((o) => o !== id && rn[o] && map[o] && map[o].job === rec.job) : null;
      const tn = twin ? (rn[twin].roomName || "다른 방") : "";
      const what = twin ? `「${tn}」${josa(tn, "과", "와")} 같은 Recap` : rec && rec.own ? "따로 만든 Recap" : "";
      sub.textContent = what ? `${what}${day ? " · " + day : ""}` : day ? `${day}에 올린 Recap` : "올라간 Recap이 있어요";
      const see = h("button", { type: "button", class: "qsum-edit" + (room ? "" : " is-go"), onclick: () => { track("my_room_recap_play"); playRoomRecap(id, r, { mine: true }); } }, "보기");
      if (!room || !rec || !rec.job) return act.replaceChildren(see);
      if (rec.job === here) { sub.textContent += " · 이 방에도 있어요"; return act.replaceChildren(see); }
      const put = h("button", { type: "button", class: "qsum-edit is-go", onclick: async () => {
        put.disabled = true; put.textContent = "올리는 중";
        try {
          await shareRecap(room.id, rec.job, { own: true });
          track("room_recap_pick"); s.close(); toast(`「${x.roomName || "그 방"}」 Recap을 이 방에도 올렸어요`); onChange && onChange();
        } catch (e) { put.disabled = false; put.textContent = "이 방에 올리기"; toast(e.message || "올리지 못했어요"); }
      } }, "이 방에 올리기");
      act.replaceChildren(see, put);
    }).catch(() => { if (li.isConnected) { sub.textContent = "방 정보를 받지 못했어요"; act.replaceChildren(); } });
    return li;
  };
  s.body.append(make);
  if (rooms.length) s.body.append(
    h("h3", { class: "rrl-title" }, room ? "다른 방에 올린 Recap" : "방별 Recap"),
    h("ul", { class: "rrl-list" }, rooms.map(([id, x]) => line(id, x))));
}
/* 설정 창(My 오른쪽 위 톱니) */
function mySettingsSheet() {
  const s = sheet({ title: "설정" });
  s.body.append(h("div", { class: "my-settings" }, ...mySettingRows(() => myView())));
}
/* 설정 줄들: 자동 답하기(카드를 숨긴 동안은 숨겨요) · 배경 낮 · 밤 · 음악 출처. 캐릭터 바꾸기는 My 위쪽 카드에 있어요
   로그인이 없어서 로그아웃도 두지 않아요(12/9 회의: 누르면 이 기기 기록이 통째로 사라져서 위험해요) */
function mySettingRows(onChange) {
  const auto = QNA_HIDDEN ? null : h("input", { type: "checkbox", role: "switch", checked: myData().auto ? true : null, onchange: (e) => {
    setAuto(e.target.checked); track(e.target.checked ? "data_auto_on" : "data_auto_off");
    toast(e.target.checked ? "방에 들어가면 열린 카드에 내 데이터로 답을 올려요" : "자동으로 답하기를 껐어요");
  } });
  return [
    auto && h("label", { class: "setting-row" },
      h("span", { class: "grow" }, h("b", {}, "열린 카드에 내 데이터로 자동 답하기"),
        h("small", {}, filledCount() ? "방에 들어가면, 아직 안 답한 열린 카드 중 내 데이터가 있는 카드에 답을 올려요. 올린 답은 나중에 고칠 수 있어요." : "내 데이터를 먼저 불러오면 쓸 수 있어요.")),
      h("span", { class: "switch" }, auto, h("i", { "aria-hidden": "true" }))),
    skyRow(onChange),
    // 음악 출처는 따로 줄을 두지 않고 배경 음악 줄 안에 작은 링크로 둬요
    h("div", { class: "setting-row" },
      h("span", { class: "grow" }, h("b", {}, "배경 음악"), h("small", {}, "앱을 쓰는 동안 겨울 음악을 작게 깔아요. Recap을 볼 땐 잠깐 쉬어요."),
        h("button", { type: "button", class: "bgm-credit", onclick: () => { track("my_music_credit"); musicCreditSheet(); } }, "음악 출처")),
      h("label", { class: "switch" }, h("input", { type: "checkbox", role: "switch", "aria-label": "배경 음악", checked: bgmOn() ? true : null, onchange: (e) => { setBgm(e.target.checked); track(e.target.checked ? "bgm_on" : "bgm_off"); } }), h("i", { "aria-hidden": "true" }))),
    location.pathname.startsWith("/recap/") && h("a", { class: "setting-row", href: "/recap/connections/index.html" }, h("b", {}, "Google 데이터 연동")), // 그로잇 FE에만 있는 화면
    location.pathname.startsWith("/recap/") && (window.ReactNativeWebView // 그로잇 FE에서만: 앱 웹뷰면 홈, 브라우저면 로그인
      ? h("a", { class: "setting-row", href: "/home/?view=growit" }, h("b", {}, "그로잇 홈"))
      : h("a", { class: "setting-row", href: "/login/" }, h("b", {}, "그로잇 로그인"))),
    h("button", { type: "button", class: "setting-row", onclick: () => { track("my_replay_start"); go("/?intro=1&again=1"); } },
      h("span", { class: "grow" }, h("b", {}, "처음부터 다시 보기"), h("small", {}, "시작하기 화면부터 다시 봐요. 모은 데이터와 들어간 방은 지우지 않아요."))),
  ].filter(Boolean);
}
/* 음악 출처: 영상 서버가 원곡을 못 깔 때 쓰는 기본 BGM 3곡(Kevin MacLeod, CC BY 4.0)은 출처를 밝혀야 써요.
   곡 정보는 팀 저장소 growit-recap/public/bgm/LICENSES.md 와 같아요 */
const BGM_CREDITS = [["Gymnopedie No. 1", "잔잔"], ["Clear Air", "따뜻"], ["Wallpaper", "설렘"]];
function musicCreditSheet() {
  const s = sheet({ title: "음악 출처" });
  s.body.append(
    h("b", {}, "배경 음악"),
    h("ul", { class: "data-help" },
      h("li", {}, "We Wish You a Merry Christmas by Kevin MacLeod (incompetech.com) · 템포를 처음 빠르기로 맞춰 고쳐 썼어요"),
      h("li", {}, "3D 마을: Jingle Bells (2020) · United States Air Force Band of Mid-America, Starlifter and Roots in Blue · 퍼블릭 도메인(미국 정부 저작물)")),
    h("p", { class: "muted" }, "Kevin MacLeod 곡: Licensed under Creative Commons: By Attribution 3.0 · ",
      h("a", { href: "https://creativecommons.org/licenses/by/3.0/", target: "_blank", rel: "noopener" }, "creativecommons.org/licenses/by/3.0")),
    h("b", {}, "Recap 영상 기본 음악"),
    h("ul", { class: "data-help" }, ...BGM_CREDITS.map(([title, mood]) => h("li", {}, `${title} (${mood}) by Kevin MacLeod (incompetech.com)`))),
    h("p", { class: "muted" }, "Licensed under Creative Commons: By Attribution 4.0 · ",
      h("a", { href: "https://creativecommons.org/licenses/by/4.0/", target: "_blank", rel: "noopener" }, "creativecommons.org/licenses/by/4.0")),
    h("button", { type: "button", class: "btn lg ghost block", onclick: () => s.close() }, "닫기"));
}
/* 내 정보: 홈에서 캐릭터를 누르면 열려요. 큰 캐릭터 · 닉네임 · 레벨, 닉네임 바꾸기, 캐릭터 바꾸기 */
function profileSheet(onChange) {
  const s = sheet({ title: "내 정보" });
  const b = BUDDIES[myLook()] || BUDDIES[DEFAULT_LOOK];
  const n = filledCount();
  const nameEl = h("b", { class: "pf-name" }, myNick() || "닉네임을 정해 주세요");
  const input = h("input", { class: "input", id: "pf-nick", maxlength: "12", placeholder: "친구들이 알아볼 이름", autocomplete: "nickname", value: myNick() });
  const save = h("button", { type: "submit", class: "btn primary" }, "저장");
  const form = h("form", { class: "pf-nick-row", onsubmit: (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (!v) { input.focus(); return; }
    lsSet(NICK_KEY, v); track("nick_change");
    nameEl.textContent = v; input.blur();
    if (onChange) onChange();
    renameEverywhere(v);
  } }, input, save);
  s.body.append(
    h("div", { class: "pf-head" },
      h("span", { class: "pf-art" }, buddyIcon(myLook(), 6)),
      h("span", { class: "grow" }, nameEl,
        h("small", {}, `${b.type ? `${b.groupLabel} · ${b.type} · ` : ""}${b.name}`),
        h("span", { class: "chip soft pf-level" }, `Lv.${n + 1} · 모은 데이터 ${n}/${SOURCES.length} · 들어간 방 ${Object.keys(myRooms()).length}개`))),
    h("div", { class: "field" }, h("label", { for: "pf-nick" }, "닉네임"), form,
      h("p", { class: "field-desc" }, "내가 들어간 방마다 별명이 이 이름으로 바뀌고, 새로 만들거나 들어가는 방에서도 이 이름을 써요.")),
    h("button", { type: "button", class: "setting-row", onclick: () => { s.close(); setTimeout(() => lookSheet(() => onChange && onChange()), 230); } },
      h("span", { class: "grow" }, h("b", {}, "내 캐릭터 바꾸기"), h("small", {}, "고른 캐릭터는 내가 들어간 방에도 그대로 나와요")),
      h("span", { class: "method-go", "aria-hidden": "true" }, icon.back(16))));
}
/* 닉네임을 바꾸면 들어간 방마다 별명도 바꿔요. 같은 별명이 이미 있는 방 · 사라진 방은 그대로 두고 알려 줘요 */
async function renameEverywhere(name) {
  const rooms = Object.entries(myRooms()).filter(([, s]) => s.memberId && s.key && s.name !== name);
  const results = await Promise.all(rooms.map(([id, s]) => api(null, { roomId: id, body: { action: "rename", roomId: id, nick: name } })
    .then(() => { saveSeat(id, { name, at: s.at }); return "ok"; })
    .catch((e) => (e.status === 409 ? "dup" : "fail"))));
  const dup = results.filter((r) => r === "dup").length, fail = results.filter((r) => r === "fail").length;
  toast(dup ? `닉네임을 바꿨어요 · ${dup}개 방은 같은 별명이 있어서 그대로예요`
    : fail ? `닉네임을 바꿨어요 · ${fail}개 방은 지금 못 바꿨어요`
    : rooms.length ? `닉네임을 바꿨어요 · 들어간 방 ${rooms.length}개에도 바꿨어요` : "닉네임을 바꿨어요");
}
/* 내 캐릭터 고르기: 그로롱 가족 10 중에서 골라요. 위 미리보기에서 이름 · 소개를 봐요.
   예전 캐릭터(성격 그로롱 등)를 쓰던 사람은 그대로 쓰다가, 바꾸면 이 10 중 하나가 돼요. */
function lookSheet(onPick) {
  const s = sheet({ title: "내 캐릭터 바꾸기", sub: "고른 캐릭터는 내가 들어간 방에도 그대로 나와요." });
  const cur = myLook();
  let sel = FAMILY_LOOKS.includes(cur) ? cur : FAMILY_LOOKS[0];
  const preview = h("div", { class: "mbti-preview", "aria-live": "polite" });
  const confirm = h("button", { type: "button", class: "btn lg primary block", onclick: () => { lsSet(LOOK_KEY, String(sel)); track("look_pick"); s.close(); onPick(sel); } });
  const tile = (i) => h("button", { type: "button", role: "radio", "aria-checked": String(i === sel), "data-i": String(i), onclick: () => { sel = i; draw(); } }, buddyIcon(i), h("span", {}, BUDDIES[i].name));
  const grid = h("div", { class: "pick-row pick-family", role: "radiogroup", "aria-label": "그로롱 가족 고르기" }, FAMILY_LOOKS.map(tile));
  function draw() {
    const b = BUDDIES[sel];
    preview.replaceChildren(
      h("span", { class: "mbti-art" }, buddyIcon(sel, 6)),
      h("span", { class: "grow" }, h("b", {}, b.name), h("small", {}, b.about || "그로잇 친구")));
    s.body.querySelectorAll(".pick-row button").forEach((x) => x.setAttribute("aria-checked", String(Number(x.dataset.i) === sel)));
    confirm.textContent = sel === cur ? "지금 캐릭터예요" : "이 캐릭터로 할래요";
    confirm.disabled = sel === cur;
  }
  s.body.append(preview, h("p", { class: "flow-label" }, "그로롱 가족"), grid, h("div", { class: "sheet-cta" }, confirm)); // 고르기 버튼은 창 맨 아래에 붙어 있어요
  draw();
}
/* ---------- 회고 방 탭: 내가 들어간 방 목록 + 오른쪽 아래 추가 버튼 ---------- */
function joinedRoomEntries() {
  return Object.entries(myRooms()).filter(([, record]) => record?.memberId && record.key);
}

function roomsView() {
  stopPoll(); view = null; roomStage = null; xmasRoom = null; tadaRoom = null;
  document.title = "회고 방 · 그로잇";
  const rooms = joinedRoomEntries().sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
  const invites = invitedRooms();
  const navEl = nav(null, false, "회고 방");
  let todo = 0;
  const empty = !rooms.length && !invites.length
    ? h("div", { class: "surface home-empty" },
        h("img", { class: "home-empty-img", src: "/recap/img/rooms/empty-candle.png", alt: "", width: "96", height: "76" }), // 임시 그림(2026 초)
        h("b", {}, "이 기기에 저장된 방이 없어요"),
        h("p", { class: "muted" }, "친구에게 받은 초대 링크로 들어갈 수 있어요."),
        h("div", { class: "cta-row" },
          h("button", { class: "btn primary", onclick: () => linkSheet() }, "초대 링크로 들어가기"),
          h("button", { class: "btn ghost", onclick: () => createSheet() }, "방 만들기"))) : null;
  const invitationSection = invites.length ? h("section", { class: "home-rooms", "aria-labelledby": "invited-rooms" },
    h("h2", { class: "rooms-section-title", id: "invited-rooms" }, "초대받은 방"),
    h("ul", { class: "room-list" }, invites.map(({ id, name }) => {
      const entry = `/r/${id}?join=1`;
      return h("li", {}, h("a", { class: "surface room-row", href: recapUrl(entry), onclick: (e) => { e.preventDefault(); go(entry); } },
        h("span", { class: "grow" }, h("b", { class: "room-name" }, name)),
        h("span", { class: "chip soft" }, "입장하기"), h("span", { class: "chev" }, icon.back(18))));
    }))) : null;
  const joinedSection = rooms.length ? h("section", { class: "home-rooms", "aria-labelledby": "joined-rooms" },
    h("h2", { class: "rooms-section-title", id: "joined-rooms" }, "참여한 방"),
    h("ul", { class: "room-list" }, rooms.map(([id, s]) => roomRow(id, s, (st) => { todo += st.todo; tabBadge("rooms", todo); })))) : null;
  const main = h("main", { class: "home rooms-tab" },
    h("section", { class: "home-head" }, h("p", { class: "sub" }, rooms.length ? `들어간 방 ${rooms.length}개 · ${QNA_HIDDEN ? "모임마다 방이 하나예요. 친구들 Recap을 모아 보고, 3D 마을에서 서로의 집에 놀러 가요" : "방마다 열린 카드에 답해요"}` : "친구들과 한 해를 돌아볼 방이에요")),
    invitationSection, joinedSection, empty ? h("section", { class: "home-rooms" }, empty) : null);
  $app.replaceChildren(navEl, main, fab(true), tabBar("rooms"));
  setCta();
  loadRoomHistory().then((changed) => {
    if (changed && main.isConnected && !sheetOpen()) roomsView();
  });
}

/* 홈에 들어오면(아직 불러온 데이터가 없을 때) 그로롱 AI와 데이터 모으기부터 권해요. 고르거나 "나중에 할게요"를 누르면 다시 묻지 않아요. */
const AI_FIRST_KEY = "growit-room-ai-first-v1";
const HATCH_KEY = "growit-room-hatched-v1"; // 첫 데이터를 넣어 알에서 그로롱이 깨어난 걸 본 적이 있는지
function aiFirstSheet(onSaved) {
  track("ai_first_open");
  const s = sheet({ title: "먼저 내 데이터를 모아 볼까요?", sub: "그로롱 AI가 묻는 말에 버튼만 눌러도 올해 데이터가 모이고 내 방이 꾸며져요." });
  s.body.append(
    h("div", { class: "ai-first" },
      h("div", { class: "ai-first-art", "aria-hidden": "true" }, h("span", {}, "💬"), h("i", {}, "→"), h("span", {}, "👆"), h("i", {}, "→"), h("span", {}, "🏠")),
      h("ol", { class: "ai-steps" },
        h("li", {}, h("b", {}, "그로롱이 물어봐요"), h("span", {}, "\"어떤 것부터 데이터를 모을까요?\"")),
        h("li", {}, h("b", {}, "추천 버튼을 눌러요"), h("span", {}, "글을 쓰지 않아도 돼요. 직접 써도 좋아요.")),
        h("li", {}, h("b", {}, "내 방이 꾸며져요"), h("span", {}, "모은 데이터는 회고 카드에 바로 쓸 수 있어요."))),
      h("p", { class: "muted" }, "한 곳에 30초쯤 · 그로롱은 정해진 대화로 안내해요.")),
    h("button", { type: "button", class: "btn lg primary block", onclick: () => { track("ai_first_start"); lsSet(AI_FIRST_KEY, "chat"); s.close(); setTimeout(() => go("/?ai=1"), 230); } }, "그로롱 AI와 모으기"),
    h("button", { type: "button", class: "btn lg ghost block", onclick: () => { track("ai_first_start"); s.close(); setTimeout(() => aiFileSheet({ onSaved }), 230); } }, "내 AI 파일로 한 번에 넣기"),
    h("button", { type: "button", class: "btn ghost block", onclick: () => { track("ai_first_skip"); lsSet(AI_FIRST_KEY, "skip"); s.close(); toast("내 데이터는 언제든 홈의 '그로롱 AI와 데이터 모으기'에서 모을 수 있어요"); } }, "나중에 할게요"));
}

/* ---------- 알 깨우기 연말 결산 문답(/?qna=1): 5문항을 마치면 알이 깨지고 그로롱 AI로 이어져요 ---------- */
function qnaPage() {
  stopPoll(); view = null; roomStage = null; xmasRoom = null; tadaRoom = null; curTab = null;
  document.title = "2026 연말 결산 문답 · 그로잇";
  setCta(); scrollTo(0, 0);
  track("qna_open", true);
  const only = new URLSearchParams(location.search).get("q") || "";
  const from = new URLSearchParams(location.search).get("from") || "";
  const fromReels = from === "reels"; // 요약 창 "고치기"로 들어오면 그 문항 하나만
  $app.replaceChildren(qnaView({
    only,
    flow: false, // 「고치기」는 누른 그 문항 하나만 고치고 돌아가요(예전엔 My 에서 오면 다음 문항으로 이어졌는데, 그 줄만 고쳐지길 기대해서 바꿨어요)
    // 릴스 화면의 「생일 넣기」로 들어왔으면 답하고 릴스로 돌아가요
    // My 탭에서 고치러 왔으면 My 로 돌아가요
    onEdited: () => go(fromReels ? "/?reels=1" : from === "my" ? "/?tab=my" : from === "done" ? "/?qna=1" : "/?sum=1"),
    onBack: () => go(fromReels ? "/?reels=1" : from === "my" ? "/?tab=my" : from === "done" ? "/?qna=1" : only ? "/?sum=1" : "/"),
    // 문답을 마친 화면에서 비어 있는 문항(사주) 하나만 답하고 그 화면으로 돌아와요
    onAnswerOne: (id) => go(`/?qna=1&q=${id}&from=done`),
    onAnswer: (id) => track("qna_" + id),
    // 알에서 나온 그로롱 가족 캐릭터가 내 캐릭터가 돼요(5개 답으로 골라요, hatch-pick.js)
    onHatch: (born) => { lsSet(HATCH_KEY, "1"); track("qna_hatch"); const i = BUDDIES.findIndex((b) => b.key === "f-" + born); if (i >= 0) lsSet(LOOK_KEY, String(i)); },
    onAi: () => { track("qna_ai"); go("/?ai=1"); },
    onHome: () => { track("qna_home"); go("/"); },
    // 알에서 깨어난 캐릭터를 마주한 화면에서 닉네임을 정해요. 들어간 방이 있으면 방 별명도 같이 바꿔요
    nick: myNick(),
    onNick: (v) => { lsSet(NICK_KEY, v); track("qna_nick"); if (Object.keys(myRooms()).length) renameEverywhere(v); },
  }));
}

/* ---------- 그로롱 AI와 데이터 모으기(대화 화면, /?ai=1) ---------- */
/* ---------- 그로롱 릴스: 내 사진·리캡 링크·답으로 영상 만들기(팀 영상 서버) ---------- */
let reels = null;
function reelsPage() {
  stopPoll(); view = null; roomStage = null; xmasRoom = null; tadaRoom = null; curTab = null;
  document.title = "내 Recap 만들기 · 그로잇";
  setCta();
  if (reels) reels.done();
  // 방에서 「만들기 · 다시 만들기」로 왔으면 그 방에 올릴 Recap이에요(room) · new=1 이면 완성된 Recap이 있어도 새로 만드는 화면부터
  const q = new URLSearchParams(location.search);
  const roomId = q.get("room") || "", seatInfo = roomId ? myRooms()[roomId] : null;
  const room = seatInfo && seatInfo.memberId ? { id: roomId, name: seatInfo.roomName || "회고 방" } : null;
  lazyScreen(() => import("./reels.js"), ({ reelsView }) => {
  reels = reelsView({
    name: myNick(),
    room, fresh: q.get("new") === "1",
    roomName: (id) => (myRooms()[id] || {}).roomName || "회고 방",
    // 다른 방에 올리려고 만든 Recap을 이 방에도 그대로 올려요(새로 만들지 않고)
    reuse: room ? async (job) => { await shareRecap(room.id, job.id); track("room_recap_reuse"); reels = null; go(`/r/${room.id}`); setTimeout(() => toast(`「${room.name}」에 내 Recap을 올렸어요`), 300); } : null,
    canReuse: (job) => !!(room && job && job.room !== room.id),
    onBack: () => { reels = null; go(room ? `/r/${room.id}` : "/"); },
    openData: (key, done) => dataSheet(key, { onSaved: done }),
    openSaju: () => go("/?qna=1&q=saju&from=reels"),
    // 방에 쓴 "내년의 나에게" 답(가장 최근 방 먼저). 없으면 5개 질문의 2027 목표를 써요
    nextFromRooms: async () => {
      const rooms = Object.entries(myRooms()).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
      for (const [id] of rooms) {
        try { const v = await api({ id }, { roomId: id }); const c = v.cards && v.cards.find((x) => x.credit === "내년의 나에게"); if (c && c.mine && c.mine.text) return c.mine.text; } catch { /* 다음 방 */ }
      }
      return "";
    },
  });
  $app.replaceChildren(reels.main);
  });
}

function aiChatPage() {
  stopPoll(); view = null; roomStage = null; xmasRoom = null; tadaRoom = null; curTab = null;
  const aiBack = (() => { const b = new URLSearchParams(location.search).get("back") || ""; return /^\/r\/[A-Za-z0-9_-]+\?card=\d+$/.test(b) ? b : ""; })(); // 우리 방 주소만 받아요
  document.title = "그로롱 AI · 그로잇";
  setCta();
  lazyScreen(() => import("./ai-chat.js"), ({ aiChatView }) => $app.replaceChildren(aiChatView({
    look: myLook(),
    onBack: () => go(aiBack || "/"), onHome: () => go(aiBack || "/"),
    onRecap: () => openRecap(), // 나의 Recap 보기: 다 모였으면 릴스로, 아니면 안내 팝업
    qnaDone, onQna: () => go("/?qna=1"), // Recap 에 필요한 5개 질문(대화 첫 화면에서 함께 알려 줘요)
    isReady: () => recapReady() && hasSongs((dataItem("music") || {}).meta?.link), // 필수 셋(음악 · 사진 · 5개 문답)을 다 모았는지
    // 방 미션(AI에게 물어본 것)에서 왔으면, 그 데이터를 모으는 대로 방 카드로 돌아가 답을 채워요
    onSaved: aiBack ? (key) => { if (key !== "ai") return; toast("답을 모았어요. 방으로 돌아가 카드에 넣을게요"); setTimeout(() => { if (location.search.includes("ai=1")) go(aiBack); }, 1400); } : undefined,
    onFile: (key, done) => dataSheet(key, { onSaved: done, inChat: true }),
    onAiFile: (done) => aiFileSheet({ onSaved: done }),
  })));
}

/* ---------- 홈 화면 A: 내 캐릭터의 방(스노우볼) + 내 데이터 + 오른쪽 아래 추가 버튼 ---------- */
// 내 데이터 폴더 모양: 피그마 130:4886(작은 폴더 6개) · 130:4876(사진첩 큰 폴더)
//   음악 앱은 시안처럼 "유튜브 뮤직" 로고·이름으로 보여요(불러오기 화면은 멜론·스포티파이 등도 그대로 받아요)
const FILE_LOOK = {
  music: { label: "유튜브 뮤직", img: "/recap/img/data/icon-youtube.svg" },
  kakao: { img: "/recap/img/data/icon-kakao.svg" },
  calendar: { img: "/recap/img/data/icon-calendar.svg" },
};
// 폴더 색(항목마다 하나). 빈 폴더는 흐린 회청색, 담으면 이 색으로 채워져요
const FD_COLOR = { photo: "#7fa8f5", music: "#ff7676", kakao: "#ffd54a", calendar: "#6aa0ff", health: "#5cc896", ai: "#a98bf6", watch: "#ff86b8" };
const SAMPLE_PHOTOS = ["/recap/img/data/photo-3.webp", "/recap/img/data/photo-1.webp", "/recap/img/data/photo-2.webp"]; // 왼쪽 · 가운데 · 오른쪽

// 레벨과 아이템: 데이터를 하나 불러올 때마다 레벨이 하나 오르고, 내 방에 그 데이터의 아이템이 생겨요(Lv.1 ~ Lv.8)
// 데이터마다 내 방에 생기는 아이템(그림은 stage.js drawGearSoft · grorong.js gear)
const ITEM_OF = {
  photo: { ico: "🖼️", name: "내 사진 액자와 카메라" },
  music: { ico: "🎧", name: "헤드폰과 턴테이블" },
  health: { ico: "👟", name: "운동화와 아령" },
  kakao: { ico: "💬", name: "카톡 말풍선" },
  calendar: { ico: "📅", name: "벽 달력" },
  ai: { ico: "🤖", name: "통통 로봇 친구" },
  watch: { ico: "📺", name: "작은 TV" },
};
// 내 방 그림에 넘길 것: 불러온 데이터 소품 + 연말 결산 문답 답으로 꾸민 방(무드 · 소품)
const roomGear = () => ({ ...gearOf(), decor: roomDecor() });
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 ? a : b; }; // 받침 있으면 a

// 나의 recap: 알을 깨운 5개 질문을 다 답하고, 사진(영상용 큰 사진 포함)까지 넣었을 때. 리캡 링크는 선택(릴스 화면에서 붙일 수 있어요)
const recapReady = () => qnaDone() && videoFields({ photoItem: dataItem("photo"), musicItem: dataItem("music") }).ready;
// 홈 recap 버튼: 만드는 중이면 진행률(%)로 채우고, 완성됐는데 아직 안 봤으면 빨간 배지(N)를 달아요
// 묻기는 reels-notify.js 가 앱 전체에서 한 번만 해요. 버튼이 화면에서 사라지면 구독을 끊어요
function watchRecapBtn(btn, onDone) {
  if (!reelsJob()) return;
  const label = h("span", { class: "mh-recap-label" }, "나의 recap 만드는 중");
  const pct = h("b", { class: "mh-recap-pct" }, "");
  const badge = h("span", { class: "mh-recap-badge", hidden: true, "aria-hidden": "true" }, "N");
  const set = (p, text) => {
    btn.classList.add("making");
    btn.style.setProperty("--p", `${p}%`);
    label.textContent = text;
    pct.textContent = p > 0 && p < 100 ? `${p}%` : "";
    const fresh = p === 100 && recapUnseen();
    badge.hidden = !fresh;
    btn.setAttribute("aria-label", p > 0 && p < 100 ? `${text} ${p}% 완료` : fresh ? `${text}, 새 알림` : text);
  };
  btn.lastChild.replaceWith(label); // 글자만 바꾸고 아이콘(svg)은 그대로 둬요
  btn.prepend(h("span", { class: "mh-recap-fill", "aria-hidden": "true" }));
  btn.append(pct, badge);
  set(0, "나의 recap 만드는 중");
  let done = false;
  let off = null; // 처음 한 번은 버튼을 화면에 붙이기 전에 바로 불려요(그때는 끊지 않고 상태만 칠해요)
  off = onReels((x) => {
    if (off && !btn.isConnected) return off();
    if (!x) return;
    if (x.failed) return set(0, "recap을 만들지 못했어요"); // 다시 만들기는 릴스 화면에서
    if (x.pct === 100) { set(100, "나의 recap 완성! 보기"); if (!done && recapUnseen()) { done = true; onDone && onDone(); } return; }
    set(x.pct, "나의 recap 만드는 중");
  });
}
// 「나의 recap 보기」: 다 모였으면 릴스로, 아니면 몇 개를 모았는지 안내 팝업 → AI 그로롱 데이터 모으기로 이어 줘요
function openRecap() {
  track("home_recap");
  if (reelsJob()) return go("/?reels=1"); // 만드는 중이면 기다리는 화면으로
  if (recapReady()) return go("/?reels=1");
  const miss = videoFields({ photoItem: dataItem("photo"), musicItem: dataItem("music") }).missing;
  const items = [
    { key: "qna", label: "5개 질문 답하기", ok: qnaDone() },
    // 사진은 있는데 영상용 큰 사진이 없으면(예전 버전에서 한 장이 너무 커서 빠졌어요) 한 번 더 골라 달라고 해요
    { key: "photo", label: !miss.includes("photos") && miss.includes("big") ? "사진첩 한 번 더 불러오기" : "사진첩 불러오기", sub: !miss.includes("photos") && miss.includes("big") ? "영상용 사진이 저장되지 않았어요" : "사진 또는 영상 장면 3장 이상", ok: !miss.includes("photos") && !miss.includes("big") },
    // 음악은 선택: 안 골라도 기본 음악으로 만들어요. 막대 · n/2 는 꼭 필요한 것만 세요
    { key: "music", label: "유튜브 뮤직 리캡 불러오기", ok: hasSongs((dataItem("music") || {}).meta?.link), opt: true },
  ];
  const need = items.filter((x) => !x.opt);
  const done = need.filter((x) => x.ok).length;
  const todo = need.filter((x) => !x.ok);
  const first = todo[0];
  const names = todo.map((x) => (x.key === "qna" ? "5개 질문" : "사진이나 동영상")).join(", ");
  document.querySelector(".recap-pop")?.remove();
  const close = () => { pop.classList.remove("open"); document.removeEventListener("keydown", onKey); setTimeout(() => pop.remove(), 220); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  // 빠진 데이터는 대화에서 방법을 다시 묻지 않고 바로 사진첩 · 링크 붙여 넣기로 열어요(데모데이 피드백 #66)
  const goNext = () => { close(); if (first.key === "qna") go("/?qna=1"); else { track("home_recap_ai"); go(`/?ai=1&need=${first.key}`); } };
  const pop = h("div", { class: "egg-pop recap-pop", onclick: (e) => { if (e.target === e.currentTarget) close(); } },
    h("div", { class: "egg-pop-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "recap-pop-t" },
      // 모은 정도: 3칸 막대(모은 칸은 채워져요) + 오른쪽에 n/3
      h("div", { class: "rp-progress", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(need.length), "aria-valuenow": String(done), "aria-label": `꼭 필요한 데이터 ${need.length}개 중 ${done}개 모음` },
        h("span", { class: "rp-bar" }, need.map((_, i) => h("i", { class: i < done ? "on" : "", style: { "--d": `${0.25 + i * 0.35}s` } }))),
        h("small", {}, h("b", {}, String(done)), `/${need.length}`)),
      h("h2", { id: "recap-pop-t" }, done ? "아직 데이터를 다 모으지 못했어요" : "아직 데이터를 모으지 못했어요"), // 몇 개 모았는지는 위 막대 n/2 가 보여 줘요
      h("p", {}, "recap을 만들 수 없어요.", h("br"), `${names}${josa(names, "을", "를")} 준비해 주세요.`),
      h("ul", { class: "rp-list" }, items.map((x, i) => h("li", { class: x.ok ? "ok" : x.opt ? "opt" : "", style: { "--d": `${0.25 + items.slice(0, i).filter((y) => y.ok).length * 0.35}s` } }, // 완료 체크가 하나씩 차례로 켜져요
        h("span", { class: "rp-dot", "aria-hidden": "true" }, x.ok ? icon.check(11) : ""),
        h("span", { class: "grow" }, x.label, x.sub && !x.ok ? h("small", {}, ` · ${x.sub}`) : null),
        h("small", { class: "rp-state" }, x.ok ? "완료" : x.opt ? "선택" : "필요")))),
      h("button", { type: "button", class: "btn lg primary block", onclick: goNext },
        first.key === "qna" ? "5개 질문 이어서 답하기" : [h("img", { class: "egg-pop-face", src: "/recap/img/grorong/ai-card-face.png", alt: "" }), "AI 그로롱과 데이터 모으기"]),
      first.key === "photo" ? h("button", { type: "button", class: "btn secondary block", onclick: () => { close(); go("/?reels=1"); } }, "동영상 파일로 시작하기") : null,
      h("button", { type: "button", class: "btn ghost block", onclick: close }, "나중에 할게요")));
  document.body.append(pop);
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => pop.classList.add("open"));
  setTimeout(() => pop.querySelector(".btn.primary")?.focus({ preventScroll: true }), 60);
}

function home() {
  stopPoll(); view = null; roomStage = null; xmasRoom = null; tadaRoom = null;
  // 자동이면 1분마다 시각을 보고, 낮 · 저녁 · 밤이 바뀌면 홈을 다시 그려요(배경 · 창밖 하늘)
  clearInterval(skyTimer);
  const phase = skyPhase();
  skyTimer = setInterval(() => {
    if (!document.querySelector("main.me-home")) return clearInterval(skyTimer);
    if (skyPhase() !== phase && !document.querySelector(".sheet-back")) home();
  }, 60000);
  document.title = "내 회고 방 · 그로잇";
  const rooms = Object.entries(myRooms()).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
  const sum = { todo: 0, credits: 0 };
  // 위: 미니홈피처럼 내 캐릭터가 내 방을 돌아다녀요. 데이터를 불러올수록 방에 소품이 생기고 캐릭터가 아이템을 달아요
  // 처음에는 알만 있어요. 가장 쉬운 데이터 1개만 넣으면 알이 깨지고 내 그로롱이 나타나요(데이터를 다 모아야 시작하는 게 아니에요)
  // 연말 결산 문답 5개를 마치면(또는 데이터를 넣으면) 깨어나요. 한 번 깨어나면 계속 그로롱이 있어요
  let egg = !lsGet(HATCH_KEY);
  const person = () => (egg ? [] : [{ id: "me", name: myNick() || (BUDDIES[myLook()] || BUDDIES[DEFAULT_LOOK]).name, look: myLook(), me: true }]);
  // 캐릭터를 누르면 폴짝 뛰고 내 정보(캐릭터 · 닉네임 바꾸기)가 열려요
  const stage = mountStage({ theme: "home", people: person(), gear: roomGear(), speech: "", onTap: () => { if (egg || profilePending || sheetOpen()) return; profilePending = true; track("home_profile"); setTimeout(() => { profilePending = false; profileSheet(() => home()); }, 260); }, // 여러 번 눌러도 한 번만 열려요
    // 그로롱이 아닌 방을 누르면 연말 결산 문답 5개 요약(답마다 방에 생긴 소품도 함께)
    onRoom: () => { if (egg) return; track("home_qna_sum"); openQnaSum(); } });
  const openQnaSum = () => qnaSummarySheet({ onEdit: (id) => { track("qna_edit"); go(`/?qna=1&q=${id}`); } });
  if (new URLSearchParams(location.search).get("sum") === "1") { recapHistory.replaceState(null, "", "/"); if (!egg) setTimeout(openQnaSum, 300); }
  // 알 단계 안내는 방 안이 아니라, 홈에 들어올 때마다 뒤를 어둡게 한 가운데 팝업으로 띄워요. 바깥을 누르면 닫히고, 알을 누르면 다시 떠요
  document.querySelector(".egg-pop")?.remove();
  let pop = null;
  const closePop = () => { if (!pop) return; const p = pop; pop = null; p.classList.remove("open"); setTimeout(() => p.remove(), 220); document.removeEventListener("keydown", popKey); };
  const popKey = (e) => { if (e.key === "Escape") closePop(); };
  function eggPopup() {
    if (pop || !egg || !hero.el.isConnected) return;
    pop = h("div", { class: "egg-pop", onclick: (e) => { if (e.target === e.currentTarget) closePop(); } },
      h("div", { class: "egg-pop-card", role: "dialog", "aria-modal": "true", "aria-labelledby": "egg-pop-t" },
        h("span", { class: "egg-pop-egg", "aria-hidden": "true" }, h("i", { class: "egg-spot a" }), h("i", { class: "egg-spot b" }), h("i", { class: "egg-spot c" })),
        h("h2", { id: "egg-pop-t" }, "올해 이야기 5개면", h("br"), "내 그로롱이 깨어나요"),
        h("p", {}, "가볍게 답하는 2026 연말 결산 문답"),
        h("button", { type: "button", class: "btn lg primary block", onclick: () => { track("egg_qna"); closePop(); go("/?qna=1"); } }, qnaProgress() ? `이어서 답하기 (${qnaProgress()}/${QNA.length})` : "연말 결산 문답 시작하기"),
        h("button", { type: "button", class: "btn ghost block", onclick: () => closePop() }, "나중에 할게요")));
    document.body.append(pop);
    document.addEventListener("keydown", popKey);
    requestAnimationFrame(() => pop && pop.classList.add("open"));
    setTimeout(() => pop?.querySelector(".btn.primary")?.focus({ preventScroll: true }), 60);
  }
  const eggEl = egg ? h("div", { class: "mh-egg" },
    h("button", { type: "button", class: "mh-egg-shell", "aria-label": "알 흔들고 깨우는 방법 보기", onclick: (e) => { const b = e.currentTarget; b.classList.remove("wiggle"); void b.offsetWidth; b.classList.add("wiggle"); setTimeout(eggPopup, 450); } },
      h("i", { class: "egg-spot a" }), h("i", { class: "egg-spot b" }), h("i", { class: "egg-spot c" }))) : null;
  const hero = { el: h("div", { class: "mh-room" + (egg ? " is-egg" : "") }, stage.el, eggEl), say: (text) => stage.update({ speech: egg ? "" : text }), update: (just) => stage.update({ gear: roomGear(), people: person(), hop: !!just }) };
  // 알이 깨지는 장면: 흔들 → 금 → 껍질이 갈라지며 그로롱이 폴짝
  function hatch() {
    if (!egg || !eggEl) return;
    closePop();
    lsSet(HATCH_KEY, "1"); track("egg_hatch");
    eggEl.classList.add("hatching");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => {
      egg = false; eggEl.remove(); hero.el.classList.remove("is-egg");
      stage.update({ people: person(), hop: true, speech: `안녕! 나는 ${(BUDDIES[myLook()] || BUDDIES[DEFAULT_LOOK]).name}야. 데이터를 더 모으면 아이템이 생겨요!` });
      toast("🐣 내 그로롱이 깨어났어요!");
    }, reduce ? 0 : 1300);
  }
  const say = () => hero.say(sum.credits ? "엔딩 크레딧이 열렸어요! 보러 가요"
    : !filledCount() ? MOOD_SAY[(roomDecor() || {}).mood] || "데이터를 불러오면 나한테 아이템이 생겨요!"
    : filledCount() >= SOURCES.length ? "올해를 다 담았어요! 최고 레벨이에요"
    : sum.todo ? `답할 카드가 ${sum.todo}장 있어요` : "데이터를 더 불러오면 레벨이 올라요");
  say();

  // 방 아래 이름 · "아이템 n개 · 데이터 n/7" 알약은 없앴어요(캐릭터 바꾸기는 내 설정에서). 레벨 업 알림용으로 담은 개수만 기억해요
  let lastN = filledCount();


  // 내 데이터: 항목마다 폴더 하나(사진첩 큰 폴더 + 작은 폴더 6개). 빈 폴더에는 불러오면 받는 아이템이 적혀 있어요
  const photoFile = h("div", { class: "df-photo-slot" });
  const dataGrid = h("div", { class: "data-grid" });
  const plus = () => h("span", { class: "data-plus", "aria-hidden": "true" }, h("img", { src: "/recap/img/data/icon-plus.svg", alt: "" }));
  const check = () => h("span", { class: "data-check", "aria-hidden": "true" }, icon.check(12));
  const openFile = (key) => dataSheet(key, { onSaved: () => onDataSaved(key) });
  const reward = (key) => `불러오면 ${ITEM_OF[key].ico} ${ITEM_OF[key].name}`;
  // 항목마다 폴더 하나: 뒤판(탭) · 안에 꽂힌 종이(담으면 쏙 올라와요) · 앞판(아이콘 · 이름 · 미리보기). 빈 폴더는 흐린 점선
  const folder = (key, { cls = "", label, aria, ico, inside, front }) => {
    const it = dataItem(key);
    return h("button", { type: "button", class: `data-fd${cls}${it ? " on" : ""}`, style: { "--fd": FD_COLOR[key] || "#8fb2e8" }, onclick: () => openFile(key), "aria-label": aria(it) },
      h("span", { class: "fd-back", "aria-hidden": "true" }),
      inside || (it && it.meta && it.meta.cover
        ? h("span", { class: "fd-paper cover", "aria-hidden": "true" }, h("i"), h("i", {}, h("img", { src: it.meta.cover, alt: "", loading: "lazy", referrerpolicy: "no-referrer" }))) // 음악: 고른 곡의 앨범 표지
        : h("span", { class: "fd-paper", "aria-hidden": "true" }, h("i"), h("i"))),
      h("span", { class: "fd-front" },
        h("span", { class: "fd-head" }, ico, h("b", {}, label)),
        front ? front(it) : h("small", {}, it ? previewOf(it) : reward(key)),
        it ? check() : plus()));
  };
  function drawData(just) {
    const ph = dataItem("photo");
    const mid = ph && ph.photo ? ph.photo : SAMPLE_PHOTOS[1];
    const big = folder("photo", { cls: " fd-photo",
      label: ph ? "올해의 한 장" : "사진 불러오기",
      aria: (it) => `사진첩 폴더: ${it ? previewOf(it) || "올해의 한 장" : reward("photo")}`,
      ico: h("span", { class: "data-ico", "aria-hidden": "true" }, h("img", { src: "/recap/img/data/icon-image.svg", alt: "" })),
      inside: h("span", { class: "df-fan", "aria-hidden": "true" },
        h("span", { class: "df-pic left" }, h("img", { src: SAMPLE_PHOTOS[0], alt: "" })),
        h("span", { class: "df-pic right" }, h("img", { src: SAMPLE_PHOTOS[2], alt: "" })),
        h("span", { class: "df-pic mid" + (ph && ph.photo ? " mine" : "") }, h("img", { src: mid, alt: "" }))),
      front: (it) => h("small", {}, it ? previewOf(it) || "사진첩" : reward("photo")) });
    if (just === "photo") big.classList.add("just");
    photoFile.replaceChildren(big);
    dataGrid.replaceChildren(...SOURCES.filter((src) => src.key !== "photo").map((src) => {
      const look = FILE_LOOK[src.key] || {}, label = look.label || src.label;
      const el = folder(src.key, { label, aria: (it) => `${label} 폴더: ${it ? previewOf(it) : reward(src.key)}`,
        ico: look.img ? h("span", { class: "data-ico", "aria-hidden": "true" }, h("img", { src: look.img, alt: "" })) : h("span", { class: "data-emoji", "aria-hidden": "true" }, src.emoji) });
      if (just === src.key) el.classList.add("just");
      return el;
    }));
    const c = document.querySelector(".data-count") || dataSec?.querySelector(".data-count"); if (c) c.textContent = String(filledCount());
  }
  const dataSec = h("section", { class: "data-folders" },
    h("h2", { class: "df-title" }, "내 데이터 폴더",
      h("span", { class: "df-count" }, h("span", { class: "data-count" }, String(filledCount())), ` / ${SOURCES.length}`)),
    photoFile, dataGrid);
  drawData();

  // 데이터를 담으면: 폴더 · 레벨 · 캐릭터 아이템을 고치고, 새로 생긴 아이템을 알려 줘요
  function onDataSaved(key) {
    const before = lastN, n = filledCount();
    drawData(key); hero.update(key && ITEM_OF[key] ? key : ""); say();
    lastN = n;
    if (egg && n > 0) return hatch();
    if (n > before) {
      const it = key && ITEM_OF[key];
      toast(it ? `레벨 업! Lv.${n + 1} · ${it.ico} ${it.name}${josa(it.name, "을", "를")} 얻었어요` : `레벨 업! Lv.${n + 1}`);
      track("home_level_up");
    }
  }
  if (!egg) setTimeout(maybeAskAuto, 700); // 예전에 불러 둔 데이터가 있으면 한 번만 물어봐요(알이 깨지는 날은 그 장면을 가리지 않게 다음에)

  // 답할 카드 수·엔딩 크레딧은 말풍선과 탭 숫자에 쓸 만큼만 가볍게 불러와요
  // 알림: 방마다 답할 카드 · 열린 엔딩 크레딧을 모아 오른쪽 위 종 버튼에 빨간 점으로 알려요
  const notes = [];
  const answerTo = { id: null, todo: 0 }; // "질문 답하러 가기"가 갈 방
  const answerBadge = h("span", { class: "mh-answer-badge", hidden: true, "aria-hidden": "true" }); // 답할 질문 수
  const bell = h("button", { class: "icon-btn home-bell", "aria-label": "알림", onclick: () => { track("home_notice"); noticeSheet(notes); } }, icon.bell(22), h("i", { class: "bell-dot", hidden: true }));
  // 크리스마스 편지: 오늘 편지에 아직 답장을 안 쓴 방이 있으면, 처음 한 번은 바텀시트로 도착을 알리고 그 뒤로는 종 알림에만 둬요.
  // 읽기를 누르면 홈 위에 딤을 깔고 편지를 바로 펼쳐요(어느 방 편지인지 위에 적고, 그 자리에서 답장)
  const letters = [];
  const replies = []; // 친구가 편지에 답장을 썼어요(최근 3일, 이름만 · 내용은 안 보여요): 종 알림 + 처음 한 번 바텀시트
  const dropNote = (x) => { const k = notes.findIndex((n) => n.letter === x); if (k >= 0) notes.splice(k, 1); };
  const openLetters = (from, first) => { // first: 알림에서 누른 편지부터 보여요
    if (!letters.length) return;
    if (from === "notice") track("home_letter"); // 팝업 열림은 rqLetterPop 이 home_letter_pop 으로 세요
    rqLetterPop(first && letters.includes(first) ? [first, ...letters.filter((x) => x !== first)] : [...letters], {
      onAnswered: (x) => { const k = letters.indexOf(x); if (k >= 0) letters.splice(k, 1); dropNote(x); },
      onRoom: (x) => go(`/r/${x.id}?letter=${x.i}`),
    });
  };
  const loads = [];
  for (const [id, s] of rooms) loads.push(api({ id }, { roomId: id }).then((v) => {
    if (v.preview) return;
    const st = summarize(v);
    sum.todo += st.todo; sum.credits += st.credits ? 1 : 0; say(); tabBadge("rooms", sum.todo);
    if (st.todo > answerTo.todo) { answerTo.id = id; answerTo.todo = st.todo; }
    answerBadge.textContent = sum.todo > 99 ? "99+" : String(sum.todo); answerBadge.hidden = !sum.todo;
    if (answerBadge.parentElement) answerBadge.parentElement.hidden = !sum.todo; // 답할 질문 카드가 생기면 버튼을 보여요
    answerBadge.parentElement?.setAttribute("aria-label", sum.todo ? `질문 답하러 가기, 답할 질문 ${sum.todo}개` : "질문 답하러 가기");
    const name = s.roomName || "회고 방";
    if (st.credits) notes.push({ id, ico: "🎬", text: `${name}의 엔딩 크레딧이 열렸어요` });
    if (v.recapReveal && v.recapReveal.open && !revealSeen(id)) { // 앱에 들어왔을 때 아직 안 본 Recap 공개가 있으면 팝업으로 알려요(방마다 한 번)
      notes.push({ id, ico: "🎬", text: `${name}의 Recap이 공개됐어요` });
      setTimeout(() => afterConsent(() => { if (document.querySelector("main.me-home")) showRevealPop(v, () => go(`/r/${id}?recaps=1`)); }), 700);
    }
    if (st.todo) notes.push({ id, ico: "💌", text: `${name}에 답할 카드가 ${st.todo}장 있어요` });
    if (rqTodo(v)) {
      const i = v.rq.list[0].i;
      const x = { id, i, v, name };
      letters.push(x);
      notes.push({ id, letter: x, ico: h("img", { class: "notice-env", src: "/recap/img/letter/envelope-icon.png", alt: "" }), text: `${name}에서 새로운 편지가 도착했어요`, open: () => openLetters("notice", x) });
    }
    for (const L of (v.rq && v.rq.list) || []) { // 친구가 쓴 답장: 편지(질문)마다 알림 한 줄
      const who = (L.from || []).filter((f) => f.at && Date.now() - Date.parse(f.at) < REPLY_DAYS * 864e5).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
      if (!who.length) continue;
      const r = { id, i: L.i, q: L.q, name, open: !!v.rq.open, who: who.map((f) => f.name), keys: who.map((f) => `${id}:${L.i}:${f.id}`) };
      replies.push(r);
      notes.push({ id, href: `/r/${id}?letter=${L.i}`, ico: "✍️", text: `${whoLine(r.who)} ${name} 편지에 답장을 썼어요` });
    }
    if (notes.length) { bell.querySelector(".bell-dot").hidden = false; bell.setAttribute("aria-label", `알림 ${notes.length}개`); }
  }).catch(() => { /* 사라진 방은 회고 방 탭에서 알려 줘요 */ }));
  // 방을 다 불러온 뒤, 아직 알리지 않은 편지가 있으면 바텀시트로 한 번 알려요(Recap 공개 팝업처럼 다른 창이 떠 있으면 다음에)
  if (!egg) Promise.allSettled(loads).then(() => setTimeout(() => afterConsent(() => { letterArrived(letters, () => openLetters("arrive")); friendReplied(replies); }), 900));
  // 알 단계면 홈에 들어올 때 "연말 결산 문답" 팝업이 떠요. 데이터가 이미 있으면 홈을 열 때 알이 깨져요
  if (egg && filledCount()) setTimeout(hatch, 700);
  else if (egg) setTimeout(() => afterConsent(eggPopup), 500);

  const bar = tabBar("me");
  // AI 그로롱 카드(피그마 96:4318): 글 왼쪽 · 그로롱 얼굴 오른쪽, 테두리는 보라→파랑 그라데이션
  const aiCard = h("button", { type: "button", class: "mh-ai-card", onclick: () => { track("home_ai_b"); go("/?ai=1"); } },
    h("span", { class: "mh-ai-text" },
      h("b", {}, h("em", {}, "AI 그로롱"), "과 함께 데이터 모으기"),
      h("small", {}, "잊고 있었던 올해 일들을 불러모아요")),
    h("span", { class: "mh-ai-face", "aria-hidden": "true" }, h("img", { src: "/recap/img/grorong/ai-card-face.png", alt: "" })));
  // 「나의 recap 보기」: 릴스를 만드는 중이면 버튼 안에 진행률(%)을 채워 보여 줘요.
  // 아직 5개 질문을 다 답하지 않았으면(만드는 recap 도 없으면) recap 대신 지금 할 일인 문답으로 바로 보내요
  const askFirst = !qnaDone() && !reelsJob();
  const recapBtn = askFirst
    ? h("button", { type: "button", class: "btn lg primary mh-recap-btn mh-qna-btn", onclick: () => { track("home_qna_cta"); go("/?qna=1"); } },
        icon.pen(16), qnaProgress() ? `이어서 답하기 (${qnaProgress()}/${QNA.length})` : "연말 결산 문답 하기")
    : h("button", { type: "button", class: "btn lg primary mh-recap-btn", onclick: openRecap }, icon.play(16), "나의 recap 보기");
  // 완성된 recap 을 아직 안 봤으면 종 알림 맨 위에 넣어요(지금 완성돼도 바로 들어가요)
  const recapNote = () => {
    if (notes.some((n) => n.href === "/?reels=1")) return;
    notes.unshift({ href: "/?reels=1", ico: "🎬", text: "나의 recap이 완성됐어요! 지금 확인해 보세요" });
    bell.querySelector(".bell-dot").hidden = false; bell.setAttribute("aria-label", `알림 ${notes.length}개`);
  };
  if (recapUnseen()) recapNote();
  if (!askFirst) watchRecapBtn(recapBtn, recapNote);
  // 헤더 오른쪽: 알림(설정은 My 탭에서)
  const headRight = h("div", { class: "home-head-actions" }, bell);
  // 내 공간은 B안으로 확정(2026-12-03): 데이터는 폴더에서 고르지 않고 AI 그로롱과 이야기하며 모아요. 방 · 질문 답하러 가기 · AI 카드 · 탭바(+ 헤더의 알림 · 설정)만 있어요
  $app.replaceChildren(
    h("main", { class: `home no-nav me-home my-home home-b sky-${skyPhase()}` },
      headRight,
      h("section", { class: "mh-top" },
        h("div", { class: "mh-ctas" },
          // 늘 보여요. 5개 질문 · 사진 · 리캡 링크를 다 넣었으면 내 recap(그로롱 릴스)으로, 아니면 빠진 것을 불러오는 창으로
          recapBtn,
          // 방 위 가운데: 답할 카드가 있는 방의 질문 뽑기로 바로 가요. 들어간 방에 답할 질문 카드가 없으면 버튼을 숨겨요
          h("button", { type: "button", class: "btn lg primary mh-answer-btn", hidden: true, onclick: () => {
            track("home_answer");
            const id = answerTo.id || (rooms[0] && rooms[0][0]);
            if (id) go(`/r/${id}?draw=1`); else goTab("rooms");
          } }, icon.pen(18), "질문 답하러 가기", answerBadge)),
        hero.el),
      h("div", { class: "mh-ai-dock" }, aiCard)),
    bar);
  if (!egg) mountSnowCatch($app.querySelector("main.me-home")); // 눈송이 100개를 잡으면 Recap 1회권(알 단계에선 안 내려요)
  setCta();
}
let skyTimer = 0;
/* 알림 시트: 방마다 답할 카드 · 열린 엔딩 크레딧. 누르면 그 방으로 가요 */
/* 편지 도착 바텀시트: 방마다 오늘 편지를 처음 봤을 때 한 번만(다시 보려면 종 알림에서) */
const LETTER_SEEN = "growit-room-letter-seen-v1";
function letterArrived(letters, onRead) {
  if (!document.querySelector("main.me-home") || document.querySelector(".sheet-back, .rv-back, .lt-pop-back, .lt-page")) return;
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(LETTER_SEEN) || "[]"); } catch { /* 처음 */ }
  const fresh = letters.filter((x) => !seen.includes(`${x.id}:${x.i}`));
  if (!fresh.length) return;
  try { localStorage.setItem(LETTER_SEEN, JSON.stringify([...seen, ...fresh.map((x) => `${x.id}:${x.i}`)].slice(-60))); } catch { /* 저장이 막혀도 시트는 보여요 */ }
  track("home_letter_sheet");
  const n = letters.length;
  const names = letters.map((x) => x.name);
  const from = names.length > 2 ? `${names[0]} 외 ${names.length - 1}곳` : names.join(", ");
  // 구성: 큰 봉투 그림 → 두 줄 제목 → 출처 한 줄 → 버튼 하나(닫기는 바깥 딤을 눌러요). 시트 머리(제목 · X)는 숨겨요
  const s = sheet({ title: "크리스마스 편지가 도착했어요" });
  s.el.classList.add("lt-arrive-sheet");
  s.body.append(h("div", { class: "lt-arrive" },
    h("span", { class: "lt-arrive-env", "aria-hidden": "true" }, h("img", { src: "/recap/img/letter/envelope-growit.png", alt: "" }), h("img", { class: "lt-arrive-stamp", src: "/recap/img/letter/grorong-stamp.png", alt: "" }), h("span", { class: "lt-arrive-sign" }, "Growit"), n > 1 ? h("span", { class: "mh-letter-badge" }, String(n)) : null),
    h("h2", { class: "lt-arrive-title" }, "크리스마스 편지가", h("br"), "도착했어요"),
    h("p", { class: "lt-arrive-sub" }, `${from}에서 그로롱이 보낸 편지예요.`),
    h("button", { type: "button", class: "btn lg primary block", onclick: () => { s.close(true); onRead(); } }, "편지 확인하기")));
}
/* 친구 답장 바텀시트: 친구가 편지에 답장을 쓰면, 앱에 들어왔을 때 처음 한 번만 알려요(내용은 안 보여요. 다시 보려면 종 알림에서)
   편지 도착 시트 · Recap 공개 팝업이 떠 있으면 이번엔 건너뛰고 다음에 들어올 때 보여요 */
const REPLY_SEEN = "growit-room-reply-seen-v1", REPLY_DAYS = 3;
const whoLine = (names) => (names.length > 1 ? `${names[0]}님 외 ${names.length - 1}명이` : `${names[0]}님이`);
function friendReplied(replies) {
  if (!document.querySelector("main.me-home") || document.querySelector(".sheet-back, .rv-back, .lt-pop-back, .lt-page")) return;
  let seen = [];
  try { seen = JSON.parse(localStorage.getItem(REPLY_SEEN) || "[]"); } catch { /* 처음 */ }
  const fresh = freshReplies(replies, seen);
  if (!fresh.length) return;
  try { localStorage.setItem(REPLY_SEEN, JSON.stringify([...seen, ...fresh.flatMap((r) => r.keys)].slice(-120))); } catch { /* 저장이 막혀도 시트는 보여요 */ }
  track("home_reply_sheet");
  const names = [...new Set(fresh.flatMap((r) => r.who))];
  const rooms = [...new Set(fresh.map((r) => r.name))];
  const top = fresh[0];
  // 구성: 봉투 그림 → 두 줄 제목(누가) → 어느 방 · 어떤 편지인지 한 줄 → 버튼 하나. 시트 머리(제목 · X)는 숨겨요(편지 도착 시트와 같은 모양)
  const s = sheet({ title: "친구가 편지에 답장을 썼어요" });
  s.el.classList.add("lt-arrive-sheet");
  s.body.append(h("div", { class: "lt-arrive" },
    h("span", { class: "lt-arrive-env", "aria-hidden": "true" }, h("img", { src: "/recap/img/letter/envelope-growit.png", alt: "" }), h("img", { class: "lt-arrive-stamp", src: "/recap/img/letter/grorong-stamp.png", alt: "" }), h("span", { class: "lt-arrive-sign" }, "Growit")),
    h("h2", { class: "lt-arrive-title" }, whoLine(names), h("br"), "편지에 답장을 썼어요"),
    h("p", { class: "lt-arrive-sub" }, fresh.length > 1 ? `${rooms.length > 1 ? `${rooms[0]} 외 ${rooms.length - 1}곳` : rooms[0]}의 편지` : `${top.name} · ${top.q}`,
      fresh.some((r) => !r.open) ? [h("br"), "내용은 Recap이 공개되는 날 같이 열어 봐요."] : null),
    h("button", { type: "button", class: "btn lg primary block", onclick: () => { s.close(true); track("home_reply_go"); go(`/r/${top.id}?letter=${top.i}`); } }, "편지 보러 가기")));
}
function noticeSheet(notes) {
  const s = sheet({ title: "알림" });
  s.body.append(notes.length
    ? h("ul", { class: "notice-list" }, notes.map((n) => h("li", {},
        h("button", { type: "button", class: "notice-row", onclick: () => { if (n.open) { s.close(true); n.open(); } else { s.close(); go(n.href || `/r/${n.id}`); } } },
          h("span", { class: "notice-ico", "aria-hidden": "true" }, n.ico), h("span", { class: "grow" }, n.text),
          h("span", { class: "method-go", "aria-hidden": "true" }, icon.back(16))))))
    : h("p", { class: "notice-empty" }, "새 알림이 없어요"));
}
function roomRow(id, s, report) {
  const sub = h("span", { class: "room-sub" }, `${s.name || "내"} 별명으로 참여 중`);
  const chip = h("span", { class: "chip", hidden: true });
  const who = h("span", { class: "room-who" });
  const date = h("span", { class: "room-date", hidden: true }); // 모임(= Recap 공개) 날짜가 정해진 방만
  const avas = h("span", { class: "ava-stack", "aria-hidden": "true" }, buddyIcon(myLook(), 2));
  const li = h("li", {},
    h("a", { class: "surface room-row", href: recapUrl(`/r/${id}`), onclick: (e) => { e.preventDefault(); go(`/r/${id}`); } },
      // 이름 아래: 진행 상황 + 상태 칩 한 줄, 그 아래 프로필 사진 + 참여자 이름 한 줄
      h("span", { class: "grow" }, h("b", { class: "room-name" }, s.roomName || "회고 방"), date,
        h("span", { class: "room-line" }, sub, chip), h("span", { class: "room-foot" }, avas, who)),
      h("span", { class: "chev", "aria-hidden": "true" }, icon.back(18))));
  // 방마다 지금 상태를 가볍게 불러와 채워요
  api({ id }, { roomId: id }).then((v) => {
    if (v.preview) { sub.textContent = "이 기기에서 다시 들어가야 해요"; return; }
    const st = summarize(v);
    // 참여한 사람 이름: 나를 맨 앞에(나), 세 명까지 보이고 나머지는 "외 n명"
    const names = [...v.members].sort((a, b) => (b.id === v.me.id) - (a.id === v.me.id)).map((m) => (m.id === v.me.id ? `${m.name}(나)` : m.name));
    who.textContent = names.length > 3 ? `${names.slice(0, 3).join(", ")} 외 ${names.length - 3}명` : names.join(", ");
    who.title = names.join(", ");
    sub.textContent = st.recapText || `내 답 ${st.mine}/10`;
    const at = v.room && v.room.meetAt;
    if (at) { date.hidden = false; date.replaceChildren(icon.calendar(14), h("span", {}, `${when(at)} 모임`)); }
    avas.replaceChildren(...v.members.slice(0, 3).map((m) => buddyIcon(m.look, 2)));
    avas.classList.toggle("many", v.members.length > 1);
    chip.hidden = false; chip.textContent = st.chip.text; chip.className = "chip" + (st.chip.cls ? " " + st.chip.cls : "");
    const todo = st.todo, myCredits = { canView: st.credits };
    if (report) report({ todo, credits: myCredits && myCredits.canView ? 1 : 0 });
  }).catch(() => {
    // 목록의 상태 조회가 실패해도 서버가 복구되면 같은 참여 열쇠로 다시 열 수 있어요.
    sub.textContent = "방 정보를 불러오지 못했어요. 다시 열어 주세요.";
  });
  return li;
}

// 오른쪽 아래 + 버튼: 누르면 "방 만들기 / 초대 링크로 들어가기" 메뉴가 열려요
function fab(aboveTabs) {
  const item = (ico, label, fn) => h("button", { type: "button", role: "menuitem", onclick: () => { close(); fn(); } }, ico, label);
  const menu = h("div", { class: "fab-menu surface", role: "menu", "aria-label": "추가", hidden: true },
    item(icon.plus(18), "방 만들기", createSheet),
    item(icon.external(18), "초대 링크로 들어가기", linkSheet));
  const btn = h("button", { class: "fab", type: "button", "aria-label": "추가", "aria-haspopup": "menu", "aria-expanded": "false", onclick: () => (menu.hidden ? open() : close()) }, icon.plus(28));
  const wrap = h("div", { class: "fab-wrap" + (aboveTabs ? " above-tabs" : "") }, menu, btn);
  const onDoc = (e) => { if (!wrap.contains(e.target)) close(); };
  const onKey = (e) => { if (e.key === "Escape") { close(); btn.focus(); } };
  function open() { menu.hidden = false; btn.setAttribute("aria-expanded", "true"); btn.classList.add("on"); document.addEventListener("click", onDoc); document.addEventListener("keydown", onKey); menu.querySelector("button").focus(); }
  function close() { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.classList.remove("on"); document.removeEventListener("click", onDoc); document.removeEventListener("keydown", onKey); }
  return wrap;
}

/* 방 설정(방장만): 질문 주기와 모임 시간을 바꿔요. 이미 열린 카드는 그대로 열려 있고, 남은 카드만 새 주기로 열려요 */
const CAD_NOTE = { day: "하루에 한 장씩 열려요. 모임 날이 가까우면 그 전에 다 열리게 간격을 줄여요.", "3h": "3시간마다 한 장씩 열려요.", all: "남은 카드가 한꺼번에 열려요. 모임 직전에 좋아요." };
// 모임(공개) 시간 규칙: 서버(api/room.js)와 같이 「10분 뒤부터 90일 안」. 화면에도 미리 알려 주고, 벗어나면 만들기 전에 막아요
const MEET_MIN_MS = 10 * 60e3, MEET_MAX_MS = 90 * 86400e3;
const MEET_RULE = "지금부터 10분 뒤 ~ 90일 안의 시간으로 정할 수 있어요.";
const meetLocal = (ms) => toLocalInput(new Date(ms).toISOString());
/** 고른 시간(datetime-local 값)이 규칙을 벗어나면 이유, 괜찮으면 "" */
const meetProblem = (local) => {
  if (!local) return "";
  const t = new Date(local).getTime(), now = Date.now();
  if (Number.isNaN(t)) return "날짜를 다시 골라 주세요.";
  if (t < now + MEET_MIN_MS) return "지금부터 10분 뒤 이후로 골라 주세요.";
  if (t > now + MEET_MAX_MS) return "오늘부터 90일 안으로 골라 주세요.";
  return "";
};
const toLocalInput = (iso) => { if (!iso) return ""; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
function settingsSheet() {
  if (!view || !view.me.isHost) return;
  const v = view, now = Date.parse(v.now), rv = v.recapReveal;
  const opened = v.cards.filter((c) => c.open).length;
  const f = { cadence: v.room.cadence, meetAt: toLocalInput(v.room.meetAt) };
  const s = sheet({ title: "방 설정", sub: "방장만 바꿀 수 있어요. 바꾸면 방 사람들 화면에도 바로 반영돼요.", onClose: () => { openField = null; } });
  const cadNote = h("p", { class: "field-desc" }, CAD_NOTE[f.cadence]);
  const cad = h("div", { class: "tabs", role: "tablist", "aria-label": "질문 주기" },
    [["day", "하루에 한 장"], ["3h", "3시간마다"], ["all", "한 번에 모두"]].map(([k, label]) => h("button", {
      type: "button", role: "tab", "aria-selected": String(k === f.cadence),
      onclick: (e) => { f.cadence = k; cad.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b === e.currentTarget))); cadNote.textContent = CAD_NOTE[k]; },
    }, label)));
  const meet = h("input", { class: "input", type: "datetime-local", id: "s-meet", min: meetLocal(Date.now() + MEET_MIN_MS + 60e3), max: meetLocal(Date.now() + MEET_MAX_MS), value: f.meetAt, oninput: (e) => { f.meetAt = e.target.value; } });
  const err = h("p", { class: "form-error", role: "alert", hidden: true });
  const save = h("button", { class: "btn lg primary block", type: "button", onclick: async () => {
    err.hidden = true;
    const body = { action: "settings", roomId: v.room.id };
    if (f.cadence !== v.room.cadence) body.cadence = f.cadence;
    const nextMeet = f.meetAt ? new Date(f.meetAt).toISOString() : null;
    if ((nextMeet || null) !== (v.room.meetAt || null) && !(nextMeet && v.room.meetAt && Date.parse(nextMeet) === Date.parse(v.room.meetAt))) body.meetAt = nextMeet;
    if (body.cadence === undefined && body.meetAt === undefined) { s.close(); return; }
    const bad = body.meetAt ? meetProblem(f.meetAt) : "";
    if (bad) { err.textContent = bad; err.hidden = false; return; }
    if (save.disabled) return; // 두 번 눌림 막기
    save.disabled = true; save.textContent = "바꾸는 중…";
    try {
      await api(null, { roomId: v.room.id, body });
      track("room_settings");
      s.close(); await refresh(); toast("방 설정을 바꿨어요");
    } catch (x) { err.textContent = x.message; err.hidden = false; save.disabled = false; save.textContent = "바꾸기"; }
  } }, "바꾸기");
  s.body.append(...[ // 숨긴 칸(null)은 빼고 붙여요
    QNA_HIDDEN ? null : h("div", { class: "field" }, h("label", {}, "질문 주기"), cad, cadNote),
    QNA_HIDDEN ? null : h("p", { class: "settings-note" }, opened >= v.cards.length ? "카드 10장이 이미 모두 열렸어요. 주기를 바꿔도 지금 화면은 그대로예요."
      : `지금 열린 카드 ${opened}장은 그대로 열려 있고, 남은 ${v.cards.length - opened}장이 바꾼 때부터 새 주기로 열려요.`),
    h("div", { class: "field" }, h("label", { for: "s-meet" }, QNA_HIDDEN ? "Recap 공개 시간 " : "모임 시간 ", h("span", { class: "muted" }, "(선택)")), meet,
      h("p", { class: "field-desc" }, QNA_HIDDEN ? "이 시간이 되면 방 친구들이 올린 Recap이 한꺼번에 열려요. 그 전에는 각자 자기 것만 볼 수 있어요." : "모임 시간이 되면 모두의 엔딩 크레딧과 파티 방이 열려요.", " ", MEET_RULE),
      v.room.meetAt ? h("button", { type: "button", class: "btn ghost sm", onclick: () => { f.meetAt = ""; meet.value = ""; } }, QNA_HIDDEN ? "공개 시간 지우기" : "모임 시간 지우기") : null),
    err, save, openFieldOf(v, () => s.close())].filter(Boolean));
}
// 설정 창을 연 뒤에 내 Recap이 올라가도(자동 업로드) 「지금 모두 공개」가 꺼진 채 남지 않게, refresh 가 이 칸을 다시 그려요
function openFieldOf(v, close) {
  const rv = v.recapReveal;
  const el = rv && !rv.open ? recapOpenField(v, rv, close) : null;
  openField = el && { el, close };
  return el;
}

/* ---------- 방 만들기: 풀 페이지, 한 단계에 하나씩 (방 이름 → 내 별명 → 카드 주기 → 모임 날짜) ---------- */
function createSheet() { go("/?new=1"); } // 예전 이름 그대로 불러도 방 만들기 페이지로 가요
const CREATE_NOTE = { day: "10일 동안 매일 한 장씩 열려요. 모임 날이 가까우면 그 전에 다 열리게 간격을 줄여요.", "3h": "3시간마다 한 장씩, 하루 반이면 다 열려요.", all: "10장이 한꺼번에 열려요. 모임 직전에 만들 때 좋아요." };
function createView() {
  stopPoll(); view = null; roomStage = null; xmasRoom = null; tadaRoom = null; curTab = null;
  document.title = "방 만들기 · 그로잇";
  const f = { name: "", nick: myNick(), cadence: "day", meetAt: "" };
  // 단계마다 위에 질문에 맞는 그림(초대 링크 페이지처럼: 그림 → 제목 → 설명 → 입력). 지금은 있는 그림을 임시로 써요
  const pic = (src, w, h2) => () => h("img", { src, alt: "", width: String(w), height: String(h2) });
  const STEPS = [
    { key: "name", q: "방 이름을 지어 주세요", sub: "친구들이 초대 링크에서 이 이름을 봐요.", need: () => f.name.trim(), art: pic("/recap/img/onboarding/invite-envelope.png", 168, 122),
      body: () => {
        const input = h("input", { class: "input lg", id: "c-name", maxlength: "20", placeholder: "예: 2026 우리 송년회", autocomplete: "off", value: f.name, oninput: (e) => { f.name = e.target.value; sync(); } });
        return [input, h("div", { class: "chip-row cf-suggest" }, ["2026 우리 송년회", "대학 동기 신년회", "동네 친구 연말 회고"].map((t) => h("button", { type: "button", class: "chip", onclick: () => { input.value = f.name = t; sync(); input.focus(); } }, t)))];
      } },
    { key: "nick", q: "이 방에서 쓸 내 별명은요?", sub: "친구들이 알아볼 이름이면 충분해요.", need: () => f.nick.trim(), art: () => buddyIcon(myLook(), 6),
      body: () => [h("input", { class: "input lg", id: "c-nick", maxlength: "12", placeholder: "예: 서연", autocomplete: "nickname", value: f.nick, oninput: (e) => { f.nick = e.target.value; sync(); } })] },
    { key: "cadence", q: "카드는 얼마나 자주 열릴까요?", sub: "회고 질문 카드 10장이 이 간격으로 하나씩 열려요.", need: () => true, art: pic("/recap/img/onboarding/invite-envelope-closed.png", 150, 109),
      body: () => {
        const opts = [["day", "하루에 한 장", "📅"], ["3h", "3시간마다", "⏱️"], ["all", "한 번에 모두", "🎁"]];
        const list = h("div", { class: "cf-opts", role: "radiogroup", "aria-label": "카드가 열리는 주기" }, opts.map(([k, label, emo]) => h("button", {
          type: "button", role: "radio", class: "cf-opt", "aria-checked": String(k === f.cadence),
          onclick: () => { f.cadence = k; list.querySelectorAll(".cf-opt").forEach((b, i) => b.setAttribute("aria-checked", String(opts[i][0] === k))); },
        }, h("span", { class: "cf-emo", "aria-hidden": "true" }, emo), h("span", { class: "grow" }, h("b", {}, label), h("small", {}, CREATE_NOTE[k])))));
        return [list];
      } },
    { key: "meet", q: QNA_HIDDEN ? "Recap은 언제 함께 열어 볼까요?" : "모임 날짜가 정해졌나요?", sub: QNA_HIDDEN ? "정한 시간에 방 친구들의 Recap이 한꺼번에 열려요. 비워 두면 방에서 방장이 나중에 정하거나 바로 열 수 있어요." : "정하면 그 시간에 모두의 엔딩 크레딧이 한꺼번에 열려요. 비워 두면 카드 5장을 채운 사람부터 열려요.", need: () => !meetProblem(f.meetAt), optional: true, art: pic("/recap/img/rooms/empty-candle.png", 144, 114),
      body: () => {
        // 날짜 고르기는 기기마다 OS 기본 화면으로 열려요(iOS 휠 · 안드로이드 달력 대화상자 · PC 브라우저 달력).
        // 보이는 칸은 고른 날짜를 "12월 24일 (목) 오후 1:00"처럼 보여 주고, 실제 입력 칸은 투명하게 그 위를 덮어요
        const fmt = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" });
        const label = h("span", { class: "cf-date-text" });
        const clear = h("button", { type: "button", class: "cf-date-clear", onclick: () => { input.value = ""; f.meetAt = ""; paint(); sync(); } }, "날짜 지우기");
        // 정할 수 있는 범위(10분 뒤 ~ 90일 안)를 늘 보여 주고, 벗어난 시간을 고르면 그 자리에서 빨갛게 알려 줘요
        const rule = h("p", { class: "cf-date-rule", role: "status" });
        const paint = () => {
          const d = f.meetAt ? new Date(f.meetAt) : null;
          label.textContent = d && !Number.isNaN(d.getTime()) ? fmt.format(d) : "날짜와 시간 고르기";
          wrap.classList.toggle("set", !!f.meetAt); clear.hidden = !f.meetAt;
          const bad = meetProblem(f.meetAt);
          rule.textContent = bad || MEET_RULE; rule.classList.toggle("bad", !!bad); wrap.classList.toggle("bad", !!bad);
        };
        const input = h("input", { class: "cf-date-input", type: "datetime-local", id: "c-meet", min: meetLocal(Date.now() + MEET_MIN_MS + 60e3), max: meetLocal(Date.now() + MEET_MAX_MS), value: f.meetAt, "aria-label": "모임 날짜와 시간",
          onclick: () => { try { input.showPicker(); } catch { /* 지원하지 않으면 기본 동작 그대로 */ } },
          oninput: () => { f.meetAt = input.value; paint(); sync(); }, onchange: () => { f.meetAt = input.value; paint(); sync(); } });
        const wrap = h("label", { class: "cf-date", for: "c-meet" }, h("span", { class: "cf-date-ico", "aria-hidden": "true" }, "📅"), label, input);
        paint();
        return [wrap, rule, clear];
      } },
  ];
  if (QNA_HIDDEN) STEPS.splice(STEPS.findIndex((x) => x.key === "cadence"), 1); // 회고 질문을 숨겨 둔 동안은 카드 주기를 묻지 않아요(하루에 한 장)
  let i = 0;
  const bar = h("i", {});
  const count = h("span", { class: "cf-count" });
  const box = h("section", { class: "cf-step", "aria-live": "polite" });
  const err = h("p", { class: "form-error", role: "alert", hidden: true });
  const next = h("button", { type: "button", class: "btn lg primary block", onclick: () => advance() });
  function sync() {
    const st = STEPS[i], last = i === STEPS.length - 1;
    next.disabled = !st.need();
    next.textContent = last ? (f.meetAt ? "방 만들고 초대 링크 받기" : "날짜 없이 방 만들기") : "다음";
  }
  function draw(dir = 0) {
    const st = STEPS[i];
    bar.style.width = `${((i + 1) / STEPS.length) * 100}%`;
    count.textContent = `${i + 1} / ${STEPS.length}`;
    err.hidden = true;
    box.className = "cf-step" + (dir ? (dir > 0 ? " in-r" : " in-l") : "");
    box.replaceChildren(h("div", { class: "cf-art cf-art-" + st.key, "aria-hidden": "true" }, st.art()), h("h1", {}, st.q), h("p", { class: "cf-sub" }, st.sub), ...st.body());
    sync();
    setTimeout(() => box.querySelector("input")?.focus({ preventScroll: true }), 60);
  }
  function back() { if (i > 0) { i--; draw(-1); } else if (history.length > 1) history.back(); else go("/"); }
  let creating = false;
  async function advance() {
    if (!STEPS[i].need() || creating) return;
    if (i < STEPS.length - 1) { i++; track("create_step_" + STEPS[i].key); return draw(1); }
    creating = true; next.disabled = true; next.textContent = "만드는 중…";
    try {
      const r = await api(null, { body: { action: "create", name: f.name, nick: f.nick, look: myLook(), cadence: f.cadence, meetAt: f.meetAt ? new Date(f.meetAt).toISOString() : null } });
      await saveSeat(r.roomId, { memberId: r.memberId, key: r.key, name: f.nick.trim(), roomName: f.name.trim() });
      lsSet(STARTED, "1");
      track("room_create");
      recapHistory.replaceState(null, "", "/?tab=rooms"); // 뒤로 가면 방 만들기가 아니라 회고 방 목록으로
      go(`/r/${r.roomId}?new=1`);
    } catch (x) { creating = false; err.textContent = x.message; err.hidden = false; sync(); }
  }
  const main = h("main", { class: "create-flow" },
    h("header", { class: "cf-top" },
      h("button", { type: "button", class: "icon-btn", "aria-label": "이전 단계", onclick: back }, icon.back(22)),
      h("div", { class: "cf-progress", "aria-hidden": "true" }, bar), count,
      // 처음 시작하자마자 방부터 만들 필요는 없어요: 건너뛰면 홈으로(방은 나중에 + 버튼이나 회고 방 탭에서 만들어요)
      h("button", { type: "button", class: "cf-skip", onclick: () => { track("create_skip"); go("/"); setTimeout(() => toast("방은 언제든 + 버튼으로 만들 수 있어요"), 300); } }, "건너뛰기")),
    box, err);
  main.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); advance(); } });
  $app.replaceChildren(main);
  setCta(h("div", { class: "cf-cta" }, next)); // 마지막 단계는 날짜를 비워 두면 "날짜 없이 방 만들기"가 돼요
  draw();
}

function linkSheet() {
  const s = sheet({ title: "초대 링크로 들어가기", sub: "친구에게 받은 링크를 붙여 넣어 주세요." });
  let val = "";
  const err = h("p", { class: "form-error", role: "alert", hidden: true });
  const input = h("input", { class: "input", id: "l-link", placeholder: "예: https://…" + recapUrl("/r/AbCd1234"), autocomplete: "off", autocapitalize: "off", spellcheck: "false", oninput: (e) => { val = e.target.value; } });
  s.body.append(h("form", { class: "stack", onsubmit: (e) => {
    e.preventDefault();
    const id = roomIdFromInvite(val);
    if (!id) { err.textContent = "링크를 알아보지 못했어요. 받은 링크를 그대로 붙여 넣어 주세요."; err.hidden = false; return; }
    s.close(); go(`/r/${id}`);
  } },
    h("div", { class: "field" }, h("label", { for: "l-link" }, "초대 링크"), input),
    err, h("button", { class: "btn lg primary block", type: "submit" }, "들어가기")));
  setTimeout(() => input.focus({ preventScroll: true }), 80);
}

/* ---------- 방 ---------- */
async function room(id) {
  if (!seat(id)) {
    const fromList = new URLSearchParams(location.search).get("join") === "1";
    return hasConsent() || fromList ? joinScreen(id) : inviteOnboarding(id);
  }
  if (!view || view.room.id !== id) { $app.replaceChildren(nav(), h("main", {}, h("div", { class: "loading" }, h("div", { class: "spinner" }), "방을 불러오는 중"))); setCta(); }
  try {
    view = await api({ id }, { roomId: id });
    view.clientAt = Date.now();
  } catch (e) {
    return errorScreen(e.message);
  }
  if (view.preview) return joinScreen(id); // 열쇠가 맞지 않으면 미리보기가 와요
  saveSeat(id, { name: view.me.name, roomName: view.room.name });
  // 홈에서 고른 캐릭터가 이 방과 다르면 맞춰 둬요
  if (view.me.look !== myLook()) {
    const look = myLook();
    api(null, { roomId: id, body: { action: "look", roomId: id, look } }).then(refresh).catch(() => {});
    view.me.look = look; const mine = view.members.find((m) => m.id === view.me.id); if (mine) mine.look = look;
  }
  const toRecaps = new URLSearchParams(location.search).get("recaps") === "1"; // 공개 팝업 · 공개 알림에서 왔어요
  if (toRecaps) { markRevealSeen(id); recapHistory.replaceState(null, "", `/r/${id}`); }
  drawRoom();
  startPoll(id);
  if (toRecaps) setTimeout(showRecaps, 250);
  const backCard = new URLSearchParams(location.search).get("card"); // AI 그로롱과 답하고 돌아왔을 때
  if (backCard !== null && view.cards[+backCard]) aiReturnCard = +backCard; // 자동 답하기가 이 카드는 건너뛰게 먼저 표시해요
  if (onPartyPath()) enterParty();
  else if (onTownPath()) enterTown();
  else autoAnswer(id);
  if (new URLSearchParams(location.search).get("draw") === "1") { // 지금 뽑을 수 있을 때만 뽑기 화면을 열어요(아니면 방의 뽑은 질문 목록에서 답해요)
    const ds = drawState(view, Date.parse(view.now));
    if (!ds.has && ds.ready > 0) openGachaPage(false); else recapHistory.replaceState(null, "", `/r/${id}`);
  }
  if (backCard !== null && view.cards[+backCard]) { recapHistory.replaceState(null, "", `/r/${id}`); setTimeout(() => cardSheet(+backCard), 120); }
  if (new URLSearchParams(location.search).get("new") === "1") { recapHistory.replaceState(null, "", `/r/${id}`); inviteSheet(true); }
  if (new URLSearchParams(location.search).get("artdemo") === "1" && view.rq && view.rq.list.length) { // 답 그림 실험 미리보기: 이 기기 화면에서만 공개된 것처럼 꾸며요(서버 데이터는 그대로)
    recapHistory.replaceState(null, "", `/r/${id}`);
    artDemo = (v) => {
      const x = v.rq && v.rq.list[0];
      if (!x) return;
      v.rq.open = true;
      x.mine = x.mine || { text: "회의 때마다 간식 챙겨 오는 다정한 모습을 처음 알았어", reply: null };
      x.canSum = true;
      x.summary = "이번 편지에는 서로의 숨은 모습이 잔뜩 모였어요. 노래 실력, 마감 전날의 침착함, 붕어빵을 머리부터 먹는 습관까지, 다들 가까이 있었기에 알게 된 작은 장면들이에요. 특히 서로를 챙기는 다정함은 여러 편지에서 겹쳐 보였어요. 내년에도 이런 모습들을 더 많이 알아 가요.";
      x.answers = [
        { id: "demo-a", name: "서진", text: "생각보다 노래를 엄청 잘 부른다는 거" },
        { id: "demo-b", name: "도윤", text: "마감 전날 밤에 제일 침착한 사람" },
        { id: "demo-c", name: "민지", text: "붕어빵은 무조건 머리부터 먹는 사람" },
      ];
    };
    artDemo(view);
    rqLetterOpen(view.rq.list[0].i, RQ, false);
  }
  if (new URLSearchParams(location.search).get("fourcut") === "1") { // 팀 편지 v2 네컷 시안 미리보기: 장면은 14개 장면에서 임시로 4개
    recapHistory.replaceState(null, "", `/r/${id}`);
    import("./four-cut.js").then((m) => m.openFourCut({ room: view.room.name, date: "2026. 12. 25",
      cuts: [{ i: 1, label: "제일 웃겼던 순간" }, { i: 6, label: "같이 한 일 중 최고" }, { i: 5, label: "같이 먹은 최고 메뉴" }, { i: 12, label: "내년에 꼭 같이" }] }));
  }
  if (new URLSearchParams(location.search).get("letters") === "1") rqListOpen(RQ, false); // 편지함 전체 페이지 주소로 왔어요(편지가 같이 있으면 그 위에 편지)
  const letter = new URLSearchParams(location.search).get("letter"); // 홈 편지 알림 · 편지 주소로 왔어요
  if (letter !== null) rqLetterOpen(Number(letter), RQ, false);
}

function errorScreen(msg, title = "방을 열지 못했어요") {
  stopPoll();
  $app.replaceChildren(nav(), h("main", {}, h("div", { class: "surface empty" }, h("b", {}, title), h("p", { class: "muted" }, msg), h("button", { class: "btn secondary", onclick: () => go("/") }, "홈으로"))));
  setCta();
}

async function joinScreen(id) {
  stopPoll();
  $app.replaceChildren(nav(null, "/?tab=rooms"), h("main", {}, h("div", { class: "loading" }, h("div", { class: "spinner" }), "방을 찾는 중")));
  setCta();
  let p;
  try { p = await openRoomInvite(id); }
  catch (e) { if (roomIdFromPath() === id) errorScreen(e.message); return; }
  if (roomIdFromPath() !== id) return;
  if (!p) return errorScreen("방을 찾지 못했어요.");
  document.title = `${p.name} · 그로잇 회고 방`;
  let nickVal = myNick();
  const err = h("p", { class: "form-error", role: "alert", hidden: true });
  const btn = h("button", { class: "btn lg primary block", type: "submit", disabled: p.full ? true : null }, p.full ? "방이 다 찼어요" : "이 별명으로 들어가기");
  async function join(name) {
    btn.disabled = true;
    try {
      const r = await api(null, { body: { action: "join", roomId: id, nick: name, look: myLook() } });
      await saveSeat(id, { memberId: r.memberId, key: r.key, name, roomName: p.name });
      lsSet(STARTED, "1");
      track("room_join");
      if (roomIdFromPath() === id) { view = null; room(id); }
    } catch (x) { err.textContent = x.message; err.hidden = false; btn.disabled = false; }
  }
  const form = h("form", { class: "stack", onsubmit: (e) => {
    e.preventDefault();
    const name = nickVal.trim();
    if (!name) { err.textContent = "별명을 적어 주세요."; err.hidden = false; return; }
    if (hasConsent()) join(name);
    else termsSheet({ onAgree: () => { track("terms_agree"); join(name); } });
  } },
    h("div", { class: "field" }, h("label", { for: "j-nick" }, "내 별명"),
      h("input", { class: "input", id: "j-nick", maxlength: "12", placeholder: "친구들이 알아볼 이름", autocomplete: "nickname", value: nickVal, oninput: (e) => { nickVal = e.target.value; } }),
      h("p", { class: "field-desc" }, "가입은 없어요. 이 폰에 열쇠가 저장돼서, 다음에도 이 폰으로 들어오면 돼요.")),
    err, btn);
  $app.replaceChildren(nav(null, "/?tab=rooms"), h("main", {},
    h("section", { class: "hero" },
      h("p", { class: "eyebrow" }, "회고 방 초대"),
      h("h1", {}, p.name),
      h("p", { class: "sub" }, QNA_HIDDEN ? `${p.members[0] || "친구"}님이 올해를 같이 돌아보자고 초대했어요. 각자 2026 Recap을 만들면 이 방에 자동으로 올라가고, ${p.meetAt ? "공개 시간에" : "방장이 공개하면"} 다 같이 한꺼번에 열어 봐요.`
        : `${p.members[0] || "친구"}님이 올해를 같이 돌아보자고 초대했어요. 카드 10장에 함께 답하고, ${p.meetAt ? "모임 날 서로의 답이 함께 열려요" : "모두 답하면 서로의 답이 열려요"}.`),
      p.meetAt ? h("p", { class: "chip soft meet-chip" }, QNA_HIDDEN ? `Recap 공개 ${when(p.meetAt)}` : `모임 ${when(p.meetAt)} · 이때 엔딩 크레딧이 열려요`) : null),
    h("div", { class: "surface pad" },
      h("p", { class: "muted" }, `지금 ${p.members.length}명이 있어요`),
      h("div", { class: "ava-row" }, p.members.map((n, i) => h("span", { class: "ava-name" }, avatar(n, i, 40), h("span", {}, n)))),
      h("div", { class: "section" }, form))));
  setTimeout(() => document.getElementById("j-nick")?.focus({ preventScroll: true }), 50);
}

// 내 문답 분위기를 방에 올려요(방에 저장된 것과 다를 때만, 방마다 한 번). 갈래 글자와 사주 오행만 보내요
function syncVibe(v) {
  const norm = (x) => (x ? JSON.stringify(Object.keys(x).sort().map((k) => [k, x[k]])) : "null"); // 저장소가 열쇠 순서를 바꿔도 같은 분위기로 봐요
  const gr = gearOf(), mine = cleanVibe({ ...(myVibe() || {}), has: SOURCES.map((x) => x.key).filter((k) => gr[k]) }), meM = v.members.find((m) => m.id === v.me.id); // has: 불러온 데이터 종류(마을 집 안 소품)
  const want = norm(mine), key = `${v.room.id}:${want}`;
  if (want === norm(cleanVibe(meM && meM.vibe)) || vibeSent === key) return;
  vibeSent = key;
  api(null, { roomId: v.room.id, body: { action: "vibe", roomId: v.room.id, vibe: mine } }).then(() => refresh()).catch(() => { vibeSent = ""; });
}
// 방을 누르면: 우리 방 분위기가 누구의 어떤 답으로 꾸며졌는지
function vibeSheet(v, tv) {
  if (document.querySelector(".sheet-back")) return;
  track("room_vibe_open");
  const s = sheet({ title: "우리 방 분위기", sub: vibeLine(tv) || "아직 아무도 연말 결산 문답을 하지 않았어요." });
  const chips = (x) => [x.mood, x.exp, x.praise, x.goal].filter(Boolean).map((t) => h("span", { class: "chip soft" }, t)).concat(x.elem ? [h("span", { class: "chip" }, `${ELEM_LABEL[x.elem]} 기운`)] : []);
  const meNo = !(tv.who.find((w, i) => v.members[i] && v.members[i].id === v.me.id) || {}).vibe;
  s.body.append(...[
    h("ul", { class: "vibe-list" }, tv.who.map((w, i) => h("li", { class: "surface" },
      avatar(w.name, i),
      h("div", { class: "grow" }, h("b", {}, v.members[i] && v.members[i].id === v.me.id ? `${w.name} (나)` : w.name),
        w.vibe ? h("div", { class: "chip-row" }, chips(w.vibe)) : h("p", { class: "muted" }, "아직 문답 전이에요"))))),
    h("p", { class: "muted vibe-note" }, "방 색은 가장 많이 고른 한 단어로 정해요. 두 번째로 많은 한 단어는 오른쪽 벽 색이 돼요. 소품은 경험 · 칭찬 · 목표마다 가장 많이 고른 것이고, 사주 기운마다 소품이 하나씩 놓여요. 직접 쓴 글과 생일은 방에 올라가지 않아요."),
    meNo ? h("button", { type: "button", class: "btn lg primary block", onclick: () => { s.close(); go("/?qna=1"); } }, "연말 결산 문답 하러 가기") : null,
  ].filter(Boolean));
}
// 질문을 숨긴 동안 입체 방 아래 한 줄: 몇 명이 Recap을 올렸는지와 공개 상태
// 방장만(방 설정 안): 공개 전에 모두의 Recap을 지금 열어요
//   · 모두 올렸으면: 「지금 공개」(공개 시간 전에도)
//   · 공개 시간이 지났는데 안 올린 사람이 있으면: 「무시하고 열기」(비상 장치, 기다리지 않고 올린 사람 것부터 열어요)
//   · 그 밖(시간 전 · 다 안 올림): 버튼이 꺼져 있어요
// 공개는 되돌릴 수 없어서 한 번 더 물어봐요(카톡 안 브라우저는 confirm 창이 막힐 수 있어 시트로 물어요). before = 설정 창을 닫고 물어요
function recapOpenField(v, rv, before) {
  const up = (v.recaps || []).length, n = v.members.length, all = up >= n, force = !all && !!rv.waiting;
  const upIds = new Set((v.recaps || []).map((r) => r.id));
  const left = v.members.filter((m) => !upIds.has(m.id)).map((m) => m.name);
  const ask = () => {
    const s = sheet(force
      ? { title: "기다리지 않고 지금 열까요?", sub: `아직 ${left.join(", ")} 님이 Recap을 올리지 않았어요. 지금 열면 올린 ${up}명의 Recap이 먼저 열리고, 나중에 올리는 친구 것은 올리는 즉시 보여요. 다시 잠글 수 없어요.` }
      : { title: "지금 모두 공개할까요?", sub: `${n}명 모두 올렸어요. 공개하면 방 친구들이 서로의 Recap을 바로 볼 수 있고, 다시 잠글 수 없어요.` });
    const go = h("button", { type: "button", class: "btn lg primary block" }, icon.unlock(18), force ? "무시하고 지금 열기" : "지금 공개하기");
    go.addEventListener("click", async () => {
      go.disabled = true;
      try { await openRecapsNow(v.room.id, { force }); s.close(); toast(force ? `올린 ${up}명의 Recap을 열었어요` : "모두의 Recap을 공개했어요"); await refresh(); } catch (e) { toast(e.message); go.disabled = false; }
    });
    s.body.append(go, h("button", { type: "button", class: "btn lg ghost block", onclick: () => s.close() }, force ? "조금 더 기다리기" : "공개 시간까지 기다리기"));
  };
  const btn = h("button", { type: "button", class: `btn ${force ? "secondary" : "primary"} block`, disabled: !all && !force, onclick: () => { before && before(); setTimeout(ask, 260); } },
    icon.unlock(16), force ? "무시하고 지금 열기" : "지금 모두 공개");
  const desc = all ? `${n}명 모두 올렸어요. 공개 시간 전이라도 지금 열 수 있어요.`
    : force ? `공개 시간이 지났지만 ${left.join(", ")} 님이 아직 안 올렸어요(${up}/${n}명). 기다리지 않고 올린 사람 것부터 열 수 있어요.`
    : `${up}/${n}명이 올렸어요. 모두 올리면 지금 열 수 있고, 공개 시간이 지나면 기다리지 않고 열 수도 있어요.`;
  return h("div", { class: "field rr-open-field" }, h("label", {}, "Recap 지금 열기"), h("p", { class: "field-desc" }, desc), btn);
}

// 공개 팝업: 올린 친구들의 캐릭터와 이름을 보여 줘요
function showRevealPop(v, onGo) {
  const others = (v.recaps || []).filter((r) => r.id !== v.me.id);
  const look = (id) => (v.members.find((m) => m.id === id) || {}).look;
  return revealPopup({ roomId: v.room.id, roomName: v.room.name, names: others.map((r) => r.name), faces: others.map((r) => buddyIcon(look(r.id), 2)), onGo });
}
// 「우리의 Recap」으로 내려가 잠깐 반짝여요(공개 팝업 · 공개 알림에서 들어왔을 때)
function showRecaps() {
  const el = document.querySelector(".room-recaps");
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
  el.classList.add("rv-flash");
  setTimeout(() => confetti({ power: 0.6 }), 450); // 내려가면서 한 번 더 축하
  setTimeout(() => el.classList.remove("rv-flash"), 2400);
}
// 서버 시계 기준 공개 때 → 이 기기 시계(받은 때의 차이만큼 옮겨요)
const revealTarget = (v) => Date.parse(v.recapReveal.at) - (Date.parse(v.now) - (v.clientAt || Date.now()));
// 카운트다운이 0이 되면 다시 불러와 열린 화면으로 바꿔요(서버 시계가 조금 늦으면 몇 번 더 물어요)
async function revealZero(n = 0) {
  if (n === 0) await new Promise((r) => setTimeout(r, 1800)); // 「시간이 됐어요!」 폭죽을 잠깐 보여 주고 다시 불러와요
  await refresh();
  if (view && !(view.recapReveal || {}).open && n < 6) setTimeout(() => revealZero(n + 1), 1500);
}

/* 방 사람 정보: 방 안 캐릭터를 누르면 그 사람 이야기를 보여 줘요(내 캐릭터면 내 정보 바꾸기도).
   이름 · 방장 · Recap을 올렸는지(공개됐으면 바로 보기) · 공개 뒤엔 올해의 단어 · 2027 목표 · 올해의 나 · 둘 다 사주를 올렸으면 나와의 궁합 한 줄 */
function personSheet(id) {
  const v = view;
  if (!v) return;
  const m = v.members.find((x) => x.id === id);
  if (!m) return;
  const me = m.id === v.me.id, rv = v.recapReveal || { open: true };
  const r = (v.recaps || []).find((x) => x.id === m.id) || null;
  const t = (v.traits || {})[m.id] || null;
  const b = BUDDIES[m.look] || BUDDIES[DEFAULT_LOOK];
  track(me ? "room_person_me" : "room_person");
  const s = sheet({ title: me ? "내 정보" : "친구 정보" });
  const row = (k, val) => (val ? h("li", {}, h("small", {}, k), h("b", {}, val)) : null);
  const goalText = t && t.goal ? [t.goal.category, t.goal.text].filter(Boolean).join(" · ") : "";
  const facts = t ? [row("올해의 단어", t.word ? `“${t.word}”` : ""), row("올해의 나", t.praise), row("가장 좋았던 경험", t.exp), row("2027 목표", goalText), row("많이 들은 가수", (t.artists || []).slice(0, 3).join(", "))].filter(Boolean) : [];
  // 사주 궁합: 둘 다 올렸을 때만(사주 섹션과 같은 계산)
  const mine = cleanSaju((v.members.find((x) => x.id === v.me.id) || {}).saju), theirs = cleanSaju(m.saju);
  let match = null;
  if (!me && mine && theirs) {
    const pm = pairMatch(mine, theirs), lines = [];
    if (isNoble(theirs, mine)) lines.push(`${m.name}님은 나의 귀인이에요`);
    if (isNoble(mine, theirs)) lines.push(`나는 ${m.name}님의 귀인이에요`);
    match = h("div", { class: "ps-match" }, h("small", {}, "나와의 사주 궁합"), h("b", {}, pm.line), lines.length ? h("p", {}, lines.join(" · ")) : null, h("p", { class: "muted" }, pm.tags.join(" · ")));
  }
  const recapLine = r ? (r.locked ? "Recap을 올렸어요 · 공개되면 함께 볼 수 있어요" : r.yearLine || "Recap을 올렸어요") : me ? "Recap을 만들면 이 방에 올라가요" : "아직 Recap을 올리지 않았어요";
  s.body.append(...[
    h("div", { class: "pf-head" },
      h("span", { class: "pf-art" }, buddyIcon(m.look, 6)),
      h("span", { class: "grow" }, h("b", { class: "pf-name" }, me ? `${m.name} (나)` : m.name),
        h("small", {}, `${b.type ? `${b.groupLabel} · ${b.type} · ` : ""}${b.name}`),
        h("span", { class: "ps-chips" }, m.host ? h("span", { class: "chip soft" }, "방장") : null, theirs ? h("span", { class: "chip soft" }, sajuLabel(theirs)) : null))),
    m.status ? h("p", { class: "ps-status" }, h("small", {}, "지금 상태"), h("b", {}, m.status)) : null,
    h("p", { class: "ps-recap" }, recapLine),
    facts.length ? h("ul", { class: "ps-facts" }, facts) : !rv.open && !me ? h("p", { class: "muted ps-wait" }, "Recap이 공개되면 이 친구의 올해 이야기를 볼 수 있어요.") : null,
    match,
    r && !r.locked ? h("button", { type: "button", class: "btn lg primary block ps-btn", onclick: () => { s.close(); playRoomRecap(v.room.id, { ...r, look: m.look }, { mine: me }); } }, icon.play(18), me ? "내 Recap 보기" : `${m.name}님 Recap 보기`) : null,
    me ? h("button", { type: "button", class: "btn lg secondary block ps-btn", onclick: () => { s.close(); setTimeout(() => profileSheet(() => refresh()), 230); } }, "내 정보 바꾸기") : null].filter(Boolean));
}

/* 지금 내 상태: 회고 방 거실에서 내 캐릭터를 누르면 열려요. 적은 한 줄은 방 친구들에게 내 캐릭터 위 말풍선으로 보여요 */
const STATUS_PICKS = ["Recap 만드는 중", "연말 휴가 중", "모임만 기다리는 중", "오늘도 열일 중", "감기 조심 중"];
function statusSheet() {
  const v = view;
  if (!v) return;
  const id = v.room.id, cur = (v.members.find((m) => m.id === v.me.id) || {}).status || "";
  track("room_status_open");
  const s = sheet({ title: "지금 내 상태" });
  const input = h("input", { class: "input", id: "st-text", maxlength: "40", placeholder: "지금 어떻게 지내요?", autocomplete: "off", value: cur });
  const save = async (text) => {
    try {
      await api(null, { roomId: id, body: { action: "status", roomId: id, text } });
      track(text ? "room_status_set" : "room_status_clear");
      s.close(); toast(text ? "상태를 바꿨어요" : "상태를 지웠어요"); refresh();
    } catch (e) { toast(e.message || "저장하지 못했어요. 잠시 뒤 다시 해 주세요."); }
  };
  // 글칸 · 추천 상태 아래에 액션 버튼 두 개를 나란히: [상태 지우기] [저장]. 지울 상태가 없으면 저장만 넓게
  s.body.append(h("form", { class: "st-form", onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (t) save(t); else input.focus(); } },
    input,
    h("div", { class: "st-picks" }, STATUS_PICKS.map((t) => h("button", { type: "button", class: "chip soft", onclick: () => { input.value = t; input.focus(); } }, t))),
    h("div", { class: "st-actions" },
      cur ? h("button", { type: "button", class: "btn lg secondary", onclick: () => save("") }, "상태 지우기") : null,
      h("button", { type: "submit", class: "btn lg primary" }, "저장")))); // 「내 정보 보기」는 뺐어요(12/10)
  setTimeout(() => input.focus(), 250);
}

function drawRoom() {
  const v = view;
  document.title = `${v.room.name} · 그로잇 회고 방`;
  const now = Date.parse(v.now);
  const ids = v.members.map((m) => m.id);
  const idx = (id) => ids.indexOf(id);
  const myCount = v.cards.filter((c) => c.mine).length;
  const rv = v.recapReveal || { open: true, at: null }; // Recap 공개: 방장이 정한 시간이 지났고 모두 올렸을 때(또는 모두 올린 뒤 방장이 지금 열면) 열려요

  const head = h("section", { class: "room-head" },
    h("div", { class: "row-between room-head-row" }, h("p", { class: "eyebrow" }, QNA_HIDDEN ? `${v.members.length}명` : `${v.room.cadenceLabel} · ${v.members.length}명`)),
    h("h1", {}, v.room.name),
    QNA_HIDDEN ? (rv.open && !(v.recaps || []).length ? h("p", { class: "chip soft meet-chip" }, "🎬 모두의 Recap이 열렸어요") : null) // 공개 배너 · 기다림 카드 · 카운트다운 카드가 같은 걸 보여 줘서 칩은 그때만 빼요(한 화면에 같은 설명은 한 번만)
    : v.room.meetAt ? h("p", { class: "chip soft meet-chip" }, Date.parse(v.room.meetAt) > now ? `모임 ${when(v.room.meetAt)} · ${until(Date.parse(v.room.meetAt) - now)}` : `모임 시간이 됐어요 · 모두의 크레딧이 열렸어요`) : null);

  // 방 사람들이 모여 있는 작은 방. 지금 열린 미션을 다 한 사람은 노래하며 돌아다니고, 아직인 사람은 가만히 서서 "…" 답변 중이에요.
  const openCards = v.cards.filter((c) => c.open);
  const doneAll = (id) => openCards.length > 0 && openCards.every((c) => c.answeredBy.includes(id));
  const cast = v.members.map((m) => ({ id: m.id, name: m.name, look: m.look, me: m.id === v.me.id, mood: !QNA_HIDDEN && openCards.length ? (doneAll(m.id) ? "done" : "todo") : "" }));
  const singing = cast.filter((p) => p.mood === "done").length, typing = cast.filter((p) => p.mood === "todo");
  const board = QNA_HIDDEN ? null : v.cards.map((c) => (c.revealed ? 2 : c.open ? 1 : 0)); // 회고 질문을 숨긴 동안은 카드 보드 대신 액자 · 선반
  const team = teamVibe(v.members); // 모두의 문답 갈래 · 사주 오행으로 방 색과 소품을 정해요
  syncVibe(v);
  if (QNA_HIDDEN) { /* 크리스마스 거실이 무대를 대신해요(drawXmasRoom) */ } else if (!roomStage || roomStage.id !== v.room.id) roomStage = { id: v.room.id, stage: mountStage({ theme: "room", soft: true, people: cast, board, team, onTap: (id) => personSheet(id), onRoom: () => roomTap && roomTap() }) }; // 내 방과 같은 입체 방. 캐릭터를 누르면 그 사람 정보, 방을 누르면 방 꾸밈
  else roomStage.stage.update({ people: cast, board, team });
  const gather = QNA_HIDDEN ? null : h("section", { class: "gather" }, roomStage.stage.el,
    QNA_HIDDEN ? null : h("p", { class: "muted gather-note" }, v.party.open ? "🎄 파티 방이 열렸어요 · 방을 눌러 들어가요" : !openCards.length ? "첫 미션이 열리면 모두 모여요"
      : !typing.length ? `🎵 모두 열린 미션 ${openCards.length}개를 마치고 노래하는 중이에요`
      : `${singing ? `🎵 ${singing}명은 노래하는 중 · ` : ""}💬 ${typing.map((p) => p.name).join(", ")} 답변 중`), // 혼자일 때 초대 안내는 빼요: 초대는 위 오른쪽 버튼으로 해요
    QNA_HIDDEN ? h("button", { type: "button", class: "gather-vibe", onclick: () => roomTap && roomTap() }, `🏠 ${vibeLine(team) || "모두 연말 결산 문답을 하면 방이 꾸며져요"} ›`) : null);

  // 파티 방 입구: 모두 엔딩 크레딧을 완성하면(또는 모임 시간·방장이 열면) 열려요
  const pt = v.party;
  // 파티 방 안내는 방 화면에 늘 두지 않고, 입체 방(캐릭터든 방이든)을 누르면 아래 시트로 보여 줘요
  roomTap = () => {
    if (QNA_HIDDEN) return vibeSheet(v, team); // 파티 방은 회고 질문과 같이 숨기고, 방을 누르면 우리 방 분위기를 보여 줘요
    if (document.querySelector(".sheet-back")) return;
    const s = sheet({ title: pt.open ? "파티 방이 열렸어요" : "파티 방",
      sub: pt.open ? "우리 답으로 꾸며진 3D 거실에서 같이 놀아요."
        : v.room.meetAt ? `모임 시간에 열려요 · 지금 ${pt.done}/${pt.total}명이 크레딧을 완성했어요`
        : `모두 엔딩 크레딧을 완성하면 열려요 · ${pt.done}/${pt.total}명 완성` });
    s.body.append(h("div", { class: "party-sheet-art" + (pt.open ? " open" : ""), "aria-hidden": "true" }, "🎄"),
      pt.open ? h("button", { class: "btn lg primary block", onclick: () => { s.close(); go(`/r/${v.room.id}/party`); } }, "들어가기")
      : v.me.isHost ? h("button", { class: "btn lg secondary block", onclick: async (e) => {
          const btn = e.currentTarget; btn.disabled = true;
          try { await api(null, { roomId: v.room.id, body: { action: "party_open", roomId: v.room.id } }); track("party_open"); toast("파티 방을 열었어요"); s.close(); await refresh(); } catch (x) { toast(x.message); btn.disabled = false; }
        } }, icon.unlock(18), "방장으로 지금 열기")
      : h("p", { class: "muted party-sheet-lock" }, icon.lock(16), "아직 잠겨 있어요"));
  };


  const credits = h("section", { class: "section" },
    h("h2", { class: "section-title" }, "엔딩 크레딧"),
    h("p", { class: "muted section-desc" }, v.room.meetAt
      ? `모임 시간(${when(v.room.meetAt)})에 모두의 크레딧이 한꺼번에 열려요.`
      : "카드 5장을 채우면 열려요. 더 채울수록 길어지고, 10장을 다 채우면 완성판이에요. 친구 크레딧은 내 5장도 채워야 볼 수 있어요."),
    h("ul", { class: "credit-list" }, v.credits.map((c) => h("li", { class: "surface" },
      avatar(c.name, idx(c.id)),
      h("div", { class: "grow" }, h("b", {}, c.id === v.me.id ? `${c.name} (나)` : c.name),
        h("p", { class: "muted" }, c.available ? (c.canView ? (c.full ? "완성판 크레딧이 열렸어요" : `크레딧이 열렸어요 · ${c.count}/10장, 더 채우면 길어져요`) : "내 카드 5장을 채우면 볼 수 있어요")
          : c.reason === "meet" ? `${until(Date.parse(v.room.meetAt) - now)} 열려요` : c.reason === "empty" ? "답한 카드가 없어요" : `크레딧까지 ${c.left}장 남았어요`)),
      c.canView ? h("button", { class: "btn sm primary", onclick: () => openCredits(c.id) }, icon.play(14), "보기") : h("span", { class: "lock-ico" }, icon.lock(18))))));

  // 우리의 Recap: 각자 만든 Recap 영상을 이 방 친구들끼리만 봐요(올리고 내리는 건 각자). 나를 맨 위에
  const shared = new Map((v.recaps || []).map((r) => [r.id, r]));
  const job = myRecapJob();
  const order = [...v.members].sort((a, b) => (b.id === v.me.id) - (a.id === v.me.id));
  const allUp = !rv.open && v.members.length > 0 && (v.recaps || []).length >= v.members.length; // 공개 전에 모두 올렸어요(이제 열 수 있어요)
  if (allUp) cheerAllUp(v.room.id);
  const upN = (v.recaps || []).length;
  const tadaNow = rv.open && upN && tadaRoom !== v.room.id; // 🎉 흔들림은 방에 들어올 때 한 번만(새로 그릴 때마다 다시 흔들리지 않게)
  const recapSec = h("section", { class: `section room-recaps${rv.open ? " rv-opened" : ""}` },
    // 공개되면 배너 대신 이 제목 · 설명이 공개 소식으로 바뀌어요
    rv.open && upN ? h("h2", { class: "section-title rv-open-title" }, h("span", { class: "rv-open-emoji" + (tadaRoom !== v.room.id ? " tada" : ""), "aria-hidden": "true" }, "🎉"), h("span", {}, "Recap이 ", h("mark", {}, "공개"), "됐어요")) : h("h2", { class: "section-title" }, "우리의 Recap"),
    h("p", { class: "muted section-desc" }, rv.open && upN ? (upN >= v.members.length ? `${upN}명 모두의 2026 Recap이 열렸어요. 하나씩 같이 봐요.` : `${upN}명의 2026 Recap이 열렸어요. 나중에 올리는 친구 것도 바로 보여요.`)
      : rv.open ? "각자 만든 2026 Recap을 이 방 친구들끼리만 봐요. Recap을 만들면 자동으로 올라와요."
      : rv.waiting || rv.at ? "각자 2026 Recap을 만들면 이 방에 자동으로 올라가요. 공개 전에는 내 것만 볼 수 있어요." // 언제 · 누구를 기다리는지는 아래 카드가 보여 줘요
      : "각자 2026 Recap을 만들면 이 방에 자동으로 올라가요. 방장이 공개 시간을 정하고, 그 시간이 지나 모두 올라오면 한꺼번에 열려요. 그 전에는 내 것만 볼 수 있어요."),
    rv.waiting ? waitCard(v, { onPush: refresh }) : !rv.open && rv.at ? countdownCard(v, revealTarget(v), { onPush: refresh }) : null,
    rv.waiting && v.me.isHost ? h("p", { class: "muted rr-host-hint" }, "방장은 오른쪽 위 ⚙ 방 설정에서 기다리지 않고 열 수 있어요.")
      : allUp && v.me.isHost ? h("p", { class: "muted rr-host-hint" }, "방장은 오른쪽 위 ⚙ 방 설정에서 지금 바로 열 수도 있어요.") : null,
    h("ul", { class: "credit-list" }, order.map((m) => {
      const r = shared.get(m.id), me = m.id === v.me.id;
      const desc = r ? (r.locked ? (rv.waiting ? "올렸어요 · 모두 올리면 열려요" : rv.at ? `올렸어요 · ${until(Date.parse(rv.at) - now)} 열려요` : "올렸어요 · 공개되면 열려요") : (r.yearLine || "Recap을 올렸어요"))
        : me ? ({ making: "이 방에 올릴 Recap을 만드는 중 · 완성되면 올라가요", ready: "완성됐어요 · 곧 이 방에 올라가요" }[myRecapState(v.room.id)] || "이 방에 올릴 Recap을 만들어 주세요")
        : rv.open ? "아직 올리지 않았어요" : "아직 올리지 않았어요 · 모두 이 친구를 기다려요";
      const see = r && r.locked ? h("span", { class: "lock-ico" }, icon.lock(18))
        : r ? h("button", { type: "button", class: "btn sm primary", onclick: () => playRoomRecap(v.room.id, { ...r, look: m.look }, { mine: me }) }, icon.play(14), "보기") : null;
      return h("li", { class: "surface" + (r ? "" : " rr-none") },
        h("span", { class: "rr-face", "aria-hidden": "true" }, buddyIcon(m.look, 2)), // 이름 첫 글자 대신 각자 캐릭터 얼굴
        h("div", { class: "grow" }, h("b", {}, me ? `${m.name} (나)` : m.name), h("p", { class: "muted" }, desc)),
        h("div", { class: "rr-acts" }, see, me ? myRecapActions(v.room.id, r || null, refresh, (fresh) => {
          // 다른 방에 올린 Recap이 이 폰에 남아 있으면 목록 창에서 고르게 하고, 없으면 바로 만들러 가요
          const map = recapRooms(), here = map[v.room.id] && map[v.room.id].job;
          if (upRooms().some((id) => id !== v.room.id && map[id].job !== here)) return recapSheet({ room: v.room, fresh, onChange: refresh });
          track(fresh ? "room_recap_remake" : "room_recap_make"); go(`/?reels=1&room=${encodeURIComponent(v.room.id)}${fresh ? "&new=1" : ""}`);
        }) : null));
    })));

  const navRight = h("div", { class: "nav-right" },
    v.me.isHost ? h("button", { class: "icon-btn", "aria-label": "방 설정", onclick: () => settingsSheet() }, icon.gear(20)) : null,
    h("button", { class: "btn sm secondary", onclick: () => inviteSheet(false) }, icon.share(16), "초대"));
  const sajuSec = sajuSection(v, { refresh, goSaju: () => go("/?qna=1&q=saju&from=my") }); // 우리 방 사주 궁합(누가 누구의 귀인인지)
  // Recap 마을(3D): 공개돼서 마을이 생기면 화면 아래에 떠 있는 버튼으로 늘 보여요
  const townBtn = rv.open && (v.recaps || []).length ? h("button", { type: "button", class: "btn lg block rv-town", onclick: () => { track("town_open"); goTown(); } }, "Recap 마을 입장하기") : null;
  if (tadaNow) tadaRoom = v.room.id;
  const rqSec = rqSection(v, RQ); // 방 질문(썸원처럼): 하루 한 질문, 답은 방 벽 액자로(Recap 에는 안 섞어요)
  if (QNA_HIDDEN) drawXmasRoom(v, rv, navRight, [recapSec, rqSec, sajuSec]); // 팀 테스트: 회고 질문(뽑기 · 뽑은 질문 · 엔딩 크레딧)은 숨기고, 방은 위쪽 1/3쯤의 크리스마스 거실(시안)
  else $app.replaceChildren(nav(navRight, "/?tab=rooms"), h("main", {}, head, drawEntry(v, now), gather, drawnList(v, now), credits, recapSec, sajuSec)); // 방 화면은 B안(회고 캡슐 뽑기)으로 확정했어요
  if (gachaOpen) renderGachaPage(); // 뽑기 화면이 열려 있으면 같이 새로 그려요
  if (!QNA_HIDDEN) roomStage.stage.start();
  if (!rv.open && rv.at && !rv.waiting) startCountdown(revealTarget(v), () => revealZero());
  if (rv.open && !revealSeen(v.room.id)) setTimeout(() => { if (view === v || (view && view.room.id === v.room.id)) showRevealPop(view, showRecaps); }, 400); // 방에서 공개 순간을 맞거나 공개 뒤 처음 들어왔을 때
  const mineDone = v.credits.find((c) => c.id === v.me.id);
  setCta(!QNA_HIDDEN && mineDone && mineDone.canView ? h("button", { class: "btn lg primary block", onclick: () => openCredits(v.me.id) }, icon.play(18), "내 엔딩 크레딧 보기") : townBtn);
}

/* ---------- 회고 방(시안): 위쪽 1/3쯤에 크리스마스 거실, 그 아래로 Recap 목록 · 사주 궁합 ----------
   3D 마을이 따로 있어서 방은 작게 보여 줘요. 방 정보를 새로 받아도 거실(그로롱 자리)은 그대로예요. */
const RQ = { getView: () => view, refresh: () => refresh() };
function drawXmasRoom(v, rv, navRight, parts) {
  const frame = null; // 벽난로 위 편지 액자는 뺐어요(12/10). 편지는 방 아래 편지함 · 마을 우체통 · 홈 편지로 열어요
  const cast = v.members.map((m) => ({ id: m.id, name: m.name, look: m.look, me: m.id === v.me.id, say: m.status || "" })); // say: 캐릭터 위 말풍선(지금 내 상태)
  const hung = (v.recaps || []).map((r) => r.id); // Recap을 올린 사람 = 트리에 오너먼트가 달린 사람
  if (!xmasRoom || xmasRoom.id !== v.room.id) {
    const stage = mountXmasRoom({ roomId: v.room.id, members: v.members, people: cast, hung, open: rv.open, frame, onTap: (id, what) => (what === "char" && view && id === view.me.id ? statusSheet() : personSheet(id)), onItem: (it) => toast(`${it.name}의 ${it.label}`) });
    xmasRoom = { id: v.room.id, stage };
  } else xmasRoom.stage.update({ members: v.members, people: cast, hung, open: rv.open, frame });
  const nv = nav(navRight, "/?tab=rooms"); nv.classList.add("xr-nav", "nav-over"); nv.classList.toggle("on-light", !!xmasRoom.stage.mood.light); // 밝은 벽지 방은 상단 바 글자를 어둡게 // 방 위에서는 상단 바를 투명하게, 방을 지나 내려가면 원래 바탕으로
  if (!xrScrollOn) { xrScrollOn = true; addEventListener("scroll", xrNavBg, { passive: true }); }
  nv.insertBefore(h("p", { class: "nav-title xr-title" }, v.room.name, h("small", {}, `${v.members.length}명`)), navRight);
  $app.replaceChildren(nv, h("main", {}, xmasRoom.stage.el, ...parts.filter(Boolean)));
  xmasRoom.stage.start(); xrNavBg();
}
let xrScrollOn = false;
function xrNavBg() {
  const nv = document.querySelector(".nav.xr-nav"), room = xmasRoom && xmasRoom.stage.el;
  if (nv && room && room.isConnected) nv.classList.toggle("nav-over", room.getBoundingClientRect().bottom > nv.offsetHeight + 8);
}

/* ---------- B안: 회고 캡슐 뽑기 (뽑기 → 확인 → 회고 질문 → 답 올리기) ----------
   열렸는데 아직 답하지 않은 카드 중 하나가 캡슐로 나와요. 뽑은 캡슐은 답할 때까지 이 기기에 남아서, 다시 뽑아 바꿀 수 없어요.
   기계·캡슐 그림은 모두 여기서 직접 그려요. */
const CAPSULE = ["#ff8a5b", "#4aa3ff", "#bbf451", "#ff7eb6", "#ffd84d", "#c58bff", "#45d6c0", "#f06a6a", "#7ccf00", "#ffb347"];
// 카드 순서: 서버가 정한 여는 순서(slot) — 데이터를 불러올 수 있는 카드(AI·카톡·사진첩·캘린더…) 먼저, 직접 쓰는 카드는 나중
const slotOf = (c) => (Number.isInteger(c.slot) ? c.slot : c.i);
const noOf = (c) => slotOf(c) + 1;
const bySlot = (cards) => [...cards].sort((a, b) => slotOf(a) - slotOf(b));
const gachaKey = (roomId) => (roomId ? `growit-room-gacha:${roomId}` : "");
function machineSvg(left) {
  // 유리 구슬 안의 캡슐: 남은 수만큼(최대 10개) 쌓여 있어요
  const spots = [[100, 104], [78, 98], [122, 98], [90, 82], [112, 80], [68, 80], [132, 78], [100, 62], [80, 62], [120, 60]];
  const caps = spots.slice(0, Math.max(0, left)).map(([x, y], k) => `<g class="cap" style="--k:${k}"><circle cx="${x}" cy="${y}" r="12" fill="${CAPSULE[k % CAPSULE.length]}"/><path d="M${x - 12} ${y} a12 12 0 0 0 24 0z" fill="#ffffff" opacity=".55"/><circle cx="${x - 4}" cy="${y - 5}" r="3" fill="#fff" opacity=".7"/></g>`).join("");
  return `<svg class="machine-svg" viewBox="0 0 200 230" aria-hidden="true">
    <ellipse cx="100" cy="222" rx="70" ry="7" fill="rgba(9,30,60,.18)"/>
    <circle cx="100" cy="84" r="62" fill="rgba(255,255,255,.28)" stroke="#ffffff" stroke-width="4"/>
    <g class="caps">${caps}</g>
    <path d="M54 46 q12 -18 34 -22" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".7"/>
    <path d="M58 28 q42 -22 84 0 q4 8 -6 9 q-36 -12 -72 0 q-10 -1 -6 -9z" fill="#ffffff"/>
    <rect x="70" y="140" width="60" height="12" rx="4" fill="#3d8be0"/>
    <path d="M58 150 h84 l12 62 q1 8 -8 8 h-92 q-9 0 -8 -8z" fill="#4aa3ff"/>
    <path d="M64 156 h72 l9 52 h-90z" fill="#6cb6ff"/>
    <g class="knob"><circle cx="100" cy="176" r="17" fill="#bbf451" stroke="#7ccf00" stroke-width="3"/><rect x="96" y="160" width="8" height="32" rx="4" fill="#7ccf00"/></g>
    <rect x="84" y="198" width="32" height="18" rx="6" fill="#1d5fae"/>
  </svg>`;
}
function capsuleTile(c, v, now, onOpen) {
  const color = CAPSULE[c.i % CAPSULE.length];
  const st = c.mine ? "done" : c.open ? "ready" : "locked";
  const label = c.mine ? c.credit : c.open ? "?" : until(Date.parse(c.openAt) - now);
  return h("button", { type: "button", class: "cap-tile " + st, style: { "--cap": color }, disabled: c.mine ? null : true, onclick: () => onOpen(c.i),
    "aria-label": c.mine ? `${noOf(c)}번 캡슐, ${c.q}, 답했어요` : c.open ? `${noOf(c)}번 캡슐, 아직 안 뽑았어요` : `${noOf(c)}번 캡슐, ${label} 열려요` },
    h("span", { class: "cap-ico", "aria-hidden": "true" }, c.mine ? c.emoji : c.open ? "?" : icon.lock(16)),
    h("span", { class: "cap-name" }, c.mine ? c.credit : c.open ? "뽑을 수 있어요" : `${label} 열려요`));
}
function gachaMachine(v, now) {
  const key = gachaKey(v.room.id);
  let pending = lsGet(key);
  if (pending !== null && pending !== "") { const c = v.cards[+pending]; if (!c || c.mine || !c.open) { lsSet(key, ""); pending = ""; } }
  const ready = v.cards.filter((c) => c.open && !c.mine);
  const left = v.cards.filter((c) => !c.mine).length;
  const nextLocked = nextToOpen(v.cards); // 가장 먼저 열릴 잠긴 캡슐
  const machine = h("div", { class: "machine", html: machineSvg(left) },
    h("span", { class: "machine-buddy", "aria-hidden": "true" }, buddyIcon(v.me.look || 0, 3)));
  const drop = h("span", { class: "drop-capsule", "aria-hidden": "true", hidden: true });
  machine.append(drop);

  const has = pending !== null && pending !== "";
  const btnText = has ? "뽑은 캡슐 열어 보기" : ready.length ? "캡슐 뽑기" : nextLocked ? `다음 캡슐은 ${until(Date.parse(nextLocked.openAt) - now)} 열려요` : "모든 캡슐을 열었어요";
  const btn = h("button", { type: "button", class: "gacha-btn" + (has ? " open-drawn" : ""), disabled: !has && !ready.length ? true : null, onclick: () => (has ? reveal(+pending, false) : draw()) }, btnText);
  // 뽑아 둔 캡슐이 있으면 기계 출구에 그 캡슐이 놓여 있어요(새로 뽑는 게 아니라 열어 보는 것)
  if (has) { drop.hidden = false; drop.classList.add("waiting"); drop.style.setProperty("--cap", CAPSULE[+pending % CAPSULE.length]); }

  function draw() {
    if (!ready.length) return;
    // 뽑는 순서: AI·카톡·사진첩·캘린더(불러올 수 있는 데이터) 차례대로 → 음악·운동·유튜브 중 무작위 → 나머지(직접 쓰기) 무작위
    const firsts = bySlot(ready).filter((c) => c.first);
    const dataLeft = ready.filter((c) => !c.first && c.data);
    const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const pick = firsts[0] || (dataLeft.length ? rnd(dataLeft) : rnd(ready));
    lsSet(key, String(pick.i));
    track("gacha_draw");
    btn.disabled = true;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return reveal(pick.i, true);
    machine.classList.add("spin");
    drop.style.setProperty("--cap", CAPSULE[pick.i % CAPSULE.length]);
    setTimeout(() => { drop.hidden = false; drop.classList.add("go"); }, 700);
    setTimeout(() => reveal(pick.i, true), 1500);
  }
  // fresh: 방금 뽑음(캡슐이 열리는 연출) · 아니면 뽑아 둔 캡슐을 다시 열어 봄(바로 미션 카드)
  function reveal(i, fresh) {
    const c = v.cards[i];
    const me = v.me.look || 0, friends = v.members.filter((m) => m.id !== v.me.id).map((m) => m.look || 0);
    const close = () => { back.remove(); if (!gachaOpen) document.body.classList.remove("lock"); drawRoom(); };
    const card = h("div", { class: "mission reveal-card" },
      h("span", { class: "mission-art-box" }, sceneArt(c.scene, { me, friends })),
      h("span", { class: "mission-body" },
        h("span", { class: "mission-no" }, `MISSION ${String(noOf(v.cards[i])).padStart(2, "0")}`),
        h("span", { class: "mission-q" }, `${c.emoji} ${c.q}`),
        h("span", { class: "mission-hint" }, c.hint)));
    const capsule = h("div", { class: "big-capsule", style: { "--cap": CAPSULE[i % CAPSULE.length] }, "aria-hidden": "true" }, h("i", { class: "cap-top" }), h("i", { class: "cap-bottom" }));
    const back = h("div", { class: "reveal-back", role: "dialog", "aria-modal": "true", "aria-label": `뽑은 미션: ${c.q}` },
      h("div", { class: "reveal-box" },
        h("p", { class: "reveal-title" }, fresh ? "캡슐이 나왔어요!" : "뽑아 둔 미션이에요"),
        fresh ? capsule : null, card,
        h("div", { class: "reveal-actions" },
          h("button", { type: "button", class: "btn lg primary block", onclick: () => { back.remove(); if (!gachaOpen) document.body.classList.remove("lock"); track("gacha_confirm"); cardSheet(i); } }, "확인하고 답하기"),
          h("button", { type: "button", class: "btn ghost block reveal-later", onclick: close }, "나중에 답할게요"))));
    document.body.append(back); document.body.classList.add("lock");
    if (!fresh) back.classList.add("opened");
    requestAnimationFrame(() => requestAnimationFrame(() => back.classList.add("open")));
    if (fresh) setTimeout(() => back.classList.add("opened"), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650);
    setTimeout(() => back.querySelector(".btn.primary")?.focus({ preventScroll: true }), 700);
  }

  const done = v.cards.filter((c) => c.mine).length;
  return h("section", { class: "gacha" },
    h("div", { class: "gacha-sky" },
      h("span", { class: "gacha-snow", "aria-hidden": "true" }),
      h("p", { class: "gacha-eyebrow" }, "2026 연말"),
      h("h2", {}, has ? "뽑아 둔 캡슐이 있어요" : "오늘의 회고 캡슐 뽑기"),
      h("p", { class: "gacha-sub" }, has ? "뽑아 둔 캡슐에 답하면 다음 캡슐을 뽑을 수 있어요" : (v.room.meetAt ? "뽑은 미션에 답하면 모임 날 친구들에게 함께 열려요" : "뽑은 미션에 답하면 방 친구들에게 공유돼요")),
      machine,
      h("span", { class: "gacha-ground", "aria-hidden": "true" })),
    // 캡슐 목록은 10개를 다 열었을 때만 보여 줘요(뽑는 중에는 기계와 버튼에만 집중하게)
    done === v.cards.length ? h("div", { class: "cap-strip", role: "list", "aria-label": `회고 캡슐 ${done}개를 모두 열었어요` }, bySlot(v.cards).map((c) => h("div", { role: "listitem" }, capsuleTile(c, v, now, (i) => cardSheet(i))))) : null,
    h("p", { class: "gacha-tickets" }, h("span", { class: "ticket", "aria-hidden": "true" }, has ? "💊" : "🎟️"), has ? "뽑아 둔 캡슐 " : "지금 뽑을 수 있는 캡슐 ", h("b", {}, `${has ? 1 : ready.length}개`),
      done && done < v.cards.length ? h("button", { type: "button", class: "opened-link", onclick: () => openedSheet(v) }, `열어 본 캡슐 ${done}/10`) : ` · 열어 본 캡슐 ${done}/10`),
    btn);
}
/* 방 안에는 "질문 뽑기" 입구만 두고, 누르면 뽑기 화면이 한 장 가득 열려요(뒤로 가기로 닫혀요) */
let gachaOpen = false, gachaPushed = false;
const nextToOpen = (cards) => cards.filter((c) => !c.open).sort((a, b) => Date.parse(a.openAt) - Date.parse(b.openAt))[0];
function drawState(v, now) {
  const key = gachaKey(v.room.id);
  const pending = lsGet(key);
  const has = pending !== null && pending !== "" && v.cards[+pending] && v.cards[+pending].open && !v.cards[+pending].mine;
  const ready = v.cards.filter((c) => c.open && !c.mine).length;
  const done = v.cards.filter((c) => c.mine).length;
  const nextLocked = nextToOpen(v.cards); // 가장 먼저 열릴 잠긴 캡슐
  return { has, ready, done, nextLocked, text: has ? "뽑은 캡슐이 기다려요" : ready ? `뽑을 수 있는 캡슐 ${ready}개` : nextLocked ? `다음 캡슐은 ${until(Date.parse(nextLocked.openAt) - now)} 열려요` : "모든 캡슐을 열었어요" };
}
/* 방 위 "회고 질문 뽑기" 입구: 지금 뽑을 수 있을 때만 버튼이 켜져요.
   이미 뽑았으면(뽑아 둔 캡슐이 있거나 열린 걸 다 뽑음) 다음 캡슐이 열릴 때까지 남은 시간을 1분마다 세요. */
let drawTimer = 0;
function drawEntry(v, now) {
  clearInterval(drawTimer);
  const st = drawState(v, now);
  const can = !st.has && st.ready > 0;
  const skew = now - Date.now(); // 서버 시각에 맞춰 세요
  const nextAt = st.nextLocked ? Date.parse(st.nextLocked.openAt) : 0;
  const left = () => nextAt - (Date.now() + skew);
  const sub = h("small", {});
  const btn = h("button", { type: "button", class: "btn primary draw-entry-btn", disabled: can ? null : true, onclick: () => { if (can) openGachaPage(true); } });
  const paint = () => {
    const done = `열어 본 캡슐 ${st.done}/${v.cards.length}`;
    if (can) { btn.textContent = "질문 뽑기"; sub.textContent = `뽑을 수 있는 캡슐 ${st.ready}개 · ${done}`; return; }
    if (nextAt) { // 다음 캡슐이 시간이 되면 열려요
      const t = until(left());
      btn.textContent = t;
      sub.textContent = st.has ? `다음 뽑기까지 ${t.replace(/ 뒤$/, "")} · 뽑아 둔 캡슐에 먼저 답해요` : `다음 뽑기까지 ${t.replace(/ 뒤$/, "")} · ${done}`;
      btn.setAttribute("aria-label", `다음 뽑기는 ${t}`);
      return;
    }
    if (st.has) { btn.textContent = "답하면 열려요"; sub.textContent = `뽑아 둔 캡슐에 답하면 다음 캡슐을 뽑아요 · ${done}`; return; }
    btn.textContent = "다 뽑았어요"; sub.textContent = `모든 캡슐을 열었어요 · ${done}`;
  };
  paint();
  if (!can && nextAt) drawTimer = setInterval(() => {
    if (!btn.isConnected) return clearInterval(drawTimer);
    if (left() <= 0) { clearInterval(drawTimer); refresh(); return; } // 시간이 되면 새로 불러와 버튼을 켜요
    paint();
  }, 20e3);
  return h("section", { class: "draw-entry" + (can ? " live" : " wait") },
    h("span", { class: "draw-entry-art", "aria-hidden": "true", html: machineSvg(v.cards.length - st.done) }),
    h("span", { class: "grow" }, h("b", {}, "회고 질문 뽑기"), sub),
    btn);
}
function openGachaPage(push) {
  if (!view) return;
  gachaOpen = true;
  if (push) { recapHistory.pushState(null, "", `/r/${view.room.id}?draw=1`); gachaPushed = true; }
  track("gacha_open");
  renderGachaPage();
}
function closeGachaPage(fromBack) {
  gachaOpen = false;
  document.querySelector(".gacha-page")?.remove();
  document.querySelectorAll(".reveal-back").forEach((x) => x.remove());
  if (!document.querySelector(".sheet-back")) document.body.classList.remove("lock");
  if (!fromBack && view) { if (gachaPushed) history.back(); else recapHistory.replaceState(null, "", `/r/${view.room.id}`); }
  gachaPushed = false;
}
function renderGachaPage() {
  if (!view) return;
  const v = view, now = Date.parse(v.now);
  let page = document.querySelector(".gacha-page");
  const fresh = !page;
  if (fresh) {
    page = h("div", { class: "gacha-page", role: "dialog", "aria-modal": "true", "aria-label": "회고 캡슐 뽑기" });
    document.body.append(page); document.body.classList.add("lock");
  }
  const y = page.scrollTop;
  page.replaceChildren(
    h("header", { class: "gacha-top" },
      h("button", { type: "button", class: "icon-btn gacha-back", "aria-label": "방으로 돌아가기", onclick: () => closeGachaPage(false) }, icon.back(22)),
      h("b", {}, v.room.name),
      h("span", { class: "gacha-top-space" })),
    gachaMachine(v, now));
  page.scrollTop = y;
  if (fresh) setTimeout(() => page.querySelector(".gacha-btn")?.focus({ preventScroll: true }), 60);
}

/* 방 화면의 "뽑은 질문" 목록: 내가 뽑은(답했거나 뽑아 둔) 질문과, 질문마다 방 사람 중 누가 아직 답하지 않았는지.
   답 내용은 보여 주지 않아요. 모임 시간이 있는 방은 모임 날까지 내 답만 볼 수 있어요. */
function drawnList(v, now) {
  const pend = lsGet(gachaKey(v.room.id));
  const pendI = pend !== null && pend !== "" && v.cards[+pend] && v.cards[+pend].open && !v.cards[+pend].mine ? +pend : -1;
  const drawn = [...(pendI >= 0 ? [v.cards[pendI]] : []), ...bySlot(v.cards.filter((c) => c.mine))];
  const before = v.room.meetAt && Date.parse(v.room.meetAt) > now;
  const ready = v.cards.some((c) => c.open && !c.mine);
  const desc = v.room.meetAt
    ? (before ? `모임 날(${when(v.room.meetAt)})까지는 내 답만 볼 수 있어요. 친구들 답은 그날 함께 열려요.` : "모임 날이 됐어요. 누르면 모두의 답을 봐요.")
    : "모두 답하면 서로의 답이 열려요. 누가 아직인지 여기서 봐요.";
  const row = (c) => {
    const waiting = v.members.filter((m) => !c.answeredBy.includes(m.id));
    const done = v.members.length - waiting.length;
    return h("li", {},
      h("button", { type: "button", class: "q-row" + (c.mine ? "" : " todo"), onclick: () => cardSheet(c.i), "aria-label": `${c.q}. ${c.mine ? "내 답 있음" : "아직 답하지 않음"}. ${waiting.length ? `아직 안 한 사람 ${waiting.map((m) => m.name).join(", ")}` : "모두 답했어요"}` },
        h("span", { class: "q-ico", style: { "--cap": CAPSULE[c.i % CAPSULE.length] }, "aria-hidden": "true" }, c.emoji),
        h("span", { class: "grow" },
          h("b", { class: "q-text" }, c.q),
          h("span", { class: "q-people", "aria-hidden": "true" },
            v.members.map((m) => h("span", { class: "q-who" + (c.answeredBy.includes(m.id) ? " done" : "") }, c.answeredBy.includes(m.id) ? icon.check(12) : null, m.id === v.me.id ? "나" : m.name))),
          h("small", { class: "q-state" }, !c.mine ? "뽑아 두고 아직 답하지 않았어요 · 눌러서 답하기"
            : waiting.length ? `${done}/${v.members.length}명 답함 · 아직: ${waiting.map((m) => m.name).join(", ")}` : `모두 답했어요${before ? " · 모임 날 열려요" : ""}`)),
        h("span", { class: "method-go", "aria-hidden": "true" }, icon.back(16))));
  };
  return h("section", { class: "section drawn" },
    h("h2", { class: "section-title" }, "뽑은 질문", drawn.length ? h("span", { class: "count" }, ` ${drawn.length}`) : null),
    h("p", { class: "muted section-desc" }, desc),
    drawn.length ? h("ul", { class: "q-list" }, drawn.map(row))
      : h("p", { class: "surface q-empty muted" }, "아직 뽑은 질문이 없어요. 아래 버튼으로 질문을 뽑아 보세요."),
    // 질문 답하러 가기: 뽑아 둔 질문이 있으면 바로 그 카드로, 없으면 뽑기 화면으로. 더 답할 질문이 없으면 숨겨요
    pendI >= 0 || ready ? h("button", { type: "button", class: "btn lg primary block q-go", onclick: () => (pendI >= 0 ? cardSheet(pendI) : openGachaPage(true)) }, "질문 답하러 가기") : null);
}
// 뽑는 중에 이미 연 캡슐만 따로 보기
function openedSheet(v) {
  const s = sheet({ title: "열어 본 캡슐", sub: `${v.cards.filter((c) => c.mine).length}/10 · 누르면 내 답${v.room.meetAt && Date.parse(v.room.meetAt) > Date.parse(v.now) ? "을 봐요" : "과 친구들 답을 봐요"}` });
  s.body.append(h("div", { class: "opened-list" }, bySlot(v.cards.filter((c) => c.mine)).map((c) => h("button", { type: "button", class: "method", onclick: () => { s.close(); setTimeout(() => cardSheet(c.i), 230); } },
    h("span", { class: "method-ico cap-mini", style: { "--cap": CAPSULE[c.i % CAPSULE.length] }, "aria-hidden": "true" }, c.emoji),
    h("span", { class: "grow" }, h("b", {}, c.credit), h("small", {}, c.mine.text || (c.mine.photo ? "사진 한 장" : ""))),
    h("span", { class: "method-go", "aria-hidden": "true" }, icon.back(16))))));
}

/* ---------- 회고 미션 카드: 위에 그림, 아래에 글. 옆으로 넘겨 보고, 다음 카드가 살짝 보여요 ---------- */
// 그림은 엔딩 크레딧과 같은 픽셀 장면이에요(pixel.js SCENES). 카드마다 한 번만 그려요.
function sceneArt(scene, { me = 0, friends = [], locked = false, scale = 4 } = {}) {
  const c = document.createElement("canvas");
  c.width = PW * scale; c.height = PH * scale; c.className = "mission-art" + (locked ? " locked" : "");
  c.setAttribute("aria-hidden", "true");
  const low = Object.assign(document.createElement("canvas"), { width: PW, height: PH });
  try { (SCENES[scene] || SCENES.meadow)(low.getContext("2d"), 1.4, { me, friends, f: 0 }); } catch { /* 그림 없이 */ }
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(low, 0, 0, c.width, c.height);
  return c;
}

function cardRow(c, v, now) {
  const total = v.members.length;
  let state, cls = "";
  if (!c.open) { state = `${until(Date.parse(c.openAt) - now)} 열려요`; cls = "locked"; }
  else if (!c.mine) { state = c.revealed ? "친구들 답이 열렸어요 · 내 답을 넣으면 보여요" : `${c.answeredBy.length}/${total}명 답함 · 답하기`; cls = "todo"; }
  else if (c.answers) { state = `공개됨 · 답 ${c.answers.length + 1}개 보기`; cls = "open"; }
  else { state = `${c.answeredBy.length}/${total}명 답함 · ${v.room.meetAt ? "모임 날 열려요" : "모두 답하면 열려요"}`; cls = "wait"; }
  return h("li", { class: "card-row " + cls },
    h("button", { class: "card-btn", disabled: c.open ? null : true, onclick: () => cardSheet(c.i), "aria-label": `${noOf(c)}번 카드, ${c.open ? c.q : "잠김"}, ${state}` },
      h("span", { class: "card-n" }, c.mine ? icon.check(16) : String(noOf(c))),
      h("span", { class: "grow" }, h("span", { class: "card-q" }, c.open ? `${c.emoji} ${c.q}` : "아직 잠긴 카드"), h("span", { class: "card-state" }, state)),
      c.open ? null : icon.lock(16)));
}

/* ---------- 내 데이터로 자동 답하기 (홈에서 켠 사람만) ---------- */
const autoDone = new Set(); // 이번 방문에서 이미 해 본 방
async function autoAnswer(id) {
  if (QNA_HIDDEN || !myData().auto || autoDone.has(id) || !view || view.room.id !== id) return; // 카드를 숨긴 동안은 켜 둔 사람도 쉬어요
  autoDone.add(id);
  const todo = view.cards.filter((c) => c.open && !c.mine && c.data && dataItem(c.data) && c.i !== aiReturnCard); // 방금 AI 그로롱과 찾아 온 카드는 내가 보고 올려요
  if (!todo.length) return;
  let n = 0, crisis = false;
  for (const c of todo) {
    const it = dataItem(c.data);
    try {
      const r = await api(null, { roomId: id, body: { action: "answer", roomId: id, card: c.i, text: it.text || "", ...(it.photo ? { photo: it.photo } : {}) } });
      n++; if (r.crisis) crisis = true;
    } catch { /* 그 카드는 건너뛰어요 */ }
  }
  if (!n) return;
  track("data_auto_answer");
  await refresh();
  toast(`내 데이터로 카드 ${n}장에 답했어요. 눌러서 고칠 수 있어요.`);
  if (crisis) { const s = sheet({ title: "답 하나를 나만 보기로 두었어요" }); s.body.append(safetyCard()); }
}

/* ---------- 파티 방 ---------- */
async function enterParty() {
  if (party || !view) return;
  const id = view.room.id;
  if (!view.party.open) { recapHistory.replaceState(null, "", `/r/${id}`); return toast("파티 방은 아직 열리지 않았어요."); }
  stopPoll();
  let mod;
  try { mod = await import("./party.js"); } catch { recapHistory.replaceState(null, "", `/r/${id}`); startPoll(id); return toast("파티 방을 불러오지 못했어요. 인터넷 연결을 확인해 주세요."); }
  party = await mod.openParty(id, { onExit: () => { party = null; if (onPartyPath()) recapHistory.replaceState(null, "", `/r/${id}`); if (view && view.room.id === id) { refresh(); startPoll(id); } } });
  if (!party) { recapHistory.replaceState(null, "", `/r/${id}`); startPoll(id); }
}

/* ---------- Recap 마을: 공개된 뒤 친구들 집을 돌아다녀요 ---------- */
function goTown() {
  if (!view) return;
  recapHistory.pushState(null, "", `/r/${view.room.id}/town`);
  enterTown();
}
async function enterTown() {
  if (town || !view) return;
  const id = view.room.id;
  if (!(view.recapReveal || {}).open) { recapHistory.replaceState(null, "", `/r/${id}`); return toast("Recap이 공개되면 마을이 열려요."); }
  stopPoll();
  let mod;
  try { mod = await import("./town.js"); } catch { recapHistory.replaceState(null, "", `/r/${id}`); startPoll(id); return toast("마을을 불러오지 못했어요. 인터넷 연결을 확인해 주세요."); }
  const onWatch = (memberId) => { // 친구 집에서 「Recap 보기」: 방에 올린 Recap 을 스토리로 열어요(마을 위에 떠요)
    const r = view && (view.recaps || []).find((x) => x.id === memberId);
    if (!r) return toast("이 친구의 Recap을 찾지 못했어요. 내렸을 수 있어요.");
    playRoomRecap(id, { ...r, look: (view.members.find((m) => m.id === memberId) || {}).look }, { mine: memberId === view.me.id }); // 스토리에 그 친구 캐릭터가 나와요
  };
  const onLetters = () => { if (view && view.rq && view.rq.list.length) rqAllOpen(RQ); else toast("이 방에는 아직 편지가 없어요."); }; // 마을 우체통
  town = await mod.openTown(id, { onWatch, onLetters, onExit: () => { town = null; bgmScene("base"); if (onTownPath()) recapHistory.replaceState(null, "", `/r/${id}`); if (view && view.room.id === id) { refresh(); startPoll(id); } } });
  if (!town) { recapHistory.replaceState(null, "", `/r/${id}`); startPoll(id); }
  else { $cta.hidden = true; bgmScene("town"); } // 마을 위에서는 방의 「마을 들어가기」 버튼을 숨기고, 배경 음악은 더 밝은 곡으로(나오면 방을 다시 그리며 돌아와요)
}

/* ---------- 초대 ---------- */
const INVITE_HOLD_MS = 6000; // 초대장 그림을 올리는 동안 링크 보내기를 막아 두는 최대 시간
function inviteSheet(first) {
  const id = view.room.id;
  const card = import("./invite-card.js").catch(() => { throw new Error("초대장을 만들지 못했어요. 인터넷 연결을 확인해 주세요."); }); // 초대장 그림은 이 창을 열 때 받아요
  const url = inviteUrl(id);
  const info = { name: view.room.name, host: (view.members.find((m) => m.host) || {}).name || "", meetAt: view.room.meetAt };
  const pic = h("img", { class: "invite-pic", alt: "링크를 받은 친구에게 보이는 초대장", hidden: true });
  const s = sheet({ title: first ? "방이 만들어졌어요" : "친구 초대하기", sub: "링크를 단톡방에 보내면 별명만 적고 바로 들어와요." });
  const text = `${view.room.name}에서 올해를 같이 돌아보자! 카드 10장에 답하면 모임 날 서로의 엔딩 크레딧을 볼 수 있어.`;
  const k = `growit-invite-sig:${id}`, sig = JSON.stringify({ ...info, art: ART_V });
  let upload = false; // 방장이고 방 이름 · 방장 별명 · 모임 날이 바뀌었으면 초대장 그림을 새로 올려요
  if (view.me.isHost) { try { upload = localStorage.getItem(k) !== sig; } catch { upload = true; } }
  const copyBtn = h("button", { class: "btn lg secondary", onclick: async () => { if (await copy(url)) { toast("링크를 복사했어요"); track("invite_copy"); } } }, icon.copy(18), "링크 복사");
  const shareBtn = navigator.share ? h("button", { class: "btn lg primary", onclick: async () => { try { await navigator.share({ title: view.room.name, text, url }); track("invite_copy"); } catch { /* 닫음 */ } } }, icon.share(18), "보내기") : null;
  const wait = h("p", { class: "muted invite-wait", hidden: true }, "링크 미리보기에 들어갈 초대장을 올리는 중이에요");
  // 초대장 그림을 올리는 동안은 링크 보내기를 잠깐 막아요. 그림이 올라가기 전에 보낸 링크는 카톡이 기본 그림으로 기억해 버려요(미리보기 5분 캐시).
  // 올리기가 늦거나 실패해도 INVITE_HOLD_MS 뒤에는 풀어서 링크는 언제든 보낼 수 있어요
  const hold = (on) => { for (const b of [copyBtn, shareBtn]) if (b) b.disabled = on; wait.hidden = !on; };
  const release = upload ? startHold(hold, INVITE_HOLD_MS) : () => {};
  s.body.append(
    pic,
    h("div", { class: "link-box" }, h("span", {}, url)),
    h("div", { class: "cta-row" }, copyBtn, shareBtn),
    wait,
    h("button", { class: "btn ghost block invite-save", type: "button", onclick: async () => {
      try { const r = await shareBlob(await (await card).inviteBlob(info), "growit-invite.jpg", view.room.name); track("invite_img_save"); if (r === "saved") toast("초대장을 저장했어요"); } catch (e) { toast(e.message || "초대장을 만들지 못했어요"); }
    } }, "초대장 이미지 저장"),
    h("p", { class: "muted" }, "한 방에 12명까지 들어올 수 있어요. 카톡 안에서 열리면 사진 올리기가 막힐 수 있어서, 오른쪽 위 메뉴에서 '다른 브라우저로 열기'를 권해요."));
  // 초대장 그림: 이 폰에서 그려서 보여 주고, 방장이면 서버에 올려 둬요(카톡 · 아이메시지 링크 미리보기가 이 그림을 가져가요)
  card.then(async ({ inviteDataUrl }) => {
    const img = await inviteDataUrl(info);
    pic.src = img; pic.hidden = false;
    if (!upload) return; // 방 이름 · 방장 별명 · 모임 날이 그대로면 다시 올리지 않아요
    await api(null, { roomId: id, body: { action: "invite_img", roomId: id, image: img } });
    try { localStorage.setItem(k, sig); } catch { /* 저장 공간이 없으면 다음에 또 올려요 */ }
  }).catch(() => { /* 그림을 못 그리거나 못 올려도 링크는 그대로 보낼 수 있어요 */ }).finally(release);
}

/* ---------- 카드 하나 ---------- */
function cardSheet(i) {
  const c = view.cards[i];
  if (!c || !c.open) return;
  track("card_open");
  const s = sheet({ title: `회고 미션 ${String(noOf(view.cards[i])).padStart(2, "0")}`, sub: `${view.cards.filter((x) => x.mine).length}/10 완료`, onClose: () => { openSheet = null; } });
  openSheet = { i, s, editing: !c.mine };
  fillCard();
}

function fillCard() {
  if (!openSheet) return;
  const { i, s } = openSheet;
  const c = view.cards[i];
  const total = view.members.length;
  // 미션 카드: 그림 + 질문. 답하는 동안 계속 위에 보여요
  const me = view.me.look || 0, friends = view.members.filter((m) => m.id !== view.me.id).map((m) => m.look || 0);
  const body = [h("div", { class: "mission sheet-mission" },
    h("span", { class: "mission-art-box" }, sceneArt(c.scene, { me, friends })),
    h("span", { class: "mission-body" },
      h("span", { class: "mission-no" }, `MISSION ${String(noOf(view.cards[i])).padStart(2, "0")}`),
      h("span", { class: "mission-q" }, `${c.emoji} ${c.q}`),
      h("span", { class: "mission-hint" }, c.hint)))];
  if (c.mine && !openSheet.editing) {
    body.push(answerView({ name: `${view.me.name} (나)`, ...c.mine }, view.me.id, i, true));
    if (c.answers) {
      if (!c.answers.length) body.push(h("p", { class: "muted" }, "아직 다른 사람 답이 없어요."));
      for (const a of c.answers) body.push(answerView(a, a.id, i, false));
      if (c.answeredBy.length < total) body.push(h("p", { class: "muted" }, `${total - c.answeredBy.length}명은 아직 답하지 않았어요. 답하면 여기에 보여요.`));
    } else {
      const waiting = view.members.filter((m) => !c.answeredBy.includes(m.id)).map((m) => m.name);
      body.push(h("div", { class: "wait-box" },
        h("b", {}, `${c.answeredBy.length}/${total}명 답했어요`),
        h("p", {}, view.room.meetAt ? `모임 날(${when(view.room.meetAt)}) 모두의 답이 함께 열려요. 그 전에는 내 답만 볼 수 있어요.${waiting.length ? ` 아직 안 한 사람: ${waiting.join(", ")}` : ""}`
          : total < 2 ? "친구가 들어와서 답하면 같이 열려요." : `${waiting.join(", ")}님이 답하면 모두의 답이 열려요.`),
        view.me.isHost && total >= 2 && !view.room.meetAt ? h("button", { class: "btn sm secondary", onclick: async (e) => {
          e.currentTarget.disabled = true;
          try { await api(null, { roomId: view.room.id, body: { action: "reveal", roomId: view.room.id, card: i } }); track("card_reveal"); toast("이 카드를 지금 공개했어요. 답한 사람만 볼 수 있어요."); await refresh(); } catch (x) { toast(x.message); }
        } }, icon.unlock(16), "기다리지 않고 지금 공개") : null));
    }
    body.push(h("button", { class: "btn secondary block", onclick: () => { openSheet.editing = true; fillCard(); } }, icon.pen(16), "내 답 고치기"));
  } else {
    body.push(answerForm(c));
  }
  s.body.replaceChildren(...body);
}

function answerView(a, owner, i, mine) {
  const box = h("div", { class: "answer" + (mine ? " mine" : "") },
    h("div", { class: "answer-head" }, avatar(a.name, view.members.findIndex((m) => m.id === owner), 28), h("b", {}, a.name), a.ai ? h("span", { class: "chip info" }, "AI와 함께") : null, a.private ? h("span", { class: "chip" }, "나만 보기") : null));
  if (a.private && !mine) { box.append(h("p", { class: "muted" }, "이 답은 나만 보기로 남겼어요.")); return box; }
  if (a.altQ) box.append(h("p", { class: "alt-q" }, "바꾼 질문 · ", a.altQ));
  if (a.photo) {
    const ph = h("div", { class: "answer-photo loading-ph" });
    box.append(ph);
    photo(view.room.id, i, owner).then((d) => { if (d) ph.replaceChildren(h("img", { src: d, alt: `${a.name}님이 올린 사진` })); ph.classList.remove("loading-ph"); }).catch(() => ph.remove());
  }
  if (a.text) box.append(h("p", { class: "answer-text" }, a.text));
  return box;
}

// 카드에 답하기: 먼저 "어떻게 답할지" 하나를 고르고, 고른 방법의 칸만 보여 줘요.
//   방법: 내 데이터에서 불러오기 · 사진첩에서 고르기/캡처 올리기 · 내 AI에게 묻기 · 직접 쓰기 · 다른 질문으로 바꾸기
// 카드 정의(kind, data, where …)는 서버의 lib/rules.js CARDS 에 있어요.
const GENERIC_PROMPT = (q) => `연말에 친구들과 한 해를 돌아보는 중이야. "${q}"라는 질문에 답하려고 해. 올해 너와 나눈 대화를 바탕으로 떠오르는 장면 2~3개를 짧게 알려 주고, 그중 하나를 골라 내가 친구들에게 보여 줄 한두 문장 답을 반말로 써 줘.`;

/* 다른 질문으로 바꾸기: 바꾼 질문은 AI가 만들어서 토큰이 들어요. 방마다 무료 3번, 그다음은 1번에 990원.
   지금은 결제를 붙이기 전이라, 결제 버튼을 누른 수만 세고(track "swap_pay_click") 1번을 더 드려요. 기록은 이 기기에만 남아요. */
const SWAP_FREE = 3, SWAP_PRICE = "990원";
const swapKey = (roomId) => `growit-room-swap:${roomId}`;
function swapCount(roomId) { try { const v = JSON.parse(lsGet(swapKey(roomId)) || "{}"); return { used: v.used | 0, paid: v.paid | 0 }; } catch { return { used: 0, paid: 0 }; } }
const swapLeft = (roomId) => { const v = swapCount(roomId); return SWAP_FREE + v.paid - v.used; };
const freeLeft = (roomId) => Math.max(0, SWAP_FREE - swapCount(roomId).used);
function useSwap(roomId) { const v = swapCount(roomId); v.used++; lsSet(swapKey(roomId), JSON.stringify(v)); track("swap_use"); }
function swapPaySheet(roomId, onPaid) {
  const s = sheet({ title: "🔄 질문 1번 더 바꾸기", sub: `이 방의 무료 ${SWAP_FREE}번을 다 썼어요.` });
  s.body.append(
    h("div", { class: "pay-box" },
      h("div", { class: "pay-row" }, h("span", {}, "질문 바꾸기 1번"), h("b", {}, SWAP_PRICE)),
      h("p", { class: "muted" }, "바꿀 질문은 AI가 내 카드에 맞춰 새로 만들어요. 그때 드는 AI 비용이라 무료 횟수 뒤로는 1번에 990원이에요.")),
    h("button", { type: "button", class: "btn lg primary block", onclick: () => {
      track("swap_pay_click");
      const v = swapCount(roomId); v.paid++; lsSet(swapKey(roomId), JSON.stringify(v));
      s.close(); toast("테스트 중이라 결제 없이 1번 더 드렸어요"); onPaid();
    } }, `${SWAP_PRICE} 결제하고 바꾸기`),
    h("button", { type: "button", class: "btn ghost block", onclick: () => s.close() }, "지금 질문에 답할게요"),
    h("p", { class: "muted pay-note" }, "지금은 테스트 기간이라 실제로 결제되지 않아요."));
}

// 카드 시트 · 뽑기 화면을 닫고 AI 그로롱 대화로 가요. 모으면 이 방 카드로 돌아와요
function toAiGrorong(roomId, i) {
  if (openSheet) openSheet.s.close();
  if (gachaOpen) closeGachaPage(true);
  document.querySelectorAll(".sheet-back, .reveal-back").forEach((x) => x.remove());
  document.body.classList.remove("lock");
  go(`/?ai=1&pick=ai&back=${encodeURIComponent(`/r/${roomId}?card=${i}`)}`);
}
function answerForm(c) {
  const roomId = view.room.id;
  const m = c.mine;
  const st = { text: m ? m.text : "", photo: undefined, hasPhoto: !!(m && m.photo), ai: !!(m && m.ai), noParty: !!(m && m.noParty), onlyMe: !!(m && m.onlyMe), alt: m && Number.isInteger(m.alt) ? m.alt : null, mode: "" };
  // 고치는 중이면 예전 답에 맞는 방법으로 바로 열어요
  if (m) st.mode = m.photo ? "media" : m.ai ? "ai" : "write";
  if (c.data === "ai" && st.alt === null && m) st.mode = "review"; // AI 미션 답을 고칠 때도 같은 칸(다듬기 + AI 그로롱과 다시 찾기)으로
  if (c.data === "ai" && aiReturnCard === c.i) { // AI 그로롱과 찾고 돌아왔으면 그 답을 바로 넣어 둬요
    aiReturnCard = -1;
    const it = dataItem("ai");
    if (it) { st.text = String(it.text || "").slice(0, 500); st.ai = true; st.mode = "review"; }
  }
  const root = h("div", { class: "answer-flow" });
  const q = () => (st.alt !== null ? view.spares[st.alt] : null);
  const kind = () => (q() ? q().kind : c.kind);
  const canSwap = c.i < 8 && view.spares && view.spares.length;

  function method(ico, title, sub, onclick, primary) {
    return h("button", { type: "button", class: "method" + (primary ? " primary" : ""), onclick }, h("span", { class: "method-ico", "aria-hidden": "true" }, ico), h("span", { class: "grow" }, h("b", {}, title), sub ? h("small", {}, sub) : null), h("span", { class: "method-go", "aria-hidden": "true" }, icon.back(16)));
  }
  const backLink = () => h("button", { type: "button", class: "btn ghost sm back-link", onclick: () => { st.mode = ""; draw(); } }, icon.back(16), "다른 방법으로 답하기");
  const altNote = () => (q() ? h("div", { class: "alt-note" }, h("span", {}, "바꾼 질문 · ", h("b", {}, `${q().emoji} ${q().q}`)), h("button", { type: "button", class: "btn ghost sm", onclick: () => { st.alt = null; st.mode = ""; draw(); } }, "원래 질문으로")) : null);

  /* 1. 방법 고르기 */
  function chooser() {
    if (c.data === "ai" && !q()) { // AI 미션은 AI 그로롱과만 답해요(다른 방법 · 질문 바꾸기 없음)
      const it = dataItem("ai");
      return [h("button", { type: "button", class: "btn lg primary block ai-answer-btn", onclick: () => {
        track("card_ai_grorong");
        if (it) { fillFrom(it); st.ai = true; st.mode = "review"; return draw(); } // 이미 AI 그로롱과 모아 둔 게 있으면 바로 채워요
        toAiGrorong(roomId, c.i);
      } }, h("img", { class: "ai-answer-face", src: "/recap/img/grorong/ai-card-face.png", alt: "", "aria-hidden": "true" }), "AI 그로롱과 답하기"),
        h("p", { class: "muted ai-answer-note" }, it ? "AI 그로롱과 모아 둔 답이 있어요. 눌러서 바로 넣고 다듬어요." : "찾으면 이 카드로 돌아와서 바로 넣어 드려요.")];
    }
    const list = [];
    const src = !q() && c.data ? sourceOf(c.data) : null;
    const it = src ? dataItem(c.data) : null;
    if (it) list.push(method(src.emoji, "내 데이터에서 불러오기", previewOf(it), () => { fillFrom(it); st.mode = "review"; draw(); }, true));
    const k = kind();
    if (k === "photo") list.push(method("📷", "사진첩에서 고르기", "찍은 날짜로 2026년 사진인지 알려 드려요", () => { st.mode = "media"; draw(); setTimeout(() => root.querySelector("input[type=file]")?.click(), 50); }, !it));
    if (k === "capture") list.push(method("🖼️", "캡처 올리기", src ? `${src.label} 화면을 캡처해 올려요` : "화면 캡처를 올려요", () => { st.mode = "media"; draw(); }, !it));
    const IMPORT = { kakao: "카톡 내보내기 파일로 세기", ics: "캘린더 .ics 파일에서 고르기", ai: "ChatGPT·Claude 대화 불러오기" };
    if (src && !it && IMPORT[src.kind]) list.push(method(src.emoji, IMPORT[src.kind], src.kind === "ai" ? "내보내기 파일에서 올해 많이 물어본 주제를 세어요" : "한 번 넣어 두면 다른 방에서도 바로 써요", () => dataSheet(c.data, { onSaved: (x) => { if (x) { fillFrom(x); st.mode = "review"; draw(); } } }), src.kind === "ai"));
    if (k === "ai" || c.aiPrompt) list.push(method("🤖", "내 AI에게 물어보기", "질문을 복사해 내 AI에 묻고, 답을 붙여 넣어요", () => { st.mode = "ai"; draw(); }, k === "ai" && !it && !(src && src.kind === "ai")));
    list.push(method("✏️", "직접 쓰기", (q() ? q().placeholder : c.placeholder) || "생각나는 대로 짧게", () => { st.mode = "write"; draw(); }, k === "write" && !it));
    if (canSwap) {
      const left = swapLeft(roomId);
      list.push(method("🔄", st.alt === null ? "다른 질문으로 바꾸기" : "다른 질문으로 또 바꾸기",
        freeLeft(roomId) > 0 ? `무료 ${freeLeft(roomId)}번 남았어요 · 이 질문에 맞는 사진·기록이 없다면` : left > 0 ? `결제한 ${left}번이 남았어요` : `무료 ${SWAP_FREE}번을 다 썼어요 · 1번 더 ${SWAP_PRICE}`,
        () => (left > 0 ? (st.mode = "swap", draw()) : swapPaySheet(roomId, () => { st.mode = "swap"; draw(); }))));
    }
    return [h("p", { class: "flow-label" }, "어떻게 답할까요?"), h("div", { class: "methods" }, list)];
  }

  /* 사진·캡처 */
  const prev = h("div", { class: "photo-prev" });
  const yearNote = h("p", { class: "year-note", role: "status", hidden: true });
  const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    try {
      const taken = kind() === "photo" && c.checkYear && !q() ? await readExifDate(f) : null;
      st.photo = await shrinkPhoto(f); st.hasPhoto = true; drawPrev();
      if (kind() === "photo" && c.checkYear && !q()) {
        yearNote.hidden = false;
        const y = taken && taken.getFullYear();
        yearNote.className = "year-note" + (y && y !== 2026 ? " warn" : "");
        yearNote.textContent = !taken ? "찍은 날짜가 사진에 남아 있지 않아요. 올해 사진이 맞다면 그대로 올려 주세요."
          : y === 2026 ? `2026년 ${taken.getMonth() + 1}월 ${taken.getDate()}일에 찍은 사진이에요.`
          : `${y}년 ${taken.getMonth() + 1}월에 찍은 사진이에요. 올해 사진으로 바꾸거나, 그대로 올려도 돼요.`;
      }
      draw();
    } catch (x) { toast(x.message || "사진을 열지 못했어요"); }
  } });
  function drawPrev() {
    prev.replaceChildren();
    if (!st.hasPhoto) return;
    const img = h("img", { alt: "올릴 사진" });
    if (st.photo) img.src = st.photo; else photo(roomId, c.i, view.me.id).then((d) => { if (d) img.src = d; }).catch(() => {});
    prev.append(img, h("button", { type: "button", class: "icon-btn sm ph-del", "aria-label": "사진 빼기", onclick: () => { st.photo = null; st.hasPhoto = false; yearNote.hidden = true; draw(); } }, icon.close(16)));
  }
  const ta = h("textarea", { class: "textarea", id: "a-text", maxlength: "500", oninput: (e) => { st.text = e.target.value; count.textContent = `${e.target.value.length}/500`; } });
  const count = h("span", { class: "field-desc" });
  function fillFrom(it) {
    if (!it) return;
    st.text = String(it.text || "").slice(0, 500);
    if (it.photo) { st.photo = it.photo; st.hasPhoto = true; }
    track("data_fill");
  }

  /* 2. 고른 방법의 칸 */
  function area() {
    ta.value = st.text; count.textContent = `${st.text.length}/500`;
    const k = kind();
    ta.placeholder = q() ? q().placeholder : c.placeholder || "생각나는 대로 짧게 적어도 돼요";
    if (st.mode === "swap") {
      return [h("p", { class: "flow-label" }, "어떤 질문으로 바꿀까요?"), h("p", { class: "muted" }, "이 카드 자리에서 바꾼 질문에 답해요. 친구들에게도 바꾼 질문이 같이 보여요."),
        h("p", { class: "swap-left" }, freeLeft(roomId) > 0 ? `이 방에서 무료로 ${freeLeft(roomId)}번 더 바꿀 수 있어요` : `결제한 ${swapLeft(roomId)}번으로 바꿔요`),
        h("div", { class: "methods" }, view.spares.filter((x) => x.i !== st.alt).map((x) => method(x.emoji, x.q, x.hint, () => { useSwap(roomId); st.alt = x.i; st.photo = undefined; st.hasPhoto = false; st.text = ""; st.mode = ""; draw(); })))];
    }
    if (st.mode === "media") {
      const pick = h("button", { type: "button", class: "btn lg " + (st.hasPhoto ? "secondary" : "primary") + " block", onclick: () => file.click() }, icon.photo(18), st.hasPhoto ? "다른 걸로 바꾸기" : k === "photo" ? "사진첩에서 고르기" : "캡처 올리기");
      const out = [prev, yearNote, pick, file];
      if (!q() && c.where && k === "capture") out.push(h("details", { class: "help-box" }, h("summary", {}, "어디서 캡처하나요?"), h("ul", {}, c.where.map((w) => h("li", {}, w))), h("p", { class: "muted" }, "앱마다 메뉴 이름이 조금 다를 수 있어요.")));
      if (!q() && c.mask) out.push(h("p", { class: "mask-note" }, icon.lock(14), "다른 사람 이름이나 얼굴이 보이면 사진 편집의 펜으로 가리고 올려도 돼요."));
      // 사진을 고른 뒤에만, 덧붙일 한 줄 칸이 나와요(고르기 전에는 사진 고르기만)
      if (st.hasPhoto) out.push(h("div", { class: "field" }, h("label", { for: "a-text" }, "한 줄 덧붙이기 ", h("span", { class: "muted" }, "(선택)")), ta, count));
      return out;
    }
    if (st.mode === "ai") {
      const prompt = !q() && c.aiPrompt ? c.aiPrompt : GENERIC_PROMPT(q() ? q().q : c.q);
      return [h("div", { class: "ai-box", open: true },
        h("p", { class: "muted" }, "평소 쓰는 ChatGPT·Claude 같은 AI에 아래 질문을 보내고, 받은 답을 붙여 넣어요. 내 AI와의 대화는 이 앱으로 오지 않아요."),
        h("div", { class: "prompt" }, prompt),
        h("div", { class: "cta-row" },
          h("button", { type: "button", class: "btn secondary", onclick: async () => { if (await copy(prompt)) { toast("질문을 복사했어요. AI 앱에 붙여 넣어 주세요."); track("ai_copy"); } } }, icon.copy(16), "질문 복사"),
          h("button", { type: "button", class: "btn secondary", onclick: async () => {
            try { const t = (await navigator.clipboard.readText()).trim(); if (!t) throw 0; st.text = t.slice(0, 500); st.ai = true; ta.value = st.text; count.textContent = `${st.text.length}/500`; toast("AI 답을 붙여 넣었어요. 다듬어서 올려 주세요."); }
            catch { toast("붙여 넣기가 막혔어요. 아래 칸을 길게 눌러 붙여 넣어 주세요."); st.ai = true; ta.focus(); }
          } }, icon.paste(16), "AI 답 붙여 넣기"))),
        h("div", { class: "field" }, h("label", { for: "a-text" }, "AI 답"), ta, count)];
    }
    if (st.mode === "review") {
      const src = sourceOf(c.data);
      return [h("p", { class: "flow-label" }, c.data === "ai" && !q() ? "🤖 AI 그로롱과 찾은 답이에요" : `${src ? src.emoji + " " + src.label : "내 데이터"}에서 불러왔어요`), prev, h("div", { class: "field" }, h("label", { for: "a-text" }, "다듬어서 올려도 돼요"), ta, count),
        c.data === "ai" && !q() ? h("button", { type: "button", class: "btn ghost sm", onclick: () => toAiGrorong(roomId, c.i) }, icon.reply(14), "AI 그로롱과 다시 찾기")
        : src ? h("button", { type: "button", class: "btn ghost sm", onclick: () => dataSheet(c.data, { onSaved: (x) => { if (x) { fillFrom(x); draw(); } } }) }, icon.paste(14), "다시 불러오기") : null];
    }
    // write
    const out = [];
    if (c.recall && !q()) {
      const mine = bySlot(view.cards).filter((x) => slotOf(x) < slotOf(c) && x.mine && !x.toFriends);
      out.push(h("div", { class: "recall" }, h("b", {}, "내가 앞 카드에 넣은 답"),
        mine.length ? h("ul", {}, mine.map((x) => h("li", {}, h("span", { class: "recall-q" }, `${x.emoji} ${x.credit}`), h("span", {}, x.mine.text || (x.mine.photo ? "(사진만 올렸어요)" : "")))))
          : h("p", { class: "muted" }, "아직 앞 카드에 넣은 답이 없어요. 떠오르는 대로 적어도 돼요.")));
    }
    out.push(h("div", { class: "field" }, h("label", { for: "a-text" }, "직접 쓰기"), ta, count));
    return out;
  }

  const err = h("p", { class: "form-error", role: "alert", hidden: true });
  async function submit() {
    if (!st.text.trim() && !st.hasPhoto) { err.textContent = st.mode === "media" ? "사진을 골라 주세요." : "한 줄이라도 적어 주세요."; err.hidden = false; return; }
    const btn = root.querySelector(".send"); btn.disabled = true; btn.textContent = "올리는 중…"; err.hidden = true;
    try {
      const r = await api(null, { roomId, body: { action: "answer", roomId, card: c.i, text: st.text, ai: st.ai, noParty: st.noParty, private: st.onlyMe, ...(st.alt !== null ? { alt: st.alt } : {}), ...(st.photo !== undefined ? { photo: st.photo } : {}) } });
      forgetPhoto(roomId, c.i, view.me.id);
      track("card_answer");
      openSheet.editing = false;
      await refresh();
      if (r.crisis && openSheet) openSheet.s.body.prepend(safetyCard());
      else toast(view.cards[c.i].answers ? "방에 공유했어요. 친구들 답이 열렸어요!" : "방에 공유했어요");
      if (gachaKey(roomId) && lsGet(gachaKey(roomId)) === String(c.i)) lsSet(gachaKey(roomId), ""); // 뽑은 캡슐에 답했으면 다음 캡슐을 뽑을 수 있어요
    } catch (x) { err.textContent = x.message; err.hidden = false; btn.disabled = false; btn.textContent = "답 올리기"; }
  }

  function draw() {
    drawPrev();
    const kids = [];
    if (c.source && !q()) kids.push(h("p", { class: "source-row" }, h("span", { class: "chip soft" }, "불러올 곳"), h("b", {}, c.source)));
    kids.push(altNote());
    if (!st.mode) kids.push(...chooser());
    else {
      kids.push(...area());
      if (st.mode !== "swap") {
        const ready = !!(st.text.trim() || st.hasPhoto);
        kids.push(
          h("label", { class: "check no-party" }, h("input", { type: "checkbox", checked: st.noParty ? true : null, onchange: (e) => { st.noParty = e.target.checked; } }),
            h("span", {}, "파티 방에 안 걸기 ", h("span", { class: "muted" }, "공개와 엔딩 크레딧에는 그대로 나오고, 파티 방 소품으로만 안 만들어요."))),
          h("label", { class: "check no-party only-me" }, h("input", { type: "checkbox", checked: st.onlyMe ? true : null, onchange: (e) => { st.onlyMe = e.target.checked; } }),
            h("span", {}, "나만 보기 ", h("span", { class: "muted" }, "친구들에게도, 엔딩 크레딧과 파티 방에도 안 보여요."))),
          err,
          h("button", { type: "button", class: "btn lg block send " + (ready || st.mode !== "media" ? "primary" : "secondary"), onclick: submit }, m ? "고친 답 올리기" : "답 올리기"));
      }
      if (!(c.data === "ai" && !q())) kids.push(backLink()); // AI 미션은 AI 그로롱과만 답해서 다른 방법이 없어요
    }
    if (m) kids.push(h("button", { type: "button", class: "btn ghost block", onclick: () => { openSheet.editing = false; fillCard(); } }, "그만 고치기"));
    root.replaceChildren(...kids.filter(Boolean));
  }
  draw();
  return root;
}

/* ---------- 새로 고침 ---------- */
async function refresh() {
  if (!view) return true;
  const id = view.room.id;
  try {
    const v = await api({ id }, { roomId: id });
    if (v.preview) return true;
    v.clientAt = Date.now();
    if (artDemo) artDemo(v); // 답 그림 실험 미리보기는 새로 받아 와도 유지해요
    // 카드·사람·크레딧뿐 아니라 파티 방 상태와 방 설정(질문 주기·모임 시간)이 바뀌어도 다시 그려요
    const sig = (x) => JSON.stringify([x.cards, x.members, x.credits, x.party, x.room, x.recaps, x.recapReveal, x.revealPush, x.traits, x.rq]); // rq: 편지를 보내면 편지함 · 액자 점이 바뀌어요. members 안에 분위기(vibe)도 있어요
    const changed = sig(v) !== sig(view);
    view = v;
    if (changed) {
      const y = scrollY;
      drawRoom(); scrollTo(0, y);
      if (openSheet && !openSheet.editing) fillCard();
      if (openField && openField.el.isConnected) { const old = openField.el, next = openFieldOf(view, openField.close); next ? old.replaceWith(next) : old.remove(); }
    }
    return true;
  } catch (e) { return !!e.status && e.status < 500; /* 다음에 다시. 연결 · 서버 문제만 실패로 세요 */ }
}
// 15초마다 새로 받아요. 실패가 이어지면 간격을 두 배씩(최대 2분) 늘리고, 두 번째 실패에 한 번만 알려요. 성공하면 다시 15초
let pollGen = 0;
function startPoll() {
  stopPoll();
  const gen = ++pollGen;
  let fails = 0;
  const next = () => { poll = setTimeout(async () => {
    if (!document.hidden) {
      const ok = await refresh();
      if (gen !== pollGen) return; // 그사이 방을 나갔거나 다시 시작했어요
      fails = ok ? 0 : fails + 1;
      if (fails === 2) toast("연결이 불안정해요. 다시 연결되면 새로 고칠게요.");
    }
    next();
  }, Math.min(15000 * 2 ** fails, 120000)); };
  next();
}
function stopPoll() { clearTimeout(poll); poll = null; pollGen++; }
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if (poll) { const gen = pollGen; refresh().then((ok) => ok && gen === pollGen && startPoll()); } // 연결이 돌아왔으면 늘어난 간격을 15초로 되돌려요
  else if (document.querySelector("main.rooms-tab") && !sheetOpen()) roomsView();
});

/* ---------- 엔딩 크레딧 ---------- */
async function openCredits(memberId) {
  const id = view.room.id;
  const mod = import("./credits.js").catch(() => { throw new Error("인터넷 연결을 확인해 주세요."); });
  let script, playCredits;
  try { [script, { playCredits }] = await Promise.all([api({ id, credits: memberId }, { roomId: id }).then((d) => d.credits), mod]); } catch (e) { return toast(e.message); }
  if (!view || view.room.id !== id) return; // 받는 사이 방을 나갔어요
  const proudOf = view.members.find((m) => m.id === view.me.id);
  playCredits(script, {
    mine: memberId === view.me.id,
    proud: !!(proudOf && proudOf.proud),
    photo: (i) => photo(id, i, memberId),
    onProud: async () => { track("proud_click"); try { await api(null, { roomId: id, body: { action: "proud", roomId: id } }); } catch { /* 다음에 */ } refresh(); },
    onShare: async () => {
      track("share_click");
      const url = inviteUrl(id);
      const text = memberId === view.me.id ? `${view.room.name}에서 내 2026 엔딩 크레딧을 봤어. 너도 같이 돌아보자!` : `${view.room.name}에서 ${script.name}의 2026 엔딩 크레딧을 봤어.`;
      if (navigator.share) { try { await navigator.share({ title: "그로잇 회고 방", text, url }); } catch { /* 닫음 */ } }
      else if (await copy(`${text} ${url}`)) toast("방 링크를 복사했어요");
    },
  });
}

/* ---------- 길 찾기 ---------- */
// 약관 문구가 바뀌면(동의 버전이 다르면) 이미 쓰던 사람도 다시 동의해야 해요. 처음 온 사람은 시작·초대 흐름에서 동의받아요.
// 다시 동의받아야 하면 홈의 안내 팝업(알 깨우기 · Recap 공개 · 편지)은 동의한 뒤에 띄워요. 먼저 띄우면 동의 창을 가려요. 동의하지 않고 닫았으면 띄우지 않아요
const afterConsentQueue = [];
const reconsentDue = () => needsReconsent({ started: lsGet(STARTED), roomCount: Object.keys(myRooms()).length });
function afterConsent(fn) { if (reconsentDue()) afterConsentQueue.push(fn); else fn(); }
function route() {
  afterConsentQueue.length = 0;
  routeScreen();
  if (reconsentDue() && !document.querySelector(".terms-sheet")) termsSheet({ onAgree: () => { track("terms_agree"); afterConsentQueue.splice(0).forEach((fn) => fn()); } });
}
function routeScreen() {
  document.querySelectorAll(".sheet-back").forEach((x) => x.remove()); document.body.classList.remove("lock"); openSheet = null;
  if (party && !onPartyPath()) { const p = party; party = null; p.close(); }
  if (town && !onTownPath()) { const t = town; town = null; t.close(); bgmScene("base"); }
  if (gachaOpen && new URLSearchParams(location.search).get("draw") !== "1") closeGachaPage(true);
  if (rqLetterIsOpen() && new URLSearchParams(location.search).get("letter") === null) rqLetterClose(true);
  if (rqListIsOpen() && new URLSearchParams(location.search).get("letters") !== "1") rqListClose(true);
  watchReels(); // 만드는 중인 recap 이 있으면 어느 화면에서든 완성을 알려 줘요
  const id = roomIdFromPath();
  if (id) return room(id);
  view = null; artDemo = null;
  const qs = new URLSearchParams(location.search);
  curTab = null;
  if (qs.get("ai") === "1") return aiChatPage();
  if (qs.get("qna") === "1") return qnaPage();
  if (qs.get("reels") === "1") return reelsPage();
  if (qs.get("new") === "1") return createView();
  if (qs.get("tab") === "my" || qs.get("tab") === "credits") return myView(); // 예전 리캡 모음 주소도 My 로
  if (qs.get("tab") === "rooms") return roomsView();
  const intro = qs.get("intro") === "1";
  // 저장된 초대나 참여 기록이 있으면 첫 진입에 방 목록부터 열어요.
  if (intro && qs.get("again") !== "1" && (joinedRoomEntries().length || invitedRooms().length)) {
    recapHistory.replaceState(history.state, "", "/?tab=rooms");
    return roomsView();
  }
  // 처음 온 사람은 시작 화면, 한 번 시작했거나 들어간 방이 있으면 홈
  if (intro || (!lsGet(STARTED) && !Object.keys(myRooms()).length)) start(); else home();
}
initBgm(); // 서비스 전체 겨울 배경 음악(첫 터치에 시작)
restoreRoomHistory().finally(() => {
  window.addEventListener("popstate", route);
  route();
  // Recap 영상이 완성되면(이 기기에서 지켜보던 영상) 들어간 방에 자동으로 올려요. 지금 보고 있는 방이면 다시 그려요
  // 방 기록을 복원한 다음에 들어요: 열쇠가 IndexedDB 에만 남은 방도 빠뜨리지 않게
  onReels((x) => {
    if (!x || x.stage !== "ready") return;
    autoShareRecap(x.id).then((ids) => { if (view && ids.includes(view.room.id)) refresh(); }).catch(() => {})
      .then(() => sweepOldVideos()).catch(() => {}); // 새 Recap 이 방에 올라간 뒤, 이제 안 쓰는 옛 영상을 지워요
  });
});
setTimeout(() => sweepOldVideos().catch(() => {}), 6000); // 앱이 열릴 때도 한 번(지난번에 못 지운 것: 만드는 중이었거나 인터넷이 끊겼던 것)
