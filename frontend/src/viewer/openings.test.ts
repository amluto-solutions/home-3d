import assert from "node:assert/strict";
import { test } from "node:test";
import type { Opening } from "../model.ts";
import type { OpeningInfo } from "./build.ts";
import { ALWAYS } from "./geo.ts";
import { setWallTints } from "./palette.ts";
import { liveGroups } from "../live-parts.ts";
import { packItem, setPacks } from "../packs.ts";
import { blindInside, blindOpen, buildOpeningParts, CLOSED, coverWith, openingCover, lightCover, type OpeningState, sillBoards, stackedOnOpening } from "./openings.ts";

/** A window (or door) on the wall along x from (sx, sz), as the floor builder describes it. */
function info(id: string, sx: number, width: number, sill: number, top: number, extra: Partial<Opening> & { axis?: [number, number]; exterior?: boolean; sz?: number } = {}): OpeningInfo {
  const { axis = [1, 0], exterior = true, sz = 0, ...o } = extra;
  const opening: Opening = { id, room_id: "r", edge: 0, offset: sx + width / 2, width, type: "window", sill, height: top - sill, hinge: "left", leaves: 1, swing: "in", cover: null, contact: null, contact2: null, tilt: null, ...o };
  return { opening, bucket: 0, start: [sx, sz], axis, width, toRoom: [0, 1], faceRoom: 0.12, faceOut: 0.12, sill, top, hingeAtStart: true, exterior };
}

test("a window gets a board inside and a sill outside from 0.3 m sill height, interior walls only the board", () => {
  const low = info("low", 1, 1.2, 0.2, 1.5);
  const normal = info("w", 1, 1.2, 0.9, 2.2);
  assert.deepEqual(sillBoards(low, [low]), { inside: false, outside: false });
  assert.deepEqual(sillBoards(normal, [normal]), { inside: true, outside: true });
  const inner = info("i", 1, 1.2, 0.9, 2.2, { exterior: false });
  assert.deepEqual(sillBoards(inner, [inner]), { inside: true, outside: false });
});

test("a window directly above another opening of the same wall has no sill in automatic mode (#655)", () => {
  const lower = info("lower", 1, 1.2, 0.9, 2.0);
  const transom = info("transom", 1, 1.2, 2.0, 2.4);
  const all = [lower, transom];
  assert.equal(stackedOnOpening(transom, all), true);
  assert.equal(stackedOnOpening(lower, all), false);
  assert.deepEqual(sillBoards(transom, all), { inside: false, outside: false });
  assert.deepEqual(sillBoards(lower, all), { inside: true, outside: true });
  // a small gap (a transom bar) still counts, a big one does not
  const t2 = info("t2", 1, 1.2, 2.2, 2.4);
  assert.equal(stackedOnOpening(t2, [lower, t2]), true);
  const t3 = info("t3", 1, 1.2, 2.35, 2.45);
  assert.equal(stackedOnOpening(t3, [lower, t3]), false);
  // a transom light over a door, and the same wall drawn the other way round
  const door = info("door", 3, 0.9, 0, 2.05, { type: "door" });
  const fanlight = info("fan", 3.1, 0.7, 2.05, 2.4);
  assert.equal(stackedOnOpening(fanlight, [door, fanlight]), true);
  const reversed = info("rev", 2.2, 1.2, 2.0, 2.4, { axis: [-1, 0] });
  assert.equal(stackedOnOpening(reversed, [lower, reversed]), true);
});

test("windows beside each other, on another wall or hardly overlapping keep their sills", () => {
  const a = info("a", 1, 1.2, 0.9, 2.0);
  const beside = info("b", 2.4, 1.2, 2.0, 2.4);
  assert.equal(stackedOnOpening(beside, [a, beside]), false);
  const otherWall = info("o", 1, 1.2, 2.0, 2.4, { sz: 3 });
  assert.equal(stackedOnOpening(otherWall, [a, otherWall]), false);
  const across = info("x", 1, 1.2, 2.0, 2.4, { axis: [0, 1] });
  assert.equal(stackedOnOpening(across, [a, across]), false);
  const edge = info("e", 1.9, 1.2, 2.0, 2.4);
  assert.equal(stackedOnOpening(edge, [a, edge]), false);
});

