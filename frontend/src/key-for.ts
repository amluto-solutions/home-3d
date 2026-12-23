// Whose Escape it is (#761): a key press goes to the focused element, and that may be nothing in particular (the page) or
// something beside the view (the bar, Home Assistant's side bar). It is the view's all the same – unless the focus is in a
// dialog that lies over it: a question of ours, or Home Assistant's details of a device.

const DIALOG = "dialog,[role=dialog],[role=alertdialog],[aria-modal=true]";

/** Whether the key press is for `host` (the panel, or the card with the view in it). */
export function keyFor(e: Event, host: EventTarget): boolean {
  const path = e.composedPath();
  if (path.includes(host)) return true;
  return !path.some((n) => typeof (n as Element).matches === "function" && ((n as Element).matches(DIALOG) || /dialog/i.test((n as Element).tagName)));
}
