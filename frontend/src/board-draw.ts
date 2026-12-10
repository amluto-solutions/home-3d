/**
 * Boards (#628), the part that loads with the first board: the lines of a calendar or a to-do list, their layout, the
 * picture they are drawn into and the reads that keep them current (board.ts says what a board is).
 */
import { BOARD_LONG_SIDE, BOARD_MAX, BOARD_MIN_GAP_MS, BOARD_REFRESH_MS, BOARD_TICK_MS } from "./board.ts";
import { formatTime, type TimeStyle } from "./time-text.ts";
import type { HomeAssistant } from "./types.ts";

/** A board's picture size for a screen of this shape (width / height): the long side BOARD_LONG_SIDE, the short one at least 96. */
export function boardCanvasSize(aspect: number): { w: number; h: number } {
  const a = Math.min(4, Math.max(0.25, Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9));
  return a >= 1 ? { w: BOARD_LONG_SIDE, h: Math.max(96, Math.round(BOARD_LONG_SIDE / a)) } : { w: Math.max(96, Math.round(BOARD_LONG_SIDE * a)), h: BOARD_LONG_SIDE };
}

/** One line of a board: a day's heading, an entry (with its time), or a note ("Nothing planned", "+3 more"). */
export interface BoardRow {
  kind: "day" | "item" | "note";
  text: string;
  /** An entry's time ("09:30", or the all-day word). */
  time?: string;
}

/** The words a board uses, in the user's language. */
export interface BoardTexts {
  today: string;
  tomorrow: string;
  allDay: string;
  nothing: string;
  allDone: string;
  more: (n: number) => string;
}

/** A calendar entry from Home Assistant's REST API (`GET /api/calendars/<id>?start&end`). */
export interface BoardEvent {
  summary?: string;
  start?: { date?: string; dateTime?: string } | string;
  end?: { date?: string; dateTime?: string } | string;
}

/** A to-do item from `todo/item/list`. */
export interface BoardTodo {
  summary?: string;
  status?: string;
  due?: string | null;
}

function moment(t: BoardEvent["start"]): { at: Date; allDay: boolean } | null {
  const raw = typeof t === "string" ? t : (t?.dateTime ?? t?.date);
  if (!raw) return null;
  // an all-day "2026-12-10" is a local day, not UTC midnight
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const at = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(raw);
  return Number.isNaN(at.getTime()) ? null : { at, allDay: !!m };
}

