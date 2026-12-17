import assert from "node:assert/strict";
import { test } from "node:test";
import { BuildingController, compareVersions } from "./building-controller.ts";
import type { Building } from "./model.ts";
import { packItem, setPlanRecipes } from "./packs.ts";
import type { HomeAssistant } from "./types.ts";

test("versions compare numerically, so 1.10.1 is newer than 1.9.2", () => {
  assert.ok(compareVersions("1.10.1", "1.9.2") > 0);
  assert.ok(compareVersions("1.9.2", "1.10.0") < 0);
  assert.equal(compareVersions("1.10.0", "1.10.0"), 0);
  assert.ok(compareVersions("2.0.0", "1.99.99") > 0);
});

/** A controller on a fake host, loaded from a backend that answers `home_3d/building/get` with `extra`. */
async function loaded(isAdmin: boolean, extra: Record<string, unknown>): Promise<BuildingController> {
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  const c = new BuildingController(host);
  const hass = {
    user: { is_admin: isAdmin },
    callWS: async (msg: { type: string }) => {
      if (msg.type === "home_3d/building/get") return { building: { version: 1, settings: {}, floors: [] }, revision: 3, ...extra };
      if (msg.type === "home_3d/packs/list") return { packs: [] };
      throw new Error(`unexpected ${msg.type}`);
    },
    connection: { subscribeMessage: async () => async () => undefined },
  } as unknown as HomeAssistant;
  c.setHass(hass);
  c.hostConnected();
  await new Promise((r) => setTimeout(r, 0));
  c.hostDisconnected();
  return c;
}

test("the backend's editors list decides who edits, not the admin flag", async () => {
  assert.equal((await loaded(false, { can_edit: true })).canEdit, true);
  assert.equal((await loaded(true, { can_edit: false })).canEdit, false);
});

test("an older backend without the editors list lets admins edit, as before", async () => {
  assert.equal((await loaded(true, {})).canEdit, true);
  assert.equal((await loaded(false, {})).canEdit, false);
});

test("a stored plan the backend cannot read comes with its problem and read-only (#165)", async () => {
  const problem = { code: "plan_too_new", message: "the plan is of version 3" };
  const c = await loaded(true, { can_edit: false, problem });
  assert.deepEqual(c.planProblem, problem);
  assert.equal(c.canEdit, false);
  // an older backend says nothing about it; a version-1 plan from it keeps its version (the backend migrates it)
  const old = await loaded(true, {});
  assert.equal(old.planProblem, null);
  assert.equal(old.building?.version, 1);
});

test("nobody edits before the building is loaded", () => {
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  assert.equal(new BuildingController(host).canEdit, false);
});

// Plans keep a copy of each placed item's recipe (#2)

const chairCopy = (size: [number, number, number]) => ({
  pack: "demo.pack",
  item: "chair",
  release: 1,
  hash: `sha256:${size.join("x")}`,
  recipe: { id: "chair", name: { en: "Chair" }, size, parts: [{ shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "wood" }] },
});
const CHAIR = "pack:demo.pack:chair";
const chairAt = (id: string) => ({ id, type: CHAIR, x: 0, z: 0, rotation: 0, w: 0.5, d: 0.5, h: 0.9, variant: null, entity: null, power: null });
const plan = (furniture: unknown[], recipes?: Record<string, unknown>) => ({
  version: 1,
  settings: {},
  floors: [{ id: "f", name: "F", elevation: 0, height: 2.5, rooms: [], walls: [], openings: [], placements: [], furniture, outdoor: [] }],
  ...(recipes ? { recipes } : {}),
});

/** A controller on a backend whose plan and packs the test sets; saves answer with `saved` recipes. */
async function withPlan(building: unknown, packs: unknown[], saved: Record<string, unknown> = {}) {
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  const c = new BuildingController(host);
  const backend = { packs };
  const hass = {
    user: { is_admin: true },
    callWS: async (msg: { type: string }) => {
      if (msg.type === "home_3d/building/get") return { building: structuredClone(building), revision: 3, can_edit: true };
      if (msg.type === "home_3d/packs/list") return { packs: backend.packs };
      if (msg.type === "home_3d/building/save") return { revision: 4, recipes: saved };
      throw new Error(`unexpected ${msg.type}`);
    },
    connection: { subscribeMessage: async () => async () => undefined },
  } as unknown as HomeAssistant;
  c.setHass(hass);
  c.hostConnected();
  await new Promise((r) => setTimeout(r, 0));
  return { c, backend };
}

