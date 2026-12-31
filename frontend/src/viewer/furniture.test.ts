import assert from "node:assert/strict";
import { test } from "node:test";
import type { Furniture } from "../model.ts";
import { mountBase, setPacks, type FurniturePack } from "../packs.ts";
import { FURNITURE_SIZE, FURNITURE_TYPES, isLamp, newFloor } from "../model.ts";
import { COLOUR_ROLES, itemColourRoles } from "../colour-roles.ts";
import { hasFixedColors, hasOwnColours, packGlowCentre, packMotionParts, pushAwning, pushFridgeDoors, pushFurniture, pushPackGlow, pushPackLamp, pushPackMotion, screenPictureSize, screenRect, setLightLook } from "./furniture.ts";
import { packMotion, type PackItem } from "../packs.ts";
import { GeoBuffer, LineBuffer, pushPrism } from "./geo.ts";

const PACK: Omit<FurniturePack, "items"> & { items: PackItem[] } = {
  id: "t.cars",
  name: "Cars",
  publisher: "t",
  items: [
    {
      id: "wedge",
      name: { fr: "Cale", en: "Wedge" },
      size: [2, 4, 1],
      parts: [
        // a hood: the top rectangle is shorter and sits further back
        { shape: "loft", x: 0, z: 0.25, w: 1, d: 0.5, y: 0, h: 0.5, color: "body", tx: 0, tz: 0.05, tw: 0.9, td: 0.1, edges: "glow" },
        // a wheel lying along x
        { shape: "cyl", axis: "x", x: -0.4, z: -0.3, w: 0.1, d: 0.2, y: 0, h: 0.4, color: "dark", edges: true },
      ],
    },
  ],
};

function build(type: string) {
  const buf = new GeoBuffer();
  const lines = new LineBuffer();
  const f: Furniture = { id: "f", type, x: 1, z: 2, rotation: 90, w: 2, d: 4, h: 1, variant: null, entity: null, power: null };
  pushFurniture(buf, lines, new GeoBuffer(), f);
  return { buf, lines };
}

test("loft and lying cylinder parts build finite geometry with their outlines", () => {
  setPacks([PACK]);
  const { buf, lines } = build("pack:t.cars:wedge");
  assert.ok(buf.count > 20, "triangles");
  assert.ok(buf.p.every(Number.isFinite) && lines.p.every(Number.isFinite), "finite");
  // the loft: 4 sides x 2 + top 2 = 10 triangles; the 12-sided wheel: 24 sides + 24 caps... plus 14 here
  const ys = buf.p.filter((_, i) => i % 3 === 1);
  assert.ok(Math.max(...ys) <= 0.5 + 1e-6 && Math.min(...ys) >= 0, "heights within the parts");
  // top outline of the loft (4) + 4 sloped corners + two wheel rims (14 each)
  assert.equal(lines.p.length / 6, 8 + 28);
  // the wheel's rim lies along x (after the 90° turn: along z in the world)
  const wheelSegs = lines.p.length / 6 - 8;
  assert.ok(wheelSegs === 28);
});

test("a built-in item lifted by its mount height (a dryer on the washer) leaves the floor", () => {
  const dryer = { id: "d", type: "dryer", x: 0, z: 0, w: 0.6, d: 0.6, h: 0.85, rotation: 0, variant: null } as Furniture;
  const ys = (base: number) => {
    const buf = new GeoBuffer();
    const shadow = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), shadow, dryer, base);
    const y = buf.p.filter((_, i) => i % 3 === 1);
    return { min: Math.min(...y), max: Math.max(...y), shadow: shadow.p.length };
  };
  const floor = ys(0);
  const lifted = ys(0.85);
  assert.ok(Math.abs(floor.min) < 1e-6 && floor.shadow > 0);
  assert.ok(Math.abs(lifted.min - 0.85) < 1e-6, `min ${lifted.min}`);
  assert.ok(Math.abs(lifted.max - floor.max - 0.85) < 1e-6);
  // no contact shadow on the floor under a lifted item
  assert.equal(lifted.shadow, 0);
});

test("the mount height is absolute: a wall cabinet hangs at 1.45 m and can go lower", () => {
  const cab = { id: "c", type: "kitchen_wall", x: 0, z: 0, w: 0.8, d: 0.35, h: 0.7, rotation: 0, variant: null } as Furniture;
  const floor = newFloor("ground", "Ground", 0);
  const minY = (f: Furniture) => {
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, mountBase(floor, f));
    return Math.min(...buf.p.filter((_, i) => i % 3 === 1));
  };
  assert.equal(mountBase(floor, cab), 1.45);
  assert.ok(Math.abs(minY(cab) - 1.45) < 1e-6);
  assert.ok(Math.abs(minY({ ...cab, mount_y: 1.0 }) - 1.0) < 1e-6);
});

test("every mailbox shape is drawn where its box is: a wall mailbox at 1 m, a bank at 0.75 m, the others on the floor", () => {
  const floor = newFloor("ground", "Ground", 0);
  for (const [variant, bottom] of [[null, 1], ["bank", 0.75], ["pole", 0], ["pillar", 0], ["parcel", 0]] as const) {
    const f = { id: "m", type: "mailbox", x: 0, z: 0, w: 0.38, d: 0.14, h: 0.34, rotation: 0, variant } as Furniture;
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f, mountBase(floor, f));
    const ys = buf.p.filter((_, i) => i % 3 === 1);
    assert.equal(mountBase(floor, f), bottom);
    assert.ok(Math.abs(Math.min(...ys) - bottom) < 1e-6, `${variant}: ${Math.min(...ys)}`);
    // a mount height of its own moves it along
    const low = { ...f, mount_y: 0.5 };
    const b2 = new GeoBuffer();
    pushFurniture(b2, new LineBuffer(), new GeoBuffer(), low, mountBase(floor, low));
    assert.ok(Math.abs(Math.min(...b2.p.filter((_, i) => i % 3 === 1)) - 0.5) < 1e-6, `${variant} at 0.5`);
  }
});

test("a neon sign hangs with its middle at 1.6 m, follows a mount height, and its picture lies on its plate", () => {
  const floor = newFloor("ground", "Ground", 0);
  const f = { id: "n", type: "neon_sign", x: 2, z: 1, w: 0.9, d: 0.03, h: 0.32, rotation: 0, variant: null } as Furniture;
  for (const [mount, bottom] of [[undefined, 1.6 - 0.16], [1.0, 1.0]] as const) {
    const g = mount === undefined ? f : { ...f, mount_y: mount };
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), g, mountBase(floor, g));
    const ys = buf.p.filter((_, i) => i % 3 === 1);
    assert.ok(Math.abs(Math.min(...ys) - bottom) < 1e-6, `bottom ${Math.min(...ys)} for ${mount}`);
    assert.ok(Math.abs(Math.max(...ys) - (bottom + 0.32)) < 1e-6, `top ${Math.max(...ys)} for ${mount}`);
    // the picture's rectangle is the plate's front, inside it
    const r = screenRect(g, floor)!;
    assert.ok(r && r.x1 - r.x0 > 0.85 && r.x1 - r.x0 < 0.9, "as wide as the plate");
    assert.ok(Math.abs(r.y0 - (bottom + 0.01)) < 1e-6 && Math.abs(r.y1 - (bottom + 0.31)) < 1e-6, "as high as the plate");
  }
});

