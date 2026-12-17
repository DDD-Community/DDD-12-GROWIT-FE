// 친구 답장 바텀시트(app.js friendReplied)에 넣을 답장 고르기. 화면 없이 시험할 수 있게 따로 둬요
// 아직 안 알린 답장만 남겨요. 같은 편지에 새 답장이 달려도 이미 알린 친구 이름은 다시 넣지 않아요(who · keys 는 같은 순서예요)
export function freshReplies(replies, seen) {
  const was = new Set(seen);
  return replies.map((r) => {
    const keep = r.keys.map((k, j) => (was.has(k) ? -1 : j)).filter((j) => j >= 0);
    return keep.length ? { ...r, who: keep.map((j) => r.who[j]), keys: keep.map((j) => r.keys[j]) } : null;
  }).filter(Boolean);
}
