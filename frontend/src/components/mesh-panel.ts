// The Zigbee and Thread mesh map's button and list (#625): a button on the 3D view with the networks' sizes, and under it
// a legend, the placed devices with only a weak link (each with "Show in 3D") and the devices of the networks that are
// not on the plan. A chunk of its own, loaded by the 3D view the first time an admin switches the layer on: a wall tablet
// without the layer carries none of it. It brings the reading of the networks (mesh.ts) and the drawing (mesh-draw.ts).

import { defineElement } from "../define.ts";
import { css, html, LitElement, nothing, unsafeCSS } from "lit";
import { translate, uiLanguage, type I18nKey } from "../i18n.ts";
import { PHONE_MEDIA } from "../phone.ts";
import { tokens } from "../styles.ts";
import type { HomeAssistant } from "../types.ts";
import { placeMesh, placementSig, readMesh, STRENGTH_COLOURS, nodeColour, type MeshGraph, type MeshNet, type MeshNode, type MeshPlacement, type MeshRole, type MeshStrength } from "../mesh.ts";
import { MeshDraw, type MeshLib } from "../mesh-draw.ts";

export { MeshDraw, placeMesh, placementSig, readMesh };

/** The networks are read again this often while the layer is on (ZHA itself scans its network every few hours). */
export const MESH_EVERY = 10 * 60_000;

/** The 3D view the layer works for (reached at run time). */
export interface MeshHost {
  hass: HomeAssistant | undefined;
  viewer: unknown;
  plan2d: boolean;
  isConnected: boolean;
}

type Marker = { id: string; floorId: string; x: number; y: number; z: number };

/**
 * The layer while it is on: reads the networks (now, then every MESH_EVERY), places them on the 3D view's placed devices
 * at every device sync, and draws them (again only when what shows changed). `changed` tells the view that the list has
 * news.
 */
export class MeshLayer {
  graph: MeshGraph | null = null;
  place: MeshPlacement | null = null;
  busy = false;
  private readonly host: MeshHost;
  private readonly load3d: () => Promise<{ funLib: MeshLib }>;
  private readonly changed: () => void;
  private draw: MeshDraw | null = null;
  private drawing = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private placed: Marker[] = [];
  private sig = "";
  private gone = false;

  constructor(host: MeshHost, load3d: () => Promise<{ funLib: MeshLib }>, changed: () => void) {
    this.host = host;
    this.load3d = load3d;
    this.changed = changed;
    void this.read(false);
  }

  /** Reads the networks (again); `refresh` asks the Matter server to read the Thread network anew. */
  async read(refresh: boolean): Promise<void> {
    const hass = this.host.hass;
    if (!hass || this.busy || this.gone) return;
    clearTimeout(this.timer);
    this.timer = undefined;
    this.busy = true;
    this.changed();
    try {
      const graph = await readMesh(hass, refresh);
      if (this.gone) return;
      this.graph = graph;
      this.sig = "";
      this.pass(this.placed);
    } catch (err) {
      console.error("Home 3D: the mesh map could not read the networks", err);
    } finally {
      this.busy = false;
      this.later();
      this.changed();
    }
  }

  private later(): void {
    if (this.timer === undefined && !this.gone && this.host.isConnected) this.timer = setTimeout(() => void this.read(false), MESH_EVERY);
  }

  /** The networks on the plan's placed devices, and drawn in 3D. */
  pass(placed: Marker[]): void {
    this.placed = placed;
    const graph = this.graph;
    const hass = this.host.hass;
    if (!graph || !hass || this.gone) return;
    if (!this.busy) this.later();
    const place = placeMesh(graph, placed, hass);
    const sig = placementSig(place, graph.nodes);
    if (sig !== this.sig || !this.place) {
      this.sig = sig;
      this.place = place;
      this.changed();
    }
    const viewer = this.host.viewer;
    if (!viewer || this.host.plan2d) return;
    if (this.draw) return this.draw.draw(this.place, graph.nodes, this.sig);
    if (this.drawing) return;
    // three.js comes from the 3D bundle, which the 3D view has loaded already
    this.drawing = true;
    void this.load3d().then((m) => {
      this.drawing = false;
      if (this.draw || this.gone || !this.host.viewer || this.host.plan2d) return;
      this.draw = new MeshDraw(m.funLib, this.host.viewer as never);
      if (this.place && this.graph) this.draw.draw(this.place, this.graph.nodes, this.sig);
    });
  }

