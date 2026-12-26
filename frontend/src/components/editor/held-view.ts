// What a finger holds on the plan (#834): the item or device alone, over the plan, while the plan under it stays as it is
// drawn. Drawing a large plan anew for every step took a phone a third of a second each. The edit itself is kept in
// `live.next` and goes into the plan when the finger lets go. A lazy chunk that borrows Lit from the editor.

import type { nothing, render, svg } from "lit";
import type { iconPath } from "../../icons.ts";
import type { furnitureSymbol } from "../furniture2d.ts";
import type { Fp3dEditor } from "../editor.ts";
import { pullWall } from "../../geometry/move-wall.ts";

export interface HeldKit {
  svg: typeof svg;
  render: typeof render;
  nothing: typeof nothing;
  furnitureSymbol: typeof furnitureSymbol;
  deviceIcon: (entityId: string) => ReturnType<typeof iconPath>;
}

export interface HeldView {
  pullWall: typeof pullWall;
  /** Draws what is held where `ed.live.next` has it; false when there is no plan on the page to draw it over. */
  draw(ed: Fp3dEditor): boolean;
  clear(ed: Fp3dEditor): void;
}

export function makeHeldView({ svg, render, nothing, furnitureSymbol, deviceIcon }: HeldKit): HeldView {
  const parts = (ed: Fp3dEditor) => {
    const root = ed.renderRoot as ShadowRoot;
    return { plan: root.querySelector<SVGSVGElement>("svg.fp3d-plan"), over: root.querySelector<SVGSVGElement>("svg.fp3d-held") };
  };
  const shown = new WeakSet<Fp3dEditor>();
  return {
    pullWall,
    draw(ed) {
      const { plan, over } = parts(ed);
      const d = ed.drag;
      const floor = ed.live.next?.floors.find((f) => f.id === ed._floorId);
      if (!plan?.classList || !over || !floor || !d || !("base" in d)) return false;
      const was = d.base.floors.find((f) => f.id === ed._floorId);
      shown.add(ed);
      // the plan below shows where the thing came from, faintly, without its marks (styles/plan.ts)
      plan.classList.add("fp3d-holding");
      const { scale: k, ox, oy } = ed._view;
      const way = (a: { x: number; z: number } | undefined, b: { x: number; z: number }) => {
        if (!a) return nothing;
        const [x1, y1] = ed.toScreen([a.x, a.z]);
        const [x2, y2] = ed.toScreen([b.x, b.z]);
        return svg`<line class="fp3d-held-way" x1=${x1} y1=${y1} x2=${x2} y2=${y2} />`;
      };
      let body: unknown = nothing;
      if (d.kind === "device") {
        const pl = floor.placements.find((p) => p.entity_id === d.entityId);
        if (pl) {
          const [x, y] = ed.toScreen([pl.x, pl.z]);
          body = svg`${way(was?.placements.find((p) => p.entity_id === d.entityId), pl)}<g class="fp3d-device fp3d-device-sel" transform="translate(${x} ${y})">
            <circle r="12" /><path d=${deviceIcon(d.entityId)} transform="translate(-7.2 -7.2) scale(0.6)" /></g>`;
        }
      } else if (d.kind === "edge") {
        // the rooms on both sides of the wall, with the lengths of the walls that change
        body = floor.rooms
          .filter((r) => d.pull.rooms.includes(r.id))
          .map((r) => {
            const old = was?.rooms.find((o) => o.id === r.id)?.points;
            const pts = r.points.map((p) => ed.toScreen(p));
            return svg`<polygon class=${r.id === d.roomId ? "fp3d-room fp3d-room-sel" : "fp3d-room"} points=${pts.join(" ")} />${r.points.map((a, i) => {
              const b = r.points[(i + 1) % r.points.length];
              const [p, q] = [pts[i], pts[(i + 1) % pts.length]];
              const [o, u] = [old?.[i], old?.[(i + 1) % (old?.length ?? 1)]];
              const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
              if (!o || !u || Math.hypot(p[0] - q[0], p[1] - q[1]) < 44 || (old!.length === pts.length && Math.abs(Math.hypot(u[0] - o[0], u[1] - o[1]) - long) < 0.005)) return nothing;
              return svg`<text class="fp3d-dim fp3d-held-dim" x=${(p[0] + q[0]) / 2} y=${(p[1] + q[1]) / 2 + 4}>${ed.m(long, 2)}</text>`;
            })}`;
          });
      } else {
        const ids = d.kind === "furnset" ? d.ids : "id" in d ? [d.id] : [];
        const items = floor.furniture.filter((f) => ids.includes(f.id));
        const one = items.length === 1 ? items[0] : null;
        const [lx, ly] = one ? ed.toScreen([one.x, one.z]) : [0, 0];
        const says = one && (d.kind === "resize" ? `${ed.m(one.w, 2)} × ${ed.m(one.d, 2)}` : d.kind === "rotate" ? `${Math.round(one.rotation)}°` : "");
        body = svg`${one && d.kind === "furniture" ? way(was?.furniture.find((f) => f.id === one.id), one) : nothing}
          <g transform="translate(${ox} ${oy}) scale(${k})">${items.map(
            (f) => svg`<g class="fp3d-furn fp3d-furn-sel"><g transform="translate(${f.x} ${f.z}) rotate(${f.rotation}) scale(${f.mirror ? -1 : 1} 1)">
              <rect class="fp3d-furn-body" x=${-f.w / 2} y=${-f.d / 2} width=${f.w} height=${f.d} />
              <g class="fp3d-furn-sym">${furnitureSymbol(f.type, f.w, f.d)}</g>
              <line class="fp3d-furn-front" x1=${-f.w / 2} y1=${f.d / 2} x2=${f.w / 2} y2=${f.d / 2} />
            </g></g>`,
          )}</g>
          ${says ? svg`<text class="fp3d-dim" x=${lx} y=${ly - (Math.hypot(one!.w, one!.d) / 2) * k - 14}>${says}</text>` : nothing}`;
      }
      render(svg`${body}${ed.renderGuides()}`, over as unknown as HTMLElement);
      return true;
    },
    clear(ed) {
      if (!shown.delete(ed)) return;
      const { plan, over } = parts(ed);
      plan?.classList.remove("fp3d-holding");
      if (over) render(nothing, over as unknown as HTMLElement);
    },
  };
}
