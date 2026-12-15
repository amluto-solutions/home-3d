// The address of "3D in its own window" (#643): the editor opens the panel a second time with ?mirror=<id>. A module of
// its own, so the panel (the main bundle) carries only this and not the messages (mirror.ts).
// Ported from NeonPlan 3D 4.2.0 (MIT, Mastershort).

const ID = /^[a-z0-9]{6,16}$/;

/** The id of the pairing from the page address (?mirror=…), or null for a normal panel. */
export function mirrorId(search: string): string | null {
  const id = new URLSearchParams(search).get("mirror");
  return id && ID.test(id) ? id : null;
}

export function newMirrorId(): string {
  return Math.random().toString(36).slice(2, 10).padEnd(8, "0");
}

/** The panel's address with the pairing (nothing else of the editor's address: no tablet mode, no page hash). */
export function mirrorUrl(path: string, id: string): string {
  return `${path}?mirror=${id}`;
}
