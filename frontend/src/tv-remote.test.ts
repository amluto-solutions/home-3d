// The TV view's logic (#764): which entities are one TV, which remote it takes, what each button sends, and that nothing
// it sends is ever a power key. The two TVs are shaped as real ones are (their integrations, features and split into
// several devices); every name is invented.

import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyBuilding, newFloor, type Building, type Furniture, type Placement } from "./model.ts";
import { findRemote, REMOTE_KEYS, remoteKeys, TV_KEYS, tvEntities, tvInfo, tvName, tvPlace, type TvInfo } from "./tv-remote.ts";
import type { HomeAssistant } from "./types.ts";

type Row = [id: string, platform: string, device: string, state: string, attributes?: Record<string, unknown>];
type Device = { area_id?: string; name?: string; connections?: [string, string][]; config_entries?: string[]; configuration_url?: string };

function home(rows: Row[], devices: Record<string, Device> = {}): HomeAssistant {
  const states: Record<string, unknown> = {};
  const entities: Record<string, unknown> = {};
  for (const [id, platform, device, state, attributes = {}] of rows) {
    states[id] = { entity_id: id, state, attributes, last_changed: "", last_updated: "" };
    entities[id] = { entity_id: id, platform, device_id: device };
  }
  return { states, entities, devices: Object.fromEntries(Object.entries(devices).map(([id, d]) => [id, { id, ...d }])), areas: {}, language: "en" } as unknown as HomeAssistant;
}

const T0 = Date.parse("2026-12-01T20:00:00Z");
/** The view of one placed player. */
const info = (h: HomeAssistant, id: string, binds: Record<string, string> = {}): TvInfo => tvInfo(h, { ...tvPlace(h, null, null, id), binds }, T0);
const sent = (c: { domain: string; service: string; data: Record<string, unknown> } | null | undefined) => c && `${c.domain}.${c.service} ${c.data.entity_id}${c.data.command ? ` ${c.data.command as string}` : ""}`;

/** A Samsung Frame: Samsung's own integration (player and remote), SmartThings, and a second remote for the same TV. */
const frame = (state = "on", extra: Record<string, unknown> = {}) =>
  home(
    [
      ["media_player.den_frame", "samsungtv", "s1", state, { friendly_name: "Den Frame", device_class: "tv", supported_features: 90045, source_list: ["TV", "HDMI"], ...extra }],
      ["remote.den_frame", "samsungtv", "s1", state, { friendly_name: "Den Frame" }],
      ["media_player.den_frame_2", "smartthings", "s2", state, { friendly_name: "Den Frame", supported_features: 8320959, volume_level: 0.12 }],
      ["remote.den_frame_tv", "broadlink", "s3", "on", { friendly_name: "Den Frame" }],
    ],
    { s1: { area_id: "den" }, s2: { area_id: "den" }, s3: { area_id: "den" } },
  );

/** A Philips with Android TV: two remotes and five players from as many integrations. */
const philips = (states: Partial<Record<"atv" | "js" | "cast" | "adb" | "dlna" | "plex", [string, Record<string, unknown>?]>> = {}) => {
  const st = (k: keyof typeof states, dflt: string): [string, Record<string, unknown>] => [states[k]?.[0] ?? dflt, states[k]?.[1] ?? {}];
  const row = (id: string, platform: string, device: string, k: keyof typeof states, name: string, features: number, dflt = "on"): Row => {
    const [state, a] = st(k, dflt);
    return [id, platform, device, state, { friendly_name: name, supported_features: features, ...a }];
  };
  return home(
    [
      row("media_player.snug_tv", "androidtv_remote", "p1", "atv", "Snug TV", 1 | 1024 | 8 | 16 | 32 | 128 | 256 | 16384 | 4096),
      ["remote.snug_tv", "androidtv_remote", "p1", states.atv?.[0] ?? "on", { friendly_name: "Snug TV" }],
      ["remote.snug_tv_philips", "philips_js", "p2", states.js?.[0] ?? "on", { friendly_name: "Snug TV Remote" }],
      row("media_player.snug_tv_cast", "cast", "p3", "cast", "Snug TV Chromecast", 1 | 2 | 4 | 8 | 128 | 256 | 16384, "off"),
      row("media_player.snug_tv_adb", "androidtv", "p4", "adb", "Android TV Snug TV", 1 | 128 | 256 | 2048 | 16384, "off"),
      row("media_player.snug_tv_dlna", "dlna_dmr", "p5", "dlna", "Snug TV DLNA", 4 | 8, "unavailable"),
      row("media_player.plex_snug", "plex", "p6", "plex", "Plex (Snug TV)", 1 | 16384, "unavailable"),
    ],
    { p1: { connections: [["mac", "00:00:5e:00:53:01"]] }, p2: {}, p3: {}, p4: { connections: [["mac", "00:00:5e:00:53:01"]] }, p5: {}, p6: {} },
  );
};

