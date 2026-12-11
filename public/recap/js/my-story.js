// 내 Recap 스토리 장 만들기: 「나의 Recap」 화면(reels.js)과 방에 올릴 때(room-recap.js)가 같이 써요.
// 내 폰에 있는 5개 질문 답 · 사진 · 리캡 링크 · 사주와 영상 서버 결과(result)를 buildStory() 에 넘겨요
import { dataItem } from "./mydata.js";
import { QNA, qnaState, answerLine, qnaAnswers, qnaParts, mySaju } from "./qna.js";
import { buildStory } from "./story-data.js";
import { bgmChoices, pickBgm, videoFields } from "./video-input.js";

const NOTES = "growit-reels-notes";  // 사진마다 쓴 한 줄 { bigId, notes: [] } — reels.js 와 같은 열쇠
const BGM = "growit-reels-bgm";      // 고른 BGM 곡 { title, artist }
const get = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
const qline = (id) => { const qa = QNA.find((q) => q.id === id); return qa ? answerLine(qa, qnaState().answers.find((a) => a.id === id)) : ""; };

/** 내 스토리 장들. result = 영상 서버 결과, playing = 실제로 깔린 BGM 곡, chapters = 영상 안 장면 시작 시각(초) */
export function myStoryPages({ name = "나", result = null, playing = null, chapters = null } = {}) {
  const photoItem = dataItem("photo"), musicItem = dataItem("music");
  const saved = get(NOTES);
  const bigId = photoItem && photoItem.meta && photoItem.meta.bigId;
  const notes = saved && saved.bigId === bigId && Array.isArray(saved.notes) ? saved.notes : [];
  const f = videoFields({ photoItem, musicItem, word: qline("word"), goal: qline("goal"), name, notes, answers: qnaAnswers() });
  const link = musicItem && musicItem.meta && musicItem.meta.link;
  return buildStory({ name: name || "나", qa: qnaParts(), photos: f.count ? photoItem.meta.photos : [], months: f.fields.months, notes, answers: f.fields.answers,
    link, bgm: playing || pickBgm(bgmChoices(link), get(BGM)), result, video: true, chapters, saju: mySaju(), seed: (Date.now() / 864e5) | 0 });
}
