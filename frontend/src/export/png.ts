// A picture of the 3D view (#634): the view drawn once more at 1, 2 or 4 times its size on screen (more pixels, the same
// camera), copied off at once. The labels, pins and buttons are page elements over the canvas, so they are never in it.
// The renderer clears to transparent; without a transparent background the stage's colour and the sky go underneath.

/** What the picture needs of the 3D view (its renderer, scene and camera; read at run time). */
export interface ViewerPicture {
  renderer: {
    domElement: HTMLCanvasElement;
    getPixelRatio(): number;
    setPixelRatio(ratio: number): void;
    render(scene: unknown, camera: unknown): void;
    getContext(): WebGLRenderingContext | WebGL2RenderingContext;
  };
  scene: unknown;
  camera: unknown;
  invalidate?(): void;
}

/** The picture's size in pixels for a factor (1 = the view's size on screen), held under what the GPU can draw. */
export function pictureSize(cssW: number, cssH: number, factor: number, maxSide: number): { w: number; h: number; ratio: number } {
  const ratio = Math.max(0.1, Math.min(factor, maxSide / Math.max(1, cssW), maxSide / Math.max(1, cssH)));
  return { w: Math.max(1, Math.round(cssW * ratio)), h: Math.max(1, Math.round(cssH * ratio)), ratio };
}

/** The first colour behind an element that is not see-through (up through shadow roots). */
function backdropColour(el: Element | null): string {
  for (let e: Element | null = el; e; e = e.parentElement ?? ((e.getRootNode?.() as ShadowRoot | undefined)?.host ?? null)) {
    const c = getComputedStyle(e).backgroundColor;
    if (c && c !== "transparent" && !/rgba\([^)]*,\s*0\)$/.test(c)) return c;
  }
  return "#ffffff";
}

export function viewSize(v: ViewerPicture): { w: number; h: number; max: number } {
  const canvas = v.renderer.domElement;
  const gl = v.renderer.getContext();
  const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array | number[];
  const max = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, dims[0], dims[1], 16384);
  return { w: canvas.clientWidth, h: canvas.clientHeight, max };
}

export function capturePng(v: ViewerPicture, factor: number, transparent: boolean): Promise<Blob> {
  const r = v.renderer;
  const canvas = r.domElement;
  const { w: cssW, h: cssH, max } = viewSize(v);
  const size = pictureSize(cssW, cssH, factor, max);
  const out = document.createElement("canvas");
  out.width = size.w;
  out.height = size.h;
  const ctx = out.getContext("2d")!;
  const was = r.getPixelRatio();
  try {
    if (!transparent) {
      ctx.fillStyle = backdropColour(canvas.parentElement);
      ctx.fillRect(0, 0, size.w, size.h);
      // the real sky (a 2D canvas under the 3D one), stretched to the picture
      const box = canvas.getBoundingClientRect();
      for (const c of Array.from(canvas.parentElement?.querySelectorAll("canvas") ?? [])) {
        if (c === canvas || c.hidden || !c.width || !c.height) continue;
        const b = c.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        const sx = size.w / box.width;
        const sy = size.h / box.height;
        ctx.drawImage(c, (b.left - box.left) * sx, (b.top - box.top) * sy, b.width * sx, b.height * sy);
      }
    }
    r.setPixelRatio(size.ratio);
    r.render(v.scene, v.camera);
    // copied in the same task as it was drawn: the drawing buffer is still there
    ctx.drawImage(canvas, 0, 0, size.w, size.h);
  } finally {
    r.setPixelRatio(was);
    v.invalidate?.();
  }
  return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error("png"))), "image/png"));
}
