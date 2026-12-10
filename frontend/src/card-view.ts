/**
 * Home Assistant rebuilds a wall tablet's dashboard after the screen woke, sometimes more than once, and every rebuild
 * puts up a new card. Since the plan shows at once (#581, building-controller.ts) a floor tapped on one new card was lost
 * to the next, which started over from its start view. A new card with the same YAML put up within moments of the old
 * one going away carries on with the old one's floor and room; any later card starts from its start view as before.
 * Ported from NeonPlan 3D 4.1.2 (MIT, Mastershort).
 */
export interface CardView {
  /** The floor chosen (null: the house; undefined: none chosen, the configured floor applies). */
  floor: string | null | undefined;
  room: string | null;
  /** When the card went away (ms). */
  at: number;
}

/** How soon after the old card went away a new one carries on: a rebuild puts the new card up within a moment. */
export const CARRY_VIEW_MS = 5000;

/** The view a new card carries on with (taken once): only a recent one, and only for the same YAML. */
export function carriedView(views: Map<string, CardView>, key: string, now: number): CardView | null {
  const had = views.get(key);
  if (!had) return null;
  views.delete(key);
  return now - had.at <= CARRY_VIEW_MS ? had : null;
}

/** The floor and room each card showed when it went away on this page, by its YAML. */
const left = new Map<string, CardView>();

/** A card goes away: its view is left for a card that may replace it in a moment (a dashboard rebuild). */
export function leaveView(yaml: object, view: Pick<CardView, "floor" | "room">, now = Date.now()): void {
  left.set(JSON.stringify(yaml), { floor: view.floor, room: view.room, at: now });
}

/** A card is put up: the view left by a card of the same YAML moments ago, if any (taken once). */
export function takeView(yaml: object, now = Date.now()): CardView | null {
  return carriedView(left, JSON.stringify(yaml), now);
}
