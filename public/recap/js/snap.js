// 화면 한 부분(DOM)을 그림(JPG)으로: 스토리 장 저장 · 공유에 써요. 바깥 라이브러리 없이 브라우저 기능만 써요.
//   1) 요소를 복제하면서 계산된 스타일을 하나하나 인라인으로 박아요(CSS 변수 · 클래스 없이도 같은 모양)
//   2) 그림(img)은 data: 주소로, 영상(video)은 지금 멈춘 장면을 그림으로 바꿔요
//   3) SVG foreignObject 에 넣어 Image 로 읽고, 캔버스에 그려 JPG 로 만들어요
// 한계: ::before/::after 장식과 웹 글꼴은 빠질 수 있어요(기기 기본 글꼴로 그려요). 움직이는 효과는 지금 보이는 모습으로 멈춰 찍혀요.
const SKIP = new Set(["animation", "animation-name", "animation-duration", "animation-delay", "transition", "transition-property", "transition-duration", "will-change"]);

function inlineStyles(src, dst) {
  const cs = getComputedStyle(src);
  let css = "";
  for (let i = 0; i < cs.length; i++) {
    const k = cs[i];
    if (SKIP.has(k) || k.startsWith("animation") || k.startsWith("transition")) continue;
    css += `${k}:${cs.getPropertyValue(k)};`;
  }
  dst.setAttribute("style", css + "animation:none;transition:none;");
  const a = src.children, b = dst.children;
  for (let i = 0; i < a.length; i++) if (b[i]) inlineStyles(a[i], b[i]);
}

async function toDataUrl(url) {
  if (!url || url.startsWith("data:")) return url;
  try {
    const r = await fetch(url, { cache: "force-cache" });
    const blob = await r.blob();
    return await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(""); fr.readAsDataURL(blob); });
  } catch { return ""; }
}

