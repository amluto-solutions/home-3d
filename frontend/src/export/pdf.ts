// A small PDF writer for drawing sheets (#634): one page per sheet, vector paths and text in the standard Helvetica
// (every PDF reader has it, nothing is embedded), uncompressed. No library: the plan needs lines, curves, fills and
// a few words. Text is written in WinAnsi (Latin letters); a character it lacks is written as "?".

import { textWidth, type PathCmd, type Sheet } from "./sheet.ts";

const MM = 72 / 25.4;
const n = (v: number) => {
  const s = (Math.round(v * 1000) / 1000).toFixed(3).replace(/\.?0+$/, "");
  return s === "-0" ? "0" : s;
};

function rgb(hex: string | undefined): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  const v = m ? parseInt(m[1], 16) : 0;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => c / 255) as [number, number, number];
}

/** WinAnsi codes of the characters above ASCII that are not Latin-1's (quotes, dashes, euro …). */
const WIN: Record<string, number> = { "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99 };

/** A text as a PDF string literal in WinAnsi: brackets and backslashes escaped, bytes above 126 as octal. */
export function pdfString(text: string): string {
  let out = "(";
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    const code = WIN[ch] ?? ((c >= 32 && c <= 126) || (c >= 160 && c <= 255) ? c : 63);
    if (code === 40 || code === 41 || code === 92) out += `\\${String.fromCharCode(code)}`;
    else if (code > 126) out += `\\${code.toString(8).padStart(3, "0")}`;
    else out += String.fromCharCode(code);
  }
  return `${out})`;
}

function pathOps(d: readonly PathCmd[]): string {
  return d
    .map((c) => (c[0] === "M" ? `${n(c[1])} ${n(c[2])} m` : c[0] === "L" ? `${n(c[1])} ${n(c[2])} l` : c[0] === "C" ? `${c.slice(1).map((v) => n(v as number)).join(" ")} c` : "h"))
    .join("\n");
}

/** One page's drawing: millimetres, y down (a matrix at the start turns them into points from the bottom). */
function content(s: Sheet): string {
  const out = [`${n(MM)} 0 0 ${n(-MM)} 0 ${n(s.h * MM)} cm`, "1 J 1 j"];
  for (const it of s.items) {
    if (it.k === "path") {
      if (!it.fill && !it.stroke) continue;
      const ops = [pathOps(it.d)];
      if (it.fill) ops.unshift(`${rgb(it.fill).map(n).join(" ")} rg`);
      if (it.stroke) ops.unshift(`${rgb(it.stroke).map(n).join(" ")} RG ${n(it.width ?? 0.25)} w [${(it.dash ?? []).map(n).join(" ")}] 0 d`);
      ops.push(it.fill && it.stroke ? "B" : it.fill ? "f" : "S");
      out.push(ops.join("\n"));
    } else {
      const a = ((it.angle ?? 0) * Math.PI) / 180;
      const [c, si] = [Math.cos(a), Math.sin(a)];
      const w = it.anchor === "start" ? 0 : textWidth(it.text, it.size, !!it.bold) * (it.anchor === "middle" ? 0.5 : 1);
      // the start of the baseline, moved back along the text's direction for a middle or end anchor
      const x = it.x - c * w;
      const y = it.y - si * w;
      // the page matrix turns y over, so the text matrix turns it back: letters stand upright
      const at = `/${it.bold ? "F2" : "F1"} ${n(it.size)} Tf ${n(c)} ${n(si)} ${n(si)} ${n(-c)} ${n(x)} ${n(y)} Tm ${pdfString(it.text)}`;
      // the halo: the letters' outline drawn wide first (render mode 1), the letters filled over it
      if (it.halo) out.push(`BT ${rgb(it.halo).map(n).join(" ")} RG 0.8 w [] 0 d 1 Tr ${at} Tj 0 Tr ET`);
      out.push(`BT ${rgb(it.color).map(n).join(" ")} rg ${at} Tj ET`);
    }
  }
  return out.join("\n");
}

/** The sheets as a PDF file, one page each. */
export function sheetsToPdf(sheets: readonly Sheet[], created = new Date()): Uint8Array {
  const objects: string[] = [];
  // an object's number is its place in the list, from 1
  const add = (body: string) => objects.push(body);
  const catalog = add("");
  const pages = add("");
  const font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const bold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const kids: number[] = [];
  for (const s of sheets) {
    const stream = content(s);
    const c = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${n(s.w * MM)} ${n(s.h * MM)}] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> >> /Contents ${c} 0 R >>`));
  }
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pages} 0 R >>`;
  objects[pages - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  const pad = (v: number) => String(v).padStart(2, "0");
  const date = `D:${created.getUTCFullYear()}${pad(created.getUTCMonth() + 1)}${pad(created.getUTCDate())}${pad(created.getUTCHours())}${pad(created.getUTCMinutes())}${pad(created.getUTCSeconds())}Z`;
  const info = add(`<< /Title ${pdfString(sheets[0]?.title ?? "")} /Producer (Home 3D) /CreationDate (${date}) >>`);
  // every character is below 256: one byte each, so string positions are byte offsets
  let file = "%PDF-1.4\n%âãÏÓ\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(file.length);
    file += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  file += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(file.length);
  for (let i = 0; i < file.length; i++) bytes[i] = file.charCodeAt(i) & 255;
  return bytes;
}