test("a loaded plan draws its items from its own recipe copies, also when their pack is gone", async () => {
  const { c } = await withPlan(plan([chairAt("a")], { [CHAIR]: chairCopy([0.5, 0.5, 0.9]) }), []);
  assert.deepEqual(packItem(CHAIR)?.size, [0.5, 0.5, 0.9]);
  c.hostDisconnected();
  setPlanRecipes(undefined);
});

test("an item placed in this session keeps the copy the backend stored, when its pack is removed afterwards", async () => {
  const pack = { id: "demo.pack", name: "Demo", publisher: "Demo", release: 1, items: [chairCopy([0.5, 0.5, 0.9]).recipe] };
  const { c, backend } = await withPlan(plan([]), [pack], { [CHAIR]: chairCopy([0.5, 0.5, 0.9]) });
  const placed = plan([chairAt("a")]) as unknown as Building;
  c.edit(placed);
  await c.flush();
  assert.deepEqual(Object.keys(c.building?.recipes ?? {}), [CHAIR]);
  backend.packs = [];
  await c.reloadPacks();
  assert.deepEqual(packItem(CHAIR)?.size, [0.5, 0.5, 0.9]);
  c.hostDisconnected();
  setPlanRecipes(undefined);
});

// The library is loaded only where it is used (#44): showing the plan needs none of it

test("showing the plan never loads the library; opening the editor loads it once", async () => {
  const asked: string[] = [];
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  const c = new BuildingController(host);
  const hass = {
    user: { is_admin: true },
    callWS: async (msg: { type: string }) => {
      asked.push(msg.type);
      if (msg.type === "home_3d/building/get") return { building: plan([chairAt("a")], { [CHAIR]: chairCopy([0.5, 0.5, 0.9]) }), revision: 3, can_edit: true };
      if (msg.type === "home_3d/packs/list") return { packs: [] };
      throw new Error(`unexpected ${msg.type}`);
    },
    connection: { subscribeMessage: async () => async () => undefined },
  } as unknown as HomeAssistant;
  c.setHass(hass);
  c.hostConnected();
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(asked, ["home_3d/building/get"]);
  assert.equal(c.packsLoaded, false);
  // the plan draws from its own copies
  assert.deepEqual(packItem(CHAIR)?.size, [0.5, 0.5, 0.9]);

  await Promise.all([c.loadLibrary(), c.loadLibrary()]);
  await c.loadLibrary();
  assert.deepEqual(asked.filter((t) => t === "home_3d/packs/list").length, 1);
  assert.equal(c.packsLoaded, true);
  // after an import the list comes again
  await c.reloadPacks();
  assert.deepEqual(asked.filter((t) => t === "home_3d/packs/list").length, 2);
  c.hostDisconnected();
  setPlanRecipes(undefined);
});

// An update made on the server while an editor has the plan open is not undone by its next save (#45)

