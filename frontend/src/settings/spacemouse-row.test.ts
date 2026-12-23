import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeHid, FakeMouse, fakePage, settle } from "../viewer/spacemouse.fixture.ts";
import { SETTINGS, type DevicePrefs, type SettingsEnv } from "./registry.ts";
import { SpaceMouseRow } from "./spacemouse-row.ts";

// #766: the row in Settings > Screen and controls.
const setting = SETTINGS.find((s) => s.id === "spacemouse")!;
const shown = () => setting.visible!({} as SettingsEnv);
const CHROME = "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36";

function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in v) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + flat(r.values[i])).join("");
  }
  return String(v);
}

function row(hid?: FakeHid) {
  const { store } = fakePage(hid);
  const prefs: DevicePrefs = { get: (k) => store.get(`home3d.${k}`) ?? null, set: (k, v) => void (v === null ? store.delete(`home3d.${k}`) : store.set(`home3d.${k}`, v)) };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const r = new SpaceMouseRow() as any;
  r.prefs = prefs;
  const told: string[] = [];
  r.dispatchEvent = (e: CustomEvent) => (told.push(e.type), true);
  return { r, store, told, text: () => flat(r.render()) };
}

test("the row is there with WebHID, and on an insecure address in a browser that has it", () => {
  const secure = (on: boolean) => Object.defineProperty(globalThis, "isSecureContext", { value: on, configurable: true });
  const agent = (userAgent: string) => Object.assign(navigator, { userAgent });
  fakePage(new FakeHid());
  assert.equal(shown(), true);
  fakePage();
  secure(true);
  agent(CHROME);
  assert.equal(shown(), false, "a browser that could, but does not");
  secure(false);
  assert.equal(shown(), true);
  agent(CHROME.replace("Safari", "Mobile Safari"));
  assert.equal(shown(), false, "a phone");
  agent("Mozilla/5.0 (Windows NT 10.0; rv:140.0) Gecko/20100101 Firefox/140.0");
  assert.equal(shown(), false, "Firefox");
  assert.equal(setting.scope, "device");
});

test("on an insecure address it says why, in one sentence, and has no button", () => {
  const { text } = row();
  assert.match(text(), /st_spacemouse_https/);
  assert.doesNotMatch(text(), /<button|spacemouse_new/);
});

test("Connect asks for multi-axis controllers only, opens the chosen one and switches the setting on", async () => {
  const hid = new FakeHid();
  const d = new FakeMouse();
  hid.answer = [d];
  const { r, store, told, text } = row(hid);
  assert.match(text(), /st_spacemouse_new<.*card_connect</s);
  assert.doesNotMatch(text(), /card_disconnect|st_spacemouse_other/);
  await r.connect();
  assert.deepEqual(hid.asked, { filters: [{ usagePage: 1, usage: 8 }] });
  assert.equal(d.opened, true);
  assert.equal(store.get("home3d.spacemouse"), "1");
  assert.deepEqual(told, ["device-change"]);
  assert.match(text(), /st_spacemouse_on<.*st_spacemouse_other<.*card_disconnect</s);
  assert.doesNotMatch(text(), /card_connect</);
});

test("closed without a choice, or another device: nothing changes", async () => {
  const hid = new FakeHid();
  const mouse = new FakeMouse(2);
  const { r, store } = row(hid);
  await r.connect();
  hid.answer = [mouse];
  await r.connect();
  assert.equal(mouse.opens, 0);
  assert.equal(store.size, 0);
});

test("a device that will not open is said in words", async () => {
  const hid = new FakeHid();
  hid.answer = new Error("refused");
  const { r, store, text } = row(hid);
  const said = console.warn;
  console.warn = () => undefined;
  await r.connect();
  console.warn = said;
  assert.match(text(), /st_spacemouse_failed/);
  assert.equal(store.size, 0);
});

test("Disconnect gives the device back to the browser; unplugged, the row offers Connect again", async () => {
  const d = new FakeMouse();
  const hid = new FakeHid();
  hid.answer = [d];
  const { r, store, text } = row(hid);
  await r.connect();
  hid.unplug(d);
  await r.look();
  assert.match(text(), /st_spacemouse_lost.*card_connect<.*card_disconnect</s);
  hid.plug(d);
  await r.look();
  assert.match(text(), /st_spacemouse_on/);
  await r.disconnect();
  await settle();
  assert.deepEqual([d.opened, d.forgotten, store.has("home3d.spacemouse")], [false, true, false]);
  assert.match(text(), /card_connect</);
});

test("Turn the other way is kept on this device", async () => {
  const { r, store, text } = row(new FakeHid([new FakeMouse()]));
  store.set("home3d.spacemouse", "1");
  r.set("spacemouse_other", true);
  assert.equal(store.get("home3d.spacemouse_other"), "1");
  assert.match(text(), /aria-pressed="?true/);
  r.set("spacemouse_other", false);
  assert.equal(store.has("home3d.spacemouse_other"), false);
});