/** Signed volume of a closed-ish mesh: positive when its triangles face outwards. */
function orientation(buf: GeoBuffer): number {
  let v = 0;
  for (let i = 0; i < buf.p.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = buf.p.slice(i, i + 9);
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  return v;
}

test("a mirrored item keeps its faces pointing outwards (#159)", () => {
  setPacks([PACK]);
  for (const type of ["sofa", "sofa_l", "sofa_u", "stairs_u", "bed", "fridge", "pack:t.cars:wedge"]) {
    const vol = (mirror: boolean) => {
      const buf = new GeoBuffer();
      const f: Furniture = { id: "f", type, x: 0, z: 0, rotation: 30, w: 2, d: 1, h: 1, variant: null, entity: null, power: null, mirror };
      pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
      return orientation(buf);
    };
    const plain = vol(false);
    const mirrored = vol(true);
    assert.ok(Math.sign(plain) === Math.sign(mirrored) && Math.abs(plain - mirrored) < Math.abs(plain) * 0.01 + 1e-6, `${type}: ${plain} vs ${mirrored}`);
  }
});

test("a mirrored pack lamp is drawn mirrored and still faces outwards", async () => {
  const { pushPackLamp } = await import("./furniture.ts");
  setPacks([PACK]);
  const item = PACK.items[0];
  const vol = (mirror: boolean) => {
    const buf = new GeoBuffer();
    pushPackLamp(buf, item, { x: 0, z: 0, rotation: 0, w: 2, d: 4, h: 1, mirror }, 0, 0xffffff);
    return { v: orientation(buf), xs: buf.p.filter((_, i) => i % 3 === 0) };
  };
  const a = vol(false);
  const b = vol(true);
  assert.ok(Math.sign(a.v) === Math.sign(b.v));
  // the wheel sits at x = -0.4 of the item: mirrored, it moves to the other side
  near2(Math.min(...a.xs), -Math.max(...b.xs));
});

function near2(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
}

test("the U-stair: both flights share one going, the landing turns it and the top step reaches the floor above", async () => {
  const { stairsULayout } = await import("../model.ts");
  for (const h of [2.6, 2.75, 2.77, 3.0]) {
    const l = stairsULayout(2.1, 2.7, h);
    assert.equal(l.steps1 + 1 + l.steps2, l.n);
    assert.ok(l.steps1 >= l.steps2 && l.steps2 >= 1);
    assert.ok(Math.abs(l.landing + l.run * l.steps1 - 2.7) < 1e-9);
    assert.ok(l.rise > 0.16 && l.rise < 0.2, `rise ${l.rise}`);
  }
  const f: Furniture = { id: "u", type: "stairs_u", x: 0, z: 0, rotation: 0, w: 2.1, d: 2.7, h: 2.75, variant: null };
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  const pts = (pred: (x: number, y: number, z: number) => boolean) => {
    const out: number[][] = [];
    for (let i = 0; i < buf.p.length; i += 3) if (pred(buf.p[i], buf.p[i + 1], buf.p[i + 2])) out.push([buf.p[i], buf.p[i + 1], buf.p[i + 2]]);
    return out;
  };
  // the top step sits on the right half (+x) at the front; mirrored it moves to the left half
  const top = pts((_, y) => Math.abs(y - 2.75) < 1e-6);
  assert.ok(top.length > 0 && top.every(([x, , z]) => x > 0 && z > 0), "top step at the front right");
  const mbuf = new GeoBuffer();
  pushFurniture(mbuf, new LineBuffer(), new GeoBuffer(), { ...f, mirror: true });
  let mirroredLeft = true;
  for (let i = 0; i < mbuf.p.length; i += 3) if (Math.abs(mbuf.p[i + 1] - 2.75) < 1e-6 && mbuf.p[i] > 0) mirroredLeft = false;
  assert.ok(mirroredLeft, "mirrored: top step at the front left");
});

test("a motorised curtain opens to both ends and a roll-down screen rolls up with its cover (#511)", () => {
  assert.equal(packMotion("pack:home3d.architecture:curtain_motor"), "curtain");
  assert.equal(packMotion("pack:home3d.cinema:screen_roll"), "screen");
  assert.equal(packMotion("pack:home3d.cinema:screen_wall"), null);
  const box = (x: number, color: string, y = 0, h = 1) => ({ shape: "box" as const, x, z: 0, w: 0.06, d: 0.2, y, h, color });
  const curtain = { id: "curtain_motor", names: {}, size: [2.4, 0.15, 2.4], parts: [box(0, "metal", 0.97, 0.03), box(-0.45, "fabric"), box(-0.05, "fabric"), box(0.05, "fabric"), box(0.45, "fabric")] } as unknown as PackItem;
  // closed: the panels stay where the pack has them; the rail does not move at all
  assert.deepEqual(packMotionParts(curtain, "curtain", 0).map((p) => Math.round(p.x * 1000) / 1000), [-0.45, -0.05, 0.05, 0.45]);
  // open: every panel lies in the outer fifth of its half
  for (const p of packMotionParts(curtain, "curtain", 1)) assert.ok(Math.abs(p.x) >= 0.4 - 1e-9, `${p.x}`);
  // opening to one side: every panel ends up at that end
  for (const p of packMotionParts(curtain, "curtain", 1, "left")) assert.ok(p.x <= -0.3 + 1e-9, `${p.x}`);
  for (const p of packMotionParts(curtain, "curtain", 1, "right")) assert.ok(p.x >= 0.3 - 1e-9, `${p.x}`);
  const screen = { id: "screen_roll", names: {}, size: [2.6, 0.12, 1.75], parts: [{ shape: "cyl", axis: "x", x: 0, z: 0, w: 1, d: 1, y: 0.93, h: 0.07, color: "white" }, box(0, "white", 0.07, 0.85), box(0, "dark", 0.05, 0.02)] } as unknown as PackItem;
  const down = packMotionParts(screen, "screen", 0);
  assert.equal(down.length, 2);
  assert.ok(Math.abs(down[0].h - 0.85) < 1e-9);
  // half up: the cloth is half as long and still hangs from the top
  const half = packMotionParts(screen, "screen", 0.5);
  assert.ok(Math.abs(half[0].y + half[0].h - 0.92) < 1e-9 && Math.abs(half[0].h - 0.425) < 1e-9);
});

test("curtains and roll-down blinds of any pack follow a cover by the end of their id", () => {
  assert.equal(packMotion("pack:amluto.windows:velvet_curtain_motor"), "curtain");
  assert.equal(packMotion("pack:amluto.windows:roman_plain_roll_motor"), "roll");
  assert.equal(packMotion("pack:amluto.windows:roman_plain"), null);
  const part = (color: string, y: number, h: number) => ({ shape: "box", x: 0, z: 0, w: 1, d: 1, y, h, color });
  const shutter = { id: "shutter_roll_motor", names: {}, size: [1.2, 0.2, 1.4], parts: [part("white", 0.88, 0.12), part("fabric", 0, 0.88)] } as unknown as Parameters<typeof packMotionParts>[0];
  const half = packMotionParts(shutter, "roll", 0.5);
  assert.equal(half.length, 1, "only the slats move, the box stays");
  assert.ok(Math.abs(half[0].y - 0.44) < 1e-9 && Math.abs(half[0].h - 0.44) < 1e-9, "half open: the lower half is free");
});

test("a roof window's blind follows its cover and slides up the slope towards its top edge (#24)", () => {
  assert.equal(packMotion("pack:amluto.household:roof_window_mk04_blind"), "blind");
  assert.equal(packMotion("pack:amluto.household:roof_window_mk04"), null);
  // the window lies on the slope: low at the front (+z), high at the back; the blind is the fabric loft along it
  const blind = { shape: "loft" as const, x: 0, z: 0.4, w: 0.9, d: 0.1, y: 0.05, h: 0.9, tx: 0, tz: -0.4, tw: 0.9, td: 0.1, color: "fabric" };
  const frame = { ...blind, w: 1, color: "body" };
  // the blind's roller box, in the blind's fabric colour, stays where it is
  const roller = { shape: "cyl" as const, axis: "x" as const, x: 0, z: -0.45, w: 1, d: 0.1, y: 0.9, h: 0.1, color: "fabric" };
  const item = { id: "roof_window_mk04_blind", name: { en: "Roof window" }, size: [0.78, 0.9, 0.6], parts: [frame, blind, roller] } as unknown as PackItem;
  // closed: the blind covers the whole pane; the frame and the roller stay put
  const shut = packMotionParts(item, "blind", 0);
  assert.equal(shut.length, 1);
  assert.deepEqual(shut[0], blind);
  // half open: it reaches half way down the slope from its top edge, which stays where it is
  const half = packMotionParts(item, "blind", 0.5)[0];
  assert.ok(Math.abs(half.y + half.h - 0.95) < 1e-9 && Math.abs(half.h - 0.45) < 1e-9, `${half.y} ${half.h}`);
  assert.ok(Math.abs(half.z) < 1e-9, `${half.z}`);
  assert.equal(half.tz, -0.4);
  // fully open: a sliver at the top edge
  const open = packMotionParts(item, "blind", 1)[0];
  assert.ok(open.h < 0.05 && open.z < -0.38, `${open.h} ${open.z}`);
});

test("pack parts in a colour of their own keep it down to the ground in the light looks (#609)", () => {
  const pumpkin: FurniturePack = {
    id: "t.fun",
    name: "Fun",
    publisher: "t",
    items: [
      {
        id: "pumpkin",
        name: { fr: "Citrouille", en: "Pumpkin" },
        size: [0.4, 0.4, 0.4],
        parts: [
          { shape: "loft", x: 0, z: 0, w: 0.6, d: 0.6, y: 0, h: 0.5, color: "#c4500a", tx: 0, tz: 0, tw: 1, td: 1 },
          { shape: "box", x: 0, z: 0, w: 0.4, d: 0.4, y: 0.5, h: 0.5, color: "dark" },
        ],
      },
    ],
  };
  setPacks([pumpkin]);
  assert.ok(hasFixedColors("pack:t.fun:pumpkin"));
  assert.ok(!hasFixedColors("pack:t.cars:wedge") && !hasFixedColors("sofa"));
  const f: Furniture = { id: "p", type: "pack:t.fun:pumpkin", x: 0, z: 0, rotation: 0, w: 0.4, d: 0.4, h: 0.4, variant: null, entity: null, power: null };
  const colours = (light: boolean) => {
    setLightLook(light);
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
    setLightLook(false);
    const out: number[][] = [];
    for (let i = 0; i + 2 < buf.c.length; i += 3) out.push([buf.c[i], buf.c[i + 1], buf.c[i + 2]]);
    return out;
  };
  // the looks keep a colour that is bright (> 0.45) and strong (saturation > 0.45)
  const kept = (c: number[]) => {
    const mx = Math.max(...c);
    return mx > 0.45 && (mx - Math.min(...c)) / mx > 0.45;
  };
  const orange = (c: number[]) => c[0] > c[1] * 1.5 && c[0] > c[2] * 3;
  const neon = colours(false).filter(orange);
  const light = colours(true).filter(orange);
  assert.ok(neon.some((c) => !kept(c)), "in neon the shading darkens the lower part");
  assert.ok(light.length > 0 && light.every(kept), "in the light looks every orange vertex stays a signal colour");
  // the neon look is unchanged
  assert.deepEqual(colours(false), colours(false));
});

test("a pack wall lamp's light sits in its glowing parts, turned and mirrored with it (#680)", () => {
  // a wall lantern 0.2 wide, 0.24 deep, 0.4 tall: a back plate at the wall (-z), the glass box out front, a small LED
  const lantern = {
    id: "lantern",
    name: { fr: "Lanterne", en: "Lantern" },
    size: [0.2, 0.24, 0.4],
    parts: [
      { shape: "box", x: 0, z: -0.45, w: 1, d: 0.1, y: 0, h: 1, color: "body" },
      { shape: "box", x: 0.1, z: 0.2, w: 0.6, d: 0.5, y: 0.25, h: 0.5, color: "glass", glow: true },
    ],
  } as unknown as PackItem;
  const f = { x: 2, z: 1, rotation: 0, w: 0.2, d: 0.24, h: 0.4, mirror: false };
  const near = (a: number[] | null, b: number[]) => !!a && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
  // the glass's centre: 0.1 × 0.2 to the side, 0.2 × 0.24 out from the middle, halfway up the glass above the mount
  assert.ok(near(packGlowCentre(lantern, f, 1.8), [2.02, 1.8 + 0.2, 1.048]), String(packGlowCentre(lantern, f, 1.8)));
  // mirrored: the side offset changes sides; turned by 90°: the depth points along -x
  assert.ok(near(packGlowCentre(lantern, { ...f, mirror: true }, 1.8), [1.98, 2, 1.048]));
  assert.ok(near(packGlowCentre(lantern, { ...f, rotation: 90 }, 1.8), [2 - 0.048, 2, 1.02]));
  // no glowing part: null (the lamp keeps its old halo and light)
  assert.equal(packGlowCentre({ ...lantern, parts: [lantern.parts[0]] } as PackItem, f, 1.8), null);
});

test("round things cast a round shadow, lying on the ground they stand on (#719, #708)", async () => {
  const { pushFurniture, roundFootprint } = await import("./furniture.ts");
  const { GeoBuffer, LineBuffer } = await import("./geo.ts");
  const part = { shape: "cyl" as const, x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.2, color: "wood" };
  setPacks([{ id: "g", name: "G", publisher: "G", items: [{ id: "trampoline", name: { en: "Trampoline" }, size: [3, 3, 0.9], parts: [part] }, { id: "box", name: { en: "Box" }, size: [1, 1, 1], parts: [{ ...part, shape: "box" }] }] } as FurniturePack]);
  try {
    assert.equal(roundFootprint({ type: "pack:g:trampoline" }), true);
    assert.equal(roundFootprint({ type: "pack:g:box" }), false);
    assert.equal(roundFootprint({ type: "table_round" }), true);
    assert.equal(roundFootprint({ type: "sofa" }), false);
    assert.equal(roundFootprint({ type: "wc" }), true);
    // the shadow of an item on a lawn 0.55 m below the floor lies on that lawn
    const shadow = new GeoBuffer();
    const f = { id: "t", type: "pack:g:trampoline", x: 0, z: 0, w: 3, d: 3, h: 0.9, rotation: 0, variant: null } as Furniture;
    pushFurniture(new GeoBuffer(), new LineBuffer(), shadow, f, -0.55);
    const ys = new Set<number>();
    for (let i = 1; i < shadow.p.length; i += 3) ys.add(Math.round(shadow.p[i] * 1000) / 1000);
    assert.deepEqual([...ys], [-0.547]);
    // round: many more corners than a square's
    assert.ok(shadow.p.length / 9 > 40);
  } finally {
    setPacks([]);
  }
});

test("a robot takes its shadow along: at its dock lies only the dock's own (#885)", async () => {
  const { pushFurniture, pushPackRobot, pushRobotShadow } = await import("./furniture.ts");
  const { packItem } = await import("../packs.ts");
  const { GeoBuffer, LineBuffer } = await import("./geo.ts");
  const disc = { shape: "lathe" as const, x: 0, z: 0.1, w: 1, d: 0.8, y: 0, h: 1, color: "dark" };
  const dock = { shape: "box" as const, x: 0, z: -0.4, w: 0.5, d: 0.2, y: 0, h: 1, color: "white" };
  const pack = (id: string, parts: unknown[]) => ({ id, name: id, publisher: "G", items: [{ id: "robot_vacuum", name: { en: "Robot" }, size: [0.4, 0.5, 0.1], parts }] }) as unknown as FurniturePack;
  setPacks([pack("a", [disc, { ...disc, shape: "cyl", w: 0.2, d: 0.16 }, dock]), pack("wall", [disc, { ...dock, y: 0.4, h: 0.5 }])]);
  const far = (shadow: { p: number[] }) => Math.max(...shadow.p.filter((_, i) => i % 3 === 2));
  const at = (type: string, still = false) => {
    const shadow = new GeoBuffer();
    pushFurniture(new GeoBuffer(), new LineBuffer(), shadow, { id: "r", type, x: 0, z: 0, w: 0.4, d: 0.5, h: 0.1, rotation: 0, variant: null } as Furniture, 0, still);
    return shadow;
  };
  try {
    assert.ok(far(at("pack:a:robot_vacuum")) < 0, "nothing where the robot stood");
    assert.ok(far(at("pack:a:robot_vacuum", true)) > 0.2, "a picture shows both");
    assert.equal(at("pack:wall:robot_vacuum").p.length, 0, "a dock on the wall has none");
    assert.equal(at("robot_vacuum").p.length, 0);
    // the robot's own lies round its middle, as wide as it is
    const own = new GeoBuffer();
    pushPackRobot(new GeoBuffer(), packItem("pack:a:robot_vacuum")!, 0.4, 0.5, 0.1, own);
    const plain = new GeoBuffer();
    pushRobotShadow(plain, 0.2);
    assert.equal(own.p.length, plain.p.length);
    assert.ok(Math.abs(far(own) - 0.26) < 0.02 && Math.abs(far(plain) - 0.26) < 0.02, `${far(own)} ${far(plain)}`);
  } finally {
    setPacks([]);
  }
});

test("a cover fills a small smart display, not just a sliver; a TV keeps its 4 cm margin (#799)", () => {
  // a 5″ display: 11 × 6.5 cm, a square cover
  const small = screenPictureSize(0.11, 0.065, 1);
  assert.ok(small.h > 0.055, `cover only ${small.h} m high`);
  assert.ok(small.w <= 0.11 && small.h <= 0.065);
  // a 55″ TV with a 16:9 picture: 4 cm off its height
  const tv = screenPictureSize(1.21, 0.68, 16 / 9);
  assert.ok(Math.abs(tv.h - 0.64) < 1e-9);
});

test("an open stair floats: nothing under its upper treads reaches the floor", () => {
  const f: Furniture = { id: "s", type: "stairs", x: 0, z: 0, rotation: 0, w: 1, d: 3.2, h: 2.75, variant: null, stair_open: true };
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  // under the back half (the upper treads) every point sits well above the floor
  let lowest = Infinity;
  for (let i = 0; i < buf.p.length; i += 3) if (buf.p[i + 2] < -0.5) lowest = Math.min(lowest, buf.p[i + 1]);
  assert.ok(lowest > 1, `lowest point under the upper treads at ${lowest}`);
  // the solid stair stands on the floor there
  const solid = new GeoBuffer();
  pushFurniture(solid, new LineBuffer(), new GeoBuffer(), { ...f, stair_open: false });
  let low2 = Infinity;
  for (let i = 0; i < solid.p.length; i += 3) if (solid.p[i + 2] < -0.5) low2 = Math.min(low2, solid.p[i + 1]);
  assert.equal(low2, 0);
});

test("a stair turning at the bottom: its first steps wind inside the bottom square, from the entry side", async () => {
  const { STAIR_WINDERS } = await import("./furniture.ts");
  const w = 1, d = 3.2, h = 2.75;
  const n = Math.round(h / 0.18);
  const rise = h / n;
  for (const turn of ["left", "right"] as const) {
    const f: Furniture = { id: "s", type: "stairs", x: 0, z: 0, rotation: 0, w, d, h, variant: null, stair_turn: turn };
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
    const at = (y: number) => {
      const out: number[][] = [];
      for (let i = 0; i < buf.p.length; i += 3) if (Math.abs(buf.p[i + 1] - y) < 1e-6) out.push([buf.p[i], buf.p[i + 2]]);
      return out;
    };
    // every winder's top lies in the bottom w × w square
    for (let k = 1; k <= STAIR_WINDERS; k++) assert.ok(at(rise * k).every(([, z]) => z >= d / 2 - w - 1e-6), `${turn}: winder ${k} outside the square`);
    // the first winder starts at the entry side: left = -x, right = +x
    const first = at(rise);
    const sx = turn === "left" ? -1 : 1;
    assert.ok(first.some(([x]) => Math.abs(x - (sx * w) / 2) < 1e-6), `${turn}: first winder not on the entry side`);
    // the top step still reaches the floor above at the back
    assert.ok(at(h).length > 0 && at(h).every(([, z]) => z < 0));
  }
});

test("a stair with a bottom landing: a flat square that many risers up, the flight climbing on from it", () => {
  const w = 1, d = 3.2, h = 2.75;
  const n = Math.round(h / 0.18);
  const rise = h / n;
  const f: Furniture = { id: "s", type: "stairs", x: 0, z: 0, rotation: 0, w, d, h, variant: null, stair_open: true, stair_landing: 3 };
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  const at = (y: number) => {
    const out: number[][] = [];
    for (let i = 0; i < buf.p.length; i += 3) if (Math.abs(buf.p[i + 1] - y) < 1e-6) out.push([buf.p[i], buf.p[i + 2]]);
    return out;
  };
  // the landing's top covers the bottom square at 3 risers
  const top = at(rise * 3);
  assert.ok(top.some(([x, z]) => Math.abs(x + w / 2) < 1e-6 && Math.abs(z - d / 2) < 1e-6), "landing reaches the front corner");
  assert.ok(top.some(([, z]) => Math.abs(z - (d / 2 - w)) < 1e-6), "landing ends where the flight starts");
  // no steps below it inside the square: nothing at 1 or 2 risers
  assert.equal(at(rise).length + at(rise * 2).length, 0);
  // the next step is the flight's first, behind the landing
  assert.ok(at(rise * 4).length > 0 && at(rise * 4).every(([, z]) => z <= d / 2 - w + 1e-6));
  assert.ok(at(h).length > 0);
});

test("a few steps up to a flat top: the last step runs on to the back", () => {
  const w = 1, d = 1.3, h = 0.55;
  const f: Furniture = { id: "s", type: "stairs", x: 0, z: 0, rotation: 0, w, d, h, variant: null, stair_top: 0.5 };
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  const topZ: number[] = [];
  for (let i = 0; i < buf.p.length; i += 3) if (Math.abs(buf.p[i + 1] - h) < 1e-6) topZ.push(buf.p[i + 2]);
  // the top reaches the back edge and is at least 0.5 m deep
  assert.ok(Math.abs(Math.min(...topZ) + d / 2) < 1e-6);
  assert.ok(Math.max(...topZ) - Math.min(...topZ) >= 0.5 - 1e-6);
});

test("a loft ladder stands steeply under its hatch: its foot lands well inside the hatch's length", () => {
  const f: Furniture = { id: "l", type: "loft_ladder", x: 0, z: 0, rotation: 0, w: 0.6, d: 1.1, h: 2.5, variant: null };
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  // the lowest points are the rails' feet: from the hinge end (z = -0.55) about 0.8 m on, about 72° from the floor
  let foot = -Infinity;
  for (let i = 0; i < buf.p.length; i += 3) if (buf.p[i + 1] < 0.01) foot = Math.max(foot, buf.p[i + 2]);
  const run = foot - (-0.55 + 0.06);
  assert.ok(run > 0.7 && run < 0.9, `foot ${run.toFixed(2)} m out`);
  assert.ok(foot <= 0.55);
});

// ---------------------------------------------------------------------------- spheres, lathes, rounded boxes (#4)

/** A pack item of one part filling the whole item, drawn at `size` (w, d, h) without a turn. */
function solo(part: PackItem["parts"][number], size: [number, number, number] = [1, 1, 1], mirror = false) {
  setPacks([{ id: "t.shapes", name: "Shapes", publisher: "t", items: [{ id: "solo", name: { en: "Solo" }, size: [1, 1, 1], parts: [part] }] }]);
  const buf = new GeoBuffer();
  const lines = new LineBuffer();
  const [w, d, h] = size;
  pushFurniture(buf, lines, new GeoBuffer(), { id: "s", type: "pack:t.shapes:solo", x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, mirror });
  const xs = buf.p.filter((_, i) => i % 3 === 0);
  const ys = buf.p.filter((_, i) => i % 3 === 1);
  const zs = buf.p.filter((_, i) => i % 3 === 2);
  const span = (v: number[]) => [Math.min(...v), Math.max(...v)];
  // the signed volume of a closed mesh (six times the volume) is positive when its faces point outwards
  return { buf, lines, volume: orientation(buf) / 6, x: span(xs), y: span(ys), z: span(zs) };
}

const FULL = { x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "pot" } as const;
const near1 = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;

test("a sphere fills its part box, squashed when the item is, and is a closed low-poly solid facing outwards", () => {
  const ball = solo({ shape: "sphere", ...FULL }, [2, 1, 0.5]);
  assert.ok(ball.buf.p.every(Number.isFinite));
  assert.ok(near1(ball.x[0], -1, 0.01) && near1(ball.x[1], 1, 0.01), `x ${ball.x}`);
  assert.ok(near1(ball.z[0], -0.5, 0.01) && near1(ball.z[1], 0.5, 0.01), `z ${ball.z}`);
  assert.ok(near1(ball.y[0], 0) && near1(ball.y[1], 0.5), `y ${ball.y}`);
  // an ellipsoid of 2 × 1 × 0.5 m holds π/6 · 1 m³; the low-poly one a little less
  const exact = (Math.PI / 6) * 2 * 1 * 0.5;
  assert.ok(ball.volume > exact * 0.85 && ball.volume <= exact, `volume ${ball.volume} of ${exact}`);
  assert.ok(ball.buf.count <= 160, `${ball.buf.count} triangles`);
  // mirrored it still faces outwards
  assert.ok(near1(solo({ shape: "sphere", ...FULL }, [2, 1, 0.5], true).volume, ball.volume, 1e-6));
});

test("a lathe turns its profile into a closed solid facing outwards, whichever way the profile is written", () => {
  // a straight profile at the part's edge is a (12-sided) cylinder: π · 0.5 · 0.25 · 0.8 m³ for 1 × 0.5 × 0.8 m
  const drum = solo({ shape: "lathe", ...FULL, profile: [[1, 0], [1, 1]] }, [1, 0.5, 0.8]);
  const exact = Math.PI * 0.5 * 0.25 * 0.8;
  assert.ok(drum.volume > exact * 0.9 && drum.volume <= exact, `volume ${drum.volume} of ${exact}`);
  assert.ok(near1(drum.y[0], 0) && near1(drum.y[1], 0.8) && near1(drum.x[1], 0.5, 1e-6) && near1(drum.z[1], 0.25, 0.01));
  // the same profile from the top down
  assert.ok(near1(solo({ shape: "lathe", ...FULL, profile: [[1, 1], [1, 0]] }, [1, 0.5, 0.8]).volume, drum.volume, 1e-9));
  // a vase: a foot, a belly and a narrow neck; mirrored it is the same solid
  const profile: [number, number][] = [[0, 0], [0.6, 0], [1, 0.4], [0.35, 0.9], [0.45, 1], [0, 1]];
  const vase = solo({ shape: "lathe", ...FULL, profile }, [0.3, 0.3, 0.5]);
  assert.ok(vase.volume > 0 && vase.volume < 0.3 * 0.3 * 0.5, `volume ${vase.volume}`);
  assert.ok(near1(solo({ shape: "lathe", ...FULL, profile }, [0.3, 0.3, 0.5], true).volume, vase.volume, 1e-9));
  // a bowl: up the outside, over the rim and down the inside: its hollow takes volume away from the full solid
  const full = solo({ shape: "lathe", ...FULL, profile: [[0, 0], [0.7, 0], [1, 1], [0, 1]] }).volume;
  const bowl = solo({ shape: "lathe", ...FULL, profile: [[0, 0], [0.7, 0], [1, 1], [0.9, 1], [0.6, 0.15], [0, 0.15]] }).volume;
  assert.ok(bowl > 0 && bowl < full * 0.5, `bowl ${bowl} of ${full}`);
  // at most 12 profile points stay low-poly: 11 bands of 12 quads and two caps
  const twelve = solo({ shape: "lathe", ...FULL, profile: Array.from({ length: 12 }, (_, i) => [0.5 + 0.04 * i, i / 11] as [number, number]) });
  assert.ok(twelve.buf.count <= 11 * 24 + 24, `${twelve.buf.count} triangles`);
});

test("a rounded box fills its part box with rounded edges; fully rounded it is a pill", () => {
  const box = 1.2 * 0.6 * 0.4;
  const soft = solo({ shape: "rbox", ...FULL }, [1.2, 0.6, 0.4]);
  assert.ok(near1(soft.x[0], -0.6) && near1(soft.x[1], 0.6) && near1(soft.z[1], 0.3) && near1(soft.y[1], 0.4), `${soft.x} ${soft.z} ${soft.y}`);
  // the default rounding (0.2 of the shortest side: 8 cm) shaves a little off the corners
  assert.ok(soft.volume < box && soft.volume > box * 0.9, `volume ${soft.volume} of ${box}`);
  const pill = solo({ shape: "rbox", ...FULL, round: 0.5 }, [1.2, 0.6, 0.4]);
  assert.ok(pill.volume < soft.volume && pill.volume > box * 0.6, `pill ${pill.volume}`);
  assert.ok(soft.buf.count <= 200, `${soft.buf.count} triangles`);
  assert.ok(near1(solo({ shape: "rbox", ...FULL }, [1.2, 0.6, 0.4], true).volume, soft.volume, 1e-9));
  // its outline follows the rounded corners
  assert.ok(solo({ shape: "rbox", ...FULL, edges: true }, [1.2, 0.6, 0.4]).lines.p.length / 6 === 16);
});

test("round parts keep their measures when the item grows, like the other fixed parts", () => {
  // a cabinet on four ball feet: the feet keep their size and their corners, the carcass stretches
  const foot = (x: number, z: number) => ({ shape: "sphere", x, z, w: 0.1, d: 0.1, y: 0, h: 0.1, color: "metal", fix: "wdh" }) as const;
  setPacks([{ id: "t.shapes", name: "Shapes", publisher: "t", items: [{ id: "cab", name: { en: "Cabinet" }, size: [0.5, 0.5, 0.5], parts: [{ shape: "rbox", x: 0, z: 0, w: 1, d: 1, y: 0.1, h: 0.9, color: "wood", round: 0.1 }, foot(-0.45, -0.45), foot(0.45, 0.45)] }] }]);
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { id: "c", type: "pack:t.shapes:cab", x: 0, z: 0, rotation: 0, w: 1, d: 1, h: 1, variant: null, entity: null, power: null });
  // the feet: everything below the carcass (5 cm), 5 cm wide each, in the corners of the larger item
  const low: number[][] = [];
  for (let i = 0; i < buf.p.length; i += 3) if (buf.p[i + 1] < 0.05 - 1e-6) low.push([buf.p[i], buf.p[i + 2]]);
  const xs = low.map((p) => p[0]);
  assert.ok(near1(Math.min(...xs), -0.5, 0.002) && near1(Math.max(...xs), 0.5, 0.002), `feet ${Math.min(...xs)}..${Math.max(...xs)}`);
  assert.ok(low.every(([x]) => Math.abs(Math.abs(x) - 0.475) <= 0.025 + 1e-6), "each foot stays 5 cm wide");
});

