// Items' own colours as they are in Realistic and the natural styles (#602): a kit's dark green kitchen fronts and a navy
// wardrobe were drawn lifted to full colour, and Realistic then turned the shaded lower half a pale cream.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Color, MeshBasicMaterial } from "three";
import { OWN_LIFT, realisticOwn } from "../look-surface.ts";
import { makeStyleUniforms, themed } from "./theme.ts";
import { CUSTOM_PACK_ID, customPack } from "../custom-items.ts";
import type { Furniture } from "../model.ts";
import { packType, setPacks } from "../packs.ts";
import { kitItem } from "../kits/kit-items.ts";
import type { Kit, KitContext, KitParams } from "../kits/kit.ts";
import { kitchenKit } from "../kits/kitchen/index.ts";
import { wardrobeKit } from "../kits/wardrobe/index.ts";
import type { RoleColours } from "../colour-roles.ts";
import { pushFurniture, setLightLook } from "./furniture.ts";
import { ownColouring, setNaturalPalette, setTrueColours, trueColouring, WALL_TINT } from "./palette.ts";
import { buildModel } from "./preview.ts";
import { GeoBuffer, LineBuffer } from "./geo.ts";

const ctx: KitContext = { floorToFloor: 2.65, ceiling: 2.4 };

/** A kit's first piece saved as the Kits page saves it and placed, drawn: its vertex colours (r, g, b each). */
function drawKit(kit: Kit, patch: KitParams, colors: RoleColours | null = null): number[][] {
  const p = { ...kit.defaults(ctx), ...patch };
  const b = kit.generate(p, ctx);
  const piece = b.pieces?.[0];
  assert.ok(piece, `${kit.id} makes pieces`);
  const item = kitItem(kit, { ...p, piece: piece.key }, piece, { id: "k", name: "K" });
  setPacks([customPack([item])]);
  const f: Furniture = { id: "f", type: packType(CUSTOM_PACK_ID, "k"), x: 0, z: 0, rotation: 0, w: item.size[0], d: item.size[1], h: item.size[2], variant: null, entity: null, power: null, colors };
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  return Array.from({ length: buf.c.length / 3 }, (_, i) => buf.c.slice(i * 3, i * 3 + 3));
}

/** The look: Realistic (light look, true colours), a natural style (and true colours), Day (only the items' own colours), or High contrast (light look only). */
function inLook<T>(look: "realistic" | "natural" | "day" | "contrast", run: () => T): T {
  try {
    if (look === "contrast") {
      setLightLook(true);
      return run();
    }
    setNaturalPalette(look === "natural");
    setLightLook(true);
    setTrueColours(look !== "day", true);
    return run();
  } finally {
    setNaturalPalette(false);
    setLightLook(false);
    setTrueColours(false);
    setPacks([]);
  }
}

const marked = (v: number[]) => v[0] > WALL_TINT - 0.5;
/** The hue of a colour: its channels over the largest. */
const hue = (v: number[]) => v.map((x) => x / Math.max(...v, 1e-9));
/** Marked vertices in `hex`'s hue (shaded or not), as the shader shows them once the mark is off. */
function inHue(vs: number[][], hex: string): number[][] {
  const want = hue(new Color(hex).toArray());
  return vs.filter(marked).map((v) => v.map((x) => x - WALL_TINT)).filter((v) => hue(v).every((x, i) => Math.abs(x - want[i]) < 0.01));
}

