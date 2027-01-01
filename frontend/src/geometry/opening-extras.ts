// Optional looks of an opening (#920): fixed panes over a window, what hangs at it, and a garage door of wood.
// The viewer and the editor read them here, so both show the same.

import { openingAction, topPanesOf, type Opening } from "../model.ts";
import { windowShape } from "./window-shape.ts";

/** A window's fixed panes over its sashes (#920): how many and how high; null for none. Shaped windows and glass walls have none. */
export function transomOf(o: Pick<Opening, "type" | "style" | "shape" | "top_panes" | "top_height" | "height"> & Partial<Pick<Opening, "action">>): { panes: number; height: number } | null {
  const panes = topPanesOf(o);
  if (o.type !== "window" || !panes || windowShape(o) || o.style === "glass_wall" || openingAction(o)) return null;
  // the sashes keep at least 0.3 m
  const most = Math.max(0.1, o.height - 0.5);
  const height = Math.min(most, Math.max(0.1, o.top_height ?? Math.min(0.4, o.height * 0.25)));
  return o.height < 0.7 ? null : { panes, height: Math.round(height * 100) / 100 };
}

/** A wooden garage door without a colour of its own. */
export const GARAGE_WOOD = "#9a6638";
/** The colours of a dressing without one of its own; a venetian blind's three usual ones. */
export const VENETIAN_COLOURS = { white: "#f0eeea", grey: "#8d9196", wood: "#a9794a" } as const;
const CURTAIN_COLOUR = "#c9bda8";

/** What hangs at a window as decoration (#920): its kind, how far it is closed (0 … 1) and its colour; null for nothing. */
export function dressingOf(o: Pick<Opening, "type" | "shape" | "dressing" | "dressing_closed" | "dressing_color">): { kind: "venetian" | "curtains"; closed: number; color: string } | null {
  if (o.type !== "window" || windowShape(o) || (o.dressing !== "venetian" && o.dressing !== "curtains")) return null;
  const closed = Math.min(100, Math.max(0, o.dressing_closed ?? 0)) / 100;
  return { kind: o.dressing, closed, color: o.dressing_color ?? (o.dressing === "venetian" ? VENETIAN_COLOURS.white : CURTAIN_COLOUR) };
}
