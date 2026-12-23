// Icons on a floor with many devices (#756): what is in use has its icon, the rest is a number per room, nothing covers
// anything. The home of 150 devices is made in code (big-home.fixture.ts), its floors seen from above at several sizes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bigHome } from "../big-home.fixture.ts";
import type { Building, Floor } from "../model.ts";
import { CLOSE_PX, quietView, type QuietPin, type QuietRoom } from "./quiet-pins.ts";
import { QUIET_FROM, rests } from "./quiet-from.ts";

const sample = JSON.parse(readFileSync(new URL("../../../demo/plan.json", import.meta.url), "utf8")) as Building;
const { plan, states } = bigHome(sample);
const MORE = { w: 36, h: 26 };

/** A floor as it lies on the screen from above, `k` px to the metre: its icons and its rooms. */
function seen(f: Floor, k: number, named = true): { pins: QuietPin[]; rooms: QuietRoom[] } {
  const inside = (x: number, z: number, r: Floor["rooms"][number]) => {
    const xs = r.points.map((p) => p[0]);
    const zs = r.points.map((p) => p[1]);
    return x >= Math.min(...xs) && x <= Math.max(...xs) && z >= Math.min(...zs) && z <= Math.max(...zs);
  };
  const pins = f.placements.map((p) => {
    const on = ["on", "open", "unlocked", "playing"].includes(states[p.entity_id]!.state) && !p.entity_id.startsWith("light");
    return { x: p.x * k, y: p.z * k, w: 38, h: 38, rank: on ? 1 : 0, busy: on, room: f.rooms.find((r) => inside(p.x, p.z, r))?.id ?? null };
  });
  const rooms = f.rooms.map((r) => {
    const cx = r.points.reduce((s, p) => s + p[0], 0) / r.points.length;
    const cz = r.points.reduce((s, p) => s + p[1], 0) / r.points.length;
    const spots = [[cx, cz], ...[0.5, 0.75].flatMap((q) => r.points.map(([x, z]) => [cx + (x - cx) * q, cz + (z - cz) * q]))].map(([x, z]): [number, number] => [x! * k, z! * k]);
    return { id: r.id, spots, close: k >= CLOSE_PX, name: named ? { w: r.name.length * 7 + 12, h: 22 } : null, rank: 1 };
  });
  return { pins, rooms };
}
type Box = { x: number; y: number; w: number; h: number };
const over = (list: Box[]) => list.flatMap((a, i) => list.slice(i + 1).filter((b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2)).length;

test("150 devices: on every floor and size no icon, number or name covers another, and every device is counted", () => {
  assert.equal(plan.floors.reduce((s, f) => s + f.placements.length, 0), 150);
  for (const f of plan.floors)
    for (const k of [28, 45, 70])
      for (const named of [false, true]) {
        assert.ok(f.placements.length >= QUIET_FROM);
        const { pins, rooms } = seen(f, k, named);
        const v = quietView(pins, rooms, null, MORE);
        const boxes: Box[] = [...pins.filter((_, i) => v.pins[i]), ...v.rooms.flatMap((r) => (r.at ? [{ x: r.at[0], y: r.at[1], ...MORE }] : [])), ...v.rooms.flatMap((r, i) => (r.name ? [{ x: r.name[0], y: r.name[1], ...rooms[i]!.name! }] : []))];
        assert.equal(over(boxes), 0, `${f.name} at ${k} px/m`);
        rooms.forEach((r, i) => assert.equal(v.rooms[i]!.more, pins.filter((p, n) => p.room === r.id && !v.pins[n]).length, `${f.name}, ${r.id}: the number is what has no icon`));
        assert.ok(v.pins.filter(Boolean).length <= pins.filter((p) => p.busy).length, "only what is in use has an icon");
        assert.ok(v.pins.some(Boolean));
      }
});

test("where two icons would cover each other the more urgent one stays", () => {
  const pin = (x: number, rank: number, busy = true): QuietPin => ({ x, y: 0, w: 38, h: 38, rank, busy, room: "r" });
  const v = quietView([pin(0, 1), pin(20, 4), pin(200, 1), pin(400, 0, false)], [], null, MORE);
  assert.deepEqual(v.pins, [false, true, true, false]);
});

test("the open room shows all its devices, the others none; a room seen from close by shows all of its own", () => {
  const f = plan.floors[0]!;
  const far = seen(f, 40);
  const room = f.rooms.find((r) => r.name === "Lounge")!.id;
  const open = quietView(far.pins, far.rooms, room, MORE);
  far.pins.forEach((p, i) => assert.ok(!open.pins[i] || p.room === room, "nothing of another room"));
  assert.ok(open.pins.filter(Boolean).length > quietView(far.pins, far.rooms, null, MORE).pins.filter((on, i) => on && far.pins[i]!.room === room).length);
  const near = seen(f, CLOSE_PX + 60);
  const v = quietView(near.pins, near.rooms, null, MORE);
  assert.ok(v.pins.filter(Boolean).length > near.pins.filter((p) => p.busy).length, "idle ones too");
});

test("what is off, and a lamp that is on, joins the number; what is open, or set to show always, keeps its icon", () => {
  assert.equal(rests({ active: false }), true);
  assert.equal(rests({ active: true, lamp: true }), true);
  assert.equal(rests({ active: true }), false);
  assert.equal(rests({ active: false, show: "always" }), false);
});

test("a full floor goes quiet as needed and with all devices, never on the plan", () => {
  const src = readFileSync(new URL("../components/view3d.ts", import.meta.url), "utf8");
  assert.match(src, /const all = this\.markerMode === "all";/);
  assert.match(src, /if \(\(all \|\| this\.markerMode === "auto"\) && !this\.plan2d && !this\.furnish\)/);
});
