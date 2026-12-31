// Everything the 3D view and the plan need to show the power flow (#871), loaded when it is switched on: the cables with
// their watts and sources, the points that carry a label, the key, and what is missing in a home where nothing can flow.

import { isOutage } from "./outage.ts";
import { boardName, partName } from "./board-names.ts";
import { openBoards } from "./boards.ts";
import type { Consumer, EnergySummary } from "./energy.ts";
import { readPower } from "./energy.ts";
import { meterKind, type MeterToday } from "./energy-meters.ts";
import type { DashboardDevice } from "./energy-names.ts";
import { flowPlan, gridPoint, devicesOf, fieldStart, heightOf, type FlowPlan } from "./energy-routes.ts";
import { agreed, type Sums } from "./fit-power.ts";
import { boardSums, type BoardPart } from "./power-balance.ts";
import { dressCables, type Dressed, type Exit } from "./flow-pieces.ts";
import { FLOW_IDLE, flowGap, flowKey, flowUsers, meterRows, type BoardRow, type FlowGap, type FlowPoint, type FlowUser, type KeyRow } from "./flow-view.ts";
import { carSensor, realUsers } from "./house-use.ts";
import { translate } from "./i18n.ts";
import type { Building } from "./model.ts";
import { furnitureName } from "./furniture-names.ts";
import { LEAST_WATTS } from "./power-users.ts";
import { roomAt } from "./person-dots.ts";
import type { HomeAssistant } from "./types.ts";
import { wireEnds, type WireEnd } from "./wire-ends.ts";

export { FlowCables } from "./viewer/flow-cables.ts";

/** Batteries this near to one another speak with one voice (m). */
const TOGETHER = 2.5;
/** An open room says of so many cables where they lead. */
const EXITS = 4;

export interface FlowInputs {
  hass: HomeAssistant;
  b: Building;
  consumers: Consumer[];
  summary: EnergySummary;
  battery: { floorId: string; x: number; z: number } | null;
  fieldPower: Map<string, number>;
  devicePower: ReadonlyMap<string, number>;
  /** The devices of Home Assistant's Energy dashboard, for their names. */
  named: readonly DashboardDevice[] | null;
  /** Gas and water today. */
  meters?: readonly MeterToday[];
  /** The open floor and room: they show their own cables. */
  floorId: string | null;
  roomId: string | null;
}

/** A point as the viewer's anchors take it. */
export interface FlowAnchor {
  p: [number, number, number];
  floorId: string;
  size: number;
  roof: boolean;
  views: "all";
  room?: string | null;
  plan: true;
  /** It stands on a cable beside others (cable-lanes.ts). */
  lane?: readonly [number, number];
}

export interface FlowScene {
  gap: FlowGap | null;
  pieces: (Dressed & { color: [number, number, number] })[];
  points: FlowPoint[];
  anchors: FlowAnchor[];
  rows: KeyRow[];
  /** The ends whose energy sensors tell today's kWh. */
  wires: WireEnd[];
  /** Consumer units nobody has set up yet. */
  unset: { id: string; name: string }[];
  /** The floors where power is seen to run, a cable on its way included. */
  live: string[];
}

