// The one View panel on the 3D view (#247, the menus redesign #219): it replaces the header's View popover and the
// stage's Show popover, its rows are the Settings page's own (registry.ts), and the rules of the old menus carry over
// (#214: whole-house rows disabled with a hint while one floor is open; #215: each choice once).
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding } from "./model.ts";
import { englishTable } from "./i18n.ts";
import { settingById, SETTINGS } from "./settings/registry.ts";
import { appearanceOptions, LOOK, optionGroups, optionText, viewSections, type ViewContext } from "./settings/view-settings.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined, pushState: () => undefined, back: () => undefined, go: () => undefined };

const { Floorplan3dPanel } = await import("./panel.ts");
const en = englishTable() as Record<string, string>;
const t = (k: string, v?: Record<string, string | number>) => Object.entries(v ?? {}).reduce((s, [n, x]) => s.replace(`{${n}}`, String(x)), en[k] ?? k);

function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol") return "";
  if (typeof v === "function") return "<fn>";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  return String(v);
}

function panel(floorId: string | null) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = new (Floorplan3dPanel as any)();
  p.hass = { language: "en", user: { id: "u", is_admin: true, name: "x" }, states: {}, themes: { darkMode: true } };
  const b = emptyBuilding();
  const floor = (id: string, name: string, elevation: number) => ({ id, name, rooms: [{ id: `${id}r`, name: "Room", points: [[0, 0], [4, 0], [4, 3], [0, 3]], area_id: null }], furniture: [], placements: [], openings: [], walls: [], height: 2.5, elevation });
  b.floors = [floor("f1", "Ground", 0), floor("f2", "Upper", 2.5)] as unknown as typeof b.floors;
  b.settings.roof = { ...b.settings.roof, type: "gable" };
  p.data.building = b;
  p.data.canEdit = true;
  p.willUpdate(new Map());
  p._floorId = floorId;
  return p;
}

const ctx = (o: Partial<ViewContext> = {}): ViewContext => ({ floors: 2, floorOpen: false, roof: true, plan2d: false, kiosk: false, ...o });
const rows = (c: ViewContext, section: string) => viewSections(c).find((s) => s.id === section)?.rows ?? [];

test("what shows is a page of the menu, no window of its own (#824)", () => {
  assert.ok(!flat(panel(null).render()).includes("<fp3d-view-panel"));
});

test("its rows are the Settings page's own entries, under the same stored keys (#247)", () => {
  const keys: string[] = [];
  for (const kiosk of [false, true])
    for (const s of [...viewSections(ctx({ kiosk, floorOpen: true })), ...viewSections(ctx({ kiosk }))])
      for (const r of s.rows) {
        const entry = settingById(r.id);
        assert.ok(entry, r.id);
        assert.ok(SETTINGS.includes(entry!), `${r.id} is in the registry's list`);
        assert.equal(entry, LOOK.find((x) => x.id === r.id), `${r.id}: the very same object`);
        keys.push(...(entry!.prefKeys ?? []));
      }
  for (const k of ["walls", "explode", "floor_stack", "heat", "display_hidden", "roof", "trail", "weather", "markers", "pinSize", "clock"]) assert.ok(keys.includes(k), k);
});

test("a row that does nothing here is left out: floors apart and the roof while one floor is open, floors below in the whole house (#824)", () => {
  const ids = (c: ViewContext) => rows(c, "show").map((r) => r.id);
  assert.deepEqual(ids(ctx()), ["heat", "walls", "explode", "roof", "weather", "display"]);
  assert.deepEqual(ids(ctx({ floorOpen: true })), ["heat", "walls", "floor_stack", "weather", "display"]);
});

test("each row once (#215); the 2D plan drops the 3D-only rows; one floor and no roof drop theirs", () => {
  for (const c of [ctx(), ctx({ floorOpen: true }), ctx({ plan2d: true }), ctx({ floors: 1, roof: false })]) {
    const ids = viewSections(c).flatMap((s) => s.rows.map((r) => r.id));
    assert.equal(new Set(ids).size, ids.length, JSON.stringify(c));
  }
  const flatPlan = rows(ctx({ plan2d: true }), "show").map((r) => r.id);
  for (const id of ["walls", "explode", "roof", "floor_stack"]) assert.ok(!flatPlan.includes(id), id);
  const single = rows(ctx({ floors: 1, roof: false }), "show").map((r) => r.id);
  assert.deepEqual(single, ["heat", "walls", "weather", "display"]);
});

test("a wall tablet offers only what the 3D shows (#92); the rows one seldom needs are last", () => {
  assert.deepEqual(viewSections(ctx({ kiosk: true })).map((s) => s.id), ["show", "extra"]);
  assert.deepEqual(viewSections(ctx()).map((s) => s.id), ["show", "markers", "clock", "extra"]);
});

test("Appearance is one drop-down: Automatic (each saying what it shows now), then the styles by group (#247, #439)", () => {
  const sunUp = { themes: { darkMode: true }, states: { "sun.sun": { state: "above_horizon" } } } as never;
  const groups = optionGroups(appearanceOptions({ hass: sunUp, building: null }));
  assert.deepEqual(
    groups.map((x) => [x.group, x.options.map((o) => o.value)]),
    [
      ["style_group_auto", ["theme", "auto", "house"]],
      ["style_group_neon", ["neon", "blueprint", "day", "realistic"]],
    ],
  );
  // the house plan shows Neon until it has styles of its own
  assert.deepEqual(groups[0].options.map((o) => optionText(o, t)), ["Follow Home Assistant (now Neon)", "Follow the sun (now Day)", "Follow the house's style plan (now Neon)"]);
  assert.deepEqual(groups[1].options.map((o) => optionText(o, t)), ["Neon", "High contrast", "Day", "Realistic"]);
  assert.equal(en.style_group_auto, "Automatic");
  // the Settings page's Appearance row is the same drop-down
  const theme = settingById("theme")!;
  assert.equal(theme.control.kind, "select");
  assert.equal(theme.prefKeys?.[0], "theme");
});

test("Device icons has its five choices in full, As needed first, and a sentence on the two that need one (#247, #756)", () => {
  const markers = settingById("markers")!;
  const labels = markers.control.kind === "select" ? markers.control.options({} as never).map((o) => en[o.label]) : [];
  assert.deepEqual(labels, ["As needed", "None", "Only in the room I open", "Important only", "All devices"]);
  assert.match(en.markers_important_hint, /^As needed: .* Important: /);
});
