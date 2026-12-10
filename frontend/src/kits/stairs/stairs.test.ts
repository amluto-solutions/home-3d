// The stair kit (#596): riser maths, the Approved Document K hints, a valid recipe for every shape, the opening cut.

import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_KIT_PARTS, MAX_KIT_SYMBOLS, MAX_OPENING_POINTS, MAX_OPENINGS, MAX_POLY_POINTS } from "../../item-format.ts";
import { RecipeBuilder, ringArea2 } from "../recipe.ts";
import { stairKit } from "./index.ts";
import { riserCount, stairLayout, STAIR_SHAPES, type LayoutInput } from "./layout.ts";
import { stairDefaults, type StairParams } from "./params.ts";
import { pitch, stairRules, type RuleInput } from "./rules.ts";

const ctx = { floorToFloor: 2.6, ceiling: 2.4 };

/** A stair of `shape` (its own defaults) with `more` on top. */
function params(shape: string, more: Partial<StairParams> = {}): StairParams {
  let p = { ...stairKit.defaults(ctx), shape } as Record<string, unknown>;
  p = stairKit.changed?.(p as never, "shape") ?? p;
  return stairKit.normalize({ ...p, ...more } as never, ctx) as unknown as StairParams;
}

const build = (shape: string, more: Partial<StairParams> = {}) => stairKit.generate(params(shape, more) as never, ctx);

const warns = (shape: string, more: Partial<StairParams> = {}) => (build(shape, more).hints ?? []).filter((h) => h.level === "warn").map((h) => h.key);

test("risers: the fewest of at most 200 mm, or the count asked for", () => {
  assert.equal(riserCount(2.6), 13);
  assert.equal(riserCount(2.61), 14);
  assert.equal(riserCount(2.6, 14), 14);
  assert.equal(riserCount(0.1), 2, "at least two");
  const l = stairLayout({ ...(stairDefaults(ctx) as unknown as LayoutInput) });
  assert.equal(l.risers, 13);
  assert.ok(Math.abs(l.riser * l.risers - 2.6) < 1e-9, "the risers add up to the rise");
  // a straight flight has one tread fewer than risers (the floor above is the last step)
  assert.equal(l.steps.length, 12);
});

test("the plan height is the default rise, and every default is inside the rules", () => {
  const p = stairDefaults({ floorToFloor: 2.75 });
  assert.equal(p.rise, 2.75);
  assert.deepEqual(warns("straight"), []);
  assert.ok(pitch(0.2, 0.25) < (42 * Math.PI) / 180);
});

test("Approved Document K hints: rise, going, 2R+G, pitch, headroom, handrail, gaps", () => {
  const base: RuleInput = { shape: "straight", going: 0.22, nosing: 0.02, headroom: 2, rail: 0.9, railing: "right", openRisers: false, thickness: 0.032, landing: 0, width: 0.86, spindleGap: 0.09 };
  const layout = (rise: number, n: number) => stairLayout({ ...(stairDefaults(ctx) as unknown as LayoutInput), rise, risers: n });
  const keys = (p: RuleInput, rise = 2.6, n = 12) => stairRules(p, layout(rise, n)).filter((h) => h.level === "warn").map((h) => h.key);
  // 2.6 m in 12 risers: 216.7 mm, steep at a 220 mm going
  assert.deepEqual(keys(base), ["pitch"]);
  assert.ok(keys(base, 2.6, 11).includes("rise"), "236 mm risers are too high");
  assert.ok(keys({ ...base, going: 0.2 }).includes("going"));
  assert.ok(keys({ ...base, going: 0.35 }, 2.6, 14).includes("two_r_g"));
  assert.ok(keys({ ...base, headroom: 1.8 }).includes("headroom_loft"));
  assert.ok(!keys({ ...base, headroom: 1.9 }).includes("headroom_loft"), "1.9 m in a loft is a hint, not a warning");
  assert.ok(keys({ ...base, railing: "none" }).includes("no_rail"));
  assert.ok(keys({ ...base, rail: 0.85 }).includes("rail"));
  assert.ok(keys({ ...base, width: 1.1 }).includes("rail_both"));
  assert.ok(keys({ ...base, spindleGap: 0.12 }).includes("gap"));
  assert.ok(keys({ ...base, openRisers: true, thickness: 0.04 }).includes("open_risers"), "an open riser gap over 100 mm");
  assert.ok(!keys({ ...base, openRisers: true, thickness: 0.12 }).includes("open_risers"));
});

