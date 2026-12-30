// Every changed setting can be taken back (#835): the one gate all writes of settings pass. It only notes what was there
// before; naming the change, the message with Undo and the list "Recent changes" are changes.ts, a chunk that loads with
// the first change.
//
//   this device    setPref() of device-prefs.ts (the panel, "What shows", Settings, the styles, the packs …)
//   the home       BuildingController.edit() and update(), whatever page the change came from
//   Home Assistant noteFar(), for the few settings kept neither here nor in the plan (the pack updates, the sentences)
//
// The state lives on globalThis: every bundle carries a copy of this module.

import type { Building } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

/** On window: Undo wrote this device's settings; who keeps one of them in a field reads it again. */
export const PREFS_EVENT = "home3d-prefs";

/** A loaded home (the BuildingController of a panel or a card): where a change of it is taken back. */
export interface ChangeHost {
  readonly changeHass: HomeAssistant | null;
  readonly building: Building | null;
  readonly homeId: string | null;
  readonly canEdit: boolean;
  /** Its element: the message takes the colours from it. */
  readonly element: Element | null;
  putBack(change: (b: Building) => void): void;
}

/** What waits to be named: the value before the first write, by storage key; the plan before and after; a value kept by Home Assistant. */
export interface Waiting {
  /** When the first of them was written. */
  at: number;
  device: Map<string, string | null>;
  home: Map<ChangeHost, { before: Building; after: Building; rooms: boolean }>;
  far: { id: string; old: unknown; now: unknown }[];
  /** The page says it itself, in its own place: it is only kept in the list (saidHere). */
  said?: boolean;
}

interface Gate {
  load: (() => Promise<{ settle(w: Waiting): Promise<void> }>) | null;
  hosts: Set<ChangeHost>;
  waiting: Waiting;
  timer: ReturnType<typeof setTimeout> | undefined;
  /** Above 0: Undo itself writes. */
  quiet: number;
}

const none = (): Waiting => ({ at: 0, device: new Map(), home: new Map(), far: [] });
export const gate = ((globalThis as Record<string, unknown>).__home3dChanges ??= { load: null, hosts: new Set(), waiting: none(), timer: undefined, quiet: 0 }) as Gate;

/** How long (ms) writes are gathered into one change: a slider, a colour that is dragged, a choice that writes two keys. */
export const GATHER_MS = 250;

function gather(): void {
  gate.waiting.at ||= Date.now();
  clearTimeout(gate.timer);
  gate.timer = setTimeout(() => {
    const w = gate.waiting;
    gate.waiting = none();
    void gate.load?.().then((m) => m.settle(w)).catch(() => undefined);
  }, GATHER_MS);
}

const on = (): boolean => !!gate.load && !gate.quiet;

/** A setting of this device was written: `old` is what the storage held (null: never chosen). */
export function noteDevice(key: string, old: string | null, now: string | null): void {
  if (!on() || old === now) return;
  if (!gate.waiting.device.has(key)) gate.waiting.device.set(key, old);
  gather();
}

/** The page has a message of its own for what it writes just now (the editor's line with Undo): no second one (#920). */
export function saidHere(): void {
  if (on()) gate.waiting.said = true;
}

/** The plan was changed; `rooms`: from the 3D view, where the icons of a room are chosen too. */
export function noteHome(host: ChangeHost, before: Building | null, after: Building, rooms: boolean): void {
  if (!on() || !before) return;
  const was = gate.waiting.home.get(host);
  gate.waiting.home.set(host, { before: was?.before ?? before, after, rooms: rooms || !!was?.rooms });
  gather();
}

/** A setting Home Assistant keeps was written (by its id in registry.ts). */
export function noteFar(id: string, old: unknown, now: unknown): void {
  if (!on() || old === now) return;
  gate.waiting.far.push({ id, old, now });
  gather();
}