for (const look of ["realistic", "natural", "day"] as const) {
  test(`${look}: a kit's front colour is built in as it is, marked for the shader to show unchanged`, () => {
    inLook(look, () => {
      for (const [kit, hex] of [[kitchenKit, "#1e4d2b"], [wardrobeKit, "#1f2f55"]] as const) {
        const vs = drawKit(kit, { frontColour: hex });
        const fronts = inHue(vs, hex);
        assert.ok(fronts.length > 50, `${kit.id}: its fronts in ${hex}`);
        // as dark as the colour (only shaded: the lit faces a little lighter), never lifted to full colour
        const max = Math.max(...new Color(hex).toArray());
        assert.ok(fronts.every((v) => Math.max(...v) <= max * 1.3), `${kit.id}: not lifted`);
        // another colour gives other fronts
        assert.equal(inHue(drawKit(kit, { frontColour: "#7a1f2b" }), hex).length, 0, `${kit.id}: the colour follows the form`);
      }
    });
  });

  test(`${look}: a placed item's own front colour wins over the kit's`, () => {
    inLook(look, () => {
      const kits = inHue(drawKit(wardrobeKit, { frontColour: "#e9e4da" }), "#e9e4da").length;
      const vs = drawKit(wardrobeKit, { frontColour: "#e9e4da" }, { front: "#1f2f55" });
      assert.ok(inHue(vs, "#1f2f55").length > 50);
      // the kit's colour is left on its plinth only (its darker shade of the fronts)
      assert.ok(inHue(vs, "#e9e4da").length < kits / 2);
    });
  });
}

test("High contrast keeps drawing own colours in full, unmarked (#609)", () => {
  inLook("contrast", () => {
    const vs = drawKit(kitchenKit, { frontColour: "#1e4d2b" });
    assert.ok(!vs.some(marked));
  });
  // and neon tones them, unmarked as well
  setPacks([]);
  const neon = drawKit(kitchenKit, { frontColour: "#1e4d2b" });
  setPacks([]);
  assert.ok(!neon.some(marked));
});

/** A built-in item placed in colours of its own, drawn: its vertex colours. */
function drawBuiltin(type: string, colors: RoleColours | null): number[][] {
  const f: Furniture = { id: "b", type, x: 0, z: 0, rotation: 0, w: 1.6, d: 0.9, h: 0.8, variant: null, entity: null, power: null, colors };
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  return Array.from({ length: buf.c.length / 3 }, (_, i) => buf.c.slice(i * 3, i * 3 + 3));
}

const BUILTINS: [string, RoleColours][] = [
  ["sofa", { fabric: "#1f2f55" }],
  ["bed", { fabric: "#1e4d2b", cushion: "#1e4d2b" }],
  ["table", { wood: "#5c4033" }],
];

for (const look of ["realistic", "natural", "day"] as const) {
  test(`${look}: a built-in item's own colours are built in as they are, marked for the shader`, () => {
    inLook(look, () => {
      for (const [type, colors] of BUILTINS) {
        const hex = Object.values(colors)[0]!;
        const vs = drawBuiltin(type, colors);
        const own = inHue(vs, hex);
        assert.ok(own.length > 10, `${type}: drawn in ${hex}`);
        const max = Math.max(...new Color(hex).toArray());
        assert.ok(own.every((v) => Math.max(...v) <= max * 1.3), `${type}: not lifted`);
        // Realistic marks its real wood and fabric too (#875, below)
        if (look === "realistic") continue;
        // the parts in the look's own colours stay as they were: unmarked
        assert.ok(vs.some((v) => !marked(v)), `${type}: its other parts follow the look`);
        // without colours of its own nothing is marked
        assert.ok(!drawBuiltin(type, null).some(marked), `${type}: no own colours, no mark`);
      }
    });
  });
}

test("Day draws a pack item's own colours as the pack says: a cream rug is cream, not white (#877)", () => {
  inLook("day", () => {
    const rug = { id: "rug", name: { en: "Rug" }, size: [2, 2.9, 0.01], parts: [["#8a4b3c", 1], ["#d6cdbd", 0.9]].map(([color, w]) => ({ shape: "box", x: 0, z: 0, w, d: w, y: 0, h: 1, color })) };
    setPacks([{ id: "t.r", name: "R", publisher: "t", items: [rug] } as never]);
    const vs = drawPlain("pack:t.r:rug");
    assert.ok(vs.every(marked), "all of it in its own colours");
    for (const hex of ["#8a4b3c", "#d6cdbd"]) {
      const own = inHue(vs, hex);
      assert.ok(own.length > 10, hex);
      assert.ok(Math.max(...own.flat()) <= Math.max(...new Color(hex).toArray()) * 1.3, `${hex}: not lifted`);
    }
    // an item without a colour of its own follows the look, its wood, fabric and screens too
    for (const type of ["sofa", "sideboard", "tv_board"]) assert.ok(!drawPlain(type).some(marked), type);
  });
});

