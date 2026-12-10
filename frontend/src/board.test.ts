import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { boardAspect, isBoardItem, BOARD_LONG_SIDE, BOARD_MAX, BOARD_MIN_GAP_MS, BOARD_REFRESH_MS, boardSource } from "./board.ts";
import { agendaRows, boardCanvasSize, boardDue, BoardFeed, boardLayout, clipText, fitRows, todoRows, type BoardData, type BoardTexts } from "./board-draw.ts";
import { linkField, mainLinkAccepts } from "./furniture-links.ts";
import { itemProfile } from "./item-profile.ts";
import { frameWindow, isPictureFrame, setPacks, type FurniturePack, type PackPart } from "./packs.ts";
import type { HomeAssistant } from "./types.ts";

const texts: BoardTexts = { today: "Today", tomorrow: "Tomorrow", allDay: "All day", nothing: "Nothing planned", allDone: "All done", more: (n) => `+${n} more` };
// Thursday 10 December 2026, 10:00 local time
const now = new Date(2026, 11, 10, 10, 0);
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();

test("a board shows calendars, to-do lists, images and cameras, nothing else", () => {
  assert.equal(boardSource("calendar.family"), "calendar");
  assert.equal(boardSource("todo.shopping"), "todo");
  assert.equal(boardSource("image.doorbell_last"), "image");
  assert.equal(boardSource("camera.garden"), "camera");
  assert.equal(boardSource("media_player.tv"), null);
  assert.equal(boardSource("switch.tv_plug"), null);
  assert.equal(boardSource("none"), null);
  assert.equal(boardSource(null), null);
});

test("a board's picture has the item's shape and a bounded size", () => {
  const wide = boardCanvasSize(16 / 9);
  assert.equal(wide.w, BOARD_LONG_SIDE);
  assert.equal(wide.h, Math.round(BOARD_LONG_SIDE / (16 / 9)));
  const tall = boardCanvasSize(30 / 40);
  assert.equal(tall.h, BOARD_LONG_SIDE);
  assert.equal(tall.w, Math.round(BOARD_LONG_SIDE * 0.75));
  // a strip or a broken size never makes a huge or empty picture
  for (const a of [0, -1, NaN, Infinity, 0.01, 100]) {
    const s = boardCanvasSize(a);
    assert.ok(s.w >= 96 && s.h >= 96 && Math.max(s.w, s.h) === BOARD_LONG_SIDE, `aspect ${a}`);
  }
  // all the boards together stay under 32 MB of texture (with mipmaps)
  assert.ok(BOARD_MAX * BOARD_LONG_SIDE * BOARD_LONG_SIDE * 4 * 1.34 < 32e6);
});

test("a calendar shows today's and the week's entries under their days, all-day ones first (the earliest begun first)", () => {
  const rows = agendaRows(
    [
      { summary: "Dentist", start: { dateTime: at(10, 14, 30) }, end: { dateTime: at(10, 15, 15) } },
      { summary: "School run", start: { dateTime: at(10, 8) }, end: { dateTime: at(10, 9) } },
      { summary: "Bin day", start: { date: "2026-12-10" }, end: { date: "2026-12-11" } },
      { summary: "Football", start: { dateTime: at(11, 18) }, end: { dateTime: at(11, 19) } },
      { summary: "Holiday", start: { date: "2026-12-08" }, end: { date: "2026-12-12" } },
      { summary: "Party", start: { dateTime: at(13, 19) }, end: { dateTime: at(13, 23) } },
      { summary: "Too far", start: { dateTime: at(17, 9) }, end: { dateTime: at(17, 10) } },
      { summary: "   ", start: { dateTime: at(10, 16) } },
    ],
    now,
    texts,
    { h12: false, language: "en-GB" },
  );
  assert.deepEqual(
    rows.map((r) => [r.kind, r.text, r.time ?? ""]),
    [
      ["day", "Today", ""],
      ["item", "Holiday", "All day"],
      ["item", "Bin day", "All day"],
      ["item", "Dentist", "14:30"],
      ["day", "Tomorrow", ""],
      ["item", "Football", "18:00"],
      ["day", rows[6].text, ""],
      ["item", "Party", "19:00"],
    ],
  );
  // the school run is over; Sunday shows by its weekday and date
  assert.match(rows[6].text, /Sunday/);
  assert.match(rows[6].text, /13/);
  // 12 hour times where the user has them
  const pm = agendaRows([{ summary: "Dentist", start: { dateTime: at(10, 14, 30) } }], now, texts, { h12: true, language: "en-GB" });
  assert.match(pm[1].time ?? "", /2:30\s?pm/i);
});

