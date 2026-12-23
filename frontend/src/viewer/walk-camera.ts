// Walking through the house at eye height: a tap on the floor walks there (around walls, through doors), dragging looks
// around, keys and a stick move. The camera of Home 3D's 3D view is this one's while the walk is on. Part of the walk's lazy
// chunk (components/walk-view.ts); where one can walk is walk.ts's.
import { stairLinks, type Link, type StairWay } from "../geometry/stair-links.ts";
import { centroid, type Floor, type Furniture, type Room, type Vec2 } from "../model.ts";
import type { FloorMap } from "./walk.ts";
import { placeAt } from "./walk-place.ts";
import { lineAt, nextFloor, stairLength, stairSpot } from "./walk-stairs.ts";

export const EYE = 1.62;

type Move = "forward" | "back" | "left" | "right" | "turnLeft" | "turnRight";

/**
 * The walk's keys by their place on the keyboard (`KeyboardEvent.code`), not by the letter on them: W A S D is Z Q S D on a
 * French keyboard, and a Hebrew, Greek or Cyrillic one has none of these letters (#765).
 */
const KEYS: Readonly<Record<string, Move>> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  KeyD: "right",
  KeyQ: "turnLeft",
  ArrowLeft: "turnLeft",
  KeyE: "turnRight",
  ArrowRight: "turnRight",
};

/** A key press's place on the keyboard; a remote or an on-screen keyboard that sends none: by the key. */
const place = (e: KeyboardEvent): string => e.code || (e.key.length === 1 ? `Key${e.key.toUpperCase()}` : e.key);

/** Walking, and with Shift (m/s); how quickly one gets up to it and stops (s). */
const PACE = 1.5;
const FAST = 2.8;
const EASE = 0.1;
/** How far a moved mouse turns the view (radians per pixel), and how far up and down one can look. */
const TURN = 0.0022;
const LOOK: readonly [number, number] = [-1, 0.8];
/** From how far a doorway helps one through (m). */
const DOOR = 1;

/** How far from the line of the steps one may stand on them, and how close to a foot or top one steps on (#270). */
const STAIR_HALF = 0.5;
const STAIR_ENTRY = 0.45;
/** How long one is on the way to another floor without a stair (s), and that way's pace: from rest to rest (#769). */
const LIFT = 1.1;
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Less motion asked for: no gliding, at the pace at once. */
const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// ------------------------------------------------------------------ the camera

/** The parts of Home 3D's viewer the walk takes over (private there, reached at run time). */
interface ViewerInternals {
  camera: { position: { set(x: number, y: number, z: number): void; x: number; y: number; z: number }; lookAt(x: number, y: number, z: number): void; fov: number; near: number; updateProjectionMatrix(): void; aspect: number };
  controls: { update(now: number): boolean; view: { target: { x: number; y: number; z: number; set(x: number, y: number, z: number): void }; radius: number; theta: number; phi: number } };
  floorMap: Map<string, { y: number; floor: Floor; mask: { standing: { value: number }; glass: { value: number } } }>;
  floors: { mask: { standing: { value: number }; glass: { value: number } } }[];
  labels: HTMLElement;
  renderer: { domElement: HTMLCanvasElement };
  invalidate(): void;
  updateWalls(): void;
  /** Called when the viewer builds new controls (a quality change): the walk takes the camera again (#200). */
  onControls?: (() => void) | null;
}

type Size = Pick<DOMRect, "width" | "height">;

export interface WalkState {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
}

