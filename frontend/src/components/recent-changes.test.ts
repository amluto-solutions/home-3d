// "Recent changes" in More (#835): each row says what, from what to what, when and whose, and its button says what it undoes.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
const { dayName, Fp3dRecentChanges } = (await import("./recent-changes.ts")) as unknown as { dayName: (at: number, now: number, lang?: string) => string; Fp3dRecentChanges: new () => Record<string, any> };
const { gate } = await import("../change-note.ts");

function flat(v: unknown): string {
  if (v == null || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object") {
    const t = v as { strings?: readonly string[]; values?: unknown[] };
    return t.strings && t.values ? t.strings.map((s, i) => s + (i < t.values!.length ? flat(t.values![i]) : "")).join("") : "";
  }
  return String(v);
}
const words = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
function page(canEdit: boolean): string {
  const el = new Fp3dRecentChanges();
  el.hass = { language: "en" };
  el.canEdit = canEdit;
  el.phone = true;
  return flat(el.render());
}

beforeEach(() => {
  gate.hosts.clear();
  gate.hosts.add({ homeId: "h1", building: { floors: [] }, canEdit: true, changeHass: null, element: null, putBack() {} } as never);
  const at = Date.now();
  store.set(
    "home3d.changes",
    JSON.stringify([
      { id: "a", at, home: null, what: "weather", name: "Weather outside", old: "on", now: "off", parts: [{ key: "home3d.weather", old: null, now: "0" }] },
      { id: "b", at: at - 1, home: "h1", what: "eggs", name: "Holidays", old: "on", now: "off", parts: [{ path: ["settings", "easter_eggs"], now: false }] },
    ]),
  );
});

test("a row says what, from what to what, and whose; its button is named after the change", () => {
  const html = page(true);
  const text = words(html);
  assert.match(text, /Today Weather outside on → off .* This phone Undo Holidays on → off .* Whole home Undo Changes of the plan/);
  assert.match(html, /aria-label=Undo: Weather outside: off/);
});

test("who may not change the home sees neither its changes nor the way to the plan's", () => {
  const text = words(page(false));
  assert.match(text, /Weather outside/);
  assert.doesNotMatch(text, /Holidays|Changes of the plan/);
});

test("without changes it says so", () => {
  store.clear();
  assert.match(words(page(false)), /^Nothing to undo/);
});

test("today and yesterday by the calendar, then the date", () => {
  const now = new Date(2026, 11, 24, 0, 30).getTime();
  assert.equal(dayName(now - 60_000, now, "en"), "Today");
  assert.equal(dayName(now - 3_600_000, now, "en"), "Yesterday");
  assert.equal(dayName(now - 3 * 86_400_000, now, "en"), "Monday, December 21");
});
