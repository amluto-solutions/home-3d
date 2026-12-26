import assert from "node:assert/strict";
import { test } from "node:test";
import { repairLetters, repairText } from "./letters.ts";
import { emptyBuilding, newFloor } from "./model.ts";
import { exportFile, parseExport } from "./transfer.ts";

/** A text as a program shows it that reads UTF-8 as Windows-1252. */
const broken = (s: string) => new TextDecoder("windows-1252").decode(new TextEncoder().encode(s));

test("a text read with the wrong letters is repaired, also when it went wrong twice", () => {
  for (const s of ["Küche", "FJÄLLBO", "12 × 400 W", "Größe – “Flur”", "Ванная", "浴室", "Salón 🛋", "€ 5", "Łazienka"]) {
    assert.notEqual(broken(s), s);
    assert.equal(repairText(broken(s)), s);
    assert.equal(repairText(broken(broken(s))), s);
  }
});

test("a text that is right stays as it is, in every script", () => {
  for (const s of ["Kitchen", "Küche", "CAFÉ", "Ærø", "« CAFÉ »", "»WARTÄ«", "Ã", "21 °C", "Ñandú", "Ванная", "浴室", "Æ", "½ m²", "Schloß", ""]) assert.equal(repairText(s), s);
});

test("a plan's names are repaired in place, a pack's recipe is left alone", () => {
  const b = emptyBuilding();
  const f = newFloor("g", broken("Erdgeschoß"), 0);
  b.floors = [f];
  b.recipes = { "pack:a.b:c": { hash: "1", name: broken("Küche") } } as never;
  assert.equal(repairLetters(b), 1);
  assert.equal(b.floors[0].name, "Erdgeschoß");
  assert.equal((b.recipes!["pack:a.b:c"] as unknown as { name: string }).name, broken("Küche"));
  assert.equal(repairLetters(b), 0);
});

test("importing a plan file repairs its letters", () => {
  const b = emptyBuilding();
  b.floors = [newFloor("g", broken("Obergeschoß"), 0)];
  assert.equal(parseExport(JSON.stringify(exportFile(b, false))).floors[0].name, "Obergeschoß");
});
