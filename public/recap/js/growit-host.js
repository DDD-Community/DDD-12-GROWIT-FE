import { recapApiOrigin } from "./api-config.js";

const recapPage = "/recap/index.html";
const roomIdPattern = /^[A-Za-z0-9_-]{8,24}$/;
const roomPathPattern = /^\/r\/([A-Za-z0-9_-]{8,24})(?:\/(party|town))?\/?$/;
const localRoomService = location.hostname === "localhost" && location.port === "3011";
const productionSite = location.origin === "https://grow-it.me" || location.origin === "https://www.grow-it.me";
// The app WebView can retain the empty configuration from an older release.
const apiOrigin = localRoomService
  ? "http://localhost:3012"
  : recapApiOrigin || (productionSite ? "https://api.grow-it.me" : "");

export function roomIdFromInvite(input) {
  const value = input.trim();
  if (roomIdPattern.test(value)) return value;
  try {
    const url = new URL(value, location.origin);
    if (url.pathname === recapPage || url.pathname === "/recap/") {
      const id = url.searchParams.get("room");
      return roomIdPattern.test(id || "") ? id : null;
    }
    return url.pathname.match(roomPathPattern)?.[1] || null;
  } catch {
    return null;
  }
}

export function recapPath() {
  const params = new URLSearchParams(location.search);
  if (params.get("reels") === "1") return "/";
  const id = params.get("room");
  if (!roomIdPattern.test(id || "")) return "/";
  const view = params.get("roomView");
  return view === "party" || view === "town" ? `/r/${id}/${view}` : `/r/${id}`;
}

export function recapUrl(path = "/") {
  const url = new URL(path, location.origin);
  if (url.origin === location.origin && url.pathname === recapPage) {
    return url.pathname + url.search + url.hash;
  }
  if (url.origin !== location.origin) return recapPage;

  const match = url.pathname.match(roomPathPattern);
  if (match) {
    url.searchParams.set("room", match[1]);
    if (match[2]) url.searchParams.set("roomView", match[2]);
  }
  return recapPage + url.search + url.hash;
}

export const recapHistory = {
  pushState: (state, title, path) => history.pushState(state, title, recapUrl(path)),
  replaceState: (state, title, path) => history.replaceState(state, title, recapUrl(path)),
};

export function recapFetch(path, init) {
  if (!apiOrigin) {
    const body = JSON.stringify({ error: "회고 방과 영상 서버를 준비 중이에요.", code: "server" });
    return Promise.resolve(new Response(body, {
      status: 503,
      headers: { "Content-Type": "application/json" },
    }));
  }
  const apiPath = localRoomService ? path : "/externals/recap/" + path.slice("/api/".length);
  return fetch(apiOrigin + apiPath, { ...init, credentials: "omit", redirect: "error" });
}
