import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { PackPart } from "./packs.ts";
import { partFaces } from "./shared-faces.ts";

const part = (color: string, over: Partial<PackPart> = {}): PackPart => ({ shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color, ...over }) as PackPart;
const top = (p: PackPart, h: number) => (p.y + p.h) * h;
const front = (p: PackPart, d: number) => (p.z + p.d / 2) * d;

test("the larger of two faces in one plane steps back, the detail stays", () => {
  const body = part("dark");
  const lid = part("metal", { w: 0.9, d: 0.9, y: 0.9, h: 0.1 });
  const [b, l] = partFaces([body, lid], 0.5, 0.4, 0.4);
  assert.ok(Math.abs(top(b, 0.4) - 0.3985) < 1e-9);
  assert.equal(b.y, 0);
  assert.equal(l, lid);
});

test("equal colours, faces side by side and the sides of turned parts stay as they are", () => {
  for (const other of [part("dark", { w: 0.5 }), part("metal", { x: 1 }), part("metal", { w: 0.5, h: 0.5, y: 0.2, rot: 20 })]) {
    const parts = [part("dark"), other];
    assert.equal(partFaces(parts, 1, 1, 1), parts);
  }
});

test("a mark on a round dial that stands upright, and a turned plate on a top: the larger face steps back", () => {
  const dial = part("white", { shape: "cyl", axis: "z" });
  const mark = part("dark", { w: 0.05, h: 0.1, y: 0.8, z: 0.475, d: 0.05 });
  const [face, m] = partFaces([dial, mark], 0.4, 0.06, 0.4);
  assert.ok(Math.abs(front(face, 0.06) - 0.0285) < 1e-9);
  assert.deepEqual([face.w, face.h, face.y, m], [1, 1, 0, mark]);
  const plate = part("metal", { w: 0.5, d: 0.2, y: 0.5, h: 0.5, rot: 30 });
  const [table, p] = partFaces([part("dark"), plate], 1, 1, 1);
  assert.ok(Math.abs(top(table, 1) - 0.9985) < 1e-9);
  assert.equal(p, plate);
});

test("no clock has a mark or a hand in the plane of its dial", () => {
  const item = JSON.parse(readFileSync(new URL("../../packs/amluto.ikea-uk/deco/bondis_wall_clock_38.json", import.meta.url), "utf8"));
  const [w, d, h] = item.size;
  const [, dial, ...over] = partFaces(item.parts, w, d, h);
  for (const p of over) assert.ok(front(p, d) - front(dial, d) > 0.0014);
});

test("the power station's lid and screen lie clear of its body", () => {
  for (const id of ["anker_solix_1kwh", "anker_solix_2kwh", "anker_solix_3_8kwh"]) {
    const item = JSON.parse(readFileSync(new URL(`../../packs/amluto.devices/energy/${id}.json`, import.meta.url), "utf8"));
    const [w, d, h] = item.size;
    const out = partFaces(item.parts, w, d, h);
    const at = item.parts.findIndex((p: PackPart) => p.color === "dark" && p.w === 1 && p.h > 0.8);
    const body = out[at < 0 ? 0 : at];
    const lids = out.filter((p) => p.color === "#5a5f66" && Math.abs(top(p, h) - h) < 0.0005);
    assert.ok(lids.length && lids.every((p) => top(p, h) - top(body, h) > 0.001), id);
    const screen = out.find((p) => p.color === "#7fd0ff")!;
    assert.ok(front(screen, d) - front(body, d) > 0.001, id);
  }
});

test("the rings of a heat pump's fan, lying on its front, lie clear of each other", () => {
  for (const id of ["heat_pump_outdoor_5kw", "heat_pump_outdoor_8kw", "heat_pump_outdoor_14kw"]) {
    const item = JSON.parse(readFileSync(new URL(`../../packs/amluto.devices/heating/${id}.json`, import.meta.url), "utf8"));
    const [w, d, h] = item.size;
    const out = partFaces(item.parts, w, d, h);
    const case_ = out.find((p) => p.shape === "rbox")!;
    const rings = out.filter((p) => p.shape === "cyl" && p.axis === "z" && p.h > 0.1);
    // the big unit has two fans, one over the other
    const fans = [...new Set(rings.map((p) => (p.y + p.h / 2).toFixed(2)))].map((at) => rings.filter((p) => (p.y + p.h / 2).toFixed(2) === at));
    for (const fan of fans) {
      assert.ok(fan.length >= 2, id);
      let last = front(case_, d);
      for (const r of fan.sort((x, y) => y.w - x.w)) {
        assert.ok(front(r, d) - last > 0.001, `${id}: ${r.w}`);
        last = front(r, d);
      }
    }
  }
});

