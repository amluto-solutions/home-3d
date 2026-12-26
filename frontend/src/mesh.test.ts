// The Zigbee and Thread mesh map (#625): a mocked ZHA network (coordinator, routers, end devices, a stale child, a down
// device) and a mocked Matter Thread topology (border router, router, sleepy end device, a device of another controller),
// read through the websocket, placed on the plan through the device registry, and drawn; the admin-only switch; the
// layer is a chunk of its own.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { placeMesh, placementSig, readMesh, threadGraph, zigbeeGraph, zigbeeStrength, type MatterTopology, type ZhaDevice } from "./mesh.ts";
import { arcLift, arcPoint, pushArc, pushNode, Tris } from "./mesh-draw.ts";
import { viewSections, viewSetting } from "./settings/view-settings.ts";
import type { HomeAssistant } from "./types.ts";

/** ZHA's `zha/devices`: the coordinator, two routers (a plug and a bulb), three end devices, one of them down. */
export const ZHA: ZhaDevice[] = [
  {
    ieee: "00:12:4b:00:00:00:00:01",
    name: "Texas Instruments CC2652",
    device_type: "Coordinator",
    available: true,
    device_reg_id: "d_coord",
    neighbors: [
      { ieee: "00:12:4b:00:00:00:00:02", lqi: "220", relationship: "Child", device_type: "Router" },
      { ieee: "00:12:4b:00:00:00:00:03", lqi: "140", relationship: "Sibling", device_type: "Router" },
      { ieee: "00:12:4b:00:00:00:00:04", lqi: "255", relationship: "Child", device_type: "EndDevice" },
    ],
  },
  {
    ieee: "00:12:4b:00:00:00:00:02",
    name: "IKEA plug",
    user_given_name: "Kitchen plug",
    device_type: "Router",
    available: true,
    lqi: 210,
    device_reg_id: "d_plug",
    neighbors: [
      { ieee: "00:12:4b:00:00:00:00:01", lqi: "200", relationship: "Parent" },
      { ieee: "00:12:4b:00:00:00:00:05", lqi: "60", relationship: "Child" },
      // a stale entry: a child that left this router
      { ieee: "00:12:4b:00:00:00:00:06", lqi: "180", relationship: "Previous_Child" },
      // an address ZHA does not know (any more)
      { ieee: "aa:aa:aa:aa:aa:aa:aa:aa", lqi: "99", relationship: "Sibling" },
    ],
  },
  {
    ieee: "00:12:4b:00:00:00:00:03",
    name: "Hue bulb",
    device_type: "Router",
    available: true,
    device_reg_id: "d_bulb",
    neighbors: [{ ieee: "00:12:4b:00:00:00:00:06", lqi: "0", relationship: "Child" }],
  },
  { ieee: "00:12:4b:00:00:00:00:04", name: "Hall motion", device_type: "EndDevice", available: true, device_reg_id: "d_motion", neighbors: [] },
  { ieee: "00:12:4b:00:00:00:00:05", name: "Garden door", device_type: "EndDevice", available: true, device_reg_id: "d_garden" },
  { ieee: "00:12:4b:00:00:00:00:06", name: "Loft sensor", device_type: "EndDevice", available: false, device_reg_id: "d_loft" },
];

/** Matter's `matter/network_topology`: an OTBR (no HA device), a router, a sleepy lock, a Wi-Fi plug and an unknown node. */
export const MATTER: MatterTopology = {
  collected_at: 1765360000,
  nodes: [
    { id: "otbr", kind: "border_router", network_type: "thread", ha_device_id: null, role: "leader", available: true, ext_address: "f6a1c30d2b4e5f61", vendor_name: "Home Assistant", model_name: "OpenThread Border Router" },
    { id: "node-1", kind: "matter", network_type: "thread", ha_device_id: "d_nanoleaf", role: "router", available: true, vendor_name: "Nanoleaf", model_name: "Essentials A19" },
    { id: "node-2", kind: "matter", network_type: "thread", ha_device_id: "d_lock", role: "sleepy_end_device", available: true, vendor_name: "Aqara", model_name: "U100" },
    { id: "node-3", kind: "matter", network_type: "wifi", ha_device_id: "d_eve_plug", available: true },
    { id: "thread-unknown-1", kind: "thread_unknown", network_type: "thread", role: "end_device", available: true, ext_address: "40d5e6f708192a3b" },
  ],
  connections: [
    { source: "otbr", target: "node-1", network: "thread", strength: "strong", source_to_target: { lqi: 245, rssi: -42 }, target_to_source: { lqi: 230, rssi: -45 } },
    { source: "node-1", target: "otbr", network: "thread", strength: "strong" },
    { source: "node-1", target: "node-2", network: "thread", strength: "weak", source_to_target: { lqi: 84, rssi: -86 }, target_to_source: null },
    { source: "node-1", target: "thread-unknown-1", network: "thread", strength: "medium" },
    { source: "wifi-ap", target: "node-3", network: "wifi", strength: "strong" },
  ],
};