/** el → Blob(JPG). scale = 몇 배로 찍을지, foot = 아래에 쓸 글(워터마크) */
export async function nodeToBlob(el, { scale = 2, foot = "", bg = "#ffffff" } = {}) {
  // 들어오는 효과(한 번만 도는 애니메이션)는 끝난 모습으로 찍어요. 계속 도는 것(둥실둥실)은 그대로 둬요
  try { for (const a of el.getAnimations({ subtree: true })) { const t = a.effect && a.effect.getComputedTiming(); if (t && Number.isFinite(t.endTime)) a.finish(); } } catch { /* 옛 브라우저 */ }
  const rect = el.getBoundingClientRect();
  const W = Math.round(rect.width), H = Math.round(rect.height);
  const clone = el.cloneNode(true);
  inlineStyles(el, clone);
  // 영상 → 지금 장면 그림, 캔버스 → 그림
  const vids = el.querySelectorAll("video"), cvids = clone.querySelectorAll("video");
  vids.forEach((v, i) => {
    const img = document.createElement("img");
    try { const c = document.createElement("canvas"); c.width = v.videoWidth || 360; c.height = v.videoHeight || 640; c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); img.src = c.toDataURL("image/jpeg", 0.85); } catch { /* 못 찍으면 빈 칸 */ }
    img.setAttribute("style", cvids[i].getAttribute("style") || ""); cvids[i].replaceWith(img);
  });
  const cans = el.querySelectorAll("canvas"), ccans = clone.querySelectorAll("canvas");
  cans.forEach((c, i) => { const img = document.createElement("img"); try { img.src = c.toDataURL(); } catch { /* 못 읽는 캔버스 */ } img.setAttribute("style", ccans[i].getAttribute("style") || ""); ccans[i].replaceWith(img); });
  // 그림은 data: 로
  await Promise.all([...clone.querySelectorAll("img")].map(async (img) => { const d = await toDataUrl(img.getAttribute("src")); if (d) img.setAttribute("src", d); else img.remove(); img.removeAttribute("srcset"); }));
  // 배경 그림(url(...))도 data: 로
  const withBg = [clone, ...clone.querySelectorAll("*")].filter((n) => /url\(/.test(n.style.backgroundImage || ""));
  await Promise.all(withBg.map(async (n) => {
    const urls = [...n.style.backgroundImage.matchAll(/url\("?([^")]+)"?\)/g)].map((m) => m[1]);
    let v = n.style.backgroundImage;
    for (const u of urls) { const d = await toDataUrl(u); v = v.replace(u, d || ""); }
    n.style.backgroundImage = v;
  }));
  clone.style.position = "relative"; clone.style.inset = "auto"; clone.style.left = "0"; clone.style.top = "0"; clone.style.margin = "0"; clone.style.transform = "none";
  clone.setAttribute("xmlns", "http://www.w3.org/1999/xhtml");
  const xml = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject x="0" y="0" width="100%" height="100%">${xml}</foreignObject></svg>`;
  const img = new Image();
  img.decoding = "sync";
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode().catch(() => new Promise((ok, no) => { img.onload = ok; img.onerror = no; }));
  const footH = foot ? 44 : 0;
  const c = document.createElement("canvas"); c.width = W * scale; c.height = (H + footH) * scale;
  const g = c.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, W * scale, H * scale);
  // Safari 는 처음 그릴 때 안의 그림을 빠뜨리기도 해서 한 번 더 그려요
  await new Promise((r) => setTimeout(r, 60));
  g.drawImage(img, 0, 0, W * scale, H * scale);
  if (foot) {
    g.fillStyle = "#09090b"; g.fillRect(0, H * scale, c.width, footH * scale);
    g.fillStyle = "#ffffff"; g.font = `700 ${15 * scale}px -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif`; g.textBaseline = "middle";
    g.fillText(foot, 16 * scale, (H + footH / 2) * scale);
    g.fillStyle = "#bbf451"; g.textAlign = "right"; g.fillText("growit", (W - 16) * scale, (H + footH / 2) * scale);
  }
  return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("그림을 만들지 못했어요."))), "image/jpeg", 0.92));
}

/** 영상 주소 → at 초의 장면 한 장(JPG Blob). 영상 원래 크기로 찍어요. 못 찍거나 오래 걸리면 오류 */
export async function videoFrame(url, at, timeoutMs = 8000) {
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.preload = "auto";
  let timer = 0;
  const failed = new Promise((_, no) => {
    timer = setTimeout(() => no(new Error("장면을 찍는 데 너무 오래 걸려요.")), timeoutMs);
    v.addEventListener("error", () => no(new Error("영상을 열지 못했어요.")), { once: true });
  });
  const on = (name) => new Promise((ok) => v.addEventListener(name, ok, { once: true }));
  const grab = async () => {
    const loaded = on("loadeddata");
    v.src = url;
    v.play().catch(() => {}); // iOS 는 한 번 틀어야 장면을 읽어요
    await loaded;
    v.pause();
    if (!(v.duration > at)) throw new Error("영상이 너무 짧아요.");
    // 옮기기 전 장면(실제 사진일 수 있어요)이 찍히지 않게, 화면에 나온 장면의 시각까지 확인해요
    const shown = v.requestVideoFrameCallback
      ? new Promise((ok) => { const check = (_, m) => (Math.abs(m.mediaTime - at) < 0.2 ? ok() : v.requestVideoFrameCallback(check)); v.requestVideoFrameCallback(check); })
      : on("seeked");
    v.currentTime = at;
    await shown;
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("그림을 만들지 못했어요."))), "image/jpeg", 0.92));
  };
  try { return await Promise.race([grab(), failed]); }
  finally { clearTimeout(timer); v.pause(); v.removeAttribute("src"); v.load(); }
}

/** Blob 을 공유(되면) 또는 내려받기. text 를 주면 그림과 같이 보내요 */
export async function shareBlob(blob, name, title, text) {
  const file = new File([blob], name, { type: "image/jpeg" });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title, text }); return "shared"; } }
  catch (e) { if (e && e.name === "AbortError") return "cancel"; }
  const url = URL.createObjectURL(file); const a = document.createElement("a"); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "saved";
}
