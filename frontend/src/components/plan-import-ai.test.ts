// A plan from an AI in the import dialog (#694, #695, #697) and the plan an AI agent leaves in the editor (#696): pasting,
// the findings and their marks, the check for the AI, the links to tick, the quiet line, the live review and clearing.
import assert from "node:assert/strict";
import { test } from "node:test";
import { englishTable } from "../i18n.ts";
import { makeEditor, square } from "./editor-harness.ts";

const en = englishTable() as Record<string, string>;
const t = (k: string, vars: Record<string, string | number> = {}) => Object.entries(vars).reduce((s, [n, v]) => s.replaceAll(`{${n}}`, String(v)), en[k] ?? `?${k}?`);
const sq = (x0: number, z0: number, x1: number, z1: number) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

const plan = {
  format: "home3d-import",
  facade_color: "#e8e2d6",
  roof: { type: "gable" },
  floors: [
    { name: "Upstairs", elevation: 2.8, rooms: [{ name: "Bedroom", points: sq(1, 1, 5, 5) }], doors: [{ at: [3, 3] }] },
    {
      name: "Ground floor",
      elevation: 0,
      rooms: [{ name: "Kitchen", points: sq(1, 1, 5, 5), area: "kitchen" }, { name: "Hall", points: sq(4, 1, 7, 5) }],
      doors: [{ at: [6, 5], lock: "lock.front" }, { at: [5, 3], contact: "light.hob" }],
      windows: [{ at: [2, 1] }],
      furniture: [{ find: "<i>odd</i> thing", at: [2, 2], entity: "switch.none" }],
    },
  ],
  unsure: [{ text: "<script>alert(1)</script>", floor: "Ground floor", at: [6, 2] }],
};
const hass = { states: { "lock.front": { attributes: { friendly_name: "Front door" } }, "light.hob": { attributes: {} } }, areas: { kitchen: { area_id: "kitchen", name: "Kitchen" } }, language: "en", locale: { language: "en" } };

/** Renders a template to text; values stay apart from the markup, as Lit keeps them. */
function flat(v: unknown, values: string[] = []): string {
  if (v == null || typeof v === "boolean" || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map((x) => flat(x, values)).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i], values) : "")).join("");
  }
  if (typeof v === "object") return "";
  values.push(String(v));
  return String(v);
}

async function dialog() {
  const { PlanImport } = await import("./plan-import.ts");
  const el = new PlanImport() as unknown as Record<string, any>;
  const sent: CustomEvent[] = [];
  el.dispatchEvent = (e: CustomEvent) => (sent.push(e), true);
  Object.assign(el, { t, hass, library: () => [] });
  return { el, sent };
}

test("the way with an AI shows three steps and no agent part on an older server", async () => {
  (globalThis as any).location ??= { origin: "http://home.test" };
  const { el } = await dialog();
  assert.match(flat(el.renderPick()), /Drop the file here/);
  el._tab = "ai";
  const page = flat(el.renderPick());
  assert.equal(page.match(/<li>\s*<h4/g)?.length, 3);
  assert.match(page, /Home 3D does not get them/);
  assert.doesNotMatch(page, /AI agent|\?plan_/);
  el.agent = { enabled: false, devices: false, url_path: "/api/home_3d/mcp", draft: null };
  assert.match(flat(el.renderPick()), /switched off/);
  el.agent = { ...el.agent, enabled: true };
  assert.match(flat(el.renderPick()), /\/api\/home_3d\/mcp[\s\S]*cannot see your devices/);
});

test("a pasted answer is drawn with its findings by level, numbered and marked where they lie", async () => {
  const { el } = await dialog();
  await el.paste(`Here you are:\n\`\`\`json\n${JSON.stringify(plan)}\n\`\`\``);
  assert.equal(el._error, null);
  assert.deepEqual(el._findings.map((f: any) => f.code), ["rooms_overlap", "opening_off_wall", "room_no_door", "item_unknown", "entity_unknown", "room_no_window", "unsure"]);
  const page = flat(el.renderResult(el._result));
  assert.match(page, /To correct \(2\)[\s\S]*Kitchen and Hall overlap by 4 m²[\s\S]*Worth another look \(3\)[\s\S]*Hints \(2\)/);
  assert.doesNotMatch(page, /\?plan_/);
  // the floors are sorted, so the file's second floor is the first shown; a mark lies where the plan's corner went, two about one place side by side
  assert.equal(el._result.building.floors[0].name, "Ground floor");
  assert.deepEqual(el.marks(0).map((m: any) => [m.n, m.at]), [[1, [3.5, 2]], [4, [1, 1]], [5, [1.4, 1]], [7, [5, 1]]]);
  el.pick(1);
  assert.deepEqual([el._floor, el._mark], [1, 1]);
  el.pick(0);
  assert.equal(el._floor, 0);
});