test("the sill setting overrides the automatic rule", () => {
  const lower = info("lower", 1, 1.2, 0.9, 2.0);
  const forced = info("f", 1, 1.2, 2.0, 2.4, { sill_board: "inside" });
  assert.deepEqual(sillBoards(forced, [lower, forced]), { inside: true, outside: false });
  const outside = info("o", 1, 1.2, 0.9, 2.2, { sill_board: "outside", exterior: false });
  assert.deepEqual(sillBoards(outside, [outside]), { inside: false, outside: true });
  const none = info("n", 1, 1.2, 0.9, 2.2, { sill_board: "none" });
  assert.deepEqual(sillBoards(none, [none]), { inside: false, outside: false });
  // a terrace door gets none by itself; one chosen by hand lies at the floor (#702)
  const terrace = info("t", 1, 1.0, 0, 2.1);
  assert.deepEqual(sillBoards(terrace, [terrace]), { inside: false, outside: false });
  const chosen = info("tc", 1, 1.0, 0, 2.1, { sill_board: "inside" });
  assert.deepEqual(sillBoards(chosen, [chosen]), { inside: true, outside: false });
});

test("a board chosen by hand shows on a window down to the floor; a glass wall has none unless chosen (#702)", () => {
  const floorLong = info("f", 1, 1.2, 0, 2.2, { sill_board: "inside" });
  assert.deepEqual(sillBoards(floorLong, [floorLong]), { inside: true, outside: false });
  const out = info("o", 1, 1.2, 0, 2.2, { sill_board: "outside" });
  assert.deepEqual(sillBoards(out, [out]), { inside: false, outside: true });
  const glass = info("g", 1, 2.4, 0.9, 2.4, { style: "glass_wall" });
  assert.deepEqual(sillBoards(glass, [glass]), { inside: false, outside: false });
  const glassBoard = info("gb", 1, 2.4, 0.9, 2.4, { style: "glass_wall", sill_board: "inside" });
  assert.deepEqual(sillBoards(glassBoard, [glassBoard]), { inside: true, outside: false });
});

/** A garage door's leaf (y and z of every vertex) at a closed fraction: 2.4 m wide, 2.1 m high, the garage towards +z. */
function garageLeaf(style: Opening["style"], closed: number): { y: number[]; z: number[] } {
  const g = info("g", 0, 2.4, 0, 2.1, { type: "garage", style });
  const parts = buildOpeningParts([g], new Map([["g", { open: 0, tilt: 0, cover: closed, sensed: true }]]), 3);
  const pos = parts.blinds.getAttribute("position");
  const y: number[] = [];
  const z: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    y.push(pos.getY(i));
    z.push(pos.getZ(i));
  }
  return { y, z };
}

test("an up-and-over garage door hangs in its opening when shut and tilts up into a canopy when open (#24)", () => {
  const shut = garageLeaf("up_and_over", 1);
  assert.ok(shut.y.length > 0);
  assert.ok(Math.min(...shut.y) < 0.05 && Math.max(...shut.y) > 2.05, "shut: from the ground to the head");
  assert.ok(Math.max(...shut.z) - Math.min(...shut.z) < 0.1, "shut: upright in the wall");
  const open = garageLeaf("up_and_over", 0);
  assert.ok(Math.min(...open.y) > 1.9, `open: lying under the head (${Math.min(...open.y)})`);
  // about a third sticks out over the drive as a canopy, the rest lies in the garage
  assert.ok(Math.min(...open.z) < -0.5 && Math.min(...open.z) > -1, `canopy ${Math.min(...open.z)}`);
  assert.ok(Math.max(...open.z) > 1.1, `inside ${Math.max(...open.z)}`);
  // half way: tilted, neither upright nor flat
  const half = garageLeaf("up_and_over", 0.5);
  assert.ok(Math.min(...half.y) > 0.3 && Math.min(...half.y) < 1.9, `half ${Math.min(...half.y)}`);
  // a sectional door rolls up into the garage and never sticks out
  const sectional = garageLeaf(null, 0);
  assert.ok(Math.min(...sectional.z) > -0.2);
});

/**
 * Vertices of an opening's frames and glass standing above the cut height that do not fold away with the walls
 * (up to the door frame's head: the small light over an outside door is not part of the opening).
 */
function standingAboveCut(o: OpeningInfo, st: OpeningState, cut: number): number {
  const parts = buildOpeningParts([o], new Map([[o.opening.id, st]]), cut);
  let n = 0;
  for (const geo of [parts.frames, parts.glass]) {
    const pos = geo.getAttribute("position");
    const fold = geo.getAttribute("fold");
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > cut + 1e-6 && pos.getY(i) < o.top + 0.05 && fold.getX(i) === ALWAYS) n++;
  }
  return n;
}

