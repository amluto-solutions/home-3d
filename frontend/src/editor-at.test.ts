// The search of Settings leads to a tool of the editor, or to the first TV or robot vacuum of the plan (#862).
import assert from "node:assert/strict";
import { test } from "node:test";
import { editorAt, type EditorAt } from "./editor-at.ts";
import type { Building } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

const plan = {
  floors: [
    { id: "f0", furniture: [{ id: "a", type: "sofa" }], placements: [{ entity_id: "media_player.sample_speaker" }] },
    { id: "f1", furniture: [{ id: "b", type: "tv_board" }], placements: [{ entity_id: "media_player.sample_tv" }, { entity_id: "vacuum.sample" }] },
  ],
} as unknown as Building;
const hass = { states: { "media_player.sample_speaker": { attributes: { device_class: "speaker" } }, "media_player.sample_tv": { attributes: { device_class: "tv" } } } } as unknown as HomeAssistant;

function run(what: string, b: Building | null = plan, h: HomeAssistant | null = hass): string[] {
  const did: string[] = [];
  const say = (name: string) => (...a: unknown[]) => (did.push([name, ...a].join(" ")), true);
  editorAt({ setTool: say("tool"), goToFurniture: say("item"), goToRoom: say("floor"), selectItem: say("select") } as unknown as EditorAt, what, b, h);
  return did;
}

test("a tool is switched on, a device is selected on its floor, an item stands in for it", () => {
  assert.deepEqual(run("roof"), ["tool roof"]);
  assert.deepEqual(run("tv"), ["floor f1 ", "select device media_player.sample_tv"]);
  assert.deepEqual(run("vacuum"), ["floor f1 ", "select device vacuum.sample"]);
  assert.deepEqual(run("tv", plan, null), ["item b"]);
  assert.deepEqual(run("tv", null), [], "nothing there: the editor alone");
});
