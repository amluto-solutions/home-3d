// "Find the rooms" (#716): the walls of the floor's template picture become a proposal of rooms over the plan, each to
// be taken or left; adding them is one step of Undo. A chunk of its own (lazy.ts), loaded when the button is pressed;
// the reading itself runs in a worker (find-rooms/worker.ts). The editor holds the running search in `_find`.

import { html, nothing, svg } from "lit";
import { findInWorker, type Finding } from "../../find-rooms/client.ts";
import type { FindResult, Problem } from "../../find-rooms/find.ts";
import { insideOf } from "../../find-rooms/sides.ts";
import { alongAxes, fromMiddle, middleOfPicture, noScaleYet, oddScale, placed, turnedBy } from "../../find-rooms/place.ts";
import { bounds, polygonArea, uid, type Background, type Floor, type Vec2 } from "../../model.ts";
import { formatNumber } from "../../i18n.ts";
import type { Fp3dEditor } from "../editor.ts";

/** More pixels than this tell the search nothing. */
const MOST_PIXELS = 3e6;

type Stage = { at: "scale" } | { at: "busy"; part: number } | { at: "problem"; problem: Problem | "taken" | "failed" } | { at: "found" };

export class FindRooms {
  private readonly ed: Fp3dEditor;
  private readonly floorId: string;
  private readonly bg: Background;
  /** The floor's rooms as they were: with others drawn since, the proposal no longer fits. */
  private readonly rooms: Floor["rooms"];
  private stage: Stage = { at: "scale" };
  private finding: Finding | null = null;
  private result: FindResult | null = null;
  private left = new Set<number>();
  private walls = true;
  private ended = false;
  private seen: Floor["rooms"];
  private same = true;

  constructor(ed: Fp3dEditor, floor: Floor, bg: Background) {
    this.ed = ed;
    this.floorId = floor.id;
    this.bg = bg;
    this.rooms = this.seen = floor.rooms;
    if (!noScaleYet(bg, floor.rooms.map((r) => r.points)) || ed._bgFirst?.image === bg.image_id) void this.search();
  }

  /** Still about the floor, the picture and the rooms it was started with, and nothing else is being worked on. */
  get live(): boolean {
    const { ed, bg } = this;
    const floor = ed.floor;
    const now = floor?.background;
    return (
      !this.ended &&
      ed._tool === "select" &&
      !ed._roomId &&
      floor?.id === this.floorId &&
      this.sameRooms(floor.rooms) &&
      now?.image_id === bg.image_id &&
      now.width === bg.width &&
      (now.rotation ?? 0) === (bg.rotation ?? 0)
    );
  }

  /** Every change makes the plan anew, so the outlines themselves are compared, once for each plan. */
  private sameRooms(rooms: Floor["rooms"]): boolean {
    if (rooms !== this.seen) {
      const points = (list: Floor["rooms"]) => JSON.stringify(list.map((r) => r.points));
      this.same = points(rooms) === points(this.rooms);
      this.seen = rooms;
    }
    return this.same;
  }

  end(): void {
    this.ended = true;
    this.finding?.stop();
    this.ed._find = null;
  }

  /** Reading, or asking which rooms to take: the picture's other tools and the plan's taps wait. */
  get alone(): boolean {
    return (this.stage.at === "busy" || this.stage.at === "found") && this.live;
  }

  private show(stage: Stage): void {
    this.stage = stage;
    this.ed.requestUpdate();
  }

  private middle(): Vec2 {
    const bg = this.ed.floor?.background ?? this.bg;
    return middleOfPicture(bg, this.ed._images[bg.image_id]?.aspect ?? 1);
  }

