// The walk through the house, as the 3D view shows it (#765): the line with the room's name, the way out, the hint, the
// stick, and what starts and ends a walk. A lazy chunk with the walk's camera (viewer/walk-camera.ts): the 3D view's own
// chunk, which every wall tablet loads, keeps the Walk button and a small loader. The floor map comes from outside, as the
// pets share it (viewer/walk.ts, a chunk of its own).

import { css, html, nothing } from "lit";
import { entityName } from "../devices.ts";
import { translate, type I18nKey } from "../i18n.ts";
import { guardImport } from "../guard-import.ts";
import { keyFor } from "../key-for.ts";
import type { Building, Floor } from "../model.ts";
import { packInfo } from "../packs.ts";
import type { HomeAssistant } from "../types.ts";
import type { FloorMap } from "../viewer/walk.ts";
import { WalkCamera } from "../viewer/walk-camera.ts";
import { MouseLook } from "../viewer/walk-mouse.ts";
import { deviceAt, tapDevice, type PickViewer } from "../viewer/walk-pick.ts";

/** What the 3D view draws of a walk: the room one stands in (null between rooms), whether the hint shows, the mouse. */
export interface WalkUi {
  room: string | null;
  hint: boolean;
  /** The mouse (#768): free with a button to catch it, caught, or the browser has just refused; none: no button. */
  mouse?: "free" | "caught" | "refused";
  /** Whether there is a floor above and below to go to (#769). */
  up?: boolean;
  down?: boolean;
  /** One has gone out of the house, onto the terrace or into the garden. */
  out?: boolean;
}

/** What this part uses of the 3D view (view3d.ts). */
export interface WalkHost extends HTMLElement {
  readonly renderRoot: ShadowRoot;
  readonly updateComplete: Promise<unknown>;
  readonly hass: HomeAssistant | undefined;
  readonly building: Building | null;
  readonly viewer: { setFloor(id: string | null, animate?: boolean): void; setWallMode(mode: string): void; setFloorStack(mode: string): void; selectRoom(id: string | null): void } | null;
  readonly cards: { windows: { any: boolean } } | null;
  readonly roomId: string | null;
  readonly floorId: string | null;
  readonly wallMode: string;
  readonly floorStack: string;
  _walk: WalkUi | false;
  syncDevices(force: boolean): void;
}

/** A screen for fingers: no keys and no click (with a mouse or trackpad as well, the main pointer decides). */
const touch = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

