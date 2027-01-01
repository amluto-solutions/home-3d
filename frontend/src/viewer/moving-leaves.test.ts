// Doors, windows and garage doors that slide, fold or part: shut they fill their opening and stay in their wall, open they
// clear it, each to its own side.

import assert from "node:assert/strict";
import { test } from "node:test";
import { openingEntities } from "../devices.ts";
import { openingSymbol } from "../geometry/opening-symbol.ts";
import { shapeHead, windowShape } from "../geometry/window-shape.ts";
import { leafCount, OPENING_ACTIONS, OPENING_PRESETS, openingAction, openingPreset, type Opening } from "../model.ts";
import { OPENING_CARDS, openingCardOf, openingCardPatch } from "../opening-cards.ts";
import type { OpeningInfo } from "./build.ts";
import { ALWAYS } from "./geo.ts";
import { buildOpeningParts, CLOSED, type OpeningState } from "./openings.ts";

const BASE: Opening = { id: "o", room_id: "r", edge: 0, offset: 2, width: 2.4, type: "window", sill: 0, height: 2.1, hinge: "left", leaves: 1, swing: "in", cover: null, contact: null, contact2: null, tilt: null };
const info = (o: Partial<Opening>): OpeningInfo => {
  const opening = { ...BASE, ...o } as Opening;
  return { opening, bucket: 0, start: [0, 0], axis: [1, 0], width: opening.width, toRoom: [0, 1], faceRoom: 0.12, faceOut: 0.12, sill: opening.sill, top: opening.sill + opening.height, hingeAtStart: opening.hinge !== "right", exterior: true, ...(windowShape(opening) ? { head: shapeHead(opening, opening.width, true)!.map(([x, y]) => [x, y]) } : {}) } as OpeningInfo;
};
type Range = { min: number[]; max: number[]; n: number };
function range(g: { getAttribute(n: string): { array: ArrayLike<number> } | undefined } | null | undefined): Range {
  const r: Range = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], n: 0 };
  const a = g?.getAttribute("position")?.array ?? [];
  for (let i = 0; i < a.length; i++) {
    assert.ok(Number.isFinite(a[i]!), "a point without a place");
    r.min[i % 3] = Math.min(r.min[i % 3]!, a[i]!);
    r.max[i % 3] = Math.max(r.max[i % 3]!, a[i]!);
    r.n++;
  }
  return r;
}
const draw = (o: Partial<Opening>, st: Partial<OpeningState> = {}, cut = Infinity) => {
  const p = buildOpeningParts([info(o)], new Map([["o", { ...CLOSED, sensed: true, ...st }]]), cut) as unknown as Record<string, never>;
  return { frames: range(p.frames), glass: range(p.glass) };
};
const KINDS: Partial<Opening>[] = [];
for (const [type, actions] of Object.entries(OPENING_ACTIONS)) for (const action of actions) for (const leaves of [1, 2] as const) KINDS.push({ type: type as Opening["type"], action, leaves, width: type === "door" ? 1.6 : 2.4 });

test("every kind that moves is drawn shut and open, and shut it stays in its wall", () => {
  for (const o of KINDS) {
    const label = `${o.type} ${o.action} ${o.leaves}`;
    const shut = draw(o, o.type === "garage" ? { cover: 1 } : {});
    const open = draw(o, o.type === "garage" ? { cover: 0 } : { open: 1, open2: 1 });
    assert.ok(shut.frames.n > 0 && open.frames.n > 0, label);
    // a barn door and the rail of a side-sliding door are on the wall, not in it
    if (o.action === "barn" || o.action === "side_slide") continue;
    assert.ok(shut.frames.min[0]! > -0.09 && shut.frames.max[0]! < o.width! + 0.09, `${label} along the wall`);
    assert.ok(Math.max(Math.abs(shut.frames.min[2]!), Math.abs(shut.frames.max[2]!)) < 0.24, `${label} across the wall`);
  }
});

