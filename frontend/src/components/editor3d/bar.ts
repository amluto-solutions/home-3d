// The buttons beside the chosen item, its ring to turn it, and Unlock on a locked one (#911). The buttons are the plan's
// own toolbar (editor/item-bar-view.ts) with the editor's own actions (itemActions), so the two never differ. During a
// drag they stay away. Shift or Ctrl with a click takes an item to the chosen ones or away, as in the plan.

import { html, render } from "lit";
import { partOrder } from "../../colour-parts.ts";
import { itemColourRoles } from "../../colour-roles.ts";
import { touchOnly } from "../../editor-hint.ts";
import { itemProfile } from "../../item-profile.ts";
import { furnitureFootprint, type Floor, type Furniture, type Vec2 } from "../../model.ts";
import { mountBase } from "../../packs.ts";
import { snapTolerance } from "../../geometry/snap-guides.ts";
import { distToSegment, patchItem, round } from "../editor/helpers.ts";
import { barButtons, STYLE } from "../editor/item-bar-view.ts";
import { setFoldOpen } from "../editor/item-sections.ts";
import { itemSpot } from "../editor/item-snap.ts";
import type { ItemAct } from "../editor/selection.ts";
import { arrowOver } from "./height.ts";
import type { House } from "./house.ts";
import { placeKnob, type Knob } from "./lay-out.ts";
import type { P3 } from "./marks.ts";
import { move } from "./move.ts";
import { hangTo, poseOf } from "./on-wall.ts";
import { meant, tap as choose } from "./select.ts";
import { FLAT } from "../../geometry/stands-on.ts";
import type { Drag, HouseTool, Point } from "./types.ts";

const RAD = Math.PI / 180;
const turned = (deg: number) => ((Math.round(deg * 10) / 10) % 360 + 360) % 360;

/** What is chosen, as the bar and the ring need it. */
interface Chosen {
  kind: "furniture" | "device";
  ids: string[];
  /** What it turns about, the heights of its foot and top (m above the floor), the ring's radius and the way its front looks. */
  centre: Vec2;
  base: number;
  top: number;
  radius: number;
  front: number;
  locked: boolean;
  /** The corners of its box: what the knob and the labels keep off. */
  corners: P3[];
}

/** A turn (degrees) in steps of 15, held longer at each quarter; `free`: single degrees. Pure. */
export function turnStop(deg: number, free: boolean): number {
  const quarter = Math.round(deg / 90) * 90;
  return turned(free ? Math.round(deg) : Math.abs(deg - quarter) <= 12 ? quarter : Math.round(deg / 15) * 15);
}

/** Turns things about a point, each with its place and its own front, clockwise in the plan. Pure but for `floor`. */
export function turnThings(floor: Floor, kind: Chosen["kind"], ids: readonly string[], [cx, cz]: Vec2, delta: number): void {
  const [c, s] = [Math.cos(delta * RAD), Math.sin(delta * RAD)];
  const list = kind === "device" ? floor.placements.filter((p) => ids.includes(p.entity_id)) : floor.furniture.filter((f) => ids.includes(f.id));
  for (const m of list) {
    const [dx, dz] = [m.x - cx, m.z - cz];
    // one thing turns on the spot: its place is not rounded again
    if (list.length > 1) Object.assign(m, { x: round(cx + dx * c - dz * s), z: round(cz + dx * s + dz * c) });
    m.rotation = turned((m.rotation ?? 0) + delta);
  }
}

/** The points of the ring; the first one is the knob: in front of the item where `front` is its turn. Pure. */
export function ringPoints([cx, cz]: Vec2, radius: number, front: number, y: number, n = 48): P3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = front * RAD + (i * 2 * Math.PI) / n;
    return [cx - Math.sin(a) * radius, y, cz + Math.cos(a) * radius] as const;
  });
}

/** The corners of the boxes of things on the floor. */
const cornersOf = (floor: Floor, items: readonly Furniture[]): P3[] =>
  items.flatMap((f) => {
    const y = f.mount_y ?? mountBase(floor, f);
    return furnitureFootprint(f).flatMap(([x, z]): P3[] => [[x, y, z], [x, y + f.h, z]]);
  });
