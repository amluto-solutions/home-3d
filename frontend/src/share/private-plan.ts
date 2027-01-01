// The plan the Share dialog draws (#717): a copy that holds only what gives the house its shape. It is built from lists
// of what goes in, never by taking things out, so a field the plan gains later stays out until somebody adds it here.
// The dialog's own 3D view gets this copy and nothing else: no states, names, entities, pictures, people, pets or cards
// ever reach it, so they can not end up in the file.

import type { Building, Floor, FreeWall, Furniture, Opening, OutdoorArea, RoofSection, RoofWindow, Room, SolarField } from "../model.ts";
import { planHiddenItems } from "../show-when.ts";

/** What the page's pack registry knows of an item type (each bundle has a registry of its own, so the view lends its). */
export interface ShareKind {
  /** A car, van, bike or caravan. */
  vehicle: boolean;
  /** A security or doorbell camera. */
  camera: boolean;
  /** Drawn from a file the household uploaded. */
  ownModel: boolean;
}

export interface SharePlanOptions {
  /** The neighbourhood from the map: it can show where the house is. */
  map: boolean;
  /** Items drawn from uploaded 3D files: their pictures can hold anything. */
  ownModels: boolean;
  /** Items the View hides on this screen. */
  hidden: ReadonlySet<string>;
  kind: (type: string) => ShareKind;
  now?: Date;
}

const keep = <T extends object, K extends keyof T>(o: T, keys: readonly K[]): Pick<T, K> => {
  const out = {} as Pick<T, K>;
  for (const k of keys) if (o[k] !== undefined) out[k] = o[k];
  return out;
};

const ROOM = ["id", "points", "floor_material", "floor_color", "wall_heights", "wall_slopes", "ceiling_height", "wall_thickness", "wall_colors", "wall_color", "wall_splits", "facades", "wall_tiles"] as const;
const OPENING = [
  "id", "room_id", "edge", "offset", "wall", "width", "type", "sill", "height", "hinge", "leaves", "swing", "style", "shape", "shape_low", "action", "leaf_count", "sidelight_hinge",
  "sidelight_width", "sidelight_width2", "blind_side", "shut", "open_angle", "open_rest", "well", "well_rim", "sill_board", "frame_color", "leaf_color", "leaf_color_out", "panes", "panel_height", "top_panes", "top_height", "tilt_only", "leaf_finish", "dressing", "dressing_closed", "dressing_color",
] as const;
const ITEM = [
  "id", "type", "x", "z", "rotation", "w", "d", "h", "variant", "colors", "materials", "stair_open", "stair_turn", "stair_landing", "stair_top", "awning_pitch", "awning_valance",
  "bin_kind", "bin_color", "bin_lid", "valve_position", "valve_open", "mount_y", "mirror", "uncut", "tilt", "rise", "upright", "scale",
] as const;
const OUTDOOR = ["id", "type", "points", "height", "outline", "offset", "slope", "slope_dir", "open", "bracing", "cut", "pool_shape", "above", "depth", "rim"] as const;
const FIELD = ["id", "face", "u", "v", "rows", "cols", "portrait", "tilt", "flip", "layout", "align", "skip", "look", "module_w", "module_h", "rotation", "base"] as const;
const ROOF_WINDOW = ["id", "face", "u", "v", "w", "h", "float"] as const;
const SECTION = [
  "id", "x0", "z0", "x1", "z1", "shape", "axis", "eave_a", "eave_b", "pitch_a", "pitch_b", "pitch_upper", "base", "overhang", "flip", "points", "dormer", "open",
  "end_u0", "end_u1", "rotation", "pivot", "material", "color",
] as const;
const WALL = ["id", "a", "b", "thickness", "height", "color"] as const;
const SETTINGS = ["home_flat", "wall_exterior", "wall_interior", "grid", "facade_color", "frame_color", "door_color", "terrain", "sky", "sun_shadow", "sun_patches"] as const;

/** Where a household keeps its keys and valuables, and what guards the house: nobody outside needs to see that. */
const SECURITY = /key_safe|home_safe|siren|alarm_keypad|alarm_panel|alarmhub|careline|motion_|presence_sensor|(door|window|contact)_sensor/;

/** Whether an item may be in a shared picture. */
export function shareable(f: Furniture, o: Pick<SharePlanOptions, "hidden" | "kind" | "ownModels">): boolean {
  if (o.hidden.has(f.id)) return false;
  // the parking spots (who is at home), a sign's own words, the look of a placed camera
  if (f.type === "parking" || f.type === "neon_sign" || f.look_of) return false;
  // an item that comes and goes with an entity tells its state, shown or not
  if (f.show_when?.entity && f.show_when.entity !== "none") return false;
  if (SECURITY.test(f.type)) return false;
  const k = o.kind(f.type);
  return !k.vehicle && !k.camera && (o.ownModels || !k.ownModel);
}

