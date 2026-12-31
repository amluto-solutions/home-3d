// People as dots at their real position (#637), in 3D and on the 2D plan. A lazy chunk of the main bundle: the 3D view
// loads it only when an admin opted at least one person in (Settings → People); otherwise nothing is loaded, read or
// run. three.js comes from the 3D bundle (passed in); the 2D plan lends a group of its SVG (`overlay()`).
//
// Each person opted in gets a point from the best source there is (person-dots.ts): an mmWave target that stands for
// them, else a BLE fix (an x/y tracker, or trilateration from distances). The point eases there (radar.ts's Track,
// capped at a walking 2 m/s; a big jump or a floor change fades out and in) with a ring as wide as the fix is unsure.
// In 3D the person's own pin or figure stands on the point (the view moves it, `onMove`), the layer draws the dot and
// the ring on the floor; on the 2D plan the layer draws the dot with the initials and the ring. Without a point the
// person keeps the room-level place they have today. Only the last point is kept, in memory.

import { isKnown, realPersons } from "./persons.ts";
import type * as THREE from "three";
import type { Building, Floor, PersonDotLink, Placement, Vec2 } from "./model.ts";
import type { HomeAssistant } from "./types.ts";
import { frameOf, radarTargets, readTarget, sensorToPlan, Track } from "./radar.ts";
import { initials, isAway, personColor, type PersonMarker } from "./presence.ts";
import {
  alignOf,
  assignTargets,
  BLE_DEADBAND,
  clampToRooms,
  dotLinks,
  floorAt,
  PERSON_JUMP,
  PERSON_MAX_SPEED,
  RADAR_ACCURACY,
  RADAR_DEADBAND,
  readDistance,
  readXy,
  roomAt,
  trilaterate,
  type Claimant,
  type Range,
  type SeenTarget,
  type Similarity,
} from "./person-dots.ts";

/** The three.js classes the layer needs, lent by the 3D bundle (its `funLib`). */
export type DotsLib = Pick<typeof THREE, "Group" | "Mesh" | "MeshBasicMaterial" | "BufferGeometry" | "Float32BufferAttribute"> & { DoubleSide: typeof THREE.DoubleSide };

interface Viewer3d {
  floorMap: Map<string, { group: THREE.Group; o?: number }>;
  floorId?: string | null;
  invalidate(): void;
}

interface Viewer2d {
  overlay(): { g: SVGGElement; floorId: string | null };
}

export interface DotsContext {
  /** three.js for the 3D view; null on the 2D plan. */
  lib: DotsLib | null;
  viewer: unknown;
  building: Building;
  hass: HomeAssistant | undefined;
  /** A dot moved or faded (each frame while it does): the view moves the person's pin or figure there. */
  onMove?: (id: string, floorId: string, x: number, z: number, alpha: number) => void;
  /** Who stands at a point, or on which floor or in which room, changed: the view asks `merge` again. */
  onChange?: () => void;
}

/** Where a person stands now, for the view. */
export interface DotSpot {
  floorId: string;
  roomId: string | null;
  x: number;
  z: number;
  alpha: number;
}

type Source = "radar" | "xy" | "range";

interface Dot {
  link: PersonDotLink;
  track: Track;
  floorId: string | null;
  /** A floor change waits for the fade out. */
  nextFloor: string | null;
  roomId: string | null;
  source: Source | null;
  prevKey: string | null;
  /** Accuracy (m): wanted and shown (eased). */
  acc: number;
  accShown: number;
  rgb: [number, number, number];
  // 3D
  root3?: THREE.Group;
  parent3?: THREE.Group;
  disc?: THREE.Mesh;
  ring?: THREE.Mesh;
  halo?: THREE.Mesh;
  // 2D
  g2?: SVGGElement;
  ring2?: SVGCircleElement;
  shown2: number;
}

const SVG = "http://www.w3.org/2000/svg";
/** Heights over the floor (m), the dot's radius and how fast the ring follows a new accuracy (s). */
const Y_RING = 0.022;
const Y_DOT = 0.034;
const DOT_R = 0.14;
const ACC_TIME = 0.6;
const DOT2_R = 0.3;

const hexRgb = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  const n = m ? parseInt(m[1], 16) : 0xff5fd2;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