  /** The drawing goes (the viewer goes); `stop` also stops the reads until the next pass (the view left the page). */
  drop(stop: boolean): void {
    this.draw?.dispose();
    this.draw = null;
    if (!stop) return;
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  dispose(): void {
    this.gone = true;
    this.drop(true);
  }
}

const NETS: MeshNet[] = ["zigbee", "thread"];
const ROLE_WORD: Record<MeshRole, I18nKey> = { coordinator: "mesh_coordinator", border_router: "mesh_border_router", router: "mesh_router", end_device: "mesh_end_device", unknown: "mesh_unknown_role" };
const STRENGTH_WORD: Record<MeshStrength, I18nKey> = { strong: "mesh_strong", medium: "mesh_medium", weak: "mesh_weak", unknown: "mesh_unknown" };
const css3 = (rgb: [number, number, number]) => `rgb(${rgb.map((c) => Math.round(c * 255)).join(",")})`;

export class Fp3dMeshPanel extends LitElement {
  static properties = {
    hass: { attribute: false },
    layer: { attribute: false },
    tick: { attribute: false },
    open: { type: Boolean, reflect: true },
    /** The device health button stands at the same corner: this one sits above it. */
    above: { type: Boolean, reflect: true },
  };

  declare hass: HomeAssistant | undefined;
  declare layer: MeshLayer | null;
  /** Counts the layer's news: a new value redraws the list. */
  declare tick: number;
  declare open: boolean;
  declare above: boolean;

  constructor() {
    super();
    this.layer = null;
    this.tick = 0;
    this.open = false;
    this.above = false;
  }

  private t(key: I18nKey, vars?: Record<string, string | number>): string {
    return translate(this.hass, key, vars);
  }

  private fire(type: string, detail: unknown): void {
    this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
  }

  /** The signal of a link in words: its strength, with the LQI or RSSI where known. */
  private signal(strength: MeshStrength, lqi: number | null, rssi: number | null): string {
    const v = lqi !== null ? `LQI ${lqi}` : rssi !== null ? `${rssi} dBm` : "";
    return [this.t(STRENGTH_WORD[strength]), v].filter(Boolean).join(" · ");
  }

  private renderNode(n: MeshNode) {
    return html`<li class="line">
      <span class="dot" style=${`--c:${css3(nodeColour(n))}`} aria-hidden="true"></span>
      <span class="what"
        ><b>${n.name}</b><small>${[this.t(n.net === "zigbee" ? "mesh_zigbee" : "mesh_thread"), this.t(ROLE_WORD[n.role]), n.available ? "" : this.t("mesh_unavailable")].filter(Boolean).join(" · ")}</small></span
      >
    </li>`;
  }

  private renderLegend() {
    const strengths: MeshStrength[] = ["strong", "medium", "weak", "unknown"];
    return html`<div class="legend" aria-label=${this.t("mesh_legend")}>
      ${strengths.map((s) => html`<span class=${`key${s === "weak" ? " dash" : ""}`} style=${`--c:${css3(STRENGTH_COLOURS[s])}`}><i aria-hidden="true"></i>${this.t(STRENGTH_WORD[s])}</span>`)}
      <span class="key ring" style=${`--c:${css3(nodeColour({ role: "coordinator", net: "zigbee", available: true }))}`}><i aria-hidden="true"></i>${this.t("mesh_coordinator")}</span>
      <span class="key ring" style=${`--c:${css3(nodeColour({ role: "border_router", net: "thread", available: true }))}`}><i aria-hidden="true"></i>${this.t("mesh_border_router")}</span>
      <span class="key ring" style=${`--c:${css3(nodeColour({ role: "router", net: "zigbee", available: true }))}`}><i aria-hidden="true"></i>${this.t("mesh_router")}</span>
      <span class="key ring" style=${`--c:${css3(nodeColour({ role: "end_device", net: "zigbee", available: true }))}`}><i aria-hidden="true"></i>${this.t("mesh_end_device")}</span>
      <span class="key ring" style=${`--c:${css3(nodeColour({ role: "router", net: "zigbee", available: false }))}`}><i aria-hidden="true"></i>${this.t("mesh_unavailable")}</span>
    </div>`;
  }

