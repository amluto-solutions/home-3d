// The rooms of a home as a list to choose from, by floor (#249): the view bar's row of rooms and its panel "More".

import { zonesOf, type Building } from "./model.ts";

/** A floor with its rooms, as the list shows them. */
export interface RoomGroup {
  id: string;
  name: string;
  rooms: { id: string; name: string; /** Hidden from the room list for everyone (#298). */ hidden?: boolean }[];
}

/**
 * Every floor's rooms, the top floor first. A room without a name is left out (#370); the outdoor areas acting as rooms
 * follow the rooms (#100), several areas of one garden with the same area and name as one line.
 */
export function roomGroups(b: Building): RoomGroup[] {
  return [...b.floors]
    .reverse()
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

/**
 * The two rows (#754): the floors (none in a home with one floor), and the rooms of the chosen floor. In a home with one
 * floor the rooms are always there, behind "Whole house". A room hidden from the room list shows only while it is open.
 */
export function barRows(c: BarPlace, house: string): { floors: { id: string; name: string }[]; rooms: { id: string; name: string }[]; room: string | null } {
  const many = c.floors.length > 1;
  const group = c.groups.find((g) => g.id === (many ? c.floorId : (c.floors[0]?.id ?? null)));
  const rooms = (group?.rooms ?? []).filter((r) => !r.hidden || r.id === c.roomId).map((r) => ({ id: r.id, name: r.name }));
  return {
    floors: many ? [{ id: HOUSE, name: house }, ...c.floors] : [],
    rooms: many || !rooms.length ? rooms : [{ id: HOUSE, name: house }, ...rooms],
    room: c.roomId ?? (many ? null : HOUSE),
  };
}

/** The bar's height goes by its rows: the panel makes room for them with the same number. */
export const barRowCount = (c: BarPlace): number => {
  const rows = barRows(c, "");
  return (rows.floors.length ? 1 : 0) + (rows.rooms.length ? 1 : 0);
};