test("no key we can send is a power key, on any integration (a Frame's switches between art and TV)", () => {
  for (const [platform, keys] of Object.entries(REMOTE_KEYS)) for (const [key, name] of Object.entries(keys)) assert.doesNotMatch(name, /pow|standby|sleep|wake|off/i, `${platform} ${key}`);
  for (const on of ["on", "off"])
    for (const h of [frame(on), philips({ atv: [on] })])
      for (const id of Object.keys(h.states).filter((e) => e.startsWith("media_player."))) {
        const tv = info(h, id);
        for (const c of [...Object.values(tv.calls), tv.power]) assert.doesNotMatch(JSON.stringify(c ?? null), /pow|standby/i);
        assert.notEqual(tv.power?.service, "send_command");
      }
});

test("every integration with a pad has its four arrows, OK and back", () => {
  for (const [platform, keys] of Object.entries(REMOTE_KEYS)) {
    for (const k of ["up", "down", "left", "right", "ok", "back"] as const) assert.ok(keys[k], `${platform} ${k}`);
    for (const k of Object.keys(keys)) assert.ok((TV_KEYS as readonly string[]).includes(k), `${platform} ${k}`);
  }
});

test("a Samsung Frame: its own remote with Samsung's keys, never the one whose commands we do not know", () => {
  const h = frame();
  assert.deepEqual(tvEntities(h, ["media_player.den_frame"]).sort(), ["media_player.den_frame", "media_player.den_frame_2", "remote.den_frame", "remote.den_frame_tv"]);
  const tv = info(h, "media_player.den_frame");
  assert.equal(sent(tv.calls.up), "remote.send_command remote.den_frame KEY_UP");
  assert.equal(sent(tv.calls.ok), "remote.send_command remote.den_frame KEY_ENTER");
  assert.equal(sent(tv.calls.back), "remote.send_command remote.den_frame KEY_RETURN");
  assert.equal(sent(tv.calls.volume_up), "remote.send_command remote.den_frame KEY_VOLUP");
  assert.equal(sent(tv.calls.play_pause), "media_player.media_play_pause media_player.den_frame", "Samsung lists no key that switches between play and pause");
  assert.equal(tv.volume, 12, "the level comes from the player that knows it");
  assert.deepEqual(tv.source, { entity: "media_player.den_frame", list: ["TV", "HDMI"], now: "" });
});

test("a Samsung Frame's power: its own integration's turn on and off, also from the card of its SmartThings twin", () => {
  assert.equal(sent(info(frame("on"), "media_player.den_frame").power), "media_player.turn_off media_player.den_frame");
  assert.equal(sent(info(frame("off"), "media_player.den_frame").power), "media_player.turn_on media_player.den_frame");
  assert.equal(sent(info(frame("on"), "media_player.den_frame_2").power), "media_player.turn_off media_player.den_frame");
  assert.equal(info(frame("off"), "media_player.den_frame").on, false);
});

