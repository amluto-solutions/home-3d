// The install link of the packs website (#725): `/home_3d?add=<owner>/<repo>/<commit>/<folder>`, `add` once per pack.
// This part is in the main bundle and only takes the link out of the address; the Extensions page reads it (pack-add.ts)
// and shows a preview. Nothing is fetched or installed for a link before that page is there, and nothing is installed
// without a tap on it.

/** Whether an address holds an install link. */
export function hasAddLink(search: string): boolean {
  return new URLSearchParams(search).has("add");
}

/** The address without its install link, everything else as it was. */
export function withoutAddLink(search: string): string {
  const rest = search
    .replace(/^\?/, "")
    .split("&")
    .filter((part) => part && !new URLSearchParams(part).has("add"));
  return rest.length ? `?${rest.join("&")}` : "";
}

/** Takes an install link out of the address bar (a reload or Back must not ask again) and returns its query; null: there is none. */
export function takeAddLink(): string | null {
  if (typeof location === "undefined" || !hasAddLink(location.search)) return null;
  const search = location.search;
  try {
    history.replaceState(history.state, "", `${location.pathname}${withoutAddLink(search)}${location.hash}`);
  } catch {
    // a sandboxed frame without history: the link stays in the address
  }
  return search;
}
