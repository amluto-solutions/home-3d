// Every choice of ours opens our own list (#827): the panel, the editor, the settings, the dialogs and the card's editor keep
// their plain <select> as the field and as what holds the value, and here its opening is taken over, by the mouse, a finger
// and the keyboard. So a form needs nothing more than a <select> with its `change`. The list itself is a chunk of its own
// (components/choice-list.ts), fetched when a finger or the mouse comes down on a field.

import { loadChoiceList } from "./load-parts.ts";

/** The field a press or a key is about; null: none of ours, or one that shows its rows all the time. */
export function fieldOf(path: readonly EventTarget[]): HTMLSelectElement | null {
  const el = path[0] as HTMLSelectElement | undefined;
  if (el?.tagName !== "SELECT" || el.disabled || el.multiple || el.size > 1) return null;
  return path.some((n) => /^(HOME-3D|FP3D-)/.test((n as Element).tagName ?? "")) ? el : null;
}

/** The keys that open a list; the others stay the field's own (a letter, the plain arrows). */
export const opens = (e: Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey">): boolean =>
  !e.ctrlKey && !e.metaKey && (e.key === " " || e.key === "Enter" || e.key === "F4" || (e.altKey && (e.key === "ArrowDown" || e.key === "ArrowUp")));

function open(field: HTMLSelectElement): void {
  loadChoiceList().then(
    () => (document.createElement("h3d-choice-list") as import("./components/choice-list.ts").Fp3dChoiceList).show(field),
    // no connection: the browser's own list is better than none
    () => field.showPicker?.(),
  );
}

/** From here a finger scrolls: that is no tap. */
const TRAVEL = 10;
let finger: { x: number; y: number } | null = null;

const HEAR: Record<string, (e: Event, field: HTMLSelectElement) => void> = {
  pointerdown: () => void loadChoiceList().catch(() => undefined),
  // the mouse, and a finger's made up mouse: not the browser's list
  mousedown: (e, field) => {
    if ((e as MouseEvent).button) return;
    e.preventDefault();
    field.focus({ preventScroll: true });
  },
  // a finger: iOS opens its wheel by what comes after this
  touchend: (e, field) => {
    const t = (e as TouchEvent).changedTouches[0];
    if (!finger || !t || !e.cancelable || Math.hypot(t.clientX - finger.x, t.clientY - finger.y) > TRAVEL) return;
    e.preventDefault();
    field.focus({ preventScroll: true });
    open(field);
  },
  // the mouse's click, and the one a tap on the field's label makes
  click: (_, field) => open(field),
  keydown: (e, field) => {
    if (!opens(e as KeyboardEvent)) return;
    e.preventDefault();
    e.stopPropagation();
    open(field);
  },
};

const once = globalThis as { __home3dSelects?: boolean };
if (typeof document !== "undefined" && typeof document.addEventListener === "function" && !once.__home3dSelects) {
  once.__home3dSelects = true;
  document.addEventListener("touchstart", (e) => (finger = e.touches.length === 1 ? { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY } : null), { capture: true, passive: true });
  // at the document, so what the window takes away first (a tap beside something open, tap-outside.ts) opens nothing
  for (const [type, hear] of Object.entries(HEAR))
    document.addEventListener(
      type,
      (e) => {
        const field = fieldOf(e.composedPath());
        if (field) hear(e, field);
      },
      { capture: true, passive: false },
    );
}
