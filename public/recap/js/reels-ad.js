import { h } from "./dom.js";
import { reelsAd } from "./reels-ad-config.js";

let scriptLoad;

function loadAdsense(client) {
  scriptLoad ??= new Promise((resolve, reject) => {
    const src = new URL("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js");
    src.searchParams.set("client", client);
    const script = h("script", { src: src.href, async: true, crossorigin: "anonymous" });
    script.addEventListener("load", resolve, { once: true });
    script.addEventListener("error", () => { script.remove(); reject(new Error("AdSense script unavailable")); }, { once: true });
    document.head.append(script);
  }).catch((error) => {
    scriptLoad = undefined;
    throw error;
  });
  return scriptLoad;
}

export function mountReelsWaitAd(container) {
  const ua = navigator.userAgent;
  const inApp = window.ReactNativeWebView || /GrowitRecap|KAKAOTALK|Instagram|FBAN|FBAV|; wv\)/i.test(ua)
    || (/iPhone|iPad|iPod/i.test(ua) && !/Safari\//.test(ua));
  // Keep invitation identifiers out of third-party ad requests.
  const hasRoomInvite = new URLSearchParams(location.search).has("room") || location.pathname.startsWith("/r/");
  if (!reelsAd || inApp || hasRoomInvite) return;

  const { client, slot } = reelsAd;
  const ad = h("ins", {
    class: "adsbygoogle", "data-ad-client": client, "data-ad-slot": slot,
    "data-ad-format": "horizontal", "data-full-width-responsive": "false",
  });
  const privacyUrl = new URL("../ad-privacy.html", import.meta.url);
  const section = h("aside", { class: "rl-wait-ad", "aria-label": "광고" },
    h("small", { class: "muted" }, "광고"), ad,
    h("a", { class: "muted", href: privacyUrl.pathname, target: "_blank", rel: "noopener noreferrer" }, "광고와 쿠키 안내"));
  container.append(section);
  void loadAdsense(client).then(() => {
    if (section.isConnected) (window.adsbygoogle ??= []).push({});
  }).catch(() => section.remove());
}
