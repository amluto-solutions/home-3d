import { test } from "node:test";
import assert from "node:assert/strict";
import "./i18n.ts";
import { cleanName, cleanNames, cleanText, inSentence, planName } from "./names.ts";
import type { HomeAssistant } from "./types.ts";

type Row = { name: string; cls?: string; model?: string; area?: string; attrs?: Record<string, unknown> };
/** A made-up house: each entity has a device of its own. */
function house(rows: Record<string, Row>, areas: Record<string, string> = {}): HomeAssistant {
  const states: Record<string, unknown> = {};
  const entities: Record<string, unknown> = {};
  const devices: Record<string, unknown> = {};
  for (const [id, r] of Object.entries(rows)) {
    states[id] = { entity_id: id, state: "on", attributes: { friendly_name: r.name, ...(r.cls ? { device_class: r.cls } : {}), ...r.attrs } };
    entities[id] = { entity_id: id, device_id: `d_${id}`, area_id: r.area ?? null };
    devices[`d_${id}`] = { id: `d_${id}`, model: r.model ?? null, area_id: null };
  }
  return { language: "en", states, entities, devices, areas: Object.fromEntries(Object.entries(areas).map(([id, name]) => [id, { area_id: id, name }])) } as unknown as HomeAssistant;
}

test("a name loses what only the installer knows", () => {
  for (const [raw, clean] of [
    ["TasmotaPlug7_Washing_Machine", "Washing machine"],
    ["TasmotaPlug7-FrontLeftPlug", "Front left plug"],
    ["B_Study High resolution channel", "Study"],
    ["C_ Doorbell Medium resolution channel", "Doorbell"],
    ["Driveway Fluent", "Driveway"],
    ["Yard sub stream", "Yard"],
    ["12-Robbie  12-Robbie", "Robbie"],
    ["Shelly-Cellar-Pump", "Cellar pump"],
    ["Bedroom TV (Chromecast)", "Bedroom TV"],
    ["Hall TV (QE55LS03TBKXXU)", "Hall TV"],
    ["Android TV 192.168.0.9", "Android TV"],
    ["Hedge_300_RGBW", "Hedge"],
    ["TasmotaPlug2 - DO NOT TURN OFF", ""],
    ["Shelly-EM3-1", ""],
  ] as const)
    assert.equal(cleanText(raw), clean, raw);
});

test("a name that is good stays as it is", () => {
  for (const name of ["Anna's lamp", "Philips TV", "HomePod", "PlayStation 5", "E-bike charger", "TV", "Küchenlicht", "Lampe Esszimmer", "Star light - red", "WC", "3D printer", "Подсветка", "灯"]) assert.equal(cleanText(name), name);
});

test("in a list about one room its name is left out, in any of its spellings", () => {
  const hass = house(
    {
      "light.a": { name: "Living Room Lamp Large", area: "living" },
      "light.b": { name: "Livingroom Globe", area: "living" },
      "light.c": { name: "Living Room", area: "living", model: "Room" },
      "light.d": { name: "Living Room 2", area: "living" },
      "camera.e": { name: "B_Living_Room High resolution channel", area: "living" },
      "binary_sensor.f": { name: "Front Door Contact", cls: "door", area: "front" },
      "media_player.g": { name: "Living Room", cls: "speaker", area: "living" },
      "climate.h": { name: "Shelly-TRV-Living Room", area: "living" },
    },
    { living: "Living Room", front: "Front Door" },
  );
  const name = (id: string) => cleanName(hass, id, { room: "Lounge" });
  assert.equal(name("light.a"), "Lamp large");
  assert.equal(name("light.b"), "Globe");
  assert.equal(name("light.c"), "All lights");
  assert.equal(name("light.d"), "Light 2");
  assert.equal(name("camera.e"), "Camera");
  assert.equal(name("binary_sensor.f"), "Front door");
  assert.equal(name("media_player.g"), "Speaker");
  assert.equal(name("climate.h"), "Heating");
  // elsewhere the room is part of the name
  assert.equal(cleanName(hass, "light.a"), "Living Room lamp large");
});