test("with cut walls, door leaves and window sashes are cut at the wall height whether shut, opening or open (#244)", () => {
  const cut = 1.2;
  const states = [0, 0.03, 0.3, 0.7, 1];
  for (const style of ["interior", "front", "front_glass", "sidelight", "sidelights", "glass", "sliding"] as const) {
    for (const leaves of [1, 2] as const) {
      for (const swing of ["in", "out"] as const) {
        const door = info("d", 1, 1.6, 0, 2.05, { type: "door", style, leaves, swing });
        for (const open of states) assert.equal(standingAboveCut(door, { open, open2: open, tilt: 0, cover: null, sensed: true }, cut), 0, `${style} x${leaves} ${swing} at ${open}`);
      }
    }
  }
  // a door standing open by its own angle without a sensor, and an unlocked one with its glowing edge
  const angled = info("a", 1, 0.9, 0, 2.05, { type: "door", open_angle: 90 });
  assert.equal(standingAboveCut(angled, { open: 0.5, tilt: 0, cover: null, sensed: false, unlocked: true }, cut), 0);
  for (const style of ["standard", "bars"] as const) {
    for (const leaves of [1, 2] as const) {
      const win = info("w", 1, 1.4, 0.9, 2.2, { style, leaves });
      for (const open of states) {
        assert.equal(standingAboveCut(win, { open, open2: open, tilt: 0, cover: 0.5 }, cut), 0, `${style} x${leaves} open ${open}`);
        assert.equal(standingAboveCut(win, { open: 0, tilt: open, tilt2: open, cover: null }, cut), 0, `${style} x${leaves} tilted ${open}`);
      }
    }
  }
});

test("a tilted sash is cut at the wall's cut height in the room, not along its own slant (#244)", () => {
  const cut = 1.5;
  const win = info("w", 1, 1.2, 0.9, 2.2);
  const parts = buildOpeningParts([win], new Map([["w", { open: 0, tilt: 1, cover: null }]]), cut);
  const pos = parts.frames.getAttribute("position");
  const fold = parts.frames.getAttribute("fold");
  let lowestFolding = Infinity;
  for (let i = 0; i < pos.count; i++) if (fold.getX(i) !== ALWAYS) lowestFolding = Math.min(lowestFolding, pos.getY(i));
  assert.ok(Math.abs(lowestFolding - cut) < 1e-6, `the folding part starts at ${lowestFolding}`);
});

test("a venetian blind is drawn as single slats that turn; shut it is the plain blind; the light follows the slats (#453)", () => {
  const w = info("w", 1, 1.2, 0.9, 2.3);
  const tris = (slats: number | null | undefined, o: Partial<Opening> = {}) =>
    buildOpeningParts([info("w", 1, 1.2, 0.9, 2.3, o)], new Map([["w", { open: 0, tilt: 0, cover: 1, slats }]]), 99).blinds.getAttribute("position").count / 3;
  // a roller shutter and a shut venetian blind: one panel (two triangles)
  assert.equal(tris(undefined), 2);
  assert.equal(tris(null), 2);
  assert.equal(tris(0), 2);
  // open slats: one strip every 7 cm over the 1.4 m of the window, inside the room too
  assert.equal(tris(1), 20 * 2);
  assert.equal(tris(0.5), 20 * 2);
  assert.equal(tris(0.5, { blind_side: "inside" }), 20 * 2);
  // level slats lie flat, half-open ones rise from one edge to the other; outside the outer edge is the low one
  const slat = (slats: number, o: Partial<Opening> = {}) => {
    const pos = buildOpeningParts([info("w", 1, 1.2, 0.9, 2.3, o)], new Map([["w", { open: 0, tilt: 0, cover: 1, slats }]]), 99).blinds.getAttribute("position");
    // vertex 0 is the low edge, vertex 2 the high one
    return { rise: pos.getY(2) - pos.getY(0), lowZ: pos.getZ(0), highZ: pos.getZ(2) };
  };
  assert.ok(Math.abs(slat(1).rise) < 1e-6);
  assert.ok(slat(0.5).rise > 0.03);
  assert.ok(slat(0.5).lowZ < slat(0.5).highZ, "outside: the edge away from the room drops");
  assert.ok(slat(0.5, { blind_side: "inside" }).lowZ > slat(0.5, { blind_side: "inside" }).highZ, "inside: the edge towards the room drops");
  // a blind half way down shows only the slats it has let down
  const half = buildOpeningParts([w], new Map([["w", { open: 0, tilt: 0, cover: 0.5, slats: 1 }]]), 99).blinds.getAttribute("position").count / 6;
  assert.equal(half, 10);
  // light: a blind that is down lets through what its slats leave open
  assert.equal(lightCover({ cover: 1, slats: null }), 1);
  assert.equal(lightCover({ cover: 1, slats: 1 }), 0);
  assert.equal(lightCover({ cover: 0.5, slats: 0.5 }), 0.25);
  assert.equal(lightCover({ cover: null }), 0);
  assert.equal(lightCover(undefined), 0);
  // a garage door never turns into slats
  assert.equal(tris(1, { type: "garage" }) > 0 && tris(1, { type: "garage" }) <= 4, true);
});