/** The radars of a plan with their floors (as the radar layer's `planRadars`; kept here so neither chunk needs the other). */
function radarsOf(b: Building): { floor: Floor; pl: Placement }[] {
  const out: { floor: Floor; pl: Placement }[] = [];
  for (const f of b.floors) for (const pl of f.placements) if (pl.radar) out.push({ floor: f, pl });
  return out;
}

export class PersonDotsLayer {
  private lib: DotsLib | null;
  private viewer: unknown;
  private building: Building;
  private hass: HomeAssistant | undefined;
  private readonly onMove: DotsContext["onMove"];
  private readonly onChange: DotsContext["onChange"];
  private dots = new Map<string, Dot>();
  private align: Similarity | null = null;
  /** Room-level places from the view (room sensors, locating), by person. */
  private rooms = new Map<string, { floorId: string; roomId: string }>();
  /** The state objects last read: any change of one is news. */
  private watch: string[] = [];
  private seen: unknown[] = [];
  private sig = "";
  private frame = 0;
  private last = 0;
  private gone = false;
  private discGeo: THREE.BufferGeometry | null = null;
  private ringGeo: THREE.BufferGeometry | null = null;

  constructor(ctx: DotsContext) {
    this.lib = ctx.lib;
    this.viewer = ctx.viewer;
    this.building = ctx.building;
    this.hass = ctx.hass;
    this.onMove = ctx.onMove;
    this.onChange = ctx.onChange;
    this.build();
  }

  private get flat(): boolean {
    return !this.lib;
  }

  /** A new plan: the people opted in, the receivers and radars anew; the dots keep their place. */
  update(b: Building): void {
    this.building = b;
    this.build();
  }

  setViewer(viewer: unknown, lib: DotsLib | null): void {
    if (viewer === this.viewer && lib === this.lib) return;
    this.undraw();
    this.viewer = viewer;
    this.lib = lib;
    for (const d of this.dots.values()) this.draw(d);
    this.kick();
  }

  /** New states: only a change of the entities the dots read does any work. */
  setHass(hass: HomeAssistant | undefined): void {
    const reg = hass?.entities !== this.hass?.entities;
    this.hass = hass;
    if (reg) this.build();
    else this.read(false);
  }

  /** The room-level places the view worked out (before the dots were merged in): they decide which target is whose. */
  setRooms(persons: readonly Pick<PersonMarker, "id" | "floorId" | "roomId" | "thing">[]): void {
    const next = new Map<string, { floorId: string; roomId: string }>();
    for (const p of persons) if (!p.thing && p.id.startsWith("person.") && p.roomId) next.set(p.id, { floorId: p.floorId, roomId: p.roomId });
    const same = next.size === this.rooms.size && [...next].every(([k, v]) => this.rooms.get(k)?.roomId === v.roomId && this.rooms.get(k)?.floorId === v.floorId);
    this.rooms = next;
    if (!same) this.read(true);
  }

  /** The 3D view rebuilt its floors: the drawings move to the new floor groups. */
  check(): void {
    if (this.flat) return;
    const v = this.viewer as Viewer3d | null;
    if (!v) return;
    for (const d of this.dots.values()) if (d.floorId && v.floorMap.get(d.floorId)?.group !== d.parent3) this.attach3d(d);
  }

  /** Where the people with a dot stand now (shown or fading). */
  spots(): Map<string, DotSpot> {
    const out = new Map<string, DotSpot>();
    for (const [id, d] of this.dots) {
      if (!d.floorId || (!d.track.present && d.track.alpha <= 0)) continue;
      out.set(id, { floorId: d.floorId, roomId: d.roomId, x: d.track.x, z: d.track.z, alpha: d.track.alpha });
    }
    return out;
  }

  /**
   * The view's person markers with the dots in: a person at a point stands there (their room from the point), one the
   * room sensors did not place is added. Pins and figures then follow the dot through `onMove`.
   */
  merge(persons: PersonMarker[]): PersonMarker[] {
    const spots = this.spots();
    if (!spots.size) return persons;
    const hass = this.hass;
    const out = persons.map((p) => {
      const s = !p.thing ? spots.get(p.id) : undefined;
      return s ? { ...p, floorId: s.floorId, roomId: s.roomId ?? p.roomId, x: s.x, z: s.z, entity: p.entity ?? p.id, color: p.color ?? personColor(p.id) } : p;
    });
    for (const [id, s] of spots) {
      if (out.some((p) => p.id === id && !p.thing)) continue;
      const st = hass?.states[id];
      const name = (st?.attributes.friendly_name as string | undefined) ?? id.slice(7);
      out.push({
        id,
        name,
        initials: initials(name),
        picture: (st?.attributes.entity_picture as string | undefined) ?? null,
        floorId: s.floorId,
        roomId: s.roomId ?? "",
        x: s.x,
        z: s.z,
        color: personColor(id),
        entity: id,
        tag: name.split(/\s+/)[0],
      });
    }
    return out;
  }

