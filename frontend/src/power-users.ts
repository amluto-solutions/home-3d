// "What uses power now" (#810): the largest users of the house with their watts, then the rest, so that the list adds up
// to the total. A plug behind a measured circuit is counted once: the circuit shows what is left without it. The car's
// charger, the battery and the sources are not the house's own use and stand apart. Pure code, in watts.

import { isCharger, isChargerClamp } from "./devices.ts";
import { dashboardName, type DashboardDevice } from "./energy-names.ts";
import { readPower, type Consumer, type EnergySummary } from "./energy.ts";
import { translate, type I18nKey } from "./i18n.ts";
import type { Building } from "./model.ts";
import { cleanName, planName } from "./names.ts";
import { energyRole } from "./packs.ts";
import { roomAt } from "./person-dots.ts";
import type { HomeAssistant } from "./types.ts";

export interface PowerUser {
  /** The device to show; for a circuit its sensor. */
  id: string;
  name: string;
  room: string;
  watts: number;
}

export interface PowerNow {
  /** What the house itself uses, without the car; null: nothing tells it. */
  house: number | null;
  users: PowerUser[];
  /** The house's use that no listed user explains; null: unknown or nothing. */
  rest: number | null;
  /** The car charger(s), when they work. */
  car: number;
}

/** Below this a device only waits (W). */
export const LEAST_WATTS = 5;

const SOURCE = /\b(battery|batteries|power ?wall|inverter|solar|pv|grid|mains|meter|whole house|house (load|power|consumption)|total)\b/i;
/** What a machine tells of one of its parts: the plug that feeds the machine counts it already. */
const PART = /\b(cpu|gpu|processor|package|dram|psu)( package| socket| \d+)* (power|watts?|wattage)\b/i;
/** A battery's sensor counts what its cells take or give; its cable carries so much more while it charges, and less while it gives. */
const BATTERY_LOSS = 0.09;
/** Less than this into or out of the battery moves no circuit (W). */
const BATTERY_LEAST = 100;

export function powerUsers(hass: HomeAssistant, b: Building, all: readonly Consumer[], summary: EnergySummary | null, limit = 5, dashboard: readonly DashboardDevice[] | null = null): PowerNow {
  const spoken = (id: string) => `${hass.states[id]?.attributes.friendly_name ?? ""} ${id.replace(/[._]/g, " ")}`;
  // a plug that is called after what hangs on it stays
  const consumers = all.filter((c) => c.id.startsWith("switch.") || !PART.test(spoken(c.powerEntity)));
  // the battery hangs on a circuit like a plug does: its charge is not the house's use
  const cells = b.floors.flatMap((f) => (f.furniture ?? []).filter((i) => energyRole(i.type) === "home_battery" && i.circuit && i.circuit !== "none").map((i) => ({ circuit: i.circuit!, floorId: f.id })))[0];
  const cable = cells?.circuit ?? null;
  const battery = summary ? (batteryNow(summary, !!b.energy.consumption) ?? 0) : 0;
  const takes = battery < -BATTERY_LEAST ? -battery * (1 + BATTERY_LOSS) : 0;
  const gives = battery > BATTERY_LEAST ? battery / (1 + BATTERY_LOSS) : 0;

  // a circuit whose own channel is not in the plan still measures the plugs that name it
  const listed: Consumer[] = [...consumers];
  const sensors = new Set(consumers.map((c) => c.powerEntity));
  for (const c of [...consumers, ...(cells ? [cells] : [])]) {
    if (!c.circuit || sensors.has(c.circuit)) continue;
    const w = readPower(hass.states[c.circuit]);
    if (w === null) continue;
    sensors.add(c.circuit);
    listed.push({ id: c.circuit, powerEntity: c.circuit, floorId: c.floorId, x: NaN, z: NaN, power: Math.max(0, w) });
  }
  const total = b.energy.consumption;
  // a charger in the plan knows the car: what else its integration measures is no second car
  const platform = (id: string) => hass.entities?.[id]?.platform ?? "";
  const boxes = new Set(listed.filter((c) => c.wallbox).flatMap((c) => [platform(c.id), platform(c.powerEntity)]).filter(Boolean));
  const named = (c: Consumer) => !c.wallbox && (isCharger(hass, c.id) || isCharger(hass, c.powerEntity));
  const clamp = (c: Consumer) => !c.wallbox && (isChargerClamp(hass, c.powerEntity) || (named(c) && boxes.has(platform(c.powerEntity))));
  const isCar = (c: Consumer) => !!c.wallbox || (named(c) && !clamp(c));
  const isSource = (c: Consumer) =>
    c.powerEntity === total || c.id === total || clamp(c) || ((SOURCE.test(spoken(c.powerEntity)) || SOURCE.test(cleanName(hass, c.id))) && c.powerEntity !== cable && !listed.some((x) => x.circuit === c.powerEntity));
  // the car's charger may hang on a circuit: it is taken off there like every other user
  const inside = new Map<string, number>();
  for (const c of listed) if (c.circuit && c.circuit !== c.powerEntity && !clamp(c)) inside.set(c.circuit, (inside.get(c.circuit) ?? 0) + c.power);
  let car = 0;
  const rows: { c: Consumer; raw: number; watts: number; less: number }[] = [];
  for (const c of listed) {
    if (isCar(c)) car += c.power;
    else if (!isSource(c)) {
      const less = inside.get(c.powerEntity) ?? 0;
      rows.push({ c, raw: readPower(hass.states[c.powerEntity]) ?? c.power, watts: Math.max(0, c.power - less), less });
    }
  }
  // from the balance the car is in the total; an own sensor for the house is what its owner says it is
  const said = summary?.consumption ?? null;
  const whole = said === null ? null : total ? said : Math.max(0, said - car);
  const sum = () => rows.reduce((n, r) => n + r.watts, 0);

  let fed = cable ? rows.find((r) => r.c.powerEntity === cable) : undefined;
  if (!cable && whole !== null) {
    // nobody named the battery's circuit, but the numbers give it away: more than the house, or less than nothing
    if (takes && (rows.some((r) => r.watts > whole) || sum() > whole * 1.1)) fed = rows.filter((r) => r.watts >= takes * 0.9).sort((x, y) => x.watts - y.watts)[0];
    else if (gives) fed = rows.find((r) => r.raw < -BATTERY_LEAST);
  }
  if (fed && (takes || gives)) {
    const room = whole === null ? Infinity : Math.max(0, whole - (sum() - fed.watts));
    // while it gives, the circuit reads its use less what the battery brings; a clamp without a sign reads the difference
    const plain = fed.raw + gives - fed.less;
    const own = takes ? fed.raw - fed.less - takes : plain <= room * 1.1 ? plain : gives - Math.abs(fed.raw) - fed.less;
    // the loss is a guess: what is left is never more than the house has left
    fed.watts = Math.min(room, Math.max(0, own));
    fed.less = Math.max(fed.less, takes, gives);
  }
  // sensors report at different moments: no row is more than the house
  if (whole !== null) for (const r of rows) r.watts = Math.min(r.watts, whole);

  const users: (PowerUser & { part: boolean })[] = [];
  for (const { c, watts, less } of rows) {
    if (watts < LEAST_WATTS) continue;
    const floor = b.floors.find((f) => f.id === c.floorId);
    // a circuit is measured in the fuse box: that room says nothing
    const room = floor && Number.isFinite(c.x) && !c.id.startsWith("sensor.") ? (roomAt(floor, [c.x, c.z])?.name ?? "") : "";
    // the plan's name, else the one of the Energy dashboard, else the device's own
    const own = planName(b, c.id) ?? dashboardName(hass, dashboard, c.id, c.powerEntity);
    const name = cleanName(hass, c.id, { plan: b, room, own });
    users.push({ id: c.id, name, room: name.toLowerCase().includes(room.toLowerCase()) ? "" : room, watts, part: less >= LEAST_WATTS });
  }
  users.sort((x, y) => y.watts - x.watts || x.name.localeCompare(y.name));
  const top = users.slice(0, limit);
  const house = whole ?? (users.length ? users.reduce((n, u) => n + u.watts, 0) : null);
  const rest = house === null ? null : house - top.reduce((n, u) => n + u.watts, 0);
  return {
    house,
    users: top.map(({ part, ...u }) => (part ? { ...u, name: translate(hass, "power_part", { name: u.name }) } : u)),
    rest: rest !== null && rest >= LEAST_WATTS ? rest : null,
    car,
  };
}