  private renderList(g: MeshGraph, p: MeshPlacement) {
    const nets = NETS.filter((n) => p.counts[n].nodes > 0);
    const errors = g.errors.map((e) => this.t(e.code === "not_supported" ? "mesh_thread_old" : "mesh_failed", { net: this.t(e.net === "zigbee" ? "mesh_zigbee" : "mesh_thread"), error: e.code }));
    return html`<div class="list" id="mesh-list" role="region" aria-label=${this.t("mesh")}>
      ${nets.length
        ? html`<p class="sum">
            ${nets.map((n) => html`<span><b>${this.t(n === "zigbee" ? "mesh_zigbee" : "mesh_thread")}</b> ${this.t("mesh_placed", { placed: p.counts[n].placed, total: p.counts[n].nodes })} · ${this.t("mesh_links", { n: p.counts[n].links })}</span>`)}
          </p>`
        : html`<p class="none">${this.t("mesh_none")}</p>`}
      ${errors.map((e) => html`<p class="none warn">${e}</p>`)} ${nets.length ? this.renderLegend() : nothing}
      ${p.weak.length
        ? html`<h3>${this.t("mesh_weak_title")}</h3>
            <ul>
              ${p.weak.map(
                (w) => html`<li class="line">
                  <span class="dot" style=${`--c:${css3(STRENGTH_COLOURS.weak)}`} aria-hidden="true"></span>
                  <span class="what"><b>${w.node.name}</b><small>${this.signal(w.link.strength, w.link.lqi, w.link.rssi)}</small></span>
                  <button type="button" class="show" aria-label=${`${this.t("health_show")}: ${w.node.name}`} @click=${() => this.fire("mesh-show", { entity: w.spot.entity })}>${this.t("health_show")}</button>
                </li>`,
              )}
            </ul>`
        : nothing}
      ${nets.length
        ? html`<h3>${this.t("mesh_not_placed")}</h3>
            ${p.notPlaced.length ? html`<ul>${p.notPlaced.map((n) => this.renderNode(n))}</ul>` : html`<p class="none">${this.t("mesh_all_placed")}</p>`}`
        : nothing}
      <p class="foot">
        <span>${this.t("mesh_read_at", { time: new Date(g.at).toLocaleTimeString(uiLanguage(this.hass), { hour: "2-digit", minute: "2-digit" }) })}</span>
        <button type="button" class="show" ?disabled=${!!this.layer?.busy} @click=${() => void this.layer?.read(true)}>${this.layer?.busy ? this.t("mesh_reading") : this.t("mesh_refresh")}</button>
      </p>
    </div>`;
  }

  protected render() {
    const g = this.layer?.graph ?? null;
    const p = this.layer?.place ?? null;
    const busy = !!this.layer?.busy;
    if (!this.hass || !this.layer) return nothing;
    const nets = p ? NETS.filter((n) => p.counts[n].nodes > 0) : [];
    const label = [this.t("mesh"), ...nets.map((n) => `${this.t(n === "zigbee" ? "mesh_zigbee" : "mesh_thread")} ${p!.counts[n].nodes}`)].join(", ");
    const down = p ? p.counts.zigbee.down + p.counts.thread.down : 0;
    return html`<button type="button" class="chip" aria-expanded=${this.open ? "true" : "false"} aria-controls="mesh-list" aria-label=${label} @click=${() => this.fire("mesh-open", !this.open)}>
        <span class="icon" aria-hidden="true"
          ><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="17" r="2.2" /><circle cx="12" cy="6" r="2.2" /><circle cx="19" cy="16" r="2.2" /><path d="M6.4 15.3 10.7 7.8M13.4 7.8l4.3 6.4M7.2 17.2h9.6" /></svg
        ></span>
        <span class="word">${this.t("mesh_short")}</span>
        ${!g || (busy && !p)
          ? html`<span class="count">…</span>`
          : nets.map((n) => html`<span class=${`count ${n}`} title=${this.t(n === "zigbee" ? "mesh_zigbee" : "mesh_thread")}>${n === "zigbee" ? "Z" : "T"} ${p!.counts[n].nodes}</span>`)}
        ${down ? html`<span class="count down" title=${this.t("mesh_unavailable")}>${down}</span>` : nothing}
      </button>
      ${this.open && g && p ? this.renderList(g, p) : nothing}`;
  }