const pinCorners = (x: number, z: number, y: number): P3[] => [-0.12, 0.12].flatMap((d): P3[] => [[x + d, y - 0.12, z + d], [x + d, y + 0.12, z - d]]);

function chosen(h: House): Chosen | null {
  const { ed, plan } = h;
  if (!plan || !ed.isEditor || ed._placing || ed.houseTool || ed._wallView || (ed._tool !== "select" && ed._tool !== "furniture")) return null;
  if (ed._deviceId) {
    const d = plan.placements.find((p) => p.entity_id === ed._deviceId);
    return d ? { kind: "device", ids: [d.entity_id], centre: [d.x, d.z], base: 0, top: d.y ?? 0.4, radius: 0.5, front: d.rotation ?? 0, locked: ed.isFixedItem("device", d.entity_id), corners: pinCorners(d.x, d.z, d.y ?? 0.4) } : null;
  }
  const ids = ed._furnitureId ? ed.selection() : [];
  const items = plan.furniture.filter((f) => ids.includes(f.id));
  if (!items.length) return null;
  const centre: Vec2 = items.length > 1 ? ed.selectionCentre(ids) : [items[0].x, items[0].z];
  const foot = (f: Furniture) => f.mount_y ?? mountBase(plan, f);
  const reach = Math.max(...items.flatMap((f) => furnitureFootprint(f).map((p) => Math.hypot(p[0] - centre[0], p[1] - centre[1]))));
  // round one item the ring goes round it; round several it stays small enough to have its knob in the picture
  const radius = Math.max(0.45, items.length > 1 ? Math.min(reach, 1) : reach + 0.2);
  return {
    kind: "furniture",
    ids,
    centre,
    base: Math.min(...items.map(foot)),
    top: Math.max(...items.map((f) => foot(f) + f.h)),
    radius,
    front: items.length > 1 ? 0 : items[0].rotation,
    locked: ids.some((id) => ed.isFixedItem("furniture", id)),
    corners: [...cornersOf(plan, items), ...arrowOver(h)],
  };
}

/** The ring's own drag: what it turned so far. */
let turning: { at: Chosen; by: number } | null = null;
/** The ring as it is drawn: whose, and where its knob found room. */
let ring: { h: House; c: Chosen; ids: string; knob: Knob; view: string } | null = null;
/** Move was pressed: the next tap says where to. */
let armed: { h: House; ids: string } | null = null;
const isArmed = (h: House, c: Chosen) => armed?.h === h && armed.ids === c.ids.join();

// ---------------------------------------------------------------- what the buttons do

/** The panel at the item's colours or its picker: they are there once, not a second time in the house. */
function openPanel(h: House, f: Furniture, what: "replace" | "colour"): void {
  const { ed } = h;
  setFoldOpen(itemProfile(f.type), "appearance", true);
  ed._sideOpen = true;
  ed.setSideFolded(false);
  if (ed._sheeted) ed._sheet = "half";
  const role = partOrder(itemColourRoles(f.type))[0];
  if (what === "replace") ed._itemPicker = true;
  else if (role && !ed.openPart(f)) ed.togglePart(f, role);
  ed.requestUpdate();
  if (what === "colour") void ed.updateComplete.then(() => ed.renderRoot.querySelector(".fp3d-parts")?.scrollIntoView({ block: "nearest" }));
}

