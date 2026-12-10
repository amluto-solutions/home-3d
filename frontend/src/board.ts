/**
 * Boards (#628): a picture frame, a TV screen or a wall tablet in the model whose Device is a calendar, a to-do list,
 * an image or a camera shows it. A calendar shows its next entries (today and the coming week), a to-do list its open
 * items, an image entity and a camera their current picture.
 *
 * Calendars and lists are drawn once into a small picture with the item's own shape (crisp text, the long side at
 * most BOARD_LONG_SIDE pixels), which lies on the screen like a TV's cover art: no work per frame. They are read again
 * when their entity changes or every few minutes, only for the items on the floor shown, at most BOARD_MAX at a time.
 * A view without such an item does nothing at all: no timer, no fetch, and the drawing and reading code
 * (board-draw.ts) is a chunk of its own that loads only with the first board.
 *
 * Privacy: only an item's own Device, which an admin chose in the editor, is shown; nothing is ever picked by itself.
 */
import { hasScreen } from "./devices.ts";
import { frameWindow, isPictureFrame, packItem, packScreen } from "./packs.ts";

/** What a board shows. */
export type BoardSource = "calendar" | "todo" | "image" | "camera";

/** The long side of a board's picture in pixels: sharp text on a TV seen across the room, about 2.4 MB of texture with its mipmaps. */
export const BOARD_LONG_SIDE = 768;
/** At most this many boards are drawn at a time (the memory the pictures take stays bounded). */
export const BOARD_MAX = 8;
/** A calendar or a list is read again after this long even when its entity did not change (new entries ahead). */
export const BOARD_REFRESH_MS = 5 * 60_000;
/** Never read the same calendar or list more often than this, however often its entity changes. */
export const BOARD_MIN_GAP_MS = 20_000;
/** How often the refresh rule is checked while boards are shown (no fetch unless one is due). */
export const BOARD_TICK_MS = 60_000;

/** What a linked entity shows on a board, or null when it is nothing a board shows. */
export function boardSource(entity: string | null | undefined): BoardSource | null {
  const domain = typeof entity === "string" ? entity.slice(0, entity.indexOf(".")) : "";
  return domain === "calendar" || domain === "todo" || domain === "image" || domain === "camera" ? domain : null;
}

/** An item that can be a board: anything with a screen (a TV, a monitor, a wall tablet) and a picture frame. */
export function isBoardItem(type: string): boolean {
  return hasScreen(type) || isPictureFrame(type);
}

/**
 * The shape (width / height) of an item's screen or picture: a pack screen part's, a frame's picture's, else a TV's
 * 16:9 - the board's picture gets the same shape, so it fills the screen.
 */
export function boardAspect(f: { type: string; w: number; h: number }): number {
  const w = Math.max(0.01, f.w);
  const h = Math.max(0.01, f.h);
  const part = packScreen(f.type);
  if (part) return (part.w * w) / Math.max(1e-3, part.h * h);
  const item = isPictureFrame(f.type) ? packItem(f.type) : undefined;
  const win = item ? frameWindow(item.parts) : null;
  if (win) return ((win.x1 - win.x0) * w) / Math.max(1e-3, (win.y1 - win.y0) * h);
  return 16 / 9;
}
