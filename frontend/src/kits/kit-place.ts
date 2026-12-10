// Putting a kit's pieces into the plan (#597: a kitchen's runs along their walls). Plain logic, small: the editor and
// the Extensions page both call it without loading the kits bundle.

import { uid, type Floor } from "../model.ts";

/** A kit piece to put into the plan: its item type, where it goes (floor metres, degrees) and its size. */
export interface KitPlacement {
  type: string;
  x: number;
  z: number;
  rotation: number;
  w: number;
  d: number;
  h: number;
}

const round = (v: number) => Math.round(v * 1000) / 1000;

/** Each piece on the floor where its kit says; a copy of it placed there already moves (one copy per piece). */
export function placeKitPieces(floor: Floor, pieces: readonly KitPlacement[]): void {
  for (const p of pieces) {
    const at = { x: round(p.x), z: round(p.z), rotation: p.rotation, w: round(p.w), d: round(p.d), h: round(p.h) };
    const old = floor.furniture.find((f) => f.type === p.type);
    if (old) Object.assign(old, at);
    else floor.furniture.push({ id: uid("furniture"), type: p.type, ...at, variant: null });
  }
}

/** The floor a kitchen is fitted on when nothing says which: the first with a room named like a kitchen, else the first with rooms. */
export function kitchenFloorId(floors: readonly Pick<Floor, "id" | "rooms">[]): string | null {
  const named = /kitchen|küche|kueche|cuisine|keuken|cocina|cucina|kök|kjøkken|køkken|keittiö|kuchnia|kuchyň|cozinha|konyha/i;
  return (floors.find((f) => f.rooms?.some((r) => named.test(r.name))) ?? floors.find((f) => f.rooms?.length))?.id ?? null;
}

/** The floor a wardrobe is fitted on when nothing says which (#602): the first with a bedroom, else the first with rooms. */
export function bedroomFloorId(floors: readonly Pick<Floor, "id" | "rooms">[]): string | null {
  const named = /bed|schlaf|chambre|slaap|dormitorio|camera|sovrum|soverom|soveværelse|makuu|sypialnia|ložnice|quarto|háló|nursery/i;
  return (floors.find((f) => f.rooms?.some((r) => named.test(r.name))) ?? floors.find((f) => f.rooms?.length))?.id ?? null;
}

/** The floor a bathroom is fitted on when nothing says which (#614): the first with a bathroom, en-suite or cloakroom, else the kitchen's. */
export function bathroomFloorId(floors: readonly Pick<Floor, "id" | "rooms">[]): string | null {
  const named = /bath|en.?suite|shower|wc|toilet|cloak|badezimmer|dusche|salle de bain|salle d.eau|badkamer|baño|bagno|łazienka|koupelna|banheiro|fürdő/i;
  return floors.find((f) => f.rooms?.some((r) => named.test(r.name)))?.id ?? kitchenFloorId(floors);
}

/** The floor Kits opens a kit on from Extensions: a wardrobe's bedroom floor, a bathroom's, else the kitchen's. */
export function kitFloorId(floors: readonly Pick<Floor, "id" | "rooms">[], kit?: string | null): string | null {
  return kit === "wardrobe" ? bedroomFloorId(floors) : kit === "bathroom" ? bathroomFloorId(floors) : kitchenFloorId(floors);
}
