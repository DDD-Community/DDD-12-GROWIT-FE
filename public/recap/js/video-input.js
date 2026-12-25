// 앱 데이터 → 영상 서버(준석님 API) 칸. 화면 없이 도는 순수 함수예요.
//   사진(최대 10장)   → photos · months(찍은 달) · stories(사진마다 한 줄: 내가 쓴 말 + 어디서)
//   리캡 링크          → recap
//   5개 질문 ① 한 단어 → word
//   "내년의 나에게" 카드 답(없으면 5개 질문 ⑤ 2027 목표) → next
//   답들을 사진 없는 달(공백)에 끼울 글 카드          → cards: [{ month, label, value }] (planCards)
//   5개 질문 ⑤ 생일 → 사주 여덟 글자 한 줄(생일은 보내지 않아요, saju.js) → saju (영상 서버 AI가 2027 운세를 써요)
//   릴스 화면에서 고른 BGM 곡(가장 많이 들은 가수 5명의 대표곡 중) → bgmTrack: { title, artist }
//   그 밖의 답 전부(5개 질문 답 · 내년의 나에게 …)     → answers: [{ label, value }]
//     앱이 커지면서 보낼 답이 늘어나면 answers 에 한 줄씩 더하면 돼요(영상 서버는 label·value 를 그대로 프롬프트에 넣어요)
import { placeOf } from "./photo-sum.js";

export const MIN_PHOTOS = 3;
// 한 기기가 하루에 만들 수 있는 릴스 수(서버 api/video.js 와 화면 안내가 같이 써요)
export const REELS_PER_DAY = 3;
export const STORY_MAX = 40;
export const SAJU_MAX = 120;
export const ANSWER_MAX = 12, ANSWER_LABEL = 20, ANSWER_VALUE = 80;

const INSTAGRAM_HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]);
const INSTAGRAM_MEDIA = /^\/(?:(?:p|reel|reels|tv)\/|share\/(?:(?:p|reel)\/)?)[\w-]+$/;
const INSTAGRAM_OWNED_MEDIA = /^\/([a-z\d_][a-z\d_.]{0,29})\/((?:p|reel|reels|tv)\/[\w-]+)$/i;
const INSTAGRAM_PROFILE = /^\/[a-z\d_](?:[a-z\d_.]{0,28}[a-z\d_])?$/i;
const INSTAGRAM_RESERVED = new Set(["accounts", "direct", "explore", "p", "reel", "reels", "share", "stories", "tv"]);

// 이 기기에 남길 참조 링크. 공유 주소의 추적 쿼리는 저장하지 않아요.
export function normalizeInstagramLink(value) {
  if (typeof value !== "string" || value.length > 2048) return "";
  let url;
  try { url = new URL(value.trim()); } catch { return ""; }
  if (url.protocol !== "https:" || !INSTAGRAM_HOSTS.has(url.hostname) || url.port || url.username || url.password) return "";
  let path = url.pathname.replace(/\/$/, "");
  const ownedMedia = path.match(INSTAGRAM_OWNED_MEDIA);
  if (ownedMedia && !INSTAGRAM_RESERVED.has(ownedMedia[1].toLowerCase())) path = `/${ownedMedia[2]}`;
  const media = INSTAGRAM_MEDIA.test(path);
  const profile = INSTAGRAM_PROFILE.test(path) && !INSTAGRAM_RESERVED.has(path.slice(1).toLowerCase());
  return media || profile ? `https://www.instagram.com${path}/` : "";
}

// 답 목록 정리: 빈 답은 빼고, 같은 이름은 처음 것만, 길이는 잘라요
export function cleanAnswers(list) {
  const seen = new Set(), out = [];
  for (const x of Array.isArray(list) ? list : []) {
    const label = clip(x && x.label, ANSWER_LABEL), value = clip(x && x.value, ANSWER_VALUE);
    if (!label || !value || seen.has(label)) continue;
    seen.add(label); out.push({ label, value });
    if (out.length >= ANSWER_MAX) break;
  }
  return out;
}

const clip = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const monthOf = (taken, year) => {
  const m = String(taken || "").match(/^(\d{4})-(\d{2})-/);
  return m && +m[1] === year ? +m[2] : null;
};

// 사진 한 장의 한 줄: 내가 쓴 말이 먼저, 남는 자리에 장소("제주")를 붙여요
export function storyOf(note, photo) {
  const text = clip(note, STORY_MAX);
  const place = (photo && (photo.place || placeOf(photo.gps))) || "";
  if (!place || ["국내", "해외"].includes(place)) return text;
  if (!text) return place;
  const both = `${place}에서 · ${text}`;
  return both.length <= STORY_MAX ? both : text;
}

/** @returns {{ ready: boolean, missing: string[], count: number, fields: object }} */
// 음악은 곡 목록이 있어야 모은 걸로 쳐요: 리캡 링크로 읽었거나(url), 결산 캡처를 AI 로 읽었을 때(shot)
export const hasSongs = (link) => !!(link && (link.url || (link.shot && Array.isArray(link.tracks) && link.tracks.length)));

