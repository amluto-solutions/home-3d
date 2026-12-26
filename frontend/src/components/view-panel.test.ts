// "What shows" (#247, #824): one page of the menu, its groups from view-settings.ts, its rows written where the Settings page
// writes them.
import assert from "node:assert/strict";
import { test } from "node:test";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
const store = new Map<string, string>();
g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };

const { Fp3dViewPanel } = await import("./view-panel.ts");
const { viewSetting, viewSections } = await import("../settings/view-settings.ts");

/** A template as text, with each function value as <fn>. */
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

/** The click handlers in a template whose static text just before them matches `re`. */
function handlers(v: unknown, re: RegExp, out: (() => void)[] = []): (() => void)[] {
  if (Array.isArray(v)) v.forEach((x) => handlers(x, re, out));
  else if (v && typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    r.values.forEach((x, i) => {
      if (typeof x === "function" && re.test(r.strings[i])) out.push(x as () => void);
      handlers(x, re, out);
    });
  }
  return out;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function viewPanel(o: Record<string, unknown> = {}): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const el = new Fp3dViewPanel() as any;
  el.hass = { language: "en", states: {}, themes: { darkMode: true } };
  el.context = { floors: 2, floorOpen: false, roof: true, plan2d: false, kiosk: false, ...o };
  const events: { type: string; detail: unknown }[] = [];
  el.dispatchEvent = (e: CustomEvent) => (events.push({ type: e.type, detail: e.detail }), true);
  el.events = events;
  return el;
}

test("the groups in the order one needs them, short words, no window of its own (#824)", () => {
  store.clear();
  const out = flat(viewPanel().render());
  assert.doesNotMatch(out, /role="dialog"|<h2/, "the menu has the heading, Back and the X");
  let at = 0;
  for (const text of ["House", "Room climate", "Walls", "Floors", "Roof opens", "Weather outside", "Objects", "Device icons", "Show icons", "Clock", "Place", "Extras", "Power flow", "Motion trail", "Navigation buttons", "More view settings"]) {
    const i = out.indexOf(text, at);
    assert.ok(i >= at, `${text} after the one before`);
    at = i;
  }
  for (const gone of ["Appearance", "Accent", "Floating cards"]) assert.ok(!out.includes(`>${gone}`), `${gone} has a page of its own`);
});

test("a change is written under the setting's own key and the panel is told; the page stays open", () => {
  store.clear();
  const el = viewPanel();
  el.write(viewSetting("walls"), "cut");
  el.write(viewSetting("markers"), "all");
  assert.equal(store.get("home3d.walls"), "cut");
  assert.equal(store.get("home3d.markers"), "all");
  assert.deepEqual(el.events, [{ type: "view-change", detail: { id: "walls" } }, { type: "view-change", detail: { id: "markers" } }]);
});

test("the last row leads to all settings of the 3D view", () => {
  const el = viewPanel();
  const last = handlers(el.render(), /class="row" @click=$/).at(-1)!;
  last();
  assert.deepEqual(el.events, [{ type: "open-settings", detail: { section: "view3d", id: null } }]);
});

test("a wall tablet gets what the 3D shows only, no way to the settings (#92)", () => {
  store.clear();
  const out = flat(viewPanel({ kiosk: true }).render());
  assert.ok(out.includes("House"));
  for (const text of ["Device icons", "More view settings"]) assert.ok(!out.includes(text), text);
});

test("the kinds of objects are folded with their number; each is a switch (#268, #824)", () => {
  store.clear();
  const el = viewPanel();
  assert.match(flat(el.row("display")), /aria-expanded=false .*?<span>Objects<\/span><small>\d+\/\d+<\/small>/);
  assert.doesNotMatch(flat(el.row("display")), /role="switch"/);
  el._open = true;
  const row = el.row("display");
  assert.match(flat(row), /role="switch" aria-checked=true/);
  handlers(row, /aria-checked=$|title=$|@click=$/).at(-1)!();
  assert.match(flat(el.row("display")), /role="switch" aria-checked=false/);
});

