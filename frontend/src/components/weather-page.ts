// The page "Weather" (#846): now, the next hours as one curve with rain and wind, and the days ahead. It comes from a tap on
// the weather tile or on a phone's first screen (weather-open.ts), which puts it into the panel or the card. A phone and an
// opened foldable give it the whole screen, a wider window a large dialog. ✕, Back, Escape, a pull down and a tap beside it
// close it. It shows what the weather entity gives, in its units, and nothing else.

import { css, html, LitElement, nothing, svg, unsafeCSS } from "lit";
import { backPane } from "../back-pane.ts";
import { CLOCK_LOOK, digitalText, type ClockLook } from "../clock.ts";
import { defineElement } from "../define.ts";
import { modalFocus, pageFocus } from "../dialog-focus.ts";
import { formatNumber, translate, type I18nKey } from "../i18n.ts";
import { PULL_BAR, SheetPull } from "../sheet-pull.ts";
import { tokens } from "../styles.ts";
import { quietTaps, tapOutside } from "../tap-outside.ts";
import { dateLanguage } from "../time-format.ts";
import type { HomeAssistant } from "../types.ts";
import { uiIcon } from "../ui-icons.ts";
import { bearingOf, compassPoint, curvePath, daysAhead, daysScale, forecastOf, hoursAhead, isWet, kindsOf, rainNews, uvStep, type ForecastEntry, type ForecastKind, type WeatherDay } from "../weather-days.ts";
import { nightAt, weatherMark } from "../weather-icon.ts";
import type { WeatherHost } from "../weather-open.ts";

type Lists = Partial<Record<ForecastKind, ForecastEntry[]>>;

/** A forecast older than this is asked for again while the page is open. */
export const STALE_MS = 10 * 60_000;
/** How often the page looks whether something is new. */
const LOOK_MS = 5_000;
/** The page takes the whole screen. */
const FULL = "(max-width: 900px), (max-height: 500px)";
/** The part of the curve's height that the line may take: the numbers stand above it. */
const [LOW, HIGH] = [6, 64];
const withUnit = (word: string, unit: string): string => (unit ? `${word}, ${unit}` : word);

