// Wall colours in the editor (#438): the room's colour for all its walls and a colour for each wall are saved in
// wall_color / wall_colors; the 3D pane beside the plan shows a Homely style once a colour is set (where it shows).

import assert from "node:assert/strict";
import { nothing } from "lit";
import { test } from "node:test";
import type { Opening, Room } from "../model.ts";
import { makeEditor, square } from "./editor-harness.ts";
import { setSideFold } from "./editor/item-sections.ts";
import { PLAIN_TILES, sameTiles, setWallTiles } from "./editor/wall-tiles.ts";

/** A lit template as flat text (strings with their values). */
const flat = (v: unknown): string => {
  if (v == null || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  const t = v as { strings?: readonly string[]; values?: unknown[] };
  if (typeof v === "object") return t.strings ? t.strings.map((s, i) => s + (i < t.values!.length ? flat(t.values![i]) : "")).join("") : "";
  return String(v);
};

const roomOf = (ed: object): Room => (ed as { _doc: { floors: { rooms: Room[] }[] } })._doc.floors[0].rooms[0];

test("a wall colour and a room colour save to wall_colors and wall_color; clearing them removes the keys (#438)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  ed._roomId = "r";
  ed.setWallColour(roomOf(ed), null, "#c0392b");
  assert.equal(roomOf(ed).wall_color, "#c0392b");
  ed.setWallColour(roomOf(ed), 1, "#3b6ea5");
  assert.deepEqual(roomOf(ed).wall_colors, [null, "#3b6ea5", null, null]);
  assert.equal(roomOf(ed).wall_color, "#c0392b", "a wall's own colour leaves the room's alone");
  // the colour for all walls paints them all: the walls' own go
  ed.setWallColour(roomOf(ed), null, "#d9c7a3");
  assert.equal(roomOf(ed).wall_color, "#d9c7a3");
  assert.equal(roomOf(ed).wall_colors, undefined);
  ed.setWallColour(roomOf(ed), 2, "#112233");
  ed.setWallColour(roomOf(ed), 2, null);
  assert.equal(roomOf(ed).wall_colors, undefined, "no wall colour left: no list");
  ed.setWallColour(roomOf(ed), null, null);
  assert.equal("wall_color" in roomOf(ed), false);
  // every change is one undo step
  ed.undo();
  assert.equal(roomOf(ed).wall_color, "#d9c7a3");
});

test("the Walls fold has the room's colour on top and a colour in each wall's settings (#438)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  ed._roomId = "r";
  ed.setWallsOpen(true);
  const closed = flat(ed.renderEdgeHeights(ed.room));
  assert.ok(closed.includes(ed.t("wall_colour_all")));
  assert.ok(!closed.includes(ed.t("wall_colour_side")), "a closed wall shows no fields");
  setSideFold(ed, "wall:r:0", true);
  const open = flat(ed.renderEdgeHeights(ed.room));
  assert.ok(open.includes(ed.t("wall_colour_side")));
  assert.match(open, /<h3d-colour-field/);
  ed.setWallColour(roomOf(ed), 0, "#3b6ea5");
  assert.match(flat(ed.renderEdgeHeights(ed.room)), /1 set/, "the wall counts as having a setting of its own");
});

test("the first wall colour says where wall colours show (#438)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  ed._roomId = "r";
  ed._notice = null;
  ed.setWallColour(roomOf(ed), 0, "#3b6ea5");
  assert.equal(ed._notice, ed.t("wall_colors_shown"));
  ed._notice = null;
  ed.setWallColour(roomOf(ed), 1, "#3b6ea5");
  assert.equal(ed._notice, null, "said once");
});

test("the 3D pane beside the plan: Neon until a wall colour is set, then Cozy (#438)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  ed._roomId = "r";
  const theme = (): unknown => {
    const t = ed.render3d() as { values: unknown[]; strings: readonly string[] };
    // the value that follows ".theme=" in the template
    const at = t.strings.findIndex((s) => s.trimEnd().endsWith(".theme="));
    return at < 0 ? undefined : t.values[at];
  };
  ed._doc3d = ed._doc;
  assert.equal(theme(), "neon");
  ed.setWallColour(roomOf(ed), 0, "#3b6ea5");
  ed._doc3d = ed._doc;
  assert.equal(theme(), "cozy");
});

