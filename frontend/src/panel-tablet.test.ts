// The panel in locked tablet mode (#92): built in plain Node (no browser), its lit templates flattened to text.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { BarContext } from "./components/view-bar.ts";
import { emptyBuilding, type Building } from "./model.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
const listeners = new Map<string, Set<() => void>>();
g.window ??= {};
Object.assign(g.window as object, {
  addEventListener: (type: string, fn: () => void) => listeners.set(type, (listeners.get(type) ?? new Set()).add(fn)),
  removeEventListener: (type: string, fn: () => void) => listeners.get(type)?.delete(fn),
});
const fire = (type: string) => listeners.get(type)?.forEach((fn) => fn());
const at = (search: string) => (g.location = { search });
at("");

const { Floorplan3dPanel } = await import("./panel.ts");

/** The text and attribute names of a lit template, nested templates and lists included. */
function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "boolean") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  if (typeof v === "function") return "";
  return String(v);
}

function building(tabletUsers: string[] = [], idle: number | null = null): Building {
  const room = (id: string, name: string) => ({ id, name, points: [[0, 0], [4, 0], [4, 3], [0, 3]], area_id: null });
  return {
    floors: [
      { id: "f0", name: "Ground", rooms: [room("r1", "Kitchen")], furniture: [], placements: [], openings: [], walls: [], height: 2.5, elevation: 0 },
      { id: "f1", name: "Upstairs", rooms: [room("r2", "Study")], furniture: [], placements: [], openings: [], walls: [], height: 2.5, elevation: 2.5 },
    ],
    settings: { roof: { type: "none" }, tablet_users: tabletUsers, tablet_idle: idle },
  } as unknown as Building;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function panel(b: Building, userId = "admin"): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = new (Floorplan3dPanel as any)();
  p.hass = { language: "en", user: { id: userId, is_admin: true, name: "x" }, states: {}, themes: { darkMode: true } };
  p.data.building = b;
  p.data.canEdit = true;
  p.data.homeName = "Sample Home";
  p.data.homeId = "h1";
  return p;
}

function shown(p: { willUpdate(c: Map<string, unknown>): void; render(): unknown }): string {
  p.willUpdate(new Map());
  return flat(p.render());
}

/** What the view bar is told. */
const context = (p: { willUpdate(c: Map<string, unknown>): void; data: { building: Building }; barContext(b: Building, n: number): Record<string, unknown> }) => (p.willUpdate(new Map()), p.barContext(p.data.building, 0));

test("an editor without tablet mode: the view bar, the home switcher in its panel, the way to the editor", () => {
  at("");
  const p = panel(building());
  const text = shown(p);
  assert.match(text, /<h3d-view-bar/);
  assert.match(text, /h3d-home-switcher/);
  assert.deepEqual([context(p).canEdit, context(p).tablet], [true, false]);
});

test("?tablet: the floors, the rooms and the clock stay; no home switcher, no way to the editor or to Home Assistant (#92, #754)", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  at("?tablet");
  const p = panel(building());
  const text = shown(p);
  assert.match(text, /<h3d-view-bar/);
  assert.match(text, /\.clock=\S/);
  assert.doesNotMatch(text, /h3d-home-switcher/);
  const c = context(p) as unknown as BarContext;
  assert.deepEqual([c.canEdit, c.tablet, c.haMenu, c.share, c.homeName], [false, true, false, false, "Sample Home"]);
  assert.deepEqual(c.floors.map((f) => f.name), ["Upstairs", "Ground"]);
});

test("a user ticked as a wall tablet gets the locked view, and the Editor stays shut for them (#92)", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  at("");
  const p = panel(building(["wall"]), "wall");
  assert.equal(context(p).tablet, true);
  p.setMode("editor");
  assert.equal(p._mode, "view");
  at("?tablet=0");
  assert.equal(context(p).tablet, false);
});

test("a tablet goes back to the whole house after the plan's idle time; a touch restarts the wait (#92)", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  at("?tablet");
  const p = panel(building([], 30));
  shown(p);
  p._floorId = "f1";
  p._roomId = "r2";
  const sheets: unknown[] = [];
  p.viewBar = () => ({ open: (s: unknown) => sheets.push(s) });
  t.mock.timers.tick(20000);
  fire("pointerdown");
  t.mock.timers.tick(20000);
  assert.equal(p._roomId, "r2");
  t.mock.timers.tick(10000);
  assert.equal(p._roomId, null);
  assert.equal(p._floorId, null);
  assert.deepEqual(sheets, [null], "the menu closes too");
  const heard = listeners.get("pointerdown")?.size ?? 0;
  at("?tablet=0");
  shown(p);
  assert.equal(listeners.get("pointerdown")?.size ?? 0, heard - 1, "its touch listener goes once tablet mode is off");
});

test("the page and an idle tablet open with the floor chosen in Settings; one that is gone means the house (#666)", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  at("?tablet");
  const b = building([], 30);
  b.settings.open_floor = "f1";
  const p = panel(b);
  shown(p);
  p._floorId = "f0";
  t.mock.timers.tick(30000);
  assert.equal(p._floorId, "f1");
  p._floorId = null;
  p.seenHome = null;
  p.dropStaleSelection(b);
  assert.equal(p._floorId, "f1", "the page opens with it");
  p._floorId = "f0";
  p.seenHome = null;
  p.dropStaleSelection(b);
  assert.equal(p._floorId, "f0", "a place that is chosen already stays");
  b.settings.open_floor = "gone";
  p._floorId = null;
  p.seenHome = null;
  p.dropStaleSelection(b);
  assert.equal(p._floorId, null);
});

test("no plan yet, or none that loads: a phone has a button to Home Assistant's menu, a wall tablet and a wide screen do not (public issue 5)", () => {
  at("");
  const p = panel(emptyBuilding());
  assert.doesNotMatch(shown(p), /fp3d-way-back/, "the sidebar stands beside it");
  p.narrow = true;
  assert.match(shown(p), /fp3d-way-back/);
  p.narrow = false;
  p.hass = { ...p.hass, dockedSidebar: "always_hidden" };
  assert.match(shown(p), /fp3d-way-back/);
  p.data.building = null;
  p.data.error = "no answer";
  assert.match(shown(p), /no answer[^]*fp3d-way-back/);
  at("?tablet");
  const wall = panel(emptyBuilding());
  wall.narrow = true;
  assert.doesNotMatch(shown(wall), /fp3d-way-back/);
});
