// Where the things that float over the panel's picture stand (#820): the one place that decides it, at every size. The bar,
// the floors, a room's panel and the bar of the time travel have their fixed places (view-bar.ts, panel.ts); they and the
// safe areas are what the others keep clear of. In this order, each clear of all before it:
//
//   the corner at the top left (own values, the colour scale)
//   the list of floors: in the middle of its side
//   the clock with the weather: its own corner; in an open room beside the room's row, or at the top when both do not fit
//   the room's row: in the middle, or in what the clock leaves
//   a warning: at the top in the middle, below what stands there
//   the buttons of the maps (mesh, health, alarm, watering): the nearest free corner
//
// `placePart` and `stripRoom` are pure; `placeParts` measures and writes. The stylesheets hold the same places without
// it (a card on a dashboard has none of this), so nothing jumps while the page comes up.

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type Corner = "tl" | "tr" | "bl" | "br";

/** The picture, and what its edges are covered by (rows, a panel, a sheet). */
export interface Stage {
  w: number;
  h: number;
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface Place {
  corner: Corner;
  /** From the picture's edges at that corner. */
  x: number;
  y: number;
  box: Box;
}

export const EDGE = 12;
export const GAP = 8;
/** Another corner is as good as moving this far (px) up or down in the first one. */
const TURN = 64;
/** The colour scale needs this much. */
const LEAST = 170;

/**
 * A device's sheet or the styles beside the house (#820): `before` is what its sides were covered by, `now` what they are
 * with the sheet, where the list of floors rests. The house takes all that is left; where that is little it keeps its size
 * (`wide`, viewer/fit.ts) and moves to the middle of it, rather than being tiny.
 */
export function besideSheet(w: number, before: { left: number; right: number }, now: { left: number; right: number }): { left: number; right: number; wide?: number } {
  return w - now.left - now.right < w * 0.4 ? { ...now, wide: w - before.left - before.right } : now;
}

/** Half a pixel is no overlap: a part that was moved clear of another one must count as clear, whatever the fractions round to. */
const meets = (a: Box, b: Box, by = GAP, gap = by - 0.5): boolean => a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;

/** The best free place of a part of `w` × `h` in one of the corners `at` (the best one first); null: nowhere. */
export function placePart(s: Stage, taken: readonly Box[], w: number, h: number, at: readonly Corner[]): Place | null {
  let best: Place | null = null;
  let cost = Infinity;
  at.forEach((corner, i) => {
    const low = corner[0] === "b";
    const x = (corner[1] === "r" ? s.right : s.left) + EDGE;
    const left = corner[1] === "r" ? s.w - x - w : x;
    const start = low ? s.bottom + (s.bottom ? GAP : EDGE) : Math.max(s.top + GAP, 10);
    let y = start;
    let box: Box;
    for (;;) {
      box = { left, right: left + w, top: low ? s.h - y - h : y, bottom: low ? s.h - y : y + h };
      const hit = taken.filter((b) => meets(box, b));
      if (!hit.length) break;
      y = Math.max(...hit.map((b) => (low ? s.h - b.top : b.bottom))) + GAP;
    }
    const inside = left >= 0 && box.right <= s.w && box.top >= s.top && box.bottom <= s.h - s.bottom;
    const c = y - start + i * TURN;
    if (inside && c < cost) {
      cost = c;
      best = { corner, x, y, box };
    }
  });
  return best;
}

/** What a row of `need` px in the middle has to leave free at its left and right so that it stands beside `other`; null: they do not fit. */
export function stripRoom(s: Stage, need: number, other: Box | null): { left: number; right: number } | null {
  const from = s.left;
  const to = s.w - s.right;
  if (!other) return { left: 0, right: 0 };
  const mid = (from + to) / 2;
  if (mid + need / 2 + GAP <= other.left || mid - need / 2 - GAP >= other.right) return { left: 0, right: 0 };
  const after = other.left - GAP - from;
  const before = to - other.right - GAP;
  if (Math.max(after, before) < need + EDGE) return null;
  return after >= before ? { left: 0, right: to - other.left + GAP } : { left: other.right + GAP - from, right: 0 };
}

/** How far down a line at the top has to go from `box` to be clear of `taken`. */
export function lineDown(box: Box, taken: readonly Box[]): number {
  let down = 0;
  for (;;) {
    const at = { ...box, top: box.top + down, bottom: box.bottom + down };
    const hit = taken.filter((b) => meets(at, b));
    if (!hit.length) return down;
    down = Math.max(...hit.map((b) => b.bottom)) + GAP - box.top;
  }
}

/** The list of floors between `left` and `right`: in the middle of the picture, or as near to it as what stands above lets it; and how tall it may be. */
export function listSpan(s: Stage, taken: readonly Box[], left: number, right: number, h: number): { mid: number; max: number } {
  const above = taken.filter((b) => b.left < right + GAP && b.right > left - GAP && b.top < s.h / 3).map((b) => b.bottom);
  const from = Math.max(s.top, ...above) + GAP;
  const to = s.h - s.bottom - GAP;
  const max = Math.max(0, Math.round(to - from));
  const half = Math.min(h, max) / 2;
  return { mid: Math.round(Math.min(to - half, Math.max(from + half, (s.top + s.h - s.bottom) / 2))), max };
}

/** The corners, `own` first; then the one beside it, the one over or under it, the last. */
export function cornersFrom(own: Corner): Corner[] {
  const y = own[0] as "t" | "b";
  const x = own[1] as "l" | "r";
  const side = x === "l" ? "r" : "l";
  const over = y === "t" ? "b" : "t";
  return [own, `${y}${side}`, `${over}${x}`, `${over}${side}`];
}

/** The buttons of the maps; their first corner is the lower right one. */
const DOCKS = "fp3d-health-panel, fp3d-mesh-panel, fp3d-alarm-panel, fp3d-irrigation-panel";

export interface PlaceInput {
  /** The 3D view. */
  view: HTMLElement;
  stage: Stage;
  /** What else stands over the picture: the floors, the clock of the time travel. */
  taken: readonly Element[];
  /** A menu, a sheet or a dialog is open: the clock, the weather and the scale have a rest. */
  menu: boolean;
  /** The past is shown: it has its own clock. */
  past: boolean;
  /** The bar's open menu: what it would cut has a rest. */
  sheet?: Element | null;
}

const seen = (r: DOMRect | undefined | null): r is DOMRect => !!r && r.width > 0 && r.height > 0;

/** Gives everything its place. Hands back the elements whose size matters, for the caller's observer. */
export function placeParts({ view, stage, taken, menu, past, sheet }: PlaceInput): Element[] {
  const root = view.shadowRoot;
  if (!root) return [];
  const base = view.getBoundingClientRect();
  const box = (r: DOMRect): Box => ({ left: r.left - base.left, top: r.top - base.top, right: r.right - base.left, bottom: r.bottom - base.top });
  const all: Box[] = taken.flatMap((e) => {
    const r = e.getBoundingClientRect();
    return seen(r) ? [box(r)] : [];
  });
  const watch: Element[] = [...taken];
  const lid = sheet?.getBoundingClientRect();
  const under = (b: Box) => seen(lid) && meets(b, box(lid), 0);

  const corner = root.querySelector<HTMLElement>(".fp3d-corner");
  const clock = root.querySelector<HTMLElement>(".fp3d-clockrow, .fp3d-clock:not(.fp3d-clockrow > *)");
  const tile = clock?.querySelector<HTMLElement & { pos?: string }>("fp3d-weather-tile");
  const scale = root.querySelector<HTMLElement>("fp3d-heat-scale");
  // the forecast is a menu of the clock itself
  const forecast = !!tile?.shadowRoot?.querySelector(".pop");
  const rest = (el: HTMLElement | null | undefined, away: boolean) => el && el.toggleAttribute("data-away", away);
  rest(clock, past || (menu && !forecast));
  rest(scale, menu);
  // the row at the top goes and comes whole: the cheap rate and the own chips with the clock
  rest(corner, menu && !forecast);
  for (const e of taken) if (e instanceof HTMLElement) rest(e, under(box(e.getBoundingClientRect())));
  if (corner) {
    // the floors of a phone and the time of the past are there before it
    const was = parseFloat(corner.style.marginTop) || 0;
    const own = [...corner.children].flatMap((e) => {
      watch.push(e);
      const r = e.getBoundingClientRect();
      if (!seen(r) || e.hasAttribute("data-away")) return [];
      const b = box(r);
      const home = { ...b, top: b.top - was, bottom: b.bottom - was };
      if (e === scale) {
        // beside the floors, not under them, while there is room for it
        const plate = scale.shadowRoot?.querySelector(".plate")?.getBoundingClientRect();
        const wide = scale.hasAttribute("tight") ? Number(scale.dataset.wide) : (plate?.width ?? r.width);
        scale.dataset.wide = `${wide}`;
        const beside = Math.min(...all.filter((o) => o.top < home.bottom + GAP && home.top < o.bottom + GAP).map((o) => o.left)) - GAP - home.left;
        const tight = beside >= LEAST && beside < wide;
        scale.toggleAttribute("tight", tight);
        scale.style.maxWidth = tight ? `${beside}px` : "";
        home.right = home.left + (tight ? beside : wide);
      }
      return [home];
    });
    const down = Math.max(0, ...own.map((b) => lineDown(b, all)));
    if (down !== was) corner.style.marginTop = `${down}px`;
    all.push(...own.map((b) => ({ ...b, top: b.top + down, bottom: b.bottom + down })));
  }
  for (const e of root.querySelectorAll(".fp3d-vnav")) {
    const r = e.getBoundingClientRect();
    if (seen(r)) all.push(box(r));
  }
  const list = root.querySelector<HTMLElement>(".fp3d-thumbs");
  let floors: Box | null = null;
  if (list) {
    watch.push(list, ...list.children);
    rest(list, menu);
    const r = list.getBoundingClientRect();
    if (seen(r)) {
      const b = box(r);
      const span = listSpan(stage, all, b.left, b.right, list.scrollHeight);
      view.style.setProperty("--fp3d-list-y", `${span.mid}px`);
      view.style.setProperty("--fp3d-list-h", `${span.max}px`);
      const h = Math.min(span.max, list.scrollHeight);
      floors = { ...b, top: span.mid - h / 2, bottom: span.mid + h / 2 };
      all.push(floors);
    }
  }

  const strip = root.querySelector<HTMLElement>("fp3d-room-strip");
  const row = strip?.shadowRoot?.querySelector<HTMLElement>(".row");
  const parts = row ? [...row.children].map((e) => e.getBoundingClientRect()).filter(seen) : [];
  const need = parts.length ? Math.max(...parts.map((r) => r.right)) - Math.min(...parts.map((r) => r.left)) : 0;
  if (strip) watch.push(strip);
  if (row) watch.push(...row.children);
  const line = parts.length ? { left: stage.left, right: stage.w - stage.right, top: Math.min(...parts.map((r) => r.top)) - base.top, bottom: Math.max(...parts.map((r) => r.bottom)) - base.top } : null;
  let room: { left: number; right: number } | null = { left: 0, right: 0 };
  // where the picture is low the list of floors comes down to the row: the row stands beside it
  const hall = { ...stage };
  if (line && floors && !menu && meets(floors, { ...line, left: 0, right: stage.w })) {
    if (floors.left < stage.w / 2) hall.left = Math.max(hall.left, floors.right + GAP);
    else hall.right = Math.max(hall.right, stage.w - floors.left + GAP);
  }

  if (clock && !past && clock.parentElement !== corner) {
    watch.push(clock);
    const own = (/fp3d-clock-(tl|tr|bl|br)/.exec(clock.className)?.[1] ?? "br") as Corner;
    const { offsetWidth: w, offsetHeight: h } = clock;
    // the corner at the top left is the scale's and the own values'
    let at = w ? placePart(stage, all, w, h, own === "bl" ? ["bl", "br", "tr"] : [own, "tr", "bl"]) : null;
    if (at && line) {
      room = at.corner[0] === "b" ? stripRoom(hall, need, at.box) : null;
      if (!room) at = placePart(stage, [...all, line], w, h, ["tr"]);
    }
    rest(clock, (menu && !forecast) || (w > 0 && !at));
    if (at) {
      const { corner: c, x, y } = at;
      clock.style.inset = `${c[0] === "t" ? `${y}px` : "auto"} ${c[1] === "r" ? `${x}px` : "auto"} ${c[0] === "b" ? `${y}px` : "auto"} ${c[1] === "l" ? `${x}px` : "auto"}`;
      if (tile) tile.pos = c;
      all.push(at.box);
    }
  }
  // (the stylesheet may hold it off a room's panel already)
  const own = strip ? box(strip.getBoundingClientRect()) : { left: 0, right: stage.w };
  view.style.setProperty("--fp3d-strip-l", `${Math.max(0, hall.left + (room?.left ?? 0) - own.left)}px`);
  view.style.setProperty("--fp3d-strip-r", `${Math.max(0, hall.right + (room?.right ?? 0) - (stage.w - own.right))}px`);
  if (line) {
    all.push(line);
    // a room's panel from the foot has its name and its ways itself
    rest(strip, line.bottom > stage.h - stage.bottom + 1 || under({ ...line, right: Math.max(...parts.map((r) => r.right)) - base.left }));
  }

  const alert = root.querySelector<HTMLElement>("fp3d-alert-row");
  if (alert) {
    watch.push(alert);
    const r = alert.getBoundingClientRect();
    if (seen(r)) {
      const was = parseFloat(view.style.getPropertyValue("--fp3d-alert-y")) || 0;
      const b = box(r);
      const home = { ...b, top: b.top - was, bottom: b.bottom - was };
      const down = lineDown(home, all);
      view.style.setProperty("--fp3d-alert-y", `${down}px`);
      all.push({ ...home, top: home.top + down, bottom: home.bottom + down });
    }
  }

  for (const dock of root.querySelectorAll<HTMLElement>(DOCKS)) {
    const chip = dock.shadowRoot?.querySelector<HTMLElement>(".chip");
    if (!chip?.offsetWidth) continue;
    watch.push(chip);
    const at = placePart(stage, all, chip.offsetWidth, chip.offsetHeight, cornersFrom("br"));
    if (!at) continue;
    const { corner: c, x, y } = at;
    const low = c[0] === "b";
    const right = c[1] === "r";
    dock.style.setProperty("--dock", `${low ? "auto" : `${y}px`} ${right ? `${x}px` : "auto"} ${low ? `${y}px` : "auto"} ${right ? "auto" : `${x}px`}`);
    // what is left above or below for the card that opens from it (#864)
    dock.style.setProperty("--dock-y", `${y}px`);
    rest(dock, under(at.box));
    dock.style.setProperty("--dock-way", low ? "column-reverse" : "column");
    dock.style.setProperty("--dock-side", right ? "flex-end" : "flex-start");
    all.push(at.box);
  }
  return watch;
}
