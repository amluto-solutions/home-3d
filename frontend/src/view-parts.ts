// The parts of Home 3D's own view (the power flow, the weather, time travel, a saved view …) as one list: what each is
// called, whether it is on, and what a tap does. The menu behind "More" (view-more.ts) draws its rows from it, a tile of the
// first screen switches one ("view:<id>", home-tiles.ts) and the page of the tiles offers all of them (tile-choices.ts).
//
// A switch of the page "What shows" (settings/view-settings.ts) is a part by itself: a new one needs nothing here. Only what
// has no switch of its own there, or belongs to homes with certain devices, is named below. All of it changes this screen and
// never the home's plan, so everybody may use it. No Lit; a chunk with the menu, loaded for a home that has such a tile.

import { stateCount } from "./hass-watch.ts";
import { pickPanel } from "./alarm.ts";
import { gate } from "./change-note.ts";
import type { BarContext, BarInfo } from "./components/view-bar.ts";
import type { ICON } from "./components/view-icons.ts";
import { HEAT_COLOR_MODES, type HeatColorMode } from "./heat-modes.ts";
import { heatSensors } from "./heatmap.ts";
import { translate, type I18nKey } from "./i18n.ts";
import { allStyles } from "./looks.ts";
import { meshAllowed } from "./mesh-pref.ts";
import type { Building } from "./model.ts";
import { viewsOf } from "./saved-views.ts";
import type { DevicePrefs } from "./settings/registry.ts";
import { viewLabel, viewSections, viewSetting } from "./settings/view-settings.ts";
import { styleName } from "./style-names.ts";
import { trailSources } from "./trail.ts";
import type { HomeAssistant } from "./types.ts";
import { weatherEntity } from "./weather.ts";

export type ViewGroup = "switch" | "go" | "view" | "floor" | "style";
/** One thing a tap does: a deed of the bar (panel.ts onBarDo), a row of "What shows" with its new value, or a value this screen keeps for the way back. */
export type ViewStep = { do: string; value: string | null } | { set: string; to: unknown } | { keep: string; as: string };

export interface ViewPart {
  id: string;
  name: string;
  sign: keyof typeof ICON;
  group: ViewGroup;
  /** Whether it is on; null: it opens or goes somewhere. */
  on: boolean | null;
  /** What it says beside its name, "On" or "Off" left out. */
  says?: string;
  /** Where one is now: a floor, a style, a saved view. */
  here?: boolean;
  steps: ViewStep[];
}

export interface ViewEnv {
  hass: HomeAssistant;
  building: Building;
  ctx: BarContext;
  info: BarInfo | null | undefined;
  prefs: DevicePrefs;
}

/** The parts by their ids. */
export type ViewParts = ReadonlyMap<string, ViewPart>;

/** The signs of the switches; any other has the sliders of "What shows". */
const SIGNS: Partial<Record<string, keyof typeof ICON>> = { flows: "grid", weather: "solar", explode: "layers", markers: "bulb", motion_pins: "camera", door_pins: "door", trail: "walk", alarm_map: "alert", health: "battery", clock: "time", clock_weather: "solar", ha_button: "menu", vacuum_maps: "rooms" };
/** Rows with several choices of which one means "off": a tile goes there and back. `name`: what is on then. */
const FLIPS: Record<string, { off: string; on: string; name: I18nKey }> = {
  markers: { off: "none", on: "auto", name: "markers" },
  clock: { off: "off", on: "tl", name: "st_clock" },
};
/** Nothing of them shows on the flat plan: switched on there, the 3D view comes first. */
const SOLID = new Set(["weather", "vacuum_maps", "mesh", "explode"]);

const FLAT: ViewStep = { do: "plan2d", value: "0" };
const contactOf = (hass: HomeAssistant, id: string): boolean => /^(door|garage_door|opening|window)$/.test(String(hass.states[id]?.attributes.device_class ?? ""));