/** A house: the coordinator in the office, the plug in the kitchen, the motion sensor on the stairs (first floor), … */
function hass(calls: Record<string, () => unknown> = {}): HomeAssistant & { asked: Record<string, unknown>[] } {
  const asked: Record<string, unknown>[] = [];
  const ent = (entity_id: string, device_id: string) => [entity_id, { entity_id, device_id }];
  return {
    language: "en",
    user: { id: "u", name: "Admin", is_admin: true },
    states: {},
    entities: Object.fromEntries([
      ent("sensor.coordinator_counter", "d_coord"),
      ent("switch.kitchen_plug", "d_plug"),
      ent("sensor.kitchen_plug_power", "d_plug"),
      ent("light.hue_bulb", "d_bulb"),
      ent("binary_sensor.hall_motion", "d_motion"),
      ent("binary_sensor.garden_door", "d_garden"),
      ent("light.nanoleaf", "d_nanoleaf"),
      ent("lock.front", "d_lock"),
    ]),
    devices: { d_plug: { id: "d_plug", name: "IKEA plug", name_by_user: "Kettle plug" }, d_nanoleaf: { id: "d_nanoleaf", name: "Lounge bulb" } },
    connection: {},
    asked,
    callWS: async (msg: Record<string, unknown>) => {
      asked.push(msg);
      const call = calls[msg.type as string];
      if (!call) throw { code: "unknown_command", message: "Unknown command." };
      return call();
    },
    callService: async () => undefined,
  } as unknown as HomeAssistant & { asked: Record<string, unknown>[] };
}

const MARKERS = [
  { id: "sensor.coordinator_counter", floorId: "g", x: 9, y: 1.1, z: 6 },
  { id: "switch.kitchen_plug", floorId: "g", x: 4, y: 0.3, z: 1 },
  // a second entity of the same device: the first one met stands for it
  { id: "sensor.kitchen_plug_power", floorId: "g", x: 5, y: 0.3, z: 1 },
  { id: "light.hue_bulb", floorId: "g", x: 9.5, y: 2.3, z: 2 },
  { id: "binary_sensor.hall_motion", floorId: "f1", x: 5, y: 2.2, z: 5 },
  { id: "binary_sensor.garden_door", floorId: "g", x: 1, y: 1, z: 7 },
  { id: "light.nanoleaf", floorId: "g", x: 10, y: 2.4, z: 3 },
  { id: "lock.front", floorId: "g", x: 5.4, y: 1, z: 7.6 },
  // no entity of the registry (a lock pin of a door), and an entity without a device
  { id: "lock:front", floorId: "g", x: 0, y: 0, z: 0 },
];

test("ZHA's neighbour tables become one link per pair, by LQI, without stale or unknown entries", () => {
  const g = zigbeeGraph(ZHA);
  assert.deepEqual(g.nodes.map((n) => [n.name, n.role, n.available]), [
    ["Texas Instruments CC2652", "coordinator", true],
    ["Kitchen plug", "router", true],
    ["Hue bulb", "router", true],
    ["Hall motion", "end_device", true],
    ["Garden door", "end_device", true],
    ["Loft sensor", "end_device", false],
  ]);
  const links = new Map(g.links.map((l) => [`${l.a.slice(-2)}-${l.b.slice(-2)}`, l]));
  assert.deepEqual([...links.keys()].sort(), ["01-02", "01-03", "01-04", "02-05", "03-06"]);
  assert.equal(links.get("01-02")!.lqi, 220, "the better of the two ends");
  assert.equal(links.get("01-02")!.strength, "strong");
  assert.equal(links.get("01-03")!.strength, "medium");
  assert.equal(links.get("02-05")!.strength, "weak");
  assert.equal(links.get("03-06")!.strength, "unknown", "an LQI of 0 is not known");
  assert.equal(zigbeeStrength(170), "strong");
  assert.equal(zigbeeStrength(169), "medium");
  assert.equal(zigbeeStrength(84), "weak");
  assert.equal(zigbeeStrength(null), "unknown");
});

