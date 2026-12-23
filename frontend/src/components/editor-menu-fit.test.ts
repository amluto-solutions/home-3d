import assert from "node:assert/strict";
import { test } from "node:test";
import { makeEditor } from "./editor-harness.ts";

// #770: the editor's Floor and More menus open from their button's start edge, in both directions. The editor cuts off
// what reaches over its sides, so a menu that would stand out there is moved back in.

/** Fits a menu of `width` whose start is at `left` in an editor from 0 to `column`, and gives back its left edge. */
async function fitted(left: number, width: number, column: number): Promise<number> {
  const ed = await makeEditor([]);
  const style: Record<string, string> = {};
  const moved = () => Number(/translateX\((-?[\d.]+)px\)/.exec(style.transform)?.[1] ?? 0);
  const menu = {
    style,
    closest: (s: string) => s === ".fp3d-editor" && ({ getBoundingClientRect: () => ({ left: 0, right: column, width: column }) }),
    getBoundingClientRect: () => {
      const w = Math.min(width, parseFloat(style.maxWidth) + 14);
      return { left: left + moved(), right: left + moved() + w, width: w };
    },
  };
  Object.defineProperty(ed, "renderRoot", { value: { querySelector: () => menu }, configurable: true });
  ed.fitMenu();
  return menu.getBoundingClientRect().left;
}

test("a menu that fits stays where its button is", async () => {
  assert.equal(await fitted(120, 280, 900), 120);
});

test("a menu over the right side of the editor is moved back in", async () => {
  assert.equal(await fitted(700, 280, 900), 620);
});

test("a menu over the left side is moved back in, as on a right-to-left page", async () => {
  assert.equal(await fitted(-150, 280, 900), 0);
});

test("a menu wider than the editor is made narrower and starts at its left side", async () => {
  assert.equal(await fitted(200, 500, 360), 0);
});

test("without an open menu nothing happens", async () => {
  const ed = await makeEditor([]);
  Object.defineProperty(ed, "renderRoot", { value: { querySelector: () => null }, configurable: true });
  ed.fitMenu();
});
