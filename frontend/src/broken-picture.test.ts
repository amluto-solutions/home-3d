// No broken-image sign anywhere (#809), and no floating card over the sheet of its own device.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { pictureGone, pictureHere } from "./broken-picture.ts";

test("a picture that fails goes and its box says so; the next one that loads is there again", () => {
  const box = { gone: false, toggleAttribute(name: string, on: boolean) { assert.equal(name, "data-no-picture"); this.gone = on; } };
  const img = { here: false, style: { visibility: "" }, parentElement: box, toggleAttribute(name: string, on: boolean) { assert.equal(name, "data-here"); this.here = on; } };
  const e = { currentTarget: img } as unknown as Event;
  pictureGone(e);
  assert.deepEqual([img.style.visibility, box.gone, img.here], ["hidden", true, false]);
  pictureHere(e);
  assert.deepEqual([img.style.visibility, box.gone, img.here], ["", false, true]);
});

test("every picture of Home Assistant on a card, a sheet or a list says what happens when it does not load", () => {
  for (const name of ["../whole-picture", "device-sheet", "printer-card", "tile-face", "media-card", "view3d"]) {
    const text = readFileSync(new URL(`./components/${name}.ts`, import.meta.url), "utf8");
    const pictures = text.match(/<img\b[^`]*`?/g) ?? [];
    assert.ok(pictures.length, name);
    // the floors' own drawings are made here
    for (const p of pictures) assert.ok(p.includes("@error=") || p.includes("t.url") || p.includes("pics.get(f.id)"), `${name}: ${p.slice(0, 90)}`);
  }
});
