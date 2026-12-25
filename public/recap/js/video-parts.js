// 완성 영상·곡을 조각(3.5MB)으로 받아 이어 붙여요. 한 조각이 잠깐 끊겨도 처음부터가 아니라 그 조각만 다시 받아요
export const PART = 3.5 * 1024 * 1024; // 서버의 CHUNK(lib/video.js)와 같아야 해요
const WAITS = [1000, 3000, 6000, 10000]; // 다시 받기 전에 쉬는 시간. 네 번 더 해 보고 그만둬요(BE 가 새로 깨어나는 데 20초 넘게 걸리기도 해요)
const MAX_PARTS = 40, AT_ONCE = 2; // 더 늘리면 BE(Lambda)가 요청마다 새로 깨어나 오히려 늦어요
const PART_MS = 35000; // 서버는 30초 안에 답해요
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** get(n, signal) → Response. partMs 넘게 멈추면 signal 로 끊고 다시 받아요. 첫 조각에서 전체 크기를 알아낸 뒤 나머지를 두 개씩 같이 받아요.
 * 없는 영상(404)처럼 다시 해도 같은 답은 바로 그만둬요. 끝까지 못 받으면 던져요(잘린 영상을 남기지 않게)
 * onState({ percent, retrying }): 받은 양과, 끊겨서 다시 받는 중인지 */
export async function fetchParts(get, { type, wait = pause, size = PART, partMs = PART_MS, onState = () => {} } = {}) {
  let total = null, got = 0, stopped = false;
  const waiting = new Set(); // 다시 받으려고 쉬거나 다시 받는 중인 조각
  const tell = () => onState({ percent: total ? Math.min(99, Math.floor(100 * got / total)) : 0, retrying: waiting.size > 0 });
  const one = async (n) => {
    const part = await onePart((k) => get(k, AbortSignal.timeout(partMs)), n, wait, () => { waiting.add(n); tell(); }, () => stopped);
    waiting.delete(n);
    if (part) { total = total || part.total; got += part.body.byteLength; tell(); }
    return part;
  };
  const first = await one(0);
  const parts = first ? [first.body] : [];
  if (first && total) {
    const count = Math.ceil(total / size);
    if (count > MAX_PARTS) throw new Error("영상이 너무 커요.");
    let next = 1;
    const worker = async () => {
      while (next < count && !stopped) {
        const n = next++;
        try { const part = await one(n); parts[n] = part ? part.body : new ArrayBuffer(0); }
        catch (e) { stopped = true; throw e; }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  } else if (first) { // 전체 크기를 모르면 끝이 나올 때까지 하나씩 받아요
    for (let n = 1; n < MAX_PARTS && parts[n - 1].byteLength; n++) {
      const part = await one(n);
      if (!part) break;
      parts.push(part.body);
    }
  }
  if (!got || (total && got !== total)) throw new Error("영상을 끝까지 받지 못했어요.");
  return new Blob(parts, { type });
}

async function onePart(get, n, wait, onRetry, stopped) {
  for (let tried = 0; ; tried++) {
    let status = 0, why = "연결이 끊기거나 너무 늦어요.";
    try {
      const r = await get(n);
      status = r.status;
      if (status === 416) return null;
      if (r.ok) return { body: await r.arrayBuffer(), total: Number(r.headers.get("X-Total")) || null };
      why = (await r.json().catch(() => ({}))).error || why;
    } catch { status = 0; } // 연결이 끊겼거나 본문을 받다가 멈췄어요
    const again = status === 0 || status === 429 || status >= 500;
    if (!again || tried >= WAITS.length || stopped()) throw Object.assign(new Error(why), { status });
    onRetry();
    await wait(WAITS[tried]);
  }
}
