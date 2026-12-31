// A changed setting is named, kept and can be put back (#835).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { emptyBuilding, newFloor, type Building } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size;
  },
};
const told: string[] = [];
let listen: ((d: { id: number; open: boolean; undone: boolean }) => void) | null = null;
(globalThis as Record<string, unknown>).window = { dispatchEvent: (e: CustomEvent) => (told.push(e.type), e.type === "home3d-undo" && listen?.(e.detail), true), addEventListener() {}, removeEventListener() {} };

const { gate, noteHome } = await import("./change-note.ts");
const { devicePrefs, setPref, writeKey } = await import("./device-prefs.ts");
const { changesFor, differences, onOffer, planParts, putAt, settle, source, undoChange, valueAt } = await import("./changes.ts");
const { offerNow, offerUndo, undoNow } = await import("./undo-bar.ts");
const { setAskHost } = await import("./ask.ts");
const settings = await import("./settings/registry.ts");
listen = onOffer;
source.settings = async () => settings;

const hass = { language: "en", states: {}, user: { is_admin: true }, config: {} } as unknown as HomeAssistant;

function home(id = "h1"): { building: Building; canEdit: boolean; changeHass: HomeAssistant; homeId: string; element: null; putBack(c: (b: Building) => void): void } {
  const building = emptyBuilding();
  building.floors = [newFloor("g", "Ground", 0)];
  const h = {
    building,
    canEdit: true,
    changeHass: hass,
    homeId: id,
    element: null,
    putBack(c: (b: Building) => void) {
      const next = structuredClone(h.building);
      c(next);
      h.building = next;
    },
  };
  gate.hosts.add(h);
  return h;
}
/** A change of the home, through the gate, as the BuildingController tells it. */
async function change(h: ReturnType<typeof home>, fn: (b: Building) => void, rooms = false): Promise<void> {
  const before = h.building;
  const next = structuredClone(before);
  fn(next);
  noteHome(h, before, next, rooms);
  h.building = next;
  await flush();
}
/** What the gate does after its short wait. */
async function flush(): Promise<void> {
  clearTimeout(gate.timer);
  const w = gate.waiting;
  gate.waiting = { at: 0, device: new Map(), home: new Map(), far: [] };
  await settle(w);
}
/** The message on the page. */
const message = (): string | null => (globalThis as unknown as { __home3dUndo?: { now: { text: string } | null } }).__home3dUndo?.now?.text ?? null;

beforeEach(() => {
  store.clear();
  told.length = 0;
  gate.hosts.clear();
  gate.load = async () => ({ settle });
  setAskHost(null);
});

test("a setting of this device: named in plain words, kept, and never chosen again after Undo", async () => {
  home();
  devicePrefs.set("weather", "0");
  await flush();
  assert.equal(message(), "Weather outside: off");
  const [c] = changesFor(false);
  assert.deepEqual([c.name, c.old, c.now, c.home], ["Weather outside", "on", "off", null], "the old value is the one in effect, a default here");
  assert.ok(await undoChange(c.id));
  assert.equal(store.has("home3d.weather"), false, "as if never chosen");
  assert.equal(changesFor(false).length, 0);
  assert.ok(told.includes("home3d-prefs"), "the open pages hear of it");
});

test("a setting of the home: Undo leaves no empty group and touches nothing else", async () => {
  const h = home();
  const before = structuredClone(h.building);
  await change(h, (b) => (b.settings.easter_eggs = false));
  const [c] = changesFor(true);
  assert.equal(c.home, "h1");
  assert.equal(c.now, "off");
  // somebody changes something else meanwhile
  h.building.settings.season_effect = "off" as never;
  await undoChange(c.id);
  assert.deepEqual(h.building.settings, { ...before.settings, season_effect: "off" });
});

test("moves of one slider and a change of mind join; back at the start nothing is left", async () => {
  home();
  setPref("weather", "0");
  await flush();
  setPref("weather", null);
  await flush();
  assert.equal(changesFor(false).length, 0);
  setPref("weather", "0");
  setPref("clock_date", "0");
  setPref("clock_date", "1");
  setPref("weather", null);
  await flush();
  assert.ok(changesFor(false).every((c) => !c.name.includes("Weather")), "a value that came back in the same moment is no change");
});

