// The Zigbee and Thread mesh map (#625): the networks as one graph of nodes and links, read from Home Assistant's own
// websocket answers (ZHA's `zha/devices` with each device's neighbour table; Matter's `matter/network_topology` for the
// Thread network, border routers included), and placed on the plan through the device registry: a node is on the plan
// when an entity of its Home Assistant device is. Pure code, no DOM and no three.js: the layer's chunk
// (components/mesh-panel.ts) reads the networks and draws what this works out.

import type { HomeAssistant } from "./types.ts";

export type MeshNet = "zigbee" | "thread";
export type MeshRole = "coordinator" | "border_router" | "router" | "end_device" | "unknown";
export type MeshStrength = "strong" | "medium" | "weak" | "unknown";

export interface MeshNode {
  /** "z:<ieee>" or "t:<topology id>". */
  key: string;
  net: MeshNet;
  role: MeshRole;
  /** The name the network gives it (the Home Assistant device's name is preferred where there is one). */
  name: string;
  /** Its Home Assistant device (null: none, e.g. an OpenThread border router or a device of another controller). */
  device: string | null;
  available: boolean;
  /** Zigbee: the device's own last LQI (0-255), where known. */
  lqi: number | null;
}

export interface MeshLink {
  a: string;
  b: string;
  net: MeshNet;
  strength: MeshStrength;
  /** The better of the two directions, where known: LQI (0-255) and RSSI (dBm). */
  lqi: number | null;
  rssi: number | null;
}

export interface MeshGraph {
  nodes: MeshNode[];
  links: MeshLink[];
  /** The networks that could not be read, with Home Assistant's reason ("not_found": the integration is not set up). */
  errors: { net: MeshNet; code: string }[];
  /** When it was read (epoch ms). */
  at: number;
}

/** One device of ZHA's `zha/devices` answer (the fields the map reads). */
export interface ZhaDevice {
  ieee: string;
  name?: string | null;
  user_given_name?: string | null;
  device_type?: string | null;
  available?: boolean | null;
  lqi?: number | string | null;
  rssi?: number | string | null;
  device_reg_id?: string | null;
  neighbors?: { ieee: string; lqi?: number | string | null; relationship?: string | null; device_type?: string | null }[] | null;
}

/** Matter's `matter/network_topology` answer (Home Assistant 2026.10+, the fields the map reads). */
export interface MatterTopology {
  collected_at?: number;
  nodes: {
    id: string;
    kind: string;
    network_type: string;
    ha_device_id?: string | null;
    role?: string | null;
    available?: boolean | null;
    ext_address?: string | null;
    vendor_name?: string | null;
    model_name?: string | null;
    host_name?: string | null;
  }[];
  connections: {
    source: string;
    target: string;
    network: string;
    strength?: string | null;
    source_to_target?: { lqi?: number | null; rssi?: number | null } | null;
    target_to_source?: { lqi?: number | null; rssi?: number | null } | null;
  }[];
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() ? Number(v) : typeof v === "number" ? v : Number.NaN;
  return Number.isFinite(n) ? n : null;
};

/** The strength of a Zigbee link from its LQI (0-255): 170 and up strong, 85 and up medium, below weak; 0 is not known. */
export function zigbeeStrength(lqi: number | null): MeshStrength {
  if (lqi === null || lqi <= 0) return "unknown";
  return lqi >= 170 ? "strong" : lqi >= 85 ? "medium" : "weak";
}

/** The better of two values (null: not known). */
const best = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.max(a, b));
const RANK: Record<MeshStrength, number> = { unknown: 0, weak: 1, medium: 2, strong: 3 };

/** A link between two nodes, once per pair (the better report of the two ends wins). */
function addLink(links: Map<string, MeshLink>, link: MeshLink): void {
  const [a, b] = link.a < link.b ? [link.a, link.b] : [link.b, link.a];
  const key = `${a}|${b}`;
  const had = links.get(key);
  if (!had) {
    links.set(key, { ...link, a, b });
    return;
  }
  had.lqi = best(had.lqi, link.lqi);
  had.rssi = best(had.rssi, link.rssi);
  if (RANK[link.strength] > RANK[had.strength]) had.strength = link.strength;
}

const ZHA_ROLE: Record<string, MeshRole> = { Coordinator: "coordinator", Router: "router", EndDevice: "end_device" };

