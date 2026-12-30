// Time travel: every control in the room panel that cannot act is visibly disabled, and the ones with no meaning are gone (#210).
import assert from "node:assert/strict";
import { test } from "node:test";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined };

const { Fp3dRoomPanel } = await import("./room-panel.ts");

/** Everything a lit template contains: its static strings and, recursively, its values. */
function flat(v: unknown): string {
  if (Array.isArray(v)) return v.map(flat).join("");
  const r = v as { strings?: string[]; values?: unknown[] } | null;
  if (r && Array.isArray(r.strings)) return r.strings.reduce((out, str, i) => out + str + (i < r.values!.length ? `\u0001${flat(r.values![i])}\u0002` : ""), "");
  return typeof v === "string" ? v : typeof v === "boolean" || typeof v === "number" ? String(v) : "";
}

function panel(readOnly: boolean) {
  const el = new Fp3dRoomPanel() as unknown as Record<string, any>;
  el.hass = {
    language: "en",
    areas: { a1: { name: "Lounge" } },
    entities: {},
    devices: {},
    states: {
      "light.sample_a": { entity_id: "light.sample_a", state: "on", attributes: { friendly_name: "A" } },
      "light.sample_b": { entity_id: "light.sample_b", state: "off", attributes: { friendly_name: "B" } },
      "camera.sample_cam": { entity_id: "camera.sample_cam", state: "idle", attributes: { friendly_name: "Cam", entity_picture: "data:image/png;base64,AA" } },
    },
  };
  el.room = { id: "r1", name: "Lounge", area_id: "a1", points: [[0, 0], [4, 0], [4, 4], [0, 4]] };
  el.floor = {
    id: "f1",
    rooms: [el.room],
    furniture: [],
    openings: [],
    placements: ["light.sample_a", "light.sample_b", "camera.sample_cam"].map((entity_id) => ({ entity_id, x: 1, z: 1 })),
  };
  el.readOnly = readOnly;
  return el;
}

test("in time travel the panel's controls sit in a disabled fieldset with a tooltip (#210)", () => {
  const html = flat(panel(true).render());
  assert.match(html, /<fieldset class="fp3d-rp-controls" \?disabled=\u0001true\u0002 title=\u0001Not while looking at the past\u0002>/);
});

test("in the present the fieldset is not disabled and has no tooltip (#210)", () => {
  const html = flat(panel(false).render());
  assert.match(html, /<fieldset class="fp3d-rp-controls" \?disabled=\u0001false\u0002 title=\u0001\u0002>/);
});

