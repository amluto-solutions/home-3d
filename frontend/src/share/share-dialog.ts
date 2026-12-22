// The Share dialog (#717): a picture of the house or a slow turn round it, made on this device. The person sees what
// goes out before it does – the preview and the file are drawn by the same stage from the same private copy of the plan
// (private-plan.ts). The 3D view it was opened from rests meanwhile and is exactly as it was afterwards.

import { css, html, LitElement, nothing } from "lit";
import { focusScheme, hostScheme } from "../components/ask-dialog.ts";
import { defineElement } from "../define.ts";
import { modalFocus } from "../dialog-focus.ts";
import type { Building } from "../model.ts";
import { controls, tokens } from "../styles.ts";
import { uiIcon } from "../ui-icons.ts";
import { onVeil } from "../veil.ts";
import { fileName, videoWays, type VideoWay } from "./formats.ts";
import { canCopy, canShare, copyPicture, download, inCompanion, share } from "./hand-over.ts";
import { Cancelled, makePicture, makeVideo, type Job } from "./make.ts";
import { hasMap, hasOwnModels, shareLamp, sharePlan, type ShareKind, type ShareLamp } from "./private-plan.ts";
import { ShareStage, stageSize, type Light, type StageLook, type StageViewer } from "./stage.ts";
import { frameAngle, SHAPES, TURN_SECONDS, type Framing, type Shape, type ShapeId } from "./turn.ts";

export interface ShareOptions {
  building: Building;
  /** Makes a 3D view in a host element (the 3D bundle's createViewer, with this screen's quality). */
  create: (host: HTMLElement) => StageViewer;
  /** Lends the view the roof and facade patterns, once a plan is on it. */
  dress: (viewer: StageViewer) => Promise<void>;
  look: StageLook;
  explode: boolean;
  /** The floor the 3D view shows; null = the whole house. */
  floorId: string | null;
  /** Where its camera stands. */
  view: { theta: number; phi: number } | null;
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

type Phase = "loading" | "ready" | "making" | "done" | "failed";

const size = (bytes: number, lang: string): string => new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(bytes / 1_000_000);

export class ShareDialog extends LitElement {
  static properties = {
    _phase: { state: true },
    _video: { state: true },
    _shape: { state: true },
    _floor: { state: true },
    _light: { state: true },
    _made: { state: true },
    _map: { state: true },
    _models: { state: true },
    _apart: { state: true },
    _ways: { state: true },
    _playing: { state: true },
    _free: { state: true },
    _progress: { state: true },
    _msg: { state: true },
    _file: { state: true },
  };

  options!: ShareOptions;
  private declare _phase: Phase;
  private declare _video: boolean;
  private declare _shape: ShapeId;
  private declare _floor: string;
  private declare _light: Light;
  private declare _made: boolean;
  private declare _map: boolean;
  private declare _models: boolean;
  private declare _apart: boolean;
  /** null: still asking the browser. */
  private declare _ways: VideoWay[] | null;
  private declare _playing: boolean;
  /** The picture's camera was zoomed or moved by hand: it keeps its place. */
  private declare _free: boolean;
  private declare _progress: number;
  private declare _msg: { text: string; ok: boolean } | null;
  private declare _file: { file: File; url: string } | null;

  private stage: ShareStage | null = null;
  private job: Job | null = null;
  private showing = 0;
  private theta = -0.6;
  private phi = 1;
  private turnFrame = 0;
  private turnFrom = 0;
  private turnFraming: Framing | null = null;
  private pressed = false;
  private placed = { radius: 0, x: 0, y: 0, z: 0 };
  private resizer: ResizeObserver | null = null;
  private backRelease: (() => void) | null = null;
  private plans = new Map<string, Building>();

  constructor() {
    super();
    this._phase = "loading";
    this._video = false;
    this._shape = "wide";
    this._floor = "all";
    this._light = "day";
    this._made = true;
    this._map = false;
    this._models = false;
    this._apart = false;
    this._ways = null;
    this._playing = false;
    this._free = false;
    this._progress = 0;
    this._msg = null;
    this._file = null;
  }