test("a pouffe (a sphere) and a planter (a lathe) cast a round shadow; a rounded box does not (#4)", async () => {
  const { roundFootprint } = await import("./furniture.ts");
  const part = { x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "fabric" } as const;
  setPacks([{ id: "g", name: "G", publisher: "G", items: [
    { id: "pouffe", name: { en: "Pouffe" }, size: [0.5, 0.5, 0.4], parts: [{ ...part, shape: "sphere" }] },
    { id: "planter", name: { en: "Planter" }, size: [0.5, 0.5, 0.6], parts: [{ ...part, shape: "lathe", profile: [[0.7, 0], [1, 1]] }] },
    { id: "cushion", name: { en: "Cushion" }, size: [0.5, 0.5, 0.2], parts: [{ ...part, shape: "rbox" }] },
  ] }]);
  try {
    assert.equal(roundFootprint({ type: "pack:g:pouffe" }), true);
    assert.equal(roundFootprint({ type: "pack:g:planter" }), true);
    assert.equal(roundFootprint({ type: "pack:g:cushion" }), false);
  } finally {
    setPacks([]);
  }
});

/** The vertex colours of an item as "r,g,b" strings, to compare two builds. */
function vertexColours(f: Furniture): string[] {
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  const out: string[] = [];
  for (let i = 0; i + 2 < buf.c.length; i += 3) out.push(`${buf.c[i].toFixed(4)},${buf.c[i + 1].toFixed(4)},${buf.c[i + 2].toFixed(4)}`);
  return out;
}

