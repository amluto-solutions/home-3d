// Glass in the neon look (#612). Item parts whose colour role takes the glass material (role-materials.ts, the
// per-vertex `fp3dMat` of geo.ts) were drawn like any other surface there: opaque navy, hiding what stands inside a
// display cabinet, a wine fridge or a propagator. In the neon look they are now real see-through glass: a faint cyan
// film, stronger towards its edges like the look's glowing lines, over whatever stands behind it.
//
// Cheap on purpose, for the wall tablet. The items stay in their shared meshes; in the neon look those leave their glass
// triangles out (the vertex shader moves them off screen, as the fold patch does with cut walls), and each mesh that
// has glass gets one child mesh holding only those triangles, drawn with the floor's one shared glass material
// (transparent, no depth writes). At most one more draw call per item mesh, no material per part, no sorting beyond
// three.js's own per-object order. Lit glass (a lantern's pane in the light's colour) stays where it was and glows.
// The styles (Cozy, Evening, Model …) draw it the same way, as a pale film: a shower or a display cabinet was a closed box
// there (#869). Day and High contrast each have a film of their own (#874), High contrast's dark enough to keep
// its white lines at 7:1. The realistic look keeps its own glass (realism.ts) and never shows the child meshes.

import { BufferGeometry, DoubleSide, Float32BufferAttribute, type Material, Mesh, MeshBasicMaterial, type Object3D } from "three";
import { makeFoldable, type FoldMasks } from "./fold.ts";
import { WALL_TINT } from "./palette.ts";
import { accentOnUniform, accentUniform, STYLE_LOOK, styleUniforms, type ThemeUniform } from "./theme.ts";

/** The shader number of the glass material (role-materials.ts MATERIALS: matt 0, gloss 1, fabric 2, glass 3 …). */
export const GLASS_MATERIAL_ID = 3;

/** A glass vertex this bright (any channel) is lit: it glows in place instead of turning see-through. */
export const LIT_GLASS = 0.6;

/** A style's own glass is pale from the start, and Day's in a colour of its own is marked: there only a coloured vertex (a lit shade is one, lamp-colors.ts) is lit. */
const LIT_SATURATION = 0.5;

/** How opaque the neon glass is: face on, and at a glancing angle (where a real pane reflects most). */
export const NEON_GLASS_ALPHA = { face: 0.28, edge: 0.75 } as const;
/** The same in the styles. */
export const STYLE_GLASS_ALPHA = { face: 0.32, edge: 0.7 } as const;

/** Day's film (#874): pale blue, light enough to see what stands behind it, denser at a glancing angle. */
export const DAY_GLASS = { color: [0.72, 0.9, 0.97], face: 0.14, edge: 0.5 } as const;
/** High contrast's: a blue that keeps the fills behind it dark enough for the white lines. */
export const CONTRAST_GLASS = { color: [0.06, 0.16, 0.33], face: 0.2, edge: 0.45 } as const;

/** Which looks (theme.ts uTheme: 0 neon, 1 High contrast, 2 Day, 3 Realistic, 4 a style) draw their glass as layers: all but Realistic. */
export const layersIn = (look: number): boolean => look !== 3;

/** Day and High contrast: one draw call a layer, and a screen is no pane. */
export const plainGlass = (look: number): boolean => look === 1 || look === 2;

/** Item glass is drawn after the opaque house and with the device screens (renderOrder 5), before glass walls (6). */
export const NEON_GLASS_ORDER = 5;

/**
 * Declares the per-vertex material once, whichever patch (this one, the realistic look's) comes first: a second
 * `attribute` of the same name would not compile.
 */
export const MATERIAL_ATTRIBUTE = "#ifndef FP3D_MAT_ATTR\n#define FP3D_MAT_ATTR\nattribute float fp3dMat;\n#endif";

const film = (c: readonly number[]) => `vec3(${c.map((v) => v.toFixed(2)).join(", ")})`;
const alphas = (g: { face: number; edge: number }) => `${g.face.toFixed(2)}, ${g.edge.toFixed(2)}`;