export function videoFields({ photoItem, musicItem, word = "", next = "", goal = "", name = "", notes = [], answers = [], bgm = null, saju = "", year = 2026 } = {}) {
  const photos = photoItem && photoItem.meta && Array.isArray(photoItem.meta.photos) ? photoItem.meta.photos : [];
  const link = (musicItem && musicItem.meta && musicItem.meta.link) || null;
  const recap = (link && link.url) || "";
  // 리캡 링크 없이 결산 캡처에서 읽은 곡(shot)은 곡 목록을 그대로 보내요. 영상 서버가 가수 + 제목으로 찾아 BGM 을 깔아요
  const songs = !recap && link && link.shot && Array.isArray(link.tracks)
    ? link.tracks.filter((t) => t && t.title).slice(0, 10).map((t) => ({ title: clip(t.title, 80), artist: clip(t.artist, 40) })) : [];
  const missing = [];
  if (photos.length < MIN_PHOTOS) missing.push("photos");
  if (!(photoItem && photoItem.meta && photoItem.meta.bigId)) missing.push("big");
  // 리캡 링크는 있으면 좋은 것(많이 들은 곡이 깔려요). 없으면 영상 서버가 내장 BGM 을 깔아요(12/9 회의: 링크 없이도 만들 수 있게)
  const out = {
    ready: !missing.length,
    missing,
    count: photos.length,
    fields: {
      name: clip(name, 20) || "나",
      recap,
      songs,
      months: photos.map((p) => monthOf(p.taken, year)),
      stories: photos.map((p, i) => storyOf(notes[i], p)),
      word: clip(word, 80),
      next: clip(next || goal, 80),
      answers: cleanAnswers([...answers, ...(next ? [{ label: "내년의 나에게", value: next }] : [])]),
      cards: [], // 아래에서 months · answers 로 채워요
      // 가수는 비워 보내요: 영상 서버는 가수를 유튜브 채널 이름으로 읽어서 방 앱과 다를 수 있어요. 비우면 제목만으로 찾아요
      bgmTrack: bgm && bgm.title ? { title: clip(bgm.title, 80), artist: "" } : null,
      saju: clip(saju, SAJU_MAX),
    },
  };
  out.fields.cards = planCards(out.fields.months, out.fields.answers);
  return out;
}

// 5개 질문 답 → 영상 속 글 카드. 사진이 없는 달(공백)에 끼워 넣어요(영상으로 그리지 않고 글 카드로만 보여 줘요)
//   · 1~6월 공백을 먼저 채우고, 그다음 7~12월 공백
//   · "2027 목표" · "내년의 나에게" 같은 앞으로의 이야기는 가장 늦은 공백(되도록 12월)에
//   · 공백보다 답이 많으면 남은 답은 month: null → 영상 끝(마무리 전)에 모아서 보여 줘요
export const CARD_MAX = 12;
const FUTURE = /목표|내년|2027/;
export function planCards(months, answers) {
  const used = new Set((months || []).filter((m) => Number.isInteger(m)));
  const gaps = Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => !used.has(m));
  const firstHalf = gaps.filter((m) => m <= 6), secondHalf = gaps.filter((m) => m > 6);
  const list = cleanAnswers(answers).slice(0, CARD_MAX);
  const future = list.filter((a) => FUTURE.test(a.label)), past = list.filter((a) => !FUTURE.test(a.label));
  const out = [];
  // 앞으로의 이야기: 가장 늦은 공백부터(뒤에서 앞으로)
  const late = [...secondHalf, ...firstHalf].sort((a, b) => b - a);
  const taken = new Set();
  for (const a of future) { const m = late.find((x) => !taken.has(x)); if (m) taken.add(m); out.push({ month: m || null, label: a.label, value: a.value }); }
  const order = [...firstHalf, ...secondHalf].filter((m) => !taken.has(m));
  for (const a of past) { const m = order.shift(); out.push({ month: m || null, label: a.label, value: a.value }); }
  return out.sort((a, b) => (a.month ?? 13) - (b.month ?? 13));
}

