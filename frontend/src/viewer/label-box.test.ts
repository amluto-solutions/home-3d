import assert from "node:assert/strict";
import { test } from "node:test";
import { dropLabel, labelAt, labelIn, moveLabel } from "./label-box.ts";

/** As much of an element as a label needs. */
class El {
  className = "";
  style: Record<string, string> = { transform: "" };
  parentElement: El | null = null;
  children: El[] = [];
  classList = { contains: (c: string) => this.className.split(" ").includes(c) };
  get firstElementChild(): El | null {
    return this.children[0] ?? null;
  }
  append(e: El): void {
    e.remove();
    e.parentElement = this;
    this.children.push(e);
  }
  remove(): void {
    if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
    this.parentElement = null;
  }
  replaceWith(e: El): void {
    const p = this.parentElement!;
    p.children[p.children.indexOf(this)] = e;
    e.parentElement = p;
    this.parentElement = null;
  }
}

test("a label moves in a box of its own, keeps its place among the others and goes with its box", () => {
  (globalThis as { document?: unknown }).document = { createElement: () => new El() };
  const labels = new El();
  const [a, b] = [new El(), new El()];
  b.className = "fp3d-dev-asked";
  labels.append(a);
  labels.append(b);
  const el = (e: El) => e as unknown as HTMLElement;
  assert.equal(labelAt(el(a)), null);
  moveLabel(el(a), el(labels), "translate(10.5px, -3px) translate(-50%, -50%)");
  moveLabel(el(b), el(labels), "translate(1px, 2px)");
  assert.deepEqual(labels.children.map((c) => labelIn(el(c))), [a, b]);
  assert.equal(a.style.transform, "translate(-50%, -50%)");
  assert.equal(labels.children[0].style.transform, "translate(10.5px, -3px)");
  assert.ok(labels.children[1].classList.contains("fp3d-at-front"));
  const box = labels.children[0];
  moveLabel(el(a), el(labels), "translate(11px, 4px) translate(-50%, -50%)");
  assert.equal(labels.children[0], box);
  assert.deepEqual(labelAt(el(a)), { x: 11, y: 4 });
  dropLabel(el(a));
  assert.equal(labels.children.length, 1);
});
