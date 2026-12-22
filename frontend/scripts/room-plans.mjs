// Test plans for "Find the rooms" (#716): floor plans with known rooms, drawn the ways estate agents, architects and
// phones make them. Used by measure-rooms.mjs and render-find-rooms.mjs. The walls come from the app's own wall maker
// (geometry/walls.ts), so the known rooms mean exactly what a stored plan means: outer walls outside the outline,
// inner walls centred on it. Everything here is made up.

import { generateWalls } from "../src/geometry/walls.ts";
import { polygonArea } from "../src/model.ts";

const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// ---- houses: rooms (metres), doors [x, y, width], windows [x, y, width] on a wall's line; `o: 1` = a passage without a door

const BUNGALOW = {
  rooms: [
    ["Living room", box(0, 0, 5.2, 4.6)], ["Kitchen", box(5.2, 0, 8.4, 3.4)], ["Bedroom 1", box(8.4, 0, 12, 3.8)],
    ["Hall", [[5.2, 3.4], [8.4, 3.4], [8.4, 3.8], [8.4, 5], [5.2, 5], [5.2, 4.6]]],
    ["Bathroom", box(0, 4.6, 2.4, 7.6)], ["Study", [[2.4, 4.6], [5.2, 4.6], [5.2, 5], [5.2, 7.6], [2.4, 7.6]]], ["Bedroom 2", box(5.2, 5, 8.4, 7.6)], ["Bedroom 3", [[8.4, 3.8], [12, 3.8], [12, 7.6], [8.4, 7.6], [8.4, 5]]],
  ],
  doors: [[5.2, 4, 0.85], [6.4, 3.4, 0.85], [8.4, 4.4, 0.8], [7, 5, 0.8], [2.4, 5.3, 0.7], [3.2, 4.6, 0.8], [8.4, 2.9, 0.8]],
  windows: [[2.5, 0, 2.4], [6.8, 0, 1.4], [10.2, 0, 1.6], [0, 6, 0.8], [3.8, 7.6, 1.4], [6.8, 7.6, 1.4], [12, 5.8, 1.8]],
  things: [["sofa", 1.5, 0.6, 2.2, 0.9, 0], ["table", 3.9, 3, 1.6, 0.9, 0], ["counter", 6.8, 0.32, 3, 0.6, 0], ["bed", 10.8, 1.2, 1.6, 2, 0], ["bath", 0.45, 6.2, 0.75, 1.7, 0], ["wc", 1.6, 7.25, 0.4, 0.6, 180], ["desk", 4.4, 7.2, 1.4, 0.7, 180], ["bed", 6, 6.6, 1.4, 1.9, 0], ["bed", 11, 6.4, 1.6, 2, 0], ["wardrobe", 8.8, 6.6, 0.6, 1.8, 0]],
};
/** An L-shaped living space open to the kitchen, an L-shaped hall. */
const OPEN = {
  rooms: [
    ["Living / dining", [[0, 0], [7.5, 0], [7.5, 3.2], [4.4, 3.2], [4.4, 6.8], [0, 6.8]]],
    ["Hall", [[4.4, 3.2], [7.5, 3.2], [9.1, 3.2], [9.1, 4.6], [6.2, 4.6], [6.2, 6.8], [4.4, 6.8]]],
    ["Bedroom", box(9.1, 0, 12.6, 4.6)], ["Dressing", box(7.5, 0, 9.1, 3.2)], ["Bathroom", box(6.2, 4.6, 9.1, 6.8)], ["Guest room", box(9.1, 4.6, 12.6, 6.8)],
  ],
  doors: [[4.4, 5.4, 0.9], [7.5, 1.9, 0.8], [9.1, 3.9, 0.8], [7.4, 4.6, 0.75], [9.1, 1.4, 0.8], [9.1, 5.6, 0.75], [5.3, 6.8, 1]],
  windows: [[2.2, 0, 2.6], [5.6, 0, 1.4], [0, 4.8, 2.4], [11, 0, 1.8], [12.6, 5.7, 1.1], [7.6, 6.8, 0.6]],
  things: [["sofa", 1, 5.8, 2.2, 0.9, 0], ["table", 2.4, 2.6, 1.9, 0.95, 0], ["counter", 6, 0.32, 2.7, 0.6, 0], ["bed", 11.6, 2.4, 1.8, 2, 90], ["bath", 8.6, 5.7, 0.75, 1.7, 0], ["wc", 6.9, 6.5, 0.4, 0.6, 180], ["bed", 10.4, 6.2, 1.9, 0.9, 0]],
};
/** An L-shaped house with a garage, stairs and a toilet. */
const HOUSE = {
  rooms: [
    ["Garage", box(0, 0, 3.4, 6)], ["Kitchen", box(3.4, 0, 7.2, 4)], ["Dining", box(7.2, 0, 11, 4)], ["Entrance", box(3.4, 4, 5.6, 8.4)], ["WC", box(5.6, 4, 7.2, 5.4)],
    ["Stairs", box(5.6, 5.4, 7.2, 8.4)], ["Lounge", box(7.2, 4, 11, 9.6)],
  ],
  doors: [[3.4, 5, 0.8], [4.5, 4, 0.8], [7.2, 2, 1.2], [5.6, 4.8, 0.7], [5.6, 6.2, 0.9, { o: 1 }], [4.4, 8.4, 1], [9.4, 4, 1.2, { o: 1 }], [7.2, 7.4, 0.8]],
  windows: [[1.7, 0, 1.6], [5.2, 0, 1.8], [9.1, 0, 2.2], [11, 6.8, 2.6], [9.1, 9.6, 3.2]],
  things: [["counter", 5.3, 0.32, 3.4, 0.6, 0], ["table", 9.2, 1.9, 2, 1, 0], ["wc", 6.8, 4.35, 0.4, 0.6, 0], ["stairs", 6.6, 6.9, 0.95, 2.7, 0], ["sofa", 10.4, 7, 0.9, 2.3, 0], ["sofa", 8.6, 9.1, 2, 0.8, 0], ["car", 1.7, 2.9, 1.8, 4.3, 0]],
};
/** A flat along a corridor. */
const FLAT = {
  rooms: [
    ["Corridor", box(0, 3.6, 13, 4.9)], ["Living", box(0, 0, 4.7, 3.6)], ["Kitchen", box(4.7, 0, 7.2, 3.6)], ["Bath", box(7.2, 0, 9.1, 3.6)], ["Bedroom", box(9.1, 0, 13, 3.6)],
    ["Room 2", box(0, 4.9, 3.9, 8.6)], ["Room 3", box(3.9, 4.9, 7.6, 8.6)], ["Store", box(7.6, 4.9, 9, 8.6)], ["Office", box(9, 4.9, 13, 8.6)],
  ],
  doors: [[2.6, 3.6, 0.85], [6, 3.6, 0.8], [8, 3.6, 0.75], [10.4, 3.6, 0.8], [1.4, 4.9, 0.8], [5.4, 4.9, 0.8], [8.3, 4.9, 0.7], [11.6, 4.9, 0.8], [0, 4.25, 0.9], [4.7, 1.2, 0.8]],
  windows: [[2.4, 0, 2.8], [6, 0, 1.2], [8.2, 0, 0.6], [11, 0, 2], [2, 8.6, 1.8], [5.8, 8.6, 1.8], [11, 8.6, 2]],
  things: [["sofa", 1.4, 0.65, 2.2, 0.9, 0], ["counter", 6.88, 1.8, 0.6, 3, 0], ["bath", 7.75, 1, 0.75, 1.7, 0], ["wc", 8.7, 0.4, 0.4, 0.6, 0], ["bed", 11.8, 1.4, 1.8, 2, 0], ["bed", 1.1, 7.4, 1.4, 2, 0], ["bed", 6.6, 7.4, 1.4, 2, 0], ["desk", 12.6, 6.8, 0.7, 1.5, 0]],
};
/** Slanted walls: a cut-off corner and a bay. */
const SLANT = {
  rooms: [
    ["Living", [[0, 0], [6, 0], [6, 5], [2, 5], [0, 3]]], ["Kitchen", box(6, 0, 9.6, 3.2)], ["Bedroom", [[6, 3.2], [9.6, 3.2], [9.6, 5.6], [8.4, 7.4], [6, 7.4], [6, 5]]], ["Bath", box(3.4, 5, 6, 7.4)],
  ],
  doors: [[6, 2.2, 0.8], [6, 4.2, 0.8], [6, 6.2, 0.75], [4.4, 5, 0.8]],
  windows: [[3, 0, 2.6], [7.8, 0, 1.4], [0, 1.5, 1.4], [9.6, 4.4, 1.2]],
  things: [["sofa", 3.2, 0.6, 2.2, 0.9, 0], ["counter", 9.28, 1.6, 0.6, 3, 0], ["bed", 7.6, 6.3, 1.6, 2, 0], ["bath", 5.6, 6.4, 0.7, 1.7, 0]],
};

