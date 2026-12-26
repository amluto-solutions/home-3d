// The Extensions page (#818): what stands on it for an editor and for others, rows that open in place, and where a search
// hit lands. The texts and counts of the rows are tested in ext-rows.test.ts.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { clearModules, registerModule, type NeonModule } from "../modules.ts";
import { emptyBuilding } from "../model.ts";
import { englishTable } from "../i18n.ts";

const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
});
const { Extensions } = await import("./extensions.ts");
const { loadPets, loadSeasons } = await import("./editor/lazy.ts");
await Promise.all([loadPets(), loadSeasons()]);
const en = englishTable() as Record<string, string>;

type Template = { strings: readonly string[]; values: unknown[] };
const isTemplate = (v: unknown): v is Template => !!v && typeof v === "object" && "strings" in v;
/** The markup with its values, as text. */
function flat(v: unknown): string {
  if (Array.isArray(v)) return v.map(flat).join("");
  if (isTemplate(v)) return v.strings.map((s, i) => s + (i < v.values.length ? flat(v.values[i]) : "")).join("");
  return v == null || typeof v === "symbol" || typeof v === "function" || typeof v === "object" ? "" : String(v);
}
const words = (v: unknown) => flat(v).replace(/<[^>]*>/g, " ").replace(/[\u2068\u2069]/g, "").replace(/\s+/g, " ");
/** The press of the first element whose markup has this text. */
function press(v: unknown, label: string): () => void {
  const find = (x: unknown): (() => void) | null => {
    if (Array.isArray(x)) {
      for (const y of x) {
        const hit = find(y);
        if (hit) return hit;
      }
      return null;
    }
    if (!isTemplate(x)) return null;
    const inner = x.values.map(find).find(Boolean);
    if (inner) return inner;
    // an element's text follows its handler, up to the end of the button
    const said = (i: number) => words(x.strings.slice(i + 1).map((s, j) => s + (i + 1 + j < x.values.length ? flat(x.values[i + 1 + j]) : "")).join("").split("</button>")[0]);
    const at = x.strings.findIndex((s, i) => i < x.values.length && s.endsWith("@click=") && said(i).includes(label));
    return at >= 0 ? (x.values[at] as () => void) : null;
  };
  const hit = find(v);
  assert.ok(hit, `${label} can be pressed`);
  return hit;
}

