// The TV view's logic (#764): which entities are one TV, which remote it takes, what each button sends, and that nothing
// it sends is ever a power key. The two TVs are shaped as real ones are (their integrations, features and split into
// several devices); every name is invented.

import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { emptyBuilding, newFloor, type Building, type Furniture, type Placement } from "./model.ts";
import { tvAct } from "./media-play.ts";
import { findRemote, REMOTE_KEYS, remoteKeys, TV_KEYS, tvEntities, tvInfo, tvName, tvPlace, tvPresses, tvText, tvWatched, PRESS_MS, type TvInfo } from "./tv-remote.ts";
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
  assert.deepEqual(tv.source, { list: ["TV", "HDMI"].map((name) => ({ name, entity: "media_player.den_frame", source: name })), now: "" });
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

test("the picture (#843): artwork of what plays, else a screenshot, else the sign of the app; none while off", () => {
  const shot = { entity_picture: "/api/media_player_proxy/media_player.snug_tv_adb?cache=1", app_id: "com.example.films" };
  const at = (more: Parameters<typeof philips>[0], past = false) => {
    const h = philips({ adb: ["playing", shot], ...more });
    const tv = tvInfo(h, tvPlace(h, null, null, "media_player.snug_tv"), T0, past);
    return [tv.picture, tv.shows, tv.spare];
  };
  assert.deepEqual(at({ cast: ["playing", { media_title: "The Lighthouse", entity_picture: "/art.jpg" }] }), ["/art.jpg", "art", null]);
  assert.deepEqual(at({}), [shot.entity_picture, "screen", null]);
  assert.deepEqual(at({ dlna: ["on", { entity_picture: "/old.jpg" }], cast: ["idle", { entity_picture: "/left.jpg" }] }), [shot.entity_picture, "screen", "/old.jpg"], "a player that plays nothing comes after it");
  assert.deepEqual(at({ atv: ["off"], js: ["off"] }), [null, null, null]);
  assert.deepEqual(at({}, true), [null, null, null], "the past has no screenshot");
  const sign = home([["media_player.attic", "philips_js", "a", "on", { device_class: "tv", entity_picture: "/logo.png" }], ["remote.attic", "philips_js", "a", "on"]]);
  assert.deepEqual([info(sign, "media_player.attic").picture, info(sign, "media_player.attic").shows], ["/logo.png", "sign"]);
});