test("a save sends the recipe hashes it started from and takes the server's newer copy", async () => {
  const older = chairCopy([0.5, 0.5, 0.9]);
  const newer = { ...chairCopy([1.2, 0.9, 0.8]), release: 2 };
  const sent: Record<string, unknown>[] = [];
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  const c = new BuildingController(host);
  const hass = {
    user: { is_admin: true },
    callWS: async (msg: Record<string, unknown> & { type: string }) => {
      if (msg.type === "home_3d/building/get") return { building: plan([chairAt("a")], { [CHAIR]: structuredClone(older) }), revision: 3, can_edit: true };
      // meanwhile the server updated the chair (packs/update_items): it keeps its copy and answers with it
      if (msg.type === "home_3d/building/save") {
        sent.push(structuredClone(msg));
        return { revision: 5, recipes: { [CHAIR]: newer } };
      }
      throw new Error(`unexpected ${msg.type}`);
    },
    connection: { subscribeMessage: async () => async () => undefined },
  } as unknown as HomeAssistant;
  c.setHass(hass);
  c.hostConnected();
  await new Promise((r) => setTimeout(r, 0));

  const moved = structuredClone(c.building!);
  moved.floors[0].furniture[0].x = 2;
  c.edit(moved);
  await c.flush();
  assert.deepEqual(sent[0].recipe_bases, { [CHAIR]: older.hash });
  assert.equal(c.building?.recipes?.[CHAIR]?.release, 2);
  assert.deepEqual(packItem(CHAIR)?.size, [1.2, 0.9, 0.8]);

  // the next save starts from the newer copy
  c.edit(structuredClone(c.building!));
  await c.flush();
  assert.deepEqual(sent[1].recipe_bases, { [CHAIR]: newer.hash });
  c.hostDisconnected();
  setPlanRecipes(undefined);
});

test("a page that becomes visible again reloads the plan, unless an edit is waiting (#450)", async () => {
  const gets: number[] = [];
  const saves: number[] = [];
  let revision = 3;
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  const c = new BuildingController(host);
  const hass = {
    user: { is_admin: true },
    callWS: async (msg: { type: string }) => {
      if (msg.type === "home_3d/building/get") {
        gets.push(revision);
        return { building: plan([chairAt("a")]), revision, can_edit: true };
      }
      if (msg.type === "home_3d/packs/list") return { packs: [] };
      if (msg.type === "home_3d/building/save") {
        saves.push(1);
        return { revision: ++revision, recipes: {} };
      }
      throw new Error(`unexpected ${msg.type}`);
    },
    connection: { subscribeMessage: async () => async () => undefined },
  } as unknown as HomeAssistant;
  const listeners = new Map<string, (e: Event) => void>();
  const doc = {
    visibilityState: "hidden",
    addEventListener: (type: string, fn: (e: Event) => void) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
  };
  const saved = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { value: doc, configurable: true, writable: true });
  try {
    c.setHass(hass);
    c.hostConnected();
    await new Promise((r) => setTimeout(r, 0));
    const loaded = gets.length;
    const fire = async (state: string) => {
      doc.visibilityState = state;
      listeners.get("visibilitychange")?.({ type: "visibilitychange" } as never);
      await new Promise((r) => setTimeout(r, 0));
    };
    // hidden: nothing is loaded
    await fire("hidden");
    assert.equal(gets.length, loaded);
    // visible with nothing pending: the plan is loaded again (the revision moved elsewhere meanwhile)
    revision = 7;
    await fire("visible");
    assert.equal(gets.length, loaded + 1);
    assert.equal(gets[gets.length - 1], 7);
    // visible while an edit waits for its pause: no load
    const edited = structuredClone(c.building!);
    edited.floors[0].furniture[0].x = 2;
    c.edit(edited);
    await fire("visible");
    assert.equal(gets.length, loaded + 1);
    await c.flush();
    assert.equal(saves.length, 1);
  } finally {
    c.hostDisconnected();
    if (saved) Object.defineProperty(globalThis, "document", saved);
    else delete (globalThis as { document?: unknown }).document;
  }
});

test("a failed pack reload keeps the loaded packs and asks again; an old backend without packs empties them (#1229)", async () => {
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  const c = new BuildingController(host);
  const pack = { id: "keep.pack", name: "Keep", publisher: "Demo", release: 1, items: [] };
  let mode: "ok" | "busy" | "old" = "ok";
  let asks = 0;
  const hass = {
    user: { is_admin: true },
    callWS: async (msg: { type: string }) => {
      if (msg.type !== "home_3d/packs/list") throw new Error(`unexpected ${msg.type}`);
      asks++;
      if (mode === "busy") throw { code: "timeout" };
      if (mode === "old") throw { code: "unknown_command" };
      return { packs: [pack] };
    },
    connection: { subscribeMessage: async () => async () => undefined },
  } as unknown as HomeAssistant;
  (c as unknown as { hass: HomeAssistant }).hass = hass;
  await c.reloadPacks();
  assert.equal(c.packs.length, 1);
  mode = "busy";
  await c.reloadPacks();
  assert.equal(c.packs.length, 1, "the library stays");
  assert.equal(asks, 2);
  mode = "ok";
  await new Promise((r) => setTimeout(r, 1700));
  assert.equal(asks, 3, "asked again by itself");
  mode = "old";
  await c.reloadPacks();
  assert.equal(c.packs.length, 0);
  c.hostDisconnected();
  setPlanRecipes(undefined);
});

