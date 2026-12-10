// "Import a plan …" in the editor (#615): the dialog reads a file, finds its program, previews and checks it, and the
// editor stores the result as one undo step (new floors, an addition to this floor) or creates a new home. The
// entries: the floor menu, the empty home's checklist, Settings › Backup and a file dropped on the plan.

import assert from "node:assert/strict";
import { test } from "node:test";
import { makeEditor, square } from "./editor-harness.ts";
import { makeZip } from "../import/test-util.ts";

const enc = (v: unknown) => new TextEncoder().encode(typeof v === "string" ? v : JSON.stringify(v));

const simple = {
  format: "home3d-import",
  units: "m",
  floors: [
    {
      name: "Ground floor",
      rooms: [
        { name: "Living room", points: [[0, 0], [6, 0], [6, 4.5], [0, 4.5]] },
        { name: "Kitchen", points: [[6, 0], [10, 0], [10, 4.5], [6, 4.5]] },
      ],
      doors: [{ at: [6, 2.25], width: 0.9 }],
      windows: [{ at: [3, 0], width: 1.5, sill: 0.9 }],
    },
  ],
};

const sh3dXml = `<?xml version="1.0"?><home version="7200" wallHeight="250">
<level id="l0" name="Ground" elevation="0" floorThickness="12" height="250"/>
<wall id="w1" level="l0" xStart="0" yStart="0" xEnd="500" yEnd="0" thickness="10" height="250"/>
<wall id="w2" level="l0" xStart="500" yStart="0" xEnd="500" yEnd="400" thickness="10" height="250"/>
<wall id="w3" level="l0" xStart="500" yStart="400" xEnd="0" yEnd="400" thickness="10" height="250"/>
<wall id="w4" level="l0" xStart="0" yStart="400" xEnd="0" yEnd="0" thickness="10" height="250"/>
<room id="r1" level="l0" name="Study"><point x="5" y="5"/><point x="495" y="5"/><point x="495" y="395"/><point x="5" y="395"/></room>
</home>`;

/** The dialog's error text key (read through a function: an earlier assert narrows the field to null). */
const errorKeyOf = (el: Record<string, any>): string | null => el._error?.key ?? null;

async function dialog() {
  const { PlanImport } = await import("./plan-import.ts");
  const el = new PlanImport() as unknown as Record<string, any>;
  const sent: CustomEvent[] = [];
  el.dispatchEvent = (e: CustomEvent) => (sent.push(e), true);
  return { el, sent };
}

test("the dialog finds the program of a file and previews its floors and rooms (#615)", async () => {
  const { el } = await dialog();
  await el.load("plan.json", enc(simple));
  assert.equal(el._read.kind, "simple");
  assert.equal(el._result.building.floors[0].rooms.length, 2);
  assert.equal(el._error, null);
  await el.load("Study.sh3d", makeZip({ "Home.xml": sh3dXml }));
  assert.equal(el._read.kind, "sh3d");
  assert.equal(el._result.building.floors[0].rooms[0].name, "Study");
  const obj = "v 0 0 0\nv 4 0 0\nv 4 0 3\nv 0 0 3\nf 1 2 3\nf 1 3 4\n";
  await el.load("box.obj", enc(obj));
  // a lone floor plate holds no walls: said clearly, not a blank preview
  assert.equal(errorKeyOf(el), "plan_import_e_nothing_found");
  assert.equal(el._result, null);
});

test("unsupported and broken files say what is wrong (#615)", async () => {
  const { el } = await dialog();
  await el.load("notes.txt", enc("hello"));
  assert.equal(el._error.key, "plan_import_e_unknown_format");
  assert.equal(el._result, null);
  await el.load("plan.json", enc("{ broken"));
  assert.equal(el._error.key, "plan_import_e_not_json");
  await el.load("plan.json", enc({ some: "json" }));
  assert.equal(el._error.key, "plan_import_e_unknown_format");
  await el.load("drawing.dxf", enc("0\nSECTION\n2\nHEADER\n0\nENDSEC\n0\nEOF\n"));
  assert.equal(el._error.key, "plan_import_e_dxf_broken");
  await el.load("old.sh3d", makeZip({ Home: "binary" }));
  assert.equal(el._error.key, "plan_import_e_sh3d_old");
  await el.load("empty.json", new Uint8Array());
  assert.equal(el._error.key, "plan_import_e_empty");
  await el.take({ name: "huge.glb", size: 80 * 1024 * 1024, arrayBuffer: async () => new ArrayBuffer(0) });
  assert.equal(el._error.key, "plan_import_e_too_large");
  // the texts exist in English
  const { lateEnglish } = await import("../i18n-late.ts");
  for (const code of ["unknown_format", "not_json", "dxf_broken", "sh3d_old", "sh3d_broken", "nothing_found", "gltf_external", "zip_broken", "zip_method", "not_plan", "plan_too_new", "too_large", "empty", "other"]) {
    assert.ok(`plan_import_e_${code}` in lateEnglish, code);
  }
});

test("a plan read in millimetres is flagged, and the suggested scale fixes it (#615)", async () => {
  const { el } = await dialog();
  await el.load("plan.json", enc({ ...simple, units: "m", floors: simple.floors.map((f) => ({ ...f, rooms: f.rooms.map((r) => ({ ...r, points: r.points.map(([x, z]) => [x * 1000, z * 1000]) })), doors: [], windows: [] })) }));
  const { planExtent, sizeCheck, suggestScale } = await import("../import/apply.ts");
  const ext = planExtent(el._result.building);
  assert.equal(sizeCheck(ext), "too_big");
  assert.equal(suggestScale(ext), 0.001);
  el.setScale(0.001);
  assert.equal(sizeCheck(planExtent(el._result.building)), "ok");
});

