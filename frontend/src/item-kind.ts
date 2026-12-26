// What an item is, whatever model it wears (#816): a bin, a car or a washing machine from a pack takes the settings of
// its kind in the plan, so everything that asks "is this a bin?" asks here and not for the built-in type. No Lit.

import type { Furniture } from "./model.ts";
import { type PackItemInfo, packInfo } from "./packs.ts";

/** The kinds that a built-in type and a pack item share. Every other type is its own kind. */
export type SharedKind = "waste_bin" | "mailbox" | "washer" | "dryer" | "dishwasher" | "fridge" | "car";

const BIN_FAMILIES = new Set(["wheelie_bin", "recycling_box", "food_caddy"]);
// a bin that is collected; the pedal bin in the bathroom and the shredder are tagged "bin" as well
const BIN_TAGS = new Set(["bin", "wheelie bin", "recycling box", "kerbside box", "food caddy", "bin day"]);
const NO_BIN = /pedal|kitchen bin|bathroom bin|shredder|laundry|toy|bread|pull.?out/;
const MAIL_TAGS = new Set(["mailbox", "letterbox", "letter box", "post box", "postbox", "parcel box"]);

function packKind(info: PackItemInfo): SharedKind | null {
  if (info.vehicle) return "car";
  const family = info.family ?? "";
  const tags = (info.tags ?? []).map((t) => t.toLowerCase());
  const tagged = (...names: string[]) => names.some((n) => tags.includes(n));
  if (info.electric) {
    // the smart parcel box runs on power
    if (tags.some((t) => MAIL_TAGS.has(t))) return "mailbox";
    if (/dishwasher/.test(family) || tagged("dishwasher")) return "dishwasher";
    // before the dryer: a washer dryer is tagged with both
    if (/(^|_)(washing_machine|washer_dryer)$/.test(family) || tagged("washing machine", "washer")) return "washer";
    if (/(^|_)tumble_dryer$/.test(family) || tagged("tumble dryer", "clothes dryer")) return "dryer";
    if (/(^|_)(fridge|freezer|wine_cooler)$/.test(family) || tagged("fridge", "freezer", "refrigerator", "drinks fridge", "wine fridge")) return "fridge";
    return null;
  }
  if (BIN_FAMILIES.has(family) || (tags.some((t) => BIN_TAGS.has(t)) && ![family, ...tags].some((t) => NO_BIN.test(t)))) return "waste_bin";
  return tags.some((t) => MAIL_TAGS.has(t)) ? "mailbox" : null;
}

/** (Kept per pack item object: asked for every item on every 3D sync; new packs bring new objects.) */
const known = new WeakMap<object, SharedKind | null>();

/** The kind of an item by its type: "washer" for the built-in washing machine and for one from a pack. */
export function itemKind(type: string): string {
  if (type === "fridge_smart") return "fridge";
  const info = packInfo(type);
  if (!info) return type;
  let kind = known.get(info);
  if (kind === undefined) known.set(info, (kind = packKind(info)));
  return kind ?? type;
}

/** A washing machine, dryer or dishwasher: it runs a programme, has a time left and is finished at some moment. */
export function runsProgramme(type: string): boolean {
  const kind = itemKind(type);
  return kind === "washer" || kind === "dryer" || kind === "dishwasher";
}

/** Whether a link of the plan names something. */
export const linkedRef = (id: unknown): id is string => typeof id === "string" && id !== "" && id !== "none";

/** A car with readings: a parking spot with a car's data, or a car that stands there itself and is linked. */
export function isLinkedCar(f: Pick<Furniture, "type" | "car" | "entity">): boolean {
  return f.type === "parking" ? !!f.car : itemKind(f.type) === "car" && (Object.values(f.car ?? {}).some(linkedRef) || linkedRef(f.entity));
}

/** Where the light of a car is drawn: on the car that stands in the spot, or on the item that is the car. */
export const carBody = (f: Pick<Furniture, "id" | "type">): string => (f.type === "parking" ? `${f.id}:vehicle` : f.id);

/** What tells that post lies in a mailbox. A parcel box can be linked to its lock or its battery instead: then it is a device. */
export function isLinkedMailbox(f: Pick<Furniture, "type" | "entity" | "mailbox_door">): boolean {
  if (itemKind(f.type) !== "mailbox") return false;
  return !packInfo(f.type)?.electric || linkedRef(f.mailbox_door) || (linkedRef(f.entity) && /^(binary_sensor|input_boolean|counter|input_number)\./.test(f.entity));
}