  private t(key: string, vars?: Record<string, string | number>): string {
    return this.options.t(key, vars);
  }

  private get shape(): Shape {
    return SHAPES.find((s) => s.id === this._shape)!;
  }

  private get floors() {
    return this.options.building.floors.filter((f) => f.rooms.some((r) => r.points.length >= 3)).sort((a, b) => a.elevation - b.elevation);
  }

  connectedCallback(): void {
    super.connectedCallback();
    const o = this.options;
    if (o.floorId && this.floors.length > 1 && this.floors.some((f) => f.id === o.floorId)) this._floor = o.floorId;
    this._apart = o.explode;
    // the dark looks live from their lamps, the light ones from the sun
    this._light = o.look.style.base === "day" || o.look.style.base === "realistic" ? "day" : "evening";
    if (matchMedia("(orientation: portrait) and (max-width: 700px)").matches) this._shape = "tall";
    if (o.view) {
      this.theta = o.view.theta;
      this.phi = Math.min(1.25, Math.max(0.6, o.view.phi));
    }
    window.addEventListener("pointerup", this.onRelease, true);
    window.addEventListener("pointercancel", this.onRelease, true);
    o.rest(true);
    // Back closes the dialog before it leaves the page: the panel's history lends its hook (back-stack.ts)
    const nav = (globalThis as { __fp3dNavOpen?: (close: () => void, key: string) => () => void }).__fp3dNavOpen;
    this.backRelease = nav?.(() => ((this.backRelease = null), this.close()), "share:dialog") ?? null;
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.job) this.job.cancelled = true;
    this.showing++;
    cancelAnimationFrame(this.turnFrame);
    window.removeEventListener("pointerup", this.onRelease, true);
    window.removeEventListener("pointercancel", this.onRelease, true);
    this.resizer?.disconnect();
    this.stage?.dispose();
    this.stage = null;
    this.dropFile();
    this.backRelease?.();
    this.backRelease = null;
    this.options.rest(false);
  }

  protected firstUpdated(): void {
    void this.start();
  }

  private async start(): Promise<void> {
    const o = this.options;
    const box = this.renderRoot.querySelector<HTMLElement>(".sh-view")!;
    try {
      const stage = new ShareStage(box, o.create, o.look, this.shape);
      this.stage = stage;
      stage.viewer.setDescription(this.t("share_preview"));
      stage.beforeFrame = () => this.follow();
      this.resizer = new ResizeObserver(() => this.layout());
      this.resizer.observe(box);
      this.layout();
      stage.host.addEventListener("pointerdown", this.onPress, true);
      stage.host.addEventListener("keydown", this.onTurnKey);
    } catch (err) {
      this.fail(err);
      return;
    }
    void this.findWays();
    await this.show();
    if (!this.stage) return;
    await o.dress(this.stage.viewer).catch(() => undefined);
    this.stage?.redraw();
  }

  /** What this browser can film, for the shape chosen. */
  private async findWays(): Promise<void> {
    const shape = this.shape;
    const ways = await (this.options.ways ?? videoWays)(shape, !!this.stage?.viewer.low).catch(() => []);
    if (shape !== this.shape) return;
    this._ways = ways;
    if (!ways.length && this._video) this.setVideo(false);
  }

  /** The private copy of the plan for the switches as they stand (kept: the same plan is not built twice). */
  private plan(): Building {
    const key = `${this._map}|${this._models}`;
    let plan = this.plans.get(key);
    if (!plan) this.plans.set(key, (plan = sharePlan(this.options.building, { map: this._map, ownModels: this._models, hidden: this.options.hidden, kind: this.options.kind })));
    return plan;
  }