test("with cut walls nothing of them stands above the cut without folding away with its wall", () => {
  for (const o of KINDS) for (const open of [0, 0.03, 0.4, 1]) {
    const i = info({ ...o, ...(o.type === "window" ? { sill: 0.4, height: 1.6 } : {}) });
    const parts = buildOpeningParts([i], new Map([["o", { ...CLOSED, sensed: true, ...(o.type === "garage" ? { cover: 1 - open } : { open, open2: open }) }]]), 1.2);
    for (const g of [parts.frames, parts.glass]) {
      const pos = g?.getAttribute("position");
      const fold = g?.getAttribute("fold");
      let n = 0;
      for (let k = 0; k < (pos?.count ?? 0); k++) if (pos!.getY(k) > 1.2 + 1e-6 && fold!.getX(k) === ALWAYS) n++;
      assert.equal(n, 0, `${o.type} ${o.action} ${o.leaves} at ${open}`);
    }
  }
});

test("sliding panels clear the opening from the side they open to, or from the middle", () => {
  const glass = (o: Partial<Opening>, open: number) => draw({ action: "slide", ...o }, { open, open2: open }).glass;
  assert.ok(glass({}, 0).max[0]! > 2.2);
  assert.ok(glass({}, 1).max[0]! < 1.3, "two panels behind each other at the left");
  assert.ok(glass({ hinge: "right" }, 1).min[0]! > 1.1, "at the right");
  assert.ok(glass({ leaf_count: 4 }, 1).max[0]! < 0.75, "four narrow panels leave more room");
  const two = glass({ leaves: 2 }, 1);
  assert.ok(two.min[0]! < 0.2 && two.max[0]! > 2.2, "a stack at each side");
});

test("one sensor moves both halves, a second one its own half", () => {
  // the free edge of the right half, seen by its pull beside the middle
  const shutThere = (st: Partial<OpeningState>, contact2: string | null) => {
    const p = buildOpeningParts([info({ action: "pocket", type: "door", leaves: 2, width: 1.6, contact2 })], new Map([["o", { ...CLOSED, sensed: true, ...st }]]), Infinity).frames!.getAttribute("position");
    for (let i = 0; i < p.count; i++) if (p.getX(i) > 0.81 && p.getX(i) < 0.9 && p.getY(i) < 1.5) return true;
    return false;
  };
  assert.equal(shutThere({ open: 1 }, null), false);
  assert.equal(shutThere({ open: 1, open2: 0 }, "binary_sensor.b"), true);
});

test("a bifold folds to the side it is told, a top-hung window and side-hinged garage doors go out", () => {
  const z = (o: Partial<Opening>, st: Partial<OpeningState>) => draw(o, st).frames;
  assert.ok(z({ action: "fold", swing: "in" }, { open: 1 }).max[2]! > 0.5);
  assert.ok(z({ action: "fold", swing: "out" }, { open: 1 }).min[2]! < -0.5);
  assert.ok(z({ action: "awning", sill: 0.9, height: 1.2 }, { open: 1 }).min[2]! < -0.5);
  assert.ok(z({ type: "garage", action: "side_hinged" }, { cover: 0 }).min[2]! < -1);
  assert.ok(z({ type: "garage", action: "side_slide" }, { cover: 0 }).max[2]! > 1.5);
});

test("the upper half of a stable door opens alone", () => {
  const halves = draw({ type: "door", action: "stable", width: 0.9, contact: "binary_sensor.low", contact2: "binary_sensor.top" }, { open: 0, open2: 1 }).frames;
  const both = draw({ type: "door", action: "stable", width: 0.9, contact: "binary_sensor.low", contact2: "binary_sensor.top" }, { open: 1, open2: 1 }).frames;
  assert.ok(halves.max[2]! > 0.7 && both.max[2]! > 0.7);
  const low = draw({ type: "door", action: "stable", width: 0.9, contact: "binary_sensor.low", contact2: "binary_sensor.top" }, { open: 1, open2: 0 }).frames;
  assert.ok(low.max[2]! > 0.7);
});

