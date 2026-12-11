// 릴스(영상)용 큰 사진(긴 변 1440px)을 이 폰의 브라우저 저장소(IndexedDB)에 넣어 둬요.
// localStorage 는 5MB 남짓이라 작은 사진(320·640px)만 두고, 큰 사진은 여기에 따로 둬요. 서버로는 영상 만들 때만 보내요.
const DB = "growit-photos", STORE = "sets", VER = 1;

function open() {
  return new Promise((ok, no) => {
    if (!("indexedDB" in self)) return no(new Error("no indexedDB"));
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function run(mode, fn) {
  const db = await open();
  try {
    return await new Promise((ok, no) => {
      const tx = db.transaction(STORE, mode), st = tx.objectStore(STORE);
      const out = fn(st);
      tx.oncomplete = () => ok(out && "result" in out ? out.result : undefined);
      tx.onerror = () => no(tx.error);
      tx.onabort = () => no(tx.error);
    });
  } finally { db.close(); }
}

// 고를 때 넣어 두고(putBigSet), 저장할 때 그 묶음만 남기고 나머지는 지워요(keepOnly)
export async function putBigSet(id, list) {
  try { await run("readwrite", (st) => { st.put(list, id); }); return true; }
  catch { return false; }
}
export async function keepOnly(id) {
  try {
    const keys = await run("readonly", (st) => st.getAllKeys());
    await run("readwrite", (st) => { for (const k of keys || []) if (k !== id) st.delete(k); });
  } catch { /* 못 지워도 괜찮아요 */ }
}
export async function getBigSet(id) {
  if (!id) return null;
  try { const v = await run("readonly", (st) => st.get(id)); return Array.isArray(v) ? v : null; }
  catch { return null; }
}