test("a colour role override recolours only that role's parts, and clearing it goes back to the theme (#12)", () => {
  const sofa: Furniture = { id: "s", type: "sofa", x: 0, z: 0, rotation: 0, w: 2, d: 0.9, h: 0.85, variant: null, entity: null, power: null };
  const theme = vertexColours(sofa);
  const red = vertexColours({ ...sofa, colors: { fabric: "#ff0000" } });
  assert.equal(red.length, theme.length);
  const changed = red.filter((c, i) => c !== theme[i]);
  assert.ok(changed.length > 0, "the fabric turns red");
  assert.ok(changed.every((c) => { const [r, g, b] = c.split(",").map(Number); return r > g * 2 && r > b * 2; }), "only red vertices changed");
  // the cushions (another role) and the wooden feet keep the theme colour
  assert.ok(red.some((c, i) => c === theme[i]), "other roles untouched");
  assert.deepEqual(vertexColours({ ...sofa, colors: {} }), theme, "an empty override is the theme");
  assert.deepEqual(vertexColours({ ...sofa, colors: null }), theme, "a cleared override is the theme");
});

test("pack items and the moving parts drawn apart (curtain, awning, fridge doors) take the item's role colours (#12)", () => {
  setPacks([PACK]);
  const wedge: Furniture = { id: "w", type: "pack:t.cars:wedge", x: 0, z: 0, rotation: 0, w: 2, d: 4, h: 1, variant: null, entity: null, power: null };
  const theme = vertexColours(wedge);
  const own = vertexColours({ ...wedge, colors: { body: "#00ff00" } });
  assert.ok(own.some((c, i) => c !== theme[i]), "the pack's body part turns green");
  assert.ok(own.some((c, i) => c === theme[i]), "its dark wheel keeps the theme");
  const colours = (draw: (buf: GeoBuffer) => void) => {
    const buf = new GeoBuffer();
    draw(buf);
    return buf.c.join(",");
  };
  const curtain = { id: "curtain", name: { en: "Curtain" }, size: [2.4, 0.15, 2.4], parts: [{ shape: "box", x: -0.25, z: 0, w: 0.5, d: 1, y: 0, h: 1, color: "fabric" }] } as unknown as PackItem;
  const at = { x: 0, z: 0, rotation: 0, w: 2.4, d: 0.15, h: 2.4, variant: null };
  assert.notEqual(colours((b) => pushPackMotion(b, curtain, "curtain", { ...at, colors: { fabric: "#ff0000" } }, 0, 0)), colours((b) => pushPackMotion(b, curtain, "curtain", at, 0, 0)));
  const awning = { x: 0, z: 0, rotation: 0, w: 3, d: 2, h: 0.3, variant: null };
  assert.notEqual(colours((b) => pushAwning(b, { ...awning, colors: { fabric: "#ff0000" } }, 2.5, 1)), colours((b) => pushAwning(b, awning, 2.5, 1)));
  const lamp = { x: 0, z: 0, rotation: 0, w: 2, d: 4, h: 1 };
  assert.notEqual(colours((b) => pushPackLamp(b, PACK.items[0], { ...lamp, colors: { body: "#00ff00" } }, 0, 0xffffff)), colours((b) => pushPackLamp(b, PACK.items[0], lamp, 0, 0xffffff)));
  const fridge = { x: 0, z: 0, rotation: 0, w: 0.9, d: 0.7, h: 1.8 };
  assert.notEqual(colours((b) => pushFridgeDoors(b, { ...fridge, colors: { body: "#00ff00" } }, 0, 0.5, 0.5)), colours((b) => pushFridgeDoors(b, fridge, 0, 0.5, 0.5)));
});

