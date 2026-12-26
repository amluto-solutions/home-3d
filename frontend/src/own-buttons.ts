// The house's favourites as the first screen shows them (#813): the plan's own buttons (settings.buttons) and its favourite
// devices, scenes and scripts (settings.favorites). A favourite says how things are: a button that switches lights counts
// those that are on, whichever way it names them (entities, a list, an area). Pure code.

import { entityAreaId, isActive, isUnavailable } from "./devices.ts";
import { translate } from "./i18n.ts";
import { lightsOnce } from "./lights-once.ts";
import type { Building, CustomButton } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

/** Everything a value of a button's data names: a list, a text with commas, one name. */
const names = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(names) : typeof v === "string" ? v.split(",").map((x) => x.trim()).filter(Boolean) : []);

/** The entities a button is about, as its data say; empty: it does not tell. */
export function buttonEntities(hass: HomeAssistant, btn: CustomButton): string[] {
  if (btn.action === "more_info") return btn.target && hass.states[btn.target] ? [btn.target] : [];
  if (btn.action !== "service") return [];
  const data = btn.data ?? {};
  const not = new Set([...names(data.exclude), ...names(data.except)]);
  const target = (data.target ?? {}) as Record<string, unknown>;
  const said = Object.entries({ ...data, ...target }).flatMap(([k, v]) => (["exclude", "except", "target"].includes(k) ? [] : names(v))).filter((x) => hass.states[x]);
  const areas = new Set([...names(data.area), ...names(data.area_id), ...names(target.area_id)]);
  // an area named in a button of lights: its lights
  const lights = areas.size ? Object.keys(hass.states).filter((id) => id.startsWith("light.") && areas.has(entityAreaId(hass, id) ?? "") && !(hass.entities?.[id] as { hidden?: boolean } | undefined)?.hidden) : [];
  return [...new Set([...said, ...lights])].filter((id) => !not.has(id));
}

let memo: { buttons: unknown; entities: unknown; of: Map<string, string[]> } | null = null;
/** As buttonEntities, once per plan and registry: an area is looked up in all states. */
function entitiesOf(hass: HomeAssistant, b: Building, btn: CustomButton): string[] {
  if (!memo || memo.buttons !== b.settings.buttons || memo.entities !== hass.entities) memo = { buttons: b.settings.buttons, entities: hass.entities, of: new Map() };
  let ids = memo.of.get(btn.id);
  if (!ids) memo.of.set(btn.id, (ids = buttonEntities(hass, btn)));
  return ids;
}

/** What has no state worth a word of its own: it starts something and is done. */
const RUNNER = /^(script|scene|button|input_button|automation)\./;
const DEVICE = /^(cover|valve|light|switch|fan|lock|media_player|vacuum|climate|humidifier)\./;

/** What the scripts and automations are about, asked once each (search/related). */
const related = new WeakMap<object, Map<string, string[] | null>>();
function relatedOf(hass: HomeAssistant, id: string): string[] {
  const key = hass.connection;
  if (!key || typeof hass.callWS !== "function") return [];
  let known = related.get(key);
  if (!known) related.set(key, (known = new Map()));
  const has = known.get(id);
  if (has !== undefined) return has ?? [];
  known.set(id, null);
  // a read-only Home Assistant (time travel) may refuse the command by throwing at once, not as a rejected promise
  void Promise.resolve()
    .then(() => hass.callWS<{ entity?: string[]; device?: string[] }>({ type: "search/related", item_type: id.slice(0, id.indexOf(".")), item_id: id }))
    .then((r) => known.set(id, r?.entity?.some((x) => DEVICE.test(x)) ? r.entity : (r?.device ?? []).flatMap((d) => ofDevice(hass, d))))
    // no right to ask, or an old Home Assistant: the tile has no second line
    .catch(() => undefined);
  return [];
}

const ofDevice = (hass: HomeAssistant, device: string): string[] => Object.values(hass.entities ?? {}).filter((e) => e.device_id === device).map((e) => e.entity_id);

/** The one device a script, automation or button moves or switches; null: none, several, or not known. */
export function movedDevice(hass: HomeAssistant, id: string): string | null {
  const own = hass.entities?.[id]?.device_id;
  const all = /^(script|automation)\./.test(id) ? relatedOf(hass, id) : id.startsWith("button.") && own ? ofDevice(hass, own) : [];
  const can = [...new Set(all)].filter((x) => DEVICE.test(x) && hass.states[x]);
  if (can.length === 1) return can[0]!;
  // a blind with its motor's switches is still one blind; with lamps or a TV it is a scene
  const covers = can.filter((x) => x.startsWith("cover."));
  return covers.length === 1 && can.every((x) => /^(cover|switch)\./.test(x)) ? covers[0]! : null;
}

