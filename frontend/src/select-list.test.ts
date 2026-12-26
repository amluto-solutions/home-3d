// Our own list for every <select> (#827): which fields it takes, what opens it, its rows, the search and its place.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { test } from "node:test";

/* eslint-disable @typescript-eslint/no-explicit-any */
const g = globalThis as Record<string, any>;
for (const k of ["VIEWER", "EDITOR", "LOCATE", "ITEMS", "LANG", "PLAN2D", "FUN", "VOICE", "TIMETRAVEL", "CARD_EDITOR", "SETTINGS"]) g[`__FP3D_${k}_HASH__`] = "test";
g.__FP3D_VERSION__ = "0";
const heard = new Map<string, (e: any) => void>();
g.document = { addEventListener: (type: string, f: (e: any) => void) => void heard.set(type, f), removeEventListener: () => undefined, querySelector: () => null, createTreeWalker: () => ({}), createComment: () => ({}), documentElement: { style: {} } };

const { fieldOf, opens } = await import("./select-list.ts");
const { choicesOf, findChoices, nameOf, placeList, SEARCH_FROM } = await import("./components/choice-list.ts");

const el = (tagName: string, more: object = {}) => ({ tagName, ...more }) as unknown as HTMLElement;
const SELECT = { disabled: false, multiple: false, size: 0 };

test("every plain field in a part of ours opens our list; a page's own, a switched off one and one that shows its rows do not", () => {
  const page = el("HOME-3D-PANEL");
  const field = el("SELECT", SELECT);
  assert.equal(fieldOf([field, page]), field);
  assert.equal(fieldOf([field, el("FP3D-ASK-DIALOG")]), field);
  assert.equal(fieldOf([field, el("HA-FORM")]), null);
  assert.equal(fieldOf([el("BUTTON"), page]), null);
  for (const o of [{ disabled: true }, { multiple: true }, { size: 5 }]) assert.equal(fieldOf([el("SELECT", { ...SELECT, ...o }), page]), null);
});

test("Space, Enter, F4 and Alt with an arrow open it; a plain arrow and a letter stay the field's own", () => {
  const key = (k: string, o = {}) => opens({ key: k, altKey: false, ctrlKey: false, metaKey: false, ...o });
  assert.ok(key(" ") && key("Enter") && key("F4") && key("ArrowDown", { altKey: true }));
  assert.ok(!key("ArrowDown") && !key("a") && !key("Enter", { ctrlKey: true }));
});

test("the browser's own list never comes: the mouse's press and a finger's tap are taken over, a finger that scrolls is left alone", () => {
  const path = () => [Object.assign(el("SELECT", SELECT), { focus: () => undefined }), el("HOME-3D-PANEL")];
  const send = (type: string, o: object = {}) => {
    let stopped = false;
    heard.get(type)!({ composedPath: path, preventDefault: () => (stopped = true), stopPropagation: () => undefined, cancelable: true, button: 0, ...o });
    return stopped;
  };
  assert.ok(send("mousedown"));
  heard.get("touchstart")!({ touches: [{ clientX: 10, clientY: 10 }] });
  assert.ok(!send("touchend", { changedTouches: [{ clientX: 10, clientY: 60 }] }), "a scroll");
});

const option = (text: string, i: number, parentElement: unknown = null) => ({ label: text, text, value: String(i), index: i, disabled: false, hidden: false, parentElement });
const group = { tagName: "OPTGROUP", label: "Cats", disabled: false };
const field = { selectedIndex: 1, options: [option("None", 0), option("Black", 1, group), option("Grey tabby", 2, group)] } as unknown as HTMLSelectElement;