test("Matter's topology gives the Thread network: border router, roles, strengths, no Wi-Fi", () => {
  const g = threadGraph(MATTER);
  assert.deepEqual(g.nodes.map((n) => [n.key, n.role, n.device]), [
    ["t:otbr", "border_router", null],
    ["t:node-1", "router", "d_nanoleaf"],
    ["t:node-2", "end_device", "d_lock"],
    ["t:thread-unknown-1", "end_device", null],
  ]);
  assert.equal(g.nodes[0].name, "Home Assistant OpenThread Border Router");
  assert.equal(g.links.length, 3, "both directions are one link; the Wi-Fi one is left out");
  const weak = g.links.find((l) => l.strength === "weak")!;
  assert.deepEqual([weak.lqi, weak.rssi], [84, -86]);
  const strong = g.links.find((l) => l.strength === "strong")!;
  assert.deepEqual([strong.lqi, strong.rssi], [245, -42]);
});

test("both networks are read through the websocket; a network that is not set up is left out quietly", async () => {
  const h = hass({ "zha/devices": () => ZHA, "matter/network_topology": () => MATTER });
  const g = await readMesh(h, true, 1000);
  assert.deepEqual(h.asked, [{ type: "zha/devices" }, { type: "matter/network_topology", refresh: true }]);
  assert.equal(g.nodes.length, 10);
  assert.equal(g.links.length, 8);
  assert.deepEqual(g.errors, []);
  assert.equal(g.at, 1000);
  assert.equal(g.nodes.find((n) => n.device === "d_plug")!.name, "Kettle plug", "a user's name for the device wins");
  assert.equal(g.nodes.find((n) => n.device === "d_nanoleaf")!.name, "Lounge bulb", "the device's name");
  // ZHA only (no Matter integration)
  const zhaOnly = await readMesh(hass({ "zha/devices": () => ZHA }));
  assert.equal(zhaOnly.nodes.length, 6);
  assert.deepEqual(zhaOnly.errors, []);
  // an old Matter server, and ZHA failing
  const old = await readMesh(
    hass({
      "zha/devices": () => {
        throw { code: "home_assistant_error", message: "boom" };
      },
      "matter/network_topology": () => {
        throw { code: "not_supported", message: "old" };
      },
    }),
  );
  assert.deepEqual(old.errors, [
    { net: "zigbee", code: "home_assistant_error" },
    { net: "thread", code: "not_supported" },
  ]);
  assert.equal(old.nodes.length, 0);
});

test("the networks on the plan: placed through the device registry, links between placed ends, the rest listed", async () => {
  const h = hass({ "zha/devices": () => ZHA, "matter/network_topology": () => MATTER });
  const g = await readMesh(h);
  const p = placeMesh(g, MARKERS, h);
  assert.equal(p.spots.get("z:00:12:4b:00:00:00:00:02")!.entity, "switch.kitchen_plug", "the first entity of the device");
  assert.equal(p.spots.get("z:00:12:4b:00:00:00:00:04")!.floorId, "f1");
  assert.deepEqual(p.counts, { zigbee: { nodes: 6, placed: 5, links: 5, down: 1 }, thread: { nodes: 4, placed: 2, links: 3, down: 0 } });
  // the loft sensor is not placed: its link to the bulb does not show; the others do, one across two floors
  assert.equal(p.links.length, 5);
  assert.ok(p.links.some((l) => l.from.floorId !== l.to.floorId));
  assert.deepEqual(p.notPlaced.map((n) => [n.net, n.role, n.name]), [
    ["thread", "border_router", "Home Assistant OpenThread Border Router"],
    ["thread", "end_device", "40d5e6f708192a3b"],
    ["zigbee", "end_device", "Loft sensor"],
  ]);
  // weak only: the garden door (its one link is weak) and the lock; the coordinator end is never "the weak one"
  assert.deepEqual(p.weak.map((w) => [w.node.name, w.spot.entity, w.link.lqi]), [
    ["Garden door", "binary_sensor.garden_door", 60],
    ["Aqara U100", "lock.front", 84],
  ]);
  // the same plan and network say the same; a moved device does not
  assert.equal(placementSig(placeMesh(g, MARKERS, h), g.nodes), placementSig(p, g.nodes));
  const moved = MARKERS.map((m) => (m.id === "light.hue_bulb" ? { ...m, x: 3 } : m));
  assert.notEqual(placementSig(placeMesh(g, moved, h), g.nodes), placementSig(p, g.nodes));
});

