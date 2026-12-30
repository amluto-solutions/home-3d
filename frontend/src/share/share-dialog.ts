// Share (#717): a picture of the house or a slow turn round it, made on this device. The picture is the whole page, with
// its ready-made looks under it and one button that hands it over. The person sees what goes out before it does – the
// preview and the file are drawn by the same stage from the same private copy of the plan (private-plan.ts). The file is
// made as soon as the house stands still, not with the tap: the share sheet opens at once, and Safari and Chrome only
// open it straight from a tap. The 3D view it was opened from rests meanwhile and is exactly as it was afterwards.

import { css, html, LitElement, nothing, svg, unsafeCSS, type TemplateResult } from "lit";
import { PULL_BAR, SheetPull } from "../sheet-pull.ts";
import { dress } from "../components/ask-dialog.ts";
import { defineElement } from "../define.ts";
import { modalFocus } from "../dialog-focus.ts";
import type { Building } from "../model.ts";
import { tokens } from "../styles.ts";
import { uiIcon } from "../ui-icons.ts";
import { fileName, videoWays, type VideoWay } from "./formats.ts";
import { canCopy, canShare, copyPicture, download, inCompanion, share } from "./hand-over.ts";
import { Cancelled, makePicture, makeVideo, type Job } from "./make.ts";
import { hasMap, hasOwnModels, shareLamp, sharePlan, type Glow, type ShareKind, type ShareLamp } from "./private-plan.ts";
import { frontOf, sameShot, shotsOf, sidesOf, walledIn, wished, type Seen, type Shot, type Side, type Wish } from "./shots.ts";
import { day, evening, ShareStage, stageSize, type Outside, type Scene, type StageLook, type StageViewer } from "./stage.ts";
import { frameAngle, SHAPES, type Framing, type Shape, type ShapeId } from "./turn.ts";

/** A style to choose, with its name in the person's language and a small picture. */
export interface ShareStyle {
  style: StageLook["style"];
  name: string;
  picture: TemplateResult;
}

export interface ShareOptions {
  building: Building;
  /** Makes a 3D view in a host element (the 3D bundle's createViewer, with this screen's quality). */
  create: (host: HTMLElement) => StageViewer;
  /** Lends the view the roof and facade patterns, once a plan is on it. */
  dress: (viewer: StageViewer) => Promise<void>;
  look: StageLook;
  /** The styles of this home. The picture may have another one than the screen (#849). */
  styles?: readonly ShareStyle[];
  /** What the 3D view showed when Share was pressed, and from where: the first picture. */
  seen: Seen;
  view: Side | null;
  /** The light outside then, and the lamps that were lit (by the item's id): only what a picture of them needs. */
  outside: Outside;
  lit: ReadonlyMap<string, Glow>;
  festive: Scene["festive"];
  spill: boolean;
  /** The canvas of the 3D view with a fresh frame on it, for the haze that is there until the first picture stands. */
  peek?(): HTMLCanvasElement | null;
  hidden: ReadonlySet<string>;
  kind: (type: string) => ShareKind;
  /** The lamps of a plan as the 3D view draws them, without their entities. */
  lamps: (plan: Building) => ShareLamp[];
  /** The map's licence line. */
  mapCredit: string;
  /** Lets the 3D view behind the dialog rest, and wakes it again. */
  rest: (on: boolean) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  from?: Element | null;
  /** The ways to make a video here (tests stand in for the browser). */
  ways?: typeof videoWays;
}

type Phase = "loading" | "ready" | "failed";

/** How long the house stands still before its file is made (ms); a video, which takes longer, waits a little more. */
const STILL = 220;
const STILL_VIDEO = 600;
/** A finger that moved less than this (px) tapped; more turns the house. */
const TAP = 6;
/** The side of a thumbnail in pixels: 60 on the page, for a screen of three times the pixels. */
const THUMB = 180;

