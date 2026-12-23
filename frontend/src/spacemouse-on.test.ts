import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { followSpaceMouse } from "./spacemouse-on.ts";
import { FakeHid, FakeMouse, fakePage, settle } from "./viewer/spacemouse.fixture.ts";

// #766: the code that reads a SpaceMouse loads only while this device's setting is on.
const el = () => Object.assign(new EventTarget(), { checkVisibility: () => true }) as unknown as HTMLElement;

test("off: no device is asked for; on: it is opened; off again: it is given back", async () => {
  const d = new FakeMouse();
  const { store, win } = fakePage(new FakeHid([d]));
  let pushes = 0;
  const end = followSpaceMouse(el(), () => ({ steer: () => pushes++ }));
  await settle(50);
  assert.equal(d.opens, 0);
  store.set("home3d.spacemouse", "1");
  win.dispatchEvent(new Event("device-change"));
  await settle(300);
  assert.equal(d.opened, true);
  d.report(1, 350, 0, 0);
  assert.ok(pushes > 0);
  store.delete("home3d.spacemouse");
  win.dispatchEvent(new Event("storage"));
  await settle();
  assert.equal(d.opened, false);
  end();
});

test("a view that is gone before the code arrived opens nothing", async () => {
  const d = new FakeMouse();
  const { store } = fakePage(new FakeHid([d]));
  store.set("home3d.spacemouse", "1");
  followSpaceMouse(el(), () => null)();
  await settle(50);
  assert.equal(d.opens, 0);
});

test("a browser without WebHID loads nothing, whatever was stored", async () => {
  const { store } = fakePage();
  store.set("home3d.spacemouse", "1");
  followSpaceMouse(el(), () => null)();
  await settle(20);
});

test("the reader is only ever loaded on demand by the view", () => {
  const src = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
  assert.doesNotMatch(src("./spacemouse-on.ts"), /^import .*spacemouse/m);
  assert.doesNotMatch(src("./components/view3d.ts"), /viewer\/spacemouse/);
  // no button for it in the view or in More
  for (const f of ["./components/view-bar.ts", "./components/view-more.ts", "./components/view-panel.ts"]) assert.doesNotMatch(src(f), /spacemouse/i, f);
});