  static styles = [
    tokens,
    css`
      :host {
        position: absolute;
        z-index: 6;
        /* over the panel's picture view-places.ts gives it a free corner */
        inset: var(--dock, auto 12px calc(12px + var(--fp3d-bottom-inset, 0px)) auto);
        display: flex;
        flex-direction: var(--dock-way, column-reverse);
        align-items: var(--dock-side, flex-end);
        gap: 6px;
        max-width: min(360px, calc(100% - 24px));
        font: 500 13px var(--fp3d-font);
        color: var(--fp3d-text);
        pointer-events: none;
      }
      :host([above]) {
        inset: var(--dock, auto 12px calc(58px + var(--fp3d-bottom-inset, 0px)) auto);
      }
      .chip,
      .list {
        pointer-events: auto;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 36px;
        padding: 4px 10px 4px 8px;
        border: 1px solid var(--fp3d-line);
        border-radius: 999px;
        background: var(--fp3d-chrome);
        backdrop-filter: blur(8px);
        box-shadow: var(--fp3d-shadow);
        color: inherit;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .chip[aria-expanded="true"] {
        border-color: var(--fp3d-accent);
      }
      .icon svg {
        width: 16px;
        height: 16px;
        display: block;
        color: var(--fp3d-accent);
      }
      .count {
        padding: 1px 7px;
        border-radius: 999px;
        font-variant-numeric: tabular-nums;
        background: color-mix(in srgb, var(--fp3d-text) 12%, transparent);
      }
      .count.zigbee {
        background: color-mix(in srgb, #ffcc40 30%, transparent);
      }
      .count.thread {
        background: color-mix(in srgb, #b885ff 32%, transparent);
      }
      .count.down {
        background: #ff5c6c;
        color: #fff;
      }
      .list {
        width: 360px;
        max-width: 100%;
        max-height: min(420px, 60vh);
        overflow-y: auto;
        overscroll-behavior: contain;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-card, 14px);
        background: var(--fp3d-panel, var(--fp3d-chrome-solid));
        box-shadow: var(--fp3d-shadow);
        padding: 4px 0;
      }
      h3 {
        margin: 8px 12px 2px;
        font-size: 12px;
        font-weight: 600;
        color: var(--fp3d-muted);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .sum {
        display: grid;
        gap: 2px;
        margin: 6px 12px;
      }
      .legend {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        margin: 6px 12px 4px;
        font-size: 12px;
        color: var(--fp3d-muted);
      }
      .key {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .key i {
        width: 18px;
        height: 3px;
        border-radius: 2px;
        background: var(--c);
      }
      .key.dash i {
        background: repeating-linear-gradient(90deg, var(--c) 0 4px, transparent 4px 7px);
      }
      .key.ring i {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: none;
        border: 2px solid var(--c);
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .line {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 5px 12px;
      }
      .line + .line {
        border-top: 1px solid var(--fp3d-line);
      }
      .dot {
        flex: none;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        border: 2px solid var(--c);
      }
      .what {
        flex: 1;
        min-width: 0;
        display: grid;
      }
      .what b,
      .what small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .what small {
        color: var(--fp3d-muted);
        font-size: 12px;
      }
      .show {
        flex: none;
        min-height: 32px;
        padding: 0 10px;
        border: 1px solid var(--fp3d-line);
        border-radius: var(--fp3d-radius-control, 8px);
        background: none;
        color: var(--fp3d-accent);
        font: inherit;
        font-size: 12px;
        cursor: pointer;
      }
      .show[disabled] {
        opacity: 0.6;
        cursor: default;
      }
      .none {
        margin: 0;
        padding: 6px 12px;
        color: var(--fp3d-muted);
      }
      .warn {
        color: #ff8a94;
      }
      .foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin: 6px 12px 4px;
        color: var(--fp3d-muted);
        font-size: 12px;
      }
      @media (pointer: coarse) {
        .chip,
        .show {
          min-height: var(--fp3d-touch, 44px);
        }
      }
      @media ${unsafeCSS(PHONE_MEDIA)} {
        .word {
          display: none;
        }
      }
    `,
  ];
}

defineElement("fp3d-mesh-panel", Fp3dMeshPanel);
