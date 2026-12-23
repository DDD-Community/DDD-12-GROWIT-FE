import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const location = {
  hostname: "grow-it.me",
  origin: "https://grow-it.me",
  port: "",
  search: "",
};

let fetched;
const fetch = async (url, init) => { fetched = { url, init }; };
const context = vm.createContext({ location, URL, URLSearchParams, fetch });
const source = await readFile(new URL("../public/recap/js/growit-host.js", import.meta.url), "utf8");
const host = new vm.SourceTextModule(source, { context });
await host.link(() => new vm.SyntheticModule(["recapApiOrigin"], function () {
  this.setExport("recapApiOrigin", "https://api.grow-it.me");
}, { context }));
await host.evaluate();
const { recapFetch, recapPath } = host.namespace;
const roomId = "room_12345";

test("reels route takes precedence over a room in the URL", () => {
  location.search = `?reels=1&room=${roomId}`;
  assert.equal(recapPath(), "/");
  location.search = `?room=${roomId}&roomView=party&reels=1`;
  assert.equal(recapPath(), "/");
});

test("room routes still resolve when reels is absent", () => {
  location.search = `?room=${roomId}`;
  assert.equal(recapPath(), `/r/${roomId}`);
  location.search = `?room=${roomId}&roomView=town`;
  assert.equal(recapPath(), `/r/${roomId}/town`);
  location.search = `?room=${roomId}&reels=0`;
  assert.equal(recapPath(), `/r/${roomId}`);
});

test("recapFetch keeps the device query on video requests", async () => {
  const device = "device=7d9f4c1e-3a52-4b86-9c07-1e5d2f8a6b43";
  for (const query of [device, `quota=1&${device}`, `snow=1&${device}`]) {
    await recapFetch(`/api/video?${query}`, { method: "POST" });
    assert.equal(fetched.url, `https://api.grow-it.me/externals/recap/video?${query}`);
    assert.equal(fetched.init.method, "POST");
  }
});
