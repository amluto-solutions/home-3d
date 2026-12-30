// The arrow over the chosen item (#958): pulled up or down it changes the item's height above the floor. It stops at the
// floor, at the top of what stands under it, at the boards of a shelf and under the ceiling; Shift or Alt pulls it freely.

import { ridersOf } from "../../geometry/stands-on.ts";
import { canLift, type Floor, type Furniture } from "../../model.ts";
import { mountBase } from "../../packs.ts";
import { liftTo } from "../editor/settle.ts";
import { alongLine, Handles } from "./handles.ts";
import type { House } from "./house.ts";
import type { P3 } from "./marks.ts";
import type { Drag, HouseTool, Point } from "./types.ts";

/** The arrow stands so far over the item, or beside it (px), so that a press on a small thing still moves the thing. */
const OVER = { mouse: 40, touch: 58 };
/** A stop takes hold this near (px). */
const HOLD = 9;

interface State {
  handles: Handles;
  held: boolean;
  /** Whose arrow it is, the side of the item it stands on, and where that is now. */
  id: string;
  side: number;
  at: P3;
  put: string;
  /** Looks once more when all stands still: the bar gets its own place only after the arrow. */
  again?: ReturnType<typeof setTimeout>;
}
const states = new WeakMap<House, State>();
const stateOf = (h: House): State => {
  let s = states.get(h);
  if (!s) states.set(h, (s = { handles: new Handles(h, "height-"), held: false, id: "", side: 0, at: [0, 0, 0], put: "" }));
  return s;
};

function chosen(h: House): Furniture | null {
  const { ed, plan } = h;
  if (!plan || !ed.isEditor || ed._placing || ed.houseTool || ed._wallView || ed._multiMode || ed._deviceId || !ed._furnitureId) return null;
  if ((ed._tool !== "select" && ed._tool !== "furniture") || ed.selection().length !== 1) return null;
  const f = plan.furniture.find((m) => m.id === ed._furnitureId);
  return f && !f.look_of && canLift(f) && !ed.isFixedItem("furniture", f.id) ? f : null;
}

/** Where the arrow stands over the chosen item: other marks keep clear of it. */
export const arrowOver = (h: House): readonly [number, number, number][] => {
  const f = chosen(h);
  const s = stateOf(h);
  return f && s.put && s.id === f.id ? [[...s.at]] : [];
};

/** Pixels of one metre upwards at the item. */
function perMetre(h: House, f: Furniture, y: number): number {
  const [a, b] = [h.screen([f.x, y, f.z]), h.screen([f.x, y + 0.25, f.z])];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) * 4 : 0;
}

/** Over the item; where the bar, the turning knob or a button covers that, to its right or left as one looks, or under it. */
function places(h: House, f: Furniture, y: number, away: number, px: number): P3[] {
  const e = h.viewer.camera.matrixWorld.elements;
  const long = Math.hypot(e[0], e[2]) || 1;
  const beside = (k: number): P3 => [f.x + ((e[0] / long) * k), y + f.h / 2, f.z + (e[2] / long) * k];
  const far = Math.hypot(f.w, f.d) / 2 + away / px;
  return [[f.x, y + f.h + away / px, f.z], beside(far), beside(-far), [f.x, y - away / px, f.z]];
}

