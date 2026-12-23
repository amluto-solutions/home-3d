import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { englishTable } from "../i18n.ts";
import { lateEnglish } from "../i18n-late.ts";
import type { Building } from "../model.ts";

const g = globalThis as Record<string, any>;
g.matchMedia ??= () => ({ matches: false });
g.window ??= g;
g.requestAnimationFrame ??= () => 1;
g.cancelAnimationFrame ??= () => undefined;
Object.assign(g.window, { addEventListener: () => undefined, removeEventListener: () => undefined });

const { looksOf, ShareDialog } = await import("./share-dialog.ts");
const { canShare, inCompanion, KEEP_MS, share } = await import("./hand-over.ts");

const texts = { ...englishTable(), ...lateEnglish } as Record<string, string>;
const t = (key: string, vars: Record<string, unknown> = {}) => {
  assert.ok(texts[key], `no text for ${key}`);
  return texts[key].replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));
};

function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in v) {
    const r = v as unknown as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  return typeof v === "object" ? "" : String(v);
}

const room = { id: "r", name: "Ada's room", area_id: "a", points: [[0, 0], [4, 0], [4, 4]] };
const home = (settings = {}): Building =>
  ({ floors: ["Ground", "Upper"].map((name, i) => ({ id: `f${i}`, name, elevation: i * 2.5, height: 2.5, rooms: [room], furniture: [], placements: [], openings: [] })), settings: { roof: { type: "none" }, ...settings } }) as unknown as Building;

/** The dialog with a stage that films nothing. */
function dialog(o: Record<string, unknown> = {}, stage: Record<string, unknown> = {}) {
  const log: string[] = [];
  const d = new (ShareDialog as any)();
  d.options = {
    building: home(), explode: true, floorId: null, view: { theta: 1, phi: 0.2 }, hidden: new Set(), look: { style: { base: "neon" } }, kind: () => ({ vehicle: false, camera: false, ownModel: false }),
    dress: async () => undefined, lamps: () => [], mapCredit: "© OpenStreetMap contributors", rest: (on: boolean) => log.push(on ? "rests" : "wakes"), t, ways: async () => [{ kind: "recorder", size: [720, 1280], mime: "video/webm", bitrate: 1 }], ...o,
  };
  Object.defineProperty(d, "isConnected", { value: true, writable: true });
  d.stage = {
    theta: 1, phi: 1, held: false, credits: {}, redraw: () => undefined, now: () => undefined, fit: () => ({ target: [0, 0, 0], radius: 9 }), place: () => undefined, setShape: () => undefined,
    show: async () => true, settle: async () => true, thumbs: async () => undefined, film: async () => ({ toBlob: (done: (b: Blob) => void) => done(new Blob(["x"])) }),
    dispose: () => log.push("disposed"), viewer: { controls: { view: { radius: 9, target: { x: 0, y: 0, z: 0 } } } }, ...stage,
  };
  // the page's own parts: none of them is drawn here
  d.layout = d.glow = d.sway = d.kick = () => undefined;
  d.looks = looksOf([{ id: "f1" }, { id: "f0" }], "evening");
  d._look = d.looks[0];
  d._phase = "ready";
  return { d, log };
}

const nav = (n: object) => Object.defineProperty(globalThis, "navigator", { value: n, configurable: true });
const png = () => new File([new Uint8Array(1)], "home-3d-share.png", { type: "image/png" });

test("the looks: the whole house, its floors apart and each floor, in the light of the 3D view first; one floor needs only the lights", () => {
  assert.deepEqual(looksOf([{ id: "up" }, { id: "down" }], "evening").map((l) => l.id), ["all|evening", "all|day", "apart|evening", "apart|day", "up|evening", "up|day", "down|evening", "down|day"]);
  assert.deepEqual(looksOf([{ id: "one" }], "day").map((l) => l.id), ["all|day", "all|evening"]);
  const { d } = dialog();
  assert.deepEqual(d.looks.slice(3, 5).map((l: unknown) => d.lookName(l)), ["Floors apart, Day", "Upper, Evening, lamps on"]);
  assert.deepEqual([d.scene(d.looks[2]).explode, d.scene(d.looks[2]).floorId, d.scene(d.looks[4]).explode, d.scene(d.looks[4]).floorId], [true, null, false, "f1"]);
});

