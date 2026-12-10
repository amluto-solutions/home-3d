// Glass in the neon look (#612): the items' glass parts carry the glass material per vertex; in the neon look the item
// meshes leave them out and one transparent child mesh per item mesh draws them with the floor's one glass material.
// The realistic look's own glass is unchanged.

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshPhongMaterial, Scene, ShaderLib, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from "three";
import type { Furniture } from "../model.ts";
import { setPacks, type FurniturePack, type PackItem } from "../packs.ts";
import { materialId } from "../role-materials.ts";
import { makeFoldable } from "./fold.ts";
import { pushFurniture } from "./furniture.ts";
import { GeoBuffer, LineBuffer } from "./geo.ts";
import { GLASS_MATERIAL_ID, LIT_GLASS, MATERIAL_ATTRIBUTE, NEON_GLASS_ALPHA, NEON_GLASS_ORDER, NeonGlassLayers, glassGeometry, isPane, neonGlass, neonGlassMaterial } from "./neon-glass.ts";
import { Realism } from "./realism.ts";
import { themed } from "./theme.ts";

const PACKS = fileURLToPath(new URL("../../../custom_components/home_3d/bundled_packs", import.meta.url));

function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

/** A bundled pack as the loader sees it. */
function bundled(id: string): FurniturePack {
  const folder = join(PACKS, id);
  const meta = JSON.parse(readFileSync(join(folder, "pack.json"), "utf8"));
  const items = filesIn(folder)
    .filter((p) => p.endsWith(".json") && !p.endsWith("pack.json"))
    .map((p) => JSON.parse(readFileSync(p, "utf8")) as PackItem);
  return { ...meta, bundled: true, items } as unknown as FurniturePack;
}