test("an arched door and window stay under their arch", () => {
  for (const o of [{ type: "door", width: 0.95, height: 2.3, shape: "arch" }, { type: "door", width: 0.95, height: 2.3, shape: "arch", style: "glass" }, { type: "window", width: 1.2, height: 1.6, sill: 0.8, shape: "arch" }] as Partial<Opening>[]) {
    const r = draw(o).frames;
    assert.ok(r.n > 0 && r.max[1]! < (o.sill ?? 0) + o.height! + 0.03);
  }
  assert.equal(windowShape({ ...BASE, type: "garage", shape: "arch" }), null, "a garage door has none");
  assert.equal(windowShape({ ...BASE, type: "door", shape: "round" }), null, "no door is round");
});

test("each leaf of an arched double door opens by itself, at its own side", () => {
  const o: Partial<Opening> = { type: "door", width: 1.6, height: 2.3, shape: "arch", leaves: 2, contact: "binary_sensor.a", contact2: "binary_sensor.b" };
  for (const style of [null, "glass"] as const) {
    const shut = draw({ ...o, style }).frames;
    assert.ok(shut.max[2]! < 0.2 && shut.max[1]! < 2.33 && shut.min[0]! > -0.03 && shut.max[0]! < 1.63);
    for (const st of [{ open: 1 }, { open2: 1 }, { open: 1, open2: 1 }]) assert.ok(draw({ ...o, style }, st).frames.max[2]! > 0.75, JSON.stringify(st));
  }
});

test("a round window is made about its own middle", () => {
  const round = OPENING_CARDS.find((c) => c.id === "window_round")!;
  const p = { ...BASE, ...openingCardPatch({ ...BASE, sill: 0.9, width: 1.2, height: 1.4 }, round, 2.5) };
  assert.deepEqual([p.width, p.height, p.sill], [0.8, 0.8, 1.2]);
  assert.equal(openingCardPatch({ ...p, width: 1.5 }, round, 2.5).width, undefined, "one that is round keeps its size");
});

test("a card sets its kind, shows it again and leaves nothing behind", () => {
  const starts: Opening[] = [BASE, { ...BASE, type: "door", width: 0.9, height: 2.05 }, { ...BASE, sill: 0.9, height: 1.3, width: 1.2 }, { ...BASE, type: "garage" }];
  for (const from of starts)
    for (const a of OPENING_CARDS) {
      const one = { ...from, ...openingCardPatch(from, a, 2.5) } as Opening;
      assert.equal(openingCardOf(one).id, a.id, `${from.type} to ${a.id}`);
      for (const b of OPENING_CARDS) {
        const two = { ...one, ...openingCardPatch(one, b, 2.5) } as Opening;
        assert.equal(openingCardOf(two).id, b.id, `${a.id} to ${b.id}`);
        assert.equal(openingAction(two), b.action ?? null, `${a.id} to ${b.id}: how it moves`);
      }
    }
  for (const p of ["sliding_glass", "bifold_glass"] as const) assert.equal(openingPreset({ ...BASE, ...OPENING_PRESETS[p] } as Opening), p);
});

test("panels: at least two, even from the middle, and words of another type are ignored", () => {
  assert.equal(leafCount({ ...BASE, action: "slide" }), 2);
  assert.equal(leafCount({ ...BASE, action: "slide", leaves: 2, leaf_count: 5 }) % 2, 0);
  assert.ok(leafCount({ ...BASE, action: "fold", leaf_count: 99 }) <= 8);
  assert.equal(openingAction({ ...BASE, action: "barn" }), null, "a window is no barn door");
  assert.equal(openingAction({ ...BASE, action: "something_new" }), null);
});

