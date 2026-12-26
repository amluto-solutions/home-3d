// The TV view's settings in the item panel (#764): the found remote is named, a pick is kept in the plan, automatic clears it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Furniture, type Placement } from "../../model.ts";
import { renderTvLinks } from "./tv-links.ts";

type Home = { states: Record<string, unknown>; entities: Record<string, { entity_id: string; platform: string; device_id?: string; area_id?: string }> };
function editor(tv: Furniture | Placement, more?: (hass: Home) => void) {
  const states = Object.fromEntries(["media_player.den", "remote.den", "remote.other", "camera.den", "script.den", "sensor.den_power", "sensor.den_watts"].map((id) => [id, { entity_id: id, state: id === "sensor.den_power" ? "standby" : id === "sensor.den_watts" ? "41.2" : "on", attributes: { friendly_name: id } }]));
  const platform: Record<string, string> = { "remote.den": "samsungtv", "media_player.den": "samsungtv", "remote.other": "broadlink" };
  const picks: { label: string; value: unknown; auto: unknown; options: string[]; change: (v: string | null) => void }[] = [];
  const saved: unknown[] = [];
  const doc = emptyBuilding();
  doc.floors = [newFloor("g", "Ground", 0)];
  if ("id" in tv) doc.floors[0]!.furniture = [tv];
  else doc.floors[0]!.placements = [tv];
  const ed = {
    hass: { states, entities: Object.fromEntries(Object.keys(states).map((id) => [id, { entity_id: id, platform: platform[id] ?? "x", device_id: /den/.test(id) ? "d" : "o" }])), devices: { d: { id: "d" }, o: { id: "o" } } },
    _doc: doc,
    t: (k: string) => k,
    autoFurnitureLink: () => null,
    keptForPlan: (_k: string, make: () => unknown) => make(),
    entityOptions: (f: (id: string) => boolean) => Object.keys(states).filter(f),
    entitySelect: (label: string, value: unknown, auto: unknown, options: string[], change: (v: string | null) => void) => (picks.push({ label, value, auto, options, change }), ""),
    sideFold: (_k: string, _s: string, _o: boolean, _t: string, summary: string, set: number, body: () => unknown) => (body(), { summary, set }),
    updateFurniture: (p: unknown) => saved.push(p),
    updateDevice: (p: unknown) => saved.push(["device", p]),
  };
  more?.(ed.hass as unknown as Home);
  return { fold: renderTvLinks(ed as never, tv) as unknown as { summary: string; set: number }, picks, saved };
}
const item = (more: Partial<Furniture> = {}) => ({ id: "tv", type: "tv", x: 1, z: 1, rotation: 0, w: 1, d: 0.1, h: 0.6, variant: null, entity: "media_player.den", ...more }) as Furniture;

test("the found remote is named, and only remotes whose keys we know are offered", () => {
  const { fold, picks } = editor(item());
  assert.deepEqual([fold.summary, fold.set], ["remote.den", 0]);
  assert.equal(picks[0]!.auto, "remote.den");
  assert.deepEqual(picks[0]!.options, ["remote.den"]);
  assert.ok(picks[2]!.options.includes("script.den"));
});

test("a pick goes into the plan and automatic takes it out; other links of the item stay", () => {
  const { fold, picks, saved } = editor(item({ binds: { tv_remote: "none", other: "x" } }));
  assert.deepEqual([fold.summary, fold.set], ["entity_none", 1]);
  picks[0]!.change(null);
  picks[1]!.change("camera.den");
  picks[1]!.change("none");
  picks[2]!.change("script.den");
  assert.deepEqual(saved, [
    { binds: { other: "x" } },
    { binds: { tv_remote: "none", other: "x", tv_camera: "camera.den" } },
    { binds: { tv_remote: "none", other: "x" } },
    { binds: { tv_remote: "none", other: "x", tv_power: "script.den" } },
  ]);
});

test("a TV placed without an item keeps its picks too; a TV without a player has no section", () => {
  const { picks, saved } = editor({ entity_id: "media_player.den", x: 1, z: 1, y: 1 } as Placement);
  assert.equal(picks[0]!.auto, "remote.den");
  picks[2]!.change("none");
  assert.deepEqual(saved, [["device", { binds: { tv_power: "none" } }]]);
  assert.equal(editor(item({ entity: "none" })).picks.length, 0);
});

test("on or off and what plays can come from another entity (#850); only a sensor that says one of the two is offered", () => {
  const { fold, picks, saved } = editor(item({ binds: { tv_state: "sensor.gone" } }));
  assert.equal(fold.set, 1);
  const [state, plays] = [picks[3]!, picks[4]!];
  assert.deepEqual([state.label, plays.label], ["tv_state_from", "tv_plays_from"]);
  assert.ok(state.options.includes("sensor.den_power") && !state.options.includes("sensor.den_watts") && !state.options.includes("script.den"));
  assert.ok(plays.options.every((id) => id.startsWith("media_player.")));
  state.change("none");
  state.change("sensor.den_power");
  plays.change("none");
  assert.deepEqual(saved, [{ binds: null }, { binds: { tv_state: "sensor.den_power" } }, { binds: { tv_state: "sensor.gone", tv_plays: "none" } }]);
});

test("the Plex player of the room is named as the one that is taken by itself", () => {
  const { picks } = editor(item(), (hass) => {
    hass.states["media_player.films"] = { entity_id: "media_player.films", state: "idle", attributes: {} };
    hass.entities["media_player.films"] = { entity_id: "media_player.films", platform: "plex", area_id: "a" };
    hass.entities["media_player.den"]!.area_id = "a";
  });
  assert.equal(picks[4]!.auto, "media_player.films");
  assert.equal(editor(item()).picks[4]!.auto, null);
});
