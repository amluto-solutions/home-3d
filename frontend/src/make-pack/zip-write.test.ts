import assert from "node:assert/strict";
import { test } from "node:test";
import { isZip, readZip } from "../import/zip.ts";
import { crc32, writeZip } from "./zip-write.ts";

test("a ZIP file holds its files, short and long, with names of any script", async () => {
  const files = { "a.b/pack.json": "{}", "a.b/strings.json": '"Überall größer" '.repeat(2000), "a.b/ñ.txt": "", ".vscode/settings.json": "日本" };
  const zip = await writeZip(files, new Date(2026, 11, 23, 10, 20, 30));
  assert.ok(isZip(zip));
  assert.ok(zip.length < 2000, String(zip.length));
  const back = Object.fromEntries(await Promise.all(readZip(zip).map(async (e) => [e.name, new TextDecoder().decode(await e.read())])));
  assert.deepEqual(back, files);
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});
