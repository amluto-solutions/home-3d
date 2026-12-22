// How well "Find the rooms" (#716) reads floor plans: draws test plans with known rooms (room-plans.mjs) in Chrome, reads
// them with the same code the app runs, and compares.
//
//   HOME3D_BROWSER=".../chrome.exe" node scripts/measure-rooms.mjs [--random 40] [--seed 1] [--only solid,thin] [--out <dir>] [--cache <dir>]
//
// A room counts as found when it and the known room cover each other by 80 % (their common area against both together).
// The corner error is the mean distance from each known corner of a found room to the nearest corner found, in cm.
// --out writes a picture of each plan with the rooms found drawn over it; --cache keeps the drawn plans between runs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { warpQuad } from "../src/backdrop-tools.ts";
import { findRooms } from "../src/find-rooms/find.ts";
import { insideOf } from "../src/find-rooms/sides.ts";
import { drawing, drawInPage, PLANS, randomPlan } from "./room-plans.mjs";

const arg = (name, or = null) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? or : process.argv[i + 1];
};
const only = arg("only")?.split(",");
const n = Number(arg("random", 0));
const seed = Number(arg("seed", 1));
let plans = n ? Array.from({ length: n }, (_, i) => randomPlan(seed + i)) : PLANS;
if (only) plans = plans.filter((p) => only.includes(p.id));
const [outDir, cache] = [arg("out"), arg("cache")];
for (const d of [outDir, cache]) if (d) mkdirSync(d, { recursive: true });

let page = null;
let browser = null;
async function open() {
  if (page) return page;
  const { default: puppeteer } = await import("puppeteer-core");
  browser = await puppeteer.launch({ executablePath: process.env.HOME3D_BROWSER, headless: true });
  page = await browser.newPage();
  await page.goto("about:blank");
  await page.evaluate(`window.draw = ${drawInPage}`);
  return page;
}

/** The picture of a plan as the app holds it: RGBA, its size, metres a pixel and the plan point in its middle. */
async function picture(plan) {
  const file = cache && join(cache, plan.id);
  if (file && existsSync(`${file}.json`)) return { ...JSON.parse(readFileSync(`${file}.json`, "utf8")), data: new Uint8ClampedArray(readFileSync(`${file}.rgba`)) };
  const p = await open();
  const got = await p.evaluate(async (d) => {
    const r = await window.draw(d);
    const { width, height } = r.canvas;
    const { data } = r.canvas.getContext("2d").getImageData(0, 0, width, height);
    let s = "";
    for (let i = 0; i < data.length; i += 32768) s += String.fromCharCode(...data.subarray(i, i + 32768));
    return { ...r, canvas: undefined, width, height, rgba: btoa(s) };
  }, drawing(plan));
  let { width, height } = got;
  let data = new Uint8ClampedArray(Buffer.from(got.rgba, "base64"));
  if (got.quad) {
    // the four corners tapped a few pixels off, pulled straight by the app's own tool, its proportions put right
    const off = [[3, -2], [-3, 3], [2, 4], [-4, -2]];
    const [w, h] = got.map.sheet.map(Math.round);
    data = warpQuad({ data, width, height }, got.quad.map(([x, y], i) => [x + off[i][0], y + off[i][1]]), w, h);
    [width, height] = [w, h];
  }
  const out = { width, height, scale: 1 / got.map.scale, middle: [got.origin[0] + got.size[0] / 2, got.origin[1] + got.size[1] / 2] };
  if (file) (writeFileSync(`${file}.json`, JSON.stringify(out)), writeFileSync(`${file}.rgba`, data));
  return { ...out, data };
}

function compare(a, b) {
  const all = [...a, ...b];
  const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))];
  const [y0, y1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  let both = 0;
  let any = 0;
  for (let i = 0; i < 60; i++)
    for (let j = 0; j < 60; j++) {
      const p = [x0 + ((i + 0.5) / 60) * (x1 - x0), y0 + ((j + 0.5) / 60) * (y1 - y0)];
      const [u, v] = [insideOf(p, a), insideOf(p, b)];
      if (u && v) both++;
      if (u || v) any++;
    }
  return any ? both / any : 0;
}

