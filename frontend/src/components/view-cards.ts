// The hands of the 3D view's glass cards (#758-#763): what a click does, which card is in use, where each hangs
// (holo-place.ts) and what is open over the view (view-windows.ts). One rule for every kind of card, also in docs/guide.md:
//   - A click, a tap or Enter on a card always does something one can see: it opens the card large; a
//     bin, mailbox or plant shows what it knows.
//   - The buttons on a card do what they say. On a touch screen with the panel's bar the cards are small signs: their
//     buttons are in the large view.
//   - The pointer alone changes nothing.
// A lazy chunk that loads beside the 3D bundle: the 3D view's own chunk carries only what a first picture needs.

import { zoomKey } from "../card-state.ts";
import { cardRests } from "../card-rests.ts";
export { keepTapClick } from "../room-tap.ts";
export { addHoloLook } from "./holo-look.ts";
import { speakerPairs } from "../speaker-pairs.ts";
import { quietTaps, tapOutside } from "../tap-outside.ts";
import { groupPlace, tvInfo, tvPresses, tvText, tvWatched, type TvInfo } from "../tv-remote.ts";
import type { TvGroup } from "../media-groups.ts";
import { mediaCard, type MediaNow } from "./media-card.ts";
import type { HomeAssistant } from "../types.ts";
import type { GrowFrom } from "../sheet-frame.ts";
import { type Box, HoloPlacer, type PlacedCard } from "./holo-place.ts";
import { partsOf, zonesOf, type Building } from "../model.ts";
import { ViewWindows, type ViewWindow } from "./view-windows.ts";

interface Card {
  kind: string;
  rule?: string;
  w: number | null;
  name: string;
  /** Chosen to show whatever the device does (#842). */
  always?: boolean;
  tag?: boolean;
  module?: never;
  media?: MediaNow;
  printer?: { camera: string | null; phase?: string };
  car?: { charging: boolean; climateOn: boolean | null };
  bin?: { icon: unknown; lines: { id?: string }[] };
}

/** What this part uses of the 3D view (view3d.ts). */
export interface CardsView extends HTMLElement {
  readonly renderRoot: ShadowRoot;
  readonly bar: boolean;
  /** What the panel lays over the view: its bar and the room's panel. */
  readonly overView: (() => Iterable<Element | null | undefined>) | null;
  readonly viewer: { invalidate(): void; pinsAgain?(): void; onStage?(floorId: string, points: [number, number, number][]): [number, number][] | null } | null;
  readonly building: Building | null;
  readonly free: { top: number; right: number; bottom: number; left: number } | null;
  readonly _holos: Card[];
  readonly minCardWatts: number;
  _zoomSlot: string | null;
  _menu: unknown;
  _gangMenu: unknown;
  _popup: { hover?: boolean } | null;
  _binInfo: unknown;
  _rackView: unknown;
  _sheet: unknown;
  _zoom: string | null;
  _cardsMenu: boolean;
  _central: boolean;
  readonly roomId: string | null;
  _viewsEdit: boolean;
  _energySheet: boolean;
  _scenesOpen: boolean;
  _choose: boolean;
  readonly _phoneStage: boolean;
  _through: unknown;
  /** The TV or speaker whose card a tap brought (#833). */
  _asked: string | null;
  /** Players whose card was put away while they play: until the next time. */
  readonly mediaQuiet: Set<string>;
  readonly hass: HomeAssistant;
  readonly ro: boolean;
  readonly locked: boolean;
  readonly plan2d: boolean;
  readonly _low: boolean;
  /** Where the card is that the large controls grow out of (sheet-frame.ts). */
  growFrom: GrowFrom | null;
  readonly tvHidden: ReadonlySet<string>;
  readonly tvOf: ReadonlyMap<string, TvGroup>;
  readonly pairOf: ReadonlyMap<string, { ids: string[] }>;
  readonly twinOf: ReadonlyMap<string, string>;
  setCards(keys: readonly string[], on: boolean): void;
  whereIs(id: string): unknown;
  openDevice(id: string): void;
  tvPower(id: string): void;
  now(): number;
  /** Looks at the devices again, though no state changed. */
  look(): void;
  hideCard(index: number): void;
  cameraWall: boolean;
  live: unknown;
  zoomTo(card: Card | null): void;
  loadSolarMore(): unknown;
  tagTap(id: string, x: number, y: number): void;
  endThrough(): void;
  requestUpdate(): void;
}

/** The windows that hang on a device: they are kept inside the free space. */
const HUNG = "fp3d-device-popup, .fp3d-gang-menu, .fp3d-bin-info";
const CONTROL = "button, input, select, a, label";