test("every shape builds a valid recipe: fractions in range, limits kept, openings convex", () => {
  const extras: Partial<StairParams>[] = [{}, { turnWith: "winders" }, { turn: "left", stringer: "cut", railing: "both", infill: "glass", landingRail: true, led: true, openRisers: true }, { material: "concrete" }, { material: "steel", stringer: "none", infill: "bars" }];
  for (const shape of STAIR_SHAPES) {
    for (const more of extras) {
      const b = build(shape, more);
      const what = `${shape} ${JSON.stringify(more)}`;
      assert.ok(b.parts.length > 5 && b.parts.length <= MAX_KIT_PARTS, `${what}: ${b.parts.length} parts`);
      assert.equal(b.clipped, undefined, `${what}: no part larger than the item, none left out`);
      assert.ok(b.symbol.length > 3 && b.symbol.length <= MAX_KIT_SYMBOLS, `${what}: ${b.symbol.length} symbols`);
      for (const v of b.size) assert.ok(Number.isFinite(v) && v > 0.3 && v < 6, `${what}: size ${b.size}`);
      assert.ok(b.size[2] >= 2.55 && b.size[2] < 2.6 + 1.2, `${what}: the rise and the balustrade above it (${b.size[2]})`);
      for (const part of b.parts) {
        const pp = part as unknown as Record<string, number | unknown>;
        for (const k of ["x", "z"]) assert.ok(Math.abs(pp[k] as number) <= 0.5 + 1e-9, `${what}: ${k} ${pp[k]}`);
        for (const k of ["w", "d", "h"]) assert.ok((pp[k] as number) >= 0.001 && (pp[k] as number) <= 1, `${what}: ${k} ${pp[k]}`);
        assert.ok((pp.y as number) >= 0 && (pp.y as number) <= 1, `${what}: y ${pp.y}`);
        if (Array.isArray(pp.pts)) assert.ok(pp.pts.length >= 3 && pp.pts.length <= MAX_POLY_POINTS, `${what}: ${pp.pts.length} points`);
      }
      const openings = b.opening ?? [];
      assert.ok(openings.length >= 1 && openings.length <= MAX_OPENINGS, `${what}: ${openings.length} openings`);
      for (const ring of openings) {
        assert.ok(ring.length >= 3 && ring.length <= MAX_OPENING_POINTS);
        assert.ok(ringArea2(ring) > 0, `${what}: counter-clockwise`);
        for (const [x, z] of ring) assert.ok(Math.abs(x) <= 0.5 + 1e-9 && Math.abs(z) <= 0.5 + 1e-9);
        // convex: every turn the same way
        for (let i = 0; i < ring.length; i++) {
          const [a, c, d] = [ring[i]!, ring[(i + 1) % ring.length]!, ring[(i + 2) % ring.length]!];
          assert.ok((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0]) >= -1e-9, `${what}: convex`);
        }
      }
    }
  }
});

