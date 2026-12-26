// What a tap does to the open room (#803), for the panel and the dashboard card, in 3D and on the flat plan: one tap
// opens a room (the camera goes there), also from the whole house, a second one its menu, a tap beside every room closes it
// (its menu first) and shows what was there before: the floor, or the whole house. From the whole house a roof or an outer wall opens its
// floor. A double tap goes straight to the menu. Nothing here waits: the first tap acts at once and the second one goes on
// from it.

/** The place shown and whether the room's menu is open. */
export interface RoomPlace {
  floorId: string | null;
  roomId: string | null;
  menu: boolean;
  /** The room was opened from the whole house: closing it goes back there. */
  house?: true;
}

/** The `room-tap` event of the 3D view. */
export interface RoomTap {
  floorId: string;
  roomId: string | null;
  /** A finger or a mouse did it; unset: the search, a tour, a warning … goes there, and only opens or leaves a room. */
  tap?: boolean;
  double?: boolean;
}

/** So near counts as the same spot (px); as near as the two taps of a double tap. */
const SAME_SPOT_PX = 40;
/** So soon the picture under the finger has just changed: longer than the camera's flight to a room (ms). */
const SAME_SPOT_MS = 2000;

/** A place and a time on the screen. */
export interface TapSpot {
  x: number;
  y: number;
  t: number;
}

/** A tap where the last one was, soon after it or while the camera was `flying`: it is meant for the same room. */
export const sameTap = (a: TapSpot, b: TapSpot, flying: boolean): boolean => Math.hypot(a.x - b.x, a.y - b.y) < SAME_SPOT_PX && (flying || b.t - a.t < SAME_SPOT_MS);

export interface TapHost {
  /** The host can show another floor (the home has more than one, and the card is not fixed to its own). */
  floors: boolean;
  /** A garden or terrace that acts as a room: from inside the house it counts as outside. */
  outdoor(roomId: string): boolean;
}

/** The room closes: back to what was there before it. */
export const roomClosed = (at: RoomPlace): RoomPlace => ({ floorId: at.house ? null : at.floorId, roomId: null, menu: false });

/** Into a room, from the picture, the list of rooms, the search or a link: it remembers whether the whole house was in view. */
export const roomOpened = (at: RoomPlace, floorId: string | null, roomId: string, menu = false): RoomPlace => ({ floorId, roomId, menu, ...((at.roomId ? at.house : at.floorId === null) && { house: true as const }) });

/** A jump shows the floor first and opens the room a moment later (ms): still one step from the whole house. */
const JUMP_MS = 1000;

/** Remembers for a host that a jump has just left the whole house. */
export class HouseLeft {
  private t = -Infinity;

  floor(from: string | null, to: string | null, now = performance.now()): void {
    this.t = from === null && to !== null ? now : -Infinity;
  }

  /** The place a room opens from. */
  place(at: RoomPlace, e: RoomTap, now = performance.now()): RoomPlace {
    return !e.tap && e.roomId && now - this.t < JUMP_MS ? { floorId: null, roomId: null, menu: false } : at;
  }
}

export function roomTapped(at: RoomPlace, e: RoomTap, host: TapHost): RoomPlace {
  const closed = roomClosed(at);
  const other = host.floors && !!e.floorId && at.floorId !== e.floorId;
  if (!e.tap) {
    if (!e.roomId) return other ? { floorId: e.floorId, roomId: null, menu: false } : { ...at, roomId: null, menu: false };
    return e.roomId === at.roomId ? at : roomOpened(at, other ? e.floorId : at.floorId, e.roomId);
  }
  if (at.roomId) {
    if (e.roomId === at.roomId) return { ...at, menu: !!e.double || !at.menu };
    // beside the room: the road, the sky, the garden, a floor below. Its menu closes first, then the room (#836)
    if (other || !e.roomId || (host.outdoor(e.roomId) && !host.outdoor(at.roomId))) return at.menu ? { ...at, menu: false } : closed;
  }
  // from the whole house: the room at once with its floor (its roof or outer wall: the floor alone)
  if (other) return e.roomId ? roomOpened(at, e.floorId, e.roomId, !!e.double) : { floorId: e.floorId, roomId: null, menu: false };
  return e.roomId ? roomOpened(at, at.floorId, e.roomId, !!e.double) : at;
}

/** The room's name pressed (its chip in the bar, its name under the picture): into the room, then its menu open or shut. */
export const roomNamed = (at: RoomPlace, floorId: string | null, roomId: string): RoomPlace =>
  at.roomId === roomId ? { ...at, menu: !at.menu } : roomOpened(at, floorId, roomId);

/** How long after a tap its `click` can still come. */
const CLICK_MS = 500;

/**
 * A finger's tap acts as the finger lifts, and the browser sends its `click` a moment later, to whatever lies there by
 * then: the sheet the tap has just opened, with a switch under the finger. That one click stays with the picture.
 */
export function keepTapClick(stage: HTMLElement, win: Pick<Window, "addEventListener" | "removeEventListener"> = window): void {
  stage.addEventListener(
    "pointerup",
    (e) => {
      const picture = e.target as Element | null;
      if (e.pointerType === "mouse" || !picture?.closest?.(".fp3d-canvas, .fp3d-p2d")) return;
      const done = () => (win.removeEventListener("click", stop, true), clearTimeout(timer));
      const stop = (c: Event) => {
        done();
        if (c.composedPath().includes(picture)) return;
        c.stopPropagation();
        c.preventDefault();
      };
      const timer = setTimeout(done, CLICK_MS);
      win.addEventListener("click", stop, true);
    },
    true,
  );
}
