// 통합 나의 엔딩 크레딧: 여러 회고 방에 남긴 내 답을 한 편으로 합쳐요.
//   - 같은 질문(같은 크레딧 이름)에 같은 말로 답한 건 하나로 둬요(띄어쓰기·문장부호·대소문자는 무시).
//   - 같은 질문이라도 방마다 다르게 답했으면 둘 다 넣어요. 사진만 올린 답은 서로 비교할 수 없어서 따로 둬요.
//   - 같은 말인데 한쪽에만 사진이 있으면 사진이 있는 쪽을 써요.
//   - "나만 보기"가 된 답과 "친구들에게 한마디"는 넣지 않아요(친구들에게 한마디는 받은 쪽 크레딧에 들어가요).
// 계산만 하는 함수라 화면 밖(테스트)에서도 돌아가요.
const norm = (t) => String(t || "").toLowerCase().replace(/[\s.,!?~…·'"“”‘’()\-]/g, "");

export function mergeCredits(views, notes = [], nick = "나", myLook = 0) {
  const byKey = new Map(), order = [];
  let total = 0;
  for (const v of views) {
    for (const c of v.cards) {
      const a = c.mine;
      if (!a || a.private || c.toFriends) continue;
      total++;
      const alt = Number.isInteger(a.alt) && v.spares ? v.spares[a.alt] : null;
      const title = alt ? alt.credit : c.credit, scene = alt ? alt.scene : c.scene, emoji = alt ? alt.emoji : c.emoji;
      const k = a.text && norm(a.text) ? `${norm(title)}|${norm(a.text)}` : `${norm(title)}|photo|${v.room.id}|${c.i}`;
      const hit = byKey.get(k);
      if (hit) {
        if (!hit.rooms.includes(v.room.name)) hit.rooms.push(v.room.name);
        if (!hit.photo && a.photo) Object.assign(hit, { photo: true, src: { roomId: v.room.id, card: c.i, owner: v.me.id } });
        continue;
      }
      const item = { card: c.i, title, scene, emoji, text: a.text || "", photo: !!a.photo, rooms: [v.room.name], src: a.photo ? { roomId: v.room.id, card: c.i, owner: v.me.id } : null };
      byKey.set(k, item); order.push(item);
    }
  }
  order.sort((x, y) => x.card - y.card); // 카드 순서대로, 같은 카드는 먼저 모은 방 순서대로 (sort 는 안정적이에요)

  const seenNote = new Set();
  const mergedNotes = notes.filter((n) => n && n.text && !seenNote.has(n.from + "|" + norm(n.text)) && seenNote.add(n.from + "|" + norm(n.text)));

  const cast = [nick], looks = [myLook];
  for (const v of views) for (const m of v.members) if (m.id !== v.me.id && !cast.includes(m.name)) { cast.push(m.name); looks.push(m.look || 0); }

  const photos = {};
  const items = order.map((x, k) => { if (x.src) photos[k] = x.src; return { i: k, title: x.title, scene: x.scene, text: x.text, photo: x.photo }; });
  return {
    rooms: views.length, merged: total - order.length, notes: mergedNotes.length, photos,
    list: order.map(({ title, emoji, text, photo, rooms }) => ({ title, emoji, text, photo, rooms })),
    script: { roomName: `${views.length}개 방에서 모은 한 해`, name: nick, items, notes: mergedNotes, cast, looks, me: 0, year: 2026 },
  };
}