function midnight(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

/** The days a calendar board covers: today and the six days after it. */
export const BOARD_DAYS = 7;

/**
 * A calendar's lines: its entries from now to the end of the week, by day, each day under its heading ("Today",
 * "Tomorrow", "Saturday, 12 Dec"); an entry that has ended is gone, one that began before today and still runs stands
 * under today. All-day entries come first in a day; times in the user's 12 or 24 hours. Without entries one note.
 */
export function agendaRows(events: readonly BoardEvent[], now: Date, texts: BoardTexts, style: TimeStyle = { h12: false }): BoardRow[] {
  const today = midnight(now);
  const end = addDays(today, BOARD_DAYS);
  const lang = style.language?.replace("_", "-");
  // the hours as the user has them in Home Assistant (12 or 24)
  const time = (d: Date) => formatTime(d, style);
  const list = events
    .map((e) => {
      const s = moment(e.start);
      const en = moment(e.end);
      return { summary: String(e.summary ?? "").trim(), s, en };
    })
    .filter((e) => e.summary && e.s && e.s.at < end && (e.en ? e.en.at > now : e.s.allDay ? addDays(e.s.at, 1) > now : e.s.at >= now))
    .map((e) => ({ ...e, day: e.s!.at < today ? today : midnight(e.s!.at) }))
    .sort((a, b) => a.day.getTime() - b.day.getTime() || Number(b.s!.allDay) - Number(a.s!.allDay) || a.s!.at.getTime() - b.s!.at.getTime() || a.summary.localeCompare(b.summary));
  if (!list.length) return [{ kind: "note", text: texts.nothing }];
  const rows: BoardRow[] = [];
  let shown = -1;
  for (const e of list) {
    if (e.day.getTime() !== shown) {
      shown = e.day.getTime();
      const n = Math.round((shown - today.getTime()) / 86_400_000);
      const text = n === 0 ? texts.today : n === 1 ? texts.tomorrow : e.day.toLocaleDateString(lang || undefined, { weekday: "long", day: "numeric", month: "short" });
      rows.push({ kind: "day", text });
    }
    // an entry that started before today shows as all day
    rows.push({ kind: "item", text: e.summary, time: e.s!.allDay || e.s!.at < today ? texts.allDay : time(e.s!.at) });
  }
  return rows;
}

/** A to-do list's lines: its open items in the list's order (done ones are left out); without any one note. */
export function todoRows(items: readonly BoardTodo[], texts: BoardTexts): BoardRow[] {
  const open = items.filter((it) => it.status !== "completed" && String(it.summary ?? "").trim());
  if (!open.length) return [{ kind: "note", text: texts.allDone }];
  return open.map((it) => ({ kind: "item", text: String(it.summary).trim() }));
}

/**
 * The lines that fit `capacity` rows: all of them when they fit, else as many as fit with a last note "+N more" (N the
 * entries left out). A day's heading never stands last without an entry under it.
 */
export function fitRows(rows: readonly BoardRow[], capacity: number, texts: Pick<BoardTexts, "more">): BoardRow[] {
  const cap = Math.max(1, Math.floor(capacity));
  if (rows.length <= cap) return [...rows];
  const kept = rows.slice(0, Math.max(0, cap - 1));
  while (kept.length && kept[kept.length - 1].kind === "day") kept.pop();
  const left = rows.slice(kept.length).filter((r) => r.kind === "item").length;
  return [...kept, { kind: "note", text: texts.more(left) }];
}

/** Sizes of a board's text for a picture of w × h pixels: a title, then rows of one line each. */
export interface BoardLayout {
  pad: number;
  font: number;
  line: number;
  title: number;
  capacity: number;
}

/**
 * The text sizes for a picture: about 9 rows on a landscape screen, more on a portrait one, never under 16 px (which
 * the screen would blur); the title one and a half times the rows' size.
 */
export function boardLayout(w: number, h: number): BoardLayout {
  const short = Math.min(w, h);
  const pad = Math.round(short * 0.06);
  const font = Math.max(16, Math.min(44, Math.round(Math.min(h / 13, w / 18))));
  const line = Math.round(font * 1.4);
  const title = Math.round(font * 1.5);
  const capacity = Math.max(1, Math.floor((h - pad * 2 - title * 1.5) / line));
  return { pad, font, line, title, capacity };
}

/** A text cut to fit `width` (by `measure`), ending in "…" when it was cut. */
export function clipText(text: string, width: number, measure: (s: string) => number): string {
  if (measure(text) <= width) return text;
  let lo = 0;
  let hi = text.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measure(text.slice(0, mid).trimEnd() + "…") <= width) lo = mid;
    else hi = mid - 1;
  }
  return lo ? text.slice(0, lo).trimEnd() + "…" : "…";
}

/** The refresh state of one calendar or list. */
export interface BoardFetch {
  /** The entity's state and last update when it was read. */
  sig: string;
  /** When it was read (ms). */
  at: number;
  /** A read is under way. */
  busy?: boolean;
}

/**
 * Whether a calendar or list is read now: never read yet; or its entity changed (a to-do added or done, an entry
 * starting) or BOARD_REFRESH_MS passed - but never during a read nor within BOARD_MIN_GAP_MS of the last one.
 */
export function boardDue(entry: BoardFetch | undefined, sig: string, now: number, every = BOARD_REFRESH_MS, gap = BOARD_MIN_GAP_MS): boolean {
  if (!entry) return true;
  if (entry.busy || now - entry.at < gap) return false;
  return entry.sig !== sig || now - entry.at >= every;
}

/** The colours of a board: a dark screen, a neon one or paper in a frame. */
export type BoardStyle = "screen" | "neon" | "paper";