const base = { outer: 0.3, inner: 0.12, wall: "solid", ink: "#16181c", ppm: 90, labels: true, things: true, windows: "lines", swings: true };

/** The named plans: what each one tests. */
export const PLANS = [
  { ...base, id: "solid", what: "solid black walls, door swings, furniture", house: BUNGALOW },
  { ...base, id: "thin", what: "thin solid walls (12 and 7 cm)", house: BUNGALOW, outer: 0.12, inner: 0.07 },
  { ...base, id: "grey", what: "grey walls with an outline", house: HOUSE, wall: "grey" },
  { ...base, id: "hatched", what: "hatched walls", house: BUNGALOW, wall: "hatch", outer: 0.36, inner: 0.16 },
  { ...base, id: "hollow", what: "hollow walls, two lines", house: FLAT, wall: "hollow" },
  { ...base, id: "coloured", what: "rooms filled with colour, grey walls", house: OPEN, wall: "solid", ink: "#4a4e57", fills: ["#f6d9b8", "#cfe3f5", "#d6ecc9", "#f3cfd4", "#c4d8d2", "#ead9f0"] },
  { ...base, id: "open", what: "L-shaped hall, open living space", house: OPEN },
  { ...base, id: "house", what: "L-shaped house, stairs, toilet, wide passages", house: HOUSE, outer: 0.38 },
  { ...base, id: "dimensions", what: "dimension lines, much text", house: FLAT, dims: true, notes: true },
  { ...base, id: "furniture", what: "heavy furniture, some filled dark, against the walls", house: FLAT, darkThings: true, threshold: true },
  { ...base, id: "slanted", what: "slanted outer walls", house: SLANT },
  { ...base, id: "leaning", what: "scan leaning by 2.3°", house: HOUSE, lean: 2.3 },
  { ...base, id: "low", what: "low resolution (32 px a metre), JPEG", house: BUNGALOW, ppm: 32, jpeg: 0.5 },
  { ...base, id: "shade", what: "photo from above with shade and noise", house: OPEN, shade: 0.55, noise: 14, lean: -0.8, jpeg: 0.7 },
  { ...base, id: "angle", what: "photo at an angle, straightened with the four corners", house: BUNGALOW, photo: true, shade: 0.3, noise: 8, jpeg: 0.8 },
  { ...base, id: "single", what: "walls as single thin lines", house: FLAT, wall: "single", outer: 0.02, inner: 0.02, things: false, windows: "none" },
  { ...base, id: "stone", what: "old house: outer walls 60 cm, inner 25 cm", house: HOUSE, outer: 0.6, inner: 0.25 },
  { ...base, id: "mixed", what: "solid outer walls, inner walls as two lines", house: BUNGALOW, wall: "solid", innerWall: "hollow" },
  { ...base, id: "boxes", what: "windows as white boxes, doors without swings", house: FLAT, windows: "box", swings: false, ink: "#333" },
];

