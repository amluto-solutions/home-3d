// Overlay cards work from the keyboard (#180).
import assert from "node:assert/strict";
import { test } from "node:test";
import { activateKey } from "./activate-key.ts";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined };

const { Fp3dView3d } = (await import("./components/view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any> } };

function flat(v: unknown): string {
  if (v === null || v === undefined || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(flat).join("");
  if (typeof v === "object" && "strings" in (v as object)) {
    const r = v as { strings: readonly string[]; values: unknown[] };
    return r.strings.map((s, i) => s + (i < r.values.length ? flat(r.values[i]) : "")).join("");
  }
  return String(v);
}

test("a card opens on Enter and Space, but a key on a control inside it is left alone (#180)", () => {
  let n = 0;
  const key = activateKey(() => n++);
  const card = {};
  const press = (k: string, target: object) => {
    let prevented = false;
    key({ key: k, target, currentTarget: card, preventDefault: () => (prevented = true) } as unknown as KeyboardEvent);
    return prevented;
  };
  assert.equal(press("Enter", card), true);
  assert.equal(press(" ", card), true);
  assert.equal(press("a", card), false);
  assert.equal(press("Enter", {}), false);
  assert.equal(n, 2);
});

test("the device card's name is a button that says its value; the click is the stage's (#180, #760)", () => {
  const el = new Fp3dView3d();
  el.hass = { language: "en", locale: { language: "en", number_format: "language" }, states: {}, config: { unit_system: {} } };
  const out = flat(el.renderDeviceCard({ kind: "device", name: "Kettle", w: 2000 }, 0));
  assert.match(out, /role="group" aria-label=Kettle/);
  assert.match(out, /<button class="fp3d-holo-htext" aria-label=Kettle: 2 kW>/);
});