const STYLE: Record<BoardStyle, { bg: string; text: string; dim: string; accent: string; rule: string }> = {
  screen: { bg: "#11161d", text: "#eef2f7", dim: "#9aa6b4", accent: "#6cb6ff", rule: "rgba(255,255,255,0.12)" },
  neon: { bg: "#04060c", text: "#e9fbff", dim: "#7fb9c9", accent: "#38e1ff", rule: "rgba(56,225,255,0.25)" },
  paper: { bg: "#f5f2ea", text: "#23262b", dim: "#6c6f75", accent: "#b23a3a", rule: "rgba(0,0,0,0.12)" },
};

const FONT = "'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

/** What a board's picture shows. */
export interface BoardPicture {
  source: "calendar" | "todo";
  title: string;
  rows: readonly BoardRow[];
  aspect: number;
  style: BoardStyle;
  texts: Pick<BoardTexts, "more">;
}

const pictures = new Map<string, string>();

/**
 * A board's picture as a data URL (null without a DOM): the title, a rule, then the rows that fit - a calendar's
 * times in a column of their own, a list's items each with an empty box. The same board gives the same URL, so the
 * screen keeps its texture until something on it changes.
 */
export function drawBoard(p: BoardPicture): string | null {
  const key = JSON.stringify([p.source, p.title, p.rows, Math.round(p.aspect * 100), p.style]);
  const hit = pictures.get(key);
  if (hit) return hit;
  if (typeof document === "undefined") return null;
  const { w: W, h: H } = boardCanvasSize(p.aspect);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const c = STYLE[p.style];
  const L = boardLayout(W, H);
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "middle";
  const neon = p.style === "neon";
  const glow = (on: boolean, color: string) => {
    ctx.shadowColor = on && neon ? color : "transparent";
    ctx.shadowBlur = on && neon ? L.font * 0.5 : 0;
  };
  // the title
  ctx.font = `600 ${L.title}px ${FONT}`;
  ctx.fillStyle = c.accent;
  glow(true, c.accent);
  const titleY = L.pad + L.title * 0.6;
  ctx.fillText(clipText(p.title, W - L.pad * 2, (s) => ctx.measureText(s).width), L.pad, titleY);
  glow(false, "");
  ctx.fillStyle = c.rule;
  ctx.fillRect(L.pad, Math.round(titleY + L.title * 0.65), W - L.pad * 2, Math.max(1, Math.round(L.font / 12)));
  // the rows
  const rows = fitRows(p.rows, L.capacity, p.texts);
  ctx.font = `400 ${L.font}px ${FONT}`;
  const timeW = p.source === "calendar" ? Math.max(...rows.map((r) => (r.time ? ctx.measureText(r.time).width : 0)), 0) : 0;
  let y = titleY + L.title * 0.9 + L.line * 0.5;
  for (const r of rows) {
    let x = L.pad;
    if (r.kind === "day") {
      ctx.font = `600 ${L.font}px ${FONT}`;
      ctx.fillStyle = c.accent;
      glow(true, c.accent);
      ctx.fillText(clipText(r.text, W - L.pad * 2, (s) => ctx.measureText(s).width), x, y);
      glow(false, "");
    } else if (r.kind === "note") {
      ctx.font = `italic 400 ${L.font}px ${FONT}`;
      ctx.fillStyle = c.dim;
      ctx.fillText(clipText(r.text, W - L.pad * 2, (s) => ctx.measureText(s).width), x, y);
    } else {
      ctx.font = `400 ${L.font}px ${FONT}`;
      if (p.source === "todo") {
        // an empty box to tick
        const s = Math.round(L.font * 0.72);
        ctx.strokeStyle = c.accent;
        ctx.lineWidth = Math.max(1.5, L.font / 14);
        glow(true, c.accent);
        ctx.strokeRect(x + 1, y - s / 2, s, s);
        glow(false, "");
        x += s + L.font * 0.6;
      } else if (timeW) {
        ctx.fillStyle = c.dim;
        ctx.fillText(r.time ?? "", x + L.font * 0.4, y);
        x += L.font * 0.4 + timeW + L.font * 0.8;
      }
      ctx.fillStyle = c.text;
      ctx.fillText(clipText(r.text, W - L.pad - x, (s) => ctx.measureText(s).width), x, y);
    }
    y += L.line;
  }
  const url = canvas.toDataURL("image/png");
  // a few dozen boards at most: forget the oldest beyond that
  if (pictures.size >= BOARD_MAX * 4) pictures.delete(pictures.keys().next().value!);
  pictures.set(key, url);
  return url;
}