/** What only homes with certain devices have. */
interface Owned {
  heat: HeatColorMode[];
  rows: Partial<Record<string, boolean>>;
}

let memo: { entities: unknown; count: number; building: Building; owned: Owned } | null = null;

/** Worked out once per plan and set of entities: the tiles are drawn with every new state. */
function ownedBy(hass: HomeAssistant, b: Building): Owned {
  const count = stateCount(hass.states);
  if (memo && memo.entities === hass.entities && memo.count === count && memo.building === b) return memo.owned;
  const placed = b.floors.flatMap((f) => f.placements.map((p) => p.entity_id));
  const owned: Owned = {
    heat: HEAT_COLOR_MODES.filter((m) => b.floors.some((f) => f.rooms.some((r) => heatSensors(hass, f, r, m).length > 0))),
    rows: {
      weather: !!weatherEntity(hass, b.settings.weather_entity),
      trail: trailSources(hass, b).length > 0,
      alarm_map: !!pickPanel(hass, b.settings.alarm?.panel, placed),
      door_pins: placed.some((id) => contactOf(hass, id)),
    },
  };
  memo = { entities: hass.entities, count, building: b, owned };
  return owned;
}

/** Every part this home has, in the order in which they are offered. */
export function viewParts(e: ViewEnv): ViewPart[] {
  const { hass, building: b, ctx: c, info } = e;
  const t = (k: I18nKey, v?: Record<string, string | number>) => translate(hass, k, v);
  const env = { building: null, hass, prefs: e.prefs };
  const owned = ownedBy(hass, b);
  const has = (id: string) => (id === "flows" ? info?.flows != null : id === "motion_pins" ? c.cameras : owned.rows[id] !== false);
  const first = (id: string, on: boolean): ViewStep[] => (on && c.plan2d && SOLID.has(id) ? [FLAT] : []);

  const switches = viewSections({ floors: b.floors.length, floorOpen: false, roof: false, plan2d: false, kiosk: false, vacuums: !!b.settings.vacuum_maps?.length, haMenu: c.haMenu, admin: meshAllowed(hass) })
    .flatMap((s) => s.rows.map((r) => r.id))
    .filter(has)
    .flatMap((id): ViewPart[] => {
      const s = viewSetting(id)!;
      const [sign, group] = [SIGNS[id] ?? "sliders", "switch"] as const;
      if (id === "heat") {
        // each colour is a part: "on" says which one
        const now = info?.heat ?? s.read(env);
        // the power flow has the floors to itself (#871): none of them is on while it shows, and a tap ends it
        const flow = info?.flows === true;
        const end: ViewStep[] = flow ? [{ do: "flows", value: "0" }] : [];
        return owned.heat.map((m) => ({ id: `heat:${m}`, name: t(HEAT_NAME[m]), sign: "heat", group, on: now === m && !flow, steps: flow && now === m ? end : [...end, { do: "layer-off", value: "heat" }, { set: "heat", to: now === m ? "none" : m }] }));
      }
      if (id === "explode") {
        const on = s.read(env) === "1";
        return [{ id, name: t("view_apart"), sign, group, on, steps: [...first(id, !on), { set: id, to: on ? "0" : "1" }] }];
      }
      const flip = FLIPS[id];
      if (flip) {
        const now = String(s.read(env));
        const on = now !== flip.off;
        // on again as it was before
        const was = `was_${id}`;
        const back = e.prefs.get(was);
        return [{ id, name: t(flip.name), sign, group, on, steps: on ? [{ keep: was, as: now }, { set: id, to: flip.off }] : [{ set: id, to: back && back !== flip.off ? back : flip.on }] }];
      }
      if (s.control.kind !== "switch") return [];
      const name = t(viewLabel(s) as I18nKey);
      if (id === "flows") {
        const on = !!info?.flows;
        const uses = info?.energy.find((x) => x.cls === "total")?.value;
        return [{ id, name, sign, group, on, ...(uses ? { says: uses } : {}), steps: [{ do: "flows", value: on ? "0" : "1" }] }];
      }
      const on = !!s.read(env);
      return [{ id, name, sign, group, on, steps: [...first(id, !on), { set: id, to: !on }] }];
    });

  const cards = info?.cardList?.some((x) => x.on) ?? false;
  const go = (id: string, name: string, sign: keyof typeof ICON, there = true, steps: ViewStep[] = [{ do: id, value: null }], more: Partial<ViewPart> = {}): ViewPart[] => (there ? [{ id, name, sign, group: "go", on: null, steps, ...more }] : []);
  return [
    // the one people ask for first
    ...switches.filter((p) => p.id === "flows"),
    ...switches.filter((p) => p.id !== "flows"),
    { id: "solo", name: t("nav_solo"), sign: "solo", group: "switch", on: c.solo, steps: [{ do: "solo", value: c.solo ? "0" : "1" }] },
    ...(c.cards.total ? [{ id: "cards", name: t("holos"), sign: "card", group: "switch", on: cards, steps: [...(c.plan2d && !cards ? [FLAT] : []), { do: "cards-all", value: cards ? "0" : "1" }] } satisfies ViewPart] : []),
    { id: "plan2d", name: t("view_plan"), sign: "rooms", group: "switch", on: c.plan2d, steps: [{ do: "plan2d", value: c.plan2d ? "0" : "1" }] },
    ...go("tt", t("tt_chip"), "time", !c.tablet),
    ...go("walk", t("walk_title"), "walk", !!(info?.walkable ?? info?.walk)),
    ...go("cameras", t("cameras_short"), "camera", c.cameras),
    ...go("clean", t("bar_hide"), "eye"),
    ...go("styles", t("home_look_of"), "sliders", !c.tablet, undefined, { says: styleName(hass, c.look) }),
    ...viewsOf(b).map((v): ViewPart => ({ id: `saved:${v.id}`, name: v.name, sign: "house", group: "view", on: null, here: !c.plan2d && info?.saved === v.id, steps: [...(c.plan2d ? [FLAT] : []), { do: "saved-view", value: v.id }] })),
    ...(b.floors.length > 1 ? b.floors : []).map((f): ViewPart => ({ id: `floor:${f.id}`, name: f.name, sign: "layers", group: "floor", on: null, here: c.floorId === f.id, steps: [{ do: "floor", value: f.id }] })),
    ...allStyles().map((s): ViewPart => ({ id: `style:${s.id}`, name: styleName(hass, s), sign: "sliders", group: "style", on: null, here: c.look === s.id, steps: [{ do: "look", value: s.id }] })),
  ];
}

const HEAT_NAME: Record<HeatColorMode, I18nKey> = { temperature: "heat_c_temp", humidity: "heat_c_hum", co2: "heat_c_co2", pm25: "heat_c_pm25", voc: "heat_c_voc", illuminance: "heat_c_illuminance", noise: "heat_c_noise" };

export const partsById = (parts: readonly ViewPart[]): ViewParts => new Map(parts.map((p) => [p.id, p]));

/** Does what a tap on the part does. `from` lies under the panel, which carries out the deeds and reads this screen's choices again. */
export function runPart(part: ViewPart, from: EventTarget, e: Pick<ViewEnv, "hass" | "prefs">): void {
  const fire = (type: string, detail: unknown) => from.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  // the next tap is the way back: no message with Undo each time
  gate.quiet++;
  try {
    for (const s of part.steps) {
      if ("do" in s) fire("bar-do", { what: s.do, value: s.value });
      else if ("keep" in s) e.prefs.set(s.keep, s.as);
      else {
        void viewSetting(s.set)?.write?.({ building: null, hass: e.hass, prefs: e.prefs }, s.to as never);
        fire("view-change", { id: s.set });
      }
    }
  } finally {
    gate.quiet--;
  }
}
