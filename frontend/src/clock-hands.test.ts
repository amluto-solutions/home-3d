import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { BLANK, clockDigit, digitParts, handTurn, withClockHands } from "./clock-hands.ts";
import { liveGroups, partBind, TIME_SLOT } from "./live-parts.ts";
import type { PackItem, PackPart } from "./packs.ts";

const root = new URL("../../packs/", import.meta.url);
const find = (dir: URL, id: string): PackItem | null => {
  for (const n of readdirSync(dir)) {
    const u = new URL(n, dir);
    if (statSync(u).isDirectory()) {
      const hit = find(new URL(`${n}/`, dir), id);
      if (hit) return hit;
    } else if (n === `${id}.json`) return JSON.parse(readFileSync(u, "utf8")) as PackItem;
  }
  return null;
};

const DIALS = ["wall_clock_30", "wall_clock_40", "wall_clock_60", "bondis_wall_clock_38", "bravur_wall_clock_59", "tromma_wall_clock_25", "dekad_alarm_clock_10", "mantel_clock", "cuckoo_clock", "mora_clock", "christmas_mantel_clock"];

test("every clock with a dial has an hour hand that is shorter than its minute hand, and the file stays as it is", () => {
  for (const id of DIALS) {
    const item = find(root, id);
    assert.ok(item, id);
    const before = JSON.stringify(item);
    const live = withClockHands({ ...item, id });
    assert.equal(JSON.stringify(item), before, `${id}: the recipe is not changed`);
    const [W, , H] = item.size;
    const reach = (p: PackPart): number => {
      const h = p.hand!;
      const pts = p.pts ? p.pts.map(([u, v]) => [p.x + u * p.w, p.y + p.h / 2 + v * p.h]) : [-0.5, 0.5].flatMap((u) => [0, 1].map((v) => [p.x + u * p.w, p.y + v * p.h]));
      return Math.max(...pts.map(([x, y]) => Math.hypot((x - h.x) * W, (y - h.y) * H)));
    };
    const hands = live.parts.filter((p) => p.hand);
    assert.deepEqual(hands.map((p) => p.hand!.of).sort(), ["hour", "minute"], id);
    const [hour, minute] = ["hour", "minute"].map((w) => hands.find((p) => p.hand!.of === w)!);
    assert.ok(reach(hour) < reach(minute), `${id}: ${reach(hour)} < ${reach(minute)}`);
    assert.deepEqual(hands.map((p) => partBind(p)!.slot), [TIME_SLOT, TIME_SLOT]);
    assert.equal(withClockHands({ ...item, id }), live, "made once");
  }
});

test("the hands are found where they are drawn", () => {
  const drawn: Record<string, [number, number]> = { wall_clock_30: [90, 0], bondis_wall_clock_38: [90, 0], mantel_clock: [305, 60], cuckoo_clock: [301, 25.8], mora_clock: [301, 25.8], christmas_mantel_clock: [317.3, 23], dekad_alarm_clock_10: [0, 90] };
  for (const [id, want] of Object.entries(drawn)) {
    const live = withClockHands({ ...find(root, id)!, id });
    const got = ["hour", "minute"].map((w) => live.parts.find((p) => p.hand?.of === w)!.hand!.at);
    got.forEach((at, i) => assert.ok(Math.abs(at - want[i]) < 8, `${id}: ${at} for ${want[i]}`));
  }
});