test("a sensor is called by what it is for, a meter by what it measures", () => {
  const hass = house({
    "binary_sensor.a": { name: "shellyfloodg4 Flood", cls: "moisture", model: "Shelly Flood Gen4" },
    "binary_sensor.b": { name: "Shelly-Flood-Cellar Flood", cls: "moisture" },
    "sensor.c": { name: "TasmotaPlug7_Tumble_Dryer ENERGY Power", cls: "power" },
    "sensor.d": { name: "HeatPump Power", cls: "power" },
    "sensor.e": { name: "Power", cls: "power" },
  });
  assert.equal(cleanName(hass, "binary_sensor.a"), "Water sensor");
  assert.equal(cleanName(hass, "binary_sensor.b"), "Cellar water sensor");
  assert.equal(cleanName(hass, "sensor.c"), "Tumble dryer");
  assert.equal(cleanName(hass, "sensor.d"), "Heat pump");
  assert.equal(cleanName(hass, "sensor.e"), "Power");
});

test("a numbered plug takes the name in its model field; the owner's name wins over all", () => {
  const hass = house({ "switch.a": { name: "TasmotaPlug3", model: "Plug3-FishTank" }, "switch.b": { name: "TasmotaPlug4", model: "Plug4" } });
  assert.equal(cleanName(hass, "switch.a"), "Fish Tank");
  assert.equal(cleanName(hass, "switch.b"), "Plug");
  assert.equal(cleanName(hass, "switch.b", { own: "K_Aquarium" }), "K_Aquarium");
  assert.equal(cleanName(hass, "switch.gone"), "Gone");
});

test("two devices of one name are told apart", () => {
  const hass = house({
    "light.a": { name: "Study desk" },
    "media_player.b": { name: "Study Desk", cls: "speaker" },
    "media_player.c": { name: "Hall speaker" },
    "media_player.d": { name: "Hall speaker" },
  });
  const names = cleanNames(hass, ["light.a", "media_player.b", "media_player.c", "media_player.d"]);
  assert.deepEqual([...names.values()], ["Study desk · light", "Study desk · speaker", "Hall speaker", "Hall speaker 2"]);
});

test("a room inside an English sentence gets its article, a person's room keeps the name", () => {
  const hass = { language: "en", states: {} } as unknown as Parameters<typeof inSentence>[0];
  assert.equal(inSentence(hass, "Lounge"), "the lounge");
  assert.equal(inSentence(hass, "Living Room"), "the living room");
  assert.equal(inSentence(hass, "Ann's Study"), "Ann's study");
  assert.equal(inSentence(hass, "Bedroom 2"), "bedroom 2");
  assert.equal(inSentence(hass, "WC"), "the WC");
});

test("the plan's own names win: the placement's, then that of the item it is linked to, then the clean one", () => {
  const hass = house({ "light.a": { name: "B_Hue_1" }, "switch.b": { name: "TasmotaPlug3" }, "light.c": { name: "Hall lamp" } });
  const plan = { floors: [{ placements: [{ entity_id: "light.a", name: "Reading light" }, { entity_id: "switch.b", name: null }], furniture: [{ entity: "light.a", name: "Sofa" }, { entity: "switch.b", name: " Fish tank " }] }] } as unknown as NonNullable<Parameters<typeof planName>[0]>;
  assert.deepEqual(["light.a", "switch.b", "light.c"].map((id) => cleanName(hass, id, { plan })), ["Reading light", "Fish tank", "Hall lamp"]);
  assert.deepEqual([...cleanNames(hass, ["light.a", "light.c"], { plan }).values()], ["Reading light", "Hall lamp"]);
  assert.equal(planName(plan, "light.c"), null);
  assert.equal(cleanName(hass, "light.a", { plan, own: "My card" }), "My card");
});