// A wall tablet woken by its motion sensor (#581, ported from NeonPlan 3D 4.0.6 and 4.0.8, MIT, Mastershort)

/** A backend whose plan and revision the test changes; counts the loads. */
function tabletBackend() {
  const state = { name: "House", revision: 3, gets: 0 };
  const hass = {
    user: { is_admin: false },
    callWS: async (msg: { type: string }) => {
      if (msg.type !== "home_3d/building/get") throw new Error(`unexpected ${msg.type}`);
      state.gets++;
      const b = plan([]);
      b.floors[0].name = state.name;
      return { building: b, revision: state.revision, home_id: "main", can_edit: false };
    },
    connection: { subscribeMessage: async () => async () => undefined },
  } as unknown as HomeAssistant;
  const host = () => ({ addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) });
  return { state, hass, host };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

test("a page coming back to an unchanged plan keeps the plan it has: nothing is built again (#581)", async () => {
  const { state, hass, host } = tabletBackend();
  const listeners = new Map<string, (e: Event) => void>();
  const doc = {
    visibilityState: "visible",
    addEventListener: (type: string, fn: (e: Event) => void) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
  };
  const saved = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { value: doc, configurable: true, writable: true });
  const c = new BuildingController(host());
  try {
    c.setHass(hass);
    c.hostConnected();
    await tick();
    const first = c.building;
    assert.ok(first);
    const before = state.gets;
    listeners.get("visibilitychange")?.({ type: "visibilitychange" } as never);
    await tick();
    assert.equal(state.gets, before + 1, "it asks again");
    assert.equal(c.building, first, "the same plan object");
    // the card taken off the page and put back (a dashboard view switched): the same
    c.hostDisconnected();
    c.hostConnected();
    await tick();
    assert.equal(state.gets, before + 2);
    assert.equal(c.building, first, "put back: the same plan object");
    // saved elsewhere meanwhile: the new plan is taken
    state.name = "New";
    state.revision = 4;
    listeners.get("visibilitychange")?.({ type: "visibilitychange" } as never);
    await tick();
    assert.equal(c.building?.floors[0].name, "New");
  } finally {
    c.hostDisconnected();
    if (saved) Object.defineProperty(globalThis, "document", saved);
    else delete (globalThis as { document?: unknown }).document;
  }
});

test("a card put up anew on the same page shows the plan the page had at once, before asking again (#581)", async () => {
  const { state, hass, host } = tabletBackend();
  const a = new BuildingController(host());
  a.setHass(hass);
  a.hostConnected();
  await tick();
  assert.equal(a.building?.floors[0].name, "House");
  a.hostDisconnected();
  // the dashboard rebuilt after the screen woke: a new card, the same home
  const b = new BuildingController(host());
  b.setHass(hass);
  b.hostConnected();
  assert.equal(b.building?.floors[0].name, "House", "shown at once");
  assert.equal(b.homeId, "main");
  assert.notEqual(b.building, a.building, "its own copy");
  const shown = b.building;
  await tick();
  assert.equal(b.building, shown, "unchanged plan: the same object, nothing built again");
  b.building!.floors[0].name = "Changed here";
  b.hostDisconnected();
  // saved elsewhere while no card was there: the next card shows the kept plan first, then the new one
  state.name = "New";
  state.revision = 4;
  const c = new BuildingController(host());
  c.setHass(hass);
  c.hostConnected();
  assert.equal(c.building?.floors[0].name, "House", "a change made in place on another card is not kept");
  await tick();
  assert.equal(c.building?.floors[0].name, "New");
  c.hostDisconnected();
  // another Home Assistant connection keeps nothing of this one's
  const other = tabletBackend();
  const d = new BuildingController(other.host());
  d.setHass(other.hass);
  d.hostConnected();
  assert.equal(d.building, null);
  await tick();
  d.hostDisconnected();
  // a card of another home does not take the active home's plan
  const e = new BuildingController(host());
  e.home = "upstairs";
  e.setHass(hass);
  e.hostConnected();
  assert.equal(e.building, null);
  await tick();
  e.hostDisconnected();
});

