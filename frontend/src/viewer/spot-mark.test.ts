import assert from "node:assert/strict";
import { test } from "node:test";
import { SpotMark } from "./spot-mark.ts";

/** As much of an element as the mark uses. */
class El {
  kids: (El | string)[] = [];
  className = "";
  textContent = "";
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  classList = { toggle: () => undefined };
  readonly tag: string;
  constructor(tag: string) {
    this.tag = tag;
  }
  append(...k: (El | string)[]) {
    this.kids.push(...k);
  }
  replaceChildren(...k: (El | string)[]) {
    this.kids = k;
  }
  setAttribute() {}
  remove() {}
  querySelector(q: string): El | null {
    return (this.kids.find((k) => k instanceof El && k.tag === q.split("[")[0]) as El) ?? null;
  }
}

test("the ring on a thing with no name and no state has an empty label, which the style hides (#811)", () => {
  const g = globalThis as Record<string, unknown>;
  const had = g.document;
  g.document = { createElement: (tag: string) => new El(tag) };
  try {
    const layer = new El("div");
    const mark = new SpotMark(layer as unknown as HTMLElement, () => undefined);
    const at = { floorId: "f", x: 0, y: 1, z: 0 };
    const label = () => (layer.kids.find((k) => k instanceof El && k.className === "fp3d-spot") as El).querySelector("b")!.kids;
    mark.show({ ...at, name: " ", state: "" });
    assert.deepEqual(label(), []);
    assert.match((layer.kids[0] as El).textContent, /\.fp3d-spot b:empty\{display:none\}/);
    mark.show({ ...at, name: "Back door", state: "Open" });
    assert.equal(label()[0], "Back door");
    assert.equal((label()[1] as El).textContent, "Open");
    mark.show(null);
  } finally {
    g.document = had;
  }
});
