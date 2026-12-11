// ChatGPT·Claude "데이터 내보내기" 파일(zip 또는 conversations.json)을 폰 안에서 읽어,
// 올해 AI에게 가장 많이 물어본 주제를 세어요. 대화 원문은 이 기기 밖으로 나가지 않고, 고른 요약 한 줄만 남아요.
import { readZipTexts } from "./zip.js";

const STOP = new Set(("방법 질문 요청 도움 관련 정리 설명 추천 문의 작성 분석 대한 위한 가이드 팁 내용 문제 사용 이해 차이 해결 확인 비교 예시 만들기 하기 대화 새 채팅 " +
  "어떻게 무엇 뭐 좀 이거 그거 저거 그리고 하는 있는 없는 되는 같은 대해 위해 통해 알려 알려줘 해줘 써줘 짜줘 줘요 주세요 부탁 만들어 해주세요 할까 있을까 있어 더 다시 " +
  "how to the a an for and of in on with what is are can my your help new chat about vs using use from into tips guide request question").split(" "));
const JOSA = /(하려면|하는|하기|으로|할|에서|에게|한테|까지|부터|처럼|이랑|하고|은|는|이|가|을|를|의|에|로|와|과|도|만)$/;

export function words(text) {
  return String(text || "").toLowerCase().split(/[^0-9a-z가-힣+#]+/).map((w) => (/[가-힣]/.test(w) && w.length >= 3 ? w.replace(JOSA, "") : w))
    .filter((w) => w.length >= 2 && !STOP.has(w) && !/^\d+$/.test(w));
}

const yearOf = (t) => (t ? new Date(t).getFullYear() : 0);
const clip = (s, n) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n) + "…" : t; };

// 한 대화 → { title, at, asks }
function fromChatGpt(c) {
  const nodes = Object.values(c.mapping || {}).map((n) => n && n.message).filter((m) => m && m.author && m.author.role === "user");
  nodes.sort((a, b) => (a.create_time || 0) - (b.create_time || 0));
  const first = nodes.map((m) => (m.content && Array.isArray(m.content.parts) ? m.content.parts.find((p) => typeof p === "string" && p.trim()) : "")).find(Boolean) || "";
  const t = c.create_time || c.update_time;
  return { title: clip(c.title || first, 40), first: clip(first, 80), at: t ? t * 1000 : 0, asks: nodes.length };
}
function fromClaude(c) {
  const mine = (c.chat_messages || []).filter((m) => m && m.sender === "human");
  const first = mine.map((m) => m.text || (Array.isArray(m.content) ? m.content.map((x) => x && x.text).filter(Boolean).join(" ") : "")).find((x) => x && x.trim()) || "";
  return { title: clip(c.name || first, 40), first: clip(first, 80), at: Date.parse(c.created_at || c.updated_at) || 0, asks: mine.length };
}

// conversations.json 내용(배열) → 올해 대화와 주제
export function aiTopics(list, year = 2026) {
  if (!Array.isArray(list)) throw new Error("대화 목록을 찾지 못했어요. 내보내기 파일의 conversations.json 인지 확인해 주세요.");
  const app = list.some((c) => c && c.mapping) ? "ChatGPT" : list.some((c) => c && c.chat_messages) ? "Claude" : "";
  if (!app) throw new Error("ChatGPT·Claude 내보내기 형식이 아니에요.");
  const convs = list.filter(Boolean).map(app === "ChatGPT" ? fromChatGpt : fromClaude).filter((c) => yearOf(c.at) === year && c.asks > 0);
  const df = new Map();
  for (const c of convs) {
    for (const w of new Set(words(`${c.title} ${c.first}`))) {
      const e = df.get(w) || { word: w, n: 0, asks: 0, titles: [] };
      e.n++; e.asks += c.asks; if (e.titles.length < 3 && c.title) e.titles.push(c.title);
      df.set(w, e);
    }
  }
  const topics = [...df.values()].filter((e) => e.n >= 2 || convs.length < 8).sort((a, b) => b.n - a.n || b.asks - a.asks).slice(0, 12);
  const months = Array(12).fill(0);
  for (const c of convs) months[new Date(c.at).getMonth()]++;
  const top = [...convs].sort((a, b) => b.asks - a.asks).slice(0, 5).map((c) => ({ title: c.title, asks: c.asks }));
  return { app, year, total: convs.length, asks: convs.reduce((n, c) => n + c.asks, 0), topics, months, top };
}

// 파일(zip·json) → aiTopics 결과
export async function readAiExport(file, year = 2026) {
  if (file.size > 300 * 1024 * 1024) throw new Error("파일이 너무 커요 (300MB까지).");
  const isZip = /\.zip$/i.test(file.name) || /zip/.test(file.type);
  const texts = isZip
    ? await readZipTexts(file, { match: /(^|\/)conversations[^/]*\.json$/i, missing: "zip 안에 conversations.json 이 없어요. ChatGPT·Claude의 '데이터 내보내기'로 받은 zip을 넣어 주세요." })
    : [{ name: file.name, text: await file.text() }];
  const list = [];
  for (const t of texts) {
    let v;
    try { v = JSON.parse(t.text.replace(/^﻿/, "")); } catch { throw new Error("대화 파일을 읽지 못했어요. 내보내기로 받은 파일 그대로 넣어 주세요."); }
    list.push(...(Array.isArray(v) ? v : Array.isArray(v && v.conversations) ? v.conversations : []));
  }
  return aiTopics(list, year);
}

