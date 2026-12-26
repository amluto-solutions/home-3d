// The one page for styles (#441, #838; from NeonPlan 3D 3.1, MIT, (c) 2026 Mastershort). Every style is a tile with a small
// house in its colours: a tap puts it on this device, with Undo. "Make your own" starts from the style that is on; the
// house stays in sight and takes every change at once: a name, dark or light, three colours, and all else under "More".
// "Save" keeps it, puts it on and first under "Your styles", where each one can be changed, saved as a file, shared,
// copied and deleted. "Open a style file" reads such a file (or the ZIP of a pack). Own styles are kept in the plan
// (`settings.styles_custom`, up to 40, ids `my_*`), so they are in every list of styles, in voice and a helper entity.
// A lazy chunk of the main bundle (load-parts.ts). The light by direction (`sun`) and the soft shadows (`shadows`) are
// kept in the data, but the 3D view draws neither (#436, #783), so they are not offered here.
//
// On a phone it is a sheet over the lower part, pulled up and down (sheet-pull.ts); else a panel at the side.
//
// Events (all bubble): `styles-preview` {style: StyleDef | null} shows a style in the house for now, `styles-change`
// {change: (now) => next} the plan's own styles (editors only), `view-change` {id: "theme"} after another style is on,
// `sheet-place` {bottom, right} what it covers, `open-packs` {kind: "style"}, `open-settings`, `styles-close`.

import { defineElement } from "../define.ts";
import { getPref, setPref } from "../device-prefs.ts";
import { css, html, LitElement, nothing, svg, unsafeCSS, type PropertyValues, type TemplateResult } from "lit";
import { backPane } from "../back-pane.ts";
import { translate, uiLanguage, type I18nKey } from "../i18n.ts";
import { cleanOwnStyle, MAX_OWN_STYLES, newStyleId, onPackStyles, ownStyleFrom, setCustomStyles, styleById, styleGroups, type CustomStyle, type StyleDef } from "../looks.ts";
import { backgroundOf, colourOf, isLight, paletteOf, showsBackground, toHex, toHsl, turned, withColour, type Hsl, type Part } from "../style-colours.ts";
import { styleName } from "../style-names.ts";
import { MAX_STYLE_FILE, readStyles, sameStyle, styleFile } from "../style-file.ts";
import { giveFile } from "../give-file.ts";
import { houseCss, styleHouse } from "../style-swatch.ts";
import { colourReset, colourResetCss } from "../colour-reset.ts";
import { colourField } from "../colour-field-tag.ts";
import { loadColourField } from "../load-parts.ts";
import { need } from "../lazy-part.ts";
import { loadMakePack } from "../load-make-pack.ts";
import { errorText, showFailure } from "../failure.ts";
import { backdropCss } from "../backdrop.ts";
import { PHONE_MEDIA, SHORT_MEDIA, onPhone } from "../phone.ts";
import { appearanceOptions, optionText } from "../settings/view-settings.ts";
import { glideHeight, PULL_BAR, SheetPull } from "../sheet-pull.ts";
import { controls, tokens } from "../styles.ts";
import { tapOutside } from "../tap-outside.ts";
import { lookOf } from "../themes.ts";
import type { Building } from "../model.ts";
import type { HomeAssistant } from "../types.ts";
import { offerUndo, undoClear } from "../undo-bar.ts";
import { icon, ICON } from "./view-icons.ts";

/** The message with Undo stays as long as that of any other changed setting (changes.ts). */
const STAYS_MS = 10_000;
const FILE = svg`<path d="M6 3h8l4 4v14H6zM14 3v4h4M12 10.500v6.500M9 14.500l3 3 3-3"/>`;
const FOLDER = svg`<path d="M3 6.500A1.500 1.500 0 0 1 4.500 5H9l2 2.500h8.500A1.500 1.500 0 0 1 21 9v8.500a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17.500z"/>`;
const COPY = svg`<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>`;
const BIN = svg`<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>`;

/** An own style being made or changed. */
interface Work {
  now: CustomStyle;
  /** As it was when it was opened: the resets go back to it, and it says whether anything changed. */
  from: CustomStyle;
  /** The id of the own style that is changed; null: a new one. */
  id: string | null;
  /** The steps before, for Undo. */
  steps: CustomStyle[];
  /** What it was by day or by night before Dark or Light was pressed. */
  other: CustomStyle | null;
}

/** A style that was in work when the page went away (another page opened over the house): it is there again next time. */
let kept: Work | null = null;

type Height = "low" | "half" | "tall";
const PARTS = [
  ["house", "own_style_house"],
  ["line", "own_style_line"],
  ["bg", "own_style_bg"],
] as const;
/** One step of Undo holds what follows so closely (ms) on the same control. */
const SAME_STEP = 900;

const stored = (): string | null => getPref("theme");
const store = (id: string | null): void => setPref("theme", id);
const same = (a: CustomStyle, b: CustomStyle): boolean => JSON.stringify(cleanOwnStyle(a)) === JSON.stringify(cleanOwnStyle(b));

export class Fp3dStylesDialog extends LitElement {
  static properties = {
    hass: { attribute: false },
    building: { attribute: false },
    styles: { attribute: false },
    current: {},
    canEdit: { type: Boolean },
    _work: { state: true },
    _part: { state: true },
    _more: { state: true },
    _asking: { state: true },
    _open: { state: true },
    _said: { state: true },
    _height: { state: true },
  };

  declare hass: HomeAssistant | undefined;
  declare building: Building | null | undefined;
  /** The plan's own styles (`settings.styles_custom`). */
  declare styles: CustomStyle[] | null | undefined;
  /** The style the screen shows now. */
  declare current: string;
  /** Editors may keep own styles (the backend checks again). */
  declare canEdit: boolean;
  private declare _work: Work | null;
  /** Which of the three colours the sliders move. */
  private declare _part: Part;
  private declare _more: boolean;
  /** "Save your changes?": where one goes after it. */
  private declare _asking: "list" | "away" | null;
  /** The own style whose buttons show. */
  private declare _open: string | null;
  /** What just happened, in words, at an own style (`at`) or at the top. */
  private declare _said: { at: string | null; text: string; bad?: boolean } | null;
  /** How much of a phone the sheet takes. */
  private declare _height: Height;

  constructor() {
    super();
    this.canEdit = false;
    this.current = "neon";
    this._work = null;
    this._part = "house";
    this._more = false;
    this._asking = null;
    this._open = null;
    this._said = null;
    this._height = "half";
  }

