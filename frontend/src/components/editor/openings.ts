// Doors and windows: placing them on walls (snap, spacing, hover notes), their kinds, the plan drawing, the
// room's openings list and the opening form.

import { fieldStyle } from "./pane3d.ts";
import { houseInLook } from "../../look-surface.ts";
import { html, nothing, svg } from "lit";
import { entityName, openingEntities, restsOpen, slatTilt, windowPosition } from "../../devices.ts";
import { snapOnWall, snapTolerance, wallGuides, type Span, type WallSnap } from "../../geometry/snap-guides.ts";
import { isPulseDrive } from "../../devices.ts";
import { isHole, leafCount, openingAction, opensSideways, sidelightLayout } from "../../model.ts";
import { openingSymbol, type PlanPoint } from "../../geometry/opening-symbol.ts";
import { edgeReach, freeOpeningTurned, generateWalls, locateOpening, openingHost, pointOnRoomEdge, type Wall } from "../../geometry/walls.ts";
import { edgeStartCorner, openingTap, reachBeside } from "../../geometry/openings.ts";
import type { I18nKey } from "../../i18n.ts";
import { signedArea, OPENING_PRESETS, openingPreset, type OpeningPreset, pointInPolygon, uid, type Floor, type Opening, type OpeningType, type Room, type Vec2, SILL_BOARDS, openingStyle, panesOf, tiltsOnly, topPanesOf, isFrontDoor, type SillBoard } from "../../model.ts";
import { dressingOf, GARAGE_WOOD, transomOf, VENETIAN_COLOURS } from "../../geometry/opening-extras.ts";
import { shapeLow, windowShape, type WindowShape } from "../../geometry/window-shape.ts";
import { windowGetsWell } from "../../geometry/wells.ts";
import { wallPeers, SNAP_PX, round, patchItem, numberish } from "./helpers.ts";
import type { Fp3dEditor } from "../editor.ts";
import { stateChip } from "./panel-head.ts";
import { cardGroup, OPENING_CARD_GROUPS, OPENING_CARDS, openingCardOf, openingCardPatch, roundSize } from "../../opening-cards.ts";
import { hasWallColours } from "../../viewer/palette.ts";
import { openingPic } from "./opening-pics.ts";

/** The opening whose Type cards are open, per editor (#417): a passing state, gone with another selection. */
const typeOpen = new WeakMap<object, string>();

/** The opening whose own share (%) is being typed, per editor: a passing state, so 50 can be typed without the field going. */
const ownRest = new WeakMap<object, string>();

/** How far a door stands open by default in 3D, in degrees (viewer/openings.ts: 1.5 rad, half of it without a sensor). */
const DOOR_OPEN_SENSED = Math.round((1.5 * 180) / Math.PI);
const DOOR_OPEN_FREE = Math.round((0.75 * 180) / Math.PI);

/** One choice of the window's shape: its outline, with its name for a screen reader and as a tooltip. */
const shapePic = (d: string, name: string) => html`<svg class="fp3d-shape-pic" viewBox="0 0 24 20" width="24" height="20" role="img" aria-label=${name} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><title>${name}</title><path d=${d} /></svg>`;

/** The most (m) a typed height or sill may be: a wall two floors high (#920). */
const TALLEST = 12;

