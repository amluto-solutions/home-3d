// Small live effects (#622): fan direction and oscillation (state mapping, eased spin and sweep, pack fan heads about
// their pole), leak puddles, door locks (look, frame warning, alerts), event bursts and the feed line, Assist rings.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { Group, MeshBasicMaterial, Vector3 } from "three";
import { isActive, kindOf, openingState, type OpeningEntities } from "./devices.ts";
import {
  assistStage,
  eventAt,
  fanSweeps,
  fanTurn,
  leakWet,
  lockLook,
  lockWarns,
  spinEase,
  SWEEP_DEG,
  SWEEP_PERIOD,
  sweepAngle,
  sweepStep,
  type FxSpec,
} from "./live-fx.ts";
import { assistRing, BURST_TIME, burstRing, eventFired, lockPulse, puddleRadius, PUDDLE_MAX, PUDDLE_MIN, rippleAt } from "./fx-curves.ts";
import { isLivePart, liveGroups, packSweeps } from "./live-parts.ts";
import { liveValues, sweepValue } from "./live-values.ts";
import { newFloor, type Floor, type Furniture } from "./model.ts";
import { nowItems, type NowInput, type NowWords } from "./now.ts";
import { setPacks, type FurniturePack, type PackItem } from "./packs.ts";
import type { HassEntity, HomeAssistant } from "./types.ts";
import { LiveFx, type FxFloor } from "./viewer/fx-view.ts";
import { LiveParts, type LiveFloor } from "./viewer/live-view.ts";

const BUNDLED = fileURLToPath(new URL("../../custom_components/home_3d/bundled_packs", import.meta.url));
const load = (key: string): PackItem => JSON.parse(readFileSync(join(BUNDLED, `${key}.json`), "utf8")) as PackItem;
const st = (entity_id: string, state: string, attributes: Record<string, unknown> = {}) => ({ entity_id, state, attributes, last_changed: "2026-12-09T10:00:00Z" }) as unknown as HassEntity;
const DEG = Math.PI / 180;

test("fan direction and oscillation from Home Assistant's fan attributes", () => {
  assert.equal(fanTurn(st("fan.a", "on", { percentage: 50 })), 0.5);
  assert.equal(fanTurn(st("fan.a", "on", { percentage: 50, direction: "forward" })), 0.5);
  assert.equal(fanTurn(st("fan.a", "on", { percentage: 50, direction: "reverse" })), -0.5);
  assert.equal(fanTurn(st("fan.a", "on", { direction: "reverse" })), -0.6, "no percentage: a middle speed, still reversed");
  assert.equal(fanTurn(st("fan.a", "off", { percentage: 50, direction: "reverse" })), 0);
  assert.equal(fanTurn(undefined), 0);
  assert.equal(fanSweeps(st("fan.a", "on", { oscillating: true })), true);
  assert.equal(fanSweeps(st("fan.a", "on", { oscillating: false })), false);
  assert.equal(fanSweeps(st("fan.a", "off", { oscillating: true })), false, "an oscillating fan that is off stands");
});

test("blades speed up and coast down, and reverse through standing: never a jump", () => {
  let v = 0;
  const dt = 1 / 20;
  let biggest = 0;
  const run = (target: number, seconds: number) => {
    for (let t = 0; t < seconds; t += dt) {
      const next = spinEase(v, target, dt);
      biggest = Math.max(biggest, Math.abs(next - v));
      v = next;
    }
  };
  run(1, 0.5);
  assert.ok(v > 0.3 && v < 0.6, `half a second after switching on it is on its way, not there: ${v}`);
  run(1, 6);
  assert.ok(Math.abs(v - 1) < 0.01, String(v));
  // into reverse: runs down, passes standing, runs up the other way
  const seen: number[] = [];
  for (let t = 0; t < 12; t += dt) {
    const next = spinEase(v, -1, dt);
    biggest = Math.max(biggest, Math.abs(next - v));
    v = next;
    seen.push(v);
  }
  assert.ok(seen.some((x) => Math.abs(x) < 0.05), "it passes near standing");
  assert.ok(Math.abs(v + 1) < 0.01, String(v));
  assert.ok(biggest < 0.07, `no step of 1/20 s changes the speed by more than 7 %: ${biggest}`);
  // switched off it coasts down to a full stop (0 exactly, so the frames stop)
  run(0, 20);
  assert.equal(v, 0);
});