test("the switches: the map warns and is off, the line is on, own models only where the plan has some; what stays out is told", () => {
  const { d } = dialog();
  assert.match(flat(d.render()), /No names, people, cars or cameras/);
  const plain = flat(d.renderMore(true));
  assert.match(plain, /Left out: names, labels, states, people, pets, cars, cameras and safes/);
  assert.doesNotMatch(plain, /Show the surroundings|own 3D models/);
  assert.deepEqual([d._map, d._models, d._made], [false, false, true]);
  const { d: m } = dialog({ building: home({ surroundings: { on: true, lat: 1, lon: 1, buildings: [{}], ways: [], areas: [] } }) });
  assert.match(flat(m.renderMore(true)), /Show the surroundings[\s\S]*can show people where the house is/);
});

test("the map's licence line is in the picture whenever the map is, and no other text but the line that can go", () => {
  const { d } = dialog();
  d.credit();
  assert.deepEqual(d.stage.credits, { made: "Made with Home 3D", map: null });
  d._map = true;
  d._made = false;
  d.credit();
  assert.deepEqual(d.stage.credits, { made: null, map: "© OpenStreetMap contributors" });
});

test("one button: Share where the device has a share sheet, else Download; a browser that can not film shows no Video", () => {
  const { d } = dialog();
  assert.match(flat(d.renderGo(true)), /Share/);
  assert.match(flat(d.renderGo(true)), /Video/);
  assert.doesNotMatch(flat(d.renderGo(false)), />Share</);
  assert.match(flat(d.renderGo(false)), /<span>Download/);
  d._ways = [];
  assert.doesNotMatch(flat(d.renderGo(true)), /Video/);
});

test("the file is made as soon as the house stands, and the tap hands it over in the same moment", async () => {
  const { d } = dialog();
  const had = globalThis.navigator;
  try {
    let got = 0;
    nav({ share: async () => void got++ });
    await d.work();
    assert.equal(d._file.file.name, "home-3d-share.png");
    void d.send();
    assert.equal(got, 1, "before anything was waited for: Safari and Chrome count the tap only until then");
    await new Promise((r) => setTimeout(r));
    assert.deepEqual([d._sent, d._msg.quiet], [true, true]);
  } finally {
    nav(had);
    d.drop();
    clearTimeout(d.sentTimer);
    clearTimeout(d.msgTimer);
  }
});

test("a tap before the file is ready waits for it; where the browser then wants a fresh tap, the page says so", async () => {
  const had = globalThis.navigator;
  try {
    for (const [isActive, sheets] of [[true, 1], [false, 0]] as const) {
      let got = 0;
      nav({ share: async () => void got++, userActivation: { isActive } });
      const { d } = dialog();
      const sent = d.send();
      assert.equal(d._waits, true);
      d.present(png());
      await sent;
      assert.equal(got, sheets);
      assert.equal(d._waits, false);
      if (!isActive) assert.match(d._msg.text, /Tap Share once more/);
      clearTimeout(d.sentTimer);
      clearTimeout(d.msgTimer);
    }
  } finally {
    nav(had);
  }
});

test("a change drops the file, the film on its way and the tap that waited: nothing old is ever shared", async () => {
  const { d } = dialog();
  let got = 0;
  const had = globalThis.navigator;
  try {
    nav({ share: async () => void got++, userActivation: { isActive: true } });
    d.present(png());
    d.pick(d.looks[1]);
    assert.equal(d._file, null);
    const sent = d.send();
    const job = (d.job = { cancelled: false });
    d.pick(d.looks[2]);
    await sent;
    assert.deepEqual([job.cancelled, d._waits, got], [true, false, 0]);
  } finally {
    nav(had);
  }
  // a picture finished after the change is not taken
  let end: (c: unknown) => void = () => undefined;
  const { d: late } = dialog({}, { film: () => new Promise((done) => (end = done)) });
  const work = late.work();
  await new Promise((r) => setTimeout(r));
  late.changed();
  end({ toBlob: (done: (b: Blob) => void) => done(new Blob(["old"])) });
  await work;
  assert.equal(late._file, null);
});