/** The Zigbee network from ZHA's devices and their neighbour tables (a child that left its parent is no link). */
export function zigbeeGraph(devices: ZhaDevice[]): { nodes: MeshNode[]; links: MeshLink[] } {
  const known = new Set(devices.map((d) => d.ieee));
  const nodes: MeshNode[] = devices.map((d) => ({
    key: `z:${d.ieee}`,
    net: "zigbee",
    role: ZHA_ROLE[d.device_type ?? ""] ?? "unknown",
    name: d.user_given_name || d.name || d.ieee,
    device: d.device_reg_id ?? null,
    available: d.available !== false,
    lqi: num(d.lqi),
  }));
  const links = new Map<string, MeshLink>();
  for (const d of devices)
    for (const n of d.neighbors ?? []) {
      if (!known.has(n.ieee) || n.ieee === d.ieee || n.relationship === "Previous_Child") continue;
      const lqi = num(n.lqi);
      addLink(links, { a: `z:${d.ieee}`, b: `z:${n.ieee}`, net: "zigbee", strength: zigbeeStrength(lqi), lqi, rssi: null });
    }
  return { nodes, links: [...links.values()] };
}

const THREAD_ROLE: Record<string, MeshRole> = { leader: "router", router: "router", reed: "end_device", end_device: "end_device", sleepy_end_device: "end_device" };
const STRENGTHS = new Set<string>(["strong", "medium", "weak"]);

/** The Thread network from Matter's topology: its Thread nodes (border routers first in rank) and the links between them. */
export function threadGraph(topology: MatterTopology): { nodes: MeshNode[]; links: MeshLink[] } {
  const nodes: MeshNode[] = topology.nodes
    .filter((n) => n.network_type === "thread")
    .map((n) => ({
      key: `t:${n.id}`,
      net: "thread",
      role: n.kind === "border_router" ? "border_router" : (THREAD_ROLE[n.role ?? ""] ?? "unknown"),
      name: [n.vendor_name, n.model_name].filter(Boolean).join(" ") || n.host_name || n.ext_address || n.id,
      device: n.ha_device_id ?? null,
      available: n.available !== false,
      lqi: null,
    }));
  const known = new Set(nodes.map((n) => n.key));
  const links = new Map<string, MeshLink>();
  for (const c of topology.connections) {
    const a = `t:${c.source}`;
    const b = `t:${c.target}`;
    if (c.network !== "thread" || a === b || !known.has(a) || !known.has(b)) continue;
    const strength = STRENGTHS.has(c.strength ?? "") ? (c.strength as MeshStrength) : "unknown";
    addLink(links, {
      a,
      b,
      net: "thread",
      strength,
      lqi: best(num(c.source_to_target?.lqi), num(c.target_to_source?.lqi)),
      rssi: best(num(c.source_to_target?.rssi), num(c.target_to_source?.rssi)),
    });
  }
  return { nodes, links: [...links.values()] };
}

/** Home Assistant's websocket error code of a failed read ("not_found": the command is unknown, the integration is not set up). */
const codeOf = (err: unknown): string => (err && typeof err === "object" && "code" in err && typeof err.code === "string" ? err.code : "failed");

/**
 * Both networks read from Home Assistant (admins only: both commands need an admin). A network whose integration is not
 * set up is left out without a word; any other failure is noted in `errors`. `refresh` asks the Matter server to read
 * the Thread network anew (ZHA scans its own on a schedule).
 */
export async function readMesh(hass: HomeAssistant, refresh = false, now = Date.now()): Promise<MeshGraph> {
  const errors: MeshGraph["errors"] = [];
  const [zha, matter] = await Promise.all([
    hass.callWS<ZhaDevice[]>({ type: "zha/devices" }).catch((err: unknown) => {
      if (codeOf(err) !== "unknown_command") errors.push({ net: "zigbee", code: codeOf(err) });
      return [] as ZhaDevice[];
    }),
    hass.callWS<MatterTopology>({ type: "matter/network_topology", ...(refresh ? { refresh: true } : {}) }).catch((err: unknown) => {
      if (codeOf(err) !== "unknown_command") errors.push({ net: "thread", code: codeOf(err) });
      return null;
    }),
  ]);
  const z = zigbeeGraph(Array.isArray(zha) ? zha : []);
  const t = matter && Array.isArray(matter.nodes) ? threadGraph({ nodes: matter.nodes, connections: Array.isArray(matter.connections) ? matter.connections : [] }) : { nodes: [], links: [] };
  // the Home Assistant device's own name where there is one (a user's name for it first)
  const nodes = [...z.nodes, ...t.nodes].map((n) => {
    const dev = n.device ? hass.devices?.[n.device] : undefined;
    const name = dev?.name_by_user || dev?.name;
    return name ? { ...n, name } : n;
  });
  return { nodes, links: [...z.links, ...t.links], errors, at: now };
}

/** Where a placed device stands: on its floor, in the floor's own coordinates (y above the floor). */
export interface MeshSpot {
  entity: string;
  floorId: string;
  x: number;
  y: number;
  z: number;
}

export interface PlacedLink extends MeshLink {
  from: MeshSpot;
  to: MeshSpot;
}