test("a plan larger than one WebSocket message (4 MiB) is saved, not lost with the connection", async () => {
  const LIMIT = 4 * 1024 * 1024;
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  const c = new BuildingController(host);
  let largest = 0;
  const parts: string[] = [];
  const saved: Record<string, unknown>[] = [];
  const hass = {
    user: { is_admin: true },
    callWS: async (msg: { type: string }) => {
      const bytes = new TextEncoder().encode(JSON.stringify(msg)).length;
      largest = Math.max(largest, bytes);
      // Home Assistant closes the connection on a larger message; the frontend reports code 3
      if (bytes > LIMIT) throw { code: 3, message: "Connection lost" };
      if (msg.type === "home_3d/building/stage") {
        parts.push((msg as { part?: string }).part!);
        return { token: "t1" };
      }
      if (msg.type === "home_3d/building/save") saved.push(msg as Record<string, unknown>);
      if (msg.type === "home_3d/building/get") return { building: { version: 1, settings: {}, floors: [] }, revision: 3, can_edit: true };
      if (msg.type === "home_3d/packs/list") return { packs: [] };
      return { revision: 4 };
    },
    connection: { subscribeMessage: async () => async () => undefined },
  } as unknown as HomeAssistant;
  c.setHass(hass);
  c.hostConnected();
  await new Promise((r) => setTimeout(r, 0));
  const big = structuredClone(c.building!);
  // what copies of many placed own items and their shapes add up to
  big.settings = { ...big.settings, sample_filler: "x".repeat(LIMIT) } as never;
  c.edit(big);
  await c.flush();
  c.hostDisconnected();
  assert.ok(largest <= LIMIT, `the largest message had ${largest} bytes`);
  assert.equal(c.saveState, "saved");
  // the parts are the plan, and the save names them with the revision it started from, as a small one does
  assert.deepEqual(JSON.parse(parts.join("")), JSON.parse(JSON.stringify(big)));
  assert.equal(saved.length, 1);
  assert.equal(saved[0].staged, "t1");
  assert.equal(saved[0].building, undefined);
  assert.equal(saved[0].base_revision, 3);
});

test("a plan over the size limit fails once with its size and is not sent again when the connection is back (#674)", async () => {
  const { MAX_PLAN_BYTES } = await import("./ws-size.ts");
  const host = { addController() {}, removeController() {}, requestUpdate() {}, updateComplete: Promise.resolve(true) };
  const c = new BuildingController(host);
  const sent: string[] = [];
  const hass = {
    user: { is_admin: true },
    callWS: async (msg: { type: string }) => {
      sent.push(msg.type);
      if (msg.type === "home_3d/building/get") return { building: { version: 1, settings: {}, floors: [] }, revision: 3, can_edit: true };
      return { packs: [], revision: 4 };
    },
    connection: { subscribeMessage: async () => async () => undefined },
  } as unknown as HomeAssistant;
  c.setHass(hass);
  c.hostConnected();
  await new Promise((r) => setTimeout(r, 0));
  const big = structuredClone(c.building!);
  big.settings = { ...big.settings, sample_filler: "x".repeat(MAX_PLAN_BYTES) } as never;
  c.edit(big);
  await c.flush();
  assert.equal(c.saveState, "error");
  assert.match(c.saveError!, /at most/);
  await (c as unknown as { caughtUp(): Promise<void> }).caughtUp();
  c.hostDisconnected();
  assert.deepEqual(sent.filter((t) => /stage|save/.test(t)), []);
});
