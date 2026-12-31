/**
 * A label over the house moves inside a plain box as large as the view. The browser works out the styles of an element
 * again when it moves; a box has none, a pin has many, and a turning house moves all of them in every frame.
 */
const BOX = "fp3d-at";

const boxOf = (el: HTMLElement): HTMLElement | null => (el.parentElement?.classList.contains(BOX) ? el.parentElement : null);

/** Puts a label at `translate(x, y)`; what comes after that (its own half size) stays on the label itself. */
export function moveLabel(el: HTMLElement, labels: HTMLElement, transform: string): void {
  let box = boxOf(el);
  if (!box) {
    box = document.createElement("div");
    box.className = el.classList.contains("fp3d-dev-asked") ? `${BOX} ${BOX}-front` : BOX;
    if (el.parentElement === labels) el.replaceWith(box);
    else labels.append(box);
    box.append(el);
  }
  const cut = transform.indexOf(")") + 1;
  const own = transform.slice(cut).trim();
  if (el.style.transform !== own) el.style.transform = own;
  box.style.transform = transform.slice(0, cut);
}

/** Where a label was put, in the view's pixels; null before its first place. */
export function labelAt(el: HTMLElement): { x: number; y: number } | null {
  const at = /^translate\(([-\d.e]+)px, ([-\d.e]+)px\)/.exec(boxOf(el)?.style.transform ?? "");
  return at && { x: +at[1], y: +at[2] };
}

/** The label a child of the labels' layer holds (itself before its first place). */
export const labelIn = (box: HTMLElement): HTMLElement => (box.classList.contains(BOX) ? ((box.firstElementChild as HTMLElement | null) ?? box) : box);

/** Takes a label away with its box. */
export const dropLabel = (el: HTMLElement): void => (boxOf(el) ?? el).remove();