test("a change made in between is not overwritten without a word", async () => {
  const h = home();
  await change(h, (b) => (b.settings.easter_eggs = false));
  const [c] = changesFor(true);
  // another person, on another screen
  const theirs = structuredClone(h.building);
  theirs.settings.easter_eggs = true as never;
  h.building = theirs;
  let asked = "";
  const answer = (ok: boolean) => setAskHost({ ask: async (r) => ((asked = r.text), { ok, value: "" }) });
  answer(false);
  assert.equal(await undoChange(c.id), false);
  assert.match(asked, /changed again/);
  assert.equal(h.building.settings.easter_eggs, true);
  assert.equal(changesFor(true).length, 1, "it stays in the list");
  answer(true);
  assert.equal(await undoChange(c.id), true);
  assert.equal(h.building.settings.easter_eggs ?? null, null);
});

test("Undo of a home that was changed in the moment of saving gives way", async () => {
  const h = home();
  await change(h, (b) => (b.settings.easter_eggs = false));
  h.putBack = (c) => {
    // the controller makes the change on a newer plan
    const newer = structuredClone(h.building);
    newer.settings.easter_eggs = true as never;
    c(newer);
    h.building = newer;
  };
  assert.equal(await undoChange(changesFor(true)[0].id), false);
  assert.equal(h.building.settings.easter_eggs, true);
  assert.match(message()!, /Not put back/);
});

test("without the right to change the home only this device's changes are listed, and another home's never", async () => {
  const h = home();
  await change(h, (b) => (b.settings.easter_eggs = false));
  setPref("weather", "0");
  await flush();
  assert.deepEqual(changesFor(false).map((c) => c.name), ["Weather outside"]);
  assert.equal(changesFor(true).length, 2);
  h.canEdit = false;
  assert.equal(changesFor(true).length, 1);
  gate.hosts.clear();
  home("h2");
  assert.equal(changesFor(true).length, 1);
});

test("the message takes the last change back, and Undo itself is no change", async () => {
  home();
  setPref("weather", "0");
  await flush();
  assert.ok(undoNow());
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(store.has("home3d.weather"), false);
  assert.equal(gate.waiting.device.size, 0);
  assert.equal(message(), "Weather outside: on");
});

test("the drawing, the open home and the list itself are no settings", async () => {
  const h = home();
  writeKey("home3d.home.x", "y");
  await flush();
  // rooms found in a picture bring the thickness of the walls along
  await change(h, (b) => {
    b.settings.wall_exterior = 0.4;
    b.settings.roof.hologram = { x: 1 } as never;
    b.floors[0].name = "Upstairs";
  });
  assert.equal(changesFor(true).length, 0);
  const more = structuredClone(h.building);
  more.floors.push(newFloor("s", "Second", 3));
  more.settings.easter_eggs = false;
  assert.deepEqual(planParts(h.building, more, true), [], "another drawing");
  // the same three on the Settings page are settings like all others
  const page = structuredClone(h.building);
  Object.assign(page.settings, { wall_exterior: 0.5, grid: 0.5, editor_floor: "g" });
  page.settings.roof.hologram = { x: 2 } as never;
  assert.deepEqual(planParts(h.building, page, false).map((p) => ("path" in p ? p.path.slice(1).join(".") : "")).sort(), ["editor_floor", "grid", "roof.hologram.x", "wall_exterior"]);
});

test("which icons a room shows is a setting when the 3D view changed it", () => {
  const b = emptyBuilding();
  b.floors = [newFloor("g", "Ground", 0)];
  b.floors[0].placements = [{ entity_id: "light.demo", x: 0, y: 0 } as never];
  const c = structuredClone(b);
  (c.floors[0].placements[0] as { marker?: string }).marker = "never";
  assert.equal(planParts(b, c, false).length, 0);
  const [p] = planParts(b, c, true) as { path: string[]; old?: unknown }[];
  assert.equal(valueAt(c, p.path), "never");
  putAt(c, p.path, p.old);
  assert.deepEqual(c, b);
});

