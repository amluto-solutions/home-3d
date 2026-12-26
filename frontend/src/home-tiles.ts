// The tiles of the first screen (#813, #860): which ones a home gets from the start, and what each says and does. By itself:
// the lights that are on, the front door, the heating, "Good night"; what a home does not have gives its place to a
// favourite of the plan, to the blinds or to a room; then the own buttons and favourites. A person can have any tiles in
// their place, about anything Home Assistant knows, each with its own words and tap; that choice is saved with the plan
// (settings.home_tiles, tile-list.ts), so every phone of the home shows the same tiles. Pure code.

import type { ChipView } from "./energy-chips.ts";
import { entityAreaId, entityName, favoriteCall, isUnavailable, kindOf, openingEntities, openingOpen, openingState, type OpeningEntities } from "./devices.ts";
import { doorbellCamera, doorbellEntities } from "./director.ts";
import { leadsOutside } from "./geometry/outside.ts";
import { degrees } from "./home-state.ts";
import { translate, type I18nKey } from "./i18n.ts";
import { maySwitch } from "./may-switch.ts";
import { buttonState, deviceWords, favouriteRefs, runnerWords } from "./own-buttons.ts";
import type { LitRoom } from "./lights-once.ts";
import { inZone, polygonArea, zonesOf, type Building, type Floor, type Opening, type TileSpec } from "./model.ts";
import { cleanName, planName } from "./names.ts";
import type { RoomTile } from "./room-tiles.ts";
import { isNumber, signOf, stateWords, ticks, tone } from "./state-words.ts";
import { AUTO, isFirstList, keysOf, specOf, TILE_MAX } from "./tile-list.ts";
import type { HomeAssistant } from "./types.ts";

/** So many a home gets by itself, before its favourites. */
export const TILE_COUNT = 4;
/** The tiles that are no device: their own words in settings.home_tiles. */
export const OWN_TILES = ["lights", "door", "climate", "night", "covers"] as const;
/** The lights of one floor: "lights:<floor>", on the tiles of a floor. */
const FLOOR_LIGHTS = "lights:";
/** An own value of the house (#621): "chip:<id>". */
export const CHIP = "chip:";
export type OwnTile = (typeof OWN_TILES)[number];

/** What a tile is about; "": it only does something. */
export type TileRef = OwnTile | `room:${string}` | string;

/** The front door as the plan and Home Assistant know it. */
export interface DoorFacts {
  floorId: string | null;
  roomId: string | null;
  opening: Opening | null;
  links: OpeningEntities | null;
  camera: string | null;
}

export interface TileFacts {
  door: DoorFacts | null;
  climates: { id: string; room: string | null }[];
  covers: string[];
  lights: number;
}

const ENTRANCE = /hall|entrance|entry|porch|foyer|vestib|lobby|flur|diele|eingang|entr[ée]|ingresso|recibidor|\bhal\b|inkom|forstue|przedpok|wejści/i;
const FRONT = /front.?door|doorbell|haust[uü]r|klingel|t[uü]rklingel|porte.?d.?entr|sonnette|voordeur|deurbel|puerta.?principal|timbre|porta.?d.?ingresso|campanello|videoc?itofono/i;

/** The door people come in by: a front door outside with a contact, at best in the hall; else only the doorbell's camera. */
export function doorOf(hass: HomeAssistant, b: Building): DoorFacts | null {
  const links = openingEntities(hass, b.floors);
  const placed = b.floors.flatMap((f) => f.placements.map((p) => p.entity_id));
  const director = b.settings.director;
  let best: { floor: Floor; o: Opening; score: number } | null = null;
  for (const floor of b.floors) {
    for (const o of floor.openings) {
      const l = links.get(o.id);
      if (o.type !== "door" || !l || !(l.contact || l.lock) || !leadsOutside(floor, o)) continue;
      const room = floor.rooms.find((r) => r.id === o.room_id);
      const names = [l.contact, l.lock].map((id) => (id ? `${id} ${entityName(hass, id)}` : "")).join(" ").replace(/_/g, " ");
      const score = (o.style?.startsWith("front") ? 4 : 0) + (ENTRANCE.test(room?.name ?? "") ? 3 : 0) + (FRONT.test(names) ? 6 : 0) + (l.lock ? 1 : 0);
      if (!best || score > best.score) best = { floor, o, score };
    }
  }
  const bell = doorbellEntities(hass, director?.doorbell_entity)[0];
  const camera =
    director?.doorbell_camera ??
    (bell ? doorbellCamera(hass, bell, placed) : null) ??
    placed.find((id) => id.startsWith("camera.") && FRONT.test(`${id} ${entityName(hass, id)}`.replace(/_/g, " "))) ??
    null;
  if (!best && !camera) return null;
  return { floorId: best?.floor.id ?? null, roomId: best?.o.room_id ?? null, opening: best?.o ?? null, links: best ? links.get(best.o.id)! : null, camera };
}

