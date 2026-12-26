// The blinds of the house by floor (#493): each floor's with "all up" and "all down", each one with how it is,
// up, stop and down; a tap on its name opens its sheet with the slider (#826).
// Drawn by the panel's view bar (view-more.ts) and the card's phone bar (phone-nav.ts).

import { css, html, nothing } from "lit";
import { coverControls, isUnavailable, slatsOnly } from "../devices.ts";
import { callServiceSafe } from "../failure.ts";
import { translate } from "../i18n.ts";
import { stateText } from "../markers.ts";
import type { Building } from "../model.ts";
import { cleanNames } from "../names.ts";
import { floorCovers, navCover, navFloors, type NavCover, type NavFloor } from "../phone-bar.ts";
import { roomTiles } from "../room-tiles.ts";
import type { HassEntity, HomeAssistant } from "../types.ts";

/** A blind of the list: how it is in words, and what it can do. */
export interface CoverRow extends NavCover {
  says: string;
  /** On its way: "stop" is what one wants now. */
  moving: boolean;
  /** What it can do now: up when it is up already is greyed out. */
  up: boolean;
  down: boolean;
  stop: boolean;
  /** It can be moved from here at all. */
  moves: boolean;
}

export interface CoverFloor {
  id: string;
  name: string;
  items: CoverRow[];
}

export interface CoverLabels {
  allUp: string;
  allDown: string;
  open: string;
  stop: string;
  close: string;
}

/** The state of a blind in words, for every one of them: "Closed", "Open", "80 % open", "Opening", "Unavailable" (#826). */
function coverSays(hass: HomeAssistant, st: HassEntity | undefined, position: number | null): string {
  if (!st || isUnavailable(st)) return translate(hass, "state_unavailable");
  if (st.state === "opening" || st.state === "closing" || position === null) return stateText(hass, st);
  return position === 0 ? translate(hass, "state_closed") : position === 100 ? translate(hass, "state_open") : translate(hass, "cover_at", { n: position });
}

/** The blinds of each floor as they stand now. */
export function coverFloors(hass: HomeAssistant, b: Building, floors: readonly NavFloor[] = navFloors(b.floors, roomTiles(hass, b, null))): CoverFloor[] {
  const at = floorCovers(floors);
  const names = cleanNames(hass, at.flatMap((f) => f.entities), { plan: b });
  const roomOf = (id: string) => floors.flatMap((f) => f.rooms).find((r) => r.covers.includes(id))?.name ?? "";
  return at.map((f) => ({
    id: f.id,
    name: f.name,
    items: f.entities.map((id): CoverRow => {
      const st = hass.states[id];
      const row = navCover(id, names.get(id) ?? id, st?.state, st?.attributes.current_position);
      const can = coverControls(st);
      const there = !!st && !isUnavailable(st);
      const slats = slatsOnly(can);
      const moving = st?.state === "opening" || st?.state === "closing";
      const room = roomOf(id);
      const says = [coverSays(hass, st, row.position), row.name.includes(room) ? "" : room].filter(Boolean).join(" · ");
      return { ...row, says, moving, moves: there && (slats || can.open || can.close || can.position || can.stop), up: there && (slats ? can.tiltOpen : can.open || can.position) && (moving || row.position !== 100), down: there && (slats ? can.tiltClose : can.close || can.position) && (moving || !row.shut), stop: there && (slats ? can.tiltStop : can.stop) };
    }),
  }));
}

/** `service`: open_cover, stop_cover or close_cover; a blind that only turns its slats gets the same for its slats. */
export function moveCovers(hass: HomeAssistant, entities: string[], service: string): void {
  const slats = entities.filter((id) => slatsOnly(coverControls(hass.states[id])));
  const whole = entities.filter((id) => !slats.includes(id));
  const send = (ids: string[], name: string) => ids.length && callServiceSafe(hass, "cover", name, { entity_id: ids }, (error) => translate(hass, "service_failed", { error }));
  send(whole, service);
  send(slats, `${service}_tilt`);
}

