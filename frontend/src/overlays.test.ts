// Back closes what opened last, and only that (#812): every window over the house or the plan is a pane of the panel's
// history. This test opens each of them over another one, presses Back, and looks what is left. A dialog that nobody
// registered fails it too: put `backPane("name", close)` (back-pane.ts) on its box, or a row in its owner's syncBack and
// its file in OWNED below.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { emptyBuilding, newFloor } from "./model.ts";

const g = globalThis as Record<string, any>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";

// a browser's history: steps back arrive later, with run()
const listeners: ((e: { state: unknown }) => void)[] = [];
const entries: { state: unknown }[] = [{ state: null }];
let at = 0;
const steps: number[] = [];
const copy = (s: unknown) => (s ? JSON.parse(JSON.stringify(s)) : null);
g.window = { addEventListener: (type: string, fn: (e: { state: unknown }) => void) => type === "popstate" && listeners.push(fn), removeEventListener: () => undefined, dispatchEvent: () => true };
g.location = { pathname: "/home_3d", search: "", hash: "" };
g.history = {
  get state() {
    return copy(entries[at]!.state);
  },
  pushState: (state: unknown) => (entries.splice(++at), entries.push({ state: copy(state) })),
  replaceState: (state: unknown) => (entries[at] = { state: copy(state) }),
  back: () => steps.push(-1),
  go: (d: number) => steps.push(d),
};
function run(): void {
  while (steps.length) {
    at += steps.shift()!;
    for (const fn of listeners) fn({ state: g.history.state });
  }
}
const back = () => (g.history.back(), run());

const { Floorplan3dPanel, pageOf } = await import("./panel.ts");
const { Fp3dView3d } = await import("./components/view3d.ts");
const { Fp3dEditor } = await import("./components/editor.ts");
const { Fp3dViewBar } = await import("./components/view-bar.ts");
const { BackPane } = await import("./back-pane.ts");
const { closeNewest, navHost, navEntryOf } = await import("./back-stack.ts");

const root = fileURLToPath(new URL(".", import.meta.url));
const read = (file: string) => readFileSync(join(root, file), "utf8");
const panes = () => navEntryOf(g.history.state)?.panes ?? [];

interface Layer {
  /** Its key in the history. */
  key: string;
  open: () => void;
  isOpen: () => boolean;
}

function host(): { panel: any; release: () => void } {
  const panel = new (Floorplan3dPanel as any)();
  panel.hass = { language: "en", user: { id: "u", is_admin: true, name: "x" }, states: {}, themes: { darkMode: true } };
  const b = emptyBuilding();
  b.floors = [newFloor("g", "Ground", 0), newFloor("u", "Upper", 3)];
  panel.data.building = b;
  return { panel, release: navHost("", pageOf, () => undefined) };
}

/** The windows of the 3D view: [property, what stands in it while it is open, its pane]. */
const VIEW: [string, unknown, string][] = [
  ["_menu", { entity: "light.sample" }, "menu"],
  ["_zoom", "tv|media_player.sample", "zoom"],
  ["_sheet", { title: "Sample" }, "sheet"],
  ["_rackView", { id: "r" }, "rack"],
  ["_gangMenu", { furnitureId: "f", x: 0, y: 0 }, "gang"],
  ["_binInfo", { furnitureId: "f", x: 0, y: 0 }, "bin"],
  ["_energySheet", true, "energy"],
  ["_central", true, "central"],
  ["_cardsMenu", true, "cards"],
  ["_viewsEdit", true, "views-edit"],
  ["_choose", true, "choose"],
  ["_scenesOpen", true, "scenes"],
  ["_asked", "media_player.sample", "asked"],
  ["_walk", true, "walk"],
  ["_through", "camera.sample", "through"],
];
const PANEL: [string, unknown, string][] = [
  ["_stylesOpen", true, "styles"],
  ["_packsAsk", { kind: "style" }, "packs"],
  ["_cameraWall", true, "cameras"],
  ["_micProbe", true, "mic"],
  ["_floorId", "u", "floor"],
  ["_roomId", "r", "room"],
  ["_clean", true, "clean"],
];
const EDITOR: [string, unknown, string][] = [
  ["_toolMenu", "build", "menu"],
  ["_help", true, "help"],
  ["_ctx", { x: 0, y: 0 }, "ctx"],
  ["_wallView", { room: "r", edge: 0 }, "wall"],
  ["_rackSheet", "r", "rack"],
];

