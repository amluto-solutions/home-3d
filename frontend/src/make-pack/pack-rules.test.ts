import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { readJson } from "./json-text.ts";
import { hiddenIn, LIMITS, LOOKS, looksReserved, packFaults, RESERVED_NAMES, RESERVED_WORDS, skeleton, STYLE_BASES, STYLE_CONTRAST, STYLE_NAMES, stringsFaults, stylesFaults, type Fault } from "./pack-rules.ts";

// The backend's own answers (tests/pack_vectors, made by tools/pack_vectors.py from packs.py): the page must give the same.

const FOLDER = new URL("../../../tests/pack_vectors/", import.meta.url);
const read = (name: string): Buffer => readFileSync(new URL(name, FOLDER));
const cases = (name: string) =>
  (name.endsWith(".gz") ? gunzipSync(read(name)) : read(name))
    .toString("utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, any>);
const rules = JSON.parse(read("rules.json").toString("utf8")) as { limits: Record<string, number>; names: Record<string, any>; schemas: Record<string, any> };

test("the limits and the reserved names are those of packs.py", () => {
  const { limits, names, schemas } = rules;
  assert.deepEqual([LIMITS.file, LIMITS.stringsFile, LIMITS.strings, LIMITS.string, LIMITS.styles, LIMITS.styleNames, LIMITS.styleRef], [limits.MAX_FILE_SIZE, limits.MAX_STRINGS_SIZE, limits.MAX_STRINGS, limits.MAX_STRING_LENGTH, limits.MAX_STYLES, limits.MAX_STYLE_NAMES, limits.MAX_STYLE_REF]);
  assert.deepEqual([[...STYLE_BASES], STYLE_CONTRAST, RESERVED_WORDS, RESERVED_NAMES], [names.STYLE_BASES, names.STYLE_CONTRAST, names.RESERVED_WORDS, names.RESERVED_NAMES]);
  assert.deepEqual([...STYLE_NAMES].sort(), [...names.STYLE_NAMES].sort());
  assert.deepEqual(Object.fromEntries(Object.entries(LOOKS).flatMap(([l, looks]) => [...looks].map((c) => [c, l]))), names.LOOK_ALIKES);
  // a new field in packs.py is one here too
  const known = packFaults({ format: "home3d-pack", ...Object.fromEntries(Object.keys(schemas.pack.fields).map((k) => [k, k === "format" ? "home3d-pack" : 0])) });
  assert.deepEqual(known.filter((f) => f.text === "mp_unknown_field"), []);
  const style = Object.keys(schemas.styles.fields.styles.rule.all[0].list.fields);
  assert.deepEqual(stylesFaults({ styles: [Object.fromEntries(style.map((k) => [k, 0]))] }, "a.b").filter((f) => f.text === "mp_unknown_field"), []);
});

test("names look like ours, and hold hidden characters, where packs.py says so", () => {
  const wrong: unknown[] = [];
  for (const c of cases("names.jsonl")) {
    const now = { skeleton: skeleton(c.name), reserved: looksReserved(c.name, true), reserved_id: looksReserved(c.name.split(".")[0], false), hidden: hiddenIn(c.name), hidden_in_text: hiddenIn(c.name, "\n\r\t\u00ad\u200e\u200f") };
    for (const [k, v] of Object.entries(now)) if (v !== c[k]) wrong.push([c.name, k, v, c[k]]);
  }
  assert.deepEqual(wrong.slice(0, 20), []);
});

/** Every fault of the files of a style or language pack, as the page checks them. */
function faultsOf(files: Record<string, string>): Fault[] {
  const pack = readJson(files["pack.json"]!);
  if ("fault" in pack) return [{ code: "invalid_content", text: "json" }];
  const file = "styles.json" in files ? "styles.json" : "strings.json";
  const rest = readJson(files[file]!);
  if ("fault" in rest) return [{ code: "invalid_content", text: "json" }];
  const id = (pack.data as { id?: string } | null)?.id;
  return [...packFaults(pack.data), ...(file === "styles.json" ? stylesFaults(rest.data, typeof id === "string" ? id : "") : stringsFaults(rest.data))];
}

test("a style pack and a language pack get the answer of packs.py, and its reason is among ours", () => {
  const wrong: unknown[] = [];
  let seen = 0;
  for (const name of ["hostile.jsonl", "fields.jsonl.gz"])
    for (const c of cases(name)) {
      const files = c.files as Record<string, string> | undefined;
      if (!files?.["pack.json"] || c.official || typeof files["pack.json"] !== "string") continue;
      const data = Object.keys(files).filter((f) => !/^(README|LICENSE|LICENCE|COPYING|CHANGELOG)/i.test(f));
      const file = data.find((f) => f === "styles.json" || f === "strings.json");
      const kind = /"kind"\s*:\s*"(style|language)"/.exec(files["pack.json"])?.[1];
      // the files of a folder and their sizes are check-pack.ts's part; Home 3D's own ids are allowed from its account
      if (!file || data.length !== 2 || (kind === "style") !== (file === "styles.json") || !kind) continue;
      if (Object.values(files).some((t) => typeof t !== "string") || files[file]!.length > (file === "styles.json" ? LIMITS.file : LIMITS.stringsFile)) continue;
      // numbers JavaScript cannot tell from whole ones (1.0): check-pack.ts reads those in the file's text
      if (/"(release|version)"\s*:\s*\d+(\.|e)/i.test(files["pack.json"])) continue;
      // half a character is refused for another reason; `true` as a release number is let through by packs.py alone
      if ((!c.ok && /\\ud800/.test(files["pack.json"] + files[file])) || /pack release: true$/.test(c.about)) continue;
      seen++;
      const faults = faultsOf(files);
      const code = c.code === "reserved" ? "reserved_id" : c.code;
      // not JSON for the browser (NaN): refused all the same
      if (!c.ok && faults[0]?.text === "json") continue;
      if (c.ok ? faults.length : !faults.some((f) => f.code === code)) wrong.push([c.about, c.ok ? "ok" : c.code, faults.map((f) => `${f.code} ${f.text} ${f.at ?? ""}`)]);
    }
  assert.deepEqual(wrong.slice(0, 40), [], `${wrong.length} of ${seen}`);
  assert.ok(seen > 5000, String(seen));
});

test("a broken file: the line and what is wrong", () => {
  const why = (text: string) => {
    const r = readJson(text);
    return "fault" in r ? [r.fault.line, r.fault.why] : "ok";
  };
  assert.deepEqual(why('{\n "a": "x"\n "b": "y"\n}'), [3, "comma"]);
  assert.deepEqual(why('{\n "a": "x",\n}'), [2, "extra"]);
  assert.deepEqual(why('{\n "a": "x,\n "b": "y"\n}'), [2, "break"]);
  assert.deepEqual(why('{"a" "x"}'), [1, "colon"]);
  assert.deepEqual(why('{"a": "x"'), [1, "end"]);
  assert.deepEqual(why('{\n\n"a": “x”}'), [3, "quote"]);
  assert.deepEqual(why('{"a": "say "hi" now"}'), [1, "sign"]);
  assert.deepEqual(why('{"a": "C:\\dir"}'), [1, "mark"]);
  assert.deepEqual(why("[1, 2.5, -3e4, true, null, {}]"), "ok");
  assert.deepEqual(why(""), [1, "end"]);
  const twice = readJson('{"a": "1",\n"b": {"c": 1},\n"a": "2"}') as { data: unknown; twice: string[]; lines: Map<string, number> };
  assert.deepEqual([twice.data, twice.twice, [...twice.lines]], [{ a: "2", b: { c: 1 } }, ["a"], [["a", 3], ["b", 2]]]);
});

test("the reader agrees with the browser on every file of the test packs", () => {
  for (const c of cases("hostile.jsonl")) {
    const texts = [c.item, ...Object.values((c.files as object | undefined) ?? {})].filter((v): v is string => typeof v === "string");
    for (const text of texts) {
      let ok = true;
      try {
        JSON.parse(text);
      } catch {
        ok = false;
      }
      if (text.length < 300_000) assert.equal("data" in readJson(text), ok, c.about);
    }
  }
});
