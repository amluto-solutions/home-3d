// The panel (view, editor, Extensions, Settings) in pictures: the real one on the demo's fake Home Assistant, with the
// Sample Home or a test home made in code (src/big-home.fixture.ts), and its controls counted. Not part of any test run.
//   node scripts/render-view.mjs <out> <new|base,...> <device,...> <scene,...>
// "base" is an older build to compare with: its bundles' folder in VIEW_BASE.
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { done, HELP, open, sleep } from "./demo-page.mjs";
import { SCENES } from "./view-scenes.mjs";

const [out = "view-out", variants = "new", devices = "phone,tablet,desktop", scenes = "view"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const log = (line) => (console.log(line), appendFileSync(join(out, "counts.jsonl"), `${line}\n`));
const only = scenes.split(",");
for (const variant of variants.split(","))
  for (const device of devices.split(","))
    for (const scene of only) {
      const run = SCENES[scene];
      if (!run) { console.log("no scene", scene); continue; }
      let page;
      try {
        page = await open(device, { variant, ...(run.open ?? {}) });
        await page.evaluate(HELP);
        const api = {
          page, device, variant, sleep,
          fresh: async () => {
            await page.evaluate(() => sessionStorage.removeItem("seen"));
            await page.goto(page.url().split("#")[0]);
            await page.waitForFunction(() => document.documentElement.dataset.ready === "1");
            await sleep(5000);
            await page.evaluate(HELP);
          },
          click: (name) => page.evaluate((n) => H.click(typeof n === "string" ? n : new RegExp(n.re, "i")), name instanceof RegExp ? { re: name.source } : name),
          js: (code) => page.evaluate(`(async () => { ${code} })()`),
          shot: async (n = scene) => {
            const file = `${variant}-${device}-${n}`;
            await page.screenshot({ path: join(out, `${file}.jpg`), type: "jpeg", quality: 88 });
            const c = await page.evaluate(() => H.count());
            log(JSON.stringify({ ...c, variant, device, scene: n }));
          },
        };
        await run.go(api);
      } catch (e) {
        console.log("FAILED", variant, device, scene, e.message);
      }
      await page?.close();
    }
await done();
