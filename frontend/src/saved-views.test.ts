import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Building } from "./model.ts";
import { cleanViewName, findView, layerHeat, freeViewName, MAX_VIEW_NAME, newView, removeView, renameView, showTarget, viewButtons, viewPlace, viewsOf, type SavedView } from "./saved-views.ts";

const cam = { theta: 0.5, phi: 0.9, radius: 12, target: { x: 1, y: 0.3, z: 2 } };
const view = (id: string, name: string, extra: Partial<SavedView> = {}): SavedView => ({ id, name, camera: cam, floor_id: null, room_id: null, style: null, layers: null, ...extra });

const room = (id: string, name: string, extra: object = {}) => ({ id, name, area_id: null, points: [[0, 0], [4, 0], [4, 3], [0, 3]], ...extra });
const plan = (views: SavedView[] = []) =>
  ({
    settings: { views },
    floors: [
      { id: "f0", name: "Ground floor", ha_floor: "ground", rooms: [room("r1", "Living room", { area_id: "living_room", aliases: ["Lounge"] }), room("r2", "Kitchen")], outdoor: [] },
      { id: "f1", name: "First floor", ha_floor: null, rooms: [room("r3", "Bedroom")], outdoor: [] },
    ],
  }) as unknown as Building;

test("a view is found by its id or by its name without case", () => {
  const views = [view("view_a", "Kitchen overview"), view("view_b", "Night")];
  assert.equal(findView(views, "view_b")?.name, "Night");
  assert.equal(findView(views, " kitchen OVERVIEW ")?.id, "view_a");
  assert.equal(findView(views, "nothing"), null);
  assert.equal(findView(views, ""), null);
  assert.equal(findView(views, null), null);
});

test("the button bar shows all views, the ones named in their order, or none", () => {
  const views = [view("a", "One"), view("b", "Two"), view("c", "Three")];
  assert.deepEqual(viewButtons(views, true).map((v) => v.id), ["a", "b", "c"]);
  assert.deepEqual(viewButtons(views, ["three", "One", "missing", "a"]).map((v) => v.id), ["c", "a"]);
  assert.deepEqual(viewButtons(views, false), []);
  assert.deepEqual(viewButtons(views, null), []);
});

test("names are tidied, kept short and never taken twice", () => {
  assert.equal(cleanViewName("  Kitchen   at  night "), "Kitchen at night");
  assert.equal(cleanViewName("x".repeat(90)).length, MAX_VIEW_NAME);
  const views = [view("a", "Kitchen"), view("b", "kitchen 2")];
  assert.equal(freeViewName(views, "Kitchen"), "Kitchen 3");
  assert.equal(freeViewName(views, "Hall"), "Hall");
  assert.equal(freeViewName([], "   "), "View");
  assert.ok(freeViewName([view("a", "y".repeat(MAX_VIEW_NAME))], "y".repeat(MAX_VIEW_NAME)).length <= MAX_VIEW_NAME);
});

test("a new view keeps the camera rounded, its floor and room, the style and the layers", () => {
  const v = newView("view_x", " Sofa ", { camera: { theta: 0.123456, phi: 1.00049, radius: 7.77777, target: { x: 1.23456, y: 0, z: -2.5 } }, floorId: "f0", roomId: "r1", style: "cozy", layers: { holograms: false, flows: true, heat: "temperature" } });
  assert.deepEqual(v, { id: "view_x", name: "Sofa", camera: { theta: 0.123, phi: 1, radius: 7.778, target: { x: 1.235, y: 0, z: -2.5 } }, floor_id: "f0", room_id: "r1", style: "cozy", layers: { holograms: false, flows: true, heat: "temperature" } });
  // the house view has no room
  assert.equal(newView("v", "House", { camera: cam, floorId: null, roomId: "r1", style: null, layers: null }).room_id, null);
});

