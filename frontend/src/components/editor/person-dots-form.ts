// People as dots at their real position (#637): the Settings form (People card). Per person an opt-in, off by default,
// and their sources: an entity with x/y, distances to placed receivers, mmWave targets; and, for all trackers, two
// point pairs that lay the tracker's frame onto the plan. Only a Home Assistant admin may change any of it.

import { html, nothing } from "lit";
import { entityName } from "../../devices.ts";
import type { PersonDotLink, PersonDotsSettings, TrackerAlign, Vec2 } from "../../model.ts";
import { findDistances, xyCandidates } from "../../person-dots.ts";
import type { Fp3dEditor } from "../editor.ts";
import { iso } from "../../text-direction.ts";

const MAX_DISTANCES = 16;

/** Two numbers as typed ("1.5 2" or "1.5, 2"), or null. */
export function parsePair(text: string): Vec2 | null {
  const v = text
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(Number);
  return v.length === 2 && v.every(Number.isFinite) ? [Math.round(v[0] * 1000) / 1000, Math.round(v[1] * 1000) / 1000] : null;
}

const pairText = (p: Vec2 | undefined): string => (p ? `${p[0]} ${p[1]}` : "");

const trackerFilter = (id: string) => /^(device_tracker|sensor)\./.test(id);
const distanceFilter = (id: string) => id.startsWith("sensor.");

/** PersonDotsPart: methods of `Fp3dEditor`, put on its prototype when the chunk loads (topic-parts.ts). */
export class PersonDotsPart {
  setPersonDots(this: Fp3dEditor, change: (d: PersonDotsSettings) => PersonDotsSettings): void {
    const now: PersonDotsSettings = this._doc.settings.person_dots ?? { people: [] };
    const next = change(structuredClone(now));
    // nobody opted in and no alignment: nothing stays in the plan
    const empty = !next.people.length && !next.align;
    this.setSettings({ person_dots: empty ? null : next });
  }