const sign = (d: string) => html`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d} /></svg>`;
const UP = sign("M12 19V6M6 12l6-6 6 6");
const DOWN = sign("M12 5v13M6 12l6 6 6-6");
const STOP = html`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" /></svg>`;

/** `open`: the sheet of a blind, with its slider; without it a row only shows. */
export function coversList(floors: readonly CoverFloor[], labels: CoverLabels, act: (entities: string[], service: string) => void, open?: (entity: string) => void) {
  const btn = (c: CoverRow, on: boolean, verb: string, icon: unknown, service: string, cls = "") => html`<button class=${cls} ?disabled=${!on} aria-label=${`${c.name}: ${verb}`} title=${verb} @click=${() => act([c.entity], service)}>${icon}</button>`;
  return floors.map(
    (f) => html`<section>
      <header>
        <b>${f.name}</b>
        ${f.items.length > 1
          ? html`<button @click=${() => act(f.items.map((c) => c.entity), "open_cover")}>${labels.allUp}</button>
              <button @click=${() => act(f.items.map((c) => c.entity), "close_cover")}>${labels.allDown}</button>`
          : nothing}
      </header>
      ${f.items.map((c) => {
        const text = html`<span class="name">${c.name}</span><span class="pos">${c.says}</span>`;
        return html`<div class="cover">
          ${open ? html`<button class="what" aria-haspopup="dialog" @click=${() => open(c.entity)}>${text}</button>` : html`<span class="what">${text}</span>`}
          ${c.moves ? html`<span class="move" role="group" aria-label=${c.name}>
            ${btn(c, c.up, labels.open, UP, "open_cover")}${btn(c, c.stop, labels.stop, STOP, "stop_cover", c.moving ? "now" : "")}${btn(c, c.down, labels.close, DOWN, "close_cover")}
          </span>` : nothing}
        </div>`;
      })}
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
  .cover > .power {
    min-height: 44px;
    min-width: 44px;
    padding: 6px 14px;
    border-radius: 999px;
    border: 1px solid var(--fp3d-line, rgba(120, 160, 255, 0.3));
    background: none;
  }
  .cover {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 0;
  }
  /* the name and how it is: one large place to press, the blind's own sheet opens */
  .cover .what {
    flex: 1;
    min-width: 0;
    min-height: 56px;
    display: grid;
    align-content: center;
    gap: 1px;
    padding: 4px 10px;
    border: 0;
    border-radius: 14px;
    background: none;
    text-align: start;
  }
  .cover .name {
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .cover .pos {
    color: var(--fp3d-muted, rgba(232, 240, 255, 0.7));
    font-size: 0.875rem;
  }
  .cover .move {
    flex: none;
    display: flex;
    border-radius: 16px;
    background: color-mix(in srgb, var(--fp3d-text, #e8f0ff) 8%, transparent);
  }
  .cover .move button {
    display: grid;
    place-items: center;
    width: 52px;
    min-height: 52px;
    padding: 0;
    border: 0;
    border-radius: 16px;
    background: none;
    color: var(--fp3d-text, #e8f0ff);
  }
  .cover .move button + button {
    border-inline-start: 1px solid var(--fp3d-line, rgba(120, 160, 255, 0.3));
    border-start-start-radius: 0;
    border-end-start-radius: 0;
  }
  .cover .move button:not(:last-child) {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }
  .cover .move button.now {
    background: var(--fp3d-accent, #48cdeb);
    color: var(--fp3d-accent-text, #06202a);
  }
  .cover .move button:disabled {
    opacity: 0.35;
    cursor: default;
  }
  @media (hover: hover) {
    .cover button:not(:disabled, .now):hover {
      background: color-mix(in srgb, var(--fp3d-text, #e8f0ff) 9%, transparent);
    }
  }
  @media (max-width: 380px) {
    .cover .move button {
      width: 46px;
    }
  }
`;
