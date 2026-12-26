// What a TV or player shows, in words a person knows (#800): the title that plays, else the name of the app. An app id
// such as "com.example.tv" is never a name: known apps have theirs here, any other one gives nothing.

import type { HassEntity } from "./types.ts";

/** An Android or Apple app id ("com.example.tv", also with its activity), a bare number or a Samsung id. */
const APP_ID = /^(?:[a-z][\w-]*(?:\.[\w-]+){2,}|(?:com|org|net|tv|de|uk|fr|nl|io|air|app)\.[\w-]+)(?:[/:\s].*)?$|^\d{4,}$|^[A-Za-z0-9]{10}\.[\w-]+$/i;
export const isAppId = (text: string): boolean => APP_ID.test(text.trim());

/** The home screen, a screensaver or settings of a TV: nobody watches an app there. */
const HOME = /launcher|homescreen|home screen|\bbackdrop\b|dreamx|screensaver|ambient|com\.android\.(tv\.settings|systemui)|\.tvhome\b|^(android tv|google tv|default media receiver) ?(home)?$/i;

/** Ids of common apps; the first that fits. Their own spelling. */
const APPS: readonly [RegExp, string][] = [
  [/netflix/, "Netflix"],
  [/youtube.*(tvkids|kids)/, "YouTube Kids"],
  [/youtube.*music|music.*youtube/, "YouTube Music"],
  [/youtube.*unplugged/, "YouTube TV"],
  [/youtube/, "YouTube"],
  [/litefin/, "Litefin"],
  [/jellyfin/, "Jellyfin"],
  [/plexapp|\bplex\b/, "Plex"],
  [/emby/, "Emby"],
  [/kodi|xbmc/, "Kodi"],
  [/disney/, "Disney+"],
  [/amazon.*(video|avod|aiv)|primevideo|livingroom/, "Prime Video"],
  [/amazon.*music/, "Amazon Music"],
  [/spotify/, "Spotify"],
  [/apple.*(atve|tvplus|appletv|tvwatchlist)/, "Apple TV"],
  [/apple.*music/, "Apple Music"],
  [/iplayer/, "BBC iPlayer"],
  [/bbc.*sounds/, "BBC Sounds"],
  [/itvhub|itvx|air\.itv/, "ITVX"],
  [/channel4|\ball4\b/, "Channel 4"],
  [/channel5|\bmy5\b/, "5"],
  [/nowtv/, "NOW"],
  [/(hbo|wbd|discovery).*(max|stream)|hbomax/, "HBO Max"],
  [/hulu/, "Hulu"],
  [/paramount|cbs\.(ott|app)/, "Paramount+"],
  [/peacock/, "Peacock"],
  [/crunchyroll/, "Crunchyroll"],
  [/dazn/, "DAZN"],
  [/twitch/, "Twitch"],
  [/zdf/, "ZDF"],
  [/ardmediathek|\bard\b|daserste/, "ARD"],
  [/\barte\b/, "ARTE"],
  [/joyn/, "Joyn"],
  [/rtlplus|tvnow/, "RTL+"],
  [/magentatv/, "MagentaTV"],
  [/waipu/, "waipu.tv"],
  [/zattoo/, "Zattoo"],
  [/npo/, "NPO"],
  [/tubi/, "Tubi"],
  [/pluto/, "Pluto TV"],
  [/rakuten/, "Rakuten TV"],
  [/tidal|aspiro/, "TIDAL"],
  [/deezer/, "Deezer"],
  [/\bvlc|videolan/, "VLC"],
  [/smarttube|teamsmart/, "SmartTube"],
  [/stremio/, "Stremio"],
  [/steamlink|valvesoftware/, "Steam Link"],
  [/tvplayer.*live|google\.android\.tv$/, "Live TV"],
];

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** The name of the app a player runs, "" when it is on its home screen or says none that a person would know. */
export function appOf(st: HassEntity | undefined): string {
  if (!st) return "";
  const a = st.attributes;
  const own = text(a.app_name);
  if (own && !isAppId(own)) return HOME.test(own) ? "" : own;
  for (const id of [own, text(a.app_id), text(a.source)]) {
    if (!id || !isAppId(id) || HOME.test(id)) continue;
    const low = id.toLowerCase();
    const known = APPS.find(([re]) => re.test(low));
    if (known) return known[1];
  }
  return "";
}

/** Whether a TV says that it is on its home screen (or a screensaver), and nobody watches an app. */
export const atHome = (st: HassEntity | undefined): boolean => [st?.attributes.app_name, st?.attributes.app_id].map(text).some((s) => !!s && HOME.test(s));

/** The input or station chosen ("HDMI 1"); an app id is none. */
export const sourceOf = (st: HassEntity | undefined): string => {
  const s = text(st?.attributes.source);
  return isAppId(s) ? "" : s;
};

/** What to call an entry of a player's list of sources: an app id by the app's name, "" for one that no person knows. */
export function sourceName(source: string): string {
  const s = source.trim();
  if (!isAppId(s)) return s;
  if (HOME.test(s)) return "";
  const low = s.toLowerCase();
  return APPS.find(([re]) => re.test(low))?.[1] ?? "";
}

/** Whether a name is that of an app, not of an input. */
export const isAppName = (name: string): boolean => APPS.some(([, app]) => app === name);

/** The title that plays; some players name their app or give its id there. */
export const titleOf = (st: HassEntity | undefined): string => {
  const s = text(st?.attributes.media_title);
  return isAppId(s) ? "" : s;
};

/** What a player shows, best first: title, app, input. "" when it says nothing of use. */
export const shownOn = (st: HassEntity | undefined): string => titleOf(st) || appOf(st) || sourceOf(st);

/**
 * Whether someone watches a TV that reports no more than "on" or "idle" (Android TV, Fire TV): it runs an app that is
 * not its home screen, or an input is chosen. Known or not: an app without a name is still being watched.
 */
export function tvInUse(st: HassEntity | undefined): boolean {
  if (!st) return false;
  if (["playing", "paused", "buffering"].includes(st.state)) return true;
  if (st.state !== "on" && st.state !== "idle") return false;
  const a = st.attributes;
  const app = [text(a.app_id), text(a.app_name)].filter(Boolean);
  if (app.length) return !app.some((s) => HOME.test(s));
  return st.state === "on" && !!sourceOf(st);
}
