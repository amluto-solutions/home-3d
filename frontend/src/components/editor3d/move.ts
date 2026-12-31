// Dragging furniture and devices over the floor of the 3D house (#907), with the plan's own rules: its snapping, its
// locks, its one step of Undo. A mouse takes what it presses; a finger moves only what is chosen already, else it turns
// the house. An item may go anywhere: whether it fits is said (fit.ts, #910), never enforced.

import { snapTolerance, type Guide } from "../../geometry/snap-guides.ts";
import type { Floor, Vec2 } from "../../model.ts";
import { itemSpot } from "../editor/item-snap.ts";
import { patchItem, round } from "../editor/helpers.ts";
import { hangsOnWall } from "../../geometry/stands-on.ts";
import type { House } from "./house.ts";
import { isSmallThing } from "../editor/settle.ts";
import { aimCover, cardSpot, hangWay, onWall, poseOf, topSpot } from "./on-wall.ts";
import { chooseItem, meant } from "./select.ts";
import type { Drag, HouseTool, Point } from "./types.ts";

type Step = (at: Vec2, p: Point) => { change: (floor: Floor) => void; guides?: Guide[] };

function press(h: House, p: Point): Drag | "view" | null {
  const { ed } = h;
  if (!ed.isEditor) return null;
  // with a card in hand a drag turns the house, a tap places it
  if (ed._placing) return "view";
  const hit = p.near();
  if (hit?.kind !== "furniture" && hit?.kind !== "device") return null;
  const { kind } = hit;
  const id = kind === "furniture" ? meant(h, hit.id) : hit.id;
  // a plain press on the cloth of a chosen table
  const cloth = id !== hit.id && ed.selection().includes(id);
  const chosen = kind === "device" ? ed._deviceId === id : ed.selection().includes(id);
  if (p.type === "touch" && !chosen) return null;
  if (kind === "furniture") chooseItem(h, id);
  else if (!chosen) ed.selectFrom3d("device", id);
  const set = kind === "furniture" ? ed.selection() : [id];
  const locked = set.some((x) => ed.isFixedItem(kind, x));
  ed._fixedHint = locked;
  if (locked) return "view";
  const base = h.live.begin();
  const floor = base.floors.find((f) => f.id === ed._floorId);
  const from = kind === "device" ? floor?.placements.find((d) => d.entity_id === id) : floor?.furniture.find((f) => f.id === id);
  const one = kind === "furniture" && set.length === 1 ? floor?.furniture.find((f) => f.id === id) : undefined;
  const hang = floor && one && hangWay(h, floor, one, p);
  const carry = from && !hang ? h.carry(from, p, kind === "furniture" ? hit.y : undefined) : null;
  if (!floor || !from || (!carry && !hang)) {
    h.live.cancel();
    return null;
  }
  const grid = base.settings.grid;
  const onGrid = (v: number, free: boolean) => round(Math.round(v / (free ? 0.01 : grid)) * (free ? 0.01 : grid));
  let step: Step;
  if (kind === "device") step = ([x, z], q) => ({ change: (f) => patchItem(f.placements.find((d) => d.entity_id === id), { x: onGrid(x, q.free), z: onGrid(z, q.free) }) });
  else if (set.length > 1) {
    // several keep their places to each other: the same step for all, no wall and no guide
    const ids = new Set(set);
    step = ([x, z], q) => {
      const [dx, dz] = [onGrid(x - from.x, q.free), onGrid(z - from.z, q.free)];
      return { change: (f) => f.furniture.forEach((m) => ids.has(m.id) && Object.assign(m, { x: round(m.x + dx), z: round(m.z + dz) })) };
    };
  } else {
    const item = floor.furniture.find((f) => f.id === id)!;
    const lines = ed.alignLinesFor(floor, id);
    const tolerance = snapTolerance(1 / h.metresPerPixel([item.x, item.z]));
    const small = isSmallThing(item);
    step = ([x, z], q) => {
      // over a table or a shelf the thing goes where the pointer is on it, not to the floor behind it
      const top = small ? topSpot(h, floor, item, q) : null;
      if (top) {
        const to = { x: onGrid(top.at[0], true), z: onGrid(top.at[1], true), ...(top.y === undefined ? {} : { mount_y: round(top.y) }) };
        return { change: (f) => patchItem(f.furniture.find((m) => m.id === id), to) };
      }
      // a thing for a wall that stood free goes to the wall it is pulled over
      const window = q.free ? null : (aimCover(h, floor, item, q) ?? (hangsOnWall(item) ? onWall(h, floor, item, q) : null));
      if (window) return { change: (f) => patchItem(f.furniture.find((m) => m.id === id), poseOf(window)) };
      const { guides, ...pose } = itemSpot(floor, item, x, z, { grid, free: q.free, lines, tolerance, wallInterior: base.settings.wall_interior, wallExterior: base.settings.wall_exterior });
      return { change: (f) => patchItem(f.furniture.find((m) => m.id === id), pose), guides };
    };
  }
  const end = () => showGuides(h, []);
  return {
    move(q) {
      if (hang) {
        const on = hang(q, q.free);
        if (on) h.live.set((f) => patchItem(f.furniture.find((m) => m.id === id), poseOf(on)), set);
        return;
      }
      const at = carry!(q);
      if (!at) return;
      const { change, guides } = step(at, q);
      h.live.set(change, set);
      showGuides(h, guides ?? []);
    },
    drop(moved) {
      end();
      h.live.drop();
      if (!moved && cloth) ed.selectFrom3d("furniture", hit.id);
    },
    cancel() {
      end();
      h.live.cancel();
    },
  };
}

/** The lines that hold the item, on the floor: the line alone is enough. */
export function showGuides(h: House, guides: readonly Guide[], _item?: Vec2): void {
  for (let i = 0; i < 4; i++) {
    const g = guides[i];
    h.marks.set(`guide-${i}`, g ? { points: [g.a, g.b], open: true, width: 2, dash: 6 } : null);
  }
}

/** A tap with a library card in hand places it there. */
function tap(h: House, p: Point): boolean {
  const { ed } = h;
  if (!ed._placing || !ed.isEditor) return false;
  const at = cardSpot(h, ed._placing.type, p, p.free);
  if (at) ed.placeArmed(at);
  return true;
}

export const move: HouseTool = { id: "move", press, tap };