const WATER = /dhw|hot.?water|boiler|warmwasser|cylinder|eau.?chaude/i;

/** The heating one looks at first: it answers, tells how warm it is and heats; the hot water comes last. */
function climatesOf(hass: HomeAssistant, b: Building, tiles: readonly RoomTile[]): TileFacts["climates"] {
  const room = new Map<string, string>();
  for (const f of b.floors) for (const r of zonesOf(f)) for (const p of f.placements) if (p.entity_id.startsWith("climate.") && inZone(f, r)(p.x, p.z)) room.set(p.entity_id, r.name);
  for (const t of tiles) for (const id of t.climates) if (!room.has(id)) room.set(id, t.name);
  const ids = [...new Set([...b.floors.flatMap((f) => f.placements.map((p) => p.entity_id)).filter((id) => id.startsWith("climate.")), ...room.keys()])];
  // the largest room first: of two that say the same, the lounge counts and not the utility room
  const size = new Map<string, number>();
  for (const f of b.floors) for (const r of f.rooms) size.set(r.name, Math.max(size.get(r.name) ?? 0, Math.abs(polygonArea(r.points))));
  const at = (id: string) => size.get(room.get(id) ?? "") ?? 0;
  return ids.filter((id) => hass.states[id]).sort((p, q) => at(q) - at(p)).map((id) => ({ id, room: room.get(id)?.trim() || null }));
}

function climateScore(hass: HomeAssistant, id: string): number {
  const st = hass.states[id];
  if (isUnavailable(st)) return -10;
  const a = st!.attributes;
  return (typeof a.current_temperature === "number" ? 4 : 0) + (st!.state !== "off" ? 2 : 0) + (typeof a.temperature === "number" ? 1 : 0) - (WATER.test(`${id} ${String(a.friendly_name ?? "")}`) ? 5 : 0);
}

let memo: { entities: unknown; building: Building; door: DoorFacts | null; climates: TileFacts["climates"] } | null = null;

/** What the home has, worked out once per registry and plan; the states are read again each time. */
export function tileFacts(hass: HomeAssistant, b: Building, tiles: readonly RoomTile[]): TileFacts {
  if (!memo || memo.entities !== hass.entities || memo.building !== b) memo = { entities: hass.entities, building: b, door: doorOf(hass, b), climates: climatesOf(hass, b, tiles) };
  return { door: memo.door, climates: memo.climates, covers: [...new Set(tiles.flatMap((t) => t.covers))], lights: tiles.reduce((n, t) => n + t.lights.length, 0) };
}

function has(ref: TileRef, hass: HomeAssistant, b: Building, f: TileFacts, tiles: readonly RoomTile[]): boolean {
  switch (ref) {
    case "lights":
      return f.lights > 0;
    case "night":
      return f.lights > 0;
    case "door":
      return !!f.door;
    case "climate":
      return f.climates.some((c) => !isUnavailable(hass.states[c.id]));
    case "covers":
      return f.covers.length > 0;
    default:
      if (ref.startsWith("button:")) return !!b.settings.buttons?.some((x) => x.id === ref.slice(7));
      return ref.startsWith("room:") ? tiles.some((t) => t.roomId === ref.slice(5)) : !!hass.states[ref];
  }
}

export interface HomeTile {
  slot: number;
  ref: TileRef;
  /** Nobody chose it. */
  auto: boolean;
  /** The choices of its own. */
  spec?: TileSpec;
  /** Its name among the tiles, where two are about the same thing; missing: its ref. */
  key?: string;
}

/**
 * The four a home has while nobody made a list: in their places, with those that the first lists (#813) name. A named one
 * that is gone (a device removed, a room deleted) gives its place back to Home 3D; no tile stands there twice.
 */
