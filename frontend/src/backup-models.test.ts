// The own 3D models' files in a Home 3D backup (#653): what is gathered, the limit, and what a restore sends.

import assert from "node:assert/strict";
import { test } from "node:test";
import { backupModelFiles, collectModels, restoreModels } from "./backup-models.ts";
import type { HomeAssistant } from "./types.ts";

const A = `${"a".repeat(32)}.glb`;
const A_LIGHT = `${"b".repeat(32)}.glb`;
const C = `${"c".repeat(32)}.gltf`;
const item = (id: string, model?: object) => ({ id, name: { en: id }, size: [1, 1, 1], parts: [], ...(model ? { model } : {}) });
const data = {
  building: { floors: [], recipes: { "pack:household.custom/lamp": { recipe: item("lamp", { file: C }) } } },
  items: [item("chair", { file: A, light: { file: A_LIGHT } }), item("box")],
} as unknown as Parameters<typeof backupModelFiles>[0];

/** Home Assistant with stored files; an upload is named by `name(bytes)`, or refused with a code. */
function hassWith(files: Record<string, Uint8Array>, name: (bytes: Uint8Array) => string | { code: string } = () => A) {
  const sent: Uint8Array[] = [];
  const hass = {
    fetchWithAuth: async (path: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        const bytes = new Uint8Array(await (init.body as Blob).arrayBuffer());
        sent.push(bytes);
        const answer = name(bytes);
        return typeof answer === "string" ? Response.json({ file: answer, bytes: bytes.length }) : Response.json(answer, { status: 400 });
      }
      const body = files[path.split("/").pop()!];
      return body ? new Response(body as unknown as BodyInit) : new Response(null, { status: 404 });
    },
  } as unknown as HomeAssistant;
  return { hass, sent };
}

test("a backup carries every model file its items and its plans name, the light versions first", async () => {
  assert.deepEqual([...backupModelFiles(data)], [[A_LIGHT, "chair"], [A, "chair"], [C, "lamp"]]);
  const big = new Uint8Array(100_000).map((_, i) => i % 251);
  const { hass } = hassWith({ [A]: big, [A_LIGHT]: Uint8Array.of(1, 2), [C]: Uint8Array.of(3) });
  const { models, left } = await collectModels(hass, data);
  assert.deepEqual(Object.keys(models), [A_LIGHT, A, C]);
  assert.deepEqual(new Uint8Array(Buffer.from(models[A], "base64")), big);
  assert.deepEqual(left, []);
});

test("a file past the limit, or gone, is left out and its item named; smaller ones still fit", async () => {
  const { hass } = hassWith({ [A]: new Uint8Array(50), [A_LIGHT]: new Uint8Array(5), [C]: new Uint8Array(5) });
  const { models, left } = await collectModels(hass, data, 20);
  assert.deepEqual(Object.keys(models), [A_LIGHT, C]);
  assert.deepEqual(left, ["chair"]);
  assert.deepEqual((await collectModels(hassWith({}).hass, data)).left, ["chair", "lamp"]);
});

test("a restore uploads only files the items name, and takes a file only under its own name", async () => {
  const text = (...b: number[]) => Buffer.from(b).toString("base64");
  const models = { [A_LIGHT]: text(1), [A]: text(2), [C]: text(3), [`${"d".repeat(32)}.glb`]: text(4), "../x": text(5) };
  const { hass, sent } = hassWith({}, (b) => (b[0] === 1 ? A_LIGHT : b[0] === 2 ? `${"e".repeat(32)}.glb` : { code: "not_gltf" }));
  const { sent: n, failed } = await restoreModels(hass, { ...data, models });
  assert.equal(n, 1);
  assert.deepEqual(sent.map((b) => b[0]), [1, 2, 3]);
  // another file under the chair's name; one the backend refuses
  assert.deepEqual([...failed], [["chair", "not_the_file"], ["lamp", "not_gltf"]]);
});

test("a restore stays within the limit and survives a broken models field; an old backup sends nothing", async () => {
  const { hass, sent } = hassWith({});
  const long = "A".repeat(4000);
  const { failed } = await restoreModels(hass, { ...data, models: { [A_LIGHT]: long, [A]: long, [C]: "%%% no base64" } }, 2000);
  assert.deepEqual([...failed.keys()], ["chair", "lamp"]);
  assert.equal(failed.get("chair"), "too_large");
  assert.equal(sent.length, 0);
  for (const models of [undefined, null, 5, [], { [A]: 5 }]) await restoreModels(hass, { ...data, models } as never);
  assert.equal(sent.length, 0);
  assert.equal((await restoreModels(hass, data)).failed.size, 0);
});