test("a TV on its home screen says so; one that is off knows its buttons and has no level", () => {
  const at = (app: string) => philips({ atv: ["on", { app_id: app }], js: ["on"] });
  const tv = info(at("com.google.android.apps.tv.launcherx"), "media_player.snug_tv");
  assert.deepEqual([tv.home, tv.app, tvText(at("com.google.android.apps.tv.launcherx"), tv)], [true, "", "Home screen"]);
  assert.equal(info(at("com.example.films"), "media_player.snug_tv").home, false);
  const off = info(philips({ atv: ["off", { volume_level: 0.3, is_volume_muted: true }], js: ["off"] }), "media_player.snug_tv");
  assert.ok(off.calls.up && off.calls.volume_up && off.calls.play_pause);
  assert.deepEqual([off.home, off.volume, off.muted], [false, null, false]);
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

// --- after a press on power, the sources, what is on (a Philips told by three integrations) ---

const SCREEN = 1 | 128 | 256 | 2048 | 16384;
const ANDROID = ["Plex", "com.android.systemui", "com.google.android.tv.remote.service", "org.droidtv.ambihue"];
/** `at`: when each last changed. The TV's own player is asked every half minute, its remote says all at once. */
const snug = (remote: string, own: string, { at = {} as Record<string, string>, film = "off", adb = {} as Record<string, unknown>, tv = {} as Record<string, unknown>, twoRemotes = false } = {}) => {
  const h = home(
    [
      ["media_player.snug", "androidtv_remote", "p1", remote, { friendly_name: "Snug TV", device_class: "tv", supported_features: 1 | 128 | 256 | 16384, app_id: "com.plexapp.android" }],
      ["remote.snug", "androidtv_remote", "p1", remote, { friendly_name: "Snug TV" }],
      ["media_player.snug_own", "philips_js", "p1", own, { friendly_name: "Snug TV", device_class: "tv", supported_features: SCREEN, ...tv }],
      ...(twoRemotes ? [["remote.snug_own", "philips_js", "p1", own, { friendly_name: "Snug TV" }] as [string, string, string, string, Record<string, unknown>]] : []),
      ["media_player.snug_adb", "androidtv", "p1", own, { friendly_name: "Snug TV", supported_features: SCREEN, ...adb }],
      ["media_player.snug_film", "plex", "p1", film, { friendly_name: "Snug TV", supported_features: 1 | 16384, media_title: film === "off" ? undefined : "Sample Film" }],
    ],
    { p1: {} },
  );
  for (const [id, t] of Object.entries(at)) h.states[id]!.last_changed = t;
  return h;
};
const [T1, T2, T3] = ["2026-12-01T20:00:01Z", "2026-12-01T20:00:03Z", "2026-12-01T20:00:09Z"];

test("after a press the TV is on its way until its remote or the player that got the command says so; a slow player counts no more", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: T0 });
  let told = 0;
  const hear = () => void told++;
  tvPresses.add(hear);
  try {
    const id = "media_player.snug";
    const now = (h: HomeAssistant) => (({ turning, on, state }) => [turning, on, state])(info(h, id));
    const before = snug("on", "on", { at: { "remote.snug": T1 } });
    info(before, id).pressed();
    assert.equal(told, 1, "whoever shows the TV hears of it at once");
    assert.deepEqual(now(before), ["off", true, "on"]);
    assert.equal(tvText(before, info(before, id)), "Turning off …");
    assert.equal(sent(info(before, id).power)?.includes("turn_on"), true, "a press now is for the way back");
    const answered = snug("off", "on", { at: { "remote.snug": T2 } });
    assert.deepEqual(now(answered), [null, false, "off"], "the TV's own player still says on");
    assert.equal(tvText(answered, info(answered, id)), "Off");
    assert.deepEqual(now(before), [null, false, "off"], "an older picture of the states changes nothing");
    assert.deepEqual(now(snug("on", "on", { at: { "remote.snug": T3 } })), [null, true, "on"], "switched on again by its own remote");
    const past = tvInfo(before, { ...tvPlace(before, null, null, id), binds: {} }, T0, true);
    assert.deepEqual([past.turning, past.on], [null, true], "the past knows nothing of it");
    mock.timers.tick(PRESS_MS + 1);
    assert.equal(told, 2);
    assert.deepEqual(now(before), [null, true, "on"], "nobody answered: as the players say");
  } finally {
    tvPresses.delete(hear);
    mock.timers.reset();
  }
});

test("a TV with two remotes, a slow one and a quick one: the quick one's word is enough", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: T0 });
  try {
    const id = "media_player.snug";
    const before = snug("on", "on", { twoRemotes: true });
    info(before, id).pressed();
    assert.equal(info(before, id).turning, "off");
    const answered = info(snug("off", "on", { twoRemotes: true, at: { "remote.snug": T2 } }), id);
    assert.deepEqual([answered.turning, answered.on, answered.state], [null, false, "off"]);
    const again = info(snug("on", "on", { twoRemotes: true, at: { "remote.snug": T3 } }), id);
    assert.deepEqual([again.turning, again.on], [null, true]);
  } finally {
    mock.timers.reset();
  }
});

test("on its way on: a TV that is gone for a moment is still on its way; a command that failed is forgotten", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: T0 });
  try {
    const id = "media_player.snug";
    const off = snug("off", "off", { at: { "remote.snug": T1 } });
    const failed = info(off, id).pressed();
    assert.deepEqual([info(off, id).turning, info(off, id).on], ["on", false]);
    assert.equal(info(snug("unavailable", "off", { at: { "remote.snug": T2 } }), id).turning, "on");
    const on = info(snug("on", "off", { at: { "remote.snug": T3 } }), id);
    assert.deepEqual([on.turning, on.on, sent(on.power)?.includes("turn_off")], [null, true, true]);
    failed();
    assert.deepEqual([info(off, id).turning, info(off, id).on], [null, false]);
  } finally {
    mock.timers.reset();
  }
});