test("a clock somebody made, with no more than a dial and two bars, tells the time; anything else stays as drawn", () => {
  const bar = (x: number, y: number, w: number, h: number, color = "#111111"): PackPart => ({ shape: "box", x, z: 0.45, w, d: 0.05, y, h, color });
  const dial: PackPart = { shape: "cyl", axis: "z", x: 0, z: 0.4, w: 0.8, d: 0.05, y: 0.1, h: 0.8, color: "white" };
  const own = (id: string, parts: PackPart[]): PackItem => ({ ...find(root, "wall_clock_30")!, id, name: {}, size: [0.3, 0.05, 0.3], parts });
  const hands = [bar(0, 0.5, 0.03, 0.3), bar(0.1, 0.485, 0.2, 0.03)];
  const live = withClockHands(own("hall_clock", [dial, ...hands]));
  assert.deepEqual(live.parts.map((p) => p.hand?.of), [undefined, "minute", "hour"]);
  for (const other of [
    own("target_board", [dial, ...hands]),
    own("hall_clock", [dial, hands[0]]),
    own("hall_clock", [dial, ...hands, bar(-0.1, 0.485, 0.2, 0.03)]),
    own("hall_clock", [dial, hands[0], bar(0.1, 0.485, 0.2, 0.03, "#ff0000")]),
    own("hall_clock", hands),
  ]) assert.equal(withClockHands(other), other);
});

test("in all packs only clocks have hands", () => {
  const all = (dir: URL): string[] =>
    readdirSync(dir).flatMap((n) => {
      const u = new URL(n, dir);
      if (statSync(u).isDirectory()) return all(new URL(`${n}/`, dir));
      if (!n.endsWith(".json")) return [];
      const item = JSON.parse(readFileSync(u, "utf8")) as PackItem;
      if (!Array.isArray(item.parts) || !Array.isArray(item.size)) return [];
      const id = n.slice(0, -5);
      const live = withClockHands({ ...item, id });
      return live.parts.some((p) => p.hand || p.digit) ? [id] : [];
    });
  const found = all(root).sort();
  console.log(found.join(" "));
  for (const id of [...DIALS, "clock_radio"]) assert.ok(found.includes(id), id);
  for (const id of found) assert.match(id, /clock/);
});

test("the clock radio has four digits that the radio does not put out; another item of the name stays as drawn", () => {
  const item = find(root, "clock_radio")!;
  const live = withClockHands({ ...item, id: "clock_radio" });
  assert.deepEqual(live.parts.filter((p) => p.digit).map((p) => [p.digit, p.bind]), [[1, undefined], [2, undefined], [3, undefined], [4, undefined]]);
  const xs = live.parts.filter((p) => p.digit).map((p) => p.x);
  assert.deepEqual(xs, xs.slice().sort((a, b) => a - b), "read from left to right");
  assert.equal([...liveGroups(live.parts).values()].filter((g) => g.bind.slot === TIME_SLOT).length, 4);
  const other = { ...item, id: "clock_radio", parts: item.parts.slice(1) };
  assert.equal(withClockHands(other), other);
});

test("hands and digits of a time", () => {
  const t = (h: number, m: number, h12 = false) => ({ h, m, h12 });
  assert.equal(handTurn("minute", t(15, 45)), 0.75);
  assert.equal(handTurn("hour", t(15, 0)), 0.25);
  assert.equal(handTurn("hour", t(0, 30)), 0.5 / 12);
  const digits = (...a: Parameters<typeof t>) => [1, 2, 3, 4].map((n) => clockDigit(n, t(...a)));
  assert.deepEqual(digits(9, 5), [0, 9, 0, 5]);
  assert.deepEqual(digits(21, 47), [2, 1, 4, 7]);
  assert.deepEqual(digits(21, 47, true), [BLANK, 9, 4, 7]);
  assert.deepEqual(digits(0, 0, true), [1, 2, 0, 0]);
  const box = { shape: "box", x: 0, y: 0.2, z: 0, w: 0.1, h: 0.4, d: 0.1 } as unknown as PackPart;
  assert.deepEqual([0, 1, 7, 8].map((n) => digitParts(box, n, 0.2, 0.08).length), [6, 2, 3, 7]);
  for (const p of digitParts(box, 8, 0.2, 0.08)) assert.ok(p.x - p.w / 2 >= -0.0501 && p.x + p.w / 2 <= 0.0501 && p.y >= 0.1999 && p.y + p.h <= 0.6001, "inside the digit");
});