test("the rows by their groups, the present one marked; the search finds them by any words and by their group", () => {
  const all = choicesOf(field);
  assert.deepEqual(all.map((x) => [x.name, x.rows.map((r) => r.text)]), [["", ["None"]], ["Cats", ["Black", "Grey tabby"]]]);
  assert.deepEqual(all.flatMap((x) => x.rows.map((r) => r.on)), [false, true, false]);
  const found = (q: string) => findChoices(all, q).flatMap((x) => x.rows.map((r) => r.text));
  assert.deepEqual(found("tab gr"), ["Grey tabby"]);
  assert.deepEqual(found("cat"), ["Black", "Grey tabby"]);
  assert.deepEqual(found("zebra"), []);
  assert.ok(SEARCH_FROM > 6);
});

test("the list is called what the field is called, however its label is written", () => {
  const field = (label: object | null, o: object = {}) => ({ getAttribute: () => null, title: "", labels: label ? [label] : [], ...o }) as never;
  const node = (nodeType: number, textContent: string, has = false) => ({ nodeType, textContent, contains: () => has, childNodes: [] as object[] });
  const around = (...childNodes: object[]) => ({ contains: () => true, childNodes });
  const span = node(1, " Fur ");
  assert.deepEqual(nameOf(field(around(node(8, "?lit$"), node(3, "  "), span, node(1, "BlackWhite", true)))), { text: "Fur", at: span });
  const range = { selectNodeContents: () => undefined };
  g.document.createRange = () => range;
  assert.deepEqual(nameOf(field(around(node(3, " Device icon in 3D "), node(1, "Automatic", true)))), { text: "Device icon in 3D", at: range }, "words without an element around them");
  assert.equal(nameOf(field(around({ ...node(1, "PoseCurled", true), childNodes: [node(1, "Pose"), node(1, "Curled", true)] }))).text, "Pose", "in a row inside the label");
  const beside = { contains: () => false, textContent: "Pose" };
  assert.deepEqual(nameOf(field(beside)), { text: "Pose", at: beside });
  assert.equal(nameOf(field(null, { title: "Facing" })).text, "Facing");
  assert.equal(nameOf(field(around(node(1, "BlackWhite", true)))).text, "", "never the names of its rows");
});

test("on a wide screen the list stands at its field and covers neither it nor its label; without room, and on a phone, it is a sheet", () => {
  const box = (left: number, top: number, w = 200, h = 48) => ({ left, top, right: left + w, bottom: top + h });
  const view = { w: 750, h: 832 };
  const down = placeList(box(300, 100), box(300, 76, 60, 20), view, 400)!;
  assert.equal(down.top, 154);
  assert.ok(down.left >= 8 && down.left + down.width <= 742);
  const up = placeList(box(500, 700), box(500, 676, 60, 20), view, 400)!;
  assert.equal(up.top, undefined);
  assert.ok(view.h - up.bottom! <= 676, "above the label, not over it");
  assert.ok(up.left + up.width <= 742, "at the field's end when its start has no room");
  assert.equal(placeList(box(20, 100), null, { w: 412, h: 900 }, 400), null, "a phone");
  assert.equal(placeList(box(300, 100), null, { ...view, bottom: 48 }, 400)!.max, placeList(box(300, 100), null, view, 400)!.max - 48, "clear of the bar of the phone itself");
  assert.equal(placeList(box(300, 150), null, { w: 900, h: 360 }, 400), null, "a phone on its side: no room above or below");
});

test("no part of ours asks for the browser's own list, and every page has ours", () => {
  const bad: string[] = [];
  const walk = (dir: URL) => {
    for (const name of readdirSync(dir)) {
      const at = new URL(name, dir);
      if (statSync(at).isDirectory()) walk(new URL(`${name}/`, dir));
      else if (/\.ts$/.test(name) && !/\.test\.ts$/.test(name) && name !== "select-list.ts" && /showPicker\(/.test(readFileSync(at, "utf8"))) bad.push(name);
    }
  };
  walk(new URL("./", import.meta.url));
  assert.deepEqual(bad, []);
  assert.match(readFileSync(new URL("./main.ts", import.meta.url), "utf8"), /import "\.\/select-list\.ts";/);
});