/** A card is drawn at least this large, however far away the house is: it is there to be read (#799). Its texts are 14 px and more. */
const READABLE = 0.86;

/** Whether a finger is what this device is used with. */
export const touchFirst = (): boolean => typeof matchMedia === "function" && !matchMedia("(hover: hover) and (pointer: fine)").matches;

export class ViewCards {
  readonly placer: HoloPlacer;
  /** The corners of the open room, floor and wall tops, of the plan they were read from. */
  private corners: { id: string; plan: Building; floorId: string; points: [number, number, number][] } | null = null;
  readonly windows: ViewWindows;
  private readonly view: CardsView;
  private readonly stage: HTMLElement;

  constructor(view: CardsView) {
    this.view = view;
    const v = view;
    this.stage = v.renderRoot.querySelector<HTMLElement>(".fp3d-stage")!;
    this.placer = new HoloPlacer({
      root: () => v.renderRoot,
      cards: () => v._holos.map((c, i): PlacedCard => ({ key: c.kind === "bin" ? `bin|${c.name}|${i}` : zoomKey(c), tag: c.kind === "bin", sign: !!c.bin?.icon, near: !!c.media, off: !c.media?.asked && !c.always && ((c.kind === "device" && (c.w ?? 0) < v.minCardWatts) || v._phoneStage || cardRests(c)) })),
      over: () => [...v.renderRoot.querySelectorAll(":is(.fp3d-clock, .fp3d-clockrow, .fp3d-corner > *, .fp3d-thumbs):not([data-away]), fp3d-alert-row, .fp3d-hh, .fp3d-legend"), ...(v.renderRoot.querySelector("fp3d-room-strip")?.shadowRoot?.querySelectorAll(".row > *") ?? []), ...[...(v.overView?.() ?? [])].filter((e): e is Element => !!e).map((e) => (e as { renderRoot?: ParentNode }).renderRoot?.querySelector?.(".fp3d-rp") ?? e)],
      // a dashboard card has its energy tiles along the top
      top: () => (v.bar ? 0 : 60),
      free: () => v.free,
      least: () => READABLE,
      room: () => this.room(),
      corners: () => this.onStage(),
      frame: () => v.viewer?.invalidate(),
      moved: () => v.viewer?.pinsAgain?.(),
    });
    const flag = (prop: "_menu" | "_gangMenu" | "_binInfo" | "_rackView" | "_sheet" | "_cardsMenu" | "_central" | "_viewsEdit" | "_scenesOpen" | "_choose" | "_energySheet"): ViewWindow => ({
      prop,
      open: () => !!v[prop],
      close: () => ((v as unknown as Record<string, unknown>)[prop] = typeof v[prop] === "boolean" ? false : null),
    });
    this.windows = new ViewWindows(
      v,
      [
        flag("_menu"),
        flag("_gangMenu"),
        { prop: "_popup", open: () => !!v._popup && !v._popup.hover, close: () => (v._popup = null) },
        flag("_binInfo"),
        flag("_rackView"),
        flag("_sheet"),
        flag("_cardsMenu"),
        flag("_central"),
        flag("_viewsEdit"),
        flag("_choose"),
        flag("_scenesOpen"),
        flag("_energySheet"),
        { prop: "_zoom", open: () => !!v._zoom, close: () => v.zoomTo(null) },
      ],
      [
        { prop: "cameraWall", open: () => v.cameraWall, close: () => v.dispatchEvent(new CustomEvent("camera-wall-close", { bubbles: true, composed: true })) },
        { prop: "_through", open: () => !!v._through, close: () => v.endThrough() },
      ],
    );
    this.windows.last = { prop: "_asked", open: () => !!v._asked, close: () => (v._asked = null) };
    tvPresses.add(this.onPress);
    this.stage.addEventListener("click", this.onClick, true);
    this.stage.addEventListener("pointerover", this.onUse);
    this.stage.addEventListener("pointerleave", this.onUse);
    this.stage.addEventListener("focusin", this.onUse);
    this.stage.addEventListener("focusout", this.onUse);
  }

  dispose(): void {
    this.stage.removeEventListener("click", this.onClick, true);
    for (const type of ["pointerover", "pointerleave", "focusin", "focusout"]) this.stage.removeEventListener(type, this.onUse);
    tvPresses.delete(this.onPress);
    this.release?.();
    this.windows.dispose();
    this.placer.dispose();
  }

  // --- the card of a TV or a speaker (#830, #833) ---

