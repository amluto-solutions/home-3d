// A roof window's blind that asks first asks on every way to move it (#648): the 3D tap and swipe, the quick menu, the
// room panel; and the field survives a move to another roof face.
import assert from "node:assert/strict";
import { test } from "node:test";
import { setAskHost, type AskRequest } from "../ask.ts";
import { confirmEntities, sensesPresence } from "../devices.ts";
import { emptyBuilding, newFloor, type RoofWindow } from "../model.ts";
import { roofFaces, windowOnFace } from "../solar.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d", host: "ha.example" };
g.history = { state: null, replaceState: () => undefined };
const { Fp3dQuickMenu } = (await import("./quick-menu.ts")) as unknown as { Fp3dQuickMenu: new () => Record<string, any> };
const { Fp3dRoomPanel } = (await import("./room-panel.ts")) as unknown as { Fp3dRoomPanel: new () => Record<string, any> };
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: new () => Record<string, any> };

const BLIND = "cover.roof_blind";
const hass = (calls: string[] = []) => ({
  language: "en",
  config: { unit_system: {} },
  areas: {},
  entities: {},
  devices: {},
  states: { [BLIND]: { entity_id: BLIND, state: "open", attributes: { friendly_name: "Roof blind", supported_features: 15, current_position: 80 }, last_changed: "2026-12-15T10:00:00Z" } },
  callService: async (domain: string, service: string, data: Record<string, unknown>) => void calls.push(`${domain}.${service} ${JSON.stringify(data)}`),
});

const rw = (over: Partial<RoofWindow> = {}): RoofWindow => ({ id: "w1", face: "main:a", u: 1, v: 1, cover: BLIND, ...over });

function asking(answer: boolean) {
  const asked: AskRequest[] = [];
  setAskHost({ ask: async (req) => (asked.push(req), { ok: answer, value: "" }) });
  return asked;
}
const slider = (value: string) => ({ target: { value } }) as unknown as Event;
const settle = () => new Promise((r) => setTimeout(r, 0));

test("a roof window's blind asks first only when its window says so (#648)", () => {
  const h = hass() as never;
  assert.equal(confirmEntities(h, [], [rw({ confirm: true })]).has(BLIND), true);
  assert.equal(confirmEntities(h, [], [rw()]).has(BLIND), false);
  assert.equal(confirmEntities(h, [], [rw({ confirm: false })]).has(BLIND), false);
  // no blind, nothing to ask about
  assert.equal(confirmEntities(h, [], [rw({ confirm: true, cover: null })]).size, 0);
  assert.equal(confirmEntities(h, [], [rw({ confirm: true, cover: "none" })]).size, 0);
  // the older call without roof windows still works
  assert.equal(confirmEntities(h, []).size, 0);
});

test("moving a roof window to another face keeps what it has, 'ask first' too (#648)", () => {
  const b = emptyBuilding();
  b.floors = [{ ...newFloor("ground", "Ground", 0), height: 2.5, rooms: [{ id: "r", name: "R", area_id: null, points: [[0, 0], [10, 0], [10, 8], [0, 8]], floor_material: "wood" }] }];
  b.settings = { ...b.settings, wall_exterior: 0.24, roof: { type: "gable", pitch: 35, overhang: 0.4 } };
  const [a, other] = roofFaces(b);
  const w = rw({ face: a.key, w: 0.9, h: 1.3, contact: "binary_sensor.c", tilt: "sensor.t", window: "cover.m", name: "Sky", float: true, confirm: true, locked: true });
  const before = { ...w };
  Object.assign(w, windowOnFace(w, other));
  assert.equal(w.face, other.key);
  for (const k of ["w", "h", "cover", "contact", "tilt", "window", "name", "float", "confirm", "locked"] as const) assert.equal(w[k], before[k], k);
});