test("in time travel 'Look through the camera' is gone and the camera picture is no button (#210)", () => {
  const open = (readOnly: boolean) => Object.assign(panel(readOnly), { _folds: new Set(["rest"]) });
  const past = flat(open(true).render());
  assert.doesNotMatch(past, /fp3d-rp-look/);
  assert.match(past, /class="whole \u0001?fp3d-rp-camera/);
  assert.doesNotMatch(past, /class="open"/);
  const now = flat(open(false).render());
  assert.match(now, /fp3d-rp-look/);
  assert.match(now, /<button class="open"/);
});

test("the dimmer of all lights and its button are inside the disabled fieldset (#210)", () => {
  const html = flat(panel(true).render());
  const inside = html.slice(html.indexOf("<fieldset"), html.indexOf("</fieldset>"));
  assert.match(inside, /All lights: Off|\u0001All lights\u0002: \u0001Off\u0002/);
});

// ---------------------------------------------------------------- editors arrange the list (#229)

test("an editor gets 'Edit list' under the list; a viewer, time travel and a room without area do not (#229)", () => {
  const editor = panel(false);
  editor.canEdit = true;
  assert.match(flat(editor.render()), /fp3d-rp-edit/);
  assert.doesNotMatch(flat(panel(false).render()), /fp3d-rp-edit/, "not on the editors list");
  const past = panel(true);
  past.canEdit = true;
  assert.doesNotMatch(flat(past.render()), /fp3d-rp-edit/, "time travel");
  const noArea = panel(false);
  noArea.canEdit = true;
  noArea.room = { ...noArea.room, area_id: null };
  assert.doesNotMatch(flat(noArea.render()), /fp3d-rp-edit/, "no area");
});

test("the sheet shows what is pinned on top and the groups in the chosen order, for everyone (#229)", () => {
  const el = panel(false);
  el.room = { ...el.room, panel_layout: { pinned: ["light.sample_b"], groups: ["cameras", "lights"] } };
  const html = flat(el.render());
  const pinned = html.indexOf("\u0001B\u0002");
  const camera = html.indexOf("<figure");
  const lights = html.indexOf('class="fp3d-rp-lights"');
  assert.ok(pinned > 0 && pinned < camera && camera < lights, "the pinned lamp, then the camera, then the lights");
  el._folds = new Set(["lights"]);
  const open = flat(el.render());
  assert.ok(!open.slice(open.indexOf("<details")).includes("\u0001B\u0002"), "the pinned lamp is not in the list again");
});

test("hidden entities stay out of the panel, but 'Edit list' lists them to show them again (#229)", () => {
  const el = panel(false);
  el.canEdit = true;
  el._folds = new Set(["lights"]);
  assert.ok(flat(el.render()).includes("\u0001B\u0002"));
  el.room = { ...el.room, hidden: ["light.sample_b"] };
  const html = flat(el.render());
  assert.ok(!html.includes("\u0001B\u0002"), "B is hidden");
  el._editing = true;
  const edit = flat(el.render());
  assert.match(edit, /<h3d-room-list-edit/);
  const arranged = el.editList(el.room);
  assert.deepEqual(arranged.groups.find((g: { group: string }) => g.group === "lights").ids, ["light.sample_a", "light.sample_b"]);
  assert.doesNotMatch(edit, /fp3d-switch/, "no controls while editing");
});

test("'Edit list' stores each step as a plan change on the room (#229)", async () => {
  const { Fp3dRoomListEdit } = await import("./listedit.ts");
  const el = new Fp3dRoomListEdit() as unknown as Record<string, any>;
  const changes: ((b: unknown) => void)[] = [];
  el.dispatchEvent = (e: CustomEvent) => {
    assert.equal(e.type, "plan-change");
    assert.ok(e.bubbles && e.composed, "reaches the panel through the room panel's shadow root");
    changes.push(e.detail.change);
    return false;
  };
  el.roomId = "r1";
  el.arranged = { pinned: [], groups: [{ group: "lights", ids: ["light.sample_a", "light.sample_b"] }, { group: "covers", ids: ["cover.sample_c"] }] };
  el.hiddenIds = [];
  el.layout = null;
  el.allGroups = ["lights", "covers", "climate", "media", "switches", "cameras", "sensors", "scenes"];
  el.move("lights", 1, 0);
  el.move("groups", 1, 0);
  const room = { id: "r1" } as Record<string, any>;
  const b = { floors: [{ rooms: [room] }] };
  for (const c of changes) c(b);
  // each step starts from the layout it was given (the panel hands in the saved one after each save)
  assert.deepEqual(room.panel_layout.groups.slice(0, 2), ["covers", "lights"]);
  changes.length = 0;
  el.move("lights", 0, -1);
  el.move("lights", 1, 2);
  assert.equal(changes.length, 0, "no move past either end");
});

// ---------------------------------------------------------------- cover controls follow supported_features (#243)

/** The cover row of a cover with these features (and position/tilt reported), as text. */
function coverHtml(features: number, attrs: Record<string, unknown> = { current_position: 40, current_tilt_position: 30 }): string {
  const el = panel(false);
  el.hass.states["cover.sample_blind"] = { entity_id: "cover.sample_blind", state: "open", attributes: { friendly_name: "Blind", supported_features: features, device_class: "blind", ...attrs } };
  return flat(el.coverRow(el.hass.states["cover.sample_blind"]));
}

const has = (html: string) => ({
  open: /\u0001Open\u0002/.test(html),
  close: /\u0001Close\u0002/.test(html),
  stop: /\u0001Stop\u0002/.test(html),
  position: /\u0001Position\u0002/.test(html),
  tiltOpen: /Slats open/.test(html),
  tiltClose: /Slats closed/.test(html),
  tiltSlider: /\u0001Slats\u0002/.test(html),
});

test("each cover feature combination shows only what it supports (#243)", async () => {
  const { coverControls } = await import("../devices.ts");
  // every bitmask of the eight features: a control appears exactly when its feature is there
  for (let f = 0; f < 256; f++) {
    const c = coverControls({ entity_id: "cover.sample_blind", state: "open", attributes: { supported_features: f, device_class: "blind", current_position: 40, current_tilt_position: 30 } } as never);
    assert.equal(c.open, !!(f & 1), `open ${f}`);
    assert.equal(c.close, !!(f & 2), `close ${f}`);
    assert.equal(c.position, !!(f & 4), `position ${f}`);
    assert.equal(c.stop, !!(f & 8), `stop ${f}`);
    assert.equal(c.tiltPosition, !!(f & 128), `tilt position ${f}`);
    if (c.tiltOpen) assert.ok(f & 16, `tilt open ${f}`);
    if (c.tiltClose) assert.ok(f & 32, `tilt close ${f}`);
    if (c.tiltStop) assert.ok(f & 64, `tilt stop ${f}`);
    // a tilt-only blind with slats buttons gets every tilt button it supports (stop tilt only next to them)
    if (!(f & 3) && f & 48) assert.deepEqual([c.tiltOpen, c.tiltClose, c.tiltStop], [!!(f & 16), !!(f & 32), !!(f & 64)], `tilt-only ${f}`);
  }
});

test("a tilt-only blind gets slats buttons and the slats slider, no Open/Close (#243)", () => {
  const h = has(coverHtml(16 | 32 | 64 | 128));
  assert.deepEqual(h, { open: false, close: false, stop: true, position: false, tiltOpen: true, tiltClose: true, tiltSlider: true });
});

test("open/close only: two buttons, no stop, no sliders (#243)", () => {
  assert.deepEqual(has(coverHtml(1 | 2)), { open: true, close: true, stop: false, position: false, tiltOpen: false, tiltClose: false, tiltSlider: false });
});

test("a full roller shutter: open, stop, close and position; a venetian blind keeps just the slats slider (#243)", () => {
  assert.deepEqual(has(coverHtml(1 | 2 | 4 | 8, { current_position: 40 })), { open: true, close: true, stop: true, position: true, tiltOpen: false, tiltClose: false, tiltSlider: false });
  assert.deepEqual(has(coverHtml(255)), { open: true, close: true, stop: true, position: true, tiltOpen: false, tiltClose: false, tiltSlider: true });
  assert.deepEqual(has(coverHtml(1 | 2 | 16 | 32)), { open: true, close: true, stop: false, position: false, tiltOpen: true, tiltClose: true, tiltSlider: false });
});

test("a roller shutter announcing tilt (KNX) gets no slats buttons, and no position slider without a position (#243, #704)", () => {
  const el = panel(false);
  el.hass.states["cover.sample_shutter"] = { entity_id: "cover.sample_shutter", state: "open", attributes: { supported_features: 1 | 2 | 4 | 16 | 32, device_class: "shutter" } };
  assert.deepEqual(has(flat(el.coverRow(el.hass.states["cover.sample_shutter"]))), { open: true, close: true, stop: false, position: false, tiltOpen: false, tiltClose: false, tiltSlider: false });
});

test("the room panel's slats slider turns the tilt round for a window set to \"Invert slats\" (#453)", () => {
  const el = panel(false);
  el.hass.states["cover.sample_blind"] = { entity_id: "cover.sample_blind", state: "open", attributes: { friendly_name: "Blind", supported_features: 128, device_class: "blind", current_tilt_position: 30 } };
  assert.match(flat(el.coverRow(el.hass.states["cover.sample_blind"])), /\.value=\u000130\u0002/);
  el.building = { floors: [{ placements: [], furniture: [], openings: [{ id: "w", cover: "cover.sample_blind", slat_invert: true }] }] };
  assert.match(flat(el.coverRow(el.hass.states["cover.sample_blind"])), /\.value=\u000170\u0002/);
});

/** The room with a TV: its player and a music server's player at it, a third one that is not in the plan. */
function withTv(readOnly = false) {
  const el = panel(readOnly);
  for (const n of ["tv", "queue", "app"]) {
    el.hass.states[`media_player.${n}`] = { entity_id: `media_player.${n}`, state: "off", attributes: { friendly_name: `Player ${n}` } };
    el.hass.entities[`media_player.${n}`] = { entity_id: `media_player.${n}`, area_id: "a1", device_id: null };
  }
  el.floor.placements.push(...["tv", "queue"].map((n) => ({ entity_id: `media_player.${n}`, x: 1, z: 1 })));
  el.tvs = (_hass: unknown, room: string) => (room === "r1" ? [{ id: "media_player.tv", players: ["media_player.tv", "media_player.queue"], name: "Big screen", text: "Off", on: false }] : []);
  el.tvAll = (_hass: unknown, players: string[]) => [...players, "media_player.app"];
  el.requestUpdate = () => undefined;
  return el;
}

test("the room's TV has one tile; none of its players has another entry (#774)", () => {
  const el = withTv();
  el._showAll = true;
  el._folds = new Set(["rest"]);
  const html = flat(el.render());
  assert.equal(html.match(/fp3d-rp-tv/g)?.length, 1);
  assert.match(flat(withTv(true).render()), /Big screen[^]*Off[^]*<fieldset/, "above the fieldset in time travel, so it still opens");
  assert.doesNotMatch(html, /Player (tv|queue|app)/);
  const sent: unknown[] = [];
  el.dispatchEvent = (e: CustomEvent) => sent.push([e.type, e.detail]);
  el.fire("tv-open", { id: "media_player.tv" });
  assert.deepEqual(sent, [["tv-open", { id: "media_player.tv" }]]);
});

test("a TV on its way says so in its tile, and its button waits; the way back stays while it is offered (#833)", () => {
  const el = withTv();
  const tv = { ...el.tvs(null, "r1")[0], text: "Turning off …", on: true, turning: "off" };
  el.tvs = () => [tv];
  let html = flat(el.render());
  assert.match(html, /Turning off …/);
  assert.match(html, /aria-busy=\u0001?true/);
  el._undo = { key: "media_player.tv", id: 1 };
  html = flat(el.render());
  assert.match(html, /Undo/);
  assert.doesNotMatch(html, /aria-busy=\u0001?true/);
});

test("a TV an editor took off the list has no tile", () => {
  const el = withTv();
  el.room = { ...el.room, hidden: ["media_player.tv", "media_player.queue"] };
  assert.doesNotMatch(flat(el.render()), /fp3d-rp-tv/);
});

test("a pull down: held still it stays at that height, a short flick springs back, and a short list has no height to set", () => {
  const el = panel(false);
  const kept: unknown[] = [];
  let short = false;
  let height = 400;
  let least = 0;
  el.sheetSizer = { settle: (h: number) => (kept.push(h), (height = Math.max(h, least))) };
  Object.defineProperty(el, "shortList", { get: () => short });
  Object.defineProperty(el, "offsetHeight", { get: () => height });
  el.pulledOpen = false;
  assert.equal(el.pullRest(400, 300, true), true);
  height = least = 400;
  assert.equal(el.pullRest(400, 300, true), false, "as low as the stylesheet lets it be: it springs back");
  assert.equal(el.pullRest(400, 385, true), false, "a few pixels are no choice");
  assert.equal(el.pullRest(400, 300, false), false);
  short = true;
  assert.equal(el.pullRest(400, 300, true), false);
  assert.deepEqual(kept, [300, 300, 400]);
});

// ---------------------------------------------------------------- the sheet (#805)

type Tpl = { strings: string[]; values: unknown[] };
/** Presses the button whose accessible name is this. */
function press(v: unknown, name: string): void {
  const seen: string[] = [];
  const find = (x: unknown): Tpl | null => {
    if (Array.isArray(x)) return x.reduce<Tpl | null>((got, y) => got ?? find(y), null);
    const r = x as Tpl | null;
    if (!r || !Array.isArray(r.strings)) return null;
    for (const y of r.values) {
      const got = find(y);
      if (got) return got;
    }
    if (!/^\s*<button/.test(r.strings[0]!)) return null;
    const label = flat(r).replace(/[\u0001\u0002]/g, "").match(/aria-label="?([^">]*?)"?(?: |>|$)(?:[?@a-z.-]+=|>|$)/)?.[1] ?? "";
    seen.push(label);
    return label === name ? r : null;
  };
  const button = find(v);
  assert.ok(button, `no button "${name}" in: ${seen.join(" | ")}`);
  (button.values.find((x) => typeof x === "function") as () => void)();
}
const settle = () => new Promise((r) => setTimeout(r, 0));