test("differences go down to the field; missing and null are one", () => {
  assert.deepEqual(differences({ a: { b: 1, c: null } }, { a: { b: 2 } }), [{ path: ["a", "b"], old: 1, now: 2 }]);
  assert.deepEqual(differences(undefined, { x: [1] }, ["s"]), [{ path: ["s", "x"], old: undefined, now: [1] }]);
});

test("every setting with a control says a name, and a value that differs from the old one where both can be said", async () => {
  home();
  for (const s of settings.SETTINGS.filter((x) => x.scope === "device" && x.control.kind === "switch" && x.prefKeys?.length === 1)) {
    store.clear();
    for (const v of ["0", "1"]) {
      setPref(s.prefKeys![0], v);
      await flush();
      for (const c of changesFor(false)) {
        assert.ok(c.name && !/^(st|chg|fun|nav)_/.test(c.name), `${s.id}: ${c.name}`);
        assert.ok(!c.now || c.now !== c.old, s.id);
      }
      store.delete("home3d.changes");
    }
  }
});

test("a page's own offer wins: no second message, the change is in the list, and its Undo takes it out", async () => {
  const h = home();
  store.set("home3d.weather", "1");
  /** A page that writes a setting of this device and one of the home, and offers its own Undo at once. */
  const step = async () => {
    const put = (on: boolean) => {
      setPref("weather", on ? "0" : "1");
      const next = structuredClone(h.building);
      if (on) next.settings.easter_eggs = false;
      else delete next.settings.easter_eggs;
      noteHome(h, h.building, next, false);
      h.building = next;
    };
    put(true);
    offerUndo({ text: "Cosy is on", undo: () => put(false) });
    await flush();
  };
  await step();
  assert.equal(message(), "Cosy is on");
  assert.deepEqual(changesFor(true).map((c) => c.name).length, 2);
  assert.ok(undoNow());
  assert.equal(changesFor(true).length, 0, "nobody undoes it twice");
  await flush();
  assert.equal(changesFor(true).length, 0, "what its Undo wrote is no change");
  assert.equal(message(), null);
  // the next change of the same setting counts again
  await step();
  assert.equal(changesFor(true).length, 2);
});

test("a page may offer its Undo a moment after the message came; the offer of a switched lamp is about the lamp", async () => {
  home();
  setPref("weather", "0");
  await flush();
  offerUndo({ text: "Rain is off", undo: () => setPref("weather", null) });
  undoNow();
  await flush();
  assert.equal(changesFor(true).length, 0);
  offerUndo({ text: "Lamp off", ids: ["light.a"], undo: () => undefined });
  setPref("weather", "0");
  await flush();
  assert.equal(message(), "Weather outside: off");
});

test("two steps of a page are two entries: its Undo takes back the last one only", async () => {
  home();
  for (const [v, before] of [["day", "neon"], ["realistic", "day"]] as const) {
    setPref("theme", v);
    offerUndo({ text: v, undo: () => setPref("theme", before) });
    await flush();
  }
  assert.equal(changesFor(false).length, 2);
  undoNow();
  await flush();
  assert.equal(changesFor(false).length, 1);
  assert.equal(store.get("home3d.theme"), "day");
  assert.equal(await undoChange(changesFor(false)[0].id), true);
  assert.equal(store.has("home3d.theme"), false);
});

test("two changes made while the names still load are both kept, and a remark in brackets is not said", async () => {
  const h = home();
  let open = () => undefined as void;
  source.settings = () => new Promise((r) => (open = () => r(settings)));
  const first = change(h, (b) => (b.settings.north = 90));
  const second = change(h, (b) => (b.settings.rain_warning = false as never));
  await new Promise((r) => setTimeout(r, 5));
  source.settings = async () => settings;
  open();
  await Promise.all([first, second]);
  assert.equal(changesFor(true).length, 2);
  assert.ok(changesFor(true).some((c) => c.name === "North"), changesFor(true).map((c) => c.name).join());
});