  private t(key: string, vars?: Record<string, string | number>): string {
    return translate(this.hass, key as I18nKey, vars);
  }

  private emit(type: string, detail: unknown = null): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  private name(s: StyleDef): string {
    return styleName(this.hass, s);
  }

  // ------------------------------------------------------------------------------------------------ coming and going

  private unhear: (() => void)[] = [];
  private sizer: ResizeObserver | null = null;

  connectedCallback(): void {
    super.connectedCallback();
    this.unhear = [onPackStyles(() => this.requestUpdate()), undoClear(() => this.box), tapOutside(this.inside, this.away)];
    if (typeof addEventListener === "function") {
      addEventListener("resize", this.tell);
      this.unhear.push(() => removeEventListener("resize", this.tell));
    }
    if (kept && this.canEdit) {
      this._work = kept;
      this.preview();
    }
    kept = null;
  }

  /** A tap beside the page closes it. While a style is made the house can be turned and tapped, and the page asks before it goes. */
  private readonly inside = (): (Element | null | undefined)[] => {
    const page = this.getRootNode() as ParentNode;
    return [this.box, this._work ? page.querySelector?.("fp3d-view3d") : null];
  };

  disconnectedCallback(): void {
    super.disconnectedCallback();
    for (const off of this.unhear.splice(0)) off();
    this.sizer?.disconnect();
    this.sizer = null;
    this.puller.attach(null);
    if (this._work && this.changed) kept = this._work;
    this._work = null;
    this._asking = null;
    this.emit("styles-preview", { style: null });
    this.emit("sheet-place", { bottom: 0, right: 0 });
  }

  protected willUpdate(changed: PropertyValues): void {
    // the lists and the names below read the plan's own styles from looks.ts
    if (changed.has("styles")) setCustomStyles(this.styles);
    if (changed.has("_work")) this.toggleAttribute("making", !!this._work);
  }

  protected firstUpdated(): void {
    this.box?.focus({ preventScroll: true });
    // the row of the style that is on opens by itself: what one can do with it is in sight
    if (this.own.some((s) => s.id === this.current)) this._open = this.current;
    if (typeof ResizeObserver === "function" && this.box) (this.sizer = new ResizeObserver(this.tell)).observe(this.box);
  }

  protected updated(changed: PropertyValues): void {
    this.puller.attach(this.box);
    // another page of the panel: from its top, and the keyboard is in it
    if (changed.has("_work") && !!changed.get("_work") !== !!this._work && this.hasUpdated) {
      const body = this.renderRoot.querySelector<HTMLElement>(".body");
      if (body) body.scrollTop = 0;
      if (!this.renderRoot.querySelector(":focus")) this.box?.focus({ preventScroll: true });
    }
    if (changed.has("_said") && this._said) this.renderRoot.querySelector(".said")?.scrollIntoView({ block: "nearest" });
    if (changed.has("_open") && this._open) this.renderRoot.querySelector("li.open")?.scrollIntoView({ block: "nearest" });
    if (changed.has("_asking") && this._asking) this.renderRoot.querySelector<HTMLElement>(".ask .go")?.focus({ preventScroll: true });
    this.tell();
  }

  private get box(): HTMLElement | null {
    return this.renderRoot?.querySelector?.<HTMLElement>(".sd") ?? null;
  }

  private told = "";
  /** What of the window it covers, so that the house stands in what is left. */
  private readonly tell = (): void => {
    const box = this.box;
    if (!box?.isConnected || typeof innerWidth !== "number") return;
    const r = box.getBoundingClientRect();
    // a sheet pulled up high covers the house: it does not shrink to nothing meanwhile
    const detail = onPhone() ? { bottom: Math.round(Math.min(innerHeight - r.top, innerHeight * 0.62)), right: 0 } : { bottom: 0, right: Math.round(innerWidth - r.left) };
    const now = JSON.stringify(detail);
    if (now === this.told) return;
    this.told = now;
    this.emit("sheet-place", detail);
  };

  /** The heights of a phone's sheet, px. Low keeps the colours and their sliders. */
  private heights(): [Height, number][] {
    const all = this.offsetHeight;
    return this._work
      ? [
          ["low", Math.min(all * 0.5, 304)],
          // as the style sheet has it: a small phone needs more of its height for the sliders
          ["half", innerHeight <= 760 ? all * 0.72 : Math.min(all * 0.66, 520)],
          ["tall", all],
        ]
      : [
          ["half", all * 0.62],
          ["tall", all],
        ];
  }

