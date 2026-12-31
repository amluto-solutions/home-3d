// A card of the furniture library pulled into the 3D house (#912). It is the same live change as moving an item
// (live.ts), so the colour for a good or a bad place, Escape and the one step of Undo are the same too. The floor as
// drawn does not have the new piece yet, and building a floor takes far longer than a frame: until it is built, the
// piece shows as a guest, a model of its own in the floor's materials.

import type { BufferGeometry, LineSegments, Material, Mesh, Object3D } from "three";
import { load3d } from "../../load3d.ts";
import { LAMP_MODEL, type Building, type Floor, type Furniture } from "../../model.ts";
import { ensureRecipes } from "../../pack-recipes.ts";
import { mountBase } from "../../packs.ts";
import { HOUSE_FINGER_PX, type CardMove } from "../library-drag.ts";
import type { House } from "./house.ts";
import { showGuides } from "./move.ts";
import { cardSpot } from "./on-wall.ts";
import type { HouseTool, Point } from "./types.ts";

const RAD = Math.PI / 180;
/** Built-in lamps that hang: their model has its ceiling this far above the foot (preview.ts buildModel). */
const HANGS = new Set(["ceiling", "pendant", "fan", "downlight", "spot", "panel"]);

type Spot = NonNullable<ReturnType<typeof cardSpot>>;
type Guest = (Mesh | LineSegments)[];
let build: ((f: Furniture) => BufferGeometry[]) | null = null;

/** The card over the house: the piece it becomes, and its model once that is there. */
let card: Card | null = null;
interface Card {
  h: House;
  type: string;
  ready: boolean;
  item: Furniture | null;
  guest: Guest | null;
  /** The width and height its model was made with. */
  size?: [number, number];
  roomId: string | null;
  /** It was clicked, not pulled: it is under the mouse until the next click. The plan as it was at its last step. */
  clicked?: boolean;
  mirror?: boolean;
  doc?: Building;
}

async function fetchModel(h: House, type: string): Promise<void> {
  const [mod] = await Promise.all([load3d(), h.ed.hass ? ensureRecipes(h.ed.hass, [type]) : undefined]);
  build = (f) => {
    const { buf, lines } = mod.buildModel({ type: f.type, w: f.w, d: f.d, h: f.h, variant: null, lamp: LAMP_MODEL[f.type] ?? null, mirror: !!f.mirror }, 0, "house");
    return [buf.geometry(), lines.geometry()];
  };
}

/** Where the model's foot is above the floor. */
export function footOf(floor: Floor, f: Furniture): number {
  return HANGS.has(LAMP_MODEL[f.type] ?? "") ? Math.max(0, floor.height - Math.max(f.h + 0.15, 0.6)) : mountBase(floor, f);
}

function show(h: House, floor: Floor, f: Furniture): void {
  const fv = h.floorDrawn;
  if (!card || !fv || !build) return;
  if (!card.guest) {
    const [solid, edges] = build(f);
    const lines = fv.group.children.find((m) => (m as LineSegments).isLineSegments && (m as LineSegments).geometry === fv.geo.lines) as LineSegments | undefined;
    const mesh = new h.lib.Mesh(solid, fv.wallMesh.material as Material);
    // (three.js is lent by the 3D bundle: the floor's own lines say how lines are made)
    card.guest = lines ? [mesh, new (lines.constructor as new (g: BufferGeometry, m: Material) => LineSegments)(edges, lines.material as Material)] : [mesh];
    for (const m of card.guest) m.frustumCulled = false;
    card.size = [f.w, f.h];
  }
  for (const m of card.guest) {
    if (m.parent !== fv.group) fv.group.add(m);
    m.position.set(f.x, footOf(floor, f), f.z);
    m.rotation.y = -f.rotation * RAD;
    m.scale.set(f.w / card.size![0], f.h / card.size![1], 1);
  }
  h.viewer.invalidate();
}

function drop(guest: Guest | null): void {
  for (const m of guest ?? []) {
    m.removeFromParent();
    m.geometry.dispose();
  }
}

/** Not over the house (any more): as before the card came. */
function leave(h: House): void {
  if (!card?.item) return;
  showGuides(h, []);
  drop(card.guest);
  card.item = card.guest = null;
  h.live.cancel();
}

/** The floor is built with the piece in it, or the piece is gone again (Undo): the guest goes. */
function untilBuilt(h: House, guest: Guest, id: string): void {
  const group: Object3D | null = guest[0].parent;
  const end = performance.now() + 8000;
  const look = () => {
    if (h.floorDrawn?.group === group && performance.now() < end && h.plan?.furniture.some((f) => f.id === id)) return void setTimeout(look, 60);
    drop(guest);
    h.viewer.invalidate();
  };
  look();
}

function onCard(h: House, e: CustomEvent<CardMove>): void {
  const { ed } = h;
  const { type, mirror, step, touch } = e.detail;
  if (step === "start") {
    if (card) leave(card.h);
    card = take(h, type);
    return;
  }
  const c = card;
  if (!c || c.h !== h) return;
  if (step === "cancel") {
    leave(h);
    card = null;
    return;
  }
  const box = h.viewer.host.getBoundingClientRect();
  const [x, y] = [e.detail.x - box.left, e.detail.y - box.top - (touch ? HOUSE_FINGER_PX : 0)];
  const free = e.detail.free || !ed._snapOn;
  const at = c.ready && !ed.houseTool && x >= 0 && y >= 0 && x <= box.width && y <= box.height ? cardSpot(h, type, { x, y }, free) : null;
  if (!at) leave(h);
  else if (step === "move" || !c.item) put(h, c, at, mirror);
  if (c.item) {
    e.detail.lift = HOUSE_FINGER_PX;
    e.preventDefault();
  }
  if (step === "drop") land(h, c, touch);
}

