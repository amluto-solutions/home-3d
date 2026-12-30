// The Settings tab (#139) on the panel, built in plain Node (no browser), its lit templates flattened to text.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Building } from "./model.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
const at = (search: string, hash = "") => (g.location = { search, hash, pathname: "/home_3d" });
const setUrl = (_s: unknown, _t: string, url?: string) => url !== undefined && ((g.location as { hash: string }).hash = url.includes("#") ? url.slice(url.indexOf("#")) : "");
g.history = { state: null, replaceState: setUrl, pushState: setUrl };
at("");

const { Floorplan3dPanel, pageOf } = await import("./panel.ts");
const { navHost } = await import("./back-stack.ts");
// the panel as Home Assistant shows it: the host of the history (#322), as connectedCallback makes it
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const host = (p: any) => (p.navRelease = navHost(p.pageNow(), pageOf, p.showPage));

function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "boolean") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  // a directive (keyed, #322): what it draws is its last value
  if (typeof v === "object" && "_$litDirective$" in (v as object)) return flat((v as { values: unknown[] }).values.at(-1));
  if (typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  if (typeof v === "function") return "";
  return String(v);
}

function building(tabletUsers: string[] = []): Building {
  const room = { id: "r1", name: "Kitchen", points: [[0, 0], [4, 0], [4, 3], [0, 3]], area_id: null };
  return {
    floors: [{ id: "f0", name: "Ground", rooms: [room], furniture: [], placements: [], openings: [], walls: [], height: 2.5, elevation: 0 }],
    settings: { roof: { type: "none" }, tablet_users: tabletUsers },
  } as unknown as Building;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function panel(editor: boolean, userId = "u1"): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = new (Floorplan3dPanel as any)();
  p.hass = { language: "en", user: { id: userId, is_admin: editor, name: "x" }, states: {}, themes: { darkMode: true } };
  p.data.building = building(["wall"]);
  p.data.canEdit = editor;
  p.data.homeName = "Sample Home";
  return p;
}

const shown = (p: { willUpdate(c: Map<string, unknown>): void; render(): unknown }) => {
  p.willUpdate(new Map());
  return flat(p.render());
};

test("everyone has the Settings in the panel More; only editors the editor and the extensions (#139)", () => {
  at("");
  const ctx = (editor: boolean, user = "u1") => {
    const p = panel(editor, user);
    p.willUpdate(new Map());
    return p.barContext(p.data.building, 0);
  };
  assert.deepEqual([ctx(false).canEdit, ctx(false).tablet], [false, false], "a viewer: the Settings alone (view-bar.test.ts)");
  assert.equal(ctx(true).canEdit, true);
});

test("a #settings/<section>/<id> address opens the Settings tab there; leaving it clears the address", () => {
  at("", "#settings/warnings/alert_unavailable");
  const p = panel(true);
  host(p);
  assert.equal(p._mode, "settings");
  assert.deepEqual(p._settingsAt, { section: "warnings", id: "alert_unavailable" });
  p._settingsReady = true;
  assert.match(shown(p), /h3d-settings-page/);
  p.setMode("view");
  assert.equal((g.location as { hash: string }).hash, "");
});

test("other parts open the page with an open-settings event; locked tablet mode never shows it", () => {
  at("");
  const p = panel(true);
  host(p);
  let prevented = false;
  p.onOpenSettings({ detail: { section: "look", id: "walls" }, stopPropagation: () => undefined, preventDefault: () => (prevented = true) });
  assert.equal(p._mode, "settings");
  assert.deepEqual(p._settingsAt, { section: "look", id: "walls" });
  assert.equal(prevented, true);
  assert.equal((g.location as { hash: string }).hash, "#settings/look/walls");

  at("?tablet", "#settings");
  const t = panel(false, "wall");
  const text = shown(t);
  assert.equal(t._mode, "view");
  assert.doesNotMatch(text, /h3d-settings-page/);
});

