// The patterns of roof coverings, facade finishes and floors (#635) as procedural shader code: world-space coordinates in
// metres, so every pattern has its real size (a brick 215 x 65 mm with 10 mm joints, tile courses, standing seams every
// 500 mm, boards of 120 mm, herringbone blocks of 90 x 360 mm). Joints are filtered by the pixel's footprint (fwidth)
// and fade into their mean shade before they get finer than a pixel, so nothing shimmers or makes moire at a distance.
// Our own designs. Part of the patterns' lazy chunk (surface-fx.ts); the maths has TypeScript twins for the tests.

/** The real sizes (metres) every pattern is drawn with. */
export const SIZES = {
  brick: { length: 0.215, height: 0.065, joint: 0.01 },
  tile: { width: 0.265, course: 0.165, gap: 0.004 },
  slate: { width: 0.3, course: 0.23, gap: 0.003 },
  seam: { every: 0.5, width: 0.025 },
  board: { height: 0.12, shadow: 0.012 },
  stone: { course: 0.3, length: 0.5, joint: 0.012 },
  herringbone: { width: 0.09, blocks: 4, joint: 0.002 },
  largeTile: { size: 0.6, grout: 0.003 },
  vinyl: { width: 0.18, length: 1.22, seam: 0.0015 },
} as const;

/** A joint's share of its period (what a joint shades on average): the shade it fades into far away. */
export function jointMean(width: number, period: number): number {
  return Math.min(1, width / period);
}

/**
 * How much of a pixel a joint covers: `d` the distance of the pixel's middle from the joint's middle, `w` the joint's
 * width, `fw` the pixel's footprint (all m); faded to the mean as the period nears the footprint (GLSL fp3dJoint).
 */
export function jointCover(d: number, w: number, fw: number, period: number): number {
  const f = Math.max(fw, 1e-5);
  const line = Math.min(1, Math.max(0, (0.5 * (w + f) - d) / f)) * Math.min(1, w / f);
  const t = Math.min(1, Math.max(0, (f / period - 0.25) / 0.5));
  const far = t * t * (3 - 2 * t);
  return line + (jointMean(w, period) - line) * far;
}

/** The brick a point of a wall face lies in (stretcher bond: every other course half a brick along). */
export function brickCell(u: number, v: number): { row: number; col: number; du: number; dv: number } {
  const B = SIZES.brick;
  const pu = B.length + B.joint;
  const pv = B.height + B.joint;
  const row = Math.floor(v / pv);
  const x = u / pu + (row % 2 === 0 ? 0 : 0.5);
  const col = Math.floor(x);
  return { row, col, du: (x - col) * pu, dv: (v / pv - row) * pv };
}

/**
 * Herringbone of 1 x n blocks on a grid of unit squares (GLSL fp3dHerring): the squares with (x - y) mod 2n below n
 * belong to a block lying along x, the others to one standing along y. `along` and `across` place the point inside its
 * block (0 .. n and 0 .. 1), `id` names the block.
 */
export function herringCell(x: number, y: number, n: number): { flat: boolean; along: number; across: number; id: string } {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const d = cx - cy;
  const band = Math.floor(d / (2 * n));
  const m = d - band * 2 * n;
  if (m < n) return { flat: true, along: m + (x - cx), across: y - cy, id: `h${band}:${cy}` };
  const k = cx - n - band * 2 * n;
  return { flat: false, along: cy - (k - n + 1) + (y - cy), across: x - cx, id: `v${band}:${k}` };
}

