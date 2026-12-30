// The Warnings (#914): a calm amber counter in the toolbar, and its list for the floor in hand. A press on a line goes to
// the place and chooses the thing, "Repair" moves it to the nearest free place (one step of Undo), "Put aside" takes the
// line out until "Show again". Nothing here blocks anything. The rules are place-rules.ts; the numbers in the 3D house
// are editor3d/warnings.ts. A lazy chunk (overlap.ts).

import { html, nothing } from "lit";
import { ref } from "lit/directives/ref.js";
import { announce } from "../../announce.ts";
import { entityName } from "../../devices.ts";
import { furnitureName } from "../../furniture-names.ts";
import { stairHoleParts } from "../../geometry/stair-holes.ts";
import { furnitureFootprint, type Building, type Floor, type Furniture, type Vec2 } from "../../model.ts";
import { mountBase, packsVersion } from "../../packs.ts";
import type { Fp3dEditor } from "../editor.ts";
import { round } from "./helpers.ts";
import { Places, warningsOf, type Trouble, type Warning, type Way } from "./place-rules.ts";

export const MENU = "warnings";
const KEY = "home3d.warningsAside";
/** So many are kept: the oldest go first. */
const MOST_ASIDE = 300;

// ------------------------------------------------------------------ what is put aside (on this device)

let aside: Set<string> | null = null;
export function asideKeys(): ReadonlySet<string> {
  if (aside) return aside;
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    aside = new Set(Array.isArray(kept) ? kept.filter((k) => typeof k === "string") : []);
  } catch {
    aside = new Set();
  }
  return aside;
}
/** Puts warnings aside, or brings them back. */
export function putAside(keys: readonly string[], away: boolean): void {
  const now = new Set(asideKeys());
  for (const k of keys) away ? now.add(k) : now.delete(k);
  aside = new Set([...now].slice(-MOST_ASIDE));
  try {
    localStorage.setItem(KEY, JSON.stringify([...aside]));
  } catch {
    // no storage: for this visit
  }
}

// ------------------------------------------------------------------ the floor's warnings, asked once for each plan

/** Where the floor is open: its stairwells and the stairs from below. */
export const holesOf = (doc: Building, floor: Floor): Vec2[][] => stairHoleParts(doc.floors, floor);

const places = new WeakMap<Floor, { v: number; ext: number; int: number; floors: readonly Floor[]; p: Places }>();
/** The rules at work on a floor as it is; kept as long as the floor is the same. */
export function placesOf(doc: Building, floor: Floor): Places {
  const { wall_exterior: ext, wall_interior: int } = doc.settings;
  const v = packsVersion();
  const had = places.get(floor);
  if (had && had.v === v && had.ext === ext && had.int === int && had.floors.every((f, i) => f === doc.floors[i] || f.id === floor.id)) return had.p;
  const p = new Places(doc.settings, floor, [], holesOf(doc, floor));
  places.set(floor, { v, ext, int, floors: doc.floors, p });
  return p;
}

interface Kept {
  p: Places;
  pairs: string;
  aside: ReadonlySet<string>;
  floorId: string;
  list: Warning[];
  /** How many of this floor are put aside. */
  hidden: string[];
}
const lists = new WeakMap<Fp3dEditor, Kept>();
const NONE: Kept = { p: null as never, pairs: "", aside: new Set(), floorId: "", list: [], hidden: [] };

function listOf(ed: Fp3dEditor, floor: Floor, pairs: readonly string[]): Kept {
  const had = lists.get(ed);
  // while something is dragged the list rests: it is asked again when it is let go
  if (had?.floorId === floor.id && (ed.drag || ed.house3d?.live.on)) return had;
  const p = placesOf(ed._doc, floor);
  const key = pairs.join();
  if (had && had.p === p && had.pairs === key && had.aside === asideKeys()) return had;
  const list = warningsOf(p, pairs, asideKeys());
  const all = asideKeys().size ? warningsOf(p, pairs) : list;
  const shown = new Set(list.map((w) => w.key));
  const now = { p, pairs: key, aside: asideKeys(), floorId: floor.id, list, hidden: all.map((w) => w.key).filter((k) => !shown.has(k) && asideKeys().has(k)) };
  lists.set(ed, now);
  return now;
}
/** The list as it was drawn last. */
export const lastList = (ed: Fp3dEditor): Warning[] => (lists.get(ed) ?? NONE).list;

// ------------------------------------------------------------------ words