  private build(): void {
    if (this.gone) return;
    const b = this.building;
    const links = dotLinks(b);
    this.align = alignOf(b.settings.person_dots?.align);
    const sig = JSON.stringify([links, b.settings.person_dots?.align ?? null, radarsOf(b).map(({ pl }) => [pl.entity_id, pl.x, pl.z, pl.rotation ?? 0, pl.radar])]);
    if (sig !== this.sig) {
      this.sig = sig;
      // the dots of people who stay opted in keep their place; the others go at once (privacy: nothing lingers)
      for (const [id, d] of this.dots) {
        const l = links.find((x) => x.person === id);
        if (l) d.link = l;
        else {
          this.undrawDot(d);
          this.dots.delete(id);
        }
      }
      for (const l of links) {
        if (this.dots.has(l.person)) continue;
        const d: Dot = {
          link: l,
          track: new Track({ maxSpeed: PERSON_MAX_SPEED, jump: PERSON_JUMP, deadband: RADAR_DEADBAND }),
          floorId: null,
          nextFloor: null,
          roomId: null,
          source: null,
          prevKey: null,
          acc: 1,
          accShown: 1,
          rgb: hexRgb(personColor(l.person)),
          shown2: -1,
        };
        this.dots.set(l.person, d);
      }
    }
    // what is read: the people, the trackers, the distance sensors, the radars' target sensors
    const hass = this.hass;
    const ids = new Set<string>();
    if (hass) for (const id in hass.states) if (id.startsWith("person.")) ids.add(id);
    for (const l of links) {
      if (l.xy) ids.add(l.xy);
      for (const r of l.distances ?? []) ids.add(r.sensor);
    }
    if (hass && links.some((l) => l.radar !== false)) for (const { pl } of radarsOf(b)) for (const t of radarTargets(hass, pl)) ids.add(t.x), ids.add(t.y);
    this.watch = [...ids];
    this.read(true);
  }

  private floorOf(id: string): Floor | null {
    return this.building.floors.find((f) => f.id === id) ?? null;
  }

  private placementOf(entity: string): { floor: Floor; pl: Placement } | null {
    for (const f of this.building.floors) for (const pl of f.placements) if (pl.entity_id === entity) return { floor: f, pl };
    return null;
  }