test("a fan head sweeps like a pendulum, ±40°, about 12 s, and stops where it is", () => {
  const s = { phase: 0, rate: 0 };
  const dt = 1 / 20;
  let max = 0;
  let prev = 0;
  let biggest = 0;
  for (let t = 0; t < 3 * SWEEP_PERIOD; t += dt) {
    const a = sweepStep(s, true, dt);
    max = Math.max(max, Math.abs(a));
    biggest = Math.max(biggest, Math.abs(a - prev));
    prev = a;
  }
  assert.ok(Math.abs(max - SWEEP_DEG * DEG) < 0.01, String(max / DEG));
  // at most the pendulum's top speed (2π/12 × 40° a second) and some
  assert.ok(biggest < SWEEP_DEG * DEG * ((2 * Math.PI) / SWEEP_PERIOD) * dt * 1.05, String(biggest));
  // slow at the ends: near the turning point the head hardly moves
  assert.ok(Math.abs(sweepAngle(Math.PI / 2 + 0.05) - sweepAngle(Math.PI / 2)) < 0.001);
  // off: the swing slows within a second or two and the head stays put, not back to the middle
  for (let t = 0; t < 4; t += dt) sweepStep(s, false, dt);
  assert.equal(s.rate, 0);
  const rest = sweepStep(s, false, dt);
  assert.equal(sweepStep(s, false, 1), rest);
});

test("a pack fan with a head: its sweep group, its value from the fan, reverse blades", () => {
  const desk = load("amluto.devices/heating/desk_fan_10");
  assert.ok(packSweeps(desk));
  assert.equal(desk.parts.filter(isLivePart).length, 4, "motor, guard, blades and hub sweep; the base and pole stand");
  const groups = [...liveGroups(desk.parts).values()];
  assert.equal(groups.length, 1);
  assert.equal(groups[0].bind.kind, "sweep");
  assert.equal(groups[0].bind.amount, -0.2, "the pivot's share of the depth rides in amount");
  const states = { "fan.desk": st("fan.desk", "on", { oscillating: true, percentage: 40 }), "switch.plug": st("switch.plug", "on") };
  assert.equal(sweepValue(null, "fan.desk", states), 1);
  assert.equal(sweepValue(null, "fan.none", states), 0);
  assert.ok(Number.isNaN(sweepValue(null, "switch.plug", states)), "a plug cannot oscillate: the head stands");
  // a ceiling fan in reverse: its blades' value is negative
  const ceiling = load("amluto.devices/heating/ceiling_fan_42");
  setPacks([{ id: "t", name: "T", publisher: "T", items: [ceiling, desk] } as unknown as FurniturePack]);
  try {
    const f = (item: PackItem, id: string): Furniture => ({ id, type: `pack:t:${item.id}`, x: 0, z: 0, rotation: 0, w: item.size[0], d: item.size[1], h: item.size[2], variant: null, entity: null, power: null }) as Furniture;
    const floor: Floor = { ...newFloor("f", "Ground", 0), furniture: [f(ceiling, "c"), f(desk, "d")] };
    const own = (id: string) => (id === "c" ? "fan.ceiling" : "fan.desk");
    const values = liveValues([floor], { ...states, "fan.ceiling": st("fan.ceiling", "on", { percentage: 50, direction: "reverse" }) }, own);
    assert.equal([...values].find(([k]) => k.startsWith("c|"))![1], -0.5);
    assert.equal([...values].find(([k]) => k.startsWith("d|"))![1], 1);
  } finally {
    setPacks([]);
  }
});