test("the editor's power button: a script runs, a button is pressed, a switch goes the other way, none is none", () => {
  const h = frame("on");
  (h.states as Record<string, unknown>)["script.den_tv"] = { state: "off", attributes: {} };
  (h.states as Record<string, unknown>)["button.den_tv"] = { state: "unknown", attributes: {} };
  (h.states as Record<string, unknown>)["switch.den_tv"] = { state: "on", attributes: {} };
  assert.equal(sent(info(h, "media_player.den_frame", { tv_power: "script.den_tv" }).power), "script.turn_on script.den_tv");
  assert.equal(sent(info(h, "media_player.den_frame", { tv_power: "button.den_tv" }).power), "button.press button.den_tv");
  assert.equal(sent(info(h, "media_player.den_frame", { tv_power: "switch.den_tv" }).power), "homeassistant.turn_off switch.den_tv");
  assert.equal(info(h, "media_player.den_frame", { tv_power: "none" }).power, null);
  assert.equal(info(h, "media_player.den_frame", { tv_power: "script.gone" }).power, null, "a script that is gone is no button");
});

test("a Philips with Android TV: all of it is one TV, with the Android TV Remote", () => {
  const h = philips();
  for (const id of ["media_player.snug_tv", "media_player.snug_tv_cast", "media_player.snug_tv_adb"]) {
    assert.equal(tvEntities(h, [id]).length, 7, id);
    assert.equal(sent(info(h, id).calls.up), "remote.send_command remote.snug_tv DPAD_UP");
  }
});

test("a remote that does not answer gives way to one that does", () => {
  const h = philips({ atv: ["unavailable"] });
  assert.equal(findRemote(h, tvEntities(h, ["media_player.snug_tv_cast"])), "remote.snug_tv_philips");
  assert.equal(sent(info(h, "media_player.snug_tv_cast").calls.up), "remote.send_command remote.snug_tv_philips CursorUp");
});

test("what is on comes from the player that says most; an app's package name is not shown", () => {
  const h = philips({
    atv: ["on", { app_name: "com.example.films" }],
    cast: ["playing", { media_title: "The Lighthouse", media_series_title: "Night Shift", app_name: "Filmbox", entity_picture: "/api/p.jpg", media_duration: 1200, media_position: 60, media_position_updated_at: "2026-12-01T19:59:30Z" }],
  });
  const tv = info(h, "media_player.snug_tv");
  assert.deepEqual([tv.title, tv.sub, tv.app, tv.picture], ["The Lighthouse", "Night Shift", "Filmbox", "/api/p.jpg"]);
  assert.deepEqual(tv.progress, { pos: 90, dur: 1200, running: true });
  assert.equal(sent(tv.calls.play_pause), "media_player.media_pause media_player.snug_tv_cast");
  assert.equal(info(philips({ atv: ["on", { app_name: "com.example.films" }] }), "media_player.snug_tv").app, "");
});

test("the remote says whether the TV is on: a Cast player that was left idle does not", () => {
  const off = info(philips({ atv: ["off"], js: ["off"], cast: ["playing", { media_title: "Old" }] }), "media_player.snug_tv");
  assert.deepEqual([off.on, off.away, off.title, off.picture], [false, false, "", null]);
  assert.equal(sent(off.power), "media_player.turn_on media_player.snug_tv");
  assert.equal(sent(info(philips(), "media_player.snug_tv_cast").power), "media_player.turn_off media_player.snug_tv", "turning a Cast player off only ends its app");
});

test("nothing answers: away, no power button that Home Assistant would drop", () => {
  const h = home([["media_player.attic", "samsungtv", "a", "unavailable", { device_class: "tv" }], ["remote.attic", "samsungtv", "a", "unavailable"]]);
  const tv = info(h, "media_player.attic");
  assert.deepEqual([tv.on, tv.away, tv.power], [false, true, null]);
});