const PATHS = {
  picture: svg`<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>`,
  play: svg`<path d="M8 5v14l11-7z" fill="currentColor"/>`,
  pause: svg`<path d="M9 6v12M15 6v12" stroke-width="3"/>`,
  check: svg`<path d="m5 12.5 4.5 4.5L19 7.5" stroke-width="2.4"/>`,
  save: svg`<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>`,
  copy: svg`<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4V6a2 2 0 0 1 2-2h9v1"/>`,
  palette: svg`<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.6-2.2-.5-1.4.4-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10Z"/><circle cx="7.5" cy="11.5" r=".9"/><circle cx="11" cy="7.5" r=".9"/><circle cx="15.8" cy="8.5" r=".9"/>`,
  tall: svg`<rect x="7" y="3" width="10" height="18" rx="2"/>`,
  square: svg`<rect x="4.5" y="4.5" width="15" height="15" rx="2"/>`,
  wide: svg`<rect x="3" y="7" width="18" height="10" rx="2"/>`,
};
const icon = (name: keyof typeof PATHS): TemplateResult =>
  svg`<svg viewBox="0 0 24 24" width="1.15em" height="1.15em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;

const still = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

export class ShareDialog extends LitElement {
  static properties = {
    _phase: { state: true },
    _video: { state: true },
    _shape: { state: true },
    _look: { state: true },
    _style: { state: true },
    _made: { state: true },
    _map: { state: true },
    _models: { state: true },
    _ways: { state: true },
    _playing: { state: true },
    _free: { state: true },
    _progress: { state: true },
    _msg: { state: true },
    _file: { state: true },
    _waits: { state: true },
    _sent: { state: true },
    _more: { state: true },
    _hold: { state: true },
    _thumbs: { state: true },
  };

  options!: ShareOptions;
  private declare _phase: Phase;
  private declare _video: boolean;
  private declare _shape: ShapeId;
  private declare _look: Shot;
  /** The style of the picture; null: the screen's. */
  private declare _style: ShareStyle | null;
  private declare _made: boolean;
  private declare _map: boolean;
  private declare _models: boolean;
  /** null: still asking the browser. */
  private declare _ways: VideoWay[] | null;
  /** The finished video runs in the preview. */
  private declare _playing: boolean;
  /** The picture's camera was zoomed or moved by hand: it keeps its place. */
  private declare _free: boolean;
  /** How far the video is, 0 to 1; null: none is being made. */
  private declare _progress: number | null;
  /** `quiet`: only a screen reader gets it, the page shows it another way. */
  private declare _msg: { text: string; ok: boolean; quiet?: boolean } | null;
  /** The file for what the preview shows; null while the house moves or it is being made. */
  private declare _file: { file: File; url: string } | null;
  /** Somebody tapped before the file was ready. */
  private declare _waits: boolean;
  /** Handed over a moment ago. */
  private declare _sent: boolean;
  /** The page that lies over the picture: what it shows (#849), or the rest. */
  private declare _more: "" | "choose" | "more";
  /** The finished picture lies over the preview, to be held and saved (the apps' web views). */
  private declare _hold: boolean;
  private declare _thumbs: ReadonlyMap<string, HTMLCanvasElement>;

  private stage: ShareStage | null = null;
  private job: Job | null = null;
  private theta = -0.6;
  private phi = 1;
  /** The picture and format the camera's side was chosen for; a hand that turns the house afterwards wins. */
  private aimed = "";
  private turnFraming: ((theta: number) => Framing) | null = null;
  private placed = { radius: 0, x: 0, y: 0, z: 0 };
  /** What the stage shows and how it is framed; anything else is still to be put there (work). */
  private shown = "";
  private framed = "";
  private shapeOn: ShapeId | "" = "";
  /** Counts the changes: what was begun before the last one is dropped. */
  private change = 0;
  private working = false;
  private again = false;
  private timer = 0;
  private msgTimer = 0;
  private sentTimer = 0;
  private glideFrame = 0;
  /** The house moves by itself (to a new framing, the sway): not a hand's doing. */
  private gliding = false;
  private gone: (() => void) | null = null;
  private readonly asked = new Map<string, Promise<VideoWay[]>>();
  /** A finger ended that on its way. */
  private cut = false;
  private swayed = false;
  private noThumbs = false;
  private press: { x: number; y: number; moved: boolean } | null = null;
  private waiting: ((file: File | null) => void)[] = [];
  private resizer: ResizeObserver | null = null;
  private backRelease: (() => void) | null = null;
  private moreRelease: (() => void) | null = null;
  private plans = new Map<string, Building>();

  constructor() {
    super();
    this._phase = "loading";
    this._video = false;
    this._shape = "wide";
    this._look = { id: "now", kind: "now", light: "now", floorId: null, roomId: null, explode: false, roof: true, closed: false };
    this._made = true;
    this._map = false;
    this._models = false;
    this._ways = null;
    this._playing = false;
    this._free = false;
    this._progress = null;
    this._msg = null;
    this._file = null;
    this._waits = false;
    this._sent = false;
    this._more = "";
    this._style = null;
    this._hold = false;
    this._thumbs = new Map();
  }

  private t(key: string, vars?: Record<string, string | number>): string {
    return this.options.t(key, vars);
  }

  private get shape(): Shape {
    return SHAPES.find((s) => s.id === this._shape)!;
  }

  private looks: Shot[] = [];
  /** The style on the stage. */
  private dressed: ShareStyle | null = null;

  private get stageLook(): StageLook {
    const { look } = this.options;
    // an accent chosen for the screen belongs to the screen's style
    return this._style ? { ...look, style: this._style.style, accent: null } : look;
  }

  private get dark(): boolean {
    const { base } = this.stageLook.style;
    return base !== "day" && base !== "realistic";
  }

  connectedCallback(): void {
    super.connectedCallback();
    const o = this.options;
    // the sun stands before the house, a little to one side: its front is in the light
    this.front = frontOf(o.building);
    const azimuth = this.front === null ? 215 : (540 - (this.front * 180) / Math.PI + 35) % 360;
    this.light = { day: day(azimuth), evening: evening(azimuth) };
    // the dark looks live from their lamps, the light ones from the sun
    this.looks = shotsOf(this.plan().floors, o.seen, this.dark);
    this._look = this.looks[0]!;
    // the format that is largest on this screen: an unfolded phone is almost square
    const across = window.innerWidth / (window.innerHeight || 1);
    this._shape = across < 0.75 ? "tall" : across < 1.2 ? "square" : "wide";
    window.addEventListener("pointermove", this.onMove, true);
    window.addEventListener("pointerup", this.onRelease, true);
    window.addEventListener("pointercancel", this.onRelease, true);
    o.rest(true);
    this.backRelease = this.layer(() => ((this.backRelease = null), this.close()), "share:dialog");
  }

  /** Back closes what lies on top before it leaves the page: the panel's history lends its hook (back-stack.ts). */
  private layer(close: () => void, key: string): (() => void) | null {
    const nav = (globalThis as { __home3dNavOpen?: (close: () => void, key: string) => () => void }).__home3dNavOpen;
    return nav?.(close, key) ?? null;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.drop();
    clearTimeout(this.timer);
    clearTimeout(this.msgTimer);
    clearTimeout(this.sentTimer);
    window.removeEventListener("pointermove", this.onMove, true);
    window.removeEventListener("pointerup", this.onRelease, true);
    window.removeEventListener("pointercancel", this.onRelease, true);
    this.resizer?.disconnect();
    this.stage?.dispose();
    this.stage = null;
    this.moreRelease?.();
    this.backRelease?.();
    this.moreRelease = this.backRelease = null;
    this.options.rest(false);
  }

  protected firstUpdated(): void {
    this.lookInSight();
    try {
      const stage = new ShareStage(this.renderRoot.querySelector<HTMLElement>(".sh-view")!, this.options.create, this.options.look, this.shape);
      this.stage = stage;
      stage.viewer.setDescription(this.t("share_preview"));
      const o = this.options;
      const from = o.peek?.();
      if (from?.width) {
        stage.hang(from, o.look.style, o.building, o.outside);
        this.renderRoot.querySelector(".sh-view")!.classList.add("hung");
      }
      stage.beforeFrame = () => this.follow();
      this.resizer = new ResizeObserver(() => this.layout());
      this.resizer.observe(this.renderRoot.querySelector(".sh-stage")!);
      stage.host.addEventListener("pointerdown", this.onPress, true);
      stage.host.addEventListener("keydown", this.onTurnKey, true);
    } catch (err) {
      this.fail(err);
      return;
    }
    void this.findWays();
    void this.work();
  }

  /** The picture chosen is in sight in its strip (by hand: scrollIntoView would move the page behind the strip too). */
  private lookInSight(): void {
    const pick = this.renderRoot?.querySelector<HTMLElement>(`.sh-look[aria-pressed="true"]`);
    const strip = pick?.parentElement;
    if (pick && strip) strip.scrollTo(pick.offsetLeft - strip.offsetLeft - (strip.clientWidth - pick.offsetWidth) / 2, pick.offsetTop - strip.offsetTop - (strip.clientHeight - pick.offsetHeight) / 2);
  }

  /** What this browser can film, for the shape chosen; asked once for each, a busy device takes seconds to answer. */
  private async findWays(): Promise<VideoWay[]> {
    const shape = this.shape;
    let asked = this.asked.get(shape.id);
    if (!asked) this.asked.set(shape.id, (asked = (this.options.ways ?? videoWays)(shape, !!this.stage?.viewer.low).catch(() => [])));
    const ways = await asked;
    if (shape === this.shape) {
      this._ways = ways;
      if (!ways.length && this._video) this.setVideo(false);
    }
    return ways;
  }

  private fail(err: unknown): void {
    console.error("Home 3D: share", err);
    this.drop();
    this._phase = "failed";
    this.say(/WebGL/i.test(String(err)) ? this.t("error_webgl") : this.t("share_failed", { error: this.reason(err) }), false);
  }

  private reason(err: unknown): string {
    return String((err as Error)?.message ?? err);
  }

  /** A short line over the picture; good news goes away by itself. */
  private say(text: string, ok = true, quiet = false): void {
    clearTimeout(this.msgTimer);
    this._msg = { text, ok, quiet };
    if (ok) this.msgTimer = window.setTimeout(() => (this._msg = null), 6000);
  }

  // ------------------------------------------------------------------ the work: one thing after the other on one stage

  /** Something of what is shared changed: the file made for it goes, and whoever waited for it stops waiting. */
  private drop(): void {
    this.change++;
    cancelAnimationFrame(this.glideFrame);
    this.gliding = false;
    if (this.job) this.job.cancelled = true;
    this.gone?.();
    if (this._file) URL.revokeObjectURL(this._file.url);
    this._file = null;
    this._hold = false;
    for (const done of this.waiting.splice(0)) done(null);
    this._waits = false;
  }

  private changed(wait = 0, dropped = false): void {
    if (!dropped) this.drop();
    this._msg = null;
    this.kick(wait);
  }

  private kick(wait: number): void {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.work(), wait);
  }

  /** Brings the stage to what is chosen, makes the file for it, and the thumbnails when there is nothing better to do. */
  private async work(): Promise<void> {
    this.again = true;
    if (this.working) return;
    this.working = true;
    try {
      while (this.again && this.stage && this._phase !== "failed") {
        this.again = false;
        await this.step(this.stage);
      }
    } catch (err) {
      if (this.isConnected) this.fail(err);
    } finally {
      this.working = false;
    }
  }

  private async step(stage: ShareStage): Promise<void> {
    const mine = this.change;
    const stop = () => mine !== this.change || !this.stage;
    const look = this.lookKey;
    if (this.shown !== look) {
      const first = this._phase === "loading";
      this.credit();
      this.shown = this.framed = "";
      const restyled = this.dressed !== this._style;
      if (restyled) stage.setLook(this.stageLook);
      if (!(await stage.show(this.scene(this._look), stop))) return;
      this.dressed = this._style;
      this.shown = look;
      if (first || restyled) {
        this.frame(stage, false);
        this._phase = "ready";
        await this.options.dress(stage.viewer).catch(() => undefined);
        stage.redraw();
        if (!(await stage.settle(stop))) return;
      }
    }
    if (this.framed !== `${this._shape}|${this._video}`) this.frame(stage, true);
    while (this.gliding) await new Promise((done) => requestAnimationFrame(done));
    if (stop() || this.press) return;
    if (!this._file) await (this._video ? this.film(stage, stop) : this.picture(stage, stop));
    if (stop() || this.press || !this._file) return;
    await this.makeThumbs(stage, stop);
    if (stop() || this.press) return;
    this.sway(stage);
  }

  private get lookKey(): string {
    return `${this._style?.style.id ?? ""}|${this._look.id}|${this._map}|${this._models}`;
  }

  /** The private copy of the plan for the switches as they stand (kept: the same plan is not built twice). */
  private plan(): Building {
    const key = `${this._map}|${this._models}`;
    let plan = this.plans.get(key);
    if (!plan) this.plans.set(key, (plan = sharePlan(this.options.building, { map: this._map, ownModels: this._models, hidden: this.options.hidden, kind: this.options.kind })));
    return plan;
  }

  private readonly lamps = new Map<string, unknown[]>();

  private scene({ kind, light, floorId, roomId, explode, roof, closed }: Shot): Scene {
    const o = this.options;
    const plan = this.plan();
    // rooms show their lamps lit in every light; the home from outside only at night
    const on = light === "now" ? "now" : light === "evening" || kind === "room" ? "on" : "off";
    const key = `${on}|${this._map}|${this._models}`;
    let lamps = this.lamps.get(key);
    if (!lamps) this.lamps.set(key, (lamps = o.lamps(plan).map((m, i) => shareLamp(m, i, on === "now" ? (o.lit.get(m.furnitureId ?? "") ?? null) : on === "on"))));
    return { plan, lamps, floorId, roomId, explode, roof, closed, asSeen: light === "now", outside: light === "now" ? o.outside : this.light[light], festive: o.festive, spill: light === "now" ? o.spill : light === "evening" };
  }

  /** The sides a picture may be taken from in the format chosen. */
  private sides(shot: Shot) {
    const [w, h] = stageSize(this.shape);
    const floor = shot.kind === "room" ? this.plan().floors.find((f) => f.id === shot.floorId) : undefined;
    return sidesOf(shot, this.options.view ?? { theta: -0.6, phi: 0.85 }, this.front, w / h, floor && walledIn(floor, shot.roomId!));
  }

  private front: number | null = null;
  private light = { day: day(215), evening: evening(215) };

  private credit(): void {
    if (!this.stage) return;
    this.stage.credits = { made: this._made ? this.t("share_made_with") : null, map: this._map ? this.options.mapCredit : null };
    this.stage.redraw();
  }

  private async picture(stage: ShareStage, stop: () => boolean): Promise<void> {
    try {
      const file = await makePicture(stage, this.shape.picture, new Promise((gone) => (this.gone = gone)));
      if (!stop()) this.present(file);
    } catch (err) {
      if (!stop()) this.failedFile(err, "share_failed");
    }
  }

  private async film(stage: ShareStage, stop: () => boolean): Promise<void> {
    const ways = await this.findWays();
    if (stop() || !ways.length) return;
    const job: Job = { cancelled: false, still: still(), progress: (n) => (this._progress = n) };
    this.job = job;
    this._progress = 0;
    this.say(this.t("share_making"), true, true);
    try {
      const file = await makeVideo(stage, ways, this.theta, this.phi, job);
      if (stop()) return;
      this.present(file);
      await this.updateComplete;
      if (!still()) this.play(true);
      this.say(this.t("share_ready"), true, true);
    } catch (err) {
      if (err instanceof Cancelled || stop()) return;
      // the picture still works
      this.setVideo(false);
      this.failedFile(err, "share_video_failed");
    } finally {
      this.job = null;
      this._progress = null;
      // a hand took the house on its way round: it goes on from there
      if (this.press?.moved && this._video && job.theta !== undefined) this.takeOver(job.theta);
    }
  }

  private failedFile(err: unknown, key: string): void {
    console.error("Home 3D: share", err);
    this.drop();
    this.say(this.t(key, { error: this.reason(err) }), false);
  }

  private present(file: File): void {
    this._file = { file, url: URL.createObjectURL(file) };
    this._playing = false;
    this._waits = false;
    for (const done of this.waiting.splice(0)) done(file);
    this.glow();
  }

  /**
   * The picture's own colours round it, where the page is wider or higher than its shape. Blurred by its few pixels
   * alone: a CSS filter would be worked out again with every frame of the preview.
   */
  private glow(): void {
    const c = this.renderRoot?.querySelector<HTMLCanvasElement>(".sh-glow");
    if (!c || !this.stage) return;
    const few = document.createElement("canvas");
    few.width = few.height = 5;
    few.getContext("2d")!.drawImage(this.stage.canvas, 0, 0, 5, 5);
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(few, 0, 0, c.width, c.height);
  }

  private async makeThumbs(stage: ShareStage, stop: () => boolean): Promise<void> {
    const list = this.looks.filter((l) => !this._thumbs.has(l.id));
    if (!list.length || this.noThumbs) return;
    try {
      await stage.thumbs(list.map((l) => ({ scene: this.scene(l), sides: this.sides(l) })), THUMB, this.scene(this._look), () => stop() || !!this.press, (i, picture) => {
        this._thumbs = new Map(this._thumbs).set(list[i]!.id, picture);
      });
    } catch (err) {
      // the looks can be picked without their pictures
      console.warn("Home 3D: share", err);
      this.noThumbs = true;
      this.shown = "";
      this.again = true;
    }
  }

  // ------------------------------------------------------------------ the preview's camera

  /** The preview is as large as the page has room for in its shape; the 3D view's own element is shrunk into it. */
  private layout(): void {
    const stage = this.stage;
    const room = this.renderRoot.querySelector<HTMLElement>(".sh-stage");
    const box = this.renderRoot.querySelector<HTMLElement>(".sh-view");
    if (!stage || !box || !room?.clientWidth) return;
    const [w, h] = this.shape.picture;
    const width = Math.floor(Math.min(room.clientWidth, (room.clientHeight * w) / h));
    box.style.width = `${width}px`;
    box.style.height = `${Math.round((width * h) / w)}px`;
    // (the page edge needs no round corners)
    box.classList.toggle("full", width >= room.clientWidth);
    stage.host.style.transform = `scale(${width / stageSize(this.shape)[0]})`;
    stage.setPreview(width);
  }

  /** Frames the house anew for the angle it is seen from; `turned`: that angle is new too. */
  private frame(stage: ShareStage, glide: boolean, turned = false): void {
    if (this.shapeOn !== this._shape) {
      // for a new shape the camera belongs to another frame: nothing glides
      glide = false;
      this.shapeOn = this._shape;
      stage.setShape(this.shape);
      this.layout();
    }
    this.framed = `${this._shape}|${this._video}`;
    this._free = false;
    const aim = `${this.lookKey}|${this._shape}`;
    if (this.aimed !== aim) {
      if (!turned) Object.assign(this, stage.best(this.sides(this._look)));
      // another picture: nothing glides over from the one before
      if (!this.aimed.startsWith(`${this.lookKey}|`)) glide = false;
      this.aimed = aim;
    }
    this.turnFraming = this._video ? stage.turn(this.phi) : null;
    const to = this.turnFraming?.(this.theta) ?? stage.fit(this.phi, this.theta);
    const v = stage.viewer.controls.view;
    const from: Framing = { target: [v.target.x, v.target.y, v.target.z], radius: v.radius };
    const [theta, phi] = turned ? [v.theta, v.phi] : [this.theta, this.phi];
    const put = (f: Framing, a: number, b: number) => {
      stage.place(f, a, b, this._video ? 1 : 5);
      this.keepPlace();
    };
    if (!glide || still()) return put(to, this.theta, this.phi);
    this.glide(turned ? 240 : 420, (k) => {
      const at = 1 - (1 - k) ** 3;
      const mix = (a: number, b: number) => (k === 1 ? b : a + (b - a) * at);
      put({ target: [0, 1, 2].map((i) => mix(from.target[i]!, to.target[i]!)) as Framing["target"], radius: mix(from.radius, to.radius) }, mix(theta, this.theta), mix(phi, this.phi));
    });
  }

  /** Runs `at` from 0 to 1 over a time; a finger on the house ends it where it is. */
  private glide(ms: number, at: (k: number) => void): void {
    cancelAnimationFrame(this.glideFrame);
    this.gliding = true;
    const from = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, now - from) / ms);
      if (!this.stage || this.press) return void ((this.gliding = false), (this.cut = true));
      if (!this.stage.held) at(k);
      if (k < 1) this.glideFrame = requestAnimationFrame(step);
      else this.gliding = false;
    };
    this.glideFrame = requestAnimationFrame(step);
  }

  /** Once, the house leans a little to one side and back: it can be turned. */
  private sway(stage: ShareStage): void {
    if (this.swayed || this._video || this._free || still()) return;
    this.swayed = true;
    const from = this.theta;
    this.glide(1700, (k) => {
      const theta = from + 0.2 * Math.sin(Math.PI * k) ** 2;
      stage.place(stage.fit(this.phi, theta), theta, this.phi, 5);
      this.keepPlace();
    });
  }

  private keepPlace(): void {
    const v = this.stage!.viewer.controls.view;
    this.placed = { radius: v.radius, x: v.target.x, y: v.target.y, z: v.target.z };
  }

  /** Before each frame of the preview: a picture stays framed while the house is turned, until it is zoomed or moved. */
  private follow(): void {
    const stage = this.stage;
    if (!stage || !this.framed || this._video || this.gliding) return;
    const v = stage.viewer.controls.view;
    const p = this.placed;
    const moved = Math.abs(v.radius - p.radius) > 1e-3 || Math.hypot(v.target.x - p.x, v.target.y - p.y, v.target.z - p.z) > 1e-3;
    if (!moved && this.theta === v.theta && this.phi === v.phi) return;
    this.swayed = true;
    if (moved) this._free = true;
    this.theta = v.theta;
    this.phi = v.phi;
    if (!this._free) {
      const f = stage.fit(this.phi, this.theta);
      v.target.set(...f.target);
      v.radius = f.radius;
    }
    this.keepPlace();
    this.changed(STILL);
  }

  private readonly onPress = (e: PointerEvent): void => {
    this.press ??= { x: e.clientX, y: e.clientY, moved: false };
  };

  private readonly onMove = (e: PointerEvent): void => {
    const p = this.press;
    if (!p || p.moved || Math.hypot(e.clientX - p.x, e.clientY - p.y) < TAP) return;
    p.moved = true;
    this.grab();
  };

  /** A hand turns the house of the video: the film goes, and the house stands where the film had it. */
  private grab(): void {
    if (!this._video) return;
    const film = this.renderRoot.querySelector("video");
    const at = this._file && film?.duration ? frameAngle(film.currentTime / film.duration, 1, this.theta) : null;
    clearTimeout(this.timer);
    this.drop();
    if (at !== null) this.takeOver(at);
  }

  private takeOver(theta: number): void {
    const stage = this.stage;
    if (!stage || stage.held || !this.turnFraming) return;
    stage.place(this.turnFraming(theta), theta, this.phi);
    stage.now();
  }

  /** The hand let go: the turn starts from this side, as steep as it was left. */
  private readonly onRelease = (): void => {
    const p = this.press;
    if (!p) return;
    this.press = null;
    if (this._video && p.moved && this.stage) this.turnTo(this.stage.theta, this.stage.phi, STILL_VIDEO);
    else if (this._video && this._file) this.play(!this._playing);
    else {
      if (this.cut && !p.moved) this.framed = "";
      this.kick(STILL);
    }
    this.cut = false;
  };

  private turnTo(theta: number, phi: number, wait: number): void {
    this.drop();
    this.theta = theta;
    this.phi = phi;
    if (this.stage && this.shown && this.framed && !this.stage.held) this.frame(this.stage, true, true);
    else this.framed = "";
    this.changed(wait, true);
  }

  /** The arrow keys turn the house as they turn the 3D view; plus and minus are the 3D view's own. */
  private readonly onTurnKey = (e: KeyboardEvent): void => {
    const [x, y] = [+(e.key === "ArrowRight") - +(e.key === "ArrowLeft"), +(e.key === "ArrowDown") - +(e.key === "ArrowUp")];
    if (e.shiftKey || (!x && !y)) return;
    e.preventDefault();
    e.stopPropagation();
    this.swayed = true;
    this.turnTo(this.theta - (x * Math.PI) / 16, Math.min(1.35, Math.max(0.12, this.phi + y * 0.12)), this._video ? STILL_VIDEO : STILL);
  };

  private play(on: boolean): void {
    this._playing = on;
    const film = this.renderRoot?.querySelector("video");
    if (!film) return;
    // a phone that saves power starts no video by itself: the button then says Play
    film.muted = true;
    if (on) film.play().catch(() => film.isConnected && (this._playing = !film.paused));
    else film.pause();
  }

  // ------------------------------------------------------------------ choices

  private setVideo(on: boolean): void {
    if (on === this._video) return;
    this._video = on;
    this.changed();
  }

  private pick(look: Shot): void {
    if (look.id === this._look.id) return;
    this._look = look;
    this.changed();
  }

  /** A floor, the whole house, its roof or the light (#849): the picture joins the others, in place of the last one made so. */
  private wish(w: Wish): void {
    const to = wished(this._look, w, this.dark);
    const offered = this.looks.filter((l) => !l.id.startsWith("own|"));
    const same = sameShot(offered.slice(1), to);
    if (!same) this.looks = [...offered, to];
    this.pick(same ?? to);
    void this.updateComplete.then(() => this.lookInSight());
  }

  private pickStyle(s: ShareStyle): void {
    const to = s.style.id === this.options.look.style.id ? null : s;
    if (to?.style.id === this._style?.style.id) return;
    this.setPlan(() => (this._style = to));
  }

  /** The next shape: portrait, square, landscape. */
  private nextShape(): void {
    const order = [...SHAPES].reverse();
    this._shape = order[(order.findIndex((s) => s.id === this._shape) + 1) % order.length]!.id;
    this.changed();
    this.say(this.shapeName, true, true);
  }

  private get shapeName(): string {
    return this.t(this._shape === "wide" ? "export_landscape" : this._shape === "square" ? "share_square" : "export_portrait");
  }

  /** The house or what lies round it changes: the thumbnails too. */
  private setPlan(change: () => void): void {
    change();
    this._thumbs = new Map();
    this.changed();
  }

  /** The options come up from the bottom unless the window is wide: pulled down they go. */
  private readonly puller = new SheetPull({
    on: () => !matchMedia("(min-width: 900px)").matches,
    close: () => this.setMore(""),
    veil: () => this.renderRoot.querySelector<HTMLElement>(".sh-veil"),
  });

  private readonly setMore = (on: typeof this._more): void => {
    if (on === this._more) return;
    const was = this._more;
    this._more = on;
    this.moreRelease?.();
    this.moreRelease = on ? this.layer(() => ((this.moreRelease = null), this.setMore("")), "share:more") : null;
    void this.updateComplete.then(() => {
      const sheet = this.renderRoot.querySelector<HTMLElement>(".sh-more");
      this.puller.attach(sheet);
      // the picture stands above the page of choices, not under it
      if (on === "choose" && sheet) this.style.setProperty("--sh-choose", `${sheet.offsetHeight}px`);
      this.renderRoot.querySelector<HTMLElement>(on ? ".sh-more" : was === "choose" ? ".sh-choose" : ".sh-more-btn")?.focus();
    });
  };

  // ------------------------------------------------------------------ handing over

  /** The file for what the preview shows, at once or as soon as it is made; null when something changed meanwhile. */
  private ready(): Promise<File | null> {
    if (this._file) return Promise.resolve(this._file.file);
    this._waits = true;
    this.kick(0);
    return new Promise((done) => this.waiting.push(done));
  }

  private async send(): Promise<void> {
    const made = this._file?.file;
    // a finished file goes to the share sheet in the same moment: the browser asks for that
    const file = made ?? (await this.ready());
    if (!file) return;
    if (!made && navigator.userActivation && !navigator.userActivation.isActive) return this.say(this.t("share_tap_again"));
    try {
      const how = await share(file);
      if (how === "late") this.say(this.t("share_tap_again"));
      if (how === "done") this.done("share_sent", true);
    } catch (err) {
      this.say(this.t("share_failed", { error: this.reason(err) }), false);
    }
  }

  private done(key: string, quiet = false): void {
    this.say(this.t(key), true, quiet);
    this._sent = true;
    clearTimeout(this.sentTimer);
    this.sentTimer = window.setTimeout(() => (this._sent = false), 2200);
  }

  private async save(): Promise<void> {
    this.setMore("");
    const file = await this.ready();
    if (!file) return;
    download(file);
    const app = inCompanion();
    this.done(app ? "share_saved_app" : "share_saved");
    // in an app the download may come to nothing: the picture lies there to be held and saved
    this._hold = app && !this._video;
  }

  private async copy(): Promise<void> {
    this.setMore("");
    try {
      await copyPicture(this.ready().then((f) => f ?? Promise.reject(new Cancelled())));
      this.done("share_copied");
    } catch (err) {
      if (!(err instanceof Cancelled) && this.isConnected) this.say(this.t("share_copy_failed"), false);
    }
  }

  private close = (): void => this.remove();

  private readonly onKey = (e: KeyboardEvent): void => {
    e.stopPropagation(); // the 3D view's own shortcuts stay out of the dialog
    if (e.key !== "Escape") return;
    if (this._more) this.setMore("");
    else this.close();
  };

  // ------------------------------------------------------------------ the page

  /** (said to the person at the screen only: no name is in a picture) */
  private lookName({ kind, light, floorId, roomId }: Shot): string {
    if (kind === "now") return this.t("share_now");
    const floor = this.options.building.floors.find((f) => f.id === floorId);
    const name = kind === "outside" ? this.t("share_outside") : (kind === "room" ? floor?.rooms.find((r) => r.id === roomId)?.name : floorId ? floor?.name : this.t("all_floors")) || this.t("share_picture");
    return `${name}, ${this.t(light === "day" ? "style_day" : "share_evening")}`;
  }

  private renderLooks() {
    return html`<div class="sh-looks" role="group" aria-label=${this.t("share_shows")}>
      ${this.looks.map((l) => {
        const name = this.lookName(l);
        return html`<button class="sh-look ${l.light === "day" ? "day" : ""}" aria-pressed=${String(l.id === this._look.id)} aria-label=${name} title=${name} @click=${() => this.pick(l)}>${this._thumbs.get(l.id) ?? nothing}</button>`;
      })}
    </div>`;
  }

  /** Save and Copy. On a phone with a share sheet they wait under More: the sheet has both. */
  private renderExtras(sheet: boolean, words: boolean) {
    const one = (name: "save" | "copy", key: string, act: () => void) => {
      const label = this.t(key);
      return html`<button class=${words ? "sh-row" : "sh-extra"} aria-label=${label} title=${label} @click=${act}>${icon(name)}${words ? html`<span>${label}</span>` : nothing}</button>`;
    };
    return html`${sheet ? one("save", "share_download", () => void this.save()) : nothing}${!this._video && canCopy() ? one("copy", "share_copy", () => void this.copy()) : nothing}`;
  }

  private renderGo(sheet: boolean) {
    const busy = this._progress !== null || this._waits;
    const part = this._progress ?? 0;
    const mark = busy
      ? html`<svg class="sh-ring ${this._progress === null ? "spin" : ""}" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="12" r="9.5" pathLength="100" stroke-dasharray="${this._progress === null ? 25 : Math.max(2, part * 100)} 100" />
        </svg>`
      : this._sent
        ? icon("check")
        : sheet
          ? uiIcon("share")
          : icon("save");
    const kinds = [["picture", icon("picture")], ["video", uiIcon("camera")]] as const;
    return html`<div class="sh-go">
      ${this._ways?.length === 0
        ? nothing
        : html`<div class="sh-kind" role="group" aria-label=${this.t("share_as")}>
            ${kinds.map(([k, sign]) => {
              const name = this.t(k === "video" ? "share_video" : "share_picture");
              return html`<button aria-pressed=${String(this._video === (k === "video"))} aria-label=${name} title=${name} @click=${() => this.setVideo(k === "video")}>${sign}</button>`;
            })}
          </div>`}
      <button class="sh-send ${busy ? "busy" : ""}" aria-busy=${String(busy)} ?disabled=${this._phase !== "ready"} @click=${() => void (sheet ? this.send() : this.save())}>
        ${mark}<span>${this.t(sheet ? "share_btn" : "share_download")}</span>
      </button>
      <div class="sh-extras ${sheet ? "wide" : ""}">${this.renderExtras(sheet, false)}</div>
    </div>`;
  }

  private check(label: string, value: boolean, set: (v: boolean) => void, note?: string) {
    return html`<label class="sh-row"
      ><span>${label}${note ? html`<small>${note}</small>` : nothing}</span
      ><input type="checkbox" role="switch" .checked=${value} @change=${(e: Event) => set((e.target as HTMLInputElement).checked)}
    /></label>`;
  }

  private renderMore(sheet: boolean) {
    const o = this.options;
    return html`<div class="sh-veil" @click=${() => this.setMore("")}></div>
      <div class="sh-more" role="group" tabindex="-1" aria-label=${this.t("more")}>
        <div class="sh-pull" data-pull aria-hidden="true"><i></i></div>
        <div class="sh-narrow">${sheet ? this.renderExtras(sheet, true) : nothing}</div>
        ${this.check(this.t("share_line"), this._made, (v) => ((this._made = v), this.credit(), this.changed(STILL)))}
        ${hasOwnModels(o.building, o.kind) ? this.check(this.t("share_models"), this._models, (v) => this.setPlan(() => (this._models = v)), this.t("share_models_hint")) : nothing}
        ${hasMap(o.building) ? this.check(this.t("share_map"), this._map, (v) => this.setPlan(() => (this._map = v)), this.t("share_map_hint")) : nothing}
        <p>${this.t("share_left_away")}</p>
      </div>`;
  }

  /** What the picture shows: its style, the whole house or a floor, the roof and the light (#849). */
  private renderChoose() {
    const { styles = [], look, building, seen } = this.options;
    const now = this._look;
    const style = this._style?.style.id ?? look.style.id;
    // (what is on the screen may be a floor)
    const floorId = now.roomId ? undefined : now.kind === "now" ? seen.floorId : now.floorId;
    const floors = [...building.floors].filter((f) => f.rooms.some((r) => r.points.length > 2)).sort((a, b) => b.elevation - a.elevation);
    const chip = (label: string, on: boolean, act: () => void) => html`<button class="sh-chip" aria-pressed=${String(on)} @click=${act}>${label}</button>`;
    return html`<div class="sh-more choose" role="group" tabindex="-1" aria-label=${this.t("share_choose")}>
        <div class="sh-pull" data-pull aria-hidden="true"><i></i></div>
        ${styles.length > 1
          ? html`<h3>${this.t("home_look_of")}</h3>
              <div class="sh-chips styles">
                ${styles.map(
                  (s) => html`<button class="sh-style" aria-pressed=${String(s.style.id === style)} @click=${() => this.pickStyle(s)}>
                    ${s.picture}<b>${s.name}</b>
                  </button>`,
                )}
              </div>`
          : nothing}
        <h3>${this.t("share_shows")}</h3>
        <div class="sh-chips">${chip(this.t("all_floors"), floorId === null, () => this.wish({ floorId: null }))}${floors.length > 1 ? floors.map((f) => chip(f.name, floorId === f.id, () => this.wish({ floorId: f.id }))) : nothing}</div>
        <div class="sh-chips">${chip(this.t("style_day"), now.light === "day", () => this.wish({ light: "day" }))}${chip(this.t("share_evening"), now.light === "evening", () => this.wish({ light: "evening" }))}${floorId === null && building.settings.roof?.type !== "none"
          ? html`<button class="sh-chip tick" role="switch" aria-checked=${String(now.roof)} @click=${() => this.wish({ roof: !now.roof })}>${now.roof ? icon("check") : nothing}${this.t("roof")}</button>`
          : nothing}</div>
      </div>`;
  }

  protected render() {
    const file = this._file;
    const sheet = canShare(new File([new Uint8Array(1)], fileName("png"), { type: "image/png" }));
    const msg = this._msg;
    const play = this.t(this._playing ? "tt_pause" : "tt_play");
    const shape = `${this.t("share_shape")}: ${this.shapeName}`;
    return html`<div class="sh" role="dialog" aria-modal="true" aria-label=${this.t("share_title")} tabindex="-1" @keydown=${this.onKey} ${modalFocus()}>
      <canvas class="sh-glow" width="48" height="48" aria-hidden="true"></canvas>
      <div class="sh-page ${this._more === "choose" ? "choosing" : ""}" ?inert=${this._more === "more"}>
        <button class="sh-round sh-close" aria-label=${this.t("close")} title=${this.t("close")} @click=${this.close}>${uiIcon("x")}</button>
        <div class="sh-stage">
          <div class="sh-view ${this._phase}">
            ${file && this._video
              ? html`<video class="sh-file" src=${file.url} loop muted playsinline aria-label=${this.t("share_preview")}></video>
                  <button class="sh-round sh-play" aria-label=${play} title=${play} @click=${() => this.play(!this._playing)}>${icon(this._playing ? "pause" : "play")}</button>`
              : nothing}
            ${file && this._hold ? html`<img class="sh-file sh-hold" src=${file.url} alt=${this.t("share_preview")} draggable="false" @click=${() => (this._hold = false)} />` : nothing}
            ${this._free && !this._video ? html`<button class="sh-round sh-fit" aria-label=${this.t("fit")} title=${this.t("fit")} @click=${() => ((this.framed = ""), this.changed())}>${uiIcon("expand")}</button>` : nothing}
          </div>
          ${this._phase === "loading" ? html`<svg class="sh-ring spin sh-wait" viewBox="0 0 24 24" role="img" aria-label=${this.t("loading")}><circle cx="12" cy="12" r="9.5" /><circle cx="12" cy="12" r="9.5" pathLength="100" stroke-dasharray="25 100" /></svg>` : nothing}
          <p class="sh-msg ${msg ? (msg.quiet ? "quiet" : msg.ok ? "ok" : "bad") : ""}" role="status">${msg?.text ?? ""}</p>
        </div>
        <div class="sh-tools">
          <button class="sh-round sh-choose" aria-expanded=${String(this._more === "choose")} @click=${() => this.setMore(this._more ? "" : "choose")}>${icon("palette")}<span>${this.t("share_choose")}</span></button>
          <button class="sh-round" aria-label=${shape} title=${shape} @click=${() => this.nextShape()}>${icon(this._shape)}</button>
          <button class="sh-round sh-more-btn" aria-expanded=${String(this._more === "more")} aria-label=${this.t("more")} title=${this.t("more")} @click=${() => this.setMore("more")}>${uiIcon("more")}</button>
        </div>
        <div class="sh-bar">${this.renderLooks()}${this.renderGo(sheet)}<p class="sh-safe">${this.t("share_safe")}</p></div>
      </div>
      ${this._more === "more" ? this.renderMore(sheet) : this._more ? this.renderChoose() : nothing}
    </div>`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 20;
        /* a dark room in every look: the picture is what is bright */
        --sh-page: #080c15;
        --sh-glass: rgba(9, 13, 24, 0.62);
        --sh-line: rgba(255, 255, 255, 0.16);
        --sh-soft: rgba(255, 255, 255, 0.1);
        /* Home Assistant's app tells the edges in values of its own */
        --sh-safe-top: var(--safe-area-inset-top, env(safe-area-inset-top, 0px));
        --sh-safe-bottom: var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px));
        --sh-safe-left: var(--safe-area-inset-left, env(safe-area-inset-left, 0px));
        --sh-safe-right: var(--safe-area-inset-right, env(safe-area-inset-right, 0px));
        --sh-top: max(10px, var(--sh-safe-top));
        --sh-left: max(12px, var(--sh-safe-left));
        --sh-right: max(12px, var(--sh-safe-right));
      }
      :host([contrast]) {
        --sh-page: #000;
        --sh-glass: #000;
        --sh-line: #fff;
        --sh-soft: #000;
      }
      .sh {
        position: absolute;
        inset: 0;
        overflow: hidden;
        overflow: clip;
        outline: none;
        background: var(--sh-page);
        color: #fff;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
      }
      .sh-glow {
        position: absolute;
        width: 100%;
        height: 100%;
        opacity: 0.3;
      }
      :host([contrast]) .sh-glow {
        display: none;
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        padding: 0;
        cursor: pointer;
      }
      button:focus-visible,
      input:focus-visible,
      .sh-view:has(.share-host canvas:focus-visible) {
        outline: 3px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .sh-page {
        position: absolute;
        inset: 0;
        display: grid;
        grid-template: minmax(0, 1fr) auto / minmax(0, 1fr);
      }
      .sh-stage {
        position: relative;
        display: grid;
        place-items: center;
        min-height: 0;
        margin-top: var(--sh-safe-top);
      }
      .sh-view {
        position: relative;
        overflow: hidden;
        border-radius: 14px;
        box-shadow: 0 0 0 1px var(--sh-line);
        touch-action: none;
        transition: opacity 0.35s;
      }
      .sh-view.full {
        border-radius: 0 0 14px 14px;
      }
      .sh-view:not(.ready, .hung) {
        opacity: 0;
      }
      .share-canvas,
      .sh-file {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
        object-fit: cover;
        pointer-events: none;
      }
      .sh-hold {
        z-index: 1;
        pointer-events: auto;
        -webkit-touch-callout: default;
      }
      /* the 3D view that is filmed: unseen over the picture, it takes the fingers */
      .share-host {
        position: absolute;
        left: 0;
        top: 0;
        transform-origin: 0 0;
        opacity: 0;
        overflow: hidden;
        cursor: grab;
      }
      .share-host:active {
        cursor: grabbing;
      }
      .share-host .fp3d-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        touch-action: none;
      }
      .share-host .fp3d-labels {
        visibility: hidden;
        pointer-events: none;
      }
      .sh-round,
      .sh-extra {
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        font-size: 18px;
        background: var(--sh-glass);
        box-shadow: inset 0 0 0 1px var(--sh-line);
      }
      .sh-round:hover,
      .sh-extra:hover {
        box-shadow: inset 0 0 0 1px #fff;
      }
      .sh-close,
      .sh-tools {
        position: absolute;
        top: var(--sh-top);
        z-index: 2;
      }
      .sh-close {
        left: var(--sh-left);
      }
      .sh-tools {
        right: var(--sh-right);
        display: flex;
        gap: 8px;
      }
      .sh-choose {
        width: auto;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 16px 0 13px;
        border-radius: 999px;
      }
      .sh-choose span {
        font-size: 14.5px;
        font-weight: 600;
        white-space: nowrap;
      }
      .sh-play,
      .sh-fit {
        position: absolute;
        left: 12px;
        bottom: 12px;
        z-index: 1;
      }
      .sh-bar {
        position: relative;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        align-items: center;
        gap: 10px 20px;
        padding: 10px var(--sh-right) max(10px, var(--sh-safe-bottom)) var(--sh-left);
      }
      .sh-looks {
        display: flex;
        gap: 8px;
        max-width: 100%;
        padding: 3px;
        margin: -3px;
        box-sizing: border-box;
        overflow-x: auto;
        overscroll-behavior: contain;
        scrollbar-width: none;
      }
      .sh-look {
        flex: none;
        width: 56px;
        height: 56px;
        overflow: hidden;
        border-radius: 12px;
        background: #1a2540;
        box-shadow: 0 0 0 1px var(--sh-line);
        opacity: 0.78;
        transition: opacity 0.2s;
      }
      .sh-look.day {
        background: #7f93ad;
      }
      .sh-look:hover {
        opacity: 1;
      }
      .sh-look[aria-pressed="true"] {
        opacity: 1;
        box-shadow: 0 0 0 3px #fff;
      }
      .sh-look canvas {
        display: block;
        width: 100%;
        height: 100%;
        animation: sh-in 0.3s;
      }
      @keyframes sh-in {
        from {
          opacity: 0;
        }
      }
      .sh-go {
        display: flex;
        gap: 10px;
        flex: 0 1 420px;
        min-width: min(100%, 320px);
      }
      .sh-kind {
        flex: none;
        display: flex;
        padding: 4px;
        border-radius: 999px;
        background: var(--sh-soft);
        box-shadow: inset 0 0 0 1px var(--sh-line);
      }
      .sh-kind button {
        width: 46px;
        height: 44px;
        display: grid;
        place-items: center;
        font-size: 19px;
        border-radius: 999px;
      }
      .sh-kind button[aria-pressed="true"] {
        background: #fff;
        color: #0b1120;
      }
      .sh-send {
        flex: 1;
        min-width: 0;
        min-height: 52px;
        padding: 4px 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        border-radius: 999px;
        font-size: 17px;
        font-weight: 650;
        line-height: 1.15;
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        transition: box-shadow 0.25s;
      }
      .sh-send > svg {
        flex: none;
      }
      .sh-send:hover {
        filter: brightness(1.12);
      }
      .sh-send.busy {
        box-shadow: inset 0 0 0 40px rgba(0, 0, 0, 0.32);
      }
      .sh-send:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .sh-ring {
        width: 24px;
        height: 24px;
        fill: none;
        stroke: currentColor;
        stroke-width: 3;
        stroke-linecap: round;
        transform: rotate(-90deg);
      }
      .sh-ring circle:first-child {
        opacity: 0.28;
      }
      .sh-ring.spin {
        animation: sh-spin 0.9s linear infinite;
      }
      @keyframes sh-spin {
        from {
          transform: rotate(-90deg);
        }
        to {
          transform: rotate(270deg);
        }
      }
      .sh-wait {
        position: absolute;
        width: 36px;
        height: 36px;
      }
      .sh-extras {
        display: contents;
      }
      .sh-extra {
        flex: none;
        width: 52px;
        height: 52px;
        background: var(--sh-soft);
      }
      .sh-safe {
        flex: 1 0 100%;
        margin: -2px 0 0;
        text-align: center;
        font-size: 12.5px;
        line-height: 1.3;
        color: rgba(255, 255, 255, 0.72);
      }
      .sh-msg {
        position: absolute;
        bottom: 66px;
        left: 50%;
        z-index: 2;
        transform: translateX(-50%);
        width: max-content;
        max-width: min(420px, calc(100% - 24px));
        box-sizing: border-box;
        margin: 0;
        padding: 9px 16px;
        border-radius: 14px;
        text-align: center;
        font-size: 14px;
        line-height: 1.35;
        background: rgba(9, 13, 24, 0.88);
        box-shadow: inset 0 0 0 1px var(--sh-line);
      }
      .sh-msg.bad {
        box-shadow: inset 0 0 0 2px var(--fp3d-danger);
      }
      .sh-msg:empty,
      .sh-msg.quiet {
        opacity: 0;
        pointer-events: none;
      }
      .sh-veil {
        position: absolute;
        inset: 0;
        z-index: 3;
        background: rgba(0, 0, 0, 0.35);
      }
      .sh-more {
        position: absolute;
        z-index: 4;
        left: 0;
        right: 0;
        bottom: 0;
        max-height: 85%;
        overflow: auto;
        box-sizing: border-box;
        outline: none;
        padding: 8px calc(var(--sh-right) + 6px) max(14px, var(--sh-safe-bottom)) calc(var(--sh-left) + 6px);
        border-radius: 20px 20px 0 0;
        background: #141b2b;
        box-shadow: 0 0 0 1px var(--sh-line);
      }
      :host([contrast]) .sh-more {
        background: #000;
      }
      .sh-more.choose {
        max-height: 60%;
        z-index: 1;
      }
      .choosing .sh-bar {
        visibility: hidden;
        height: calc(var(--sh-choose, 300px) + 8px);
        padding: 0;
        overflow: hidden;
      }
      .sh-more h3 {
        margin: 10px 0 8px;
        font-size: 13px;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.72);
      }
      .sh-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 10px;
      }
      .sh-chips.styles {
        flex-wrap: nowrap;
        overflow-x: auto;
        overscroll-behavior: contain;
        scrollbar-width: none;
        padding: 3px;
        margin: -3px -3px 7px;
      }
      .sh-chip {
        min-height: 44px;
        padding: 0 16px;
        border-radius: 14px;
        font-size: 15px;
        background: var(--sh-soft);
      }
      .sh-chip[aria-pressed="true"] {
        background: #fff;
        color: #0b1120;
      }
      .sh-chip.tick {
        display: flex;
        align-items: center;
        gap: 7px;
        margin-left: auto;
        box-shadow: inset 0 0 0 1px var(--sh-line);
      }
      :host([contrast]) .sh-chip {
        box-shadow: inset 0 0 0 1px #fff;
      }
      .sh-style {
        flex: none;
        width: 88px;
        display: grid;
        gap: 6px;
        align-content: start;
      }
      .sh-style .sw-house {
        display: grid;
        place-items: center;
        height: 54px;
        overflow: hidden;
        border-radius: 12px;
        box-shadow: 0 0 0 1px var(--sh-line);
      }
      .sh-style svg {
        width: 100%;
        height: 88%;
      }
      .sh-style b {
        font-size: 13px;
        font-weight: 500;
        line-height: 1.2;
        overflow-wrap: anywhere;
      }
      .sh-style[aria-pressed="true"] .sw-house {
        box-shadow: 0 0 0 3px #fff;
      }
      .sh-style[aria-pressed="true"] b {
        font-weight: 700;
      }
      .sh-pull {
        display: grid;
        place-items: center;
        height: 22px;
        margin-top: -8px;
        touch-action: none;
      }
      .sh-pull i {
        ${unsafeCSS(PULL_BAR)}
      }
      .sh-row {
        display: flex;
        align-items: center;
        gap: 14px;
        width: 100%;
        min-height: 50px;
        padding: 6px 0;
        box-sizing: border-box;
        text-align: left;
        font-size: 15.5px;
        cursor: pointer;
      }
      .sh-row + .sh-row,
      .sh-narrow:not(:empty) + .sh-row {
        border-top: 1px solid rgba(255, 255, 255, 0.1);
      }
      .sh-row > svg {
        font-size: 20px;
      }
      .sh-row > span {
        flex: 1;
        min-width: 0;
      }
      .sh-row small {
        display: block;
        margin-top: 2px;
        font-size: 13px;
        line-height: 1.35;
        color: rgba(255, 255, 255, 0.72);
      }
      .sh-row input {
        appearance: none;
        -webkit-appearance: none;
        flex: none;
        width: 48px;
        height: 28px;
        margin: 0;
        border-radius: 999px;
        background: radial-gradient(circle at 14px 50%, #fff 10px, transparent 10.5px) rgba(255, 255, 255, 0.24);
        cursor: pointer;
      }
      .sh-row input:checked {
        background: radial-gradient(circle at 34px 50%, var(--fp3d-primary-text) 10px, transparent 10.5px) var(--fp3d-primary);
      }
      :host([contrast]) .sh-row input {
        box-shadow: 0 0 0 2px #fff;
      }
      .sh-more p {
        margin: 8px 0 0;
        font-size: 13px;
        line-height: 1.4;
        color: rgba(255, 255, 255, 0.72);
      }
      @media (max-width: 899px) {
        .sh-extras.wide {
          display: none;
        }
      }
      @media (min-width: 900px) {
        .sh-pull,
        .sh-narrow {
          display: none;
        }
        .sh-narrow + .sh-row {
          border-top: 0 !important;
        }
        .sh-bar {
          padding-top: 14px;
        }
        .sh-stage {
          margin: 14px 124px 0 68px;
        }
        .sh-view.full {
          border-radius: 14px;
        }
        .sh-more {
          left: auto;
          top: calc(var(--sh-top) + 54px);
          right: var(--sh-right);
          bottom: auto;
          width: 360px;
          padding: 8px 18px 16px;
          border-radius: 18px;
        }
        .sh-veil {
          background: none;
        }
        /* the page of choices stands beside the picture */
        .choosing .sh-bar {
          visibility: visible;
          height: auto;
          padding: 14px 390px max(10px, var(--sh-safe-bottom)) var(--sh-left);
        }
        .choosing .sh-stage {
          margin-right: 390px;
        }
        .sh-chips.styles {
          flex-wrap: wrap;
        }
        .sh-style {
          width: 75px;
        }
      }
      /* a phone on its side: the picture keeps the height, everything else stands beside it */
      @media (max-height: 520px) and (orientation: landscape) {
        .sh-page {
          grid-template: minmax(0, 1fr) / minmax(0, 1fr) auto;
        }
        .sh-stage {
          margin: 0 0 0 var(--sh-safe-left);
        }
        .sh-view.full {
          border-radius: 0 14px 14px 0;
        }
        .sh-bar {
          width: calc(168px + var(--sh-safe-right));
          box-sizing: border-box;
          flex-flow: column;
          flex-wrap: nowrap;
          justify-content: flex-end;
          padding-top: calc(var(--sh-top) + 54px);
        }
        .sh-looks {
          flex: 0 1 auto;
          min-height: 60px;
          flex-wrap: wrap;
          justify-content: center;
          overflow: hidden auto;
        }
        .sh-go {
          flex: none;
          min-width: 0;
          width: 100%;
          flex-wrap: wrap;
          justify-content: center;
        }
        .sh-send {
          flex: 1 0 100%;
        }
        .sh-safe {
          flex: none;
        }
        .sh-more {
          left: auto;
          width: min(380px, 100%);
          max-height: 100%;
          border-radius: 18px 0 0 0;
        }
        .sh-more.choose {
          width: calc(350px + var(--sh-safe-right));
          top: calc(var(--sh-top) + 54px);
          max-height: none;
        }
        .choosing .sh-bar {
          width: calc(350px + var(--sh-safe-right));
          height: auto;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        * {
          transition: none !important;
        }
        .sh-look canvas {
          animation: none;
        }
      }
    `,
  ];
}

defineElement("h3d-share-dialog", ShareDialog);

export function openShareDialog(options: ShareOptions): ShareDialog {
  document.querySelector("h3d-share-dialog")?.remove();
  const el = document.createElement("h3d-share-dialog") as ShareDialog;
  el.options = options;
  dress(el, options.from);
  let full: Element | null = document.fullscreenElement;
  while (full?.shadowRoot?.fullscreenElement) full = full.shadowRoot.fullscreenElement;
  (full ?? document.body).append(el);
  return el;
}
