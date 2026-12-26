// The files of a style pack or a language pack, ready for GitHub: pack.json, styles.json or strings.json, the MIT licence
// and a README. Only what a pack needs: a value that Home 3D takes anyway is left out.

import { fileStem } from "../export/files.ts";
import { styleEntry, type PickedStyle } from "../style-entry.ts";
import { PACKS_ADD, PACKS_HOME } from "../pack-kinds.ts";
import { LIMITS, PACK_FILE, PACK_FORMAT, PACK_VERSION, STRINGS_FILE, STYLES_FILE } from "./pack-rules.ts";

export const GUIDES = { style: "https://github.com/amluto-solutions/home-3d/blob/main/docs/styles.md", language: "https://github.com/amluto-solutions/home-3d/blob/main/docs/languages.md" } as const;
const REPOSITORY = "https://github.com/amluto-solutions/home-3d";
/** The help for editors such as VS Code: names, ranges and, for a language, the English text of each key. */
const SCHEMAS = "https://raw.githubusercontent.com/amluto-solutions/home-3d/main/schemas/";

/** What an author says about a pack. */
export interface Details {
  id: string;
  name: string;
  publisher: string;
  description: string;
  release: number;
  note: string;
  /** A language pack's language. */
  language?: string;
}

export { styleEntry, styleIdOf, type PickedStyle } from "../style-entry.ts";

const json = (data: unknown): string => `${JSON.stringify(data, null, 2)}\n`;

export function packJson(kind: "style" | "language", d: Details): string {
  return json({
    format: PACK_FORMAT,
    version: PACK_VERSION,
    kind,
    ...(kind === "language" ? { language: d.language } : {}),
    id: d.id.trim(),
    name: d.name.trim(),
    publisher: d.publisher.trim(),
    licence: "MIT",
    release: d.release,
    ...(d.description.trim() ? { description: d.description.trim() } : {}),
    ...(d.note.trim() ? { release_note: d.note.trim() } : {}),
  });
}

export const stylesJson = (styles: readonly PickedStyle[]): string => json({ styles: styles.map(styleEntry) });

/** A pack id from who made it and its name: "Ada L." and "Harbour looks" -> "ada-l.harbour-looks". */
export function packIdOf(publisher: string, name: string, kind: "style" | "language"): string {
  const part = (s: string, none: string): string => {
    const stem = s.trim() ? fileStem(s) : none;
    return (stem === "home" && !/home/i.test(s) ? none : stem).slice(0, LIMITS.part).replace(/-+$/, "");
  };
  return `${part(publisher, "yourname")}.${part(name, kind === "style" ? "my-styles" : "language")}`;
}

/** The MIT licence with the author's name, which the packs website asks for. */
export const licenceText = (publisher: string, year: number): string => `MIT License

Copyright (c) ${year} ${publisher.trim()}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

/** A line of somebody's own words in a Markdown file: no headings, links or tables by accident. */
const words = (s: string): string => s.trim().replace(/\s*\n\s*/g, " ").replace(/([\\`*_[\]<>|#])/g, "\\$1");

/** The README of a pack; the first release also tells its author what to do next. */
export function readme(kind: "style" | "language", d: Details, what: string[]): string {
  const share = `
## For the author: share this pack

Delete this part once it is done.

1. Sign in to https://github.com (a free account is enough) and make a new **public** repository: https://github.com/new
2. On the page of the new repository choose "uploading an existing file" and drag this whole folder (\`${d.id}\`) onto
   it. Press "Commit changes".
3. Open ${PACKS_ADD} and give it the address of the repository. The page checks the pack and asks you
   to show that it is yours. After that others find it there.

For a change later: raise "release" in pack.json by one, or take the pack from Home 3D again, which does it for you, and
upload the files again. The guide has every step with pictures: ${GUIDES[kind]}
`;
  return `# ${words(d.name)}

${d.description.trim() ? `${words(d.description)}\n\n` : ""}A ${kind} pack for [Home 3D](${REPOSITORY}), the 3D view of your home in Home Assistant. It needs Home 3D 2.0.0 or newer.

${what.join("\n")}

## Add it to your home

Find it on ${PACKS_HOME} and press "Install". Or copy the address of this folder on GitHub, open Extensions in Home 3D, paste
it under "From a file or a link" and press "Install from GitHub".

## Licence

MIT, see [LICENSE](LICENSE).
${d.release === 1 ? share : ""}`;
}

/** The folder of a pack, by path. */
function folder(kind: "style" | "language", d: Details, data: Record<string, string>, what: string[]): Record<string, string> {
  const id = d.id.trim();
  return Object.fromEntries(
    Object.entries({ [PACK_FILE]: packJson(kind, d), ...data, LICENSE: licenceText(d.publisher, new Date().getFullYear()), "README.md": readme(kind, { ...d, id }, what) }).map(([file, text]) => [`${id}/${file}`, text]),
  );
}

export function stylePackFiles(d: Details, styles: readonly PickedStyle[]): Record<string, string> {
  const what = styles.map((s) => `- **${words(s.names.en ?? Object.values(s.names)[0]!)}**`);
  return folder("style", d, { [STYLES_FILE]: stylesJson(styles) }, what);
}

/** `count`: how many texts it words. */
export function languagePackFiles(d: Details, strings: Record<string, string>, language: string, covers: number | null): Record<string, string> {
  const n = Object.keys(strings).length;
  const what = covers === null ? `It changes ${n} texts of the ${language} that Home 3D has already.` : `Language: ${language}, ${covers} % of the texts. What is missing shows in English.`;
  return folder("language", d, { [STRINGS_FILE]: json(strings) }, [what]);
}

/** Settings for VS Code, next to the pack folder: it then knows the fields, their ranges and the English texts. */
export function editorSettings(): Record<string, string> {
  return {
    ".vscode/settings.json": json({ "json.schemas": ["pack", "styles", "strings"].map((name) => ({ fileMatch: [`${name}.json`], url: `${SCHEMAS}${name}.schema.json` })) }),
  };
}
