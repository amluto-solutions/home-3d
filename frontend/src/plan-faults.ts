// The check of a saved plan (#817): what points to something that is not there, what an import broke, and what Home 3D
// linked by itself and wants a yes for. Each fault comes with its repair, a change of the plan. Pure code; it loads with
// Settings (editor/plan-faults-form.ts) and with the device health layer, never with the 3D view.

import { areaEntities, onRobot } from "./devices.ts";
import { isPath, type ItemAction } from "./item-actions.ts";
import { repairLetters, repairText } from "./letters.ts";
import { pointInPolygon, polygonArea, type Building, type Floor, type Room, type TileSpec } from "./model.ts";
import { isEntityLink } from "./transfer.ts";
import type { HomeAssistant } from "./types.ts";

/** Where in the plan a fault is: a thing on a floor, or a setting of the house (no floor). */
export interface FaultPlace {
  what: "furniture" | "opening" | "room" | "outdoor" | "placement" | "button" | "setting";
  floorId: string | null;
  id: string;
}

export type PlanFault =
  /** Linked, but Home Assistant does not know the entity. `fixed`: a part that is nothing without it, so it can only be replaced. */
  | { kind: "gone"; entity: string; places: FaultPlace[]; fixed: boolean }
  /** A door or window that follows a sensor of a robot vacuum or mower. */
  | { kind: "robot"; entity: string; places: FaultPlace[] }
  /** A door or window that got its sensor by itself, not seen by anybody yet. */
  | { kind: "new_link"; entity: string; places: FaultPlace[] }
  /** Letters broken by an import, and the text as it was meant. */
  | { kind: "letters"; text: string; good: string }
  /** "Open a page" with a text that is no path; `fix`: what it most likely means (null: nobody can tell). */
  | { kind: "path"; text: string; fix: PathFix | null; places: FaultPlace[] }
  /** A chimney, a void or a cupboard without a device that stands in the lists of rooms. */
  | { kind: "no_room"; name: string; places: FaultPlace[] };

export interface PathFix {
  action: "navigate" | "url";
  target: string;
}

/** Fields whose texts are no links, and parts with a check of their own. */
const NO_LINKS = new Set(["name", "label", "text", "title", "content", "aliases", "recipes", "card_templates", "alert_snoozed", "alert_ignored"]);
/** Lists whose elements are nothing without their entity: they go with it. */
const WITH_ENTITY = new Set(["triggers", "alert_snoozed", "alert_ignored", "alert_sensors", "pictures", "conditions", "targets", "chips"]);
/** Lists whose elements need their entity but hold a person's work (an irrigation zone's outline): it is replaced, never dropped. */
const KEEPS_WORK = new Set(["zones"]);
/** Actions whose target is an entity; a perform_action names a service ("light.turn_on"), which only looks like one. */
const ON_ENTITY = new Set(["toggle", "more_info", "camera"]);

type Dict = Record<string, unknown>;
const isAction = (o: Dict) => typeof o.action === "string" && "target" in o;

/** Every link to an entity below `node`; `list`: the key of the list the thing with the link stands in. */
function links(node: unknown, key: string, visit: (entity: string, field: string, list: string) => void, list = ""): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const el of node) {
      if (isEntityLink(el)) visit(el as string, key, key);
      else links(el, key, visit, key);
    }
    return;
  }
  const o = node as Dict;
  if (isAction(o)) {
    if (ON_ENTITY.has(o.action as string) && isEntityLink(o.target)) visit(o.target as string, "target", list);
    return;
  }
  for (const [k, v] of Object.entries(o)) {
    if (NO_LINKS.has(k)) continue;
    if (isEntityLink(v)) visit(v as string, k, list);
    else links(v, k, visit, list);
  }
}

const PARTS = [
  ["furniture", "furniture"],
  ["openings", "opening"],
  ["rooms", "room"],
  ["outdoor", "outdoor"],
  ["placements", "placement"],
] as const;

/** Runs through the plan part by part, each with its place. */
function parts(b: Building, visit: (node: unknown, key: string, place: FaultPlace) => void): void {
  for (const floor of b.floors) {
    const { ...rest } = floor as unknown as Dict;
    for (const [list, what] of PARTS) {
      delete rest[list];
      for (const el of (floor[list] ?? []) as unknown as Dict[]) visit(el, list, { what, floorId: floor.id, id: String(what === "placement" ? el.entity_id : el.id) });
    }
    visit(rest, "floor", { what: "setting", floorId: floor.id, id: "floor" });
  }
  for (const [key, v] of Object.entries(b.settings)) {
    if (key !== "buttons") visit({ [key]: v }, "settings", { what: "setting", floorId: null, id: key });
  }
  for (const btn of b.settings.buttons ?? []) visit(btn, "buttons", { what: "button", floorId: null, id: btn.id });
  visit({ energy: b.energy, presence: b.presence }, "plan", { what: "setting", floorId: null, id: "energy" });
}

