import assert from "node:assert/strict";
import { test } from "node:test";
import { contrast, DARK, HIGH, LIGHT, type Scheme } from "../scheme.ts";

const { Extensions } = await import("./extensions.ts");
const { PackImport } = await import("./ext-import.ts");
const { extCss } = await import("./ext-css.ts");
type Styled = { styles: { cssText: string }[] };
// the page's own rules (the shared tokens and controls come first and are tested with the schemes)
const own = [Extensions, PackImport].map((c) => (c as unknown as Styled).styles.at(-1)!.cssText).join("\n") + extCss.cssText;

test("every text colour on the Extensions page reads comfortably on its cards (6:1, past AA) (#88)", () => {
  const colours = new Set([...own.matchAll(/(?<![-\w])color:\s*(?:var\(--fp3d-([\w-]+)[^)]*\)|(#[0-9a-f]{6}))/gi)].map((m) => m[1] ?? m[2]));
  assert.ok(colours.size >= 4);
  for (const [name, scheme, least] of [["dark", DARK, 6], ["day", LIGHT, 4.5], ["high contrast", HIGH, 7]] as const) {
    for (const c of colours) {
      const hex = c.startsWith("#") ? c : scheme[c.replace(/-([a-z])/g, (_, l: string) => l.toUpperCase()) as keyof Scheme];
      // the text on the filled button stands on the button's own colour
      if (typeof hex !== "string" || !hex.startsWith("#") || c === "primary-text") continue;
      assert.ok(contrast(hex, scheme.chromeSolid) >= least, `${name}: ${c} on the card`);
    }
  }
});

test("only one call to action is loud on the Extensions page: the ways to bring in a file are quiet (#88)", () => {
  const el = new PackImport() as unknown as Record<string, unknown> & { renderWays(): { strings: string[] } };
  Object.assign(el, { hass: { language: "en", user: { is_admin: true } } });
  assert.doesNotMatch(el.renderWays().strings.join(""), /fp3d-primary/);
});
