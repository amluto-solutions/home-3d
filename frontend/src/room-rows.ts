// The rooms as one list by floor (#813): the page "Rooms" of a phone, "All rooms" of a tablet and the column of a computer
// show the same rows: the name, how many lights are on, how warm it is. A room without any device stands
// under "Other rooms": nothing can be done there. Pure code.

import { floorLinks, kindOf, roomPanelEntities, type FloorLinks } from "./devices.ts";
import { degrees } from "./home-state.ts";
import type { LitRoom } from "./lights-once.ts";
import { mainPart, partsOf, zonesOf, type Building, type Floor, type Room } from "./model.ts";
import type { RoomGroup } from "./room-groups.ts";
import type { RoomTile } from "./room-tiles.ts";
import { roofWindowsOver } from "./solar.ts";
import type { HomeAssistant } from "./types.ts";

export interface RoomRow {
  id: string;
  floorId: string;
  name: string;
  /** Lights on. */
  on: number;
  temp: string | null;
  /** A TV or speaker plays. */
  playing: boolean;
  /** Windows and doors that stand open. */
  open: number;
  warn: boolean;
}

export interface RoomRows {
  id: string;
  name: string;
  rooms: RoomRow[];
}

export interface RoomList {
  /** The rooms where something is on. */
  now: RoomRow[];
  floors: RoomRows[];
  /** Nothing to control or read there. */
  other: RoomRow[];
}

let memo: { entities: unknown; building: Building; floors: Map<string, string[]>; used: Set<string> | null } | null = null;

/** What makes a room worth a row without a place in the plan: a scene or a helper of its area alone does not. */
const USEFUL: ReadonlySet<string> = new Set(["light", "cover", "climate", "media", "switch", "fan", "lock", "vacuum", "binary", "sensor"]);

/** Those of one floor, worked out once per registry and plan. */
function usedOn(hass: HomeAssistant, b: Building, f: Floor): string[] {
  if (!memo || memo.entities !== hass.entities || memo.building !== b) memo = { entities: hass.entities, building: b, floors: new Map(), used: null };
  let ids = memo.floors.get(f.id);
  if (!ids) {
    let links: FloorLinks | undefined;
    const holds = (r: Room): boolean => {
      const e = roomPanelEntities(hass, f, r, roofWindowsOver(b, r.id), (links ??= floorLinks(hass, f)));
      return e.shown.length > 0 || e.more.some((id) => USEFUL.has(kindOf(id) ?? ""));
    };
    ids = zonesOf(f).filter((r) => mainPart(f, r).id === r.id && partsOf(f, r).some(holds)).map((r) => r.id);
    memo.floors.set(f.id, ids);
  }
  return ids;
}

/** The rooms that hold a device. */
export function usedRooms(hass: HomeAssistant, b: Building): ReadonlySet<string> {
  const ids = b.floors.flatMap((f) => usedOn(hass, b, f));
  return memo?.building === b ? (memo.used ??= new Set(ids)) : new Set(ids);
}

let soon = false;
/** The same in the page's idle time, a floor at a time: the first floor or list of rooms that opens has it already. */
export function usedRoomsSoon(hass: HomeAssistant, b: Building): void {
  if (soon || typeof requestIdleCallback !== "function") return;
  const known = memo?.entities === hass.entities && memo?.building === b ? memo.floors : null;
  const next = b.floors.find((f) => !known?.has(f.id));
  if (!next) return;
  soon = true;
  requestIdleCallback(() => {
    soon = false;
    usedOn(hass, b, next);
    usedRoomsSoon(hass, b);
  });
}

/**
 * The rooms by floor, in the order of the plan: the ground floor first, as in the search. A room with nothing to control or
 * read goes to `other`; `at`, the open room, keeps its place whatever it holds. A plan without any device yet lists all its
 * rooms. `warn`: the rooms that ask for a look now (an open window, water).
 */
export function roomRows(hass: HomeAssistant, b: Building, groups: readonly RoomGroup[], tiles: readonly RoomTile[], lit: readonly LitRoom[], at: string | null = null, warn: ReadonlySet<string> = new Set()): RoomList {
  const used = usedRooms(hass, b);
  const tile = new Map(tiles.map((t) => [t.roomId, t]));
  const on = new Map(lit.map((r) => [r.roomId, r.on.length]));
  const other: RoomRow[] = [];
  const floors = groups.map((g) => ({ id: g.id, name: g.name, rooms: [] as RoomRow[] }));
  for (const [i, g] of groups.entries()) {
    for (const r of g.rooms) {
      if (r.hidden && r.id !== at) continue;
      const t = tile.get(r.id);
      const row: RoomRow = { id: r.id, floorId: g.id, name: r.name, on: on.get(r.id) ?? 0, temp: t?.temp == null ? null : degrees(hass, t.temp), playing: !!t?.playing, open: t?.open ?? 0, warn: warn.has(r.id) };
      (r.id === at || !used.size || used.has(r.id) ? floors[i]!.rooms : other).push(row);
    }
  }
  const list = floors.filter((g) => g.rooms.length);
  return { now: list.flatMap((g) => g.rooms.filter(isLive)), floors: list, other };
}

/** Something is on, plays or asks for a look there. */
export const isLive = (r: RoomRow): boolean => r.on > 0 || r.playing || r.open > 0 || r.warn;