function live() {
  const el = panel(false);
  const sent: [string, Record<string, unknown>][] = [];
  el.hass.callService = async (d: string, s: string, data: Record<string, unknown>) => void sent.push([`${d}.${s}`, data]);
  el.requestUpdate = () => undefined;
  el.dispatchEvent = () => true;
  const lamp = (id: string, state: string, more = {}) => ({ entity_id: id, state, attributes: { friendly_name: id.slice(-1).toUpperCase(), supported_color_modes: ["brightness"], color_mode: "brightness", ...more } });
  el.hass.states["light.sample_a"] = lamp("light.sample_a", "on", { brightness: 90 });
  el.hass.states["light.sample_b"] = lamp("light.sample_b", "off");
  return { el, sent };
}

test("lights off in one tap; the same button is Undo and brings each lamp back as it was (#805)", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
  const { el, sent } = live();
  press(el.render(), "All lights: Off");
  await settle();
  assert.deepEqual(sent, [["light.turn_off", { entity_id: ["light.sample_a"] }]]);
  // the second half of a double tap does nothing
  press(el.render(), "All lights: Undo");
  await settle();
  assert.equal(sent.length, 1);
  t.mock.timers.tick(1000);
  press(el.render(), "All lights: Undo");
  await settle();
  assert.deepEqual(sent[1], ["light.turn_on", { entity_id: "light.sample_a", brightness: 90 }]);
  el.forget();
});

