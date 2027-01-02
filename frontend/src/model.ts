// Data model shared by editor, 3D view and backend (see custom_components/home_3d/schema.py).
// Units are metres; x grows to the right, z grows downwards (as in the 2D editor).

import type { SavedView } from "./saved-views.ts";
import type { RackContents } from "./rack.ts";
import { packItem, type PlanRecipe } from "./packs.ts";
import type { LampModel } from "./viewer/viewer3d.ts";
import type { ItemActions } from "./item-actions.ts";
import type { RoleColours } from "./colour-roles.ts";
import type { SeasonRule } from "./seasons.ts";
import type { CustomStyle } from "./looks.ts";
import type { RoleMaterials } from "./role-materials.ts";
import type { CardConfig } from "./card-config.ts";

export type Vec2 = [number, number];

/** Sensors a room's climate is read from (null = automatic, "none" = no value). */
export interface RoomClimate {
  temperature?: string | null;
  humidity?: string | null;
  co2?: string | null;
}

/** A wall height on a room edge, or one per part of a split edge. */
export type WallHeight = number | null | (number | null)[];

/** A room's leak and motion sensors for the live effects (#10): null = all of the room's, "none" = none. */
export interface RoomLive {
  leak?: EntityRef;
  motion?: EntityRef;
}

/**
 * How a room's panel lists its entities (#229), chosen by an editor for every viewer. Entity ids that are no longer in
 * the room (renamed or removed) are ignored where the panel is drawn; entities not named here keep the usual order
 * after the named ones.
 */
export interface PanelLayout {
  /** Entities shown in a "Pinned" section at the top of the panel, in this order. */
  pinned?: string[];
  /** The order of the rows within their group (lights, covers …). */
  order?: string[];
  /** The order of the groups ("lights", "covers", "climate", "media", "switches", "cameras", "sensors", "scenes"). */
  groups?: string[];
}

/** A room that asks before its lights switch (#901): on, off or both, and only while the rule is met (none: always). */
export interface LightsAsk {
  when: "on" | "off" | "both";
  rule?: ShowRule | null;
}

export interface Room {
  /** An outdoor area acting as a room (made by outdoorZones, never stored among the rooms). */
  outdoor?: boolean;
  /** Room temperature, humidity and CO2: chosen sensors instead of the automatic pick. */
  climate?: RoomClimate | null;
  /** Leak and motion sensors chosen instead of the automatic pick (#10). */
  live?: RoomLive | null;
  /** Underfloor heating (#664): "auto" = the room's thermostat says when it heats, else the entity that does (null or missing: none). */
  floor_heating?: string | null;
  /** Its lights ask before they switch (#901; null or missing: they do not). */
  lights_ask?: LightsAsk | null;
  id: string;
  name: string;
  /** Further names the voice answers to ("Stube", "Lounge"). */
  aliases?: string[];
  area_id: string | null;
  /** Left out of the room selector unless "Show hidden" is on (#298): a chimney or eaves space; the room is still drawn. */
  hide_in_picker?: boolean;
  /** The camera the room opens with when it is tapped in 3D (null: framed from above). */
  start_view?: StartView | null;
  points: Vec2[];
  floor_material: string;
  /**
   * The room's name moved from the room's middle, in the plan and in 3D, in metres (null: in the middle): where the
   * names of small rooms would cover each other. An offset, so the name moves along with the room (#458).
   */
  label_offset?: Vec2 | null;
  /** Entities shown in the room's panel although they are not in the plan. */
  panel?: string[];
  /** Entities of the room's area kept out of the room panel. */
  hidden?: string[];
  /** Entities whose state text the room panel leaves out (a cover that only reports "unknown", D154). */
  no_state?: string[];
  /** How the room panel lists its entities (#229): pinned ones on top, the order of the rows and of the groups. */
  panel_layout?: PanelLayout | null;
  /**
   * Height of the wall on each edge (index = edge points[i] -> points[i + 1]); null = full floor height, 0 = no
   * wall. An edge that other rooms split into parts may carry a list instead: one height per part, in order.
   */
  wall_heights?: WallHeight[];
  /**
   * Sloping walls (D569): the height of the wall at the edge's start and end corner (index = edge); the top runs
   * straight between them – a lean-to, a garage on a slope. null = the edge's plain height.
   */
  wall_slopes?: ([number, number] | null)[];
  /**
   * Ceiling height of this room in m (null = the floor height): its walls end there unless a neighbour is
   * taller, and its ceiling lamps hang from it – a 2.5 m living room beside a 5 m garage (#30).
   */
  ceiling_height?: number | null;
  /**
   * Thickness of the wall on each edge in m (index = edge); null = the building's exterior or interior
   * thickness. A wall two rooms share takes the thicker of their settings (D149).
   */
  wall_thickness?: (number | null)[];
  /** Colour of the room's side of each wall ("#rrggbb", aligned with the points; null = `wall_color`), shown in the Homely styles and Realistic (#437). */
  wall_colors?: (string | null)[] | null;
  /** Colour of every wall of the room on its own side, unless the wall has its own (null = the style's own wall colour). */
  wall_color?: string | null;
  /** Colour of the room's floor over its material ("#rrggbb", null = the material's own), shown where wall colours show (#644). */
  floor_color?: string | null;
  /**
   * Split points on each edge (index = edge): distances in metres from points[i] where the wall is cut
   * into parts of their own (each with its own height), e.g. a 2.5 m wall next to a 1.7 m one in line.
   */
  wall_splits?: (number[] | null)[];
  /**
   * Finish of the outer face of each wall ("brick", "render", "timber", "stone"; aligned with the points, null = plain,
   * #635). Only an outer wall shows it; the room's own side keeps its wall colour.
   */
  facades?: (string | null)[] | null;
  /** Tiles on the room's side of each wall (aligned with the points, null = none, #923). */
  wall_tiles?: (WallTiles | null)[] | null;
  /** What a module keeps for this room (a speaker for the announcements …), by the module's id. */
  mods?: ModuleData | null;
}

/** The tiles on one wall of a room (#923), shown in their colours where wall colours show. */
export interface WallTiles {
  /** How high they reach above the floor in m (null or missing = the whole wall). */
  height?: number | null;
  /** How high above the floor they begin in m (null or missing = at the floor): a splashback over a worktop. */
  from?: number | null;
  /** Where they begin and end along the wall, in m from the wall's first corner, `points[i]` (null or missing = the whole wall, #927). */
  start?: number | null;
  end?: number | null;
  /** One tile's width and height in m. */
  w: number;
  h: number;
  /** The colours of the tiles and of the joints between them ("#rrggbb"). */
  color: string;
  grout: string;
}

export type OpeningType = "door" | "window" | "garage";

/** Where a window gets its board / sill: automatic, none, only inside or only outside (#655). */
export type SillBoard = "auto" | "none" | "inside" | "outside";
export const SILL_BOARDS: readonly SillBoard[] = ["auto", "none", "inside", "outside"];

/** Entity link of an opening: null = assigned automatically by area, "none" = no entity. */
export type EntityRef = string | null;

export interface Opening {
  id: string;
  room_id: string;
  /** Room edge the opening sits on (points[edge] -> points[edge + 1]); 0 in a free wall. */
  edge: number;
  /** Distance of the opening's centre from points[edge], or from the free wall's start (metres). */
  offset: number;
  /** Free wall the opening sits in (its id); room_id is then the room the wall stands in. */
  wall?: string | null;
  width: number;
  type: OpeningType;
  /** Height of the bottom above the floor; 0 for doors, garage doors and terrace doors. */
  sill: number;
  height: number;
  /** Hinge as seen from the room; with two leaves, the side of the main leaf. */
  hinge: "left" | "right";
  /** One leaf, or two (double door, French window) opening from the middle. */
  leaves: 1 | 2;
  /** Doors swing into their room ("in") or to the other side ("out"). */
  swing: "in" | "out";
  /** Look of the door or window (null = automatic: a front door in an exterior wall, else a room door). */
  style?: OpeningStyle | null;
  /**
   * Windows: a sloped top or a peak (#663); null = a rectangle. "slope_left": the low side is at the left as seen from
   * the room, "slope_right": at the right, "peak": low at both sides. `height` is the highest point.
   */
  shape?: "slope_left" | "slope_right" | "peak" | "arch" | "round" | null;
  /**
   * How it opens when its leaves do not just swing (OPENING_ACTIONS): "slide", "fold", "pocket", "barn", "stable",
   * "sash", "awning", "louvre", "fixed", "side_hinged", "side_slide"; null or any other word = as its type and style say.
   * With `leaves` 2, leaves that slide or fold part in the middle; else they go to the `hinge` side.
   */
  action?: string | null;
  /** Panels that slide or fold, all together (null = the usual number, leafCount). */
  leaf_count?: number | null;
  /** Shaped windows: height of the low side(s) above the sill in m; 0 = a triangle, null = half the height (an arch: a half circle). */
  shape_low?: number | null;
  /** The colour of its frame ("#rrggbb"); null or missing = the house's `frame_color` (#923). */
  frame_color?: string | null;
  /** The colour of a door's or garage door's leaf ("#rrggbb"); null or missing = the house's `door_color` inside, else the style's (#923). */
  leaf_color?: string | null;
  /** Another colour for the leaf's side away from the opening's room: outside, for an outer door (null = as `leaf_color`). */
  leaf_color_out?: string | null;
  /** Glass doors: small panes in each leaf, [columns, rows] (null = one pane, #923). */
  panes?: [number, number] | null;
  /** Glass doors: height of the solid part at the bottom of each leaf in m (null = the glass starts at its rail). */
  panel_height?: number | null;
  /**
   * Solid doors: so many small panes side by side at the top of each leaf, on both faces (1 to 6, null = none, #927).
   * Windows with a level top: so many fixed panes above a bar, over the sashes (#920).
   */
  top_panes?: number | null;
  /** Windows: height of those fixed panes in m (null = by the window's height). */
  top_height?: number | null;
  /** Garage doors: "wood" = made of boards, `leaf_color` its stain (null or any other word: plain, #920). */
  leaf_finish?: string | null;
  /** Windows without a blind entity: what hangs there as decoration, "venetian" or "curtains" (null or any other word: nothing, #920). */
  dressing?: string | null;
  /** How far it is closed, in percent (null = open), and its colour ("#rrggbb", null = its own). */
  dressing_closed?: number | null;
  dressing_color?: string | null;
  /** One sidelight: on the hinge side instead of opposite the hinge. */
  sidelight_hinge?: boolean;
  /** Width of the sidelight(s) in m (null = automatic); with two, `sidelight_width2` is the right one (seen from the room). */
  sidelight_width?: number | null;
  sidelight_width2?: number | null;
  /** Contact of the second leaf (null = none). */
  contact2: string | null;
  /** Door: its smart lock (lock.*) – shown as a pin at the door, locked or not (D636). */
  lock?: EntityRef;
  /** Windows: which sensors report the sash (null: a contact, plus a tilt sensor when one is set). */
  sensor?: "contact" | "handle" | "contact_tilt" | null;
  /** The same for the second leaf of a double window, with its own tilt sensor. */
  sensor2?: "contact" | "handle" | "contact_tilt" | null;
  tilt2?: string | null;
  /** A sensor reporting the blind's position while it moves (covers that only report at the end). */
  position?: string | null;
  /** The position sensor counts the other way round (0 = open). */
  position_inverted?: boolean;
  /** Where the blind sits: outside as a roller shutter (null, the default) or inside the room as a roller shade. */
  blind_side?: "inside" | "outside" | null;
  /** The blind's slats report their tilt the other way round (0 = open): turned in 3D and in the sliders. */
  slat_invert?: boolean | null;
  /** Windows: a sensor with the sash's tilt angle (degrees); the sash tilts in 3D as far as it reports. */
  tilt_angle?: EntityRef;
  /** Angle that counts as fully tilted (default 15°), an offset the sensor reports when closed, and the other sign. */
  tilt_max?: number | null;
  tilt_offset?: number | null;
  tilt_invert?: boolean;
  /** Door: drawn closed when no sensor says otherwise (default: half open, so the door is seen). */
  shut?: boolean;
  /**
   * Door: how far the leaf stands open, in degrees – without a sensor always, with one while it reports open.
   * null (default) = as before: half open (about 43°) without a sensor, fully open (about 86°) with one.
   */
  open_angle?: number | null;
  /**
   * Door, garage door or glass down to the floor: how far it stands open while no sensor says so, in percent (2.14.1).
   * null (default) = as its kind does: a door half open (or closed with `shut`), glass and a garage door closed.
   */
  open_rest?: number | null;
  /** The contact sensors report the other way round (on = closed, #329). */
  contact_invert?: boolean;
  /** Windows: its motor (a cover, public #7), and whether it turns the sash (null) or tilts it ("tilt"). The blind stays `cover`. */
  window?: EntityRef;
  window_moves?: string | null;
  /** Windows: hinged at the bottom only, so it tilts and never turns (public #7). */
  tilt_only?: boolean | null;
  /** Windows: no rain warning for this one (it may stay open in the rain, under a canopy, D328). */
  rain_ignore?: boolean;
  /** Windows below the ground: false leaves out the light well (a path runs past the window, #524). */
  well?: boolean;
  /** How far the light well's rim and grate stand above the ground in m (null = level with it), e.g. above gravel. */
  well_rim?: number | null;
  /** Highlight in 3D while open (null, default) or while closed (a WC or a child's room door). */
  mark?: "closed" | null;
  /**
   * Windows: the window board inside and the sill outside. "auto" (default): both from a sill height of
   * 0.3 m, none for a window that sits directly on another opening of the same wall (a transom light, a
   * split floor-to-ceiling front, #655); "none", "inside" or "outside" force it.
   */
  sill_board?: SillBoard | null;
  /** Ask before moving the blind or garage door; it then does not follow a swipe either. */
  confirm?: boolean;
  cover: EntityRef;
  contact: EntityRef;
  tilt: EntityRef;
}

/** A picture rule of a screen: while `entity` is in `state`, the stored image (or a URL) is shown. */
export interface ScreenPicture {
  entity: string;
  /** Compare this attribute (e.g. app_name) instead of the state. */
  attribute?: string | null;
  /** The value to match: exact, or contained in the value's text ("youtube" in "com.google.android.youtube.tv"); "*" = any. */
  state: string;
  /** An image id of the image store, or an http(s) URL. */
  image: string;
}

/** One gang of a wall switch or socket: what it switches (the same entity may sit on several) and what it draws. */
export interface Gang {
  entity: string | null;
  power?: string | null;
}

/** One stretch of time an item shows in (#15): days of the year and/or times of the day. */
export interface ShowInterval {
  /** First and last day, "MM-DD", both included (null = every day); a first day after the last runs over the new year. */
  from?: string | null;
  to?: string | null;
  /** Time of day, "HH:MM", from start up to end (null = all day); a start after the end runs over midnight. */
  start?: string | null;
  end?: string | null;
}

/** When an item shows (#15): while an entity is available, and/or inside one of the intervals. Null = always. */
export interface ShowWhen {
  entity?: EntityRef;
  intervals?: ShowInterval[];
  /** Show from the entity's state (#338): "on" or "off" (on/true/home/open vs off/false/not_home/away/closed) or "state" (the typed `state`). Absent = only while the entity is available. */
  when?: ShowWhenState | null;
  /** The state(s) to match for `when: "state"`, comma separated, any letter case. */
  state?: string | null;
  /** What an unavailable or unknown entity does with `when` set (#338): "show" (the default, so a restart hides nothing) or "hide". */
  unavailable?: "show" | "hide" | null;
}

export type ShowWhenState = "on" | "off" | "state";

/**
 * The entity of a rule condition that means the item itself (#535): its own main entity, looked up when the rule is
 * judged and never written as an entity id, so a rule copied to another item works there at once. No entity id is
 * without a dot, so it never stands for one.
 */
export const THIS_ITEM = "self";

/** What a state condition asks of its entity (#535, #538): on, off, one of typed states, or a number above or below a value. */
export const RULE_WHENS = ["on", "off", "state", "above", "below"] as const;
export type RuleWhen = (typeof RULE_WHENS)[number];

/** A condition on an entity's state (#535). */
export interface StateCondition {
  type: "state";
  /** `THIS_ITEM` (the item's own entity, found when judged) or one fixed entity id. */
  entity: string;
  when: RuleWhen;
  /** `when: "state"`: the state(s) to match, comma separated, any letter case (empty: any state). */
  state?: string | null;
  /** `when: "above"` / `"below"`: the number the state is compared with (strictly above or below; #538). */
  value?: number | null;
  /** An unavailable, unknown or missing entity: the condition counts as met ("show", the default) or not ("hide"). */
  unavailable?: "show" | "hide" | null;
}

/** A condition on the clock (#535): a time of day ("HH:MM", over midnight when start > end) and/or weekdays. */
export interface TimeCondition {
  type: "time";
  /** From start up to (not including) end; both or neither (null = all day). Over midnight the night belongs to the day it started. */
  start?: string | null;
  end?: string | null;
  /** Weekdays, 0 = Monday … 6 = Sunday (null or empty = every day). */
  days?: number[] | null;
}

export type RuleCondition = StateCondition | TimeCondition;

/** When something shows (#535): all of the conditions are met, or any of them. No conditions: it always shows. */
export interface ShowRule {
  match: "all" | "any";
  conditions: RuleCondition[];
}

/** The show rules of a placed device or furniture item (#535): when its icon shows (#536) and when its card shows (#537). */
export interface ShowRules {
  icon?: ShowRule | null;
  card?: ShowRule | null;
}

