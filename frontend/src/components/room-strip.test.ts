// The line of an open room and "Choose what shows" (#801-#803).
import assert from "node:assert/strict";
import { test } from "node:test";

(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "0";
const { Fp3dRoomStrip, ROW_SCENES } = await import("./room-strip.ts");
const { Fp3dRoomChoose } = await import("./room-choose.ts");

interface Part {
  strings: readonly string[];
  values: unknown[];
}
const part = (v: unknown): v is Part => !!v && typeof v === "object" && "strings" in v && "values" in v;

/** The template as text; functions are left out. */
function text(v: unknown): string {
  if (v === null || v === undefined || v === false || typeof v === "symbol" || typeof v === "function") return "";
  if (Array.isArray(v)) return v.map(text).join("");
  if (part(v)) return v.strings.map((s, i) => s + (i < v.values.length ? text(v.values[i]) : "")).join("");
  return typeof v === "object" ? "" : String(v);
}

/** Every @click of the template with the text of the button before it. */
function clicks(v: unknown, out: { before: string; run: () => void }[] = []) {
  if (Array.isArray(v)) v.forEach((x) => clicks(x, out));
  else if (part(v)) {
    let before = "";
    v.values.forEach((x, i) => {
      before += v.strings[i];
      if (typeof x === "function" && /@click=$/.test(v.strings[i]!)) out.push({ before: before.slice(before.lastIndexOf("<")), run: x as () => void });
      else if (part(x) || Array.isArray(x)) clicks(x, out);
      else before += text(x);
    });
  }
  return out;
}

const scenes = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `scene.s${i}`, name: `Scene ${i}` }));

function strip(props: Record<string, unknown> = {}) {
  const el = new Fp3dRoomStrip() as unknown as Record<string, any>;
  const sent: [string, unknown][] = [];
  el.dispatchEvent = (e: CustomEvent) => (sent.push([e.type, e.detail]), true);
  Object.assign(el, { hass: { language: "en" }, room: "Den", menu: true, ...props });
  const press = (re: RegExp) => clicks(el.render()).find((c) => re.test(c.before))!.run();
  return { el, sent, press, out: () => text(el.render()) };
}

test("up to three scenes stand in the row, more go behind one button (#801)", () => {
  for (let n = 0; n <= 7; n++) {
    const { out } = strip({ scenes: scenes(n) });
    const inRow = n > 0 && n <= ROW_SCENES;
    assert.equal(/Scene 0/.test(out()), inRow, `${n} scenes`);
    assert.equal(/class="chip many"/.test(out()), n > ROW_SCENES, `${n} scenes`);
  }
  const tight = strip({ scenes: scenes(2), _tight: true });
  assert.match(tight.out(), /class="chip many"/, "two scenes that do not fit");
});

test("the button opens the scenes in a panel with an X; a scene runs from it (#801)", () => {
  const { el, sent, press, out } = strip({ scenes: scenes(6) });
  press(/chip many/);
  assert.deepEqual(sent.pop(), ["scenes-open", true]);
  el.open = true;
  assert.match(out(), /role="dialog"[\s\S]*data-pull[\s\S]*Scene 5/);
  press(/class="x"/);
  assert.deepEqual(sent.pop(), ["scenes-open", false]);
  press(/<button class="scene/);
  assert.deepEqual(sent.pop(), ["scene-run", { id: "scene.s0" }]);
});

test("the room's name opens its menu, the X closes the room; without a menu the name is no button (#803)", () => {
  const { sent, press, out } = strip({ note: "21 °C" });
  press(/class="name"/);
  press(/class="x"/);
  assert.deepEqual(sent.map((s) => s[0]), ["room-menu", "room-close"]);
  assert.match(out(), /Den[\s\S]*21 °C/);
  assert.match(strip({ menu: false }).out(), /<span class="name">/);
});

test("the chip counts the quiet devices, shows them and hides them again; the choice is offered beside them (#802)", () => {
  assert.doesNotMatch(strip().out(), /chip rest/, "nothing is hidden");
  const { el, sent, press, out } = strip({ rest: 14, choose: true, scenes: scenes(6) });
  assert.match(out(), />\+14</);
  assert.doesNotMatch(out(), /Choose what shows/);
  press(/chip rest/);
  assert.deepEqual(sent.pop(), ["room-all", true]);
  el.all = true;
  assert.match(out(), />−14</);
  assert.match(out(), /Choose what shows/);
  assert.match(out(), /chip many/);
  el._slim = true;
  assert.doesNotMatch(out(), /chip many/, "a small phone: the scenes' button makes room");
});

function choose(rows: { id: string; show: string | null }[]) {
  const el = new Fp3dRoomChoose() as unknown as Record<string, any>;
  const sent: [string, unknown][] = [];
  el.dispatchEvent = (e: CustomEvent) => (sent.push([e.type, e.detail]), true);
  Object.assign(el, { hass: { language: "en" }, room: "Den", rows: rows.map((r) => ({ name: r.id, text: "Off", icon: "", ...r })) });
  return { el, sent, out: () => text(el.render()) };
}

test("Choose what shows: one choice for each device, the same choice again changes nothing (#802)", () => {
  const { el, sent, out } = choose([{ id: "light.a", show: null }, { id: "light.b", show: "always" }, { id: "light.c", show: "no_power" }]);
  assert.equal(out().match(/role="radiogroup"/g)!.length, 3);
  assert.equal(out().match(/aria-checked=true/g)!.length, 3, "one of three is chosen in every row");
  const [a, b, c] = el.rows;
  el.pick(a, null);
  el.pick(b, "always");
  el.pick(c, null);
  assert.deepEqual(sent, [], "'without watts' counts as automatic and stays");
  el.pick(a, "never");
  el.pick(b, null);
  assert.deepEqual(sent, [["choose", { id: "light.a", show: "never" }], ["choose", { id: "light.b", show: null }]]);
});

test("Choose what shows: the arrow keys go round the three choices", () => {
  const { el, sent } = choose([{ id: "light.a", show: null }]);
  const focused: number[] = [];
  const key = (k: string) => el.key({ key: k, preventDefault: () => undefined, currentTarget: { querySelectorAll: () => [0, 1, 2].map((i) => ({ focus: () => focused.push(i) })) } }, el.rows[0]);
  key("ArrowRight");
  key("ArrowLeft");
  key("Tab");
  assert.deepEqual(sent.map((s) => (s[1] as { show: string }).show), ["always", "never"]);
  assert.deepEqual(focused, [1, 2]);
});