test("a free wall has a colour of its own on both sides; a reset clears it (#460)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  ed.addFreeWall([2, 0.2], [2, 2.8]);
  const wall = () => (ed as unknown as { _doc: { floors: { walls: { color?: string | null }[] }[] } })._doc.floors[0].walls[0];
  assert.match(flat(ed.renderFreeWallForm(wall() as never)), /h3d-colour-field/);
  assert.ok(flat(ed.renderFreeWallForm(wall() as never)).includes(ed.t("wall_colour_free")));
  ed._notice = null;
  ed.setFreeWallColour("#c0392b");
  assert.equal(wall().color, "#c0392b");
  assert.equal(ed._notice, ed.t("wall_colors_shown"), "the first wall colour of a home says where colours show");
  ed._doc3d = ed._doc;
  ed.setFreeWallColour(null);
  assert.equal(wall().color, null);
  ed.undo();
  assert.equal(wall().color, "#c0392b");
});

test("a room's floor colour sits under its material with a reset; the first one says where floor colours show (#644)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  ed._roomId = "r";
  ed._notice = null;
  const form = flat(ed.renderRoomForm(roomOf(ed), []));
  assert.ok(form.indexOf(ed.t("floor_colour")) > form.indexOf(ed.t("material")));
  ed.setFloorColour(roomOf(ed), "#27303f");
  assert.equal(roomOf(ed).floor_color, "#27303f");
  assert.equal(ed._notice, ed.t("floor_colour_shown"));
  ed.updateRoom({ floor_material: "tiles" });
  assert.equal(roomOf(ed).floor_color, "#27303f", "another material keeps the colour");
  ed.setFloorColour(roomOf(ed), null);
  assert.equal("floor_color" in roomOf(ed), false);
  ed.undo();
  assert.equal(roomOf(ed).floor_color, "#27303f");
});

test("tiles for all walls or one, each change one undo step; the wall counts them as its own (#923)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  ed._roomId = "r";
  setWallTiles(ed as never, roomOf(ed), null, PLAIN_TILES);
  assert.equal(ed._notice, ed.t("own_colour_shown"));
  assert.deepEqual(roomOf(ed).wall_tiles, [PLAIN_TILES, PLAIN_TILES, PLAIN_TILES, PLAIN_TILES]);
  setWallTiles(ed as never, roomOf(ed), 1, { ...PLAIN_TILES, height: 1.2 });
  assert.equal(sameTiles(roomOf(ed)), null, "not all the same now");
  assert.equal(ed.wallOwnSettings(roomOf(ed), 1), 1);
  ed.setWallsOpen(true);
  assert.ok(flat(ed.renderEdgeHeights(ed.room)).includes(ed.t("wall_tiles_mixed")));
  ed.undo();
  assert.deepEqual(sameTiles(roomOf(ed)), PLAIN_TILES);
  setWallTiles(ed as never, roomOf(ed), 0, null);
  assert.deepEqual(roomOf(ed).wall_tiles, [null, PLAIN_TILES, PLAIN_TILES, PLAIN_TILES]);
  setWallTiles(ed as never, roomOf(ed), null, null);
  assert.equal("wall_tiles" in roomOf(ed), false);
});