const CSS = css`
  /* stops above the bottom bar, so that its buttons stay pressable while walking (#351) */
  .fp3d-walk-surface {
    position: absolute;
    inset: 0 0 calc(var(--fp3d-bottom-inset, 0px) + 8px) 0;
    z-index: 4;
    touch-action: none;
    cursor: grab;
  }
  .fp3d-walk-top {
    position: absolute;
    z-index: 5;
    /* under the energy strip, so the two never overlap (#351) */
    top: 64px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 8px;
    pointer-events: none;
    white-space: nowrap;
  }
  .fp3d-walk-room,
  .fp3d-walk-exit,
  .fp3d-walk-act,
  .fp3d-walk-note,
  .fp3d-walk-hint {
    padding: 8px 14px;
    border-radius: 14px;
    background: var(--fp3d-chrome);
    color: var(--fp3d-text);
    box-shadow: var(--fp3d-shadow);
    font: inherit;
    font-weight: 700;
  }
  /* "Exit walk": where the Walk button was, at the top right, a 44 px target (#351) */
  .fp3d-walk-exit {
    position: absolute;
    z-index: 5;
    top: 12px;
    right: var(--fp3d-walk-right, 12px);
    min-height: 44px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 16px;
    border: 1px solid rgba(55, 224, 255, 0.45);
    font-size: 15px;
    white-space: nowrap;
    cursor: pointer;
  }
  .fp3d-walk-act {
    min-height: 38px;
    border: 1px solid rgba(55, 224, 255, 0.45);
    cursor: pointer;
    pointer-events: auto;
  }
  .fp3d-walk-act.floor {
    display: grid;
    place-items: center;
    width: 44px;
    height: 38px;
    padding: 0;
  }
  .fp3d-walk-act.floor svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  @media (pointer: coarse) {
    .fp3d-walk-act.floor {
      height: 44px;
    }
  }
  .fp3d-walk-note {
    font-weight: 500;
  }
  /* where a caught mouse points: a dot, and a ring with the name when a device is there (#768) */
  .fp3d-walk-aim {
    position: absolute;
    z-index: 5;
    left: 50%;
    top: 50%;
    pointer-events: none;
  }
  .fp3d-walk-aim::before {
    content: "";
    position: absolute;
    left: -4px;
    top: -4px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 0 0 1.5px rgba(4, 8, 16, 0.75);
  }
  .fp3d-walk-aim[data-on]::before {
    left: -11px;
    top: -11px;
    width: 18px;
    height: 18px;
    border: 2px solid var(--fp3d-accent);
    background: transparent;
  }
  .fp3d-walk-aim span {
    position: absolute;
    left: 0;
    top: 20px;
    transform: translateX(-50%);
    padding: 3px 9px;
    border-radius: 10px;
    background: var(--fp3d-chrome);
    color: var(--fp3d-text);
    font-size: 13px;
    white-space: nowrap;
  }
  .fp3d-walk-aim span:empty {
    display: none;
  }
  .fp3d-walk-hint {
    position: absolute;
    z-index: 5;
    left: 16px;
    right: 16px;
    top: 112px;
    box-sizing: border-box;
    width: fit-content;
    margin: 0 auto;
    font-weight: 500;
    font-size: 13px;
    text-align: center;
    text-wrap: balance;
    pointer-events: none;
  }
  .fp3d-walk-stick {
    position: absolute;
    z-index: 5;
    right: 18px;
    bottom: calc(18px + var(--fp3d-bottom-inset, 0px));
    width: 112px;
    height: 112px;
    border-radius: 50%;
    background: rgba(14, 21, 38, 0.55);
    border: 1px solid var(--fp3d-line);
    display: grid;
    place-items: center;
    touch-action: none;
  }
  .fp3d-walk-stick span {
    width: 46px;
    height: 46px;
    border-radius: 50%;
    background: var(--fp3d-accent);
    box-shadow: 0 0 16px rgba(55, 224, 255, 0.5);
    pointer-events: none;
  }
  /* a phone: under the clock, as the line is as wide as the screen there */
  @media (max-width: 600px) {
    .fp3d-walk-top {
      top: 84px;
    }
    .fp3d-walk-hint {
      top: 136px;
    }
  }
  /* with a mouse the stick is not needed */
  @media (pointer: fine) {
    .fp3d-walk-stick {
      display: none;
    }
  }
`;

/** Indoors nothing falls from the sky: the seasonal flakes lie flat over the whole picture (fun/season.ts). */
const INDOORS = css`
  .fp3d-season > canvas {
    visibility: hidden;
  }
`;

/** How long one is in no room before one is outside (ms). */
const OUT_MS = 1500;
/** How long the hint stays (ms). */
const HINT_MS = 9000;
/** How long the line that the browser refused stays (ms). */
const REFUSED_MS = 6000;
/** How often the middle of the picture is asked for a device while the mouse is caught, and how long one stands still first (ms). */
const AIM_MS = 500;
const STILL_MS = 300;
/** How far the stick's knob goes (px). */
const STICK = 44;

export class WalkView {
  /** The outline of the room one walks in: its glass cards show. */
  roomPts: [number, number][] | null = null;
  private readonly view: WalkHost;
  private readonly Maps: typeof FloorMap;
  private camera: WalkCamera | null = null;
  /** The finger on the stick: kept here, so a redraw mid-drag (a room change) does not drop it (#311). */
  private stick: { id: number; cx: number; cy: number } | null = null;
  private hintTimer: ReturnType<typeof setTimeout> | undefined;
  private outTimer: ReturnType<typeof setTimeout> | undefined;
  private mouse: MouseLook | null = null;
  private refusedTimer: ReturnType<typeof setTimeout> | undefined;
  private aimTimer: ReturnType<typeof setInterval> | undefined;
  /** When the view last turned, and whether the middle has been asked since. */
  private turned = 0;
  private asked = false;

