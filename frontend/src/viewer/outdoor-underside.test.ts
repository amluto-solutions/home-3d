// A raised terrace seen from below (#712).

import assert from "node:assert/strict";
import { test } from "node:test";
import { newFloor, type Floor, type OutdoorArea } from "../model.ts";
import { GeoBuffer, LineBuffer } from "./geo.ts";
import { pushOutdoor } from "./outdoor.ts";

test("a terrace lifted above the ground has an underside, one on the ground has none (#1490)", () => {
  const deck: OutdoorArea = { id: "d", type: "terrace", points: [[0, 0], [6, 0], [6, 4], [0, 4]] };
  const floor: Floor = { ...newFloor("ug", "Basement", 0), outdoor: [deck] };
  // triangles whose three corners lie at one height and that face down (normal y < 0)
  const facingDown = (f: Floor) => {
    const buf = new GeoBuffer();
    pushOutdoor(buf, new LineBuffer(), f);
    let n = 0;
    for (let i = 0; i + 8 < buf.p.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from(buf.p.slice(i, i + 9));
      if (Math.abs(ay - by) > 1e-6 || Math.abs(ay - cy) > 1e-6) continue;
      if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) < 0) n++;
    }
    return n;
  };
  assert.equal(facingDown(floor), 0);
  assert.ok(facingDown({ ...floor, outdoor: [{ ...deck, offset: 2.6 }] }) >= 2);
});