test("the card, the row and the large controls: the player that says most, not the one that only says on", () => {
  const h = snug("on", "on", { film: "paused" });
  const tv = info(h, "media_player.snug");
  assert.deepEqual([tv.title, tv.state, tvAct(tv), tvText(h, tv)], ["Sample Film", "paused", "play", "Paused · Sample Film"]);
  assert.equal(sent(tv.calls.play_pause), "media_player.media_play media_player.snug_film");
  const plays = info(snug("on", "on", { film: "playing" }), "media_player.snug");
  assert.deepEqual([tvAct(plays), tvAct(plays, "paused")], ["pause", "play"], "and after the button was pressed");
  assert.equal(tvAct(info(snug("on", "on"), "media_player.snug")), "off", "an app, and nothing known to play");
  assert.equal(tvAct(info(snug("off", "off"), "media_player.snug")), "on");
});

test("the inputs and apps: by names, the best list, whichever came first; the app that is on stays in front", () => {
  const names = (h: HomeAssistant) => info(h, "media_player.snug").source;
  const early = names(snug("on", "on", { adb: { source_list: ANDROID } }));
  assert.deepEqual([early?.list.map((s) => s.name), early?.now], [["Plex"], "Plex"], "no ids of packages");
  const list = ["Watch TV", "HDMI 1", "HDMI 2"];
  const later = names(snug("on", "on", { adb: { source_list: ANDROID }, tv: { source_list: list } }));
  assert.deepEqual([later?.list.map((s) => s.name), later?.now], [["Plex", ...list], "Plex"], "the button under the finger is where it was");
  assert.deepEqual(later?.list.map((s) => s.entity.replace("media_player.snug_", "")), ["adb", "own", "own", "own"]);
  // more apps that run are no better list than the inputs, and a known id has its app's name
  const many = names(snug("on", "on", { adb: { source_list: ["com.netflix.ninja", "Plex", "YouTube", "Kodi", "Disney+"] }, tv: { source_list: list } }));
  assert.deepEqual(many?.list.map((s) => s.name), ["Plex", ...list]);
  const known = names(snug("on", "on", { adb: { source_list: ["com.netflix.ninja", "com.example.thing"] } }));
  assert.deepEqual(known?.list, [{ name: "Netflix", entity: "media_player.snug_adb", source: "com.netflix.ninja" }]);
});

// ------------------------------------------------------------------ what else knows a TV (#850)

test("an entity chosen for on or off decides, in its own words; without an answer the players do", () => {
  const at = (player: string, word: string) => {
    const h = frame(player);
    h.states["sensor.den_power"] = { entity_id: "sensor.den_power", state: word, attributes: {}, last_changed: "", last_updated: "" } as never;
    const tv = info(h, "media_player.den_frame", { tv_state: "sensor.den_power" });
    return [tv.on, tv.state, tv.said, sent(tv.power)];
  };
  // the TV lets Home Assistant in no more and says "off" while it is on: the button is to switch it off
  assert.deepEqual(at("off", "on"), [true, "on", true, "media_player.turn_off media_player.den_frame"]);
  assert.deepEqual(at("on", "standby"), [false, "off", true, "media_player.turn_on media_player.den_frame"]);
  assert.deepEqual(at("on", "offline").slice(0, 3), [false, "off", true]);
  for (const nothing of ["unavailable", "unknown", "21.5", "HDMI 1"]) assert.deepEqual([at("on", nothing)[0], at("off", nothing)[0], at("on", nothing)[2]], [true, false, false], nothing);
});

test("a TV that answers nowhere is not away while its socket says on, and a press waits for the socket", () => {
  const h = frame("unavailable");
  const socket = (state: string, last_changed = "") => (h.states["switch.den_socket"] = { entity_id: "switch.den_socket", state, attributes: {}, last_changed, last_updated: "" } as never);
  socket("on");
  const binds = { tv_state: "switch.den_socket", tv_power: "switch.den_socket" };
  const tv = info(h, "media_player.den_frame", binds);
  assert.deepEqual([tv.on, tv.away], [true, false]);
  const end = tv.pressed();
  assert.equal(info(h, "media_player.den_frame", binds).turning, "off");
  socket("off", "2026-12-01T20:00:02Z");
  assert.deepEqual([info(h, "media_player.den_frame", binds).turning, info(h, "media_player.den_frame", binds).on], [null, false]);
  end();
});

const LITEFIN = { device_class: "tv", app_id: "org.litefin.app", app_name: "org.litefin.app" };
const OLD = { app_name: "SmartTube", media_title: "A cartoon from last night", volume_level: 0 };