export function homeTiles(hass: HomeAssistant, b: Building, f: TileFacts, tiles: readonly RoomTile[]): HomeTile[] {
  const saved = b.settings.home_tiles;
  const chosen = isFirstList(saved) ? saved : [];
  const out: (HomeTile | null)[] = Array.from({ length: TILE_COUNT }, (_, slot) => {
    const ref = chosen[slot];
    return ref && ref !== AUTO && has(ref, hass, b, f, tiles) ? { slot, ref, auto: false } : null;
  });
  const used = new Set(out.flatMap((t) => (t ? [t.ref] : [])));
  const first: TileRef[] = ["lights", "door", "climate", "night"];
  const byLights = tiles.filter((t) => t.lights.length && !b.floors.some((fl) => zonesOf(fl).some((r) => r.id === t.roomId && r.outdoor))).sort((p, q) => q.lights.length - p.lights.length);
  const spare: TileRef[] = [...favouriteRefs(hass, b), "covers", ...byLights.map((t) => `room:${t.roomId}`)].filter((r) => has(r, hass, b, f, tiles));
  for (let slot = 0; slot < TILE_COUNT; slot++) {
    if (out[slot]) continue;
    const own = first[slot]!;
    const ref = !used.has(own) && has(own, hass, b, f, tiles) ? own : spare.find((r) => !used.has(r) && !first.includes(r));
    if (!ref) continue;
    used.add(ref);
    out[slot] = { slot, ref, auto: true };
  }
  return out.filter((t): t is HomeTile => !!t);
}

/**
 * Every tile of the first screen in its order. While nobody made a list: the four, the house's favourites that have no tile
 * yet (two pages of them, the rest is on "Favourites") and its own values (#621). `auto`: all of it is Home 3D's.
 */
export function houseTiles(hass: HomeAssistant, b: Building, f: TileFacts, rooms: readonly RoomTile[], chips: readonly ChipView[] = []): { auto: boolean; tiles: HomeTile[] } {
  const saved = b.settings.home_tiles;
  let tiles: HomeTile[];
  if (saved && !isFirstList(saved)) {
    tiles = saved.map((e, slot) => {
      const spec = specOf(e);
      return { slot, ref: spec.ref ?? "", auto: false, spec };
    });
  } else {
    const first = homeTiles(hass, b, f, rooms);
    const used = new Set(first.map((t) => t.ref));
    const more = first.length === TILE_COUNT ? favouriteRefs(hass, b).filter((r) => !used.has(r)).slice(0, TILE_COUNT * 2) : [];
    tiles = [...first, ...[...more, ...chips.map((c) => CHIP + c.id)].map((ref) => ({ slot: 0, ref, auto: true }))].slice(0, TILE_MAX).map((t, slot) => ({ ...t, slot }));
  }
  const keys = keysOf(tiles.map((t) => t.ref));
  return { auto: !saved || saved.every((x) => x === AUTO), tiles: tiles.map((t, i) => ({ ...t, key: keys[i]! })) };
}

/** Is there something to draw? Not for a chosen tile whose device is gone, nor for one that has nothing to say or do yet. */
export function tileThere(hass: HomeAssistant, b: Building, f: TileFacts, rooms: readonly RoomTile[], chips: readonly ChipView[], { ref, spec }: HomeTile): boolean {
  if (!ref) return !!(spec?.name || spec?.value || spec?.tap?.target);
  if (ref.startsWith(CHIP)) return chips.some((c) => CHIP + c.id === ref);
  // one that only does not answer keeps its place, and says so
  if (ref === "climate") return f.climates.length > 0;
  return has(ref, hass, b, f, rooms);
}

/**
 * The tiles while one floor is shown: its lights, then its rooms, those with the most lamps first (an order that does not
 * change when a lamp goes on).
 */
export function floorTiles(floorId: string, tiles: readonly RoomTile[], used: ReadonlySet<string>): HomeTile[] {
  const rooms = tiles.filter((t) => t.floorId === floorId && (!used.size || used.has(t.roomId)));
  const refs = [...(rooms.some((t) => t.lights.length) ? [FLOOR_LIGHTS + floorId] : []), ...[...rooms].sort((p, q) => q.lights.length - p.lights.length).map((t) => `room:${t.roomId}`)];
  return refs.map((ref, slot) => ({ slot, ref, auto: true }));
}