export function flowScene(input: FlowInputs): FlowScene {
  const { hass, b, summary } = input;
  // what is no user has no cable
  const consumers = realUsers(hass, b, input.consumers);
  const plan = flowPlan({ building: b, consumers, summary, battery: input.battery, fieldPower: input.fieldPower, devicePower: input.devicePower, read: (id, invert) => readPower(hass.states[id], invert), carSensor: carSensor(hass, b) });
  const gap = flowGap(!!plan, summary, consumers);
  if (gap || !plan) return { gap: gap ?? "meter", pieces: [], points: [], anchors: [], rows: [], wires: [], unset: [], live: [] };
  // what the figures say adds up, and the same power has the same figure at every place
  const { sums, boards: lists } = boardSums(plan, b, summary);
  const rows = flowKey(hass, b, agreed(summary), plan.use.house);
  const out = isOutage(hass.states[b.settings.outage_entity ?? ""]) ? rows.find((r) => r.source === "grid") : null;
  if (out) (out.label = translate(hass, "power_outage")), delete out.short;
  const meters = meterRows(hass, input.meters ?? []);
  rows.push(...meters);
  const points: FlowPoint[] = [];
  const anchors: FlowAnchor[] = [];
  const at = (point: FlowPoint, floorId: string, x: number, y: number, z: number, more: Partial<FlowAnchor> = {}) => {
    const floor = b.floors.find((f) => f.id === floorId);
    if (!floor) return;
    points.push(point);
    anchors.push({ p: [x, floor.elevation + y, z], floorId, size: 1, roof: false, views: "all", room: roomAt(floor, [x, z])?.id ?? null, plan: true, ...more });
  };
  sources(input, plan, rows, sums, at);
  const users = flowUsers(hass, b, consumers, summary, input.named, input);
  const boards = boardLists(input, plan, users, lists);
  const hangs = new Map(consumers.map((c) => [c.id, c.y ?? 0]));
  for (const u of users) at({ kind: "user", key: u.id, ...u }, u.floorId, u.x, Math.max(0.05, hangs.get(u.id) ?? 0), u.z, { room: u.roomId });
  const { pieces, exits } = dressCables(b, plan.segments, input);
  for (const board of plan.boards) at({ kind: "board", key: `board:${board.id}`, name: boardName(hass, b, board.id), floorId: board.floorId, many: plan.boards.length > 1, ...boards.get(board.id)! }, board.floorId, board.x, heightOf(board.item), board.z);
  // what runs through an inverter: in on one side, out on the other
  for (const n of plan.nodes) {
    const inv = plan.inverters.find((x) => x.id === n.id)!;
    const watts = Math.max(n.sun + Math.max(0, n.battery), -n.battery);
    if (watts >= FLOW_IDLE) at({ kind: "inverter", key: `inverter:${inv.id}`, name: b.floors.flatMap((f) => f.furniture).find((f) => f.id === inv.id)?.name?.trim() || furnitureName(hass, inv.type), watts: Math.abs(sums.as(watts)) }, inv.floorId, inv.x, heightOf(inv), inv.z);
  }
  // the feed says between which boards it runs, and which way
  for (const board of plan.boards) {
    const feed = plan.tree.boards.get(board.id)!.feed;
    if (!board.parent || Math.abs(feed) < LEAST_WATTS) continue;
    const long = (s: Dressed) => Math.hypot(s.b[0] - s.a[0], s.b[2] - s.a[2]);
    const mine = pieces.filter((s) => s.cable === `feed:${board.id}`);
    const on = mine.reduce((best: Dressed | null, s) => (!best || long(s) > long(best) ? s : best), null);
    if (!on) continue;
    const [from, to] = feed > 0 ? [board.parent, board.id] : [board.id, board.parent];
    const mid = [0, 1, 2].map((i) => (on.a[i]! + on.b[i]!) / 2);
    at({ kind: "feed", key: `feed:${board.id}`, name: `${boardName(hass, b, from)} → ${boardName(hass, b, to)}`, watts: Math.abs(sums.as(feed)), from: `board:${from}`, to: `board:${to}` }, on.floorId, mid[0]!, mid[1]!, mid[2]!, { lane: [((on.oa?.[0] ?? 0) + (on.ob?.[0] ?? 0)) / 2, ((on.oa?.[1] ?? 0) + (on.ob?.[1] ?? 0)) / 2] });
  }
  // a floor the sun's cable only comes through has its sign too, where the cable reaches it
  const sun = points.findIndex((p) => p.kind === "source" && p.source === "solar");
  if (input.floorId && sun >= 0 && anchors[sun]!.floorId !== input.floorId) {
    const first = pieces.filter((s) => s.cable.startsWith("solar:") && s.floorId === input.floorId).sort((p, q) => p.dist - q.dist)[0];
    const elevation = b.floors.find((f) => f.id === input.floorId)?.elevation ?? 0;
    if (first) anchors[sun] = { ...anchors[sun]!, p: [first.a[0], elevation + first.a[1], first.a[2]], floorId: input.floorId, roof: false, ...(first.oa ? { lane: first.oa } : {}) };
  }
  // a gas or water meter that stands in the plan says today's use where it stands
  for (const m of input.meters ?? []) {
    const on = b.floors.flatMap((f) => f.furniture.filter((x) => meterKind(x.type) === m.kind).map((x) => ({ ...x, floorId: f.id })))[0];
    if (on) at({ kind: "meter", key: `meter:${m.kind}`, meter: m.kind, name: meters.find((r) => r.source === m.kind)!.label, text: m.text, watts: 0 }, on.floorId, on.x, heightOf(on), on.z);
  }
  if (input.roomId) leads(input, plan, users, exits, sums, at);
  return {
    gap: null,
    pieces: pieces.map((s) => ({ ...s, color: [1, 1, 1] })),
    points,
    anchors,
    rows,
    wires: wireEnds(hass, consumers).filter((w) => users.some((u) => u.id === w.id)),
    unset: openBoards(b).map((i) => ({ id: i.id, name: boardName(hass, b, i.id) })),
    live: [...new Set([...pieces.map((s) => s.floorId), ...plan.boards.map((x) => x.floorId), ...users.filter((u) => u.watts >= LEAST_WATTS).map((u) => u.floorId)])],
  };
}