test("outline per shape: straight is long and narrow, L and U are compact, spiral is round, winders at the foot turn", () => {
  const [sw, sd] = build("straight").size;
  assert.ok(sd > 2.8 && sw < 1.1, `straight ${sw} × ${sd}`);
  const [lw, ld] = build("l").size;
  assert.ok(lw > 1.5 && ld > 1.5 && ld < sd, `L ${lw} × ${ld}`);
  const [uw, ud] = build("u").size;
  assert.ok(uw > 1.6 && ud < sd, `U ${uw} × ${ud}`);
  const [pw, pd] = build("spiral").size;
  assert.ok(Math.abs(pw - pd) < 0.01, "a spiral is round");
  const [fw] = build("foot").size;
  assert.ok(fw > 2, "winders at the foot turn the flight sideways");
  // a left L is the mirror of a right one
  const right = build("l", { railing: "none" }).size;
  const left = build("l", { turn: "left", railing: "none" }).size;
  assert.ok(Math.abs(right[0] - left[0]) < 0.01 && Math.abs(right[1] - left[1]) < 0.01);
  // winders are shorter than a quarter landing
  assert.ok(build("l", { turnWith: "winders" }).size[1] < ld);
});

test("the opening cut: over the top of the stair, longer for more headroom", () => {
  const area = (b: { opening?: [number, number][][]; size: number[] }) => (b.opening ?? []).reduce((s, r) => s + ringArea2(r) / 2, 0) * b.size[0]! * b.size[1]!;
  const low = build("straight", { headroom: 1.9 });
  const high = build("straight", { headroom: 2.1 });
  assert.ok(area(high) > area(low), `${area(high)} > ${area(low)}`);
  // it reaches the top end of the stair (the back, -z)
  const z = (build("straight").opening ?? []).flat().map((q) => q[1]);
  assert.ok(Math.min(...z) < -0.45, "it opens at the top end");
  assert.ok(Math.max(...z) < 0.4, "and not over the foot");
});

test("the item: a hole, colour roles, a light for LED steps, the plan symbol, the walking line", () => {
  const b = build("straight", { led: true });
  assert.equal(b.item?.hole, true);
  assert.equal(b.item?.light, "strip");
  assert.equal(b.item?.electric, true);
  assert.equal(build("straight").item?.light, undefined);
  assert.ok(b.symbol.some((s) => (s as { shape?: string }).shape === "line"), "walking line and arrow");
  assert.ok((b.summary ?? []).some((h) => h.key === "risers" && h.vars?.n === 13));
});

test("parameters: shape defaults, limits and unknown values fall back", () => {
  const p = stairKit.normalize({ shape: "nope", width: 9, going: -1 } as never, ctx) as unknown as StairParams;
  assert.equal(p.shape, "straight");
  assert.ok(p.width <= 2);
  assert.ok(p.going > 0.1);
  assert.equal(params("alternating").width, 0.6, "an alternating stair starts narrow");
});

/** The handrails a stair draws, in metres (bars in the rail colour), captured as the builder makes them. */
function handrails(shape: string, more: Partial<StairParams> = {}) {
  const rails: { a: [number, number, number]; b: [number, number, number] }[] = [];
  const bar = RecipeBuilder.prototype.bar;
  RecipeBuilder.prototype.bar = function (a, b, w, t, look) {
    if (look.color === "dark") rails.push({ a, b });
    return bar.call(this, a, b, w, t, look);
  };
  try {
    const p = params(shape, { railing: "both", wallRail: false, ...more });
    const layout = (stairKit.generate(p as never, ctx) as unknown as { layout: ReturnType<typeof stairLayout> }).layout;
    return { rails, layout, p };
  } finally {
    RecipeBuilder.prototype.bar = bar;
  }
}

/** A rail whose two ends lie within `tol` (in plan) of the points given, at the heights given (either way round). */
function railBetween(rails: ReturnType<typeof handrails>["rails"], a: [number, number, number], b: [number, number, number], tol = 0.12): boolean {
  const near = (q: [number, number, number], r: [number, number, number]) => Math.hypot(q[0] - r[0], q[2] - r[2]) < tol && Math.abs(q[1] - r[1]) < 0.06;
  return rails.some((r) => (near(r.a, a) && near(r.b, b)) || (near(r.a, b) && near(r.b, a)));
}