test("a video that fails says so and goes back to the picture; closing on the way ends cleanly", async () => {
  const { d } = dialog({}, { film: () => Promise.reject(new Error("out of memory")) });
  d._video = true;
  await d.film(d.stage, () => false);
  assert.deepEqual([d._video, d._progress, d.job], [false, null, null]);
  assert.match(d._msg.text, /out of memory[\s\S]*picture still works/);
  const { d: c, log } = dialog();
  const job = (c.job = { cancelled: false });
  c.disconnectedCallback();
  assert.equal(job.cancelled, true);
  assert.deepEqual(log, ["disposed", "wakes"]);
});

test("Escape closes More first and the page after", () => {
  const { d } = dialog();
  let closed = 0;
  d.close = () => closed++;
  const key = { key: "Escape", stopPropagation: () => undefined };
  d._more = true;
  Object.defineProperty(d, "updateComplete", { value: { then: () => undefined } });
  d.onKey(key);
  assert.deepEqual([d._more, closed], [false, 0]);
  d.onKey(key);
  assert.equal(closed, 1);
});

test("the share sheet is asked for at run time and gets the file alone, without a title or a text", async () => {
  const file = new File([new Uint8Array(1)], "home-3d-share.png", { type: "image/png" });
  const had = globalThis.navigator;
  try {
    nav({});
    assert.equal(canShare(file), false, "Android's WebView, http pages");
    let got: unknown;
    nav({ canShare: () => true, share: async (d: unknown) => void (got = d) });
    assert.equal(canShare(file), true);
    assert.equal(await share(file), "done");
    assert.deepEqual(Object.keys(got as object), ["files"]);
    for (const [name, how] of [["AbortError", "closed"], ["NotAllowedError", "late"]]) {
      nav({ share: () => Promise.reject(Object.assign(new Error(), { name })) });
      assert.equal(await share(file), how);
    }
  } finally {
    nav(had);
  }
});

test("the Home Assistant apps are known by their bridge, and a download's address outlives them reading it", () => {
  assert.equal(inCompanion({}), false);
  assert.equal(inCompanion({ externalApp: {} }), true);
  assert.equal(inCompanion({ webkit: { messageHandlers: { externalBus: {} } } }), true);
  assert.equal(inCompanion({ webkit: { messageHandlers: {} } }), false);
  assert.ok(KEEP_MS >= 60_000);
});

test("nothing of the share bundle reaches for Home Assistant, the network or the plan's own names", () => {
  for (const f of ["entry", "formats", "hand-over", "make", "mp4", "private-plan", "share-dialog", "stage", "turn"]) {
    const src = readFileSync(new URL(`./${f}.ts`, import.meta.url), "utf8").replace(/\/\/.*|\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(src, /\bfetch\(|XMLHttpRequest|callWS|callApi|sendBeacon|WebSocket|\bhass\b/, f);
  }
});

test("a picture nobody wants any more does not hold up the next one, however long it takes to be written", async () => {
  const blobs: ((b: Blob) => void)[] = [];
  const { d } = dialog({}, { film: async () => ({ toBlob: (done: (b: Blob) => void) => blobs.push(done) }) });
  const work = d.work();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(blobs.length, 1);
  d.drop();
  void d.work();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(blobs.length, 2, "the next picture is made at once");
  assert.equal(d._msg, null, "no error is shown");
  blobs[1]!(new Blob(["x"]));
  await work;
  assert.equal(d._file.file.name, "home-3d-share.png");
});