  readonly pairs = speakerPairs;
  private release: (() => void) | null = null;
  /** Whose card is registered for a tap outside, and who had the focus before it came. */
  private open: string | null = null;
  private back: HTMLElement | null = null;

  /** The element of a player's card in the picture. */
  private mediaEl(id: string): HTMLElement | null {
    const i = this.view._holos.findIndex((c) => this.standsFor(c, id));
    return i < 0 ? null : this.stage.querySelector<HTMLElement>(`.fp3d-holo[data-holo="${i}"]`);
  }

  /** Whether a card is that of this player, of its TV or of its pair. */
  private standsFor(c: Card, id: string): boolean {
    const one = this.view.twinOf.get(id) ?? id;
    return !!c.media && (c.media.ids.includes(one) || !!this.view.tvOf.get(one)?.ids.includes(c.media.id));
  }

  /** What a TV of the plan is and shows, asked of all its players, with its words: for its card, its icon and its row (#833). */
  told(hass: HomeAssistant, g: TvGroup): TvInfo & { text: string } {
    const v = this.view;
    const tv = tvInfo(hass, groupPlace(g, v.tvOf.values()), v.now(), v.ro);
    return { ...tv, text: tvText(hass, tv) };
  }

  /** The entities that say it: more than stand in the plan. */
  asks(hass: HomeAssistant, g: TvGroup): string[] {
    return tvWatched(hass, groupPlace(g, this.view.tvOf.values()));
  }

  private readonly onPress = (): void => this.view.look();

  media(now: MediaNow, name: string, index: number) {
    const v = this.view;
    const group = v.tvOf.get(now.id);
    const close = () => {
      quietTaps();
      if (!now.asked) return v.hideCard(index);
      // it goes, and does not come back by itself because it plays
      now.ids.forEach((id) => v.mediaQuiet.add(id));
      v._asked = null;
    };
    return mediaCard({ hass: v.hass, now, tv: group ? this.told(v.hass, group) : null, name, index, locked: v.locked, plain: v._low, close: v.ro ? null : close, power: () => v.tvPower(now.id), again: () => v.requestUpdate() });
  }

  /** A tap on a TV or a speaker: its card, whatever it does. False: its controls are to open at once (its card is there). */
  ask(id: string): boolean {
    const v = this.view;
    if (v.ro || v.plan2d || !v.whereIs(id)) return false;
    // closed by hand: the tap on the device is the way back to its card (#799)
    const all = [id, ...((v.tvOf.get(id) ?? v.pairOf.get(id))?.ids ?? [])];
    if (all.some((k) => v.tvHidden.has(k))) v.setCards(all, true);
    const card = v._holos.find((c) => this.standsFor(c, id));
    const el = card && this.mediaEl(id);
    if (card && (card.media!.asked || (el && !el.hidden))) return this.enlarge(card.media!), true;
    this.back = (v.renderRoot.activeElement as HTMLElement | null) ?? null;
    v._asked = id;
    return true;
  }

  /** The large controls, out of the card. */
  enlarge(now: MediaNow): void {
    const rect = () => {
      const r = this.mediaEl(now.id)?.getBoundingClientRect();
      return r?.width ? r : null;
    };
    // (its place is read now: while the controls are open the card is not drawn)
    this.view.growFrom = { start: rect(), now: rect };
    this.view.openDevice(now.id);
  }

  /** After a render: a new card takes the focus and closes by a tap beside it; one that went gives the focus back. */
  private watchAsked(): void {
    const v = this.view;
    if (!v._menu && !v._zoom) v.growFrom = null;
    if (this.open === v._asked) return;
    this.open = v._asked;
    this.release?.();
    this.release = null;
    if (!this.open) {
      const to = this.back;
      this.back = null;
      if (to?.isConnected && !v._menu && !v._zoom) requestAnimationFrame(() => to.focus({ preventScroll: true }));
      return;
    }
    const id = this.open;
    this.release = tapOutside(
      () => this.mediaEl(id),
      () => (v._asked = null),
    );
    requestAnimationFrame(() => requestAnimationFrame(() => v._asked === id && [".fp3d-mc-main", ".fp3d-mc-text"].map((c) => this.mediaEl(id)?.querySelector<HTMLElement>(c)).find((el) => el)?.focus({ preventScroll: true })));
  }