export const itemName = (ed: Fp3dEditor, f: Furniture | undefined): string => (f ? f.name || furnitureName(ed.hass, f.type) : "");
const roomName = (floor: Floor, id: string | null) => floor.rooms.find((r) => r.id === id)?.name || "";

/** "Blocks the door to Kitchen". */
export function reason(ed: Fp3dEditor, floor: Floor, t: Trouble): string {
  if (t.kind === "wall") return ed.t("spot_wall");
  if (t.kind === "hole") return ed.t("spot_hole");
  if (t.kind === "opening") return ed.t("spot_opening");
  if (t.kind === "item") return ed.t("spot_item", { name: itemName(ed, floor.furniture.find((f) => f.id === t.id)) });
  const room = roomName(floor, t.to);
  return room ? ed.t("spot_door", { room }) : ed.t("spot_door_out");
}

function words(ed: Fp3dEditor, floor: Floor, w: Warning): [title: string, why: string] {
  if (w.kind === "rooms") return [`${roomName(floor, w.id)} / ${roomName(floor, w.other)}`, ed.t("spot_rooms")];
  if (w.kind === "device") return [floor.placements.find((p) => p.entity_id === w.id)?.name || (ed.hass ? entityName(ed.hass, w.id) : w.id), ed.t("spot_device")];
  return [itemName(ed, floor.furniture.find((f) => f.id === w.id)), reason(ed, floor, w.trouble)];
}

// ------------------------------------------------------------------ what a line does

function fly(ed: Fp3dEditor, at: Vec2): void {
  ed.house3d?.showSpot(at);
}

function go(ed: Fp3dEditor, w: Warning): void {
  const kind = w.kind === "item" ? "furniture" : w.kind === "device" ? "device" : "room";
  // a phone has no room for the list and the place
  if (ed._phone) ed._toolMenu = null;
  if (ed._tool !== "select" && ed._tool !== "furniture") ed.setTool("select");
  if (ed.house3d) ed.selectFrom3d(kind, w.id);
  else ed.selectItem(kind, w.id);
  if (!ed.planHidden()) ed.showPoint(...w.at);
  fly(ed, w.at);
}

/** What moves together: the item, with its block and a camera's look with its camera (change() sees to that). */
const setOf = (floor: Floor, id: string): Furniture[] => {
  const f = floor.furniture.find((m) => m.id === id);
  return !f ? [] : f.group ? [f, ...floor.furniture.filter((m) => m !== f && m.group === f.group)] : [f];
};

/** How far copies go from their originals to stand free beside them; null: there is no such place, or they need none. */
export function besideOf(ed: Fp3dEditor, copies: readonly Furniture[]): Way | null {
  const by = ed.floor && placesOf(ed._doc, ed.floor).nearest(copies, ed.floor, 0.001);
  return by && Math.hypot(by[0], by[1]) > 0.05 ? by : null;
}

/** Moves items by a step, as one change with its Undo. What stands on them goes along (plan-view.ts change). */
export function shift(ed: Fp3dEditor, ids: readonly string[], [dx, dz, turn]: Way): void {
  ed.change((_, f) => f.furniture.forEach((m) => ids.includes(m.id) && Object.assign(m, { x: round(m.x + dx), z: round(m.z + dz), ...(turn ? { rotation: (((m.rotation + turn) % 360) + 360) % 360 } : {}) })));
}

const unlock = (ed: Fp3dEditor, ids: readonly string[]) =>
  ed.change((_, f) => {
    for (const m of f.furniture) if (ids.includes(m.id)) m.locked = false;
    for (const d of f.placements) if (ids.includes(d.entity_id)) d.locked = false;
  });

/** How a warning is repaired; null: there is no place for it, or only a person can (rooms). */
function repairOf(ed: Fp3dEditor, floor: Floor, w: Warning): (() => void) | null {
  const p = placesOf(ed._doc, floor);
  if (w.kind === "rooms") return null;
  if (w.kind === "device") {
    const room = p.nearestRoom({ x: w.at[0], z: w.at[1] });
    const to = room && p.middle(room);
    return to ? () => ed.change((_, f) => Object.assign(f.placements.find((d) => d.entity_id === w.id) ?? {}, { x: round(to[0]), z: round(to[1]) })) : null;
  }
  const set = setOf(floor, w.id);
  const by = p.nearest(set);
  return by && (() => shift(ed, set.map((m) => m.id), by));
}
const repairs = new WeakMap<Warning, (() => void) | null>();
const kept = (ed: Fp3dEditor, floor: Floor, w: Warning) => {
  if (!repairs.has(w)) repairs.set(w, repairOf(ed, floor, w));
  return repairs.get(w)!;
};