export interface Furniture {
  /** Colour per role (#12): "#rrggbb" for each overridden role; missing roles (or null) follow the theme. */
  colors?: RoleColours | null;
  /** Material per role (#40): the realistic look shows them; missing roles (or null) take their usual one. */
  materials?: RoleMaterials | null;
  /** Seasonal and conditional items (#15): when it shows in 3D (null = always). */
  show_when?: ShowWhen | null;
  /** When its icon and its card show (#535; null = as before: the icon setting and the card's own options decide). */
  show_rules?: ShowRules | null;
  /** A rack (a pack item with a `rack_frame`, #113): the gear in its U positions (rules in rack.ts). */
  rack?: RackContents | null;
  /** Fixed against moving by accident. */
  locked?: boolean | null;
  /** Furniture block: items with the same group id are selected, moved and turned together (a kitchen, a wall unit). */
  group?: string | null;
  /** Pool module, sand filter: the six-way valve's position (null = filter). */
  valve_position?: ValvePosition | null;
  /** Pool module, ball valve: closed stops the water (null / true = open). */
  valve_open?: boolean | null;
  id: string;
  type: string;
  x: number;
  z: number;
  rotation: number;
  w: number;
  d: number;
  h: number;
  variant: string | null;
  /** What hangs at a window or a glazed door (a blind, a curtain, a shutter): the id of the opening it is fitted to (geometry/cover-fit.ts); missing = it hangs on its own. */
  opening?: string | null;
  /** False: it keeps the place and the size a person gave it, and does not follow its opening. */
  opening_fit?: boolean | null;
  /** Straight stairs: open treads on two stringers (a floating stair, what is beneath shows through). */
  stair_open?: boolean | null;
  /** Straight stairs: a quarter turn with winders at the bottom, entered from the left or right side. */
  stair_turn?: "left" | "right" | null;
  /** Straight stairs: the bottom square is a flat landing this many risers up (reached by separate steps). */
  stair_landing?: number | null;
  /** Straight stairs: the top step runs on flat for this many metres (steps up to a landing). */
  stair_top?: number | null;
  /** Own name (e.g. "Inverter north"); null = the type's name. */
  name?: string | null;
  /** Further names the voice answers to ("Lounge telly", "Goggle box"). */
  aliases?: string[];
  /** The own name shows as a small label under its marker in 3D. */
  show_name?: boolean;
  /** Lamps: how strongly the lamp glows in 3D, 0.1–1.5 (1 = as bright as the light reports) – #181. */
  glow_scale?: number | null;
  /**
   * Lamps: glow only while the light shows this colour ("#rrggbb", similar shades count) – a colour light used as a
   * signal (yellow: water) does not show its other colours here. Null: every colour.
   */
  only_color?: string | null;
  /** With a power sensor: the item counts as running above this many watts (null = the default, 10 W). */
  run_w?: number | null;
  /** Awning: the fabric's fall in degrees (null = 12°). */
  awning_pitch?: number | null;
  /** Awning: false leaves out the valance hanging from the front bar. */
  awning_valance?: boolean;
  /** Awning: a sensor with the position while it moves (0–100), for covers that only report at the end. */
  awning_position?: EntityRef;
  /** Awning: seconds it takes to run out fully, to move along when the cover only says opening or closing (null = 20 s). */
  awning_time?: number | null;
  /** Awning: the cover counts the other way round (100 = in). */
  awning_invert?: boolean;
  /** Waste bin: what goes in (decides its usual colours and its words in the waste calendar; null = rest). */
  bin_kind?: "rest" | "bio" | "paper" | "plastic" | "glass" | "garden" | "recycling" | "other" | null;
  /** Waste bin: its body colour ("#rrggbb"; null = the usual one of its kind in the country). */
  bin_color?: string | null;
  /** Waste bin: its lid colour ("#rrggbb"; null = like the body, or the country's usual lid). */
  bin_lid?: string | null;
  /** Household: the waste calendar (calendar.*) or a sensor with the next pickup of this bin. */
  bin_source?: EntityRef;
  /** Household: own words that find this bin's entries in the calendar (comma separated; null = by its kind). */
  bin_match?: string | null;
  /** Household: an entity that is on while the bin is out (input_boolean, switch, binary_sensor; null = none). */
  bin_out?: EntityRef;
  /** Household: where the bin stands while it is out (a point on its floor's plan, #142; null = it does not move). */
  bin_kerb?: { x: number; z: number } | null;
  /** Household, mailbox: the sensor of the door it is emptied through (post counts until it opens). */
  mailbox_door?: EntityRef;
  /** Neon sign: its own text (one or two lines, split with |), the colour of its tubes while no light gives one, and its font. */
  sign_text?: string | null;
  sign_color?: string | null;
  /** Neon sign: an entity whose value it shows, behind its text or where the text says {} (a fuel price, the temperature outside). */
  sign_entity?: string | null;
  /** Neon sign: one of `SIGN_FONTS` in neon-sign.ts (null or unknown: script). */
  sign_font?: string | null;
  /** Household, plant: a plant.* entity or a soil moisture sensor; thirsty below `moisture_min`. */
  moisture?: EntityRef;
  /** Household, plant: the moisture (%) below which it is thirsty (null = 20). */
  moisture_min?: number | null;
  /** Household, washer, dryer, dishwasher: the time left (minutes, an end time or "H:MM"). */
  remaining?: EntityRef;
  /** Radiator: a sensor that says whether it heats (a valve's work state, an opening percentage) when the thermostat does not (D637). */
  heat_sensor?: EntityRef;
  /** Household: a consumable or service of the item (a filter, salt, rinse aid): due when on, at or below `service_min`, or its date. */
  service?: EntityRef;
  /** Household: the number (percent or days left) at or below which the service is due (null = 10). */
  service_min?: number | null;
  /** Household: a second service (a robot vacuum's dock), like `service` with its own threshold `service2_min`. */
  service2?: EntityRef;
  service2_min?: number | null;
  /** Household, fridge: minutes a door may stand open before it warns (null = 2). */
  door_alarm?: number | null;
  /** An own symbol for the marker: a Material Design icon name without "mdi:" (null = by kind). */
  icon?: string | null;
  /** Linked entity, e.g. the TV's media player (null = automatic, "none" = none). */
  entity?: EntityRef;
  /** Power sensor (null = automatic: the linked entity's device or a matching name). */
  power?: EntityRef;
  /** Smart fridge: door sensors of the left (freezer) and right (fridge) door; the doors open in 3D while they report open. */
  door_left?: EntityRef;
  door_right?: EntityRef;
  /** Home battery: its state of charge (%). Wallbox: a status sensor (charging, car plugged in). */
  soc?: EntityRef;
  /** Home battery: a separate sensor with the charging power (W) when the power sensor only reports discharging. */
  charge?: EntityRef;
  /** Meter: a separate sensor with the export power (W) when the power sensor only reports import. */
  export?: EntityRef;
  /** Energy: a glass card over the device with its power now, today's kWh and the day curve. */
  holo?: boolean;
  /** The power sensor of the circuit it hangs on (a circuit monitor's channel): its watts are inside that one's (#43). */
  circuit?: EntityRef;
  /** The board (a consumer unit's item) it hangs on when no circuit says so (none: the main one) – #871. */
  board?: string | null;
  /** Consumer unit, meter: what feeds it: another board's item, "grid", or "none": no part of the power flow (an isolator). Left out: the first one is the main board – #871. */
  fed_by?: string | null;
  /** Its `power` sensor on the feed counts what leaves the board as positive. */
  feed_invert?: boolean;
  /** The energy sensor (kWh) its wire end shows today's use of (null = found on the device, "none" = none) – #29. */
  energy?: EntityRef;
  /** Energy, inverter: false hides the plant's card over its field. */
  plant_card?: boolean;
  /** Energy, inverter: its plant card moved from its field's middle along the eave (m, + = right) and up the slope (#335). */
  plant_right?: number;
  plant_up?: number;
  status?: EntityRef;
  /** Robot vacuum: sensor naming the room it cleans right now (null = automatic, "none" = the dock's room). */
  room_sensor?: EntityRef;
  /** Ask before switching the linked entity. */
  confirm?: boolean;
  /** Own tap, hold and double-tap actions (#6); none set = what the item does by its type. */
  actions?: ItemActions | null;
  /** Its marker in 3D: automatic (null), always shown, shown without watts, or hidden. */
  marker?: MarkerShow | null;
  /** Height of the bottom edge above the floor (null = default: the floor, a pack item's mount, a surface below). */
  mount_y?: number | null;
  /** Any furniture: an entity whose state the item shows – it glows while on, occupied or home (a bed with an occupancy mat, a chair, a sauna). */
  state_entity?: EntityRef;
  /** A second state entity for the other half: left/right (a double bed) or bottom/top (a bunk bed). */
  state_entity2?: EntityRef;
  state_split?: "left_right" | "top_bottom" | null;
  /** Lamps: a second entity whose colour and brightness the lamp shows while the linked switch is on (a relay switches the light, the bulb itself knows its colour). */
  color_entity?: EntityRef;
  /** Any electric item: a sensor whose value stands at its symbol – a boiler's water temperature, a humidity (D619). */
  extra?: EntityRef;
  /** Radiator or hot-water cylinder: the temperature it shades with (#10); null = automatic, "none" = no shading. */
  temp_sensor?: EntityRef;
  /** Mirrored (left-right) – an L-sofa the other way round, a cabinet with its door on the other side. */
  mirror?: boolean;
  /** A piece taller than the floor's cut height stays whole in the cut view instead of being cut with the walls (default: cut). */
  uncut?: boolean;
  /** LED strip: tilt about its length (°; 0 = lying flat, 90 = its face points sideways, e.g. along a roof slope). */
  tilt?: number;
  /** LED strip: rising along its length (°; up the stairs, a handrail; D539); its height above the floor is its middle. */
  rise?: number;
  /** LED strip: standing upright – its length runs up from the mount height (door frame, light column). */
  upright?: boolean;
  /** Ceiling fan with light (D606): its fan entity – the blades turn with its speed (the light is `entity`). */
  fan?: EntityRef;
  /**
   * Live parts of a pack item (#466): the entity of each of its slots (slot id -> entity id; live-parts.ts). A 3D printer
   * keeps its own picks here too (`print_…`, printer.ts), and a TV its remote, camera and power button (`tv_…`, tv-remote.ts).
   */
  binds?: Record<string, string> | null;
  /** Wi-Fi access point (D582): a sensor with the number of connected clients (its status is `entity`). */
  clients?: EntityRef;
  /** Water heater: a sensor with the water temperature (else the heater's own current temperature). */
  water_temp?: EntityRef;
  /** Wall switch and socket (D523, D540, #593): one entry per gang – the entity it switches and, for a socket, its power sensor. */
  gangs?: Gang[] | null;
  /** Screens: pictures shown while an entity is in a state (first match wins; "*" = any state). */
  pictures?: ScreenPicture[];
  /** Screens: what shows around a rule picture – a dark screen (default) or a white one (for dark logos). */
  screen_bg?: "black" | "white";
  /** Its glow colour ("#rrggbb") while its entity is active – playing, on, triggered (#289); none = the usual glow. */
  active_color?: string | null;
  /** Parking spots: the vehicle shown (a pack item type) while `entity` reports a car. */
  vehicle?: string | null;
  /** Cars: the car's entities (each null = found on the device of `device`, or of the presence entity). */
  car?: CarLinks | null;
  /** Parking spots: size factor of the vehicle (1 = the pack item's size). */
  scale?: number;
  /** What a module keeps for this item (its settings, the entities it found), by the module's id. */
  mods?: ModuleData | null;
  /**
   * The look of a placed camera (its entity id): the camera keeps its pin with everything set there, this item is only
   * how it looks – it moves and turns with the camera and goes with it (#779).
   */
  look_of?: string | null;
  /** Parking spots: a sensor naming the kind of vehicle, and which vehicle each state means. */
  type_entity?: string | null;
  types?: { state: string; vehicle: string }[];
}

export type LampMount = "ceiling" | "floor" | "table" | "wall";

/** A module's own data on an item of the plan, by the module's id ("home3d.example": {…}); plain JSON. */
export type ModuleData = Record<string, Record<string, unknown>>;

/** How a device's marker shows in 3D (null = automatic by the marker mode). */
export const MARKER_SHOWS = ["always", "no_power", "never"] as const;
export type MarkerShow = (typeof MARKER_SHOWS)[number];

export interface Placement {
  /** Fixed against moving by accident. */
  locked?: boolean | null;
  entity_id: string;
  /** Further names the voice answers to. */
  aliases?: string[];
  x: number;
  z: number;
  /** Height above the floor; null = default for the device kind (and lamp mount). */
  y: number | null;
  /** Lights: how the lamp is mounted; null = ceiling. */
  mount?: LampMount | null;
  /** A light kept as a device pin on purpose ("Keep as device pin"): not turned into a lamp on load. */
  pin?: boolean;
  /** Turn around the vertical axis (degrees): wall lamps, spots, displays face that way. */
  rotation?: number;
  /** Cameras: opening angle of the field of view (degrees) and how far it reaches (m); null = default. */
  fov?: number | null;
  reach?: number | null;
  /** Cameras: how far it looks down (degrees below the horizon; null = 20° on a wall, 65° as a dome). */
  tilt?: number | null;
  /** Ask before switching this device (3D tap, quick menu, room panel). */
  confirm?: boolean;
  /** Own tap, hold and double-tap actions (#6); none set = what the device does by its kind. */
  actions?: ItemActions | null;
  /** Its marker in 3D: automatic (null), always shown, shown without watts, or hidden. */
  marker?: MarkerShow | null;
  /** When its icon and its card show (#535; null = as before). "This item" is `entity_id`. */
  show_rules?: ShowRules | null;
  /** An own symbol for the marker: a Material Design icon name without "mdi:" (null = by kind). */
  icon?: string | null;
  /** An own name in the plan (null = the entity's name), without renaming the entity in Home Assistant. */
  name?: string | null;
  /** The own name shows as a small label under its marker in 3D. */
  show_name?: boolean;
  /** Lights: how strongly the light glows in 3D, 0.1–1.5 (1 = as bright as the light reports) – #181. */
  glow_scale?: number | null;
  /** Energy: a glass card over the device (a smart plug) with its power, today's kWh and the day curve (D178). */
  holo?: boolean;
  /** The power sensor of the circuit it hangs on (a circuit monitor's channel): its watts are inside that one's (#43). */
  circuit?: string | null;
  /** The board (a consumer unit's item) it hangs on when no circuit says so (none: the main one) – #871. */
  board?: string | null;
  /** The energy sensor (kWh) its wire end shows today's use of (null = found on the device, "none" = none) – #29. */
  energy?: string | null;
  /** Retired (#137): cameras no longer draw a field-of-view wedge; kept so saved plans load. */
  cone?: boolean | null;
  /** Cameras: detection pins (person, car, animal) over the camera (null = yes); false leaves only the camera turning red (#267). */
  detect_pins?: boolean | null;
  /** Cameras: the detection sensors that count, chosen by hand (any device's); null = those of the camera's device (#815). */
  detect_sensors?: string[] | null;
  /**
   * An mmWave radar (#624): its targets move as dots on the plan, its zones light. `rotation` is the way it faces, `fov`
   * and `reach` its field of view (null: 120° and 6 m). Left out or null: not a radar.
   */
  radar?: RadarSettings | null;
  /** A TV: its remote, camera and power button in the TV view (`tv_remote`, `tv_camera`, `tv_power`, `tv_state`, `tv_plays`; tv-remote.ts, #764). */
  binds?: Record<string, string> | null;
}

/** An mmWave radar's links (#624). */
export interface RadarSettings {
  /** The target sensors, chosen by hand; none or null: those found on the device (`…_target_1_x` / `_y` …). */
  targets?: RadarTarget[] | null;
  /** The sensor's + x is its left (not its right as it looks into the room). */
  mirror?: boolean;
  /** Zones in plan metres; each lights while its occupancy sensor is on (none: while a target is inside). */
  zones?: RadarZone[];
}

/** One target's sensors: x across and y straight out (mm or another length unit), or with `polar` distance and angle. */
export interface RadarTarget {
  x: string;
  y: string;
  polar?: boolean;
}

export interface RadarZone {
  id: string;
  name?: string | null;
  /** The corners on the plan (m), at least 3. */
  points: Vec2[];
  /** The binary sensor that is on while someone is in the zone (null: lit while a target is inside). */
  occupancy?: string | null;
  /** The device's own zone number it was read from (written back as the rectangle round it); null: the plan's only. */
  device_zone?: number | null;
}

export interface Background {
  image_id: string;
  x: number;
  z: number;
  width: number;
  opacity: number;
  /** Turn about the picture's middle (degrees, clockwise in the plan). */
  rotation?: number;
}

export interface Floor {
  id: string;
  name: string;
  elevation: number;
  height: number;
  cut_height: number;
  rooms: Room[];
  openings: Opening[];
  furniture: Furniture[];
  placements: Placement[];
  background: Background | null;
  outdoor: OutdoorArea[];
  /** Free-standing walls (a partition through half a room); room walls come from the room edges. */
  walls?: FreeWall[];
  /** Linked floor of Home Assistant's floor registry. */
  ha_floor: string | null;
  /** The camera this floor opens with (#182): another side than the house view; null = the house view's side. */
  start_view?: StartView | null;
}

/** A wall drawn on its own, from a to b along its centre line. */
export interface FreeWall {
  id: string;
  a: Vec2;
  b: Vec2;
  /** Thickness in metres (null = the interior wall thickness of the settings). */
  thickness?: number | null;
  /** Height in metres (null = full floor height), e.g. a half-height wall or a counter. */
  height?: number | null;
  /** Colour of both sides ("#rrggbb"; null = the room's wall, or the facade outside the rooms), shown in the homely styles (#460). */
  color?: string | null;
}

/** "custom": the roof is made of sections (wings of an L- or T-shaped house, a barn, a lean-to …). */
export type RoofType = "none" | "flat" | "gable" | "custom";

/** Shapes of a roof section. */
export const ROOF_SHAPES = ["gable", "hip", "halfhip", "pyramid", "mansard", "pent", "flat", "parapet"] as const;
export type RoofShape = (typeof ROOF_SHAPES)[number];

/** How a gable, hip or half-hip section ends at one end of its ridge (#466: a hip at one end only). */
export const ROOF_ENDS = ["gable", "hip", "halfhip"] as const;
export type RoofEnd = (typeof ROOF_ENDS)[number];

/**
 * One roof section over a rectangle of the plan (at the outer wall faces; the overhang comes on top).
 * Heights are above the ground. Across the ridge, side "a" is the low coordinate (z for a ridge along
 * x, x for a ridge along z), side "b" the high one; each side has its own eave height and pitch, so one
 * slope can reach further down (a catslide over a lower part). A pent roof rises from side a.
 */
