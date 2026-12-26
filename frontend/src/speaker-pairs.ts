// A left and a right speaker that play the same are one device in the room: one card, one set of rings (#830). Home
// Assistant's own group says so where there is one. Without it they are a pair when they stand in one room, their names
// (in the plan, in Home Assistant, or of the entity) differ only in the side, and they say the same: the same state and
// the same music. Two speakers with different music stay two.
import { shownOn } from "./app-name.ts";
import type { HomeAssistant } from "./types.ts";

export interface Speaker {
  id: string;
  floorId: string;
  /** The room it stands in; null: in none. */
  room: string | null;
  x: number;
  z: number;
  top: number;
  name: string;
}

export interface SpeakerPair {
  /** Its players, the one that speaks for them first. */
  ids: string[];
  /** Between them. */
  x: number;
  z: number;
  top: number;
  /** The name without the side; null when their names say no side. */
  name: string | null;
}

const LEFT = "left|links|gauche|izquierd[ao]|esquerd[ao]|sinistr[ao]|venstre|vänster|lew[yae]|lev[ýáé]|stânga|vasen|bal|sol|αριστερ[άόή]|лев(?:ый|ая|ое)|лів(?:ий|а|е)|左";
const RIGHT = "right|rechts|droite?|derech[ao]|direit[ao]|destr[ao]|høyre|højre|höger|praw[yae]|prav[ýáé]|dreapta|oikea|jobb|sağ|δεξι[άόή]|прав(?:ый|ая|ое|ий|а|е)|右";
const side = (words: string) => new RegExp(`(^|[\\s_.,()\\-–:])(?:${words}|${words === LEFT ? "l" : "r"})(?=$|[\\s_.,()\\-–:\\d])`, "iu");
const SIDES = [side(LEFT), side(RIGHT)] as const;

/** Which side a name says, and the name without it. */
export function sideOf(name: string): { side: 0 | 1; rest: string } | null {
  const at = SIDES.map((re) => re.test(name));
  if (at[0] === at[1]) return null;
  const k = at[0] ? 0 : 1;
  const rest = name.replace(SIDES[k], "$1").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").replace(/^[\s,–:\-]+|[\s,–:\-]+$/g, "");
  return { side: k, rest };
}

/** The pairs among the speakers of the plan (each player once), under every player of them. */
export function speakerPairs(hass: HomeAssistant, list: readonly Speaker[]): Map<string, SpeakerPair> {
  const members = (id: string): readonly string[] => {
    const m = hass.states[id]?.attributes.group_members;
    return Array.isArray(m) ? (m as string[]) : [];
  };
  const says = (id: string) => {
    const st = hass.states[id];
    return st ? `${st.state}|${shownOn(st)}|${st.attributes.media_artist ?? ""}` : null;
  };
  const names = (s: Speaker) => [s.name, hass.states[s.id]?.attributes.friendly_name, s.id.split(".")[1]].filter((n): n is string => typeof n === "string").map(sideOf);
  const sides = (a: Speaker, b: Speaker) => {
    const [p, q] = [names(a), names(b)];
    return p.some((m, i) => !!m && !!q[i] && m.side !== q[i]!.side && m.rest.toLowerCase() === q[i]!.rest.toLowerCase());
  };
  const out = new Map<string, SpeakerPair>();
  for (const a of list) {
    if (out.has(a.id) || !a.room) continue;
    const ids = [a, ...list.filter((b) => b !== a && b.room === a.room && b.floorId === a.floorId && !out.has(b.id) && (members(a.id).includes(b.id) || members(b.id).includes(a.id)))];
    if (ids.length < 2) {
      const b = list.find((b) => b !== a && b.room === a.room && b.floorId === a.floorId && !out.has(b.id) && says(a.id) === says(b.id) && sides(a, b));
      if (b) ids.push(b);
    }
    if (ids.length < 2) continue;
    const mean = (k: "x" | "z" | "top") => ids.reduce((n, s) => n + s[k], 0) / ids.length;
    const own = [a.name, hass.states[a.id]?.attributes.friendly_name].filter((n): n is string => typeof n === "string").map(sideOf).find((n) => n?.rest);
    const pair: SpeakerPair = { ids: ids.map((s) => s.id), x: mean("x"), z: mean("z"), top: mean("top"), name: ids.length === 2 ? (own?.rest ?? null) : null };
    for (const s of ids) out.set(s.id, pair);
  }
  return out;
}