  private from = 0;
  private grown = false;
  private readonly puller: SheetPull = new SheetPull({
    on: onPhone,
    close: () => {
      // a quick pull on a style in work first makes room for the house; the next one leaves it
      if (!this._work || this._height === "low" || !this.box) return this.away();
      this._height = "low";
      glideHeight(this.box, 0, this.heights()[0]![1]);
    },
    start: (height) => ((this.from = height), (this.grown = false)),
    grow: (px) => {
      const box = this.box;
      if (!box || (!px && !this.grown)) return;
      this.grown = true;
      box.style.transition = "none";
      box.style.height = `${Math.min(this.offsetHeight, this.from + px)}px`;
    },
    rests: () => this.heights().map(([, h]) => h),
    rest: (to, left) => {
      const box = this.box;
      const next = this.heights().reduce((a, b) => (Math.abs(b[1] - to) < Math.abs(a[1] - to) ? b : a));
      if (!box || (!this.grown && next[0] === this._height)) return false;
      this._height = next[0];
      glideHeight(box, Math.min(this.offsetHeight, left), next[1]);
      return true;
    },
  });

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    e.stopPropagation();
    if (this._asking) this._asking = null;
    else if (this._work) this.leave("list");
    else this.emit("styles-close");
  };

  /** ✕ and a pull down. */
  private readonly away = (): void => {
    if (this._work) this.leave("away");
    else this.emit("styles-close");
  };

  // ------------------------------------------------------------------------------------------------ which style is on

  private get own(): CustomStyle[] {
    return this.styles ?? [];
  }

  /** Puts a style (or an automatic choice) on this device; `text`: what the message with Undo says. */
  private use(id: string, text?: string): void {
    const before = stored();
    if (lookOf(before) === lookOf(id) && before !== null && !text) return;
    store(id);
    this.emit("view-change", { id: "theme" });
    if (text)
      offerUndo({
        ms: STAYS_MS,
        text,
        from: this,
        undo: () => {
          store(before);
          this.emit("view-change", { id: "theme" });
        },
      });
  }

  /** Changes the plan's own styles. `now` is the plan's list at that moment: an Undo may come after other changes. */
  private change(change: (now: CustomStyle[]) => CustomStyle[]): void {
    this.styles = change(this.own);
    setCustomStyles(this.styles);
    this.emit("styles-change", { change });
  }

  // ------------------------------------------------------------------------------------------------ making one

  private freeName(): string {
    const base = this.t("own_style_first");
    const names = new Set(this.own.map((s) => s.name));
    for (let n = 1; ; n++) {
      const name = n === 1 ? base : `${base} ${n}`;
      if (!names.has(name)) return name;
    }
  }

  /** "Make your own": a copy of the style that is on, named, with everything open to change. */
  private make(): void {
    const now = ownStyleFrom(styleById(this.current) ?? styleById("neon")!, this.freeName());
    this.begin({ now, from: now, id: null, steps: [], other: null });
  }

  private edit(s: CustomStyle): void {
    const now = cleanOwnStyle(s);
    if (now) this.begin({ now, from: now, id: s.id, steps: [], other: null });
  }

  private begin(work: Work): void {
    this._work = work;
    this._part = "house";
    this._more = false;
    this._said = null;
    this._height = "half";
    this.preview();
  }

  private preview(): void {
    const s = this._work && cleanOwnStyle({ ...this._work.now, name: "x" });
    this.emit("styles-preview", { style: s ? { ...s, group: "custom", aliases: [] } : null });
  }

  private get changed(): boolean {
    const w = this._work;
    return !!w && !same({ ...w.now, name: w.now.name.trim() || w.from.name }, w.from);
  }

  private step = { key: "", at: 0 };
  /** One change of the style in work; those of one slider join into one step of Undo. */
  private set(key: string, patch: Partial<CustomStyle>): void {
    const w = this._work;
    if (!w) return;
    const at = Date.now();
    const joined = key === this.step.key && at - this.step.at < SAME_STEP;
    this.step = { key, at };
    this._work = { ...w, now: { ...w.now, ...patch }, steps: joined ? w.steps : [...w.steps.slice(-49), w.now], other: key === "side" ? w.other : key === "name" ? w.other : null };
    if (key !== "name") this.preview();
  }

  private undo(): void {
    const w = this._work;
    const before = w?.steps.at(-1);
    if (!w || !before) return;
    this.step.key = "";
    this._work = { ...w, now: before, steps: w.steps.slice(0, -1), other: null };
    this.preview();
  }

  /** Dark or Light. Pressed to and fro it brings back what was there. */
  private side(light: boolean): void {
    const w = this._work;
    if (!w || isLight(w.now.base) === light) return;
    const { name } = w.now;
    const back = w.other && isLight(w.other.base) === light ? w.other : null;
    this.set("side", back ? { palette: null, natural: false, bg: null, ...back, name } : turned(w.now, light));
    this._work!.other = w.now;
  }

  /** Leaves the style in work: at once when nothing changed, else after one question. */
  private leave(to: "list" | "away"): void {
    // only Discard throws something away: a second ✕ does not
    if (this._asking) return;
    if (this.changed) this._asking = to;
    else this.drop(to);
  }

  private drop(to: "list" | "away"): void {
    this._asking = null;
    this._work = null;
    this._height = "half";
    this.emit("styles-preview", { style: null });
    if (to === "away") this.emit("styles-close");
  }

  private save(to: "list" | "away" = "list"): void {
    const w = this._work;
    const clean = w && cleanOwnStyle({ ...w.now, name: w.now.name.trim() || w.from.name });
    if (!w || !clean) return;
    const id = w.id ?? newStyleId();
    const saved = { ...clean, id };
    const old = this.own.find((s) => s.id === id);
    const theme = stored();
    this.change((now) => (now.some((s) => s.id === id) ? now.map((s) => (s.id === id ? saved : s)) : [saved, ...now]));
    this.use(id);
    this._open = id;
    this.drop(to);
    offerUndo({
      ms: STAYS_MS,
      text: this.t("own_style_saved", { name: saved.name }),
      from: this,
      undo: () => {
        this.change((now) => (old ? now.map((s) => (s.id === id ? old : s)) : now.filter((s) => s.id !== id)));
        store(theme);
        this.emit("view-change", { id: "theme" });
      },
    });
  }

  // ------------------------------------------------------------------------------------------------ what one does with it

  private get full(): boolean {
    return this.own.length >= MAX_OWN_STYLES;
  }

  private sayFull(): boolean {
    if (this.full) this._said = { at: null, text: this.t("own_style_full", { n: MAX_OWN_STYLES }), bad: true };
    return this.full;
  }

  private copy(s: CustomStyle): void {
    if (this.sayFull()) return;
    const made = { ...structuredClone(s), id: newStyleId(), name: this.t("own_style_copy_name", { name: s.name }).slice(0, 40) };
    this.change((now) => now.flatMap((x) => (x.id === s.id ? [x, made] : [x])));
    this._open = made.id;
    this._said = null;
    offerUndo({ ms: STAYS_MS, text: this.t("own_style_copied", { name: s.name }), from: this, undo: () => this.change((now) => now.filter((x) => x.id !== made.id)) });
  }

  private bin(s: CustomStyle): void {
    const at = this.own.indexOf(s);
    const theme = stored();
    this.change((now) => now.filter((x) => x.id !== s.id));
    // this screen goes to the look underneath, and says so in its lists
    if (theme === s.id) this.use(s.base ?? "neon");
    this._open = null;
    this._said = null;
    offerUndo({
      ms: STAYS_MS,
      text: this.t("own_style_deleted", { name: s.name }),
      from: this,
      undo: () => {
        this.change((now) => (now.some((x) => x.id === s.id) ? now : [...now.slice(0, at), s, ...now.slice(at)]));
        this._open = s.id;
        if (theme !== s.id) return;
        store(theme);
        this.emit("view-change", { id: "theme" });
      },
    });
  }

  private async saveFile(s: CustomStyle): Promise<void> {
    const own = cleanOwnStyle(s);
    if (!own) return;
    const file = styleFile(own, uiLanguage(this.hass));
    this._said = null;
    try {
      const how = await giveFile(file);
      if (how !== "closed") this._said = { at: s.id, text: this.t(how === "sent" ? "own_style_file_sent" : how === "app" ? "own_style_file_app" : "own_style_file_saved", { file: file.name }) };
    } catch (err) {
      this._said = { at: s.id, text: this.t("share_failed", { error: errorText(err) }), bad: true };
    }
  }

  private async openFile(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    this._said = null;
    let read: CustomStyle[] = [];
    try {
      if (file.size <= MAX_STYLE_FILE) read = readStyles(await this.textOf(file), uiLanguage(this.hass));
    } catch {
      // not a file of ours: said below
    }
    if (!read.length) {
      this._said = { at: null, text: this.t("own_style_bad_file"), bad: true };
      return;
    }
    const known = read.map((s) => this.own.find((o) => sameStyle(o, s)) ?? s);
    const fresh = known.filter((s) => !this.own.includes(s)).slice(0, MAX_OWN_STYLES - this.own.length);
    const first = known[0]!;
    if (!fresh.length && !this.own.includes(first)) return void this.sayFull();
    const theme = stored();
    if (fresh.length) this.change((now) => [...fresh, ...now].slice(0, MAX_OWN_STYLES));
    this.use(first.id);
    this._open = first.id;
    const ids = new Set(fresh.map((s) => s.id));
    offerUndo({
      ms: STAYS_MS,
      text: fresh.length ? this.t("own_style_added", { name: first.name }) : this.t("own_style_here", { name: first.name }),
      from: this,
      undo: () => {
        if (ids.size) this.change((now) => now.filter((s) => !ids.has(s.id)));
        store(theme);
        this.emit("view-change", { id: "theme" });
      },
    });
  }

  /** The text of a style file; of the ZIP file of a pack its styles.json. */
  private async textOf(file: File): Promise<string> {
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (head[0] !== 0x50 || head[1] !== 0x4b) return file.text();
    return (await loadMakePack()).stylesText(file);
  }

  /** A pack for others (#792). */
  private sharePack(s: CustomStyle): void {
    loadMakePack().then(
      (bundle) => bundle.openStylePack({ styles: this.own.map((o) => cleanOwnStyle(o)).filter((o): o is CustomStyle => !!o), picked: s.id, t: (k, v) => this.t(k, v), lang: uiLanguage(this.hass), from: this }),
      (err) => showFailure(this.t("share_failed", { error: errorText(err) })),
    );
  }

  // ------------------------------------------------------------------------------------------------ the list

  private tile(s: StyleDef): TemplateResult {
    const on = s.id === this.current;
    return html`<button type="button" class="tile" aria-pressed=${on} @click=${() => this.use(s.id, this.t("style_set", { name: this.name(s) }))}>
      ${styleHouse(s)}<span class="name">${this.name(s)}</span>${on ? html`<i class="on">${icon(ICON.check, 16)}</i>` : nothing}
    </button>`;
  }

  private ownRow(s: CustomStyle): TemplateResult {
    const on = s.id === this.current;
    const open = this._open === s.id;
    const act = (sign: TemplateResult, label: string, run: () => void, cls = "") => html`<button type="button" class=${cls} @click=${run}>${icon(sign, 20)}<span>${label}</span></button>`;
    const said = this._said?.at === s.id ? this._said : null;
    return html`<li class=${open ? "open" : ""}>
      <div class="own">
        <button type="button" class="pick" aria-pressed=${on} @click=${() => ((this._open = s.id), this.use(s.id, this.t("style_set", { name: s.name })))}>
          ${styleHouse(s)}<span class="who"><b>${s.name}</b>${on ? html`<small>${icon(ICON.check, 16)}${this.t("style_group_used")}</small>` : nothing}</span>
        </button>
        <button type="button" class="round" aria-expanded=${open} aria-label=${`${s.name}: ${this.t("more")}`} title=${this.t("more")} @click=${() => (this._open = open ? null : s.id)}>${icon(ICON.more)}</button>
      </div>
      ${open
        ? html`<div class="acts">
              ${act(ICON.pencil, this.t("own_style_edit"), () => this.edit(s))} ${act(FILE, this.t("own_style_file"), () => void this.saveFile(s))} ${act(ICON.share, this.t("own_style_share"), () => this.sharePack(s))}
              ${act(COPY, this.t("own_style_copy"), () => this.copy(s))} ${act(BIN, this.t("delete"), () => this.bin(s), "bad")}
            </div>
            ${said ? html`<p class="said ${said.bad ? "bad" : ""}" role="status">${said.text}</p>` : nothing}`
        : nothing}
    </li>`;
  }

  private renderList(): TemplateResult {
    const now = styleById(this.current);
    const choice = lookOf(stored());
    const env = { building: this.building ?? null, hass: this.hass, prefs: { get: () => null, set: () => undefined } };
    const autos = appearanceOptions(env).filter((o) => o.group === "style_group_auto");
    // a file from a mail or a chat may have lost its type on Android: there every file can be chosen
    const android = typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
    return html`${this.canEdit
        ? html`<div class="start">
              <button type="button" class="go" @click=${() => !this.sayFull() && this.make()}>${icon(ICON.plus, 24)}<span>${this.t("own_style_new")}${now ? html`<small>${this.t("own_style_from", { name: this.name(now) })}</small>` : nothing}</span></button>
              <button type="button" @click=${() => !this.sayFull() && this.renderRoot.querySelector<HTMLInputElement>('input[type="file"]')?.click()}>${icon(FOLDER, 24)}<span>${this.t("own_style_open")}</span></button>
              <input type="file" hidden accept=${android ? nothing : ".json,.zip,application/json,application/zip"} @change=${(e: Event) => void this.openFile(e)} />
            </div>
            ${this._said && !this._said.at ? html`<p class="said ${this._said.bad ? "bad" : ""}" role="alert">${this._said.text}</p>` : nothing}`
        : nothing}
      ${this.own.length && this.canEdit
        ? html`<section><h3>${this.t("style_group_custom")}</h3><ul>${this.own.map((s) => this.ownRow(s))}</ul></section>`
        : nothing}
      ${styleGroups(this.current)
        .filter((g) => g.group !== "custom" || !this.canEdit)
        .map(
          ({ group, title, styles }) => html`<section>
            <h3>${title ?? this.t(`style_group_${group}`)}</h3>
            <div class="grid ${styles.length === 4 ? "four" : ""}">${styles.map((s) => this.tile(s))}</div>
          </section>`,
        )}
      <section>
        <h3>${this.t("style_group_auto")}</h3>
        ${autos.map((o) => html`<button type="button" class="row" aria-pressed=${choice === o.value} @click=${() => this.use(o.value, this.t(o.label))}><span>${optionText(o, (k, v) => this.t(k, v))}</span>${choice === o.value ? icon(ICON.check) : nothing}</button>`)}
      </section>
      <section class="last">
        ${this.canEdit ? html`<button type="button" class="row" @click=${() => this.emit("open-packs", { kind: "style" })}><span>${this.t("more_style")}</span>${icon(ICON.right)}</button>` : nothing}
        <button type="button" class="row" @click=${() => this.emit("open-settings", { section: "look", id: "accent" })}><span>${this.t("own_style_settings")}</span>${icon(ICON.right)}</button>
      </section>`;
  }

  // ------------------------------------------------------------------------------------------------ the style in work

  /** The colour as the sliders have it: a grey keeps the hue it had. */
  private hsl: (Hsl & { hex: string }) | null = null;

  private renderTone(d: CustomStyle): TemplateResult {
    const part = this._part;
    const hex = colourOf(d, part);
    const c = this.hsl?.hex === hex ? this.hsl : { ...toHsl(hex), hex };
    const slide = (key: "h" | "s" | "l", label: string, max: number, track: string) => {
      const move = (e: Event) => {
        const next = { ...c, [key]: Number((e.target as HTMLInputElement).value) / (max === 360 ? 1 : 100) };
        // from white, grey or black a turn of the colour would show nothing
        if (key === "h") Object.assign(next, { s: Math.max(next.s, 0.35), l: Math.min(0.9, Math.max(0.12, next.l)) });
        this.hsl = { ...next, hex: toHex(next) };
        this.set(`${part}:${key}`, withColour(d, part, this.hsl.hex));
      };
      return html`<label class="tone"><span>${label}</span><input type="range" min="0" max=${max} step="1" .value=${String(Math.round(c[key] * (max === 360 ? 1 : 100)))} style="--track:linear-gradient(var(--to, to right),${track});--dot:${hex}" @input=${move} /></label>`;
    };
    const at = (h: Partial<Hsl>) => toHex({ ...c, ...h });
    return html`<div class="tones" role="group" aria-label=${this.t(PARTS.find(([p]) => p === part)![1])}>
      ${slide("h", this.t("own_style_tone"), 360, [0, 60, 120, 180, 240, 300, 360].map((h) => toHex({ h, s: 0.8, l: 0.55 })).join())}
      ${slide("s", this.t("own_style_strength"), 100, `${at({ s: 0 })},${at({ s: 1 })}`)} ${slide("l", this.t("own_style_bright"), 100, `#000,${at({ l: 0.5 })},#fff`)}
    </div>`;
  }

  private renderColours(d: CustomStyle): TemplateResult {
    const parts = PARTS.filter(([p]) => (p === "bg" ? showsBackground(d) && !backdropCss(this.building?.settings.backdrop) : !d.natural));
    if (d.natural) {
      if (parts.length) this._part = "bg";
      return html`<p class="soft">${this.t("own_style_wood")}</p>
        <button type="button" class="wide" @click=${() => this.set("made", { natural: false, palette: d.palette ?? paletteOf(d) })}>${this.t("own_style_pick")}</button>
        ${parts.length ? html`<div><p class="soft">${this.t("own_style_bg")}</p>${this.renderTone(d)}</div>` : nothing}`;
    }
    if (!parts.some(([p]) => p === this._part)) this._part = "house";
    return html`<div class="parts" role="radiogroup" aria-label=${this.t("own_style_mode_palette")} @keydown=${this.onRadio}>
        ${parts.map(([p, label]) => html`<button type="button" role="radio" aria-checked=${p === this._part} tabindex=${p === this._part ? 0 : -1} @click=${() => (this._part = p)}><i style="background:${colourOf(d, p)}"></i>${this.t(label)}</button>`)}
      </div>
      ${this.renderTone(d)}`;
  }

  /** The arrow keys move a choice, as in every group of ours. */
  private readonly onRadio = (e: KeyboardEvent): void => {
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!to) return;
    e.preventDefault();
    const all = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]')];
    const next = all[(all.findIndex((b) => b.getAttribute("aria-checked") === "true") + to + all.length) % all.length];
    next?.click();
    void this.updateComplete.then(() => next?.focus());
  };

  private slider(key: string, label: string, value: number, max: number, set: (v: number) => Partial<CustomStyle>, min = 0): TemplateResult {
    return html`<label class="tone"><span>${label}</span><input type="range" min=${min} max=${max} step="0.01" .value=${String(value)} @input=${(e: Event) => this.set(key, set(Number((e.target as HTMLInputElement).value)))} /></label>`;
  }

  /** A colour as its code, with the browser's own picker and a way back to the one it started with. */
  private exact(key: string, label: string, value: string, fallback: string, set: (v: string) => Partial<CustomStyle>): TemplateResult {
    need(loadColourField);
    const take = (hex: string): void => this.set(`exact:${key}`, set(hex));
    return html`<div class="exact"><span>${label}</span>${colourField({ value, base: fallback, label, t: (k, v) => this.t(k, v), live: true, onChange: (hex) => hex && take(hex) })}${colourReset({ value, fallback, label: this.t("own_style_reset"), onReset: () => take(fallback) })}</div>`;
  }

  private check(key: string, label: string, on: boolean, set: (v: boolean) => Partial<CustomStyle>): TemplateResult {
    return html`<button type="button" class="row" role="switch" aria-checked=${on} @click=${() => this.set(key, set(!on))}><span>${label}</span><i class="knob" aria-hidden="true"></i></button>`;
  }

  private renderMore({ now: d, from }: Work): TemplateResult {
    const mode = d.natural ? "natural" : d.palette ? "palette" : "base";
    const p = paletteOf(d);
    const o = paletteOf(from);
    const bg = backgroundOf(d);
    const start = backgroundOf(from);
    const pal = (patch: Partial<typeof p>): Partial<CustomStyle> => ({ palette: { ...p, ...patch } });
    const modes = { palette: { natural: false, palette: p }, natural: { natural: true, palette: null, floors: d.floors ?? 1, cutDark: d.cutDark ?? true }, base: { natural: false, palette: null } } as const;
    return html`<label class="exact"
        ><span>${this.t("own_style_base")}</span
        ><select @change=${(e: Event) => this.set("base", { base: (e.target as HTMLSelectElement).value as CustomStyle["base"] })}>
          ${(["neon", "blueprint", "day", "realistic"] as const).map((b) => html`<option value=${b} ?selected=${d.base === b}>${this.t(`theme_${b}`)}</option>`)}
        </select></label
      >
      <h3 id="sd-made">${this.t("own_style_made_of")}</h3>
      <div class="seg three" role="radiogroup" aria-labelledby="sd-made" @keydown=${this.onRadio}>
        ${(["palette", "natural", "base"] as const).map((m) => html`<button type="button" role="radio" aria-checked=${mode === m} tabindex=${mode === m ? 0 : -1} @click=${() => mode !== m && this.set("made", modes[m])}>${this.t(`own_style_mode_${m}`)}</button>`)}
      </div>
      ${mode === "palette"
        ? html`${this.exact("light", this.t("own_style_light"), p.light, o.light, (light) => pal({ light }))} ${this.exact("dark", this.t("own_style_dark"), p.dark, o.dark, (dark) => pal({ dark }))} ${this.exact("line", this.t("own_style_line"), p.line, o.line, (line) => pal({ line }))}
          ${this.slider("hue", this.t("own_style_hue"), p.hue, 1, (hue) => pal({ hue }))} ${this.slider("lift", this.t("own_style_lift"), p.lift, 0.6, (lift) => pal({ lift }))} ${this.slider("contrast", this.t("own_style_contrast"), p.contrast, 4, (contrast) => pal({ contrast }), 0.5)}`
        : nothing}
      ${mode === "natural"
        ? html`${this.slider("dim", this.t("own_style_dim"), d.dim ?? 0, 0.9, (dim) => ({ dim }))} ${this.slider("floors", this.t("own_style_floors"), d.floors ?? 1, 1, (floors) => ({ floors }))}
          ${this.check("cut", this.t("own_style_cut"), d.cutDark !== false, (cutDark) => ({ cutDark }))}`
        : nothing}
      ${this.slider("ao", this.t("own_style_ao"), d.ao ?? 0, 0.7, (ao) => ({ ao }))} ${this.check("signal", this.t("own_style_signal"), d.signal !== false, (signal) => ({ signal }))}
      ${showsBackground(d)
        ? html`${this.check("own-bg", this.t("own_style_own_bg"), !!d.bg, (v) => ({ bg: v ? [bg[0], bg[1]] : null }))}
          ${d.bg ? html`${this.exact("top", this.t("own_style_bg_top"), bg[0], start[0], (v) => ({ bg: [v, bg[1]] }))}${this.exact("bottom", this.t("own_style_bg_bottom"), bg[1], start[1], (v) => ({ bg: [bg[0], v] }))}` : nothing}`
        : nothing}`;
  }

  private renderWork(w: Work): TemplateResult {
    const d = w.now;
    const light = isLight(d.base);
    return html`<div class="work" ${backPane("style", () => this.leave("list"))}>
      <label class="field"><span>${this.t("own_style_name")}</span><input type="text" maxlength="40" enterkeyhint="done" autocomplete="off" .value=${d.name} @focus=${(e: Event) => w.id === null && d.name === w.from.name && (e.target as HTMLInputElement).select()} @input=${(e: Event) => this.set("name", { name: (e.target as HTMLInputElement).value })} @keydown=${(e: KeyboardEvent) => e.key === "Enter" && (e.target as HTMLElement).blur()} /></label>
      <div class="seg" role="radiogroup" aria-label=${this.t("own_style_side")} @keydown=${this.onRadio}>
        ${[false, true].map((v) => html`<button type="button" role="radio" aria-checked=${v === light} tabindex=${v === light ? 0 : -1} @click=${() => this.side(v)}>${this.t(v ? "own_style_side_light" : "own_style_side_dark")}</button>`)}
      </div>
      ${this.renderColours(d)}
      <button type="button" class="row fold" aria-expanded=${this._more} @click=${() => (this._more = !this._more)}><span>${this.t("more")}</span>${icon(ICON.right)}</button>
      ${this._more ? this.renderMore(w) : nothing}
    </div>`;
  }

  protected render(): TemplateResult {
    const w = this._work;
    const round = (sign: TemplateResult, label: string, run: () => void, cls = "", off = false) => html`<button type="button" class="round ${cls}" title=${label} aria-label=${label} ?disabled=${off} @click=${run}>${icon(sign, 24)}</button>`;
    return html`<div class="sd ${this._height} ${this._asking ? "asks" : ""}" role="dialog" aria-modal="false" aria-labelledby="sd-title" tabindex="-1" @keydown=${this.onKey}>
      <div class="pull" data-pull aria-hidden="true"><i></i></div>
      <header data-pull>
        ${w ? round(ICON.back, this.t("back"), () => this.leave("list"), "back") : nothing}
        <h2 id="sd-title">${w ? (w.id ? w.from.name : this.t("own_style_title")) : this.t("styles_title")}</h2>
        ${w && !this._asking ? html`<button type="button" class="go early" @click=${() => this.save()}>${this.t("own_style_save")}</button>` : nothing}
        ${w ? round(ICON.undo, this.t("undo"), () => this.undo(), "", !w.steps.length) : nothing} ${round(ICON.x, this.t("close"), this.away, "x")}
      </header>
      <div class="body">${w ? this.renderWork(w) : this.renderList()}</div>
      ${w && this._asking
        ? html`<footer class="ask" ${backPane("style-ask", () => (this._asking = null))}>
            <p role="alert">${this.t("own_style_ask")}</p>
            <button type="button" @click=${() => this.drop(this._asking!)}>${this.t("own_style_discard")}</button>
            <button type="button" class="go" @click=${() => this.save(this._asking!)}>${this.t("own_style_save")}</button>
          </footer>`
        : w
          ? html`<footer><button type="button" class="go" @click=${() => this.save()}>${this.t("own_style_save")}</button></footer>`
          : nothing}
    </div>`;
  }

  static styles = [
    tokens,
    controls,
    colourResetCss,
    houseCss,
    css`
      /* the same place as the pages of "More" (view-bar.ts) */
      :host {
        position: absolute;
        z-index: 31;
        inset-inline-end: 14px;
        top: 14px;
        bottom: calc(var(--vb-h, 90px) + var(--fp3d-tt-h, 0px) + 12px);
        width: min(400px, calc(100% - 28px));
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        pointer-events: none;
        font-size: 1rem;
        --soft: color-mix(in srgb, var(--fp3d-text) 8%, transparent);
        --hover: color-mix(in srgb, var(--fp3d-text) 14%, transparent);
      }
      .sd {
        flex: 0 1 640px;
        display: flex;
        flex-direction: column;
        min-height: 0;
        box-sizing: border-box;
        overflow: hidden;
        border-radius: 20px;
        background: var(--fp3d-chrome-solid);
        color: var(--fp3d-text);
        box-shadow: var(--fp3d-shadow), 0 0 0 1px var(--fp3d-line);
        outline: none;
        pointer-events: auto;
        animation: up 160ms ease-out;
      }
      @keyframes up {
        from {
          opacity: 0;
          translate: 0 8px;
        }
      }
      .pull {
        display: none;
      }
      header {
        flex: none;
        display: flex;
        align-items: center;
        gap: 4px;
        min-height: 48px;
        padding: 10px 14px 6px 18px;
      }
      h2 {
        flex: 1;
        min-width: 0;
        margin: 0;
        font: 700 1.3125rem/1.2 var(--fp3d-title-font);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      h3 {
        margin: 0 0 8px;
        font: 600 0.9375rem/1.3 var(--fp3d-font);
        color: var(--fp3d-muted);
      }
      p {
        margin: 0;
        line-height: 1.4;
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        min-height: 44px;
        padding: 0;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      button:focus-visible,
      input:focus-visible,
      select:focus-visible {
        outline: 3px solid var(--fp3d-text);
        outline-offset: 2px;
      }
      button:disabled {
        opacity: 0.35;
        cursor: default;
      }
      .round {
        flex: none;
        display: grid;
        place-items: center;
        width: 48px;
        height: 48px;
        border-radius: 50%;
      }
      .x {
        background: var(--soft);
      }
      .back {
        margin-inline-start: -12px;
      }
      :host(:dir(rtl)) :is(.back, .row) svg {
        scale: -1 1;
      }
      .body {
        flex: 1;
        min-height: 0;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: var(--fp3d-muted) transparent;
        padding: 6px 18px 18px;
      }
      section {
        margin-top: 20px;
      }
      /* the two ways to a style of one's own */
      .start {
        display: grid;
        gap: 8px;
      }
      .start button {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 52px;
        padding: 6px 16px;
        border-radius: 16px;
        background: var(--soft);
        font-weight: 600;
        line-height: 1.2;
        text-align: start;
      }
      /* Save at the top, where there is no foot: a low sheet, a phone on its side */
      .early {
        display: none;
        flex: none;
        padding: 0 18px;
        border-radius: 14px;
        font-weight: 600;
      }
      .start small {
        display: block;
        margin-top: 2px;
        font-size: 0.8125rem;
        font-weight: 500;
        opacity: 0.85;
      }
      .go,
      .start .go {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
      }
      svg {
        flex: none;
        display: block;
      }
      .said {
        margin-top: 10px;
        padding: 10px 14px;
        border-radius: 12px;
        background: var(--soft);
        overflow-wrap: anywhere;
      }
      .bad {
        color: var(--fp3d-danger);
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        gap: 8px;
      }
      li {
        border-radius: 16px;
        background: var(--soft);
      }
      .own {
        display: flex;
        align-items: center;
        padding-inline-end: 4px;
      }
      .pick {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 6px;
        border-radius: 16px;
        text-align: start;
      }
      .pick .sh {
        flex: none;
        width: 88px;
        height: 52px;
      }
      .pick[aria-pressed="true"] .sh,
      .tile[aria-pressed="true"] .sh {
        box-shadow: 0 0 0 2px var(--fp3d-chrome-solid), 0 0 0 4px var(--fp3d-accent);
      }
      .who {
        min-width: 0;
      }
      .who b {
        display: block;
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .who small {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-top: 2px;
        font-size: 0.875rem;
        color: var(--fp3d-accent);
      }
      .acts {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(148px, 1fr));
        gap: 2px;
        padding: 0 6px 8px;
      }
      .acts button {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 48px;
        padding: 0 10px;
        border-radius: 12px;
        text-align: start;
        line-height: 1.2;
      }
      li .said {
        margin: 0 8px 10px;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
        gap: 14px 12px;
      }
      .four {
        grid-template-columns: repeat(auto-fit, minmax(4.6rem, 1fr));
        gap: 14px 8px;
      }
      .tile {
        position: relative;
        display: grid;
        gap: 6px;
        align-content: start;
        border-radius: 12px;
        text-align: start;
      }
      .name {
        font-size: 0.875rem;
        line-height: 1.2;
        overflow-wrap: anywhere;
      }
      .tile[aria-pressed="true"] .name {
        font-weight: 600;
      }
      .on {
        position: absolute;
        top: 5px;
        inset-inline-end: 5px;
        display: grid;
        place-items: center;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
      }
      .row {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        min-height: 50px;
        padding: 6px 10px;
        margin-inline: -10px;
        width: calc(100% + 20px);
        border-radius: 12px;
        text-align: start;
        line-height: 1.25;
      }
      .row > span {
        flex: 1;
        min-width: 0;
      }
      .row > svg {
        color: var(--fp3d-muted);
      }
      .row[aria-pressed="true"] {
        font-weight: 600;
      }
      .row[aria-pressed="true"] > svg {
        color: var(--fp3d-accent);
      }
      .last {
        padding-top: 8px;
        border-top: 1px solid var(--fp3d-line);
      }
      @media (hover: hover) {
        :is(.round, .row, .acts button, .pick):hover:not(:disabled) {
          background: var(--hover);
        }
        .tile:hover .sh {
          box-shadow: 0 0 0 2px var(--fp3d-muted);
        }
        .tile[aria-pressed="true"]:hover .sh {
          box-shadow: 0 0 0 2px var(--fp3d-chrome-solid), 0 0 0 4px var(--fp3d-accent);
        }
      }
      /* --- a style in work --- */
      .work {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 12px;
      }
      .field {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 14px;
      }
      .field > span {
        flex: none;
        color: var(--fp3d-muted);
      }
      .field input,
      select {
        flex: 1 1 9rem;
        min-width: 0;
        min-height: 46px;
        box-sizing: border-box;
        padding: 0 14px;
        font: inherit;
        color: var(--fp3d-text);
        background: var(--fp3d-chrome-solid);
        border: 1px solid var(--fp3d-line);
        border-radius: 12px;
      }
      .seg {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 3px;
        padding: 3px;
        border-radius: 14px;
        background: var(--soft);
      }
      .seg.three {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      .seg button {
        padding: 4px 8px;
        overflow-wrap: anywhere;
        border-radius: 11px;
        font-weight: 500;
        line-height: 1.2;
      }
      .three button {
        font-size: 0.9375rem;
        min-height: 52px;
      }
      .seg button[aria-checked="true"] {
        background: var(--fp3d-primary);
        color: var(--fp3d-primary-text);
        font-weight: 600;
      }
      .parts {
        display: grid;
        grid-auto-flow: column;
        grid-auto-columns: minmax(0, 1fr);
        gap: 8px;
      }
      .parts button {
        display: grid;
        justify-items: center;
        gap: 5px;
        padding: 6px 4px;
        overflow-wrap: anywhere;
        border-radius: 14px;
        font-size: 0.9375rem;
        line-height: 1.2;
      }
      .parts i {
        width: 100%;
        height: 36px;
        box-sizing: border-box;
        border-radius: 10px;
        border: 1px solid color-mix(in srgb, var(--fp3d-text) 35%, transparent);
      }
      .parts button[aria-checked="true"] {
        background: var(--soft);
        box-shadow: inset 0 0 0 2px var(--fp3d-accent);
        font-weight: 600;
      }
      .tones {
        display: grid;
        gap: 2px;
      }
      .tone,
      .exact {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 14px;
        min-height: 44px;
      }
      .tone > span,
      .exact > span {
        flex: 0 0 auto;
        width: 34%;
        min-width: min-content;
        line-height: 1.2;
      }
      .tones .tone > span {
        width: 84px;
      }
      .exact .fp3d-colour-reset {
        min-width: 44px;
      }
      input[type="range"] {
        flex: 1 1 9rem;
        min-width: 0;
        height: 44px;
        margin: 0;
        appearance: none;
        background: none;
        cursor: pointer;
        touch-action: pan-y;
        border-radius: 12px;
      }
      input[type="range"]::-webkit-slider-runnable-track {
        height: 14px;
        border-radius: 7px;
        background: var(--track, var(--hover));
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fp3d-text) 25%, transparent);
      }
      input[type="range"]::-moz-range-track {
        height: 14px;
        border-radius: 7px;
        background: var(--track, var(--hover));
      }
      input[type="range"]::-webkit-slider-thumb {
        appearance: none;
        box-sizing: border-box;
        width: 30px;
        height: 30px;
        margin-top: -8px;
        border-radius: 50%;
        border: 3px solid #fff;
        background: var(--dot, var(--fp3d-primary));
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0, 0, 0, 0.35);
      }
      input[type="range"]::-moz-range-thumb {
        box-sizing: border-box;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        border: 3px solid #fff;
        background: var(--dot, var(--fp3d-primary));
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45);
      }
      :host(:dir(rtl)) .tone {
        --to: to left;
      }
      .soft {
        color: var(--fp3d-muted);
      }
      .wide {
        border-radius: 14px;
        background: var(--soft);
        font-weight: 600;
      }
      .fold {
        margin-bottom: -6px;
        font-weight: 600;
      }
      .fold svg {
        transition: rotate 150ms;
      }
      .fold[aria-expanded="true"] svg {
        rotate: 90deg;
      }
      .knob {
        position: relative;
        flex: none;
        width: 44px;
        height: 26px;
        border-radius: 13px;
        background: color-mix(in srgb, var(--fp3d-muted) 55%, transparent);
      }
      .knob::after {
        content: "";
        position: absolute;
        top: 3px;
        inset-inline-start: 3px;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: #fff;
        transition: translate 150ms;
      }
      [aria-checked="true"] > .knob {
        background: var(--fp3d-primary);
      }
      [aria-checked="true"] > .knob::after {
        translate: 18px;
        background: var(--fp3d-primary-text);
      }
      :host(:dir(rtl)) [aria-checked="true"] > .knob::after {
        translate: -18px;
      }
      footer {
        flex: none;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 18px 12px;
        border-top: 1px solid var(--fp3d-line);
      }
      footer p {
        flex: 1;
        font-weight: 600;
      }
      footer button {
        min-height: 50px;
        padding: 0 22px;
        border-radius: 16px;
        background: var(--soft);
        font-weight: 600;
      }
      footer .go {
        flex: 1;
        background: var(--fp3d-primary);
        font-size: 1.0625rem;
      }
      .ask .go {
        flex: none;
      }
      @media ${unsafeCSS(PHONE_MEDIA)} {
        :host {
          inset-inline: 0;
          width: 100%;
          top: 14px;
          bottom: var(--vb-h, 80px);
        }
        /* a style in work has the foot of the screen to itself: the tabs come back when it is saved or left */
        :host([making]) {
          bottom: 0;
        }
        .sd {
          flex: none;
          height: 62%;
          border-radius: 26px 26px 0 0;
          box-shadow: 0 -1px 0 var(--fp3d-line), 0 -12px 40px rgba(0, 0, 0, 0.28);
        }
        .sd.tall {
          height: 100%;
        }
        :host([making]) .sd {
          height: min(66%, 520px);
        }
        :host([making]) .sd.tall {
          height: 100%;
        }
        /* pulled down: the house, the three colours and their sliders */
        :host([making]) .sd.low {
          height: min(50%, 304px);
        }
        .low :is(.field, .work > .seg, .fold, footer:not(.ask)) {
          display: none;
        }
        .low .early {
          display: block;
        }
        :host([making]) footer {
          padding-bottom: calc(12px + var(--fp3d-safe-b, 0px));
        }
        .pull {
          display: grid;
          place-items: center;
          flex: none;
          height: 20px;
          margin-bottom: -10px;
          touch-action: none;
        }
        .pull i {
          ${unsafeCSS(PULL_BAR)}
        }
        header {
          touch-action: none;
        }
      }
      /* a small phone: the three sliders are in sight too */
      @media (max-height: 760px) {
        :host([making]) header {
          padding-block: 4px 2px;
        }
        .work {
          gap: 8px;
        }
        .parts i {
          height: 20px;
        }
        :host([making]) footer {
          padding-top: 6px;
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} and (max-height: 760px) {
        :host([making]) .sd {
          height: 72%;
        }
      }
      @media ${unsafeCSS(SHORT_MEDIA)} {
        :host([making]) h2 {
          font-size: 1rem;
        }
        .sd:not(.asks) footer {
          display: none;
        }
        .sd:not(.asks) .early {
          display: block;
        }
        .work {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .work > :not(.field, .seg) {
          grid-column: 1 / -1;
        }
        .work > .seg.three {
          grid-column: 1 / -1;
        }
        .field > span {
          position: absolute;
          clip-path: inset(50%);
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .sd {
          animation: none;
        }
        .fold svg,
        .knob::after {
          transition: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-styles-dialog", Fp3dStylesDialog);