export interface RoofSection {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  shape: RoofShape;
  /** The ridge runs along x or along z. */
  axis: "x" | "z";
  eave_a: number;
  eave_b: number;
  /** Slopes in degrees. */
  pitch_a: number;
  pitch_b: number;
  /**
   * Mansard only: the slope of the upper, flatter part up to the ridge in degrees (5 … 60); pitch_a and pitch_b
   * set the steep lower part. Null or missing = 30°, as every mansard drawn before (#479).
   */
  pitch_upper?: number | null;
  /** Top of the walls below: gable and knee walls are built from here up to the roof. */
  base: number;
  /** Overhang beyond the walls (null = the roof setting). */
  overhang?: number | null;
  /** Sides a and b swapped: side a is the high coordinate (a pent roof then rises the other way). */
  flip?: boolean;
  /**
   * A flat roof as a free shape: its footprint polygon (plan coordinates at the outer wall faces, the
   * overhang comes on top); x0 … z1 then hold the polygon's bounding box.
   */
  points?: Vec2[] | null;
  /** A dormer: a small section on the slope of another one, open towards that slope at its rear. */
  dormer?: boolean;
  /** Fixed: cannot be moved or resized by accident (the plan lock fixes every section too). */
  locked?: boolean;
  /** A canopy (terrace roof, carport): posts and beams instead of walls, a see-through roof. */
  open?: boolean;
  /**
   * Gable, hip and half-hip only: how the ridge ends at its u0 end (left, or the top of the plan for a ridge
   * up and down) and at its u1 end – null or missing = as the shape (#466).
   */
  end_u0?: RoofEnd | null;
  end_u1?: RoofEnd | null;
  /**
   * Turned (degrees, clockwise as the plan shows it) about `pivot`: a wing at an angle (#634, #724). x0 … z1 and
   * the axis describe the section before the turn; null or 0 = not turned (every roof drawn so far).
   */
  rotation?: number | null;
  /** The point it turns about, set with the first turn and moved with the section; null = the rectangle's middle. */
  pivot?: Vec2 | null;
  /** This section's covering and colour (#635; null = the roof's): see RoofSettings.material. */
  material?: string | null;
  color?: string | null;
}

export interface RoofSettings {
  type: RoofType;
  /** Slope of a gable roof in degrees. */
  pitch: number;
  /** How far the roof reaches beyond the outer walls (metres). */
  overhang: number;
  /** Gable roof: ridge along the long side (default) or across, along the short side (terraced houses). */
  ridge?: "long" | "short" | null;
  /** The roof's covering (#635: "tile", "slate", "metal", "green"; null = plain) and its own colour ("#rrggbb", null = the material's). */
  material?: string | null;
  color?: string | null;
  /** Roof sections of a "custom" roof. */
  sections?: RoofSection[];
  /** Solar fields on the roof faces. */
  solar?: SolarField[];
  /** Strings that fields belong to. */
  strings?: SolarString[];
  /** Roof windows on the roof faces. */
  windows?: RoofWindow[];
  /** Energy: the hologram's place and size. */
  hologram?: HologramSettings | null;
  /** Energy: cables laid by hand (the others find their own way). */
  cables?: CableRoute[];
}

/**
 * A field of solar modules on a roof face (see solar.ts): rows × columns from its lower left corner (u along
 * the eave, v up the slope, in metres). On a flat roof the modules stand on frames, tilted by `tilt`.
 */
export interface SolarField {
  id: string;
  /** Roof face: "main:a" / "main:b" / "main:top" (single roof) or "<section id>:a" / ":b" / ":top"; hip ends ":c" / ":d". */
  face: string;
  u: number;
  v: number;
  rows: number;
  cols: number;
  /** Portrait (default) or landscape modules. */
  portrait: boolean;
  /** Flat roofs: tilt of the frames in degrees (null = 15°). */
  tilt?: number | null;
  /** Flat roofs: the modules lean the other way. */
  flip?: boolean;
  /** PV power sensor of this field, e.g. its string (null = the plant's sensor from the energy settings). */
  entity?: string | null;
  /** Name, e.g. "String 1 south". */
  name?: string | null;
  /** Modules per row when the rows differ (e.g. [4, 4, 3]); null = `cols` in every row. */
  layout?: number[] | null;
  /** Shorter rows sit left, centred or right. */
  align?: "left" | "center" | "right" | null;
  /** Modules left out, as "row:column" (row 0 at the eave). */
  skip?: string[] | null;
  /** Look: full black (default) or classic blue. */
  look?: "black" | "blue" | null;
  /** Module size in portrait, width × height in metres (null = 1.13 × 1.72). */
  module_w?: number | null;
  module_h?: number | null;
  /** Peak power of one module (Wp); null = 400. */
  wp?: number | null;
  /** The string the field belongs to (see RoofSettings.strings); fields on several roofs can share one. */
  string?: string | null;
  /** Free-standing fields (face "ground"): rotation of the rows in the plan, degrees. */
  rotation?: number | null;
  /** Free-standing fields: height of the surface they stand on above the ground floor (a garage roof); null = the ground. */
  base?: number | null;
  /** Fixed: cannot be moved by accident. */
  locked?: boolean;
}

/**
 * A roof window on a roof face (u along the eave, v up the slope, in metres, at its lower left corner). Like a
 * window it follows a contact (open or tilted: the sash swings out at the top) and a blind (cover).
 */
/** Energy: where the hologram hangs – on a solar field, moved along the field and up the slope, scaled. */
export interface HologramSettings {
  /** Where it hangs: on a solar field (default), or free at a point in the plan. */
  place?: "field" | "free";
  /** The field it hangs on (null: the biggest one). */
  field: string | null;
  /** Free placement: the point in the plan (m) and the height of the card's middle above the ground floor (m). */
  x?: number;
  z?: number;
  height?: number;
  /** Size factor (1 = normal). */
  size: number;
  /** Offset from the field's middle along the eave (m, + = right) and up the slope (m). */
  right: number;
  up: number;
  /** No longer used (#758: a card is readable from every side); older plans still hold it. */
  mirror?: boolean;
  /** Device cards hide while their device draws less than this many watts (0 / unset: always shown, #244). */
  device_min_w?: number;
  /** Device cards also in the house view (default); false: only on their floor and in their room (#226). */
  device_house?: boolean;
  /** Device cards of an opened room show in the room view (off by default: the room view had no cards before, #235). */
  device_room?: boolean;
  /** The house balance and the plant cards also in a floor view, on the floor of their field (off by default, #193). */
  plant_floor?: boolean;
  /** When the main solar card (the house balance) shows (#537; null = always). "This item" is the plant's main sensor. */
  card_rule?: ShowRule | null;
}

export const DEFAULT_HOLOGRAM: HologramSettings = { field: null, size: 1, right: 0, up: 0 };

/**
 * Energy: a cable laid by hand. Its id names the cable ("solar:<field>", "inv:<inverter>", "bat:<battery>",
 * "feed:<board>", "grid"); the points are its way in the plan, run at `height` above the given floor.
 */
export interface CableRoute {
  id: string;
  floor_id: string;
  points: Vec2[];
  height: number;
  /** A point's own height above that floor (null: the cable's), as far up or down as another floor or a lower roof – #871. */
  heights?: (number | null)[];
  /** Fixed: its points cannot be moved by accident. */
  locked?: boolean;
}

export interface RoofWindow {
  id: string;
  face: string;
  u: number;
  v: number;
  /** Size in metres (null = 0.78 × 1.18, a common size). */
  w?: number | null;
  h?: number | null;
  cover?: EntityRef;
  contact?: EntityRef;
  tilt?: EntityRef;
  /** A window motor (a cover whose position opens the sash that far). */
  window?: EntityRef;
  name?: string | null;
  /** Fixed: cannot be moved by accident. */
  locked?: boolean;
  /** Its blind asks before it is moved, like a wall window's (#648). */
  confirm?: boolean;
  /**
   * Stays over its room when the roof fades out (zooming in on a floor or a room), open or shut, the blind down or
   * up (#482). Off (the default): the window shows in the roof only and fades out with it.
   */
  float?: boolean;
}

/** A string of solar modules: one or more fields wired together to one inverter. */
export interface SolarString {
  id: string;
  name: string;
  /** PV power sensor of the string. */
  entity?: string | null;
  /** The inverter it feeds (an "inverter" furniture item). */
  inverter?: string | null;
}

export const BUTTON_ACTIONS = ["navigate", "more_info", "service", "fire_dom_event"] as const;
export type ButtonAction = (typeof BUTTON_ACTIONS)[number];

/**
 * An own button in the central menu (D143): opens a dashboard path, the more-info dialog of an entity,
 * calls a service, or fires a DOM event (a browser_mod popup with your own card).
 */
export interface CustomButton {
  id: string;
  label: string;
  /** Material Design icon name without "mdi:". */
  icon?: string | null;
  action: ButtonAction;
  /** navigate: the path ("/lovelace/blinds"); more_info: the entity; service: "domain.service". */
  target?: string | null;
  /** service: its data; fire_dom_event: the event's detail (e.g. { browser_mod: { service, data } }). */
  data?: Record<string, unknown> | null;
  /** A second tap starts it ("Ask first", #813). */
  confirm?: boolean;
}

/** What a tap on a tile of the first screen can do in place of what its device does by itself (#860). */
export const TILE_TAPS = ["more_info", "toggle", "navigate", "service", "none"] as const;
export const TILE_SHOWS = ["text", "value", "both"] as const;

/**
 * A tile of the first screen with choices of its own (#860). What is missing goes by itself. A tile without any is only a
 * text in the list: its `ref`.
 */
export interface TileSpec {
  /** "lights", "door", "climate", "night", "covers", "room:<id>", "button:<id>", "chip:<id>", "view:<id>" (a part of the view) or an entity; none: a tile that only does something. */
  ref?: string;
  name?: string;
  /** Material Design icon name without "mdi:". */
  icon?: string;
  show?: (typeof TILE_SHOWS)[number];
  /** Another entity whose value the tile shows. */
  value?: string;
  /** This attribute in place of the state (of `value`, else of the tile's own entity). */
  attribute?: string;
  tap?: {
    action: (typeof TILE_TAPS)[number];
    /** navigate: the path; service: "domain.service". */
    target?: string;
    /** service: the data sent with it. */
    data?: Record<string, unknown>;
    /** A part of Home 3D's own view that the tap switches or opens (view-parts.ts), beside the action "none": a Home 3D that does not know it does nothing. */
    view?: string;
  };
  /** A second tap starts it ("Ask first"). */
  confirm?: true;
  /** false: no on and off button. */
  button?: false;
  /** The tile takes the whole row. */
  wide?: true;
}

/**
 * Something to play on a speaker from its quick menu (Klang & Kino): media_player.play_media with this
 * content type and id – a radio stream URL, a Music Assistant or Sonos URI, or for an Echo (Alexa Media
 * Player) the type SPOTIFY / AMAZON_MUSIC / TUNEIN with what you would say ("Classic FM").
 */
export interface MediaPreset {
  id: string;
  label: string;
  type: string;
  content: string;
}

/** Fun pack "pets": an animal living in the 3D house. */
export interface Pet {
  id: string;
  kind: "cat" | "dog" | "rabbit";
  name: string;
  /** Fur colour preset (see PET_FURS). */
  fur: string;
  /** Eye colour (see PET_EYES; none: dark). */
  eyes?: PetEyes | null;
  /** A dog's breed (see DOG_BREEDS; null: labrador). */
  breed?: string | null;
  /** The floor it lives on (null: the ground floor). */
  floor_id?: string | null;
  /** Static (#17): it stays at its spot (x, z on its floor) in its pose instead of roaming the house. */
  static?: boolean;
  /** A static pet's pose (null: sitting). */
  pose?: PetPose | null;
  x?: number | null;
  z?: number | null;
  /** Which way a static pet faces, degrees like furniture (null: the front of what it lies on, else 0). */
  rotation?: number | null;
  /**
   * Roaming pets (#337): the daily routine, its spots in order (the first one wins when two windows overlap; the
   * first is also where it stays with roaming off). Null: the pet has none and its old spot (x, z, pose, rotation
   * above, from before #337) counts as its first.
   */
  spots?: PetSpot[] | null;
  /** Things in Home Assistant that send the pet to a place for some minutes (the latest wins), as many as wanted. */
  triggers?: PetTrigger[] | null;
}

/** A place a pet is sent to: on a floor (null: the pet's own), its pose and which way it faces (degrees, null: auto). */
export interface PetPlace {
  floor_id?: string | null;
  x?: number | null;
  z?: number | null;
  pose?: PetPose | null;
  rotation?: number | null;
}

/** A spot of a pet's daily routine (#337): its place, the time window ("HH:MM", none: all day) and days (0 = Monday, none: every day). */
export interface PetSpot extends PetPlace {
  id: string;
  from?: string | null;
  to?: string | null;
  days?: number[] | null;
}

/** A pet's trigger (#337): an entity changing (to a state), an event (of an entity) or a time of day, then the place for `minutes`. */
export interface PetTrigger extends PetPlace {
  id: string;
  kind?: "state" | "event" | "time";
  entity?: string | null;
  to?: string | null;
  event?: string | null;
  at?: string | null;
  minutes?: number;
}

/** Sleeping is "curl", loafing "lie" (#337 adds standing and grooming). */
export const PET_POSES = ["sit", "lie", "curl", "stand", "groom"] as const;
/** Event types a pet trigger may not use (#359): `*` and the core events fired all the time. Keep in step with
 * PET_EVENT_REFUSED in custom_components/home_3d/const.py. */
export const PET_EVENT_REFUSED: readonly string[] = [
  "*", "state_changed", "state_reported", "call_service", "service_registered", "service_removed", "component_loaded",
  "themes_updated", "entity_registry_updated", "device_registry_updated", "area_registry_updated", "core_config_updated",
  "homeassistant_start", "homeassistant_started", "homeassistant_stop", "homeassistant_final_write", "homeassistant_close",
  "logbook_entry", "panels_updated", "lovelace_updated", "user_added", "user_removed", "automation_reloaded",
  "scene_reloaded", "event_template_reloaded",
];
export type PetPose = (typeof PET_POSES)[number];

export const PET_FURS = ["orange", "tabby", "black", "white", "grey", "brown", "calico", "golden", "cream", "dilute_calico", "blue_grey", "red_merle", "blue_merle", "black_tri", "red_tri"] as const;
/** The furs each kind comes in (the first is the default). */
export const PET_FURS_OF: Record<Pet["kind"], readonly string[]> = {
  cat: ["orange", "tabby", "black", "white", "grey", "calico", "cream", "dilute_calico", "blue_grey"],
  dog: ["golden", "cream", "brown", "black", "white", "grey", "red_merle", "blue_merle", "black_tri", "red_tri"],
  rabbit: ["white", "grey", "brown", "black", "cream"],
};
/** Eye colours (#42), the first is the default. */
export const PET_EYES = ["dark", "copper", "green", "yellow", "blue"] as const;
export type PetEyes = (typeof PET_EYES)[number];
/** Dog breeds, small to large. */
export const DOG_BREEDS = ["dachshund", "pug", "terrier", "labrador", "aussie", "shepherd"] as const;

/**
 * A robot vacuum's map on a floor (#350): the map camera's picture laid on the floor, with the robot and its dock.
 * `points`: up to three pairs of the same point on the robot's map (`v`, its own coordinates) and on the plan (`p`,
 * metres), picked once in the editor; none: the picture lies upright at its true size in the floor's middle.
 */
export interface VacuumMap {
  id: string;
  /** The map camera (dreame_vacuum's camera.<name>_map, or the Xiaomi Cloud Map Extractor's camera). */
  camera: string;
  floor_id: string;
  /** The robot vacuum entity it belongs to (null: none chosen). */
  vacuum?: string | null;
  points?: { v: [number, number]; p: [number, number] }[] | null;
  /** How opaque the picture is, 0.1–1 (null: 0.6). */
  opacity?: number | null;
  /** Shown in the 3D view (null: yes). */
  show?: boolean | null;
}

/** Live room effects (#10); a missing value takes its default (EFFECT_DEFAULTS in room-effects.ts). */
export interface EffectSettings {
  /** Seconds a room stays lit after motion starts (0 = motion lights nothing). */
  motion_seconds?: number | null;
  /** Seconds a camera stays red after its motion has passed (0 = red only while the sensor is on). */
  camera_seconds?: number | null;
  /** Radiator: the temperature (°C) it is fully blue at and fully red at. */
  radiator_cold?: number | null;
  radiator_hot?: number | null;
  /** Hot-water cylinder: the tank temperature (°C) it is fully blue at and fully red at. */
  tank_cold?: number | null;
  tank_hot?: number | null;
}

