import assert from "node:assert/strict";
import { test } from "node:test";
import { alertLine, alertTone, sortAlerts } from "./alert-line.ts";

const a = (kind: string, text: string, entity = `binary_sensor.${kind}`) => ({ kind, text, entity });

test("the worst warning comes first and the others are counted", () => {
  const line = alertLine([a("contact_unavailable", "A door or window does not answer"), a("water", "Water leak in the lounge"), a("smoke", "Smoke in the kitchen")])!;
  assert.equal(line.text, "Smoke in the kitchen");
  assert.equal(line.more, 2);
  assert.equal(line.tone, "danger");
  assert.equal(line.target.entity, "binary_sensor.smoke");
  assert.deepEqual(line.all.map((x) => x.kind), ["smoke", "water", "contact_unavailable"]);
});

test("two sensors in one puddle are one leak", () => {
  const all = sortAlerts([a("water", "Water leak in the lounge", "binary_sensor.a"), a("water", "Water leak in the lounge", "binary_sensor.b")]);
  assert.equal(all.length, 1);
  assert.equal(all[0]!.entity, "binary_sensor.a");
});

test("a module's own warning is amber and last; nothing wrong gives no line", () => {
  assert.equal(alertTone("pool_ph"), "warn");
  assert.equal(alertTone("fridge_door"), "warn");
  assert.equal(alertTone("alarm_pending"), "danger");
  assert.deepEqual(sortAlerts([a("pool_ph", "Pool"), a("fridge_door", "Fridge")]).map((x) => x.kind), ["fridge_door", "pool_ph"]);
  assert.equal(alertLine([]), null);
  assert.equal(alertLine(null), null);
});
