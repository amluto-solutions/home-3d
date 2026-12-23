// Whether a 3D view follows a SpaceMouse (#766): this device's setting, off until someone connects one in Settings. Only
// then is the code that reads it loaded (viewer/spacemouse.ts).

const on = (): boolean => {
  try {
    return localStorage.getItem("home3d.spacemouse") === "1";
  } catch {
    return false;
  }
};

/** `el` is the view, `viewer` what draws in it now. The function given back ends it. */
export function followSpaceMouse(el: HTMLElement, viewer: () => unknown): () => void {
  // a browser that cannot read one
  if (!("hid" in navigator)) return () => undefined;
  let stop: (() => void) | null = null;
  let gone = false;
  const sync = () => {
    if (!on()) {
      stop?.();
      stop = null;
    } else if (!stop)
      import("./viewer/spacemouse.ts").then(
        (m) => !gone && on() && (stop ??= m.steer(el, viewer as Parameters<typeof m.steer>[1])),
        (err: unknown) => console.error("Home 3D: a part of the page failed to load", err),
      );
  };
  sync();
  // changed on this page, and in another tab
  window.addEventListener("device-change", sync);
  window.addEventListener("storage", sync);
  return () => {
    gone = true;
    window.removeEventListener("device-change", sync);
    window.removeEventListener("storage", sync);
    stop?.();
  };
}
