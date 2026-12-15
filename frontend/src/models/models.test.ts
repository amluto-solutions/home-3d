// Own 3D models (#633): the glTF reader, its refusals, the outlines, fitting a model to an item, and the item editor's
// model items and links.

import assert from "node:assert/strict";
import { test } from "node:test";
import { fixtureModel, type FixtureBox } from "./glb-fixture.ts";
import { ModelError, modelNames, namedBox, parseModel, MAX_TRIANGLES } from "./gltf.ts";
import { edgeLines } from "./edges.ts";
import { fitTexture } from "./pictures.ts";
import { boxThrough, fitMatrix, keepProportion, orientedSize, partBoxOf, sizeFromFile } from "../model-fit.ts";
import { addLink, changeLink, modelItem, modelLinks, nameOfFile, removeLink, setModel, setModelColours } from "../items/model-item.ts";

const CABINET: FixtureBox[] = [
  { name: "Body", box: [-0.4, 0, -0.25, 0.4, 0.9, 0.25], color: [0.6, 0.4, 0.2], material: "Oak" },
  { name: "Door", box: [-0.38, 0.02, 0.25, 0.38, 0.88, 0.27], color: [0.7, 0.5, 0.3], at: [-0.38, 0.45, 0.26], material: "Door paint" },
];

const code = (fn: () => unknown): string => {
  try {
    fn();
  } catch (err) {
    assert.ok(err instanceof ModelError, String(err));
    return err.code;
  }
  return "ok";
};

test("a GLB is read: its nodes, meshes, materials, triangles and its box", () => {
  const m = parseModel(fixtureModel(CABINET));
  assert.equal(m.triangles, 24);
  assert.deepEqual(modelNames(m), { nodes: ["Body", "Door"], meshes: ["Body", "Door"], materials: ["Oak", "Door paint"] });
  m.box.forEach((v, i) => assert.ok(Math.abs(v - [-0.4, 0, -0.25, 0.4, 0.9, 0.27][i]) < 1e-6, `box ${i}`));
  // a node's box is where it is drawn (its translation included)
  const door = namedBox(m, "Door")!;
  [-0.38, 0.02, 0.25, 0.38, 0.88, 0.27].forEach((v, i) => assert.ok(Math.abs(door[i] - v) < 1e-6, `door ${i}`));
  assert.equal(namedBox(m, "Oak")![4] > 0.89, true);
  assert.equal(namedBox(m, "nothing"), null);
});

test("a .gltf with everything in data: URIs is read like a GLB", () => {
  const m = parseModel(fixtureModel(CABINET, { gltf: true }));
  assert.equal(m.triangles, 24);
  assert.equal(m.nodes.length, 2);
});

test("files that name other files, are compressed, need unknown extensions or are no glTF are refused", () => {
  assert.equal(code(() => parseModel(new TextEncoder().encode("hello world, not a model").buffer as ArrayBuffer)), "not_gltf");
  assert.equal(code(() => parseModel(fixtureModel(CABINET, { edit: (d) => ((d.asset as Record<string, unknown>).version = "1.0") }))), "not_gltf");
  assert.equal(code(() => parseModel(fixtureModel(CABINET, { gltf: true, edit: (d) => ((d.buffers as Record<string, unknown>[])[0].uri = "cabinet.bin") }))), "external");
  assert.equal(code(() => parseModel(fixtureModel(CABINET, { gltf: true, edit: (d) => ((d.buffers as Record<string, unknown>[])[0].uri = "https://example.com/a.bin") }))), "external");
  assert.equal(code(() => parseModel(fixtureModel(CABINET, { edit: (d) => (d.images = [{ uri: "wood.png" }]) }))), "external");
  assert.equal(code(() => parseModel(fixtureModel(CABINET, { extra: { extensionsUsed: ["KHR_draco_mesh_compression"], extensionsRequired: ["KHR_draco_mesh_compression"] } }))), "compressed");
  // only used (not required): the file has its data uncompressed too, and that is read
  assert.equal(code(() => parseModel(fixtureModel(CABINET, { extra: { extensionsUsed: ["EXT_meshopt_compression"] } }))), "ok");
  assert.equal(code(() => parseModel(fixtureModel(CABINET, { extra: { extensionsUsed: ["EXT_meshopt_compression"], extensionsRequired: ["EXT_meshopt_compression"] } }))), "compressed");
  assert.equal(code(() => parseModel(fixtureModel(CABINET, { extra: { extensionsUsed: ["EXT_made_up"], extensionsRequired: ["EXT_made_up"] } }))), "unsupported");
  assert.equal(code(() => parseModel(fixtureModel(CABINET, { edit: (d) => (d.meshes = []) }))), "not_gltf");
});