function repair(ed: Fp3dEditor, w: Warning, run: () => void, name: string): void {
  run();
  announce(ed.t("spot_repaired", { name }));
  const f = ed.floor?.furniture.find((m) => m.id === w.id);
  const d = ed.floor?.placements.find((m) => m.entity_id === w.id);
  const at = f ?? d;
  if (at) go(ed, { ...w, at: [at.x, at.z] } as Warning);
}

// ------------------------------------------------------------------ the toolbar's part

const CSS = `.fp3d-toolbar .fp3d-warnings.fp3d-warn > button.fp3d-warn-count{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;font:inherit;font-size:14px;font-weight:600;min-height:36px;padding:0 12px;border-radius:9px;cursor:pointer;color:var(--fp3d-warm);background:color-mix(in srgb,var(--fp3d-warm) 14%,transparent);border:1px solid color-mix(in srgb,var(--fp3d-warm) 45%,transparent)}
.fp3d-warnings .fp3d-menu{width:min(360px,calc(100vw - 32px));box-sizing:border-box;padding:10px;color:var(--fp3d-text);font-size:14px;cursor:default}
.fp3d-warnings .fp3d-warn-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:700;padding-inline-start:4px}
.fp3d-warnings .fp3d-menu button{font:inherit;font-size:13px;min-height:36px;padding:0 12px;border-radius:9px;border:1px solid var(--fp3d-line);background:none;color:var(--fp3d-text);cursor:pointer}
.fp3d-warnings .fp3d-menu button:hover{background:rgba(120,190,255,.12)}
.fp3d-warnings .fp3d-menu button.fp3d-warn-x{border:0;min-width:36px;padding:0;font-size:16px}
.fp3d-warn-row{border-top:1px solid var(--fp3d-line);padding:8px 0;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;align-items:center}
.fp3d-warnings .fp3d-menu button.fp3d-warn-go{display:grid;grid-template-columns:26px minmax(0,1fr);gap:0 10px;align-items:center;text-align:start;border:0;padding:4px;height:auto}
.fp3d-warn-go i{grid-row:span 2;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:700;background:var(--fp3d-warm);color:#1c1303}
.fp3d-warn-go b{font-size:14px}
.fp3d-warn-go span,.fp3d-warn-none{color:var(--fp3d-muted)}
.fp3d-warn-do{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:0 8px;align-items:center;padding-inline-start:28px}
.fp3d-warnings .fp3d-menu button.fp3d-warn-aside{border-color:transparent;color:var(--fp3d-muted)}
.fp3d-phone .fp3d-warnings.fp3d-warn{padding:0;border:0;background:var(--fp3d-chrome-solid);border-radius:9px}
.fp3d-phone .fp3d-warnings .fp3d-menu{left:0;right:auto}
/* the panel at the right stays whole: the list ends where it begins */
.h3d-editor:has(> aside.fp3d-side:not(.fp3d-side-strip,.fp3d-sheet,[data-floating])):not(:has(> .fp3d-both-small)) .fp3d-warnings{position:static}
.h3d-editor:has(> aside.fp3d-side:not(.fp3d-side-strip,.fp3d-sheet,[data-floating])):not(:has(> .fp3d-both-small)) .fp3d-warnings .fp3d-menu{right:calc(var(--fp3d-side-w,340px) + 8px)}
@media (pointer:coarse){.fp3d-warnings .fp3d-menu button,.fp3d-warnings > button{min-height:44px}.fp3d-warnings .fp3d-menu button.fp3d-warn-x{min-width:44px}}`;
const SIGN = html`<svg viewBox="0 0 24 24" width="1.15em" height="1.15em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 21 19.5H3zM12 10v4M12 16.8v.1" /></svg>`;