test("a book that leans on the row and the clothes in a basket lie clear too", () => {
  const load = (at: string) => JSON.parse(readFileSync(new URL(`../../packs/${at}.json`, import.meta.url), "utf8"));
  const books = load("amluto.decor/deco/books_row_8");
  const [w, d, h] = books.size;
  const row = partFaces(books.parts, w, d, h);
  const lean = row.find((p) => p.shape === "loft")!;
  const touch = row.filter((p) => p.shape === "box" && p.color !== "#efe7d3" && p.x > 0.24);
  assert.ok(touch.length >= 2 && touch.every((p) => Math.abs(front(p, d) - front(lean, d)) > 0.001));
  assert.deepEqual([lean.tz, lean.td], [lean.z, lean.d], "it stays upright from the side");
  const basket = load("amluto.household/household/laundry_basket_open");
  const parts = partFaces(basket.parts, ...(basket.size as [number, number, number]));
  const [tub, clothes] = [parts[0], parts.find((p) => p.color === "fabric")!];
  assert.ok(top(clothes, 0.3) - top(tub, 0.3) > 0.001);
});

test("the joints of paving slabs lie clear of the slabs, though they are cut off at the item's height", () => {
  const d = JSON.parse(readFileSync(new URL("../../packs/amluto.outdoor-hardscape/outdoor/pavement_flags_grey_300.json", import.meta.url), "utf8"));
  const [slab, ...joints] = partFaces(d.parts, 3.2, 3.94, 0.13);
  for (const j of joints) assert.ok(Math.min(0.13, top(j, 0.13)) - top(slab, 0.13) > 0.001);
});

test("the earth in a pot lies clear of the floor inside it, and the pot keeps its rim", () => {
  const d = JSON.parse(readFileSync(new URL("../../packs/amluto.ikea-uk/plant/sojabona_plant_pot_24.json", import.meta.url), "utf8"));
  const [pot, earth] = partFaces(d.parts, 0.42, 0.42, 0.4);
  assert.deepEqual(earth, d.parts[1]);
  const gap = (earth.y + earth.h - pot.profile![4][1]) * 0.4;
  assert.ok(gap > 0.001 && gap < 0.002, `${gap}`);
  assert.deepEqual(pot.profile!.slice(0, 4), d.parts[0].profile.slice(0, 4));
});

test("a pot standing on its saucer stays as it is: its underside is not a face one sees", () => {
  const pot = { shape: "lathe", x: 0, z: 0, w: 0.5, d: 0.5, y: 0.1, h: 0.9, color: "a", profile: [[0.8, 0], [1, 1], [0, 1]] } as never;
  const saucer = { shape: "cyl", x: 0, z: 0, w: 1, d: 1, y: 0, h: 0.1, color: "b" } as never;
  const parts = [pot, saucer];
  assert.equal(partFaces(parts, 0.3, 0.3, 0.3), parts);
});

test("the lit disc under a ceiling lamp lies below its body, and nothing moves where the same lamp stands on a table", () => {
  for (const id of ["kabomba_led_ceiling_lamp", "nosund_ceiling_lamp", "virrmo_led_ceiling_lamp"]) {
    const d = JSON.parse(readFileSync(new URL(`../../packs/amluto.ikea-uk/lamp/${id}.json`, import.meta.url), "utf8"));
    const [w, deep, h] = d.size;
    const [, body, disc] = partFaces(d.parts, w, deep, h, true);
    const low = (body.y + body.h * Math.min(...body.profile!.map((pt) => pt[1]))) * h - disc.y * h;
    assert.ok(low > 0.001 && low < 0.002, `${id} ${low}`);
    assert.deepEqual(partFaces(d.parts, w, deep, h)[1], d.parts[1]);
  }
});