const total = { known: 0, found: 0, missed: 0, wrong: 0, errors: [], over: 0, ms: 0, clean: 0 };
const styles = {};
const rows = [];
for (const plan of plans) {
  const pic = await picture(plan);
  const known = plan.house.rooms.map(([name, points]) => ({ name, points }));
  const start = performance.now();
  const steps = findRooms({ picture: pic, rotation: 0, drawn: [], square: true });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const ms = performance.now() - start;
  const result = step.value;
  const rooms = result.rooms.map((r) => r.map(([x, y]) => [x + pic.middle[0], y + pic.middle[1]]));
  const pairs = known.flatMap((k, i) => rooms.map((r, j) => ({ i, j, same: compare(k.points, r) }))).filter((p) => p.same >= 0.8).sort((a, b) => b.same - a.same);
  const [ki, rj] = [new Set(), new Set()];
  const errors = [];
  for (const p of pairs) {
    if (ki.has(p.i) || rj.has(p.j)) continue;
    ki.add(p.i);
    rj.add(p.j);
    const known_ = known[p.i].points;
    // corners a T of walls puts on a straight side are no corners of the room's shape
    const real = known_.filter((q, k) => {
      const [a, b] = [known_[(k + known_.length - 1) % known_.length], known_[(k + 1) % known_.length]];
      return Math.abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])) > 1e-6;
    });
    for (const q of real) errors.push(Math.min(...rooms[p.j].map((r) => Math.hypot(r[0] - q[0], r[1] - q[1]))) * 100);
  }
  const mean = errors.length ? errors.reduce((a, b) => a + b, 0) / errors.length : NaN;
  const missed = known.filter((_, i) => !ki.has(i)).map((k) => k.name);
  const wrong = rooms.length - rj.size;
  rows.push({ id: plan.id, what: plan.what, known: known.length, found: ki.size, missed: missed.length, wrong, cm: mean, worst: errors.length ? Math.max(...errors) : NaN, lean: result.lean, inner: result.inner, outer: result.outer, how: result.how ?? result.problem, ms, names: missed.join(", ") });
  total.known += known.length;
  total.found += ki.size;
  total.missed += missed.length;
  total.wrong += wrong;
  total.errors.push(...errors);
  total.ms = Math.max(total.ms, ms);
  if (!missed.length && !wrong) total.clean++;
  const s = (styles[plan.what] ??= { known: 0, found: 0, wrong: 0, plans: 0 });
  (s.known += known.length), (s.found += ki.size), (s.wrong += wrong), s.plans++;
  if (outDir) {
    const p = await open();
    const url = await p.evaluate(
      async ({ rgba, pic, rooms, lean, missed }) => {
        const c = document.createElement("canvas");
        [c.width, c.height] = [pic.width, pic.height];
        const g = c.getContext("2d");
        const raw = atob(rgba);
        const img = g.createImageData(c.width, c.height);
        for (let i = 0; i < raw.length; i++) img.data[i] = raw.charCodeAt(i);
        g.putImageData(img, 0, 0);
        g.translate(c.width / 2, c.height / 2);
        g.rotate((lean * Math.PI) / 180);
        rooms.forEach((r, i) => {
          g.beginPath();
          r.forEach(([x, y], k) => g[k ? "lineTo" : "moveTo"]((x - pic.middle[0]) / pic.scale, (y - pic.middle[1]) / pic.scale));
          g.closePath();
          g.fillStyle = `hsla(${(i * 67) % 360} 80% 55% / 0.3)`;
          g.fill();
          g.strokeStyle = `hsl(${(i * 67) % 360} 90% 38%)`;
          g.lineWidth = Math.max(2, 0.03 / pic.scale);
          g.stroke();
        });
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = "#c00";
        g.font = "20px Arial";
        g.fillText(missed, 10, 24);
        return c.toDataURL("image/jpeg", 0.8);
      },
      { rgba: Buffer.from(pic.data).toString("base64"), pic: { ...pic, data: undefined }, rooms, lean: result.lean, missed: missed.length || wrong ? `missed: ${missed.join(", ")}; wrong: ${wrong}` : "" },
    );
    writeFileSync(join(outDir, `${plan.id}.jpg`), Buffer.from(url.split(",")[1], "base64"));
  }
}
await browser?.close();

const f = (v, d = 1) => (v === null || Number.isNaN(v) ? "-" : v.toFixed(d));
console.log("plan         rooms found missed wrong  corner cm (worst)  lean  walls in/out  read as            ms    missed rooms / what it is");
for (const r of rows) if (!process.argv.includes("--bad") || r.missed || r.wrong) console.log(`${r.id.padEnd(12)} ${String(r.known).padStart(5)} ${String(r.found).padStart(5)} ${String(r.missed).padStart(6)} ${String(r.wrong).padStart(5)}  ${f(r.cm).padStart(6)} (${f(r.worst)})`.padEnd(53) + `${f(r.lean, 2).padStart(5)}  ${f(r.inner, 2)}/${f(r.outer, 2)}  ${String(r.how).padEnd(18)} ${String(Math.round(r.ms)).padStart(5)}  ${r.names || r.what}`);
if (n) for (const [k, s] of Object.entries(styles)) console.log(`  ${k.padEnd(16)} ${s.plans} plans: ${s.found}/${s.known} rooms, ${s.wrong} wrong`);
const sorted = [...total.errors].sort((a, b) => a - b);
console.log(`\n${rows.length} plans, ${total.known} rooms: ${total.found} found (${((100 * total.found) / total.known).toFixed(1)} %), ${total.missed} missed, ${total.wrong} wrong; ${total.clean} plans without a fault`);
if (sorted.length) console.log(`corner error: mean ${(sorted.reduce((a, b) => a + b, 0) / sorted.length).toFixed(1)} cm, half under ${sorted[sorted.length >> 1].toFixed(1)} cm, 95 % under ${sorted[Math.floor(sorted.length * 0.95)].toFixed(1)} cm; slowest plan ${Math.round(total.ms)} ms`);