test("the dialog hands the editor the plan for each way in (#615)", async () => {
  const { el, sent } = await dialog();
  const ed = await makeEditor([square("r", 0, 0, 4, 4)]);
  el.building = ed._doc;
  el.floorId = "f";
  await el.load("Our_flat.json", enc(simple));
  el._mode = "floor";
  assert.equal(el.applied().building.floors.length, 2);
  el._mode = "here";
  const here = el.applied();
  assert.equal(here.building.floors.length, 1);
  assert.equal(here.building.floors[0].rooms.length, 3);
  assert.equal(here.shifted, true);
  el._mode = "home";
  const h = el.applied();
  assert.equal(h.name, "Our flat");
  assert.equal(h.building.floors[0].rooms.length, 2);
  el.apply();
  assert.equal(sent.at(-1)?.type, "plan-import-apply");
});

test("the editor stores new floors as one undo step (#615)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 4)]);
  ed.fit = () => undefined;
  ed.dispatchEvent = () => true;
  const before = ed._doc;
  ed.openImport();
  assert.deepEqual(ed._import, { file: null });
  const { addFloors } = await import("../import/apply.ts");
  const { buildPlan } = await import("../import/builder.ts");
  const { readSimple } = await import("../import/simple.ts");
  const plan = buildPlan(readSimple(simple)).building;
  const { building, floorId } = addFloors(ed._doc, plan.floors);
  await ed.importApplied({ mode: "floor", building, floorId, rooms: 2, floors: 1 });
  assert.equal(ed._doc.floors.length, 2);
  assert.equal(ed._floorId, floorId);
  assert.equal(ed._import, null);
  assert.match(ed._notice, /2/);
  ed.undo();
  assert.deepEqual(ed._doc, before);
  assert.equal(ed._doc.floors.length, 1);
});

test("a new home is created, saved and opened; the home being edited stays as it is (#615)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 4)]);
  const sent: Record<string, any>[] = [];
  const events: CustomEvent[] = [];
  ed.hass = {
    ...ed.hass,
    callWS: async (msg: Record<string, any>) => {
      sent.push(msg);
      if (msg.type === "home_3d/homes/create") return { homes: [], active: "h1", home: { id: "h2", name: msg.name } };
      if (msg.type === "home_3d/building/save") return { revision: 1 };
      throw new Error(`unexpected ${msg.type}`);
    },
  };
  ed.dispatchEvent = (e: CustomEvent) => (events.push(e), true);
  const before = ed._doc;
  ed._import = { file: null };
  const { buildPlan } = await import("../import/builder.ts");
  const { readSimple } = await import("../import/simple.ts");
  await ed.importApplied({ mode: "home", building: buildPlan(readSimple(simple)).building, name: "Our flat", rooms: 2, floors: 1 });
  assert.deepEqual(sent.map((m) => m.type), ["home_3d/homes/create", "home_3d/building/save"]);
  assert.equal(sent[0].name, "Our flat");
  assert.equal(sent[0].area_import, false);
  assert.equal(sent[1].home_id, "h2");
  assert.equal(events.at(-1)?.type, "home-open");
  assert.equal(events.at(-1)?.detail.home, "h2");
  assert.equal(ed._doc, before);
  assert.equal(ed._import, null);
  // a failure is told, the dialog stays open
  ed._import = { file: null };
  ed.hass = { ...ed.hass, callWS: async () => Promise.reject(new Error("no space")) };
  const told: string[] = [];
  ed.tell = async (t: string) => void told.push(t);
  await ed.importApplied({ mode: "home", building: before, name: "x", rooms: 0, floors: 1 });
  assert.equal(told.length, 1);
  assert.deepEqual(ed._import, { file: null });
});

/** The text of a Lit template (its static parts and values, nested). */
function text(v: unknown): string {
  if (v == null || typeof v === "boolean" || typeof v === "symbol") return "";
  if (typeof v === "function") return "<fn>";
  if (Array.isArray(v)) return v.map(text).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const t = v as { strings: readonly string[]; values: unknown[] };
    return t.strings.map((s, i) => s + (i < t.values.length ? text(t.values[i]) : "")).join("");
  }
  return typeof v === "object" ? "" : String(v);
}

test("the entries: floor menu, empty home's checklist, Settings › Backup, a file dropped on the plan (#615)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 4)]);
  ed._toolMenu = "floor";
  assert.match(text(ed.renderFloorMenu()), /Import a plan/);
  assert.match(text(ed.renderBackup()), /Plans from other programs[\s\S]*Import a plan/);
  assert.equal(ed.renderImport(), (await import("lit")).nothing);
  ed.openImport();
  assert.match(text(ed.renderImport()), /<fp3d-plan-import/);
  ed.closeImport();
  // the empty home's checklist offers it beside the sample home
  const empty = await makeEditor([]);
  empty._tool = "select";
  assert.match(text(empty.renderStart()), /Import a plan/);
  // a file dropped on the plan opens the dialog with it
  const file = { name: "plan.dxf" };
  let prevented = false;
  ed.onPlanDrop({ dataTransfer: { files: [file], getData: () => "" }, preventDefault: () => (prevented = true) });
  assert.equal(prevented, true);
  assert.equal(ed._import.file, file);
  const { carriesFiles } = await import("./editor/plan-import-part.ts");
  assert.equal(carriesFiles({ types: ["Files"] } as unknown as DataTransfer), true);
  assert.equal(carriesFiles({ types: ["text/plain"] } as unknown as DataTransfer), false);
  // only editors import
  const viewer = await makeEditor([]);
  Object.defineProperty(viewer, "isEditor", { value: false });
  viewer.openImport();
  assert.equal(viewer._import ?? null, null);
});