/** The owner's own rendering step: it tells the history what is open. */
const layer = (el: any, sync: (changed: Map<string, unknown>) => void, scope: string, [prop, value, name]: [string, unknown, string]): Layer => ({
  key: scope ? `${scope}:${name}` : name,
  open: () => ((el[prop] = value), sync(new Map([[prop, undefined]]))),
  isOpen: () => !!el[prop],
});

function layers(panel: any): Layer[] {
  const view = new (Fp3dView3d as any)();
  view.zoomTo = (c: unknown) => !c && (view._zoom = null);
  view.endThrough = () => (view._through = null);
  view.stopWalk = () => (view._walk = null);
  const editor = new (Fp3dEditor as any)();
  editor.followSheet = () => undefined;
  editor._sheeted = editor._phone = false;
  const bar = new (Fp3dViewBar as any)();
  const time = { active: false, stop: () => (time.active = false) };
  Object.defineProperty(panel, "tt", { value: time, configurable: true });
  let dialog = false;
  return [
    ...PANEL.map((r) => layer(panel, (c) => panel.syncBack(c), "panel", r)),
    { key: "panel:time", open: () => ((time.active = true), panel.syncBack(new Map())), isOpen: () => time.active },
    { key: "bar:sheet", open: () => ((bar.sheet = "more"), bar.updated(new Map([["sheet", null]]))), isOpen: () => !!bar.sheet },
    ...VIEW.map((r) => layer(view, (c) => view.syncBack(c), "view3d", r)),
    ...EDITOR.map((r) => layer(editor, (c) => editor.afterPhoneRender(c), "", r)),
    { key: "pane:sample", open: () => ((dialog = true), new (BackPane as any)({ type: 6 }).update({}, ["sample", () => (dialog = false)])), isOpen: () => dialog },
  ];
}

for (const [how, close] of [["Back", back], ["Escape", () => (closeNewest(), run())]] as const)
  test(`${how} closes the window that opened last and leaves the one under it`, () => {
    const { panel, release } = host();
    const all = layers(panel);
    for (const top of all) {
      for (const under of all) {
        // a floor that goes takes its room with it, one property holds one window
        if (under === top || (top.key === "panel:floor" && under.key === "panel:room")) continue;
        const start = at;
        under.open();
        top.open();
        assert.deepEqual(panes().slice(-2), [under.key, top.key], `${under.key}, then ${top.key}`);
        close();
        assert.deepEqual([top.isOpen(), under.isOpen()], [false, true], `${how} with ${top.key} open over ${under.key}`);
        close();
        assert.equal(under.isOpen(), false, `${how} again closes ${under.key}`);
        assert.equal(at, start, "and the history is where it was");
      }
    }
    release();
  });

