import assert from "node:assert/strict";
import { test } from "node:test";
import { DECOR_REST_MS, LOW_DECOR_MS, SENSOR_SYNC_MS, SENSOR_SYNC_FULL_MS, decorDelay, lowEndDevice, lowSyncDelay, nextSlowStep, readSlow, sensorSyncDelay, SLOW_SAMPLES, slowFrames, SOFT_FACTOR, softwareGpu, TurnPixels } from "./pace.ts";

const FIRE_SILK = "Mozilla/5.0 (Linux; Android 9; KFTRWI) AppleWebKit/537.36 (KHTML, like Gecko) Silk/118.3.1 like Chrome/118.0.5993.111 Safari/537.36";
const FIRE_FULLY = "Mozilla/5.0 (Linux; Android 9; KFTRWI Build/PS7327; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/118.0.5993.111 Safari/537.36";
const FIRE_PLUS = "Mozilla/5.0 (Linux; Android 11; KFTRPWI Build/RS8332; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Safari/537.36";
const GALAXY = "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";

test("Fire tablets get the tablet level even with eight cores and enough memory reported", () => {
  assert.equal(lowEndDevice(FIRE_SILK, 4, 8), true);
  assert.equal(lowEndDevice(FIRE_FULLY, 4, 8), true);
  // the Fire HD 10 Plus has a model code of five letters after KF
  assert.equal(lowEndDevice(FIRE_PLUS, 4, 8), true);
});

test("strong devices keep their quality, weak ones by memory or cores are found as before", () => {
  assert.equal(lowEndDevice(GALAXY, 8, 8), false);
  assert.equal(lowEndDevice(DESKTOP, 8, 16), false);
  assert.equal(lowEndDevice(DESKTOP, undefined, undefined), false);
  assert.equal(lowEndDevice(GALAXY, 2, 8), true);
  assert.equal(lowEndDevice(DESKTOP, 8, 4), true);
});

test("decorative frames: unchanged on normal devices, slower and resting on the tablet level", () => {
  assert.equal(decorDelay(33, false, 10 * DECOR_REST_MS), 33);
  assert.equal(decorDelay(33, true, 0), LOW_DECOR_MS);
  assert.equal(decorDelay(500, true, 0), 500);
  // an own minimum (turning fan blades would seem to stand at 5 frames a second)
  assert.equal(decorDelay(83, true, 1000, 83), 83);
  assert.equal(decorDelay(33, true, DECOR_REST_MS - 1), LOW_DECOR_MS);
  assert.equal(decorDelay(33, true, DECOR_REST_MS), null);
});

test("tablet level: sensor-only changes wait for the rest of two seconds after the last sync", () => {
  assert.equal(lowSyncDelay(0), SENSOR_SYNC_MS);
  assert.equal(lowSyncDelay(500), SENSOR_SYNC_MS - 500);
  assert.equal(lowSyncDelay(SENSOR_SYNC_MS), 0);
  assert.equal(lowSyncDelay(60_000), 0);
});

test("pets keep walking on the tablet level: about 15 frames a second, 4 while the view rests (#752)", async () => {
  const { petDelay, PET_LOW_MS, PET_REST_MS } = await import("./pace.ts");
  assert.equal(petDelay(false, 0), 0);
  assert.equal(petDelay(true, 0), PET_LOW_MS);
  assert.equal(petDelay(true, 10 * DECOR_REST_MS), PET_REST_MS);
});

test("measured values alone are paced on every device: once a second, every 2 s on the tablet level (#131)", () => {
  assert.equal(SENSOR_SYNC_FULL_MS, 1000);
  assert.equal(sensorSyncDelay(0, false), 1000);
  assert.equal(sensorSyncDelay(400, false), 600);
  assert.equal(sensorSyncDelay(1500, false), 0);
  assert.equal(sensorSyncDelay(0, true), SENSOR_SYNC_MS);
  assert.equal(sensorSyncDelay(1500, true), 500);
  assert.equal(sensorSyncDelay(60_000, true), 0);
});

test("a device counts as slow when half its frames take too long, not for a few long ones", () => {
  const frames = (ms: number, n = SLOW_SAMPLES) => Array<number>(n).fill(ms);
  assert.equal(slowFrames(frames(80, SLOW_SAMPLES - 1)), false, "too few to tell");
  assert.equal(slowFrames(frames(80)), true);
  assert.equal(slowFrames(frames(17)), false);
  assert.equal(slowFrames([...frames(17), ...frames(400, 20)]), false);
});

test("a slow device first gets fewer pixels, if its screen has many, then the tablet level", () => {
  assert.equal(nextSlowStep(0, 2), 1);
  assert.equal(nextSlowStep(1, 1.25), 2);
  assert.equal(nextSlowStep(0, 1), 2);
});

test("a slow device is remembered for a month, then measured again", () => {
  const day = 86_400_000;
  assert.equal(readSlow(`2|${100 * day}`, 110 * day), 2);
  assert.equal(readSlow(`1|${100 * day}`, 110 * day), 1);
  assert.equal(readSlow(`2|${100 * day}`, 131 * day), 0);
  for (const raw of [null, "", "x", "7|1", "2"]) assert.equal(readSlow(raw, 1), 0);
});

test("a device that crawls is known after a few frames; a browser without a graphics card before the first", () => {
  assert.equal(slowFrames(Array<number>(6).fill(160)), true);
  assert.equal(slowFrames(Array<number>(5).fill(160)), false);
  assert.equal(slowFrames([400, 300, 20, 20, 20, 20]), false, "a start with a hitch or two");
  for (const n of ["ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))", "llvmpipe (LLVM 15.0.7, 256 bits)", "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)"]) assert.equal(softwareGpu(n), true, n);
  for (const n of ["ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11)", "Mali-G57", "Apple GPU", "Adreno (TM) 740", null, undefined]) assert.equal(softwareGpu(n), false, String(n));
});

test("fewer pixels while turning: only on a slow device, only when they help, sharp at rest", () => {
  const run = (p: TurnPixels, ms: number, n = 5, at = 0) => { for (let i = 0; i < n; i++) p.frame(ms, at); };
  const quick = new TurnPixels();
  run(quick, 17, 50);
  assert.equal(quick.factor(true), 1);
  const card = new TurnPixels();
  run(card, 60);
  assert.equal(card.factor(true), SOFT_FACTOR);
  assert.equal(card.factor(false), 1);
  run(card, 25);
  assert.equal(card.factor(true), SOFT_FACTOR);
  assert.equal(card.useless, false);
  run(card, 17, 1, 61_000);
  assert.equal(card.factor(true), 1, "tried with all pixels again after a minute");
  const cpu = new TurnPixels();
  run(cpu, 60);
  run(cpu, 58);
  assert.equal(cpu.factor(true), 1);
  assert.equal(cpu.useless, true);
  assert.equal(nextSlowStep(0, 2, cpu.useless), 2);
});