/** A calendar's entries or a list's items as read. */
export type BoardData = { source: "calendar"; events: BoardEvent[] } | { source: "todo"; items: BoardTodo[] };

/** Reads one calendar (today and the coming week) or one to-do list. */
export async function fetchBoard(hass: HomeAssistant, entity: string, source: "calendar" | "todo", now = new Date()): Promise<BoardData> {
  if (source === "todo") {
    const res = await hass.callWS<{ items?: BoardTodo[] }>({ type: "todo/item/list", entity_id: entity });
    return { source, items: Array.isArray(res?.items) ? res.items : [] };
  }
  const api = (hass as unknown as { callApi?: <T>(method: string, path: string) => Promise<T> }).callApi;
  if (!api) return { source, events: [] };
  const start = midnight(now);
  const end = addDays(start, BOARD_DAYS);
  const events = await api.call(hass, "GET", `calendars/${entity}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`);
  return { source, events: Array.isArray(events) ? (events as BoardEvent[]) : [] };
}

/**
 * The calendars and lists the shown boards read: each read when boardDue says so, checked on every sync and once a
 * minute while boards are shown (the timer stops with the last board). A finished read calls `changed`.
 */
export class BoardFeed {
  private state = new Map<string, BoardFetch & { data?: BoardData }>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private wanted = new Map<string, "calendar" | "todo">();

  private readonly hass: () => HomeAssistant | undefined;
  private readonly changed: () => void;
  private readonly read: typeof fetchBoard;
  private readonly clock: () => number;

  constructor(hass: () => HomeAssistant | undefined, changed: () => void, read: typeof fetchBoard = fetchBoard, clock: () => number = Date.now) {
    this.hass = hass;
    this.changed = changed;
    this.read = read;
    this.clock = clock;
  }

  /** The calendars and lists shown now: each is read if due; others are forgotten. Starts or stops the timer. */
  show(wanted: ReadonlyMap<string, "calendar" | "todo">): void {
    this.wanted = new Map(wanted);
    for (const id of [...this.state.keys()]) if (!this.wanted.has(id)) this.state.delete(id);
    this.check();
    if (this.wanted.size && !this.timer) this.timer = setInterval(() => this.check(), BOARD_TICK_MS);
    else if (!this.wanted.size) this.stop();
  }

  /** What was read for an entity, if anything yet. */
  data(entity: string): BoardData | undefined {
    return this.state.get(entity)?.data;
  }

  /** Stops the timer and forgets everything. */
  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Reads every shown calendar or list that is due (none while the page is hidden). */
  check(): void {
    const hass = this.hass();
    if (!hass || (typeof document !== "undefined" && document.hidden)) return;
    const now = this.clock();
    for (const [id, source] of this.wanted) {
      const st = hass.states[id];
      if (!st) continue;
      const sig = `${st.state}|${st.last_updated ?? ""}`;
      const was = this.state.get(id);
      if (!boardDue(was, sig, now)) continue;
      const entry: BoardFetch & { data?: BoardData } = { sig, at: now, busy: true, data: was?.data };
      this.state.set(id, entry);
      this.read(hass, id, source, new Date(now)).then(
        (data) => {
          entry.busy = false;
          if (this.state.get(id) !== entry) return;
          // the same entries again: nothing to draw
          const same = !!entry.data && JSON.stringify(entry.data) === JSON.stringify(data);
          entry.data = data;
          if (!same) this.changed();
        },
        () => {
          // a calendar or list that cannot be read keeps what it showed; tried again after the gap
          entry.busy = false;
        },
      );
    }
  }
}
