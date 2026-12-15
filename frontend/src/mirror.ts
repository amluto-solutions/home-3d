// "3D in its own window" (#643): the editor opens the panel a second time (mirror-link.ts), and the two windows talk
// through a BroadcastChannel. The draft and the editor's view go there at once (no save, no round trip through Home
// Assistant); taps and drags in the 3D window come back to the editor, which handles them like those in its 3D pane.
// Both windows are the same browser and the same origin.
// Ported from NeonPlan 3D 4.2.0 (MIT, Mastershort).

import type { Building } from "./model.ts";

/** What the 3D window shows, as the editor's 3D pane would show it. */
export interface MirrorView {
  /** The home being edited (#53): the 3D window shows this one, whatever home is active or was open last. */
  home: string | null;
  floorId: string | null;
  /** The editor's tool (roof and energy show the whole house with its roof). */
  tool: string;
  wallMode: "auto" | "cut";
  theme: string;
  names: boolean;
  /** Items and devices may be dragged there (someone on the editors list). */
  furnish: boolean;
  furniture: string | null;
  /** The whole selection (a block, several items): all are marked, and a drag takes them along. */
  set: string[];
  device: string | null;
  /** Counts the editor's library lists: another number, and the 3D window asks for the packs again. */
  packs: number;
}

/** Editor → 3D window. The plan only goes along when it changed. */
export type ToMirror = { type: "state"; view: MirrorView; building?: Building } | { type: "bye" };

/** 3D window → editor. */
export type FromMirror =
  | { type: "hello" }
  | { type: "bye" }
  | { type: "select"; kind: "furniture" | "device"; id: string | null }
  | { type: "floor"; floorId: string | null }
  | { type: "room"; floorId: string | null; roomId: string | null }
  /** Tall walls or the cut: the editor keeps the choice, so both 3D views agree. */
  | { type: "walls"; mode: "auto" | "cut" }
  /** `free`: dropped with Alt held, so it snaps to nothing (#646). */
  | { type: "move"; kind: "furniture" | "device"; id: string; x: number; z: number; free?: boolean };

export function mirrorSupported(): boolean {
  return typeof BroadcastChannel === "function";
}

/** The channel of one pairing; null where the browser has none (very old ones). */
export function mirrorChannel(id: string): BroadcastChannel | null {
  try {
    return mirrorSupported() ? new BroadcastChannel(`home-3d-mirror-${id}`) : null;
  } catch {
    return null;
  }
}

export function sameView(a: MirrorView | null, b: MirrorView): boolean {
  return !!a && JSON.stringify(a) === JSON.stringify(b);
}

const str = (v: unknown): v is string => typeof v === "string";
const strOrNull = (v: unknown): v is string | null => v === null || typeof v === "string";
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const walls = (v: unknown): boolean => v === "auto" || v === "cut";
const kind = (v: unknown): boolean => v === "furniture" || v === "device";

/** A message from the 3D window, checked field by field (anything else is ignored). */
export function isFromMirror(m: unknown): m is FromMirror {
  if (!m || typeof m !== "object") return false;
  const o = m as Record<string, unknown>;
  switch (o.type) {
    case "hello":
    case "bye":
      return true;
    case "select":
      return kind(o.kind) && strOrNull(o.id);
    case "floor":
      return strOrNull(o.floorId);
    case "room":
      return strOrNull(o.floorId) && strOrNull(o.roomId);
    case "walls":
      return walls(o.mode);
    case "move":
      return kind(o.kind) && str(o.id) && num(o.x) && num(o.z) && (o.free === undefined || typeof o.free === "boolean");
    default:
      return false;
  }
}

/** A message from the editor, checked the same way. */
export function isToMirror(m: unknown): m is ToMirror {
  if (!m || typeof m !== "object") return false;
  const o = m as Record<string, unknown>;
  if (o.type === "bye") return true;
  if (o.type !== "state" || !o.view || typeof o.view !== "object") return false;
  const v = o.view as Record<string, unknown>;
  const okView =
    [v.home, v.floorId, v.furniture, v.device].every(strOrNull) &&
    str(v.tool) &&
    str(v.theme) &&
    walls(v.wallMode) &&
    typeof v.names === "boolean" &&
    typeof v.furnish === "boolean" &&
    Array.isArray(v.set) &&
    v.set.every(str) &&
    num(v.packs);
  if (!okView) return false;
  if (o.building === undefined) return true;
  const b = o.building as Record<string, unknown> | null;
  return !!b && typeof b === "object" && Array.isArray(b.floors) && !!b.settings && typeof b.settings === "object";
}

/** Tools that show the whole house with its roof (as in the editor's 3D pane). */
export function houseTool(tool: string): boolean {
  return tool === "roof" || tool === "energy";
}