test("a blind set to hang inside is a roller shade on the room's side of the wall; outside stays the default (#453)", () => {
  const zs = (o: Partial<Opening>) => {
    const w = info("w", 1, 1.2, 0.9, 2.3, o);
    const pos = buildOpeningParts([w], new Map([["w", { open: 0, tilt: 0, cover: 0.5 }]]), 99).blinds.getAttribute("position");
    return Array.from({ length: pos.count }, (_, i) => pos.getZ(i));
  };
  // the wall's faces lie 12 cm to either side of its axis (z = 0), the room on the +z side
  assert.ok(zs({}).every((z) => z < -0.12), "outside: in front of the outer face");
  assert.ok(zs({ blind_side: "outside" }).every((z) => z < -0.12));
  assert.ok(zs({ blind_side: "inside" }).every((z) => z > 0.12), "inside: in front of the room's face");
  // the cassette sits on the room's side above the opening too
  const frames = (o: Partial<Opening>) => {
    const pos = buildOpeningParts([info("w", 1, 1.2, 0.9, 2.3, o)], new Map([["w", { open: 0, tilt: 0, cover: 0 }]]), 99).frames.getAttribute("position");
    const above: number[] = [];
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 2.3 + 1e-6) above.push(pos.getZ(i));
    return above;
  };
  assert.ok(frames({}).every((z) => z < 0), "outside: the box hangs outside");
  assert.ok(frames({ blind_side: "inside" }).length > 0 && frames({ blind_side: "inside" }).every((z) => z > 0.12 - 1e-6), "inside: the cassette on the room's side");
  // a garage door has no shade inside
  assert.equal(blindInside({ type: "garage", blind_side: "inside" }), false);
  assert.equal(blindInside({ type: "door", blind_side: "inside" }), true);
  assert.equal(blindInside({ type: "window", blind_side: "outside" }), false);
  assert.equal(blindInside({ type: "window" }), false);
});

test("a garage door is the door only: no roller shutter or shutter box in front of it (#1094)", () => {
  const ys = (parts: ReturnType<typeof buildOpeningParts>, which: ("frames" | "blinds")[] = ["frames", "blinds"]) => {
    const out: number[] = [];
    for (const g of which.map((k) => parts[k])) {
      const pos = g.getAttribute("position");
      for (let i = 0; i < pos.count; i++) out.push(pos.getY(i));
    }
    return out;
  };
  for (const style of [null, "up_and_over"] as const) {
    const gate = info("g", 1, 2.5, 0, 2.1, { type: "garage", style });
    for (const cover of [1, 0.5, 0]) {
      const parts = buildOpeningParts([gate], new Map([["g", { open: 0, tilt: 0, cover }]]), 99);
      // the shutter box would stand in the frames above the head; an up-and-over leaf itself swings above it half way
      assert.ok(Math.max(...ys(parts, style ? ["frames"] : ["frames", "blinds"])) < 2.1 + 0.05, `no shutter box above the door (${style ?? "sectional"}, closed ${cover})`);
    }
  }
  // a window with a cover still gets its shutter and box
  const w = info("w", 1, 1.2, 0.9, 2.2, { cover: "cover.w" });
  assert.ok(Math.max(...ys(buildOpeningParts([w], new Map([["w", { open: 0, tilt: 0, cover: 1 }]]), 99))) > 2.3);
});

/** A roller garage door at a closed fraction: its curtain (blinds) and box, rails, bar (frames) as y and n-extent lists. */
function rollerParts(closed: number, inside: boolean) {
  const g = info("r", 0, 2.4, 0, 2.1, { type: "garage", style: "roller", blind_side: inside ? "inside" : null });
  return buildOpeningParts([g], new Map([["r", { open: 0, tilt: 0, cover: closed, sensed: true }]]), 99);
}
function extent(geo: ReturnType<typeof rollerParts>["blinds"], axis: "y" | "z"): [number, number] {
  const pos = geo.getAttribute("position");
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const v = axis === "y" ? pos.getY(i) : pos.getZ(i);
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return [lo, hi];
}