test("an empty calendar or list says so", () => {
  assert.deepEqual(agendaRows([], now, texts), [{ kind: "note", text: "Nothing planned" }]);
  assert.deepEqual(todoRows([{ summary: "Milk", status: "completed" }], texts), [{ kind: "note", text: "All done" }]);
});

test("a to-do list shows its open items in order, done ones left out", () => {
  const rows = todoRows(
    [
      { summary: "Milk", status: "needs_action" },
      { summary: "Bread", status: "completed" },
      { summary: " Eggs ", status: "needs_action" },
      { summary: "", status: "needs_action" },
    ],
    texts,
  );
  assert.deepEqual(rows, [
    { kind: "item", text: "Milk" },
    { kind: "item", text: "Eggs" },
  ]);
});

test("rows that do not fit end in a '+N more' note, never with a lone day heading", () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ kind: "item" as const, text: `Item ${i}` }));
  assert.equal(fitRows(items, 12, texts).length, 10);
  const cut = fitRows(items, 4, texts);
  assert.deepEqual(cut.map((r) => r.text), ["Item 0", "Item 1", "Item 2", "+7 more"]);
  const days = fitRows(
    [
      { kind: "day", text: "Today" },
      { kind: "item", text: "A" },
      { kind: "day", text: "Tomorrow" },
      { kind: "item", text: "B" },
      { kind: "item", text: "C" },
    ],
    4,
    texts,
  );
  assert.deepEqual(days.map((r) => r.text), ["Today", "A", "+2 more"]);
  assert.equal(fitRows(items, 0, texts).length, 1);
});

test("the text stays readable: at least 16 px, more rows on a tall picture", () => {
  const tv = boardLayout(768, 432);
  assert.ok(tv.font >= 16 && tv.capacity >= 6 && tv.capacity <= 12, JSON.stringify(tv));
  const portrait = boardLayout(576, 768);
  assert.ok(portrait.capacity > tv.capacity);
  const strip = boardLayout(768, 96);
  assert.ok(strip.font >= 16 && strip.capacity >= 1);
  // the rows and the title fit inside the picture
  for (const [w, h] of [[768, 432], [576, 768], [768, 192]]) {
    const l = boardLayout(w, h);
    assert.ok(l.pad * 2 + l.title * 1.5 + l.capacity * l.line <= h, `${w}x${h}`);
  }
});

test("a long text is cut with an ellipsis to fit", () => {
  const measure = (s: string) => s.length * 10;
  assert.equal(clipText("Short", 100, measure), "Short");
  const cut = clipText("A very long shopping item", 100, measure);
  assert.ok(cut.endsWith("…") && measure(cut) <= 100, cut);
  assert.equal(clipText("Anything", 5, measure), "…");
});

test("a calendar or list is read on change or every few minutes, never more often than the gap", () => {
  const t0 = 1_000_000;
  assert.equal(boardDue(undefined, "on|a", t0), true);
  const read = { sig: "on|a", at: t0 };
  assert.equal(boardDue(read, "on|a", t0 + 60_000), false, "nothing changed");
  assert.equal(boardDue(read, "on|b", t0 + 5_000), false, "changed, but within the gap");
  assert.equal(boardDue(read, "on|b", t0 + BOARD_MIN_GAP_MS), true, "changed");
  assert.equal(boardDue(read, "on|a", t0 + BOARD_REFRESH_MS), true, "due by time");
  assert.equal(boardDue({ ...read, busy: true }, "on|b", t0 + BOARD_REFRESH_MS), false, "a read is under way");
});