test("built-in items keep their full own colours, unmarked, in High contrast and Neon (#609)", () => {
  for (const [type, colors] of BUILTINS) {
    inLook("contrast", () => assert.ok(!drawBuiltin(type, colors).some(marked), `${type}: high contrast`));
    assert.ok(!drawBuiltin(type, colors).some(marked), `${type}: neon`);
  }
});

// Light own colours in Realistic (#614): the shader lifted a marked colour by 1.3 and clipped each channel, so a pale
// blue suite turned white and a light grey with a tint lost it; the lift now keeps the hue.
test("realistic: light own colours keep their hue (pale blue, light grey, white), dark ones still get the lift", () => {
  for (const hex of ["#cfe2f3", "#c4c8cc", "#dde3d6", "#ffffff", "#f4f3f0"]) {
    const c = new Color(hex).toArray() as [number, number, number];
    const out = realisticOwn(c);
    hue(out).forEach((x, i) => assert.ok(Math.abs(x - hue(c)[i]) < 1e-6, `${hex}: same hue`));
    assert.ok(Math.max(...out) <= 1 + 1e-9, `${hex}: in range`);
    assert.ok(Math.max(...out) >= Math.max(...c) - 1e-9, `${hex}: not darker`);
  }
  const navy = new Color("#1f2f55").toArray() as [number, number, number];
  realisticOwn(navy).forEach((x, i) => assert.ok(Math.abs(x - navy[i] * OWN_LIFT) < 1e-9, "a dark colour: the full lift"));
});

test("realistic: the shader lifts a marked colour as realisticOwn does; the other looks' code is unchanged", () => {
  const m = themed(new MeshBasicMaterial({ vertexColors: true }), { value: 3, style: makeStyleUniforms() });
  const shader = { uniforms: {} as Record<string, unknown>, vertexShader: "#include <common>\nvoid main() {\n#include <project_vertex>\n}", fragmentShader: "#include <common>\nvoid main() {\n#include <color_fragment>\n}" };
  m.onBeforeCompile(shader as never, null as never);
  assert.ok(shader.fragmentShader.includes(`if (tint) return c * min(${OWN_LIFT.toFixed(2)}, 1.0 / max(mx, 0.001));`));
  assert.ok(!shader.fragmentShader.includes("min(c * 1.3, vec3(1.0))"), "no channel-wise clip");
});

test("realistic: light past full is scaled down as a whole, so a sunlit pale blue stays pale blue and white stays white", async () => {
  const { KEEP_HUE } = await import("./realism.ts");
  // the shader's line, in numbers
  const keep = (c: number[]) => c.map((x) => x / Math.max(1, ...c));
  const sunlit = new Color("#cfe2f3").toArray().map((x) => x * 1.6);
  hue(keep(sunlit)).forEach((x, i) => assert.ok(Math.abs(x - hue(sunlit)[i]) < 1e-9));
  assert.ok(Math.min(...keep(sunlit)) < 0.9, "not white");
  assert.deepEqual(keep([1.4, 1.4, 1.4]), [1, 1, 1]);
  assert.deepEqual(keep([0.3, 0.5, 0.7]), [0.3, 0.5, 0.7], "below full: unchanged");
  assert.match(KEEP_HUE, /outgoingLight \/= max\(1\.0, max\(outgoingLight\.r, max\(outgoingLight\.g, outgoingLight\.b\)\)\);/);
});