  /** Reads the sources and gives each dot its new goal; `force` reads even when no state changed. */
  private read(force: boolean): void {
    const hass = this.hass;
    if (!hass || this.gone) return;
    const states = hass.states;
    let same = !force && this.seen.length === this.watch.length;
    for (let i = 0; same && i < this.watch.length; i++) if (this.seen[i] !== states[this.watch[i]]) same = false;
    if (same) return;
    this.seen = this.watch.map((id) => states[id]);
    const b = this.building;
    const before = this.shape();
    const home = realPersons(hass).filter((p) => isKnown(p) && !isAway(p.state, hass)).map((p) => p.entity_id);
    // BLE fixes first: they also tell radar targets apart
    const fixes = new Map<string, { floorId: string; p: Vec2; acc: number; roomId: string | null; source: Source }>();
    for (const [id, d] of this.dots) {
      const st = states[id];
      if (!st || isAway(st.state, hass)) continue;
      const room = this.rooms.get(id);
      const l = d.link;
      let fix: { floor: Floor; p: Vec2; acc: number; source: Source } | null = null;
      const xy = l.xy ? readXy(states, l.xy, this.align) : null;
      if (xy) {
        const floor = xy.height !== null ? floorAt(b, xy.height) : room ? this.floorOf(room.floorId) : (b.floors.find((f) => roomAt(f, xy.p)) ?? b.floors[0] ?? null);
        if (floor) fix = { floor, p: xy.p, acc: xy.acc, source: "xy" };
      }
      if (!fix && l.distances?.length) {
        const ranges: (Range & { floor: Floor })[] = [];
        for (const r of l.distances) {
          const d0 = readDistance(states, r.sensor);
          const at = d0 !== null ? this.placementOf(r.receiver) : null;
          if (at && d0 !== null) ranges.push({ x: at.pl.x, z: at.pl.z, d: d0, floor: at.floor });
        }
        // the floor of the nearest receiver; the fit uses the receivers of that floor
        const near = ranges.length ? ranges.reduce((a, c) => (c.d < a.d ? c : a)) : null;
        const tri = near ? trilaterate(ranges.filter((r) => r.floor === near.floor)) : null;
        if (near && tri) fix = { floor: near.floor, p: tri.p, acc: tri.acc, source: "range" };
      }
      if (fix) {
        const c = clampToRooms(fix.floor, fix.p);
        fixes.set(id, { floorId: fix.floor.id, p: c.p, acc: fix.acc, roomId: c.room?.id ?? null, source: fix.source });
      }
    }
    // radar targets that stand for someone
    const targets: SeenTarget[] = [];
    const claim: Claimant[] = [];
    for (const [id, d] of this.dots) {
      // home, or placed in a room by the room sensors (a person without a tracker of their own is "unknown")
      const st = states[id];
      if (d.link.radar === false || !st || isAway(st.state, hass) || !(home.includes(id) || this.rooms.has(id))) continue;
      const fix = fixes.get(id);
      const room = this.rooms.get(id) ?? (fix?.roomId ? { floorId: fix.floorId, roomId: fix.roomId } : null);
      const shown = d.floorId && (d.track.present || d.track.alpha > 0) ? { floorId: d.floorId, p: [d.track.x, d.track.z] as Vec2 } : null;
      claim.push({ id, floorId: room?.floorId ?? null, roomId: room?.roomId ?? null, anchor: fix ? { floorId: fix.floorId, p: fix.p } : shown, prevKey: d.prevKey, alone: home.length === 1 && home[0] === id });
    }
    if (claim.length)
      for (const { floor, pl } of radarsOf(b)) {
        const frame = frameOf(pl);
        radarTargets(hass, pl).forEach((t, i) => {
          const s = readTarget(states, t);
          if (!s) return;
          const p = sensorToPlan(frame, s[0], s[1]);
          targets.push({ key: `${pl.entity_id}#${i}`, floorId: floor.id, roomId: roomAt(floor, p)?.id ?? null, p });
        });
      }
    const assigned = claim.length && targets.length ? assignTargets(targets, claim) : new Map<string, SeenTarget>();
    for (const [id, d] of this.dots) {
      const t = assigned.get(id);
      const fix = fixes.get(id);
      d.prevKey = t?.key ?? null;
      const goal = t ? { floorId: t.floorId, p: t.p, acc: RADAR_ACCURACY, roomId: t.roomId, source: "radar" as Source } : fix;
      if (!goal) {
        d.track.measure(null);
        d.source = null;
        continue;
      }
      const shown = d.track.present || d.track.alpha > 0;
      // a BLE fix wanders: a small step of it is noise (the track itself only ignores a radar's few cm)
      if (goal.source !== "radar" && d.source === goal.source && shown && d.floorId === goal.floorId && Math.hypot(goal.p[0] - d.track.gx, goal.p[1] - d.track.gz) < BLE_DEADBAND) {
        d.acc = goal.acc;
        continue;
      }
      d.source = goal.source;
      d.acc = goal.acc;
      if (d.floorId && d.floorId !== goal.floorId && shown) {
        // another floor: out here, in there
        d.nextFloor = goal.floorId;
        d.track.measure(goal.p, true);
      } else {
        if (d.floorId !== goal.floorId) {
          d.floorId = goal.floorId;
          this.attach(d);
        }
        d.nextFloor = null;
        d.track.measure(goal.p);
      }
      if (!shown) d.accShown = d.acc;
    }
    if (this.shape() !== before) this.onChange?.();
    this.kick();
  }

  /** Who stands where, by floor and room: a change is news for the view's markers and counts. */
  private shape(): string {
    let s = "";
    for (const [id, d] of this.dots) {
      if (!d.floorId || (!d.track.present && d.track.alpha <= 0)) continue;
      const floor = this.floorOf(d.floorId);
      d.roomId = floor ? (roomAt(floor, [d.track.gx, d.track.gz])?.id ?? null) : null;
      s += `${id}@${d.floorId}/${d.roomId ?? ""};`;
    }
    return s;
  }