  constructor(view: WalkHost, Maps: typeof FloorMap) {
    this.view = view;
    this.Maps = Maps;
  }

  /**
   * One stands at eye height in a room of the floor shown (the room chosen, else the biggest) and walks: dragging looks
   * around, a tap on the floor walks there through the doors, keys or the stick move; walls stop you. The house lives on
   * around you: lights, screens, sunlight.
   */
  async start(): Promise<void> {
    const view = this.view;
    const floors = view.building!.floors.filter((f) => f.rooms.some((r) => r.points.length >= 3));
    const byRoom = view.roomId ? floors.find((f) => f.rooms.some((r) => r.id === view.roomId)) : undefined;
    const floor = byRoom ?? floors.find((f) => f.id === view.floorId) ?? [...floors].sort((x, y) => Math.abs(x.elevation) - Math.abs(y.elevation))[0];
    if (!floor) return;
    view._walk = { room: null, hint: true };
    // a stair from the Stair Kit: its own walking line (without it, the walk is as in a house without a stair)
    const kit = floors.some((f) => f.furniture.some((x) => packInfo(x.type)?.kit?.id === "stairs"));
    const [stairs] = await Promise.all([kit ? guardImport(import("../viewer/walk-kit-stairs.ts")).catch((err: unknown) => console.error("Home 3D: the stairs failed to load", err)) : undefined, view.updateComplete]);
    const v = view.viewer;
    const surface = view.renderRoot.querySelector<HTMLElement>(".fp3d-walk-surface");
    // ended again, or gone, while the view drew
    if (!surface || !v) return this.stop();
    if (!view._walk) return;
    // the floor alone, its walls whole (the view's floor and wall mode come back afterwards)
    v.setFloor(floor.id, false);
    v.setWallMode("auto");
    const map = new this.Maps(view.building!, floor);
    const room = view.roomId ? floor.rooms.find((r) => r.id === view.roomId) : undefined;
    this.camera = new WalkCamera(v as never, map, surface, {
      room,
      stairWay: stairs?.kitWay,
      // up or down a stair (#270): the floor shown follows (the stairs show while on them)
      onFloor: (f, stairs) => this.showFloor(f, stairs),
      onRoom: (r) => {
        this.roomPts = r?.points ?? null;
        this.ui(r ? { room: r.name, out: false } : { room: null });
        // between two rooms there is a doorway: only after a while in no room one is outside
        clearTimeout(this.outTimer);
        if (!r) this.outTimer = setTimeout(() => this.ui({ out: true }), OUT_MS);
        this.floors();
        view.syncDevices(true);
      },
      mine: (e) => this.mine(e),
      onTap: (x, y) => this.use(x, y),
    });
    window.addEventListener("keydown", this.onKey, true);
    this.floors();
    this.mouse = new MouseLook(surface, view, {
      look: (dx, dy) => {
        this.camera?.look(dx, dy);
        this.turned = performance.now();
        this.aim(null);
      },
      caught: (on) => this.caught(on),
      refused: () => {
        this.ui({ mouse: "refused" });
        clearTimeout(this.refusedTimer);
        this.refusedTimer = setTimeout(() => this.ui({ mouse: "free" }), REFUSED_MS);
      },
    });
    if (MouseLook.able(surface)) this.ui({ mouse: "free" });
    // a mouse at a touch screen shows itself when it moves
    else if (typeof surface.requestPointerLock === "function")
      surface.addEventListener("pointermove", function seen(e) {
        if (e.pointerType !== "mouse") return;
        surface.removeEventListener("pointermove", seen);
        if (view._walk && !view._walk.mouse) view._walk = { ...view._walk, mouse: "free" };
      });
    this.hintTimer = setTimeout(() => this.ui({ hint: false }), HINT_MS);
  }

