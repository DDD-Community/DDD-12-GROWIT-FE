import { recapFetch, recapUrl } from "./js/growit-host.js";
// 그로잇 서비스 워커: 웹 푸시 알림만 다뤄요(오프라인 캐시는 하지 않아요)
// 서버는 내용 없이 "깨워 줘" 신호만 보내요 → 맡겨 둔 글(Recap 공개)이나 정해 둔 글(recap 완성)로 알림을 띄워요
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// 서버는 푸시마다 보낼 글을 이 기기 주소의 해시로 맡겨 둬요(Recap 공개 lib/reveal.js · recap 완성 api/push.js). 받아 가면 서버에서 지워요
async function pendingNotes() {
  try {
    const sub = await self.registration.pushManager.getSubscription();
    if (!sub) return [];
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sub.endpoint));
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const r = await recapFetch(`/api/push?note=${hex}`, { cache: "no-store" });
    if (!r.ok) return [];
    const { notes, note } = await r.json();
    return (Array.isArray(notes) ? notes : [note]).filter((n) => n && n.title);
  } catch { return []; }
}

const show = (note) => self.registration.showNotification(note.title, {
  body: note.body || "",
  icon: "/recap/img/grorong/ai-face.png",
  badge: "/recap/icon.svg",
  tag: note.tag || "growit-reveal:" + (note.url || ""), // 공개 알림은 방마다 따로, 같은 방 알림은 덮어써서 두 번 안 쌓여요
  data: { url: note.url && note.url.startsWith("/") ? note.url : "/", at: Date.now() },
});

self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    const notes = await pendingNotes();
    if (notes.length) return Promise.all(notes.map(show));
    // 글이 없으면 30초 안에 먼저 온 푸시가 이 푸시 몫까지 받아 간 거예요 → 그 알림을 그대로 다시 보여요(조용히 덮어써요)
    const recent = (await self.registration.getNotifications()).filter((n) => (n.tag || "").startsWith("growit") && Date.now() - ((n.data && n.data.at) || 0) < 30e3);
    if (recent.length) {
      const n = recent[recent.length - 1];
      return self.registration.showNotification(n.title, { body: n.body, icon: n.icon, badge: n.badge, tag: n.tag, data: n.data });
    }
    // 글을 못 받아 왔어요(네트워크 등): 어떤 알림인지 모르니 틀린 말 대신 앱으로만 안내해요
    return self.registration.showNotification("그로잇에 새 소식이 있어요", {
      body: "눌러서 확인해 보세요.",
      icon: "/recap/img/grorong/ai-face.png",
      badge: "/recap/icon.svg",
      tag: "growit-news",
      data: { url: "/" },
    });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = recapUrl(e.notification.data?.url || "/");
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const w = wins.find((c) => c.url.startsWith(self.registration.scope));
    if (w) { await w.focus(); return w.navigate(url).catch(() => {}); }
    return self.clients.openWindow(url);
  })());
});
