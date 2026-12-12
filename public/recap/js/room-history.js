// localStorage 저장이 막혀도 같은 브라우저에서 방 기록을 이어서 읽어요.
const DB = "growit-recap-room-history";
const STORE = "entries";
export const roomHistory = new Map();

function run(mode, action) {
  return new Promise((resolve) => {
    let request;
    try { request = indexedDB.open(DB, 1); } catch { resolve(null); return; }
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 1200);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" });
    request.onerror = request.onblocked = () => finish(null);
    request.onsuccess = () => {
      const db = request.result;
      if (done) { db.close(); return; }
      try {
        const tx = db.transaction(STORE, mode);
        const result = action(tx.objectStore(STORE));
        tx.oncomplete = () => { db.close(); finish(result.result); };
        tx.onabort = tx.onerror = () => { db.close(); finish(null); };
      } catch {
        db.close();
        finish(null);
      }
    };
  });
}

export async function loadRoomHistory() {
  const rows = await run("readonly", (store) => store.getAll());
  const updatedAt = (value) => value?.savedAt || value?.openedAt || value?.at || 0;
  let changed = false;
  for (const { key, value } of rows || []) {
    if (!roomHistory.has(key) || updatedAt(value) > updatedAt(roomHistory.get(key))) {
      roomHistory.set(key, value);
      changed = true;
    }
  }
  return changed;
}

export function putRoomHistory(key, value) {
  roomHistory.set(key, value);
  return run("readwrite", (store) => store.put({ key, value }));
}

export function deleteRoomHistory(key) {
  roomHistory.delete(key);
  return run("readwrite", (store) => store.delete(key));
}