test("the feed reads only what is shown, once per change, and stops with the last board", async () => {
  let clock = 5_000_000;
  const states: Record<string, { entity_id: string; state: string; attributes: Record<string, unknown>; last_updated: string }> = {
    "todo.shopping": { entity_id: "todo.shopping", state: "2", attributes: {}, last_updated: "t1" },
    "calendar.family": { entity_id: "calendar.family", state: "off", attributes: {}, last_updated: "t1" },
  };
  const hass = { states } as unknown as HomeAssistant;
  const reads: string[] = [];
  let changed = 0;
  const read = async (_h: HomeAssistant, id: string, source: "calendar" | "todo"): Promise<BoardData> => {
    reads.push(id);
    return source === "todo" ? { source, items: [{ summary: `Milk ${reads.length}` }] } : { source, events: [] };
  };
  const feed = new BoardFeed(() => hass, () => changed++, read, () => clock);
  const flush = () => new Promise((r) => setTimeout(r, 0));
  try {
    feed.show(new Map([["todo.shopping", "todo"]]));
    await flush();
    assert.deepEqual(reads, ["todo.shopping"]);
    assert.equal(changed, 1);
    assert.equal(feed.data("todo.shopping")?.source, "todo");
    // a sync without a change reads nothing
    feed.show(new Map([["todo.shopping", "todo"]]));
    clock += 60_000;
    feed.check();
    await flush();
    assert.equal(reads.length, 1);
    // the list changed: read again
    states["todo.shopping"] = { ...states["todo.shopping"], state: "3", last_updated: "t2" };
    feed.check();
    await flush();
    assert.equal(reads.length, 2);
    assert.equal(changed, 2);
    // the calendar is not shown: never read
    assert.ok(!reads.includes("calendar.family"));
    // the same answer again after the refresh time: read, but nothing to redraw
    const same = new BoardFeed(() => hass, () => changed++, async () => ({ source: "calendar", events: [] }), () => clock);
    same.show(new Map([["calendar.family", "calendar"]]));
    await flush();
    const before = changed;
    clock += BOARD_REFRESH_MS;
    same.check();
    await flush();
    assert.equal(changed, before);
    same.show(new Map());
  } finally {
    feed.show(new Map());
  }
  // nothing shown: forgotten
  assert.equal(feed.data("todo.shopping"), undefined);
});

// the bundled frames: each single picture frame has a window for the picture, inside the item
const here = dirname(fileURLToPath(import.meta.url));
const packsDir = resolve(here, "../../custom_components/home_3d/bundled_packs");

function frameItems(): { id: string; parts: PackPart[] }[] {
  const out: { id: string; parts: PackPart[] }[] = [];
  for (const pack of readdirSync(packsDir)) {
    const dir = join(packsDir, pack, "frame");
    let files: string[] = [];
    try {
      files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    } catch {
      continue;
    }
    for (const f of files) {
      const item = JSON.parse(readFileSync(join(dir, f), "utf8")) as { id: string; group?: string; parts?: PackPart[] };
      if (item.group === "frame" && item.parts && !/gallery|collage|triptych|(^|_)set(_|$)/.test(item.id)) out.push({ id: item.id, parts: item.parts });
    }
  }
  return out;
}

test("every single picture frame in the packs has a picture window inside it", () => {
  const items = frameItems();
  assert.ok(items.length >= 15, `${items.length} frames`);
  for (const it of items) {
    const w = frameWindow(it.parts);
    assert.ok(w, it.id);
    assert.ok(w.x0 >= -0.5 - 1e-6 && w.x1 <= 0.5 + 1e-6 && w.x1 - w.x0 > 0.4, `${it.id} width`);
    assert.ok(w.y0 >= -1e-6 && w.y1 <= 1 + 1e-6 && w.y1 - w.y0 > 0.4, `${it.id} height`);
    assert.ok(w.z > -0.5 && w.z <= 0.5 + 1e-6, `${it.id} depth`);
  }
});