test("a heatmap mode this version does not know leaves the heatmap alone", () => {
  assert.equal(layerHeat({ heat: "co2" }), "co2");
  assert.equal(layerHeat({ heat: "lava" as never }), null);
  assert.equal(layerHeat({ heat: null }), null);
  assert.equal(layerHeat(null), null);
});

test("rename and delete change only the view meant", () => {
  const views = [view("a", "One"), view("b", "Two")];
  assert.deepEqual(renameView(views, "b", "  Second "), [views[0], { ...views[1], name: "Second" }]);
  assert.deepEqual(renameView(views, "b", "   "), views);
  assert.deepEqual(removeView(views, "a"), [views[1]]);
  assert.deepEqual(viewsOf(null), []);
});

test("home_3d.show finds a saved view, a floor, a room or passes an entity on", () => {
  const b = plan([view("v1", "Garden watch", { floor_id: "f0" })]);
  assert.deepEqual(showTarget(b, { view: "garden WATCH" }), { kind: "view", view: viewsOf(b)[0] });
  assert.equal(showTarget(b, { view: "nope" }), null);
  assert.deepEqual(showTarget(b, { floor: "first floor" }), { kind: "floor", floorId: "f1" });
  assert.deepEqual(showTarget(b, { floor: "f0" }), { kind: "floor", floorId: "f0" });
  assert.deepEqual(showTarget(b, { floor: "ground" }), { kind: "floor", floorId: "f0" });
  assert.deepEqual(showTarget(b, { floor: "House" }), { kind: "floor", floorId: null });
  assert.equal(showTarget(b, { floor: "Cellar" }), null);
  assert.deepEqual(showTarget(b, { room: "bedroom" }), { kind: "room", floorId: "f1", roomId: "r3" });
  assert.deepEqual(showTarget(b, { room: "living_room" }), { kind: "room", floorId: "f0", roomId: "r1" });
  assert.deepEqual(showTarget(b, { room: "lounge" }), { kind: "room", floorId: "f0", roomId: "r1" });
  assert.equal(showTarget(b, { room: "Attic" }), null);
  assert.deepEqual(showTarget(b, { entity: " light.hall " }), { kind: "entity", entity: "light.hall" });
  assert.equal(showTarget(b, {}), null);
});

test("a view whose room or floor was removed still opens what is left", () => {
  const b = plan();
  assert.deepEqual(viewPlace(b, view("a", "A", { floor_id: "f0", room_id: "r2" })), { floorId: "f0", roomId: "r2" });
  assert.deepEqual(viewPlace(b, view("a", "A", { floor_id: "f0", room_id: "gone" })), { floorId: "f0", roomId: null });
  assert.deepEqual(viewPlace(b, view("a", "A", { floor_id: "gone", room_id: "r2" })), { floorId: null, roomId: null });
});

test("the view handles home_3d.show from the style channel and draws the button bar (#620)", () => {
  const api = readFileSync(new URL("./api.ts", import.meta.url), "utf8");
  assert.match(api, /"show" in ev && typeof ev\.show === "object" && ev\.show\) onShow\?\.\(ev\.show\)/);
  const src = readFileSync(new URL("./components/view3d.ts", import.meta.url), "utf8");
  assert.match(src, /\(sh\) => this\.onShow\(sh\)/);
  assert.match(src, /styleIsForScreen\(msg\.screens, this\.screen\)/);
  // the camera flies (eased, from where it is), never jumps; time travel and the editor are left alone
  assert.match(src, /this\.viewer\?\.flySaved\(v\.camera\)/);
  assert.match(src, /if \(this\.replay \|\| this\.furnish \|\| !b \|\| !this\.viewer/);
  const viewer = readFileSync(new URL("./viewer/viewer3d.ts", import.meta.url), "utf8");
  assert.match(viewer, /flySaved\(view: StartView, duration = 1600\)[\s\S]{0,700}this\.controls\.flyTo\([^;]*duration, true\)/);
});