test("the viewer sweeps a pack fan's head about its pole: the pole's top stays put, the head turns at most 40°", () => {
  const desk = load("amluto.devices/heating/pedestal_fan_18");
  setPacks([{ id: "t", name: "T", publisher: "T", items: [desk] } as unknown as FurniturePack]);
  try {
    const fur = { id: "p", type: `pack:t:${desk.id}`, x: 2, z: 3, rotation: 30, w: desk.size[0], d: desk.size[1], h: desk.size[2], variant: null, entity: "fan.p", power: null } as Furniture;
    const floor: Floor = { ...newFloor("f", "Ground", 0), furniture: [fur] };
    const fv: LiveFloor = { floor, group: new Group(), materials: { wall: new MeshBasicMaterial(), lines: new MeshBasicMaterial() } };
    const live = new LiveParts();
    live.setValues(liveValues([floor], { "fan.p": st("fan.p", "on", { oscillating: true }) }, () => "fan.p"));
    live.sync([fv], "dark");
    const floors = new Map([["f", fv]]);
    let t = 1000;
    live.step(t, floors, false, new Set());
    const g = fv.group.children[0];
    // the pole: the upright line at -0.0769 of the depth from the middle, in the item's own coordinates
    const pole = new Vector3(0, 1, -0.0769 * fur.d);
    const at = () => g.localToWorld(pole.clone());
    g.updateMatrixWorld(true);
    const start = at();
    const turns: number[] = [];
    for (let i = 0; i < 20 * 14; i++) {
      live.step((t += 50), floors, false, new Set());
      g.updateMatrixWorld(true);
      const p = at();
      assert.ok(p.distanceTo(start) < 1e-6, `the pole stays put: ${p.distanceTo(start)}`);
      turns.push(g.rotation.y + fur.rotation * DEG);
    }
    const most = Math.max(...turns.map(Math.abs));
    assert.ok(most > 35 * DEG && most <= SWEEP_DEG * DEG + 1e-6, String(most / DEG));
    // with reduced motion the head stands
    const r0 = g.rotation.y;
    live.step((t += 50), floors, false, new Set(), true);
    live.step((t += 50), floors, false, new Set(), true);
    assert.equal(g.rotation.y, r0);
  } finally {
    setPacks([]);
  }
});

test("a leak sensor's puddle spreads, fast first and ever slower; the ripple fades out before the next", () => {
  assert.equal(leakWet(st("binary_sensor.sink", "on", { device_class: "moisture" })), true);
  assert.equal(leakWet(st("binary_sensor.sink", "off", { device_class: "moisture" })), false);
  assert.equal(leakWet(st("binary_sensor.door", "on", { device_class: "door" })), false);
  assert.equal(leakWet(st("sensor.soil", "on", { device_class: "moisture" })), false, "a soil moisture reading is no leak");
  assert.equal(puddleRadius(0), PUDDLE_MIN);
  assert.ok(puddleRadius(60) - puddleRadius(0) > puddleRadius(600) - puddleRadius(540), "spreads faster at first");
  assert.ok(puddleRadius(3600) <= PUDDLE_MAX && puddleRadius(3600) > PUDDLE_MAX - 0.01);
  assert.equal(puddleRadius(-5), PUDDLE_MIN, "a clock a little ahead is no shrinking puddle");
  const r = [0, 0.5, 1, 1.5, 2, 2.5].map((t) => rippleAt(t).r);
  for (let i = 1; i < r.length; i++) assert.ok(r[i] > r[i - 1]);
  assert.ok(rippleAt(0).alpha < 0.01 && rippleAt(2.59).alpha < 0.01, "fades in and out: no ring pops");
});

