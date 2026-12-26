import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { alertSources } from "./alerts.ts";
import { carWatched } from "./devices.ts";
import { binShine, householdEntities, untoldEvents, wasteCalendars } from "./household.ts";
import { carBody, isLinkedCar, isLinkedMailbox, itemKind, runsProgramme } from "./item-kind.ts";
import { itemProfile } from "./item-profile.ts";
import type { Building, Furniture } from "./model.ts";
import { typeOfItem } from "./object-types.ts";
import { packType, setPacks } from "./packs.ts";
import { parkedVehicle, parkedVehicles } from "./parking.ts";
import { isPrinter } from "./printer.ts";
import type { HomeAssistant } from "./types.ts";

const part = { shape: "box", x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, color: "dark" };
const item = (id: string, more: object = {}) => ({ id, name: { en: id }, size: [0.6, 0.7, 1], parts: [part], ...more });
const T = (id: string) => packType("t", id);
const own = () =>
  setPacks([
    {
      id: "t",
      name: "Test",
      items: [
        item("blue_bin", { family: "wheelie_bin", tags: ["bin"], parts: [{ ...part, h: 0.9, color: "#1f5fbf" }, { ...part, y: 0.9, h: 0.1, color: "#1f5fbf" }] }),
        item("black_bin", { family: "wheelie_bin", tags: ["bin"], parts: [{ ...part, color: "#23262b" }] }),
        item("pedal", { family: "pedal_bin", tags: ["pedal bin", "bin", "waste bin"] }),
        item("shredder", { tags: ["shredder", "bin"], electric: true }),
        item("washer", { family: "washing_machine", tags: ["washer"], electric: true }),
        item("fridge", { family: "fridge_freezer", electric: true }),
        item("car", { vehicle: true }),
        item("post", { tags: ["letterbox"] }),
        item("parcel", { tags: ["parcel box", "smart lock"], electric: true }),
        item("my_printer", { tags: ["3D printer"], electric: true }),
      ],
    } as never,
  ]);
const thing = (type: string, more: Partial<Furniture> = {}): Furniture => ({ id: type.split(":").pop()!, type, x: 0, z: 0, rotation: 0, w: 1, d: 1, h: 1, ...more }) as Furniture;
const plan = (...furniture: Furniture[]) => ({ floors: [{ id: "f", furniture, rooms: [], placements: [], openings: [], outdoor: [] }], settings: {} }) as unknown as Building;
const hass = (states: Record<string, string>, entities = {}) =>
  ({ entities, devices: {}, areas: {}, states: Object.fromEntries(Object.entries(states).map(([entity_id, state]) => [entity_id, { entity_id, state, attributes: {} }])) }) as unknown as HomeAssistant;

test("a built-in type and a pack item of the same kind are one kind", () => {
  own();
  for (const [type, kind] of [["waste_bin", "waste_bin"], [T("blue_bin"), "waste_bin"], [T("washer"), "washer"], ["washer", "washer"], ["fridge_smart", "fridge"], [T("fridge"), "fridge"], [T("car"), "car"], [T("post"), "mailbox"], ["sofa", "sofa"], ["pack:gone:thing", "pack:gone:thing"]] as const)
    assert.equal(itemKind(type), kind, type);
  assert.equal(itemKind(T("pedal")), T("pedal")); // nobody collects the bin in the bathroom
  assert.equal(itemKind(T("shredder")), T("shredder"));
  assert.ok(runsProgramme(T("washer")) && runsProgramme("dishwasher") && !runsProgramme(T("fridge")));
  assert.ok(isPrinter(T("my_printer")));
  // the pack is taken away: the thing is only its own type again
  setPacks([]);
  assert.equal(itemKind(T("blue_bin")), T("blue_bin"));
});

test("the packs of the repository: each family is the kind it looks like", () => {
  const found = new Map<string, Set<string>>();
  const root = new URL("../../packs/", import.meta.url);
  const walk = (dir: URL) => {
    for (const name of readdirSync(dir)) {
      const at = new URL(name, dir);
      if (statSync(at).isDirectory()) walk(new URL(`${name}/`, dir));
      else if (name.endsWith(".json") && name !== "pack.json" && name !== "strings.json") {
        const it = JSON.parse(readFileSync(at, "utf8"));
        if (!Array.isArray(it.parts)) continue;
        setPacks([{ id: "x", name: "x", items: [it] } as never]);
        const kind = itemKind(packType("x", it.id));
        if (!kind.startsWith("pack:")) (found.get(kind) ?? found.set(kind, new Set()).get(kind)!).add(it.family ?? it.id);
      }
    }
  };
  walk(root);
  const list = (kind: string) => [...(found.get(kind) ?? [])].sort();
  assert.deepEqual(list("waste_bin"), ["food_caddy", "recycling_box", "wheelie_bin"]);
  assert.deepEqual(list("washer"), ["tvattad_integrated_washer_dryer", "uddarp_washing_machine", "washer_dryer", "washing_machine"]);
  assert.deepEqual(list("dryer"), ["tumble_dryer"]);
  assert.deepEqual(list("dishwasher"), ["dishwasher", "rengora_integrated_dishwasher_60"]);
  assert.ok(["fridge_freezer", "american_fridge_freezer", "chest_freezer", "under_counter_fridge"].every((f) => list("fridge").includes(f)), String(list("fridge")));
  assert.ok(list("car").length > 3 && !list("car").includes("rc_car"));
  assert.ok(list("mailbox").includes("smart_parcel_box"));
  setPacks([]);
});