test("a roller garage door winds up into its box: slats from the head down to the closed fraction (#632)", () => {
  const shut = extent(rollerParts(1, false).blinds, "y");
  assert.ok(shut[0] < 0.2 && shut[1] > 2.05, `shut curtain spans the opening ${shut}`);
  const half = extent(rollerParts(0.5, false).blinds, "y");
  assert.ok(half[0] > 1.0 && half[0] < 1.2 && half[1] > 2.05, `half: lower edge near the middle ${half}`);
  // open: no slats left, they sit wound in the box
  assert.equal(rollerParts(0, false).blinds.getAttribute("position").count, 0);
  // eased, no jumps: a tiny change in the position moves the lower edge a tiny bit
  const a = extent(rollerParts(0.51, false).blinds, "y")[0];
  const b = extent(rollerParts(0.5, false).blinds, "y")[0];
  assert.ok(Math.abs(a - b) < 0.05, `no jump ${a} ${b}`);
});

test("a roller garage door has its box over the head and a rail on each side, outside or inside (#632)", () => {
  for (const inside of [false, true]) {
    const open = rollerParts(0, inside);
    const [y0, y1] = extent(open.frames, "y");
    assert.ok(y1 > 2.1 + 0.2, `box stands above the head (${y1})`);
    assert.ok(y0 < 0.01, `rails run to the floor (${y0})`);
    const [z0, z1] = extent(open.frames, "z");
    // the garage lies towards +z: the box is on that side inside, on the other side outside (the door is at z 0 in the test wall)
    if (inside) assert.ok(z1 > 0.2, `box in the room ${z1}`);
    else assert.ok(z0 < -0.2, `box outside ${z0}`);
  }
});

const amount = (o: OpeningInfo, state: Partial<OpeningState> = {}) => {
  const parts = buildOpeningParts([o], new Map([[o.opening.id, { open: null, tilted: false, cover: null, locked: null, unlocked: false, ...state } as unknown as OpeningState]]), 2.5);
  const c = parts.frames.getAttribute("color");
  let own = 0;
  for (let i = 0; i < c.count; i++) if (c.getX(i) >= 1.9) own++;
  return { frames: c.count, own, glass: parts.glass.getAttribute("position") };
};
const lowest = (g: { count: number; getY(i: number): number }) => Math.min(...Array.from({ length: g.count }, (_, i) => g.getY(i)));

test("a glass door has as many panes as it says, and a solid lower part (#923)", () => {
  const door = (extra: Partial<Opening>) => amount(info("d", 1, 1.6, 0, 2.1, { type: "door", style: "glass", ...extra }));
  const plain = door({});
  assert.deepEqual(door({ panes: [1, 1] }).frames, plain.frames, "one pane is the plain door");
  const barred = door({ panes: [3, 5] });
  // 2 upright and 4 level bars, each a box as every rail is
  const bar = door({ panes: [2, 1] }).frames - plain.frames;
  assert.equal(barred.frames - plain.frames, 6 * bar);
  assert.equal(door({ panes: [3, 5], leaves: 2 }).frames - door({ leaves: 2 }).frames, 12 * bar, "both leaves of a double door");
  assert.ok(lowest(plain.glass) < 0.13);
  assert.ok(Math.abs(lowest(door({ panel_height: 0.7 }).glass) - 0.7) < 1e-6);
  assert.ok(lowest(door({ panel_height: 3 }).glass) < 2, "some glass is always left");
});

test("small panes at the top of a solid door: on both faces, in each leaf, in place of the style's own (#927)", () => {
  const door = (extra: Partial<Opening>) => amount(info("d", 1, 0.9, 0, 2.1, { type: "door", style: "interior", ...extra }));
  const plain = door({});
  assert.equal(plain.glass.count, 0);
  const pane = door({ top_panes: 1 }).glass.count;
  assert.ok(pane > 0);
  for (const n of [2, 3, 4]) assert.equal(door({ top_panes: n }).glass.count, n * pane, String(n));
  assert.ok(lowest(door({ top_panes: 3 }).glass) > 1.5, "only the top");
  const z = door({ top_panes: 2 }).glass;
  assert.equal(new Set(Array.from({ length: z.count }, (_, i) => Math.round(z.getZ(i) * 1000))).size, 2, "both faces");
  assert.equal(door({ top_panes: 3, leaves: 2 }).glass.count, 6 * pane);
  assert.equal(door({ top_panes: 3, style: "front" }).glass.count, 3 * pane, "without the slit beside the handle");
  assert.deepEqual(door({ top_panes: 3, style: "glass" }), door({ style: "glass" }), "a glass door has its own panes");
  assert.deepEqual(door({ top_panes: 0 }), plain);
});