test("a Cast session paused in another app is not what is on the screen", () => {
  const h = philips({ atv: ["on", LITEFIN], adb: ["paused", LITEFIN], cast: ["paused", OLD] });
  const tv = info(h, "media_player.snug_tv");
  assert.deepEqual([tv.title, tv.app], ["", "Litefin"]);
  assert.doesNotMatch(tvText(h, tv), /cartoon/);
  // on its home screen neither
  const home1 = info(philips({ atv: ["on", { app_id: "com.google.android.tvlauncher" }], cast: ["paused", OLD] }), "media_player.snug_tv");
  assert.deepEqual([home1.title, home1.home], ["", true]);
});

test("without a title the player that knows how far the film is speaks for the TV", () => {
  const film = { app_name: "Litefin", media_duration: 3600, media_position: 240 };
  const tv = info(philips({ atv: ["on", LITEFIN], adb: ["playing", LITEFIN], cast: ["playing", film] }), "media_player.snug_tv");
  assert.deepEqual([tv.app, tv.state, tv.progress], ["Litefin", "playing", { pos: 240, dur: 3600, running: true }]);
});

test("the same app, an app nobody can name, or one that still plays keeps its title", () => {
  const cast = (state: string, app: string) => info(philips({ atv: ["on", { app_id: app }], cast: [state, OLD] }), "media_player.snug_tv").title;
  assert.equal(cast("paused", "com.teamsmart.videomanager.tv"), OLD.media_title);
  assert.equal(cast("paused", "com.google.android.apps.mediashell"), OLD.media_title);
  assert.equal(cast("playing", "org.litefin.app"), OLD.media_title);
});

/** The Philips with a film server's players: one in its room, one elsewhere. */
const cinema = (front: Record<string, unknown>, here: string, second = "unavailable") => {
  const h = philips({ atv: ["on", front] });
  const add = (id: string, state: string, title: string, area_id: string) => {
    h.states[id] = { entity_id: id, state, attributes: { friendly_name: `Jellyfin ${title}`, media_title: title, entity_picture: `/api/${title}`, supported_features: 1 | 4 | 16384, volume_level: 1 }, last_changed: "", last_updated: "" } as never;
    (h.entities as Record<string, unknown>)[id] = { entity_id: id, platform: "jellyfin", device_id: id, area_id };
  };
  add("media_player.jf_box", here, "A film", "snug");
  add("media_player.jf_box_2", second, "Another film", "snug");
  add("media_player.jf_phone", "playing", "A series", "study");
  (h.entities as Record<string, { area_id?: string }>)["media_player.snug_tv"]!.area_id = "snug";
  return h;
};

test("the film server's player in the TV's room gives title and poster while its app is in front", () => {
  const h = cinema(LITEFIN, "playing");
  const tv = info(h, "media_player.snug_tv");
  assert.deepEqual([tv.title, tv.app, tv.state, tv.picture, tv.shows], ["A film", "Litefin", "playing", "/api/A film", "art"]);
  assert.equal(sent(tv.calls.play_pause), "media_player.media_pause media_player.jf_box");
  assert.ok(tvWatched(h, { ...tvPlace(h, null, null, "media_player.snug_tv"), binds: {} }).includes("media_player.jf_box"));
  // another app in front, two that play there, nothing playing, or "none": nobody guesses
  assert.equal(info(cinema({ app_id: "com.netflix.ninja" }, "playing"), "media_player.snug_tv").title, "");
  assert.equal(info(cinema(LITEFIN, "playing", "paused"), "media_player.snug_tv").title, "");
  assert.equal(info(cinema(LITEFIN, "idle"), "media_player.snug_tv").title, "");
  assert.equal(info(h, "media_player.snug_tv", { tv_plays: "none" }).title, "");
});

test("a player chosen by hand counts wherever it stands, and never while the TV is off", () => {
  const h = cinema({ app_id: "com.netflix.ninja" }, "idle");
  assert.equal(info(h, "media_player.snug_tv", { tv_plays: "media_player.jf_phone" }).title, "A series");
  h.states["remote.snug_tv"]!.state = "off";
  const off = info(h, "media_player.snug_tv", { tv_plays: "media_player.jf_phone" });
  assert.deepEqual([off.on, off.title, off.picture], [false, "", null]);
});