test("an item with its own role colours is drawn anew when the look changes; one without is not (#12)", () => {
  const f: Furniture = { id: "s", type: "sofa", x: 0, z: 0, rotation: 0, w: 2, d: 0.9, h: 0.85, variant: null, entity: null, power: null };
  assert.equal(hasOwnColours(f), false);
  assert.equal(hasOwnColours({ ...f, colors: {} }), false);
  assert.equal(hasOwnColours({ ...f, colors: { wood: "#8b5a2b" } }), true);
  assert.equal(hasOwnColours({ ...f, type: "waste_bin" }), true);
  // the light looks draw an own colour in full, the neon look toned down
  const neon = vertexColours({ ...f, colors: { fabric: "#3060c0" } });
  setLightLook(true);
  const light = vertexColours({ ...f, colors: { fabric: "#3060c0" } });
  setLightLook(false);
  assert.notDeepEqual(neon, light);
});

test("every built-in item lists exactly the roles its model is drawn in, moving parts included (#12)", () => {
  setPacks([]);
  const wrong: string[] = [];
  for (const type of FURNITURE_TYPES) {
    if (isLamp(type)) continue;
    const [w, d, h] = FURNITURE_SIZE[type];
    const f: Furniture = { id: "f", type, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null };
    const draw = (g: Furniture) => {
      const buf = new GeoBuffer();
      pushFurniture(buf, new LineBuffer(), new GeoBuffer(), g);
      if (type === "awning") pushAwning(buf, g, 2.5, 1);
      if (type === "fridge_smart") pushFridgeDoors(buf, g, 0, 0.5, 0.5);
      return buf.c.join(",");
    };
    const theme = draw(f);
    const used = COLOUR_ROLES.filter((role) => draw({ ...f, colors: { [role]: "#ff00ff" } }) !== theme);
    const listed = itemColourRoles(type);
    if (used.join() !== listed.join()) wrong.push(`${type}: [${used.map((r) => `"${r}"`).join(", ")}]`);
  }
  assert.deepEqual(wrong, [], "update BUILTIN_ROLES in colour-roles.ts");
});