test("fixed panes over a window: the sashes end under them, a shaped window has none (#920)", () => {
  const win = (extra: Partial<Opening>) => amount(info("w", 1, 1.2, 0.9, 2.2, { style: "standard", height: 1.3, ...extra }), CLOSED);
  const plain = win({});
  assert.deepEqual(win({ top_panes: null }), plain);
  assert.equal(win({ top_panes: 1 }).glass.count, plain.glass.count + 6, "one more pane of glass");
  const step = win({ top_panes: 3 }).frames - win({ top_panes: 2 }).frames;
  assert.equal(win({ top_panes: 2 }).frames - win({ top_panes: 1 }).frames, step, "a bar for each more pane");
  const heights = (g: { count: number; getY(i: number): number }) => new Set(Array.from({ length: g.count }, (_, i) => Math.round(g.getY(i) * 100) / 100));
  assert.ok(heights(win({ top_panes: 1, top_height: 0.3 }).glass).has(1.84), "0.3 m of glass under the frame");
  assert.ok(lowest(win({ top_panes: 1, top_height: 3 }).glass) < 1.2, "the sashes keep their glass");
  assert.deepEqual(win({ top_panes: 2, style: "glass_wall" }), win({ style: "glass_wall" }));
});

test("curtains or a venetian blind without a cover hang inside; a cover wins, and an unknown word draws nothing (#920)", () => {
  const win = (extra: Partial<Opening>, cover: number | null = null) => {
    const i = info("w", 1, 1.2, 0.9, 2.2, extra);
    const g = buildOpeningParts([i], new Map([["w", { ...CLOSED, cover }]]), 99).frames.getAttribute("position");
    return { count: g.count, xs: Array.from({ length: g.count }, (_, k) => g.getX(k)) };
  };
  const plain = win({}).count;
  assert.equal(win({ dressing: "pleated" }).count, plain);
  assert.equal(win({ dressing: "curtains" }, 0.5).count, win({}, 0.5).count, "the real blind is drawn alone");
  const [open, half, shut] = [null, 50, 100].map((dressing_closed) => win({ dressing: "curtains", dressing_closed }));
  assert.ok(open.count > plain && open.count === shut.count, "the same cloth, open or closed");
  // the middle of the window: free when open and half open, covered when closed
  const middle = (g: { xs: number[] }) => g.xs.filter((x) => Math.abs(x - 1.6) < 0.001).length;
  assert.ok(middle(shut) > middle(half) && middle(half) === middle(open));
  const slats = [0, 50, 100].map((dressing_closed) => win({ dressing: "venetian", dressing_closed }).count);
  assert.ok(slats[0] < slats[1] && slats[1] < slats[2], "more slats the further it is down");
  const o = info("w", 1, 1.2, 0.9, 2.2, { dressing: "curtains", dressing_closed: 50 }).opening;
  assert.equal(openingCover(o, CLOSED), 0.5, "it keeps half the light out");
  assert.equal(openingCover(o, { cover: 0.2 }), 0.2);
});

test("a wooden garage door is made of boards in every style, in its stain, and still moves (#920)", () => {
  for (const style of ["sectional", "up_and_over", "roller"] as const) {
    const door = (extra: Partial<Opening>, cover: number) => {
      const g = buildOpeningParts([info("g", 1, 2.4, 0, 2.1, { type: "garage", style, ...extra })], new Map([["g", { ...CLOSED, cover }]]), 99).frames;
      return g.getAttribute("position").count;
    };
    const wood = { leaf_finish: "wood" };
    assert.ok(door(wood, 1) > door({}, 1), style);
    assert.equal(door({ leaf_finish: "bark" }, 1), door({}, 1), `${style}: an unknown word is a plain door`);
    assert.ok(door(wood, 0) > 0);
  }
});

test("a window's glazing bars take the panes it says, two by two without (#923)", () => {
  const win = (extra: Partial<Opening>) => amount(info("w", 1, 1.2, 0.9, 2.2, { style: "bars", ...extra })).frames;
  assert.equal(win({ panes: [2, 2] }), win({}));
  assert.ok(win({ panes: [3, 4] }) > win({}));
});