export class WalkCamera {
  state: WalkState;
  private path: Vec2[] = [];
  /** The keys held down, by their place. */
  private keys = new Set<string>();
  private stick: { x: number; y: number } | null = null;
  /** Shift is held: faster. */
  private fast = false;
  /** How fast one goes ahead and to the right now (m/s). */
  private go: Vec2 = [0, 0];
  /** The mouse is caught (#768): a click counts in the middle of the picture, and walking to a place leaves the view alone. */
  caught = false;
  private raf = 0;
  private last = 0;
  private origUpdate: ViewerInternals["controls"]["update"];
  private origWalls: () => void;
  private origFov: number;
  private origNear: number;
  private onRoom: (room: Room | null) => void;
  /** Whether a key press is for the walk (a dialog, a text field and an open window keep theirs). */
  private mine: (e: KeyboardEvent) => boolean;
  /** A tap at a point of the 3D view: true when a device took it (#767); else one walks to the floor there. */
  private onTap: (x: number, y: number) => boolean;
  private roomId: string | null = null;
  /** The floor to show; `stairs`: on the steps, where the floors below must show whole too (#312). */
  private onFloor: ((floor: Floor, stairs: boolean) => void) | null;
  private links: Link[];
  /** On a stair (#270): its way, whether bound upwards, and the arc length reached. */
  private climb: { link: Link; up: boolean; s: number; len: number; armed: boolean; dir: 1 | -1 } | null = null;
  /** On the way to another floor without a stair (#769). */
  private ride: { t: number; from: [number, number, number]; to: [number, number, number]; map: FloorMap; turn: number } | null = null;
  /** The eye's height above the floor of the map, above the usual eye height (on the steps). */
  private lift = 0;
  /** A stair just left at its far end: not taken again until one has stepped away. */
  private skipLink: Link | null = null;
  private listeners: [EventTarget, string, EventListener, boolean][] = [];
  /** Turning toward the walking direction while a path is followed. */
  private turnTo: number | null = null;

  private readonly v: ViewerInternals;
  map: FloorMap;
  private readonly surface: HTMLElement;

  constructor(v: ViewerInternals, map: FloorMap, surface: HTMLElement, opts: { onRoom: (room: Room | null) => void; stairWay?: (f: Furniture) => StairWay | null; room?: Room; start?: WalkState; onFloor?: (floor: Floor, stairs: boolean) => void; mine?: (e: KeyboardEvent) => boolean; onTap?: (x: number, y: number) => boolean }) {
    this.v = v;
    this.map = map;
    this.surface = surface;
    this.onRoom = opts.onRoom;
    this.onFloor = opts.onFloor ?? null;
    this.mine = opts.mine ?? (() => true);
    this.onTap = opts.onTap ?? (() => false);
    this.links = stairLinks(map.building, opts.stairWay);
    this.state = { ...(opts.start ?? this.first(opts.room)) };
    this.origUpdate = v.controls.update;
    this.origWalls = v.updateWalls;
    this.origFov = v.camera.fov;
    this.origNear = v.camera.near;
    // Home 3D's frame calls these: the walk owns the camera, walls stand whole and opaque
    v.controls.update = () => this.apply();
    v.onControls = () => {
      v.controls.update = () => this.apply();
    };
    v.updateWalls = () => {
      for (const fv of v.floors) {
        fv.mask.standing.value = 0xffff;
        fv.mask.glass.value = 0;
      }
    };
    v.camera.fov = 72;
    v.camera.near = 0.05;
    v.camera.updateProjectionMatrix();
    v.labels.style.visibility = "hidden";
    this.bind();
    this.reportRoom();
    v.invalidate();
  }

  /** Where a walk begins: in the chosen room, else in the one of the map's start, where one sees the most of it. */
  private first(chosen?: Room): WalkState {
    const st = this.map.start();
    const room = chosen ?? this.map.roomAt(st.p);
    const { p, yaw } = room ? placeAt(this.map, chosen ? centroid(room.points) : st.p, { room, holes: this.holes(this.map.floor) }) : st;
    return { x: p[0], z: p[1], yaw, pitch: -0.05 };
  }

  /** The stairs that come up through a floor, by their lines. */
  private holes(floor: Floor) {
    return this.links.filter((l) => l.upper === floor.id).map((l) => l.pts);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    for (const [t, type, fn, capture] of this.listeners) t.removeEventListener(type, fn, capture);
    this.v.onControls = null;
    this.v.controls.update = this.origUpdate;
    this.v.updateWalls = this.origWalls;
    this.v.camera.fov = this.origFov;
    this.v.camera.near = this.origNear;
    this.v.camera.updateProjectionMatrix();
    this.v.labels.style.visibility = "";
    this.v.invalidate();
  }