  /** Puts the choices on the stage. */
  private async show(): Promise<void> {
    const stage = this.stage;
    if (!stage) return;
    const mine = ++this.showing;
    this._phase = "loading";
    this.stopTurn();
    const plan = this.plan();
    this.credit();
    try {
      const lit = this._light === "evening";
      const ok = await stage.show(
        { plan, lamps: this.options.lamps(plan).map((m, i) => shareLamp(m, i, lit)), floorId: this._floor === "all" ? null : this._floor, explode: this._apart, light: this._light },
        () => mine !== this.showing,
      );
      if (!ok) return;
      this._phase = "ready";
      this.aim();
      if (this._video && this._playing) this.startTurn();
    } catch (err) {
      if (mine === this.showing) this.fail(err);
    }
  }

  private fail(err: unknown): void {
    console.error("Home 3D: share", err);
    this.stopTurn();
    this._phase = "failed";
    const text = /WebGL/i.test(String(err)) ? this.t("error_webgl") : this.t("share_failed", { error: String((err as Error)?.message ?? err) });
    this._msg = { text, ok: false };
  }

  private credit(): void {
    if (!this.stage) return;
    this.stage.credits = { made: this._made ? this.t("share_made_with") : null, map: this._map ? this.options.mapCredit : null };
    this.stage.redraw();
  }

  // ------------------------------------------------------------------ the preview's camera

  /** The box follows the shape and the window; the 3D view's own element is as large as the stage and shrunk into it. */
  private layout(): void {
    const stage = this.stage;
    const box = this.renderRoot.querySelector<HTMLElement>(".sh-view");
    if (!stage || !box?.clientWidth) return;
    stage.host.style.transform = `scale(${box.clientWidth / stageSize(this.shape)[0]})`;
    stage.setPreview(box.clientWidth);
  }

  /** Frames the house anew for the angle it is seen from. */
  private aim(): void {
    const stage = this.stage;
    if (!stage) return;
    this._free = false;
    this.turnFraming = this._video ? stage.fit(this.phi) : null;
    const f = this.turnFraming ?? stage.fit(this.phi, this.theta);
    stage.place(f, this.theta, this.phi, this._video ? 1 : 5);
    this.keepPlace();
  }

  private keepPlace(): void {
    const v = this.stage!.viewer.controls.view;
    this.placed = { radius: v.radius, x: v.target.x, y: v.target.y, z: v.target.z };
  }

  /** Before each frame of the preview: a picture stays framed while the house is turned, until it is zoomed or moved. */
  private follow(): void {
    const stage = this.stage;
    if (!stage || this._phase !== "ready" || this._video) return;
    const v = stage.viewer.controls.view;
    const p = this.placed;
    if (!this._free && (Math.abs(v.radius - p.radius) > 1e-3 || Math.hypot(v.target.x - p.x, v.target.y - p.y, v.target.z - p.z) > 1e-3)) this._free = true;
    if (this.theta === v.theta && this.phi === v.phi) return;
    this.theta = v.theta;
    this.phi = v.phi;
    if (this._free) return;
    const f = stage.fit(this.phi, this.theta);
    v.target.set(...f.target);
    v.radius = f.radius;
    this.keepPlace();
  }

  private startTurn(): void {
    cancelAnimationFrame(this.turnFrame);
    this.turnFrom = performance.now();
    const step = (now: number) => {
      this.turnFrame = requestAnimationFrame(step);
      const stage = this.stage;
      if (!stage || !this.turnFraming || this.pressed || this._phase !== "ready") return;
      const at = (Math.max(0, now - this.turnFrom) / (TURN_SECONDS * 1000)) % 1;
      stage.place(this.turnFraming, frameAngle(at, 1, this.theta), this.phi);
    };
    this.turnFrame = requestAnimationFrame(step);
  }

  private stopTurn(): void {
    cancelAnimationFrame(this.turnFrame);
    this.turnFrame = 0;
  }

  private readonly onPress = (): void => {
    this.pressed = true;
  };