/** The vertices of a placed pack item per shader material number. */
function materialsOf(pack: FurniturePack, itemId: string): Map<number, number> {
  const item = pack.items.find((i) => i.id === itemId)!;
  const [w, d, h] = item.size;
  const f = { id: "x", type: `pack:${pack.id}:${itemId}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null } as unknown as Furniture;
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, 0, true);
  const attr = buf.geometry().getAttribute("fp3dMat");
  const out = new Map<number, number>();
  if (attr) for (let i = 0; i < attr.count; i++) out.set(attr.getX(i), (out.get(attr.getX(i)) ?? 0) + 1);
  return out;
}

function compiled(material: MeshBasicMaterial | MeshPhongMaterial, lib: "basic" | "phong"): { vertexShader: string; fragmentShader: string } {
  const shader = { vertexShader: ShaderLib[lib].vertexShader, fragmentShader: ShaderLib[lib].fragmentShader, uniforms: {} } as unknown as WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as WebGLRenderer);
  return shader;
}

test("the glass material is the shader's number 3; lit glass and transparency limits are sane (#612)", () => {
  assert.equal(GLASS_MATERIAL_ID, materialId("glass"));
  assert.ok(NEON_GLASS_ALPHA.face > 0.2 && NEON_GLASS_ALPHA.face < 0.4 && NEON_GLASS_ALPHA.edge < 1);
  assert.equal(isPane(3, 0.02, 0.05, 0.1), true, "navy glass is a pane");
  assert.equal(isPane(3, 1, 0.8, 0.3), false, "lit glass glows in place");
  assert.equal(isPane(2, 0.02, 0.05, 0.1), false, "fabric is not glass");
  assert.ok(LIT_GLASS > 0.3 && LIT_GLASS < 1);
});

test("the issue's glass items carry glass vertices: chandelier, propagator, display cabinet and the wine fridge's pane (#612)", () => {
  const cases: [string, string][] = [
    ["amluto.living", "chandelier_crystal_6"],
    ["amluto.decor", "propagator_heated"],
    ["amluto.bedroom", "display_cabinet"],
    ["amluto.celebrations", "wine_fridge_tall"],
  ];
  try {
    for (const [packId, itemId] of cases) {
      const pack = bundled(packId);
      setPacks([pack]);
      const counts = materialsOf(pack, itemId);
      assert.ok((counts.get(GLASS_MATERIAL_ID) ?? 0) > 0, `${itemId} has glass`);
      assert.ok([...counts.keys()].some((m) => m !== GLASS_MATERIAL_ID), `${itemId} is not all glass`);
    }
    // the wine fridge's door is glass again: one pane over the whole opening, in front of the racks
    const fridge = bundled("amluto.celebrations").items.find((i) => i.id === "wine_fridge_tall")!;
    const panes = (fridge.parts as unknown as { color: string; w: number; h: number }[]).filter((p) => p.color === "glass");
    assert.equal(panes.length, 1);
    assert.ok(panes[0].w > 0.8 && panes[0].h > 0.85, "it covers the door's opening");
  } finally {
    setPacks([]);
  }
});

const masks = () => ({ standing: { value: 0xffff }, glass: { value: 0 } });

test("an item mesh's material leaves its unlit glass out in the neon look only, and stays opaque (#612)", () => {
  const uniform = { value: 0 };
  const plain = themed(makeFoldable(new MeshBasicMaterial({ vertexColors: true }), masks(), "solid"), uniform, false, 1);
  const key = plain.customProgramCacheKey();
  const wall = neonGlass(plain);
  assert.equal(wall, plain, "the same material, patched");
  assert.notEqual(wall.customProgramCacheKey(), key, "compiled apart from the unpatched one");
  assert.equal(wall.transparent, false);
  assert.equal(wall.depthWrite, true);
  // walls and floors without materials read matt, not what an earlier draw left in the attribute slot
  assert.deepEqual((wall as unknown as { defaultAttributeValues: Record<string, number[]> }).defaultAttributeValues.fp3dMat, [0]);
  const s = compiled(wall, "basic");
  assert.match(s.vertexShader, /#ifndef FP3D_MAT_ATTR\s+#define FP3D_MAT_ATTR\s+attribute float fp3dMat;\s+#endif/);
  assert.match(s.vertexShader, /if \(uTheme == 0 && abs\(fp3dMat - 3\.0\) < 0\.5 && max\(color\.r, max\(color\.g, color\.b\)\) < 0\.60\) gl_Position = vec4\(2\.0/);
  assert.doesNotMatch(s.fragmentShader, /discard/, "no dither");
});

test("the floor's glass material is one transparent film without depth writes, sheen and fold included (#612)", () => {
  const m = neonGlassMaterial(masks());
  assert.equal(m.transparent, true);
  assert.equal(m.depthWrite, false);
  assert.equal(m.side, DoubleSide);
  const s = compiled(m, "basic");
  assert.match(s.vertexShader, /attribute float fold;/, "cut walls hide it with the items");
  assert.match(s.fragmentShader, /diffuseColor\.a \*= mix\(0\.28, 0\.75, fp3dGrim\)/);
  assert.doesNotMatch(s.fragmentShader, /discard/);
});

/** A geometry of triangles: each [material, colour] gives one triangle. */
function tris(spec: [number, [number, number, number]][]): BufferGeometry {
  const g = new BufferGeometry();
  const p: number[] = [];
  const c: number[] = [];
  const m: number[] = [];
  const f: number[] = [];
  spec.forEach(([mat, col], i) => {
    p.push(i, 0, 0, i + 1, 0, 0, i, 1, 0);
    for (let k = 0; k < 3; k++) {
      c.push(...col);
      m.push(mat);
      f.push(-1);
    }
  });
  g.setAttribute("position", new Float32BufferAttribute(p, 3));
  g.setAttribute("color", new Float32BufferAttribute(c, 3));
  g.setAttribute("fp3dMat", new Float32BufferAttribute(m, 1));
  g.setAttribute("fold", new Float32BufferAttribute(f, 1));
  return g;
}

test("the glass triangles are taken out as they are: unlit glass only, with colour and fold (#612)", () => {
  const navy: [number, number, number] = [0.02, 0.05, 0.1];
  const g = glassGeometry(tris([[0, navy], [3, navy], [3, [1, 0.9, 0.5]], [2, navy], [3, [0.1, 0.2, 0.3]]]))!;
  assert.equal(g.getAttribute("position").count, 6, "two panes; the lit one and the others stay");
  assert.deepEqual([...(g.getAttribute("position").array as Float32Array)].slice(0, 3), [1, 0, 0]);
  assert.deepEqual([...(g.getAttribute("color").array as Float32Array)].slice(9, 12).map((v) => Math.round(v * 10) / 10), [0.1, 0.2, 0.3]);
  assert.equal(g.getAttribute("fold").count, 6);
  assert.equal(glassGeometry(tris([[0, navy], [1, navy]])), null, "no glass, no layer");
  assert.equal(glassGeometry(new BufferGeometry()), null);
  // the bundled wine fridge: its pane and nothing else
  const pack = bundled("amluto.celebrations");
  setPacks([pack]);
  try {
    const item = pack.items.find((i) => i.id === "wine_fridge_tall")!;
    const [w, d, h] = item.size;
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { id: "x", type: `pack:${pack.id}:${item.id}`, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null } as unknown as Furniture, 0, true);
    const pane = glassGeometry(buf.geometry())!;
    assert.equal(pane.getAttribute("position").count, 36, "one box: 12 triangles");
  } finally {
    setPacks([]);
  }
});

test("the glass layers: one child mesh per item mesh with glass, drawn in the neon look only, split anew on change (#612)", () => {
  const uniform = { value: 0 };
  const wallMat = neonGlass(themed(makeFoldable(new MeshBasicMaterial({ vertexColors: true }), masks(), "solid"), uniform, false, 1));
  const other = new MeshBasicMaterial();
  const glassMat = neonGlassMaterial(masks());
  const navy: [number, number, number] = [0.02, 0.05, 0.1];
  const items = new Mesh(tris([[0, navy], [3, navy], [3, navy]]), wallMat);
  const plain = new Mesh(tris([[0, navy]]), wallMat);
  const foreign = new Mesh(tris([[3, navy]]), other);
  const root = new Group();
  root.add(items, plain, foreign);
  const layers = new NeonGlassLayers(new Set([wallMat]), glassMat);
  assert.equal(layers.sync(root, true), 1, "one extra draw call");
  assert.equal(items.children.length, 1);
  const layer = items.children[0] as Mesh;
  assert.equal(layer.material, glassMat, "the one shared material");
  assert.equal(layer.renderOrder, NEON_GLASS_ORDER);
  assert.equal(layer.geometry.getAttribute("position").count, 6);
  assert.equal(plain.children.length, 0, "no glass, no layer");
  assert.equal(foreign.children.length, 0, "only the item materials' meshes");
  // a second frame does nothing new
  const first = layer.geometry;
  layers.sync(root, true);
  assert.equal(layer.geometry, first);
  assert.equal(items.children.length, 1);
  // another look: hidden, no split
  assert.equal(layers.sync(root, false), 0);
  assert.equal(layer.visible, false);
  // lamps light up in place: the lit pane leaves the layer and glows in the item mesh
  layers.sync(root, true);
  const col = items.geometry.getAttribute("color") as Float32BufferAttribute;
  for (let v = 6; v < 9; v++) col.setXYZ(v, 1, 0.9, 0.5);
  col.needsUpdate = true;
  layers.sync(root, true);
  assert.equal(layer.geometry.getAttribute("position").count, 3);
  // a new geometry (the plan changed): split again; without glass the layer stays, empty and hidden
  items.geometry = tris([[0, navy]]);
  assert.equal(layers.sync(root, true), 0);
  assert.equal(layer.visible, false);
  assert.equal(items.children.length, 1);
  // taps never stop at the glass layer
  assert.equal(layer.raycast.length, 0);
});

test("the realistic look's twin of a neon-glass material compiles one fp3dMat attribute and keeps its own glass (#612)", () => {
  const uniform = { value: 3 };
  const wallMat = neonGlass(themed(makeFoldable(new MeshBasicMaterial({ vertexColors: true }), masks(), "solid"), uniform, false, 1));
  const wall = new Mesh(new BufferGeometry(), wallMat);
  wall.geometry.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  wall.geometry.setAttribute("fp3dMat", new Float32BufferAttribute([3, 3, 3], 1));
  const root = new Group();
  root.add(wall);
  const scene = new Scene();
  scene.add(root);
  const r = new Realism();
  r.enable(scene, true);
  r.realize(root, false);
  const twin = wall.material as unknown as MeshPhongMaterial;
  assert.ok(twin instanceof MeshPhongMaterial);
  const s = compiled(twin, "phong");
  // both patches declare the attribute, each behind the same guard, so the shader has it once
  const decls = s.vertexShader.split("attribute float fp3dMat;").length - 1;
  assert.equal(decls, 2);
  assert.equal(s.vertexShader.split(MATERIAL_ATTRIBUTE).length - 1, 2);
  // the realistic glass (every other pixel or coverage) is still there, and the neon branch waits for uTheme 0
  assert.match(s.fragmentShader, /if \(fp3dM == 3\)/);
  assert.match(s.vertexShader, /uTheme == 0 && abs\(fp3dMat/);
  r.enable(scene, false);
  assert.equal(wall.material, wallMat);
});
