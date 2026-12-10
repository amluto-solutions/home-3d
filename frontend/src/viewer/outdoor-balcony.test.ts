import assert from "node:assert/strict";
import { test } from "node:test";
import type { Floor, OutdoorArea, Room, Vec2 } from "../model.ts";
import { newFloor } from "../model.ts";
import { GeoBuffer, LineBuffer } from "./geo.ts";
import { pushOutdoor } from "./outdoor.ts";

// Ported from NeonPlan 3D 4.0.6 (MIT, Mastershort).
/** Top-rail segments of a balcony (the cyan line at railing height), as [x0, z0, x1, z1]. */
function railTops(floor: Floor): number[][] {
  const lines = new LineBuffer();
  pushOutdoor(new GeoBuffer(), lines, floor);
  const out: number[][] = [];
  for (let i = 0; i < lines.p.length; i += 6) {
    const [x0, y0, z0, x1, y1, z1] = lines.p.slice(i, i + 6);
    if (y0 > 0.5 && Math.abs(y0 - y1) < 1e-6 && Math.hypot(x1 - x0, z1 - z0) > 1) out.push([x0, z0, x1, z1]);
  }
  return out;
}

test("a balcony has no railing where it leans on the house, also across two rooms or a covered patio (#1393)", () => {
  const room = (id: string, pts: Vec2[]): Room => ({ id, name: id, area_id: null, points: pts, floor_material: "wood" });
  // a deck 6 m wide in front of z = 0, the house behind it at z < 0
  const deck: OutdoorArea = { id: "b", type: "balcony", points: [[0, 0], [6, 0], [6, 4], [0, 4]] };
  const base = newFloor("eg", "EG", 0);
  const backEdge = (r: number[]) => Math.abs(r[1]) < 0.01 && Math.abs(r[3]) < 0.01;
  // one room behind the whole edge: no railing there (as before, #253)
  const one = railTops({ ...base, rooms: [room("r", [[0, -5], [6, -5], [6, 0], [0, 0]])], outdoor: [deck] });
  assert.equal(one.length, 3);
  assert.ok(!one.some(backEdge));
  // two rooms meeting behind the middle of the edge, a little gap between them
  const two = railTops({ ...base, rooms: [room("a", [[-2, -5], [2.9, -5], [2.9, 0], [-2, 0]]), room("c", [[3.2, -5], [8, -5], [8, 0], [3.2, 0]])], outdoor: [deck] });
  assert.ok(!two.some(backEdge));
  // a room on the left and a covered patio (terrace) behind the rest
  const patio: OutdoorArea = { id: "t", type: "terrace", points: [[2, -3], [6, -3], [6, 0], [2, 0]] };
  const mixed = railTops({ ...base, rooms: [room("a", [[-3, -5], [2, -5], [2, 0], [-3, 0]])], outdoor: [deck, patio] });
  assert.ok(!mixed.some(backEdge));
  assert.equal(mixed.length, 3);
  // the deck pushed a metre into the house: its back edge lies inside the room
  const deep: OutdoorArea = { ...deck, points: [[0, -1], [6, -1], [6, 4], [0, 4]] };
  const inside = railTops({ ...base, rooms: [room("r", [[-1, -5], [7, -5], [7, 0], [-1, 0]])], outdoor: [deep] });
  assert.ok(!inside.some((r) => Math.abs(r[1] + 1) < 0.01 && Math.abs(r[3] + 1) < 0.01));
  // free-standing: railing all round; standing on a terrace does not take the railing away
  assert.equal(railTops({ ...base, outdoor: [deck] }).length, 4);
  const under: OutdoorArea = { id: "t", type: "terrace", points: [[-1, -1], [7, -1], [7, 5], [-1, 5]] };
  assert.equal(railTops({ ...base, outdoor: [under, deck] }).length, 4);
});