/** What comes into every board and what goes out, by name. */
function boardLists({ hass, b, named }: FlowInputs, plan: FlowPlan, users: readonly FlowUser[], lists: ReturnType<typeof boardSums>["boards"]): Map<string, { watts: number; from: BoardRow[]; to: BoardRow[] }> {
  const names = new Map(users.map((u) => [u.id, u.name]));
  // a circuit for one device is that device: a car charger, a heat pump
  const sole = (id: string): string | undefined => {
    const on = plan.things.filter((x) => x.circuit?.id === id && x.kind !== "rest");
    return on.length === 1 && on[0]!.kind === "device" ? on[0]!.id : undefined;
  };
  const row = (x: BoardPart): BoardRow => {
    const key = x.source ? `source:${x.source}` : x.kind === "grid" ? "source:grid" : x.kind === "board" ? `board:${x.id}` : x.kind === "circuit" ? sole(x.id) : x.kind === "device" ? x.id : undefined;
    return { name: (x.kind === "device" ? names.get(x.id) : undefined) ?? partName(hass, b, x, plan.circuits, named), watts: x.watts, ...(x.kind === "unread" ? { why: true } : {}), ...(key ? { key } : {}) };
  };
  return new Map([...lists].map(([id, x]) => [id, { watts: x.watts, from: x.from.map(row), to: x.to.map(row) }]));
}

/** In an open room: where its cables come from and where they go on to. */
function leads({ hass, b, floorId, roomId }: FlowInputs, plan: FlowPlan, users: readonly FlowUser[], exits: readonly Exit[], sums: Sums, at: Put): void {
  const said = new Map<string, { exit: Exit; name: string }>();
  const item = (id: string) => {
    const f = b.floors.flatMap((x) => x.furniture).find((x) => x.id === id);
    return f ? f.name?.trim() || furnitureName(hass, f.type) : "";
  };
  for (const exit of exits) {
    if (exit.watts < LEAST_WATTS) continue;
    const [kind, id] = [exit.cable.slice(0, exit.cable.indexOf(":")), exit.cable.slice(exit.cable.indexOf(":") + 1)];
    let name = "";
    if (kind === "feed") {
      const board = plan.boards.find((x) => x.id === id)!;
      const [from, to] = plan.tree.boards.get(id)!.feed > 0 ? [board.parent, id] : [id, board.parent];
      name = from && to ? boardName(hass, b, exit.into ? from : to) : translate(hass, "holo_grid");
    } else if (kind === "tree") {
      if (exit.into) name = boardName(hass, b, id);
      else {
        // the rooms it goes on to, the one that takes most first
        const rooms = new Map<string, number>();
        for (const u of users) if (exit.to.includes(u.id) && u.roomId !== roomId) {
          const f = b.floors.find((x) => x.id === u.floorId)!;
          const where = (u.floorId === floorId ? f.rooms.find((r) => r.id === u.roomId)?.name : f.name) || u.name;
          rooms.set(where, (rooms.get(where) ?? 0) + u.watts);
        }
        const list = [...rooms].sort((p, q) => q[1] - p[1]).map(([n]) => n);
        name = list.length > 1 ? `${list[0]} +${list.length - 1}` : (list[0] ?? "");
      }
    } else if (exit.cable === "grid") name = translate(hass, "holo_grid");
    else if (kind === "solar") name = exit.into ? translate(hass, "energy_solar") : "";
    else name = kind === "inv" && exit.into === plan.tree.inverters.get(id)!.feed < 0 ? boardName(hass, b, plan.nodes.find((i) => i.id === id)!.board) : kind === "inv" ? item(id) : translate(hass, "energy_battery");
    if (!name) continue;
    const text = `${translate(hass, exit.into ? "flow_from" : "flow_to")}: ${name}`;
    if ((said.get(text)?.exit.watts ?? 0) < exit.watts) said.set(text, { exit, name: text });
  }
  for (const { exit, name } of [...said.values()].sort((p, q) => q.exit.watts - p.exit.watts).slice(0, EXITS)) at({ kind: "exit", key: `exit:${name}`, name, watts: sums.as(exit.watts) }, exit.floorId, exit.at[0], exit.at[1], exit.at[2], { room: roomId, lane: exit.lane });
}

