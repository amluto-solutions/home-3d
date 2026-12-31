// Shader patch that shows or hides wall parts on the GPU. Geometry carries a "fold" attribute (see
// build.ts); per floor, one bit mask says which wall buckets stand (the others are cut) and another
// which buckets are drawn as glass. Hidden vertices are moved outside the clip volume, so their
// triangles and lines are dropped before rasterising.
//
// Roles: "plain" (lines, window and door parts) only follows standing/cut; "solid" (walls) also leaves
// out glass buckets; "glass" draws only the wall parts of glass buckets, as tinted glass.

import type { Material } from "three";

/** Set in the standing walls while the floor above is not in the picture: a stair ends at the ceiling (geo.ts UPSTAIRS_OFFSET). */
export const NO_UPSTAIRS = 1 << 16;

/** Set in the glass walls in the editor: nothing that hangs on a wall or a ceiling fades there, one is to move it (#869). */
export const ALL_THERE = 1 << 16;

/**
 * In the editor's cut view what hangs on the walls that do not face the camera is there, above the cut too: one is to see
 * and to move it (#917). A bit for each wall, over the standing ones.
 */
export const HANGS_ON = 16;

/**
 * Whether the shader below draws a solid part of this fold value under these masks: what is not drawn takes no tap (#921).
 * (What fades or goes with its wall outside the editor, by its fraction, is not looked at: in the editor all is there.)
 */
export function foldShown(fold: number, standing: number, glass: number): boolean {
  if (fold <= -0.5) return true;
  const n = Math.floor(fold + 0.5);
  const kind = n >> 4;
  const bit = 1 << (n & 15);
  const stands = (standing & bit) !== 0;
  if (kind === 5) return stands && standing < NO_UPSTAIRS;
  if (kind === 1 || kind === 3) return !stands;
  if (kind === 4) return (standing & 1) !== 0 || ((n & 15) > 0 && ((standing >> (HANGS_ON - 1 + (n & 15))) & 1) !== 0);
  if (kind === 7) return stands || ((standing >> (HANGS_ON + (n & 15))) & 1) !== 0;
  if ((kind === 0 || kind === 2) && (glass & bit) !== 0) return false;
  return stands || kind === 2 || kind === 6;
}

export interface FoldMask {
  value: number;
}

export interface FoldMasks {
  standing: FoldMask;
  glass: FoldMask;
}

/** How much is left of a small device while its wall is away. */
const FAINT = 0.35;

/** Whether these walls have parts the glass pass draws faint while everything else stands (what hangs up there, #869). */
export function hasFaint(fold: ArrayLike<number>): boolean {
  for (let i = 0; i < fold.length; i++) {
    const f = fold[i] - Math.floor(fold[i]);
    if (f > 0.09 && f < 0.34) return true;
  }
  return false;
}

export type FoldRole = "plain" | "solid" | "glass";

export function makeFoldable<T extends Material>(material: T, masks: FoldMasks, role: FoldRole = "plain"): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uStanding = masks.standing;
    shader.uniforms.uGlass = masks.glass;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute float fold;\nuniform int uStanding;\nuniform int uGlass;${role === "glass" ? "\nvarying float vFp3dFaint;" : ""}`).replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      {
        bool fp3dShow = ${role === "glass" ? "false" : "true"};
        // what hangs on a wall goes with it (hangs.ts, geo.ts HUNG), and a small device at the ceiling, which is never drawn,
        // goes seen from above; a small device on a wall and a bigger thing at the ceiling are drawn faint by the glass (#869)
        float fp3dHangs = fract(fold);
        bool fp3dGone = false, fp3dFaint = false;
        if (uGlass < ${ALL_THERE}) {
          if (fp3dHangs > 0.09 && fp3dHangs < 0.22) {
            bool fp3dUnder = (modelMatrix * vec4(transformed, 1.0)).y < cameraPosition.y;
            fp3dFaint = fp3dUnder && fp3dHangs < 0.155;
            fp3dGone = fp3dUnder && !fp3dFaint;
          }
          else if (fold > 95.5 && ((uGlass >> int(mod(fold, 16.0))) & 1) == 1) {
            fp3dFaint = fp3dHangs > 0.29 && fp3dHangs < 0.34;
            fp3dGone = !fp3dFaint;
          }
        }
        if (fold > -0.5) {
          int fp3dFold = int(fold + 0.5);
          int fp3dKind = fp3dFold / 16;
          int fp3dBucket = fp3dFold - fp3dKind * 16;
          bool fp3dStanding = ((uStanding >> fp3dBucket) & 1) == 1;
          bool fp3dGlass = ((uGlass >> fp3dBucket) & 1) == 1;
          // kinds: 0 upper part, 1 cut edge, 2 lower part, 3 cap at the cut height, 4 furniture above the cut, 5 a stair above the ceiling,
          // 6 and 7 what hangs on a wall, below and above the cut
          fp3dShow = fp3dKind == 5 ? fp3dStanding && uStanding < ${NO_UPSTAIRS} : fp3dKind == 4 ? (uStanding & 1) == 1 || (fp3dBucket > 0 && ((uStanding >> (${HANGS_ON - 1} + fp3dBucket)) & 1) == 1) : fp3dKind == 7 ? fp3dStanding || ((uStanding >> (${HANGS_ON} + fp3dBucket)) & 1) == 1 : fp3dKind == 0 ? fp3dStanding : fp3dKind == 1 || fp3dKind == 3 ? !fp3dStanding : true;
          bool fp3dWall = fp3dKind == 0 || fp3dKind == 2;
          ${role === "solid" ? "if (fp3dGlass && fp3dWall) fp3dShow = false;" : ""}
          ${role === "glass" ? "fp3dShow = fp3dShow && (fp3dFaint || fp3dGlass && fp3dWall);" : ""}
        }
        ${role === "glass" ? "else fp3dShow = fp3dFaint;\n        vFp3dFaint = !fp3dFaint ? 0.0 : fp3dHangs < 0.19 ? 0.4 : 1.0;" : "if (fp3dGone || fp3dFaint) fp3dShow = false;"}
        if (!fp3dShow) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    );
    if (role === "glass") {
      // dark walls become a faint cyan-tinted glass
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vFp3dFaint;").replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if (vFp3dFaint < 0.2) {
          diffuseColor.rgb = diffuseColor.rgb * 1.7 + vec3(0.015, 0.05, 0.075);
          diffuseColor.a *= 0.2;
        } else diffuseColor.a *= ${FAINT} * vFp3dFaint; // (a white thing in the air under a ceiling that is not there: fainter still)`,
      );
    }
  };
  material.customProgramCacheKey = () => `fp3d-fold-${role}`;
  // the realistic look's shadows leave out the cut wall parts as well (realism.ts)
  material.userData.fp3dFold = { masks, role };
  return material;
}