export interface MeshPlacement {
  /** The spot of each node on the plan. */
  spots: Map<string, MeshSpot>;
  /** The links with both ends on the plan. */
  links: PlacedLink[];
  /** The nodes that are not on the plan (hubs first, then by name). */
  notPlaced: MeshNode[];
  /** Placed nodes with a weak link (the worst first): worth a repeater nearby. */
  weak: { node: MeshNode; spot: MeshSpot; link: MeshLink }[];
  counts: Record<MeshNet, { nodes: number; placed: number; links: number; down: number }>;
}

const HUB_FIRST: Record<MeshRole, number> = { coordinator: 0, border_router: 0, router: 1, end_device: 2, unknown: 3 };

/**
 * The graph on the plan: a node stands where an entity of its Home Assistant device is placed (the first one met).
 * `markers` are the placed devices of the 3D view (entity id, floor and spot).
 */
export function placeMesh(graph: MeshGraph, markers: Iterable<{ id: string; floorId: string; x: number; y: number; z: number }>, hass: Pick<HomeAssistant, "entities">): MeshPlacement {
  const byDevice = new Map<string, MeshSpot>();
  for (const m of markers) {
    const device = hass.entities?.[m.id]?.device_id;
    if (device && !byDevice.has(device)) byDevice.set(device, { entity: m.id, floorId: m.floorId, x: m.x, y: m.y, z: m.z });
  }
  const spots = new Map<string, MeshSpot>();
  const nodes = new Map(graph.nodes.map((n) => [n.key, n]));
  const counts: MeshPlacement["counts"] = { zigbee: { nodes: 0, placed: 0, links: 0, down: 0 }, thread: { nodes: 0, placed: 0, links: 0, down: 0 } };
  const notPlaced: MeshNode[] = [];
  for (const n of graph.nodes) {
    const c = counts[n.net];
    c.nodes++;
    if (!n.available) c.down++;
    const spot = n.device ? byDevice.get(n.device) : undefined;
    if (spot) {
      spots.set(n.key, spot);
      c.placed++;
    } else notPlaced.push(n);
  }
  notPlaced.sort((a, b) => a.net.localeCompare(b.net) || HUB_FIRST[a.role] - HUB_FIRST[b.role] || a.name.localeCompare(b.name));
  const links: PlacedLink[] = [];
  const weakOf = new Map<string, MeshLink>();
  for (const l of graph.links) {
    counts[l.net].links++;
    const from = spots.get(l.a);
    const to = spots.get(l.b);
    if (from && to) links.push({ ...l, from, to });
    if (l.strength !== "weak") continue;
    // the weak end is the one that is not a hub: a coordinator is not the device to move
    for (const k of [l.a, l.b]) {
      const n = nodes.get(k);
      if (!n || !spots.has(k) || n.role === "coordinator" || n.role === "border_router") continue;
      const had = weakOf.get(k);
      if (!had || (l.lqi ?? 0) < (had.lqi ?? 0)) weakOf.set(k, l);
    }
  }
  // a node with a good link besides its weak one is fine
  for (const l of graph.links) if (l.strength === "strong" || l.strength === "medium") for (const k of [l.a, l.b]) weakOf.delete(k);
  const weak = [...weakOf].map(([k, link]) => ({ node: nodes.get(k)!, spot: spots.get(k)!, link })).sort((a, b) => (a.link.lqi ?? 0) - (b.link.lqi ?? 0) || a.node.name.localeCompare(b.node.name));
  return { spots, links, notPlaced, weak, counts };
}

/** The colour of a link's strength (0-1 RGB): green, amber, red, and grey where it is not known. */
export const STRENGTH_COLOURS: Record<MeshStrength, [number, number, number]> = {
  strong: [0.2, 0.86, 0.47],
  medium: [1, 0.72, 0.18],
  weak: [1, 0.33, 0.38],
  unknown: [0.62, 0.66, 0.72],
};

/** The colour of a node's ring: the hubs gold (Zigbee) or violet (Thread), routers cyan, end devices white; red while down. */
export function nodeColour(n: Pick<MeshNode, "role" | "net" | "available">): [number, number, number] {
  if (!n.available) return [1, 0.33, 0.38];
  if (n.role === "coordinator" || n.role === "border_router") return n.net === "thread" ? [0.72, 0.52, 1] : [1, 0.8, 0.25];
  if (n.role === "router") return [0.3, 0.85, 1];
  return [0.92, 0.94, 0.97];
}

/** The text of what a placed map draws, to redraw only when it changes. */
export function placementSig(p: MeshPlacement, nodes: MeshNode[]): string {
  const ns = nodes.filter((n) => p.spots.has(n.key)).map((n) => {
    const s = p.spots.get(n.key)!;
    return [n.key, n.role, n.available, s.floorId, s.x, s.y, s.z];
  });
  return JSON.stringify([ns, p.links.map((l) => [l.a, l.b, l.strength])]);
}