test("a door's lock: locked, unlocked, jammed, and locked while the door is open warns", () => {
  assert.equal(lockLook("locked", false), "locked");
  assert.equal(lockLook("locked", true), "open_locked");
  assert.equal(lockLook("jammed", true), "jammed");
  assert.equal(lockLook("unlocked", true), "unlocked");
  assert.equal(lockLook("open", false), "unlocked");
  assert.equal(lockLook("unavailable", false), null);
  assert.equal(lockWarns("jammed"), true);
  assert.equal(lockWarns("open_locked"), true);
  assert.equal(lockWarns("locked"), false);
  const hass = (lock: string, contact: string) => ({ states: { "lock.front": st("lock.front", lock), "binary_sensor.front": st("binary_sensor.front", contact, { device_class: "door" }) } }) as unknown as HomeAssistant;
  const e: OpeningEntities = { cover: null, contact: "binary_sensor.front", tilt: null, lock: "lock.front" };
  assert.equal(openingState(hass("locked", "off"), e, "door").lock, "locked");
  assert.equal(openingState(hass("locked", "on"), e, "door").lock, "open_locked");
  assert.equal(openingState(hass("jammed", "off"), e, "door").lock, "jammed");
  const unlocked = openingState(hass("unlocked", "off"), e, "door");
  assert.equal(unlocked.lock, "unlocked");
  assert.equal(unlocked.unlocked, true, "the leaf edge glow stays");
  // a door without a contact: locked is just locked (its half-open look is a guess)
  assert.equal(openingState(hass("locked", "on"), { ...e, contact: null }, "door").lock, "locked");
  // the warning pulse beats and its ring goes out and fades
  const a = lockPulse(0);
  const b = lockPulse(0.55);
  assert.ok(a.beat > b.beat && b.r > a.r && b.alpha < a.alpha);
});

test("event entities: a burst only for a new, recent event; its rings ease out and fade", () => {
  const now = Date.parse("2026-12-09T10:00:10Z");
  const at = eventAt(st("event.button", "2026-12-09T10:00:08Z"));
  assert.equal(at, Date.parse("2026-12-09T10:00:08Z"));
  assert.ok(Number.isNaN(eventAt(st("event.button", "unknown"))));
  assert.equal(eventFired(undefined, at, now), false, "the first look (a restart, opening the view) is no burst");
  assert.equal(eventFired(at - 60_000, at, now), true);
  assert.equal(eventFired(at, at, now), false);
  assert.equal(eventFired(at - 120_000, at - 60_000, now), false, "an old event coming back is none");
  const r0 = burstRing(0, 0)!;
  const r1 = burstRing(0.3, 0)!;
  const r2 = burstRing(0.6, 0)!;
  assert.ok(r1.r - r0.r > r2.r - r1.r, "leaves fast, slows down");
  assert.ok(r2.alpha < r1.alpha && r1.alpha < r0.alpha);
  assert.equal(burstRing(0.1, 1), null, "the second ring follows a little later");
  assert.equal(burstRing(BURST_TIME, 1), null, "over after the burst");
});

test("Assist satellites: a pin kind, active while it works, a ring per step", () => {
  assert.equal(kindOf("assist_satellite.kitchen"), "assist");
  assert.equal(isActive(st("assist_satellite.kitchen", "listening")), true);
  assert.equal(isActive(st("assist_satellite.kitchen", "idle")), false);
  assert.equal(assistStage(st("assist_satellite.kitchen", "processing")), "processing");
  assert.equal(assistStage(st("assist_satellite.kitchen", "idle")), null);
  assert.equal(assistStage(st("assist_satellite.kitchen", "unavailable")), null);
  // listening breathes, processing turns, responding sends rings out; still: a steady ring
  assert.ok(assistRing("listening", 0.8).r > assistRing("listening", 0).r);
  assert.ok(assistRing("processing", 0.3).turn !== assistRing("processing", 0).turn);
  assert.ok(assistRing("responding", 0.6).r > assistRing("responding", 0.1).r);
  assert.deepEqual(assistRing("responding", 0.6, true), { r: 1, alpha: 0.85, turn: 0 });
});

