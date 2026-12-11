import { recapApiOrigin } from "../js/api-config.js";

const apiOrigin = recapApiOrigin || (location.origin === "https://grow-it.me" ? "https://api.grow-it.me" : "");
const embedded = Boolean(window.ReactNativeWebView) || navigator.userAgent.includes("GrowitRecap");
document.getElementById("browser-help").hidden = !embedded;
if (location.origin === "https://www.grow-it.me") {
  location.replace("https://grow-it.me" + location.pathname + location.search + location.hash);
}

const result = new URLSearchParams(location.hash.slice(1));
const messages = {
  cancelled: "연결을 취소했어요.",
  failed: "연결을 완료하지 못했어요.",
  missing_channel: "선택한 Google 계정에 YouTube 채널이 없어요.",
  scope_missing: "Google 읽기 권한에 동의해 주세요.",
};
if (location.hash) history.replaceState(null, "", location.pathname);

async function request(provider, action, method = "GET", query = "") {
  if (!apiOrigin) return { status: "unconfigured" };
  const url = `${apiOrigin}/externals/recap/integrations/${provider}/${action}${query}`;
  const response = await fetch(url, { method, credentials: "include", cache: "no-store" });
  const payload = await response.json();
  if (!response.ok) {
    const error = new Error(payload.message || "Google 요청을 완료하지 못했어요.");
    error.code = payload.code;
    throw error;
  }
  return payload;
}

function queryFor(action) {
  if (action !== "events") return "?limit=25";
  const now = new Date();
  const start = new Date(now.getTime() - 30 * 86400000);
  return "?" + new URLSearchParams({ from: start.toISOString(), to: now.toISOString(), limit: "25" });
}

for (const section of document.querySelectorAll("[data-provider]")) {
  const { provider } = section.dataset;
  const status = section.querySelector("[role=status]");
  const list = section.querySelector("ul");
  const buttons = [...section.querySelectorAll("button")];
  let connection;
  function update() {
    const state = connection?.status;
    for (const button of buttons) {
      if (button.dataset.action === "start") {
        button.disabled = embedded || !["not_connected", "reauth_required"].includes(state);
      } else {
        button.disabled = state !== "connected";
      }
    }
  }
  async function getStatus() {
    connection = await request(provider, "status");
    status.textContent = {
      unconfigured: "Google 연동을 준비 중이에요.",
      connected: connection.channel?.title ? `${connection.channel.title} 연결됨` : "연결됨",
      not_connected: "연결된 계정이 없어요.",
      reauth_required: "Google 계정을 다시 연결해 주세요.",
    }[connection.status] || "연결 상태를 확인하지 못했어요.";
    update();
  }

  section.addEventListener("click", async (event) => {
    const { action } = event.target.closest("button")?.dataset || {};
    if (!action) return;
    buttons.forEach((button) => { button.disabled = true; });
    try {
      if (action === "start") {
        const { url } = await request(provider, "start", "POST");
        location.assign(url);
        return;
      }
      if (action === "disconnect") {
        await request(provider, action, "POST");
        list.replaceChildren();
        await getStatus();
        return;
      }
      const { items, nextCursor } = await request(provider, action, "GET", queryFor(action));
      list.replaceChildren(...items.map((item) => {
        const entry = document.createElement("li");
        entry.textContent = item.title || "제목 없음";
        return entry;
      }));
      status.textContent = items.length === 0 ? "조회 결과가 없어요." : `${items.length}건 조회${nextCursor ? " · 처음 25건" : ""}`;
    } catch (error) {
      if (error.code === "reauth_required") {
        connection = { status: "reauth_required" };
        list.replaceChildren();
      }
      status.textContent = error.message;
    } finally {
      update();
    }
  });

  getStatus().then(() => {
    if (messages[result.get(provider)]) status.textContent = messages[result.get(provider)];
  }).catch(() => { status.textContent = "Google 연동 상태를 확인할 수 없어요."; });
}