export interface BuildingSettings {
  /** The outside of the house in the Homely styles and Realistic ("#rrggbb", null = like the walls, #437). */
  facade_color?: string | null;
  /** The frames of all windows and doors ("#rrggbb", null = the style's own, #923); an opening's own `frame_color` wins. */
  frame_color?: string | null;
  /** The leaves of all doors inside the house ("#rrggbb", null = the style's own, #923); a door's own `leaf_color` wins. */
  door_color?: string | null;
  /**
   * The house's style plan (#440, from NeonPlan 3D 3.1, MIT): the styles a screen set to "house" shows by day, in the
   * evening and at night, switched by the sun or by the clock (`style_*_at`, "HH:MM"). A helper entity (an input_select
   * or input_text) whose state names a style wins while it does. Empty: Neon.
   */
  style_day?: string | null;
  style_evening?: string | null;
  style_night?: string | null;
  style_switch?: "sun" | "time" | null;
  style_morning_at?: string | null;
  style_evening_at?: string | null;
  style_night_at?: string | null;
  style_entity?: string | null;
  /**
   * The styles of a screen that follows Home Assistant's theme and has no style of its own (#869): `light` under a light
   * theme, `dark` under a dark one, each a style id. Empty: Day and Neon. The Sample Home names Cozy and Evening.
   */
  theme_styles?: { light?: string | null; dark?: string | null } | null;
  /** Own styles (#441, ported from NeonPlan 3D 3.1, MIT): up to 40, ids `my_*`; every style list and a spoken name resolve them (looks.ts cleans what is read). */
  styles_custom?: CustomStyle[] | null;
  /** The background behind the 3D house (null: the look's own sky): a colour, a gradient or a picture. */
  backdrop?: { kind?: "color" | "gradient" | "image" | null; color?: string | null; color2?: string | null; image?: string | null; dim?: number | null } | null;
  /**
   * Kamera-Cockpit: the live director – which events make a screen (that has it switched on) show them by itself.
   * Every event is off unless switched on.
   */
  director?: {
    /** The doorbell rings: fly to the door and look through its camera. */
    doorbell?: boolean;
    /** The doorbell entity (null: found by itself) and the camera at the door (null: the doorbell's own). */
    doorbell_entity?: string | null;
    doorbell_camera?: string | null;
    /** A placed camera sees someone ("person") or anything moving ("all"). */
    motion?: "off" | "person" | "all";
    /** A washer, dryer or dishwasher has finished. */
    appliances?: boolean;
    /** A new warning (smoke, water, alarm, window in the rain …). */
    alerts?: boolean;
    /** Seconds before the view goes back (the doorbell twice as long; default 30). */
    hold?: number | null;
    /** Looking through a camera shows its live stream instead of a still every few seconds (D589; off: old tablets). */
    live?: boolean;
    /** Own triggers (D615): an entity that goes on or open (a second doorbell, the garage door) and the camera to show. */
    triggers?: { entity: string; camera: string | null }[] | null;
  } | null;
  /** Robot vacuum maps on the floors (#350). */
  vacuum_maps?: VacuumMap[] | null;
  /** Fun pack "pets": the animals and whether they are shown. */
  pets?: { on: boolean; list: Pet[]; /** Roaming (#337); off: every pet stays on its first spot. */ roam?: boolean } | null;
  /** Stations and playlists for the speakers' quick menu (Klang & Kino). */
  media_presets?: MediaPreset[];
  /** Favourites of the house: scenes, scripts, automations, buttons and switches in the central menu of the 3D view (#145). */
  favorites?: string[];
  /** The first screen's tiles in their order (#813, #860, tile-list.ts); missing: Home 3D chooses them. */
  home_tiles?: (string | TileSpec)[] | null;
  /** Own buttons in the central menu (D143). */
  buttons?: CustomButton[];
  wall_exterior: number;
  wall_interior: number;
  grid: number;
  /** Lengths in the editor: metres or feet and inches (null = Home Assistant's unit system, #117). Storage stays metric. */
  units?: "metric" | "imperial" | null;
  /** Direction of north in the plan, degrees clockwise from "up" (for the sun). */
  north: number;
  roof: RoofSettings;
  /** The weather entity shown outside the house (null = the first one). */
  weather_entity?: string | null;
  /** Which weather effects the 3D view shows (null = all but fog). */
  weather_effects?: WeatherEffect[] | null;
  /** Warning for a window open while it rains (default on). */
  rain_warning?: boolean;
  /** Rain from a weather station of your own (a rain sensor or a rain rate) instead of the weather entity (D407). */
  rain_entity?: string | null;
  /** Warnings name the device after the room (default on); off = only "Room · Smoke" when the warning has a room (#374). */
  alert_names?: boolean;
  /**
   * Warn when a window or door contact has been unavailable for 10 minutes (an empty battery, out of radio reach):
   * the window would look shut although nobody knows. Off by default.
   */
  alert_unavailable?: boolean;
  /**
   * Warnings dismissed "for now" from the banner (#138): hidden while the same activation stands (it began at or before `at`);
   * one that fired again shows. `at`: when it was dismissed (ms, never before the warning began).
   */
  alert_snoozed?: { kind: string; entity: string; at: number }[];
  /** Smoke, CO, gas and leak sensors chosen by hand (#817): Home Assistant does not say what they are (no device class). */
  alert_sensors?: AlertSensor[];
  /** Warnings ignored "for good" (#138): this entity never raises this kind of warning; never a safety kind (smoke, CO, gas, water, alarm). */
  alert_ignored?: { kind: string; entity: string }[];
  /** Live room effects (#10): how long motion lights a room, the temperatures radiators and cylinders shade between. */
  effects?: EffectSettings | null;
  /** An entity that reports a power outage (a grid or UPS sensor); null = no outage warning (#214). */
  outage_entity?: string | null;
  /** Sunlight falls through the windows as patches on the floor (default on, #266). */
  sun_patches?: boolean;
  /** The sun's arc over the house and the house's shadow on the ground (default on). */
  sun_shadow?: boolean;
  /** The real sky behind the house: sunset colours, stars, the moon in its phase, clouds with the weather (default on, #476). */
  sky?: boolean;
  /** "Fly in from space": the view opens with a globe that dives in onto the house (default off, #477). */
  flyin?: boolean;
  /** Old home setting, no longer read: the light out of the windows is a setting of each device, off by default (#274). */
  window_glow?: boolean;
  /** The ground around the house: its height and the earth around cellars. */
  terrain?: Terrain | null;
  /**
   * Household: from which hour the day before a bin glows (null = 14) and until which hour on the day (null = 12);
   * only the bins of the next pickup wear a tag (`bin_next_only`), tags only from `bin_days` days before (null = always).
   */
  household?: { bin_from?: number | null; bin_until?: number | null; notes?: EntityRef; bin_next_only?: boolean | null; bin_days?: number | null; /** Calendars (calendar.*) whose entries of today stand in "Today in the household". */ calendars?: string[] | null; /** When the card "Today in the household" shows (#537; null = always); it has no sensor of its own for "this item". */ card_rule?: ShowRule | null } | null;
  /** The floor the editor opens with (null: the first of the list) (D418). */
  editor_floor?: string | null;
  /** The floor the Home 3D page and its wall tablets open with (null or missing: the whole house, #666). A card has its own `floor`. */
  open_floor?: string | null;
  /** Located people in 3D: a neon figure (null = default), a pin, or not shown. */
  person_look?: "figure" | "pin" | "off" | null;
  /**
   * People as dots at their real position (#637): per person, opted in by an admin (off unless `on`), the sources that
   * give a point (mmWave targets, an entity with x/y, distances to placed receivers) and how a tracker's own frame
   * lies on the plan. Nothing of it is stored but this set-up; the points live in memory only.
   */
  person_dots?: PersonDotsSettings | null;
  /**
   * Irrigation zones (#636): lawns and beds (or own outlines) linked to the valve or switch that waters them, with an
   * optional moisture sensor and "next run" sensor. Null or left out: none (nothing of it loads).
   */
  irrigation?: IrrigationSettings | null;
  /** Fun pack "Halloween": the ghost that floats through the house now and then (on unless switched off). */
  halloween?: { ghost?: boolean } | null;
  /** Seasonal themes (#239): a holiday switched off is false here (missing = on); see seasons.ts for the ids. */
  seasons?: Record<string, boolean> | null;
  /** Dates a holiday is on, when the house changed them (#287): "MM-DD" from and to, repeating every year; missing = the usual dates. */
  season_dates?: Record<string, { from: string; to?: string }> | null;
  /** Date rules of a holiday (#339): fixed day, days from Easter, n-th weekday of a month, one-off window; wins over season_dates for that holiday (see seasons.ts SeasonRule). */
  season_rules?: Record<string, SeasonRule[]> | null;
  /** How long the holiday effect plays when the view opens (#385): "none", "brief" (missing = this), "long", "always". */
  season_effect?: "none" | "brief" | "long" | "always" | null;
  /**
   * Festive roof (#594, ported from NeonPlan 3D): fairy lights along the eaves (1 December to 6 January, or while
   * `roof_entity` is on), colourful with `roof_color`, up the gables and the ridge too with `roof_outline`; snow on the
   * roof and the lawns while it snows (`snow`, on unless false) and on the roof from Christmas Eve to Boxing Day
   * (`christmas_snow`, on unless false). See winter.ts.
   */
  winter?: { roof_lights?: boolean; roof_entity?: string | null; roof_color?: boolean; roof_outline?: boolean; snow?: boolean; christmas_snow?: boolean } | null;
  /**
   * The alarm map (#626): the alarm panel it shows (missing = found), and alarm zones: rooms, the arm modes that arm
   * them (home, away, night, vacation, custom_bypass), "contacts" for doors and windows only, and a panel of their own
   * (an Alarmo area). Every key optional. See alarm.ts.
   */
  alarm?: {
    panel?: string | null;
    zones?: { id: string; name: string; rooms: string[]; modes: ("home" | "away" | "night" | "vacation" | "custom_bypass")[]; sensors?: "all" | "contacts" | null; panel?: string | null }[] | null;
  } | null;
  /** Easter eggs (#139): one house-wide switch for every surprise (the Halloween ghost and later ones), on unless false. */
  easter_eggs?: boolean;
  /** Plan lock: rooms, walls, doors, windows and outdoor areas cannot be moved by accident. */
  lock_plan?: boolean;
  /** Size of the room names in 3D, 0.5 to 2 (null = 1, as before) (#458). */
  label_scale?: number | null;
  /** False for a sample or template home (#61): the editor never offers to add rooms from this install's areas. */
  area_import?: boolean;
  /**
   * A sample or demo home (#100): linked entities this Home Assistant does not have (or reports unavailable) show a
   * fixed demo state (some lights on, heating on, solar producing, power flowing). Real entities always win.
   */
  demo?: boolean;
  /** Entities left out of the editor's "Unplaced entities" list on purpose (#83); unhidden from its Hidden view. */
  unplaced_hidden?: string[];
  /** Home Assistant user ids whose panel opens in locked tablet mode (#92, wall displays). */
  tablet_users?: string[];
  /** Seconds without a touch before a tablet goes back to the whole house (unset: 120, 0: never; "?idle=" wins). */
  tablet_idle?: number | null;
  /** The camera the house view opens with (3D view, card, kiosk); null = fitted from the front left. */
  start_view?: StartView | null;
  /** Named views kept with the home (#620): camera, floor, room, style and layers (saved-views.ts). */
  views?: SavedView[];
  /** The saved view (its id) the panel and the cards open with (null: the start view above, #620). */
  start_saved_view?: string | null;
  /** What a module keeps for the whole house (its settings), by the module's id. */
  mods?: ModuleData | null;
  /** The neighbourhood from OpenStreetMap around the house (surroundings.ts, #462), fetched once and kept in the plan. */
  surroundings?: Surroundings | null;
  /**
   * The whole map moved up (+) or down (-) from the ground floor's ground (m, -30 to 30), for a street that lies higher
   * or lower; absent = 0 (#482). Beside the map, not in it: the map's object takes no new keys without a plan version.
   */
  surroundings_y?: number;
  /** The home is a flat (public #7, flat-home.ts): the floor it is on (0 = ground floor) and how many the building has. */
  home_flat?: { floor: number; floors: number } | null;
}

/** A building of the neighbourhood: its footprint in map metres (east, north from the origin) and its height (m). */
export interface SurroundBuilding {
  p: Vec2[];
  h: number;
}

/** A street, path, railway or stream as a centre line in map metres, with its width (m). */
export interface SurroundWay {
  p: Vec2[];
  w: number;
  k: "road" | "path" | "rail" | "water";
}

/** A flat area of the neighbourhood: water, a green (park, meadow) or a wood. */
export interface SurroundArea {
  p: Vec2[];
  k: "water" | "green" | "wood";
}

/**
 * The neighbourhood around the house from OpenStreetMap (© OpenStreetMap contributors, ODbL, #462): fetched once at
 * Home Assistant's location when an admin taps Load and kept in the plan. Coordinates are map metres from the origin
 * (east, north); the plan turns them by its `north` and puts the origin at the plan point (x, z). Plan format 5.
 */
export interface Surroundings {
  /** Shown (the data stays when it is switched off). */
  on: boolean;
  /** Where it was fetched (degrees), when (unix seconds) and the radius in metres. */
  lat: number;
  lon: number;
  at: number;
  radius: number;
  /** The plan point the origin (the home's location) lies on. */
  x: number;
  z: number;
  /** The map building that is the house itself (not drawn: the plan stands there); null = none. */
  own?: number | null;
  /** Map buildings hidden by hand, and ones shown although they stand where the plan has the house (indices). */
  hide?: number[];
  show?: number[];
  /** The neighbours' houses only as their outline on the ground instead of blocks. */
  flat?: boolean;
  /** The neighbours' houses with a simple gable roof instead of a flat top (large buildings stay blocks, #491). */
  roofs?: boolean;
  buildings: SurroundBuilding[];
  ways: SurroundWay[];
  areas: SurroundArea[];
  /** Single trees (map metres). */
  trees: Vec2[];
}

/** A camera position around the house: azimuth and polar angle (radians) and the distance (m). */
export interface StartView {
  theta: number;
  phi: number;
  radius: number;
  /** The point the camera looks at (m; null: the middle). For a floor or a room y counts from that floor. */
  target?: { x: number; y: number; z: number } | null;
}

/**
 * Whether an item is fixed: rooms, walls, doors, windows and outdoor areas follow the plan lock alone,
 * furniture and devices their own lock.
 */
export function isFixed(item: object | null | undefined, structural: boolean, settings: Pick<BuildingSettings, "lock_plan">): boolean {
  if (!item) return false;
  return structural ? !!settings.lock_plan : !!(item as { locked?: boolean | null }).locked;
}

export const WEATHER_EFFECTS = ["rain", "snow", "fog", "clouds", "lightning", "sky"] as const;
export type WeatherEffect = (typeof WEATHER_EFFECTS)[number];
/** The effects shown when the plan does not say: everything but fog (fog greys the whole scene). */
export const DEFAULT_WEATHER_EFFECTS: WeatherEffect[] = ["rain", "snow", "clouds", "lightning", "sky"];

export const OUTDOOR_TYPES = ["lawn", "terrace", "path", "driveway", "pool", "bed", "wild", "hedge", "fence", "pergola", "balcony"] as const;
export type OutdoorType = (typeof OUTDOOR_TYPES)[number];

/** Top of each kind of outdoor area above ground level (pool: its water, below). */
export const OUTDOOR_TOP: Record<OutdoorType, number> = {
  lawn: 0.012,
  terrace: 0.12,
  path: 0.02,
  driveway: 0.02,
  pool: -0.25,
  bed: 0.15,
  wild: 0.03,
  hedge: 1.2,
  fence: 1.0,
  pergola: 2.2,
  // a balcony's floor lies at the floor's level, a thin slab in front of the house
  balcony: 0.02,
};

/** Types that stand on the ground as structures (no surface to stand on, no light pool). */
export function outdoorStanding(type: OutdoorType): boolean {
  return type === "hedge" || type === "fence" || type === "pergola";
}

/**
 * Outdoor areas that act as rooms (#100): every flat area with a Home Assistant area (a garden, terrace, balcony, pool),
 * as a room that is not stored among the rooms – it has no walls, but a chip, a tap target, a room panel with its
 * area's devices and a name in 3D.
 */
export function outdoorZones(floor: Floor): Room[] {
  return (floor.outdoor ?? [])
    .filter((a) => a.area_id && a.points.length >= 3 && !outdoorStanding(a.type))
    .map((a) => ({ id: a.id, name: (a.name ?? "").trim(), area_id: a.area_id ?? null, points: a.points, floor_material: "wood", outdoor: true, panel: a.panel, hidden: a.hidden, no_state: a.no_state, panel_layout: a.panel_layout }));
}

/** The rooms of a floor and its outdoor areas that act as rooms. */
export function zonesOf(floor: Floor): Room[] {
  return [...floor.rooms, ...outdoorZones(floor)];
}

/**
 * The parts of a place, `room` among them: a garden drawn as a lawn, a path and a terrace of one name and one area is one
 * place, with one label, one camera and one light (#806). A room, or an area without a name, is on its own.
 */
export function partsOf(floor: Floor, room: Room): Room[] {
  const name = room.name?.trim().toLowerCase();
  if (!room.outdoor || !name) return [room];
  return outdoorZones(floor).filter((r) => r.id === room.id || (r.name?.trim().toLowerCase() === name && (r.area_id ?? null) === (room.area_id ?? null)));
}

/** The part of a place that speaks for it (its label): the largest. */
export const mainPart = (floor: Floor, room: Room): Room => partsOf(floor, room).reduce((a, b) => (polygonArea(b.points) > polygonArea(a.points) + 1e-6 ? b : a));

/**
 * Whether a point of the floor belongs to a room or area: inside its outline, and not inside a smaller one lying in
 * it. A garden drawn around the house took every device of the house for its own, so its panel listed them and its
 * "everything off" switched them (#555); a room inside another keeps its devices to itself. A room also wins over an
 * area however large it is. Ported from NeonPlan 3D 4.0.3 (MIT, Mastershort).
 */
export function inZone(floor: Floor | null, room: Room): (x: number, z: number) => boolean {
  const size = polygonArea(room.points);
  const inner = (floor ? zonesOf(floor) : []).filter(
    (r) => r.id !== room.id && r.points.length >= 3 && ((room.outdoor && !r.outdoor) || polygonArea(r.points) < size - 0.01),
  );
  return (x, z) => room.points.length >= 3 && pointInPolygon([x, z], room.points) && !inner.some((r) => pointInPolygon([x, z], r.points));
}

/** The directions an area can fall towards: +x (right in the plan), −x, +z (down in the plan), −z. */
export const SLOPE_DIRS = ["x", "-x", "z", "-z"] as const;
export type SlopeDir = (typeof SLOPE_DIRS)[number];

/**
 * How far the surface of an area has dropped at a point (m, ≥ 0): zero on the high edge, the full
 * slope on the low edge, along the slope direction across the extent of the polygon.
 */
