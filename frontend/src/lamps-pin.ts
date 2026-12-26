// The one icon of a room with many lamps on (#802): a lamp with their number, in the middle of them. A tap opens the
// room's lights: the dimmer for all, then each lamp.

import type { DeviceMarker } from "./viewer/viewer3d.ts";

const KEY = "lights:";

/** The room whose lights this icon stands for; null: another icon. */
export const lampsRoom = (id: string): string | null => (id.startsWith(KEY) ? id.slice(KEY.length) : null);

/** `lit`: the lamps it stands for (one at least); `n`: how many lights are on, as the room's own line says. */
export function lampsPin(roomId: string, lit: readonly DeviceMarker[], n: number, name: string, icon: string): DeviceMarker {
  const mid = (of: (m: DeviceMarker) => number) => lit.reduce((sum, m) => sum + of(m), 0) / lit.length;
  return {
    id: KEY + roomId,
    floorId: lit[0]!.floorId,
    roomId,
    zone: roomId,
    x: mid((m) => m.x),
    z: mid((m) => m.z),
    y: mid((m) => m.y),
    icon,
    name,
    text: String(n),
    active: true,
    unavailable: false,
    glow: null,
    // only in its open room
    pin: false,
    matter: 1,
  };
}