  renderPersonDots(this: Fp3dEditor) {
    const hass = this.hass;
    if (!hass) return nothing;
    // admin only: who is shown where is a privacy matter of the household
    const admin = hass.user?.is_admin === true;
    const dots = this._doc.settings.person_dots ?? { people: [] };
    const persons = Object.keys(hass.states)
      .filter((id) => id.startsWith("person."))
      .sort();
    const linkOf = (id: string): PersonDotLink => dots.people.find((p) => p.person === id) ?? { person: id, on: false };
    const setLink = (id: string, patch: Partial<PersonDotLink>) =>
      this.setPersonDots((d) => {
        const l = { ...linkOf(id), ...patch };
        const rest = d.people.filter((p) => p.person !== id);
        // a person switched off with no sources set is not kept at all
        const bare = !l.on && !l.xy && !l.distances?.length && l.radar !== false;
        return { ...d, people: bare ? rest : [...rest, l].sort((a, b) => a.person.localeCompare(b.person)) };
      });
    const placed = this._doc.floors.flatMap((f) => f.placements.map((p) => ({ id: p.entity_id, label: `${iso(entityName(hass, p.entity_id))} (${iso(f.name)})` })));
    const trackers = this.entityOptions(trackerFilter);
    const sensors = this.entityOptions(distanceFilter);
    const align = dots.align ?? null;
    const setAlign = (patch: Partial<TrackerAlign> | null) =>
      this.setPersonDots((d) => ({
        ...d,
        align: patch === null ? null : { tracker: d.align?.tracker ?? [[0, 0], [1, 0]], plan: d.align?.plan ?? [[0, 0], [1, 0]], ...(d.align?.mirror ? { mirror: true } : {}), ...patch },
      }));
    const pairField = (label: string, value: Vec2 | undefined, set: (p: Vec2) => void) =>
      html`<label class="fp3d-field"
        >${label}
        <input
          type="text"
          inputmode="decimal"
          .value=${pairText(value)}
          ?disabled=${!admin}
          @change=${(e: Event) => {
            const input = e.target as HTMLInputElement;
            const p = parsePair(input.value);
            if (p) set(p);
            else input.value = pairText(value);
          }}
      /></label>`;
    const setPoint = (key: "tracker" | "plan", i: 0 | 1, p: Vec2) => {
      const now = align ?? { tracker: [[0, 0], [1, 0]] as [Vec2, Vec2], plan: [[0, 0], [1, 0]] as [Vec2, Vec2] };
      const list: [Vec2, Vec2] = [now[key][0], now[key][1]];
      list[i] = p;
      setAlign({ [key]: list });
    };
    return html`<div class="fp3d-form">
        <p class="fp3d-sub fp3d-wide">${this.t("dots_privacy")}</p>
        ${admin ? nothing : html`<p class="fp3d-sub fp3d-wide">${this.t("dots_admin_only")}</p>`}
        ${persons.length
          ? persons.map((id) => {
              const l = linkOf(id);
              const name = entityName(hass, id);
              const found = l.on ? findDistances(hass, this._doc, id.slice(7)).filter((f) => !(l.distances ?? []).some((d) => d.sensor === f.sensor)) : [];
              const xyFirst = l.on ? xyCandidates(hass.states, id) : [];
              const list = l.distances ?? [];
              const setList = (next: PersonDotLink["distances"]) => setLink(id, { distances: next?.length ? next : null });
              return html`<label class="fp3d-check fp3d-wide"
                  ><input type="checkbox" .checked=${l.on} ?disabled=${!admin} @change=${(e: Event) => setLink(id, { on: (e.target as HTMLInputElement).checked })} />
                  ${this.t("dots_person_on", { name })}</label
                >
                ${l.on
                  ? html`${this.entitySelect(
                        this.t("dots_xy"),
                        l.xy ?? null,
                        undefined,
                        [...trackers.filter((o) => xyFirst.includes(o.id)), ...trackers.filter((o) => !xyFirst.includes(o.id))],
                        (v) => setLink(id, { xy: v && v !== "none" ? v : null }),
                      )}
                      <label class="fp3d-check fp3d-wide fp3d-indent" title=${this.t("dots_radar_hint")}
                        ><input type="checkbox" .checked=${l.radar !== false} ?disabled=${!admin} @change=${(e: Event) => setLink(id, { radar: (e.target as HTMLInputElement).checked ? null : false })} />
                        ${this.t("dots_radar")}</label
                      >
                      ${list.map(
                        (d, i) => html`${this.entitySelect(this.t("dots_distance", { n: i + 1 }), d.sensor || null, undefined, sensors, (v) =>
                            setList(list.map((o, k) => (k === i ? { ...o, sensor: v && v !== "none" ? v : "" } : o)).filter((o) => o.sensor)),
                          )}
                          ${this.entitySelect(this.t("dots_receiver", { n: i + 1 }), d.receiver || null, undefined, placed, (v) =>
                            setList(list.map((o, k) => (k === i ? { ...o, receiver: v && v !== "none" ? v : "" } : o)).filter((o) => o.receiver)),
                          )}`,
                      )}
                      ${found.length && list.length < MAX_DISTANCES
                        ? html`<button class="fp3d-btn fp3d-wide-btn" title=${this.t("dots_find_hint")} ?disabled=${!admin} @click=${() => setList([...list, ...found].slice(0, MAX_DISTANCES))}>
                            ${this.t("dots_find", { n: found.length })}
                          </button>`
                        : nothing}
                      ${list.length < MAX_DISTANCES && placed.length
                        ? html`<button
                            class="fp3d-btn fp3d-wide-btn"
                            title=${this.t("dots_distance_hint")}
                            ?disabled=${!admin}
                            @click=${() => {
                              // a new row needs both: the sensor first, the receiver from the placed devices
                              const s = sensors.find((o) => o.id.includes("distance") && !list.some((d) => d.sensor === o.id)) ?? sensors[0];
                              if (s) setList([...list, { sensor: s.id, receiver: placed[0].id }]);
                            }}
                          >
                            ${this.t("dots_distance_add")}
                          </button>`
                        : nothing}`
                  : nothing}`;
            })
          : html`<p class="fp3d-sub fp3d-wide">${this.t("no_persons")}</p>`}
        <h4 class="fp3d-wide">${this.t("dots_align")}</h4>
        <p class="fp3d-sub fp3d-wide">${this.t("dots_align_hint")}</p>
        ${pairField(this.t("dots_tracker_point", { n: 1 }), align?.tracker[0], (p) => setPoint("tracker", 0, p))}
        ${pairField(this.t("dots_plan_point", { n: 1 }), align?.plan[0], (p) => setPoint("plan", 0, p))}
        ${pairField(this.t("dots_tracker_point", { n: 2 }), align?.tracker[1], (p) => setPoint("tracker", 1, p))}
        ${pairField(this.t("dots_plan_point", { n: 2 }), align?.plan[1], (p) => setPoint("plan", 1, p))}
        <label class="fp3d-check fp3d-wide" title=${this.t("dots_mirror_hint")}
          ><input type="checkbox" .checked=${align?.mirror === true} ?disabled=${!admin} @change=${(e: Event) => setAlign({ mirror: (e.target as HTMLInputElement).checked || null })} />
          ${this.t("dots_mirror")}</label
        >
        ${align ? html`<button class="fp3d-btn fp3d-wide-btn" ?disabled=${!admin} @click=${() => setAlign(null)}>${this.t("dots_align_clear")}</button>` : nothing}
      </div>`;
  }
}
