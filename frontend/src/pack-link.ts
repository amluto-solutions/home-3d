// The install link of the packs website (#725): `/home_3d?add=<owner>/<repo>/<commit>/<folder>`, `add` once per pack, and
// `only=<pack id>:<item id>,<item id>` for some items of a pack (#777).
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
    .filter((part) => part && !["add", "only"].includes([...new URLSearchParams(part).keys()][0]!));
  return rest.length ? `?${rest.join("&")}` : "";
}

/** Where this tab keeps a link that it took, and for how long it may come back. */
const KEPT = "home3d.add";
const KEPT_MS = 120_000;

/** Takes an install link out of the address bar (Back must not ask again) and returns its query; null: there is none. */
export function takeAddLink(): string | null {
  if (typeof location === "undefined" || !hasAddLink(location.search)) return null;
  const search = location.search;
  try {
    history.replaceState(history.state, "", `${location.pathname}${withoutAddLink(search)}${location.hash}`);
    sessionStorage.setItem(KEPT, `${Date.now()} ${search}`);
  } catch {
    // a sandboxed frame without history or storage: the link stays in the address, or is lost with a reload
  }
  return search;
}

/**
 * The link that this tab took just before it was loaded again; once. Home Assistant reloads the page by itself when its
 * service worker changes: at the first visit of a browser and after each update, often a second after the page opened.
 */
export function addLinkAfterReload(): string | null {
  try {
    const [at, search] = (sessionStorage.getItem(KEPT) ?? "").split(" ");
    dropAddLink();
    const again = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload";
    const age = Date.now() - Number(at);
    return again && search && age >= 0 && age < KEPT_MS && hasAddLink(search) ? search : null;
  } catch {
    return null;
  }
}

/** The packs were added or the preview was closed: a reload does not ask again. */
export function dropAddLink(): void {
  try {
    sessionStorage.removeItem(KEPT);
  } catch {
    // no storage: nothing is kept
  }
}