test("one page in front: what opens over the wall of cameras hides it or closes it, Back brings it back once (#810)", async () => {
  const { ViewCards } = await import("./components/view-cards.ts");
  /** The panel, its 3D view and its bar as they work together: each `turn` is their next rendering. */
  const make = () => {
    const { panel, release } = host();
    const view = new (Fp3dView3d as any)();
    const bar = new (Fp3dViewBar as any)();
    const stage = { addEventListener: () => undefined, removeEventListener: () => undefined, querySelector: () => null, querySelectorAll: () => [] };
    Object.defineProperty(view, "renderRoot", { value: { querySelector: () => stage, querySelectorAll: () => [] } });
    const listen = g.addEventListener;
    g.addEventListener = () => undefined;
    view.cards = new ViewCards(view);
    g.addEventListener = listen;
    view.zoomTo = (c: unknown) => !c && (view._zoom = null);
    view.dispatchEvent = (e: CustomEvent) => {
      if (e.type === "camera-wall-under") panel._wallUnder = e.detail;
      if (e.type === "window-open") panel.setStylesOpen(false), bar.open(null);
      return true;
    };
    bar.dispatchEvent = (e: CustomEvent) => {
      if (e.type !== "bar-sheet") return true;
      panel._barSheet = e.detail;
      if (e.detail) view.closeWindows();
      return true;
    };
    panel.view3d = () => Object.assign(view, { resetView: () => undefined, endWalk: () => false });
    panel.viewBar = () => ({ open: (s: unknown) => bar.open(s), requestUpdate: () => undefined, focusMain: () => undefined });
    panel.setPlan2d = (on: boolean) => (panel._plan2d = on);
    panel.setClean = () => undefined;
    const PANEL_PROPS = PANEL.map((r) => r[0]);
    let seen: Record<string, unknown> = {};
    const now = () => ({ ...Object.fromEntries(PANEL_PROPS.map((p) => [`p:${p}`, panel[p]])), "b:sheet": bar.sheet, "v:cameraWall": view.cameraWall, ...Object.fromEntries(VIEW.map(([p]) => [`v:${p}`, view[p]])) });
    const diff = (who: string) => {
      const next = now() as Record<string, unknown>;
      return new Map(Object.keys(next).filter((k) => k.startsWith(who) && next[k] !== seen[k]).map((k) => [k.slice(2), seen[k]]));
    };
    const took = (who: string) => {
      const next = now() as Record<string, unknown>;
      for (const k of Object.keys(next)) if (k.startsWith(who)) seen[k] = next[k];
    };
    const turn = () => {
      for (let i = 0; i < 3; i++) {
        const p = diff("p:");
        if (p.size) {
          if (panel._cameraWall && !p.has("_cameraWall") && (p.has("_floorId") || p.has("_roomId"))) panel.leaveWall(), p.set("_cameraWall", true);
          panel.syncBack(p);
        }
        took("p:");
        view.cameraWall = panel._cameraWall;
        const v = diff("v:");
        if (v.size) view.willUpdate(v), view.syncBack(diff("v:"));
        took("v:");
        const b = diff("b:");
        if (b.size) bar.updated(b);
        took("b:");
      }
    };
    seen = now();
    turn();
    run();
    const go = (what: string, value: string | null = null) => {
      panel.onBarDo({ detail: { what, value } });
      turn();
      run();
      turn();
    };
    return { panel, view, bar, turn, go, release, front: () => panel.wallInFront as boolean };
  };
  const OVER: [string, (m: ReturnType<typeof make>) => void, (m: ReturnType<typeof make>) => unknown][] = [
    ["a room", (m) => m.go("room", "g|r"), (m) => m.panel._roomId],
    ["a floor", (m) => m.go("floor", "u"), (m) => m.panel._floorId],
    ["the house", (m) => m.go("home"), () => true],
    ["a search result in a room", (m) => (m.panel._roomId = "r"), (m) => m.panel._roomId],
    ["energy", (m) => (m.view._energySheet = true), (m) => m.view._energySheet],
    ["a device", (m) => (m.view._menu = { entity: "light.sample" }), (m) => m.view._menu],
    ["the favourites", (m) => m.bar.open("favs"), (m) => m.bar.sheet],
    ["the state of the house", (m) => m.bar.open("now"), (m) => m.bar.sheet],
    ["More", (m) => m.bar.open("more"), (m) => m.bar.sheet],
    ["the search", (m) => m.bar.open("find"), (m) => m.bar.sheet],
    ["what shows", (m) => m.bar.open("shows"), (m) => m.bar.sheet],
    ["the looks", (m) => m.panel.setStylesOpen(true), (m) => m.panel._stylesOpen],
  ];
  for (const how of ["Back", "Escape"])
    for (const [name, open, isOpen] of OVER) {
      const say = `${name} over the wall, ${how}`;
      const m = make();
      const start = at;
      m.go("cameras");
      assert.equal(m.front(), true, `${say}: the wall is in front first`);
      open(m);
      m.turn(), run(), m.turn();
      assert.equal(!!isOpen(m), true, `${say}: open`);
      assert.equal(m.front(), false, `${say}: the wall is not in front`);
      // the whole house has nothing of its own that Escape could close
      if (how === "Escape" && name === "the house") {
        m.release();
        continue;
      }
      const step = () => (how === "Back" ? back() : (closeNewest(), run()), m.turn(), run(), m.turn());
      step();
      assert.equal(m.front(), true, `${say}: the wall is back`);
      if (name !== "the house") assert.equal(!!isOpen(m), false, `${say}: and ${name} is closed`);
      step();
      assert.equal(m.front(), false, `${say}: then the house`);
      assert.equal(at, start, `${say}: and no step is left over`);
      m.release();
    }
  // the other way: the wall opens over each of them and is the one in front
  for (const [name, open] of OVER) {
    const m = make();
    open(m);
    m.turn(), run(), m.turn();
    m.go("cameras");
    assert.equal(m.front(), true, `the wall over ${name}`);
    m.go("cameras");
    assert.equal(m.panel._cameraWall, false, `"Cameras" again closes it, over ${name}`);
    m.release();
  }
  // a room closed with its X is closed, and no Back is left that changes nothing
  const m = make();
  const start = at;
  m.go("cameras");
  m.go("room", "g|r");
  m.panel.closeRoom();
  m.turn(), run(), m.turn();
  assert.equal(m.front(), false);
  assert.equal(at, start);
  m.release();
});