test("an accessor reaching past its buffer, a node loop and too many triangles are refused, never read", () => {
  assert.notEqual(code(() => parseModel(fixtureModel(CABINET, { edit: (d) => ((d.accessors as Record<string, unknown>[])[0].count = 1_000_000) }))), "ok");
  const loop = code(() =>
    parseModel(
      fixtureModel(CABINET, {
        edit: (d) => {
          const n = d.nodes as Record<string, unknown>[];
          n[0].children = [1];
          n[1].children = [0];
        },
      }),
    ),
  );
  assert.notEqual(loop, "ok");
  // a claimed index count over the cap
  const many = code(() => parseModel(fixtureModel(CABINET, { edit: (d) => ((d.accessors as Record<string, unknown>[])[3].count = (MAX_TRIANGLES + 1) * 3) })));
  assert.notEqual(many, "ok");
});

test("outlines follow a box's edges and leave out the folds inside its flat faces", () => {
  const m = parseModel(fixtureModel([CABINET[0]]));
  const p = m.meshes[0].primitives[0];
  const seg = edgeLines(p.position, p.index, 35);
  // a box has 12 edges; its faces' diagonals are flat and left out
  assert.equal(seg.length, 12 * 6);
  // with a threshold over 90° only the open edges would show: a closed box has none
  assert.equal(edgeLines(p.position, p.index, 95).length, 0);
});

test("KHR_texture_transform (required by some exports) is read: offset, rotation and scale baked into the uvs", () => {
  const m = parseModel(
    fixtureModel([CABINET[0]], {
      extra: { extensionsUsed: ["KHR_texture_transform"], extensionsRequired: ["KHR_texture_transform"] },
      edit: (d) => {
        ((d.materials as Record<string, Record<string, unknown>>[])[0].pbrMetallicRoughness as Record<string, unknown>).baseColorTexture = { index: 0, extensions: { KHR_texture_transform: { offset: [0.5, 0.25], scale: [2, 3], rotation: Math.PI / 2 } } };
        d.textures = [{ source: 0 }];
        d.images = [{ uri: "data:image/png;base64,iVBORw0KGgo=" }];
      },
    }),
  );
  const uv = m.meshes[0].primitives[0].uv!;
  // the first corner's uv (0, 1): scaled (0, 3), turned a quarter (3, 0), moved (3.5, 0.25)
  assert.ok(Math.abs(uv[0] - 3.5) < 1e-6 && Math.abs(uv[1] - 0.25) < 1e-6, `${uv[0]}, ${uv[1]}`);
});

test("pictures over 2048 px are made smaller, keeping their shape", () => {
  assert.deepEqual(fitTexture(1024, 512, 2048), [1024, 512]);
  assert.deepEqual(fitTexture(4096, 2048, 2048), [2048, 1024]);
  assert.deepEqual(fitTexture(1000, 8000, 2048), [256, 2048]);
});