/* ---------- 프롬프트로 가져오기: 내 AI가 준 답 → 같은 주제 모양 ----------
   AI에게 JSON으로 달라고 하지만, 목록이나 문장으로 답해도 최대한 주제를 꺼내요. */
export const AI_TOPIC_PROMPT = (year = 2026) => `${year}년에 나와 나눈 대화를 최대한 많이 돌아보고, 아래 형식의 JSON을 \`\`\`json 코드 블록 하나로만 답해 줘.

- topics: 내가 물어본 주제를 많이 물어본 순서로 5~10개. n 은 대략 몇 번 물어봤는지, examples 는 그 주제로 나눈 대화나 질문을 짧게 1~3개.
- months: 1월~12월에 나와 대화가 많았던 정도를 0~10 숫자 12개로. 모르면 빼.
- firsts: 올해 처음 물어본 새로운 분야 1~3개.
- summary: 올해 내가 너와 나눈 대화를 친구에게 소개하는 한 문장.
기억에 없는 건 지어내지 말고 빼 줘. 개인정보·다른 사람 이름·회사 기밀은 넣지 마.

{
  "year": ${year},
  "topics": [ { "name": "주제", "n": 0, "examples": ["예시 질문"] } ],
  "months": [0,0,0,0,0,0,0,0,0,0,0,0],
  "firsts": ["새로 물어본 분야"],
  "summary": "한 문장 소개"
}`;

const tidy = (s, n = 40) => String(s == null ? "" : s).replace(/\*\*/g, "").replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, "").replace(/\s+/g, " ").trim().slice(0, n);

export function parsePromptAnswer(raw, year = 2026) {
  const text = String(raw || "").replace(/^﻿/, "");
  if (!text.trim()) throw new Error("AI 답을 붙여 넣어 주세요.");
  let data = null;
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1] : text;
  const a = body.indexOf("{"), b = body.lastIndexOf("}");
  if (a >= 0 && b > a) { try { data = JSON.parse(body.slice(a, b + 1)); } catch { data = null; } }

  let topics = [], months = Array(12).fill(0), firsts = [], summary = "";
  if (data && Array.isArray(data.topics)) {
    topics = data.topics.map((t, i, all) => {
      const o = typeof t === "string" ? { name: t } : t || {};
      const word = tidy(o.name || o.topic || o.title, 30);
      const n = Number.isFinite(+o.n) && +o.n > 0 ? Math.round(+o.n) : Number.isFinite(+o.count) && +o.count > 0 ? Math.round(+o.count) : 0;
      const ex = (Array.isArray(o.examples) ? o.examples : typeof o.examples === "string" ? [o.examples] : []).map((x) => tidy(x, 60)).filter(Boolean).slice(0, 3);
      return { word, n, titles: ex, rank: all.length - i };
    }).filter((t) => t.word);
    if (Array.isArray(data.months) && data.months.length === 12) months = data.months.map((x) => Math.max(0, +x || 0));
    firsts = (Array.isArray(data.firsts) ? data.firsts : []).map((x) => tidy(x, 30)).filter(Boolean).slice(0, 3);
    summary = tidy(data.summary, 120);
  } else {
    // 목록·문장으로 답했을 때: 줄마다(또는 · , 로 나눈) 주제를 꺼내요. "(12번)" 같은 횟수는 n 으로
    const lines = text.split(/\r?\n/).map((l) => l.replace(/^[\s>*#\-•\d.)]+/, "").trim()).filter(Boolean);
    const parts = lines.length === 1 ? lines[0].split(/\s*[·,|/]\s*/) : lines;
    topics = parts.map((p, i, all) => {
      const head = p.split(/[:：]/)[0];
      const m = head.match(/[(（]?\s*(?:약\s*)?(\d+)\s*(?:번|회|개|times)?\s*[)）]?\s*$/);
      const word = tidy(head.replace(/[(（][^)）]*[)）]\s*$/, ""), 30);
      const ex = p.includes(":") || p.includes("：") ? [tidy(p.split(/[:：]/).slice(1).join(":"), 60)].filter(Boolean) : [];
      return { word, n: m ? +m[1] : 0, titles: ex, rank: all.length - i };
    }).filter((t) => t.word && t.word.length <= 30);
  }
  const seen = new Set();
  topics = topics.filter((t) => !seen.has(t.word) && seen.add(t.word)).slice(0, 10);
  if (!topics.length) throw new Error("AI 답에서 주제를 찾지 못했어요. 질문을 다시 복사해 AI에게 보내 주세요.");
  return { app: "내 AI", year, total: 0, asks: topics.reduce((s, t) => s + t.n, 0), topics, months, firsts, summary, top: [] };
}