test("the quick menu asks before a blind's slider moves it, and puts the slider back on a no (#648)", async () => {
  const calls: string[] = [];
  const el = new Fp3dQuickMenu();
  el.hass = hass(calls);
  el.entity = BLIND;
  el.confirmSwitch = true;
  const send = (v: number) => void calls.push(`pos ${v}`);
  const no = asking(false);
  const input = { value: "20" };
  el.moveSlider({ target: input } as unknown as Event, 80, send);
  await settle();
  assert.equal(no.length, 1);
  assert.match(no[0].text, /Roof blind/);
  assert.equal(calls.length, 0);
  assert.equal(input.value, "80");
  const yes = asking(true);
  el.moveSlider(slider("20"), 80, send);
  await settle();
  assert.equal(yes.length, 1);
  assert.deepEqual(calls, ["pos 20"]);
  // a blind that does not ask moves at once
  el.confirmSwitch = false;
  const none = asking(true);
  el.moveSlider(slider("30"), 80, send);
  await settle();
  assert.equal(none.length, 0);
  assert.deepEqual(calls, ["pos 20", "pos 30"]);
});

test("the quick menu's open, close and preset buttons ask too (#648)", async () => {
  const calls: string[] = [];
  const el = new Fp3dQuickMenu();
  el.hass = hass(calls);
  el.entity = BLIND;
  el.confirmSwitch = true;
  el.call = (domain: string, service: string) => void calls.push(`${domain}.${service}`);
  const no = asking(false);
  await el.guarded(() => el.call("cover", "open_cover"));
  assert.equal(no.length, 1);
  assert.equal(calls.length, 0);
  asking(true);
  await el.guarded(() => el.call("cover", "close_cover"));
  assert.deepEqual(calls, ["cover.close_cover"]);
});

test("the room panel asks before a blind's slider, buttons and the all-open button move it (#648)", async () => {
  const calls: string[] = [];
  const el = new Fp3dRoomPanel();
  el.hass = hass(calls);
  el.confirmEntities = new Set([BLIND]);
  el.readOnly = false;
  const no = asking(false);
  const input = { value: "10" };
  await el.moveSlider({ target: input } as unknown as Event, BLIND, 80, (to: number) => calls.push(`pos ${to}`));
  assert.equal(no.length, 1);
  assert.equal(calls.length, 0);
  assert.equal(input.value, "80");
  asking(true);
  await el.moveSlider(slider("10"), BLIND, 80, (to: number) => calls.push(`pos ${to}`));
  assert.deepEqual(calls, ["pos 10"]);
  // the group button asks once for every blind that asks
  const group = asking(false);
  await el.callAll("cover", "open_cover", [BLIND]);
  assert.equal(group.length, 1);
  assert.deepEqual(calls, ["pos 10"]);
  // a blind that does not ask moves without a question
  el.confirmEntities = new Set();
  const none = asking(false);
  await el.moveSlider(slider("40"), BLIND, 80, (to: number) => calls.push(`pos ${to}`));
  assert.equal(none.length, 0);
  assert.deepEqual(calls, ["pos 10", "pos 40"]);
});

test("a swipe on a pin never moves a blind that asks first, and the 3D tap asks (#648)", async () => {
  const calls: string[] = [];
  const el = new Fp3dView3d();
  el.hass = hass(calls);
  el.confirmSet = new Set([BLIND]);
  assert.equal(el.onDeviceSwipe(BLIND, "start", 0, 0, 0), false);
  el.confirmSet = new Set();
  assert.equal(el.onDeviceSwipe(BLIND, "start", 0, 0, 0), true);
  clearTimeout(el.swipeTimer);
  el.confirmSet = new Set([BLIND]);
  const no = asking(false);
  assert.equal(await el.confirmFor(BLIND), false);
  assert.equal(no.length, 1);
});

test("a motion, occupancy or presence sensor senses; other sensors and lights do not (#648)", () => {
  const bs = (device_class: string | undefined, id = "binary_sensor.hall") => ({ entity_id: id, attributes: device_class ? { device_class } : {} });
  for (const c of ["motion", "occupancy", "presence"]) assert.equal(sensesPresence(bs(c)), true, c);
  for (const c of ["door", "window", "smoke", undefined]) assert.equal(sensesPresence(bs(c)), false, String(c));
  assert.equal(sensesPresence(bs("motion", "sensor.hall")), false);
  assert.equal(sensesPresence(bs("motion", "light.hall")), false);
  assert.equal(sensesPresence(undefined), false);
});
