// The restore points in Settings > Backup (#845): the list with its size, going back to one (it asks, says what is missing
// and offers the way back), keeping and deleting one, and how many are kept: a lower number asks first.

import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { Snapshot } from "../api.ts";
import { setAskHost, type AskRequest } from "../ask.ts";
import { bytesText } from "../bytes-text.ts";
import { englishTable } from "../i18n.ts";
import type { HomeAssistant } from "../types.ts";
import { offerNow, undoNow } from "../undo-bar.ts";
import { mayChange, SETTINGS, settingById, type SettingsEnv } from "./registry.ts";
import { changeLimits, FIRST, Fp3dRestorePoints } from "./restore-points.ts";

const en = englishTable() as Record<string, string>;
const t = (k: string, v?: Record<string, string | number>): string => Object.entries(v ?? {}).reduce((s, [n, x]) => s.replace(`{${n}}`, String(x)), en[k] ?? k);
const point = (n: number, more: Partial<Snapshot> = {}): Snapshot => ({ id: `p${n}`, revision: n, saved_at: 1_700_000_000 + n * 86_400, floors: 1, rooms: 4, furniture: 9, size: 43_008, ...more });

function flat(v: unknown): string {
  if (v == null || typeof v === "boolean" || typeof v === "function" || typeof v === "symbol") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  const r = v as { strings?: readonly string[]; values?: unknown[] };
  return typeof v === "object" ? (r.strings ? r.strings.map((s, i) => s + (i < r.values!.length ? flat(r.values![i]) : "")).join("") : "") : String(v);
}

type Msg = Record<string, unknown> & { type: string };
/** A server with these restore points (the newest first) and limits. */
function server(points: Snapshot[], limits = { points: 20, days: 0 }) {
  const state = { points, limits, sent: [] as Msg[], removes: 0, homes: 1, fail: "" };
  const callWS = async (msg: Msg) => {
    if (msg.type !== "home_3d/history/list") state.sent.push(msg);
    if (state.fail && msg.type !== "home_3d/history/list") throw { message: state.fail };
    const at = state.points.findIndex((p) => p.id === msg.snapshot_id);
    if (msg.type === "home_3d/history/list") return { snapshots: [...state.points] };
    if (msg.type === "home_3d/history/restore") {
      const missing = state.points[at]!.missing_pictures ?? 0;
      state.points = [point(100 + state.sent.length), ...state.points];
      return { revision: 9, missing_pictures: missing };
    }
    if (msg.type === "home_3d/history/keep") state.points = state.points.map((p, i) => (i === at ? { ...p, pinned: msg.keep as boolean } : p));
    if (msg.type === "home_3d/history/delete") state.points = state.points.filter((_, i) => i !== at);
    if (msg.type === "home_3d/history/limits/set") {
      if (state.removes && !msg.confirm) return { ...state.limits, removes: state.removes, homes: state.homes, saved: false };
      state.limits = { ...state.limits, ...("points" in msg ? { points: msg.points as number } : {}), ...("days" in msg ? { days: msg.days as number } : {}) };
      return { ...state.limits, removes: state.removes, homes: state.homes, saved: true };
    }
    return null;
  };
  return { state, hass: { language: "en", callWS } as unknown as HomeAssistant };
}