test("a glass door's panes and solid part and a frame's colour are fields of the opening; the defaults are not saved (#923)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  const door = { id: "d", room_id: "r", edge: 0, offset: 2, width: 1.6, type: "door", style: "glass", sill: 0, height: 2.1, hinge: "left", leaves: 2, swing: "in", cover: null, contact: null, contact2: null, tilt: null } as unknown as Opening;
  ed.change((_: unknown, f: { openings: Opening[] }) => void f.openings.push(door));
  ed._openingId = "d";
  const now = () => ed._doc.floors[0].openings[0];
  const form = flat(ed.renderOpeningForm(now()));
  for (const k of ["panes_across", "panes_down", "frame_colour"] as const) assert.ok(form.includes(ed.t(k)), k);
  assert.ok(form.includes("Solid lower part"));
  ed.setOpeningColour("frame_color", "#223344");
  assert.equal(now().frame_color, "#223344");
  assert.equal(ed._notice, ed.t("own_colour_shown"));
  ed.undo();
  assert.equal(now().frame_color ?? null, null);
  assert.ok(!flat(ed.renderPaneFields({ ...now(), style: "interior" })).includes("Panes across"), "a solid door has no grid of panes");
  assert.ok(flat(ed.renderPaneFields({ ...now(), style: "interior" })).includes(ed.t("door_top_panes")), "but small ones at its top (#927)");
  assert.equal(ed.renderPaneFields({ ...now(), style: "passage" }), nothing);
  assert.ok(flat(ed.renderPaneFields({ ...now(), type: "window", style: "bars", sill: 0.9 })).includes("Panes across"));
});

test("a window without a blind takes curtains, fixed panes on top and a garage door boards; each is undone (#920)", async () => {
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  const win = { id: "w", room_id: "r", edge: 0, offset: 2, width: 1.2, type: "window", style: null, sill: 0.9, height: 1.3, hinge: "left", leaves: 1, swing: "in", cover: null, contact: null, contact2: null, tilt: null } as unknown as Opening;
  ed.change((_: unknown, f: { openings: Opening[] }) => void f.openings.push(win));
  ed._openingId = "w";
  const now = () => ed._doc.floors[0].openings[0];
  const form = () => flat(ed.renderOpeningForm(now()));
  assert.ok(form().includes(ed.t("window_dressing")) && !form().includes(ed.t("dressing_half")));
  assert.ok(!form().includes(ed.t("top_panes_height")));
  const picks: Record<string, (v: string) => void> = {};
  const seg = ed.segField.bind(ed);
  ed.segField = (label: string, v: string, options: unknown, pick: (v: string) => void) => ((picks[label] = pick), seg(label, v, options, pick));
  form();
  picks[ed.t("window_dressing")]("curtains");
  assert.equal(now().dressing, "curtains");
  assert.ok(form().includes(ed.t("dressing_half")));
  picks[ed.t("position")]("50");
  assert.equal(now().dressing_closed, 50);
  ed.undo();
  assert.equal(now().dressing_closed ?? null, null);
  ed.updateOpening({ top_panes: 2 });
  assert.ok(form().includes(ed.t("top_panes_height")));
  ed.updateOpening({ cover: "cover.any" });
  assert.ok(!form().includes(ed.t("window_dressing")), "a real blind hides the choice");
  ed.updateOpening({ cover: "none" });
  assert.ok(form().includes(ed.t("window_dressing")));
  ed.setOpeningPreset(now(), "garage");
  assert.equal(now().top_panes ?? null, null, "a window's panes stay behind");
  form();
  picks[ed.t("finish")]("wood");
  assert.equal(now().leaf_finish, "wood");
  ed.undo();
  assert.equal(now().leaf_finish ?? null, null);
});