test("a pack bin reads its calendar, is watched, and has the form of a bin", () => {
  own();
  const bin = thing(T("blue_bin"), { bin_kind: "recycling", bin_source: "calendar.waste", bin_match: "blue", bin_out: "input_boolean.out" });
  assert.deepEqual(wasteCalendars([{ furniture: [bin, thing(T("black_bin")), thing(T("pedal"), { bin_source: "calendar.other" })] }]), ["calendar.waste"]);
  assert.deepEqual(householdEntities(bin), ["calendar.waste", "input_boolean.out"]);
  assert.equal(itemProfile(bin.type).main, "household");
  assert.ok(itemProfile(bin.type).folds.includes("glow"));
  assert.equal(itemProfile(T("pedal")).kind, "furniture");
  assert.equal(typeOfItem(bin), "outdoor");
  assert.equal(typeOfItem(thing(T("washer"), { entity: "sensor.status" })), "plugs");
  setPacks([]);
});

test("a bin shines in the colour of its lid, a black one white", () => {
  own();
  const [r, g, b] = binShine(thing(T("blue_bin"), { bin_kind: "garden" }));
  assert.ok(b === 1 && r < 0.3 && g < 0.6);
  assert.deepEqual(binShine(thing(T("black_bin"))), [0.92, 0.95, 1]);
  assert.ok(binShine(thing(T("black_bin"), { bin_lid: "#c0262d" }))[0] === 1); // the plan's own colour wins
  assert.ok(binShine(thing("waste_bin", { bin_color: "#1f4fa8" }))[2] === 1);
  setPacks([]);
});

test("an entry of the calendar that a bin tells has no second line", () => {
  own();
  const e = (summary: string, calendar = "calendar.waste") => ({ summary, calendar, allDay: true, start: null, end: null });
  const bin = thing(T("blue_bin"), { bin_kind: "recycling", bin_source: "calendar.waste", bin_match: "blue" });
  assert.deepEqual(untoldEvents([e("Blue bin"), e("Green bin"), e("Blue bin", "calendar.family")], [bin]).map((x) => `${x.calendar} ${x.summary}`), ["calendar.waste Green bin", "calendar.family Blue bin"]);
  setPacks([]);
});

test("a pack car stands where it is and tells what its links tell", () => {
  own();
  const h = hass({ "sensor.soc": "60" });
  const car = thing(T("car"), { car: { soc: "sensor.soc" } });
  assert.ok(isLinkedCar(car) && !isLinkedCar(thing(T("car"))) && isLinkedCar(thing(T("car"), { entity: "device_tracker.car" })));
  assert.ok(isLinkedCar(thing("parking", { car: {} })) && !isLinkedCar(thing("parking", { entity: "binary_sensor.spot" })));
  assert.equal(parkedVehicle(h, car), T("car"));
  assert.equal(parkedVehicles(h, plan(car)).size, 0); // it is drawn as the item it is, not a second time in a spot
  assert.deepEqual(carWatched(h, plan(car).floors), ["sensor.soc"]);
  assert.equal(carBody(car), "car");
  assert.equal(carBody(thing("parking")), "parking:vehicle");
  setPacks([]);
});

test("a parcel box linked to its lock stays a device, a letterbox tells of post", () => {
  own();
  assert.ok(isLinkedMailbox(thing(T("post"), { entity: "sensor.letters" })) && isLinkedMailbox(thing("mailbox")));
  assert.ok(!isLinkedMailbox(thing(T("parcel"), { entity: "lock.box" })) && isLinkedMailbox(thing(T("parcel"), { entity: "binary_sensor.post" })));
  assert.equal(itemProfile(T("parcel")).main, "device");
  setPacks([]);
});

test("a pack fridge's door warns like the built-in one's", () => {
  own();
  const h = hass({ "binary_sensor.door": "on" });
  assert.deepEqual(alertSources(h, plan(thing(T("fridge"), { door_left: "binary_sensor.door" })), null).fridges?.map((f) => f.ids), [["binary_sensor.door"]]);
  setPacks([]);
});