function actions(h: House, c: Chosen): (ItemAct & { wide?: boolean })[] {
  const { ed } = h;
  const id = c.kind === "device" ? c.ids[0] : ed._furnitureId!;
  const many = c.ids.length > 1;
  const own = ed.itemActions(c.kind, id);
  const of = (key: string) => own.filter((a) => a.key === key);
  const lock = (on: boolean) => (many ? ed.lockSelection(on) : ed.toggleFixed(c.kind, id));
  if (c.locked) {
    const unlock = () => {
      ed._fixedHint = false;
      lock(false);
    };
    return [{ key: "unlock", icon: "", label: ed.t("cable_unlock"), wide: true, run: unlock }];
  }
  const f = many ? undefined : ed.furnitureItem;
  const arm = () => {
    armed = isArmed(h, c) ? null : { h, ids: c.ids.join() };
    draw(h);
  };
  return [
    { key: "move", icon: "", label: ed.t("bar_move"), pressed: isArmed(h, c), run: arm },
    ...(c.kind === "device" ? [{ key: "rotate", icon: "", label: ed.t("bar_turn_right"), run: () => ed.updateDevice({ rotation: turned(c.front + 90) }) }] : of("rotate")),
    ...of("duplicate"),
    ...(f ? [{ key: "replace", icon: "", label: ed.t("bar_replace"), run: () => openPanel(h, f, "replace") }] : []),
    ...(f && itemColourRoles(f.type).length ? [{ key: "colour", icon: "", label: ed.t("bar_colour"), run: () => openPanel(h, f, "colour") }] : []),
    ...of("lock").map((a) => ({ ...a, run: () => lock(true) })),
    ...of("delete"),
  ];
}

/** The chosen things to a place on the floor: one with the plan's snapping, several with their places to each other. */
function moveTo(h: House, c: Chosen, at: Vec2, p: Point): void {
  const { free } = p;
  const { ed } = h;
  const floor = ed.floor;
  const { grid, wall_interior: wallInterior, wall_exterior: wallExterior } = ed._doc.settings;
  const item = c.kind === "furniture" && c.ids.length === 1 ? floor?.furniture.find((f) => f.id === c.ids[0]) : undefined;
  if (floor && item) {
    const wall = hangTo(h, floor, item, p, free);
    const { guides: _guides, ...pose } = wall ? { guides: 0, ...poseOf(wall) } : itemSpot(floor, item, at[0], at[1], { grid, free, lines: ed.alignLinesFor(floor, item.id), tolerance: snapTolerance(1 / h.metresPerPixel(at)), wallInterior, wallExterior });
    ed.change((_, f) => patchItem(f.furniture.find((m) => m.id === item.id), pose));
    return;
  }
  const g = free ? 0.01 : grid;
  const [dx, dz] = [0, 1].map((i) => Math.round((at[i] - c.centre[i]) / g) * g);
  ed.change((_, f) => {
    for (const m of c.kind === "device" ? f.placements.filter((p) => c.ids.includes(p.entity_id)) : f.furniture.filter((p) => c.ids.includes(p.id))) Object.assign(m, { x: round(m.x + dx), z: round(m.z + dz) });
  });
}

// ---------------------------------------------------------------- what shows

/** The ring with its knob where that has room: `need` px from the item, so that a press on the item is a press on the item. */
const ringOf = (c: Chosen, { grow, slide }: Knob, n?: number) => ringPoints(c.centre, c.radius * grow, c.front + slide, c.base + 0.02, n);

function drawRing(h: House, c: Chosen | null): void {
  if (!c) {
    ring = ring?.h === h ? null : ring;
    h.marks.set("turn", null);
    h.labels.set("turn", null);
    return void h.labels.set("turn-deg", null);
  }
  const ids = c.ids.join();
  const same = ring?.h === h && ring.ids === ids ? ring : null;
  ring = { h, c, ids, knob: same?.knob ?? { grow: 1, slide: 0 }, view: "" };
  // in hand it stays as it is
  if (!turning) findRoom(h, !same);
  showRing(h);
}

/** Looks for the knob's place from where the camera stands. True: it moved. */
function findRoom(h: House, fresh = false): boolean {
  if (!ring || ring.h !== h || !h.viewer.size?.w) return false;
  const { c, knob } = ring;
  const { size } = h.viewer;
  const item = c.corners.flatMap((p) => h.screen(p) ?? []);
  if (item.length < c.corners.length) return false;
  const next = placeKnob((k) => h.screen(ringOf(c, k, 1)[0]), item, touchOnly() ? 44 : 24, h.labels.taken, size, fresh ? null : knob);
  if (next.grow === knob.grow && next.slide === knob.slide) return false;
  ring.knob = next;
  return true;
}

