// A card put up by a dashboard rebuild carries on with the floor and room of the card it replaces (#581), also on a card
// whose options come from a template (#495). Ported from NeonPlan 3D 4.1.2 (MIT, Mastershort), with our own tests.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Building } from "./model.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener() {}, removeEventListener() {}, innerHeight: 800 });
g.location = { search: "", hash: "" };

const { Floorplan3dCard } = await import("./card.ts");
// set after the import: Lit reads `document` when it loads
g.document ??= { addEventListener() {}, removeEventListener() {} };

const room = (id: string) => ({ id, name: id, points: [[0, 0], [4, 0], [4, 3], [0, 3]], area_id: null });
const floor = (id: string, rooms: string[]) => ({ id, name: id, rooms: rooms.map(room), furniture: [], placements: [], openings: [], walls: [], outdoor: [], height: 2.5, elevation: 0 });
/** Two floors; the template starts the card on the ground floor in the lounge. */
const house = () =>
  ({
    floors: [floor("ground", ["lounge", "kitchen"]), floor("up", ["bed"])],
    settings: { roof: { type: "none" } },
    card_templates: [{ id: "hall", name: "Hall", config: { floor: "ground", room: "lounge" } }],
  }) as unknown as Building;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function card(): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c = new (Floorplan3dCard as any)();
  c.setConfig({ type: "custom:home-3d-card", template: "hall" });
  return c;
}

test("a carried floor and room win over the template applied when the plan comes, and the start room stays shut (#581)", () => {
  const c = card();
  c.carried = { floor: "up", room: "bed", at: 0 };
  c.data.building = house();
  c.willUpdate(new Map());
  assert.equal(c._config.room, "lounge", "the template is applied");
  assert.equal(c._floorId, "up");
  assert.equal(c._roomId, "bed");
  c.render();
  assert.equal(c._roomId, "bed", "the configured start room does not open over it");
  assert.equal(c.carried, null, "taken once");
});

test("a room closed on the old card stays closed; a floor or room the plan lacks is not taken (#581)", () => {
  const c = card();
  c.carried = { floor: null, room: null, at: 0 };
  c.data.building = house();
  c.willUpdate(new Map());
  c.render();
  assert.equal(c._floorId, null, "the house view");
  assert.equal(c._roomId, null, "not the start room");
  const d = card();
  d.carried = { floor: "attic", room: "gone", at: 0 };
  d.data.building = house();
  d.willUpdate(new Map());
  assert.equal(d._floorId, undefined, "the configured floor");
  assert.equal(d._roomId, null);
});

test("a card going away leaves its view for the next card of the same YAML, taken once (#581)", async () => {
  const { leaveView, takeView, CARRY_VIEW_MS } = await import("./card-view.ts");
  const yaml = { type: "custom:home-3d-card", template: "hall" };
  leaveView(yaml, { floor: "up", room: "bed" }, 1000);
  assert.equal(takeView({ ...yaml, height: 500 }, 1100), null, "another YAML");
  assert.deepEqual(takeView({ ...yaml }, 1200), { floor: "up", room: "bed", at: 1000 }, "the same YAML, a new object");
  assert.equal(takeView(yaml, 1300), null, "taken once");
  leaveView(yaml, { floor: undefined, room: null }, 1000);
  assert.equal(takeView(yaml, 1000 + CARRY_VIEW_MS + 1), null, "too late");
});

test("the card leaves and takes a view only as a real card, not as a template's preview (#581)", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("./card.ts", import.meta.url), "utf8");
  assert.match(src, /if \(!this\.hasUpdated && !this\.preview && this\.yaml\) this\.carried = takeView\(this\.yaml\);/);
  assert.match(src, /if \(!this\.preview && this\.yaml && this\.hasUpdated\) leaveView\(this\.yaml, this\.carried \?\? \{ floor: this\._floorId, room: this\._roomId \}\);/);
});
