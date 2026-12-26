// "Check my pack": the files of a style pack or a language pack, as somebody made them, read and judged on this device.
// What Home Assistant would refuse is a fault with the text that says how to change it; the rest is a note.

import { planPackFolders } from "../pack-folder.ts";
import { isZip, readZip } from "../import/zip.ts";
import { readJson } from "./json-text.ts";
import { chars, LIMITS, PACK_FILE, packFaults, STRINGS_FILE, STYLES_FILE, stringsFaults, stylesFaults, type Fault, type Vars } from "./pack-rules.ts";
import type { Table } from "./language-work.ts";

/** A file with its bytes: how it was saved matters too. */
export interface RawFile {
  path: string;
  data: Uint8Array;
}

/** What is wrong, with the file and the line where that is known. */
export interface FileFault extends Fault {
  file: string;
  line?: number;
}

export interface Checked {
  kind: "style" | "language" | "furniture" | null;
  /** The parsed pack.json, when it can be read. */
  pack: Record<string, unknown> | null;
  styles: Record<string, unknown>[];
  strings: Table;
  /** What keeps the whole pack from being used. */
  faults: FileFault[];
  /** Texts of a language pack that are left out until somebody changes them. */
  textFaults: FileFault[];
  /** Names that are there twice in a file: the last one counts. */
  twice: string[];
  /** How many packs were in the files (the first one is checked). */
  packs: number;
  /** The raw texts of the pack's files. */
  files: Record<string, string>;
}

/** The files somebody chose, a ZIP file opened. */
export async function openFiles(files: readonly { name: string; webkitRelativePath?: string; arrayBuffer(): Promise<ArrayBuffer> }[]): Promise<RawFile[]> {
  const out: RawFile[] = [];
  for (const f of files) {
    const data = new Uint8Array(await f.arrayBuffer());
    if (!isZip(data)) out.push({ path: f.webkitRelativePath || f.name, data });
    else for (const e of readZip(data)) if (!e.name.endsWith("/") && !e.name.startsWith("__MACOSX/")) out.push({ path: e.name, data: await e.read() });
  }
  return out;
}

/** The styles.json of the pack in a ZIP file, for "Open a style file" (#838); empty when there is none. */
export async function stylesText(file: File): Promise<string> {
  const found = (await openFiles([file])).find((f) => /(?:^|\/)styles\.json$/.test(f.path));
  return found ? textOf(found.data).text : "";
}

/** The text of a file; null when it is not saved as plain UTF-8 (GitHub would hand it to Home Assistant as it is). */
function textOf(data: Uint8Array): { text: string; plain: boolean } {
  const plain = !(data[0] === 0xef && data[1] === 0xbb && data[2] === 0xbf);
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(data), plain };
  } catch {
    // Windows editors save "Unicode" as UTF-16
    const wide = data[0] === 0xff && data[1] === 0xfe ? "utf-16le" : data[0] === 0xfe && data[1] === 0xff ? "utf-16be" : "windows-1252";
    return { text: new TextDecoder(wide).decode(data), plain: false };
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Read and judge the files; `known` gives the pack.json of a language pack when only its strings.json was chosen. */
export function checkPack(raw: readonly RawFile[], known: () => Record<string, unknown> | null = () => null): Checked {
  const out: Checked = { kind: null, pack: null, styles: [], strings: {}, faults: [], textFaults: [], twice: [], packs: 0, files: {} };
  const byPath = new Map(raw.map((f) => [f.path.replace(/\\/g, "/"), f]));
  const plans = planPackFolders([...byPath.keys()]);
  const fault = (file: string, text: string, vars: Vars = {}, code = "invalid_content"): void => void out.faults.push({ file, code, text, vars: { file, ...vars } });
  const lone = plans.length ? undefined : [...byPath.keys()].find((p) => /(?:^|\/)strings[^/]*\.json$/i.test(p));
  if (!plans.length && !lone) {
    fault(PACK_FILE, "mp_no_pack", {}, "not_a_pack");
    return out;
  }
  const plan = plans[0] ?? { files: new Map([[STRINGS_FILE, lone!]]), refused: [] };
  out.packs = plans.length;
  /** A file as JSON; what is wrong with it becomes a fault. */
  const read = (file: string): { data: unknown; twice: string[]; lines: Map<string, number> } | null => {
    const { text, plain } = textOf(byPath.get(plan.files.get(file)!)!.data);
    out.files[file] = text;
    if (!plain) fault(file, "mp_encoding");
    const most = file === STRINGS_FILE ? LIMITS.stringsFile : LIMITS.file;
    if (chars(text) > most) fault(file, "mp_too_large", { n: chars(text), max: most }, "too_large");
    const got = readJson(text);
    if (!("fault" in got)) return got;
    out.faults.push({ file, line: got.fault.line, code: "invalid_content", text: `mp_json_${got.fault.why}`, vars: { file, line: got.fault.line } });
    return null;
  };
  let pack: unknown;
  let id = "";
  if (plan.files.has(PACK_FILE)) {
    const got = read(PACK_FILE);
    if (!got) return out;
    pack = got.data;
    out.faults.push(...packFaults(pack).map((f) => ({ ...f, file: PACK_FILE, line: got.lines.get(f.at ?? "") })));
    // Python counts 1.0 as no whole number
    if (/"release"\s*:\s*-?\d+(?:\.|e)/i.test(out.files[PACK_FILE]!) && !out.faults.some((f) => f.at === "release")) out.faults.push({ file: PACK_FILE, code: "invalid_content", text: "mp_whole", at: "release", vars: { field: "release", max: LIMITS.release }, line: got.lines.get("release") });
    out.twice.push(...got.twice);
  } else {
    pack = known();
    if (!pack) {
      fault(PACK_FILE, "mp_no_pack", {}, "not_a_pack");
      return out;
    }
    out.files[PACK_FILE] = `${JSON.stringify(pack, null, 2)}\n`;
  }
  if (!isObject(pack)) return out;
  out.pack = pack;
  id = typeof pack.id === "string" ? pack.id : "";
  out.kind = pack.kind === "style" || pack.kind === "language" ? pack.kind : pack.kind === undefined || pack.kind === "furniture" ? "furniture" : null;
  if (out.kind !== "style" && out.kind !== "language") return out;
  const file = out.kind === "style" ? STYLES_FILE : STRINGS_FILE;
  const others = [...[...plan.files.keys()].filter((f) => f !== PACK_FILE && f !== file), ...plan.refused];
  if (others.length) fault(others[0]!, "mp_extra_files", { list: others.slice(0, 8).join(", "), files: `${PACK_FILE}, ${file}` }, "not_data");
  if (!plan.files.has(file)) {
    fault(file, "mp_no_file");
    return out;
  }
  const got = read(file);
  if (!got) return out;
  out.twice.push(...got.twice);
  if (out.kind === "style") {
    out.faults.push(...stylesFaults(got.data, id).map((f) => ({ ...f, file })));
    if (isObject(got.data) && Array.isArray(got.data.styles)) out.styles = got.data.styles.filter(isObject);
    return out;
  }
  const faults = stringsFaults(got.data).map((f): FileFault => ({ ...f, file, line: got.lines.get(f.at ?? "") }));
  if (!isObject(got.data) || !Object.keys(got.data).length || Object.keys(got.data).length > LIMITS.strings) out.faults.push(...faults);
  else {
    out.textFaults = faults;
    // what is no text at all is not carried on
    out.strings = Object.fromEntries(Object.entries(got.data).filter((e): e is [string, string] => typeof e[1] === "string"));
  }
  return out;
}
