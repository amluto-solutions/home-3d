// The heatmap's modes by name (#623): no imports, so saved views, settings and cards can check a stored name without
// loading the heatmap itself.

/** The modes that colour the floors. */
export const HEAT_COLOR_MODES = ["temperature", "humidity", "co2", "pm25", "voc", "illuminance", "noise"] as const;
export type HeatColorMode = (typeof HEAT_COLOR_MODES)[number];

/** Every heatmap mode: none, a colour mode, or "values" (the numbers at the room names instead of colours). */
export type HeatMode = "none" | HeatColorMode | "values";
export const HEAT_MODES: readonly HeatMode[] = ["none", ...HEAT_COLOR_MODES, "values"];

/** A heatmap mode by its stored name; null for a word this version does not know. */
export function heatModeOf(v: unknown): HeatMode | null {
  return typeof v === "string" && (HEAT_MODES as readonly string[]).includes(v) ? (v as HeatMode) : null;
}

/** Home Assistant's device classes of the sensors each colour mode reads. */
export const HEAT_CLASSES: Record<HeatColorMode, readonly string[]> = {
  temperature: ["temperature"],
  humidity: ["humidity"],
  co2: ["carbon_dioxide"],
  pm25: ["pm25"],
  voc: ["volatile_organic_compounds", "volatile_organic_compounds_parts"],
  illuminance: ["illuminance"],
  noise: ["sound_pressure"],
};

/** The modes the first heatmaps had: a card with every switch (`controls: true`) always offers them. */
const FIRST_MODES: ReadonlySet<HeatColorMode> = new Set(["temperature", "humidity", "co2"]);
const present = new WeakMap<object, HeatColorMode[]>();

/**
 * The colour modes a card with every switch offers: the first three, and the newer ones only where a sensor of
 * their kind exists (worked out once per states object).
 */
export function heatModesOffered(states: Record<string, { attributes: Record<string, unknown> }> | undefined): HeatColorMode[] {
  if (!states) return HEAT_COLOR_MODES.filter((m) => FIRST_MODES.has(m));
  let out = present.get(states);
  if (!out) {
    const classes = new Set<string>();
    for (const id in states) if (id.startsWith("sensor.")) classes.add(String(states[id].attributes.device_class));
    out = HEAT_COLOR_MODES.filter((m) => FIRST_MODES.has(m) || HEAT_CLASSES[m].some((c) => classes.has(c)));
    present.set(states, out);
  }
  return out;
}
