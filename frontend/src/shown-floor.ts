// The floor that a flat plan shows when none is chosen.

import type { Building, Floor } from "./model.ts";

/** The floor the plan shows: the chosen one, else (the house view) the floor with rooms nearest the ground. */
export function shownFloor(b: Building, floorId: string | null): Floor | null {
  const chosen = floorId ? b.floors.find((f) => f.id === floorId) : undefined;
  if (chosen) return chosen;
  const withRooms = b.floors.filter((f) => f.rooms.some((r) => r.points.length >= 3));
  if (!withRooms.length) return b.floors[0] ?? null;
  // at ground level or the first one above it; below the ground only when nothing else is there
  return [...withRooms].sort((x, y) => rank(x.elevation) - rank(y.elevation))[0];
}

const rank = (elevation: number) => (elevation >= -0.01 ? elevation : 1000 - elevation);