  private kick(): void {
    if (this.frame || this.gone) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.frame = 0;
    if (this.gone) return;
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    let moving = false;
    let changed = false;
    for (const [id, d] of this.dots) {
      const was = d.track.alpha;
      const gx = d.track.gx;
      const gz = d.track.gz;
      if (d.track.step(dt)) moving = true;
      // a jump landed (faded out, moved, fading in): its room is news
      if (d.track.gx !== gx || d.track.gz !== gz) changed = true;
      if (d.nextFloor && d.track.alpha <= 0) {
        d.floorId = d.nextFloor;
        d.nextFloor = null;
        this.attach(d);
        changed = true;
      }
      if (Math.abs(d.accShown - d.acc) > 0.005) {
        d.accShown += (d.acc - d.accShown) * Math.min(1, dt / ACC_TIME);
        moving = true;
      } else d.accShown = d.acc;
      if (was > 0 && d.track.alpha <= 0 && !d.track.present) changed = true;
      this.place(d);
      if (d.floorId && (d.track.alpha > 0 || was > 0)) this.onMove?.(id, d.floorId, d.track.x, d.track.z, d.track.alpha);
    }
    if (!this.flat) (this.viewer as Viewer3d | null)?.invalidate();
    if (changed) {
      this.shape();
      this.onChange?.();
    }
    if (moving) this.frame = requestAnimationFrame(this.tick);
  };

  // ---- drawing ----

  private attach(d: Dot): void {
    if (this.flat) this.attach2d(d);
    else this.attach3d(d);
  }

  private draw(d: Dot): void {
    if (d.floorId) this.attach(d);
  }

  /** How much of a floor shows (its fade while floors open and close). */
  private shownFloor(floorId: string | null): number {
    const v = this.viewer as Viewer3d | null;
    const fv = floorId ? v?.floorMap.get(floorId) : undefined;
    if (!v || !fv || !fv.group.visible) return 0;
    if (v.floorId && v.floorId !== floorId) return 0;
    return typeof fv.o === "number" ? Math.max(0, Math.min(1, fv.o)) : 1;
  }

