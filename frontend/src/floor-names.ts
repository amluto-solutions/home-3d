// Short names for the floors on the lift (#813): "Ground floor, First floor, Top floor" are "Ground, First, Top" there. What
// all names share at their start or end goes, in any language that writes it as a word of its own; "Erdgeschoss" stays.

export function shortFloorNames(names: readonly string[]): string[] {
  const words = names.map((n) => n.trim().split(/\s+/).filter(Boolean));
  if (names.length < 2) return names.map((n) => n.trim());
  const same = (at: number) => {
    const first = words[0]!.at(at)?.toLocaleLowerCase();
    return !!first && words.every((w) => w.length > 1 && w.at(at)?.toLocaleLowerCase() === first);
  };
  let out = words;
  if (same(-1)) out = words.map((w) => w.slice(0, -1));
  else if (same(0)) out = words.map((w) => w.slice(1));
  const short = out.map((w) => w.join(" "));
  // never two of one name, never none
  return new Set(short).size === names.length && short.every(Boolean) ? short.map((s) => s.charAt(0).toLocaleUpperCase() + s.slice(1)) : names.map((n) => n.trim());
}
