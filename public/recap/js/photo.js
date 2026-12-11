// 사진을 브라우저 안에서 작게 줄여요 (긴 변 720px, JPEG). 원본은 서버로 보내지 않아요.
const MAX_SIDE = 720;
const MAX_BYTES = 420_000; // data URL 길이 기준

// 품질을 0.4까지 낮춰도 bytes 를 넘으면(잎사귀·군중처럼 자잘한 사진) 크기를 0.8배씩 줄여 다시 해요.
// 예전엔 여기서 실패해서, 10장 중 한 장 때문에 영상용 사진 묶음 전체가 빠졌어요
export async function shrinkPhoto(file, { side = MAX_SIDE, bytes = MAX_BYTES } = {}) {
  const img = await load(file);
  const long = Math.max(img.width, img.height);
  try {
    for (let s = Math.min(side, long); s >= 64; s = Math.floor(s * 0.8)) {
      const scale = s / long;
      const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      try {
        for (const q of [0.8, 0.7, 0.6, 0.5, 0.4]) {
          const url = c.toDataURL("image/jpeg", q);
          if (!url.startsWith("data:image/jpeg")) throw new Error("사진을 열지 못했어요"); // 메모리가 모자라면 빈 그림("data:,")이 나와요
          if (url.length <= bytes) return url;
        }
      } finally { c.width = c.height = 0; } // 캔버스 메모리를 바로 돌려줘요. iPhone 사파리는 안 돌려주면 여러 장 고를 때 화면이 새로 고쳐질 수 있어요
    }
  } finally { if (img.close) img.close(); }
  throw new Error("사진이 너무 커요");
}

async function load(file) {
  if (window.createImageBitmap) {
    try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { /* 아래 방법으로 */ }
  }
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error("사진을 열지 못했어요")); };
    img.src = url;
  });
}

/** JPEG의 EXIF 찍은 날짜를 읽어요. 못 읽으면 null (캡처·PNG에는 날짜가 없어요) */
export async function readExifDate(file) {
  const x = await readExif(file);
  if (!x.taken) return null;
  const [d, t = "00:00"] = x.taken.split("T"), [y, mo, da] = d.split("-").map(Number), [hh, mm] = t.split(":").map(Number);
  return new Date(y, mo - 1, da, hh, mm);
}
/** JPEG의 EXIF에서 찍은 때와 위치를 읽어요. 이 폰 안에서만 읽고, 어디로도 보내지 않아요.
 *  taken: "YYYY-MM-DDTHH:MM"(사진에 적힌 그 동네 시각 그대로) 또는 null
 *  gps  : { lat, lng } 또는 null. 브라우저·폰 설정에 따라 사진을 고를 때 위치가 지워져 있는 경우가 많아요 */
export async function readExif(file) {
  try {
    const buf = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (buf.getUint16(0) !== 0xffd8) return { taken: null, gps: null };
    let off = 2;
    while (off + 4 < buf.byteLength) {
      const marker = buf.getUint16(off);
      const size = buf.getUint16(off + 2);
      if (marker === 0xffe1 && buf.getUint32(off + 4) === 0x45786966) return parseTiff(buf, off + 10);
      if ((marker & 0xff00) !== 0xff00) break;
      off += 2 + size;
    }
  } catch { /* 못 읽으면 비워 둬요 */ }
  return { taken: null, gps: null };
}
export function parseTiff(v, start) {
  const le = v.getUint16(start) === 0x4949;
  const u16 = (o) => v.getUint16(start + o, le), u32 = (o) => v.getUint32(start + o, le);
  const findTag = (ifd, tag) => {
    const n = u16(ifd);
    for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (u16(e) === tag) return e; }
    return -1;
  };
  const readAscii = (e) => { const len = u32(e + 4), at = len > 4 ? u32(e + 8) : e + 8; let s = ""; for (let i = 0; i < len - 1; i++) s += String.fromCharCode(v.getUint8(start + at + i)); return s; };
  const rationals = (e) => { const at = u32(e + 8); return [0, 1, 2].map((k) => { const d = u32(at + k * 8 + 4); return d ? u32(at + k * 8) / d : 0; }); };
  const ifd0 = u32(4);
  let date = null, gps = null;
  try {
    const exifPtr = findTag(ifd0, 0x8769);
    if (exifPtr >= 0) { const e = findTag(u32(exifPtr + 8), 0x9003); if (e >= 0) date = readAscii(e); }
    if (!date) { const e = findTag(ifd0, 0x0132); if (e >= 0) date = readAscii(e); }
  } catch { date = null; }
  try {
    const gp = findTag(ifd0, 0x8825);
    if (gp >= 0) {
      const g = u32(gp + 8);
      const latE = findTag(g, 2), lngE = findTag(g, 4), latR = findTag(g, 1), lngR = findTag(g, 3);
      if (latE >= 0 && lngE >= 0) {
        const dms = (a) => a[0] + a[1] / 60 + a[2] / 3600;
        let lat = dms(rationals(latE)), lng = dms(rationals(lngE));
        if (latR >= 0 && String.fromCharCode(v.getUint8(start + latR + 8)) === "S") lat = -lat;
        if (lngR >= 0 && String.fromCharCode(v.getUint8(start + lngR + 8)) === "W") lng = -lng;
        if ((lat || lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) gps = { lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4 };
      }
    }
  } catch { gps = null; }
  const m = date && date.match(/^(\d{4}):(\d{2}):(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  return { taken: m ? `${m[1]}-${m[2]}-${m[3]}T${m[4] || "00"}:${m[5] || "00"}` : null, gps };
}
