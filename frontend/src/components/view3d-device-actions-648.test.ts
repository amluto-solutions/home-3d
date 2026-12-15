// device_actions on the 3D view (#648): a card's own tap and hold, in the past and on a card that only looks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { setAskHost, type AskRequest } from "../ask.ts";

for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
(globalThis as Record<string, unknown>).location = { host: "ha.example", search: "", hash: "", pathname: "/home_3d" };
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any> } };

function setup(over: Record<string, unknown> = {}, answer = true) {
  const calls: string[] = [];
  const asked: AskRequest[] = [];
  setAskHost({ ask: async (req) => (asked.push(req), { ok: answer, value: "" }) });
  const hass = {
    language: "en",
    config: { unit_system: {} },
    states: { "light.hall": { entity_id: "light.hall", state: "on", attributes: { friendly_name: "Hall" }, last_changed: "2026-12-15T10:00:00Z" } },
    entities: {},
    callService: async (domain: string, service: string, data: Record<string, unknown>) => void calls.push(`${domain}.${service} ${JSON.stringify(data)}`),
  };
  const el = new Fp3dView3d();
  el.hass = hass;
  el.deviceActions = { "light.hall": { tap: { action: "perform_action", target: "script.hello" }, hold: { action: "toggle" } } };
  el.defaultTap = (id: string) => void calls.push(`default tap ${id}`);
  Object.assign(el, over);
  return { el, calls, asked };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

test("a tap runs the card's own action, a hold the card's toggle (#648)", async () => {
  const { el, calls } = setup();
  el.onDeviceTap("light.hall");
  await settle();
  assert.deepEqual(calls, ['script.hello {}']);
  el.onDeviceHold("light.hall", 0, 0);
  await settle();
  assert.deepEqual(calls.slice(1), ['homeassistant.toggle {"entity_id":"light.hall"}']);
});

test("without the option nothing changes: the default tap runs (#648)", async () => {
  const { el, calls } = setup({ deviceActions: null });
  el.onDeviceTap("light.hall");
  await settle();
  assert.deepEqual(calls, ["default tap light.hall"]);
});

test("a typo in the YAML never swallows a tap (#648)", async () => {
  const { el, calls } = setup({ deviceActions: { "light.hall": { tap: { action: "toggel" } } } });
  el.onDeviceTap("light.hall");
  await settle();
  assert.deepEqual(calls, ["default tap light.hall"]);
});

test("in the past (time travel) nothing of the card's actions runs (#648)", async () => {
  const { el, calls } = setup({ replay: { t: Date.now() } });
  el.onDeviceTap("light.hall");
  await settle();
  assert.deepEqual(calls, ["default tap light.hall"]);
});

test("on a card that only looks a card action that switches runs no service and falls back to the default (#648)", async () => {
  const { el, calls, asked } = setup({ viewOnly: true });
  el.onDeviceTap("light.hall");
  await settle();
  assert.deepEqual(calls, ["default tap light.hall"]);
  assert.equal(asked.length, 0);
  // a link still works there
  el.deviceActions = { "light.hall": { tap: { action: "none" } } };
  el.onDeviceTap("light.hall");
  await settle();
  assert.deepEqual(calls, ["default tap light.hall"]);
});

test("a device that asks first asks before the card's own service runs; a no runs nothing (#648)", async () => {
  const yes = setup({ confirmSet: new Set(["light.hall"]) });
  yes.el.onDeviceTap("light.hall");
  await settle();
  assert.equal(yes.asked.length, 1);
  assert.match(yes.asked[0].text, /Hall/);
  assert.deepEqual(yes.calls, ["script.hello {}"]);
  const no = setup({ confirmSet: new Set(["light.hall"]) }, false);
  no.el.onDeviceTap("light.hall");
  await settle();
  assert.equal(no.asked.length, 1);
  assert.deepEqual(no.calls, []);
});
