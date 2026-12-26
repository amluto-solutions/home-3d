// The page that arranges the first screen's tiles (#860): what it shows, what each choice keeps, who may choose an action.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Building } from "./model.ts";
import type { TileEntry } from "./tile-list.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined, pushState: () => undefined };

await import("./i18n-register-late.ts");
const { Fp3dTileEditor } = await import("./components/tile-editor.ts");

/* eslint-disable @typescript-eslint/no-explicit-any */
function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  // repeat(): its items and what draws one of them
  if (typeof v === "object" && Array.isArray((v as any).values)) {
    const [items, , draw] = (v as any).values;
    return [...items].map((x: unknown, i: number) => flat(draw(x, i))).join("");
  }
  return typeof v === "object" ? "" : String(v);
}
const st = (entity_id: string, state: string, attributes = {}) => ({ entity_id, state, attributes, last_changed: "", last_updated: "" });
const states = Object.fromEntries([st("light.a", "on", { friendly_name: "Lamp" }), st("switch.kettle", "off", { friendly_name: "Kettle" }), st("sensor.out", "7", { friendly_name: "Outside", unit_of_measurement: "°C" })].map((x) => [x.entity_id, x]));
const hass = (admin = true) => ({ language: "en", locale: { language: "en" }, config: { unit_system: {} }, states, entities: {}, devices: {}, areas: {}, services: { script: { film: {} } }, panels: {}, user: { id: "u", is_admin: admin } });

function editor(tiles: TileEntry[] | null, admin = true): any {
  const el = new (Fp3dTileEditor as any)();
  const floor = { id: "f0", name: "Ground", rooms: [], openings: [], furniture: [], placements: [{ entity_id: "light.a", x: 0, z: 0 }], outline: [], stairs: [], walls: [] };
  const building = { version: 1, floors: [floor], energy: {}, settings: { home_tiles: tiles, buttons: [], favorites: ["switch.kettle", "light.a"] } } as unknown as Building;
  Object.assign(el, { hass: hass(admin), building });
  Object.defineProperty(el, "shadowRoot", { value: null });
  el.saved = [];
  // the panel keeps it, as panel.ts does
  el.dispatchEvent = (e: CustomEvent) => {
    if (e.type === "tiles-save") {
      el.saved.push(e.detail);
      el.building = { ...el.building, settings: { ...el.building.settings, home_tiles: e.detail.tiles } };
    }
    return true;
  };
  return el;
}
const names = (el: any) => [...flat(el.render()).matchAll(/data-k=/g)].length;

test("all tiles stand on one page; the first change writes down those that show", () => {
  const el = editor(null);
  const shown = names(el);
  assert.ok(shown > 1);
  assert.match(flat(el.render()), /aria-checked=true/, "automatic");
  el.put(1, 0);
  assert.equal(el.saved[0].tiles.length, shown, "nothing jumps away");
  assert.match(el.saved[0].say, / is now at place 1$/);
  assert.equal(names(el), shown);
});

test("the page says which screens have the tiles, and hands on the other choice with its words (#863)", () => {
  const el = editor(null);
  assert.match(flat(el.render()), /Show tiles on.*Phones only.*All screens.*For this device only\./s);
  const sent: unknown[] = [];
  el.dispatchEvent = (e: CustomEvent) => (e.type === "tiles-on" && sent.push(e.detail), true);
  const pick = (v: any): any => {
    if (Array.isArray(v)) return v.map(pick).find(Boolean);
    if (!v || typeof v !== "object" || !("strings" in v)) return null;
    if (v.strings.join("").includes('role="radio"') && flat(v).includes("All screens")) return v.values.find((x: unknown) => typeof x === "function");
    return v.values.map(pick).find(Boolean);
  };
  pick(el.render())();
  assert.deepEqual(sent, [{ all: true, say: "Show tiles on: All screens" }]);
});

test("deleting goes down to one tile and not further; back to automatic is null", () => {
  const el = editor(["light.a", "switch.kettle"]);
  el.drop(0);
  assert.deepEqual(el.saved[0], { tiles: ["switch.kettle"], say: "Lamp deleted" });
  el.drop(0);
  assert.equal(el.saved.length, 1, "somebody has one button; none at all is no first screen");
  el.save(null, "x");
  assert.equal(el.building.settings.home_tiles, null);
});