export function outdoorDrop(a: OutdoorArea, x: number, z: number): number {
  const slope = a.slope ?? 0;
  if (!slope || a.type === "pool") return 0;
  const dir = a.slope_dir ?? "x";
  const proj = (px: number, pz: number) => (dir === "x" ? px : dir === "-x" ? -px : dir === "z" ? pz : -pz);
  let lo = Infinity;
  let hi = -Infinity;
  for (const [px, pz] of a.points) {
    const v = proj(px, pz);
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  if (hi - lo < 1e-6) return 0;
  const t = Math.min(1, Math.max(0, (proj(x, z) - lo) / (hi - lo)));
  return slope * t;
}

/** Height of the surface of an area at a point, in floor coordinates (offset and slope included). */
export function outdoorTopAt(floor: Floor, a: OutdoorArea, x: number, z: number): number {
  return areaGround(floor, a) + OUTDOOR_TOP[a.type] - groundDrop(floor, a, x, z);
}

/**
 * The ground around the house: its height (m, the ground floor at 0). Floors that reach below it stand in the
 * earth: a cellar, the lower part of a semi-basement.
 */
export interface Terrain {
  /** Null = 0.2 m under the ground floor (as before). */
  level?: number | null;
  /** The earth around floors below the ground (default on). */
  earth?: boolean;
}

/** Default ground: the lawn 0.2 m under the ground floor. */
export const DEFAULT_GROUND = -0.2;

let terrainNow: { set: boolean; level: number } = { set: false, level: DEFAULT_GROUND };

/** The plan's ground for the height functions below (set with the building, like the packs). */
export function setTerrain(b: Pick<Building, "settings"> | null): void {
  const t = b?.settings.terrain ?? null;
  terrainNow = { set: t?.level != null, level: t?.level ?? DEFAULT_GROUND };
}

/** Height of the ground (m, the ground floor at 0). */
export function terrainAt(_x?: number, _z?: number): number {
  return terrainNow.level;
}

/** Ground level in floor coordinates: below the ground floor slab (0.2 m), the floor itself further up. */
export function groundLevel(floor: Floor): number {
  if (floor.elevation > 0.3) return 0;
  return terrainNow.set ? terrainNow.level - floor.elevation : DEFAULT_GROUND;
}

/** The level an outdoor area starts from, in floor coordinates: the ground and its own offset. */
export function areaGround(floor: Floor, a: OutdoorArea): number {
  return groundLevel(floor) + (a.offset ?? 0);
}

/** How far an outdoor area's surface lies below its level at a point: its own slope (pools stay level). */
export function groundDrop(_floor: Floor, a: OutdoorArea, x: number, z: number): number {
  return a.type === "pool" ? 0 : outdoorDrop(a, x, z);
}

/** Height outdoor lamps stand on at a point: ground level, or the top of a terrace or bed there. */
export function outdoorGround(floor: Floor, x: number, z: number): number {
  const inside = (floor.outdoor ?? []).filter((o) => !outdoorStanding(o.type) && o.type !== "pool" && pointInPolygon([x, z], o.points));
  // an area cut out of the one beneath it wins over that one
  const a = [...inside].reverse().find((o) => o.cut) ?? inside[0];
  return a ? outdoorTopAt(floor, a, x, z) : groundLevel(floor);
}

/** Cars: which entities tell the car's state; null = automatic (an entity of the car's Home Assistant device). */
export interface CarLinks {
  /** Any entity of the car's device: the others are found beside it. */
  device?: EntityRef;
  soc?: EntityRef;
  range?: EntityRef;
  /** Charging power (W/kW), a charging binary sensor, or the charge switch. */
  charging?: EntityRef;
  plugged?: EntityRef;
  lock?: EntityRef;
  climate?: EntityRef;
  tracker?: EntityRef;
}

/** Area outside the house (lawn, terrace, pool, hedge …), drawn like a room. */
export interface OutdoorArea {
  id: string;
  type: OutdoorType;
  points: Vec2[];
  /** Hedges and fences: their height in m (null = 1.2 m / 1.0 m). */
  height?: number | null;
  /** False hides the neon outline (a plot of several lawns without lines crossing it). */
  outline?: boolean;
  /** Height offset in m: a driveway piece in front of a lower garage sits below the ground (negative), a raised terrace above. */
  offset?: number | null;
  /** Fall in m across the area along slope_dir (a driveway down to the garage, a sloping lawn); the high edge sits at the offset. */
  slope?: number | null;
  slope_dir?: SlopeDir;
  /** Fences and pergolas: the closing edge (last point back to the first) is left out, so a fence can lean against the house. */
  open?: boolean;
  /** Pergola: diagonal X-bracing on every side. */
  bracing?: boolean;
  /** This area is cut out of every area beneath it that contains it (a wild patch or pond inside a lawn). */
  cut?: boolean;
  /** Pool: round or oval (chosen before drawing); its outline is made from its box and resized as a whole. */
  pool_shape?: "round" | "oval" | null;
  /** Pool: an above-ground pool (a tub standing on the ground, `height` tall) instead of one let into the ground. */
  above?: boolean;
  /** Pool: depth of the basin from the rim down to its floor (m); null = 1.5 m, an above-ground pool its wall height. */
  depth?: number | null;
  /** Pool in the ground: how far the rim stands above the lawn (m); null = 6 cm. */
  rim?: number | null;
  /** Pool module: the pool's entities (water temperature, heat pump, filter pump, light, pH, chlorine, cover). */
  pool?: PoolLinks | null;
  /** What a module keeps for this area, by the module's id. */
  mods?: ModuleData | null;
  /** Outdoor areas like rooms (#100): a name and a Home Assistant area – a tap opens it with its devices like a room. */
  name?: string | null;
  area_id?: string | null;
  /** Like a room's: entities shown in its panel although not placed, kept out of it, or shown without state (#597). */
  panel?: string[];
  hidden?: string[];
  no_state?: string[];
  panel_layout?: PanelLayout | null;
}

/** Pool module: the entities of a pool; a role left empty is searched by name ("pool"), "none" switches it off. */
export interface PoolLinks {
  /** Water temperature (a sensor; a climate or water_heater entity reports it too). */
  temperature?: EntityRef;
  /** Heat pump or heater: a climate or water_heater entity (target temperature, heating) or a switch. */
  heater?: EntityRef;
  /** Filter pump: a switch, a binary sensor or a power sensor (running above 20 W). */
  pump?: EntityRef;
  /** Pool light: the water takes its colour. */
  light?: EntityRef;
  /** pH value. */
  ph?: EntityRef;
  /** Chlorine: redox/ORP in mV or free chlorine in mg/l (ppm). */
  chlorine?: EntityRef;
  /** Salt (a salt-water pool): mg/l or ppm. */
  salt?: EntityRef;
  /** Pool cover (a cover entity): it slides over the water as far as it is closed. */
  cover?: EntityRef;
  /** Pool module: the pool's ports (skimmer, bottom drain, inlets) and the waste drain the backwash goes to. */
  ports?: PoolPort[];
  /** Pool module: the pipes between ports and pool devices; the water flows from `from` to `to`. */
  pipes?: PoolPipe[];
  /** Pool module: T-pieces joining pipes. */
  joints?: PoolJoint[];
}

/** A connection of a pool: skimmer and bottom drain suck, inlets return, the waste drain takes the backwash. */
export interface PoolPort {
  id: string;
  kind: "skimmer" | "drain" | "inlet" | "waste";
  x: number;
  z: number;
  /** Skimmer and inlet: how far below the water line it sits (m); null = the skimmer at the water line, an inlet 30 cm deep. */
  depth?: number | null;
}

/**
 * A pipe between two nodes ("port:<id>", "dev:<furniture id>", "joint:<id>"; "" = a loose end), with its corner
 * points in between.
 */
export interface PoolPipe {
  id: string;
  from: string;
  to: string;
  floor_id: string;
  points: Vec2[];
  /** Height above the floor in m (negative: under the ground); null = 0.3 m. */
  height?: number | null;
  /**
   * A height per point (null: `height`) – a pipe laid on a wall: up from the floor, along it, round the corner,
   * down into the ground. With it the pipe runs straight from node to point to node (no automatic risers).
   */
  heights?: (number | null)[] | null;
  /** Ball valves and sight glasses in the pipe. */
  fittings?: PipeFitting[] | null;
}

/** A ball valve (a closed one stops the water) or a sight glass, `at` metres along the pipe from its start. */
export interface PipeFitting {
  id: string;
  kind: "valve" | "sight";
  at: number;
  open?: boolean;
}

/**
 * A part where pipes meet or pass: a T- or Y-piece, or a hole through a wall or the floor. A node of the pipes like
 * a port or a device.
 */
export interface PoolJoint {
  id: string;
  /** "tee" (default), "y", or a hole: "wall", "floor". */
  kind?: "tee" | "y" | "wall" | "floor" | null;
  /** Its own name ("Hole skimmer", "T inlets"); else numbered by kind. */
  name?: string | null;
  x: number;
  z: number;
  /** Height above the floor (a hole: of its inside). */
  y: number;
  /** A hole in a wall: the normal into the room (its outside lies the wall's depth behind it). */
  nx?: number | null;
  nz?: number | null;
  depth?: number | null;
}

/** Position of a sand filter's six-way valve. */
export type ValvePosition = "filter" | "backwash" | "rinse" | "waste" | "recirculate" | "closed";
export const VALVE_POSITIONS: ValvePosition[] = ["filter", "backwash", "rinse", "waste", "recirculate", "closed"];

/** Top of a pool's rim in floor coordinates: a little (or `rim` metres) above the lawn, or an above-ground pool's wall height. */
export function poolRimY(floor: Floor, a: OutdoorArea): number {
  const g = areaGround(floor, a);
  return g + (a.above ? poolHeight(a) : Math.min(2, Math.max(-0.3, a.rim ?? 0.06)));
}

/** A pool's depth from the rim down to its floor (m): its own, else 1.5 m in the ground or the wall height of an above-ground pool. */
export function poolDepth(a: OutdoorArea): number {
  return a.depth && a.depth >= 0.3 ? Math.min(5, a.depth) : a.above ? poolHeight(a) : 1.5;
}

/**
 * Whether a pool lies in the ground: inside a lawn, terrace or other flat area that hides its basin. Without one
 * nothing covers the basin below the ground (the ground grid is see-through), so it is drawn shallow as before.
 */
export function poolSunken(floor: Floor, a: OutdoorArea): boolean {
  if (a.above) return false;
  return (floor.outdoor ?? []).some(
    (b) => b !== a && b.type !== "pool" && !outdoorStanding(b.type) && !b.cut && b.points.length >= 3 && a.points.every((p) => pointInPolygon(p, b.points)),
  );
}

/** Height of a pool's floor in floor coordinates (a pool without ground around it: just under its water). */
export function poolFloorY(floor: Floor, a: OutdoorArea): number {
  if (!a.above && !poolSunken(floor, a)) return poolWaterY(floor, a) - 0.05;
  return poolRimY(floor, a) - poolDepth(a);
}

/** Height of a pool's water surface in floor coordinates: 15 cm below the rim (the middle of the skimmer). */
export function poolWaterY(floor: Floor, a: OutdoorArea): number {
  return poolRimY(floor, a) - 0.15;
}

/** Wall height of an above-ground pool (m). */
export function poolHeight(a: OutdoorArea): number {
  return a.height && a.height > 0.3 ? a.height : 1.2;
}

/** The outline of a pool of the given shape inside a box: rectangle, circle (as wide as the box's short side) or oval (a stadium). */
export function poolShapePoints(shape: "rect" | "round" | "oval", x0: number, z0: number, x1: number, z1: number): Vec2[] {
  const r2 = (v: number) => Math.round(v * 1000) / 1000;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  if (shape === "rect") return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const n = 40;
  if (shape === "round") {
    const r = Math.min(w, d) / 2;
    return Array.from({ length: n }, (_, i): Vec2 => [r2(cx + r * Math.cos((i / n) * Math.PI * 2)), r2(cz + r * Math.sin((i / n) * Math.PI * 2))]);
  }
  // oval: straight long sides and half circles at the short ends
  const along = w >= d;
  const r = (along ? d : w) / 2;
  const half = Math.max(0, (along ? w : d) / 2 - r);
  const pts: Vec2[] = [];
  const m = n / 2;
  for (let end = 0; end < 2; end++) {
    const sign = end === 0 ? 1 : -1;
    for (let i = 0; i <= m; i++) {
      const a = -Math.PI / 2 + (i / m) * Math.PI + (end === 0 ? 0 : Math.PI);
      const u = sign * half + r * Math.cos(a);
      const v = r * Math.sin(a);
      pts.push(along ? [r2(cx + u), r2(cz + v)] : [r2(cx + v), r2(cz + u)]);
    }
  }
  return pts;
}

/**
 * One more inverter / battery setup (#285). The top-level sensors of EnergySettings are setup 1 and stay as they were;
 * each of these adds a setup with its own sensors, and the totals add up across all of them.
 */
export interface EnergySystem {
  id: string;
  name: string;
  /** The placed inverter this setup belongs to (its batteries without a charge sensor of their own show this setup's charge, #282). */
  inverter?: string | null;
  grid: string | null;
  grid_invert: boolean;
  solar: string | null;
  battery: string | null;
  battery_invert: boolean;
  battery_soc: string | null;
}

/** How many further inverter / battery setups a plan can hold (#285; the backend allows the same). */
export const MAX_ENERGY_SYSTEMS = 8;

/** An own chip in the header bar (#621): any entity, with an optional label and icon; the list's order is the order shown. */
export interface EnergyChip {
  id: string;
  entity: string;
  /** Own name (absent or empty: the entity's name). */
  label?: string;
  /** Material Design icon name, with or without "mdi:" (absent: the entity's own icon, if any). */
  icon?: string;
  /** Colour thresholds for a numeric state: the accent turns amber at `warn` and red at `alert` (both optional). */
  warn?: number;
  alert?: number;
  /** Whether a value at or above ("above", the default) or at or below ("below") a threshold crosses it. */
  direction?: "above" | "below";
  /** For a binary or text state: the state (as Home Assistant stores it, e.g. "on", "open") that turns the accent red. */
  alert_state?: string;
}

/** Energy flow: meter position and power sensors (W). Grid positive = import, battery positive = discharging. */
/**
 * A circuit of a consumer unit (#871). A device hangs on it by its `circuit`: the circuit's id, or its power sensor (as
 * plans from before the list say it).
 */
export interface Circuit {
  id: string;
  name?: string | null;
  /** Its power sensor (a circuit monitor's channel). */
  power?: string | null;
  /** The consumer unit's item (none: the main one). */
  board?: string | null;
  /** Rooms whose devices hang on it unless they say otherwise. */
  rooms?: string[];
}

export interface EnergySettings {
  /** The circuits of the boards (#871); those only a device names need no entry. */
  circuits?: Circuit[];
  meter: { floor_id: string; x: number; z: number } | null;
  grid: string | null;
  grid_invert: boolean;
  solar: string | null;
  battery: string | null;
  battery_invert: boolean;
  battery_soc: string | null;
  /** Own chips in the header bar next to the energy chips (#621). */
  chips?: EnergyChip[];
  /** Hide the energy chips (Consumption, Grid, Solar, Battery …) and show only the own chips (#621). */
  hide_energy_chips?: boolean;
  /** House consumption (W); null = from the balance of grid, solar and battery. */
  consumption: string | null;
  tariff: string | null;
  /** Energy: gas and water meters (counters such as m³ or litres); the house card shows today's use. */
  gas?: string | null;
  water?: string | null;
  /** An entity that is "on" while the cheap rate runs (a binary sensor, schedule or input boolean); wins over the window (#29). */
  cheap_rate?: string | null;
  /** The cheap rate as a daily window, "HH:MM" from the start up to the end (a start after the end runs over midnight). */
  cheap_from?: string | null;
  cheap_to?: string | null;
  /** Further inverter / battery setups next to the one in the fields above (#285). */
  systems?: EnergySystem[];
  /**
   * Where rates and costs come from (#323): "here" (the cheap rate entity or window above; also what a plan without the
   * field means) or "sensors" (Home Assistant's own tariff, price and cost sensors; no window is asked for).
   */
  rates_from?: EnergyRatesFrom;
  /** With "sensors": the entity naming the rate now (a utility meter's tariff select, a peak/off-peak sensor) or one that is on while the cheap rate runs. */
  rate_entity?: string | null;
  /** The states of `rate_entity` that mean the cheap rate; none picked: guessed from the names (off-peak, night …). */
  cheap_states?: string[];
  /** With "sensors": a fixed price per kWh from the energy dashboard, shown when there is no price sensor (`tariff`). */
  price_fixed?: number | null;
  /** With "sensors": cost sensors or statistics (money, e.g. the energy dashboard's grid costs); today's total shows. */
  cost_sensors?: string[];
  /** With "sensors": export earnings (the energy dashboard's compensation), taken off today's cost. */
  earning_sensors?: string[];
  /** With "sensors": the price from one sensor (`tariff`, the default) or a peak and a cheap price chosen by `rate_entity`. */
  price_mode?: "one" | "split";
  /** With "split": the peak and the cheap price per kWh, each an entity (sensor, input_number, number) or a typed number. */
  price_peak?: string | number | null;
  price_cheap?: string | number | null;
}

/** Where a plan's energy rates and costs come from (#323). */
export type EnergyRatesFrom = "here" | "sensors";

/** People as dots (#637): who is shown at a point, and how a tracker's frame lies on the plan. */
export interface PersonDotsSettings {
  people: PersonDotLink[];
  /**
   * Two points of the tracker's own frame (ESPresense companion, a device_tracker with x/y) and where they lie on the
   * plan (m): the tracker's x/y are turned, scaled and moved onto the plan by them. Null: the tracker's x/y are plan
   * metres already.
   */
  align?: TrackerAlign | null;
}

export interface PersonDotLink {
  /** The person (person.*). */
  person: string;
  /** Opted in: only then is the person ever shown at a point (off by default, privacy). */
  on: boolean;
  /** An entity whose attributes give x and y (and z, accuracy or confidence) in the tracker's frame, in metres. */
  xy?: string | null;
  /** Distances (sensors, m) to receivers placed on the plan (a placed device's entity): three or more trilaterate. */
  distances?: PersonDotDistance[] | null;
  /** mmWave radar targets may stand for the person (by room or as the only one home); false: never. Default true. */
  radar?: boolean | null;
}

export interface PersonDotDistance {
  sensor: string;
  /** The placed device (its entity id) the distance is measured to. */
  receiver: string;
}

export interface TrackerAlign {
  /** Two points in the tracker's frame (m). */
  tracker: [Vec2, Vec2];
  /** The same two points on the plan (m). */
  plan: [Vec2, Vec2];
  /** The tracker's frame is mirrored against the plan (its y runs up where the plan's z runs down). */
  mirror?: boolean | null;
}

/** Irrigation zones (#636) and the moisture thresholds they share. */
export interface IrrigationSettings {
  zones: IrrigationZone[];
  /** Soil moisture (%) below which a zone shows dry (null = 25). */
  dry?: number | null;
  /** Soil moisture (%) above which a zone shows wet (null = 60). */
  wet?: number | null;
}

export interface IrrigationZone {
  id: string;
  /** Shown in the list (null = the area's or the valve's name). */
  name?: string | null;
  /** The valve or switch that waters the zone (valve.*, switch.*, input_boolean.*; a binary_sensor only reports). */
  entity: string;
  /** The floor the zone lies on (its outdoor areas). */
  floor_id: string;
  /** The outdoor area (a lawn, a bed) the zone covers: its outline is the zone's unless `points` are set. */
  area?: string | null;
  /** An outline of its own (plan metres, on its floor), when the zone covers part of an area or none. */
  points?: Vec2[] | null;
  /** A soil moisture sensor (%), or a moisture binary sensor (on = wet). */
  moisture?: string | null;
  /** A sensor that gives the next run (a timestamp, or an entity with a next-run attribute). */
  next_run?: string | null;
  /** Minutes a "Run" waters for, where the integration can run for a set time (Rachio, Hydrawise); null = until stopped. */
  duration?: number | null;
  /** This zone's own thresholds (null = the plan's). */
  dry?: number | null;
  wet?: number | null;
}

/** A person and the sensor whose state names the room they are in (ESPresense, Bermuda, …). */
export interface PresenceLink {
  person: string;
  sensor: string | null;
}

/**
 * The plan format this frontend writes (#165): a new plan gets it. The backend brings every older plan up to its own
 * version (custom_components/home_3d/migrations.py) before anyone sees it; the frontend never changes the version of a
 * plan it was given, so a plan it saves is migrated again where needed (an older backend keeps a version-1 plan).
 */
export const PLAN_VERSION = 10;

/** Whether `version` is one of a plan this frontend reads (1 up to PLAN_VERSION). */
export function knownPlanVersion(version: unknown): version is number {
  return Number.isInteger(version) && (version as number) >= 1 && (version as number) <= PLAN_VERSION;
}

/** A sensor chosen by hand for a warning (#817). */
export interface AlertSensor {
  entity: string;
  kind: "smoke" | "co" | "gas" | "water";
}

export interface Building {
  /** The plan format (#165), see PLAN_VERSION. */
  version: number;
  floors: Floor[];
  settings: BuildingSettings;
  energy: EnergySettings;
  presence: PresenceLink[];
  /** A copy of the recipe of every pack item type the plan uses, by type (#2; filled in by the backend). */
  recipes?: Record<string, PlanRecipe>;
  /** Set once the contact sensors that used to be matched with doors and windows automatically are saved as explicit links (#203). */
  opening_links_saved?: boolean;
  /** The doors and windows that got a sensor by itself then and wait for a yes (#817): their ids; left out when none waits. */
  opening_links_new?: string[];
  /** Card templates (#495): a dashboard card names one (option `template`) and takes its options from here (absent: none). */
  card_templates?: CardTemplate[];
}

/** A dashboard card set up once in Settings (#495): a wall tablet or a phone only picks it, and follows every change made there. */
export interface CardTemplate {
  /** Named in the card's YAML (`template: hall_tablet`); made from the name and following a new name. */
  id: string;
  name: string;
  /** Earlier ids of a renamed template: a card that names one still finds it. */
  aliases?: string[];
  /** The card's options (as its visual editor makes them), without `type`, `template` and `home`. */
  config: Partial<CardConfig>;
}

export const DEFAULT_ENERGY: EnergySettings = {
  meter: null,
  grid: null,
  grid_invert: false,
  solar: null,
  battery: null,
  battery_invert: false,
  battery_soc: null,
  consumption: null,
  tariff: null,
};

export const FLOOR_MATERIALS = ["wood", "oak", "tiles", "carpet", "stone", "concrete", "herringbone", "large_tiles", "vinyl"] as const;

export const DEFAULT_ROOF: RoofSettings = { type: "none", pitch: 35, overhang: 0.4 };

export const DEFAULT_SETTINGS: BuildingSettings = { wall_exterior: 0.24, wall_interior: 0.12, grid: 0.05, north: 0, roof: { ...DEFAULT_ROOF } };

export function emptyBuilding(): Building {
  return { version: PLAN_VERSION, floors: [], settings: { ...DEFAULT_SETTINGS }, energy: { ...DEFAULT_ENERGY }, presence: [] };
}

export function newFloor(id: string, name: string, elevation: number): Floor {
  return {
    id,
    name,
    elevation,
    height: 2.5,
    cut_height: 1.15,
    rooms: [],
    openings: [],
    furniture: [],
    placements: [],
    background: null,
    outdoor: [],
    walls: [],
    ha_floor: null,
  };
}

/** The floor closest to the ground, with or without rooms (the one the map lies on). */
export function levelFloor(b: Building): Floor | undefined {
  return [...b.floors].sort((p, q) => Math.abs(p.elevation) - Math.abs(q.elevation))[0];
}

/** Storey height used to place floors created from Home Assistant levels. */
export const LEVEL_HEIGHT = 2.75;

/** Where a new floor goes: at its Home Assistant level if known, otherwise on top. */
export function floorElevation(floors: Floor[], level: number | null | undefined): number {
  if (level != null && Number.isFinite(level)) return Math.round(level * LEVEL_HEIGHT * 100) / 100;
  const top = floors.reduce<Floor | null>((t, f) => (!t || f.elevation > t.elevation ? f : t), null);
  return top ? Math.round((top.elevation + top.height + 0.25) * 100) / 100 : 0;
}

/**
 * A floor one place up (`dir` 1) or down (-1) the house (#565, from NeonPlan 3D 4.0.4, MIT, Mastershort). A floor
 * stands by its elevation, so the two floors swap places in height: the one going down takes the lower one's
 * elevation, the other stands on it with the gap the two had. A floor hanging in the air (the one under it was
 * deleted) comes down onto the one below instead. Returns the floors from bottom to top, or null when there is
 * nothing to do.
 */
export function moveFloorInHouse(floors: Floor[], id: string, dir: -1 | 1): Floor[] | null {
  const order = floors.map((f) => ({ ...f })).sort((x, y) => x.elevation - y.elevation);
  const i = order.findIndex((f) => f.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= order.length) return null;
  const lo = order[Math.min(i, j)];
  const hi = order[Math.max(i, j)];
  const round = (v: number) => Math.round(v * 100) / 100;
  const gap = hi.elevation - (lo.elevation + lo.height);
  // more air between the two than a ceiling is thick: the upper one comes down, whichever way was asked
  if (gap > 0.6) {
    hi.elevation = round(lo.elevation + lo.height + 0.25);
    return order.sort((x, y) => x.elevation - y.elevation);
  }
  const base = lo.elevation;
  hi.elevation = base;
  lo.elevation = round(base + hi.height + Math.max(0, gap));
  return order.sort((x, y) => x.elevation - y.elevation);
}

/**
 * Where a new floor linked to a Home Assistant floor stands: by its level there, but a level above those of all the
 * plan's linked floors means on top of the house, whatever the heights of the floors below add up to (#565).
 */
export function linkedFloorElevation(floors: Floor[], level: number | null | undefined, levelOf: (f: Floor) => number | null | undefined): number {
  if (level != null && Number.isFinite(level)) {
    const levels = floors.map(levelOf).filter((l): l is number => l != null && Number.isFinite(l));
    if (levels.length && levels.every((l) => l < level)) return floorElevation(floors, null);
  }
  return floorElevation(floors, level);
}

/**
 * The Home Assistant areas of a floor's HA floor that have no room in the plan yet: what "Add rooms from HA areas"
 * would add. None for a sample or template home (#61) or a floor without an HA floor. An area that an outdoor area
 * stands for (the garden) counts as placed.
 */
export function unplacedAreas<A extends { area_id: string; name: string; floor_id?: string | null }>(
  building: Pick<Building, "floors" | "settings">,
  floor: Floor,
  areas: Record<string, A> | undefined,
): A[] {
  if (building.settings.area_import === false || !floor.ha_floor) return [];
  const used = new Set(building.floors.flatMap((f) => [...f.rooms.map((r) => r.area_id), ...(f.outdoor ?? []).map((a) => a.area_id ?? null)]));
  return Object.values(areas ?? {})
    .filter((a) => a.floor_id === floor.ha_floor && !used.has(a.area_id))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Rooms for areas as 4 × 3 m tiles in rows beside a floor's existing rooms, to be dragged into place
 * and resized.
 */
export function roomTiles(floor: Floor, areas: { area_id: string; name: string }[], id: () => string): Room[] {
  const xs = floor.rooms.flatMap((r) => r.points.map((p) => p[0]));
  const zs = floor.rooms.flatMap((r) => r.points.map((p) => p[1]));
  const x0 = xs.length ? Math.ceil(Math.max(...xs)) + 1 : 0;
  const z0 = zs.length ? Math.floor(Math.min(...zs)) : 0;
  return areas.map((a, i) => {
    const x = x0 + (i % 3) * 4.5;
    const z = z0 + Math.floor(i / 3) * 3.5;
    return { id: id(), name: a.name, area_id: a.area_id, points: [[x, z], [x + 4, z], [x + 4, z + 3], [x, z + 3]] as Vec2[], floor_material: "wood" };
  });
}

/**
 * Resizes a furniture item by dragging one corner (`corner`: signs of the corner in the item's own
 * frame) to a plan point; the opposite corner stays in place. Sizes snap to `grid`.
 */
export function resizeFurniture(f: Furniture, corner: [1 | -1, 1 | -1], p: Vec2, grid: number): Pick<Furniture, "x" | "z" | "w" | "d"> {
  const a = (f.rotation * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const [sx, sz] = corner;
  // item axes in the plan: local x → (c, s), local z → (-s, c)
  const ax = f.x - sx * (f.w / 2) * c + sz * (f.d / 2) * s;
  const az = f.z - sx * (f.w / 2) * s - sz * (f.d / 2) * c;
  const dx = p[0] - ax;
  const dz = p[1] - az;
  const snapSize = (v: number) => Math.max(0.1, Math.round(v / grid) * grid);
  const w = snapSize((dx * c + dz * s) * sx);
  const d = snapSize((-dx * s + dz * c) * sz);
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { x: r(ax + sx * (w / 2) * c - sz * (d / 2) * s), z: r(az + sx * (w / 2) * s + sz * (d / 2) * c), w: r(w), d: r(d) };
}

export const FURNITURE_TYPES = [
  "lamp_ceiling",
  "lamp_downlight",
  "lamp_spot",
  "lamp_panel",
  "lamp_pendant",
  "lamp_floor",
  "lamp_table",
  "lamp_wall",
  "led_strip",
  "lamp_uplight",
  "lamp_bollard",
  "lamp_garden",
  "radiator",
  "ac_unit",
  "sofa",
  "sofa_l",
  "sofa_u",
  "armchair",
  "stool",
  "coffee_table",
  "tv_board",
  "tv_wall",
  "sideboard",
  "shelf",
  "plant",
  "rug",
  "table",
  "table_round",
  "chair",
  "bench",
  "corner_bench",
  "bar_stool",
  "kitchen",
  "kitchen_wall",
  "kitchen_tall",
  "island",
  "worktop",
  "sink",
  "stove",
  "dishwasher",
  "fridge",
  "bed",
  "bunk_bed",
  "nightstand",
  "wardrobe",
  "dresser",
  "bathtub",
  "shower",
  "wc",
  "washbasin",
  "washer",
  "dryer",
  "desk",
  "office_chair",
  "tall_cabinet",
  "coat_rack",
  "stairs",
  "stairs_u",
  "robot_vacuum",
  "inverter",
  "home_battery",
  "wallbox",
  "meter",
  "grid_point",
  "pool_pump",
  "pool_filter",
  "pool_heat_pump",
  "pool_dosing",
  "pool_valve",
  "parking",
  "fridge_smart",
  "stairwell",
  "loft_ladder",
  "awning",
  "waste_bin",
  "mailbox",
  "wall_switch",
  "wall_socket",
  "lamp_fan",
  "wifi_ap",
  "water_heater",
  "neon_sign",
] as const;

/** Furniture library sections (the editor lists them in this order). */
export const FURNITURE_GROUPS: Record<string, FurnitureType[]> = {
  lights: ["lamp_ceiling", "lamp_downlight", "lamp_spot", "lamp_panel", "lamp_pendant", "lamp_fan", "lamp_floor", "lamp_uplight", "lamp_table", "lamp_wall", "led_strip", "lamp_bollard", "lamp_garden"],
  living: ["sofa", "sofa_l", "sofa_u", "armchair", "stool", "coffee_table", "tv_board", "tv_wall", "sideboard", "shelf", "plant", "rug", "neon_sign"],
  dining: ["table", "table_round", "chair", "bench", "corner_bench", "bar_stool"],
  kitchen: ["kitchen", "kitchen_wall", "kitchen_tall", "island", "worktop", "sink", "stove", "dishwasher", "fridge"],
  sleeping: ["bed", "bunk_bed", "nightstand", "wardrobe", "dresser"],
  bath: ["bathtub", "shower", "wc", "washbasin", "washer", "dryer"],
  work: ["desk", "worktop", "office_chair", "tall_cabinet", "coat_rack", "radiator", "ac_unit", "stairs", "stairs_u", "loft_ladder", "robot_vacuum"],
  vehicles: ["parking"],
  outdoor: ["awning"],
  household: ["waste_bin", "mailbox"],
  switches: ["wall_switch", "wall_socket", "wifi_ap", "water_heater"],
};

/** Energy devices: placed and set up in the Energy tool (stored like furniture, not in the library). */
/** Pool module: the devices of a pool's technical room (they stand in the plan like furniture, the pipes join them). */
export const POOL_DEVICES = ["pool_pump", "pool_filter", "pool_heat_pump", "pool_dosing", "pool_valve"] as const;
/** Height of a ball valve's pipe above the floor. */
export const POOL_VALVE_Y = 0.3;

export const ENERGY_DEVICES = ["meter", "inverter", "home_battery", "wallbox", "grid_point"] as const;

/** Furniture that can show a linked entity (TV state, power, …). */
/** Lamps: drawn live (they glow with their light) and tapped directly in 3D. */
export const LAMP_TYPES = new Set<string>([
  "lamp_ceiling",
  "lamp_fan",
  "lamp_downlight",
  "lamp_spot",
  "lamp_panel",
  "lamp_pendant",
  "lamp_floor",
  "lamp_uplight",
  "lamp_table",
  "lamp_wall",
  "led_strip",
  "lamp_bollard",
  "lamp_garden",
]);

/** Default height of the bottom of a wall light above the floor (metres). */
export const WALL_LAMP_Y = 1.75;

/**
 * Items whose height above the floor can be set (a wall cabinet, a shelf, a wall light, an LED strip, a beam
 * under a sloped ceiling): everything but lamps hung from the ceiling. Ceiling-mounted pack items without a
 * light (a downstand beam, ceiling beams) start under the ceiling and can be lowered (#287).
 */
export function canLift(f: Pick<Furniture, "type">): boolean {
  if (["lamp_pendant", "lamp_fan", "stairwell", "loft_ladder", "parking"].includes(f.type) || STAIR_TYPES.has(f.type)) return false;
  const item = packItem(f.type);
  // a pack's flat ceiling light (a workshop batten, a hexagon panel) can be lowered like the built-in LED panel (#645)
  return !(item?.mount === "ceiling" && item.light && item.light !== "panel");
}

/**
 * Spots, downlights, ceiling lamps and LED panels sit under the ceiling but can be lowered – under a wall cabinet to
 * light the worktop (#311), under a staircase: their height above the floor is that of their underside, this far
 * below the top they hang from. Without a height of their own they stay at the ceiling.
 */
export const LIFT_SPOTS = new Set<string>(["lamp_downlight", "lamp_spot", "lamp_ceiling", "lamp_panel"]);
export function spotDepth(type: string, h: number): number {
  if (type === "lamp_spot") return Math.max(0.06, h) + 0.008;
  if (type === "lamp_ceiling" || type === "lamp_panel") return Math.max(0.02, h) + 0.005;
  return 0.02;
}

/** Built-in stairs: they reach up to the next floor and cut its opening (the straight one and the U-stair). */
export const STAIR_TYPES = new Set<string>(["stairs", "stairs_u"]);

/** Number of winder steps in a straight stair's bottom quarter turn. */
export const STAIR_WINDERS = 3;
/** The riser height a straight stair aims for (m). */
export const STAIR_RISER = 0.18;
/** The least run the 3D view leaves each step before the flat top (m). */
const STAIR_MIN_RUN = 0.2;

type StairShape = Pick<Furniture, "w" | "d" | "h"> & { stair_turn?: "left" | "right" | null; stair_landing?: number | null };

/**
 * How a straight stair is laid out: `n` risers, `fits` (the flight is longer than it is wide, so a turn or a
 * landing has room), `skip` steps taken before the straight flight (landing steps, or the winders of a turn).
 * The 3D view draws from this, so the item panel offers exactly what it can show.
 */
export function stairPlan(f: StairShape): { n: number; fits: boolean; flat: number; winders: number; skip: number } {
  const n = Math.max(3, Math.round(f.h / STAIR_RISER));
  const fits = f.d > f.w + 0.3;
  const flat = fits && (f.stair_landing ?? 0) > 0 ? Math.min(f.stair_landing ?? 0, n - 1) : 0;
  const winders = !flat && f.stair_turn && fits ? STAIR_WINDERS : 0;
  return { n, fits, flat, winders, skip: flat || winders };
}

/** What the item panel may offer a straight stair: a turn, landing steps up to this many, a flat top up to this long (m). */
export function stairLimits(f: StairShape): { canTurn: boolean; maxLanding: number; maxTop: number } {
  const { n, fits, skip } = stairPlan(f);
  return { canTurn: fits, maxLanding: fits ? n - 1 : 0, maxTop: Math.max(0, Math.round((f.d - STAIR_MIN_RUN * (n - skip)) * 1000) / 1000) };
}

/**
 * The fields to write when one stair option changes: a turn and a landing replace each other, landing steps are
 * whole risers, the flat top stays within what is left of the flight (and is pulled in when a change shortens it),
 * and an option switched off is removed (null) instead of kept as false or 0.
 */
export function stairOptionPatch(
  f: StairShape & Pick<Furniture, "stair_top">,
  change: { stair_open?: boolean; stair_turn?: "left" | "right" | null; stair_landing?: number; stair_top?: number },
): Partial<Furniture> {
  const out: Partial<Furniture> = {};
  if (change.stair_open !== undefined) out.stair_open = change.stair_open ? true : null;
  const next: StairShape = { ...f };
  if (change.stair_turn !== undefined) {
    out.stair_turn = change.stair_turn && stairLimits(f).canTurn ? change.stair_turn : null;
    next.stair_turn = out.stair_turn;
    if (out.stair_turn && f.stair_landing) {
      out.stair_landing = null;
      next.stair_landing = null;
    }
  }
  if (change.stair_landing !== undefined) {
    const steps = Math.max(0, Math.min(Math.round(change.stair_landing), stairLimits(f).maxLanding));
    out.stair_landing = steps || null;
    next.stair_landing = steps;
    if (steps) {
      out.stair_turn = null;
      next.stair_turn = null;
    }
  }
  // the flat top follows the flight it is now part of
  const top = change.stair_top ?? f.stair_top ?? 0;
  if (change.stair_top !== undefined || (f.stair_top && stairLimits(next).maxTop < f.stair_top)) {
    const t = Math.max(0, Math.min(Math.round(top * 100) / 100, stairLimits(next).maxTop));
    out.stair_top = t || null;
  }
  return out;
}

/**
 * Layout of the built-in U-stair (w × d, height h): n risers of equal height, the landing at the back is
 * the top of riser k. The first flight never has fewer treads than the second; both share one going.
 */
export function stairsULayout(w: number, d: number, h: number) {
  const n = Math.max(4, Math.round(h / 0.18));
  const k = Math.floor(n / 2) + 1;
  const steps1 = k - 1;
  const steps2 = n - k;
  const gap = Math.min(0.12, w * 0.06);
  const fw = (w - gap) / 2;
  const landing = Math.min(fw, d * 0.45);
  const run = (d - landing) / steps1;
  return { n, k, steps1, steps2, gap, fw, landing, run, rise: h / n };
}

export function isLamp(type: string): boolean {
  return LAMP_TYPES.has(type) || !!packItem(type)?.light;
}

/** Furniture a table lamp can stand on. */
export const SURFACES = new Set<string>([
  "table",
  "table_round",
  "coffee_table",
  "desk",
  "nightstand",
  "sideboard",
  "dresser",
  "kitchen",
  "island",
  "worktop",
  "tv_board",
  "dishwasher",
  "washer",
  "dryer",
]);

/**
 * Positions of a rows × cols grid of lamps in a room: cells of equal size over the room's bounding box,
 * one lamp per cell centre that lies inside the room (L-shaped rooms simply leave cells out).
 */
export function spotGrid(room: Room, rows: number, cols: number, inset = 0): Vec2[] {
  const b = bounds(room.points);
  const w = b.x1 - b.x0 - 2 * inset;
  const d = b.z1 - b.z0 - 2 * inset;
  const out: Vec2[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p: Vec2 = [Math.round((b.x0 + inset + (w / cols) * (c + 0.5)) * 1000) / 1000, Math.round((b.z0 + inset + (d / rows) * (r + 0.5)) * 1000) / 1000];
      if (pointInPolygon(p, room.points)) out.push(p);
    }
  }
  return out;
}

export type Direction = "right" | "down" | "left" | "up";

/** Point `length` metres from `p` in a plan direction (right = +x, down = +z, as in the editor). */
export function step(p: Vec2, length: number, dir: Direction): Vec2 {
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const [dx, dz] = { right: [1, 0], down: [0, 1], left: [-1, 0], up: [0, -1] }[dir];
  return [r(p[0] + dx * length), r(p[1] + dz * length)];
}

/** Height of the highest furniture top under a point (0 = the floor). */
/**
 * Height of the bottom of a built-in model as drawn (a wall cabinet hangs at 1.45 m, a wall TV is
 * centred at 1.3 m, a radiator stands on short brackets); the mount height replaces it.
 */
/**
 * The change when an item's first "state from" entity is picked: "none" moves a second one up into its place (and
 * clears the second), so no hidden second state keeps lighting the item (#645).
 */
export function clearFirstState(f: Pick<Furniture, "state_entity2">, v: string | null): Pick<Furniture, "state_entity" | "state_entity2"> {
  if (v && v !== "none") return { state_entity: v };
  const second = f.state_entity2 && f.state_entity2 !== "none" ? f.state_entity2 : null;
  return { state_entity: second, state_entity2: null };
}

export function builtinBase(f: Pick<Furniture, "type" | "h"> & { variant?: string | null }): number {
  switch (f.type) {
    case "home_battery":
      // a wall battery hangs at hip height
      return f.variant === "wall" ? 0.5 : 0;
    case "kitchen_wall":
      return 1.45;
    case "tv_wall":
      return Math.max(0, 1.3 - f.h / 2);
    case "neon_sign":
      // a neon sign hangs on the wall, its middle at 1.6 m
      return Math.max(0, 1.6 - f.h / 2);
    case "radiator":
      return 0.12;
    case "ac_unit":
      // an air conditioner's indoor unit hangs high on the wall
      return 2.05;
    case "awning":
      // the cassette over a terrace door
      return 2.3;
    case "mailbox":
      // a wall mailbox and a mailbox bank hang on the wall
      return f.variant === "bank" ? 0.75 : f.variant === "pole" || f.variant === "pillar" || f.variant === "parcel" ? 0 : 1.0;
    case "wall_switch":
      return 1.05;
    case "wall_socket":
      // an outdoor socket sits a little higher
      return f.variant === "outdoor" ? 0.5 : 0.3;
    case "inverter":
      return 1.1;
    case "wallbox":
      return 1.0;
    case "meter":
      return 0.4;
    default:
      return 0;
  }
}

/** A worktop is only its slab; above this height its underside leaves room to stand things under it. */
const WORKTOP_SLAB = 0.04;
const HIGH_SLAB = 1.2;

/**
 * Where something placed at (x, z) stands: on the highest surface there (a table, a worktop), else the floor. A
 * worktop high up (a step of stairs built from worktops, a shelf board) has room beneath it: what fits under it stays
 * on the floor (#614) – one at kitchen or bar height still carries what is put on it.
 */
export function surfaceHeight(floor: Floor, x: number, z: number, itemH = 0): number {
  let top = 0;
  for (const f of floor.furniture) {
    if (!(SURFACES.has(f.type) || packItem(f.type)?.surface) || !pointInPolygon([x, z], furnitureFootprint(f))) continue;
    if (f.type === "worktop" && itemH > 0 && f.h - WORKTOP_SLAB >= HIGH_SLAB && itemH <= f.h - WORKTOP_SLAB - 0.02) continue;
    top = Math.max(top, f.h);
  }
  return top;
}

/** "Goggle box, Lounge telly" → the names, trimmed, empty ones dropped (at most 12). */
export function splitAliases(text: string): string[] | undefined {
  const out = text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
  return out.length ? out : undefined;
}

/** Wall switches and sockets: up to four gangs in one frame, each with its own entity (D523, #593). */
export const GANG_TYPES = new Set<string>(["wall_switch", "wall_socket"]);
export const MAX_GANGS = 4;

/** The gangs of a wall switch or socket (at least one, empty when nothing is linked). */
export function gangsOf(f: Pick<Furniture, "gangs">): Gang[] {
  const g = (f.gangs ?? []).slice(0, MAX_GANGS);
  return g.length ? g : [{ entity: null }];
}

/** Width of a frame with n gangs (a single one 8.5 cm, each more 7.1 cm). */
export function gangPlateWidth(n: number): number {
  return Math.round((0.085 + 0.071 * (Math.max(1, Math.min(MAX_GANGS, n)) - 1)) * 1000) / 1000;
}

/** The different entities a wall switch or socket switches (two sockets on one relay count once). */
export function gangEntities(f: Pick<Furniture, "gangs">): string[] {
  return [...new Set(gangsOf(f).map((g) => g.entity).filter((e): e is string => !!e && e !== "none"))];
}

/** Wi-Fi access point and water heater: technical items with their own form (D582). */
export const TECH_TYPES = new Set<string>(["wifi_ap", "water_heater"]);
/** Their sizes by mounting: a disc on the ceiling or a plate on the wall; a standing tank or a slim one on the wall. */
export const TECH_SIZE: Record<string, [number, number, number]> = {
  "wifi_ap:": [0.2, 0.2, 0.04],
  "wifi_ap:wall": [0.16, 0.04, 0.16],
  "water_heater:": [0.56, 0.56, 1.5],
  "water_heater:wall": [0.5, 0.27, 0.8],
};

/** Where an access point or water heater hangs by default: an access point under the ceiling or high on the wall, a slim tank at 1.1 m. */
export function techBase(f: { type: string; variant?: string | null; h: number }, ceiling: number): number | null {
  if (f.type === "wifi_ap") return f.variant === "wall" ? 2.1 : Math.max(0, ceiling - f.h);
  if (f.type === "water_heater") return f.variant === "wall" ? 1.1 : 0;
  return null;
}

export const ELECTRIC_FURNITURE = new Set<string>([
  ...LAMP_TYPES,
  "radiator",
  "ac_unit",
  "awning",
  "robot_vacuum",
  "inverter",
  "home_battery",
  "wallbox",
  "meter",
  "pool_pump",
  "pool_heat_pump",
  "pool_dosing",
  "tv_board",
  "tv_wall",
  "neon_sign",
  "desk",
  "fridge",
  "fridge_smart",
  "stove",
  "kitchen_tall",
  "dishwasher",
  "washer",
  "dryer",
  "kitchen",
  "island",
  "sink",
]);

export type FurnitureType = (typeof FURNITURE_TYPES)[number];

/** Default size (width x, depth z, height) of new furniture in metres. */
export const FURNITURE_SIZE: Record<FurnitureType, [number, number, number]> = {
  sofa: [2.2, 0.9, 0.82],
  // corner sofas: the seats are as deep as the straight sofa's (0.9 m)
  sofa_l: [2.6, 1.8, 0.82],
  sofa_u: [3.0, 2.2, 0.82],
  armchair: [0.85, 0.85, 0.8],
  table: [1.6, 0.9, 0.75],
  chair: [0.46, 0.5, 0.9],
  bed: [1.6, 2.05, 0.9],
  nightstand: [0.45, 0.4, 0.5],
  wardrobe: [1.8, 0.6, 2.1],
  shelf: [0.9, 0.35, 1.9],
  kitchen: [2.4, 0.62, 0.92],
  // a worktop on its own (over a gap, on self-built desk pedestals): the height is its top edge
  worktop: [1.2, 0.62, 0.91],
  // solar inverter and wallbox hang on the wall, the home battery stands on the floor
  inverter: [0.5, 0.2, 0.65],
  home_battery: [0.6, 0.25, 1.1],
  wallbox: [0.3, 0.15, 0.42],
  // the pool module's technical room: pump with pre-filter, sand filter with six-way valve, heat pump, dosing unit, ball valve
  pool_pump: [0.7, 0.32, 0.4],
  pool_filter: [0.6, 0.6, 1.0],
  pool_heat_pump: [1.0, 0.45, 0.75],
  pool_dosing: [0.4, 0.2, 0.5],
  pool_valve: [0.16, 0.1, 0.14],
  // the meter cabinet hangs on the wall as well
  meter: [0.55, 0.21, 1.1],
  // the grid connection: a small street cabinet at the edge of the plot
  grid_point: [0.4, 0.22, 0.6],
  fridge: [0.6, 0.65, 1.8],
  fridge_smart: [0.91, 0.73, 1.78],
  stairwell: [1.0, 2.6, 0.02],
  // a hatch of 0.6 × 1.1 m in the ceiling (the item), its ladder folded down to the floor under it
  loft_ladder: [0.6, 1.1, 2.5],
  stove: [0.6, 0.62, 0.92],
  sink: [0.9, 0.62, 0.92],
  bathtub: [1.7, 0.75, 0.58],
  shower: [0.9, 0.9, 2.0],
  wc: [0.38, 0.6, 0.8],
  washbasin: [0.6, 0.46, 0.85],
  desk: [1.4, 0.7, 0.75],
  tv_board: [1.8, 0.42, 0.5],
  plant: [0.45, 0.45, 1.1],
  rug: [2.0, 1.4, 0.01],
  stairs: [1.0, 3.2, 2.75],
  // two flights of 1 m side by side with a small eye between them, a landing at the back
  stairs_u: [2.1, 2.7, 2.75],
  stool: [0.55, 0.55, 0.42],
  lamp_ceiling: [0.4, 0.4, 0.08],
  lamp_downlight: [0.1, 0.1, 0.02],
  lamp_spot: [0.1, 0.1, 0.14],
  lamp_panel: [0.6, 0.6, 0.03],
  lamp_uplight: [0.35, 0.35, 1.8],
  lamp_bollard: [0.16, 0.16, 0.8],
  lamp_garden: [0.12, 0.12, 0.3],
  radiator: [1.0, 0.1, 0.6],
  ac_unit: [0.85, 0.22, 0.3],
  // width along the wall, the projection (how far it reaches out fully extended), the cassette
  awning: [3.0, 2.5, 0.22],
  // a 240 l wheelie bin; a wall mailbox
  waste_bin: [0.58, 0.73, 1.07],
  mailbox: [0.38, 0.14, 0.34],
  // a neon sign on its dark acrylic plate
  neon_sign: [0.9, 0.03, 0.32],
  // a single plate; more gangs make it wider (gangPlateWidth)
  wall_switch: [0.085, 0.012, 0.085],
  wall_socket: [0.085, 0.014, 0.085],
  // a ceiling access point (a UniFi disc); a standing hot water tank
  wifi_ap: [0.2, 0.2, 0.04],
  water_heater: [0.56, 0.56, 1.5],
  robot_vacuum: [0.36, 0.5, 0.1],
  parking: [2.6, 5.2, 0.02],
  lamp_pendant: [0.4, 0.4, 0.8],
  // blade span, and the drop from the ceiling to the bottom of its light
  lamp_fan: [1.3, 1.3, 0.45],
  lamp_floor: [0.4, 0.4, 1.7],
  lamp_table: [0.28, 0.28, 0.45],
  lamp_wall: [0.22, 0.12, 0.2],
  led_strip: [2.0, 0.04, 0.03],
  coffee_table: [1.1, 0.6, 0.42],
  tv_wall: [1.3, 0.08, 0.75],
  sideboard: [1.6, 0.45, 0.8],
  table_round: [1.1, 1.1, 0.75],
  bench: [1.4, 0.45, 0.85],
  corner_bench: [2.0, 1.6, 0.9],
  bar_stool: [0.42, 0.42, 0.75],
  kitchen_wall: [0.8, 0.35, 0.7],
  kitchen_tall: [0.6, 0.62, 2.1],
  island: [1.8, 0.9, 0.92],
  dishwasher: [0.6, 0.62, 0.92],
  bunk_bed: [1.0, 2.05, 1.65],
  dresser: [1.0, 0.5, 0.9],
  washer: [0.6, 0.6, 0.85],
  dryer: [0.6, 0.6, 0.85],
  office_chair: [0.65, 0.65, 1.1],
  tall_cabinet: [0.6, 0.6, 2.1],
  coat_rack: [1.0, 0.35, 1.9],
};

export const OPENING_DEFAULTS = {
  door: { width: 0.9, sill: 0, height: 2.05 },
  window: { width: 1.2, sill: 0.9, height: 1.3 },
  garage: { width: 2.5, sill: 0, height: 2.1 },
} as const;

/** Kinds of openings offered when placing one; a terrace door is a window down to the floor. */
/** Door looks: room doors, front doors (with glass, one or two sidelights), a glass door, a sliding door. */
export const DOOR_STYLES = ["interior", "front", "front_glass", "sidelight", "sidelights", "glass", "sliding", "passage"] as const;
/** "glass_wall": fixed floor-to-ceiling glazing without sashes, slim mullions (an indoor glass wall, #163). */
export const WINDOW_STYLES = ["standard", "bars", "glass_wall"] as const;
/** Garage doors: a sectional door rolls up under the ceiling; an up-and-over door tilts up in one piece (#24); a roller door winds up into a box above the opening (#632). */
export const GARAGE_STYLES = ["sectional", "up_and_over", "roller"] as const;
export type OpeningStyle = (typeof DOOR_STYLES)[number] | (typeof WINDOW_STYLES)[number] | (typeof GARAGE_STYLES)[number];

/**
 * How leaves move beside swinging, by type. Doors: into the wall, on a rail along it, folded up, or cut in an upper and a
 * lower half. Windows (glass doors too): panels sliding behind each other or folding up, a lower sash going up, a sash
 * hinged at its top, glass slats, or none at all. Garage doors: two leaves that swing out, or a door round the corner.
 */
export const OPENING_ACTIONS = {
  door: ["pocket", "barn", "fold", "stable"],
  window: ["slide", "fold", "sash", "awning", "louvre", "fixed"],
  garage: ["side_hinged", "side_slide"],
} as const;
export type OpeningAction = (typeof OPENING_ACTIONS)[OpeningType][number];

/** The opening's own way to move, or null when it swings, tilts or rolls as its style says. */
export function openingAction(o: Pick<Opening, "type"> & Partial<Pick<Opening, "action" | "style" | "shape">>): OpeningAction | null {
  if (!o.action || o.shape || o.style === "glass_wall" || o.style === "passage") return null;
  return (OPENING_ACTIONS[o.type] as readonly string[]).includes(o.action) ? (o.action as OpeningAction) : null;
}

/** Whether its panels part in the middle or all go to one side, and so has no hinges. */
export const opensSideways = (o: Parameters<typeof openingAction>[0]): boolean => (o.type === "door" && o.style === "sliding" && !o.action) || ["slide", "fold", "pocket", "barn"].includes(openingAction(o) ?? "");

/** How many panels slide or fold: at least two, an even number when they part in the middle. */
export function leafCount(o: Pick<Opening, "type" | "leaves" | "leaf_count"> & Partial<Pick<Opening, "action">>): number {
  const two = o.leaves === 2;
  const most = o.type === "door" ? 4 : two || o.action === "fold" ? 8 : 6;
  const n = Math.round(o.leaf_count ?? (two ? 4 : o.type === "window" && o.action === "fold" ? 3 : 2)) || 2;
  return two ? Math.min(most, Math.max(4, n + (n % 2))) : Math.min(most, Math.max(2, n));
}

/** The styles an opening of this type can have. */
export function openingStyles(type: OpeningType): readonly OpeningStyle[] {
  return type === "door" ? DOOR_STYLES : type === "garage" ? GARAGE_STYLES : WINDOW_STYLES;
}

/** The panes of a leaf, columns by rows: as many as it says (#923), else `plain` each way (a glass door 1, glazing bars 2). */
export function panesOf(o: Pick<Opening, "panes">, plain = 1): [number, number] {
  const n = (v: number | undefined) => Math.min(12, Math.max(1, Math.round(v ?? plain) || 1));
  return [n(o.panes?.[0]), n(o.panes?.[1])];
}

/** The most small panes side by side at the top of a door. */
const TOP_PANES_MAX = 6;

/** How many small panes the top of a solid door's leaf has (#927); 0 for none. */
export function topPanesOf(o: Pick<Opening, "top_panes">): number {
  return Math.min(TOP_PANES_MAX, Math.max(0, Math.round(o.top_panes ?? 0) || 0));
}

/** Whether a window tilts only: marked so, and of a kind that has sashes to tilt. */
export const tiltsOnly = (o: Pick<Opening, "type" | "style" | "tilt_only"> & Partial<Pick<Opening, "action">>): boolean => o.type === "window" && !!o.tilt_only && o.style !== "glass_wall" && !openingAction(o);

/** A hole in the wall with wall under it: an opening without a door that does not reach the floor (a serving hatch). */
export const isHole = (o: Pick<Opening, "type" | "style" | "sill">): boolean => o.type === "door" && o.style === "passage" && o.sill >= 0.1;

/** One can walk through it: no window above the floor, and no hole in the wall. */
export const walksThrough = (o: Pick<Opening, "type" | "style" | "sill">): boolean => (o.type !== "window" || o.sill < 0.1) && !isHole(o);

/** The style an opening is drawn with: its own, or the automatic one for its wall. */
export function openingStyle(o: Pick<Opening, "type" | "style">, exterior: boolean): OpeningStyle {
  if (o.type === "garage") return o.style && (GARAGE_STYLES as readonly string[]).includes(o.style) ? o.style : "sectional";
  if (o.type === "door") return o.style && (DOOR_STYLES as readonly string[]).includes(o.style) ? o.style : exterior ? "front" : "interior";
  return o.style && (WINDOW_STYLES as readonly string[]).includes(o.style) ? o.style : "standard";
}

/**
 * Where the fixed glass beside a front door's leaf sits, along the opening (0 … W, 2 cm margins): the
 * panels and the leaf's span. One sidelight sits opposite the hinge unless `sidelight_hinge`; the widths
 * come from the opening (null = automatic) and shrink together so the leaf keeps at least 0.5 m.
 */
export function sidelightLayout(
  W: number,
  style: OpeningStyle,
  hingeAtStart: boolean,
  o: Pick<Opening, "sidelight_hinge" | "sidelight_width" | "sidelight_width2">,
): { panels: [number, number][]; x0: number; x1: number } | null {
  if (style !== "sidelight" && style !== "sidelights") return null;
  const both = style === "sidelights";
  const total = W - 0.04;
  const autoLeaf = Math.min(1.05, Math.max(0.6, total - (both ? 0.6 : 0.3)));
  const autoSide = (total - autoLeaf) / (both ? 2 : 1);
  let s1 = o.sidelight_width ?? autoSide;
  let s2 = both ? (o.sidelight_width2 ?? o.sidelight_width ?? autoSide) : 0;
  s1 = Math.max(0.1, s1);
  s2 = both ? Math.max(0.1, s2) : 0;
  const room = total - 0.5;
  if (s1 + s2 > room) {
    const k = Math.max(0, room) / (s1 + s2);
    s1 *= k;
    s2 *= k;
  }
  if (both) return { panels: [[0.02, 0.02 + s1], [W - 0.02 - s2, W - 0.02]], x0: 0.02 + s1, x1: W - 0.02 - s2 };
  // one panel: at the start when the hinge is at the end (opposite), or at the hinge when asked for
  const atStart = hingeAtStart ? !!o.sidelight_hinge : !o.sidelight_hinge;
  return atStart ? { panels: [[0.02, 0.02 + s1]], x0: 0.02 + s1, x1: W - 0.02 } : { panels: [[W - 0.02 - s1, W - 0.02]], x0: 0.02, x1: W - 0.02 - s1 };
}

/**
 * Where a door's lock sits along the opening (0 … W from its start): the middle of the leaf, beside any sidelight;
 * on a double door or terrace door the middle of the main leaf – the one on the hinge side – not the seam (#645).
 */
export function lockAlong(o: Pick<Opening, "type" | "style" | "width" | "leaves" | "sidelight_hinge" | "sidelight_width" | "sidelight_width2">, hingeAtStart: boolean): number {
  const W = o.width;
  const lights = sidelightLayout(W, openingStyle(o, false), hingeAtStart, o);
  const x0 = lights?.x0 ?? 0;
  const x1 = lights?.x1 ?? W;
  if (o.leaves !== 2) return (x0 + x1) / 2;
  return hingeAtStart ? x0 + (x1 - x0) / 4 : x1 - (x1 - x0) / 4;
}

/**
 * Where a door's latch is along it (#622): the leaf's edge across from its hinges, where the bolt goes into the frame;
 * on a double door where the leaves meet.
 */
export function latchAlong(o: Pick<Opening, "type" | "style" | "width" | "leaves" | "sidelight_hinge" | "sidelight_width" | "sidelight_width2">, hingeAtStart: boolean): number {
  const lights = sidelightLayout(o.width, openingStyle(o, false), hingeAtStart, o);
  const x0 = lights?.x0 ?? 0;
  const x1 = lights?.x1 ?? o.width;
  if (o.leaves === 2) return (x0 + x1) / 2;
  return hingeAtStart ? x1 : x0;
}

/** A front door look (thick leaf, threshold, light above it). */
export function isFrontDoor(style: OpeningStyle): boolean {
  return style === "front" || style === "front_glass" || style === "sidelight" || style === "sidelights";
}

export const OPENING_PRESETS = {
  door: { type: "door", leaves: 1, width: 0.9, sill: 0, height: 2.05, style: "interior" },
  front: { type: "door", leaves: 1, width: 1.0, sill: 0, height: 2.1, style: "front" },
  door_double: { type: "door", leaves: 2, width: 1.6, sill: 0, height: 2.05 },
  window: { type: "window", leaves: 1, width: 1.2, sill: 0.9, height: 1.3 },
  window_double: { type: "window", leaves: 2, width: 1.6, sill: 0.9, height: 1.3 },
  terrace: { type: "window", leaves: 1, width: 1.0, sill: 0, height: 2.1 },
  terrace_double: { type: "window", leaves: 2, width: 1.8, sill: 0, height: 2.1 },
  garage: { type: "garage", leaves: 1, width: 2.5, sill: 0, height: 2.1 },
  glass_wall: { type: "window", leaves: 1, width: 2.0, sill: 0, height: 2.4, style: "glass_wall" },
  sliding_glass: { type: "window", leaves: 1, width: 2.4, sill: 0, height: 2.1, action: "slide" },
  bifold_glass: { type: "window", leaves: 1, width: 3.0, sill: 0, height: 2.1, action: "fold" },
} as const satisfies Record<string, { type: OpeningType; leaves: 1 | 2; width: number; sill: number; height: number; style?: OpeningStyle; action?: OpeningAction }>;

export type OpeningPreset = keyof typeof OPENING_PRESETS;

/** The preset an opening matches (by type, leaves, style and whether it reaches the floor). */
export function openingPreset(o: Pick<Opening, "type" | "leaves" | "sill" | "style"> & Partial<Pick<Opening, "action" | "shape">>): OpeningPreset {
  if (o.type === "garage") return "garage";
  if (o.type === "window" && o.style === "glass_wall") return "glass_wall";
  const two = o.leaves === 2;
  if (o.type === "door") {
    if (!two && o.style && isFrontDoor(o.style)) return "front";
    return two ? "door_double" : "door";
  }
  const action = openingAction(o);
  if (o.sill < 0.1) return action === "slide" ? "sliding_glass" : action === "fold" ? "bifold_glass" : two ? "terrace_double" : "terrace";
  return two && !action ? "window_double" : "window";
}

/**
 * Fill fields added in later versions so older saved buildings keep working. Since #165 the backend migrates every plan
 * (migrations.py); this stays as a defence for old export files and older backends: keep it, but add no new rules here.
 */
export function normalizeBuilding(b: Building): Building {
  b.energy = { ...DEFAULT_ENERGY, ...(b.energy ?? {}) };
  b.presence = b.presence ?? [];
  b.settings = { ...DEFAULT_SETTINGS, ...b.settings, roof: { ...DEFAULT_ROOF, ...(b.settings?.roof ?? {}) } };
  for (const f of b.floors) {
    f.outdoor = f.outdoor ?? [];
    f.walls = f.walls ?? [];
    f.rooms = f.rooms.map((r) => ({ ...r, panel: r.panel ?? [] }));
    f.ha_floor = f.ha_floor ?? null;
    f.placements = f.placements.map((p) => ({ ...p, mount: p.mount ?? null, rotation: p.rotation ?? 0 }));
    // a "show only while" rule with no entity and no times is nothing (a copy without its links leaves one): none (#1217)
    f.furniture = f.furniture.map((m) => ({ ...m, entity: m.entity ?? null, power: m.power ?? null, ...(m.show_when && (!m.show_when.entity || m.show_when.entity === "none") && !m.show_when.intervals?.length ? { show_when: null } : {}) }));
    // lights placed as devices (before lamps existed) become lamps of their mount type
    // (a light turned back into a pin on purpose stays a pin)
    const lights = f.placements.filter((p) => p.entity_id.startsWith("light.") && !p.pin);
    if (lights.length) {
      const type: Record<LampMount, FurnitureType> = { ceiling: "lamp_ceiling", floor: "lamp_floor", table: "lamp_table", wall: "lamp_wall" };
      for (const p of lights) {
        const t = type[p.mount ?? "ceiling"];
        const [w, d, h] = FURNITURE_SIZE[t];
        f.furniture.push({ id: `lamp_${p.entity_id.slice(6).replace(/[^A-Za-z0-9_\-.]/g, "_")}`.slice(0, 64), type: t, x: p.x, z: p.z, rotation: 0, w, d, h, variant: null, entity: p.entity_id, power: null, ...(typeof p.y === "number" ? { mount_y: Math.min(Math.max(p.y, 0), 10) } : {}) });
      }
      f.placements = f.placements.filter((p) => !p.entity_id.startsWith("light.") || p.pin);
    }
    f.openings = f.openings.map((o) => ({
      ...o,
      hinge: o.hinge ?? "left",
      leaves: o.leaves ?? 1,
      swing: o.swing ?? "in",
      style: o.style ?? null,
      cover: o.cover ?? null,
      contact: o.contact ?? null,
      contact2: o.contact2 ?? null,
      tilt: o.tilt ?? null,
    }));
  }
  return b;
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Signed area (positive = counter-clockwise in x/z maths orientation). */
export function signedArea(points: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[(i + 1) % points.length];
    a += x0 * z1 - x1 * z0;
  }
  return a / 2;
}

export function polygonArea(points: readonly Vec2[]): number {
  return Math.abs(signedArea(points));
}

/** How far a point lies from a polygon's outline (m). */
function edgeDistance(p: Vec2, points: readonly Vec2[]): number {
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = dx * dx + dz * dz;
    const t = l > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0;
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz));
  }
  return best;
}

