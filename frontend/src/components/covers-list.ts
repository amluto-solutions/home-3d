// The blinds of the house by floor (#493): each floor's with "all up" and "all down", each one with up, stop and down.
// Drawn by the panel's view bar (view-more.ts) and the card's phone bar (phone-nav.ts).

import { css, html, nothing } from "lit";
import { entityName } from "../devices.ts";
import { callServiceSafe } from "../failure.ts";
import { translate } from "../i18n.ts";
import type { Building } from "../model.ts";
import { floorCovers, navCover, navFloors, type NavCover, type NavFloor } from "../phone-bar.ts";
import { roomTiles } from "../room-tiles.ts";
import type { HomeAssistant } from "../types.ts";

export interface CoverFloor {
  id: string;
  name: string;
  items: NavCover[];
}

/** The blinds of each floor as they stand now. */
export function coverFloors(hass: HomeAssistant, b: Building, floors: readonly NavFloor[] = navFloors(b.floors, roomTiles(hass, b, null))): CoverFloor[] {
  return floorCovers(floors).map((f) => ({ id: f.id, name: f.name, items: f.entities.map((id) => navCover(id, entityName(hass, id), hass.states[id]?.state, hass.states[id]?.attributes.current_position)) }));
}

export function moveCovers(hass: HomeAssistant, entities: string[], service: string): void {
  callServiceSafe(hass, "cover", service, { entity_id: entities }, (error) => translate(hass, "service_failed", { error }));
}

export function coversList(floors: readonly CoverFloor[], labels: { allUp: string; allDown: string }, act: (entities: string[], service: string) => void) {
  return floors.map(
    (f) => html`<section>
      <header>
        <b>${f.name}</b>
        <button @click=${() => act(f.items.map((c) => c.entity), "open_cover")}>▲ ${labels.allUp}</button>
        <button @click=${() => act(f.items.map((c) => c.entity), "close_cover")}>▼ ${labels.allDown}</button>
      </header>
      ${f.items.map(
        (c) => html`<div class="cover">
          <span class="name">${c.name}</span>
          <span class="pos">${c.position !== null ? `${c.position} %` : nothing}</span>
          <button aria-label=${`${c.name}: ${labels.allUp}`} @click=${() => act([c.entity], "open_cover")}>▲</button>
          <button aria-label=${`${c.name}: ■`} @click=${() => act([c.entity], "stop_cover")}>■</button>
          <button aria-label=${`${c.name}: ${labels.allDown}`} @click=${() => act([c.entity], "close_cover")}>▼</button>
        </div>`,
      )}
    </section>`,
  );
}

export const coversCss = css`
  section + section {
    margin-top: 14px;
  }
  section header {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
  }
  section header b {
    flex: 1;
    font-size: 15px;
  }
  section header button,
  .cover button {
    min-height: 44px;
    min-width: 44px;
    padding: 6px 12px;
    border-radius: 999px;
    border: 1px solid var(--fp3d-line, rgba(120, 160, 255, 0.3));
    background: rgba(127, 160, 230, 0.12);
  }
  .cover {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 0;
  }
  .cover .name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cover .pos {
    color: var(--fp3d-muted, rgba(232, 240, 255, 0.7));
    font-size: 12.5px;
    min-width: 44px;
    text-align: end;
  }
`;