test("frames take the house's colour, an opening's own wins; other looks and plans without one stay as they were (#923)", () => {
  const win = info("w", 1, 1.2, 0.9, 2.2);
  const own = info("w", 1, 1.2, 0.9, 2.2, { frame_color: "#7a2f2f" });
  try {
    setWallTints(false, null, "#223344");
    assert.ok(amount(own).own > 0, "a chosen colour is kept in Neon, Day and High contrast too (#927)");
    setWallTints(true);
    assert.equal(amount(win).own, 0);
    assert.ok(amount(own).own > 0);
    setWallTints(true, null, "#223344");
    const colours = (o: OpeningInfo) => {
      const c = buildOpeningParts([o], new Map(), 2.5).frames.getAttribute("color");
      return new Set(Array.from({ length: c.count }, (_, i) => c.getX(i) > 1.9 && (c.getX(i) > c.getZ(i) ? "red" : "blue")));
    };
    assert.deepEqual([colours(win).has("blue"), colours(win).has("red")], [true, false]);
    assert.deepEqual([colours(own).has("blue"), colours(own).has("red")], [false, true]);
  } finally {
    setWallTints(false);
  }
});

/** The colours people chose that the opening is drawn in, by where they are: the mean depth (z) of each. */
const chosen = (o: OpeningInfo, state: Partial<OpeningState> = {}) => {
  const { frames } = buildOpeningParts([o], new Map([[o.opening.id, { open: 0, tilted: false, cover: 1, locked: null, unlocked: false, ...state } as unknown as OpeningState]]), 2.5);
  const [c, p] = [frames.getAttribute("color"), frames.getAttribute("position")];
  const out: Record<string, { n: number; z: number }> = {};
  for (let i = 0; i < c.count; i++) {
    if (c.getX(i) < 1.9) continue;
    const [r, g, b] = [c.getX(i), c.getY(i), c.getZ(i)];
    const e = (out[r > g && r > b ? "red" : g > b ? "green" : "blue"] ??= { n: 0, z: 0 });
    e.z = (e.z * e.n + p.getZ(i)) / (e.n + 1);
    e.n++;
  }
  return out;
};

test("a door takes its own colour, its other side another, and inside doors the house's (#923)", () => {
  const door = (extra: Partial<Opening>, exterior = false) => ({ ...info("d", 1, 0.9, 0, 2.1, { type: "door", ...extra }), exterior });
  try {
    setWallTints(true);
    assert.deepEqual(chosen(door({})), {}, "without a choice nothing is marked");
    assert.deepEqual(Object.keys(chosen(door({ leaf_color: "#aa2222" }))), ["red"]);
    // the room lies towards +z (the wall's local frame below)
    const room = door({}).toRoom[1];
    for (const swing of ["in", "out"] as const) {
      const two = chosen(door({ leaf_color: "#aa2222", leaf_color_out: "#22aa22", swing }));
      assert.ok(room * (two.red.z - two.green.z) > 0, `${swing}: the first colour is on the room's side`);
    }
    // an open door is orange, whatever its colour
    assert.deepEqual(chosen(door({ leaf_color: "#aa2222" }), { open: 1 }), {});
    setWallTints(true, null, null, "#2222aa");
    assert.deepEqual(Object.keys(chosen(door({}))), ["blue"]);
    assert.deepEqual(Object.keys(chosen(door({ leaf_color: "#aa2222" }))), ["red"], "its own wins");
    assert.deepEqual(chosen(door({}, true)), {}, "not the doors to the outside");
    assert.deepEqual(chosen(door({ style: "passage" })), {});
    // a glass door: the frame's colour on the rails, the door's on the solid part
    const glass = chosen(door({ style: "glass", panel_height: 0.8, frame_color: "#22aa22", leaf_color: "#aa2222" }));
    assert.ok(glass.green.n > glass.red.n && glass.red.n > 0);
    setWallTints(false, null, null, "#2222aa");
    assert.deepEqual(Object.keys(chosen(door({ leaf_color: "#aa2222" }))), ["red"], "in every look (#927)");
    assert.deepEqual(Object.keys(chosen(door({}))), ["blue"]);
  } finally {
    setWallTints(false);
  }
});

