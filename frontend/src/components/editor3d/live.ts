// A change of the draft while the pointer is down (#907). The draft of the plan (ed._doc) changes on the way only when
// the plan is beside the house to show it; alone in 3D it changes once, when the pointer lifts. Either way it is one undo
// step, and a cancel leaves no trace.

import { ridersOf } from "../../geometry/stands-on.ts";
import type { Building, Floor } from "../../model.ts";
import type { House } from "./house.ts";
import type { LiveStep } from "./types.ts";

export class Live {
  /** The step the drag is at; null while nothing is dragged, or not moved yet. */
  step: LiveStep | null = null;
  private base: Building | null = null;
  private readonly h: House;

  constructor(h: House) {
    this.h = h;
  }

  get on(): boolean {
    return this.base !== null;
  }

  /** The press: the plan as it is now is what a cancel and the undo step go back to. */
  begin(): Building {
    // a rebuild that waits would come in the middle of the drag; end() asks for it again
    clearTimeout(this.h.ed.doc3dTimer);
    this.base = this.h.ed._doc;
    return this.base;
  }

  /**
   * One step of the drag, from the plan at the press (not from the last step): `mutate` changes a copy of the floor.
   * `items`: only these pieces of furniture and devices change (then nothing else is copied); they follow at once. Other
   * changes (walls, doors) show when the floor is built; `rebuild` asks for that on the way.
   */
  set(mutate: (floor: Floor) => void, items?: readonly string[], rebuild = false): void {
    const { ed } = this.h;
    if (!this.base) return;
    const next = ed.floorChanged(mutate, this.base, items);
    const floor = next?.floors.find((f) => f.id === ed._floorId);
    if (!next || !floor) return;
    if (!this.step) ed.toggleAttribute("data-dragging", true);
    // what stands on a thing goes with it (floorChanged moved it), a camera's look with its camera
    const from = this.base.floors.find((f) => f.id === floor.id);
    const all = items && [...items, ...(from && items.length ? ridersOf(from, items) : [])];
    // what hangs at a window goes with that, whatever is in hand
    const hung = from ? floor.furniture.filter((m) => m.opening && !all?.includes(m.id) && !from.furniture.includes(m)).map((m) => m.id) : [];
    const ids = all ? [...all, ...hung, ...floor.furniture.filter((m) => m.look_of && all.includes(m.look_of)).map((m) => m.id)] : [];
    this.step = { base: this.base, next, floor, ids, own: items ?? [] };
    if (!ed.planHidden()) ed.setDoc(next, null);
    if (items) this.h.lifts.follow(floor, ids);
    if (rebuild) ed._doc3d = next;
    this.h.tell(this.step);
  }

  /** Let go: the plan has it, with one undo step. False: nothing had moved. */
  drop(): boolean {
    const { base, step } = this;
    this.end();
    if (!base || !step) return false;
    const { ed } = this.h;
    if (ed._doc !== step.next) ed.setDoc(step.next, null);
    ed.pushHistory(base);
    this.h.tell(null);
    return true;
  }

  cancel(): void {
    const { base, step } = this;
    this.end();
    if (!base || !step) return;
    const { ed } = this.h;
    if (ed._doc !== base && ed._doc === step.next) ed.restoreLive(base);
    this.h.lifts.follow(this.h.plan, step.ids);
    this.h.tell(null);
  }

  private end(): void {
    this.base = this.step = null;
    this.h.ed.toggleAttribute("data-dragging", false);
    this.h.ed.queue3d();
  }
}
