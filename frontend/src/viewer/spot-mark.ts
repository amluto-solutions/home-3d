// "Show it" (#806): a thing somebody looked for stands out in the picture: a ring that breathes slowly and a label with
// its name and state. The other marks and cards step aside while it shows. It goes when another floor or room opens, at
// a tap on the picture, or after a while. Plain elements over the canvas: the picture itself is not drawn anew for it.

export interface SpotThing {
  floorId: string;
  x: number;
  y: number;
  z: number;
  name: string;
  state: string;
  /** Something is wrong with it (the ring in the colour of a warning). */
  warn?: boolean;
}

const CSS = `.fp3d-spot{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:3;--spot:var(--fp3d-accent,#37e0ff)}
.fp3d-spot.warn{--spot:var(--fp3d-warn,#ffb547)}
.fp3d-spot i{position:absolute;left:-28px;top:-28px;width:56px;height:56px;box-sizing:border-box;border-radius:50%;border:3px solid var(--spot);box-shadow:0 0 0 2px rgb(0 0 0 / .45),inset 0 0 0 1px rgb(0 0 0 / .3)}
.fp3d-spot i+i{border-width:2px;box-shadow:none;animation:fp3d-spot 2.4s ease-out infinite}
.fp3d-spot b{position:absolute;left:0;top:38px;transform:translateX(-50%);display:grid;justify-items:center;gap:1px;width:max-content;max-width:min(260px,70vw);padding:8px 14px;border-radius:14px;background:var(--fp3d-chrome-solid,var(--fp3d-chrome,#101a2c));color:var(--fp3d-text,#fff);font:600 15px/1.25 var(--fp3d-font,inherit);text-align:center;box-shadow:0 4px 18px rgb(0 0 0 / .35)}
.fp3d-spot b:empty{display:none}
.fp3d-spot.up b{top:auto;bottom:38px}
.fp3d-spot small{font-size:14px;font-weight:500;color:var(--fp3d-muted,inherit)}
.fp3d-spotted>:not(.fp3d-spot):not(style){visibility:hidden}
:has(>.fp3d-spotted) :is(.fp3d-holo,.fp3d-holo-link){visibility:hidden}
@keyframes fp3d-spot{0%{transform:scale(1);opacity:.9}70%,100%{transform:scale(1.9);opacity:0}}
@media (prefers-reduced-motion:reduce){.fp3d-spot i+i{animation:none;transform:scale(1.3);opacity:.5}}`;

export class SpotMark {
  thing: SpotThing | null = null;
  private el: HTMLElement | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly layer: HTMLElement;
  private readonly changed: () => void;

  constructor(layer: HTMLElement, changed: () => void) {
    this.layer = layer;
    this.changed = changed;
  }

  /** Marks `thing`; its state may change while it shows (`keep`: the time goes on). Null: the mark goes. */
  show(thing: SpotThing | null, ms = 20_000): void {
    clearTimeout(this.timer);
    this.thing = thing;
    this.layer.classList.toggle("fp3d-spotted", !!thing);
    if (!thing) {
      this.el?.remove();
      this.el = null;
      return this.changed();
    }
    if (!this.el) {
      if (!this.layer.querySelector("style[data-spot]")) {
        const style = document.createElement("style");
        style.dataset.spot = "";
        style.textContent = CSS;
        this.layer.append(style);
      }
      this.el = document.createElement("div");
      this.el.className = "fp3d-spot";
      this.el.setAttribute("role", "status");
      this.el.append(document.createElement("i"), document.createElement("i"), document.createElement("b"));
      this.layer.append(this.el);
    }
    this.say(thing.name, thing.state, thing.warn);
    this.timer = setTimeout(() => this.show(null), ms);
    this.changed();
  }

  /** Its words again (its state changed while it shows). */
  say(name: string, state: string, warn = false): void {
    const b = this.el?.querySelector("b");
    if (!b) return;
    this.el!.classList.toggle("warn", warn);
    const small = document.createElement("small");
    small.textContent = state;
    // a thing without a name (a door without a sensor): the ring alone, no empty label
    b.replaceChildren(...(name.trim() ? [name] : []), ...(state ? [small] : []));
  }

  /** Where it is on the screen now (px); null: out of the picture. `low`: no space for the label under it. */
  place(at: { x: number; y: number } | null, low = false): void {
    if (!this.el) return;
    this.el.style.display = at ? "" : "none";
    if (at) this.el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
    this.el.classList.toggle("up", low);
  }
}