test("the dimmer moves the lamps that are on, not the others (#805)", async () => {
  const { el, sent } = live();
  const bar = (v: unknown): Tpl | null => {
    if (Array.isArray(v)) return v.reduce<Tpl | null>((got, y) => got ?? bar(y), null);
    const r = v as Tpl | null;
    if (!r || !Array.isArray(r.strings)) return null;
    return r.strings.some((x) => x.includes("<h3d-dim-bar")) && r.strings[0]!.includes("h3d-dim-bar") ? r : bar(r.values);
  };
  const send = bar(el.render())!.values.filter((x) => typeof x === "function").at(-1) as (e: unknown) => void;
  send({ detail: { value: 30 } });
  await settle();
  assert.deepEqual(sent, [["light.turn_on", { entity_id: ["light.sample_a"], brightness_pct: 30 }]]);
  el.forget();
});

test("a lamp's own tile: a tap switches the lamp, a drag along it dims only that lamp", async () => {
  const { el, sent } = live();
  const tile = () => (el as unknown as { lampTile(l: { id: string; bulbs: string[] }): Tpl }).lampTile({ id: "light.sample_b", bulbs: [] });
  assert.ok(tile().strings.some((x) => x.includes("<h3d-dim-bar")));
  const [flip, dim] = tile().values.filter((x) => typeof x === "function") as ((e?: unknown) => void)[];
  dim!({ detail: { value: 40 } });
  await settle();
  assert.deepEqual(sent.at(-1), ["light.turn_on", { entity_id: ["light.sample_b"], brightness_pct: 40 }]);
  assert.ok(flat(tile()).includes("40 %"), "it shows the new level at once");
  el.forget();
  flip!();
  await settle();
  assert.deepEqual(sent.at(-1), ["light.turn_on", { entity_id: ["light.sample_b"] }]);
  // a lamp that is only on or off stays a plain switch
  el.hass.states["light.sample_b"]!.attributes.supported_color_modes = ["onoff"];
  assert.ok(tile().strings.some((x) => x.includes('role="switch"')));
  el.forget();
});