/** Whether Home Assistant has told everything it knows: before that nothing counts as gone. */
export function homeReady(hass: HomeAssistant | undefined): hass is HomeAssistant {
  if (!hass || !Object.keys(hass.states ?? {}).length || !hass.entities) return false;
  const state = (hass.config as { state?: string } | undefined)?.state;
  return state === undefined || state === "RUNNING";
}

const known = (hass: HomeAssistant, id: string) => !!hass.states[id] || !!hass.entities?.[id];

/** The entities the plan links and Home Assistant does not know, each with the things that name it. */
export function goneLinks(b: Building, hass: HomeAssistant): Extract<PlanFault, { kind: "gone" }>[] {
  const out = new Map<string, Extract<PlanFault, { kind: "gone" }>>();
  if (!homeReady(hass)) return [];
  parts(b, (node, key, place) =>
    links(node, key, (entity, field, list) => {
      if (known(hass, entity)) return;
      const f = out.get(entity) ?? { kind: "gone" as const, entity, places: [], fixed: false };
      out.set(entity, f);
      if (KEEPS_WORK.has(list) && field === "entity") f.fixed = true;
      if (!f.places.some((p) => p.what === place.what && p.id === place.id && p.floorId === place.floorId)) f.places.push(place);
    }),
  );
  return [...out.values()];
}

/** Below this a "room" is no room (m²): a chimney breast, a duct. */
const SMALLEST_ROOM = 1;
/** Names of spaces nobody walks into. */
const NO_ROOM_NAME = /\b(chimney|flue|eaves|void|shaft|riser|duct|cupboard|schornstein|\w*schacht|abseite|chemin[ée]e|gaine|chimenea|schoorsteen|koof)\b/i;

/** Whether a "room" is a chimney or a cupboard without a device, and nobody has said yet whether it stands in the lists. */
export function looksLikeNoRoom(room: Room, floor: Floor, hass: HomeAssistant | undefined): boolean {
  if (room.hide_in_picker !== undefined || !room.name.trim() || room.points.length < 3) return false;
  if (polygonArea(room.points) >= SMALLEST_ROOM && !NO_ROOM_NAME.test(room.name)) return false;
  if (hass && areaEntities(hass, room.area_id).length) return false;
  return !floor.placements.some((p) => pointInPolygon([p.x, p.z], room.points));
}

/** What a text that is no path most likely means. A button of the menu has no "Open an address". */
export function pathFix(text: string, onButton: boolean): PathFix | null {
  const t = text.trim();
  if (/^https?:\/\/\S+$/i.test(t)) return onButton ? null : { action: "url", target: t };
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/\S*)?$/i.test(t)) return onButton ? null : { action: "url", target: "https://" + t };
  // a dashboard's address has a hyphen or a view behind it ("home-main", "lovelace/garden")
  return /^(lovelace|[a-z0-9_]+-[a-z0-9_-]+|[a-z0-9_-]+\/\S*)$/i.test(t) ? { action: "navigate", target: `/${t}` } : null;
}

const badPath = (a: { action?: unknown; target?: unknown } | null | undefined): a is ItemAction => a?.action === "navigate" && typeof a.target === "string" && !!a.target.trim() && !isPath(a.target);

/** The faults of a plan. Without Home Assistant only those the plan tells by itself. */
export function planFaults(b: Building, hass: HomeAssistant | undefined): PlanFault[] {
  const out: PlanFault[] = [];
  const fresh = new Set(b.opening_links_new ?? []);
  const texts = new Set<string>();
  const paths = new Map<string, Extract<PlanFault, { kind: "path" }>>();
  for (const floor of b.floors) {
    for (const o of floor.openings) {
      const places: FaultPlace[] = [{ what: "opening", floorId: floor.id, id: o.id }];
      const robot = hass && [o.contact, o.tilt, o.contact2, o.tilt2].find((id) => !!id && onRobot(hass, id));
      if (robot) out.push({ kind: "robot", entity: robot, places });
      else if (fresh.has(o.id) && o.contact && o.contact !== "none") out.push({ kind: "new_link", entity: o.contact, places });
    }
  }
  if (homeReady(hass)) out.push(...goneLinks(b, hass));
  parts(b, (node, _key, place) => {
    const actions = place.what === "button" ? [node as ItemAction] : Object.values(((node as Dict).actions as Record<string, ItemAction | null> | null | undefined) ?? {});
    for (const a of actions) {
      if (!badPath(a)) continue;
      const text = a.target!.trim();
      const key = `${place.what === "button"}|${text}`;
      const f = paths.get(key) ?? { kind: "path" as const, text, fix: pathFix(text, place.what === "button"), places: [] };
      paths.set(key, f);
      if (!f.places.some((p) => p.id === place.id)) f.places.push(place);
    }
  });
  out.push(...paths.values());
  brokenTexts(b, texts);
  for (const text of texts) out.push({ kind: "letters", text, good: repairText(text) });
  for (const floor of b.floors)
    for (const room of floor.rooms) if (looksLikeNoRoom(room, floor, hass)) out.push({ kind: "no_room", name: room.name, places: [{ what: "room", floorId: floor.id, id: room.id }] });
  return out;
}