const item = (id: string) => ({ id, name: { en: id }, size: [1, 1, 1] });
const PACKS = [
  { id: "sample.sofas", name: "Sofas", publisher: "Sample", licence: "MIT", release: 3, items: [item("a"), item("b")], source: { origin: { type: "github", url: "https://github.com/sample/packs", owner: "sample", repo: "packs", ref: "main", commit: "0123456789" } } },
  { id: "sample.sv", kind: "language", language: "sv", name: "Svenska", publisher: "Sample", licence: "MIT", release: 1, texts: 9, items: [] },
  { id: "sample.living", name: "Living room", publisher: "Sample", bundled: true, items: [item("c")] },
];
const status = (over: object = {}) => ({
  settings: { auto_update: false, frequency: "weekly", time: "03:00", weekday: 0 },
  last_check: Date.now() / 1000,
  packs: [{ id: "sample.sofas", release: 3, bundled: false, pinned: false, checked: true, previous_release: 2, latest_release: 3 }],
  items: [],
  ...over,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function page(over: object = {}): any {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const el = new Extensions() as any;
  const building = emptyBuilding();
  building.settings.pets = { on: true, list: [{ id: "p", kind: "cat", name: "Sample", fur: "black" }] };
  Object.assign(el, { hass: { language: "en", user: { is_admin: true }, states: {} }, canEdit: true, packs: PACKS, building, _updates: status(), ...over });
  el.sent = [];
  el.dispatchEvent = (e: CustomEvent) => (el.sent.push([e.type, e.detail]), true);
  return el;
}

beforeEach(() => store.clear());

test("from the top: more packs, your packs, what comes with Home 3D, make your own, from elsewhere, updates, extras", () => {
  const out = words(page().render());
  const order = ["ext_more", "ext_yours", "pb_bundled", "ext_make", "ext_from", "ext_up_to_date", "fun_name_pets", "fun_name_seasons", "hint_help", "help_issue"].map((k) => out.indexOf(en[k]!));
  assert.ok(order.every((n) => n >= 0), String(order));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  // the details are not on the page until a row is opened
  for (const k of ["pack_pin", "pack_remove", "pack_import", "upd_check_now", "pets_show"]) assert.ok(!out.includes(en[k]!), k);
  assert.ok(!out.includes("MIT") && !out.includes("Living room"));
});

test("a pack's row opens to all that can be done with it, and closes again", () => {
  const el = page();
  press(el.render(), "Sofas")();
  const open = words(el.render());
  for (const k of ["pack_pin", "pack_remove", "pack_from"]) assert.ok(open.includes(en[k]!), k);
  assert.match(open, /Roll back to v2/);
  assert.match(open, /v3 · Licence: MIT/);
  assert.match(flat(el.render()), /<fp3d-pack-choice/);
  press(el.render(), "Sofas")();
  assert.ok(!words(el.render()).includes(en.pack_pin!));
  assert.equal(store.get("home3d.ext.open"), "[]", "a single pack is not remembered");
});

test("an update stands first with one button; the button opens it and looks at what changes", () => {
  const packs = [{ ...status().packs[0]!, available: { release: 4, commit: "abcdef0123" } }];
  const el = page({ _updates: status({ packs }) });
  const out = words(el.render());
  assert.ok(out.indexOf("1 update") >= 0 && out.indexOf("1 update") < out.indexOf(en.ext_more!));
  press(el.renderWaiting(), en.upd_update!)();
  assert.equal(el._review.url, "https://github.com/sample/packs");
  assert.match(flat(el.renderWaiting()), /<fp3d-pack-import/);
  // the same pack's own row does not show the review a second time
  assert.equal((flat(el.render()).match(/<fp3d-pack-import/g) ?? []).length, 1);
  // closing the row puts it away
  press(el.renderWaiting(), "1 update")();
  assert.equal(el._review, null);
});

test("a kept release asks for nothing", () => {
  const packs = [{ ...status().packs[0]!, pinned: true, available: { release: 4, commit: "abcdef0123" } }];
  assert.equal(flat(page({ _updates: status({ packs }) }).renderWaiting()), "");
});

test("more packs: the large button goes to the furniture, the small ones to styles and languages", () => {
  const el = page();
  for (const label of ["Get more packs", "More styles", "More languages"]) press(el.renderMore(), label)();
  assert.deepEqual(el.sent, ["furniture", "style", "language"].map((kind) => ["open-packs", { kind }]));
});

test("people who cannot edit see what is there: no buttons but the rows that open, nothing to change inside them", () => {
  const el = page({ canEdit: false });
  const out = words(el.render());
  for (const k of ["ext_more", "ext_make", "ext_from", "mp_check", "st_easter_eggs"]) assert.ok(!out.includes(en[k]!), k);
  assert.ok(out.includes("Sofas") && out.includes("1 cat"));
  el._open = new Set(["pack:sample.sofas", "ships", "pets", "holidays"]);
  const open = words(el.render());
  assert.match(open, /Licence: MIT/);
  for (const k of ["pack_pin", "pack_remove", "pets_show", "season_add"]) assert.ok(!open.includes(en[k]!), k);
  assert.doesNotMatch(flat(el.render()), /role="switch"/);
});

test("nothing added yet: one friendly line in place of an empty box", () => {
  const out = words(page({ packs: PACKS.filter((p) => p.bundled) }).render());
  assert.ok(out.includes(en.ext_yours_none!));
});

test("a long list shows six packs and a row with the number of all", () => {
  const packs = Array.from({ length: 9 }, (_, i) => ({ ...PACKS[0]!, id: `sample.p${i}`, name: `Pack no ${i}` }));
  const el = page({ packs });
  assert.equal((words(el.renderPacks()).match(/Pack no/g) ?? []).length, 6);
  press(el.renderPacks(), en.pb_all_packs!)();
  assert.equal((words(el.renderPacks()).match(/Pack no/g) ?? []).length, 9);
});

test("a search hit opens the row it is in, for this visit only (#302)", () => {
  registerModule({ id: "sample.module", settings: () => [] } as unknown as NeonModule);
  try {
    for (const [card, key] of [["season:christmas", "dates:christmas"], ["pets", "pets"], ["updates", "updates"], ["from", "from"], ["kits", "kits"], ["modules", "mod:sample.module"]] as const) {
      const el = page({ card });
      el.willUpdate(new Map([["card", null]]));
      assert.ok(el._open.has(key), card);
      assert.match(flat(el.render()), new RegExp(`data-ext="?${card}`), `${card} is on the page`);
      el.toggleOpen("ships");
      assert.equal(store.get("home3d.ext.open"), '["ships"]', "only what a hand opened is remembered");
      store.clear();
    }
  } finally {
    clearModules();
  }
});

test("the holidays' row says which one is on, or which one is next", async () => {
  const { seasonsState } = await import("./season-dates.ts");
  const t = (k: string, v?: Record<string, string | number>) => (en[k] ?? k).replace(/\{(\w+)\}/g, (_, n: string) => String(v?.[n]));
  const settings = emptyBuilding().settings;
  assert.equal(seasonsState(settings, new Date(2026, 11, 25, 12), t), "Christmas is on");
  assert.equal(seasonsState(settings, new Date(2026, 9, 5, 12), t), "Next: Halloween");
  assert.equal(seasonsState({ ...settings, easter_eggs: false }, new Date(2026, 11, 25, 12), t), en.nav_dev_off);
});
