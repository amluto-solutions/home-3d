// Small controls reach 44 px on a touch screen, a tablet as much as a phone (#181).
import assert from "node:assert/strict";
import { test } from "node:test";

const g = globalThis as Record<string, unknown>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
g.window ??= {};
Object.assign(g.window as object, { addEventListener: () => undefined, removeEventListener: () => undefined });
g.location = { search: "", hash: "", pathname: "/home_3d" };
g.history = { state: null, replaceState: () => undefined };

type Styled = { styles: unknown };
const text = (s: unknown): string => (Array.isArray(s) ? s.map(text).join("\n") : ((s as { cssText?: string })?.cssText ?? ""));

/** Everything inside the `@media (pointer: coarse)` blocks, with where each one starts. */
function coarse(css: string): { body: string; at: number }[] {
  const out: { body: string; at: number }[] = [];
  for (const m of css.matchAll(/@media \(pointer: coarse\)[^{]*\{/g)) {
    let depth = 1;
    let i = m.index! + m[0].length;
    const start = i;
    while (depth && i < css.length) depth += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0, i++;
    out.push({ body: css.slice(start, i - 1), at: m.index! });
  }
  return out;
}

/** The size a selector is given inside the coarse blocks: the last rule naming it wins. */
function coarseSize(css: string, selector: string): { prop: string; px: number } | null {
  let found: { prop: string; px: number } | null = null;
  for (const { body } of coarse(css)) {
    for (const rule of body.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if (!rule[1].split(",").some((s) => s.trim() === selector)) continue;
      // a size given by the touch token (#246) is its fallback in px
      for (const d of rule[2].matchAll(/(min-width|min-height|width|height):\s*(?:var\(--fp3d-touch,\s*)?(\d+)px/g)) found = { prop: d[1], px: Number(d[2]) };
    }
  }
  return found;
}

const { Floorplan3dPanel } = await import("./panel.ts");
const { Fp3dView3d } = await import("./components/view3d.ts");
const { Fp3dViewPanel } = await import("./components/view-panel.ts");
const { Fp3dFind } = await import("./components/find.ts");
const { Fp3dTimeBar } = await import("./components/time-bar.ts");
const { formStyles } = await import("./components/editor/styles/forms.ts");
const { controls } = await import("./styles.ts");

const want = (name: string, css: string, selectors: string[]) =>
  test(`${name}: small controls reach 44 px on a touch screen (#181)`, () => {
    for (const sel of selectors) {
      const size = coarseSize(css, sel);
      assert.ok(size && size.px >= 44, `${sel} is ${size ? `${size.px}px` : "not in a coarse-pointer rule"}`);
    }
  });

want("shared controls", text(controls), [".fp3d-seg button", ".fp3d-chip", ".fp3d-btn", ".fp3d-field select", ".fp3d-swatch"]);
want("panel", text((Floorplan3dPanel as unknown as Styled).styles), [".fp3d-note-badge"]);
test("the way back to the 3D view is 44 px high on every screen (#755)", () => {
  assert.match(text((Floorplan3dPanel as unknown as Styled).styles), /\.fp3d-to-view \{[^}]*min-height: 44px/);
});
test("a row, a switch and a choice of \"What shows\" are 44 px high or more on every screen (#824)", () => {
  const css = text((Fp3dViewPanel as unknown as Styled).styles);
  assert.match(css, /button \{[^}]*min-height: 44px/);
  assert.match(css, /\.row\.pick select[^{]*\{[^}]*min-height: 44px/);
});
want("viewer", text((Fp3dView3d as unknown as Styled).styles), [".fp3d-eye", ".fp3d-sheet-x", ".fp3d-walk-btn", ".fp3d-sheet-chip", ".fp3d-holo-media-controls button", ".fp3d-thumbs-fold"]);
want("search field", text((Fp3dFind as unknown as Styled).styles), [".close", "input"]);
want("time bar", text((Fp3dTimeBar as unknown as Styled).styles), [".btn", ".x", ".chip", ".track"]);
want("editor", text(formStyles), [".fp3d-fix", ".fp3d-more-btn", ".fp3d-strip-btn", ".fp3d-3d-fold", ".fp3d-point .fp3d-btn", ".fp3d-wv-zoom .fp3d-btn", ".fp3d-presets .fp3d-chip"]);