/**
 * A point well inside a room: its middle when that lies inside with some room around it, else the point of a fine
 * grid farthest from the walls. The middle of an L-shaped room can lie in the room next to it (#900). Ported from
 * NeonPlan 3D 3.4.1 (MIT, Mastershort).
 */
export function innerPoint(points: readonly Vec2[]): Vec2 {
  const c = centroid(points);
  if (points.length < 3 || (pointInPolygon(c, points) && edgeDistance(c, points) >= 0.6)) return c;
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const n = 24;
  let best: Vec2 = c;
  let far = pointInPolygon(c, points) ? edgeDistance(c, points) : -1;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const q: Vec2 = [x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * j) / n];
      if (!pointInPolygon(q, points)) continue;
      const d = edgeDistance(q, points);
      if (d > far + 1e-9) [best, far] = [q, d];
    }
  }
  return best;
}

/** Where a room's name stands: its middle, moved by its own offset (#458, from NeonPlan 3D 3.2.0, MIT, Mastershort). */
export function labelPoint(room: Pick<Room, "points" | "label_offset">): Vec2 {
  const [x, z] = centroid(room.points);
  const o = room.label_offset;
  return o && Number.isFinite(o[0]) && Number.isFinite(o[1]) ? [x + o[0], z + o[1]] : [x, z];
}