export type TileIcon = "bulb" | "door" | "heat" | "moon" | "covers" | "plug" | "play" | "house" | "scene";

/** What a tap does: the host knows how. */
export interface TileDeed {
  what: "lights" | "camera" | "device" | "night" | "covers" | "room" | "now" | "run" | "button" | "info" | "path" | "service" | "toggle" | "none";
  value: string | null;
  /** service: what is sent with it. */
  data?: Record<string, unknown>;
  /** toggle: the devices, and whether they go on or off (null: the device's own "toggle"). */
  flip?: { ids: string[]; to: "on" | "off" | null };
}

export interface TileView {
  slot: number;
  ref: TileRef;
  auto: boolean;
  icon: TileIcon;
  title: string;
  detail: string;
  /** Something is on: the tile's icon has the accent colour. */
  lit: boolean;
  /** It asks for a look (the door stands open). */
  warn: boolean;
  /** A camera whose picture lies behind the words. */
  camera: string | null;
  open: TileDeed;
  /** An own icon (a Material Design name), of a button of the plan. */
  mdi: string | null;
  /** Where it is, beside the icon: the words under it stay short. */
  place?: string | null;
  /** It starts something and asks first: the second tap does it. */
  ask: boolean;
  /** The one button: off, on or start. */
  button: { label: string; to: "on" | "off" | "run"; ids: string[] } | null;
  key: string;
  /** What it is called and what it says now, for a tile that shows only one of them or both in its own way. */
  name: string;
  value: string;
  /** One reads the value first (a temperature); the name stands small beside it. */
  valueFirst?: boolean;
  /** The button asks first too. */
  askButton?: boolean;
  /** The second line stays beside a button: somebody asked for it. */
  says?: boolean;
  /** Its words change each second (a timer). */
  ticks?: boolean;
}

/** What has a sheet of its own in Home 3D; everything else opens Home Assistant's details. */
const SHEETS = /^(light|switch|input_boolean|fan|cover|valve|climate|media_player|lock|vacuum|lawn_mower|humidifier|water_heater)\./;
/** What "toggle" can do something with. */
const TOGGLES = /^(light|switch|input_boolean|fan|cover|valve|media_player|humidifier|siren|remote|automation)\./;
/** Of these the way back is known (undo-bar.ts), so a toggle is an "on" or an "off". */
const ON_OFF = /^(light|switch|input_boolean|fan|media_player|humidifier)\./;

/** Can a tap switch what the tile is about? */
export const canToggle = (ref: TileRef): boolean => TOGGLES.test(ref) || ref.startsWith("room:");

/** Does this action touch a device that asks first: named, or by its area, its device or "all"? */
export function touches(hass: HomeAssistant, target: string, data: Record<string, unknown> | undefined, guarded: ReadonlySet<string>): boolean {
  if (!guarded.size) return false;
  const all = { ...data, ...((data?.target ?? {}) as Record<string, unknown>) };
  const said = (k: string): string[] => [all[k]].flat().flatMap((v) => (typeof v === "string" ? v.split(",").map((x) => x.trim()) : []));
  const [ids, areas, devices] = [said("entity_id"), said("area_id"), said("device_id")];
  const domain = target.split(".")[0];
  return [...guarded].some((id) => ids.includes(id) || (ids.includes("all") && (domain === "homeassistant" || id.startsWith(`${domain}.`))) || areas.includes(entityAreaId(hass, id) ?? " ") || devices.includes(hass.entities?.[id]?.device_id ?? " "));
}