test("the Furniture switch is gone: the kind Furniture does the hiding (#269, #306)", async () => {
  store.clear();
  const { itemHidden, parseHidden } = await import("../object-types.ts");
  const rowIds = viewSections({ floors: 2, floorOpen: false, roof: true, plan2d: false, kiosk: false }).flatMap((s) => s.rows.map((r) => r.id));
  assert.ok(!rowIds.includes("furniture"), "no Furniture switch");
  // the Display what Furniture option hides plain furniture; the lamp stays
  const sofa = { id: "s", type: "sofa", x: 0, z: 0, w: 2, d: 1, h: 1, rotation: 0, variant: null, entity: null } as any;
  const lamp = { id: "l", type: "lamp_ceiling", x: 0, z: 0, w: 1, d: 1, h: 1, rotation: 0, variant: null, entity: null } as any;
  const env = { prefs: { get: (k: string) => store.get(`home3d.${k}`) ?? null, set: (k: string, v: string | null) => (v === null ? store.delete(`home3d.${k}`) : store.set(`home3d.${k}`, v)) } } as any;
  const display = viewSetting("display")!;
  display.write!(env, ["room_names", "lights", "media", "cameras", "sensors", "climate", "covers", "plugs", "decor", "outdoor", "energy"]);
  assert.equal(store.get("home3d.display_hidden"), "furniture");
  const hidden = parseHidden(store.get("home3d.display_hidden") ?? null);
  assert.equal(itemHidden(sofa, hidden, true), true, "furniture unticked: hidden");
  assert.equal(itemHidden(lamp, hidden, true), false, "a lamp is not furniture");
  // an old Furniture switch set to off still applies until the list is written (no setting is lost)
  store.clear();
  store.set("home3d.show_furniture", "0");
  const legacy = display.read!(env) as string[];
  assert.ok(!legacy.includes("furniture") && !legacy.includes("decor"), "read as the Display what values");
  assert.equal(itemHidden(sofa, parseHidden(null, null, "0"), true), true);
  // the switch is never written again
  assert.equal(store.get("home3d.show_furniture"), "0");
});

test("Navigation buttons: a View switch, off by default, kept on this device (#307)", () => {
  store.clear();
  const s = viewSetting("nav")!;
  assert.equal(s.default, false);
  assert.ok(viewSections({ floors: 1, floorOpen: false, roof: false, plan2d: false, kiosk: false }).some((sec) => sec.rows.some((r) => r.id === "nav")));
  const out = flat(viewPanel().render());
  assert.ok(out.includes("Navigation buttons"));
  assert.equal(store.get("home3d.nav"), undefined);
  s.write!({ building: null, hass: undefined, prefs: { get: (k: string) => store.get(`home3d.${k}`) ?? null, set: (k: string, v: string | null) => void (v === null ? store.delete(`home3d.${k}`) : store.set(`home3d.${k}`, v)) } } as never, true as never);
  assert.equal(store.get("home3d.nav"), "1");
});

test("Power flow and Floating cards: kept on this device, flows off and cards on by default, under the old keys (#315)", () => {
  store.clear();
  const ctx = { floors: 1, floorOpen: false, roof: false, plan2d: false, kiosk: false };
  for (const kiosk of [false, true]) {
    const ids = viewSections({ ...ctx, kiosk }).flatMap((sec) => sec.rows.map((r) => r.id));
    assert.ok(ids.includes("flows") && !ids.includes("holos"), `kiosk ${kiosk}`);
  }
  const env = { building: null, hass: undefined, prefs: { get: (k: string) => store.get(`home3d.${k}`) ?? null, set: (k: string, v: string | null) => void (v === null ? store.delete(`home3d.${k}`) : store.set(`home3d.${k}`, v)) } } as never;
  const flows = viewSetting("flows")!;
  const holos = viewSetting("holos")!;
  assert.equal(flows.read(env), false);
  assert.equal(holos.read(env), true);
  flows.write!(env, true as never);
  holos.write!(env, false as never);
  assert.equal(store.get("home3d.flows"), "1", "the key the energy row's own button used");
  assert.equal(store.get("home3d.holos"), "0");
  const out = flat(viewPanel().render());
  assert.ok(out.includes("Power flow"));
});

test("Sun path height: a device choice, over the roof by default, on the Settings page (#319)", () => {
  store.clear();
  const s = viewSetting("sun_height")!;
  assert.ok(s, "a Settings row");
  const env = { building: null, hass: undefined, prefs: { get: (k: string) => store.get(`home3d.${k}`) ?? null, set: (k: string, v: string | null) => void (v === null ? store.delete(`home3d.${k}`) : store.set(`home3d.${k}`, v)) } } as never;
  assert.equal(s.default, "auto");
  assert.equal(s.read(env), "auto");
  s.write!(env, "real" as never);
  assert.equal(store.get("home3d.sun_height"), "real");
  store.set("home3d.sun_height", "junk");
  assert.equal(s.read(env), "auto", "anything else reads as the default");
});