test("the plan draws what slides and folds in its own way", () => {
  const at = (o: Partial<Opening>) => openingSymbol({ ...BASE, ...o } as Opening, 2.4, 0.12, 0.12, true);
  assert.equal(at({}), null);
  assert.equal(at({ action: "sash" }), null, "a sash window is a window on the plan");
  assert.equal(at({ action: "slide", leaf_count: 3 })!.lines.length, 3);
  assert.equal(at({ action: "fold", leaves: 2, leaf_count: 6 })!.lines.length, 6);
  const pocket = at({ type: "door", action: "pocket" })!;
  assert.ok(pocket.dashed[0]!.some(([k]) => k < -2), "into the wall beside it");
});

test("what a kind cannot do is silent: a fixed window does not open, sliding panels do not tilt", () => {
  const hass = { states: { "binary_sensor.a": { entity_id: "binary_sensor.a", state: "on", attributes: {} } } } as never;
  const of = (o: Partial<Opening>) => openingEntities(hass, [{ id: "f", name: "F", rooms: [], openings: [{ ...BASE, contact: "binary_sensor.a", tilt: "binary_sensor.a", window: "cover.w", lock: "lock.l", ...o }] } as never]).get("o")!;
  const fixed = of({ action: "fixed" });
  assert.deepEqual([fixed.contact, fixed.tilt, fixed.lock, fixed.motor], [null, null, null, undefined]);
  assert.equal(of({ action: "slide" }).tilt, null);
  assert.equal(of({ action: "slide" }).contact, "binary_sensor.a");
  assert.equal(of({ action: "awning" }).tilt, "binary_sensor.a");
});

test("a stable door with a sensor on its upper half only keeps the lower half shut", () => {
  const p = buildOpeningParts([info({ type: "door", action: "stable", width: 0.9, contact2: "binary_sensor.top" })], new Map([["o", { ...CLOSED, open: 0.5, open2: 1 }]]), Infinity).frames!.getAttribute("position");
  let low = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 1) low = Math.max(low, p.getZ(i));
  assert.ok(low < 0.25, String(low));
});

test("another size of window starts with its own number of panels, and a barn door is of wood inside the house too", () => {
  const card = OPENING_CARDS.find((c) => c.id === "window_slide")!;
  assert.equal(openingCardPatch({ ...BASE, action: "slide", leaf_count: 5 }, card, 2.5).leaf_count, null);
  const colours = (o: Partial<Opening>) => Array.from(buildOpeningParts([{ ...info({ type: "door", action: "barn", width: 0.9, ...o }), exterior: false }], new Map([["o", { ...CLOSED, sensed: true }]]), Infinity).frames!.getAttribute("color").array).join();
  assert.notEqual(colours({ leaf_finish: "wood" }), colours({}));
});

test("a side-sliding door closes straight across its opening", () => {
  const p = buildOpeningParts([info({ type: "garage", action: "side_slide" })], new Map([["o", { ...CLOSED, cover: 1 }]]), Infinity).frames!.getAttribute("position");
  for (let i = 0; i < p.count; i++) assert.ok(p.getZ(i) < 0.24, "nothing of it stands in the garage while shut");
});

test("a stable door stands at its own angle, whichever of its halves has a sensor", () => {
  const reach = (o: Partial<Opening>, st: Partial<OpeningState>) => draw({ type: "door", action: "stable", width: 0.9, open_angle: 45, ...o }, st).frames.max[2]!;
  const both = reach({ contact: "binary_sensor.low", contact2: "binary_sensor.top" }, { open: 1, open2: 1 });
  assert.ok(Math.abs(reach({ contact2: "binary_sensor.top" }, { open: 0.5, open2: 1, sensed: false }) - both) < 0.06);
  assert.ok(Math.abs(reach({ contact: "binary_sensor.low" }, { open: 0.5, sensed: false }) - both) < 0.06, "its sensor does not answer");
  assert.ok(Math.abs(reach({}, { open: 0.5, open2: 0, sensed: false }) - both) < 0.06);
});
