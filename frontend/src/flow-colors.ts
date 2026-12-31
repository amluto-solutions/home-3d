// The colours of the power's sources (#28, #871), as a screen shows them: the sun yellow, the battery green, the grid blue.
// The cables, the key and the plan take them from here, so that one colour means one source in every style.

import type { Source } from "./energy.ts";

export const FLOW_COLORS = {
  solar: [1, 0.76, 0.1] as [number, number, number],
  battery: [0.16, 0.84, 0.42] as [number, number, number],
  grid: [0.3, 0.56, 1] as [number, number, number],
};

/** Gas and water beside them (public #9): no source of power, so no cable has these. */
const METER_COLORS = { gas: [1, 0.48, 0.24], water: [0.25, 0.8, 0.95] } as const;

/** One of them for CSS. */
export const tone = (s: Source | keyof typeof METER_COLORS) => `rgb(${(s === "gas" || s === "water" ? METER_COLORS[s] : FLOW_COLORS[s]).map((v) => Math.round(v * 255)).join(" ")})`;