type Put = (point: FlowPoint, floorId: string, x: number, y: number, z: number, more?: Partial<FlowAnchor>) => void;

/** The sun at the largest field that works, the batteries (those side by side as one), the grid at the street. */
function sources({ hass, b, summary, fieldPower, battery }: FlowInputs, plan: FlowPlan, rows: readonly KeyRow[], sums: Sums, at: Put): void {
  const row = (s: KeyRow["source"]) => rows.find((r) => r.source === s && r.on);
  const sun = row("solar");
  if (sun) {
    const point: FlowPoint = { kind: "source", key: "source:solar", source: "solar", name: sun.label, watts: sun.watts ?? 0, takes: false };
    const fields = [...(b.settings.roof.solar ?? [])].sort((x, y) => (fieldPower.get(y.id) ?? 0) - (fieldPower.get(x.id) ?? 0));
    const start = fields[0] ? fieldStart(b, fields[0]) : null;
    const item = devicesOf(b, "solar")[0] ?? devicesOf(b, "inverter")[0];
    if (start) {
      const top = b.floors.filter((f) => f.elevation <= start[1] + 0.01).sort((x, y) => y.elevation - x.elevation)[0] ?? b.floors[0]!;
      at(point, top.id, start[0], start[1] - top.elevation, start[2], { roof: true, room: null });
    } else if (item) at(point, item.floorId, item.x, heightOf(item), item.z);
  }
  const bat = row("battery");
  if (bat) {
    const all = devicesOf(b, "home_battery");
    const own = all.filter((x) => Math.abs(plan.store.get(x.id) ?? 0) > FLOW_IDLE);
    // side by side, and both on the way in or out: one figure for them
    const groups: { list: (typeof all)[number][]; watts: number }[] = [];
    for (const x of own.length ? own : all.slice(0, 1)) {
      const watts: number = own.length > 1 ? sums.as(plan.store.get(x.id)!) : (bat.watts ?? 0) * (bat.takes ? -1 : 1);
      const near: (typeof groups)[number] | undefined = groups.find((g) => g.list[0]!.floorId === x.floorId && Math.hypot(g.list[0]!.x - x.x, g.list[0]!.z - x.z) < TOGETHER && Math.sign(g.watts) === Math.sign(watts));
      if (near) near.list.push(x), (near.watts += watts);
      else groups.push({ list: [x], watts });
    }
    for (const { list, watts } of groups) {
      const x = list[0]!;
      at({ kind: "source", key: list.length === all.length ? "source:battery" : `source:${x.id}`, source: "battery", name: bat.label, watts: Math.abs(sums.as(watts)), takes: watts < 0 }, x.floorId, x.x, heightOf(x), x.z);
      // the others wear the same dot: a cable's end without one looks like an arrow
      for (const o of list.slice(1)) at({ kind: "dot", key: `dot:${o.id}`, source: "battery", name: bat.label, watts: 0 }, o.floorId, o.x, heightOf(o), o.z);
    }
    if (!all.length && battery) at({ kind: "source", key: "source:battery", source: "battery", name: bat.label, watts: bat.watts ?? 0, takes: bat.takes }, battery.floorId, battery.x, 0.03, battery.z);
  }
  const grid = row("grid") ?? (isOutage(hass.states[b.settings.outage_entity ?? ""]) ? rows.find((r) => r.source === "grid") : undefined);
  const street = grid && summary.grid !== null ? gridPoint(b) : null;
  if (grid && street && plan.boards.length) at({ kind: "source", key: "source:grid", source: "grid", name: grid.label, watts: grid.watts ?? 0, takes: grid.takes }, street.floorId, street.end[0], Math.max(0.03, street.height), street.end[1], { room: null });
}

let asked: Promise<readonly DashboardDevice[] | null> | null = null;
/** The devices of the Energy dashboard, asked for once a page; a home without one has none. */
export function dashboardDevices(hass: HomeAssistant): Promise<readonly DashboardDevice[] | null> {
  asked ??= hass.callWS<{ device_consumption?: DashboardDevice[] }>({ type: "energy/get_prefs" }).then(
    (p) => p?.device_consumption ?? null,
    () => null,
  );
  return asked;
}