test("the bedroom to 20 degrees: the heating's button, then the number; a heating that is off comes on (#805)", async () => {
  const { el, sent } = live();
  el.hass.states["climate.sample_v"] = { entity_id: "climate.sample_v", state: "off", attributes: { friendly_name: "Valve", temperature: 17, current_temperature: 18.5, min_temp: 5, max_temp: 30, hvac_modes: ["off", "heat"] } };
  el.floor.placements.push({ entity_id: "climate.sample_v", x: 1, z: 1 });
  press(el.render(), "Valve: Target 17 °C");
  press(el.render(), "20 °C");
  await settle();
  assert.deepEqual(sent, [["climate.set_temperature", { entity_id: "climate.sample_v", temperature: 20, hvac_mode: "heat" }]]);
  el.forget();
});

test("a lock is opened only after a question, however the plan has it (#805)", async () => {
  const { setAskHost } = await import("../ask.ts");
  const asked: string[] = [];
  setAskHost({ ask: async (r: { text: string }) => (asked.push(r.text), { ok: false, value: "" }) } as never);
  const { el, sent } = live();
  el.hass.states["lock.sample_l"] = { entity_id: "lock.sample_l", state: "locked", attributes: { friendly_name: "Gate lock" } };
  el.floor.placements.push({ entity_id: "lock.sample_l", x: 1, z: 1 });
  press(el.render(), "Gate lock: Unlock");
  await settle();
  assert.equal(asked.length, 1);
  assert.deepEqual(sent, []);
});