  async search(): Promise<void> {
    this.show({ at: "busy", part: 0 });
    try {
      const img = this.ed._images[this.bg.image_id];
      const el = await this.ed.bgPicture(img!.url);
      const k = Math.min(1, Math.sqrt(MOST_PIXELS / (el.naturalWidth * el.naturalHeight)));
      const canvas = document.createElement("canvas");
      const w = (canvas.width = Math.max(1, Math.round(el.naturalWidth * k)));
      const h = (canvas.height = Math.max(1, Math.round(el.naturalHeight * k)));
      const ctx = canvas.getContext("2d")!;
      // what is see-through in a picture is its paper
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(el, 0, 0, w, h);
      const { data } = ctx.getImageData(0, 0, w, h);
      if (this.ended) return;
      const c = this.middle();
      const drawn = this.rooms.map((r) => fromMiddle(r.points, c));
      this.finding = findInWorker({ picture: { data, width: w, height: h, scale: this.bg.width / w }, rotation: this.bg.rotation ?? 0, drawn, square: alongAxes(drawn) }, (part) => this.stage.at === "busy" && this.show({ at: "busy", part }));
      this.result = await this.finding.done;
      if (this.ended) return;
      const { rooms, taken, problem } = this.result;
      if (rooms.length && this.live) this.look();
      this.show(rooms.length ? { at: "found" } : { at: "problem", problem: problem ?? (taken ? "taken" : "open") });
      await this.ed.updateComplete;
      this.ed.renderRoot.querySelector("[data-find]")?.scrollIntoView({ block: "start" });
    } catch (err) {
      console.error("Home 3D: the rooms in the picture could not be read", err);
      this.show({ at: "problem", problem: "failed" });
    }
  }

  /** Brings all rooms found into view: they are to be compared with the picture. */
  private look(): void {
    const { w } = this.ed._size;
    // on a phone the details sheet lies over the lower part of the plan
    const sheet = this.ed.renderRoot.querySelector<HTMLElement>(".fp3d-sheet")?.offsetHeight ?? 0;
    const h = Math.max(this.ed._size.h * 0.3, this.ed._size.h - sheet);
    const b = bounds(this.shown().flat());
    const scale = Math.max(8, Math.min(400, w / (b.x1 - b.x0 + 3), h / (b.z1 - b.z0 + 3)));
    this.ed._view = { scale, ox: w / 2 - ((b.x0 + b.x1) / 2) * scale, oy: h / 2 - ((b.z0 + b.z1) / 2) * scale };
  }

  /** Takes a room or leaves it. */
  private flip(i: number): void {
    if (!this.left.delete(i)) this.left.add(i);
    this.ed.requestUpdate();
  }

  /** A tap in the plan (metres): on a proposed room it takes or leaves it. */
  tap(world: Vec2): void {
    if (this.stage.at !== "found" || !this.result) return;
    const i = this.shown().findIndex((r) => insideOf(world, r));
    if (i >= 0) this.flip(i);
  }

  hint(): string {
    return this.ed.t(this.stage.at === "found" ? "find_rooms_tap" : "find_rooms_busy");
  }

  /** The proposal as it lies on the picture now (a picture that leans is turned only when the rooms are added). */
  private shown(): Vec2[][] {
    const { rooms, lean } = this.result!;
    return rooms.map((r) => placed(r, this.middle(), lean));
  }

  private name = (i: number) => this.ed.t("new_room", { n: this.rooms.length + i + 1 });

  /** No room anywhere in the home yet: the walls can take the picture's thickness. */
  private wallsOf(): { inner: number; outer: number } | null {
    const { inner, outer } = this.result!;
    const at = (v: number) => Math.round(Math.min(1, Math.max(0.02, v)) * 100) / 100;
    return inner && outer && this.ed._doc.floors.every((f) => !f.rooms.length) ? { inner: at(inner), outer: at(outer) } : null;
  }

  add(): void {
    const { ed, left } = this;
    const { rooms, lean } = this.result!;
    if (!ed.isEditor || !this.live) return;
    const c = this.middle();
    const walls = this.walls ? this.wallsOf() : null;
    const made = rooms.flatMap((r, i) => (left.has(i) ? [] : [{ id: uid("room"), name: this.name(i), area_id: null, points: placed(r, c), floor_material: "wood" as const }]));
    this.end();
    ed.change((doc, floor) => {
      floor.rooms.push(...made);
      if (lean && floor.background) floor.background.rotation = turnedBy(floor.background.rotation, -lean);
      if (walls) {
        doc.settings.wall_interior = walls.inner;
        doc.settings.wall_exterior = walls.outer;
      }
    });
    ed._notice = ed.t("find_rooms_added", { n: made.length });
  }

