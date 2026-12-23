// The panel of the star (#308): the favourites and nothing else.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor } from "./model.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined };

const { Fp3dView3d } = await import("./components/view3d.ts");

function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "boolean" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  return String(v);
}
test("the star's panel has no house-wide rows: favourites and own buttons only; an empty one links to the Favourites settings (#308)", () => {
  const v = new Fp3dView3d() as unknown as Record<string, any>;
  v.hass = { language: "en", states: { "scene.party": { entity_id: "scene.party", state: "unknown", attributes: {} }, "light.sample_lounge": { entity_id: "light.sample_lounge", state: "on", attributes: {} } } };
  v.building = emptyBuilding();
  v.building.floors = [newFloor("f1", "Ground", 0)];
  v.central = true;
  v.canEdit = true;
  v._central = true;
  v.building.settings.favorites = [];
  const empty = flat(v.renderCentral());
  assert.doesNotMatch(empty, /fp3d-central-row|central_house|Whole house|Blinds|Lights/);
  assert.match(empty, /No favourites yet/);
  assert.match(empty, /fp3d-central-link/, "a way to the Favourites page");
  v.building.settings.favorites = ["scene.party"];
  const full = flat(v.renderCentral());
  assert.match(full, /fp3d-central-favs/);
  assert.doesNotMatch(full, /fp3d-central-row|fp3d-central-top|Settings ›/);
  v.canEdit = false;
  v.building.settings.favorites = [];
  assert.doesNotMatch(flat(v.renderCentral()), /fp3d-central-link/, "a viewer cannot set favourites");
});
