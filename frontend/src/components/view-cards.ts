// The hands of the 3D view's glass cards (#758-#763): what a click does, which card is in use, where each hangs
// (holo-place.ts) and what is open over the view (view-windows.ts). One rule for every kind of card, also in docs/guide.md:
//   - A click, a tap or Enter on a card always does something one can see: it opens the card large. The solar card goes to
//     the next of its three sizes instead (on a phone it opens large, too); a bin, mailbox or plant shows what it knows.
//   - The buttons on a card do what they say. On a touch screen with the panel's bar the cards are small signs: their
//     buttons are in the large view.
//   - The pointer alone changes nothing.
// A lazy chunk that loads beside the 3D bundle: the 3D view's own chunk carries only what a first picture needs.

import { zoomKey } from "../card-state.ts";
import { HoloPlacer, type PlacedCard } from "./holo-place.ts";
import { ViewWindows, type ViewWindow } from "./view-windows.ts";

interface Card {
  kind: string;
  rule?: string;
  w: number | null;
  name: string;
  tag?: boolean;
  module?: never;
  printer?: { camera: string | null };
  bin?: { icon: unknown; lines: { id?: string }[] };
}

/** What this part uses of the 3D view (view3d.ts). */
export interface CardsView extends HTMLElement {
  readonly renderRoot: ShadowRoot;
  readonly bar: boolean;
  /** What the panel lays over the view: its bar and the room's panel. */
  readonly overView: (() => Iterable<Element | null | undefined>) | null;
  readonly viewer: { invalidate(): void } | null;
  readonly _holos: Card[];
  readonly _phoneStage: boolean;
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
  _viewsEdit: boolean;
  _wallBig: string | null;
  _through: unknown;
  cameraWall: boolean;
  live: unknown;
  zoomTo(card: Card | null): void;
  sizeStep(card: Card): unknown;
  loadSolarMore(): unknown;
  tagTap(id: string, x: number, y: number): void;
  endThrough(): void;
  requestUpdate(): void;
}

/** The windows that hang on a device: they are kept inside the free space. */
const HUNG = "fp3d-device-popup, fp3d-quick-menu, .fp3d-gang-menu, .fp3d-bin-info";
const CONTROL = "button, input, select, a, label";

/** Whether a finger is what this device is used with. */
export const touchFirst = (): boolean => typeof matchMedia === "function" && !matchMedia("(hover: hover) and (pointer: fine)").matches;

export class ViewCards {
  readonly placer: HoloPlacer;
  readonly windows: ViewWindows;
  private readonly view: CardsView;
  private readonly stage: HTMLElement;

  constructor(view: CardsView) {
    this.view = view;
    const v = view;
    this.stage = v.renderRoot.querySelector<HTMLElement>(".fp3d-stage")!;
    this.placer = new HoloPlacer({
      root: () => v.renderRoot,
      cards: () => v._holos.map((c, i): PlacedCard => ({ key: c.kind === "bin" ? `bin|${c.name}|${i}` : zoomKey(c), tag: c.kind === "bin", sign: !!c.bin?.icon, off: c.kind === "device" && (c.w ?? 0) < v.minCardWatts })),
      over: () => [...v.renderRoot.querySelectorAll(".fp3d-clock, .fp3d-corner > *, .fp3d-alerts, .fp3d-alert-banner, .fp3d-hh"), ...[...(v.overView?.() ?? [])].filter((e): e is Element => !!e)],
      // a dashboard card has its energy tiles along the top
      top: () => (v.bar ? 0 : 60),
      frame: () => v.viewer?.invalidate(),
    });
    const flag = (prop: "_menu" | "_gangMenu" | "_binInfo" | "_rackView" | "_sheet" | "_cardsMenu" | "_central" | "_viewsEdit"): ViewWindow => ({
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
        { prop: "_zoom", open: () => !!v._zoom, close: () => v.zoomTo(null) },
      ],
      [
        { prop: "_wallBig", open: () => v.cameraWall && !!v._wallBig, close: () => ((v._wallBig = null), (v.live = null)) },
        { prop: "cameraWall", open: () => v.cameraWall, close: () => v.dispatchEvent(new CustomEvent("camera-wall-close", { bubbles: true, composed: true })) },
        { prop: "_through", open: () => !!v._through, close: () => v.endThrough() },
      ],
    );
    this.stage.addEventListener("click", this.onClick, true);
    this.stage.addEventListener("pointerover", this.onUse);
    this.stage.addEventListener("pointerleave", this.onUse);
    this.stage.addEventListener("focusin", this.onUse);
    this.stage.addEventListener("focusout", this.onUse);
  }

  dispose(): void {
    this.stage.removeEventListener("click", this.onClick, true);
    for (const type of ["pointerover", "pointerleave", "focusin", "focusout"]) this.stage.removeEventListener(type, this.onUse);
    this.windows.dispose();
    this.placer.dispose();
  }

  /** Before every render of the view: a window that opens closes the other in the same render, so that Back knows one. */
  willUpdate(changed: ReadonlyMap<PropertyKey, unknown>): void {
    if (this.windows.changed(changed)) {
      if (this.view._popup?.hover) this.view._popup = null;
      this.view.dispatchEvent(new CustomEvent("window-open", { bubbles: true, composed: true }));
    }
  }

  /** After every render of the view. */
  updated(): void {
    this.placer.drawn();
    this.placer.keep(this.stage.querySelector<HTMLElement>(HUNG));
  }

  /** Whether a camera's floating picture may come now: not over an open window, nor beside a card that shows the camera. */
  previewFor(camera: string): boolean {
    if (this.windows.any) return false;
    return !this.view._holos.some((c, i) => c.printer?.camera === camera && this.stage.querySelector<HTMLElement>(`.fp3d-holo[data-holo="${i}"]`)?.hidden === false);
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
    const sign = v.bar && touchFirst();
    // the card's name is a button for the keyboard: it stands for the card
    const control = inside.some((el) => el.matches(CONTROL) && !el.classList.contains("fp3d-holo-htext"));
    // on a touch screen with the bar the buttons on a card are too small for a finger; the solar card's "larger" is not
    if (control && !(sign && !inside.some((el) => el.classList.contains("fp3d-holo-hide")))) return;
    take();
    if (card.kind === "main" && !v._phoneStage) return void v.sizeStep(card);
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