  /** Ends the walk; the view goes back to the floor, the walls and the camera it had. */
  stop(): void {
    const view = this.view;
    if (!view._walk) return;
    window.removeEventListener("keydown", this.onKey, true);
    clearTimeout(this.hintTimer);
    this.mouse?.dispose();
    this.mouse = null;
    clearTimeout(this.refusedTimer);
    clearInterval(this.aimTimer);
    clearTimeout(this.outTimer);
    this.camera?.dispose();
    this.camera = null;
    this.stick = null;
    this.roomPts = null;
    view._walk = false;
    const v = view.viewer;
    if (v) {
      v.setWallMode(view.wallMode);
      v.setFloorStack(view.floorStack);
      v.setFloor(view.floorId, true);
      // the room that was open shows again, with its panel
      if (view.roomId) v.selectRoom(view.roomId);
    }
    view.syncDevices(true);
  }

  /** The mouse was caught, or is free again (#768). */
  private caught(on: boolean): void {
    if (this.camera) this.camera.caught = on;
    clearTimeout(this.refusedTimer);
    this.ui({ mouse: on ? "caught" : "free" });
    clearInterval(this.aimTimer);
    this.asked = false;
    if (on) this.aimTimer = setInterval(() => this.watch(), AIM_MS);
  }

  /** What a click would use now: asked once each time one comes to a stop, never while one moves. */
  private watch(): void {
    if (this.camera?.moving) return this.aim(null);
    if (this.asked || performance.now() - this.turned < STILL_MS) return;
    const v = this.view.viewer as unknown as PickViewer & { renderer: { domElement: HTMLElement } };
    const r = v.renderer.domElement.getBoundingClientRect();
    const hit = deviceAt(v, r.width / 2, r.height / 2);
    const id = hit && "entity" in hit ? hit.entity : "";
    this.aim(hit && (this.view.hass?.states[id] ? entityName(this.view.hass, id) : ""));
    this.asked = true;
  }

  /** The dot in the middle, or the ring with a device's name; written past the view's own drawing, as it changes often. */
  private aim(name: string | null): void {
    this.asked = false;
    const el = this.view.renderRoot.querySelector<HTMLElement>(".fp3d-walk-aim");
    if (!el || (name === null && !el.hasAttribute("data-on"))) return;
    el.toggleAttribute("data-on", name !== null);
    el.firstElementChild!.textContent = name ?? "";
  }

  /** Where one is: the room one stands in and its floor; null without a walk. */
  get at(): { roomId: string | null; floorId: string } | null {
    const c = this.camera;
    return c && { roomId: c.map.roomAt([c.state.x, c.state.z])?.id ?? null, floorId: c.map.floor.id };
  }

  /** Walks into a room of this floor. */
  goTo(roomId: string | null): void {
    const room = this.camera?.map.rooms.find((r) => r.id === roomId);
    if (room) this.camera!.goToRoom(room);
  }

  /** A tap on a device does what it does in the normal view (#767): its own action, a question first, or only a look. */
  private use(x: number, y: number): boolean {
    const v = this.view.viewer as unknown as PickViewer;
    const hit = deviceAt(v, x, y);
    if (hit) tapDevice(v, hit, x, y);
    return !!hit;
  }

  /** On the steps the floors below show whole and in place, so both levels are there until one steps off (#312). */
  private showFloor(f: Floor, stairs: boolean): void {
    this.view.viewer?.setFloorStack(stairs ? "stacked" : this.view.floorStack);
    this.view.viewer?.setFloor(f.id, false);
    this.floors();
  }

  /** The buttons for the floors there are from here. */
  private floors(): void {
    const c = this.camera;
    if (c) this.ui({ up: !!c.floorBy(1), down: !!c.floorBy(-1) });
  }

  private changeFloor(by: 1 | -1): void {
    this.asked = false;
    if (this.camera?.changeFloor(by)) this.floors();
  }

  private ui(patch: Partial<WalkUi>): void {
    if (this.view._walk) this.view._walk = { ...this.view._walk, ...patch };
  }

  /** Whether a key press is for the walk: not while a window is open over it, a dialog has the focus, or one types. */
  private mine(e: KeyboardEvent): boolean {
    if (this.view.cards?.windows.any) return false;
    const root = this.view.getRootNode();
    if (!keyFor(e, root instanceof ShadowRoot ? root.host : this.view)) return false;
    return !(e.composedPath()[0] as Element | undefined)?.closest?.("input, textarea, select, [contenteditable]");
  }