// 릴스 BGM 후보: 가장 많이 들은 가수 5명의 곡(많이 들은 순)
// 영상 서버는 리캡에서 앞 SERVER_TRACKS 곡만 읽고, 고른 곡을 그 안에서 제목으로 찾아요. 못 찾으면 첫 곡을 깔아요
// (growit-recap src/lib/music.ts MAX_TRACKS · preferTrack). 그래서 후보는 앞 10곡 안에서만 골라요.
// 많이 들은 가수의 곡이 앞 10곡에 없으면 앞쪽 곡으로 채워요. 곡 목록이 저장돼 있지 않은 예전 링크만 대표곡(rep)을 써요
export const BGM_CHOICES = 5, SERVER_TRACKS = 10;
export function bgmChoices(link) {
  const l = link || {}, tracks = Array.isArray(l.tracks) ? l.tracks.filter((t) => t && t.title) : [];
  const artists = (Array.isArray(l.artists) ? l.artists : []).slice(0, BGM_CHOICES);
  const out = [];
  if (tracks.length) {
    // 서버(preferTrack)와 같은 기준: 괄호 앞까지 · 대소문자 · 공백 무시. 그 제목으로 처음 나오는 곡만 후보여야 고른 곡이 깔려요
    const key = (t) => (t.title.replace(/\s*[(\[].*$/, "") || t.title).toLowerCase().replace(/\s+/g, " ").trim();
    const head = tracks.slice(0, SERVER_TRACKS).filter((t, i, all) => all.findIndex((x) => key(x) === key(t)) === i);
    const seen = new Set();
    const push = (t, n) => { if (out.length >= BGM_CHOICES || seen.has(t)) return; seen.add(t); out.push({ artist: clip(t.artist, 40), title: clip(t.title, 80), cover: t.cover || "", n }); };
    for (const a of artists) { const t = head.find((x) => x.artist === a.name); if (t) push(t, a.n | 0); }
    for (const t of head) push(t, 0);
    return out;
  }
  for (const a of artists) {
    const rep = (a.rep && a.rep.title) ? a.rep : tracks.find((t) => t.artist === a.name);
    if (rep && rep.title) out.push({ artist: clip(a.name, 40), title: clip(rep.title, 80), cover: rep.cover || "", n: a.n | 0 });
  }
  return out;
}
// 고른 곡이 후보에 아직 있으면 그 곡, 아니면 첫 후보(가장 많이 들은 가수)
export const pickBgm = (choices, saved) => (saved && choices.find((c) => c.title === saved.title && c.artist === saved.artist)) || choices[0] || null;
// 링크를 한 번 다시 읽어야 하나요(예전에 불러온 링크) → 다시 읽으면 채워져요
//   · 대표곡을 모르는 가수가 있을 때
//   · 곡 목록(tracks)이 없을 때: 대표곡(rep)만으로는 영상 서버가 읽는 앞 10곡 안에 있는지 몰라서, 밖의 곡을 고르면 첫 곡이 깔려요
export const bgmNeedsRefresh = (link) => !!(link && link.url && (
  (Array.isArray(link.artists) && link.artists.some((a) => !a.rep)) ||
  !(Array.isArray(link.tracks) && link.tracks.some((t) => t && t.title))));

// 서버 요청 한도(4.5MB) 안에 들어가는지: 사진 data URL 길이 합으로 봐요
export const BODY_BUDGET = 4_200_000;
export const fitsBudget = (photos) => photos.reduce((n, p) => n + String(p || "").length, 0) <= BODY_BUDGET;

// 영상 서버의 단계 → 진행률(0~100). 서버가 %를 주지 않아서 단계와 그린 장면 수로 어림해요. 실패면 null
//   차례 기다림 3 · 이야기 쓰기 10 · 장면 그리기 20→80(그린 장면 비율) · 영상 굽기 90 · 완성 100
export function stagePercent(st) {
  const s = (st && st.stage) || "";
  if (s === "failed") return null;
  if (s === "ready") return 100;
  if (s === "rendering") return 90;
  if (s === "drawing") {
    const sc = st.scenes, total = sc ? sc.done + sc.failed + sc.pending : 0;
    return total ? Math.round(20 + 60 * (sc.done + sc.failed) / total) : 20;
  }
  if (s === "writing") return 10;
  return 3;
}

// 영상 서버의 단계 → 화면 글
export function stageLine(st) {
  const s = (st && st.stage) || "";
  const sc = st && st.scenes;
  if (s === "queued" || (st && st.queue)) return { step: 0, text: st && st.queue ? `차례를 기다리는 중 (앞에 ${st.queue}명)` : "차례를 기다리는 중" };
  if (s === "writing") return { step: 1, text: "그로롱이 내 한 해 이야기를 쓰는 중" };
  if (s === "drawing") {
    const total = sc ? sc.done + sc.failed + sc.pending : 0;
    return { step: 2, text: total ? `장면을 그리는 중 (${sc.done + sc.failed}/${total})` : "장면을 그리는 중" };
  }
  if (s === "rendering") return { step: 3, text: "영상으로 굽는 중" };
  if (s === "ready") return { step: 4, text: "완성!" };
  if (s === "failed") return { step: -1, text: "만들지 못했어요" };
  return { step: 0, text: "준비하는 중" };
}

// 기다리기를 그만둘 때: 영상 서버에 오래 닿지 않거나(down), 만든 지 너무 오래됐는데 아직 완성되지 않았으면(long).
// 보통 2~5분, 여럿이 차례를 기다려도 1시간 안에는 끝나요. 서버가 다시 켜지면 예전 영상은 사라질 수 있어서 끝없이 기다리지 않게요
export const WAIT_DOWN_MS = 10 * 60e3;
export const WAIT_LONG_MS = 90 * 60e3;
export function waitGiveUp({ startedAt, lastOk, now = Date.now() }) {
  if (now - startedAt > WAIT_LONG_MS) return { why: "long", text: "90분이 지나도 완성되지 않았어요. 그사이 영상 서버가 다시 켜졌을 수 있어요. 새로 만들어 주세요." };
  if (lastOk != null && now - lastOk > WAIT_DOWN_MS) return { why: "down", text: "영상 서버에 10분 넘게 연결되지 않아요. 잠시 뒤 새로 만들어 주세요." };
  return null;
}
