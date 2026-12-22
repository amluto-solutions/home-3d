import assert from "node:assert/strict";
import { test } from "node:test";
import { BITRATE, fileName, fileType, kindOf, MAX_BYTES, videoWays } from "./formats.ts";
import { SHAPES, TURN_SECONDS } from "./turn.ts";

const tall = SHAPES[2]!;
const all = async () => true;

test("a new browser gets an MP4 frame by frame, with the smaller size and the recorder to fall back on", async () => {
  const ways = await videoWays(tall, false, { encodes: all, records: () => true });
  assert.deepEqual(ways.map((w) => [w.kind, ...w.size]), [["encoder", 1080, 1920], ["encoder", 720, 1280], ["recorder", 720, 1280]]);
  assert.deepEqual((await videoWays(tall, true, { encodes: all, records: null })).map((w) => w.size[0]), [720], "a weak device starts small");
});

test("a page without WebCodecs records: MP4 where the browser writes it, else WebM, else nothing", async () => {
  const one = async (records: ((m: string) => boolean) | null) => (await videoWays(tall, false, { encodes: null, records })).map((w) => (w.kind === "recorder" ? kindOf(w.mime) : w.kind));
  assert.deepEqual(await one(() => true), ["mp4"]);
  assert.deepEqual(await one((m) => m.startsWith("video/webm")), ["webm"]);
  assert.deepEqual(await one(() => false), []);
  assert.deepEqual(await one(null), []);
});

test("an encoder that refuses or throws is passed over", async () => {
  const ways = await videoWays(tall, false, { encodes: async (c) => { if (c.width > 720) throw new Error("no"); return c.codec.startsWith("avc1.42"); }, records: null });
  assert.deepEqual(ways.map((w) => w.kind === "encoder" && w.codec), ["avc1.42e01f"]);
});

test("the file is small enough to post and its name says nothing about the home", () => {
  assert.ok((BITRATE * TURN_SECONDS) / 8 < MAX_BYTES * 0.6);
  assert.deepEqual((["png", "mp4", "webm"] as const).map((k) => [fileName(k), fileType(k)]), [["home-3d-share.png", "image/png"], ["home-3d-share.mp4", "video/mp4"], ["home-3d-share.webm", "video/webm"]]);
});