/** The last forecast of each entity: the page that opens again shows it at once. */
const kept = new Map<string, { at: number; lists: Lists }>();
export const forgetForecasts = (): void => kept.clear();

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export class Fp3dWeatherPage extends LitElement {
  static properties = {
    hass: { attribute: false },
    entity: { attribute: false },
    look: { attribute: false },
    _lists: { state: true },
    _state: { state: true },
    _day: { state: true },
    _now: { state: true },
  };
  declare hass: HomeAssistant | undefined;
  declare entity: string;
  /** The clock's look: its 12 or 24 hour choice formats the times here. */
  declare look: ClockLook | null;
  private declare _lists: Lists;
  private declare _state: "loading" | "ready" | "none";
  /** The day whose hours are open. */
  private declare _day: string | null;
  private declare _now: number;

  private timer: ReturnType<typeof setInterval> | undefined;
  private release: (() => void) | null = null;
  private asking = false;
  /** What was pressed to come here. */
  private back: HTMLElement | null = null;
  private readonly puller = new SheetPull({ close: () => this.close(), on: () => typeof matchMedia === "function" && matchMedia(`${FULL}, (pointer: coarse)`).matches });

  constructor() {
    super();
    this.entity = "";
    this.look = null;
    this._lists = {};
    this._state = "loading";
    this._day = null;
    this._now = Date.now();
  }

  /** The panel or the card: it has the newest states. */
  private get host(): WeatherHost | undefined {
    return (this.getRootNode?.() as ShadowRoot | undefined)?.host as WeatherHost | undefined;
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.toggleAttribute("card", !/^HOME-3D-PANEL$/.test(this.host?.tagName ?? ""));
    this.back = typeof document === "undefined" ? null : pageFocus();
    this.follow();
    this.timer = setInterval(() => this.follow(), LOOK_MS);
    this.release = tapOutside(() => this.renderRoot?.querySelector(".page"), () => this.close());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.timer);
    this.release?.();
    this.puller.attach(null);
    // the panel went to another page with this one open: it does not come back by itself
    this.remove();
    // the tile rests while a page is open and takes the focus only once it shows again
    const back = this.back;
    setTimeout(() => back?.isConnected && (pageFocus() ?? document.body) === document.body && back.focus({ preventScroll: true }), 250);
  }

  protected updated(): void {
    this.puller.attach(this.renderRoot.querySelector<HTMLElement>(".page"));
  }

  close(): void {
    quietTaps();
    this.remove();
  }

  /** Takes the newest states when the weather or the sun changed, moves on with the minutes, and asks again for an old forecast. */
  follow(now = Date.now()): void {
    const next = this.host?.hass ?? this.hass;
    if (next && (!this.hass || [this.entity, "sun.sun"].some((id) => next.states[id] !== this.hass!.states[id]) || next.language !== this.hass.language)) this.hass = next;
    if (Math.floor(now / 60_000) !== Math.floor(this._now / 60_000)) this._now = now;
    const last = kept.get(this.entity);
    if (last && this._lists !== last.lists) this.take(last.lists);
    if (next && !this.asking && !(typeof document !== "undefined" && document.hidden) && now - (last?.at ?? 0) >= STALE_MS) void this.load(next, now);
  }

  private take(lists: Lists): void {
    this._lists = lists;
    this._state = Object.values(lists).some((l) => l.length) ? "ready" : "none";
  }

  private async load(hass: HomeAssistant, now: number): Promise<void> {
    const entity = this.entity;
    this.asking = true;
    const kinds = kindsOf(hass.states[entity]?.attributes.supported_features);
    const answers = await Promise.all(
      kinds.map((type) =>
        hass.callWS({ type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type }, target: { entity_id: entity }, return_response: true }).then(
          (a) => forecastOf(a, entity),
          // this entity has no such forecast, or it did not come now
          () => [] as ForecastEntry[],
        ),
      ),
    );
    this.asking = false;
    const lists: Lists = Object.fromEntries(kinds.map((k, i) => [k, answers[i]!]));
    const got = answers.some((l) => l.length);
    // nothing new came: the old forecast is better than none, and it is asked for again soon
    const old = kept.get(entity)?.lists;
    kept.set(entity, { at: got ? now : now - STALE_MS + 60_000, lists: got || !old ? lists : old });
    this.take(kept.get(entity)!.lists);
  }

  // ---- words ----

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private get attrs(): Record<string, unknown> {
    return (this.hass?.states[this.entity]?.attributes ?? {}) as Record<string, unknown>;
  }

  private get zone(): string | undefined {
    return this.hass?.config?.time_zone;
  }

  private n(v: number, digits = 0): string {
    // no "-0"
    const f = 10 ** digits;
    return formatNumber(this.hass, Math.round(v * f) / f + 0, digits);
  }

  private deg(v: number): string {
    return `${this.n(v)}°`;
  }

  private unit(name: string): string {
    return String(this.attrs[`${name}_unit`] ?? "");
  }

  private time(ms: number): string {
    const hass = this.hass;
    return digitalText({ now: new Date(ms), lang: dateLanguage(hass) ?? "en", timeZone: this.zone, locale: hass?.locale }, { ...(this.look ?? CLOCK_LOOK), seconds: false });
  }

  private date(key: string, o: Intl.DateTimeFormatOptions): string {
    try {
      return new Date(`${key}T12:00:00Z`).toLocaleDateString(dateLanguage(this.hass) ?? "en", { ...o, timeZone: "UTC" });
    } catch {
      return key;
    }
  }

  private weekday(d: { key: string }, today: string): string {
    return d.key === today ? this.t("wx_today") : this.date(d.key, { weekday: "long" });
  }

  private word(condition: string | undefined): string {
    const st = this.hass?.states[this.entity];
    if (!condition || !st) return "";
    const f = (this.hass as { formatEntityState?: (s: unknown) => string }).formatEntityState;
    return f ? f({ ...st, state: condition }) : condition;
  }

  /** "SW", in the letters Home Assistant has for the language. */
  private point(deg: number): string {
    const p = compassPoint(deg);
    const key = `ui.card.weather.cardinal_direction.${p}`;
    const word = (this.hass as { localize?: (k: string) => string } | undefined)?.localize?.(key);
    return word && word !== key ? word : p.toUpperCase();
  }

  private amount(v: number): string {
    return this.n(v, v < 10 ? 1 : 0);
  }

  private news(hours: readonly ForecastEntry[]): string {
    const r = rainNews(hours);
    if (!r) return "";
    if (r.kind === "dry") return this.t("wx_dry", { n: r.hours });
    const at = this.time(r.at);
    const far = r.at - this._now > 20 * 3600_000;
    const time = far ? `${new Date(r.at).toLocaleDateString(dateLanguage(this.hass) ?? "en", { weekday: "short", timeZone: this.zone })} ${at}` : at;
    return this.t(r.snow ? (r.kind === "from" ? "wx_snow_from" : "wx_snow_until") : r.kind === "from" ? "wx_rain_from" : "wx_rain_until", { time });
  }

  /** The present hour as it is, not as it was foretold: it says the same as the large number. */
  private present(e: ForecastEntry): ForecastEntry {
    const st = this.hass!.states[this.entity];
    if (Date.parse(e.datetime) > this._now || !st || !num(st.attributes.temperature)) return e;
    return { ...e, temperature: st.attributes.temperature, condition: st.state };
  }

  // ---- the parts ----

  /** Where the wind goes: the arrow flies with it. */
  private arrow(from: number, size = 16) {
    return svg`<svg class="arrow" viewBox="0 0 24 24" width=${size} height=${size} style="rotate:${Math.round(from + 180)}deg" aria-hidden="true"><path d="M12 3l6.5 17L12 16.2 5.5 20z" fill="currentColor"/></svg>`;
  }

  private hero(hours: readonly ForecastEntry[], today: WeatherDay | undefined) {
    const st = this.hass!.states[this.entity]!;
    const a = this.attrs;
    const news = this.news(hours);
    const range = num(today?.high) && num(today.low) ? { low: this.deg(today.low), high: this.deg(today.high) } : null;
    const unit = this.unit("temperature") || this.hass!.config?.unit_system?.temperature || "°C";
    return html`<section class="hero">
      <span class="mark" aria-hidden="true">${weatherMark(st.state, nightAt(this.hass, this._now))}</span>
      <div class="big">
        ${num(a.temperature) ? html`<p class="temp">${this.n(a.temperature)}<sup>${unit}</sup></p>` : nothing}
        <p class="cond">${this.word(st.state)}</p>
      </div>
      ${num(a.apparent_temperature) || range ? html`<p class="more">
        ${num(a.apparent_temperature) ? html`<span>${this.t("wx_feels", { temp: this.deg(a.apparent_temperature) })}</span>` : nothing}
        ${range ? html`<span class="sr">${this.t("wx_range", range)}</span><span class="hl" aria-hidden="true"><i>↑</i>${range.high} <i>↓</i>${range.low}</span>` : nothing}
      </p>` : nothing}
      ${news ? html`<p class="news">${news}</p>` : nothing}
    </section>`;
  }

  private facts() {
    const a = this.attrs;
    const tile = (label: string, value: unknown, note: unknown = nothing) => html`<div><dt>${label}</dt><dd>${value}</dd>${note === nothing ? nothing : html`<dd class="note">${note}</dd>`}</div>`;
    const of = (v: string, unit: string) => html`${v}<small>${unit}</small>`;
    const from = bearingOf(a.wind_bearing);
    const speed = this.unit("wind_speed");
    const out: unknown[] = [];
    if (num(a.wind_speed)) {
      const note = [from === null ? "" : this.point(from), num(a.wind_gust_speed) ? this.t("wx_gusts", { speed: `${this.n(a.wind_gust_speed)} ${speed}` }) : ""].filter(Boolean).join(" · ");
      out.push(tile(this.t("wx_wind"), html`${of(this.n(a.wind_speed), speed)}${from === null ? nothing : this.arrow(from, 20)}`, note || nothing));
    }
    if (num(a.humidity)) out.push(tile(this.t("ds_humidity"), of(this.n(a.humidity), "%"), num(a.dew_point) ? this.t("wx_dew", { temp: this.deg(a.dew_point) }) : nothing));
    if (num(a.uv_index)) out.push(tile(this.t("wx_uv"), this.n(a.uv_index), this.t(`wx_uv_${uvStep(a.uv_index)}` as I18nKey)));
    if (num(a.cloud_coverage)) out.push(tile(this.t("wx_clouds"), of(this.n(a.cloud_coverage), "%")));
    if (num(a.pressure)) out.push(tile(this.t("wx_pressure"), of(this.n(a.pressure, this.unit("pressure") === "inHg" ? 2 : 0), this.unit("pressure"))));
    if (num(a.visibility)) out.push(tile(this.t("wx_visibility"), of(this.n(a.visibility, a.visibility < 10 ? 1 : 0), this.unit("visibility"))));
    const sun = this.sun();
    return out.length || sun !== nothing ? html`<dl class="facts">${out}${sun}</dl>` : nothing;
  }

  /** Sunrise and sunset, the next one first, and where the sun stands on its way. */
  private sun() {
    const s = this.hass?.states["sun.sun"]?.attributes;
    const [up, down] = [Date.parse(String(s?.next_rising ?? "")), Date.parse(String(s?.next_setting ?? ""))];
    if (!Number.isFinite(up) || !Number.isFinite(down)) return nothing;
    const day = down < up;
    // today's sunrise is a day before the next one, give or take a minute: enough for the drawing
    const part = day ? Math.min(1, Math.max(0, (this._now - (up - 86400_000)) / (down - (up - 86400_000)))) : 0;
    const angle = Math.PI * (1 - part);
    const time = (key: I18nKey, at: number) => html`<span><b>${this.time(at)}</b><small>${this.t(key)}</small></span>`;
    return html`<div class="sun">
      <dt class="sr">${this.t("wx_sunrise")}, ${this.t("wx_sunset")}</dt>
      <dd>${time("wx_sunrise", up)}
        <svg viewBox="0 0 120 58" aria-hidden="true">
          <path class="way" d="M10 50A50 44 0 0 1 110 50" />
          ${day ? svg`<path class="gone" pathLength="1" stroke-dasharray="${part} 1" d="M10 50A50 44 0 0 1 110 50"/><circle cx=${60 + 50 * Math.cos(angle)} cy=${50 - 44 * Math.sin(angle)} r="6"/>` : nothing}
          <path class="ground" d="M0 50H120" />
        </svg>
        ${time("wx_sunset", down)}</dd>
    </div>`;
  }

  /** Hours as columns that scroll sideways: the curve with its numbers, the rain, the wind. */
  private strip(list: readonly ForecastEntry[], label: string, small = false) {
    const temps = list.map((e) => e.temperature).filter(num);
    const [min, max] = [Math.min(...temps), Math.max(...temps)];
    // two degrees are no mountain
    const span = Math.max(max - min, this.unit("temperature") === "°F" ? 11 : 6);
    const mid = (max + min) / 2;
    const y = (v: number) => LOW + ((v - mid + span / 2) / span) * (HIGH - LOW);
    const whole = temps.length === list.length;
    const amounts = list.some((e) => num(e.precipitation) && e.precipitation > 0);
    const chances = list.some((e) => num(e.precipitation_probability) && e.precipitation_probability > 0);
    const wind = list.some((e) => num(e.wind_speed));
    // a drizzle is a small bar, also on a dry day
    const most = Math.max(this.unit("precipitation") === "in" ? 0.1 : 2.5, ...list.map((e) => e.precipitation ?? 0));
    const path = whole ? curvePath(list.map((e) => 100 - y(e.temperature!))) : "";
    const groups: { key: string; list: ForecastEntry[] }[] = [];
    for (const e of list) {
      const key = new Date(e.datetime).toLocaleDateString("en-CA", { timeZone: this.zone });
      if (groups.at(-1)?.key === key) groups.at(-1)!.list.push(e);
      else groups.push({ key, list: [e] });
    }
    const speed = this.unit("wind_speed");
    const hour = (e: ForecastEntry) => {
      const at = Date.parse(e.datetime);
      const now = at <= this._now;
      const night = nightAt(this.hass, at);
      const from = bearingOf(e.wind_bearing);
      const said = [
        now ? this.t("wx_now") : this.time(at),
        this.word(e.condition),
        num(e.temperature) ? this.deg(e.temperature) : "",
        num(e.precipitation) && e.precipitation > 0 ? `${this.t("wx_rain")} ${this.amount(e.precipitation)} ${this.unit("precipitation")}` : "",
        num(e.precipitation_probability) && e.precipitation_probability > 0 ? `${this.t("wx_rain_chance")} ${this.n(e.precipitation_probability)} %` : "",
        num(e.wind_speed) ? `${this.t("wx_wind")} ${this.n(e.wind_speed)} ${speed}${from === null ? "" : ` ${this.point(from)}`}` : "",
      ];
      const bar = amounts ? ((e.precipitation ?? 0) / most) * 100 : (e.precipitation_probability ?? 0);
      const fall = chances ? (e.precipitation_probability ? `${this.n(e.precipitation_probability)}%` : "") : e.precipitation ? this.amount(e.precipitation) : "";
      return html`<li class="${night ? "night" : ""} ${now ? "now" : ""}">
        <span class="sr">${said.filter(Boolean).join(", ")}</span>
        <span class="when" aria-hidden="true">${now ? this.t("wx_now") : this.time(at)}</span>
        <span class="ico" aria-hidden="true">${weatherMark(e.condition, night)}</span>
        <span class="zone" aria-hidden="true">${num(e.temperature) ? html`<b style="bottom:${y(e.temperature).toFixed(1)}%">${this.deg(e.temperature)}</b>` : nothing}</span>
        ${amounts || chances ? html`<span class="rain" aria-hidden="true"><i style="height:${bar > 0 ? Math.max(6, bar).toFixed(0) : 0}%"></i></span><span class="fall" aria-hidden="true">${fall}</span>` : nothing}
        ${wind ? html`<span class="wind" aria-hidden="true">${num(e.wind_speed) ? html`${from === null ? nothing : this.arrow(from, 14)}${this.n(e.wind_speed)}` : nothing}</span>` : nothing}
      </li>`;
    };
    const said = temps.length ? `${label}. ${this.t("heat_temperature")} ${this.t("wx_range", { low: this.deg(min), high: this.deg(max) })}. ${this.news(list)}` : label;
    return html`<div class="strip ${small ? "small" : ""}" role="group" tabindex="0" aria-label=${said} @wheel=${this.onWheel}>
      <div class="track" style="--n:${list.length}">
        ${path
          ? html`<svg class="curve" viewBox="0 0 ${list.length} 100" preserveAspectRatio="none" aria-hidden="true">
              <defs><linearGradient id="under" x2="0" y2="1"><stop offset="0" /><stop offset="1" class="end" /></linearGradient></defs>
              <path class="under" d="${path}V100H0.5Z" fill="url(#under)" />
              <path class="line" d=${path} />
            </svg>`
          : nothing}
        ${groups.map((g, i) => html`<div class="part">${small ? nothing : html`<h4><span>${g.list.length > 1 ? (i ? this.weekday(g, "") : this.t("wx_today")) : ""}</span></h4>`}<ol>${g.list.map(hour)}</ol></div>`)}
      </div>
    </div>`;
  }

  /** The mouse wheel moves the hours; at their end it moves the page. */
  private readonly onWheel = (e: WheelEvent): void => {
    const el = e.currentTarget as HTMLElement;
    if (Math.abs(e.deltaX) >= Math.abs(e.deltaY) || e.ctrlKey) return;
    const by = (e.deltaMode ? e.deltaY * 32 : e.deltaY) * (getComputedStyle(el).direction === "rtl" ? -1 : 1);
    const was = el.scrollLeft;
    el.scrollLeft += by;
    if (el.scrollLeft !== was) e.preventDefault();
  };

  /** What the signs of the strip mean, with their units. */
  private legend(list: readonly ForecastEntry[]) {
    const chance = list.some((e) => (e.precipitation_probability ?? 0) > 0);
    const rain = chance || list.some((e) => (e.precipitation ?? 0) > 0);
    return html`<p class="legend">
      ${rain ? html`<span><i class="r"></i>${chance ? this.t("wx_rain_chance") : withUnit(this.t("wx_rain"), this.unit("precipitation"))}</span>` : nothing}
      ${list.some((e) => num(e.wind_speed)) ? html`<span>${this.arrow(270, 13)}${withUnit(this.t("wx_wind"), this.unit("wind_speed"))}</span>` : nothing}
    </p>`;
  }

  private dayRow(d: WeatherDay, today: string, scale: { min: number; max: number }) {
    const pos = (v: number) => Math.min(100, Math.max(0, ((v - scale.min) / (scale.max - scale.min)) * 100));
    const open = this._day === d.key;
    const many = d.hours.length > 1;
    const now = d.key === today && num(this.attrs.temperature) ? this.attrs.temperature : null;
    const rain = num(d.rain) && d.rain >= 0.1 ? `${this.amount(d.rain)} ${this.unit("precipitation")}`.trim() : num(d.chance) && d.chance >= 5 ? `${this.n(d.chance)}%` : "";
    const name = this.weekday(d, today);
    const said = [
      name,
      this.date(d.key, { day: "numeric", month: "long" }),
      this.word(d.condition),
      num(d.high) ? (num(d.low) ? this.t("wx_range", { low: this.deg(d.low), high: this.deg(d.high) }) : this.deg(d.high)) : "",
      rain ? `${this.t("wx_rain")} ${rain}` : "",
    ].filter(Boolean).join(", ");
    const body = html`<span class="day"><b>${name}</b><small>${this.date(d.key, { day: "numeric", month: "short" })}</small></span>
      <span class="ico">${weatherMark(d.condition)}</span>
      <span class="wet">${rain}</span>
      <span class="low">${num(d.low) ? this.deg(d.low) : ""}</span>
      <span class="bar">${num(d.high) ? html`<i style="clip-path:inset(0 ${(100 - pos(d.high)).toFixed(1)}% 0 ${pos(d.low ?? d.high).toFixed(1)}% round 4px)"></i>` : nothing}${now === null ? nothing : html`<u style="left:${pos(now).toFixed(1)}%"></u>`}</span>
      <span class="high">${num(d.high) ? this.deg(d.high) : ""}</span>
      <span class="go">${many ? uiIcon("down") : nothing}</span>`;
    return html`<li class=${open ? "open" : ""}>
      ${many
        ? html`<button class="row" aria-expanded=${open} aria-controls="hours-${d.key}" aria-label=${said} @click=${() => (this._day = open ? null : d.key)}>${body}</button>`
        : html`<div class="row"><span class="sr">${said}</span><span class="row in" aria-hidden="true">${body}</span></div>`}
      ${open && many ? html`<div class="inside" id="hours-${d.key}">${this.strip(d.hours.map((e) => this.present(e)), name, true)}</div>` : nothing}
    </li>`;
  }

  protected render() {
    const hass = this.hass;
    if (!hass) return nothing;
    const st = hass.states[this.entity];
    const there = st && st.state !== "unavailable" && st.state !== "unknown";
    const night = (e: ForecastEntry) => nightAt(hass, Date.parse(e.datetime));
    const hours = hoursAhead(this._lists.hourly ?? [], this._now).map((e) => this.present(e));
    const days = daysAhead(this._lists, this._now, this.zone, night);
    const today = new Date(this._now).toLocaleDateString("en-CA", { timeZone: this.zone });
    const temp = this.attrs.temperature;
    const scale = daysScale(days, num(temp) ? temp : null);
    const sky = !there ? "" : isWet({ datetime: "", condition: st.state }) ? "wetter" : nightAt(hass, this._now) ? "dark" : /sunny|partly/.test(st.state) ? "clear" : "";
    const wait = this._state === "loading" ? this.t("wx_loading") : hours.length || days.length ? "" : this.t("wx_no_forecast");
    return html`<div class="veil"></div>
      <div class="page ${sky}" role="dialog" aria-modal="true" aria-labelledby="wx-title" tabindex="-1" ${modalFocus()} ${backPane("weather", () => this.close())} @keydown=${this.onKey}>
        <div class="grab" data-pull aria-hidden="true"></div>
        <header data-pull>
          <h2 id="wx-title">${this.t("wx_label")}</h2>
          <button class="x" aria-label=${this.t("close")} title=${this.t("close")} @click=${() => this.close()}>${uiIcon("x")}</button>
        </header>
        <div class="body">
          <div class="cols">
            ${there ? this.hero(hours, days[0]?.key === today ? days[0] : undefined) : nothing}
            <div class="ahead">
              ${hours.length ? html`<section class="hours"><div class="head"><h3>${this.t("wx_hours")}</h3>${this.legend(hours)}</div>${this.strip(hours, this.t("wx_hours"))}</section>` : nothing}
              ${days.length ? html`<section class="days"><div class="head"><h3>${this.t("wx_days")}</h3></div><ul>${days.map((d) => this.dayRow(d, today, scale))}</ul></section>` : nothing}
              ${wait ? html`<p class="wait" role="status">${wait}</p>` : nothing}
            </div>
            ${there ? this.facts() : nothing}
            ${this.attrs.attribution ? html`<p class="from" dir="auto">${String(this.attrs.attribution)}</p>` : nothing}
          </div>
        </div>
      </div>`;
  }

  /** The keys stay here: the house below turns with the arrows, and Escape there closes its own things. */
  private readonly onKey = (e: KeyboardEvent): void => {
    e.stopPropagation();
    if (e.key !== "Escape") return;
    e.preventDefault();
    if (!e.repeat) this.close();
  };

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        inset: 0;
        z-index: 55;
        display: block;
        color: var(--fp3d-text);
        font-size: 1rem;
        --plate: color-mix(in srgb, var(--fp3d-text) 6%, transparent);
        --press: color-mix(in srgb, var(--fp3d-text) 14%, transparent);
        --heat: var(--fp3d-warm);
        --water: var(--fp3d-link);
      }
      :host([card]) {
        position: fixed;
      }
      .veil {
        position: absolute;
        inset: 0;
        background: rgba(2, 6, 14, 0.55);
        animation: fade 0.2s ease-out;
      }
      .page {
        position: absolute;
        inset: 0;
        margin: auto;
        width: min(1120px, calc(100% - 48px));
        height: min(780px, calc(100% - 48px));
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        overflow: hidden;
        border-radius: 28px;
        background: radial-gradient(130% 24rem at 25% 0, color-mix(in srgb, var(--sky) 13%, transparent), transparent) var(--fp3d-bg);
        box-shadow: 0 0 0 1px var(--fp3d-line), 0 18px 60px rgba(0, 0, 0, 0.45);
        outline: none;
        animation: up 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      /* a breath of the weather outside */
      .page {
        --sky: var(--fp3d-muted);
      }
      .clear {
        --sky: var(--heat);
      }
      .dark {
        --sky: var(--fp3d-soft);
      }
      .wetter {
        --sky: var(--water);
      }
      @keyframes fade {
        from {
          opacity: 0;
        }
      }
      @keyframes up {
        from {
          opacity: 0;
          translate: 0 24px;
        }
      }
      .sr {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .grab {
        display: none;
        place-items: center;
        flex: none;
        height: 18px;
        margin-bottom: -10px;
        touch-action: none;
      }
      .grab::before {
        content: "";
        ${unsafeCSS(PULL_BAR)}
      }
      header {
        flex: none;
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 16px 6px 28px;
        padding-inline: 28px 16px;
        touch-action: none;
      }
      h2 {
        flex: 1;
        min-width: 0;
        margin: 0;
        font: 700 1.5rem/1.2 var(--fp3d-title-font);
      }
      h3 {
        margin: 0;
        font: 600 1rem/1.3 var(--fp3d-font);
      }
      h4 {
        margin: 0;
      }
      p,
      dl,
      dd,
      ol,
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      button {
        font: inherit;
        color: inherit;
        border: 0;
        background: none;
        padding: 0;
        cursor: pointer;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      :is(button, .strip):focus-visible {
        outline: 3px solid var(--fp3d-accent);
        outline-offset: -3px;
      }
      .x {
        flex: none;
        display: grid;
        place-items: center;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: var(--press);
        font-size: 18px;
      }
      .body {
        /* what only a screen reader sees stays inside: outside it made the page itself scroll */
        position: relative;
        flex: 1;
        min-height: 0;
        overflow: hidden auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-color: var(--fp3d-muted) transparent;
        container-type: inline-size;
        padding: 0 28px 20px;
      }
      .cols {
        display: grid;
        gap: 20px;
      }

      /* ---- now ---- */
      .hero {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
        gap: 6px 16px;
        align-self: start;
      }
      .mark {
        font-size: 4.75rem;
        line-height: 1.1;
      }
      .temp {
        font: 700 4.75rem/1 var(--fp3d-title-font);
        letter-spacing: -0.03em;
        font-variant-numeric: tabular-nums;
      }
      .temp sup {
        margin-inline-start: 4px;
        font-size: 1.625rem;
        letter-spacing: 0;
        vertical-align: 1.75rem;
        line-height: 0;
        color: var(--fp3d-muted);
      }
      .cond {
        font-size: 1.1875rem;
        font-weight: 600;
      }
      .cond::first-letter {
        text-transform: uppercase;
      }
      .more {
        grid-column: 1 / -1;
        display: flex;
        flex-wrap: wrap;
        gap: 2px 16px;
        color: var(--fp3d-muted);
      }
      .hl i {
        font-style: normal;
        margin-inline-end: 2px;
      }
      .news {
        grid-column: 1 / -1;
        font-weight: 600;
      }

      /* ---- the hours ---- */
      .ahead {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 20px;
        align-content: start;
        min-width: 0;
      }
      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        justify-content: space-between;
        gap: 2px 16px;
        margin-bottom: 8px;
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 2px 14px;
        font-size: 0.8125rem;
        color: var(--fp3d-muted);
      }
      .legend span {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .legend .r {
        width: 8px;
        height: 12px;
        border-radius: 3px;
        background: var(--water);
      }
      .strip {
        --col: 3.5rem;
        --curve: 6rem;
        --day: 2.25rem;
        overflow: auto hidden;
        overscroll-behavior-x: contain;
        scrollbar-width: none;
        border-radius: 20px;
        background: var(--plate);
      }
      .small {
        --curve: 4.5rem;
        --day: 0.5rem;
        border-radius: 14px;
      }
      .track {
        position: relative;
        display: flex;
        width: max-content;
      }
      .part {
        padding-top: var(--day);
        position: relative;
      }
      .part + .part::before {
        content: "";
        position: absolute;
        inset: 0 auto 0 0;
        inset-inline: 0 auto;
        width: 1px;
        background: var(--fp3d-line);
      }
      /* the name of the day stays in sight while its hours go by */
      .part h4 {
        position: absolute;
        inset: 0;
        pointer-events: none;
        font: 600 0.875rem/1.25rem var(--fp3d-font);
      }
      h4 span {
        position: sticky;
        inset-inline-start: 0;
        display: inline-block;
        padding: 10px 16px 0;
      }
      ol {
        display: flex;
      }
      ol li {
        position: relative;
        width: var(--col);
        display: grid;
        grid-template-rows: 1.375rem 2rem var(--curve);
        justify-items: center;
        padding-bottom: 10px;
        font-variant-numeric: tabular-nums;
      }
      ol .night {
        background: color-mix(in srgb, var(--fp3d-text) 4%, transparent);
      }
      .when {
        font-size: 0.8125rem;
        line-height: 1.375rem;
        color: var(--fp3d-muted);
        white-space: nowrap;
      }
      .now .when {
        color: var(--fp3d-text);
        font-weight: 700;
      }
      .ico {
        font-size: 1.375rem;
        line-height: 2rem;
        text-align: center;
      }
      .curve {
        position: absolute;
        inset-inline-start: 0;
        top: calc(var(--day) + 3.375rem);
        width: 100%;
        height: var(--curve);
        pointer-events: none;
      }
      .line {
        fill: none;
        stroke: var(--heat);
        stroke-width: 3px;
        stroke-linecap: round;
        vector-effect: non-scaling-stroke;
      }
      .curve stop {
        stop-color: var(--heat);
        stop-opacity: 0.3;
      }
      .curve .end {
        stop-opacity: 0;
      }
      .zone {
        position: relative;
        width: 100%;
      }
      .zone b {
        position: absolute;
        inset-inline: 0;
        margin-bottom: 7px;
        text-align: center;
        font-size: 1rem;
        font-weight: 650;
        line-height: 1.2;
      }
      .rain {
        display: flex;
        align-items: flex-end;
        height: 2rem;
        margin-top: 6px;
      }
      .rain i {
        width: 1.25rem;
        border-radius: 5px 5px 2px 2px;
        background: var(--water);
      }
      .fall {
        height: 1.25rem;
        font-size: 0.8125rem;
        line-height: 1.25rem;
      }
      .wind {
        display: flex;
        align-items: center;
        gap: 4px;
        height: 1.5rem;
        font-size: 0.875rem;
        color: var(--fp3d-muted);
      }
      .arrow {
        flex: none;
      }

      /* ---- the days ---- */
      .days ul {
        border-radius: 20px;
        background: var(--plate);
        overflow: hidden;
      }
      .days ul > li + li {
        border-top: 1px solid color-mix(in srgb, var(--fp3d-line) 60%, transparent);
      }
      .row {
        display: grid;
        grid-template-columns: minmax(5.25rem, 8rem) 2rem 3.75rem 2rem minmax(2.5rem, 1fr) 2rem 1.125rem;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 50px;
        box-sizing: border-box;
        padding: 4px 14px;
        text-align: start;
        font-variant-numeric: tabular-nums;
      }
      div.row {
        display: block;
        padding: 0;
        position: relative;
      }
      @media (hover: hover) {
        button.row:hover {
          background: var(--plate);
        }
      }
      .day {
        display: grid;
        min-width: 0;
      }
      .day b {
        font-weight: 600;
        line-height: 1.2;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .day small,
      .wet {
        font-size: 0.8125rem;
        color: var(--fp3d-muted);
      }
      .wet {
        color: var(--water);
        font-weight: 600;
        white-space: nowrap;
      }
      .low,
      .high {
        text-align: end;
      }
      .low {
        color: var(--fp3d-muted);
      }
      .high {
        font-weight: 650;
        text-align: start;
      }
      .bar {
        position: relative;
        height: 8px;
        border-radius: 4px;
        background: var(--press);
      }
      .bar i {
        position: absolute;
        inset: 0;
        background: linear-gradient(to right, var(--water), var(--heat));
      }
      .bar u {
        position: absolute;
        top: 50%;
        width: 12px;
        height: 12px;
        translate: -50% -50%;
        border-radius: 50%;
        background: var(--fp3d-text);
        box-shadow: 0 0 0 3px var(--fp3d-bg);
      }
      .go {
        display: grid;
        place-items: center;
        color: var(--fp3d-muted);
        transition: rotate 0.2s;
      }
      .open .go {
        rotate: 180deg;
      }
      .inside {
        padding: 0 12px 12px;
      }

      /* ---- the values ---- */
      .facts {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-content: flex-start;
      }
      .facts > div {
        flex: 1 1 8.75rem;
        box-sizing: border-box;
        padding: 12px 16px;
        border-radius: 20px;
        background: var(--plate);
      }
      dt {
        font-size: 0.875rem;
        color: var(--fp3d-muted);
      }
      dd {
        display: flex;
        align-items: baseline;
        gap: 4px;
        font: 700 1.5rem/1.3 var(--fp3d-title-font);
        font-variant-numeric: tabular-nums;
      }
      dd small {
        font: 500 0.9375rem/1 var(--fp3d-font);
        color: var(--fp3d-muted);
      }
      dd .arrow {
        align-self: center;
        margin-inline-start: 6px;
        color: var(--fp3d-accent);
      }
      .note {
        font: 400 0.875rem/1.3 var(--fp3d-font);
        color: var(--fp3d-muted);
      }
      .facts .sun {
        flex-basis: 100%;
      }
      .sun dd {
        align-items: end;
        justify-content: space-between;
        gap: 12px;
      }
      .sun span {
        display: grid;
        gap: 4px;
      }
      .sun span:last-child {
        text-align: end;
      }
      .sun b {
        font-size: 1.125rem;
        line-height: 1.1;
      }
      .sun svg {
        flex: 0 1 150px;
        min-width: 0;
        overflow: visible;
      }
      .sun path {
        fill: none;
        stroke: var(--fp3d-muted);
        stroke-width: 2;
        opacity: 0.5;
      }
      .sun .way {
        stroke-dasharray: 2 5;
        stroke-linecap: round;
      }
      .sun .gone {
        stroke: var(--heat);
        stroke-width: 3;
        opacity: 1;
      }
      .sun circle {
        fill: var(--heat);
      }
      .from {
        font-size: 0.75rem;
        color: var(--fp3d-muted);
      }
      .wait {
        padding: 24px 0;
        color: var(--fp3d-muted);
      }

      /* time runs with the writing; what is drawn turns with it */
      :host(:dir(rtl)) :is(.curve, .bar, .sun svg) {
        scale: -1 1;
      }

      @container (min-width: 40rem) {
        .hero {
          grid-template-columns: auto auto minmax(0, 1fr);
        }
        .hero :is(.mark, .big) {
          grid-row: 1 / 3;
        }
        .hero :is(.more, .news) {
          grid-column: 3;
          margin-inline-start: 24px;
        }
        .more {
          align-self: end;
        }
        .news {
          align-self: start;
        }
        .facts > div {
          flex-basis: 10rem;
        }
        .facts .sun {
          flex-basis: 17rem;
        }
      }
      @container (min-width: 56rem) {
        .cols {
          grid-template-columns: minmax(0, 21rem) minmax(0, 1fr);
          grid-template-rows: auto auto 1fr;
          gap: 20px 32px;
        }
        .hero {
          grid-template-columns: auto minmax(0, 1fr);
        }
        .hero :is(.mark, .big) {
          grid-row: auto;
        }
        .hero :is(.more, .news) {
          grid-column: 1 / -1;
          margin: 0;
        }
        .facts > div {
          flex-basis: 8.75rem;
        }
        .facts .sun {
          flex-basis: 100%;
        }
        .ahead {
          grid-area: 1 / 2 / span 3;
        }
        .facts {
          grid-area: 2 / 1;
        }
        .from {
          grid-area: 3 / 1;
        }
      }
      /* a phone: the rain stands under the sign of the day, and the bar gets its room */
      @container (max-width: 30rem) {
        .row {
          grid-template-columns: minmax(5.5rem, 6.5rem) 3.25rem 2rem minmax(2.5rem, 1fr) 2.125rem 1.125rem;
          gap: 0 6px;
        }
        .row > * {
          grid-row: 1 / 3;
        }
        .row > .ico:has(+ .wet:not(:empty)) {
          grid-row: 1;
          line-height: 1.625rem;
        }
        .row > .wet:not(:empty) {
          grid-area: 2 / 2;
          line-height: 1.1;
        }
        .row > :is(.ico, .wet) {
          grid-column: 2;
          text-align: center;
        }
        .row > .wet:empty {
          display: none;
        }
      }
      /* large text on a narrow screen: all things on lines of their own */
      @container (max-width: 17rem) {
        .hero {
          grid-template-columns: minmax(0, 1fr);
        }
        .mark {
          font-size: 3.5rem;
        }
        .row {
          grid-template-columns: auto minmax(2rem, 1fr) auto 1.125rem;
          gap: 4px 8px;
          padding-block: 8px;
        }
        .row > .day {
          grid-area: 1 / 1 / 2 / 3;
        }
        .row > .ico,
        .row > .ico:has(+ .wet:not(:empty)) {
          grid-area: 1 / 3;
          line-height: 2rem;
        }
        .row > .go {
          grid-area: 1 / 4;
        }
        .row > .low {
          grid-area: 2 / 1;
        }
        .row > .bar {
          grid-area: 2 / 2;
        }
        .row > .high {
          grid-area: 2 / 3 / 3 / 5;
        }
        .row > .wet:not(:empty) {
          grid-area: 3 / 1 / 4 / -1;
          text-align: start;
        }
        dd {
          flex-wrap: wrap;
        }
      }
      @media ${unsafeCSS(FULL)} {
        .page {
          width: 100%;
          height: 100%;
          border-radius: 0;
          box-shadow: none;
          padding-top: var(--fp3d-safe-t, env(safe-area-inset-top, 0px));
        }
        .grab {
          display: grid;
        }
        header {
          padding-inline: 20px 12px;
        }
        .body {
          padding: 0 16px calc(24px + var(--fp3d-safe-b, env(safe-area-inset-bottom, 0px)));
        }
      }
      @media (hover: hover) and (pointer: fine) {
        .strip {
          scrollbar-width: thin;
          scrollbar-color: var(--fp3d-muted) transparent;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        .veil,
        .page {
          animation: none;
        }
        .go {
          transition: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-weather-page", Fp3dWeatherPage);