/** The tile with the choices of its own: its name and icon, what it shows, what a tap does. */
function dressed(hass: HomeAssistant, b: Building, v: TileView, spec: TileSpec, rooms: readonly RoomTile[], guarded: ReadonlySet<string>): TileView {
  const out: TileView = { ...v, name: spec.name ?? v.name };
  const other = spec.value ?? (spec.attribute && v.ref.includes(".") ? v.ref : null);
  if (other) {
    out.value = stateWords(hass, other, spec.attribute);
    out.ticks = !spec.attribute && ticks(hass.states[other]);
  }
  if (spec.icon) out.mdi = spec.icon;
  if (spec.show || spec.name || other) {
    const show = spec.show ?? "both";
    const first = show === "text" ? out.name : show === "value" || out.valueFirst ? out.value || out.name : out.name;
    out.title = first;
    out.detail = show !== "both" ? "" : first === out.name ? out.value : out.name;
    out.place = null;
    out.says = !!out.detail && (!!other || !!spec.show);
  }
  if (spec.button === false) out.button = null;
  const tap = spec.tap;
  const entity = v.ref.includes(".") ? v.ref : null;
  if (tap) {
    out.ask = false;
    if (tap.action === "none") out.open = { what: "none", value: null };
    else if (tap.action === "navigate") out.open = { what: "path", value: tap.target ?? "" };
    else if (tap.action === "service") {
      out.open = { what: "service", value: tap.target ?? "", data: tap.data };
      out.ask = touches(hass, tap.target ?? "", tap.data, guarded);
    } else if (tap.action === "more_info") {
      if (entity) out.open = { what: "info", value: entity };
    } else if (entity && TOGGLES.test(entity)) {
      const may = maySwitch(hass, entity, guarded, planName(b, entity));
      // one that must stay on is never switched from here: its sheet asks
      out.open = may === "sheet" ? { what: "device", value: entity } : { what: "toggle", value: entity, flip: { ids: [entity], to: !ON_OFF.test(entity) ? null : v.lit ? "off" : "on" } };
      out.ask = may === "ask";
    } else {
      const lights = (rooms.find((r) => `room:${r.roomId}` === v.ref)?.lights ?? []).filter((id) => !guarded.has(id) && !isUnavailable(hass.states[id]));
      const on = lights.filter((id) => hass.states[id]!.state === "on");
      if (lights.length) out.open = { what: "toggle", value: v.ref, flip: on.length ? { ids: on, to: "off" } : { ids: lights, to: "on" } };
    }
  }
  if (spec.confirm) {
    out.ask ||= starts(out.open);
    out.askButton = true;
  }
  return out;
}

/** What a tile that only does something is called while nobody named it: like the device it is for, the action or the page. */
function nameless(hass: HomeAssistant, b: Building, spec: TileSpec): string {
  const data = spec.tap?.data;
  const id = spec.value ?? [data?.entity_id ?? (data?.target as { entity_id?: unknown } | undefined)?.entity_id].flat()[0];
  if (typeof id === "string" && hass.states[id]) return cleanName(hass, id, { plan: b });
  const words = (spec.tap?.target ?? "").replace(/^\/|^\w+\./, "").replace(/[_/-]+/g, " ").trim();
  return words.charAt(0).toLocaleUpperCase() + words.slice(1);
}

/** A tap that makes something happen, in place of opening a page. */
export const starts = (d: TileDeed): boolean => ["run", "button", "service", "toggle"].includes(d.what);

/** What a tile says and does. `chips`: the own values of the house, for the tiles that show one. */
export function tileView(hass: HomeAssistant, b: Building, tile: HomeTile, f: TileFacts, tiles: readonly RoomTile[], lit: readonly LitRoom[], guarded: ReadonlySet<string> = new Set(), chips: readonly ChipView[] = []): TileView {
  const v = plainView(hass, b, tile, f, tiles, lit, guarded, chips);
  return tile.spec && (typeof tile.spec.ref !== "string" || Object.keys(tile.spec).length > 1) ? dressed(hass, b, v, tile.spec, tiles, guarded) : v;
}

