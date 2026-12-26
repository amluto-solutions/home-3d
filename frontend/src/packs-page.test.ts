// "More packs" is a page over the one that is open (#818): every way to it leaves the person where they were. That the page
// is really in sight on a phone and on a PC is checked in a browser: scripts/packs-check.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Building } from "./model.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined, pushState: () => undefined };
g.localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };

const { Floorplan3dPanel } = await import("./panel.ts");
const { FurniturePart } = await import("./components/editor/furniture.ts");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function panel(editor = true, tabletUsers: string[] = []): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = new (Floorplan3dPanel as any)();
  p.hass = { language: "en", user: { id: "u1", is_admin: editor, name: "x" }, states: {}, themes: { darkMode: true }, callWS: async () => ({}), connection: { sendMessagePromise: async () => ({}) } };
  p.data.hass = p.hass;
  p.data.building = { floors: [], settings: { roof: { type: "none" }, tablet_users: tabletUsers } } as unknown as Building;
  p.data.canEdit = editor;
  p.willUpdate(new Map());
  return p;
}
const ask = (p: { onOpenPacks(e: unknown): void }, detail: unknown) => p.onOpenPacks({ detail, stopPropagation: () => undefined });

test("the packs open over every page, with what was open still there", () => {
  for (const mode of ["view", "editor", "extensions", "settings"]) {
    const p = panel();
    p._mode = mode;
    p._stylesOpen = mode === "view";
    ask(p, { kind: "style" });
    assert.deepEqual(p._packsAsk, { kind: "style" });
    assert.equal(p._mode, mode);
    assert.equal(p._stylesOpen, mode === "view");
    p.closePacks();
    assert.deepEqual([p._packsAsk, p._mode], [null, mode]);
  }
});

test("another page, an install link and the tablet's way home close it; the message about packs that left comes back", () => {
  const p = panel();
  p._leftOpen = true;
  ask(p, { ids: ["amluto.unifi"] });
  p.setMode("extensions", "none");
  assert.deepEqual([p._packsAsk, p._leftOpen], [null, false]);
  ask(p, {});
  p.addAsked = "x";
  p.openAddLink();
  assert.deepEqual([p._packsAsk, p._addLink], [null, "x"]);
  ask(p, {});
  p.returnHome();
  assert.equal(p._packsAsk, null);
});

test("only an editor gets it", () => {
  const p = panel(false);
  ask(p, {});
  assert.equal(p._packsAsk, null);
});

test("the editor's library asks for the page where it lies in a sheet, and shows its own list on a PC", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const part = FurniturePart.prototype as any;
  for (const sheeted of [true, false]) {
    const sent: unknown[] = [];
    const ed = Object.assign(Object.create(part), {
      _sheeted: sheeted,
      isEditor: true,
      _libBrowse: false,
      libWanted: null,
      setTool: () => undefined,
      selectItem: () => undefined,
      setSideFolded: () => undefined,
      requestUpdate: () => undefined,
      dispatchEvent: (e: CustomEvent) => (sent.push([e.type, e.detail]), true),
    });
    ed.showLibraryTab(true);
    ed.showPacks(["amluto.unifi"]);
    ed.openPackPreview({ pack: "amluto.unifi", query: "camera", items: ["g5"] });
    assert.deepEqual(sent, sheeted ? [["open-packs", {}], ["open-packs", { ids: ["amluto.unifi"], kind: null }], ["open-packs", { want: "amluto.unifi", items: ["g5"] }]] : []);
    assert.equal(ed._libBrowse, !sheeted);
  }
});

test("nothing but the editor's own library draws the browser inside another page", () => {
  const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  assert.match(read("./components/packs-page.ts"), /<fp3d-pack-browser/);
  for (const f of ["./panel.ts", "./components/extensions.ts", "./components/styles-dialog.ts", "./settings/view-settings.ts"]) assert.doesNotMatch(read(f), /<fp3d-pack-browser/, f);
});