test("the check for the AI holds every finding and the plan; a new answer starts at the paste box", async () => {
  const { el } = await dialog();
  await el.paste(JSON.stringify(plan));
  const s = el.checkText();
  assert.match(s, /1\. ERROR Ground floor: "Kitchen" and "Hall" overlap by 4 m2 around \[4\.5, 3\]/);
  assert.match(s, /7\. HINT/);
  const { planFromAnswer } = await import("../import/answer.ts");
  assert.deepEqual(planFromAnswer(s), plan);
  el.again();
  assert.deepEqual([el._tab, el._result, el.pasted], ["ai", null, ""]);
  await el.paste("no plan here");
  assert.equal(el._error.key, "plan_import_e_paste_none");
  assert.equal(el.pasted, "no plan here");
  await el.paste('{"format": "home3d-import", floors: []}');
  assert.match(t(el._error.key, el._error.vars), /near “.*floors/);
});

test("links start unticked; only ticked links are imported; what does not exist or fit cannot be ticked (#697, #698)", async () => {
  const { el } = await dialog();
  const ed = await makeEditor([]);
  Object.assign(el, { building: ed._doc, floorId: "f" });
  await el.paste(JSON.stringify(plan));
  assert.deepEqual(el._links.map((l: any) => [l.field, l.state]), [["area", "ok"], ["lock", "ok"], ["contact", "kind"], ["entity", "unknown"]]);
  const page = flat(el.renderResult(el._result));
  assert.match(page, /Links to your devices \(0 of 4 chosen\)/);
  assert.match(page, /Tick all/);
  // pressing Import without opening the list links nothing
  const untouched = el.applied().building.floors[0];
  assert.deepEqual(untouched.rooms.map((r: any) => r.area_id), [null, null]);
  assert.deepEqual(untouched.openings.map((o: any) => o.lock ?? null), [null, null, null]);
  // "Tick all" ticks only what can be ticked, and then hides
  el._ticked = new Set([el._links[0].key, el._links[1].key, el._links[2].key, el._links[3].key]);
  assert.match(flat(el.renderResult(el._result)), /Links to your devices \(2 of 4 chosen\)/);
  assert.doesNotMatch(flat(el.renderResult(el._result)), /Tick all/);
  el._ticked = new Set([el._links[1].key]);
  const floor = el.applied().building.floors[0];
  assert.deepEqual(floor.rooms.map((r: any) => r.area_id), [null, null]);
  assert.deepEqual(floor.openings.map((o: any) => [o.lock ?? null, o.contact]), [["lock.front", null], [null, null], [null, null]]);
  assert.deepEqual(floor.furniture.map((m: any) => m.entity), [null]);
});

test("an empty home takes the roof and the colour outside; a home with rooms keeps its own", async () => {
  const { el } = await dialog();
  const empty = await makeEditor([]);
  const used = await makeEditor([square("r", 0, 0, 4, 4)]);
  await el.paste(JSON.stringify(plan));
  el.building = empty._doc;
  const a = el.applied().building.settings;
  assert.deepEqual([a.roof.type, a.facade_color], ["gable", "#e8e2d6"]);
  el.building = used._doc;
  assert.deepEqual(el.applied().building.settings, used._doc.settings);
});

test("text of a draft is never markup", async () => {
  const { el } = await dialog();
  await el.paste(JSON.stringify(plan));
  const walk = (v: any): void => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === "object" && "strings" in v) {
      assert.ok(!v.strings.join("").includes("<script>") && !v.strings.join("").includes("<i>odd"));
      v.values.forEach(walk);
    }
  };
  walk(el.renderResult(el._result));
  const values: string[] = [];
  flat(el.renderResult(el._result), values);
  assert.ok(values.some((s) => s.includes("<script>alert(1)</script>")));
});