function plainView(hass: HomeAssistant, b: Building, tile: HomeTile, f: TileFacts, tiles: readonly RoomTile[], lit: readonly LitRoom[], guarded: ReadonlySet<string>, chips: readonly ChipView[]): TileView {
  const t = (k: I18nKey, v?: Record<string, string | number>) => translate(hass, k, v);
  const own = { slot: tile.slot, ref: tile.ref, auto: tile.auto, key: tile.key ?? tile.ref };
  const base = { ...own, warn: false, camera: null, mdi: null, ask: false, button: null };
  if (!tile.ref) {
    const name = nameless(hass, b, tile.spec ?? {});
    return { ...base, icon: "scene", name, title: name, value: "", detail: "", lit: false, open: { what: "none", value: null } };
  }
  if (tile.ref.startsWith(CHIP)) {
    const c = chips.find((x) => CHIP + x.id === tile.ref);
    return { ...base, icon: "scene", mdi: c?.icon || null, name: c?.label ?? "", value: c?.value ?? "", valueFirst: true, title: c?.value ?? "", detail: c?.label ?? "", lit: false, warn: !!c && c.level !== "ok", open: { what: "info", value: c?.entity ?? null } };
  }
  if (tile.ref === "lights" || tile.ref.startsWith(FLOOR_LIGHTS)) {
    const floor = b.floors.find((x) => FLOOR_LIGHTS + x.id === tile.ref);
    const rooms = lit.filter((r) => r.on.length && (!floor || r.floorId === floor.id));
    const on = rooms.flatMap((r) => r.on);
    const names = [...rooms].sort((p, q) => q.on.length - p.on.length).map((r) => r.name);
    const count = on.length ? t(on.length === 1 ? "now_lights_one" : "now_lights", { n: on.length }) : null;
    return {
      ...base,
      icon: "bulb",
      name: floor?.name ?? t("home_lights"),
      value: count ?? t("home_all_off"),
      title: count ?? t(floor ? "home_all_off" : "home_lights"),
      detail: floor ? floor.name : on.length ? names.slice(0, 2).join(", ") + (names.length > 2 ? ` +${names.length - 2}` : "") : t("home_all_off"),
      lit: on.length > 0,
      open: { what: "lights", value: null },
      button: on.length ? { label: t("do_off"), to: "off", ids: on } : null,
    };
  }
  if (tile.ref === "night") return { ...base, icon: "moon", name: t("home_night"), value: "", title: t("home_night"), detail: t("home_night_hint"), lit: false, open: { what: "night", value: null } };
  if (tile.ref === "covers") {
    const open = f.covers.filter((id) => !["closed", "unavailable", "unknown"].includes(hass.states[id]?.state ?? "unknown")).length;
    const says = open ? t("home_n_open", { n: open }) : t("home_closed");
    return { ...base, icon: "covers", name: t("nav_covers"), value: says, title: t("nav_covers"), detail: says, lit: false, open: { what: "covers", value: null } };
  }
  if (tile.ref === "door") {
    const d = f.door!;
    const s = d.links && d.opening ? openingState(hass, d.links, d.opening.type) : null;
    const contact = d.links?.contact ? hass.states[d.links.contact] : undefined;
    const lock = d.links?.lock ? hass.states[d.links.lock] : undefined;
    const open = !!s && !!d.opening && openingOpen(s, d.opening.type);
    const known = contact && !isUnavailable(contact) ? t(open ? "home_open" : "home_closed") : null;
    const locked = lock && !isUnavailable(lock) ? t(lock.state === "locked" ? "home_locked" : "home_unlocked") : null;
    const says = open ? known : (locked ?? known);
    const state = [says, d.camera ? t("home_look") : null].filter(Boolean).join(" · ");
    return {
      ...base,
      icon: "door",
      name: t("home_door"),
      value: says ?? "",
      title: t("home_door"),
      detail: state,
      lit: false,
      warn: open || (!!lock && lock.state === "unlocked"),
      camera: d.camera,
      open: d.camera ? { what: "camera", value: d.camera } : d.roomId ? { what: "room", value: `${d.floorId}|${d.roomId}` } : { what: "now", value: null },
    };
  }
  if (tile.ref === "climate") {
    const c = [...f.climates].sort((p, q) => climateScore(hass, q.id) - climateScore(hass, p.id))[0]!;
    return { ...climateView(hass, c.id, c.room, t), ...own };
  }
  if (tile.ref.startsWith("room:")) {
    const r = tiles.find((x) => x.roomId === tile.ref.slice(5))!;
    const on = lit.find((x) => x.roomId === r.roomId)?.on ?? [];
    const says = [on.length ? t(on.length === 1 ? "now_lights_one" : "now_lights", { n: on.length }) : null, r.temp !== null ? degrees(hass, r.temp) : null].filter(Boolean).join(" · ") || t("home_all_off");
    return {
      ...base,
      icon: "house",
      name: r.name,
      value: says,
      title: r.name,
      detail: says,
      lit: on.length > 0,
      open: { what: "room", value: `${r.floorId}|${r.roomId}` },
      button: on.length ? { label: t("do_off"), to: "off", ids: on } : null,
    };
  }
  if (tile.ref.startsWith("button:")) {
    const btn = b.settings.buttons!.find((x) => x.id === tile.ref.slice(7))!;
    const s = buttonState(hass, b, btn);
    return { ...base, icon: "scene", mdi: btn.icon ? btn.icon.replace(/^mdi:/, "") : null, name: btn.label, value: s.detail, title: btn.label, detail: s.detail, lit: s.on, ask: btn.confirm === true, open: { what: "button", value: btn.id } };
  }
  const id = tile.ref;
  const st = hass.states[id];
  const name = cleanName(hass, id, { plan: b });
  const may = maySwitch(hass, id, guarded, planName(b, id));
  if (id.startsWith("climate.")) return { ...climateView(hass, id, name, t), ...own };
  const icon = typeof st?.attributes.icon === "string" && st.attributes.icon.startsWith("mdi:") ? st.attributes.icon.slice(4) : null;
  const [domain, service] = favoriteCall(id);
  // scenes, scripts, buttons: the whole tile starts them, as there is nothing to look at
  if (service !== "toggle") {
    const says = runnerWords(hass, id);
    return { ...base, icon: "scene", mdi: icon, name, value: says, title: name, detail: says, lit: st?.state === "on" && id.startsWith("script."), ask: guarded.has(id), open: { what: "run", value: `${domain}.${service}|${id}` } };
  }
  const camera = id.startsWith("camera.");
  if (!camera && !SHEETS.test(id)) {
    // what only tells something: its value, and its details behind it
    const says = stateWords(hass, id);
    const how = tone(st);
    const first = isNumber(st) && !isUnavailable(st);
    return { ...base, icon: "scene", mdi: signOf(st), name, value: says, valueFirst: first, title: first ? says : name, detail: first ? name : says, lit: how === "lit", warn: how === "warn", ticks: ticks(st), open: { what: "info", value: id } };
  }
  const kind = kindOf(id);
  const dead = isUnavailable(st);
  const on = !dead && !["off", "closed", "idle", "standby", "locked"].includes(st!.state);
  const can = !dead && may === "free" && (kind === "light" || ["switch", "fan", "input_boolean", "media_player"].includes(id.slice(0, id.indexOf("."))));
  const pct = kind === "light" && on && typeof st!.attributes.brightness === "number" ? `${Math.max(1, Math.round((st!.attributes.brightness as number) / 2.55))} %` : null;
  const says = pct ?? (can || kind === "light" ? t(dead ? "home_no_answer" : on ? "home_on" : "home_off") : deviceWords(hass, id));
  const drawn = kind === "light" ? "bulb" : kind === "media" ? "play" : kind === "cover" ? "covers" : null;
  return {
    ...base,
    icon: drawn ?? "plug",
    mdi: icon ?? (drawn || camera ? null : signOf(st)),
    name,
    value: says,
    title: name,
    detail: says,
    lit: on,
    camera: camera ? id : null,
    open: camera ? { what: "camera", value: id } : { what: "device", value: id },
    button: can ? { label: t(on ? "do_off" : "do_on"), to: on ? "off" : "on", ids: [id] } : null,
  };
}

function climateView(hass: HomeAssistant, id: string, where: string | null, t: (k: I18nKey, v?: Record<string, string | number>) => string): TileView {
  const st = hass.states[id];
  const a = st?.attributes ?? {};
  const now = typeof a.current_temperature === "number" ? degrees(hass, a.current_temperature) : null;
  const dead = isUnavailable(st);
  const set = typeof a.temperature === "number" ? t("home_set_to", { temp: degrees(hass, a.temperature, Number.isInteger(a.temperature) ? 0 : 1) }) : null;
  const how = dead ? t("home_no_answer") : st!.state === "off" ? t("home_off") : set;
  return {
    slot: 0,
    ref: id,
    key: id,
    auto: false,
    icon: "heat",
    name: where ?? t("nav_climate"),
    value: now ?? how ?? "",
    valueFirst: !!now,
    title: now ?? where ?? t("nav_climate"),
    detail: how ?? "",
    place: now ? where : null,
    lit: !dead && a.hvac_action === "heating",
    warn: false,
    camera: null,
    mdi: null,
    ask: false,
    open: { what: "device", value: id },
    button: null,
  };
}
