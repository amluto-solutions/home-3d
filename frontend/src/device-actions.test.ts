// A card's own tap and hold per device (device_actions, #648): same actions as the plan's items, the card wins, a typo
// never swallows a tap, a card that only looks switches nothing, a device that asks first still asks.
import assert from "node:assert/strict";
import { test } from "node:test";
import { cardAction, switchesSomething, withDeviceActions, type DeviceActionEnv } from "./device-actions.ts";
import { runItemAction, gestureAction, type ActionEnv, type ActionOwner } from "./item-actions.ts";

const env = (over: Partial<DeviceActionEnv> = {}): DeviceActionEnv => ({ viewOnly: false, asks: new Set(), question: (id) => `Really switch ${id}?`, ...over });

const CARD = {
  "light.hall": {
    tap: { action: "more_info" },
    hold: { action: "perform_action", target: "script.goodnight", data: { a: 1 } },
    double_tap: { action: "none" },
  },
};

test("a card's action is read with the plan's action names and fields (#648)", () => {
  assert.deepEqual(cardAction(CARD, "light.hall", "tap"), { action: "more_info", target: null, data: null, confirm: false, confirm_text: null });
  assert.deepEqual(cardAction(CARD, "light.hall", "hold"), { action: "perform_action", target: "script.goodnight", data: { a: 1 }, confirm: false, confirm_text: null });
  assert.equal(cardAction(CARD, "light.hall", "double_tap")?.action, "none");
  assert.equal(cardAction({ "light.x": { tap: { action: "url", target: "/lovelace/0", confirm: true, confirm_text: "Go?" } } }, "light.x", "tap")?.confirm_text, "Go?");
});

test("no setting, no entity, no gesture: null, so the default stays (#648)", () => {
  assert.equal(cardAction(undefined, "light.hall", "tap"), null);
  assert.equal(cardAction(null, "light.hall", "tap"), null);
  assert.equal(cardAction("text", "light.hall", "tap"), null);
  assert.equal(cardAction(CARD, "light.other", "tap"), null);
  assert.equal(cardAction({ "light.hall": "oops" }, "light.hall", "tap"), null);
  assert.equal(cardAction({ "light.hall": { tap: 5 } }, "light.hall", "tap"), null);
});

test("a typo never swallows a tap: what could not run counts as not set (#648)", () => {
  for (const tap of [
    { action: "tap_it" },
    { action: "toggel" },
    { action: "navigate" },
    { action: "navigate", target: "  " },
    { action: "perform_action", target: "script" },
    { action: "perform_action", target: "Script.Goodnight" },
    { action: "perform_action" },
    { action: "url", target: "javascript:alert(1)" },
    { action: "url", target: "//evil.example" },
    { action: 7 },
    {},
  ])
    assert.equal(cardAction({ "light.hall": { tap } }, "light.hall", "tap"), null, JSON.stringify(tap));
  // the old names of an other card option do not exist here
  assert.equal(cardAction({ "light.hall": { tap: { action: "service", target: "light.turn_on" } } }, "light.hall", "tap"), null);
});

test("none and default are kept: none does nothing, default puts the plan's action aside (#648)", () => {
  assert.equal(cardAction({ "light.hall": { tap: { action: "none" } } }, "light.hall", "tap")?.action, "none");
  assert.equal(cardAction({ "light.hall": { tap: { action: "default" } } }, "light.hall", "tap")?.action, "default");
});

test("only toggle and perform_action switch something (#648)", () => {
  assert.ok(switchesSomething({ action: "toggle" }));
  assert.ok(switchesSomething({ action: "perform_action" }));
  for (const action of ["none", "default", "more_info", "camera", "navigate", "url"] as const) assert.equal(switchesSomething({ action }), false, action);
});

test("the card's setting wins over the plan's for its gesture, the plan's others stay (#648)", () => {
  const plan: ActionOwner = { entity: "light.hall", actions: { tap: { action: "toggle" }, double_tap: { action: "camera" } } };
  const merged = withDeviceActions(plan, CARD, "light.hall", env())!;
  assert.equal(gestureAction(merged, "tap")?.action, "more_info");
  assert.equal(gestureAction(merged, "hold")?.action, "perform_action");
  // the card says "none" for a double tap: it wins over the plan's camera
  assert.equal(gestureAction(merged, "double_tap")?.action, "none");
  assert.equal(merged.entity, "light.hall");
  // the plan's owner is not changed
  assert.equal(plan.actions.tap?.action, "toggle");
  const keep = withDeviceActions(plan, { "light.hall": { tap: { action: "more_info" } } }, "light.hall", env())!;
  assert.equal(gestureAction(keep, "double_tap")?.action, "camera");
});