// ---- random houses, for a fairer number than plans one looked at while writing the method

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A house cut into rooms at random, drawn in a random style. */
export function randomPlan(seed) {
  const r = random(seed * 7919 + 13);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const between = (a, b) => a + (b - a) * r();
  const cm = (v) => Math.round(v * 20) / 20;
  const W = cm(between(7, 15));
  const H = cm(between(6, 11));
  const cells = [];
  const cut = (x0, y0, x1, y1, deep) => {
    const [w, h] = [x1 - x0, y1 - y0];
    const wide = w > h * between(0.8, 1.25);
    const long = wide ? w : h;
    if (long < 3 || (deep > 1 && w * h < between(8, 24))) return cells.push([x0, y0, x1, y1]);
    const at = cm((wide ? x0 : y0) + long * between(0.33, 0.67));
    if (wide) (cut(x0, y0, at, y1, deep + 1), cut(at, y0, x1, y1, deep + 1));
    else (cut(x0, y0, x1, at, deep + 1), cut(x0, at, x1, y1, deep + 1));
  };
  cut(0, 0, W, H, 0);
  // two neighbours that share a corner become one L-shaped or longer room, now and then
  const names = ["Living room", "Kitchen", "Bedroom", "Bath", "Hall", "Study", "WC", "Guest", "Store", "Dining"];
  const rooms = cells.map((c, i) => [names[i % names.length], box(...c)]);
  const shared = (a, b) => {
    // the stretch of wall between two cells: [x0, y0, x1, y1]
    if (a[2] === b[0] || b[2] === a[0]) {
      const x = a[2] === b[0] ? a[2] : a[0];
      const [lo, hi] = [Math.max(a[1], b[1]), Math.min(a[3], b[3])];
      return hi - lo > 1.2 ? [x, lo, x, hi] : null;
    }
    if (a[3] === b[1] || b[3] === a[1]) {
      const y = a[3] === b[1] ? a[3] : a[1];
      const [lo, hi] = [Math.max(a[0], b[0]), Math.min(a[2], b[2])];
      return hi - lo > 1.2 ? [lo, y, hi, y] : null;
    }
    return null;
  };
  // doors along a tree through the rooms, and a few more
  const doors = [];
  const joined = new Set([0]);
  for (let guard = 0; joined.size < cells.length && guard < 400; guard++) {
    const i = pick([...joined]);
    const j = Math.floor(r() * cells.length);
    if (joined.has(j)) continue;
    const s = shared(cells[i], cells[j]);
    if (!s) continue;
    joined.add(j);
    const w = cm(between(0.7, 1));
    const t = between(0.35, 0.65);
    const [lx, ly] = [s[2] - s[0], s[3] - s[1]];
    doors.push([s[0] + lx * t, s[1] + ly * t, w, r() < 0.15 ? { o: 1 } : {}]);
  }
  const windows = [];
  const things = [];
  for (const [x0, y0, x1, y1] of cells) {
    const [w, h] = [x1 - x0, y1 - y0];
    if (y0 === 0 && w > 1.6) windows.push([x0 + w / 2, 0, cm(Math.min(w - 0.8, between(0.8, 3)))]);
    else if (y1 === H && w > 1.6) windows.push([x0 + w / 2, H, cm(Math.min(w - 0.8, between(0.8, 3)))]);
    else if (x0 === 0 && h > 1.6) windows.push([0, y0 + h / 2, cm(Math.min(h - 0.8, between(0.8, 2)))]);
    else if (x1 === W && h > 1.6) windows.push([W, y0 + h / 2, cm(Math.min(h - 0.8, between(0.8, 2)))]);
    if (w > 2.6 && h > 2.8) {
      const kind = pick(["bed", "sofa", "table", "counter", "wardrobe"]);
      if (kind === "bed") things.push(["bed", x1 - 1.1, y1 - 1.25, 1.6, 2, 180]);
      if (kind === "sofa") things.push(["sofa", x0 + 1.3, y1 - 0.65, 2, 0.9, 180]);
      if (kind === "table") things.push(["table", x0 + w / 2, y0 + h / 2 + 0.6, 1.6, 0.9, 0]);
      if (kind === "counter") things.push(["counter", x0 + w / 2, y1 - 0.36, w - 0.12, 0.6, 180]);
      if (kind === "wardrobe") things.push(["wardrobe", x0 + 0.36, y0 + 1.2, 0.6, 1.8, 0]);
    }
  }
  const wall = pick(["solid", "solid", "solid", "grey", "hatch", "hollow"]);
  const photo = r() < 0.25;
  return {
    ...base,
    id: `r${seed}`,
    what: `${wall}${photo ? ", photo" : ""}`,
    house: { rooms, doors, windows, things },
    outer: cm(between(0.2, 0.45)),
    inner: Math.round(between(8, 18)) / 100,
    wall,
    ink: pick(["#000000", "#1c1f24", "#3c4048", "#555a63"]),
    ppm: Math.round(between(40, 130)),
    windows: pick(["lines", "lines", "box"]),
    swings: r() < 0.8,
    threshold: r() < 0.3,
    dims: r() < 0.4,
    darkThings: r() < 0.2,
    fills: r() < 0.3 ? ["#f6e3cd", "#dbe8f4", "#e0efd8", "#f5dde0", "#e9e2f2"] : undefined,
    photo,
    shade: photo ? between(0.1, 0.5) : 0,
    noise: photo ? between(2, 14) : 0,
    lean: !photo && r() < 0.35 ? between(-3, 3) : 0,
    jpeg: r() < 0.6 ? between(0.5, 0.9) : undefined,
  };
}