/** An editor whose server holds an agent's draft; `state.draft` changes are told with `tellAll()`. */
async function agentEditor(draft: object | null) {
  const ed = await makeEditor([square("r", 0, 0, 4, 4)]);
  const { AgentLine } = await import("./editor/agent-line.ts");
  const line = new AgentLine() as unknown as Record<string, any>;
  const state = { enabled: true, devices: false, url_path: "/api/home_3d/mcp", draft } as Record<string, any>;
  const calls: Record<string, any>[] = [];
  const listeners = new Set<() => void>();
  ed.hass = {
    ...ed.hass,
    callWS: async (m: Record<string, any>) => {
      calls.push(m);
      if (m.type === "home_3d/agent/get") return structuredClone(state);
      if (m.type === "home_3d/agent/clear") {
        if (m.revision !== state.draft?.revision) throw new Error("conflict");
        state.draft = null;
        return {};
      }
      throw new Error(`unexpected ${m.type}`);
    },
    connection: {
      subscribeMessage: async (cb: () => void, m: Record<string, any>) => {
        calls.push(m);
        listeners.add(cb);
        return async () => void listeners.delete(cb);
      },
    },
  };
  ed.fit = () => undefined;
  ed.dispatchEvent = () => true;
  ed.agents = true;
  ed.home = "h1";
  // the line as the editor draws it, with its events handed on
  line.dispatchEvent = (e: CustomEvent) => (e.type === "agent-state" ? (ed._agent = e.detail) : ed.reviewAgent(), true);
  Object.defineProperty(ed, "renderRoot", { value: { querySelector: (q: string) => (q === "fp3d-agent-line" ? line : null), querySelectorAll: () => [] }, configurable: true });
  Object.assign(line, { hass: ed.hass, home: "h1", t, ask: async () => true });
  const settle = () => new Promise((r) => setTimeout(r, 0));
  line.willUpdate();
  await settle();
  return { ed, line, state, calls, listeners, settle, tellAll: async () => (listeners.forEach((l) => l()), settle()) };
}
const draft = (revision: number, submitted = true) => ({ plan, revision, submitted, updated: "2026-12-16T10:00:00Z", user_name: "Ann" });

test("an older server is never asked about agents, and nothing shows (#696)", async () => {
  const { ed, line, listeners } = await agentEditor(draft(1));
  assert.match(String(ed.renderAgentLine().strings), /fp3d-agent-line/);
  ed.agents = false;
  assert.equal(ed.renderAgentLine(), (await import("lit")).nothing);
  // the line taken away ends its watch
  assert.equal(listeners.size, 1);
  line.watching.end();
  assert.equal(listeners.size, 0);
});

test("a waiting plan is one quiet line; Review opens it and follows the agent (#696)", async () => {
  const { ed, line, state, calls, settle, tellAll } = await agentEditor(null);
  assert.ok(calls.every((c) => c.home_id === "h1"));
  assert.equal(flat(line.render()), "");
  state.draft = draft(3, false);
  await tellAll();
  assert.match(flat(line.render()), /is working on a plan[\s\S]*Review[\s\S]*Dismiss/);
  state.draft = draft(4);
  await tellAll();
  assert.match(flat(line.render()), /prepared a plan/);
  ed.reviewAgent();
  assert.equal(ed._import.agent, true);
  line.quiet = true;
  assert.equal(flat(line.render()), "");
  // the dialog reads the draft it is handed, and a newer one keeps the choices made
  const { el } = await dialog();
  Object.assign(el, { building: ed._doc, floorId: "f", review: ed._agent.draft });
  el.willUpdate();
  await settle();
  assert.equal(el._result.building.floors.length, 2);
  assert.equal(el._mode, "home");
  Object.assign(el, { _mode: "floor", _floor: 1, _ticked: new Set(["x"]), review: { ...draft(5), plan: { ...plan, floors: [...plan.floors].reverse() } } });
  el.willUpdate();
  await settle();
  assert.deepEqual([el._mode, el._floor, [...el._ticked], el.applied().agent], ["floor", 1, ["x"], 5]);
  assert.match(flat(el.renderResult(el._result)), /The AI agent is done/);
});

test("after the import the draft is cleared, and Undo takes the import back; Dismiss asks first (#696)", async () => {
  const { ed, line, state, calls, settle, tellAll } = await agentEditor(draft(4));
  const before = ed._doc;
  ed.reviewAgent();
  await ed.importApplied({ mode: "floor", building: { ...ed._doc, floors: [...ed._doc.floors] }, floorId: "f", rooms: 1, floors: 1, agent: 4 });
  await settle();
  assert.equal(state.draft, null);
  assert.equal(ed._agent.draft, null);
  assert.deepEqual(calls.at(-1), { type: "home_3d/agent/clear", revision: 4, home_id: "h1" });
  ed.undo();
  assert.deepEqual(ed._doc, before);
  state.draft = draft(6);
  await tellAll();
  line.ask = async () => false;
  await line.dismiss();
  assert.ok(state.draft);
  line.ask = async () => true;
  // the agent changed it meanwhile: the newer plan stays and shows again
  state.draft = draft(7);
  await line.dismiss();
  await settle();
  assert.equal(ed._agent.draft.revision, 7);
  await line.dismiss();
  assert.equal(state.draft, null);
});