test("the effects in the viewer: a burst only on a new event, nothing moves with reduced motion, no new objects a frame", () => {
  const fx = new LiveFx(THREE);
  const fv: FxFloor = { floor: { id: "f", cut_height: 1.2, height: 2.5 }, group: new Group(), o: 1 };
  const floors = new Map([["f", fv]]);
  const now = Date.now();
  const event = (at: number): FxSpec => ({ kind: "event", id: "event.bell", floorId: "f", x: 1, y: 1, z: 1, at, colour: 0xffb02e });
  const leak: FxSpec = { kind: "leak", id: "binary_sensor.leak", floorId: "f", x: 2, z: 2, since: now - 60_000 };
  fx.set([event(now - 120_000), leak], now);
  assert.equal(fx.step(1000, floors, false, false), true, "the ripple runs");
  const bell = fv.group.children.find((g) => g.position.x === 1)!;
  assert.ok(bell.children.every((m) => !m.visible), "no burst for the event seen first");
  fx.set([event(now - 1000), leak], now);
  fx.step(1100, floors, false, false);
  fx.step(1300, floors, false, false);
  assert.ok(bell.children.some((m) => m.visible), "a new event bursts");
  // a frame only scales and fades: the same objects
  const before = fv.group.children.flatMap((g) => g.children);
  fx.step(1400, floors, false, false);
  assert.deepEqual(fv.group.children.flatMap((g) => g.children), before);
  fx.step(1400 + BURST_TIME * 1000 + 50, floors, false, false);
  assert.ok(bell.children.every((m) => !m.visible), "the burst is over");
  // reduced motion: nothing asks for frames, the puddle still lies there
  assert.equal(fx.step(9000, floors, false, true), false);
  const puddle = fv.group.children.find((g) => g.position.x === 2)!;
  assert.ok(puddle.visible && puddle.children[0].visible && !puddle.children[1].visible);
  // above cut walls a pin's effect is left out; gone from the specs, gone from the floor
  fx.set([{ kind: "assist", id: "assist_satellite.k", floorId: "f", x: 3, y: 2, z: 3, stage: "listening" }], now);
  fx.step(9100, floors, true, false);
  assert.equal(fv.group.children.length, 1);
  assert.equal(fv.group.children[0].visible, false);
  fx.dispose();
  assert.equal(fv.group.children.length, 0);
});

test("the feed lists the events of the last minutes, newest first", () => {
  const words: NowWords = {
    open: (n) => `${n} open`,
    tilted: "tilted",
    unlocked: (n) => `${n} unlocked`,
    home: "Home",
    away: "Out",
    nobodyHome: "Nobody in",
    lights: (n) => `${n} lights`,
    events: (n) => `${n} events`,
    energyUse: "Using",
    energySolar: "Sun",
    energyGrid: "From grid",
    energyFeed: "To grid",
    battery: "Battery",
    charging: "charging",
    carAway: "out",
    calm: "All well",
    calmDetail: "nothing to do",
    watts: (w) => `${Math.round(w)} W`,
  };
  const input: NowInput = {
    alerts: [],
    openings: [],
    unlocked: [],
    people: [],
    household: [],
    lights: [],
    energy: null,
    cars: [],
    away: false,
    events: [
      { entity: "event.button", name: "Hall button", what: "Single press", at: 1000 },
      { entity: "event.bell", name: "Doorbell", what: "Ring", at: 2000 },
    ],
  };
  const line = nowItems(input, words).find((i) => i.kind === "event")!;
  assert.equal(line.title, "2 events");
  assert.equal(line.detail, "Doorbell (Ring), Hall button (Single press)");
  assert.deepEqual(
    line.targets.map((t) => t.entity),
    ["event.bell", "event.button"],
  );
  assert.equal(line.level, 0, "good to know, not a warning");
});