/** Whether nothing lies within `pad` px of the arrow's middle. */
function isFree(h: House, at: P3, pad = 21): boolean {
  const q = h.screen(at);
  const { w, h: high } = h.viewer.size;
  if (!q || q.x < 22 || q.y < 22 || q.x > w - 22 || q.y > high - 22) return false;
  const r = h.viewer.host.getBoundingClientRect();
  const own = [...h.layer.querySelectorAll('[data-label="bar"] .fp3d-itembar, [data-label="turn"] .fp3d-knob')].map((el) => {
    const b = el.getBoundingClientRect();
    return { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
  });
  return ![...own, ...h.labels.taken].some((b) => b.w > 0 && q.x > b.x - pad && q.x < b.x + b.w + pad && q.y > b.y - pad && q.y < b.y + b.h + pad);
}

function show(h: House, floor: Floor | undefined, f: Furniture | null): void {
  const s = stateOf(h);
  if (!f || !floor) {
    if (s.put) s.handles.set([]);
    s.put = "";
    return;
  }
  const y = mountBase(floor, f);
  // seen from straight above there is no up: no arrow (handles.ts), but its place must not fly off
  const px = Math.max(60, perMetre(h, f, y + f.h));
  const all = places(h, f, y, matchMedia("(pointer: coarse)").matches ? OVER.touch : OVER.mouse, px);
  if (s.id !== f.id) [s.id, s.side] = [f.id, 0];
  if (!s.held && !isFree(h, all[s.side]!)) {
    const [clear, tight] = [21, 8].map((pad) => all.findIndex((p) => isFree(h, p, pad)));
    s.side = clear! >= 0 ? clear! : Math.max(0, tight!);
  }
  const at = (s.at = all[s.side]!);
  const put = `${at.map((v) => v.toFixed(3)).join()}|${s.held}`;
  if (put === s.put) return;
  s.put = put;
  s.handles.set([{ key: "up", at, way: [0, 1, 0] }], { hot: s.held ? "up" : null });
}

/** (while a thing is moved over the floor the arrow is away) */
const look = (h: House) => {
  if (!stateOf(h).held) show(h, h.plan, h.live.step ? null : chosen(h));
};
const sync = (h: House) => {
  const s = stateOf(h);
  look(h);
  clearTimeout(s.again);
  if (s.put && !s.held)
    s.again = setTimeout(() => {
      const { put } = s;
      look(h);
      if (s.put !== put) h.viewer.invalidate();
    }, 150);
};

function press(h: House, p: Point): Drag | null {
  const s = stateOf(h);
  const f = s.put ? chosen(h) : null;
  const fv = h.floorDrawn;
  if (!f || !fv || s.handles.at(p) !== "up") return null;
  const base = h.live.begin();
  const floor = base.floors.find((q) => q.id === h.ed._floorId);
  const item = floor?.furniture.find((m) => m.id === f.id);
  const line: P3 = [s.at[0], fv.group.position.y, s.at[2]];
  const at = (q: Point) => alongLine(h.viewer.rayAt(q.x, q.y).ray, line, [0, 1, 0]);
  const from = at(p);
  if (!floor || !item || from === null) {
    h.live.cancel();
    return null;
  }
  const was = mountBase(floor, item);
  const own = mountBase(floor, { ...item, mount_y: null });
  const px = perMetre(h, item, was + item.h);
  // what stands on it is no stop for it
  const mine = ridersOf(floor, [item.id]);
  const rest = mine.length ? { ...floor, furniture: floor.furniture.filter((m) => !mine.includes(m.id)) } : floor;
  s.held = true;
  const end = () => {
    s.held = false;
    s.put = "";
    h.labels.clear("heightnow-");
    h.marks.clear("height-");
  };
  return {
    move(q) {
      const to = at(q);
      if (to === null) return;
      const y = liftTo(rest, item, was + to - from, q.free || px < 1 ? 0 : HOLD / px);
      // at its own height it goes back to "automatic"
      const mount_y = Math.abs(y - own) < 0.005 ? null : y;
      h.live.set((g) => void Object.assign(g.furniture.find((m) => m.id === item.id)!, { mount_y }), [item.id]);
    },
    drop(moved) {
      end();
      if (!moved) h.live.cancel();
      else if (h.live.drop() && p.type === "touch") h.ed.sayChange("note_changed");
      sync(h);
    },
    cancel() {
      end();
      h.live.cancel();
      sync(h);
    },
  };
}

export const height: HouseTool = {
  id: "height",
  sync,
  press,
  frame: sync,
  live(h, step) {
    const s = stateOf(h);
    if (!step || !s.held) return sync(h);
    const f = step.floor.furniture.find((m) => m.id === h.ed._furnitureId);
    if (!f) return;
    show(h, step.floor, f);
    const y = mountBase(step.floor, f);
    h.marks.set("height-line", y > 0.01 ? { points: [[f.x, 0.01, f.z], [f.x, y, f.z]], open: true, color: "#ffffff", width: 2, dash: 6 } : null);
    h.labels.text("heightnow-y", { at: [f.x, y, f.z], side: "under", keep: true, rank: 5 }, h.ed.m(y, 2));
  },
};