/** How a device is, in a word or two: "10 % open", "Off", "Docked". */
export function deviceWords(hass: HomeAssistant, id: string): string {
  const st = hass.states[id];
  if (!st || isUnavailable(st)) return translate(hass, "home_no_answer");
  const domain = id.slice(0, id.indexOf("."));
  if (domain === "cover" || domain === "valve") {
    const at = st.attributes.current_position;
    if (st.state === "open" && typeof at === "number" && at > 0 && at < 100) return translate(hass, "ds_open_n", { n: Math.round(at) });
    if (st.state === "open" || st.state === "closed") return translate(hass, st.state === "open" ? "home_open" : "home_closed");
  }
  if (domain === "lock" && (st.state === "locked" || st.state === "unlocked")) return translate(hass, st.state === "locked" ? "home_locked" : "home_unlocked");
  if (st.state === "on" || st.state === "off") return translate(hass, st.state === "on" ? "home_on" : "home_off");
  const word = (hass as { formatEntityState?(st: unknown): string }).formatEntityState?.(st) ?? st.state.replace(/_/g, " ");
  return word.charAt(0).toLocaleUpperCase() + word.slice(1);
}

/** What a tile says about a script, scene or button: the device it moves, "Runs" while it runs, else nothing. */
export function runnerWords(hass: HomeAssistant, id: string): string {
  if (/^script\./.test(id) && hass.states[id]?.state === "on") return translate(hass, "home_runs");
  const one = movedDevice(hass, id);
  return one ? deviceWords(hass, one) : "";
}

/** The script, scene or button that an own button starts: named in its data, or the action itself (script.<name>). */
const runnerOf = (hass: HomeAssistant, btn: CustomButton, ids: string[]): string | null => ids.find((id) => RUNNER.test(id)) ?? (btn.action === "service" && btn.target && RUNNER.test(btn.target) && hass.states[btn.target] ? btn.target : null);

export function buttonState(hass: HomeAssistant, b: Building, btn: CustomButton): { on: boolean; detail: string } {
  const ids = entitiesOf(hass, b, btn);
  const lights = lightsOnce(hass, ids.filter((id) => id.startsWith("light.") && !isUnavailable(hass.states[id])));
  if (lights.length) {
    const on = lights.filter((id) => hass.states[id]?.state === "on").length;
    return { on: on > 0, detail: on ? translate(hass, "home_night_n_on", { n: on }) : translate(hass, "home_off") };
  }
  const things = ids.filter((id) => !RUNNER.test(id) && !id.startsWith("light."));
  if (things.length === 1) {
    const st = hass.states[things[0]!];
    return { on: !isUnavailable(st) && /^(switch|input_boolean|fan|media_player|vacuum)\./.test(things[0]!) && isActive(st), detail: deviceWords(hass, things[0]!) };
  }
  const runner = runnerOf(hass, btn, ids);
  return { on: false, detail: runner ? runnerWords(hass, runner) : "" };
}

const NIGHT = /good.?night|bed.?time|gute.?nacht|schlafen|bonne.?nuit|coucher|buenas.?noches|buona.?notte|welterusten|god.?nat|dobranoc|boa.?noite/i;

/** The home's own "Good night" among its buttons and favourites: the page offers it beside switching off. */
export function ownNight(hass: HomeAssistant, b: Building): string | null {
  const btn = (b.settings.buttons ?? []).find((x) => NIGHT.test(x.label));
  if (btn) return `button:${btn.id}`;
  return (b.settings.favorites ?? []).find((id) => /^(scene|script|button|input_button|automation)\./.test(id) && NIGHT.test(`${id.replace(/_/g, " ")} ${String(hass.states[id]?.attributes.friendly_name ?? "")}`)) ?? null;
}

/** The favourites as tiles: the own buttons in their order, then the favourite devices that exist. */
export function favouriteRefs(hass: HomeAssistant, b: Building): string[] {
  return [...(b.settings.buttons ?? []).map((x) => `button:${x.id}`), ...(b.settings.favorites ?? []).filter((id) => hass.states[id])];
}