function showRing(h: House): void {
  const { c, knob } = ring!;
  const points = ringOf(c, knob);
  h.marks.set("turn", { points, width: 4, dash: 6 });
  const el = h.labels.set("turn", { at: points[0], side: "on", rank: 0 });
  if (!el.firstChild) render(html`<span class="fp3d-knob"></span>`, el);
  render(html`<span class="fp3d-knob-deg" ?data-on=${!!turning}>${Math.round(c.front)}°</span>`, h.labels.set("turn-deg", { at: points[0], side: "right", gap: 19, rank: 4 }));
}

/** Before a frame: the ring follows the camera, for its knob keeps its distance on the screen. */
function frame(h: House): void {
  if (!ring || ring.h !== h || turning) return;
  // (the picture is drawn after this: the camera may stand elsewhere than in the last one)
  h.viewer.camera.updateMatrixWorld();
  const m = h.viewer.camera.matrixWorld.elements;
  const { w, h: high } = h.viewer.size;
  const view = `${m.map((v) => v.toFixed(3)).join()}|${w}|${high}|${h.labels.taken.map((b) => [b.x, b.y, b.w, b.h].map(Math.round).join()).join(";")}`;
  if (view === ring.view) return;
  ring.view = view;
  if (findRoom(h)) showRing(h);
}

function draw(h: House): void {
  watchKeys();
  const c = h.live.step ? null : chosen(h);
  if (!c || !isArmed(h, c) || c.locked) armed = null;
  h.labels.about = c?.corners ?? null;
  drawRing(h, c && !c.locked ? c : null);
  if (!c) return void h.labels.set("bar", null);
  const { ed } = h;
  const one = c.ids.length === 1 ? ed.furnitureItem : undefined;
  const name = c.kind === "device" ? String(ed.hass?.states?.[c.ids[0]]?.attributes?.friendly_name ?? c.ids[0]) : one ? ed.itemTitle(one) : ed.t("multi_title", { n: c.ids.length });
  render(html`${barButtons(ed, actions(h, c), { label: ed.t("bar_label", { name }), touch: touchOnly(), escape: () => disarm(h) })}${armed ? html`<span class="fp3d-house-chip fp3d-bar-say" role="status">${ed.t("bar_move_tap")}</span>` : ""}`, h.labels.set("bar", { at: [c.centre[0], c.top, c.centre[1]], live: true, keep: true, gap: 14, rank: 1 }));
}

// ---------------------------------------------------------------- the pointer

/** Shift, Ctrl or Cmd held at the last press: the viewer does not pass them on. */
let several = false;
let watching = false;
function watchKeys(): void {
  if (watching || typeof window === "undefined" || !window.addEventListener) return;
  watching = true;
  window.addEventListener("pointerdown", (e) => (several = e.shiftKey || e.ctrlKey || e.metaKey), true);
}

/** Whether a press takes the ring: its knob, with a mouse any point of it where nothing else stands (#920); never where the item itself is pressed. */
function onRing(h: House, c: Chosen, p: Point): boolean {
  const pts = ringOf(c, ring?.h === h && ring.ids === c.ids.join() ? ring.knob : { grow: 1, slide: 0 }).map((q) => h.screen(q));
  const knob = pts[0];
  if (knob && Math.hypot(knob.x - p.x, knob.y - p.y) <= (p.type === "touch" ? 26 : 16)) return true;
  if (p.type !== "mouse") return false;
  const under = p.hit();
  if (under && under.kind !== "room" && (h.plan?.furniture.find((f) => f.id === under.id)?.h ?? 1) > FLAT) return false;
  return pts.some((a, i) => {
    const b = pts[(i + 1) % pts.length];
    return !!a && !!b && distToSegment([p.x, p.y], [a.x, a.y], [b.x, b.y]) <= 7;
  });
}