test("a card's default gives the plan's action up for this card (#648)", () => {
  const plan: ActionOwner = { entity: "light.hall", actions: { tap: { action: "toggle" } } };
  const merged = withDeviceActions(plan, { "light.hall": { tap: { action: "default" } } }, "light.hall", env())!;
  assert.equal(gestureAction(merged, "tap"), null);
});

test("a device the card sets nothing for keeps the plan's owner untouched (#648)", () => {
  const plan: ActionOwner = { entity: "light.x", actions: { tap: { action: "toggle" } } };
  assert.equal(withDeviceActions(plan, CARD, "light.x", env()), plan);
  assert.equal(withDeviceActions(undefined, CARD, "light.x", env()), undefined);
  assert.equal(withDeviceActions(undefined, { "light.hall": { tap: { action: "oops" } } }, "light.hall", env()), undefined);
});

test("a device without plan actions becomes tappable by the card, its entity is its own (#648)", () => {
  const merged = withDeviceActions(undefined, CARD, "light.hall", env())!;
  assert.equal(merged.entity, "light.hall");
  assert.equal(withDeviceActions(undefined, { "item:1": { tap: { action: "none" } } }, "item:1", env())!.entity, null);
});

test("a card that only looks leaves out what switches, and keeps links and none (#648)", () => {
  const card = { "light.hall": { tap: { action: "toggle" }, hold: { action: "perform_action", target: "script.goodnight" }, double_tap: { action: "more_info" } } };
  const merged = withDeviceActions(undefined, card, "light.hall", env({ viewOnly: true }));
  assert.equal(gestureAction(merged, "tap"), null);
  assert.equal(gestureAction(merged, "hold"), null);
  assert.equal(gestureAction(merged, "double_tap")?.action, "more_info");
  // a card that only looks and sets only a switch: nothing is left
  assert.equal(withDeviceActions(undefined, { "light.hall": { tap: { action: "toggle" } } }, "light.hall", env({ viewOnly: true })), undefined);
});

test("a device that asks first still asks, whatever the card's action says (#648)", () => {
  const card = { "light.hall": { tap: { action: "toggle" }, hold: { action: "perform_action", target: "script.x" }, double_tap: { action: "more_info" } } };
  const merged = withDeviceActions(undefined, card, "light.hall", env({ asks: new Set(["light.hall"]) }))!;
  assert.equal(gestureAction(merged, "tap")?.confirm, true);
  assert.equal(gestureAction(merged, "tap")?.confirm_text, "Really switch light.hall?");
  assert.equal(gestureAction(merged, "hold")?.confirm, true);
  // opening the details switches nothing
  assert.equal(gestureAction(merged, "double_tap")?.confirm, false);
  // a toggle of another entity that asks first asks too
  const other = withDeviceActions(undefined, { "light.hall": { tap: { action: "toggle", target: "cover.roof" } } }, "light.hall", env({ asks: new Set(["cover.roof"]) }))!;
  assert.equal(gestureAction(other, "tap")?.confirm_text, "Really switch cover.roof?");
  // the card's own question stays
  const own = withDeviceActions(undefined, { "light.hall": { tap: { action: "toggle", confirm_text: "Sure?" } } }, "light.hall", env({ asks: new Set(["light.hall"]) }))!;
  assert.equal(gestureAction(own, "tap")?.confirm_text, "Sure?");
});

/** The runner of the plan's items, with what it did. */
function runner(answer: boolean) {
  const did: string[] = [];
  const e: ActionEnv = {
    callService: async (d, s, data) => void did.push(`${d}.${s} ${JSON.stringify(data)}`),
    moreInfo: (id) => void did.push(`more_info ${id}`),
    camera: (id) => void did.push(`camera ${id}`),
    navigate: (p) => void did.push(`navigate ${p}`),
    openUrl: (u) => void did.push(`url ${u}`),
    confirm: async (text) => (did.push(`ask ${text}`), answer),
    ownHost: "ha.example",
    externalText: (h) => h,
  };
  return { did, e };
}

test("the plan's runner runs a card's action; one that asks first does nothing on a no (#648)", async () => {
  const merged = withDeviceActions(undefined, CARD, "light.hall", env({ asks: new Set(["light.hall"]) }))!;
  const yes = runner(true);
  assert.equal(await runItemAction(gestureAction(merged, "tap")!, merged.entity, yes.e), true);
  assert.deepEqual(yes.did, ["more_info light.hall"]);
  const no = runner(false);
  assert.equal(await runItemAction(gestureAction(merged, "hold")!, merged.entity, no.e), false);
  assert.deepEqual(no.did, ["ask Really switch light.hall?"]);
  const ok = runner(true);
  await runItemAction(gestureAction(merged, "hold")!, merged.entity, ok.e);
  assert.deepEqual(ok.did, ["ask Really switch light.hall?", 'script.goodnight {"a":1}']);
});