function take(h: House, type: string): Card {
  const mine: Card = { h, type, ready: false, item: null, guest: null, roomId: null };
  void fetchModel(h, type).then(() => (mine.ready = true), () => undefined);
  return mine;
}

/** The card's piece stands at a point of the floor, not yet in the plan. */
function put(h: House, c: Card, spot: Spot, mirror: boolean): void {
  const { ed } = h;
  const base = (c.item ? null : h.live.begin()) ?? ed._doc;
  const floor = base.floors.find((f) => f.id === ed._floorId);
  if (!floor) return leave(h);
  const id = c.item?.id;
  const next = ed.newFurniture(floor, c.type, mirror, spot);
  c.item = id ? { ...next, id } : next;
  c.roomId = spot.roomId;
  const item = c.item;
  const add = (f: Floor) => void f.furniture.push({ ...item });
  if (c.clicked) {
    // it may rest there for minutes: the draft, which is saved a moment after each change, does not get it before the click
    const with_ = ed.floorChanged(add, base, [item.id]);
    const its = with_?.floors.find((f) => f.id === ed._floorId);
    if (!with_ || !its) return leave(h);
    h.live.step = { base, next: with_, floor: its, ids: [item.id], own: [item.id] };
    c.doc = ed._doc;
    h.tell(h.live.step);
    // ("Let go to place" is for a drag: the hint says what a click does)
    h.layer.querySelector(".fp3d-fit-keys")?.remove();
  } else h.live.set(add, [item.id]);
  show(h, floor, item);
  showGuides(h, spot.guides);
}

/** The piece stays where it is. */
function land(h: House, c: Card, touch: boolean): void {
  const { ed } = h;
  card = null;
  if (!c.item) return;
  const { id } = c.item;
  showGuides(h, []);
  h.live.drop();
  if (c.guest) untilBuilt(h, c.guest, id);
  if (ed._sheeted) ed._sheet = "peek";
  if (c.roomId) ed._roomId = c.roomId;
  ed.selectItem("furniture", id);
  if (touch) ed.sayChange("note_added");
}

// ------------------------------------------------------------------ a card that was clicked (it waits in ed._placing)

/** The mouse moved over the picture: the clicked card's piece is under it, as while it is pulled there. */
function hover(h: House, e: PointerEvent): void {
  const { ed } = h;
  const held = ed._placing;
  if (e.pointerType === "touch" || e.buttons || !held || !ed.isEditor || ed.houseTool) return;
  if (!card?.clicked || card.h !== h || card.type !== held.type) {
    if (card && !card.clicked) return;
    if (card) leave(card.h);
    card = take(h, held.type);
    card.clicked = true;
  }
  const c = card;
  c.mirror = held.mirror;
  // the plan changed meanwhile (Undo): it starts from the new one
  if (c.item && c.doc !== ed._doc) leave(h);
  const r = h.viewer.host.getBoundingClientRect();
  const at = c.ready ? cardSpot(h, c.type, { x: e.clientX - r.left, y: e.clientY - r.top }, e.shiftKey || e.altKey || !ed._snapOn) : null;
  if (at) put(h, c, at, held.mirror);
  else leave(h);
}

/** Nothing is in hand any more, or the mouse left the picture. */
function letGo(h: House, forget: boolean): void {
  if (!card?.clicked || card.h !== h) return;
  leave(h);
  if (forget) card = null;
}

/** The click: it stands there. With Ctrl the next one is in hand at once. */
function click(h: House, p: Point): boolean {
  const c = card;
  if (!h.ed._placing || !c?.clicked || c.h !== h || !c.item) return false;
  const at = cardSpot(h, c.type, p, p.free || free);
  if (!at) return false;
  put(h, c, at, !!c.mirror);
  land(h, c, false);
  if (!more) h.ed.cancelPlacing();
  return true;
}
/** The keys at the last press: Ctrl, and Shift or Alt. */
let more = false;
let free = false;

/** The houses that listen; the editor's library sends what is pulled out of it. */
const listening = new WeakSet<House>();

export const library: HouseTool = {
  id: "library",
  sync(h) {
    if (!h.ed._placing) letGo(h, true);
    if (listening.has(h)) return;
    listening.add(h);
    const on = (e: Event) => {
      if (h.ed.house3d && h.ed.house3d !== h) return h.ed.removeEventListener("library-drag", on);
      if (h.ed.house3d === h) onCard(h, e as CustomEvent<CardMove>);
    };
    h.ed.addEventListener("library-drag", on);
    const { host } = h.viewer;
    let last: PointerEvent | null = null;
    host.addEventListener("pointermove", (e) => {
      if (!h.ed._placing) return;
      if (!last) requestAnimationFrame(() => (last && h.ed.house3d === h && hover(h, last), (last = null)));
      last = e;
    });
    host.addEventListener("pointerleave", () => ((last = null), letGo(h, false)));
    host.addEventListener("pointerdown", (e) => ((more = e.ctrlKey || e.metaKey), (free = e.shiftKey || e.altKey)), true);
  },
  tap: click,
};
