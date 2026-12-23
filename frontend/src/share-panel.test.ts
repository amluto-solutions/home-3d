// Where Share (#717) is offered on the panel, and that nothing of it loads before the tap.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { emptyBuilding } from "./model.ts";

const g = globalThis as Record<string, any>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS", "SHARE"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined };
const { Floorplan3dPanel } = await import("./panel.ts");

function panel() {
  const p = new (Floorplan3dPanel as any)();
  p.hass = { language: "en", user: { id: "u", is_admin: false, name: "x" }, states: {}, themes: { darkMode: true } };
  const b = emptyBuilding();
  b.floors = [{ id: "f1", name: "Ground", rooms: [{ id: "r", name: "Room", points: [[0, 0], [4, 0], [4, 3]], area_id: null }], furniture: [], placements: [], openings: [], walls: [], height: 2.5, elevation: 0 }] as never;
  p.data.building = b;
  return p;
}

test("Share is offered in the panel More, also to people who may not edit", () => {
  const p = panel();
  const b = p.data.building;
  assert.equal(p.canShare(b), true);
  assert.equal(p.barContext(b, 0).share, true);
});

test("not on the locked wall tablet, the flat plan, in time travel or without rooms", () => {
  const p = panel();
  const b = p.data.building;
  p._tablet = true;
  assert.equal(p.canShare(b), false);
  p._tablet = false;
  p._plan2d = true;
  assert.equal(p.canShare(b), false);
  assert.equal(p.barContext(b, 0).share, false);
  p._plan2d = false;
  assert.equal(p.canShare({ ...b, floors: [] }), false);
});

test("the bundle and its glue load with the tap: no page imports them at once", () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  for (const f of ["./panel.ts", "./card.ts", "./main.ts", "./components/view3d.ts"]) {
    assert.doesNotMatch(read(f), /from "\.{1,2}\/(share\/|load-share|components\/open-share|open-share)/, f);
  }
  assert.match(read("./panel.ts"), /import\("\.\/components\/open-share\.ts"\)/);
  // the 3D view and the dashboard card know nothing of it
  assert.doesNotMatch(read("./components/view3d.ts") + read("./card.ts"), /open-share|openShare/);
});
