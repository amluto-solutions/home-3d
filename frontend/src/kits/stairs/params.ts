// The stair kit's parameters (#596): the form, the defaults and their ranges. Lengths in metres, angles in degrees.

import { readParams, type KitContext, type KitParams, type KitSection } from "../kit.ts";
import { STAIR_SHAPES, type StairShape } from "./layout.ts";
import { STAIRLIFT_SHAPES } from "./lift.ts";

export interface StairParams {
  shape: StairShape;
  turn: "left" | "right";
  turnWith: "landing" | "winders";
  before: number;
  rise: number;
  risers: number;
  width: number;
  going: number;
  nosing: number;
  landing: number;
  gap: number;
  diameter: number;
  headroom: number;
  openRisers: boolean;
  stringer: "closed" | "cut" | "none";
  material: "wood" | "steel" | "concrete";
  thickness: number;
  railing: "none" | "left" | "right" | "both";
  infill: "spindles" | "bars" | "glass" | "panel";
  railHeight: number;
  landingRail: boolean;
  wallRail: boolean;
  led: boolean;
  stairlift: "none" | "left" | "right";
  treadColour: string;
  riserColour: string;
  stringColour: string;
  railColour: string;
  infillColour: string;
}

const turning = (p: KitParams) => ["l", "u", "foot", "spiral"].includes(String(p.shape));
const straightish = (p: KitParams) => p.shape !== "spiral";

/** The form, by section (texts kit_stairs_<key>, kit_stairs_sec_<section>). */
export const STAIR_SECTIONS: KitSection[] = [
  {
    key: "shape",
    fields: [
      { key: "shape", type: "choice", options: STAIR_SHAPES, hint: true },
      { key: "turn", type: "choice", options: ["left", "right"], buttons: true, show: turning },
      { key: "turnWith", type: "choice", options: ["landing", "winders"], buttons: true, show: (p) => p.shape === "l" || p.shape === "u" },
      { key: "before", type: "number", unit: "count", min: 0, max: 30, step: 1, auto: true, hint: true, show: (p) => ["landing", "l", "u"].includes(String(p.shape)) },
    ],
  },
  {
    key: "size",
    fields: [
      { key: "rise", type: "number", unit: "mm", min: 0.3, max: 6, step: 0.001, hint: true },
      { key: "risers", type: "number", unit: "count", min: 2, max: 40, step: 1, auto: true, hint: true },
      { key: "width", type: "number", unit: "mm", min: 0.5, max: 2, step: 0.005, show: straightish },
      { key: "diameter", type: "number", unit: "mm", min: 1.0, max: 3, step: 0.01, show: (p) => p.shape === "spiral" },
      { key: "going", type: "number", unit: "mm", min: 0.15, max: 0.4, step: 0.001, hint: true },
      { key: "nosing", type: "number", unit: "mm", min: 0, max: 0.05, step: 0.001, show: (p) => p.shape !== "alternating" },
      { key: "landing", type: "number", unit: "mm", min: 0, max: 3, step: 0.01, auto: true, show: (p) => p.shape === "landing" || (p.shape === "u" && p.turnWith === "landing") },
      { key: "gap", type: "number", unit: "mm", min: 0, max: 1, step: 0.005, show: (p) => p.shape === "u" },
      { key: "headroom", type: "number", unit: "mm", min: 1.8, max: 2.5, step: 0.01, hint: true },
    ],
  },
  {
    key: "build",
    fields: [
      { key: "openRisers", type: "toggle", show: (p) => !["spiral", "alternating", "floating"].includes(String(p.shape)) },
      { key: "stringer", type: "choice", options: ["closed", "cut", "none"], buttons: true, show: (p) => ["straight", "landing", "l", "u", "foot"].includes(String(p.shape)) && p.material !== "concrete" },
      { key: "material", type: "choice", options: ["wood", "steel", "concrete"], buttons: true, show: (p) => ["straight", "landing", "l", "u", "foot"].includes(String(p.shape)) },
      { key: "thickness", type: "number", unit: "mm", min: 0.018, max: 0.12, step: 0.001 },
    ],
  },
  {
    key: "rails",
    fields: [
      { key: "railing", type: "choice", options: ["none", "left", "right", "both"], buttons: true, hint: true },
      { key: "infill", type: "choice", options: ["spindles", "bars", "glass", "panel"], buttons: true, show: (p) => p.railing !== "none" },
      { key: "railHeight", type: "number", unit: "mm", min: 0.8, max: 1.1, step: 0.005, show: (p) => p.railing !== "none" || p.wallRail === true },
      { key: "wallRail", type: "toggle", hint: true, show: straightish },
      { key: "landingRail", type: "toggle", hint: true, show: straightish },
      { key: "stairlift", type: "choice", options: ["none", "left", "right"], buttons: true, hint: true, show: (p) => STAIRLIFT_SHAPES.includes(String(p.shape)) },
    ],
  },
  {
    key: "look",
    fields: [
      { key: "treadColour", type: "colour" },
      { key: "riserColour", type: "colour", show: (p) => p.openRisers !== true && !["spiral", "alternating", "floating"].includes(String(p.shape)) },
      { key: "stringColour", type: "colour" },
      { key: "railColour", type: "colour" },
      { key: "infillColour", type: "colour", show: (p) => p.railing !== "none" && p.infill !== "glass" },
      { key: "led", type: "toggle", hint: true },
    ],
  },
];

/** A stair that already makes sense: straight, 860 mm wide, 250 mm going, risers worked out from the floor height. */
export function stairDefaults(ctx: KitContext): StairParams {
  return {
    shape: "straight",
    turn: "right",
    turnWith: "landing",
    before: 0,
    rise: Math.round(Math.min(6, Math.max(0.3, ctx.floorToFloor)) * 1000) / 1000,
    risers: 0,
    width: 0.86,
    going: 0.25,
    nosing: 0.02,
    landing: 0,
    gap: 0.1,
    diameter: 1.6,
    headroom: 2.0,
    openRisers: false,
    stringer: "closed",
    material: "wood",
    thickness: 0.032,
    railing: "right",
    infill: "spindles",
    railHeight: 0.9,
    landingRail: false,
    wallRail: true,
    led: false,
    stairlift: "none",
    treadColour: "#b98a57",
    riserColour: "#f1efe9",
    stringColour: "#f1efe9",
    railColour: "#a87b4f",
    infillColour: "#f1efe9",
  };
}

/** Defaults that suit a shape, for the fields it changes (a spiral is metal with bars, a space saver narrow). */
export function shapeDefaults(shape: StairShape): Partial<StairParams> {
  switch (shape) {
    case "spiral":
      return { going: 0.25, thickness: 0.04, railing: "right", infill: "bars", treadColour: "#6b6f73", stringColour: "#2f3236", railColour: "#2f3236", infillColour: "#2f3236", wallRail: false };
    case "alternating":
      return { width: 0.6, going: 0.22, thickness: 0.04, railing: "both", infill: "bars", wallRail: false, stringColour: "#2f3236", infillColour: "#2f3236" };
    case "floating":
      return { thickness: 0.07, railing: "right", infill: "glass", wallRail: true, openRisers: true };
    case "u":
      return { gap: 0.1, railing: "right" };
    default:
      return { thickness: 0.032, openRisers: false };
  }
}

/** Stored or typed parameters, made whole and kept in range. */
export function readStairParams(raw: Record<string, unknown>, ctx: KitContext): StairParams {
  return readParams({ sections: STAIR_SECTIONS }, raw, stairDefaults(ctx) as unknown as KitParams) as unknown as StairParams;
}