  /** Escape frees a caught mouse, else ends the walk. What is open over it closed first, with a press of its own (view-windows.ts). */
  private readonly onKey = (e: KeyboardEvent): void => {
    if ((e.code === "PageUp" || e.code === "PageDown") && !e.ctrlKey && !e.metaKey && !e.altKey && this.mine(e)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.changeFloor(e.code === "PageUp" ? 1 : -1);
      return;
    }
    if (e.key !== "Escape") return;
    const forMouse = this.mouse?.escape();
    if (!forMouse && !this.mine(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (forMouse) return;
    // a key held down since it closed a window does not end the walk as well
    if (!e.repeat) this.stop();
  };

  private floorButton(by: 1 | -1, text: string) {
    return html`<button class="fp3d-walk-act floor" title=${text} aria-label=${text} aria-keyshortcuts=${by > 0 ? "PageUp" : "PageDown"} @click=${() => this.changeFloor(by)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d=${by > 0 ? "M12 19V6M6 12l6-6 6 6" : "M12 5v13M6 12l6 6 6-6"} /></svg>
    </button>`;
  }

  render() {
    const w = this.view._walk;
    if (!w) return nothing;
    const t = (k: I18nKey) => translate(this.view.hass, k);
    // the stick (tablets): forward and back, turning left and right
    const knob = (e: PointerEvent) => {
      const stick = this.stick;
      if (!stick || e.pointerId !== stick.id) return;
      let dx = e.clientX - stick.cx;
      let dy = e.clientY - stick.cy;
      const d = Math.hypot(dx, dy);
      if (d > STICK) [dx, dy] = [(dx / d) * STICK, (dy / d) * STICK];
      ((e.currentTarget as HTMLElement).firstElementChild as HTMLElement).style.transform = `translate(${dx}px, ${dy}px)`;
      this.camera?.setStick({ x: dx / STICK, y: dy / STICK });
    };
    const letGo = (e: PointerEvent) => {
      this.stick = null;
      ((e.currentTarget as HTMLElement).firstElementChild as HTMLElement).style.transform = "";
      this.camera?.setStick(null);
    };
    return html`<style>${CSS}</style>
      ${w.out ? nothing : html`<style>${INDOORS}</style>`}
      <div class="fp3d-walk-surface"></div>
      <div class="fp3d-walk-top">
        <span class="fp3d-walk-room">🚶 ${w.room ?? t("walk_title")}</span>
        ${w.up ? this.floorButton(1, t("walk_floor_up")) : nothing}
        ${w.down ? this.floorButton(-1, t("walk_floor_down")) : nothing}
        ${w.mouse === "caught"
          ? html`<span class="fp3d-walk-note" role="status">${t("walk_mouse_free")}</span>`
          : w.mouse
            ? html`<button class="fp3d-walk-act mouse" @click=${() => this.mouse?.catch()}>${t("walk_mouse")}</button>`
            : nothing}
      </div>
      <button class="fp3d-walk-exit" @click=${() => this.stop()}>✕ ${t("walk_end")}</button>
      ${w.mouse === "caught" ? html`<div class="fp3d-walk-aim" aria-hidden="true"><span></span></div>` : nothing}
      ${w.mouse === "refused" ? html`<div class="fp3d-walk-hint" role="status">${t("walk_mouse_refused")}</div>` : w.hint && w.mouse !== "caught" ? html`<div class="fp3d-walk-hint">${t(touch() ? "walk_hint_touch" : "walk_hint")}</div>` : nothing}
      <div
        class="fp3d-walk-stick"
        @pointerdown=${(e: PointerEvent) => {
          const el = e.currentTarget as HTMLElement;
          const r = el.getBoundingClientRect();
          this.stick = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
          el.setPointerCapture(e.pointerId);
          knob(e);
        }}
        @pointermove=${knob}
        @pointerup=${letGo}
        @pointercancel=${letGo}
      >
        <span></span>
      </div>`;
  }
}