/** OpeningsPart: methods of `Fp3dEditor`, copied onto its prototype by editor.ts (see parts.ts). */
export class OpeningsPart {
  /**
   * An opening's centre kept on its room edge with the whole opening inside the edge – or reaching on across
   * a transition without a wall, where the outer wall carries on in line (#624).
   */
  clampOffset(this: Fp3dEditor, room: Room, edge: number, width: number, offset: number, [before, after] = this.reachOnEdge(room, edge)): number {
    const a = room.points[edge];
    const b = room.points[(edge + 1) % room.points.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = Math.min(width, len + before + after) / 2;
    return round(Math.min(len, len + after - half, Math.max(0, half - before, offset)));
  }

  /** How far an opening may reach past the start and the end of a room edge (#624): worked out once for a drag in 3D. */
  reachOnEdge(this: Fp3dEditor, room: Room, edge: number): [number, number] {
    const floor = this.floor;
    const s = this._doc.settings;
    return floor ? edgeReach(generateWalls(floor.rooms, { exterior: s.wall_exterior, interior: s.wall_interior }, floor.walls ?? []).walls, room, edge) : [0, 0];
  }

  /** The same for a door or window in it: no further than to the ones beside it. */
  reachOf(this: Fp3dEditor, floor: Floor, o: Opening, room: Room, edge: number): [number, number] {
    const [a, b] = [room.points[edge], room.points[(edge + 1) % room.points.length]];
    return reachBeside(o, Math.hypot(b[0] - a[0], b[1] - a[1]), this.reachOnEdge(room, edge), floor.openings, floor.rooms, floor.walls ?? []);
  }

  /**
   * Where an opening lands whose centre is pulled to `t` metres along its edge, and the guide that took it there. The one
   * rule of the plan (snapOnEdge) and the 3D house (editor3d/openings.ts, #909); `tolerance` in metres.
   */
  slideOnEdge(this: Fp3dEditor, room: Room, edge: number, t: number, width: number, peers: readonly Span[], free: boolean, tolerance: number, reach = this.reachOnEdge(room, edge)): { offset: number; snap: WallSnap | null } {
    const a = room.points[edge];
    const b = room.points[(edge + 1) % room.points.length];
    const snap = free ? null : snapOnWall(t, width, Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, peers, tolerance);
    if (snap) {
      const offset = this.clampOffset(room, edge, width, round(snap.offset), reach);
      if (Math.abs(offset - snap.offset) < 0.002) return { offset, snap };
    }
    const g = free ? 0.01 : this._doc.settings.grid;
    return { offset: this.clampOffset(room, edge, width, Math.round(t / g) * g, reach), snap: null };
  }

  /** A press on an opening: select it, and (for editors) start dragging it along its wall. */
  pressOpening(this: Fp3dEditor, id: string, local: [number, number]): void {
    this.selectItem("opening", id);
    this.drag = this.isEditor ? { kind: "opening", id, startScreen: local, base: this._doc, moved: false } : { kind: "pan", last: local };
  }

  /**
   * What a tap at a screen point does in Doors & windows mode (#62): add a new opening of `preset` on the nearest
   * wall, select the existing one it lands on, or nothing because the new one would overlap another (`blocked`).
   * Null: no wall near enough. Nothing is changed here.
   */
  planOpening(this: Fp3dEditor,
    preset: OpeningPreset,
    screen: [number, number],
    free = false,
  ): { add: Opening } | { select: Opening } | { blocked: Opening } | null {
    const floor = this.floor;
    if (!floor || !this.isEditor) return null;
    let best: { room: Room; edge: number; d: number; wall?: string; roomId?: string } | null = null;
    for (const w of floor.walls ?? []) {
      const host = openingHost({ room_id: "", edge: 0, wall: w.id }, floor.rooms, floor.walls ?? []);
      if (!host) continue;
      const [ax, ay] = this.toScreen(w.a);
      const [bx, by] = this.toScreen(w.b);
      const l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
      const t = Math.min(1, Math.max(0, ((screen[0] - ax) * (bx - ax) + (screen[1] - ay) * (by - ay)) / l2));
      const d = Math.hypot(screen[0] - ax - (bx - ax) * t, screen[1] - ay - (by - ay) * t);
      // a free wall wins over a room edge at the same distance
      const mid: Vec2 = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2];
      const inside = floor.rooms.find((r) => r.points.length >= 3 && pointInPolygon(mid, r.points));
      if (d < SNAP_PX * 2.2 && (!best || d - 1 < best.d)) best = { room: host.room, edge: 0, d: d - 1, wall: w.id, roomId: inside?.id ?? w.id };
    }
    for (const room of floor.rooms) {
      for (let i = 0; i < room.points.length; i++) {
        const [ax, ay] = this.toScreen(room.points[i]);
        const [bx, by] = this.toScreen(room.points[(i + 1) % room.points.length]);
        const l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
        const t = Math.min(1, Math.max(0, ((screen[0] - ax) * (bx - ax) + (screen[1] - ay) * (by - ay)) / l2));
        const d = Math.hypot(screen[0] - ax - (bx - ax) * t, screen[1] - ay - (by - ay) * t);
        // the selected room wins on shared edges
        const score = d - (room.id === this._roomId ? 0.5 : 0);
        if (d < SNAP_PX * 2.2 && (!best || score < best.d)) best = { room, edge: i, d: score };
      }
    }
    if (!best) return null;
    const { room, edge, wall } = best;
    const a = room.points[edge];
    const b = room.points[(edge + 1) % room.points.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const defaults = OPENING_PRESETS[preset];
    const type: OpeningType = defaults.type;
    const width = round(Math.min(defaults.width, Math.max(0.3, len - 0.1)));
    const tap = this.toWorld(...screen);
    // the same snap guides as when dragging one along its wall (#143)
    const offset = this.snapOnEdge(room, edge, tap, width, wallPeers(floor, { id: "", room_id: best.roomId ?? room.id, edge, wall }), free);
    // never on top of another door or window (#62): a tap inside one selects it, a tap beside it says why not
    const span: [Vec2, Vec2] = [pointOnRoomEdge(room, edge, offset - width / 2), pointOnRoomEdge(room, edge, offset + width / 2)];
    const clash = openingTap(tap, span, floor.openings, floor.rooms, floor.walls ?? []);
    if (clash) return clash;
    const opening: Opening = {
      id: uid("opening"),
      room_id: best.roomId ?? room.id,
      edge,
      ...(wall ? { wall } : {}),
      offset,
      width,
      type,
      sill: defaults.sill,
      height: defaults.height,
      // a front door or glass wall keeps its look; a plain door stays automatic (front style in an outer wall)
      ...("style" in defaults && preset !== "door" ? { style: defaults.style } : {}),
      ...("action" in defaults ? { action: defaults.action } : {}),
      hinge: "left",
      leaves: defaults.leaves,
      swing: preset === "bifold_glass" ? "out" : "in",
      cover: null,
      contact: null,
      contact2: null,
      tilt: null,
    };
    return { add: opening };
  }

  /** Doors & windows mode with a mouse: keep the hint bar saying what a tap at the pointer would do (#62). */
  hoverOpening(this: Fp3dEditor, target: Element, local: [number, number], free = false): void {
    const id = target?.closest?.("[data-opening]")?.getAttribute("data-opening");
    const on = id ? this.floor?.openings.find((o) => o.id === id) : undefined;
    const plan = on ? { select: on } : this.planOpening(this._openingPreset, local, free);
    if (!plan || !("add" in plan)) this.showGuides([]);
    const text = plan ? this.openingHint(plan) : null;
    if (text !== this._openingHover) this._openingHover = text;
  }

  /** A tap in Doors & windows mode: add a door or window on the nearest wall, or select the one tapped (#62). */
  placeOpening(this: Fp3dEditor, preset: OpeningPreset, screen: [number, number], free = false, keep = false): boolean {
    const plan = this.planOpening(preset, screen, free);
    this.showGuides([]);
    if (!plan) return false;
    if ("select" in plan) this.pressOpening(plan.select.id, screen);
    else if ("blocked" in plan) this._openingNote = this.openingHint(plan);
    else {
      const opening = plan.add;
      this.change((_, f) => f.openings.push(opening));
      // one at a time (#834): the next tap must not add another one by accident. Ctrl keeps the tool, and so does the line's button
      if (!keep) this.setTool("select");
      this.selectItem("opening", opening.id);
      if (!keep) this.sayChange("note_added", [[this.t("note_add_more"), () => this.setTool("opening")]]);
    }
    return true;
  }

  /** The hint bar's sentence for what a tap does in Doors & windows mode (#62). */
  openingHint(this: Fp3dEditor, plan: { add: Opening } | { select: Opening } | { blocked: Opening }): string {
    const kind = (o: Opening) => this.t(`preset_${openingPreset(o)}` as I18nKey);
    if ("add" in plan) return this.t("hint_opening_add", { kind: kind(plan.add) });
    if ("select" in plan) return this.t("hint_opening_select", { kind: kind(plan.select) });
    return this.t("opening_overlap", { kind: kind(plan.blocked) });
  }

  /** Turns an opening into another kind (door, double door, window, terrace door, garage door). */
  setOpeningPreset(this: Fp3dEditor, o: Opening, preset: OpeningPreset): void {
    // converting THIS opening never touches the kind the next tap adds (#159): that is pickOpeningKind's job
    const d = OPENING_PRESETS[preset];
    const sameWidth = openingPreset(o) === preset;
    const style = "style" in d ? d.style : null;
    // a door's small panes at its top are not a window's fixed ones, nor the other way round
    this.updateOpening({ type: d.type, leaves: d.leaves, sill: d.sill, height: d.height, style, ...("action" in d || o.action ? { action: "action" in d ? d.action : null, leaf_count: null } : {}), ...(o.type !== d.type && o.top_panes ? { top_panes: null, top_height: null } : {}), ...(o.shape ? { shape: null, shape_low: null } : {}), ...(sameWidth ? {} : this.fitOpeningWidth(o, d.width)) });
  }

  /** A new width for an opening, with the same limit as placing one: no wider than its wall, and still inside it. */
  fitOpeningWidth(this: Fp3dEditor, o: Opening, wanted: number): Partial<Opening> {
    const floor = this.floor;
    const host = floor ? openingHost(o, floor.rooms, floor.walls ?? []) : null;
    let width = wanted;
    if (host) {
      const a = host.room.points[host.edge];
      const b = host.room.points[(host.edge + 1) % host.room.points.length];
      width = round(Math.min(wanted, Math.max(0.3, Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.1)));
    }
    return { width, ...(host ? { offset: this.clampOffset(host.room, host.edge, width, o.offset) } : {}) };
  }

  /** A typed place along the wall: never off its end, where the opening would be gone (#920). */
  typedOffset(this: Fp3dEditor, o: Opening, v: number): number {
    const host = this.floor ? openingHost(o, this.floor.rooms, this.floor.walls ?? []) : null;
    return host ? this.clampOffset(host.room, host.edge, o.width, v) : v;
  }

  /** A Type card picked (#417): the opening takes its kind and look in one undo step; the cards close. */
  pickOpeningCard(this: Fp3dEditor, o: Opening, id: string): void {
    const c = OPENING_CARDS.find((x) => x.id === id);
    if (!c) return;
    typeOpen.delete(this);
    const patch = openingCardPatch(o, c, this.floor?.height ?? 2.5);
    const next = patch.width !== undefined ? { ...patch, ...this.fitOpeningWidth(o, patch.width) } : patch;
    const other = (["width", "height", "sill"] as const).some((k) => next[k] !== undefined && next[k] !== o[k]);
    this.updateOpening(next);
    // never a new size without a word, and with the way back (#920)
    if (!other) return;
    // (a phone's full sheet would lie on it)
    if (this._sheeted && this._sheet === "full") this._sheet = "half";
    this.sayChange("note_new_size", undefined, { size: `${this.m(next.width ?? o.width)} × ${this.m(next.height ?? o.height)}` });
  }

  /** Opens or closes the Type cards of the selected opening. */
  toggleOpeningTypes(this: Fp3dEditor, o: Opening): void {
    if (typeOpen.get(this) === o.id) typeOpen.delete(this);
    else typeOpen.set(this, o.id);
    this.requestUpdate();
  }

  /** Escape closes the open Type cards, the opening stays chosen and the keyboard is on their row again; false: none are open. */
  closeOpeningTypes(this: Fp3dEditor): boolean {
    if (!this._openingId || typeOpen.get(this) !== this._openingId) return false;
    typeOpen.delete(this);
    this.requestUpdate();
    (this.renderRoot as ShadowRoot | undefined)?.querySelector?.<HTMLElement>(".fp3d-type-row")?.focus();
    return true;
  }

  /**
   * The Type row (#417, MANY-5): the opening's kind and look as one picture row; it opens the picture cards (the Build
   * panel's style, #402) grouped by doors, windows and garage doors, its own kind first (#920). Every style has a card, presets such as the
   * cellar window too (ORDER-6). Read-only users see the row without the cards.
   */
  renderOpeningType(this: Fp3dEditor, o: Opening) {
    const current = openingCardOf(o);
    const open = this.isEditor && typeOpen.get(this) === o.id;
    const id = `fp3d-ocards-${o.id}`;
    return html`<button
        type="button"
        class="fp3d-type-row"
        aria-expanded=${open ? "true" : "false"}
        aria-controls=${id}
        ?disabled=${!this.isEditor}
        @click=${() => this.toggleOpeningTypes(o)}
      >
        <span class="fp3d-oc-pic">${openingPic(current.id)}</span>
        <span class="fp3d-type-text"><span class="fp3d-type-label">${this.t("opening_type")}</span><span class="fp3d-type-value">${this.t(current.name)}</span></span>
        ${this.isEditor ? html`<span class="fp3d-type-chev" aria-hidden="true">${open ? "▴" : "▾"}</span>` : nothing}
      </button>
      ${open
        ? html`<div class="fp3d-ocards" id=${id} role="group" aria-label=${this.t("opening_type")}>
            ${[...OPENING_CARD_GROUPS].sort((a, b) => Number(b.group === cardGroup(current)) - Number(a.group === cardGroup(current))).map(
              (g) => html`<div class="fp3d-ocards-head">${this.t(g.name)}</div>
                <div class="fp3d-ocards-grid">
                  ${OPENING_CARDS.filter((c) => cardGroup(c) === g.group).map(
                    (c) => html`<button type="button" class="fp3d-oc" data-card=${c.id} aria-pressed=${c.id === current.id ? "true" : "false"} @click=${() => this.pickOpeningCard(o, c.id)}>
                      <span class="fp3d-oc-pic">${openingPic(c.id)}</span><span class="fp3d-oc-name">${this.t(c.name)}</span>
                    </button>`,
                  )}
                </div>`,
            )}
          </div>`
        : nothing}`;
  }

  /** Left / Right, or Inwards / Outwards: one segmented control with its label (#417). */
  segField<V extends string>(this: Fp3dEditor, label: string, value: V, options: readonly [V, unknown][], pick: (v: V) => void) {
    return html`<div class="fp3d-field fp3d-wide fp3d-seg-field">
      <span class="fp3d-field-label">${label}</span>
      <div class="fp3d-seg" role="group" aria-label=${label}>
        ${options.map(([v, text]) => html`<button type="button" aria-pressed=${v === value ? "true" : "false"} ?disabled=${!this.isEditor} @click=${() => v !== value && pick(v)}>${text}</button>`)}
      </div>
    </div>`;
  }

  updateOpening(this: Fp3dEditor, patch: Partial<Opening>): void {
    const id = this._openingId;
    this.change((_, floor) => patchItem(floor.openings.find((o) => o.id === id), patch));
  }

  async deleteOpening(this: Fp3dEditor): Promise<void> {
    const id = this._openingId;
    if (!id || !this.isEditor || !(await this.confirmFixedDelete("opening", id))) return;
    const o = this.opening;
    this.change((_, floor) => (floor.openings = floor.openings.filter((o) => o.id !== id)));
    this._openingId = null;
    if (o) this.sayChange("note_deleted", undefined, { name: this.t(`preset_${openingPreset(o)}` as I18nKey) });
  }

  /**
   * The centre offset on a room edge closest to `world`, with the snap guides (#143): the wall's middle and ends, equal gaps to the other doors and windows on
   * it, set distances from a corner; else the grid. Alt (`free`): by the centimetre, no guides.
   */
  snapOnEdge(this: Fp3dEditor, room: Room, edge: number, world: Vec2, width: number, peers: readonly Span[], free: boolean, reach?: [number, number]): number {
    const a = room.points[edge];
    const b = room.points[(edge + 1) % room.points.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = ((world[0] - a[0]) * (b[0] - a[0]) + (world[1] - a[1]) * (b[1] - a[1])) / len;
    const { offset, snap } = this.slideOnEdge(room, edge, t, width, peers, free, snapTolerance(this._view.scale), reach);
    this.showGuides(snap ? wallGuides(a, b, snap, 14 / this._view.scale) : []);
    return offset;
  }

  renderOpenings(this: Fp3dEditor, floor: Floor, walls: Wall[]) {
    return svg`<g>${floor.openings.map((o) => {
      const host = openingHost(o, floor.rooms, floor.walls ?? []);
      if (!host) return nothing;
      const { room, edge } = host;
      const hit = locateOpening(walls, o, host);
      const p0 = pointOnRoomEdge(room, edge, o.offset - o.width / 2);
      const p1 = pointOnRoomEdge(room, edge, o.offset + o.width / 2);
      const ux = (p1[0] - p0[0]) / (o.width || 1);
      const uz = (p1[1] - p0[1]) / (o.width || 1);
      // normal into the room (room outlines may run either way round); in a free wall along the house's outside the
      // room side is the side with the rooms, as in 3D (#519)
      const sgn = (signedArea(room.points) >= 0 ? 1 : -1) * (freeOpeningTurned(o, floor.rooms, floor.walls ?? [], this._doc.settings.wall_interior) ? -1 : 1);
      const n: Vec2 = [-uz * sgn, ux * sgn];
      // gap across the whole wall thickness
      let across: [number, number] = [0.06, 0.06];
      if (hit) across = hit.wall.free || hit.wall.roomLeft === room.id ? [hit.wall.left, hit.wall.right] : [hit.wall.right, hit.wall.left];
      const q = (p: Vec2, k: number) => this.toScreen([p[0] + n[0] * k, p[1] + n[1] * k]);
      const gap = [q(p0, across[0] + 0.01), q(p1, across[0] + 0.01), q(p1, -across[1] - 0.01), q(p0, -across[1] - 0.01)];
      const sel = o.id === this._openingId;
      // a leaf, its swing or a garage door's track reach into the room: about the opening's own width or height
      if (!sel && !this.drawsShape(gap, Math.max(o.width, o.height) * this._view.scale + 24)) return nothing;
      const style = openingStyle(o, hit?.wall.exterior ?? false);
      const front = o.type === "door" && isFrontDoor(style);
      const cls = `fp3d-open fp3d-open-${o.type}${front ? " fp3d-open-front" : ""}${sel ? " fp3d-open-sel" : ""}`;
      let symbol;
      const own = openingSymbol(o, o.width, across[0], across[1], (o.hinge === "left") === sgn > 0);
      if (own) {
        const at = ([k, d]: PlanPoint) => q([p0[0] + ux * k, p0[1] + uz * k], d);
        const draw = ([a, b]: [PlanPoint, PlanPoint], dashed: boolean) => svg`<line class=${dashed ? "fp3d-open-track" : ""} x1=${at(a)[0]} y1=${at(a)[1]} x2=${at(b)[0]} y2=${at(b)[1]} />`;
        // where it goes only while selected, as a garage door's tracks (#95)
        symbol = svg`${own.lines.map((l) => draw(l, false))}${sel ? own.dashed.map((l) => draw(l, true)) : nothing}`;
      } else if (o.type === "garage" && style === "roller") {
        // a roller door: the curtain in the wall and its box as a rectangle, inside the room or outside (#632)
        const inside = o.blind_side === "inside";
        const k = inside ? across[0] : -across[1];
        const d = inside ? 0.24 : -0.24;
        const ext = (a: Vec2, b: Vec2, m: number): Vec2 => [a[0] + ((a[0] - b[0]) / (o.width || 1)) * m, a[1] + ((a[1] - b[1]) / (o.width || 1)) * m];
        const m0 = ext(p0, p1, 0.07);
        const m1 = ext(p1, p0, 0.07);
        const c0 = q(p0, inside ? k - 0.04 : k + 0.04);
        const c1 = q(p1, inside ? k - 0.04 : k + 0.04);
        const r = [q(m0, k), q(m1, k), q(m1, k + d), q(m0, k + d)];
        symbol = svg`<line x1=${c0[0]} y1=${c0[1]} x2=${c1[0]} y2=${c1[1]} /><path d="M${r[0][0]} ${r[0][1]}L${r[1][0]} ${r[1][1]}L${r[2][0]} ${r[2][1]}L${r[3][0]} ${r[3][1]}Z" fill="none" />`;
      } else if (o.type === "garage") {
        // door panel just inside the room, with its track under the ceiling drawn dashed
        const a0 = q(p0, across[0] - 0.04);
        const a1 = q(p1, across[0] - 0.04);
        const b0 = q(p0, across[0] + Math.min(2, o.height));
        const b1 = q(p1, across[0] + Math.min(2, o.height));
        // the tracks only while selected (#95): unexplained dashes looked like stray guides
        symbol = svg`<line x1=${a0[0]} y1=${a0[1]} x2=${a1[0]} y2=${a1[1]} />
          ${sel ? svg`<path class="fp3d-open-track" d="M${a0[0]} ${a0[1]}L${b0[0]} ${b0[1]}M${a1[0]} ${a1[1]}L${b1[0]} ${b1[1]}"><title>${this.t("help_legend_track")}</title></path>` : nothing}`;
      } else if (o.type === "door") {
        // leaves swinging into the room (or out of it) from the hinge side; "left" is seen from the
        // room, so it depends on which way round the outline runs
        const out = o.swing === "out";
        const face = out ? -across[1] : across[0];
        const hingeAtP0 = (o.hinge === "left") === sgn > 0;
        const two = o.leaves === 2;
        // sidelights: fixed glass beside the leaf, drawn like window panes
        let l0 = p0;
        let l1 = p1;
        let panes: [Vec2, Vec2][] = [];
        const lights = sidelightLayout(o.width, style, hingeAtP0, o);
        if (lights) {
          const at = (k: number): Vec2 => (k <= 0.02 ? p0 : k >= o.width - 0.02 ? p1 : pointOnRoomEdge(room, edge, o.offset - o.width / 2 + k));
          l0 = at(lights.x0);
          l1 = at(lights.x1);
          panes = lights.panels.map(([a, b]) => [at(a), at(b)]);
        }
        const midP: Vec2 = [(l0[0] + l1[0]) / 2, (l0[1] + l1[1]) / 2];
        const leafW = (two ? 0.5 : 1) * Math.hypot(l1[0] - l0[0], l1[1] - l0[1]);
        const mid = (across[0] - across[1]) / 2;
        const paneLines = panes.map(([a, b]) => {
          const a0 = q(a, mid + 0.035);
          const b0 = q(b, mid + 0.035);
          const a1 = q(a, mid - 0.035);
          const b1 = q(b, mid - 0.035);
          return svg`<line class="fp3d-open-pane" x1=${a0[0]} y1=${a0[1]} x2=${b0[0]} y2=${b0[1]} /><line class="fp3d-open-pane" x1=${a1[0]} y1=${a1[1]} x2=${b1[0]} y2=${b1[1]} />`;
        });
        const arc = (hinge: Vec2, free: Vec2) => {
          const [hx, hy] = q(hinge, face);
          const [fx, fy] = q(free, face);
          const leaf = q(hinge, face + (out ? -leafW : leafW));
          const r = leafW * this._view.scale;
          const cross = (leaf[0] - hx) * (fy - hy) - (leaf[1] - hy) * (fx - hx);
          // the leaf always; its dashed swing only while the door is selected (#95), explained by a tooltip
          return svg`<line class="fp3d-open-leaf" x1=${hx} y1=${hy} x2=${leaf[0]} y2=${leaf[1]} />${
            sel ? svg`<path class="fp3d-open-swing" d="M${leaf[0]} ${leaf[1]}A${r} ${r} 0 0 ${cross > 0 ? 1 : 0} ${fx} ${fy}"><title>${this.t("help_legend_swing")}</title></path>` : nothing
          }`;
        };
        symbol = svg`${paneLines}${
          style === "passage"
            ? svg`<line class="fp3d-open-passage" x1=${q(p0, mid)[0]} y1=${q(p0, mid)[1]} x2=${q(p1, mid)[0]} y2=${q(p1, mid)[1]} />`
            : style === "sliding"
            ? svg`<line x1=${q(l0, face)[0]} y1=${q(l0, face)[1]} x2=${q(l1, face)[0]} y2=${q(l1, face)[1]} />`
            : two
              ? svg`${arc(l0, midP)}${arc(l1, midP)}`
              : arc(hingeAtP0 ? l0 : l1, hingeAtP0 ? l1 : l0)
        }`;
      } else {
        // two panes in the middle of the wall; a double window has a post in the middle
        const mid = (across[0] - across[1]) / 2;
        const a0 = q(p0, mid + 0.035);
        const a1 = q(p1, mid + 0.035);
        const b0 = q(p0, mid - 0.035);
        const b1 = q(p1, mid - 0.035);
        const midP: Vec2 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
        const m0 = q(midP, across[0]);
        const m1 = q(midP, -across[1]);
        symbol = svg`<line x1=${a0[0]} y1=${a0[1]} x2=${a1[0]} y2=${a1[1]} /><line x1=${b0[0]} y1=${b0[1]} x2=${b1[0]} y2=${b1[1]} />${
          o.leaves === 2 ? svg`<line x1=${m0[0]} y1=${m0[1]} x2=${m1[0]} y2=${m1[1]} />` : nothing
        }`;
      }
      // a wide invisible band along the opening, so a door is easy to tap again (#312)
      const h0 = q(p0, (across[0] - across[1]) / 2);
      const h1 = q(p1, (across[0] - across[1]) / 2);
      // the selected one: a ring around its gap, a little past both ends, so it stands out on any wall (#63)
      let ring: unknown = nothing;
      if (sel) {
        const r0: Vec2 = [p0[0] - ux * 0.08, p0[1] - uz * 0.08];
        const r1: Vec2 = [p1[0] + ux * 0.08, p1[1] + uz * 0.08];
        const pts = [q(r0, across[0] + 0.1), q(r1, across[0] + 0.1), q(r1, -across[1] - 0.1), q(r0, -across[1] - 0.1)];
        ring = svg`<polygon class="fp3d-open-ring" points=${pts.map((p) => p.join(",")).join(" ")} />`;
      }
      return svg`<g data-opening=${o.id} class=${cls}>
        <line class="fp3d-open-hit" x1=${h0[0]} y1=${h0[1]} x2=${h1[0]} y2=${h1[1]} />
        <polygon class="fp3d-open-gap" points=${gap.map((p) => p.join(",")).join(" ")} />
        ${symbol} ${ring}
      </g>`;
    })}</g>`;
  }

  /** The room's doors and windows as a list: a tap selects one that is hard to hit in the plan (#312). */
  renderRoomOpenings(this: Fp3dEditor, room: Room) {
    const own = (this.floor?.openings ?? []).filter((o) => o.room_id === room.id);
    if (!own.length) return nothing;
    return this.sideFold("room-openings", room.id, false, `${this.t("room_openings")} (${own.length})`, "", 0, () => html`<div class="fp3d-room-list">
        ${own.map(
          (o) => html`<button class="fp3d-row" @click=${() => (this.selectItem("opening", o.id), this.renderRoot.querySelector(".fp3d-side")?.scrollTo(0, 0))}>
            <span>${this.t(`preset_${openingPreset(o)}` as I18nKey)}</span><span class="fp3d-muted">${this.m(o.width, 2)}</span>
          </button>`,
        )}
      </div>`);
  }

  /** Whether an opening sits in an exterior wall (decides the automatic door style). */
  openingIsExterior(this: Fp3dEditor, o: Opening): boolean {
    const floor = this.floor;
    const host = floor ? openingHost(o, floor.rooms, floor.walls ?? []) : null;
    if (!floor || !host) return false;
    const walls = generateWalls(floor.rooms, { exterior: this._doc.settings.wall_exterior, interior: this._doc.settings.wall_interior }, floor.walls ?? []);
    return locateOpening(walls.walls, o, host)?.wall.exterior ?? false;
  }

  /** The look of a door or window: automatic (by wall), or one of the built-in styles. */
  /** Front doors with sidelights: which side the single one sits on, and the widths (empty = automatic). */
  renderSidelightFields(this: Fp3dEditor, o: Opening) {
    if (o.type !== "door") return nothing;
    const style = openingStyle(o, this.openingIsExterior(o));
    if (style !== "sidelight" && style !== "sidelights") return nothing;
    const admin = this.isEditor;
    const width = (key: "sidelight_width" | "sidelight_width2", label: I18nKey) => html`<label class="fp3d-field"
      >${this.t(label)}
      <input
        type="number"
        step="0.05"
        min="0.1"
        max="3"
        placeholder=${this.t("sidelight_auto")}
        .value=${o[key] == null ? "" : String(o[key])}
        ?disabled=${!admin}
        @change=${(e: Event) => {
          const v = Number((e.target as HTMLInputElement).value);
          this.updateOpening({ [key]: Number.isFinite(v) && v > 0 ? Math.min(3, Math.max(0.1, Math.round(v * 100) / 100)) : null });
        }}
      />
    </label>`;
    return style === "sidelight"
      ? html`<label class="fp3d-check" title=${this.t("sidelight_hinge_hint")}
            ><input type="checkbox" .checked=${!!o.sidelight_hinge} ?disabled=${!admin} @change=${(ev: Event) => this.updateOpening({ sidelight_hinge: (ev.target as HTMLInputElement).checked })} />
            ${this.t("sidelight_hinge")}</label
          >
          ${width("sidelight_width", "sidelight_width")}`
      : html`${width("sidelight_width", "sidelight_width_left")} ${width("sidelight_width2", "sidelight_width_right")}`;
  }

  /** The panes of a glass door or of a window with glazing bars, and its solid lower part (#923). */
  renderPaneFields(this: Fp3dEditor, o: Opening) {
    const style = openingStyle(o, this.openingIsExterior(o));
    const action = openingAction(o);
    const door = o.type === "door" && style === "glass";
    // boards, halves and slats have no panes; panels of glass and sashes have as many as they say
    if (action === "barn" || action === "stable" || action === "louvre" || ((action === "pocket" || action === "fold") && o.type === "door" && !door) || (o.type === "door" && windowShape(o))) return nothing;
    const paned = o.type === "window" && !!action;
    // a solid leaf: a row of small panes at its top
    if (o.type === "door" && !door && style !== "passage")
      return this.num(this.t("door_top_panes"), topPanesOf(o), (v) => this.updateOpening({ top_panes: topPanesOf({ top_panes: v }) || null }), 1, 0);
    // a window: fixed panes over its sashes (#920)
    const transom = transomOf(o);
    const over =
      o.type === "window" && !windowShape(o) && style !== "glass_wall" && !action
        ? html`${this.num(this.t("door_top_panes"), topPanesOf(o), (v) => this.updateOpening({ top_panes: topPanesOf({ top_panes: v }) || null, ...(topPanesOf({ top_panes: v }) ? {} : { top_height: null }) }), 1, 0)}
          ${transom ? this.len(this.t("top_panes_height"), transom.height, (v) => this.updateOpening({ top_height: Math.min(3, Math.max(0.1, v)) }), 0.05, 0.1) : nothing}`
        : nothing;
    if (!door && !paned && !(o.type === "window" && style === "bars")) return over;
    const plain = door || paned ? 1 : 2;
    const now = panesOf(o, plain);
    const set = (i: 0 | 1, v: number) => {
      const next: [number, number] = [now[0], now[1]];
      next[i] = Math.min(12, Math.max(1, Math.round(v)));
      this.updateOpening({ panes: next[0] === plain && next[1] === plain ? null : next });
    };
    // a window's sash has a solid part where it reaches the floor
    return html`${this.num(this.t("panes_across"), now[0], (v) => set(0, v), 1, 1)} ${this.num(this.t("panes_down"), now[1], (v) => set(1, v), 1, 1)}
    ${door || (o.sill < 0.1 && !windowShape(o) && action !== "fixed")
      ? this.len(this.t("solid_part"), o.panel_height ?? 0, (v) => this.updateOpening({ panel_height: v > 0.01 ? Math.min(3, v) : null }), 0.05, 0)
      : nothing}
    ${over}`;
  }

  /** A garage door's boards (#920): of wood, or plain. */
  renderLeafFinish(this: Fp3dEditor, o: Opening) {
    if (o.type !== "garage" && openingAction(o) !== "barn") return nothing;
    const set = (v: "" | "wood") => {
      if (v && !hasWallColours(this._doc)) this._notice = this.t("own_colour_shown");
      this.updateOpening({ leaf_finish: v || null });
    };
    return this.segField<"" | "wood">(this.t("finish"), o.leaf_finish === "wood" ? "wood" : "", [["", this.t("facade_plain")], ["wood", this.t("mat_wood")]], set);
  }

  /** What hangs at a window as decoration (#920): only where no blind entity draws a real one. */
  renderDressingFields(this: Fp3dEditor, o: Opening) {
    if (o.type !== "window" || windowShape(o)) return nothing;
    const now = dressingOf(o);
    const set = (patch: Partial<Opening>) => this.updateOpening(patch);
    const kind = this.segField<"" | "venetian" | "curtains">(
      this.t("window_dressing"),
      now?.kind ?? "",
      [["", this.t("entity_none")], ["venetian", this.t("dressing_venetian")], ["curtains", this.t("dressing_curtains")]],
      (v) => set(v ? { dressing: v, dressing_color: null, ...(now ? {} : { dressing_closed: v === "venetian" ? 100 : null }) } : { dressing: null, dressing_closed: null, dressing_color: null }),
    );
    if (!now) return kind;
    const at = now.closed < 0.25 ? "0" : now.closed > 0.75 ? "100" : "50";
    return html`${kind}
      ${this.segField<"0" | "50" | "100">(this.t("position"), at, [["0", this.t("cover_open")], ["50", this.t("dressing_half")], ["100", this.t("state_closed")]], (v) => set({ dressing_closed: Number(v) || null }))}
      ${now.kind === "venetian"
        ? this.segField<string>(
            this.t("finish"),
            now.color,
            [[VENETIAN_COLOURS.wood, this.t("mat_wood")], [VENETIAN_COLOURS.grey, this.t("paint_grey")], [VENETIAN_COLOURS.white, this.t("paint_white")]],
            (v) => set({ dressing_color: v === VENETIAN_COLOURS.white ? null : v }),
          )
        : nothing}
      ${this.wallColourRow(this.t("color"), o.dressing_color ?? null, (hex) => set({ dressing_color: hex }), now.color, "dressing_colour_hint")}`;
  }

  /** A colour of the frame or the leaf (#923), null: the house's. Like a wall colour, the first one brings a look that shows it. */
  setOpeningColour(this: Fp3dEditor, key: "frame_color" | "leaf_color" | "leaf_color_out", hex: string | null): void {
    if (hex && !hasWallColours(this._doc)) this._notice = this.t("own_colour_shown");
    this.updateOpening({ [key]: hex });
  }

  /** The colours of an opening: its frame, and for a door or garage door its leaf and the leaf's other side. */
  renderOpeningColours(this: Fp3dEditor, o: Opening) {
    const look = fieldStyle(this);
    const { frame_color: frame, door_color: doors } = this._doc.settings;
    const outer = this.openingIsExterior(o);
    const style = openingStyle(o, outer);
    const row = (label: I18nKey, key: "frame_color" | "leaf_color" | "leaf_color_out", base: string, hint: "frame_colour_hint" | "leaf_colour_hint" | "leaf_colour_back_hint") => this.wallColourRow(this.t(label), o[key] ?? null, (hex) => this.setOpeningColour(key, hex), base, hint);
    const wood = (o.type === "garage" || openingAction(o) === "barn") && o.leaf_finish === "wood";
    const plain = wood ? GARAGE_WOOD : houseInLook(o.type === "garage" ? "garage" : isFrontDoor(style) ? "front" : "leaf", look);
    const leaf = o.leaf_color ?? (o.type === "door" && !outer && !wood ? doors : null) ?? plain;
    return html`${row("frame_colour", "frame_color", frame ?? houseInLook("frame", look), "frame_colour_hint")}
    ${o.type === "window" || style === "passage"
      ? nothing
      : html`${row("leaf_colour", "leaf_color", o.type === "door" && !outer && !wood && doors ? doors : plain, "leaf_colour_hint")}
        ${row(outer ? "leaf_colour_outside" : "leaf_colour_back", "leaf_color_out", leaf, "leaf_colour_back_hint")}`}`;
  }

  /** The door and window kinds as a fixed grid of chips: none moves when another is picked (#63). */
  renderOpeningKinds(this: Fp3dEditor, active: OpeningPreset, pick: (p: OpeningPreset, ev: Event) => void) {
    return html`<div class="fp3d-presets" role="group" aria-label=${this.t("opening_type")}>
      ${(Object.keys(OPENING_PRESETS) as OpeningPreset[]).map(
        (p) => html`<button class="fp3d-chip" aria-pressed=${p === active} @click=${(ev: Event) => pick(p, ev)}>${this.t(`preset_${p}` as I18nKey)}</button>`,
      )}
    </div>`;
  }

  /** The kind the next tap in Doors & windows mode adds, picked before placing (#63). */
  pickOpeningKind(this: Fp3dEditor, preset: OpeningPreset): void {
    this._openingPreset = preset;
  }

  /** "Centre from east corner (m)": the position field names the corner it measures from (#63). */
  openingPositionLabel(this: Fp3dEditor, o: Opening): string {
    const floor = this.floor;
    const host = floor ? openingHost(o, floor.rooms, floor.walls ?? []) : null;
    if (!host) return this.t("opening_position");
    const corner = edgeStartCorner(host.room, host.edge, this._doc.settings.north ?? 0);
    return this.t("opening_position_from", { corner: this.t(`compass_${corner}` as I18nKey) });
  }

  /** "Automatic (window board and sill)": what automatic gives this window (#412, DEF-3), as the 3D view decides it. */
  sillAutoText(this: Fp3dEditor, o: Opening): string {
    const exterior = this.openingIsExterior(o);
    const auto = o.sill > 0.3 && openingStyle(o, exterior) !== "glass_wall";
    return this.t("sill_board_auto_of", { what: this.t(!auto ? "sill_board_none" : exterior ? "sill_board_both" : "sill_board_inside") });
  }

  /**
   * Where a window's or door's blind sits (outside as a roller shutter, inside the room as a roller shade), and
   * "Invert slats" once its cover reports a slat tilt (a venetian blind or Raffstore) or the option is already on (#453).
   */
  renderBlindFields(this: Fp3dEditor, o: Opening, cover: string | null) {
    const admin = this.isEditor;
    const slats = !!o.slat_invert || (!!cover && slatTilt(this.hass?.states[cover]) !== null);
    // the blind found by itself is written down with the option, so the sliders know whose slats are turned round
    const setInvert = (on: boolean) => this.updateOpening(on ? { slat_invert: true, ...(cover && !o.cover ? { cover } : {}) } : { slat_invert: null });
    return html`<label class="fp3d-field fp3d-wide"
        >${this.t("blind_sits")}
        <select ?disabled=${!admin} @change=${(e: Event) => this.updateOpening({ blind_side: (e.target as HTMLSelectElement).value === "inside" ? "inside" : null })}>
          <option value="outside" ?selected=${o.blind_side !== "inside"}>${this.t("blind_side_outside")}</option>
          <option value="inside" ?selected=${o.blind_side === "inside"}>${this.t("blind_side_inside")}</option>
        </select></label
      >
      ${slats
        ? html`<label class="fp3d-check fp3d-wide" title=${this.t("slats_invert_hint")}
            ><input type="checkbox" ?disabled=${!admin} .checked=${!!o.slat_invert} @change=${(ev: Event) => setInvert((ev.target as HTMLInputElement).checked)} />
            ${this.t("slats_invert")}</label
          >`
        : nothing}`;
  }

  /** A window's shape (#663): a rectangle, a top sloping to one side or a peak, and how high its low side is. */
  renderShapeFields(this: Fp3dEditor, o: Opening) {
    const shape = windowShape(o);
    // a shaped window has one sash; its low side starts at half the height and stays when only the direction changes
    const pick = (v: WindowShape | "") => this.updateOpening(v ? { shape: v, leaves: 1, ...(v === "round" && shape !== "round" ? roundSize(o) : {}), ...(o.action ? { action: null, leaf_count: null } : {}) } : { shape: null, shape_low: null });
    return html`${this.segField<WindowShape | "">(
        this.t("window_shape"),
        shape ?? "",
        [
          ["", shapePic("M4 4H20V16H4Z", this.t("window_shape_rect"))],
          ["slope_left", shapePic("M4 10L20 3V17H4Z", this.t("window_shape_left"))],
          ["slope_right", shapePic("M4 3L20 10V17H4Z", this.t("window_shape_right"))],
          ["peak", shapePic("M4 10L12 3L20 10V17H4Z", this.t("window_shape_peak"))],
          ["arch", shapePic("M4 17V11A8 8 0 0 1 20 11V17Z", this.t("window_shape_arch"))],
          ["round", shapePic("M4 10A8 8 0 0 1 20 10A8 8 0 0 1 4 10Z", this.t("window_shape_round"))],
        ],
        pick,
      )}
      ${shape && shape !== "round" ? this.len(this.t(shape === "arch" ? "window_arch_sides" : shape === "peak" ? "window_low_sides" : "window_low_side"), Math.round(shapeLow(o) * 1000) / 1000, (v) => this.updateOpening({ shape_low: Math.min(o.height, Math.max(0, v)) }), 0.01, 0) : nothing}
      ${shape ? html`<p class="fp3d-sub fp3d-wide">${this.t(shape === "round" ? "window_round_hint" : shape === "arch" ? "window_arch_hint" : "window_low_hint")}</p>` : nothing}`;
  }

  /** How far it stands open while no sensor says so: closed, half open, open or a share of its own (2.14.1). */
  renderRest(this: Fp3dEditor, o: Opening) {
    if (!restsOpen(o)) return nothing;
    const door = o.type === "door";
    const at = o.open_rest ?? (door && !o.shut ? 50 : 0);
    // a plan keeps the older words where they say the same, so an older Home 3D reads it too
    const set = (v: number) => this.updateOpening({ ...(door ? { shut: v === 0 } : {}), open_rest: v === (door && v ? 50 : 0) ? null : v });
    const own = ownRest.get(this) === o.id || ![0, 50, 100].includes(at);
    return html`<div class="fp3d-wide" title=${this.t("door_rest_hint")}>
        ${this.segField<"0" | "50" | "100" | "own">(
          this.t("door_rest_label"),
          own ? "own" : (String(at) as "0" | "50" | "100"),
          [["0", this.t("door_rest_closed")], ["50", this.t("door_rest_half")], ["100", this.t("door_rest_open")], ["own", this.t("door_rest_custom")]],
          (v) => {
            if (v === "own") ownRest.set(this, o.id);
            else ownRest.delete(this);
            if (v === "own") this.requestUpdate();
            else set(Number(v));
          },
        )}
      </div>
      ${own ? this.num(this.t("door_rest_own"), at, (v) => set(Math.min(100, Math.max(0, Math.round(v)))), 5, 0) : nothing}`;
  }

  /** Leaves that slide or fold: to one side or from the middle, to which side, how many, and where a barn door hangs. */
  renderMoveFields(this: Fp3dEditor, o: Opening) {
    const action = openingAction(o);
    if (!opensSideways(o)) return nothing;
    const two = o.leaves === 2;
    const glass = (action === "slide" || action === "fold") && o.type === "window";
    return html`${this.segField(
        this.t("swing_label"),
        two ? "middle" : "side",
        [
          ["side", this.t("opens_one")],
          ["middle", this.t("opens_middle")],
        ],
        (v) => this.updateOpening({ leaves: v === "middle" ? 2 : 1, ...(o.leaf_count ? { leaf_count: null } : {}), ...(v === "side" && o.contact2 ? { contact2: null } : {}) }),
      )}
      ${two
        ? nothing
        : this.segField(
            this.t("opens_to"),
            o.hinge === "right" ? "right" : "left",
            [
              ["left", this.t("hinge_left")],
              ["right", this.t("hinge_right")],
            ],
            (v) => this.updateOpening({ hinge: v }),
          )}
      ${action === "slide" || action === "fold" ? this.num(this.t("panel_number"), leafCount(o), (v) => this.updateOpening({ leaf_count: leafCount({ ...o, leaf_count: two && v % 2 ? (v > leafCount(o) ? v + 1 : v - 1) : v }) }), 1, 2) : nothing}
      ${o.type === "door" && (action === "pocket" || action === "fold")
        ? this.segField<"" | "glass">(this.t("leaf_made"), o.style === "glass" ? "glass" : "", [["", this.t("leaf_solid")], ["glass", this.t("mat_glass")]], (v) => this.updateOpening({ style: v || null }))
        : nothing}
      ${action === "barn" || (o.type === "door" && !action)
        ? this.segField(
            this.t("barn_hangs"),
            o.swing === "out" ? "out" : "in",
            [
              ["in", this.t("barn_here")],
              ["out", this.t("barn_there")],
            ],
            (v) => this.updateOpening({ swing: v }),
          )
        : nothing}
      ${action === "fold"
        ? this.segField(
            this.t("folds_to"),
            o.swing === "out" ? "out" : "in",
            [
              ["in", this.t("swing_in")],
              ["out", this.t("swing_out")],
            ],
            (v) => this.updateOpening({ swing: v }),
          )
        : nothing}
      ${glass && action === "slide" ? html`<p class="fp3d-sub fp3d-wide">${this.t("slide_hint")}</p>` : nothing}`;
  }

  renderOpeningForm(this: Fp3dEditor, o: Opening) {
    const admin = this.isEditor;
    const window = o.type === "window";
    const garage = o.type === "garage";
    // what "automatic" would pick: resolve with the opening's own links cleared
    const autoPick = (key: "cover" | "contact") =>
      this.keptForPlan(`opening|${o.id}|${key}`, () => {
        if (!this.hass) return null;
        const probe = structuredClone(this._doc.floors);
        for (const f of probe) for (const x of f.openings) if (x.id === o.id) x[key] = null;
        return openingEntities(this.hass, probe).get(o.id)?.[key] ?? null;
      });
    const dc = (id: string) => this.hass?.states[id]?.attributes.device_class as string | undefined;
    const covers = this.entityOptions((id) => id.startsWith("cover."));
    // a garage door's drive may also be a pulse switch or a button that the opener answers (#677)
    const garageDrives = garage ? this.entityOptions((id) => id.startsWith("cover.") || isPulseDrive(id)) : covers;
    // sensors with a number for the live position of a blind
    const positions = this.entityOptions((id) => /^(sensor|number|input_number)\./.test(id) && Number.isFinite(Number(this.hass?.states[id]?.state)));
    // plain contacts, and handle sensors with three states (open / tilted / closed)
    // a garage door may also be a switch or toggle helper (a relay that drives the door): on = open, a tap switches it
    // a contact: a binary sensor of the door/window kind, or one without any class (KNX, enOcean, templates often
    // have none – they were missing from the list)
    const isContact = (id: string) => id.startsWith("binary_sensor.") && ["door", "window", "opening", "garage_door", ""].includes(dc(id) ?? "");
    const contacts = this.entityOptions(
      (id) =>
        isContact(id) ||
        (numberish(id) && windowPosition(this.hass?.states[id]) !== null) ||
        (garage && /^(switch|input_boolean)\./.test(id)),
      garage,
    );
    // handle sensors: text states (open / tilted / closed), a window_state attribute, or a telling name
    const handles = this.entityOptions((id) => {
      const st = this.hass?.states[id];
      if (id.startsWith("binary_sensor.")) return typeof st?.attributes.window_state === "string";
      return numberish(id) && (windowPosition(st) !== null || /handle|window/i.test(`${id} ${entityName(this.hass, id)}`));
    });
    const plainContacts = this.entityOptions(isContact);
    type Kind = NonNullable<Opening["sensor"]>;
    const leafSensors = (leaf: 1 | 2) => {
      const main = leaf === 1;
      const tilt = main ? o.tilt : (o.tilt2 ?? null);
      const contact = main ? o.contact : o.contact2;
      const set: Kind = (main ? o.sensor : o.sensor2) ?? (tilt && tilt !== "none" ? "contact_tilt" : "contact");
      // panels that slide or fold, a sash that goes up and slats never tilt
      const level = !!action && action !== "awning";
      const kind: Kind = level && set === "contact_tilt" ? "contact" : set;
      const setContact = (v: string | null) => this.updateOpening(main ? { contact: v } : { contact2: v === "none" ? null : v });
      return html`<label class="fp3d-field fp3d-wide"
          >${this.t("sensor_kind")}
          <select
            ?disabled=${!admin}
            @change=${(e: Event) => {
              const next = (e.target as HTMLSelectElement).value as Kind;
              const clearTilt = next === "contact_tilt" ? {} : main ? { tilt: null } : { tilt2: null };
              this.updateOpening({ ...(main ? { sensor: next } : { sensor2: next }), ...clearTilt });
            }}
          >
            ${(["contact", "handle", "contact_tilt"] as const).filter((k) => !level || k !== "contact_tilt").map((k) => html`<option value=${k} ?selected=${k === kind}>${this.t(`sensor_kind_${k}`)}</option>`)}
          </select></label
        >
        ${kind === "handle"
          ? this.entitySelect(this.t("handle_entity"), contact, undefined, handles, (v) => setContact(v === "none" ? (main ? "none" : null) : v))
          : this.entitySelect(this.t("contact_entity"), contact, main ? autoPick("contact") : undefined, plainContacts, setContact)}
        ${kind === "contact_tilt"
          ? this.entitySelect(this.t("tilt_entity"), tilt, undefined, contacts, (v) => this.updateOpening(main ? { tilt: v === "none" ? null : v } : { tilt2: v === "none" ? null : v }))
          : nothing}
        ${main && !level
          ? html`${this.entitySelect(this.t("tilt_angle_entity"), o.tilt_angle ?? null, undefined, this.entityOptions((id) => numberish(id)), (v) => this.updateOpening({ tilt_angle: v === "none" ? null : v }))}
            ${o.tilt_angle && o.tilt_angle !== "none"
              ? html`${this.num(this.t("tilt_angle_max"), o.tilt_max ?? 15, (v) => this.updateOpening({ tilt_max: Math.min(90, Math.max(1, v)) }), 1, 1)}
                ${this.num(this.t("tilt_angle_offset"), o.tilt_offset ?? 0, (v) => this.updateOpening({ tilt_offset: v }), 0.5)}
                <label class="fp3d-check fp3d-wide"
                  ><input type="checkbox" .checked=${!!o.tilt_invert} ?disabled=${!admin} @change=${(ev: Event) => this.updateOpening({ tilt_invert: (ev.target as HTMLInputElement).checked })} />
                  ${this.t("tilt_angle_invert")}</label
                >`
              : nothing}`
          : nothing}`;
    };
    const preset = openingPreset(o);
    const door = o.type === "door";
    const hole = isHole(o);
    const gap = door && o.style === "passage";
    const action = openingAction(o);
    const sideways = opensSideways(o);
    const arch = door && windowShape(o) === "arch";
    const roomName = this.floor?.rooms.find((r) => r.id === o.room_id)?.name;
    return html`<section>
      ${this.renderPanelHeader({
        id: `opening:${o.id}`,
        title: this.t(hole ? "ocard_hole" : (`preset_${preset}` as I18nKey)),
        kind: this.t(hole ? "ocard_hole" : window ? "opening_window" : garage ? "preset_garage" : "opening_door"),
        where: roomName || this.floor?.name,
        live: [o.contact && o.contact !== "none" ? stateChip(this.hass, this.hass?.states[o.contact]) : "", o.cover && o.cover !== "none" ? stateChip(this.hass, this.hass?.states[o.cover]) : ""],
        lock: this.fixLock("opening", o.id),
        menu: [{ label: this.t("delete"), keys: ["Del"], danger: true, run: () => this.deleteOpening() }],
      })}
      ${this.renderOpeningType(o)}
      <div class="fp3d-form">
        ${this.len(this.t("width"), o.width, (v) => this.updateOpening(this.fitOpeningWidth(o, Math.max(0.3, v))), 0.01, 0.3)}
        ${this.len(this.openingPositionLabel(o), o.offset, (v) => this.updateOpening({ offset: this.typedOffset(o, Math.max(0, v)) }), 0.01, 0)}
        ${this.len(this.t("opening_height"), o.height, (v) => this.updateOpening({ height: Math.min(Math.max(TALLEST, o.height), Math.max(0.3, v)) }), 0.01, 0.3)}
        ${window
          ? html`<div class="fp3d-pair fp3d-wide">
              ${windowShape(o) === "round" ? nothing : html`<label class="fp3d-field" title=${this.t("sill_board_hint")}
                ><span class="fp3d-field-label">${this.t("sill_board")}</span>
                <select ?disabled=${!admin} @change=${(e: Event) => this.updateOpening({ sill_board: ((e.target as HTMLSelectElement).value || "auto") as SillBoard })}>
                  ${SILL_BOARDS.map((m) => html`<option value=${m} ?selected=${(o.sill_board ?? "auto") === m}>${m === "auto" ? this.sillAutoText(o) : this.t(`sill_board_${m}`)}</option>`)}
                </select></label
              >`}
              ${this.len(this.t("sill"), o.sill, (v) => this.updateOpening({ sill: Math.min(Math.max(TALLEST, o.sill), Math.max(0, v)) }), 0.01, 0)}
            </div>`
          : gap
            ? this.len(this.t("sill"), o.sill, (v) => this.updateOpening({ sill: Math.min(Math.max(TALLEST, o.sill), Math.max(0, v)) }), 0.01, 0)
            : nothing}
        ${window && !action ? this.renderShapeFields(o) : nothing}
        ${arch ? this.len(this.t("window_arch_sides"), Math.round(shapeLow(o) * 1000) / 1000, (v) => this.updateOpening({ shape_low: Math.min(o.height, Math.max(0, v)) }), 0.01, 0) : nothing}
        ${this.renderMoveFields(o)}
        ${(garage && action !== "side_slide") || tiltsOnly(o) || sideways || hole || (window && action)
          ? nothing
          : this.segField(
              this.t(garage ? "opens_to" : o.leaves === 2 ? "main_leaf" : "hinge"),
              o.hinge === "right" ? "right" : "left",
              [
                ["left", this.t("hinge_left")],
                ["right", this.t("hinge_right")],
              ],
              (v) => this.updateOpening({ hinge: v }),
            )}
        ${window && o.style !== "glass_wall" && !action ? html`<p class="fp3d-sub fp3d-wide">${this.t(tiltsOnly(o) ? "tilt_only_hint" : "hinge_tilt_hint")}</p>` : nothing}
        ${!garage && !sideways && !hole && (door || (window && !action && o.sill < 0.1))
          ? this.segField(
              this.t("swing_label"),
              o.swing === "out" ? "out" : "in",
              [
                ["in", this.t("swing_in")],
                ["out", this.t("swing_out")],
              ],
              (v) => this.updateOpening({ swing: v }),
            )
          : nothing}
        ${window || hole
          ? nothing
          : html`${this.entitySelect(this.t(o.leaves === 2 ? "contact_main" : "contact_entity"), o.contact, autoPick("contact"), contacts, (v) => this.updateOpening({ contact: v }))}
              ${(o.leaves === 2 || action === "stable") && !garage
                ? this.entitySelect(this.t(action === "stable" ? "contact_upper" : "contact_second"), o.contact2, undefined, contacts, (v) => this.updateOpening({ contact2: v === "none" ? null : v }))
                : nothing}`}
        ${this.renderRest(o)}
        ${this.renderSidelightFields(o)} ${this.renderPaneFields(o)}
        ${this.renderLeafFinish(o)} ${hole ? nothing : this.renderOpeningColours(o)}
        ${hole ? nothing : html`<label class="fp3d-field fp3d-wide" title=${this.t("opening_mark_hint")}
          >${this.t("opening_mark")}
          <select ?disabled=${!this.isEditor} @change=${(e: Event) => this.updateOpening({ mark: (e.target as HTMLSelectElement).value === "closed" ? "closed" : null })}>
            <option value="" ?selected=${o.mark !== "closed"}>${this.t("opening_mark_open")}</option>
            <option value="closed" ?selected=${o.mark === "closed"}>${this.t("opening_mark_closed")}</option>
          </select></label
        >`}
        ${window || garage || door ? this.entitySelect(this.t(window ? "cover_entity" : "door_cover"), o.cover, autoPick("cover"), garage ? garageDrives : covers, (v) => this.updateOpening({ cover: v })) : nothing}
        ${window && o.style !== "glass_wall" && action !== "fixed"
          ? html`${this.entitySelect(this.t("window_motor"), o.window ?? null, undefined, covers, (v) => this.updateOpening({ window: v === "none" ? null : v }))}
              ${o.window && !tiltsOnly(o) && !action
                ? this.segField(
                    this.t("window_moves_who"),
                    o.window_moves === "tilt" ? "tilt" : "turn",
                    [
                      ["turn", this.t("window_moves_turn")],
                      ["tilt", this.t("window_moves_tilt")],
                    ],
                    (v) => this.updateOpening({ window_moves: v === "tilt" ? v : null }),
                  )
                : nothing}
              ${o.window && (o.cover === "none" || !(o.cover || autoPick("cover")))
                ? html`<label class="fp3d-check fp3d-wide"><input type="checkbox" ?disabled=${!admin} .checked=${!!o.confirm} @change=${(ev: Event) => this.updateOpening({ confirm: (ev.target as HTMLInputElement).checked })} /> ${this.t("device_confirm")}</label>`
                : nothing}`
          : nothing}
        ${garage && o.style === "roller"
          ? html`<label class="fp3d-field fp3d-wide"
              >${this.t("roller_box_sits")}
              <select ?disabled=${!admin} @change=${(e: Event) => this.updateOpening({ blind_side: (e.target as HTMLSelectElement).value === "inside" ? "inside" : null })}>
                <option value="outside" ?selected=${o.blind_side !== "inside"}>${this.t("roller_box_outside")}</option>
                <option value="inside" ?selected=${o.blind_side === "inside"}>${this.t("roller_box_inside")}</option>
              </select></label
            >`
          : nothing}
        ${garage && isPulseDrive(o.cover) ? html`<p class="fp3d-sub fp3d-wide">${this.t("garage_pulse_hint")}</p>` : nothing}
        ${(window || garage || door) && o.cover !== "none" && (o.cover || autoPick("cover"))
          ? html`${isPulseDrive(o.cover) ? nothing : this.entitySelect(this.t("cover_position_entity"), o.position ?? null, undefined, positions, (v) => this.updateOpening({ position: v === "none" ? null : v }))}
              ${o.position && !isPulseDrive(o.cover)
                ? html`<label class="fp3d-check fp3d-wide"
                    ><input
                      type="checkbox"
                      ?disabled=${!admin}
                      .checked=${!!o.position_inverted}
                      @change=${(ev: Event) => this.updateOpening({ position_inverted: (ev.target as HTMLInputElement).checked })}
                    />
                    ${this.t("cover_position_invert")}</label
                  >`
                : nothing}
              ${garage || isPulseDrive(o.cover) ? nothing : this.renderBlindFields(o, o.cover || autoPick("cover"))}
              <label class="fp3d-check fp3d-wide" title=${this.t("cover_confirm_hint")}
                ><input type="checkbox" ?disabled=${!admin} .checked=${!!o.confirm} @change=${(ev: Event) => this.updateOpening({ confirm: (ev.target as HTMLInputElement).checked })} />
                ${this.t("device_confirm")}</label
              >`
          : nothing}
        ${window && (o.cover === "none" || !(o.cover || autoPick("cover"))) ? this.renderDressingFields(o) : nothing}
        ${window
          ? html`${o.leaves === 2 ? html`<h4 class="fp3d-lib-head fp3d-wide">${this.t("leaf_main")}</h4>` : nothing}
              ${action === "fixed" ? nothing : leafSensors(1)} ${o.leaves === 2 ? html`<h4 class="fp3d-lib-head fp3d-wide">${this.t("leaf_second")}</h4>${leafSensors(2)}` : nothing}
              ${o.sill <= 0.01 && action !== "fixed"
                ? html`${this.entitySelect(this.t("door_lock"), o.lock ?? null, undefined, this.entityOptions((id) => id.startsWith("lock.")), (v) => this.updateOpening({ lock: v === "none" ? null : v }))}
                  <p class="fp3d-sub fp3d-wide">${this.t("door_lock_hint")}</p>`
                : nothing}`
          : hole ? nothing : html`${door
                ? html`${sideways ? nothing : html`<label class="fp3d-field" title=${this.t("door_angle_hint")}
                    >${this.t("door_angle")}
                    <select
                      ?disabled=${!admin}
                      @change=${(ev: Event) => {
                        const v = Number((ev.target as HTMLSelectElement).value);
                        this.updateOpening({ open_angle: v > 0 ? v : null });
                      }}
                    >
                      <option value="0" ?selected=${!o.open_angle}>${this.t("door_angle_default_of", { deg: o.open_rest != null || (o.contact !== "none" && (o.contact || autoPick("contact"))) ? DOOR_OPEN_SENSED : DOOR_OPEN_FREE })}</option>
                      ${[15, 30, 45, 60, 90].map((a) => html`<option value=${a} ?selected=${o.open_angle === a}>${a}°</option>`)}
                      ${o.open_angle && ![15, 30, 45, 60, 90].includes(o.open_angle) ? html`<option value=${o.open_angle} selected>${o.open_angle}°</option>` : nothing}
                    </select></label
                  >`}
                  ${this.entitySelect(this.t("door_lock"), o.lock ?? null, undefined, this.entityOptions((id) => id.startsWith("lock.")), (v) => this.updateOpening({ lock: v === "none" ? null : v }))}
                  <p class="fp3d-sub fp3d-wide">${this.t("door_lock_hint")}</p>`
                : nothing}`}
        ${!hole && o.contact !== "none" && (o.contact || o.contact2 || autoPick("contact"))
          ? html`<label class="fp3d-check fp3d-wide" title=${this.t("contact_invert_hint")}
              ><input type="checkbox" .checked=${!!o.contact_invert} ?disabled=${!admin} @change=${(ev: Event) => this.updateOpening({ contact_invert: (ev.target as HTMLInputElement).checked })} />
              ${this.t("contact_invert")}</label
            >`
          : nothing}
        ${this.floor && windowGetsWell(this._doc, this.floor, o)
          ? html`<label class="fp3d-check fp3d-wide" title=${this.t("well_hint")}
                ><input type="checkbox" .checked=${o.well !== false} ?disabled=${!admin} @change=${(ev: Event) => this.updateOpening({ well: (ev.target as HTMLInputElement).checked ? undefined : false })} />
                ${this.t("well")}</label
              >
              ${o.well !== false ? this.len(this.t("well_rim"), o.well_rim ?? 0, (v) => this.updateOpening({ well_rim: Math.max(-0.3, Math.min(1, v)) || null }), 0.01, -0.3) : nothing}`
          : nothing}
        ${o.type === "window"
          ? html`<label class="fp3d-check fp3d-wide" title=${this.t("rain_ignore_hint")}
              ><input type="checkbox" .checked=${!!o.rain_ignore} ?disabled=${!admin} @change=${(ev: Event) => this.updateOpening({ rain_ignore: (ev.target as HTMLInputElement).checked || undefined })} />
              ${this.t("rain_ignore")}</label
            >`
          : nothing}
      </div>
      ${window
        ? this.withInfo(html`<p class="fp3d-sub">${this.t("window_sensor_short")}</p>`, "opening_hint", this.t("sensor_kind"))
        : hole ? nothing : html`<p class="fp3d-sub">${this.t(garage ? "garage_hint" : "door_hint")}</p>`}
    </section>`;
  }
}
