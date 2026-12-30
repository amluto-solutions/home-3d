// The picture to trace (#711): dropped or pasted, checked with a second stretch, four corners tapped. The roof made of
// sections from a flat one stays flat (#712).

import assert from "node:assert/strict";
import { test } from "node:test";
import { makeEditor, square } from "./editor-harness.ts";

const picture = { name: "plan.png", type: "image/png" };
const background = { image_id: "img", x: 0, z: 0, width: 10, opacity: 0.5 };

async function withPicture(aspect = 0.9) {
  const ed = await makeEditor([square("r", 0, 0, 4, 4)]);
  ed._doc.floors[0].background = { ...background };
  ed._images = { img: { url: "data:", aspect } };
  return ed;
}
const measure = (ed: Awaited<ReturnType<typeof withPicture>>, from: number[], to: number[], real: number) => {
  ed._bgRuler = [from, to];
  ed.applyBgRuler(real);
};

test("a dropped picture is one to trace, any other file a plan to import", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 4)]);
  const taken: unknown[] = [];
  ed.offerBackground = async (f: unknown) => void taken.push(f);
  const drop = (file: unknown) => ed.onPlanDrop({ dataTransfer: { files: [file], getData: () => "" }, preventDefault() {} });
  drop(picture);
  assert.deepEqual(taken, [picture]);
  assert.equal(ed._import ?? null, null);
  drop({ name: "plan.dxf", type: "" });
  assert.equal(taken.length, 1);
  assert.equal(ed._import.file.name, "plan.dxf");
});

test("a pasted picture is taken, but not while typing, in a dialog or as a viewer", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 4)]);
  ed.getClientRects = () => [{}];
  let taken = 0;
  ed.offerBackground = async () => void taken++;
  const paste = (tagName: string, files: unknown[] = [picture]) => {
    let stopped = false;
    ed.onPastePicture({ composedPath: () => [{ tagName }], clipboardData: { files }, preventDefault: () => (stopped = true) });
    return stopped;
  };
  assert.equal(paste("BODY"), true);
  assert.equal(paste("INPUT"), false);
  assert.equal(paste("BODY", [{ name: "a.txt", type: "text/plain" }]), false);
  ed._import = { file: null };
  assert.equal(paste("BODY"), false);
  ed._import = null;
  Object.defineProperty(ed, "isEditor", { value: false });
  assert.equal(paste("BODY"), false);
  assert.equal(taken, 1);
});

test("the first stretch scales the picture, a second one across it finds it stretched", async () => {
  const ed = await withPicture();
  measure(ed, [0, 0], [5, 0], 10);
  const bg = ed._doc.floors[0].background;
  assert.equal(bg.width, 20);
  assert.ok(ed._bgFirst);
  // running the same way tells nothing, and the first stretch is kept
  measure(ed, [0, 1], [4, 1], 4);
  assert.equal(ed._bgCheck.kind, "same");
  assert.ok(ed._bgFirst);
  // 9 m down the picture are 10 m in the house: squeezed by a tenth
  measure(ed, [0, 0], [0, 9], 10);
  assert.equal(ed._bgCheck.kind, "off");
  assert.ok(Math.abs(ed._bgCheck.b / ed._bgCheck.a - 10 / 9) < 1e-3);
  assert.equal(ed._doc.floors[0].background.width, 20, "the check alone changes nothing");
});

test("a picture that is not stretched is told so, and another picture knows nothing of it", async () => {
  const ed = await withPicture();
  measure(ed, [0, 0], [5, 0], 5);
  measure(ed, [0, 0], [0, 5], 5);
  assert.equal(ed._bgCheck.kind, "ok");
  assert.notEqual(typeof ed.renderBgCheck(ed._doc.floors[0].background), "symbol");
  assert.equal(typeof ed.renderBgCheck({ ...background, image_id: "other" }), "symbol");
});

test("a flat roof turned into sections stays flat, a gable one does not become flat", async () => {
  for (const [type, shape] of [["flat", "flat"], ["gable", "gable"]]) {
    const ed = await makeEditor([square("r", 0, 0, 4, 4)]);
    ed._doc.settings.roof = { ...ed._doc.settings.roof, type, sections: [] };
    await ed.useRoofSections();
    const roof = ed._doc.settings.roof;
    assert.equal(roof.type, "custom");
    assert.ok(roof.sections.length);
    assert.ok(roof.sections.every((s: { shape: string }) => s.shape === shape));
  }
});

test("a lower part without a roof keeps none when the one roof becomes sections, until all are proposed anew (#948)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 4), square("garage", 4, 0, 8, 4)]);
  const ground = ed._doc.floors[0];
  ed._doc.floors.push({ ...ground, id: "up", elevation: 2.5, rooms: [square("u", 0, 0, 4, 4)], openings: [], furniture: [], placements: [] });
  ed._doc.settings.roof = { ...ed._doc.settings.roof, type: "gable", sections: [] };
  await ed.useRoofSections();
  assert.equal(ed._doc.settings.roof.sections.length, 1);
  ed.ask = async () => true;
  await ed.useRoofSections(true);
  assert.equal(ed._doc.settings.roof.sections.length, 2);
});

test("the start cards of an empty home give way while points of the picture are tapped", async () => {
  const ed = await withPicture();
  ed._doc.floors[0].rooms = [];
  assert.equal(ed.bgTapping(), false);
  for (const tool of ["_bgQuad", "_bgRuler", "_bgLevel", "_bgMap"]) {
    ed[tool] = [];
    assert.equal(ed.bgTapping(), true, tool);
    ed[tool] = null;
  }
  ed._bgQuad = [[0, 0]];
  assert.match(ed.hintText(), /corner 2 of 4/);
});
