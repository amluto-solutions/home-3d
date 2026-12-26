/** A tap on these switches them at once (#809): lamps and groups of lamps. A tap on anything else opens its sheet. */
export function tapSwitches(entityId: string): boolean {
  return entityId.startsWith("light.");
}