test("nothing that cannot be reached stands among the lamps or tiles; it is counted in the last line (#805)", () => {
  const { el } = live();
  el.hass.states["light.sample_b"].state = "unavailable";
  const html = flat(el.render()).replace(/[\u0001\u0002]/g, "");
  assert.match(html, /<summary><span>Camera · 1 not reachable<\/span>/);
  assert.doesNotMatch(html, /Unavailable/);
});

test("every target of the sheet is 44 px or more, with a mouse too (#805)", () => {
  const css = String((Fp3dRoomPanel as unknown as { styles: { cssText: string }[] }).styles.at(-1)!.cssText);
  const size = (sel: string) => {
    const at = css.indexOf(`\n      ${sel} {`);
    assert.ok(at > 0, sel);
    return Math.max(...[...css.slice(at, css.indexOf("}", at)).matchAll(/(?:min-)?height: (\d+)px/g)].map((m) => Number(m[1])));
  };
  for (const sel of [".fp3d-rp-close", ".fp3d-rp .fp3d-rp-act", ".fp3d-rp .fp3d-rp-scene", ".fp3d-rp-line", ".fp3d-switch", "summary", ".fp3d-rp .fp3d-rp-swatch", ".fp3d-rp .fp3d-rp-small", ".fp3d-rp .fp3d-rp-sheet", ".fp3d-rp .fp3d-rp-chips .fp3d-chip", ".fp3d-rp .fp3d-rp-quiet", ".fp3d-rp .fp3d-rp-look", ".fp3d-rp-warmth"]) assert.ok(size(sel) >= 44, sel);
});

