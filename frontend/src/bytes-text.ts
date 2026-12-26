/** A size for people (#240): 900 B, 42 KB, 1.3 MB (1 KB = 1,024 bytes). */
export function bytesText(bytes: number, lang?: string): string {
  const unit = bytes < 1024 ? [bytes, "B"] : bytes < 1024 * 1024 ? [bytes / 1024, "KB"] : [bytes / 1024 / 1024, "MB"];
  const n = unit[0] as number;
  return `${new Intl.NumberFormat(lang, { maximumFractionDigits: n < 10 && unit[1] !== "B" ? 1 : 0 }).format(n)} ${unit[1]}`;
}