test("the drawing: arcs over the rooms, dashed weak links, rings by role", () => {
  const a: [number, number, number] = [0, 1, 0];
  const b: [number, number, number] = [6, 1, 0];
  assert.deepEqual(arcPoint(a, b, 0), a);
  assert.deepEqual(arcPoint(a, b, 1), b);
  const top = arcPoint(a, b, 0.5);
  assert.ok(Math.abs(top[1] - (1 + arcLift(a, b))) < 1e-9, "the top of the arc is half way");
  assert.ok(arcLift(a, [40, 1, 0]) <= 0.7, "a long link does not arc through the ceiling");
  const solid = new Tris();
  pushArc(solid, a, b, [0, 1, 0], 0.03, false);
  const dashed = new Tris();
  pushArc(dashed, a, b, [1, 0, 0], 0.03, true);
  assert.ok(solid.count > 0 && dashed.count > 0 && dashed.count < solid.count);
  assert.equal(solid.col.length, solid.pos.length / 3 * 4, "a colour with alpha per corner");
  // a vertical link (between floors, right above each other) still has a tube round it
  const up = new Tris();
  pushArc(up, [0, 0, 0], [0, 3, 0], [0, 1, 0], 0.03, false, 0);
  assert.ok(up.pos.every((v) => Number.isFinite(v)));
  const spot = { entity: "x", floorId: "g", x: 0, y: 0, z: 0 };
  const hub = new Tris();
  pushNode(hub, { role: "coordinator", net: "zigbee", available: true }, spot);
  const end = new Tris();
  pushNode(end, { role: "end_device", net: "zigbee", available: true }, spot);
  assert.equal(hub.count, end.count * 2, "a hub has a second ring");
});

test("the switch is a device setting for Home Assistant admins only, off by default, in 3D only", () => {
  const store = new Map<string, string>();
  const env = (admin: boolean) => ({ building: null, hass: { user: { is_admin: admin } } as HomeAssistant, prefs: { get: (k: string) => store.get(k) ?? null, set: (k: string, v: string | null) => void (v === null ? store.delete(k) : store.set(k, v)) } });
  const row = viewSetting("mesh")!;
  assert.equal(row.read(env(true) as never), false);
  assert.equal(row.permission, "ha_admin");
  assert.equal(row.visible?.(env(false) as never), false);
  assert.equal(row.visible?.(env(true) as never), true);
  const rows = (admin: boolean, plan2d = false) => viewSections({ floors: 1, floorOpen: false, roof: false, plan2d, kiosk: false, admin }).find((s) => s.id === "extra")!.rows.map((r) => r.id);
  assert.ok(rows(true).includes("mesh"));
  assert.ok(!rows(false).includes("mesh"));
  assert.ok(!rows(true, true).includes("mesh"), "not on the 2D plan");
  const panel = readFileSync(new URL("./panel.ts", import.meta.url), "utf8");
  assert.match(panel, /\.mesh=\$\{this\._mesh && meshAllowed\(this\.hass\)\}/, "the 3D view gets it only for an admin");
});

test("the layer is a chunk of its own: the 3D view loads it only while the layer is on", () => {
  const view = readFileSync(new URL("./components/view3d.ts", import.meta.url), "utf8");
  const statics = view.replace(/^import type [^\n]*$/gm, "");
  assert.ok(!/^import [^\n]*from "(\.\/mesh-panel|\.\.\/mesh|\.\.\/mesh-draw)\.ts"/m.test(statics), "no static import of the layer's code");
  assert.match(view, /guardImport\(import\("\.\/mesh-panel\.ts"\)\)/);
  const chunk = readFileSync(new URL("./components/mesh-panel.ts", import.meta.url), "utf8");
  assert.ok(!/from "three"/.test(chunk.replace(/^import type [^\n]*$/gm, "")), "three.js is lent by the 3D bundle");
  const draw = readFileSync(new URL("./mesh-draw.ts", import.meta.url), "utf8");
  assert.ok(!/^import \{[^\n]*from "three"/m.test(draw), "three.js is lent by the 3D bundle");
});
