// Reading a JSON file somebody wrote by hand: where it is broken, in words, and which names are there twice (JSON takes
// the last one without a word). The browsers' own messages are English, differ from one to the next and count characters,
// not lines.

export interface JsonFault {
  line: number;
  /** What is wrong: an `mp_json_` text. */
  why: "comma" | "extra" | "quote" | "colon" | "end" | "sign" | "break" | "mark";
}

export type JsonRead = { data: unknown; twice: string[]; lines: Map<string, number> } | { fault: JsonFault };

class Broken extends Error {
  readonly fault: Omit<JsonFault, "line"> & { at: number };
  constructor(why: JsonFault["why"], at: number) {
    super(why);
    this.fault = { why, at };
  }
}

/** The parsed text with the line of every name of the outermost object, or the first fault. */
export function readJson(text: string): JsonRead {
  let i = 0;
  let line = 1;
  let counted = 0;
  const lineAt = (at: number): number => {
    for (; counted < at; counted++) if (text[counted] === "\n") line++;
    return line;
  };
  const twice: string[] = [];
  const lines = new Map<string, number>();
  const space = (): void => {
    while (i < text.length && " \t\r\n".includes(text[i]!)) i++;
  };
  const string = (): string => {
    const from = i++;
    for (; ; i++) {
      if (i >= text.length) throw new Broken("quote", from);
      const c = text[i]!;
      if (c === "\n") throw new Broken("break", from);
      if (c === "\\") i++;
      else if (c === '"') break;
    }
    i++;
    try {
      return JSON.parse(text.slice(from, i)) as string;
    } catch {
      throw new Broken("mark", from);
    }
  };
  // after a value: "," goes on, `end` closes, anything else is a fault
  const next = (end: string): boolean => {
    space();
    if (i >= text.length) throw new Broken("end", i);
    if (text[i] === end) return void i++, false;
    if (text[i] !== ",") throw new Broken(text[i] === '"' || text[i] === "{" ? "comma" : "sign", i);
    const at = i++;
    space();
    if (text[i] === end) throw new Broken("extra", at);
    return true;
  };
  const value = (depth: number): void => {
    space();
    if (i >= text.length) throw new Broken("end", i);
    const c = text[i]!;
    if (c === '"') return void string();
    if (c === "{" || c === "[") {
      i++;
      space();
      if (text[i] === (c === "{" ? "}" : "]")) return void i++;
      const names = new Set<string>();
      do {
        space();
        if (c === "{") {
          if (text[i] !== '"') throw new Broken(i >= text.length ? "end" : text[i] === "," ? "extra" : "quote", i);
          const at = i;
          const name = string();
          if (names.has(name)) twice.push(name);
          names.add(name);
          if (depth === 0) lines.set(name, lineAt(at));
          space();
          if (text[i] !== ":") throw new Broken("colon", i);
          i++;
        }
        value(depth + 1);
      } while (next(c === "{" ? "}" : "]"));
      return;
    }
    const word = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w.])/.exec(text.slice(i, i + 40));
    if (!word) throw new Broken(/[\p{L}“”„«»‘’']/u.test(c) ? "quote" : "sign", i);
    i += word[0].length;
  };
  try {
    value(0);
    space();
    if (i < text.length) throw new Broken("sign", i);
    return { data: JSON.parse(text) as unknown, twice, lines };
  } catch (err) {
    if (err instanceof Broken) {
      counted = 0;
      line = 1;
      return { fault: { why: err.fault.why, line: lineAt(err.fault.at) } };
    }
    return { fault: { why: "sign", line: 1 } };
  }
}
