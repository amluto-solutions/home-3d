// every item of every pack: what was drawn on top of something stays on top of it
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { PackPart } from "./packs.ts";
import { partFaces } from "./shared-faces.ts";

const packs = join(import.meta.dirname, "../../packs");
const items = existsSync(packs) ? (readdirSync(packs, { recursive: true }) as string[]).filter((f) => f.endsWith(".json") && f.split(/[\\/]/).length === 3) : [];

test("no part sinks under the one it lies on", () => {
  const wrong: string[] = [];
  for (const file of items) {
    const item = JSON.parse(readFileSync(join(packs, file), "utf8"));
    if (!item.parts?.length || !item.size) continue;
    const [w, d, h] = item.size;
    const now = partFaces(item.parts, w, d, h, item.mount === "wall" || item.mount === "ceiling");
    if (now === item.parts) continue;
    const plain = (p: PackPart) => (p.shape === "box" || p.shape === "rbox" || (p.shape === "cyl" && (p.axis ?? "y") === "y")) && !p.rot && !p.node;
    const spans = (p: PackPart) => [[p.x * w - (p.w * w) / 2, p.x * w + (p.w * w) / 2], [p.y * h, Math.min(h, (p.y + p.h) * h)], [p.z * d - (p.d * d) / 2, p.z * d + (p.d * d) / 2]];
    const [old, made] = [item.parts.map(spans), now.map(spans)];
    for (let i = 0; i < now.length; i++) {
      for (let j = 0; j < now.length; j++) {
        if (i === j || !plain(now[i]) || !plain(now[j]) || now[i].color === now[j].color) continue;
        for (let k = 0; k < 3; k++) {
          const meets = [(k + 1) % 3, (k + 2) % 3].every((u) => Math.min(old[i][u][1], old[j][u][1]) - Math.max(old[i][u][0], old[j][u][0]) > 0.003);
          if (!meets) continue;
          for (const [e, sign] of (now[i].shape === "cyl" || now[j].shape === "cyl") && k !== 1 ? [] : [[0, -1], [1, 1]]) {
            if (k === 1 && e === 0) continue;
            const [before, after] = [sign * (old[i][k][e] - old[j][k][e]), sign * (made[i][k][e] - made[j][k][e])];
            if (before > 0.0005 && after < 0.0002) wrong.push(`${file}: part ${i} over ${j} along ${"xyz"[k]}: ${(before * 1000).toFixed(2)} mm, now ${(after * 1000).toFixed(2)}`);
          }
        }
      }
    }
  }
  assert.deepEqual(wrong, []);
});

test("grass stays on its earth, paper in the tray, a strap around the bag", () => {
  const top = (pack: string, high: number, low: number) => {
    const item = JSON.parse(readFileSync(join(packs, pack), "utf8"));
    const [w, d, h] = item.size;
    const now = partFaces(item.parts, w, d, h, item.mount === "wall");
    const y = (p: PackPart) => Math.min(1, p.y + p.h) * h;
    assert.ok(y(now[high]) > y(now[low]) + 0.0005, `${pack}: ${y(now[high])} over ${y(now[low])}`);
  };
  if (!items.length) return;
  top("amluto.outdoor-plants/outdoor/lawn_short_2x2.json", 1, 0);
  top("amluto.office/office/printer_inkjet_aio.json", 4, 3);
  top("amluto.hobby/sport/punch_bag_wall_bracket.json", 8, 4);
});