test("every window that Escape knows in the 3D view is one that Back closes", () => {
  const src = read("components/view-cards.ts");
  const known = [...src.matchAll(/flag\("(_\w+)"\)|\{ prop: "(\w+)"/g)].map((m) => m[1] ?? m[2]!);
  assert.ok(known.length > 10);
  // the camera wall is the panel's; the picture beside the mouse is no window
  const back = new Set([...VIEW.map((r) => r[0]), "cameraWall", "_popup"]);
  assert.deepEqual(known.filter((p) => !back.has(p)), []);
});

/** Dialogs whose owner keeps them in the history: how many boxes a file has, and the panes they are. */
const OWNED: Record<string, [number, string]> = {
  "components/ask-dialog.ts": [1, "its own hook, ask:question"],
  "components/card-zoom.ts": [1, "view3d:zoom"],
  "components/choice-list.ts": [1, "its own hook, choice:list"],
  "components/cards-menu.ts": [1, "view3d:cards"],
  "components/device-sheet.ts": [1, "view3d:menu"],
  "components/tv-view.ts": [1, "view3d:zoom"],
  "components/room-choose.ts": [1, "view3d:choose"],
  "components/room-strip.ts": [1, "view3d:scenes"],
  "components/view3d.ts": [4, "view3d:bin, view3d:central, view3d:sheet, view3d:rack"],
  "components/energy-sheet.ts": [1, "view3d:energy"],
  "components/view-more.ts": [1, "bar:sheet"],
  "components/styles-dialog.ts": [1, "panel:styles"],
  "components/packs-page.ts": [1, "panel:packs"],
  "voice/mic-probe.ts": [1, "panel:mic"],
  "components/tool-panel.ts": [1, "menu"],
  "components/editor/help-view.ts": [1, "help"],
  "components/editor/wall-view.ts": [1, "wall"],
  "components/rack-sheet.ts": [1, "rack"],
  "settings/settings-page.ts": [1, "a page of its own"],
  "share/share-dialog.ts": [1, "its own hook, share:dialog"],
};

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.ts$/.test(name) && !/\.(test|fixture)\.ts$/.test(name) ? [path] : [];
  });
}

test("a new dialog says how Back closes it", () => {
  const seen: Record<string, number> = {};
  for (const path of sources(root)) {
    const file = relative(root, path).split(sep).join("/");
    // the box of a dialog, up to what stands inside it; comments do not count
    const text = readFileSync(path, "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    for (const m of text.matchAll(/role="(?:alert)?dialog"|role=\$\{[^}]*dialog/g)) {
      const tag = text.slice(text.lastIndexOf("<", m.index), text.indexOf("\n", text.indexOf(">\n", m.index)));
      if (!tag.includes("backPane(")) seen[file] = (seen[file] ?? 0) + 1;
    }
  }
  assert.deepEqual(seen, Object.fromEntries(Object.entries(OWNED).map(([file, [n]]) => [file, n])), "a dialog without a pane: see the top of this file");
  // the panes named here are ones the first test opened
  const { panel, release } = host();
  const keys = new Set(layers(panel).map((l) => l.key));
  release();
  for (const [file, [, how]] of Object.entries(OWNED)) if (!how.includes("own")) for (const k of how.split(", ")) assert.ok(keys.has(k), `${file}: ${k}`);
});