const asked: AskRequest[] = [];
const answer = (ok: boolean) => setAskHost({ ask: async (req) => (asked.push(req), { ok, value: "" }) });
afterEach(() => {
  asked.length = 0;
  setAskHost(null);
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function list(points: Snapshot[], admin = true): Promise<any> {
  const { hass, state } = server(points);
  const el = new Fp3dRestorePoints() as unknown as Record<string, unknown>;
  Object.defineProperty(el, "updateComplete", { value: Promise.resolve(true) });
  Object.assign(el, { hass, home: "flat", limits: state.limits, admin, t });
  await (el as unknown as Fp3dRestorePoints).load();
  return { el, state, text: () => flat((el as unknown as { render(): unknown }).render()) };
}

test("a size reads in B, KB and MB (#240)", () => {
  assert.deepEqual([900, 1536, 42 * 1024, 1.3 * 1024 * 1024].map((n) => bytesText(n, "en")), ["900 B", "1.5 KB", "42 KB", "1.3 MB"]);
});

test("one line says how many there are and how much room they take; a long list starts short", async () => {
  const few = await list([point(2), point(1, { size: undefined })]);
  assert.match(few.text(), /2 restore points, 42 KB/);
  assert.match(few.text(), /4 rooms, 9 items · 42 KB/);
  assert.match(few.text(), /4 rooms, 9 items<\/small>/);
  assert.doesNotMatch(few.text(), /Show all/);
  assert.match((await list([point(1)])).text(), /1 restore point, 42 KB/);
  assert.match((await list([])).text(), /None yet/);
  const { el, text } = await list(Array.from({ length: 14 }, (_, i) => point(14 - i)));
  assert.equal(text().match(/<li/g)?.length, FIRST);
  assert.match(text(), /Show all 14/);
  el._all = true;
  assert.equal(text().match(/<li/g)?.length, 14);
});

test("the buttons of one show after a tap, for administrators; an older server keeps and deletes none", async () => {
  const { el, text } = await list([point(2), point(1)]);
  assert.doesNotMatch(text(), /class="acts"/);
  el._open = "p1";
  assert.equal(text().match(/class="acts"/g)?.length, 1);
  // a kept one says so in its row, and open with its pressed button
  el._points = [point(2, { pinned: true }), point(1)];
  assert.match(text(), /Kept/);
  el._open = "p2";
  assert.doesNotMatch(text(), /Kept/);
  for (const word of ["Restore", "Keep", "Delete"]) assert.match(text(), new RegExp(word));
  el.limits = { error: "unknown_command" };
  assert.match(text(), /Restore</);
  assert.doesNotMatch(text(), /Keep|Delete/);
  const viewer = await list([point(1)], false);
  viewer.el._open = "p1";
  assert.doesNotMatch(viewer.text(), /<button/);
});

test("going back asks first, and Undo brings the state before it back", async () => {
  const { el, state } = await list([point(2), point(1)]);
  answer(false);
  await el.restore(point(1));
  assert.equal(asked.length, 1);
  assert.deepEqual(state.sent, []);
  answer(true);
  await el.restore(point(1));
  assert.deepEqual(state.sent, [{ type: "home_3d/history/restore", home_id: "flat", snapshot_id: "p1" }]);
  assert.equal(offerNow()?.text, "Restored.");
  const before = state.points[0].id;
  assert.ok(undoNow());
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(state.sent[1], { type: "home_3d/history/restore", home_id: "flat", snapshot_id: before });
});

test("one that lacks pictures warns first and says so after (#154)", async () => {
  const p = point(1, { missing_pictures: 2 });
  const { el } = await list([p]);
  answer(true);
  await el.restore(p);
  assert.match(asked[0]!.text, /2 of its pictures are no longer kept/);
  assert.equal(offerNow()?.text, "Restored without 2 pictures that are no longer kept.");
});

test("one that cannot be restored is told, not swallowed", async () => {
  const { el, state } = await list([point(1)]);
  answer(true);
  state.fail = "disk full";
  await el.restore(point(1));
  assert.equal(asked.length, 2);
  assert.match(asked[1]!.text, /could not be restored: disk full/);
});

test("Keep marks one and takes the mark away without a question", async () => {
  const { el, state, text } = await list([point(2), point(1)]);
  answer(true);
  await el.keep(el._points[1]);
  assert.match(text(), /Kept/);
  await el.keep(el._points[1]);
  assert.doesNotMatch(text(), /Kept/);
  assert.deepEqual(state.sent.map((m: Msg) => m.keep), [true, false]);
  assert.equal(asked.length, 0);
});

test("deleting one asks, and promises no Undo", async () => {
  const { el, state } = await list([point(2), point(1)]);
  answer(false);
  await el.drop(point(2));
  assert.deepEqual(state.sent, []);
  assert.match(asked[0]!.text, /can't be undone/);
  assert.equal(asked[0]!.danger, true);
  answer(true);
  await el.drop(point(2));
  assert.deepEqual(state.points.map((p: Snapshot) => p.id), ["p1"]);
  assert.equal(offerNow()?.text, "Restore point deleted");
  assert.equal(offerNow()?.undo, undefined);
});

test("a lower number asks how many may go; no changes nothing", async () => {
  const { hass, state } = server([]);
  answer(true);
  assert.equal(await changeLimits(hass, { points: 50 }, t), true);
  assert.equal(asked.length, 0);
  state.removes = 12;
  answer(false);
  assert.equal(await changeLimits(hass, { points: 5 }, t), null);
  assert.equal(asked[0]!.text, "Delete 12 older restore points now? This can't be undone.");
  assert.equal(state.limits.points, 50);
  answer(true);
  state.homes = 2;
  assert.equal(await changeLimits(hass, { points: 5 }, t), false);
  assert.match(asked[1]!.text, /12 older restore points in 2 homes/);
  assert.equal(state.limits.points, 5);
  assert.equal(offerNow()?.text, "12 restore points deleted");
  assert.equal(offerNow()?.undo, undefined);
});

test("the two choices are the integration's, for administrators; another number is in the list too", () => {
  const env: SettingsEnv = { building: null, hass: undefined, prefs: { get: () => null, set: () => undefined }, t, remote: { point_limits: { points: 33, days: 45 } } };
  const [points, days] = [settingById("restore_points.points")!, settingById("restore_points.days")!];
  const words = (s: typeof points) => (s.control.kind === "select" ? s.control.options(env).map((o) => (o.raw ? o.label : t(o.label))) : []);
  assert.deepEqual(words(points), ["5", "10", "20", "33", "50", "100"]);
  assert.deepEqual(words(days), ["Never", "After 7 days", "After 30 days", "After 45 days", "After 90 days", "After 1 year"]);
  assert.deepEqual([points.read(env), days.read(env)], ["33", "45"]);
  for (const s of [points, days]) {
    assert.ok(!mayChange(s, { editor: true, haAdmin: false }) && mayChange(s, { editor: true, haAdmin: true }));
    // a server from before them has no such rows
    assert.equal(s.visible!({ ...env, remote: { point_limits: { error: "unknown_command" } } }), false);
    assert.equal(s.visible!({ ...env, remote: {} }), true);
  }
  assert.ok(SETTINGS.findIndex((s) => s.id === "restore_points.points") < SETTINGS.findIndex((s) => s.id === "backup"));
});