test("garage doors of every kind take a colour, shut and half open, and keep their slats without (#923)", () => {
  try {
    setWallTints(true);
    for (const style of ["sectional", "up_and_over", "roller"] as const) for (const cover of [1, 0.5]) {
      const gate = (extra: Partial<Opening>) => ({ ...info("g", 1, 2.4, 0, 2.1, { type: "garage", style, ...extra }), exterior: true });
      const got = chosen(gate({ leaf_color: "#aa2222", leaf_color_out: "#22aa22" }), { cover });
      assert.ok(got.red?.n && got.green?.n, `${style} ${cover}`);
      const count = (o: OpeningInfo) => buildOpeningParts([o], new Map([["g", { open: 0, cover } as unknown as OpeningState]]), 2.5).blinds.getAttribute("position").count;
      assert.ok(count(gate({})) > 0);
      assert.equal(count(gate({ leaf_color: "#aa2222" })), 0, "not drawn twice");
    }
  } finally {
    setWallTints(false);
  }
});

test("the panes at the top of a door are small, lie flat and stand evenly, for every count and width (#927)", async () => {
  const { topPaneSize } = await import("./openings.ts");
  for (const leaf of [0.35, 0.45, 0.7, 0.9, 1.25])
    for (let n = 1; n <= 6; n++) {
      const { pane, gap, high } = topPaneSize(leaf, 2, n);
      assert.ok(pane > 0.03 && pane <= 0.22 && high <= 0.13 && high < pane, `${leaf} ${n}`);
      assert.ok(gap > 0.015 && Math.abs(n * pane + (n + 1) * gap - leaf) < 1e-9, `${leaf} ${n}`);
    }
  const { pane, high } = topPaneSize(0.9, 2, 2);
  assert.ok(Math.abs(pane - 0.22) < 1e-9 && Math.abs(high - 0.13) < 1e-9);
});

test("a curtain or a blind with a motor fitted to a window keeps its light in; an insect screen and one at another window do not", () => {
  const o = info("w", 1, 1.2, 0.9, 2.2, {}).opening;
  const item = (type: string, opening: string | null = "w") => [{ id: "c", type: `pack:amluto.x:${type}`, opening }];
  const cover = (items: ReturnType<typeof item>, open: number | null) => coverWith(o, CLOSED, items, () => open);
  assert.equal(cover(item("eyelet_curtain_motor"), 0), 1);
  assert.equal(cover(item("blackout_cassette_roll_motor"), 0.25), 0.75);
  assert.equal(cover(item("eyelet_curtain_motor"), 1), 0);
  assert.equal(cover(item("eyelet_curtain_motor"), null), 0);
  assert.equal(cover(item("insect_screen_roll_motor"), 0), 0);
  assert.equal(cover(item("eyelet_curtain_motor", "other"), 0), 0);
  assert.equal(coverWith(o, { cover: 0.9 }, item("eyelet_curtain_motor"), () => 0.5), 0.9, "the one that is further down");
});

test("shutters with leaves of their own and a blind drawn closed keep the light in; curtains drawn open let it through (Neon's patch of daylight)", () => {
  const o = info("w", 1, 1.2, 0.9, 2.2, {}).opening;
  const box = (extra = {}) => ({ shape: "box", x: 0, z: 0, w: 0.94, d: 0.1, y: 0.03, h: 0.93, color: "fabric", ...extra });
  const pack = (id: string, parts: object[]) => ({ id, name: { en: id }, size: [1.2, 0.1, 1.3], group: "deco", mount: "wall", parts });
  setPacks([{ id: "t.blinds", name: { en: "T" }, items: [pack("shutter_panels", [box({ bind: { slot: "cover", kind: "open", hinge: "left", amount: 165 } })]), pack("roller_blind_120", [box()]), pack("curtains_pole", [box({ w: 0.2 })]), pack("insect_blind", [box()])] }] as never);
  const at = (id: string, values = new Map<string, number>()) => {
    const f = { id: "f", type: `pack:t.blinds:${id}`, opening: "w" };
    return coverWith(o, CLOSED, [f], () => blindOpen(f, values));
  };
  const key = [...liveGroups(packItem("pack:t.blinds:shutter_panels")!.parts).keys()][0];
  assert.equal(at("shutter_panels"), 1, "without an entity as it is drawn");
  assert.equal(at("shutter_panels", new Map([[`f|${key}`, 1]])), 0);
  assert.equal(at("shutter_panels", new Map([[`f|${key}`, 0]])), 1);
  assert.equal(at("roller_blind_120"), 1);
  assert.equal(at("curtains_pole"), 0);
  assert.equal(at("insect_blind"), 0);
  setPacks([]);
});