/** The battery's power (W, + = it gives): its sensor, else what the others leave over when a charge says that there is one. */
export function batteryNow(e: EnergySummary, consumptionKnown: boolean): number | null {
  if (e.battery !== null) return e.battery;
  // without its own reading only a measured use of the house tells what is missing
  if (e.soc === null || !consumptionKnown || e.consumption === null || e.grid === null) return null;
  const left = e.consumption - e.grid - (e.solar ?? 0);
  // three sensors that report at different moments never add up to the watt
  return Math.abs(left) < Math.max(60, e.consumption * 0.08) ? 0 : left;
}

const EMPTY = 10;
const FULL = 98;
/** Less than this over the meter is nothing (W). */
const IDLE = 50;

/** The one sentence that says where the power comes from; the numbers stand under it: "All of it comes from the grid, the battery is empty". */
export function powerSentence(hass: HomeAssistant, e: EnergySummary, battery: number | null): string {
  const t = (k: I18nKey) => translate(hass, k);
  const sun = (e.solar ?? 0) > IDLE;
  if (e.grid === null) return sun ? t("power_sun") : "";
  const gives = battery !== null && battery > IDLE;
  if (e.grid > IDLE) return t(battery !== null && battery < -IDLE ? "power_buys_charge" : gives ? "power_buys_battery" : sun ? "power_buys_part" : e.soc !== null && e.soc <= EMPTY ? "power_buys_empty" : "power_buys");
  if (e.grid < -IDLE) return t(e.soc !== null && e.soc >= FULL ? "power_sells_full" : "power_sells");
  return t(gives ? (sun ? "power_own_both" : "power_own_battery") : sun ? "power_own_sun" : "power_own");
}

/** What the battery does now: "gives 600 W"; "" when it rests. */
export function batteryWord(hass: HomeAssistant, battery: number | null, watts: (w: number) => string): string {
  if (battery === null || Math.abs(battery) <= IDLE) return "";
  return translate(hass, battery > 0 ? "power_gives" : "power_takes", { w: watts(Math.abs(battery)) });
}