function turn(h: House, c: Chosen, p: Point): Drag | null {
  const angle = (q: Point) => {
    const at = q.floor(c.base);
    return at && Math.atan2(-(at[0] - c.centre[0]), at[1] - c.centre[1]) / RAD;
  };
  const from = angle(p);
  if (from === null) return null;
  h.live.begin();
  return {
    move(q) {
      const now = angle(q);
      if (now === null) return;
      turning = { at: c, by: turnStop(c.front + now - from, q.free) - c.front };
      const { by } = turning;
      h.live.set((f) => turnThings(f, c.kind, c.ids, c.centre, by), c.ids);
    },
    drop(moved) {
      turning = null;
      h.live.drop();
      // a plain press on it is meant for what lies under it (#920)
      const under = moved ? null : p.near();
      if (under && under.kind !== "room") choose(h, p);
    },
    cancel() {
      turning = null;
      h.live.cancel();
    },
  };
}

function press(h: House, p: Point): Drag | "view" | null {
  const mode = h.ed._multiMode;
  if (((several && p.type === "mouse") || mode) && h.ed.isEditor && !h.ed._placing) {
    const hit = p.type === "mouse" ? p.hit() : p.near();
    if (hit?.kind !== "furniture") return null;
    const id = mode ? meant(h, hit.id) : hit.id;
    // a finger moves only what is chosen already, else it turns the house: its tap comes to tap() below
    if (p.type === "touch" && !h.ed.selection().includes(id)) return null;
    // a click adds it or takes it away; a drag with Shift moves it without snapping, as before
    let drag: Drag | "view" | null | undefined;
    const held = () => (typeof drag === "object" ? drag : null);
    return {
      move(q) {
        if (drag === undefined) drag = move.press!(h, p);
        held()?.move(q);
      },
      drop(moved) {
        if (!moved) h.ed.toggleMulti(id);
        held()?.drop(moved);
      },
      cancel: () => held()?.cancel(),
    };
  }
  const c = chosen(h);
  // Move waits for its place: a tap says it, a drag turns the house
  if (c && isArmed(h, c)) return "view";
  if (!c || c.locked || !onRing(h, c, p)) return null;
  const hit = p.hit();
  return hit && hit.kind !== "room" && c.ids.includes(hit.id) ? null : turn(h, c, p);
}

function tap(h: House, p: Point): boolean {
  const c = chosen(h);
  // "Select several" (#943): a finger's tap adds a thing or takes it away, one beside them keeps what is chosen
  if (h.ed._multiMode && h.ed.isEditor && !(c && isArmed(h, c))) {
    const hit = p.near();
    if (hit?.kind === "furniture") h.ed.toggleMulti(meant(h, hit.id));
    return true;
  }
  // a click with Shift or Ctrl that meets nothing keeps what is chosen
  if (c && several && !isArmed(h, c) && p.hit()?.kind !== "furniture") return true;
  if (!c || !isArmed(h, c)) return false;
  const at = p.floor();
  armed = null;
  if (at) moveTo(h, c, at, p);
  draw(h);
  return true;
}

/** Move no longer waits. False: it did not. */
function disarm(h: House): boolean {
  if (armed?.h !== h) return false;
  armed = null;
  draw(h);
  return true;
}

export const bar: HouseTool = {
  id: "bar",
  css: `${STYLE.cssText}
.fp3d-house-label[data-label=bar]{display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none}
.fp3d-house-label[data-label=bar] .fp3d-itembar{position:static}
.fp3d-house:has(>.fp3d-house-label[data-label=bar]){z-index:2}
.fp3d-knob{display:block;width:22px;height:22px;border-radius:50%;box-sizing:border-box;background:var(--fp3d-accent);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4)}
.fp3d-knob-deg{display:block;padding:3px 9px;border-radius:8px;background:var(--fp3d-chrome-solid);color:var(--fp3d-text);font-size:14px;font-weight:600}
.fp3d-phone .fp3d-knob-deg:not([data-on]){display:none}`,
  sync: draw,
  press,
  tap,
  frame,
  key: (h, e) => e.key === "Escape" && disarm(h),
  live(h, step) {
    if (!step) return draw(h);
    h.labels.set("bar", null);
    const items = step.floor.furniture.filter((f) => step.own.includes(f.id));
    h.labels.about = items.length ? cornersOf(step.floor, items) : null;
    const t = turning;
    drawRing(h, t ? { ...t.at, front: turned(t.at.front + t.by) } : null);
  },
};