  /** The hand let go: the turn starts from this side, as steep as it was left. */
  private readonly onRelease = (): void => {
    if (!this.pressed) return;
    this.pressed = false;
    this.takeAngle();
  };

  private takeAngle(): void {
    const stage = this.stage;
    if (!stage || !this._video || this._phase !== "ready") return;
    this.theta = stage.theta;
    this.phi = stage.phi;
    this.aim();
    if (this._playing) this.startTurn();
  }

  private readonly onTurnKey = (e: KeyboardEvent): void => {
    if (!/^Arrow/.test(e.key) || !this._video) return;
    // the 3D view has turned by its own key handler; the turn starts from there
    if (this._playing) this.setPlaying(false);
    requestAnimationFrame(() => this.takeAngle());
  };

  private setPlaying(on: boolean): void {
    this._playing = on;
    if (on) this.startTurn();
    else {
      this.stopTurn();
      if (this.stage) this.theta = this.stage.theta;
    }
  }

  // ------------------------------------------------------------------ choices

  private setVideo(on: boolean): void {
    if (on === this._video) return;
    this._video = on;
    this._msg = null;
    // a turning picture nobody asked for: not with reduced motion
    this._playing = on && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!on) {
      this.stopTurn();
      if (this.stage) this.theta = this.stage.theta;
    }
    if (this._phase !== "ready") return;
    this.aim();
    if (this._playing) this.startTurn();
  }

  private async setShape(id: ShapeId): Promise<void> {
    if (id === this._shape) return;
    this._shape = id;
    this._msg = null;
    await this.updateComplete;
    this.stage?.setShape(this.shape);
    this.layout();
    void this.findWays();
    if (this._phase === "ready") {
      this.aim();
      if (this._video && this._playing) this.startTurn();
    }
  }

  private choose(change: () => void): void {
    change();
    this._msg = null;
    void this.show();
  }

  // ------------------------------------------------------------------ making and handing over

  private dropFile(): void {
    const had = this._file;
    this._file = null;
    // a download may still be reading its own address of the file; this one only showed it
    if (had) URL.revokeObjectURL(had.url);
  }

  private async make(): Promise<File | null> {
    const stage = this.stage;
    if (!stage || this._phase !== "ready") return null;
    const job: Job = { cancelled: false, progress: (n) => (this._progress = n) };
    this.job = job;
    this._msg = null;
    this._progress = 0;
    this.stopTurn();
    this._phase = "making";
    try {
      const made = this._video ? await makeVideo(stage, this._ways ?? [], this.theta, this.phi, job) : await makePicture(stage, this.shape.picture);
      if (job.cancelled) return null;
      this._phase = "ready";
      return made;
    } catch (err) {
      if (!this.isConnected) return null;
      this._phase = "ready";
      if (!(err instanceof Cancelled)) {
        console.error("Home 3D: share", err);
        this._msg = { text: this.t(this._video ? "share_video_failed" : "share_failed", { error: String((err as Error)?.message ?? err) }), ok: false };
      }
      return null;
    } finally {
      this.job = null;
      if (this.isConnected && this._video && this._playing && this._phase === "ready" && !this._file) this.startTurn();
    }
  }

  /** Shows the finished file, with the buttons to hand it over. */
  private present(file: File): void {
    this.dropFile();
    this.stopTurn();
    this._file = { file, url: URL.createObjectURL(file) };
    this._phase = "done";
  }

  private again(): void {
    this.dropFile();
    this._msg = null;
    this._phase = "ready";
    if (this._video && this._playing) this.startTurn();
  }

  private async makeAndPresent(): Promise<void> {
    const file = await this.make();
    if (file) this.present(file);
  }

  private async send(file: File): Promise<void> {
    try {
      const how = await share(file);
      if (how === "done") this._msg = { text: this.t("share_sent"), ok: true };
      else if (how === "late") {
        if (this._phase !== "done") this.present(file);
        this._msg = { text: this.t("share_tap_again"), ok: true };
      }
    } catch (err) {
      if (this._phase !== "done") this.present(file);
      this._msg = { text: this.t("share_failed", { error: String((err as Error)?.message ?? err) }), ok: false };
    }
  }

  private save(file: File): void {
    download(file);
    this._msg = { text: this.t(inCompanion() ? "share_saved_app" : "share_saved"), ok: true };
  }

  private async sharePicture(): Promise<void> {
    const file = await this.make();
    if (file) await this.send(file);
  }

  private async savePicture(): Promise<void> {
    const file = await this.make();
    if (!file) return;
    // in an app the download may come to nothing: the picture stays in sight, to be held and saved
    if (inCompanion()) this.present(file);
    this.save(file);
  }

  private async copy(file?: File): Promise<void> {
    try {
      const made = file ? Promise.resolve(file) : this.make().then((f) => f ?? Promise.reject(new Cancelled()));
      await copyPicture(made);
      this._msg = { text: this.t("share_copied"), ok: true };
    } catch (err) {
      if (!(err instanceof Cancelled) && this.isConnected && !this._msg) this._msg = { text: this.t("share_copy_failed"), ok: false };
    }
  }

  private cancelJob(): void {
    if (this.job) this.job.cancelled = true;
  }

  private close = (): void => this.remove();

  private readonly onKey = (e: KeyboardEvent): void => {
    e.stopPropagation(); // the 3D view's own shortcuts stay out of the dialog
    if (e.key !== "Escape") return;
    if (this.job) this.cancelJob();
    else this.close();
  };

  // ------------------------------------------------------------------ the dialog

  private seg<T extends string>(label: string, value: T, choices: readonly (readonly [T, string, boolean?])[], set: (v: T) => void) {
    return html`<div class="sh-field">
      <span class="sh-label">${label}</span>
      <div class="fp3d-seg" role="group" aria-label=${label}>
        ${choices.map(([v, text, off]) => html`<button type="button" aria-pressed=${String(v === value)} ?disabled=${!!off} @click=${() => set(v)}>${text}</button>`)}
      </div>
    </div>`;
  }

  private check(label: string, value: boolean, set: (v: boolean) => void, note?: string, warn = false) {
    return html`<label class="sh-check"
      ><input type="checkbox" .checked=${value} @change=${(e: Event) => set((e.target as HTMLInputElement).checked)} /><span
        >${label}${note ? html`<small class=${warn ? "warn" : ""}>${note}</small>` : nothing}</span
      ></label
    >`;
  }

  private renderChoices() {
    const o = this.options;
    const b = o.building;
    const none = !!this._ways && !this._ways.length;
    const floors = this.floors;
    const busy = this._phase === "making";
    return html`<div class="sh-choices" ?inert=${busy}>
      ${this.seg(this.t("share_as"), this._video ? "video" : "picture", [["picture", this.t("share_picture")], ["video", this.t("share_video"), none]] as const, (v) => this.setVideo(v === "video"))}
      ${none ? html`<p class="fp3d-sub">${this.t("share_no_video")}</p>` : nothing}
      ${this.seg(this.t("share_shape"), this._shape, [["wide", this.t("export_landscape")], ["square", this.t("share_square")], ["tall", this.t("export_portrait")]] as const, (v) => void this.setShape(v))}
      ${floors.length > 1
        ? html`<label class="fp3d-field sh-floor"
            >${this.t("share_shows")}
            <select @change=${(e: Event) => this.choose(() => (this._floor = (e.target as HTMLSelectElement).value))}>
              <option value="all" ?selected=${this._floor === "all"}>${this.t("all_floors")}</option>
              ${floors.map((f) => html`<option value=${f.id} ?selected=${this._floor === f.id}>${f.name}</option>`)}
            </select></label
          >`
        : nothing}
      ${this.seg(this.t("share_light"), this._light, [["day", this.t("style_day")], ["evening", this.t("share_evening")]] as const, (v) => this.choose(() => (this._light = v)))}
      <div class="sh-checks">
        ${floors.length > 1 && this._floor === "all" ? this.check(this.t("share_apart"), this._apart, (v) => this.choose(() => (this._apart = v))) : nothing}
        ${this.check(this.t("share_line"), this._made, (v) => ((this._made = v), this.credit()))}
        ${hasOwnModels(b, o.kind) ? this.check(this.t("share_models"), this._models, (v) => this.choose(() => (this._models = v)), this.t("share_models_hint")) : nothing}
        ${hasMap(b) ? this.check(this.t("share_map"), this._map, (v) => this.choose(() => (this._map = v)), this.t("share_map_hint"), true) : nothing}
      </div>
      <p class="fp3d-sub sh-private">${this.t("share_private")}</p>
    </div>`;
  }

  private renderActions() {
    const file = this._file?.file;
    const ready = this._phase === "ready";
    if (this._phase === "making")
      return html`<div class="sh-making">
        ${this._video
          ? html`<progress max="1" .value=${this._progress} aria-label=${this.t("share_making")}></progress><span aria-hidden="true">${Math.round(this._progress * 100)} %</span>
              <button class="fp3d-btn" @click=${() => this.cancelJob()}>${this.t("cancel")}</button>`
          : html`<span>${this.t("share_making")}</span>`}
      </div>`;
    if (file) {
      const sheet = canShare(file);
      const picture = file.type === "image/png";
      return html`${sheet ? html`<button class="fp3d-btn fp3d-primary" @click=${() => void this.send(file)}>${uiIcon("share")} ${this.t("share_send")}</button>` : nothing}
        <button class="fp3d-btn ${sheet ? "" : "fp3d-primary"}" @click=${() => this.save(file)}>${this.t("share_download")}</button>
        ${picture && canCopy() ? html`<button class="fp3d-btn" @click=${() => void this.copy(file)}>${this.t("share_copy")}</button>` : nothing}
        <button class="fp3d-btn" @click=${() => this.again()}>${this.t("share_change")}</button>`;
    }
    if (this._video) return html`<button class="fp3d-btn fp3d-primary" ?disabled=${!ready || !this._ways?.length} @click=${() => void this.makeAndPresent()}>${this.t("share_make_video")}</button>`;
    const sheet = canShare(new File([new Uint8Array(1)], fileName("png"), { type: "image/png" }));
    return html`${sheet ? html`<button class="fp3d-btn fp3d-primary" ?disabled=${!ready} @click=${() => void this.sharePicture()}>${uiIcon("share")} ${this.t("share_send")}</button>` : nothing}
      <button class="fp3d-btn ${sheet ? "" : "fp3d-primary"}" ?disabled=${!ready} @click=${() => void this.savePicture()}>${this.t("share_download")}</button>
      ${canCopy() ? html`<button class="fp3d-btn" ?disabled=${!ready} @click=${() => void this.copy()}>${this.t("share_copy")}</button>` : nothing}`;
  }

  protected render() {
    const [w, h] = this.shape.picture;
    const file = this._file;
    const lang = document.documentElement.lang || "en";
    const app = inCompanion();
    return html`<div class="sh-backdrop" @click=${(e: Event) => onVeil(e) && !this.job && this.close()} @keydown=${this.onKey}>
      <div class="sh" role="dialog" aria-modal="true" aria-label=${this.t("share_title")} ${modalFocus()}>
        <header class="sh-head">
          <h2>${this.t("share_title")}</h2>
          <button class="sh-close" aria-label=${this.t("close")} title=${this.t("close")} @click=${this.close}>${uiIcon("x")}</button>
        </header>
        <div class="sh-body">
          <div class="sh-left">
            <div class="sh-view ${this._phase}" style="--r:${w / h};aspect-ratio:${w}/${h}">
              ${file
                ? file.file.type === "image/png"
                  ? html`<img class="sh-file" src=${file.url} alt=${this.t("share_preview")} />`
                  : html`<video class="sh-file" src=${file.url} controls loop autoplay muted playsinline aria-label=${this.t("share_preview")}></video>`
                : nothing}
              ${this._phase === "loading" ? html`<span class="sh-wait" role="status">${this.t("loading")}</span>` : nothing}
              ${this._phase === "ready" && this._video
                ? html`<button class="sh-over" @click=${() => this.setPlaying(!this._playing)}>${this.t(this._playing ? "tt_pause" : "tt_play")}</button>`
                : nothing}
              ${this._phase === "ready" && !this._video && this._free ? html`<button class="sh-over" @click=${() => this.aim()}>${uiIcon("expand")} ${this.t("fit")}</button>` : nothing}
            </div>
            <p class="fp3d-sub sh-hint">
              ${file
                ? `${file.file.type === "image/png" ? this.t("share_picture") : `${this.t("share_video")} (${/mp4/.test(file.file.type) ? "MP4" : "WebM"})`}, ${size(file.file.size, lang)} MB`
                : this.t(this._video ? "share_turn_video" : "share_turn_picture")}
            </p>
          </div>
          <div class="sh-right">
            ${file ? (app ? html`<p class="fp3d-sub">${this.t(file.file.type === "image/png" ? "share_app_picture" : "share_app_video")}</p>` : nothing) : this.renderChoices()}
            <div class="sh-actions">${this.renderActions()}</div>
            <p class="sh-msg ${this._msg ? (this._msg.ok ? "ok" : "bad") : ""}" role="status">${this._msg?.text ?? ""}</p>
          </div>
        </div>
      </div>
    </div>`;
  }

  static styles = [
    tokens,
    controls,
    css`
      :host {
        position: fixed;
        inset: 0;
        z-index: 20;
      }
      .sh-backdrop {
        position: absolute;
        inset: 0;
        background: rgba(2, 4, 10, 0.6);
        display: grid;
        place-items: center;
        padding: 12px;
      }
      .sh {
        width: min(1040px, 100%);
        max-height: 100%;
        overflow: auto;
        overscroll-behavior: contain;
        background: var(--fp3d-chrome-solid, #0d1424);
        color: var(--fp3d-text);
        border: 1px solid var(--fp3d-line);
        border-radius: 16px;
        box-sizing: border-box;
      }
      .sh-head {
        position: sticky;
        top: 0;
        z-index: 3;
        display: flex;
        align-items: center;
        padding: 8px 8px 8px 18px;
        background: var(--fp3d-chrome-solid, #0d1424);
        border-bottom: 1px solid var(--fp3d-line);
      }
      h2 {
        margin: 0;
        font-size: 18px;
      }
      .sh-close {
        margin-left: auto;
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        font-size: 18px;
        border: 0;
        border-radius: 10px;
        background: none;
        color: var(--fp3d-muted);
        cursor: pointer;
      }
      .sh-close:hover {
        color: var(--fp3d-text);
      }
      .sh-body {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 316px;
        gap: 20px;
        padding: 16px 18px 18px;
      }
      .sh-left {
        display: grid;
        align-content: start;
        justify-items: center;
        gap: 8px;
      }
      /* the picture's own shape, as large as the dialog has room for */
      .sh-view {
        position: relative;
        width: min(100%, calc(min(66vh, 600px) * var(--r)));
        overflow: hidden;
        border-radius: 8px;
        background: #0b1120;
        box-shadow: 0 2px 14px rgba(0, 0, 0, 0.35);
        touch-action: none;
      }
      .share-canvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        display: block;
      }
      .sh-view.loading .share-canvas {
        opacity: 0.35;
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
      .sh-view:not(.ready) .share-host {
        pointer-events: none;
      }
      .sh-view:has(.share-host canvas:focus-visible) {
        outline: 2px solid var(--fp3d-accent);
        outline-offset: 2px;
      }
      .sh-file {
        position: absolute;
        inset: 0;
        z-index: 2;
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: #000;
      }
      .sh-wait {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        color: #fff;
        text-shadow: 0 1px 4px #000;
      }
      .sh-over {
        position: absolute;
        left: 10px;
        top: 10px;
        z-index: 2;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 36px;
        padding: 6px 14px;
        font: inherit;
        font-size: 13px;
        font-weight: 600;
        border: 0;
        border-radius: 999px;
        background: rgba(6, 10, 20, 0.72);
        color: #fff;
        cursor: pointer;
      }
      .fp3d-sub {
        margin: 0;
        color: var(--fp3d-muted);
        font-size: 13px;
        line-height: 1.45;
      }
      .sh-hint {
        text-align: center;
      }
      .sh-right,
      .sh-choices {
        display: grid;
        gap: 14px;
        align-content: start;
      }
      .sh-field {
        display: grid;
        gap: 4px;
        justify-items: start;
      }
      .sh-label {
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .sh-floor select {
        min-height: 38px;
      }
      .sh-checks {
        display: grid;
        gap: 4px;
      }
      .sh-check {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        padding: 6px 0;
        font-size: 14px;
        cursor: pointer;
      }
      .sh-check input {
        flex: none;
        width: 20px;
        height: 20px;
        margin: 0;
      }
      .sh-check small {
        display: block;
        margin-top: 2px;
        font-size: 12.5px;
        line-height: 1.4;
        color: var(--fp3d-muted);
      }
      .sh-check small.warn {
        color: var(--fp3d-text);
      }
      .sh-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .sh-actions .fp3d-btn {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-height: 42px;
        padding: 8px 16px;
      }
      .sh-actions .fp3d-btn:disabled {
        opacity: 0.45;
        cursor: default;
      }
      .sh-making {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        min-height: 42px;
        font-variant-numeric: tabular-nums;
      }
      progress {
        flex: 1;
        min-width: 0;
        height: 8px;
        accent-color: var(--fp3d-primary);
      }
      .sh-msg {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.4;
      }
      .sh-msg:empty {
        display: none;
      }
      .sh-msg.bad {
        color: var(--fp3d-danger);
      }
      @media (max-width: 760px) {
        .sh-backdrop {
          padding: 0;
          place-items: stretch;
        }
        .sh {
          border: 0;
          border-radius: 0;
          height: 100%;
        }
        .sh-body {
          grid-template-columns: minmax(0, 1fr);
          gap: 14px;
          padding: 12px 14px 0;
        }
        .sh-view {
          width: min(100%, calc(44vh * var(--r)));
        }
        .sh-actions {
          position: sticky;
          bottom: 0;
          z-index: 2;
          margin: 0 -14px;
          padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
          background: var(--fp3d-chrome-solid, #0d1424);
          border-top: 1px solid var(--fp3d-line);
        }
        .sh-actions .fp3d-btn {
          flex: 1 1 auto;
          justify-content: center;
          min-height: 44px;
        }
      }
      @media (max-height: 520px) and (min-width: 560px) {
        .sh-body {
          grid-template-columns: minmax(0, 1fr) minmax(260px, 46%);
        }
      }
    `,
  ];
}

defineElement("fp3d-share-dialog", ShareDialog);

export function openShareDialog(options: ShareOptions): ShareDialog {
  document.querySelector("fp3d-share-dialog")?.remove();
  const el = document.createElement("fp3d-share-dialog") as ShareDialog;
  el.options = options;
  const scheme = hostScheme(options.from) ?? focusScheme();
  el.toggleAttribute("light", scheme === "light");
  el.toggleAttribute("contrast", scheme === "contrast");
  let full: Element | null = document.fullscreenElement;
  while (full?.shadowRoot?.fullscreenElement) full = full.shadowRoot.fullscreenElement;
  (full ?? document.body).append(el);
  return el;
}