test("handrails follow the pitch line 900 mm over the nosings, climbing the way the flight does (#611)", () => {
  for (const [shape, more] of [["straight", {}], ["landing", {}], ["l", { turn: "left" }], ["l", { turn: "right", turnWith: "winders" }], ["u", {}], ["foot", { turn: "right" }], ["alternating", {}]] as [string, Partial<StairParams>][]) {
    const { rails, layout, p } = handrails(shape, more);
    for (const f of layout.flights) {
      if (f.count < 2) continue;
      // the rails along this flight: they run along its direction; each end 900 mm over the pitch line there
      const along = rails.filter((r) => {
        const dx = r.b[0] - r.a[0];
        const dz = r.b[2] - r.a[2];
        const inRun = [r.a, r.b].every((q) => {
          const u = (q[0] - f.start[0]) * f.dir[0] + (q[2] - f.start[1]) * f.dir[1];
          const across = (q[0] - f.start[0]) * f.right[0] + (q[2] - f.start[1]) * f.right[1];
          return u > -0.3 && u < f.count * f.going + 0.3 && across > -0.15 && across < p.width + 0.15;
        });
        // level rails are the landing's or the opening's balustrade above; one climbing the other way is the flight
        // beside it (a U): neither is this flight's, so a rail sloping the wrong way leaves the flight without one
        const climbs = (dx * f.dir[0] + dz * f.dir[1]) * (r.b[1] - r.a[1]);
        return inRun && Math.abs(r.b[1] - r.a[1]) > 0.05 && climbs > 0 && Math.abs(dx * f.dir[0] + dz * f.dir[1]) > 0.95 * Math.hypot(dx, dz) && Math.hypot(dx, dz) > f.going * (f.count - 1) * 0.9;
      });
      const what = `${shape} ${JSON.stringify(more)} flight at ${f.start}`;
      assert.ok(along.length >= 2, `${what}: a handrail each side, climbing with it (${along.length})`);
      for (const r of along) {
        for (const q of [r.a, r.b]) {
          const u = (q[0] - f.start[0]) * f.dir[0] + (q[2] - f.start[1]) * f.dir[1];
          const pitchY = f.base + f.rise + (u * f.rise) / f.going;
          assert.ok(Math.abs(q[1] - (pitchY + p.railHeight)) < 0.04, `${what}: ${q[1].toFixed(3)} at u ${u.toFixed(2)}, pitch ${pitchY.toFixed(3)}`);
        }
      }
    }
  }
});

test("railed on both sides, a stair is railed round its turns too: outer side of a landing or winders, both sides of a mid landing (#611)", () => {
  for (const [shape, more] of [["landing", {}], ["l", { turn: "left" }], ["l", { turn: "right" }], ["l", { turn: "left", turnWith: "winders" }], ["l", { turn: "right", turnWith: "winders" }], ["u", { turn: "right" }], ["u", { turn: "left", turnWith: "winders" }], ["foot", { turn: "left" }], ["foot", { turn: "right", infill: "glass" }]] as [string, Partial<StairParams>][]) {
    const { rails, layout, p } = handrails(shape, more);
    assert.ok(layout.turns.length >= 1, `${shape}: a turn`);
    for (const turn of layout.turns) {
      const what = `${shape} ${JSON.stringify(more)} ${turn.kind} turn`;
      const edges: [[number, number], number, [number, number], number][] = [];
      if (turn.kind === "mid") {
        const [a, b, c, d] = turn.ring;
        edges.push([a!, turn.top, d!, turn.top], [b!, turn.top, c!, turn.top]);
      } else for (let i = 1; i < turn.outer.length; i++) edges.push([turn.outer[i - 1]![0], turn.outer[i - 1]![1], turn.outer[i]![0], turn.outer[i]![1]]);
      assert.ok(edges.length >= 2, `${what}: open edges`);
      for (const [a, ya, c, yc] of edges) {
        assert.ok(railBetween(rails, [a[0], ya + p.railHeight - 0.0225, a[1]], [c[0], yc + p.railHeight - 0.0225, c[1]]), `${what}: a handrail from ${a} to ${c}`);
      }
    }
  }
});