test("Settings is a dialog over the page it was opened from, which stays drawn behind it (#496)", () => {
  for (const k of ["EDITOR", "SETTINGS", "VIEWER", "ITEMS"]) g[`__FP3D_${k}_CHUNKS__`] ??= [];
  at("");
  const p = panel(true);
  host(p);
  p._settingsReady = true;
  const view = shown(p);
  assert.doesNotMatch(view, /h3d-settings-page/);
  p.openSettings("look", null);
  assert.equal(p._mode, "settings");
  assert.equal(p.pageBehind, "view");
  const text = shown(p);
  assert.match(text, /h3d-settings-page/);
  assert.match(text, /h3d-view3d/, "the 3D view is still there behind it");
  // from the editor: the editor stays behind it, and closing goes back there
  p.setMode("editor");
  p.openSettings();
  assert.equal(p.pageBehind, "editor");
  assert.match(shown(p), /h3d-settings-page/);
  p.setMode(p.settingsFrom);
  assert.equal(p._mode, "editor");
  // a locked wall tablet has neither
  at("?tablet", "#settings");
  const t = panel(false, "wall");
  assert.equal(t.pageBehind, "view");
});

test("Settings leads to the tiles of the first screen and to when each card shows; the view opens with that page (#859)", async () => {
  const { SETTINGS } = await import("./settings/registry.ts");
  const actions = Object.fromEntries(SETTINGS.flatMap((s) => (s.control.kind === "action" && s.control.action.startsWith("sheet:") ? [[s.id, s.control.action]] : [])));
  assert.deepEqual(actions, { home_tiles: "sheet:tile", card_when: "sheet:cards", views: "sheet:views", recent_changes: "sheet:recent" });
  assert.equal(SETTINGS.find((s) => s.id === "home_tiles")!.permission, "editor", "the tiles are in the plan, for every screen");
  for (const action of Object.values(actions)) {
    at("", "#settings");
    const p = panel(true);
    host(p);
    p._mode = "settings";
    const opened: string[] = [];
    let asked = 0;
    // the bar's code is there a moment later
    p.viewBar = () => (++asked > 1 ? { open: (s: string | null) => s && opened.push(s) } : null);
    Object.defineProperty(p, "updateComplete", { value: Promise.resolve(true) });
    p.settingsAction({ detail: { action } });
    await new Promise((r) => setTimeout(r, 350));
    assert.deepEqual([p._mode, opened], ["view", [action.slice(6)]]);
  }
});

test("Settings leads to the page of the styles, over the 3D view (#861)", () => {
  at("", "#settings");
  const p = panel(true);
  p.settingsAction(new CustomEvent("settings-action", { detail: { action: "styles" } }));
  assert.equal(p._mode, "view");
  assert.equal(p._stylesOpen, true);
});

test("the flat plan opened from the whole house keeps the house's tiles, and leads back to the whole house (#880)", () => {
  at("");
  const p = panel(true);
  const b = p.data.building;
  p.data.building = { ...b, floors: [b.floors[0], { ...b.floors[0], id: "f1", name: "First", elevation: 2.6 }] };
  const ctx = () => (p.willUpdate(new Map()), p.barContext(p.data.building));
  const tap = (what: string, value: string | null) => p.onBarDo({ detail: { what, value } });
  p.view3d = () => ({ resetView: () => undefined });
  p._floorId = null;
  tap("plan2d", "1");
  assert.deepEqual([ctx().floorId, ctx().planOfHouse], ["f0", true]);
  tap("plan2d", "0");
  assert.deepEqual([ctx().floorId, ctx().planOfHouse], [null, false], "the whole house again");
  // a floor chosen on the plan: the tile that switches it off stays, the floor too
  tap("plan2d", "1");
  ctx();
  tap("floor", "f1");
  assert.deepEqual([ctx().floorId, ctx().planOfHouse], ["f1", true]);
  tap("plan2d", "0");
  assert.equal(ctx().floorId, "f1");
  // opened on a floor: that floor's own tiles, and the same floor afterwards
  tap("plan2d", "1");
  assert.deepEqual([ctx().floorId, ctx().planOfHouse], ["f1", false]);
  tap("plan2d", "0");
  assert.equal(ctx().floorId, "f1");
});
