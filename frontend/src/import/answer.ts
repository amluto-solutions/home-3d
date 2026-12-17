// The plan in what someone pastes from a chat with an AI (#695): the JSON may stand between sentences or in a code
// block, may come in two parts, or may be cut off because the answer was too long. Finds the last whole plan in the
// text, or says clearly what is wrong. Pasted text is untrusted: its size and the work on it are bounded.

import { AI_PROMPT } from "./ai-prompt.ts";
import { isObject, type Json } from "./draft.ts";
import { isSimple } from "./simple.ts";

/** A pasted answer larger than this is refused: as much as an AI agent may send (2 MB). */
export const MAX_PASTE = 2 * 1024 * 1024;
/** How many "{" without an end are followed before giving up, and how much of the text an error shows. */
const MAX_OPEN = 16;
const NEAR = 40;

/** Why a pasted answer cannot be used: a code (plan_import_e_paste_*) and the place, when known. */
export class AnswerError extends Error {
  near: string;
  constructor(code: "paste_empty" | "paste_large" | "paste_none" | "paste_cut" | "paste_broken" | "paste_prompt", near = "") {
    super(code);
    this.near = near;
  }
}

interface Found {
  /** From "{" to its "}", or to the end of the text when it has none. */
  text: string;
  whole: boolean;
  /** Plan data, when it could be read. */
  data?: Json;
}

const looksLikePlan = (s: string) => /["“](?:format|floors)["”]\s*:/.test(s);

/** Where the object that starts at `from` ends (after its "}"), or -1. */
function endOf(s: string, from: number): number {
  let depth = 0;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (c === '"') {
      for (i++; i < s.length && s[i] !== '"'; i++) if (s[i] === "\\") i++;
    } else if (c === "{" || c === "[") depth++;
    else if ((c === "}" || c === "]") && --depth === 0) return i + 1;
  }
  return -1;
}

/** JSON as an AI writes it: also with a comma too many, typographic quotes or comments. Throws the error of the strict reading. */
function parse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch (err) {
    const tidy = s
      .replace(/[“”]/g, '"')
      .replace(/^\s*\/\/.*$/gm, "")
      .replace(/,(\s*[}\]])/g, "$1");
    try {
      return JSON.parse(tidy);
    } catch {
      throw err;
    }
  }
}

/** The plan in an object: itself, or wrapped once ({"plan": {…}}). */
function planIn(data: unknown): Json | null {
  if (!isObject(data)) return null;
  const is = (d: Json) => isSimple(d) || (Array.isArray(d.floors) && typeof d.version === "number");
  if (is(data)) return data;
  return Object.values(data).filter(isObject).find(is) ?? null;
}

function objectsIn(s: string): Found[] {
  const out: Found[] = [];
  let open = 0;
  for (let i = s.indexOf("{"); i >= 0 && open < MAX_OPEN; ) {
    const end = endOf(s, i);
    const text = s.slice(i, end < 0 ? undefined : end);
    const found: Found = { text, whole: end > 0 };
    if (end > 0) {
      try {
        found.data = planIn(parse(text)) ?? undefined;
      } catch {
        // kept as a broken one
      }
    } else open++;
    if (found.data || looksLikePlan(text)) out.push(found);
    // an object without an end may hold whole ones (a plan after a stray "{")
    i = s.indexOf("{", end > 0 ? end : i + 1);
  }
  return out;
}

/** The text round the place where the JSON goes wrong; null when it only ends too early, "" when the browser does not say where. */
function errorNear(s: string): string | null {
  let message = "";
  try {
    JSON.parse(s);
  } catch (err) {
    message = String((err as Error).message);
  }
  const at = /position (\d+)/.exec(message);
  const line = /line (\d+) column (\d+)/.exec(message);
  const pos = at ? Number(at[1]) : line ? s.split("\n").slice(0, Number(line[1]) - 1).join("\n").length + Number(line[2]) : -1;
  if (/unexpected end|end of data|unterminated|unexpected EOF/i.test(message) || pos >= s.trimEnd().length) return null;
  return pos < 0 ? "" : s.slice(Math.max(0, pos - NEAR), pos + NEAR / 2).replace(/\s+/g, " ").trim();
}

/** The plan in a pasted text. Throws an AnswerError that says what to do. */
export function planFromAnswer(pasted: string): Json {
  if (pasted.length > MAX_PASTE) throw new AnswerError("paste_large");
  // the whole chat may have been copied, the prompt with its example in it
  const example = JSON.stringify(objectsIn(AI_PROMPT).find((f) => f.data)?.data);
  const read = (s: string) => objectsIn(s).filter((f) => !f.data || JSON.stringify(f.data) !== example);
  const s = pasted.trim();
  if (!s) throw new AnswerError("paste_empty");
  let found = read(s);
  let last = found[found.length - 1];
  if (!last?.data && s.includes("```")) {
    // an answer in two parts ("go on"): the end of one code block and the start of the next stand in the middle of it
    const joined = read(s.replace(/```[a-z]*[ \t]*\n?/gi, ""));
    if (joined[joined.length - 1]?.data) {
      found = joined;
      last = found[found.length - 1];
    }
  }
  if (last?.data) return last.data;
  // an unfinished plan inside an unfinished one is the same one: the first that is not whole tells
  const bad = found.find((f) => !f.data);
  if (!bad) throw new AnswerError(objectsIn(s).length ? "paste_prompt" : "paste_none");
  // a quote or a bracket too many also leaves it open: then it goes wrong before its end
  const near = errorNear(bad.whole ? bad.text : bad.text.replace(/```[\s\S]*$/, ""));
  throw near === null ? new AnswerError("paste_cut") : new AnswerError("paste_broken", near);
}