/** The size of the room names in 3D: the house's setting, between half and double (1 = as before) (#458). */
export function labelScale(settings: Pick<BuildingSettings, "label_scale"> | null | undefined): number {
  const v = settings?.label_scale;
  return typeof v === "number" && Number.isFinite(v) ? Math.min(2, Math.max(0.5, v)) : 1;
}

/** Area-weighted centroid; falls back to the vertex average for degenerate polygons. */
export function centroid(points: readonly Vec2[]): Vec2 {
  const a = signedArea(points);
  if (Math.abs(a) < 1e-9) {
    const n = points.length || 1;
    return [points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n];
  }
  let cx = 0;
  let cz = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[(i + 1) % points.length];
    const f = x0 * z1 - x1 * z0;
    cx += (x0 + x1) * f;
    cz += (z0 + z1) * f;
  }
  return [cx / (6 * a), cz / (6 * a)];
}

/** True when the polygon is an axis-aligned rectangle (so the editor can offer x/z/width/depth fields). */
export function isAxisRect(points: readonly Vec2[]): boolean {
  if (points.length !== 4) return false;
  for (let i = 0; i < 4; i++) {
    const [x0, z0] = points[i];
    const [x1, z1] = points[(i + 1) % 4];
    if (Math.abs(x0 - x1) > 1e-6 && Math.abs(z0 - z1) > 1e-6) return false;
  }
  return true;
}

