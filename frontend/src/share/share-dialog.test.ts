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

const { ShareDialog } = await import("./share-dialog.ts");
const { canShare, inCompanion, KEEP_MS, share } = await import("./hand-over.ts");
const { Cancelled } = await import("./make.ts");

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
    lamps: () => [], mapCredit: "© OpenStreetMap contributors", rest: (on: boolean) => log.push(on ? "rests" : "wakes"), t, ...o,
  };
  Object.defineProperty(d, "isConnected", { value: true, writable: true });
  d.stage = { theta: 1, phi: 1, credits: {}, redraw: () => undefined, fit: () => ({ target: [0, 0, 0], radius: 9 }), place: () => undefined, dispose: () => log.push("disposed"), viewer: { controls: { view: { radius: 9, target: { x: 0, y: 0, z: 0 } } } }, ...stage };
  return { d, log };
}

test("the switches: the map warns and is off, the line is on, own models only where the plan has some", () => {
  const { d } = dialog();
  d._phase = "ready";
  const plain = flat(d.renderChoices());
  assert.match(plain, /Left out: names, labels, states, people, pets, cars, cameras and safes/);
  assert.doesNotMatch(plain, /Show the surroundings|own 3D models/);
  assert.deepEqual([d._map, d._models, d._made], [false, false, true]);
  const { d: m } = dialog({ building: home({ surroundings: { on: true, lat: 1, lon: 1, buildings: [{}], ways: [], areas: [] } }) });
  assert.match(flat(m.renderChoices()), /Show the surroundings[\s\S]*can show people where the house is/);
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

test("a browser that can not film offers the picture and says so", () => {
  const { d } = dialog();
  d._phase = "ready";
  d._ways = [];
  assert.match(flat(d.renderChoices()), /This browser cannot make videos, so only the picture is offered/);
  assert.match(flat(d.renderActions()), /Download/);
  d._ways = [{ kind: "encoder" }];
  assert.doesNotMatch(flat(d.renderChoices()), /cannot make videos/);
});

test("Cancel, an error and closing on the way each end cleanly", async () => {
  // cancelled: back to the choices without a word
  const { d } = dialog({}, { film: () => Promise.reject(new Cancelled()) });
  d._phase = "ready";
  assert.equal(await d.make(), null);
  assert.deepEqual([d._phase, d._msg, d.job], ["ready", null, null]);
  // an error is told, and the dialog can be used again
  const { d: e } = dialog({}, { film: () => Promise.reject(new Error("out of memory")) });
  e._phase = "ready";
  assert.equal(await e.make(), null);
  assert.equal(e._phase, "ready");
  assert.match(e._msg.text, /out of memory/);
  // closed while it is being made: the stage goes, the 3D view behind wakes, nothing is handed over
  let end: (f: unknown) => void = () => undefined;
  const { d: c, log } = dialog({}, { film: () => new Promise((done) => (end = done)) });
  c._phase = "ready";
  const made = c.make();
  assert.equal(c._phase, "making");
  const job = c.job;
  c.isConnected = false;
  c.disconnectedCallback();
  assert.equal(job.cancelled, true);
  assert.deepEqual(log, ["disposed", "wakes"]);
  end({});
  assert.equal(await made, null);
});

test("Escape stops the making first and closes the dialog after", () => {
  const { d } = dialog();
  let closed = 0;
  d.remove = () => closed++;
  d.close = () => d.remove();
  const key = { key: "Escape", stopPropagation: () => undefined };
  d.job = { cancelled: false };
  d.onKey(key);
  assert.deepEqual([d.job.cancelled, closed], [true, 0]);
  d.job = null;
  d.onKey(key);
  assert.equal(closed, 1);
});

test("the share sheet is asked for at run time and gets the file alone, without a title or a text", async () => {
  const file = new File([new Uint8Array(1)], "home-3d-share.png", { type: "image/png" });
  const nav = (n: object) => Object.defineProperty(globalThis, "navigator", { value: n, configurable: true });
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
