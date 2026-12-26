// A camera's picture is shown whole, and a tap on it opens Home Assistant's own view (#844).
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
(globalThis as Record<string, unknown>).HTMLElement ??= class {};
const { wallGrid } = await import("./camera-wall.ts");
const { drawSoft, isBlack, isTall, noteShape, shapeOf, tvArt, whole, wholeHere } = await import("./whole-picture.ts");
const { Fp3dCameraWall } = (await import("./components/camera-wall-view.ts")) as unknown as { Fp3dCameraWall: { new (): Record<string, any>; styles: unknown } };

/** Every text and attribute of a template, as one string; the click handlers in the order they stand in. */
const read = (v: unknown, clicks: ((e: unknown) => void)[] = []): string => {
  if (Array.isArray(v)) return v.map((x) => read(x, clicks)).join("");
  const t = v as { strings?: readonly string[]; values?: unknown[] };
  if (t?.strings)
    return t.strings
      .map((s, i) => {
        if (i >= t.values!.length) return s;
        if (s.endsWith("@click=")) clicks.push(t.values![i] as (e: unknown) => void);
        return s + read(t.values![i], clicks);
      })
      .join("");
  // the list of a repeat() directive: its items are drawn by its last value
  const r = v as { values?: unknown[] };
  if (Array.isArray(r?.values)) {
    const [items, , draw] = r.values as [Iterable<unknown>, unknown, (x: unknown, i: number) => unknown];
    return [...items].map((x, i) => read(draw(x, i), clicks)).join("");
  }
  return typeof v === "string" || typeof v === "number" ? String(v) : "";
};

/** A canvas whose pixels all have one brightness. */
const canvas = (light: number) => ({ getContext: () => ({ drawImage: () => undefined, fillRect: () => undefined, getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).map((_, i) => (i % 4 === 3 ? 255 : light)) }) }) }) as unknown as HTMLCanvasElement;
const loaded = (src: string, w: number, h: number, light = 90) => {
  const flags = new Map<string, boolean>();
  const props = new Map<string, string>();
  const box = { toggleAttribute: (n: string, on: boolean) => flags.set(n, on), style: { setProperty: (n: string, v: string) => props.set(n, v) }, querySelector: () => canvas(light) };
  const img = { naturalWidth: w, naturalHeight: h, style: {}, parentElement: box, getAttribute: () => src, toggleAttribute: () => undefined };
  wholeHere({ currentTarget: img } as unknown as Event);
  return { flags, props };
};

test("a tall picture says so, and is remembered by its camera whatever the still's address", () => {
  const { flags, props } = loaded("/api/camera_proxy/camera.bell?token=t&fp3d=1", 1200, 1600);
  assert.equal(flags.get("data-tall"), true);
  assert.equal(props.get("--shape"), "0.7500");
  assert.equal(isTall("/api/camera_proxy/camera.bell?token=other&fp3d=9"), true, "the next still is tall before it has loaded");
  assert.match(read(whole({ src: "/api/camera_proxy/camera.bell?token=t&fp3d=2", cls: "cam" })), /--shape: 0\.7500/);
  assert.equal(loaded("/api/camera_proxy/camera.lawn?token=t", 1920, 1080).flags.get("data-tall"), false);
  assert.equal(isTall("/api/camera_proxy/camera.new?token=t"), false, "not known yet: the shape of a screen");
  assert.equal(noteShape("/x", { naturalWidth: 0, naturalHeight: 0 }), 0);
});

test("the soft sides come from the picture that has loaded: one address, one picture", () => {
  const html = read(whole({ src: "/a.jpg", cls: "cam" }));
  assert.equal(html.match(/\/a\.jpg/g)?.length, 1);
  assert.match(html, /<canvas class="soft"/);
  assert.equal(drawSoft({ getContext: () => null } as unknown as HTMLCanvasElement, { naturalWidth: 1, naturalHeight: 1 } as HTMLImageElement), false, "no canvas is no fault");
});

test("Home Assistant's player gets the shape of the picture, once; behind it no new still is fetched", () => {
  const seen: string[] = [];
  const live = { cameraConfig: { type: "picture-entity", aspect_ratio: "" }, setConfig: (c: { aspect_ratio: string }) => seen.push(c.aspect_ratio) } as any;
  loaded("/api/camera_proxy/camera.porch?token=t&fp3d=1", 900, 1200);
  const html = read(whole({ src: "/api/camera_proxy/camera.porch?token=t&fp3d=2", cls: "cam", live }));
  whole({ src: "/api/camera_proxy/camera.porch?token=t&fp3d=3", cls: "cam", live });
  assert.deepEqual(seen, ["750x1000"]);
  assert.match(html, /fp3d=1/);
  assert.doesNotMatch(html, /fp3d=2/);
});