test("a picture of an item has no marks in its colours, also beside a house in Realistic (#818)", () => {
  const b = kitchenKit.generate(kitchenKit.defaults(ctx), ctx);
  const piece = b.pieces![0]!;
  const item = kitItem(kitchenKit, { ...kitchenKit.defaults(ctx), piece: piece.key }, piece, { id: "k", name: "K" });
  inLook("realistic", () => {
    setPacks([customPack([item])]);
    const { buf } = buildModel({ type: packType(CUSTOM_PACK_ID, "k"), w: item.size[0], d: item.size[1], h: item.size[2] });
    assert.ok(buf.c.length > 100);
    assert.ok(Math.max(...buf.c) <= WALL_TINT - 0.5, String(Math.max(...buf.c)));
    assert.equal(trueColouring(), true, "the house goes on as before");
  });
});

test("the item editor's light picture has the colours Day has in the 3D view, beside a house in any style (#877)", () => {
  const item = { id: "k", name: "K", size: [1, 1, 1], tags: [], colors: { fabric: "#e8d8b8" }, parts: [{ shape: "box", color: "fabric", pos: [0, 0, 0], size: [1, 1, 1] }] } as never;
  const drawn = (look: "neon" | "day" | "house") => {
    setPacks([customPack([item])]);
    return buildModel({ type: packType(CUSTOM_PACK_ID, "k"), w: 1, d: 1, h: 1 }, 0, look).buf.c;
  };
  let house: number[] = [];
  inLook("day", () => (house = drawn("house")));
  for (const look of ["contrast", "natural", "realistic"] as const)
    inLook(look, () => {
      const was = [trueColouring(), ownColouring()];
      assert.deepEqual([...drawn("day")], [...house], look);
      assert.notDeepEqual([...drawn("neon")], [...house]);
      assert.deepEqual([trueColouring(), ownColouring()], was, "the house goes on as before");
    });
});

/** A built-in item drawn: its vertex colours. */
function drawPlain(type: string, colors: RoleColours | null = null): number[][] {
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { id: "f", type, x: 0, z: 0, rotation: 0, w: 1.8, d: 0.9, h: 0.8, variant: null, entity: null, power: null, colors } as unknown as Furniture);
  return Array.from({ length: buf.c.length / 3 }, (_, i) => buf.c.slice(i * 3, i * 3 + 3));
}

test("Realistic shows wood and fabric in real colours, the other looks do not, and an item's own colour stays (#875)", () => {
  inLook("realistic", () => {
    assert.ok(inHue(drawPlain("sideboard"), "#a67a52").length > 10, "a sideboard of wood");
    assert.ok(inHue(drawPlain("sofa"), "#8e97a5").length > 10, "a sofa of fabric");
    const green = drawPlain("sideboard", { wood: "#2f6b45" });
    assert.ok(inHue(green, "#2f6b45").length > 10);
    assert.equal(inHue(green, "#a67a52").length, 0);
  });
  inLook("day", () => assert.equal(drawPlain("sideboard").filter(marked).length, 0));
});

test("the picture of a curtain, a roller shutter or an awning shows its fabric, partly open", () => {
  const part = (over: object) => ({ shape: "box", x: 0, y: 0, z: 0, w: 1, d: 0.4, h: 0.1, color: "#888888", ...over });
  const item = (id: string, parts: object[]) => ({ id, name: { en: id }, size: [1.2, 0.1, 1.4], group: "decor", parts }) as never;
  const verts = (type: string) => buildModel({ type, w: 1.2, d: 0.1, h: 1.4 }).buf.p.length;
  const rail = part({ y: 0.95, h: 0.05 });
  setPacks([{ id: "t", name: "t", items: [item("a_roll_motor", [rail]), item("b_roll_motor", [rail, part({ y: 0, h: 0.95, d: 0.2, color: "fabric" })]), item("plain", [rail])] } as never]);
  try {
    assert.ok(verts(packType("t", "plain")) > 0);
    assert.ok(verts("awning") > 0, "the built-in awning is drawn");
    assert.ok(verts(packType("t", "b_roll_motor")) > verts(packType("t", "a_roll_motor")), "the shutter's slats are drawn");
  } finally {
    setPacks([]);
  }
});