  private geos(): [THREE.BufferGeometry, THREE.BufferGeometry] {
    const lib = this.lib!;
    if (!this.discGeo || !this.ringGeo) {
      const disc: number[] = [];
      const ring: number[] = [];
      const n = 40;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        const [c0, s0, c1, s1] = [Math.cos(a0), Math.sin(a0), Math.cos(a1), Math.sin(a1)];
        disc.push(0, 0, 0, c1, 0, s1, c0, 0, s0);
        // a unit ring, 5 % wide: scaled to the accuracy
        const r = 0.95;
        ring.push(c0 * r, 0, s0 * r, c1, 0, s1, c0, 0, s0, c0 * r, 0, s0 * r, c1 * r, 0, s1 * r, c1, 0, s1);
      }
      for (const [k, pos] of [
        ["disc", disc],
        ["ring", ring],
      ] as const) {
        const g = new lib.BufferGeometry();
        g.setAttribute("position", new lib.Float32BufferAttribute(pos, 3));
        if (k === "disc") this.discGeo = g;
        else this.ringGeo = g;
      }
    }
    return [this.discGeo!, this.ringGeo!];
  }

  private attach3d(d: Dot): void {
    const lib = this.lib;
    const v = this.viewer as Viewer3d | null;
    const parent = d.floorId ? v?.floorMap.get(d.floorId)?.group : undefined;
    if (!lib || !parent) return;
    if (!d.root3) {
      const [discGeo, ringGeo] = this.geos();
      const root = new lib.Group();
      root.name = "fp3d-person-dot";
      const mk = (geo: THREE.BufferGeometry, base: () => number, order: number, depth: boolean) => {
        const mat = new lib.MeshBasicMaterial({ transparent: true, depthWrite: false, side: lib.DoubleSide, forceSinglePass: true });
        mat.color.setRGB(d.rgb[0], d.rgb[1], d.rgb[2]);
        mat.depthTest = depth;
        const m = new lib.Mesh(geo, mat);
        m.frustumCulled = false;
        m.renderOrder = order;
        m.name = "fp3d-person-dot";
        m.onBeforeRender = () => {
          mat.opacity = base() * d.track.alpha * this.shownFloor(d.floorId);
        };
        root.add(m);
        return m;
      };
      // a faint fill as wide as the fix is unsure, its edge, and the dot itself (seen over a sofa it stands behind)
      d.halo = mk(discGeo, () => 0.1, 4, true);
      d.ring = mk(ringGeo, () => 0.7, 5, true);
      d.disc = mk(discGeo, () => 0.95, 7, false);
      d.disc.scale.set(DOT_R, 1, DOT_R);
      d.disc.position.y = Y_DOT;
      d.ring.position.y = d.halo.position.y = Y_RING;
      root.visible = false;
      d.root3 = root;
    }
    d.root3.parent?.remove(d.root3);
    parent.add(d.root3);
    d.parent3 = parent;
  }

  private attach2d(d: Dot): void {
    const host = (this.viewer as Viewer2d | null)?.overlay?.();
    if (!host) return;
    if (!d.g2) {
      const g = document.createElementNS(SVG, "g");
      g.setAttribute("class", "fp3d-p2d-person-dot");
      g.setAttribute("data-person", d.link.person);
      g.setAttribute("opacity", "0");
      const css = `rgb(${d.rgb.map((c) => Math.round(c * 255)).join(",")})`;
      const el = (tag: string, attrs: Record<string, string | number>) => {
        const e = document.createElementNS(SVG, tag);
        for (const k in attrs) e.setAttribute(k, String(attrs[k]));
        g.appendChild(e);
        return e;
      };
      const line = { "vector-effect": "non-scaling-stroke" };
      d.ring2 = el("circle", { "r": 1, "fill": css, "fill-opacity": 0.12, "stroke": css, "stroke-opacity": 0.7, "stroke-width": 1.5, ...line }) as SVGCircleElement;
      el("circle", { "r": DOT2_R, "fill": css, "stroke": "#fff", "stroke-width": 2, ...line });
      const st = this.hass?.states[d.link.person];
      const name = (st?.attributes.friendly_name as string | undefined) ?? d.link.person.slice(7);
      const t = el("text", { "x": 0, "y": 0, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 0.26, "font-weight": 700, "fill": "#101418", "font-family": "system-ui, sans-serif" });
      t.textContent = initials(name);
      const title = el("title", {});
      title.textContent = name;
      d.g2 = g;
    }
    d.g2.setAttribute("data-floor", d.floorId ?? "");
    host.g.appendChild(d.g2);
    d.g2.style.display = host.floorId === d.floorId ? "" : "none";
  }

  private place(d: Dot): void {
    const t = d.track;
    if (d.root3 && d.disc && d.ring && d.halo) {
      const on = t.alpha > 0.002;
      if (d.root3.visible !== on) d.root3.visible = on;
      if (on) {
        d.root3.position.set(t.x, 0, t.z);
        const r = d.accShown;
        d.ring.scale.set(r, 1, r);
        d.halo.scale.set(r, 1, r);
      }
    }
    if (d.g2 && d.ring2) {
      d.g2.setAttribute("transform", `translate(${t.x.toFixed(3)} ${t.z.toFixed(3)})`);
      // the ring shows round the dot even for a sharp radar fix
      d.ring2.setAttribute("r", Math.max(d.accShown, DOT2_R + 0.14).toFixed(3));
      if (d.shown2 !== t.alpha && (Math.abs(d.shown2 - t.alpha) > 0.02 || t.alpha === 0 || t.alpha === 1)) {
        d.shown2 = t.alpha;
        d.g2.setAttribute("opacity", t.alpha.toFixed(2));
      }
    }
  }

  private undrawDot(d: Dot): void {
    if (d.root3) {
      d.root3.parent?.remove(d.root3);
      d.root3.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) (m.material as THREE.Material).dispose();
      });
    }
    d.g2?.remove();
    d.root3 = d.parent3 = d.disc = d.ring = d.halo = undefined;
    d.g2 = d.ring2 = undefined;
    d.shown2 = -1;
  }

  private undraw(): void {
    for (const d of this.dots.values()) this.undrawDot(d);
    this.discGeo?.dispose();
    this.ringGeo?.dispose();
    this.discGeo = this.ringGeo = null;
    if (!this.flat) (this.viewer as Viewer3d | null)?.invalidate();
  }

  dispose(): void {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.undraw();
    this.dots.clear();
  }
}

/** Starts the layer (the 3D view calls this once the chunk is there). */
export const startPersonDots = (ctx: DotsContext): PersonDotsLayer => new PersonDotsLayer(ctx);