/** The materials (#40) an item's geometry carries per vertex: the shader numbers, counted. */
function materialCounts(buf: GeoBuffer): Map<number, number> {
  const attr = buf.geometry().getAttribute("fp3dMat");
  const out = new Map<number, number>();
  if (!attr) return out;
  for (let i = 0; i < attr.count; i++) out.set(attr.getX(i), (out.get(attr.getX(i)) ?? 0) + 1);
  return out;
}

const MATT = 0;
const GLOSS = 1;
const FABRIC = 2;
const GLASS = 3;
const METAL = 4;
const RATTAN = 5;

test("each vertex carries its role's material for the realistic look; the colours stay exactly as before (#40)", () => {
  const sofa: Furniture = { id: "s", type: "sofa", x: 0, z: 0, rotation: 0, w: 2, d: 0.9, h: 0.85, variant: null, entity: null, power: null };
  const usual = new GeoBuffer();
  pushFurniture(usual, new LineBuffer(), new GeoBuffer(), sofa);
  const plain = materialCounts(usual);
  // fabric and cushions are fabric, the wooden feet matt
  assert.ok(plain.get(FABRIC)! > 0, "fabric");
  assert.ok(plain.get(MATT)! > 0, "matt feet");
  assert.equal(plain.has(RATTAN), false);
  assert.equal([...plain.values()].reduce((a, b) => a + b, 0), usual.p.length / 3, "one material per vertex");

  const rattan = new GeoBuffer();
  pushFurniture(rattan, new LineBuffer(), new GeoBuffer(), { ...sofa, materials: { fabric: "rattan" } });
  const woven = materialCounts(rattan);
  assert.ok(woven.get(RATTAN)! > 0, "the fabric role is rattan");
  assert.ok(woven.get(FABRIC)! > 0, "the cushions stay fabric");
  assert.ok(woven.get(FABRIC)! < plain.get(FABRIC)!);
  assert.equal(woven.get(MATT), plain.get(MATT), "the feet stay matt");
  // neon and the other looks never see materials: the same triangles in the same colours
  assert.deepEqual(rattan.c, usual.c);
  assert.deepEqual(rattan.p, usual.p);
});

test("a surface drawn without materials (walls, floors) carries none: matt, and its geometry is as before (#40)", () => {
  const buf = new GeoBuffer();
  pushPrism(buf, [[0, 0], [1, 0], [1, 1], [0, 1]], 0, 2.5, 0x223355, 0x334466);
  assert.equal(buf.geometry().getAttribute("fp3dMat"), undefined);
  // a matt item added to the buffer does not need one either
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { id: "t", type: "table", x: 0, z: 0, rotation: 0, w: 1.6, d: 0.9, h: 0.75, variant: null, entity: null, power: null });
  assert.equal(buf.geometry().getAttribute("fp3dMat"), undefined);
  // a metal one after the walls: the walls before it read matt
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { id: "r", type: "radiator", x: 0, z: 0, rotation: 0, w: 1, d: 0.1, h: 0.6, variant: null, entity: null, power: null });
  const counts = materialCounts(buf);
  assert.ok(counts.get(METAL)! > 0);
  assert.ok(counts.get(MATT)! >= 36, "walls and table matt");
});

test("pack parts take their roles' materials, a part's top its own role's; moving parts and lamps take them too (#40)", () => {
  const chair: PackItem = {
    id: "chair",
    name: { en: "Chair" },
    size: [0.5, 0.5, 0.9],
    parts: [{ shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.5, h: 0.1, color: "wood", top: "cushion" }],
  } as unknown as PackItem;
  setPacks([{ ...PACK, items: [...PACK.items, chair] }]);
  try {
    const f: Furniture = { id: "c", type: "pack:t.cars:chair", x: 0, z: 0, rotation: 0, w: 0.5, d: 0.5, h: 0.9, variant: null, entity: null, power: null };
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { ...f, materials: { wood: "metal", cushion: "glass" } });
    const counts = materialCounts(buf);
    // a box: 2 top triangles in the cushion's glass, the sides (and the bottom, above the floor) in the wood's metal
    assert.equal(counts.get(GLASS), 6);
    assert.ok(counts.get(METAL)! >= 24);
    const at = { x: 0, z: 0, rotation: 0, w: 2.4, d: 0.15, h: 2.4, variant: null };
    const curtain = { id: "curtain", name: { en: "Curtain" }, size: [2.4, 0.15, 2.4], parts: [{ shape: "box", x: -0.25, z: 0, w: 0.5, d: 1, y: 0, h: 1, color: "fabric" }] } as unknown as PackItem;
    const moving = new GeoBuffer();
    pushPackMotion(moving, curtain, "curtain", { ...at, materials: { fabric: "gloss" } }, 0, 0);
    assert.ok(materialCounts(moving).get(GLOSS)! > 0, "a curtain");
    const lamp = new GeoBuffer();
    pushPackLamp(lamp, PACK.items[0], { x: 0, z: 0, rotation: 0, w: 2, d: 4, h: 1, materials: { body: "metal" } }, 0, 0xffffff);
    assert.ok(materialCounts(lamp).get(METAL)! > 0, "a pack lamp");
    const doors = new GeoBuffer();
    pushFridgeDoors(doors, { x: 0, z: 0, rotation: 0, w: 0.9, d: 0.7, h: 1.8, materials: { body: "metal" } }, 0, 0.5, 0.5);
    assert.ok(materialCounts(doors).get(METAL)! > 0, "fridge doors");
    const awning = new GeoBuffer();
    pushAwning(awning, { x: 0, z: 0, rotation: 0, w: 3, d: 2, h: 0.3, variant: null, materials: { fabric: "rattan", body: "metal" } }, 2.5, 1);
    const shade = materialCounts(awning);
    assert.ok(shade.get(RATTAN)! > 0 && shade.get(METAL)! > 0, "an awning's cloth and cassette");
  } finally {
    setPacks([]);
  }
});

test("a pack item's own paint colour (#404) paints its body until the placed item has a colour of its own", () => {
  const painted: FurniturePack = {
    id: "t.paint",
    name: "Paint",
    publisher: "t",
    items: [
      {
        id: "car",
        name: { en: "Car" },
        size: [2, 4, 1],
        colors: { paint: "#a51c2c" },
        parts: [
          { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0.2, h: 0.5, color: "paint" },
          { shape: "box", x: 0, z: 0, w: 0.5, d: 0.5, y: 0.7, h: 0.3, color: "#1d1e21" },
        ],
      },
    ],
  };
  setPacks([painted]);
  try {
    const car: Furniture = { id: "c", type: "pack:t.paint:car", x: 0, z: 0, rotation: 0, w: 2, d: 4, h: 1, variant: null, entity: null, power: null };
    const own = vertexColours(car);
    // the same as a placed item painted that colour by hand, and different from another colour
    assert.deepEqual(own, vertexColours({ ...car, colors: { paint: "#a51c2c" } }));
    assert.notDeepEqual(own, vertexColours({ ...car, colors: { paint: "#2f63b5" } }));
    assert.ok(hasFixedColors(car.type) && hasOwnColours(car), "drawn anew on a look change");
    setPacks([{ ...painted, items: [{ ...painted.items[0], colors: undefined }] }]);
    assert.notDeepEqual(vertexColours(car), own, "without its own colour the paint follows the look");
  } finally {
    setPacks([]);
  }
});

test("a socket is drawn as thin as the plan says, not 5 cm deep (#1236)", () => {
  const socket = (d: number): Furniture => ({ id: "s", type: "wall_socket", x: 2, z: 0, rotation: 0, w: 0.085, d, h: 0.085, mount: 1.1, variant: null }) as Furniture;
  const depthOf = (f: Furniture) => {
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
    const zs: number[] = [];
    for (let i = 2; i < buf.p.length; i += 3) zs.push(buf.p[i]);
    return Math.max(...zs) - Math.min(...zs);
  };
  // the plate is 1.4 cm deep; with the recess and its holes a few millimetres stand in front of it
  const thin = depthOf(socket(0.014));
  assert.ok(thin < 0.03, `a 1.4 cm socket may not be ${thin.toFixed(3)} m deep`);
  // a socket made deeper by hand still gets its depth
  assert.ok(depthOf(socket(0.2)) > 0.19);
});

