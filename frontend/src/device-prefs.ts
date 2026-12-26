// This device's settings ("home3d.<key>" in the browser): every part that writes one does it here, so that each can be
// taken back (#835, change-note.ts). What is no setting (a folded list, a position, a draft) writes to the browser itself.

import { noteDevice } from "./change-note.ts";

/** What is kept under a storage key (blocked storage: nothing). */
export function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Keeps a value under a storage key; null: as if never chosen. */
export function writeKey(key: string, value: string | null): void {
  try {
    const old = localStorage.getItem(key);
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    noteDevice(key, old, value);
  } catch {
    // storage unavailable (private mode): the choice just is not remembered
  }
}

export const getPref = (key: string): string | null => readKey(`home3d.${key}`);
export const setPref = (key: string, value: string | null): void => writeKey(`home3d.${key}`, value);

export const devicePrefs = { get: getPref, set: setPref };
