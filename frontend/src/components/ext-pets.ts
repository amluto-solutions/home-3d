// The pets on the Extensions page (#818): a row for each, which opens to what it is and where it lives. Drawn by
// extensions.ts; a chunk of its own (editor/lazy.ts), loaded when the pets are opened.

import { html, nothing, type TemplateResult } from "lit";
import type { I18nKey } from "../i18n.ts";
import { DOG_BREEDS, PET_EYES, PET_FURS_OF, PET_POSES, type Building, type Pet } from "../model.ts";
import { firstSpot, isStaticPet, petFloor, petSpots, setPetStatic } from "../pet-place.ts";
import { extIcon } from "./ext-icons.ts";

/** What the pets need from the page. */
export interface PetsHost {
  building: Building;
  t: (key: I18nKey, vars?: Record<string, string | number>) => string;
  /** The open rows of the page (a pet's is "pet:<id>"). */
  open: ReadonlySet<string>;
  toggle: (key: string) => void;
  funSwitch: (on: boolean, label: string, set: (on: boolean) => void) => TemplateResult;
  hint: (key: I18nKey) => unknown;
  edit: (fn: (b: Building) => void) => void;
}

const FACE = { cat: "🐱", dog: "🐶", rabbit: "🐰" } as const;
const TURNS = [0, 45, 90, 135, 180, 225, 270, 315];

export function petsForm(h: PetsHost): TemplateResult {
  const { t, building } = h;
  const pets = building.settings.pets ?? null;
  const list = pets?.list ?? [];
  // the floors to live on, lowest first (a pet without a floor lives on the lowest)
  const floors = building.floors.filter((f) => f.rooms.length).sort((a, b) => a.elevation - b.elevation);
  const set = (fn: (p: { on: boolean; list: Pet[]; roam?: boolean }) => void) =>
    h.edit((b) => {
      const p = { ...b.settings.pets, on: b.settings.pets?.on !== false, list: [...(b.settings.pets?.list ?? [])] };
      fn(p);
      b.settings.pets = p;
    });
  const change = (id: string, patch: Partial<Pet>) => set((p) => (p.list = p.list.map((x) => (x.id === id ? { ...x, ...patch } : x))));
  const kindName = (kind: Pet["kind"]) => t(`pet_kind_${kind}`).replace(/^\P{L}+/u, "");
  const field = (label: I18nKey, control: TemplateResult) => html`<label class="fp3d-field"><span>${t(label)}</span>${control}</label>`;
  const select = (label: I18nKey, options: { value: string; text: string; on: boolean }[], pick: (value: string) => void) =>
    field(label, html`<select @change=${(e: Event) => pick((e.target as HTMLSelectElement).value)}>${options.map((o) => html`<option value=${o.value} ?selected=${o.on}>${o.text}</option>`)}</select>`);

  const form = (pet: Pet) => html`<div class="in">
    <div class="fields">
      ${field("pet_name", html`<input type="text" maxlength="30" .value=${pet.name} @change=${(e: Event) => change(pet.id, { name: (e.target as HTMLInputElement).value.trim() })} />`)}
      ${select("pet_kind", (["cat", "dog", "rabbit"] as const).map((k) => ({ value: k, text: t(`pet_kind_${k}`), on: pet.kind === k })), (v) => {
        // another kind: a fur it comes in, a dog a breed
        const kind = v as Pet["kind"];
        const furs = PET_FURS_OF[kind];
        change(pet.id, { kind, fur: furs.includes(pet.fur) ? pet.fur : furs[0], breed: kind === "dog" ? (pet.breed ?? "labrador") : null });
      })}
      ${pet.kind === "dog" ? select("pet_breed", DOG_BREEDS.map((r) => ({ value: r, text: t(`pet_breed_${r}`), on: (pet.breed ?? "labrador") === r })), (breed) => change(pet.id, { breed })) : nothing}
      ${select("pet_fur", PET_FURS_OF[pet.kind].map((c) => ({ value: c, text: t(`pet_fur_${c}` as I18nKey), on: pet.fur === c })), (fur) => change(pet.id, { fur }))}
      ${select("pet_eyes", PET_EYES.map((c) => ({ value: c, text: t(`pet_eyes_${c}`), on: (pet.eyes ?? "dark") === c })), (eyes) => change(pet.id, { eyes: eyes as Pet["eyes"] }))}
      ${floors.length > 1 ? select("pet_floor", floors.map((f, i) => ({ value: i === 0 ? "" : f.id, text: f.name, on: (pet.floor_id ?? floors[0]!.id) === f.id })), (id) => change(pet.id, { floor_id: id || null })) : nothing}
      ${select(
        "pet_mode",
        [
          { value: "roaming", text: t("pet_roaming"), on: !isStaticPet(pet) },
          { value: "static", text: t("pet_static"), on: isStaticPet(pet) },
        ],
        (v) => set((p) => (p.list = p.list.map((x) => (x.id === pet.id ? setPetStatic(x, v === "static", petFloor(building, x)) : x)))),
      )}
      ${isStaticPet(pet)
        ? html`${select("pet_pose", PET_POSES.map((k) => ({ value: k, text: t(`pet_pose_${k}`), on: (petSpots(pet)[0]?.pose ?? "sit") === k })), (pose) => change(pet.id, firstSpot(pet, { pose: pose as Pet["pose"] })))}
          ${select(
            "pet_turn",
            [{ value: "", text: t("pet_turn_auto"), on: petSpots(pet)[0]?.rotation == null }, ...TURNS.map((d) => ({ value: String(d), text: `${d}°`, on: petSpots(pet)[0]?.rotation === d }))],
            (v) => change(pet.id, firstSpot(pet, { rotation: v === "" ? null : Number(v) })),
          )}`
        : nothing}
    </div>
    ${isStaticPet(pet) ? html`<p class="sub">${t("pet_static_hint")}</p>` : nothing}
    <div class="acts"><button class="fp3d-btn fp3d-danger" @click=${() => set((p) => (p.list = p.list.filter((x) => x.id !== pet.id)))}>${t("delete")}</button></div>
  </div>`;

  return html`<div class="rows">
      ${h.funSwitch(pets?.on !== false, t("pets_show"), (v) => set((p) => (p.on = v)))} ${h.funSwitch(pets?.roam !== false, t("pets_roam"), (v) => set((p) => (p.roam = v)))}
      ${list.map((pet) => {
        const key = `pet:${pet.id}`;
        const open = h.open.has(key);
        return html`<div class="fold ${open ? "open" : ""}">
          <button class="row" aria-expanded=${open} @click=${() => h.toggle(key)}>
            <span class="pic" aria-hidden="true">${FACE[pet.kind]}</span><span class="name">${pet.name || kindName(pet.kind)}</span>${pet.name ? html`<small>${kindName(pet.kind)}</small>` : nothing}${extIcon(open ? "x" : "right", 18, "end")}
          </button>
          ${open ? form(pet) : nothing}
        </div>`;
      })}
      ${list.length < 8
        ? html`<button
            class="row"
            @click=${() => {
              const id = `pet_${Date.now().toString(36)}`;
              set((p) => p.list.push({ id, kind: "cat", name: "", fur: PET_FURS_OF.cat[p.list.length % PET_FURS_OF.cat.length]! }));
              h.toggle(`pet:${id}`);
            }}
          >
            <span class="pic">${extIcon("plus")}</span><span class="name">${t("pet_add")}</span>
          </button>`
        : nothing}
    </div>
    ${h.hint("pets_roam_hint")}`;
}