test("a poly part is one closed piece, turned outwards, as big as its outline: a plate, a side view along x and along z", () => {
  const part = (p: Partial<PackItem["parts"][number]>) => ({ x: 0, z: 0, w: 0.5, d: 0.5, y: 0, h: 0.2, color: "wood", ...p }) as PackItem["parts"][number];
  const item = (id: string, parts: PackItem["parts"]): PackItem => ({ id, name: { en: id }, size: [2, 4, 1], parts });
  setPacks([
    {
      id: "t.poly",
      name: { en: "Poly" },
      items: [
        // a triangle of half the box (1 m2), 0.2 m thick
        item("plate", [part({ shape: "poly", pts: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]] })]),
        // a sloped board seen from the side (0.4 m2 over 1 m x 0.8 m), 0.4 m thick
        item("side", [part({ shape: "poly", axis: "z", w: 0.5, d: 0.1, h: 0.8, pts: [[-0.5, -0.5], [0.5, 0], [0.5, 0.5], [-0.5, 0]] })]),
        // a square in the side view along x: 1 m x 0.5 m, 0.2 m thick
        item("across", [part({ shape: "poly", axis: "x", w: 0.1, d: 0.25, y: 0.1, h: 0.5, pts: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] })]),
        item("box", [part({ shape: "box" })]),
      ],
    } as unknown as FurniturePack,
  ]);
  // the signed volume of the triangles: positive when every face looks out (the right-hand rule, as the boxes)
  const volume = (type: string, extra: Partial<Furniture> = {}) => {
    const buf = new GeoBuffer();
    const lines = new LineBuffer();
    pushFurniture(buf, lines, new GeoBuffer(), { id: "f", type, x: 1, z: 2, rotation: 0, w: 2, d: 4, h: 1, variant: null, ...extra } as Furniture);
    let v = 0;
    for (let i = 0; i < buf.p.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = buf.p.slice(i, i + 9);
      v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
    }
    return { v, lines: lines.p.length / 6 };
  };
  const sign = Math.sign(volume("pack:t.poly:box").v);
  assert.equal(sign, 1);
  for (const extra of [{}, { rotation: 90 }, { mirror: true }, { rotation: 33, mirror: true }] as Partial<Furniture>[]) {
    const tag = JSON.stringify(extra);
    assert.ok(Math.abs(volume("pack:t.poly:plate", extra).v - 0.2) < 1e-6, `plate ${tag}`);
    assert.ok(Math.abs(volume("pack:t.poly:side", extra).v - 0.16) < 1e-6, `side ${tag}`);
    assert.ok(Math.abs(volume("pack:t.poly:across", extra).v - 0.1) < 1e-6, `across ${tag}`);
  }
  // no outline unless asked; with one: a plate's top and its upright edges, a side view's both faces and their links
  assert.equal(volume("pack:t.poly:plate").lines, 0);
  setPacks([{ id: "t.e", name: { en: "E" }, items: [item("plate", [part({ shape: "poly", edges: true, pts: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]] })]), item("side", [part({ shape: "poly", axis: "z", edges: true, pts: [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] })])] } as unknown as FurniturePack]);
  assert.equal(volume("pack:t.e:plate").lines, 6);
  assert.equal(volume("pack:t.e:side").lines, 12);
});

test("a turned part of a pack item stays inside a footprint of another shape (NeonPlan 3D #1462)", () => {
  // a winder tread across the corner of a 2.1 × 2.12 m stair, placed at 2.54 × 1.25 m
  const item: PackItem = {
    id: "winder",
    name: { en: "Winder" },
    size: [2.1, 2.12, 2.9],
    parts: [{ shape: "box", x: 0.2, z: 0.2, w: 0.58, d: 0.14, y: 0.3, h: 0.02, color: "wood", rot: 45 }],
  } as PackItem;
  setPacks([{ id: "t", name: "T", items: [item] } as unknown as FurniturePack]);
  const reach = (w: number, d: number): [number, number] => {
    const f: Furniture = { id: "f", type: "pack:t:winder", x: 0, z: 0, rotation: 0, w, d, h: 2.9, variant: null, entity: null, power: null };
    const b = new GeoBuffer();
    pushFurniture(b, new LineBuffer(), new GeoBuffer(), f, 0, true);
    let mx = 0;
    let mz = 0;
    for (let i = 0; i < b.p.length; i += 3) {
      mx = Math.max(mx, Math.abs(b.p[i]));
      mz = Math.max(mz, Math.abs(b.p[i + 2]));
    }
    return [mx, mz];
  };
  // at its own size the tread reaches the corner and no further
  const [x0, z0] = reach(2.1, 2.12);
  assert.ok(x0 <= 1.05 + 1e-6 && z0 <= 1.06 + 1e-6, `own size: ${x0}, ${z0}`);
  // stretched in x and squeezed in z it is stretched and squeezed with the stair
  const [x1, z1] = reach(2.54, 1.25);
  assert.ok(Math.abs(x1 - (x0 * 2.54) / 2.1) < 1e-6, `x ${x1}`);
  assert.ok(Math.abs(z1 - (z0 * 1.25) / 2.12) < 1e-6, `z ${z1}`);
  assert.ok(z1 <= 0.625 + 1e-6);
  setPacks([]);
});

test("every drawing of a turned pack part follows the item's stretch: glow, lamp and live parts; fixed parts keep their shape", async () => {
  const { pushPackLive } = await import("./furniture.ts");
  const part = (extra: object) => ({ shape: "box", x: 0, z: 0, w: 0.5, d: 0.1, y: 0, h: 0.5, color: "wood", rot: 45, ...extra });
  const item = (id: string, extra: object): PackItem => ({ id, name: { en: id }, size: [2, 2, 1], parts: [part(extra)] }) as PackItem;
  const items = [item("glow", { glow: true }), item("live", { bind: { kind: "level", slot: "x" } }), item("fixed", { fix: "wd", glow: true })];
  setPacks([{ id: "t", name: "T", items } as unknown as FurniturePack]);
  const extent = (buf: GeoBuffer): [number, number] => {
    let mx = 0;
    let mz = 0;
    for (let i = 0; i < buf.p.length; i += 3) {
      mx = Math.max(mx, Math.abs(buf.p[i]));
      mz = Math.max(mz, Math.abs(buf.p[i + 2]));
    }
    return [mx, mz];
  };
  const f = (w: number, d: number) => ({ x: 0, z: 0, rotation: 0, w, d, h: 1, mirror: false });
  const glow = (it: PackItem, w: number, d: number) => {
    const b = new GeoBuffer();
    pushPackGlow(b, it, f(w, d), 0, 0xffffff);
    return extent(b);
  };
  // 1 × 0.2 m turned by 45° in the item's own 2 × 2 m: 0.4243 each way; stretched to 4 × 1 m with the item: ×2 and ×0.5
  const k = ((0.5 * 2 * Math.SQRT1_2 + 0.1 * 2 * Math.SQRT1_2) / 2);
  const [gx, gz] = glow(items[0], 4, 1);
  assert.ok(Math.abs(gx - k * 2) < 0.02 && Math.abs(gz - k * 0.5) < 0.02, `glow ${gx}, ${gz}`);
  // a live part (the viewer moves it as a model of its own)
  const { liveKey } = await import("../live-parts.ts");
  const key = liveKey({ slot: "x", kind: "level" } as never);
  const lb = new GeoBuffer();
  assert.ok(pushPackLive(lb, new LineBuffer(), items[1], { ...f(4, 1), type: "pack:t:live" } as never, key), "a live model");
  const [lx, lz] = extent(lb);
  assert.ok(lx > lz * 2, `a live part is stretched with the item: ${lx}, ${lz}`);
  // a part with a fixed measure turns as it is, whatever the stretch
  const [fx, fz] = glow(items[2], 4, 1);
  assert.ok(Math.abs(fx - fz) < 0.02, `a fixed part keeps its shape: ${fx}, ${fz}`);
  setPacks([]);
});

test("the water of a bath and a washbasin stands a few millimetres above the surface beside it (no flicker, NeonPlan 3D #1465)", () => {
  const ys = (type: string, w: number, d: number, h: number) => {
    const b = new GeoBuffer();
    pushFurniture(b, new LineBuffer(), new GeoBuffer(), { id: "f", type, x: 0, z: 0, rotation: 0, w, d, h, variant: null } as Furniture, 0);
    const out = new Set<number>();
    for (let i = 1; i < b.p.length; i += 3) out.add(Math.round(b.p[i] * 1000) / 1000);
    return out;
  };
  const bath = ys("bathtub", 1.7, 0.75, 0.55);
  assert.ok(bath.has(0.536), "the water's top 6 mm above the tub's own top inside the rim (0.53)");
  assert.ok(bath.has(0.53));
  const basin = ys("washbasin", 0.6, 0.45, 0.85);
  assert.ok(basin.has(0.856), "the basin's water 6 mm above its top");
});

test("a shower has panes one sees, in a metal frame, and its head hangs on its pole (#869)", () => {
  const f: Furniture = { id: "s", type: "shower", x: 0, z: 0, rotation: 0, w: 0.9, d: 0.9, h: 2, variant: null };
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  const mat = buf.geometry().getAttribute("fp3dMat");
  const count = (id: number) => (mat.array as Float32Array).filter((m) => m === id).length / 3;
  assert.equal(count(3), 24, "two panes of glass");
  assert.ok(count(4) > 100, "the frame, the pole, its arm and the head");
  // between the pole (6 cm from the corner) and the head there is something at the height of the arm
  let arm = false;
  for (let i = 0; i < buf.p.length && !arm; i += 9) {
    const xs = [buf.p[i], buf.p[i + 3], buf.p[i + 6]], ys = [buf.p[i + 1], buf.p[i + 4], buf.p[i + 7]];
    arm = Math.min(...xs) < -0.35 && Math.max(...xs) > -0.2 && Math.min(...ys) > 1.9;
  }
  assert.ok(arm);
});