test("adding: a search, a tap; the list ends at 24", () => {
  const el = editor(["light.a"]);
  el.go(null, "add");
  el._q = "outs";
  assert.match(flat(el.render()), /<span>Outside<\/span>/);
  el.took("add", "sensor.out");
  assert.deepEqual(el.saved[0].tiles, ["light.a", "sensor.out"]);
  assert.equal(el._at, null, "back to all tiles");
  const full = editor(Array.from({ length: 24 }, () => "light.a"));
  full.took("add", "sensor.out");
  assert.equal(full.saved.length, 0);
  assert.doesNotMatch(flat(full.render()), /class="add"/);
});

test("a tile that only does something: an administrator starts with an action, anybody else with a page", () => {
  const el = editor(["light.a"]);
  el.took("add", null);
  assert.deepEqual(el.saved[0].tiles[1], { tap: { action: "service" } });
  assert.equal(el._at, 1, "its settings are next");
  el.took("service", "script.film");
  el.took("target", "light.a");
  assert.deepEqual(el.saved.at(-1).tiles[1], { tap: { action: "service", target: "script.film", data: { entity_id: "light.a" } } });
  const guest = editor(["light.a"], false);
  guest.took("add", null);
  assert.deepEqual(guest.saved[0].tiles[1], { tap: { action: "navigate" } });
  assert.doesNotMatch(flat(guest.render()), /<option value=service/, "not offered");
});

test("an administrator's action is shown to another editor, locked", () => {
  const el = editor(["light.a", { name: "Film", tap: { action: "service", target: "script.film" }, confirm: true }], false);
  el.go(1);
  const out = flat(el.render());
  assert.match(out, /Only an administrator can change/);
  assert.match(out, /disabled=true/);
  // what is no action stays theirs
  el.set({ name: "Cinema" });
  assert.deepEqual(el.saved[0].tiles[1], { name: "Cinema", tap: { action: "service", target: "script.film" }, confirm: true });
});

test("the settings of one tile: only what it can have, each choice kept at once and no choice kept twice", () => {
  const el = editor(["light.a", "sensor.out"]);
  el.go(1);
  let out = flat(el.render());
  assert.match(out, />Shows</);
  assert.doesNotMatch(out, /<option value=toggle/, "a sensor cannot be switched");
  assert.doesNotMatch(out, />Ask first</);
  el.set({ show: "value" });
  el.set({ show: "value" });
  assert.equal(el.saved.length, 1);
  el.set({ wide: true });
  assert.deepEqual(el.building.settings.home_tiles[1], { ref: "sensor.out", show: "value", wide: true });
  el.go(0);
  out = flat(el.render());
  assert.match(out, /<option value=toggle/);
  el.took("ref", "switch.kettle");
  assert.equal(el.building.settings.home_tiles[0], "switch.kettle");
  el.took("icon", "kettle");
  el.took("value", "sensor.out");
  el.set({ tap: { action: "navigate" } });
  el.took("path", "/garden");
  assert.deepEqual(el.building.settings.home_tiles[0], { ref: "switch.kettle", icon: "kettle", value: "sensor.out", tap: { action: "navigate", target: "/garden" } });
});

test("a tile whose device is gone says so and can be deleted there", () => {
  const el = editor(["light.a", "light.old_lamp"]);
  const out = flat(el.render());
  assert.match(out, /Old lamp/);
  assert.match(out, /Not there any more/);
  assert.match(out, /class="act bin"/);
  el.go(1);
  assert.match(flat(el.render()), /Old lamp/, "and its settings open");
});

test("one step back at a time; on the first page the way back is the host's", () => {
  const el = editor(["light.a", "sensor.out"]);
  el.go(1, "icon");
  assert.ok(el.up());
  assert.deepEqual([el._at, el._pick], [1, null]);
  assert.ok(el.up());
  assert.equal(el._at, null);
  assert.equal(el.up(), false);
});

test("the keys: arrows move, Delete deletes, right to left the other way round", () => {
  const el = editor(["light.a", "switch.kettle", "sensor.out"]);
  let rtl = false;
  el.matches = () => rtl;
  const press = (i: number, key: string) => el.key(i)({ key, preventDefault: () => undefined });
  press(0, "ArrowRight");
  assert.deepEqual(el.building.settings.home_tiles, ["switch.kettle", "light.a", "sensor.out"]);
  rtl = true;
  press(1, "ArrowRight");
  assert.deepEqual(el.building.settings.home_tiles, ["light.a", "switch.kettle", "sensor.out"]);
  press(0, "ArrowUp");
  assert.equal(el.saved.length, 2, "the first stays the first");
  press(2, "Delete");
  assert.equal(el.building.settings.home_tiles.length, 2);
});