  /** Before every render of the view: a window that opens closes the other in the same render, so that Back knows one. */
  willUpdate(changed: ReadonlyMap<PropertyKey, unknown>): void {
    const v = this.view;
    const moved = ["roomId", "floorId"].some((k) => changed.has(k) && !changed.has("_asked"));
    const opened = this.windows.changed(changed);
    // the card stays behind its own controls; anything else that opens, another room or floor ends it
    if (v._asked && (moved || (opened && !this.controls()))) v._asked = null;
    if (opened) {
      if (this.view._popup?.hover) this.view._popup = null;
      this.view.dispatchEvent(new CustomEvent("window-open", { bubbles: true, composed: true }));
    }
  }

  /** After every render of the view. */
  updated(): void {
    this.watchAsked();
    this.placer.drawn();
    this.placer.keep(this.stage.querySelector<HTMLElement>(HUNG));
  }

  /** Whether what is open are the controls of the card that a tap brought. */
  private controls(): boolean {
    const v = this.view;
    const id = v._zoom?.startsWith("tv|") ? v._zoom.slice(3) : (v._menu as { entity?: string } | null)?.entity;
    return !!id && v._holos.some((c) => c.media?.asked && this.standsFor(c, id));
  }

  /** Whether a camera's floating picture may come now: not over an open window, nor beside a card that shows the camera. */
  previewFor(camera: string): boolean {
    if (this.windows.any) return false;
    return !this.view._holos.some((c, i) => c.printer?.camera === camera && this.stage.querySelector<HTMLElement>(`.fp3d-holo[data-holo="${i}"]`)?.hidden === false);
  }

  /** The open room on the stage, as the camera sees it now. */
  private room(): Box | null {
    const at = this.onStage();
    if (!at?.length) return null;
    const [xs, ys] = [at.map((p) => p[0]), at.map((p) => p[1])];
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }

  /** Its corners, floor and wall tops. */
  private onStage(): [number, number][] | null {
    const { roomId: id, building: plan, viewer } = this.view;
    if (!id || !plan) return null;
    if (this.corners?.id !== id || this.corners.plan !== plan) {
      const floor = plan.floors.find((f) => zonesOf(f).some((r) => r.id === id));
      const room = floor && zonesOf(floor).find((r) => r.id === id);
      if (!room) return null;
      const points = partsOf(floor, room).flatMap((r) => r.points.flatMap(([x, z]) => (r.outdoor ? [0] : [0, floor.height]).map((y): [number, number, number] => [x, y, z])));
      this.corners = { id, plan, floorId: floor.id, points };
    }
    return viewer?.onStage?.(this.corners.floorId, this.corners.points) ?? null;
  }

  /** The card of an event in the stage, with the elements on the way to it. */
  private at(e: Event): { card: Card; i: number; inside: Element[] } | null {
    const path = e.composedPath() as Element[];
    const n = path.findIndex((el) => el.classList?.contains("fp3d-holo"));
    const i = n < 0 ? NaN : Number((path[n] as HTMLElement).dataset.holo);
    const card = this.view._holos[i];
    return card ? { card, i, inside: path.slice(0, n) } : null;
  }

  private readonly onClick = (e: MouseEvent): void => {
    const v = this.view;
    const hit = this.at(e);
    if (!hit) return;
    const { card, i, inside } = hit;
    const of = (name: string) => (inside.find((el) => (el as HTMLElement).dataset?.[name]) as HTMLElement | undefined)?.dataset[name] ?? null;
    const take = () => (e.stopPropagation(), e.preventDefault());
    if (card.bin) {
      const id = of("tag") ?? card.bin.lines[0]?.id;
      if (!id) return;
      take();
      const p = this.placer.spot(i);
      return v.tagTap(id, p.x, p.y);
    }
    // the card's name is a button for the keyboard: it stands for the card
    const control = inside.some((el) => el.matches(CONTROL) && !el.classList.contains("fp3d-holo-htext"));
    if (control) return;
    take();
    v._zoomSlot = of("slot");
    v.zoomTo(card);
  };

  private readonly onUse = (e: Event): void => {
    // a finger does not rest on a card
    if ((e as PointerEvent).pointerType === "touch") return;
    if (e.type === "focusout") return this.placer.hold(null);
    const hit = this.at(e);
    if (e.type === "focusin" && !focusShown(e)) return;
    // what its third size shows is there when it is clicked
    if (hit?.card.kind === "main") void this.view.loadSolarMore();
    this.placer.hold(hit && !hit.card.bin ? zoomKey(hit.card) : null);
  };
}

/** Whether the focus came with the keyboard (a click leaves the focus on the card, which must follow the house again). */
function focusShown(e: Event): boolean {
  try {
    return (e.composedPath()[0] as Element).matches(":focus-visible");
  } catch {
    return false;
  }
}