/** What the page needs to draw a plan: walls, openings on them, everything in metres. */
export function drawing(plan) {
  const rooms = plan.house.rooms.map(([name, points], i) => ({ id: `r${i}`, name, area_id: null, points, floor_material: "wood" }));
  const { walls } = generateWalls(rooms, { exterior: plan.outer, interior: plan.inner });
  const onWall = ([x, y, w, more]) => {
    let best = null;
    for (const wall of walls) {
      const [dx, dy] = [wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]];
      const len = Math.hypot(dx, dy);
      const u = [dx / len, dy / len];
      const t = Math.max(0, Math.min(len, (x - wall.a[0]) * u[0] + (y - wall.a[1]) * u[1]));
      const d = Math.hypot(wall.a[0] + u[0] * t - x, wall.a[1] + u[1] * t - y);
      if (!best || d < best.d - 1e-6) best = { d, wall, u, t };
    }
    const { wall, u, t } = best;
    // the middle of the wall's thickness: left face along (−uy, ux), right face the other way
    const off = (wall.left - wall.right) / 2;
    return { x: wall.a[0] + u[0] * t - u[1] * off, y: wall.a[1] + u[1] * t + u[0] * off, u, w, thick: wall.left + wall.right, ...more };
  };
  const all = walls.flatMap((w) => w.footprint);
  return {
    ...plan,
    house: undefined,
    rooms: rooms.map((r) => ({ name: r.name, points: r.points, area: polygonArea(r.points) })),
    walls: walls.filter((w) => !plan.innerWall || w.exterior).map((w) => w.footprint),
    innerWalls: plan.innerWall ? walls.filter((w) => !w.exterior).map((w) => w.footprint) : [],
    edges: walls.map((w) => [w.a, w.b]),
    doors: plan.house.doors.map(onWall),
    windowsAt: plan.house.windows.map(onWall),
    thingsAt: plan.things ? plan.house.things : [],
    box: [Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1]))],
  };
}

