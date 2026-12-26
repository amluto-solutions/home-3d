// A picture that does not load (a TV's cover, a camera that is away) leaves nothing behind, never the browser's sign for a
// broken picture (#809): `<img src=${url} @error=${pictureGone} @load=${pictureHere}>`. The box round it carries
// `data-no-picture` until a picture loads again, so its style can show something else there. broken-picture.test.ts fails
// for a picture of Home Assistant without it. One that has come carries `data-here`: Home Assistant may take a minute for it
// or never send it, and no empty box waits for it meanwhile.

const mark = (e: Event, gone: boolean): void => {
  const img = e.currentTarget as HTMLElement;
  img.style.visibility = gone ? "hidden" : "";
  img.toggleAttribute("data-here", !gone);
  img.parentElement?.toggleAttribute("data-no-picture", gone);
};

export const pictureGone = (e: Event): void => mark(e, true);
export const pictureHere = (e: Event): void => mark(e, false);
