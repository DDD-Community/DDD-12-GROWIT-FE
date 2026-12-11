import { recapFetch, recapUrl } from "./js/growit-host.js";
// 그로잇 서비스 워커: 웹 푸시 알림만 다뤄요(오프라인 캐시는 하지 않아요)
// 서버는 내용 없이 "깨워 줘" 신호만 보내요 → 맡겨 둔 글(Recap 공개)이나 정해 둔 글(recap 완성)로 알림을 띄워요
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// 회고 방 Recap 공개 알림은 서버가 이 기기 주소의 해시로 글을 맡겨 둬요(lib/reveal.js). 있으면 그 글을, 없으면 recap 완성 글을 띄워요
async function revealNote() {
  try {
    const sub = await self.registration.pushManager.getSubscription();
    if (!sub) return null;
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sub.endpoint));
    const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const r = await recapFetch(`/api/push?note=${hex}`, { cache: "no-store" });
    if (!r.ok) return null;
    const { note } = await r.json();
    return note && note.title ? note : null;
  } catch { return null; }
}

self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    const note = await revealNote();
    if (note) {
      return self.registration.showNotification(note.title, {
        body: note.body || "",
        icon: "/recap/img/grorong/ai-face.png",
        badge: "/recap/icon.svg",
        tag: "growit-reveal",
        data: { url: note.url && note.url.startsWith("/") ? note.url : "/" },
      });
    }
    return self.registration.showNotification("나의 recap이 완성됐어요 🎬", {
      body: "그로롱이 대신 살아 본 내 1년 릴스를 확인해 보세요.",
      icon: "/recap/img/grorong/ai-face.png",
      badge: "/recap/icon.svg",
      tag: "growit-recap", // 앱이 열려 있을 때 띄운 알림과 겹치지 않게 같은 이름
      data: { url: "/?reels=1" },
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
