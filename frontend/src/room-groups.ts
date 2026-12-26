// The rooms of a home as a list to choose from, by floor (#249): the view bar's row of rooms and its panel "More".

import { zonesOf, type Building } from "./model.ts";

/** A floor with its rooms, as the list shows them. */
export interface RoomGroup {
  id: string;
  name: string;
  rooms: { id: string; name: string; /** Hidden from the room list for everyone (#298). */ hidden?: boolean }[];
}

/**
 * Every floor's rooms, the ground floor first (#813): the same order as in the search. A room without a name is left out (#370); the outdoor areas acting as rooms
 * follow the rooms (#100), several areas of one garden with the same area and name as one line.
 */
export function roomGroups(b: Building): RoomGroup[] {
  return [...b.floors]
    .map((f) => ({
      id: f.id,
      name: f.name,
      rooms: zonesOf(f)
        .filter((r, i, all) => r.name.trim() && !(r.outdoor && all.findIndex((x) => x.outdoor && x.area_id === r.area_id && x.name === r.name) < i))
        .map((r) => ({ id: r.id, name: r.name, hidden: r.hide_in_picker === true })),
    }))
    .filter((g) => g.rooms.length);
}

/** The value of the chip "Whole house". */
export const HOUSE = "";

/** Where one is, and what there is to choose from. */
export interface BarPlace {
  /** The top floor first. */
  floors: { id: string; name: string }[];
  floorId: string | null;
  roomId: string | null;
  groups: RoomGroup[];
}

/** How deep one is in the house: the bar shows what fits that (#813). A home with one floor has no floor to choose. */
export function barLevel(c: BarPlace): "house" | "floor" | "room" {
  return c.roomId ? "room" : c.floorId && c.floors.length > 1 ? "floor" : "house";
}

/** The rooms beside the one shown: those of the chosen floor. A room hidden from the room list shows only while it is open. */
export function barRows(c: BarPlace): { rooms: { id: string; name: string }[] } {
  const many = c.floors.length > 1;
  const group = c.groups.find((g) => (c.roomId ? g.rooms.some((r) => r.id === c.roomId) : g.id === (many ? c.floorId : (c.floors[0]?.id ?? null))));
  return { rooms: (group?.rooms ?? []).filter((r) => !r.hidden || r.id === c.roomId).map((r) => ({ id: r.id, name: r.name })) };
}
