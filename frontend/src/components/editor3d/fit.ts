// The colour and the reason while an item is dragged (#910): green on the floor under it where it fits, with the distance
// to what is next to it; red where it does not, with the reason in words and a green frame at the nearest free place. An
// item left in a bad place keeps its red while it is chosen, and a press on the frame puts it in the free one. It is only
// said, never enforced. The rules are editor/place-rules.ts, the words editor/warnings-list.ts.

import { furnitureFootprint, pointInPolygon, type Floor, type Furniture, type Vec2 } from "../../model.ts";
import { ridersOf } from "../../geometry/stands-on.ts";
import { mountBase } from "../../packs.ts";
import { Places, PLACE, type Trouble, type Way } from "../editor/place-rules.ts";
import { asideKeys, holesOf, placesOf, reason, shift } from "../editor/warnings-list.ts";
import type { House } from "./house.ts";
import { rimAt } from "./small.ts";
import type { Drag, HouseTool, LiveStep, Point } from "./types.ts";

const GOOD = "#0d9f6e";
const BAD = "#dc2f45";
/** During a drag the nearest place is looked for this often at most (ms): it is the one thing here that takes time. */
const SEARCH_MS = 160;
/** The colour reaches this far round the item (m); further under a finger (small.ts). */
const RIM = 0.16;

/** The drag at work: the floor without what moves, gathered once. */
let drag: { base: unknown; places: Places; at: number; timer: ReturnType<typeof setTimeout> | undefined; free: Way | null } | null = null;
/** The rules for the chosen item, gathered while nothing moves: the first step of its drag does not wait for them. */
let ready: { floor: Floor; ids: string; places: Places } | null = null;
let warm: ReturnType<typeof setTimeout> | undefined;
function placesFor(h: House, floor: Floor, ids: readonly string[]): Places {
  const key = [...ids].sort().join();
  if (ready?.floor !== floor || ready.ids !== key) ready = { floor, ids: key, places: new Places(h.ed._doc.settings, floor, [...ids, ...ridersOf(floor, ids)], holesOf(h.ed._doc, floor)) };
  return ready.places;
}
/** The free place shown for the chosen item. */
let offer: { ids: string[]; by: Way; frames: Vec2[][] } | null = null;

const grown = (f: Furniture, by = RIM) => furnitureFootprint({ ...f, w: f.w + 2 * by, d: f.d + 2 * by });
const put = (f: Furniture, [dx, dz, turn = 0]: Way): Furniture => ({ ...f, x: f.x + dx, z: f.z + dz, rotation: f.rotation + turn });
/** Where the item's sign goes: over its top. */
const over = (floor: Floor, f: Furniture): [number, number, number] => [f.x, Math.min(floor.height, mountBase(floor, f) + f.h), f.z];

function clear(h: House): void {
  offer = null;
  h.marks.clear("fit-");
  h.labels.clear("fit-");
}

/** What is said about `items`: the first one's troubles that count. */
function paint(h: House, floor: Floor, items: readonly Furniture[], bad: ReadonlyMap<string, Trouble>): void {
  items.forEach((f, i) => h.marks.set(`fit-at-${i}`, { points: grown(f, rimAt(h, [f.x, f.z], RIM)), color: bad.has(f.id) ? BAD : GOOD, fill: 0.4, width: 4, behind: true }));
  const worst = items.find((f) => bad.has(f.id));
  const el = h.labels.set("fit-why", { at: over(floor, worst ?? items[0]), gap: 14, keep: true, rank: 2 });
  const text = worst ? `\u26a0 ${reason(h.ed, floor, bad.get(worst.id)!)}` : `\u2713 ${h.ed.t("spot_fits")}`;
  el.className = `fp3d-house-label fp3d-fit ${worst ? "fp3d-fit-bad" : "fp3d-fit-good"}`;
  if (el.textContent !== text) el.textContent = text;
}

function showGap(h: House, places: Places, floor: Floor, f: Furniture | null): void {
  const g = f && places.gap(f, floor);
  h.marks.set("fit-gap", g ? { points: [g.a, g.b], open: true, color: "#ffffff", width: 4 } : null);
  h.labels.text("fit-gap", g ? { at: [(g.a[0] + g.b[0]) / 2, 0, (g.a[1] + g.b[1]) / 2], side: "under", gap: 6, rank: 5 } : null, g ? h.ed.m(g.m) : "");
}

/** The frame at the free place; `press`: it can be pressed (nothing is in hand). */
function showFree(h: House, items: readonly Furniture[], by: Way | null, press: boolean): void {
  h.marks.clear("fit-free");
  offer = by && press ? { ids: items.map((f) => f.id), by, frames: items.map((f) => grown(put(f, by), 0)) } : null;
  if (!by) return void h.labels.set("fit-free", null);
  items.forEach((f, i) => h.marks.set(`fit-free-${i}`, { points: grown(put(f, by), 0), color: GOOD, width: 5, fill: press ? 0.12 : 0 }));
  // on its frame, as far as the item leaves room there
  const to = put(items[0], by);
  const el = h.labels.set("fit-free", { at: [to.x, 0, to.z], side: "on", live: press, keep: true, rank: 3 });
  if (el.firstChild) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "fp3d-fit fp3d-fit-good";
  b.textContent = h.ed.t("spot_near");
  b.onclick = () => take(h);
  el.append(b);
}

function take(h: House): boolean {
  if (!offer) return false;
  const { ids, by } = offer;
  clear(h);
  shift(h.ed, ids, by);
  return true;
}

