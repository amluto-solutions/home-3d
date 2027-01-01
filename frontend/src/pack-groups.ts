// Made by scripts/pack-groups.mjs from pack_names.json; do not edit.
import type { LibraryGroup } from "./library-index.ts";

/** The packs that do not come with Home 3D, by the group of the library they have items for. */
const PACKS: Partial<Record<LibraryGroup, string>> = {
  sofa: "amluto.european-home amluto.ikea-uk amluto.valentine",
  seating: "amluto.celebrations amluto.european-home amluto.hobby amluto.ikea-uk",
  table: "amluto.celebrations amluto.easter amluto.european-home amluto.games amluto.hobby amluto.ikea-uk amluto.valentine",
  storage: "amluto.celebrations amluto.european-home amluto.games amluto.hobby amluto.ikea-uk amluto.workshop",
  bed: "amluto.european-home amluto.ikea-uk amluto.valentine",
  kitchen: "amluto.celebrations amluto.european-home amluto.ikea-uk amluto.workshop",
  bath: "amluto.european-home amluto.hobby amluto.ikea-uk",
  lamp: "amluto.electrical amluto.european-home amluto.hobby amluto.ikea-uk amluto.lights-christmas amluto.lights-modern amluto.lights-strips amluto.outdoor-hardscape amluto.workshop",
  deco: "amluto.celebrations amluto.easter amluto.european-home amluto.festive amluto.games amluto.garden-kitchen amluto.garden-water amluto.halloween amluto.hobby amluto.ikea-uk amluto.outdoor-plants amluto.valentine amluto.windows",
  outdoor: "amluto.celebrations amluto.easter amluto.electrical amluto.european-home amluto.festive amluto.games amluto.garden-kitchen amluto.garden-living amluto.garden-tools amluto.garden-water amluto.ikea-uk amluto.lights-christmas amluto.lights-outdoor amluto.outdoor-hardscape amluto.outdoor-plants amluto.valentine amluto.windows amluto.workshop",
  media: "amluto.electrical amluto.games amluto.hobby amluto.ikea-uk",
  office: "amluto.ikea-uk",
  kids: "amluto.easter amluto.european-home amluto.games amluto.garden-living amluto.ikea-uk amluto.windows",
  household: "amluto.electrical amluto.european-home amluto.hobby amluto.ikea-uk amluto.workshop",
  tech: "amluto.electrical amluto.european-home amluto.ikea-uk amluto.makers amluto.unifi amluto.windows",
  heating: "amluto.electrical amluto.european-home",
  energy: "amluto.electrical amluto.workshop",
  sport: "amluto.games amluto.hobby",
  pets: "amluto.garden-living amluto.ikea-uk",
  vehicle: "amluto.european-home",
  architecture: "amluto.electrical amluto.european-home",
};

/** Those that do come with it: only where nothing at all is installed, as in the demo on the website. */
const SHIPPED: Partial<Record<LibraryGroup, string>> = {
  sofa: "amluto.living",
  seating: "amluto.household amluto.living amluto.office",
  table: "amluto.bedroom amluto.household amluto.living",
  storage: "amluto.bedroom amluto.household",
  bed: "amluto.bedroom amluto.household",
  kitchen: "amluto.kitchen-bath",
  bath: "amluto.household amluto.kitchen-bath",
  lamp: "amluto.devices amluto.living amluto.office",
  deco: "amluto.decor",
  outdoor: "amluto.outdoor",
  media: "amluto.devices amluto.living amluto.office",
  office: "amluto.office",
  kids: "amluto.bedroom amluto.outdoor",
  household: "amluto.household",
  tech: "amluto.devices amluto.household amluto.it amluto.office",
  heating: "amluto.devices amluto.living amluto.outdoor",
  energy: "amluto.devices",
  sport: "amluto.outdoor",
  pets: "amluto.household amluto.outdoor",
  vehicle: "amluto.outdoor",
  stairs: "amluto.household",
  architecture: "amluto.household",
};

/** How many packs that are not installed have items for a group. */
export const packsWith = (group: LibraryGroup, installed: ReadonlySet<string>): number => ((PACKS[group] ?? "") + " " + (installed.size ? "" : (SHIPPED[group] ?? ""))).split(" ").filter((id) => id && !installed.has(id)).length;
