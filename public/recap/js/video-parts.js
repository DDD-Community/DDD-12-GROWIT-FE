// 완성 영상·곡을 조각(3.5MB)으로 받아 이어 붙여요. 한 조각이 잠깐 끊겨도 처음부터가 아니라 그 조각만 다시 받아요
const WAITS = [1000, 3000, 6000]; // 다시 받기 전에 쉬는 시간. 세 번 더 해 보고 그만둬요
const MAX_PARTS = 40;
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** get(n) → Response. 없는 영상(404)처럼 다시 해도 같은 답은 바로 그만둬요. 끝까지 못 받으면 던져요(잘린 영상을 남기지 않게) */
export async function fetchParts(get, { type, wait = pause } = {}) {
  const parts = [];
  let total = null, got = 0;
  for (let n = 0; n < MAX_PARTS; n++) {
    const part = await onePart(get, n, wait);
    if (!part) break; // 끝을 지났어요
    total = total || part.total;
    parts.push(part.body); got += part.body.byteLength;
    if (!part.body.byteLength || (total && got >= total)) break;
  }
  if (!got || (total && got < total)) throw new Error("영상을 끝까지 받지 못했어요.");
  return new Blob(parts, { type });
}

async function onePart(get, n, wait) {
  for (let tried = 0; ; tried++) {
    let status = 0;
    try {
      const r = await get(n);
      status = r.status;
      if (status === 416) return null;
      if (r.ok) return { body: await r.arrayBuffer(), total: Number(r.headers.get("X-Total")) || null };
    } catch { status = 0; } // 연결이 끊겼거나 본문을 받다가 멈췄어요
    const again = status === 0 || status === 429 || status >= 500;
    if (!again || tried >= WAITS.length) throw Object.assign(new Error("영상을 받지 못했어요."), { status });
    await wait(WAITS[tried]);
  }
}