function live(h: House, step: LiveStep | null): void {
  if (!step) {
    clearTimeout(drag?.timer);
    drag = null;
    h.layer.querySelector(".fp3d-fit-keys")?.remove();
    clear(h);
    return rest(h);
  }
  const { floor } = step;
  const items = floor.furniture.filter((f) => step.own.includes(f.id) && !f.look_of);
  // a wall, a door or a window is pulled: what it takes along is looked at when it is let go
  const was = step.base.floors.find((f) => f.id === floor.id);
  const built = was && (was.rooms !== floor.rooms || was.openings !== floor.openings || was.walls !== floor.walls);
  // it goes only up or down: whether it fits there is for the eye, and the word would lie over the arrow
  const lifted = items.every((f) => was?.furniture.some((m) => m.id === f.id && m.x === f.x && m.z === f.z && m.rotation === f.rotation && (m.mount_y ?? null) !== (f.mount_y ?? null)));
  if (built || !items.length || lifted) return clear(h);
  if (drag?.base !== step.base) {
    const base = step.base.floors.find((f) => f.id === floor.id) ?? floor;
    clear(h);
    drag = { base: step.base, places: placesFor(h, base, step.own), at: performance.now(), timer: undefined, free: null };
    if (!matchMedia("(pointer: coarse)").matches) {
      const keys = document.createElement("div");
      keys.className = "fp3d-fit-keys";
      keys.textContent = h.ed.t("spot_keys");
      h.layer.append(keys);
    }
  }
  const d = drag!;
  const { places } = d;
  const bad = new Map(items.flatMap((f) => { const [t] = places.troubles(f, floor); return t ? [[f.id, t] as const] : []; }));
  paint(h, floor, items, bad);
  showGap(h, places, floor, bad.size || items.length > 1 ? null : items[0]);
  clearTimeout(d.timer);
  if (!bad.size) return showFree(h, items, (d.free = null), false);
  const search = () => {
    const by = places.nearest(items, floor);
    // it stays where it is while the item moves
    d.free = by && [items[0].x + by[0], items[0].z + by[1], items[0].rotation + (by[2] ?? 0)];
    d.at = performance.now();
    showFree(h, items, by, false);
  };
  const wait = SEARCH_MS - (performance.now() - d.at);
  if (wait <= 0) return search();
  showFree(h, items, d.free && [d.free[0] - items[0].x, d.free[1] - items[0].z, (d.free[2] ?? 0) - items[0].rotation], false);
  d.timer = setTimeout(() => drag === d && search(), wait);
}

/** Nothing is in hand: the chosen item, when it stands in a bad place nobody put aside. */
function rest(h: House): void {
  const { ed } = h;
  if (h.live.on) return;
  clear(h);
  const floor = h.plan;
  if (!floor || !ed.isEditor || ed._placing || ed.houseTool || !ed._furnitureId) return;
  const ids = ed.selection();
  const items = floor.furniture.filter((f) => ids.includes(f.id));
  if (!items.length || items.length > PLACE.many || (items.length > 1 && !items.every((f) => f.group && f.group === items[0].group))) return;
  clearTimeout(warm);
  if (items.every((f) => !ed.isFixedItem("furniture", f.id))) {
    warm = setTimeout(() => {
      if (h.live.on || h.plan !== floor) return;
      const p = placesFor(h, floor, ids);
      p.troubles(items[0]);
      p.nearest(items);
    }, 250);
  }
  const places = placesOf(ed._doc, floor);
  const bad = new Map(items.flatMap((f) => {
    const t = places.troubles(f, floor).find((x) => !asideKeys().has(`${x.kind}:${f.id}:${x.kind === "wall" ? "" : x.id}`));
    return t ? [[f.id, t] as const] : [];
  }));
  if (!bad.size) return;
  paint(h, floor, items, bad);
  const fixed = items.some((f) => ed.isFixedItem("furniture", f.id));
  showFree(h, items, fixed ? null : places.nearest(items, floor), true);
}

/** The press is on the free place, and no other thing stands before it. */
function onOffer(p: Point): boolean {
  const at = offer && p.floor();
  if (!at || !offer!.frames.some((f) => pointInPolygon(at, f))) return false;
  const hit = p.hit();
  return hit?.kind !== "device" && hit?.kind !== "opening" && (hit?.kind !== "furniture" || hit.y < PLACE.flat);
}

function press(h: House, p: Point): Drag | null {
  // on a rug the press would take the rug
  if (!offer || p.hit()?.kind !== "furniture" || !onOffer(p)) return null;
  return { move() {}, drop: (moved) => void (moved || take(h)), cancel() {} };
}

export const fit: HouseTool = {
  id: "fit",
  css: `.fp3d-fit{font:inherit;font-size:14px;font-weight:600;padding:6px 12px;border-radius:9px;border:1px solid;color:#fff;box-shadow:var(--fp3d-shadow);max-width:min(320px,calc(100% - 16px));box-sizing:border-box;text-align:center;text-wrap:balance}
.fp3d-fit-good{background:#06392a;border-color:#2fc391}.fp3d-fit-bad{background:#571320;border-color:#f27386}
button.fp3d-fit{cursor:pointer;min-height:36px;max-width:none;white-space:nowrap}@media (pointer:coarse){button.fp3d-fit{min-height:44px}}
.fp3d-fit-keys{position:absolute;bottom:72px;left:50%;transform:translateX(-50%);padding:8px 16px;border-radius:999px;background:var(--fp3d-chrome-solid);color:var(--fp3d-text);border:1px solid var(--fp3d-line);font-size:14px;white-space:nowrap}`,
  live,
  sync: rest,
  press,
  tap: (h, p) => onOffer(p) && take(h),
};