/** While the list is open the house has its numbers at the places, and the outline of the thing on the floor. */
export function drawNumbers(ed: Fp3dEditor): void {
  const h = ed.house3d;
  if (!h) return;
  h.marks.clear("warn-");
  h.labels.clear("warn-");
  // the list says the reason: over the item it would lie on the number
  h.layer.classList.toggle("fp3d-warn-open", ed._toolMenu === MENU);
  const floor = h.plan;
  if (ed._toolMenu !== MENU || !floor || h.live.on) return;
  const color = getComputedStyle(h.layer).getPropertyValue("--fp3d-warm").trim() || "#ffb547";
  lastList(ed).forEach((w, i) => {
    const f = w.kind === "item" ? floor.furniture.find((m) => m.id === w.id) : undefined;
    const points = f ? furnitureFootprint(f) : w.kind === "rooms" ? floor.rooms.find((r) => r.id === w.id)?.points : undefined;
    if (points) h.marks.set(`warn-${i}`, { points, color, width: 3, fill: 0.15, behind: true });
    // the chosen one has its frame, and its bar stands where the number would
    if (w.id === ed._furnitureId || w.id === ed._deviceId) return;
    const el = h.labels.set(`warn-${i}`, { at: [w.at[0], f ? mountBase(floor, f) + f.h : 0.1, w.at[1]], gap: 4 });
    el.classList.add("fp3d-warn-dot");
    el.textContent = String(i + 1);
  });
}
/** The list came, changed or went: the numbers with it. Each editor has one function, so that Lit calls it only then. */
const shows = new WeakMap<Fp3dEditor, (el?: Element) => void>();
const onShown = (ed: Fp3dEditor) => {
  let f = shows.get(ed);
  if (!f) shows.set(ed, (f = () => queueMicrotask(() => drawNumbers(ed))));
  return f;
};
const hide = (ed: Fp3dEditor, keys: readonly string[], away: boolean) => {
  putAside(keys, away);
  ed.requestUpdate();
  // the house asks again too: the red of the chosen item, the numbers
  void ed.updateComplete.then(() => ed.house3d && !ed.house3d.live.on && ed.house3d.tell(null));
};

export function renderList(ed: Fp3dEditor, floor: Floor, pairs: readonly string[]) {
  const { list, hidden } = listOf(ed, floor, pairs);
  const open = ed._toolMenu === MENU;
  // an open list stays when its last line went, to say so and to bring back what is put aside
  if (!list.length && !hidden.length && !open) return nothing;
  const n = list.length;
  const count = n === 1 ? ed.t("spot_one") : n ? ed.t("spot_n", { n }) : ed.t("spot_title");
  const close = () => (ed._toolMenu = null);
  return html`<div class="fp3d-warn fp3d-menu-wrap fp3d-warnings">
    <style>${CSS}</style>
    <button class="fp3d-warn-count" aria-haspopup="dialog" aria-expanded=${open} title=${ed.t("spot_title")} aria-label=${count} @click=${() => ed.openToolMenu(open ? null : MENU)}>${SIGN} ${ed._phone ? n || "" : count}</button>
    ${open
      ? html`<div class="fp3d-menu fp3d-menu-right" role="dialog" aria-label=${ed.t("spot_title")} ${ref(onShown(ed))} @keydown=${(e: KeyboardEvent) => ed.menuKeys(e)}>
          <div class="fp3d-warn-head"><span>${n ? count : ed.t("spot_none")}</span><button class="fp3d-warn-x" aria-label=${ed.t("close")} title=${ed.t("close")} @click=${close}>\u2715</button></div>
          ${list.map((w, i) => {
            const [title, why] = words(ed, floor, w);
            const kind = w.kind === "device" ? "device" : "furniture";
            const set = w.kind === "rooms" ? [] : w.kind === "item" ? setOf(floor, w.id).map((m) => m.id) : [w.id];
            const locked = set.some((id) => ed.isFixedItem(kind, id));
            const run = ed.isEditor && !locked && w.kind !== "rooms" ? kept(ed, floor, w) : null;
            const full = !locked && !run && w.kind !== "rooms";
            return html`<div class="fp3d-warn-row">
              <button class="fp3d-warn-go" @click=${() => go(ed, w)}><i>${i + 1}</i><b>${title}</b><span>${why}</span></button>
              ${ed.isEditor
                ? html`${locked
                      ? html`<button @click=${() => unlock(ed, set)}>${ed.t("cable_unlock")}</button>`
                      : run
                        ? html`<button @click=${() => repair(ed, w, run, title)}>${ed.t("spot_repair")}</button>`
                        : nothing}
                    <div class="fp3d-warn-do"><button class="fp3d-warn-aside" @click=${() => hide(ed, [w.key], true)}>${ed.t("spot_aside")}</button>${full ? html`<span class="fp3d-warn-none">${ed.t("spot_full")}</span>` : nothing}
                  </div>`
                : nothing}
            </div>`;
          })}
          ${hidden.length ? html`<div class="fp3d-warn-row"><button class="fp3d-warn-aside" @click=${() => hide(ed, hidden, false)}>${ed.t("spot_back", { n: hidden.length })}</button></div>` : nothing}
        </div>`
      : nothing}
  </div>`;
}
