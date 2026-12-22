// A UniFi Protect camera of a known model is drawn with the matching pack model (#273); others keep the built-in one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildMarkers } from "./markers.ts";
import { emptyBuilding, newFloor } from "./model.ts";
import { packItem, setPacks, setPlanRecipes } from "./packs.ts";

test("only a Protect camera with a known model gets a camPack", () => {
  setPacks([{ id: "p", name: "p", publisher: "t", items: [{ id: "g4", name: { en: "g4" }, size: [0.1, 0.1, 0.1], mount: "wall", tags: ["security camera", "g4 bullet"], parts: [] }] }]);
  const b = emptyBuilding();
  b.floors.push(newFloor("f", "F", 0));
  b.floors[0].placements.push({ entity_id: "camera.a", x: 1, z: 1, y: null, mount: null }, { entity_id: "camera.b", x: 2, z: 2, y: null, mount: null });
  const st = (id: string) => ({ entity_id: id, state: "idle", attributes: {} });
  const hass = {
    states: { "camera.a": st("camera.a"), "camera.b": st("camera.b") },
    entities: { "camera.a": { entity_id: "camera.a", platform: "unifiprotect", device_id: "d" }, "camera.b": { entity_id: "camera.b", platform: "generic", device_id: "d" } },
    devices: { d: { model: "G4 Bullet" } },
  } as never;
  const m = buildMarkers(hass, b);
  assert.equal(m.find((x) => x.id === "camera.a")?.camPack, "pack:p:g4");
  assert.equal(m.find((x) => x.id === "camera.b")?.camPack, undefined);
});

/** A home with one Protect camera of a model, and what the plan's copies and the packs give. */
function look(model: string): string | undefined {
  const b = emptyBuilding();
  b.floors.push(newFloor("f", "F", 0));
  b.floors[0].placements.push({ entity_id: "camera.a", x: 1, z: 1, y: null, mount: null });
  const hass = {
    states: { "camera.a": { entity_id: "camera.a", state: "idle", attributes: {} } },
    entities: { "camera.a": { entity_id: "camera.a", platform: "unifiprotect", device_id: "d" } },
    devices: { d: { model } },
  } as never;
  return buildMarkers(hass, b).find((x) => x.id === "camera.a")?.camPack;
}

test("the plan's copy gives a Protect camera its shape without the pack, and the same one with it (#735)", () => {
  const item = (id: string, tag: string) => ({ id, name: { en: id }, size: [0.1, 0.1, 0.1] as [number, number, number], mount: "wall" as const, tags: ["security camera", tag], parts: [] });
  const [turret, ultra] = [item("turret", "g5 turret"), item("ultra", "g5 turret ultra")];
  const pack = { id: "t.cams", name: "Cams", publisher: "t", items: [turret, ultra] };
  const copy = (r: typeof turret) => ({ pack: "t.cams", item: r.id, release: 1, hash: r.id, recipe: r });
  try {
    setPacks([pack]);
    setPlanRecipes(undefined);
    assert.equal(look("G5 Turret Ultra"), "pack:t.cams:ultra");
    setPlanRecipes({ "pack:t.cams:turret": copy(turret), "pack:t.cams:ultra": copy(ultra) });
    assert.equal(look("G5 Turret Ultra"), "pack:t.cams:ultra");
    assert.equal(look("G5 Turret"), "pack:t.cams:turret");
    setPacks([]);
    assert.equal(look("G5 Turret Ultra"), "pack:t.cams:ultra");
    assert.equal(look("G5 Turret"), "pack:t.cams:turret");
    assert.equal(packItem("pack:t.cams:ultra")?.id, "ultra");
    setPlanRecipes(undefined);
    assert.equal(look("G5 Turret"), undefined);
  } finally {
    setPacks([]);
    setPlanRecipes(undefined);
  }
});
