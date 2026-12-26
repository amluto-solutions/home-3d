// Three pages of the first screen (#813), drawn inside view-more.ts: the lights that are on, the favourites and "Good night".

import { css, html, nothing, type TemplateResult } from "lit";
import { tileFacts, tileView, type TileDeed } from "../home-tiles.ts";
import { favouriteRefs } from "../own-buttons.ts";
import type { NightPlan } from "../home-night.ts";
import type { I18nKey } from "../i18n.ts";
import type { LitRoom } from "../lights-once.ts";
import type { Building } from "../model.ts";
import { cleanName } from "../names.ts";
import type { RoomTile } from "../room-tiles.ts";
import type { HomeAssistant } from "../types.ts";
import { switchUndo } from "../undo-bar.ts";
import type { UndoSpot } from "./undo-spot.ts";
import { ICON, icon } from "./view-icons.ts";

type T = (key: I18nKey, vars?: Record<string, string | number>) => string;

/** Every room that had a light on since the page opened, so that a row (and its "Undo") stays where it is. */
export function lightsPage(o: { hass: HomeAssistant; building: Building; t: T; lit: readonly LitRoom[]; seen: Set<string>; guarded: ReadonlySet<string>; undo: UndoSpot; go: (room: LitRoom) => void }): TemplateResult {
  for (const r of o.lit) if (r.on.length) o.seen.add(r.roomId);
  const rows = o.lit.filter((r) => o.seen.has(r.roomId)).sort((p, q) => q.lights.length - p.lights.length);
  const free = (ids: readonly string[]) => ids.filter((id) => !o.guarded.has(id));
  const all = free(rows.flatMap((r) => r.on));
  const act = (at: string, ids: string[], label: string, cls: string) =>
    o.undo.at === at
      ? html`<button class="act undo ${cls}" @click=${() => o.undo.undo()}>${o.t("undo")}</button>`
      : ids.length
        ? html`<button class="act ${cls}" aria-label=${label} @click=${() => o.undo.switch(o.hass, at, ids, "off")}>${cls ? label : o.t("do_off")}</button>`
        : nothing;
  if (!rows.length) return html`<p class="empty">${o.t("home_all_off")}</p>`;
  return html`<div class="cards">
      ${rows.map((r) => {
        const names = r.on.slice(0, 3).map((id) => cleanName(o.hass, id, { room: r.name, plan: o.building }));
        const detail = r.on.length ? [...new Set(names)].join(", ") + (r.on.length > 3 ? ` +${r.on.length - 3}` : "") : o.t("home_all_off");
        return html`<div class="card"><button class="main" @click=${() => o.go(r)}><b>${r.name}</b><small>${detail}</small></button>${act(r.roomId, free(r.on), `${r.name}: ${o.t("do_off")}`, "")}</div>`;
      })}
    </div>
    ${rows.length > 1 ? html`<div class="foot">${act("sheet-all", all, o.t("home_all_lights_off"), "big")}</div>` : nothing}`;
}

/** The house's favourites, each with how it is; a tap does it. */
export function favsPage(o: { hass: HomeAssistant; building: Building; rooms: readonly RoomTile[]; lit: readonly LitRoom[]; guarded: ReadonlySet<string>; t: T; armed: string | null; arm: (ref: string | null) => void; go: (d: TileDeed) => void }): TemplateResult {
  const facts = tileFacts(o.hass, o.building, o.rooms);
  return html`<div class="favs">
    ${favouriteRefs(o.hass, o.building).map((ref, slot) => {
      const v = tileView(o.hass, o.building, { slot, ref, auto: false }, facts, o.rooms, o.lit, o.guarded);
      // here a tap on a lamp or a plug switches it: that is what a favourite is for
      const flip = v.button && v.button.to !== "run" ? v.button : null;
      const armed = o.armed === ref;
      const tap = () => {
        if (v.ask && !armed) return o.arm(ref);
        o.arm(null);
        if (flip) void switchUndo(o.hass, flip.ids, flip.to as "on" | "off");
        else o.go(v.open);
      };
      return html`<button class="fav ${v.lit ? "lit" : ""} ${armed ? "armed" : ""}" aria-pressed=${flip ? v.lit : nothing} @click=${tap}>
        ${v.mdi ? html`<ha-icon .icon=${`mdi:${v.mdi}`}></ha-icon>` : icon(ICON[v.icon], 24)}<b>${v.title}</b>${armed || v.detail ? html`<small>${armed ? o.t("home_again") : v.detail}</small>` : nothing}
      </button>`;
    })}
  </div>`;
}

export type NightPart = "inside" | "outside" | "media";