test("a model is fitted to its item: stood up, turned, scaled to the size and stood on the floor", () => {
  const box = [-0.4, 0, -0.25, 0.4, 0.9, 0.27] as const;
  assert.deepEqual(orientedSize({}, box).map((v) => +v.toFixed(3)), [0.8, 0.52, 0.9]);
  // Z up: the file's z is the height
  assert.deepEqual(orientedSize({ up: "z" }, [0, 0, 0, 1, 2, 3]).map((v) => +v.toFixed(3)), [1, 2, 3]);
  // turned 90°: width and depth swap
  assert.deepEqual(orientedSize({ turn: 90 }, box).map((v) => +v.toFixed(3)), [0.52, 0.8, 0.9]);
  // units: centimetres to metres
  assert.deepEqual(sizeFromFile({ units: "cm" }, [0, 0, 0, 80, 90, 50]), [0.8, 0.5, 0.9]);
  // stretched to 1.6 x 1.04 x 0.45: its box fills the item, centred, on the floor
  const fitted = boxThrough(box, fitMatrix({}, box, [1.6, 1.04, 0.45]));
  [-0.8, 0, -0.52, 0.8, 0.45, 0.52].forEach((v, i) => assert.ok(Math.abs(fitted[i] - v) < 1e-9, `fitted ${i}: ${fitted[i]}`));
  const turned = boxThrough(box, fitMatrix({ turn: 90 }, box, [0.52, 0.8, 0.9]));
  [-0.26, 0, -0.4, 0.26, 0.9, 0.4].forEach((v, i) => assert.ok(Math.abs(turned[i] - v) < 1e-9, `turned ${i}`));
  // keep proportions
  assert.deepEqual(keepProportion([0.8, 0.5, 0.9], 0, 1.6), [1.6, 1, 1.8]);
  // a file larger than 10 m (Khronos' Lantern sample is 25.7 m tall) comes in at 10 m, in proportion, not squashed
  assert.deepEqual(sizeFromFile({}, [0, 0, 0, 15.49, 25.66, 4.63]), [6.037, 1.804, 10]);
  assert.deepEqual(keepProportion([1, 1, 5], 2, 20), [2, 2, 10]);
  // a node's part box: the door is the front 2 cm across almost all the width
  const door = partBoxOf({}, box, [-0.38, 0.02, 0.25, 0.38, 0.88, 0.27], [0.8, 0.52, 0.9]);
  assert.deepEqual(door, { x: 0, z: 0.481, w: 0.95, d: 0.038, y: 0.022, h: 0.956 });
});

test("an uploaded model becomes an item: named after its file, sized from it, one box standing in for it", () => {
  const facts = { box: [-0.4, 0, -0.25, 0.4, 0.9, 0.27] as const, boxes: { Door: [-0.38, 0.02, 0.25, 0.38, 0.88, 0.27] as const } };
  const item = modelItem("Oak_cabinet.glb", { file: "0123456789abcdef0123456789abcdef.glb", triangles: 24 }, facts, ["oak_cabinet"]);
  assert.equal(nameOfFile("C:\\models\\Oak_cabinet.glb"), "Oak cabinet");
  assert.equal(item.id, "oak_cabinet_2");
  assert.deepEqual(item.size, [0.8, 0.52, 0.9]);
  assert.equal(item.parts.length, 1);
  assert.equal(item.model?.file, "0123456789abcdef0123456789abcdef.glb");
  // a new import takes its file's colours (#652); the style's colours leave no field, as in items from before
  assert.equal(item.model?.colors, "file");
  const plain = setModelColours(item, false);
  assert.equal("colors" in plain.model!, false);
  assert.deepEqual(setModelColours(plain, true).model, item.model);
  // a door that opens: its own slot (a contact), a piece, its box from the node
  const linked = addLink(item, "Door", "open", facts);
  const [door] = modelLinks(linked);
  assert.equal(door.node, "Door");
  assert.deepEqual(door.bind, { slot: "door", kind: "open", hinge: "left", amount: 95, piece: 1 });
  assert.deepEqual(linked.slots, [{ id: "door", kind: "contact", name: { en: "Door" } }]);
  assert.ok(door.w > 0.9 && door.d < 0.1);
  // a second link on the same node gets a slot of its own
  const two = addLink(linked, "Door", "glow", facts);
  assert.deepEqual(
    modelLinks(two).map((p) => [p.bind!.slot, p.bind!.piece]),
    [
      ["door", 1],
      ["door_2", 2],
    ],
  );
  // a link moved to another node takes that node's name as its slot
  const moved = changeLink(addLink(item, "Body", "open", facts), 0, { node: "Door" }, facts);
  assert.equal(modelLinks(moved)[0].bind!.slot, "door");
  assert.deepEqual(moved.slots, [{ id: "door", kind: "contact", name: { en: "Door" } }]);
  // a link's kind changes: its bind starts again with the same slot
  const slid = changeLink(linked, 0, { kind: "slide" }, facts);
  assert.equal(modelLinks(slid)[0].bind!.kind, "slide");
  assert.equal(slid.slots![0].kind, "drawer");
  assert.deepEqual(removeLink(two, 1).slots?.length, 1);
  assert.equal(removeLink(linked, 0).slots, undefined);
  // turned 90°: width and depth swap; Z up: the size comes from the file again
  const turned = setModel(linked, { turn: 90 }, facts);
  assert.deepEqual(turned.size, [0.52, 0.8, 0.9]);
  assert.equal(turned.model?.turn, 90);
  assert.equal(setModel(turned, { turn: 0 }, facts).model?.turn, undefined);
});