  /** The rooms over the plan: filled the ones to be taken, dashed the ones left. */
  plan() {
    if (this.stage.at !== "found" || !this.live) return nothing;
    const { ed } = this;
    return svg`<g style="cursor:pointer">${this.shown().map((r, i) => {
      const off = this.left.has(i);
      const pts = r.map((p) => ed.toScreen(p));
      // in the corner at the top left, where the picture has no name
      const [cx, cy] = pts.reduce((a, b) => (b[0] + b[1] < a[0] + a[1] ? b : a));
      const [x, y] = [cx + 20, cy + 20];
      const ink = off ? "var(--fp3d-muted)" : "var(--fp3d-accent)";
      return svg`<polygon points=${pts.map((p) => p.join(",")).join(" ")} style="fill:${ink};fill-opacity:${off ? 0.06 : 0.24};stroke:${ink};stroke-width:2.5;stroke-dasharray:${off ? "5 5" : "none"};stroke-linejoin:round" />
        <g style="opacity:${off ? 0.55 : 1}"><circle cx=${x} cy=${y} r="13" style="fill:var(--fp3d-chrome-solid);stroke:${ink};stroke-width:2" />
        <text x=${x} y=${y + 4.5} text-anchor="middle" style="font:600 13px var(--fp3d-font);fill:var(--fp3d-text)">${this.rooms.length + i + 1}</text></g>`;
    })}</g>`;
  }

  /** In the template's section of the side panel, in place of the button. */
  panel() {
    const { ed, stage } = this;
    const t = ed.t.bind(ed);
    const cancel = (key: "cancel" | "close" = "cancel") => html`<button class="fp3d-btn" @click=${() => this.end()}>${t(key)}</button>`;
    const say = (text: string) => html`<p class="fp3d-sub fp3d-wide" role="status">${text}</p>`;
    if (stage.at === "scale")
      return html`${say(t("find_rooms_scale"))}
        <button
          class="fp3d-btn fp3d-primary"
          @click=${() => {
            this.end();
            ed._bgEdit = false;
            ed._bgRuler = [];
          }}
        >
          ${t("bg_ruler")}
        </button>
        <button class="fp3d-btn" @click=${() => void this.search()}>${t("find_rooms_scale_ok")}</button>`;
    if (stage.at === "busy")
      return html`${say(t("find_rooms_busy"))}
        <progress class="fp3d-wide" max="1" .value=${stage.part} aria-label=${t("find_rooms_busy")} style="width:100%;accent-color:var(--fp3d-accent)"></progress>
        ${cancel()}`;
    if (stage.at === "problem")
      return html`${say(t(`find_rooms_${stage.problem}`))}${cancel("close")}`;
    const { rooms, lean, taken } = this.result!;
    const n = rooms.length - this.left.size;
    const areas = rooms.map((r) => Math.abs(polygonArea(r)));
    const walls = this.wallsOf();
    return html`<p class="fp3d-wide" role="status" style="margin:0" data-find><b>${t("find_rooms_found", { n: rooms.length })}</b></p>
      ${say(t("find_rooms_check"))}
      ${oddScale(areas) ? say(t("find_rooms_odd")) : nothing} ${taken ? say(t("find_rooms_left_out", { n: taken })) : nothing}
      ${lean ? say(t("find_rooms_lean", { a: formatNumber(ed.hass, Math.abs(lean), 1) })) : nothing}
      ${walls
        ? html`<label class="fp3d-check fp3d-wide"
            ><input type="checkbox" .checked=${this.walls} @change=${(e: Event) => ((this.walls = (e.target as HTMLInputElement).checked), ed.requestUpdate())} />${t("find_rooms_walls", { i: ed.m(walls.inner, 2), o: ed.m(walls.outer, 2) })}</label
          >`
        : nothing}
      <button class="fp3d-btn fp3d-primary" ?disabled=${!n} @click=${() => this.add()}>${t("find_rooms_add", { n })}</button>
      ${cancel()}
      <div class="fp3d-wide">
        ${rooms.map(
          (_, i) => html`<label class="fp3d-check"
            ><input type="checkbox" .checked=${!this.left.has(i)} @change=${() => this.flip(i)} /><span><span style="color:var(--fp3d-text)">${this.name(i)}</span> · ${ed.area(areas[i])}</span></label
          >`,
        )}
      </div>`;
  }
}

/** The button's work: a search for the floor shown. */
export function startFindRooms(ed: Fp3dEditor): void {
  const floor = ed.floor;
  if (!floor?.background || !ed.isEditor) return;
  ed._find?.end();
  ed._bgRuler = ed._bgLevel = ed._bgQuad = ed._bgMap = null;
  ed._bgEdit = false;
  if (ed._tool !== "select") ed.setTool("select");
  ed._find = new FindRooms(ed, floor, floor.background);
}