/** The shareable copy of a plan. */
export function sharePlan(b: Building, o: SharePlanOptions): Building {
  // seasonal items as the calendar has them today; those that hang on an entity are out already
  const out = new Set(planHiddenItems(b, {}, o.now ?? new Date()));
  const floors = b.floors.map((fl): Floor => {
    const furniture = fl.furniture
      .filter((f) => !out.has(f.id) && shareable(f, o))
      .map((f): Furniture => ({
        ...keep(f, ITEM),
        // switches keep their number of rockers, racks their gear: nothing of what they are tied to
        ...(f.gangs ? { gangs: f.gangs.map(() => ({ entity: null })) } : {}),
        ...(f.rack ? { rack: { slots: f.rack.slots.map((s) => keep(s, ["id", "type", "u", "col", "face", "on"])) } } : {}),
      }));
    return {
      ...keep(fl, ["id", "elevation", "height", "cut_height"]),
      name: "",
      rooms: fl.rooms.map((r): Room => ({ ...keep(r, ROOM), name: "", area_id: null })),
      openings: fl.openings.map((x): Opening => ({ ...keep(x, OPENING), cover: "none", contact: "none", contact2: null, tilt: "none" })),
      furniture,
      placements: [],
      background: null,
      outdoor: (fl.outdoor ?? []).map((a): OutdoorArea => keep(a, OUTDOOR)),
      walls: (fl.walls ?? []).map((w): FreeWall => keep(w, WALL)),
      ha_floor: null,
    };
  });
  const r = b.settings.roof;
  const s = b.settings.surroundings;
  const map = o.map && s ? s : null;
  // a colour or gradient behind the house stays; a picture of the household's does not
  const back = b.settings.backdrop?.kind === "color" || b.settings.backdrop?.kind === "gradient" ? keep(b.settings.backdrop, ["kind", "color", "color2"]) : null;
  return {
    version: b.version,
    floors,
    settings: {
      ...keep(b.settings, SETTINGS),
      backdrop: back,
      // which way the house faces is only needed to lay the map under it
      north: map ? b.settings.north : 0,
      roof: {
        ...keep(r, ["type", "pitch", "overhang", "ridge", "material", "color"]),
        sections: (r.sections ?? []).map((x): RoofSection => keep(x, SECTION)),
        solar: (r.solar ?? []).map((f): SolarField => keep(f, FIELD)),
        windows: (r.windows ?? []).map((w): RoofWindow => keep(w, ROOF_WINDOW)),
      },
      ...(map
        ? {
            // the outlines round the house, without the coordinates they were fetched for
            surroundings: { ...keep(map, ["radius", "x", "z", "own", "hide", "show", "flat", "roofs", "buildings", "ways", "areas", "trees"]), on: true, lat: 0, lon: 0, at: 0 },
            surroundings_y: b.settings.surroundings_y,
          }
        : {}),
    },
    energy: { meter: null, grid: null, grid_invert: false, solar: null, battery: null, battery_invert: false, battery_soc: null, consumption: null, tariff: null },
    presence: [],
    // how the pack items are drawn; the very same object, as the 3D bundle keeps one set for every view on the page
    recipes: b.recipes,
  };
}

/** Whether the plan has a map that could be shown. */
export const hasMap = (b: Building): boolean => {
  const s = b.settings.surroundings;
  return !!s && !!(s.buildings.length || s.ways.length || s.areas.length);
};

/** Whether the plan has items drawn from uploaded files. */
export const hasOwnModels = (b: Building, kind: SharePlanOptions["kind"]): boolean => b.floors.some((fl) => fl.furniture.some((f) => kind(f.type).ownModel));

/** What the 3D view needs to draw a lamp, whatever the real lamp does. */
export interface ShareLamp {
  floorId: string;
  furnitureId?: string;
  [key: string]: unknown;
}

const LAMP = ["floorId", "x", "z", "y", "lamp", "rotation", "mirror", "colors", "materials", "roll", "upright", "rise", "size", "base", "top", "furnitureId", "pack", "lightY", "variant"] as const;

/** The light of a lamp: its colour and how bright, nothing of what it is or how it is reached. */
export interface Glow {
  color: [number, number, number];
  level: number;
}

const WARM: Glow = { color: [1, 0.8, 0.55], level: 0.8 };

/** A lamp for the picture: its model and place, lit in a warm white, dark, or (the picture of what was on the screen) with the light it gave there. */
export function shareLamp(m: ShareLamp, n: number, light: boolean | Glow | null): Record<string, unknown> {
  const glow = light === true ? WARM : light || null;
  return {
    ...keep(m as Record<string, unknown>, LAMP),
    id: `lamp:${n}`,
    roomId: null,
    icon: "",
    name: "",
    text: "",
    active: !!glow,
    unavailable: false,
    pickable: false,
    fanSpeed: 0,
    glow: glow && { color: [...glow.color], level: glow.level },
  };
}
