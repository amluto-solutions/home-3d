// The lists and limits of a pack item (docs/packs.md): the same ones the backend checks every item against
// (custom_components/home_3d/packs.py, where a test reads them to keep the two equal). The item editor and its brief
// for an LLM (#14) take them from here. Pure data, no DOM.

/** The shapes a part can have, in the order the editor offers them. */
export const PART_SHAPES = ["box", "cyl", "loft", "sphere", "lathe", "rbox", "shell", "poly"] as const;

/**
 * The colour roles, in the order the item panel lists them (colour-roles.ts). `front` (#478) is the door and drawer
 * fronts: drawn like `white` (the carcass) until the placed item has a colour for it.
 */
export const COLOUR_ROLES = ["body", "fabric", "cushion", "wood", "white", "front", "metal", "dark", "glass", "plant", "pot", "accent", "paint"] as const;

/**
 * What a pack item may call the part drawn in a colour role (`role_names`, #411): the item panel names its colour rows
 * after them ("Paint", "Tyres and trim") instead of the role's colour word. The text of each is `part_<name>`.
 */
export const PART_NAMES = ["main", "second", "third", "details", "paint", "trim", "tyres", "tyres_trim", "wheels", "windows", "lights", "frame", "legs", "seat", "fabric", "cushion", "wood", "metal", "glass", "plant", "pot", "case", "panels", "valves", "grille", "buttons", "screen", "top", "base", "fronts", "handles", "shade", "carcass"] as const;

/** Where an item sits. */
export const MOUNTS = ["floor", "surface", "wall", "ceiling"] as const;

/** How a lamp's light spreads. */
export const LIGHTS = ["ceiling", "downlight", "spot", "panel", "pendant", "floor", "uplight", "table", "wall", "strip", "bollard", "garden"] as const;

/** Most parts an item may have. */
export const MAX_PARTS = 60;

/**
 * A kit item (#595, built to measure on the Kits page) is generated, not drawn by hand: it may have more parts and plan
 * symbols, and an opening of up to MAX_OPENINGS outlines (packs.py checks the same numbers).
 */
export const MAX_KIT_PARTS = 400;
/** The kits an item may name (kits/kit-list.ts, a test compares them); the backend refuses a new pack that names another (#720). */
export const KIT_IDS = ["stairs", "kitchen", "wardrobe", "bathroom"] as const;
export const MAX_KIT_SYMBOLS = 160;
export const MAX_OPENINGS = 24;
export const MAX_OPENING_POINTS = 32;

/** Most points a lathe's profile may have. */
export const MAX_PROFILE_POINTS = 12;

/** Most stations a shell's side or plan may have (#252). */
export const MAX_SHELL_POINTS = 16;

/** Most points a poly's outline may have (1.10.0). */
export const MAX_POLY_POINTS = 24;

export const ITEM_FORMAT = {
  shapes: PART_SHAPES,
  colourRoles: COLOUR_ROLES,
  partNames: PART_NAMES,
  mounts: MOUNTS,
  lights: LIGHTS,
  maxParts: MAX_PARTS,
  maxProfilePoints: MAX_PROFILE_POINTS,
  maxShellPoints: MAX_SHELL_POINTS,
  maxPolyPoints: MAX_POLY_POINTS,
  maxNameLength: 80,
  maxRooms: 12,
  maxTags: 12,
  maxTagLength: 30,
  /** An item's size in metres, each of width, depth and height. */
  metres: [0.01, 10],
  /** A part's centre across and in depth (x, z, and a loft's tx, tz), as a fraction of the item's size. */
  centre: [-0.5, 0.5],
  /** A part's width, depth and height (w, d, h, and a loft's tw, td). */
  extent: [0.001, 1],
  /** A part's bottom (y) and a lathe profile's radius and height. */
  level: [0, 1],
  /** A rounded box's rounding, as a fraction of its shortest side. */
  round: [0.01, 0.5],
  /** A shell's taper: the width at the top of its cross-sections against their bottom. */
  taper: [0.1, 1.5],
  /** A wall item's bottom above the floor, in metres. */
  wallY: [0, 3],
  /** A part's turn around its own upright axis, in degrees. */
  rot: [-360, 360],
} as const;