/**
 * Runs in the page: draws a plan and returns the picture and where the house lies in it. `at` turns a plan point into
 * a picture pixel: scale, turn and origin.
 */
export async function drawInPage(d) {
  const ppm = d.ppm;
  const pad = d.dims ? 1.9 : 1;
  const [x0, y0, x1, y1] = [d.box[0] - pad, d.box[1] - pad, d.box[2] + pad, d.box[3] + pad];
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((x1 - x0) * ppm);
  canvas.height = Math.round((y1 - y0) * ppm);
  const g = canvas.getContext("2d");
  const line = Math.max(1, ppm / 60);
  g.fillStyle = d.photo || d.shade ? "#f4f1ea" : "#ffffff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(ppm, 0, 0, ppm, -x0 * ppm, -y0 * ppm);
  const px = line / ppm;
  const path = (pts) => (g.beginPath(), pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))), g.closePath());
  const paper = d.photo || d.shade ? "#f4f1ea" : "#ffffff";
  const fillOf = (i) => (d.fills ? d.fills[i % d.fills.length] : paper);
  d.rooms.forEach((r, i) => {
    path(r.points);
    g.fillStyle = fillOf(i);
    g.fill();
  });
  // the walls
  const outline = (w) => {
    g.strokeStyle = d.ink;
    g.lineWidth = w;
  };
  if (d.wall === "single") {
    outline(Math.max(px * 1.5, 0.02));
    for (const [a, b] of d.edges) (g.beginPath(), g.moveTo(...a), g.lineTo(...b), g.stroke());
  } else if (d.wall === "solid" || d.wall === "grey") {
    g.fillStyle = d.wall === "grey" ? "#a7abb3" : d.ink;
    for (const w of d.walls) (path(w), g.fill());
  } else {
    // drawn as outlines: every wall filled with ink a little larger, then with paper
    for (const w of d.walls) (path(w), outline(px * 3), g.stroke());
    g.fillStyle = "#ffffff";
    for (const w of d.walls) (path(w), g.fill());
    if (d.wall === "hatch") {
      g.save();
      g.beginPath();
      for (const w of d.walls) (w.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))), g.closePath());
      g.clip();
      outline(px);
      g.beginPath();
      for (let t = x0 - (y1 - y0); t < x1; t += 0.07) (g.moveTo(t, y1), g.lineTo(t + (y1 - y0), y0));
      g.stroke();
      g.restore();
    }
  }
  for (const w of d.innerWalls) (path(w), outline(px * 3), g.stroke());
  g.fillStyle = "#ffffff";
  for (const w of d.innerWalls) (path(w), g.fill());
  if (d.wall === "grey") {
    g.save();
    g.globalCompositeOperation = "source-over";
    for (const w of d.walls) (path(w), outline(px), g.stroke());
    g.fillStyle = "#a7abb3";
    for (const w of d.walls) (path(w), g.fill());
    g.restore();
  }
  // doors and windows
  const opening = (o, draw) => {
    g.save();
    g.transform(o.u[0], o.u[1], -o.u[1], o.u[0], o.x, o.y);
    draw(o.w / 2, o.thick / 2 + (d.wall === "single" ? 0.02 : 0));
    g.restore();
  };
  for (const o of d.doors)
    opening(o, (w, t) => {
      g.fillStyle = paper;
      g.fillRect(-w, -t - px * 2, 2 * w, 2 * t + px * 4);
      outline(px);
      if (d.innerWalls.length || d.wall === "hollow" || d.wall === "hatch" || d.wall === "grey") for (const s of [-1, 1]) (g.beginPath(), g.moveTo(s * w, -t), g.lineTo(s * w, t), g.stroke());
      if (d.threshold) for (const s of [-1, 1]) (g.beginPath(), g.moveTo(-w, s * t), g.lineTo(w, s * t), g.stroke());
      if (o.o || !d.swings) return;
      g.beginPath();
      g.rect(-w, t, 0.04, 2 * w);
      g.stroke();
      g.beginPath();
      g.arc(-w, t, 2 * w, 0, Math.PI / 2);
      g.stroke();
    });
  if (d.windows !== "none")
    for (const o of d.windowsAt)
      opening(o, (w, t) => {
        g.fillStyle = "#ffffff";
        g.fillRect(-w, -t - px * 2, 2 * w, 2 * t + px * 4);
        outline(px);
        g.strokeRect(-w, -t, 2 * w, 2 * t);
        if (d.windows === "lines") (g.beginPath(), g.moveTo(-w, 0), g.lineTo(w, 0), g.stroke());
      });
  // furniture
  for (const [kind, x, y, w, h, turn] of d.thingsAt) {
    g.save();
    g.translate(x, y);
    if (turn === 180) g.rotate(Math.PI);
    outline(px);
    const dark = d.darkThings && (kind === "sofa" || kind === "wardrobe" || kind === "counter");
    g.fillStyle = dark ? "#5b5f68" : "#ffffff";
    const rect = (a, b, c, e, r = 0) => (g.beginPath(), r ? g.roundRect(a, b, c, e, r) : g.rect(a, b, c, e), g.fill(), g.stroke());
    const oval = (a, b, c, e) => (g.beginPath(), g.ellipse(a, b, c, e, 0, 0, Math.PI * 2), g.stroke());
    rect(-w / 2, -h / 2, w, h, kind === "sofa" || kind === "car" ? 0.12 : 0);
    if (kind === "bed") (rect(-w / 2 + 0.08, -h / 2 + 0.08, w / 2 - 0.12, 0.4, 0.05), rect(0.04, -h / 2 + 0.08, w / 2 - 0.12, 0.4, 0.05), g.beginPath(), g.moveTo(-w / 2, -h / 2 + 0.7), g.lineTo(w / 2, -h / 2 + 0.7), g.stroke());
    if (kind === "sofa") (w > h ? (rect(-w / 2 + 0.18, -h / 2 + 0.22, w - 0.36, h - 0.22), g.beginPath(), g.moveTo(0, -h / 2 + 0.22), g.lineTo(0, h / 2), g.stroke()) : (rect(-w / 2, -h / 2 + 0.18, w - 0.22, h - 0.36), g.beginPath(), g.moveTo(-w / 2, 0), g.lineTo(w / 2 - 0.22, 0), g.stroke()));
    if (kind === "table") for (const s of [-1, 1]) for (const c of [-0.45, 0.45]) (rect(c - 0.2, s > 0 ? h / 2 + 0.05 : -h / 2 - 0.45, 0.4, 0.4, 0.06));
    if (kind === "counter") {
      const tall = h > w;
      const c = tall ? h : w;
      for (const [i, s] of [[-0.25, 0.22], [0.2, 0.09], [0.32, 0.09]]) tall ? oval(0, c * i, s, s) : oval(c * i, 0, s, s);
    }
    if (kind === "bath") oval(0, 0, w / 2 - 0.08, h / 2 - 0.1);
    if (kind === "wc") oval(0, 0.05, w / 2 - 0.02, h / 2 - 0.1);
    if (kind === "wardrobe") (g.beginPath(), g.moveTo(-w / 2, -h / 2), g.lineTo(w / 2, h / 2), g.moveTo(w / 2, -h / 2), g.lineTo(-w / 2, h / 2), g.stroke());
    if (kind === "stairs") {
      g.beginPath();
      for (let s = -h / 2 + 0.27; s < h / 2; s += 0.27) (g.moveTo(-w / 2, s), g.lineTo(w / 2, s));
      g.moveTo(0, h / 2 - 0.1);
      g.lineTo(0, -h / 2 + 0.2);
      g.stroke();
    }
    if (kind === "car") rect(-w / 2 + 0.2, -0.9, w - 0.4, 1.9, 0.2);
    g.restore();
  }
  // names, sizes and dimension lines
  g.setTransform(1, 0, 0, 1, 0, 0);
  const at = ([x, y]) => [(x - x0) * ppm, (y - y0) * ppm];
  g.fillStyle = "#20242b";
  g.textAlign = "center";
  if (d.labels)
    for (const r of d.rooms) {
      const xs = r.points.map((p) => p[0]);
      const ys = r.points.map((p) => p[1]);
      const c = at([(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]);
      const narrow = Math.min(Math.max(...xs) - Math.min(...xs), 3);
      g.font = `${d.notes ? "bold " : ""}${Math.round(ppm * Math.min(0.3, narrow * 0.11))}px Arial`;
      g.fillText(r.name, ...c);
      g.font = `${Math.round(ppm * Math.min(0.2, narrow * 0.08))}px Arial`;
      g.fillText(`${r.area.toFixed(1)} m²`, c[0], c[1] + ppm * 0.3);
      if (d.notes) g.fillText(`floor: oak  h = 2.48`, c[0], c[1] + ppm * 0.6);
    }
  if (d.dims) {
    g.strokeStyle = "#20242b";
    g.lineWidth = line;
    g.font = `${Math.round(ppm * 0.18)}px Arial`;
    const xs = [...new Set(d.rooms.flatMap((r) => r.points.filter((p) => p[1] === 0).map((p) => p[0])))].sort((a, b) => a - b);
    const ys = [...new Set(d.rooms.flatMap((r) => r.points.filter((p) => p[0] === 0).map((p) => p[1])))].sort((a, b) => a - b);
    const along = (list, flat, off) => {
      const p = (v) => (flat ? at([v, d.box[1] - off]) : at([d.box[0] - off, v]));
      g.beginPath();
      g.moveTo(...p(list[0]));
      g.lineTo(...p(list[list.length - 1]));
      for (const v of list) {
        const [x, y] = p(v);
        g.moveTo(x - ppm * 0.08, y + ppm * 0.08);
        g.lineTo(x + ppm * 0.08, y - ppm * 0.08);
        g.moveTo(x, y);
        flat ? g.lineTo(x, y + ppm * (off - 0.1)) : g.lineTo(x + ppm * (off - 0.1), y);
      }
      g.stroke();
      for (let i = 0; i + 1 < list.length; i++) {
        const [x, y] = p((list[i] + list[i + 1]) / 2);
        g.save();
        g.translate(x, y);
        if (!flat) g.rotate(-Math.PI / 2);
        g.fillText((list[i + 1] - list[i]).toFixed(2), 0, -ppm * 0.06);
        g.restore();
      }
    };
    along(xs, true, 0.6);
    along([xs[0], xs[xs.length - 1]], true, 1.2);
    along(ys, false, 0.6);
  }
  // from the drawing to the picture one gets
  let out = canvas;
  let map = { scale: ppm, turn: 0, w: canvas.width, h: canvas.height };
  if (d.lean) {
    const a = (d.lean * Math.PI) / 180;
    const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
    out = document.createElement("canvas");
    out.width = Math.round(canvas.width * c + canvas.height * s);
    out.height = Math.round(canvas.width * s + canvas.height * c);
    const k = out.getContext("2d");
    k.fillStyle = paper;
    k.fillRect(0, 0, out.width, out.height);
    k.translate(out.width / 2, out.height / 2);
    k.rotate(a);
    k.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
    map = { ...map, turn: d.lean, w: out.width, h: out.height };
  }
  const seeded = (() => {
    let a = 12345;
    return () => ((a = (Math.imul(a, 1103515245) + 12345) >>> 0) / 4294967296);
  })();
  const spoil = (c) => {
    const k = c.getContext("2d");
    const img = k.getImageData(0, 0, c.width, c.height);
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        // the room's light: bright at one corner, the hand's soft shadow over the other
        const far = Math.hypot(x / c.width - 0.15, y / c.height - 0.1);
        const f = 1 - (d.shade ?? 0) * Math.min(1, far * 0.95);
        const n = (seeded() + seeded() + seeded() - 1.5) * (d.noise ?? 0) * 1.3;
        for (let ch = 0; ch < 3; ch++) img.data[(y * c.width + x) * 4 + ch] = img.data[(y * c.width + x) * 4 + ch] * f * [1, 0.97, 0.9][ch] + n;
      }
    k.putImageData(img, 0, 0);
  };
  let quad = null;
  if (d.photo) {
    // the sheet on a desk, seen at an angle: where its corners are in the photo, and where someone tapped them
    const [w, h] = [out.width, out.height];
    const k = 1.25;
    const photo = document.createElement("canvas");
    photo.width = Math.round(w * k);
    photo.height = Math.round(h * k);
    const [W, H] = [photo.width, photo.height];
    quad = [[0.17, 0.12], [0.84, 0.16], [0.95, 0.93], [0.06, 0.86]].map(([a, b]) => [a * W, b * H]);
    const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = quad;
    const [e1, e2, sx, f1, f2, sy] = [bx - cx, dx - cx, ax - bx + cx - dx, by - cy, dy - cy, ay - by + cy - dy];
    const den = e1 * f2 - e2 * f1;
    const [p, q] = [(sx * f2 - e2 * sy) / den, (e1 * sy - sx * f1) / den];
    const [a, b, c, e] = [bx - ax + p * bx, dx - ax + q * dx, by - ay + p * by, dy - ay + q * dy];
    const src = out.getContext("2d").getImageData(0, 0, w, h).data;
    const kk = photo.getContext("2d");
    kk.fillStyle = "#6e4f38";
    kk.fillRect(0, 0, W, H);
    const img = kk.getImageData(0, 0, W, H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const [A, B, C, D] = [a - p * x, b - q * x, c - p * y, e - q * y];
        const n = A * D - B * C;
        const s = ((x - ax) * D - B * (y - ay)) / n;
        const t = (A * (y - ay) - (x - ax) * C) / n;
        if (s < 0 || t < 0 || s >= 1 || t >= 1) continue;
        const [fx, fy] = [s * w - 0.5, t * h - 0.5];
        const [ix, iy] = [Math.max(0, Math.min(w - 2, Math.floor(fx))), Math.max(0, Math.min(h - 2, Math.floor(fy)))];
        const [u, v] = [Math.max(0, Math.min(1, fx - ix)), Math.max(0, Math.min(1, fy - iy))];
        for (let ch = 0; ch < 3; ch++) {
          const at = (i, j) => src[((iy + j) * w + ix + i) * 4 + ch];
          img.data[(y * W + x) * 4 + ch] = (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
        }
      }
    kk.putImageData(img, 0, 0);
    out = photo;
    map = { ...map, sheet: [w, h] };
  }
  if (d.shade || d.noise) spoil(out);
  if (d.jpeg) {
    const img = new Image();
    img.src = out.toDataURL("image/jpeg", d.jpeg);
    await img.decode();
    const k = out.getContext("2d");
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.drawImage(img, 0, 0);
  }
  // the app keeps pictures at most 2048 px wide or high
  const k = Math.min(1, 2048 / Math.max(out.width, out.height));
  if (k < 1) {
    const small = document.createElement("canvas");
    small.width = Math.round(out.width * k);
    small.height = Math.round(out.height * k);
    small.getContext("2d").drawImage(out, 0, 0, small.width, small.height);
    out = small;
    map.scale *= k;
    map.w *= k;
    map.h *= k;
    quad = quad?.map(([x, y]) => [x * k, y * k]) ?? null;
    if (map.sheet) map.sheet = map.sheet.map((v) => v * k);
  }
  return { canvas: out, map, quad, origin: [x0, y0], size: [(x1 - x0), (y1 - y0)] };
}