export function bounds(points: readonly Vec2[]): { x0: number; z0: number; x1: number; z1: number } {
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const [x, z] of points) {
    x0 = Math.min(x0, x);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    z1 = Math.max(z1, z);
  }
  return { x0, z0, x1, z1 };
}

/** Corners of a furniture item in world x/z (rotated rectangle). */
export function furnitureFootprint(f: Furniture): Vec2[] {
  const a = (f.rotation * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const hw = f.w / 2;
  const hd = f.d / 2;
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([x, z]) => [f.x + x * c - z * s, f.z + x * s + z * c] as Vec2);
}

/**
 * The room of a floor a plan point lies in (the first that holds it), kept per floor object and point (#393: a 3D sync
 * looked it up for every item; a plan change brings new floor objects). Undefined outside every room.
 */
const roomsAt = new WeakMap<object, { rooms: unknown; at: Map<string, number> }>();
export function roomHolding<R extends { points: readonly Vec2[] }>(floor: { rooms: readonly R[] }, x: number, z: number): R | undefined {
  let m = roomsAt.get(floor);
  if (!m || m.rooms !== floor.rooms) roomsAt.set(floor, (m = { rooms: floor.rooms, at: new Map() }));
  const key = `${x},${z}`;
  let i = m.at.get(key);
  if (i === undefined) m.at.set(key, (i = floor.rooms.findIndex((r) => r.points.length >= 3 && pointInPolygon([x, z], r.points))));
  return i < 0 ? undefined : floor.rooms[i];
}

export function pointInPolygon(p: Vec2, points: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** 3D model of each lamp type. */
export const LAMP_MODEL: Record<string, LampModel> = {
  lamp_ceiling: "ceiling",
  lamp_downlight: "downlight",
  lamp_spot: "spot",
  lamp_panel: "panel",
  lamp_uplight: "uplight",
  lamp_bollard: "bollard",
  lamp_garden: "garden",
  lamp_pendant: "pendant",
  lamp_fan: "fan",
  lamp_floor: "floor",
  lamp_table: "table",
  lamp_wall: "wall",
  led_strip: "strip",
};

/**
 * A camera and its look (a furniture item, #779) stay together: when one of them moved or turned, the other follows;
 * when the camera's pin is gone, its look goes too.
 */
export function syncCameraLooks(next: Building, base: Building): void {
  for (const floor of next.floors) {
    const before = base.floors.find((f) => f.id === floor.id);
    floor.furniture = floor.furniture.filter((m) => {
      if (!m.look_of) return true;
      const pl = floor.placements.find((p) => p.entity_id === m.look_of);
      if (!pl) return false;
      const pl0 = before?.placements.find((p) => p.entity_id === m.look_of);
      const m0 = before?.furniture.find((x) => x.id === m.id);
      const camMoved = !pl0 || pl0.x !== pl.x || pl0.z !== pl.z || (pl0.rotation ?? 0) !== (pl.rotation ?? 0);
      const lookMoved = !!m0 && (m0.x !== m.x || m0.z !== m.z || m0.rotation !== m.rotation);
      if (lookMoved && !camMoved) {
        pl.x = m.x;
        pl.z = m.z;
        pl.rotation = m.rotation;
      } else {
        m.x = pl.x;
        m.z = pl.z;
        m.rotation = pl.rotation ?? 0;
      }
      return true;
    });
  }
}

/** The calendars the plan chose for the card: only calendar entities, no doubles, at most ten. */
export function householdCalendars(chosen: unknown): string[] {
  if (!Array.isArray(chosen)) return [];
  return [...new Set(chosen.filter((c): c is string => typeof c === "string" && c.startsWith("calendar.")))].slice(0, 10);
}

/** The floor the home opens with (#666): the chosen one while it exists; null = the whole house (also with one floor, which shows anyway). */
export function startFloorOf(b: Pick<Building, "floors" | "settings"> | null): string | null {
  const id = b?.settings.open_floor;
  return b && id && b.floors.length > 1 && b.floors.some((f) => f.id === id) ? id : null;
}