export function nightPage(o: { t: T; plan: NightPlan; off: ReadonlySet<NightPart>; flip: (p: NightPart) => void; go: (it: NightPlan["open"][number]) => void; run: (ids: string[]) => void; own: { name: string; run: () => void } | null; close: () => void }): TemplateResult {
  const parts: [NightPart, I18nKey, string[]][] = [
    ["inside", "home_night_lights", o.plan.inside],
    ["outside", "home_night_garden", o.plan.outside],
    ["media", "home_night_media", o.plan.media],
  ];
  const some = parts.filter(([, , ids]) => ids.length);
  const ids = some.filter(([p]) => !o.off.has(p)).flatMap(([, , x]) => x);
  return html`<div class="cards">
      ${some.length
        ? some.map(
            ([p, name, list]) => html`<button class="card pick" role="checkbox" aria-checked=${!o.off.has(p)} @click=${() => o.flip(p)}>
              <i class="tick">${o.off.has(p) ? nothing : icon(ICON.check, 18)}</i><span class="main"><b>${o.t(name)}</b><small>${o.t("home_night_n_on", { n: list.length })}</small></span>
            </button>`,
          )
        : html`<p class="empty">${o.t("home_night_quiet")}</p>`}
    </div>
    ${o.plan.open.length
      ? html`<section>
          <h3>${o.t("home_night_open")}</h3>
          <div class="cards">${o.plan.open.map((it) => html`<button class="card look" @click=${() => o.go(it)}>${icon(ICON.door, 22)}<span class="main"><b>${it.text}</b></span>${icon(ICON.right, 16)}</button>`)}</div>
        </section>`
      : nothing}
    <div class="foot">${ids.length ? html`<button class="act big" @click=${() => o.run(ids)}>${o.t("home_night_go")}</button>` : html`<button class="act big quiet" @click=${o.close}>${o.t("close")}</button>`}${o.own ? html`<button class="act big quiet" @click=${o.own.run}>${o.t("home_night_own", { name: o.own.name })}</button>` : nothing}</div>`;
}

export const pagesCss = css`
  .cards {
    display: grid;
    gap: 8px;
  }
  .card {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 68px;
    box-sizing: border-box;
    border-radius: 18px;
    background: var(--soft);
    text-align: start;
  }
  div.card {
    padding-inline-end: 10px;
  }
  button.card {
    padding: 0 16px;
  }
  .card .main {
    flex: 1;
    min-width: 0;
    min-height: 68px;
    display: grid;
    align-content: center;
    gap: 2px;
    border-radius: 18px;
    text-align: start;
  }
  div.card .main {
    padding: 6px 0 6px 16px;
  }
  .card b {
    font-size: 1.0625rem;
    font-weight: 650;
  }
  .card small {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.875rem;
  }
  .card.look > svg:first-child {
    color: var(--fp3d-warm, #ffb547);
  }
  .act {
    flex: none;
    min-width: 72px;
    min-height: 48px;
    padding: 0 16px;
    border-radius: 15px;
    font-weight: 700;
    background: var(--fp3d-accent);
    color: var(--fp3d-accent-text);
  }
  .act:is(.undo, .quiet) {
    background: transparent;
    color: var(--fp3d-text);
    box-shadow: inset 0 0 0 2px var(--fp3d-accent);
  }
  .act:focus-visible {
    outline-color: var(--fp3d-text);
  }
  .act.big {
    width: 100%;
    min-height: 58px;
    border-radius: 18px;
    font-size: 1.125rem;
  }
  .favs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .fav {
    display: grid;
    grid-template-rows: 1fr auto auto;
    justify-items: start;
    gap: 2px;
    min-height: 100px;
    padding: 14px;
    border-radius: 20px;
    background: var(--soft);
    text-align: start;
  }
  .fav b {
    font-size: 1.0625rem;
    line-height: 1.2;
    font-weight: 650;
    overflow-wrap: anywhere;
  }
  .fav :is(svg, ha-icon) {
    --mdc-icon-size: 24px;
    height: 24px;
    margin-bottom: 6px;
    color: var(--fp3d-muted);
  }
  .fav.lit :is(svg, ha-icon) {
    color: var(--fp3d-accent);
  }
  .fav.armed {
    box-shadow: inset 0 0 0 2px var(--fp3d-accent);
  }
  .foot {
    display: grid;
    gap: 8px;
    position: sticky;
    bottom: 0;
    padding-top: 6px;
    background: var(--fp3d-chrome-solid);
  }
  .tick {
    flex: none;
    width: 28px;
    height: 28px;
    box-sizing: border-box;
    display: grid;
    place-items: center;
    border-radius: 9px;
    border: 2px solid var(--fp3d-muted);
  }
  [aria-checked="true"] > .tick {
    border-color: var(--fp3d-accent);
    background: var(--fp3d-accent);
    color: var(--fp3d-accent-text);
  }
  .empty {
    margin: 0;
    padding: 18px 4px;
    color: var(--fp3d-muted);
    font-size: 1rem;
  }
`;
