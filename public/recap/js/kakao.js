// 카톡 파일 읽기: zip(아이폰) 또는 txt(안드로이드·PC) → 글
import { readZipTexts } from "./zip.js";
import { parseKakao, roomTitle } from "./kakao-parse.js";

export async function readKakaoFile(file) {
  if (file.size > 60 * 1024 * 1024) throw new Error("파일이 너무 커요 (60MB까지). '텍스트만 보내기'로 내보내 주세요.");
  const isZip = /\.zip$/i.test(file.name) || /zip/.test(file.type);
  const texts = isZip ? await readZipTexts(file) : [{ name: file.name, text: await file.text() }];
  const messages = texts.flatMap((t) => parseKakao(t.text).messages);
  if (!messages.length) throw new Error("카톡 대화 형식을 찾지 못했어요. 카톡의 '대화 내용 내보내기' 파일인지 확인해 주세요.");
  const title = texts.map((t) => roomTitle(t.text)).find(Boolean) || "";
  return { messages, title };
}