/** GLSL: the patterns. `fp3dPat(p, code, fw)` gives the shade (x: multiplies the surface, 1 = as it is) and the joints (y: 0 .. 1, the neon look's faint lines). */
export const PATTERN_GLSL = `
float fp3dH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fp3dNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fp3dH(i), fp3dH(i + vec2(1.0, 0.0)), f.x), mix(fp3dH(i + vec2(0.0, 1.0)), fp3dH(i + 1.0), f.x), f.y);
}
// a joint of width w every P along x, filtered by the pixel footprint fw, faded to its mean when the period gets small
float fp3dJoint(float x, float P, float w, float fw) {
  float d = abs(fract(x / P + 0.5) - 0.5) * P;
  float f = max(fw, 1e-5);
  float line = clamp((0.5 * (w + f) - d) / f, 0.0, 1.0) * min(1.0, w / f);
  return mix(line, min(1.0, w / P), smoothstep(0.25, 0.75, f / P));
}
// the distance from a joint is known already (inside a cell): the same filtering
float fp3dEdge(float d, float P, float w, float fw) {
  float f = max(fw, 1e-5);
  float line = clamp((0.5 * w + 0.5 * f - d) / f, 0.0, 1.0) * min(1.0, w / f);
  return mix(line, min(1.0, w / P), smoothstep(0.25, 0.75, f / P));
}
// a cell's own shade (+- amp), gone where cells get smaller than a few pixels
float fp3dVary(vec2 id, float amp, float cell, float fw) {
  return (fp3dH(id) - 0.5) * 2.0 * amp * (1.0 - smoothstep(0.15, 0.5, fw / cell));
}
vec2 fp3dPat(vec2 p, float code, float fw) {
  float k = 1.0;
  float j = 0.0;
  if (code < 1.5) {
    // roof tiles: courses up the slope, each half a tile along; the lip above shades the course below it
    float pv = ${SIZES.tile.course.toFixed(4)};
    float pu = ${SIZES.tile.width.toFixed(4)};
    float row = floor(p.y / pv);
    float fy = fract(p.y / pv);
    float x = p.x + mod(row, 2.0) * 0.5 * pu;
    float c = fp3dJoint(p.y, pv, 0.008, fw);
    j = max(c, fp3dJoint(x, pu, ${SIZES.tile.gap.toFixed(4)}, fw) * 0.8);
    float lip = mix(smoothstep(0.62, 1.0, fy) * 0.16, 0.05, smoothstep(0.25, 0.75, fw / pv));
    k = 1.0 - lip - j * 0.22 + fp3dVary(vec2(floor(x / pu), row), 0.05, pu, fw);
  } else if (code < 2.5) {
    // slate: thin courses, each slate a little darker or lighter
    float pv = ${SIZES.slate.course.toFixed(4)};
    float pu = ${SIZES.slate.width.toFixed(4)};
    float row = floor(p.y / pv);
    float x = p.x + mod(row, 2.0) * 0.5 * pu;
    j = max(fp3dJoint(p.y, pv, 0.006, fw), fp3dJoint(x, pu, ${SIZES.slate.gap.toFixed(4)}, fw) * 0.7);
    k = 1.0 - j * 0.3 + fp3dVary(vec2(floor(x / pu), row), 0.07, pu, fw);
  } else if (code < 3.5) {
    // metal standing seam: a light ridge every 500 mm with its shadow beside it
    float P = ${SIZES.seam.every.toFixed(4)};
    float ridge = fp3dJoint(p.x, P, 0.012, fw);
    float shade = fp3dJoint(p.x - 0.02, P, ${SIZES.seam.width.toFixed(4)}, fw);
    j = ridge;
    k = 1.0 + ridge * 0.22 - shade * 0.14;
  } else if (code < 4.5) {
    // green roof: patches of sedum, coarse and fine (the fine ones fade far away)
    float n1 = fp3dNoise(p * 1.6);
    float n2 = fp3dNoise(p * 7.0) * (1.0 - smoothstep(0.02, 0.07, fw));
    k = 0.86 + n1 * 0.22 + (n2 - 0.5) * 0.14;
    // neon: only a faint outline round the larger patches
    j = (1.0 - smoothstep(0.0, 0.012 + fw * 1.6, abs(n1 - 0.62))) * 0.2;
  } else if (code < 5.5) {
    // brick, stretcher bond: lighter mortar joints, each brick its own shade
    float pu = ${(SIZES.brick.length + SIZES.brick.joint).toFixed(4)};
    float pv = ${(SIZES.brick.height + SIZES.brick.joint).toFixed(4)};
    float row = floor(p.y / pv);
    float x = p.x + mod(row, 2.0) * 0.5 * pu;
    j = max(fp3dJoint(p.y, pv, ${SIZES.brick.joint.toFixed(4)}, fw), fp3dJoint(x, pu, ${SIZES.brick.joint.toFixed(4)}, fw));
    k = (1.0 + fp3dVary(vec2(floor(x / pu), row), 0.08, pv, fw)) * (1.0 - j) + 1.32 * j;
  } else if (code < 6.5) {
    // render: smooth, a faint trowelled unevenness only
    k = 0.985 + fp3dNoise(p * 3.0) * 0.03;
  } else if (code < 7.5) {
    // timber cladding: boards of 120 mm laid along, each lower edge throws a shadow line; a faint grain
    float P = ${SIZES.board.height.toFixed(4)};
    float fy = fract(p.y / P);
    j = fp3dJoint(p.y, P, 0.006, fw);
    float sh = mix(1.0 - smoothstep(0.0, ${(SIZES.board.shadow / SIZES.board.height).toFixed(4)}, fy), 0.06, smoothstep(0.25, 0.75, fw / P));
    float grain = (fp3dNoise(vec2(p.x * 1.5, p.y * 60.0)) - 0.5) * 0.08 * (1.0 - smoothstep(0.004, 0.02, fw));
    k = 1.0 - sh * 0.22 - j * 0.15 + grain + fp3dVary(vec2(floor(p.y / P), 3.0), 0.05, P, fw);
  } else if (code < 8.5) {
    // stone: courses of 300 mm, blocks of their own lengths, darker joints
    float pv = ${SIZES.stone.course.toFixed(4)};
    float row = floor(p.y / pv);
    float L = ${SIZES.stone.length.toFixed(4)} * (0.8 + 0.5 * fp3dH(vec2(row, 7.0)));
    float x = p.x + fp3dH(vec2(row, 1.0)) * L;
    j = max(fp3dJoint(p.y, pv, ${SIZES.stone.joint.toFixed(4)}, fw), fp3dJoint(x, L, ${SIZES.stone.joint.toFixed(4)}, fw));
    k = 1.0 - j * 0.3 + fp3dVary(vec2(floor(x / L), row), 0.09, pv, fw) + (fp3dNoise(p * 9.0) - 0.5) * 0.06 * (1.0 - smoothstep(0.01, 0.04, fw));
  } else if (code < 9.5) {
    // herringbone parquet: blocks of 90 x 360 mm at 45 degrees
    float W = ${SIZES.herringbone.width.toFixed(4)};
    float n = ${SIZES.herringbone.blocks.toFixed(1)};
    vec2 q = vec2(p.x + p.y, p.y - p.x) * 0.70710678 / W;
    vec2 c = floor(q);
    float d = c.x - c.y;
    float band = floor(d / (2.0 * n));
    float m = d - band * 2.0 * n;
    bool lies = m < n;
    float along = lies ? m + (q.x - c.x) : c.y - (c.x - n - band * 2.0 * n - n + 1.0) + (q.y - c.y);
    float across = lies ? q.y - c.y : q.x - c.x;
    vec2 id = lies ? vec2(band, c.y) : vec2(band + 0.5, c.x);
    float fwq = fw / W;
    float e = min(min(across, 1.0 - across), min(along, n - along) );
    j = fp3dEdge(e * W, W, ${SIZES.herringbone.joint.toFixed(4)}, fw);
    float grain = (fp3dNoise(vec2(along * 6.0, across * 1.5) + id * 3.1) - 0.5) * 0.07 * (1.0 - smoothstep(0.08, 0.3, fwq));
    k = 1.0 - j * 0.35 + fp3dVary(id, 0.07, W, fw) + grain;
  } else if (code < 10.5) {
    // large tiles 600 x 600 mm, thin grout
    float P = ${SIZES.largeTile.size.toFixed(4)};
    j = max(fp3dJoint(p.x, P, ${SIZES.largeTile.grout.toFixed(4)}, fw), fp3dJoint(p.y, P, ${SIZES.largeTile.grout.toFixed(4)}, fw));
    k = 1.0 - j * 0.2 + fp3dVary(floor(p / P), 0.025, P, fw);
  } else {
    // vinyl planks: 180 x 1220 mm, staggered, barely visible seams and a printed grain
    float W = ${SIZES.vinyl.width.toFixed(4)};
    float L = ${SIZES.vinyl.length.toFixed(4)};
    float row = floor(p.x / W);
    float y = p.y + fp3dH(vec2(row, 5.0)) * L;
    j = max(fp3dJoint(p.x, W, ${SIZES.vinyl.seam.toFixed(4)}, fw), fp3dJoint(y, L, ${SIZES.vinyl.seam.toFixed(4)}, fw));
    float grain = (fp3dNoise(vec2(p.x * 40.0, y * 2.0)) - 0.5) * 0.06 * (1.0 - smoothstep(0.004, 0.02, fw));
    k = 1.0 - j * 0.25 + fp3dVary(vec2(row, floor(y / L)), 0.04, W, fw) + grain;
  }
  return vec2(k, j);
}
`;