test("a door has a colour and one for its other side, a window has neither; the fields show what is drawn (#923)", async () => {
  const { houseInLook } = await import("../look-surface.ts");
  const { styleById } = await import("../looks.ts");
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  const door = { id: "d", room_id: "r", edge: 0, offset: 2, width: 0.9, type: "door", style: "interior", sill: 0, height: 2.1, hinge: "left", leaves: 1, swing: "in", cover: null, contact: null, contact2: null, tilt: null } as unknown as Opening;
  ed.change((_: unknown, f: { openings: Opening[] }) => void f.openings.push(door));
  ed._openingId = "d";
  const now = () => ed._doc.floors[0].openings[0];
  const form = () => flat(ed.renderOpeningColours(now()));
  // in the look this device has, the field shows the colour of the frame there, never an empty "#rrggbb"
  const neon = styleById("neon")!;
  for (const part of ["frame", "leaf"] as const) assert.ok(form().includes(`.base=${houseInLook(part, neon)}`), part);
  ed.setOpeningColour("leaf_color", "#8a5a34");
  assert.equal(now().leaf_color, "#8a5a34");
  assert.equal(ed._notice, ed.t("own_colour_shown"));
  // now the picture beside the form shows Cozy, and the other side has the door's colour until it gets one
  assert.ok(form().includes(`.base=${houseInLook("frame", styleById("cozy")!)}`));
  assert.ok(form().includes(".base=#8a5a34"));
  ed.setOpeningColour("leaf_color_out", "#ffffff");
  ed.undo();
  assert.equal(now().leaf_color_out ?? null, null);
  ed.redo();
  assert.equal(now().leaf_color_out, "#ffffff");
  assert.ok(!flat(ed.renderOpeningColours({ ...now(), type: "window", style: null })).includes(ed.t("leaf_colour")));
  assert.ok(flat(ed.renderOpeningColours({ ...now(), type: "garage", style: null })).includes(ed.t("leaf_colour")));
});

test("part of a wall is tiled from a height up to another; from the floor is not saved (#923)", async () => {
  const { tileFields } = await import("./editor/wall-tiles.ts");
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  ed._roomId = "r";
  setWallTiles(ed as never, roomOf(ed), 0, { ...PLAIN_TILES, height: 1.5 });
  const lens: Record<string, (v: number) => void> = {};
  const len = ed.len.bind(ed);
  ed.len = (label: string, v: number, set: (v: number) => void, ...rest: number[]) => ((lens[label] = set), len(label, v, set, ...rest));
  const draw = () => tileFields(ed as never, roomOf(ed), 0);
  draw();
  lens[ed.t("wall_tiles_start")](0.9);
  assert.equal(roomOf(ed).wall_tiles![0]!.from, 0.9);
  draw();
  lens[ed.t("wall_tiles_height")](0.2);
  assert.ok(Math.abs(roomOf(ed).wall_tiles![0]!.height! - 0.95) < 1e-9, "never under its start");
  draw();
  lens[ed.t("wall_tiles_start")](0);
  assert.equal("from" in roomOf(ed).wall_tiles![0]!, false);
});

test("tiles begin and end along one wall, from the corner its label names; the whole wall is not saved (#927)", async () => {
  const { tileFields } = await import("./editor/wall-tiles.ts");
  const ed = await makeEditor([square("r", 0, 0, 4, 3)]);
  ed._roomId = "r";
  setWallTiles(ed as never, roomOf(ed), 0, PLAIN_TILES);
  const lens: Record<string, { v: number; set: (v: number) => void }> = {};
  const len = ed.len.bind(ed);
  ed.len = (label: string, v: number, set: (v: number) => void, ...rest: number[]) => ((lens[label] = { v, set }), len(label, v, set, ...rest));
  const corner = ed.t("compass_w");
  const [start, end] = [ed.t("wall_tiles_along_start", { corner }), ed.t("wall_tiles_along_end", { corner })];
  const tiles = () => (tileFields(ed as never, roomOf(ed), 0), roomOf(ed).wall_tiles![0]!);
  tiles();
  assert.deepEqual([lens[start].v, lens[end].v], [0, 4], "the whole wall");
  lens[start].set(1);
  assert.equal(tiles().start, 1);
  lens[end].set(0.5);
  assert.ok(Math.abs(tiles().end! - 1.05) < 1e-9, "never before its start");
  ed.undo();
  assert.equal("end" in tiles(), false, "one step each");
  lens[start].set(0);
  tiles();
  lens[end].set(9);
  assert.deepEqual(tiles(), PLAIN_TILES);
  assert.ok(!flat(tileFields(ed as never, roomOf(ed), null)).includes("corner"), "not for all walls at once");
});