test("a picture frame, a TV and a wall tablet take a calendar, a list, an image or a camera as their Device (#628)", () => {
  const box = (x: number, w: number, y: number, h: number, z = 0, d = 1, screen = false) => ({ shape: "box" as const, x, z, w, d, y, h, color: "dark", ...(screen ? { screen: true } : {}) });
  const pack: FurniturePack = {
    id: "demo.boards",
    name: "Demo",
    publisher: "Demo",
    items: [
      { id: "photo_frame_30x40", name: { en: "Frame" }, size: [0.33, 0.02, 0.43], group: "frame", mount: "wall", parts: [box(0, 1, 0, 1, -0.3, 0.4), box(0, 0.9, 0.05, 0.9, 0.1, 0.3)] },
      { id: "gallery_wall_3", name: { en: "Gallery" }, size: [1, 0.02, 0.5], group: "frame", mount: "wall", parts: [box(0, 0.9, 0.05, 0.9)] },
      { id: "wall_tablet", name: { en: "Tablet" }, size: [0.26, 0.025, 0.175], group: "tech", electric: true, family: "wall_tablet", mount: "wall", parts: [box(0, 1, 0, 1), box(0, 0.87, 0.1, 0.8, 0.46, 0.08, true)] },
      { id: "shelf", name: { en: "Shelf" }, size: [1, 0.3, 1], parts: [box(0, 1, 0, 1)] },
    ],
  };
  setPacks([pack]);
  try {
    const hass = { states: {}, entities: {} } as unknown as HomeAssistant;
    const FRAME = "pack:demo.boards:photo_frame_30x40";
    const TABLET = "pack:demo.boards:wall_tablet";
    assert.equal(isPictureFrame(FRAME), true);
    assert.equal(isPictureFrame("pack:demo.boards:gallery_wall_3"), false, "a gallery wall holds many pictures");
    assert.equal(isBoardItem(FRAME) && isBoardItem(TABLET) && isBoardItem("tv_wall"), true);
    assert.equal(isBoardItem("pack:demo.boards:shelf"), false);
    for (const id of ["calendar.family", "todo.shopping", "image.doorbell", "camera.garden"]) {
      assert.equal(mainLinkAccepts(hass, FRAME, id), true, `frame ${id}`);
      assert.equal(mainLinkAccepts(hass, TABLET, id), true, `tablet ${id}`);
      assert.equal(mainLinkAccepts(hass, "tv_wall", id), true, `tv ${id}`);
      assert.equal(mainLinkAccepts(hass, "pack:demo.boards:shelf", id), false, `shelf ${id}`);
    }
    assert.deepEqual(linkField(FRAME), { label: "furn_entity_board", domains: ["calendar", "todo", "image", "camera"] });
    assert.deepEqual(linkField("tv_wall").domains.slice(0, 2), ["media_player", "switch"], "a TV still offers its player first");
    assert.equal(itemProfile(FRAME).main, "device", "a frame's Device field shows");
    // the picture's shape: the frame's window, the tablet's screen
    assert.ok(Math.abs(boardAspect({ type: FRAME, w: 0.33, h: 0.43 }) - (0.9 * 0.33) / (0.9 * 0.43)) < 1e-9);
    assert.ok(Math.abs(boardAspect({ type: TABLET, w: 0.26, h: 0.175 }) - (0.87 * 0.26) / (0.8 * 0.175)) < 1e-9);
    assert.equal(boardAspect({ type: "tv_wall", w: 1.4, h: 0.8 }), 16 / 9);
  } finally {
    setPacks([]);
  }
});
