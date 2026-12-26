// Who counts as a person: a login of a wall tablet is nobody, a person whose tracker is silent is "not known".
import assert from "node:assert/strict";
import { test } from "node:test";
import { nowItems, type NowInput } from "./now.ts";
import { nowWords } from "./now-words.ts";
import { nobodyHome, realPersons } from "./persons.ts";
import type { HomeAssistant } from "./types.ts";

const ha = (s: Record<string, [string, unknown?]>) =>
  ({ language: "en", states: Object.fromEntries(Object.entries(s).map(([id, [state, trackers]]) => [id, { entity_id: id, state, attributes: trackers === undefined ? {} : { device_trackers: trackers } }])) }) as unknown as HomeAssistant;
const ids = (h: HomeAssistant) => realPersons(h).map((p) => p.entity_id);

test("a person that is only a login does not count", () => {
  assert.deepEqual(ids(ha({ "person.wall": ["unknown", []], "person.panel": ["unavailable"], "person.a": ["not_home", ["device_tracker.a"]], "light.a": ["on"] })), ["person.a"]);
});

test("a person with a tracker stays while the state is unknown, one set by hand too", () => {
  assert.deepEqual(ids(ha({ "person.a": ["unknown", ["device_tracker.a"]], "person.b": ["home", []] })), ["person.a", "person.b"]);
});

test("nobody is home only if it is known of everybody", () => {
  assert.equal(nobodyHome(realPersons(ha({ "person.a": ["not_home", ["device_tracker.a"]], "person.wall": ["unknown", []] }))), true);
  assert.equal(nobodyHome(realPersons(ha({ "person.a": ["not_home", ["device_tracker.a"]], "person.b": ["unknown", ["device_tracker.b"]] }))), false);
  assert.equal(nobodyHome([{ state: "home" }, { state: "not_home" }]), false);
  assert.equal(nobodyHome([]), false);
});

test("what is going on: a person nothing is known of is neither home nor out", () => {
  // a warning keeps the people on a line of their own (#855)
  const say = (people: NowInput["people"]) => nowItems({ alerts: [{ text: "Water" }], openings: [], unlocked: [], people, household: [], lights: [], energy: null, cars: [], away: false } as unknown as NowInput, nowWords(ha({}))).find((it) => it.kind === "people")!;
  const p = (name: string, home: boolean, known = true) => ({ name, home, known, room: null });
  assert.equal(say([p("Ana", false), p("Ben", false, false)]).title, "Out: Ana");
  assert.equal(say([p("Ana", false), p("Ben", false, false)]).detail, "Not known: Ben");
  assert.equal(say([p("Ana", false)]).title, "Nobody is home");
  assert.equal(say([p("Ana", true), p("Ben", false)]).detail, "Out: Ben");
});