function brokenTexts(node: unknown, out: Set<string>): void {
  if (typeof node === "string") {
    if (repairText(node) !== node) out.add(node);
  } else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) if (k !== "recipes") brokenTexts(v, out);
  }
}

// ------------------------------------------------------------------------------------------ the repairs (in place)

/** Puts another entity in the place of one that is gone, everywhere in the plan; null takes the links away. */
export function replaceEntity(b: Building, from: string, to: string | null): void {
  for (const floor of b.floors) {
    // an icon is its entity: it goes with it, and one that is there already is not placed twice
    const taken = to !== null && floor.placements.some((p) => p.entity_id === to);
    floor.placements = floor.placements.filter((p) => p.entity_id !== from || (to !== null && !taken));
  }
  put(b as unknown as Dict, "", from, to);
  // the last tile went with its device: Home 3D chooses again
  if (b.settings.home_tiles?.length === 0) b.settings.home_tiles = null;
}

function put(node: unknown, key: string, from: string, to: string | null): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (let i = node.length - 1; i >= 0; i--) {
      const el: unknown = node[i];
      if (el === from) {
        if (to === null || node.includes(to)) node.splice(i, 1);
        else node[i] = to;
      } else if (to === null && key === "home_tiles" && (el as TileSpec | null)?.ref === from) node.splice(i, 1);
      else if (to === null && WITH_ENTITY.has(key) && el && typeof el === "object" && Object.values(el).includes(from)) node.splice(i, 1);
      else put(el, key, from, to);
    }
    return;
  }
  const o = node as Dict;
  if (isAction(o)) {
    if (ON_ENTITY.has(o.action as string) && o.target === from) o.target = to;
    return;
  }
  for (const [k, v] of Object.entries(o)) {
    if (k === "recipes" || k === "card_templates" || k === "name" || k === "label") continue;
    if (v !== from) put(v, k, from, to);
    else if (to !== null) o[k] = to;
    else if (KEEPS_WORK.has(key) && k === "entity") continue;
    // a pack item's links by slot hold entities only; a tile's other links (the value it shows) are not kept empty
    else if (key === "binds" || key === "home_tiles") delete o[k];
    else o[k] = null;
  }
}

/** Takes a robot's or an unwanted new sensor off a door or window. */
export function unlinkOpening(b: Building, openingId: string, entity: string): void {
  for (const floor of b.floors) {
    const o = floor.openings.find((x) => x.id === openingId);
    if (!o) continue;
    for (const k of ["contact", "tilt", "contact2", "tilt2"] as const) if (o[k] === entity) o[k] = null;
  }
  keepLinks(b, [openingId]);
}

/** A yes to sensors linked by themselves: they are not asked about again. */
export function keepLinks(b: Building, openingIds: readonly string[]): void {
  const left = (b.opening_links_new ?? []).filter((id) => !openingIds.includes(id));
  if (left.length) b.opening_links_new = left;
  else delete b.opening_links_new;
}

/** Makes a page or an address of a text that is no path, wherever a tap or a button has it. */
export function repairPath(b: Building, fault: Extract<PlanFault, { kind: "path" }>, fix: PathFix): void {
  const buttons = fault.places.some((p) => p.what === "button");
  const mend = (a: ItemAction | null | undefined) => {
    if (badPath(a) && a.target!.trim() === fault.text) Object.assign(a, fix);
  };
  if (buttons) for (const btn of b.settings.buttons ?? []) mend(btn as unknown as ItemAction);
  else for (const floor of b.floors) for (const thing of [...floor.furniture, ...floor.placements]) for (const a of Object.values(thing.actions ?? {})) mend(a);
}

export { repairLetters };