test("'Edit list' is never wider than the panel, and its handle moves a row by the arrow keys (#805)", async () => {
  const { Fp3dRoomListEdit } = await import("./listedit.ts");
  assert.match(String((Fp3dRoomListEdit as unknown as { styles: { cssText: string }[] }).styles.at(-1)!.cssText), /grid-template-columns: minmax\(0, 1fr\)/);
  const el = new Fp3dRoomListEdit() as unknown as Record<string, any>;
  el.arranged = { pinned: [], groups: [{ group: "lights", ids: ["light.a", "light.b"] }] };
  el.renderRoot = { querySelectorAll: () => [] };
  const moves: unknown[] = [];
  el.move = (...a: unknown[]) => moves.push(a);
  const key = (k: string, i: number) => el.key({ key: k, preventDefault: () => undefined }, "lights", i);
  key("ArrowDown", 0);
  key("ArrowDown", 1);
  key("ArrowUp", 0);
  key("Tab", 0);
  assert.deepEqual(moves, [["lights", 0, 1]]);
});

test("a plug that must stay on has no switch in the sheet; a machine at work neither (#805)", () => {
  const { el } = live();
  const add = (id: string, name: string) => {
    el.hass.states[id] = { entity_id: id, state: "on", attributes: { friendly_name: name } };
    el.floor.placements.push({ entity_id: id, x: 1, z: 1 });
  };
  add("switch.sample_net", "Network rack");
  add("switch.sample_lamp", "Heater");
  const html = flat(el.render()).replace(/[\u0001\u0002]/g, "");
  assert.match(html, /Heater: Off/);
  assert.match(html, /Network rack/);
  assert.doesNotMatch(html, /Network rack: Off/);
});

test("a row does what the plan says a tap on that lamp does: its group, not the one bulb (#805)", async () => {
  const { el, sent } = live();
  el.floor.placements[0].actions = { tap: { action: "toggle", target: "light.sample_group" } };
  el.render();
  await el.flip("light.sample_a", true, () => assert.fail("the bulb alone"));
  assert.deepEqual(sent, [["homeassistant.toggle", { entity_id: "light.sample_group" }]]);
  el.forget();
});

test("'not linked to an area' is for an editor with an empty list only (#805)", () => {
  const { el } = live();
  el.canEdit = true;
  el.room = { ...el.room, area_id: null };
  assert.doesNotMatch(flat(el.render()), /not linked/);
  el.floor = { ...el.floor, placements: [], furniture: [] };
  assert.match(flat(el.render()), /not linked/);
  el.canEdit = false;
  assert.doesNotMatch(flat(el.render()), /not linked/);
});

test("a tap on a name offers the device to the view first; only when nobody takes it Home Assistant's details open (#805)", () => {
  const { el } = live();
  const seen: string[] = [];
  let taken = true;
  el.dispatchEvent = (e: CustomEvent) => (seen.push(e.type), !(taken && e.type === "device-open"));
  el.openDevice("light.sample_a");
  taken = false;
  el.openDevice("light.sample_a");
  assert.deepEqual(seen, ["device-open", "device-open", "hass-more-info"]);
});

test("a blind that only tilts has its one button too (#805)", async () => {
  const { el, sent } = live();
  const st = { entity_id: "cover.sample", state: "open", attributes: { friendly_name: "Slats", supported_features: 240 } };
  el.hass.states["cover.sample"] = st;
  press(el.blindButton(st, "Slats"), "Slats: Close");
  await settle();
  assert.deepEqual(sent, [["cover.close_cover_tilt", { entity_id: "cover.sample" }]]);
});

test("a scene that nobody used yet can be tapped; one that is unavailable cannot (#805)", () => {
  const { el } = live();
  const at = (state: string) => flat(el.sceneButton({ entity_id: "scene.sample", state, attributes: { friendly_name: "Evening" } }));
  assert.notEqual(at("unknown"), at("unavailable"));
  assert.equal(at("unknown"), at("2026-01-01T00:00:00+00:00"));
});

test("opened from the icon for many lamps it shows the dimmer and each lamp, nothing else (#802)", () => {
  const el = Object.assign(panel(false), { lightsOnly: true, canEdit: true });
  const html = flat(el.render());
  assert.match(html, /fp3d-rp-lights/);
  assert.equal(html.split("fp3d-rp-item").length - 1, 2, "a row for each lamp");
  assert.doesNotMatch(html, /<details|fp3d-rp-edit|Cam/);
  assert.match(flat(panel(false).render()), /<details/);
});