test("a black screenshot is known and gives way to what else the TV has", () => {
  loaded("/api/media_player_proxy/media_player.den?cache=1", 1920, 1080, 0);
  loaded("/api/media_player_proxy/media_player.den?cache=2", 1920, 1080, 60);
  assert.deepEqual([1, 2].map((n) => isBlack(`/api/media_player_proxy/media_player.den?cache=${n}`)), [true, false]);
  const tv = { picture: "/api/media_player_proxy/media_player.den?cache=1", shows: "screen", spare: "/sign.png" };
  assert.equal(tvArt(tv), "/sign.png");
  assert.equal(tvArt({ ...tv, spare: null }), null);
  assert.equal(tvArt({ ...tv, shows: "art" }), tv.picture, "a black poster is a poster");
  assert.ok(shapeOf(tv.picture) > 1.7);
});

const cams = (n: number, tall: number[] = [], door = true) => Array.from({ length: n }, (_, i) => ({ tall: tall.includes(i), door: door && i === 0 }));

test("the wall: rows as high as a wide picture, so a tall one takes two and nothing is cut", () => {
  for (const [w, h] of [[380, 800], [750, 760], [1440, 820], [2200, 1200]] as const)
    for (const c of [cams(1), cams(5), cams(12, [0, 4]), cams(23, [0])]) {
      const { cols, row } = wallGrid(c, w, h);
      const inner = w - (w >= 700 ? 48 : 32);
      assert.ok(Math.abs(row - (((inner - 12 * (cols - 1)) / cols) * 9) / 16) <= 1, `${w}: ${cols} x ${row}`);
      assert.ok(cols >= 2);
    }
  assert.equal(wallGrid(cams(12), 380, 800).cols, 2);
  assert.equal(wallGrid(cams(4), 750, 760).hero, true, "the front door is large");
  assert.equal(wallGrid(cams(4, [], false), 750, 760).hero, false);
  assert.equal(wallGrid(cams(5, [], false), 380, 800).hero, true, "no hole at the end of a phone's wall");
});

function wall() {
  const b = emptyBuilding();
  const f = newFloor("f", "Ground floor", 0);
  b.floors = [f];
  f.placements = ["camera.bell", "camera.lawn", "camera.shed"].map((entity_id, i) => ({ entity_id, x: 20 + i, z: 2, y: null }) as (typeof f.placements)[number]);
  const row = (id: string, name: string, state = "idle") => [id, { entity_id: id, state, attributes: { friendly_name: name, entity_picture: `/api/camera_proxy/${id}?token=t` } }];
  const states = Object.fromEntries([row("camera.bell", "Doorbell"), row("camera.lawn", "Lawn"), row("camera.shed", "Shed", "unavailable")]);
  const entities = Object.fromEntries(Object.keys(states).map((id) => [id, { entity_id: id, device_id: id }]));
  const devices = Object.fromEntries(Object.keys(states).map((id) => [id, { id, name: (states[id] as any).attributes.friendly_name }]));
  const el = new Fp3dCameraWall();
  Object.assign(el, { hass: { language: "en", states, entities, devices, areas: {} } as unknown as HomeAssistant, building: b, _w: 1200, _h: 800 });
  const sent: [string, unknown][] = [];
  el.dispatchEvent = (e: CustomEvent) => (sent.push([e.type, e.detail]), true);
  return { el, sent };
}

test("a tile of the wall opens Home Assistant's view of its camera; the small house shows where it stands", () => {
  const { el, sent } = wall();
  const clicks: ((e: unknown) => void)[] = [];
  const html = read(el.render(), clicks);
  assert.equal(html.match(/<button class="open"/g)?.length, 2, "one for each camera that answers");
  const [, open, house, open2] = clicks;
  open!({}), house!({}), open2!({});
  assert.deepEqual(sent, [["hass-more-info", { entityId: "camera.bell" }], ["wall-house", "camera.bell"], ["hass-more-info", { entityId: "camera.lawn" }]]);
  assert.match(html, /aria-label=Front door: Show in the house/);
  const css = [Fp3dCameraWall.styles].flat(9).map(String).join("\n");
  assert.match(css, /\.house \{[^}]*width: 44px;\s*height: 44px;/);
});

test("a camera that turns out tall gets a tall tile", () => {
  const { el } = wall();
  assert.doesNotMatch(read(el.render()), /class="cam  ?tall/);
  let shape: ((e: unknown) => void) | undefined;
  const find = (v: any): void => {
    if (Array.isArray(v)) return v.forEach(find);
    v?.strings?.forEach((s: string, i: number) => s.endsWith("@still-shape=") && !shape && (shape = v.values[i]));
    if (v?.strings) v.values.forEach(find);
    else if (Array.isArray(v?.values)) [...v.values[0]].forEach((x: unknown, i: number) => find(v.values[2](x, i)));
  };
  find(el.render());
  shape!({ detail: true });
  assert.match(read(el.render()), /class="cam hero tall/);
  shape!({ detail: false });
  assert.doesNotMatch(read(el.render()), /hero tall/);
});