const OFF_SCREEN = `
  if (uTheme != 3 && abs(fp3dMat - ${GLASS_MATERIAL_ID.toFixed(1)}) < (uTheme == 1 || uTheme == 2 ? 0.1 : 0.5)) {
    float fp3dGx = max(color.r, max(color.g, color.b));
    if (fp3dGx < ${LIT_GLASS.toFixed(2)} || (uTheme != 0 && fp3dGx - min(color.r, min(color.g, color.b)) < ${LIT_SATURATION.toFixed(1)} * fp3dGx)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;

/**
 * An item surface material (theme.ts `themed`, applied first: this patch reads its look uniform) leaves its unlit glass
 * triangles out in every look but Realistic: the glass layer (`NeonGlassLayers`) draws them. A geometry without materials reads matt.
 */
export function neonGlass<T extends Material>(material: T): T {
  const before = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${MATERIAL_ATTRIBUTE}\nuniform int uTheme;`)
      .replace("#include <project_vertex>", `#include <project_vertex>${OFF_SCREEN}`);
  };
  material.customProgramCacheKey = () => `${key()}-neonglass`;
  // walls, floors and items drawn before materials existed carry no `fp3dMat`: they read 0 (matt), never a value an
  // earlier draw left in the attribute slot
  const withDefaults = material as T & { defaultAttributeValues?: Record<string, number[]> };
  withDefaults.defaultAttributeValues = { ...withDefaults.defaultAttributeValues, fp3dMat: [0] };
  return material;
}

/**
 * The floor's one neon glass material: the vertex colour (the part's own tint) under a cyan film, more opaque and
 * brighter at a glancing angle. Follows cut walls like the items (fold), and the floor's fade through `opacity`.
 */
export function neonGlassMaterial(masks: FoldMasks, theme: ThemeUniform = { value: 0 }): MeshBasicMaterial {
  const m = makeFoldable(new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true }), masks);
  const fold = m.onBeforeCompile.bind(m);
  const key = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    fold(shader, renderer);
    shader.uniforms.uAccent = accentUniform;
    shader.uniforms.uAccentOn = accentOnUniform;
    shader.uniforms.uTheme = theme;
    shader.uniforms.uStDim = (theme.style ?? styleUniforms).uStDim;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFp3dGlassV;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n  vFp3dGlassV = mvPosition.xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uAccent;\nuniform int uAccentOn;\nuniform int uTheme;\nuniform float uStDim;\nvarying vec3 vFp3dGlassV;").replace(
      "#include <color_fragment>",
      `#include <color_fragment>
  vec3 fp3dGn = normalize(cross(dFdx(vFp3dGlassV), dFdy(vFp3dGlassV)));
  float fp3dGrim = 1.0 - abs(dot(fp3dGn, normalize(-vFp3dGlassV)));
  fp3dGrim *= fp3dGrim;
  vec3 fp3dGtint = uAccentOn == 1 ? uAccent : vec3(0.3, 0.85, 1.0);
  if (uTheme == ${STYLE_LOOK}) {
    // a pale film, as dark in the evening as the house (theme.ts fp3dStyled)
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.93, 0.97), 0.4 + 0.4 * fp3dGrim) * mix(vec3(1.0), vec3(0.62, 0.52, 0.42), uStDim) * (1.0 - 0.75 * uStDim);
    diffuseColor.a *= mix(${STYLE_GLASS_ALPHA.face.toFixed(2)}, ${STYLE_GLASS_ALPHA.edge.toFixed(2)}, fp3dGrim);
  } else if (uTheme != 0) {
    // Day: glass in a colour of its own (marked, #877) tints the film
    float fp3dOwn = floor(diffuseColor.r / ${WALL_TINT}.0 + 0.25);
    diffuseColor.rgb = uTheme == 1 ? ${film(CONTRAST_GLASS.color)} : fp3dOwn > 0.5 ? diffuseColor.rgb - fp3dOwn * ${WALL_TINT}.0 : ${film(DAY_GLASS.color)};
    diffuseColor.a *= uTheme == 1 ? mix(${alphas(CONTRAST_GLASS)}, fp3dGrim) : mix(${alphas(DAY_GLASS)}, fp3dGrim);
  } else {
    diffuseColor.rgb = mix(diffuseColor.rgb, fp3dGtint * 0.5, 0.5) + fp3dGtint * fp3dGrim * 0.6;
    diffuseColor.a *= mix(${NEON_GLASS_ALPHA.face.toFixed(2)}, ${NEON_GLASS_ALPHA.edge.toFixed(2)}, fp3dGrim);
  }`,
    );
  };
  m.customProgramCacheKey = () => `${key()}-neonglass-pane`;
  m.userData.fp3dNeonGlass = true;
  return m;
}

/** Whether a vertex is see-through glass in the neon look, or (`style`) in the others (the same test as the shader's); `plain`: `plainGlass`. */
export function isPane(mat: number, r: number, g: number, b: number, style = false, plain = false): boolean {
  const mx = Math.max(r, g, b);
  return Math.abs(mat - GLASS_MATERIAL_ID) < (plain ? 0.1 : 0.5) && (mx < LIT_GLASS || (style && mx - Math.min(r, g, b) < LIT_SATURATION * mx));
}

