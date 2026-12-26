import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR"]) (globalThis as Record<string, unknown>)[`__FP3D_${k}_HASH__`] = "test";
(globalThis as Record<string, unknown>).__FP3D_VERSION__ = "test";
const { Fp3dView3d } = (await import("./view3d.ts")) as unknown as { Fp3dView3d: { new (): Record<string, any> } };
const { Fp3dCardsMenu } = (await import("./cards-menu.ts")) as unknown as { Fp3dCardsMenu: { new (): Record<string, any> } };

const MAIN = "card:main|main";
const TV = "media_player.tv";
const list = () => [
  { key: MAIN, name: "Solar", icon: "☀", on: true },
  { key: TV, name: "TV", icon: "▭", on: true },
  { key: "printer:p1", name: "Printer", icon: "🖨", on: true },
];
/** The view with three cards; `fired`: what it tells the panel. */
function view(holograms: boolean | null = null) {
  const el = new Fp3dView3d();
  const fired: [string, unknown][] = [];
  el.dispatchEvent = (e: CustomEvent) => (fired.push([e.type, e.detail]), true);
  el.holograms = holograms;
  el._cardList = list();
  return { el, fired };
}
const closed = () => (JSON.parse(store.get("home3d.tv_hidden") ?? "[]") as string[]).sort();
/** All text of a template, nested ones too. */
const text = (v: any): string => (Array.isArray(v) ? v.map(text).join("") : v?.strings ? v.strings.map((s: string, i: number) => s + text(v.values[i])).join("") : typeof v === "string" || typeof v === "number" ? String(v) : "");

beforeEach(() => store.clear());

test("every kind of card has a close button, the solar card too; time travel and the zoom view have none (#670)", () => {
  const { el } = view();
  for (const kind of ["main", "plant", "device", "car", "rack", "module", "media"]) {
    const card = { kind, rule: kind === "main" ? "main" : "f:x", name: "Card", w: 1, dayIds: [], battery: null, ...(kind === "media" ? { media: { id: "media_player.speaker" } } : {}) };
    assert.match(text(el.cardBtns(card)), /fp3d-holo-close/, kind);
    el.zoomDraw = true;
    assert.doesNotMatch(text(el.cardBtns(card)), /fp3d-holo-close/, kind);
    el.zoomDraw = false;
  }
});

test("a closed card is kept on this device; cards closed before 1.18 stay closed (#670)", () => {
  store.set("home3d.tv_hidden", JSON.stringify([TV, "printer:p1"]));
  const { el } = view();
  el.setCards([MAIN], false);
  assert.deepEqual(closed(), [MAIN, TV, "printer:p1"].sort());
  el.setCards([TV], true);
  assert.deepEqual(closed(), [MAIN, "printer:p1"].sort());
});

test("Hide all and Show all: on a dashboard card here, in the panel by its own setting (#671)", () => {
  const { el } = view();
  el.setCards([TV], false);
  el.setAllCards(false);
  assert.equal(el.holoVisible(), false);
  assert.equal(store.get("home3d.holos"), "0");
  el.setAllCards(true);
  assert.equal(el.holoVisible(), true);
  assert.deepEqual(closed(), [], "Show all brings the closed ones back too");

  const panel = view(true);
  panel.el.setAllCards(false);
  assert.deepEqual(panel.fired.at(-1), ["holos-set", false]);
});

test("a card switched on while all are off comes alone (#671)", () => {
  const { el } = view();
  el.setAllCards(false);
  el.onCardWhen({ key: "printer:p1", when: null });
  assert.equal(el.holoVisible(), true);
  assert.deepEqual(closed(), [MAIN, TV].sort());
});

test("a saved view's layer gives way to the Cards list (#671)", () => {
  const { el } = view();
  el._layers = { holograms: false, flows: null, heat: null };
  el.setAllCards(true);
  assert.equal(el.holoVisible(), true);
});

test("a card can show always, by itself or never, kept on this device (#842)", () => {
  const { el } = view();
  const always = () => JSON.parse(store.get("home3d.cards_always") ?? "[]") as string[];
  el.barDo("card", `always|${MAIN}`);
  assert.deepEqual([always(), closed()], [[MAIN], []]);
  el.barDo("card", `never|${MAIN}`);
  assert.deepEqual([always(), closed()], [[], [MAIN]], "a key may hold the sign between the parts");
  el.barDo("card", `auto|${MAIN}`);
  assert.deepEqual([always(), closed()], [[], []]);
  el.setAllCards(false);
  el.barDo("card", `always|${TV}`);
  assert.deepEqual([always(), closed(), el.holoVisible()], [[TV], [MAIN, "printer:p1"].sort(), true]);
  assert.ok(new Fp3dView3d().cardsAlways.has(TV), "read again with the page");
});

test("the list shows three choices per card and both buttons (#671, #842)", () => {
  const m = new Fp3dCardsMenu();
  m.cards = list().map((c, i) => ({ ...c, on: i > 0, when: ["never", null, "always"][i] }));
  const out = text(m.render());
  assert.equal(out.match(/role="radiogroup"/g)?.length, 3);
  assert.equal(out.match(/aria-checked=true/g)?.length, 3, "one of three in each row");
  assert.match(out, /Show all[\s\S]*Hide all[\s\S]*Solar[\s\S]*TV[\s\S]*Printer/);
});
