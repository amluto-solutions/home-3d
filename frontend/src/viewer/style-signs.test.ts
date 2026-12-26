// Rule S5 of the style packs (#783): warnings, leaks and locks keep Home 3D's own colours in every style, also in the
// worst one that packs.py lets in (tests/fixtures/style_packs/worst.json; tests/test_style_packs.py checks that it does).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Color, MeshBasicMaterial } from "three";
import { alertTint } from "../alerts.ts";
import { LOCK_COLOURS } from "../live-fx.ts";
import { packStyle, type PackStyle } from "../looks.ts";
import { paletteSurface } from "../look-surface.ts";
import { roomTopColor } from "./build.ts";
import { markOf, SIGN_MARK, signColor, WALL_TINT } from "./palette.ts";
import { STYLE_LOOK, themed } from "./theme.ts";

const worst = (JSON.parse(readFileSync(new URL("../../../tests/fixtures/style_packs/worst.json", import.meta.url), "utf8")) as { styles: PackStyle[] }).styles;
const fog = packStyle({ id: "some.pack", name: "x" }, worst[0]!);
const near = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]!) < 1e-5);

test("the worst style would hide a warning: its palette turns the red of smoke into its own colour", () => {
  assert.equal(fog.signal, false);
  const smoke = alertTint({ kind: "smoke" });
  assert.ok(!near(paletteSurface({ ...fog.palette! }, smoke, fog.signal), smoke));
});

test("a warning's floor carries the mark of a sign and its exact colour; a heatmap's does not", () => {
  for (const kind of ["smoke", "gas", "co", "water", "alarm", "alarm_pending", "contact_unavailable", "door_open_locked"]) {
    for (const pulse of [0.1, 0.55, 1]) {
      const tint = alertTint({ kind }).map((x) => x * pulse) as [number, number, number];
      const plain = roomTopColor({ color: 0x111a2e }, { tint });
      const sign = roomTopColor({ color: 0x111a2e }, { tint, sign: true });
      assert.equal(markOf(sign.r), SIGN_MARK, kind);
      assert.equal(markOf(plain.r), 0, kind);
      assert.ok(near([sign.r, sign.g, sign.b].map((v) => v - SIGN_MARK * WALL_TINT), [plain.r, plain.g, plain.b]), kind);
    }
  }
  // without a tint there is no warning
  assert.equal(markOf(roomTopColor({ color: 0x111a2e }, { sign: true }).r), 0);
});

test("the mark holds for every lock's colour, the darkest side of a padlock too", () => {
  for (const c of Object.values(LOCK_COLOURS)) for (const k of [0.45, 1]) assert.equal(markOf(signColor(new Color(c).multiplyScalar(k)).r), SIGN_MARK);
});

test("a style's shader gives a sign back untouched, before any of the style's numbers; the looks that ship map it as before", () => {
  for (const mode of [0, 1, 2] as const) {
    const zoom = mode ? { mode, uZoom: { value: 1 }, uZTheme: { value: STYLE_LOOK }, near: {}, uZoomN: { value: 0 }, uZoomPoly: { value: [] }, uZoomY: { value: null }, uZoomNat: { value: 0 } } : undefined;
    const m = themed(new MeshBasicMaterial({ vertexColors: true }), { value: STYLE_LOOK, zoom } as never, false, 2);
    const shader = { uniforms: {}, vertexShader: "#include <common>\n#include <project_vertex>", fragmentShader: "#include <common>\n#include <color_fragment>" };
    m.onBeforeCompile(shader as never, null as never);
    // the zoom style's copy of the code has it too
    for (const name of mode ? ["", "Z"] : [""]) {
      const fn = shader.fragmentShader.split(`vec3 fp3d${name}Themed(vec3 c, bool line) {`)[1]!;
      const at = fn.search(new RegExp(`if \\(own == ${SIGN_MARK}\\.0\\) \\{\\s*if \\(u${name}Theme == ${STYLE_LOOK}\\) return c;\\s*own = 0\\.0;`));
      assert.ok(at > 0 && at < fn.indexOf(`return fp3d${name}Styled(`), `mode ${mode}${name}`);
    }
  }
});