  private floorY(): number {
    const fv = this.v.floorMap.get(this.map.floor.id);
    return (fv ? fv.floor.elevation + fv.y : this.map.floor.elevation) + EYE + this.lift;
  }

  /** Sets the camera (called by the viewer's frame); true while it still moves. */
  private apply(): boolean {
    const { x, z, yaw, pitch } = this.state;
    const y = this.floorY();
    const cp = Math.cos(pitch);
    this.v.camera.position.set(x, y, z);
    this.v.camera.lookAt(x + Math.cos(yaw) * cp, y + Math.sin(pitch), z + Math.sin(yaw) * cp);
    // keep the orbit view near the walker, so leaving the walk flies out from here
    this.v.controls.view.target.set(x, y - EYE, z);
    return false;
  }

  /** Walk to a point on the floor (through doors when needed). */
  goTo(p: Vec2): boolean {
    if (this.climb || this.ride) return false;
    const path = this.map.path([this.state.x, this.state.z], this.map.freeNear(p));
    if (!path) return false;
    this.path = path;
    this.kick();
    return true;
  }

  goToRoom(room: Room): boolean {
    return this.goTo(centroid(room.points));
  }

  /** The floor above (1) or below (-1) that one can go to; on the steps those are their two ends. */
  floorBy(by: 1 | -1): Floor | null {
    if (this.ride) return null;
    const { floor, building } = this.map;
    if (this.climb && by < 0) return floor;
    return nextFloor(building, floor, by);
  }

