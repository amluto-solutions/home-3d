// A floating card's "show where it is" button (#665), and a warning's click that never shuts the room it is about (#667).
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor } from "./model.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
const { Fp3dView3d } = await import("./components/view3d.ts");

function setup(floorId: string | null, roomId: string | null = null) {
  const b = emptyBuilding();
  const rect = (x: number): [number, number][] => [[x, 0], [x + 4, 0], [x + 4, 3], [x, 3]];
  b.floors = [newFloor("g", "Ground", 0), newFloor("u", "Upper", 2.6)];
  b.floors[1].rooms = [{ id: "bed", name: "Bed", area_id: null, points: rect(0), floor_material: "wood" }, { id: "bath", name: "Bath", area_id: null, points: rect(4), floor_material: "tiles" }];
  const fired: [string, unknown][] = [];
  const focus: unknown[][] = [];
  const card = { kind: "media", name: "TV" };
  const main = { kind: "main", name: "Energy" };
  const v = Object.assign(Object.create(Fp3dView3d.prototype), {});
  for (const [k, value] of Object.entries({
    building: b, floorId, roomId, _walk: null, _holos: [card, main], holoSpots: [{ floorId: "u", x: 1, z: 1, y: 1.4 }, null],
    viewer: { focus: (...a: unknown[]) => focus.push(a) },
    fire: (type: string, d: { floorId: string | null; roomId?: string | null }) => {
      fired.push([type, d]);
      if (type === "floor-tap") (Object.defineProperty(v, "floorId", { value: d.floorId, writable: true, configurable: true }), Object.defineProperty(v, "roomId", { value: null, writable: true, configurable: true }));
    },
  })) Object.defineProperty(v, k, { value, writable: true, configurable: true });
  return { v, card, main, fired, focus };
}

test("the button opens the device's floor and flies to it; no room panel opens for it (#665)", () => {
  const { v, card, fired, focus } = setup(null);
  v.locate(card);
  assert.deepEqual(fired, [["floor-tap", { floorId: "u" }]]);
  assert.equal(focus.length, 1);
  assert.deepEqual(focus[0].slice(0, 3), ["u", 1, 1]);
  assert.ok(Math.abs((focus[0][3] as number) - 1.05) < 1e-9);
});

test("the open room stays open when the device stands in it, and is left when it does not (#665)", () => {
  const same = setup("u", "bed");
  same.v.locate(same.card);
  assert.deepEqual(same.fired, []);
  assert.equal(same.focus.length, 1);
  const other = setup("u", "bath");
  other.v.locate(other.card);
  assert.deepEqual(other.fired, [["floor-tap", { floorId: "u" }]]);
});

test("the house's own card and a walk have no such button (#665)", () => {
  const { v, card, main } = setup(null);
  assert.ok(v.locateBtn(card).strings.join("").includes("fp3d-holo-locate"));
  assert.ok(!v.locateBtn(main).strings);
  Object.defineProperty(v, "_walk", { value: {}, configurable: true });
  assert.ok(!v.locateBtn(card).strings);
});

test("a warning of the room that is open does not close it (#667)", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const open = setup("u", "bath");
  open.v.jumpTo({ kind: "water", entity: "x", floorId: "u", roomId: "bath" });
  t.mock.timers.tick(100);
  assert.deepEqual(open.fired, []);
  const away = setup("g");
  away.v.jumpTo({ kind: "water", entity: "x", floorId: "u", roomId: "bath" });
  t.mock.timers.tick(100);
  assert.deepEqual(away.fired.map(([k]) => k), ["floor-tap", "room-tap"]);
});
