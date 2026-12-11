// zip 안에서 원하는 글 파일만 꺼내요(카톡 내보내기의 txt, ChatGPT·Claude 내보내기의 conversations.json). (라이브러리 없이, 브라우저 압축 해제 기능 사용)
export async function readZipTexts(file, { match = /\.(txt|csv)$/i, missing = "zip 안에 대화 파일(txt)이 없어요." } = {}) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const v = new DataView(buf.buffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("zip 파일이 아니에요.");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const out = [];
  for (let n = 0; n < count && p + 46 <= buf.length; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!match.test(name) || /__MACOSX|\/\._/.test(name)) continue;
    const lh = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = buf.subarray(lh, lh + csize);
    let raw;
    if (method === 0) raw = data;
    else if (method === 8) {
      if (!("DecompressionStream" in window)) throw new Error("이 브라우저는 zip을 풀 수 없어요. txt 파일로 올려 주세요.");
      raw = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    } else continue;
    out.push({ name, text: new TextDecoder("utf-8").decode(raw) });
  }
  if (!out.length) throw new Error(missing);
  return out;
}
