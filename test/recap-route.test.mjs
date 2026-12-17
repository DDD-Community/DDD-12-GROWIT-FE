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

const context = vm.createContext({ location, URL, URLSearchParams });
const source = await readFile(new URL("../public/recap/js/growit-host.js", import.meta.url), "utf8");
const host = new vm.SourceTextModule(source, { context });
await host.link(() => new vm.SyntheticModule(["recapApiOrigin"], function () {
  this.setExport("recapApiOrigin", "https://api.grow-it.me");
}, { context }));
await host.evaluate();
const { recapPath } = host.namespace;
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