test("without a remote, and with none chosen, only what the player can do is left", () => {
  const plain = home([["media_player.attic", "dlna_dmr", "a", "playing", { supported_features: 1 | 4 | 8 | 16384 | 16 | 32, volume_level: 0.4, is_volume_muted: true }]]);
  const tv = info(plain, "media_player.attic");
  assert.equal(tv.remote, false);
  assert.deepEqual(Object.keys(tv.calls).filter((k) => tv.calls[k as keyof TvInfo["calls"]]).sort(), ["mute", "next", "play_pause", "previous", "volume_down", "volume_up"]);
  assert.deepEqual(tv.calls.mute?.data, { entity_id: "media_player.attic", is_volume_muted: false });
  assert.equal(info(frame(), "media_player.den_frame", { tv_remote: "none" }).remote, false);
});

test("the editor's remote goes before the found one, and an LG TV's keys go to its media player", () => {
  assert.equal(sent(info(philips(), "media_player.snug_tv", { tv_remote: "remote.snug_tv_philips" }).calls.home), "remote.send_command remote.snug_tv_philips Home");
  const lg = home([["media_player.lg", "webostv", "l", "on", { supported_features: 0 }]]);
  assert.deepEqual(info(lg, "media_player.lg").calls.back, { domain: "webostv", service: "button", data: { entity_id: "media_player.lg", button: "BACK" } });
  assert.equal(remoteKeys(frame(), "remote.den_frame_tv"), null, "a remote whose commands we do not know is none");
});

test("two TVs stay two: same model name in two rooms, one hub's entry, a plain name", () => {
  const two = home(
    [
      ["media_player.a", "samsungtv", "a", "on", { friendly_name: "Samsung TV" }],
      ["media_player.b", "samsungtv", "b", "on", { friendly_name: "Samsung TV" }],
      ["remote.b", "samsungtv", "b", "on", { friendly_name: "Samsung TV" }],
      ["media_player.c", "smartthings", "c", "on", { friendly_name: "Loft Frame" }],
      ["media_player.d", "smartthings", "d", "on", { friendly_name: "Loft Frame" }],
      ["media_player.e", "smartthings", "e", "on", { friendly_name: "Patio Set" }],
    ],
    { a: {}, b: {}, c: { area_id: "loft", config_entries: ["hub"] }, d: { area_id: "barn", config_entries: ["hub"] }, e: { config_entries: ["hub"] } },
  );
  assert.deepEqual(tvEntities(two, ["media_player.a"]), ["media_player.a"]);
  assert.deepEqual(tvEntities(two, ["media_player.c"]), ["media_player.c"]);
  assert.equal(tvName("Living Room TV (Cast)"), tvName("living room tv"));
  assert.equal(tvName("Android TV"), "");
});

test("a speaker with the room's name is not the TV", () => {
  const h = home([
    ["media_player.den_tv", "samsungtv", "a", "on", { friendly_name: "Den", device_class: "tv" }],
    ["media_player.den", "sonos", "b", "playing", { friendly_name: "Den", device_class: "speaker", media_title: "Song" }],
  ]);
  assert.deepEqual(tvEntities(h, ["media_player.den_tv"]), ["media_player.den_tv"]);
});

test("the plan: the players on one TV item are one TV, with the item's picks and name", () => {
  const h = home([["media_player.x", "cast", "x", "off"], ["media_player.y", "samsungtv", "y", "on"], ["remote.y", "samsungtv", "y", "on"]]);
  const b: Building = emptyBuilding();
  const floor = newFloor("g", "Ground", 0);
  floor.furniture = [{ id: "tv", type: "tv", x: 2, z: 2, rotation: 0, w: 1.4, d: 0.2, h: 0.8, variant: null, entity: "media_player.x", name: "Big screen", confirm: true, binds: { tv_camera: "camera.none_here" } } as Furniture];
  floor.placements = [{ entity_id: "media_player.y", x: 2, z: 2, y: 1, binds: { tv_power: "script.y" } } as Placement, { entity_id: "media_player.far", x: 9, z: 9, y: 1 } as Placement];
  b.floors = [floor];
  for (const id of ["media_player.x", "media_player.y"]) {
    const place = tvPlace(h, b, null, id);
    assert.deepEqual([place.item?.id, place.players, place.name, place.confirm], ["tv", ["media_player.x", "media_player.y"], "Big screen", true]);
    assert.deepEqual(place.binds, { tv_power: "script.y", tv_camera: "camera.none_here" });
    const tv = tvInfo(h, { ...place, binds: {} }, T0);
    assert.equal(sent(tv.calls.up), "remote.send_command remote.y KEY_UP");
  }
  assert.equal(tvInfo(h, tvPlace(h, b, null, "media_player.x"), T0).camera, null, "a camera that is gone is none");
});