test("a stair's handrail is a rail on posts, not a line, on a straight stair and on a U-stair (#869)", () => {
  for (const type of ["stairs", "stairs_u"]) {
    const f: Furniture = { id: "s", type, x: 0, z: 0, rotation: 0, w: type === "stairs" ? 0.9 : 1.9, d: 3, h: 2.7, variant: null };
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
    // the rail's faces: long ones that rise with the flight, 5 cm wide
    let rail = 0;
    for (let i = 0; i < buf.p.length; i += 9) {
      const y = [1, 4, 7].map((k) => buf.p[i + k]), z = [2, 5, 8].map((k) => buf.p[i + k]);
      if (Math.max(...y) - Math.min(...y) > 0.6 && Math.max(...z) - Math.min(...z) > 0.6) rail++;
    }
    assert.ok(rail >= 8, `${type}: ${rail} slanting faces`);
  }
});

test("a coat rack has coats and shoes: seen from the front it is no bare board (#869)", () => {
  const f: Furniture = { id: "c", type: "coat_rack", x: 0, z: 0, rotation: 0, w: 1, d: 0.35, h: 1.9, variant: null };
  const buf = new GeoBuffer();
  pushFurniture(buf, new LineBuffer(), new GeoBuffer(), f);
  const mat = buf.geometry().getAttribute("fp3dMat").array as Float32Array;
  assert.ok(mat.filter((m) => m === 2).length > 100, "cloth");
  for (let i = 0; i < buf.p.length; i += 3) assert.ok(Math.abs(buf.p[i]) < 0.53 && Math.abs(buf.p[i + 2]) < 0.2 && buf.p[i + 1] < 1.901, "it stays within its place");
});

test("a tree of many round clumps casts a round, soft shadow; a box with round feet does not (#869)", async () => {
  const { pushFurniture, roundFootprint } = await import("./furniture.ts");
  const { GeoBuffer, LineBuffer } = await import("./geo.ts");
  const clump = (x: number, z: number) => ({ shape: "sphere" as const, x, z, w: 0.5, d: 0.5, y: 0.5, h: 0.4, color: "leaf" });
  const trunk = { shape: "cyl" as const, x: 0, z: 0, w: 0.08, d: 0.08, y: 0, h: 0.6, color: "wood" };
  const crown = [clump(0, 0), clump(0.25, 0), clump(-0.25, 0), clump(0, 0.25), clump(0, -0.25)];
  const foot = (x: number, z: number) => ({ shape: "cyl" as const, x, z, w: 0.1, d: 0.1, y: 0, h: 0.1, color: "wood" });
  setPacks([{ id: "g", name: "G", publisher: "G", items: [
    { id: "tree", name: { en: "Tree" }, size: [2.6, 2.6, 3], parts: [trunk, ...crown] },
    { id: "chest", name: { en: "Chest" }, size: [1, 1, 1], parts: [{ shape: "box" as const, x: 0, z: 0, w: 1, d: 1, y: 0.1, h: 0.9, color: "wood" }, foot(-0.4, -0.4), foot(0.4, 0.4)] },
  ] }] as never);
  try {
    assert.equal(roundFootprint({ type: "pack:g:tree" }), true);
    assert.equal(roundFootprint({ type: "pack:g:chest" }), false);
    const shadow = new GeoBuffer();
    pushFurniture(new GeoBuffer(), new LineBuffer(), shadow, { id: "t", type: "pack:g:tree", x: 0, z: 0, w: 2.6, d: 2.6, h: 3, rotation: 0, variant: null } as Furniture, 0);
    const dark = Math.min(...shadow.c);
    let wide = 0;
    for (let i = 0; i < shadow.p.length; i += 3) {
      const r = Math.hypot(shadow.p[i]!, shadow.p[i + 2]!);
      assert.ok(r < 1.5, "no corners");
      if (shadow.c[i]! < dark + 1e-6) wide = Math.max(wide, r);
    }
    assert.ok(wide < 0.5, `dark round the trunk only: ${wide}`);
  } finally {
    setPacks([]);
  }
});

test("a stair takes its own colour for the steps, the risers and the handrail; without one it is as it was (#923)", () => {
  const draw = (type: "stairs" | "stairs_u", colors?: Furniture["colors"], variant: string | null = null) => {
    const [w, d, h] = FURNITURE_SIZE[type];
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { id: "s", type, x: 0, z: 0, rotation: 0, w, d, h, variant, entity: null, power: null, colors } as Furniture);
    return buf;
  };
  for (const type of ["stairs", "stairs_u"] as const) {
    const plain = draw(type);
    assert.deepEqual(draw(type, { wood: "#885522" }).p, plain.p, "one colour: the same shape");
    const three = draw(type, { wood: "#885522", white: "#ffffff", dark: "#0000ff" });
    assert.ok(three.p.length > plain.p.length, "a board over each riser");
    const own = (c: number[]) => {
      const seen = new Set<string>();
      for (let i = 0; i < c.length; i += 3) {
        const [r, b] = [c[i] % 2, c[i + 2] % 2];
        seen.add(b > 3 * r ? "rail" : r > 2 * b ? "step" : "riser");
      }
      return seen;
    };
    assert.deepEqual([...own(three.c)].sort(), ["rail", "riser", "step"]);
  }
});

test("a screen that is off is near black where real colours show, unless its glass has a colour; Neon keeps its own (#923)", async () => {
  const { setTrueColours, setWallTints, WALL_TINT } = await import("./palette.ts");
  const PC = { id: "t.pc", name: "PC", publisher: "t", items: [{ id: "monitor", name: { en: "Monitor" }, size: [0.6, 0.1, 0.4], parts: [{ shape: "box", x: 0, z: 0, w: 1, d: 0.5, y: 0, h: 1, color: "glass", screen: true }] }] } as unknown as FurniturePack;
  const brightest = (type: string, colors?: Furniture["colors"]) => {
    const [w, d, h] = [0.6, 0.1, 0.4];
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { id: "s", type, x: 0, z: 0, rotation: 0, w, d, h, variant: null, entity: null, power: null, colors } as Furniture);
    return Math.max(...buf.c.map((v) => v % WALL_TINT));
  };
  setPacks([PC]);
  try {
    const neon = brightest("pack:t.pc:monitor");
    setLightLook(true);
    setWallTints(true);
    setTrueColours(true);
    assert.ok(brightest("pack:t.pc:monitor") < 0.02, String(brightest("pack:t.pc:monitor")));
    assert.ok(brightest("pack:t.pc:monitor", { glass: "#ffffff" }) > 0.3, "a colour chosen for the glass wins");
    setWallTints(false);
    setTrueColours(false);
    setLightLook(false);
    assert.equal(brightest("pack:t.pc:monitor"), neon);
  } finally {
    setWallTints(false);
    setTrueColours(false);
    setLightLook(false);
    setPacks([]);
  }
});

test("the drain gully and the unvented cylinders have parts that take a colour (#923)", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["amluto.outdoor-hardscape/outdoor/drain_gully_grid", ...[150, 210, 300].map((n) => `amluto.devices/heating/hot_water_cylinder_unvented_${n}`)]) {
    const item = JSON.parse(readFileSync(new URL(`../../../packs/${f}.json`, import.meta.url), "utf-8")) as { parts: { finish?: string }[] };
    assert.ok(item.parts.some((p) => p.finish), f);
  }
});

test("a stair keeps its chosen colours in the looks that map every other colour, a stair of the kit too; a table does not (#927)", async () => {
  const { CHOSEN_MARK, WALL_TINT } = await import("./palette.ts");
  const parts = [{ shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, finish: "wood", color: "wood" }];
  const item = (id: string, kit?: object) => ({ id, name: { en: id }, size: [1, 1, 1], parts, ...(kit ? { kit } : {}) });
  setPacks([{ id: "t.st", name: "S", publisher: "t", items: [item("kit", { id: "stairs", v: 1 }), item("box")] } as unknown as FurniturePack]);
  const marks = (type: string, colors?: Furniture["colors"]) => {
    const buf = new GeoBuffer();
    pushFurniture(buf, new LineBuffer(), new GeoBuffer(), { id: "s", type, x: 0, z: 0, rotation: 0, w: 1, d: 2, h: 2.6, variant: null, entity: null, power: null, colors } as Furniture);
    return new Set(buf.c.map((v) => Math.floor(v / WALL_TINT + 0.25)));
  };
  try {
    // Neon, then the light looks (Day and High contrast)
    for (const light of [false, true]) {
      setLightLook(light);
      for (const type of ["stairs", "stairs_u", "pack:t.st:kit"]) {
        assert.ok(marks(type, { wood: "#4a2c18" }).has(CHOSEN_MARK), `${type} ${light}`);
        assert.ok(!marks(type).has(CHOSEN_MARK), `${type} without a colour follows the look`);
      }
      assert.ok(!marks("pack:t.st:box", { wood: "#4a2c18" }).has(CHOSEN_MARK));
    }
  } finally {
    setLightLook(false);
    setPacks([]);
  }
});
