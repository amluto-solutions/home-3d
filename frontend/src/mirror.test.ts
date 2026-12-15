// "3D in its own window" (#643): the address and the messages between the editor and the 3D window, and the panel's page.
// The first five tests are ported from NeonPlan 3D 4.2.0 (MIT, Mastershort).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { mirrorId, mirrorUrl, newMirrorId } from "./mirror-link.ts";
import { houseTool, isFromMirror, isToMirror, sameView, type MirrorView } from "./mirror.ts";
import type { Building } from "./model.ts";

const view = (over: Partial<MirrorView> = {}): MirrorView => ({
  home: "h1",
  floorId: "g",
  tool: "select",
  wallMode: "auto",
  theme: "neon",
  names: true,
  furnish: true,
  furniture: null,
  set: [],
  device: null,
  packs: 1,
  ...over,
});
const house = { version: 1, settings: {}, floors: [] } as unknown as Building;

test("the pairing id comes only from a clean ?mirror= value", () => {
  assert.equal(mirrorId("?mirror=ab12cd34"), "ab12cd34");
  assert.equal(mirrorId("?home=x"), null);
  assert.equal(mirrorId("?mirror=<script>"), null);
  assert.equal(mirrorId("?mirror=ab"), null);
  const id = newMirrorId();
  assert.equal(mirrorId(`?mirror=${id}`), id);
  assert.equal(mirrorUrl("/home-3d", id), `/home-3d?mirror=${id}`);
});

test("messages from the 3D window are checked field by field", () => {
  assert.ok(isFromMirror({ type: "hello" }));
  assert.ok(isFromMirror({ type: "select", kind: "furniture", id: null }));
  assert.ok(isFromMirror({ type: "move", kind: "device", id: "light.a", x: 1, z: 2 }));
  assert.ok(isFromMirror({ type: "room", floorId: "g", roomId: null }));
  assert.ok(isFromMirror({ type: "walls", mode: "cut" }));
  assert.ok(!isFromMirror({ type: "walls", mode: "glass" }));
  assert.ok(!isFromMirror({ type: "move", kind: "device", id: "light.a", x: Number.NaN, z: 2 }));
  assert.ok(!isFromMirror({ type: "move", kind: "device", id: "light.a", x: 1, z: 2, free: "yes" }));
  assert.ok(!isFromMirror({ type: "select", kind: "room", id: "x" }));
  assert.ok(!isFromMirror({ type: "delete" }));
  assert.ok(!isFromMirror(null));
});

test("messages from the editor carry a complete view and, when it changed, the plan", () => {
  assert.ok(isToMirror({ type: "state", view: view() }));
  assert.ok(isToMirror({ type: "state", view: view({ set: ["a", "b"] }), building: house }));
  assert.ok(isToMirror({ type: "bye" }));
  assert.ok(!isToMirror({ type: "state", view: { ...view(), wallMode: "x" } }));
  assert.ok(!isToMirror({ type: "state", view: { ...view(), set: [1] } }));
  assert.ok(!isToMirror({ type: "state", view: view(), building: { floors: "no" } }));
});

test("the same view is not sent twice", () => {
  assert.ok(sameView(view({ set: ["a"] }), view({ set: ["a"] })));
  assert.ok(!sameView(view(), view({ furniture: "sofa" })));
  assert.ok(!sameView(view({ set: ["a"] }), view({ set: ["a", "b"] })));
  assert.ok(!sameView(null, view()));
});

test("roof and energy show the whole house", () => {
  assert.ok(houseTool("roof"));
  assert.ok(houseTool("energy"));
  assert.ok(!houseTool("furniture"));
});

// ------------------------------------------------------------------ the panel with ?mirror=

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener() {}, removeEventListener() {} });

/** The static text of a lit template (the tags it draws). */
const tags = (v: unknown): string => (v as { strings?: readonly string[] } | null)?.strings?.join("") ?? "";

test("the window's panel draws only the 3D page: no plan of its own, no tablet mode, no remembered home", async () => {
  g.location = { search: "?mirror=ab12cd34&tablet", hash: "#editor", pathname: "/home-3d" };
  const { Floorplan3dPanel } = await import("./panel.ts");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const p = new (Floorplan3dPanel as any)();
  const asked: string[] = [];
  const hass = (n: number) => ({ language: "en", user: { id: "u", is_admin: true, name: "x" }, states: { n }, themes: { darkMode: true }, callWS: async (m: { type: string }) => asked.push(m.type) });
  p.hass = hass(1);
  p.data.connected = true;
  p.willUpdate(new Map([["hass", undefined]]));
  assert.deepEqual(asked, [], "the active home's plan is not loaded: it could be another home than the one edited");
  assert.equal(p._tablet, false);
  assert.match(tags(p.render()), /^<fp3d-mirror-page /);
  // every new state goes on to the view, also one the panel itself never reads
  const old = p.rawHass;
  p.hass = hass(2);
  assert.equal(p.shouldUpdate(new Map([["hass", old]])), true);
  g.location = { search: "", hash: "", pathname: "/home-3d" };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const normal = new (Floorplan3dPanel as any)();
  normal.hass = hass(1);
  assert.doesNotMatch(tags(normal.render()), /fp3d-mirror-page/);
});

test("the window's page is a chunk of its own and never pulls in the editor", () => {
  const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  const page = src("./components/mirror-page.ts");
  assert.doesNotMatch(page, /load-editor|\.\/editor/);
  // the panel names only the address; the messages come with the page
  assert.doesNotMatch(src("./panel.ts"), /"\.\/mirror\.ts"/);
  // the panel draws the page before its chunk is there: the pairing's id is known from the first update, not when the
  // element is upgraded (connectedCallback), so the hello waits for it
  assert.match(page, /firstUpdated\(\): void \{\s*this\.join\(\);/);
  assert.match(page, /if \(this\.hasUpdated\) this\.join\(\);/);
  // the notes are in a live region that is always there, so a screen reader hears a new one
  assert.match(page, /class="fp3d-mirror-note" role="status" aria-live="polite">\$\{note \?/);
});
