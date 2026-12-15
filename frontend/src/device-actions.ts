/**
 * Own tap, hold and double-tap actions per device, set in a dashboard card's YAML (`device_actions`, by entity id) for
 * that card only (#648). They use the actions of the plan's items (item-actions.ts): the same types, names and fields,
 * the same runner. The card's setting wins over the plan's for the gesture it sets. Without the option nothing changes.
 *
 * ```yaml
 * device_actions:
 *   light.hall:
 *     tap: { action: more_info }
 *     hold: { action: perform_action, target: script.goodnight, confirm: true }
 *   cover.roof_window_blind:
 *     tap: { action: none }
 * ```
 */
import { ACTION_TYPES, GESTURES, actionRuns, type ActionOwner, type Gesture, type ItemAction, type ItemActions } from "./item-actions.ts";

/** The card option: gestures per entity id. */
export type DeviceActions = Record<string, Partial<Record<Gesture, ItemAction>>>;

/** What switches something (needs the "ask first" of its device, and does nothing on a card that only looks). */
export function switchesSomething(a: ItemAction): boolean {
  return a.action === "toggle" || a.action === "perform_action";
}

/**
 * The card's own action for a device and gesture, cleaned up, or null when the card sets none. "default" is kept: it
 * puts the plan's own action aside for this card and leaves the usual behaviour. Anything that could not run (an unknown
 * action, a navigate without a path, a perform_action that is not "domain.service") counts as not set, so a typo in the
 * YAML never swallows a tap.
 */
export function cardAction(actions: unknown, entityId: string, gesture: Gesture): ItemAction | null {
  if (!actions || typeof actions !== "object") return null;
  const owned: unknown = (actions as Record<string, unknown>)[entityId];
  const raw: unknown = owned && typeof owned === "object" ? (owned as Record<string, unknown>)[gesture] : null;
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  if (typeof a.action !== "string" || !(ACTION_TYPES as readonly string[]).includes(a.action)) return null;
  const out: ItemAction = {
    action: a.action as ItemAction["action"],
    target: typeof a.target === "string" ? a.target : null,
    data: a.data && typeof a.data === "object" && !Array.isArray(a.data) ? (a.data as Record<string, unknown>) : null,
    confirm: a.confirm === true,
    confirm_text: typeof a.confirm_text === "string" ? a.confirm_text : null,
  };
  if (out.action === "default" || out.action === "none") return out;
  return actionRuns(out, entityId) ? out : null;
}

/** How a card's options meet the view. */
export interface DeviceActionEnv {
  /** Nothing may be switched: the card only looks. */
  viewOnly: boolean;
  /** Entities that ask before they are switched. */
  asks: ReadonlySet<string>;
  /** The question for a device that asks first. */
  question(entityId: string): string;
}

/**
 * The actions of a device as the card sees them: the plan's own, with the card's own gestures on top. A card action that
 * switches something is left out on a card that only looks; one on a device that asks first asks too, even when the
 * action says nothing about it. Returns the plan's owner unchanged when the card sets nothing for the device.
 */
export function withDeviceActions(owner: ActionOwner | undefined, card: unknown, entityId: string, env: DeviceActionEnv): ActionOwner | undefined {
  let actions: ItemActions | null = null;
  for (const g of GESTURES) {
    let own = cardAction(card, entityId, g);
    if (!own) continue;
    if (switchesSomething(own)) {
      if (env.viewOnly) continue;
      const entity = own.action === "toggle" ? own.target?.trim() || entityId : entityId;
      if (!own.confirm && (env.asks.has(entityId) || env.asks.has(entity))) own = { ...own, confirm: true, confirm_text: own.confirm_text?.trim() || env.question(entity) };
    }
    actions ??= { ...(owner?.actions ?? {}) };
    actions[g] = own;
  }
  if (!actions) return owner;
  return { actions, entity: owner?.entity ?? (/^[a-z0-9_]+\.[a-z0-9_]+$/.test(entityId) ? entityId : null) };
}
