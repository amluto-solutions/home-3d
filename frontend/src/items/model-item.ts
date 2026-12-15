// Own 3D models in the item editor (#633): an item drawn from an uploaded model, and its links. The item keeps one part,
// a box of its size, that stands in for the model where it is not drawn (the 2D plan, the Tablet quality, while it
// loads); each link is a part naming a node, mesh or material of the model with a `bind` of the live parts (#466), so a
// placed copy links an entity to it like any live item: a door node opens, a drawer slides, blades turn, a shade glows.
// Each link has a slot of its own, named after its node. Pure logic, no DOM.

import { boxThrough, fitMatrix, orientedSize, partBoxOf, sizeFromFile, type Box6 } from "../model-fit.ts";
import type { ModelSpec, PackItem, PackPart } from "../packs.ts";
import type { PackSlot, PartBind, SlotKind } from "../live-parts.ts";
import { freeId, idFromName } from "../custom-items.ts";

/** What a link does, as the editor offers it (the live part kinds that suit a model's node). */
export const LINK_KINDS = ["open", "slide", "spin", "glow"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

/** The slot kind each link kind asks an entity for (a door's contact, a drawer's, a fan, a light). */
const SLOT_OF: Record<LinkKind, SlotKind> = { open: "contact", slide: "drawer", spin: "fan", glow: "glow" };

/** What the editor knows of the model file: its box and where its named nodes, meshes and materials are. */
export interface ModelFacts {
  box: Box6;
  boxes: Record<string, Box6>;
}

/** The stand-in: one box filling the item. */
const STAND_IN: PackPart = { shape: "box", x: 0, z: 0, w: 1, d: 1, y: 0, h: 1, color: "body" };

/** A file name without its folder and extension, as an item's name ("Oak chair.glb" -> "Oak chair"). */
export function nameOfFile(file: string): string {
  const name = (file.split(/[\\/]/).pop() ?? file).replace(/\.(glb|gltf)$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 80) || "Model";
  return name[0].toUpperCase() + name.slice(1);
}

/** A new item drawn from an uploaded model: named after the file, sized from it in metres, standing on the floor. */
export function modelItem(fileName: string, stored: { file: string; triangles: number; light?: ModelSpec["light"] }, facts: ModelFacts, taken: Iterable<string>): PackItem {
  const name = nameOfFile(fileName);
  const spec: ModelSpec = { file: stored.file, units: "m", triangles: stored.triangles, name: fileName.slice(0, 120), colors: "file" };
  spec.box = rounded(orientedSize(spec, facts.box));
  if (stored.light) spec.light = stored.light;
  return { id: freeId(idFromName(name), taken), name: { en: name }, size: sizeFromFile(spec, facts.box), parts: [{ ...STAND_IN }], model: spec };
}

const rounded = (v: number[]): [number, number, number] => v.map((x) => Math.round(x * 10000) / 10000) as [number, number, number];

/** The item's links: its parts that name a node of the model. */
export function modelLinks(item: PackItem): PackPart[] {
  return item.parts.filter((p) => !!p.node && !!p.bind);
}

/** The item with these links, its slots made to match (one per link, named after its node). */
function withLinks(item: PackItem, links: PackPart[]): PackItem {
  const stand = item.parts.filter((p) => !p.node);
  const slots: PackSlot[] = links.map((p) => ({ id: p.bind!.slot, kind: SLOT_OF[p.bind!.kind as LinkKind] ?? "power", name: { en: p.node!.slice(0, 80) } }));
  const next: PackItem = { ...item, parts: [...(stand.length ? stand : [{ ...STAND_IN }]), ...links] };
  if (slots.length) next.slots = slots;
  else delete next.slots;
  return next;
}

/** The bind a link of a kind starts with. */
function startBind(kind: LinkKind, slot: string, piece: number): PartBind {
  switch (kind) {
    case "open":
      return { slot, kind, hinge: "left", amount: 95, piece };
    case "slide":
      return { slot, kind, amount: 0.45, piece };
    case "spin":
      return { slot, kind, axis: "y", amount: 60, piece };
    default:
      return { slot, kind: "glow", piece };
  }
}

/** Where a named part of the model lies in the item, as a part's box (the whole item when the name is not found). */
function boxOf(item: PackItem, facts: ModelFacts, node: string): Pick<PackPart, "x" | "z" | "w" | "d" | "y" | "h"> {
  const box = facts.boxes[node];
  return box ? partBoxOf(item.model!, facts.box, box, item.size) : { x: 0, z: 0, w: 1, d: 1, y: 0, h: 1 };
}

/** Adds a link: a named part of the model that opens, slides, turns or glows (at most 24, one slot each). */
export function addLink(item: PackItem, node: string, kind: LinkKind, facts: ModelFacts): PackItem {
  const links = modelLinks(item);
  if (links.length >= 24) return item;
  const slot = freeSlot(node, links.map((p) => p.bind!.slot));
  const piece = Math.max(0, ...links.map((p) => p.bind!.piece ?? 0)) + 1;
  const part: PackPart = { shape: "box", ...boxOf(item, facts, node), color: "body", node: node.slice(0, 64), bind: startBind(kind, slot, Math.min(99, piece)) };
  return withLinks(item, [...links, part]);
}

/** A slot id from a node's name that no other link has: lower case, digits and "_", at most 24 characters. */
function freeSlot(node: string, taken: string[]): string {
  const base = idFromName(node).replace(/[.-]/g, "_").slice(0, 20) || "part";
  if (!taken.includes(base)) return base;
  for (let n = 2; ; n++) if (!taken.includes(`${base}_${n}`)) return `${base}_${n}`;
}

/** Changes a link: its node (its box follows), its kind (its bind starts again) or its bind's options. */
export function changeLink(item: PackItem, index: number, patch: { node?: string; kind?: LinkKind; bind?: Partial<PartBind> }, facts: ModelFacts): PackItem {
  const links = modelLinks(item).map((p, i) => {
    if (i !== index) return p;
    let next: PackPart = { ...p };
    if (patch.node !== undefined && patch.node !== p.node) {
      // the slot is named after the node: it follows it
      const slot = freeSlot(patch.node, modelLinks(item).filter((_, j) => j !== i).map((q) => q.bind!.slot));
      next = { ...next, ...boxOf(item, facts, patch.node), node: patch.node.slice(0, 64), bind: { ...p.bind!, slot } };
    }
    if (patch.kind && patch.kind !== p.bind!.kind) next.bind = startBind(patch.kind, p.bind!.slot, p.bind!.piece ?? i + 1);
    if (patch.bind) {
      const bind: PartBind = { ...next.bind!, ...patch.bind };
      for (const [k, v] of Object.entries(patch.bind)) if (v === undefined) delete (bind as unknown as Record<string, unknown>)[k];
      next.bind = bind;
    }
    return next;
  });
  return withLinks(item, links);
}

export function removeLink(item: PackItem, index: number): PackItem {
  return withLinks(
    item,
    modelLinks(item).filter((_, i) => i !== index),
  );
}

/**
 * Changes how the file stands (up axis, turn, origin) or its units: the size in the file's units follows, the item's
 * size follows a new up axis or units (from the file's size) and a turn (width and depth swap), and the links' boxes are
 * found again.
 */
export function setModel(item: PackItem, patch: Partial<Pick<ModelSpec, "up" | "turn" | "origin" | "units">>, facts: ModelFacts): PackItem {
  const was = item.model!;
  const spec: ModelSpec = { ...was, ...patch };
  for (const [k, v] of Object.entries(patch)) if (v === undefined || (k === "up" && v === "y") || (k === "turn" && v === 0)) delete (spec as unknown as Record<string, unknown>)[k];
  spec.box = rounded(orientedSize(spec, facts.box));
  let size = item.size;
  if ((patch.up !== undefined && patch.up !== (was.up ?? "y")) || (patch.units !== undefined && patch.units !== was.units)) size = sizeFromFile(spec, facts.box);
  else if (patch.turn !== undefined && ((patch.turn - (was.turn ?? 0)) / 90) % 2 !== 0) size = [item.size[1], item.size[0], item.size[2]];
  const next: PackItem = { ...item, model: spec, size };
  return withLinks(
    next,
    modelLinks(item).map((p) => ({ ...p, ...boxOf(next, facts, p.node!) })),
  );
}

/** The item drawn in its file's colours in every look, or in the look's own item colours (#652). */
export function setModelColours(item: PackItem, file: boolean): PackItem {
  const { colors: _was, ...spec } = item.model!;
  return { ...item, model: file ? { ...spec, colors: "file" } : spec };
}

/** The item at the size its file gives in its units. */
export function useFileSize(item: PackItem, facts: ModelFacts): PackItem {
  const next = { ...item, size: sizeFromFile(item.model!, facts.box) };
  return withLinks(
    next,
    modelLinks(item).map((p) => ({ ...p, ...boxOf(next, facts, p.node!) })),
  );
}

/** The model's box in the item's space, for a quick check: its corners after fitting fill the item exactly. */
export function fittedBox(item: PackItem, facts: ModelFacts): Box6 {
  return boxThrough(facts.box, fitMatrix(item.model!, facts.box, item.size));
}