test("a music server's address joins no TVs: each TV keeps its own remote (#775)", () => {
  const server = { config_entries: ["music"], configuration_url: "http://music-server:8094/player" };
  const rows: Row[] = [
    ["media_player.den_frame", "samsungtv", "s1", "on", { friendly_name: "Den Frame", device_class: "tv", supported_features: 90045 }],
    ["remote.den_frame", "samsungtv", "s1", "on", { friendly_name: "Den Frame" }],
    ["media_player.den_music", "music_assistant", "m1", "idle", { friendly_name: "Den Frame" }],
    ["media_player.snug_tv", "androidtv_remote", "p1", "off", { friendly_name: "Snug TV", device_class: "tv" }],
    ["remote.snug_tv", "androidtv_remote", "p1", "off", { friendly_name: "Snug TV" }],
    ["media_player.snug_music", "music_assistant", "m2", "idle", { friendly_name: "Snug TV" }],
  ];
  const h = home(rows, { s1: {}, m1: server, p1: {}, m2: server });
  assert.deepEqual(tvEntities(h, ["media_player.den_frame", "media_player.den_music"]).filter((id) => id.includes("snug")), []);
  assert.equal(sent(info(h, "media_player.den_music").calls.up), "remote.send_command remote.den_frame KEY_UP");
  assert.equal(sent(info(h, "media_player.snug_music").calls.up), "remote.send_command remote.snug_tv DPAD_UP");
});

test("a player of another TV in the plan never joins, also when both TVs have one name", () => {
  const h = home(
    [
      ["media_player.a", "samsungtv", "a", "on", { friendly_name: "Family TV", device_class: "tv" }],
      ["remote.a", "samsungtv", "a", "on", { friendly_name: "Panel" }],
      ["media_player.b", "androidtv_remote", "b", "on", { friendly_name: "Family TV", device_class: "tv" }],
      ["remote.b", "androidtv_remote", "b", "on", { friendly_name: "Stick" }],
    ],
    { a: {}, b: {} },
  );
  const b = emptyBuilding();
  const floor = newFloor("f", "Ground floor", 0);
  floor.placements = [{ entity_id: "media_player.a", x: 1, z: 1 }, { entity_id: "media_player.b", x: 6, z: 1 }] as Placement[];
  b.floors = [floor];
  for (const [id, remote] of [["media_player.a", "remote.a KEY_UP"], ["media_player.b", "remote.b DPAD_UP"]] as const) assert.equal(sent(tvInfo(h, tvPlace(h, b, null, id), T0).calls.up), `remote.send_command ${remote}`);
});

test("one entry with two devices: a player and a remote are one TV, two players are two", () => {
  const h = home(
    [["media_player.a", "x", "a", "on", {}], ["remote.a", "samsungtv", "b", "on", {}], ["media_player.c", "smartthings", "c", "on", {}], ["media_player.d", "smartthings", "d", "on", {}]],
    { a: { config_entries: ["one"] }, b: { config_entries: ["one"] }, c: { config_entries: ["hub"] }, d: { config_entries: ["hub"] } },
  );
  assert.deepEqual(tvEntities(h, ["media_player.a"]), ["media_player.a", "remote.a"]);
  assert.deepEqual(tvEntities(h, ["media_player.c"]), ["media_player.c"]);
});