test("the tiles of the first screen say what changed: how many, which one is another, or whose settings", async () => {
  const h = home();
  await change(h, (b) => (b.settings.home_tiles = ["lights", "night", "door"]));
  const [first] = changesFor(true);
  assert.deepEqual([first!.name, first!.old, first!.now], ["Tiles of the first screen", "Automatic", "3"]);
  assert.ok(await undoChange(first!.id, false));
  assert.equal(h.building!.settings.home_tiles, undefined);
  h.building!.settings.home_tiles = ["lights", "night", "door"];
  await change(h, (b) => (b.settings.home_tiles = ["lights", "climate", "door"]));
  assert.deepEqual([changesFor(true)[0]!.name, changesFor(true)[0]!.old], ["Tiles of the first screen › 2", "Good night"]);
  assert.ok(await undoChange(changesFor(true)[0]!.id, false));
  h.building!.settings.home_tiles = ["lights", "door"];
  await change(h, (b) => (b.settings.home_tiles = [{ ref: "lights", wide: true }, "door"]));
  const [wide] = changesFor(true);
  assert.deepEqual([wide!.old, wide!.now], ["", ""], "the same tile: no before and after");
  assert.match(wide!.name, /^Tiles of the first screen › ./);
  assert.ok(await undoChange(wide!.id, false));
  await change(h, (b) => (b.settings.home_tiles = ["door"]));
  assert.equal(changesFor(true)[0]!.now, "1");
});

test("changed again right after Undo of our own message: that is a change like any other", async () => {
  home();
  setPref("stats", "1");
  await flush();
  assert.ok(undoNow());
  await flush();
  assert.equal(changesFor(true).length, 0);
  setPref("stats", "1");
  await flush();
  assert.equal(changesFor(true).length, 1);
  assert.match(offerNow()!.text, /: on$/);
});

test("switched on and off again: off is what counted before anybody chose, so nothing is left to undo", async () => {
  home();
  setPref("stats", "1");
  await flush();
  setPref("stats", "0");
  await flush();
  assert.deepEqual(changesFor(true), []);
  assert.match(offerNow()!.text, /: off$/);
});

/** What writes to the browser itself: drafts, folds, sizes, places, lists of what was used last, the editor's own view, caches. */
const NO_SETTING = new Set(
  `building-controller card-state changes components/card-templates components/editor/from-pin components/editor/furniture components/editor/item-sections components/editor/map-template components/editor/pane3d components/editor/phone components/editor/side-panel components/editor/solar components/editor/wall-kit components/editor/wall-view components/editor/warnings-list
   components/editor/walls components/extensions components/heat-scale components/library components/tool-panel components/view3d device-prefs features float-panel float-window
   i18n-core items/item-editor kits/kit-editor make-pack/check-dialog make-pack/make-dialog make-pack/translate-page style-override viewer/viewer3d`.split(/\s+/),
);

test("every other part writes a setting of this device through device-prefs.ts, or it could not be taken back", () => {
  const here = new URL("./", import.meta.url);
  const files = (readdirSync(here, { recursive: true }) as string[]).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
  assert.ok(files.length > 300);
  const wrong = files.filter((f) => !NO_SETTING.has(f.slice(0, -3)) && /localStorage\??\.(?:setItem|removeItem)|\(storage \?\? localStorage\)/.test(readFileSync(new URL(f, here), "utf8")));
  assert.deepEqual(wrong, [], "use setPref() or writeKey(); what is no setting goes on the list above");
});

test("the editor speaks for the circuits, not this list, and a view opened by a tap says nothing (#871)", async () => {
  const { setPrefQuietly } = await import("./device-prefs.ts");
  const h = home("circuits");
  const before = offerNow()?.id;
  await change(h, (b) => void (b.energy.circuits = [{ id: "c1", name: "Kitchen" }]));
  assert.equal(offerNow()?.id, before);
  setPrefQuietly("flows", "1");
  await flush();
  assert.equal(store.get("home3d.flows"), "1");
  assert.doesNotMatch(offerNow()?.text ?? "", /flow/i);
  setPref("flows", "0");
  await flush();
  assert.match(offerNow()?.text ?? "", /flow/i, "a choice in the menu can be taken back");
});