  /** A floor up or down without a stair (#769): at the same spot if one can stand there. Less motion: at once. */
  changeFloor(by: 1 | -1): boolean {
    const floor = this.floorBy(by);
    if (!floor) return false;
    const s = this.state;
    const map = this.map.on(floor);
    const { p: at, yaw } = placeAt(map, [s.x, s.z], { holes: this.holes(floor), wish: s.yaw });
    const up = floor.elevation - this.map.floor.elevation;
    // on the way one turns to look into the room, the short way round
    const turn = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw));
    this.ride = { t: 0, from: [s.x, this.lift, s.z], to: [at[0], up, at[1]], map, turn };
    this.climb = null;
    this.path = [];
    this.turnTo = null;
    this.go = [0, 0];
    if (still()) {
      s.yaw += turn;
      this.arrive();
    } else this.onFloor?.(up < 0 ? this.map.floor : floor, true);
    this.kick();
    return true;
  }

  private arrive(): void {
    const { to, map } = this.ride!;
    this.ride = null;
    [this.state.x, this.state.z] = [to[0], to[2]];
    this.map = map;
    this.lift = 0;
    // beside a stair's top one does not go straight down it
    this.skipLink = this.links.find((l) => [l.pts[0], l.pts[l.pts.length - 1]].some((q) => Math.hypot(q[0] - to[0], q[2] - to[2]) < 0.9)) ?? null;
    this.roomId = null;
    this.onFloor?.(map.floor, false);
    this.reportRoom();
  }

  /** Whether one walks or turns right now. */
  get moving(): boolean {
    return this.raf !== 0;
  }

  /** Turns the view as far as the caught mouse moved (px). */
  look(dx: number, dy: number): void {
    const s = this.state;
    s.yaw += dx * TURN;
    s.pitch = Math.max(LOOK[0], Math.min(LOOK[1], s.pitch - dy * TURN));
    this.turnTo = null;
    this.v.invalidate();
  }

  private kick(): void {
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame((t) => this.tick(t));
    }
    this.v.invalidate();
  }

  private tick(now: number): void {
    this.raf = 0;
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    let moving = false;
    const s = this.state;
    if (this.ride) {
      const r = this.ride;
      const before = smooth(r.t / LIFT);
      r.t = Math.min(LIFT, r.t + dt);
      const k = smooth(r.t / LIFT);
      // (added to the view, so that a caught mouse can look around meanwhile)
      s.yaw += r.turn * (k - before);
      const at = (i: number) => r.from[i] + (r.to[i] - r.from[i]) * k;
      [s.x, this.lift, s.z] = [at(0), at(1), at(2)];
      if (r.t >= LIFT) this.arrive();
      this.v.invalidate();
      this.raf = requestAnimationFrame((t) => this.tick(t));
      return;
    }
    // keys and stick: forward/back and sideways relative to the view
    let fwd = 0;
    let side = 0;
    let turn = 0;
    const held = new Set([...this.keys].map((k) => KEYS[k]));
    if (held.has("forward")) fwd += 1;
    if (held.has("back")) fwd -= 1;
    if (held.has("left")) side -= 1;
    if (held.has("right")) side += 1;
    if (held.has("turnLeft")) turn -= 1;
    if (held.has("turnRight")) turn += 1;
    if (this.stick) {
      fwd += -this.stick.y;
      turn += this.stick.x * 0.9;
    }
    if (turn) {
      s.yaw += turn * 1.6 * dt;
      moving = true;
    }
    // up to the pace and down from it, never at once; ahead and to the side together are no faster
    // on the steps the pace is the one along the slope: the steeper, the slower one gets ahead
    const steep = this.climb ? Math.hypot(1, lineAt(this.climb.link.pts, this.climb.s).slope) : 1;
    const n = (Math.max(1, Math.hypot(fwd, side)) * steep) / (this.fast ? FAST : PACE);
    const k = still() ? 1 : 1 - Math.exp(-dt / EASE);
    this.go = [this.go[0] + (fwd / n - this.go[0]) * k, this.go[1] + (side / n - this.go[1]) * k];
    if (!fwd && !side && (this.path.length || Math.hypot(this.go[0], this.go[1]) < 0.03)) this.go = [0, 0];
    const [ahead, right] = this.go;
    if (ahead || right) {
      this.path = [];
      this.turnTo = null;
      this.move((Math.cos(s.yaw) * ahead - Math.sin(s.yaw) * right) * dt, (Math.sin(s.yaw) * ahead + Math.cos(s.yaw) * right) * dt);
      moving = true;
    } else if (this.path.length) {
      const [tx, tz] = this.path[0];
      const dx = tx - s.x;
      const dz = tz - s.z;
      const d = Math.hypot(dx, dz);
      const step = 1.4 * dt;
      if (d <= step) {
        s.x = tx;
        s.z = tz;
        this.path.shift();
      } else {
        s.x += (dx / d) * step;
        s.z += (dz / d) * step;
        if (!this.caught) this.turnTo = Math.atan2(dz, dx);
      }
      moving = true;
    }
    if (this.turnTo !== null) {
      let d = this.turnTo - s.yaw;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      if (Math.abs(d) < 0.01) this.turnTo = null;
      else {
        s.yaw += d * Math.min(1, dt * 4);
        moving = true;
      }
      if (!this.path.length && Math.abs(d) < 0.05) this.turnTo = null;
    }
    if (moving) this.stairs();
    this.reportRoom();
    this.v.invalidate();
    if (moving || this.keys.size || this.stick) this.raf = requestAnimationFrame((t) => this.tick(t));
  }

  private move(dx: number, dz: number): void {
    const s = this.state;
    const p: Vec2 = [s.x + dx, s.z + dz];
    if (this.free(p)) {
      s.x = p[0];
      s.z = p[1];
      return;
    }
    if (this.climb ? this.follow(dx, dz) : this.doorway(dx, dz)) return;
    // slide along the wall
    if (this.free([s.x + dx, s.z])) s.x += dx;
    else if (this.free([s.x, s.z + dz])) s.z += dz;
  }

  /**
   * Stopped by the frame of a door one walks at: a step to the side, towards its middle, instead of standing still
   * (after a proposal by Sven30000 for NeonPlan 3D, MIT).
   */
  private doorway(dx: number, dz: number): boolean {
    const s = this.state;
    const step = Math.hypot(dx, dz);
    for (const { centre: c, p, w } of this.map.doors) {
      if (Math.hypot(c[0] - s.x, c[1] - s.z) > DOOR + w / 2) continue;
      // through the door, and how far to the side of its middle one is
      const len = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) || 1;
      const n: Vec2 = [(p[1][0] - p[0][0]) / len, (p[1][1] - p[0][1]) / len];
      const before = (c[0] - s.x) * n[0] + (c[1] - s.z) * n[1];
      const off = (s.z - c[1]) * n[0] - (s.x - c[0]) * n[1];
      if (Math.abs(before) > DOOR || Math.abs(off) > w / 2 + 0.2 || (dx * n[0] + dz * n[1]) * Math.sign(before) < step * 0.6) continue;
      const d = Math.sign(off) * Math.min(Math.abs(off), step);
      const to: Vec2 = [s.x + n[1] * d, s.z - n[0] * d];
      if (!this.free(to)) continue;
      [s.x, s.z] = to;
      return true;
    }
    return false;
  }

  /** At the side of a stair one walks on: along its line, round a turn or up a spiral, and the view turns with it (#769). */
  private follow(dx: number, dz: number): boolean {
    const c = this.climb!;
    const s = this.state;
    const step = Math.hypot(dx, dz);
    if (step < 1e-6) return false;
    const here = lineAt(c.link.pts, c.s);
    const along = (dx * here.dir[0] + dz * here.dir[1]) / step;
    const way = Math.abs(along) > 0.2 ? (Math.sign(along) as 1 | -1) : c.dir;
    const ahead = lineAt(c.link.pts, Math.max(0, Math.min(c.len, c.s + way * 0.7)));
    // straight at the side of a straight flight: one stands
    if (Math.abs(along) <= 0.2 && ahead.dir[0] * here.dir[0] + ahead.dir[1] * here.dir[1] > 0.94) return false;
    const at = lineAt(c.link.pts, Math.max(0, Math.min(c.len, c.s + way * step)));
    // back towards the line no faster than one walks
    const side: Vec2 = [s.x - here.p[0], s.z - here.p[1]];
    const d = Math.hypot(side[0], side[1]);
    const keep = d > step ? (d - step) / d : 0;
    [s.x, s.z] = [at.p[0] + side[0] * keep, at.p[1] + side[1] * keep];
    if (this.go[0] > 0 && !this.caught) {
      const turn = Math.atan2(ahead.dir[1] * way, ahead.dir[0] * way) - s.yaw;
      // as one turns while walking: no faster than round the inside of a narrow stair
      const most = step * 2.4;
      s.yaw += Math.max(-most, Math.min(most, Math.atan2(Math.sin(turn), Math.cos(turn)) * step * 3));
    }
    return true;
  }

  /** Whether one may stand at p: clear of walls, and on the steps only on the steps (their ends excepted). */
  private free(p: Vec2): boolean {
    const c = this.climb;
    if (!c) return !this.map.blocked(p);
    const at = stairSpot(c.link.pts, p, c.s);
    // close to the line of the steps the steps decide: a lower-floor wall under the top step (the end of the hall
    // below the landing) would stop one short of the top
    if (at.dist <= STAIR_HALF * 0.6) return true;
    if (this.map.blocked(p)) return false;
    return at.dist <= STAIR_HALF || at.s < 0.15 || at.s > c.len - 0.15;
  }

  /** Walking onto a stair takes you up or down it; reaching its top or bottom switches the floor (#270). */
  private stairs(): void {
    const s = this.state;
    const p: Vec2 = [s.x, s.z];
    const c = this.climb;
    if (!c) {
      if (this.skipLink) {
        const e = this.skipLink.pts;
        const far = Math.min(Math.hypot(p[0] - e[0][0], p[1] - e[0][2]), Math.hypot(p[0] - e[e.length - 1][0], p[1] - e[e.length - 1][2]));
        if (far > 0.9) this.skipLink = null;
      }
      for (const link of this.links) {
        if (link === this.skipLink) continue;
        const pts = link.pts;
        const foot = pts[0];
        const top = pts[pts.length - 1];
        const up = link.lower === this.map.floor.id && Math.hypot(p[0] - foot[0], p[1] - foot[2]) < STAIR_ENTRY;
        const down = link.upper === this.map.floor.id && Math.hypot(p[0] - top[0], p[1] - top[2]) < STAIR_ENTRY;
        if (!up && !down) continue;
        const lower = this.map.building.floors.find((f) => f.id === link.lower);
        const upper = this.map.building.floors.find((f) => f.id === link.upper);
        if (!lower || !upper) continue;
        // the steps belong to the lower floor: its walls apply on them, and both floors show
        if (down) {
          this.map = this.map.on(lower);
          this.lift = top[1];
        }
        this.climb = { link, up, s: up ? 0 : stairLength(pts), len: stairLength(pts), armed: false, dir: up ? 1 : -1 };
        this.onFloor?.(upper, true);
        this.path = [];
        return;
      }
      return;
    }
    const at = stairSpot(c.link.pts, p, c.s);
    if (Math.abs(at.s - c.s) > 1e-4) c.dir = at.s > c.s ? 1 : -1;
    c.s = at.s;
    this.lift = at.h;
    // the ends count only once one has gone some way along (stepping on is not stepping off)
    if (at.s > 0.4 && at.s < c.len - 0.4) c.armed = true;
    if (at.s >= c.len - 0.05 && (c.up || c.armed) && at.dist < STAIR_HALF + 0.2) {
      // off the top: onto the upper floor, at the same spot (the nearest free floor when a wall stands there)
      const upper = this.map.building.floors.find((f) => f.id === c.link.upper);
      if (!upper) return;
      this.map = this.map.on(upper);
      const f = this.map.freeNear(p);
      s.x = f[0];
      s.z = f[1];
      this.lift = 0;
      this.climb = null;
      this.skipLink = c.link;
      this.onFloor?.(upper, false);
      this.path = [];
      this.roomId = null;
    } else if (at.s <= 0.05 && (!c.up || c.armed)) {
      // back at the bottom: on the lower floor again
      const lower = this.map.building.floors.find((f) => f.id === c.link.lower);
      this.lift = 0;
      this.climb = null;
      this.skipLink = c.link;
      if (lower) this.onFloor?.(lower, false);
      this.path = [];
    }
  }

  private reportRoom(): void {
    const room = this.map.roomAt([this.state.x, this.state.z]);
    const id = room?.id ?? null;
    if (id !== this.roomId) {
      this.roomId = id;
      this.onRoom(room);
    }
  }

  setStick(v: { x: number; y: number } | null): void {
    this.stick = v;
    this.kick();
  }

  /** A tap or click at a point of the 3D view: the device there, else a walk to the floor there. */
  private tapAt(x: number, y: number, rect: Size): void {
    if (this.onTap(x, y)) return;
    const p = this.floorPoint(x, y, rect);
    if (p && this.map.roomAt(p)) this.goTo(p);
  }

  /** Point on the floor under a point of the 3D view (null above the horizon). */
  private floorPoint(px: number, py: number, rect: Size): Vec2 | null {
    const nx = (px / rect.width) * 2 - 1;
    const ny = 1 - (py / rect.height) * 2;
    const { yaw, pitch, x, z } = this.state;
    const fov = (this.v.camera.fov * Math.PI) / 180;
    const th = Math.tan(fov / 2);
    const aspect = rect.width / rect.height;
    // camera basis: forward f, right r, up u
    const cp = Math.cos(pitch);
    const f = [Math.cos(yaw) * cp, Math.sin(pitch), Math.sin(yaw) * cp];
    const r = [-Math.sin(yaw), 0, Math.cos(yaw)];
    const u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    // u points down with this cross order; flip it
    const up = [-u[0], -u[1], -u[2]];
    const dir = [f[0] + r[0] * nx * th * aspect + up[0] * ny * th, f[1] + r[1] * nx * th * aspect + up[1] * ny * th, f[2] + r[2] * nx * th * aspect + up[2] * ny * th];
    if (dir[1] >= -0.02) return null;
    const t = EYE / -dir[1];
    return [x + dir[0] * t, z + dir[2] * t];
  }

  private bind(): void {
    const on = (t: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(type, fn as EventListener, opts);
      this.listeners.push([t, type, fn as EventListener, !!opts?.capture]);
    };
    let drag: { x: number; y: number; moved: boolean; id: number } | null = null;
    on(this.surface, "pointerdown", (e: PointerEvent) => {
      if (drag || (this.caught && e.pointerType === "mouse")) return;
      drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
      this.surface.setPointerCapture?.(e.pointerId);
    });
    on(this.surface, "pointermove", (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
      // drag the world: moving right turns the view left (like grabbing the scene)
      const k = (this.v.camera.fov * Math.PI) / 180 / this.surface.clientHeight;
      this.state.yaw -= dx * k * 1.1;
      this.state.pitch = Math.max(LOOK[0], Math.min(LOOK[1], this.state.pitch + dy * k * 1.1));
      this.turnTo = null;
      this.v.invalidate();
    });
    const up = (e: PointerEvent) => {
      // a caught mouse has no place on the picture: its click is for the middle
      if (this.caught && e.pointerType === "mouse") {
        const { width, height } = this.v.renderer.domElement.getBoundingClientRect();
        if (!e.button) this.tapAt(width / 2, height / 2, { width, height });
        return;
      }
      if (!drag || e.pointerId !== drag.id) return;
      const tap = !drag.moved;
      drag = null;
      if (tap && !e.button) {
        // (the picture, not the surface: that ends above a bottom bar)
        const rect = this.v.renderer.domElement.getBoundingClientRect();
        this.tapAt(e.clientX - rect.left, e.clientY - rect.top, rect);
      }
    };
    on(this.surface, "pointerup", up);
    // a tap's click comes after it: it would land on the question or the window that the tap has just opened (#767)
    on(this.surface, "touchend", (e: TouchEvent) => e.cancelable && e.preventDefault(), { passive: false });
    on(this.surface, "pointercancel", () => (drag = null));
    on(
      this.surface,
      "wheel",
      (e: WheelEvent) => {
        e.preventDefault();
        if (this.ride) return;
        const s = this.state;
        const step = Math.max(-0.6, Math.min(0.6, -e.deltaY / 300));
        this.path = [];
        this.move(Math.cos(s.yaw) * step, Math.sin(s.yaw) * step);
        this.reportRoom();
        this.v.invalidate();
      },
      { passive: false },
    );
    // the walk's keys come first: the page's own shortcuts on W, A, S, D … stay quiet while walking
    // (caught on the way down, before anything else hears them)
    on(
      window,
      "keydown",
      (e: KeyboardEvent) => {
        this.fast = e.shiftKey;
        if (!KEYS[place(e)] || e.ctrlKey || e.metaKey || e.altKey) return;
        // a dialog opened, or one types: the key is not the walk's, and one that was held down stops
        if (!this.mine(e)) return this.keys.clear();
        e.preventDefault();
        e.stopImmediatePropagation();
        this.keys.add(place(e));
        this.kick();
      },
      { capture: true },
    );
    on(
      window,
      "keyup",
      (e: KeyboardEvent) => {
        this.fast = e.shiftKey;
        if (this.keys.delete(place(e))) e.stopImmediatePropagation();
      },
      { capture: true },
    );
    on(window, "blur", () => this.keys.clear());
  }
}