/** The unlit glass triangles of an item geometry, as a geometry of their own (position, colour, fold); null when none. */
export function glassGeometry(src: BufferGeometry, style = false, plain = false): BufferGeometry | null {
  const mat = src.getAttribute("fp3dMat");
  const pos = src.getAttribute("position");
  const col = src.getAttribute("color");
  if (!mat || !pos || !col) return null;
  const fold = src.getAttribute("fold");
  const index = src.getIndex();
  const n = index ? index.count : pos.count;
  const at = (i: number) => (index ? index.getX(i) : i);
  const pane = (v: number) => isPane(mat.getX(v), col.getX(v), col.getY(v), col.getZ(v), style, plain);
  const keep: number[] = [];
  for (let t = 0; t + 2 < n; t += 3) if (pane(at(t)) && pane(at(t + 1)) && pane(at(t + 2))) keep.push(at(t), at(t + 1), at(t + 2));
  if (!keep.length) return null;
  const cs = col.itemSize;
  const p = new Float32Array(keep.length * 3);
  const c = new Float32Array(keep.length * cs);
  const f = fold ? new Float32Array(keep.length) : null;
  keep.forEach((v, i) => {
    p[i * 3] = pos.getX(v);
    p[i * 3 + 1] = pos.getY(v);
    p[i * 3 + 2] = pos.getZ(v);
    c[i * cs] = col.getX(v);
    c[i * cs + 1] = col.getY(v);
    c[i * cs + 2] = col.getZ(v);
    if (cs === 4) c[i * cs + 3] = col.getW(v);
    if (f && fold) f[i] = fold.getX(v);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(p, 3));
  g.setAttribute("color", new Float32BufferAttribute(c, cs));
  if (f) g.setAttribute("fold", new Float32BufferAttribute(f, 1));
  g.computeBoundingSphere();
  return g;
}

/** What a source geometry looked like when its glass was taken out: a new geometry or new colours take it again. */
function stamp(g: BufferGeometry, style: boolean, plain: boolean): string {
  const v = (name: string) => (g.getAttribute(name) as { version?: number } | undefined)?.version ?? -1;
  return `${g.uuid}:${v("position")}:${v("color")}:${v("fp3dMat")}${style ? "s" : ""}${plain ? "p" : ""}`;
}

/**
 * The glass child meshes of a floor's item meshes (those drawn with one of `owners`, the `neonGlass` materials). Call
 * every frame: a new or recoloured geometry (lamps lighting, a fridge door moving) is split again, nothing else is done.
 */
export class NeonGlassLayers {
  private readonly seen = new WeakMap<Mesh, { stamp: string; layer: Mesh | null }>();
  private readonly owners: ReadonlySet<Material>;
  private readonly material: MeshBasicMaterial;

  constructor(owners: ReadonlySet<Material>, material: MeshBasicMaterial) {
    this.owners = owners;
    this.material = material;
  }

  /** `on`: a look with glass layers is shown (they draw only then), `style`: it is not the neon one, `plain`: `plainGlass`. Returns the number of layers drawn. */
  sync(root: Object3D, on: boolean, style = false, plain = false): number {
    let drawn = 0;
    const meshes: Mesh[] = [];
    root.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh && !Array.isArray(mesh.material) && this.owners.has(mesh.material)) meshes.push(mesh);
    });
    for (const mesh of meshes) {
      let kept = this.seen.get(mesh);
      // the glass is taken out only while such a look is shown; another look keeps the last split as it was
      if (on && (!kept || kept.stamp !== stamp(mesh.geometry, style, plain))) {
        const g = glassGeometry(mesh.geometry, style, plain);
        let layer = kept?.layer ?? null;
        if (layer) layer.geometry.dispose();
        if (g && !layer) {
          layer = new Mesh(g, this.material);
          layer.renderOrder = NEON_GLASS_ORDER;
          // taps go to the item mesh itself (its glass triangles are still in it)
          layer.raycast = () => undefined;
          layer.frustumCulled = false;
          mesh.add(layer);
        } else if (layer) layer.geometry = g ?? new BufferGeometry();
        kept = { stamp: stamp(mesh.geometry, style, plain), layer };
        this.seen.set(mesh, kept);
      }
      const layer = kept?.layer;
      if (!layer) continue;
      layer.visible = on && layer.geometry.getAttribute("position") !== undefined;
      if (layer.visible && mesh.visible) drawn++;
    }
    return drawn;
  }
}
