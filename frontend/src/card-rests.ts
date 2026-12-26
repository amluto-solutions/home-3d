// Which floating cards show at all (#799): only what plays, prints, runs, charges or warns has one by itself. A device that
// is off or idle has its icon in its own room, and a tap on that opens its sheet. Each card can be set to show always, or
// never, on this device (#842): what a person chose goes before this rule.
//
// The two lists are kept as they were read before: home3d.tv_hidden (the closed cards, #670) and home3d.cards_always.

/** When a card shows: null is by itself, while it has something to say. */
export type CardWhen = "always" | "never" | null;

export const cardWhen = (key: string, hidden: ReadonlySet<string>, always: ReadonlySet<string>): CardWhen => (hidden.has(key) ? "never" : always.has(key) ? "always" : null);

/** What the menu sends ("always|<key>", "never|<key>", "auto|<key>"; a key may hold the sign itself). */
export function readCardChoice(value: string): { key: string; when: CardWhen } {
  const at = value.indexOf("|");
  const when = value.slice(0, at);
  return { key: value.slice(at + 1), when: when === "always" || when === "never" ? when : null };
}

/** What the rule reads of a card, or of what is drawn on it. */
export interface CardNow {
  /** Chosen to show whatever the device does (#842). */
  always?: boolean;
  media?: { rests?: boolean };
  printer?: { phase?: string };
  car?: { charging: boolean; climateOn: boolean | null };
}

/** A printer with nothing on its plate; an error, a pause and a finished print still have something to say. */
const PRINTER_RESTS = /^(idle|offline)$/;

/** Paused, idle or off: no card by itself (a tap on a TV or a speaker shows it all the same, #833). */
export const cardRests = (c: CardNow): boolean => !c.always && (!!c.media?.rests || PRINTER_RESTS.test(c.printer?.phase ?? "") || (!!c.car && !c.car.charging && !c.car.climateOn));
