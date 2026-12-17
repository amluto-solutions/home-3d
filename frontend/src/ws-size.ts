// The size of a websocket message (#375). Home Assistant takes one of at most 4 MiB (custom_components/home_3d/
// packs.py MAX_MESSAGE_BYTES); a larger one drops the connection instead of answering. Imports and backups measure
// what they send first: a pack too large says so ("too_large"), and a backup's packs go ahead in parts
// (home_3d/backup/stage) when they don't fit with the rest. A large plan goes ahead as pieces of its JSON (#674).

import type { Building } from "./model.ts";
import type { HomeAssistant } from "./types.ts";

/** The room in one message, in bytes: 4 MiB less what the message id and the connection add. */
export const MESSAGE_ROOM = 4 * 1024 * 1024 - 4096;

/** The bytes a message takes on the wire: its JSON in UTF-8. */
export const messageBytes = (msg: unknown): number => new TextEncoder().encode(JSON.stringify(msg)).length;

/** An error with a code, as a refused websocket call has. */
export const sizeError = (code: string, message: string): Error & { code: string } => Object.assign(new Error(message), { code });

/** Refuses a message that would not fit (`code`, before anything is sent). */
export function checkFits(msg: unknown, code = "too_large"): void {
  const bytes = messageBytes(msg);
  if (bytes > MESSAGE_ROOM) throw sizeError(code, `${bytes} bytes as sent, at most ${MESSAGE_ROOM}`);
}

/** The largest plan that is saved or restored, as its JSON in bytes (#674): staged_plan.py MAX_PLAN_BYTES. */
export const MAX_PLAN_BYTES = 32 * 1024 * 1024;

/** Characters of a plan's JSON in one part: any of them takes at most three bytes, or two when escaped again. */
const PART = 1024 * 1024;

/** Sends a plan ahead in parts (`building/stage`, #674) and gives the token for the save or the restore that follows on
 * the same connection. A plan over the limit is refused before anything is sent. */
export async function stagePlan(hass: HomeAssistant, building: Building, code = "too_large"): Promise<string> {
  const json = JSON.stringify(building);
  const bytes = new TextEncoder().encode(json).length;
  if (bytes > MAX_PLAN_BYTES) throw sizeError(code, `${bytes} bytes, at most ${MAX_PLAN_BYTES}`);
  let token: string | undefined;
  for (let i = 0; i < json.length; ) {
    let end = i + PART;
    // a character of two halves (an emoji) stays whole
    if (/[\ud800-\udbff]/.test(json[end - 1] ?? "")) end--;
    token = (await hass.callWS<{ token: string }>({ type: "home_3d/building/stage", part: json.slice(i, end), ...(token ? { token } : {}) })).token;
    i = end;
  }
  return token!;
}

/** Whether a failed call means the connection dropped (the file is not at fault): the lost-connection error or code 3. */
export function isConnectionLost(text: string): boolean {
  return /connection lost|not_connected|^3$/i.test(text);
}
