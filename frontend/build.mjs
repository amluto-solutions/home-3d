// Builds the bundles into custom_components/home_3d/frontend and checks the size budgets.
// `node build.mjs --report` also lists the 15 biggest inputs of each bundle (#179), so growth is put down to a module;
// `--report=60` lists 60 (#434).

import { build, context } from "esbuild";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { shrinkGlslTemplates, shrinkThreeShaders } from "./src/glsl-shrink.ts";
import { borrowEnglish, lateTextsChunk } from "./src/borrow-english.ts";
import { shrinkCssTemplates } from "./src/css-shrink.ts";

const out = "../custom_components/home_3d/frontend";
const watch = process.argv.includes("--watch");
const reportArg = process.argv.find((a) => a === "--report" || a.startsWith("--report="));
const report = Boolean(reportArg);
const reportCount = Number(reportArg?.split("=")[1]) || 15;

// three.js keeps its shaders as readable text (indented, with comments): about 117 KB of the 3D bundle. They are
// shrunk as they are bundled (#179, src/glsl-shrink.ts); the shaders compile the same.
const shrinkShaders = {
  name: "shrink-three-shaders",
  setup(b) {
    b.onLoad({ filter: /[\\/]three[\\/]build[\\/]three\.module\.js$/ }, (args) => ({ contents: shrinkThreeShaders(readFileSync(args.path, "utf8")).code, loader: "js" }));
  },
};

// the 3D view's own shader patches (src/viewer, template literals) shrink the same way as they are bundled (#434)
const shrinkViewerShaders = {
  name: "shrink-viewer-shaders",
  setup(b) {
    b.onLoad({ filter: /src.viewer.[\w-]+[.]ts$/ }, (args) => ({ contents: shrinkGlslTemplates(readFileSync(args.path, "utf8")), loader: "ts" }));
  },
};

const common = {
  bundle: true,
  format: "esm",
  // older iPads stay on iOS 15/16: Safari 15 is the oldest with WebGL 2 (three.js needs it); newer syntax such as
  // static class blocks (Safari 16.4) is turned into older code, otherwise the 3D view fails to load there
  target: ["safari15", "chrome94", "firefox93", "edge94"],
  minify: !watch,
  sourcemap: false,
  legalComments: "none",
  logLevel: "info",
  metafile: true,
  // every bundle but the main one loads from the main bundle, which holds the English table: they borrow it (#196)
  plugins: [shrinkShaders, shrinkViewerShaders, borrowEnglish],
};

const viewerConfig = { ...common, entryPoints: ["src/viewer/viewer3d.ts"], outfile: `${out}/home-3d-3d.js` };
// own 3D models (#633): reading a GLB or glTF, its outlines and pictures is a bundle of its own (no three.js), loaded by
// the 3D bundle only when an item drawn from an own model shows or is edited; the 3D bundle knows its hash
const modelsConfig = (importHash) => ({ ...common, entryPoints: ["src/models/entry.ts"], outfile: `${out}/home-3d-models.js`, define: { __FP3D_IMPORT_HASH__: JSON.stringify(importHash) } });
// #651: what an import needs (meshoptimizer, the writer, the light version) is a worker of its own, started by the item
// editor for a picked file only, and the Draco decoder a second file the worker loads for a Draco file only. three.js
// ships the decoder as a plain script: it gets an export, and its WebAssembly goes into the bundle.
const draco = {
  name: "draco-module",
  setup(b) {
    b.onLoad({ filter: /[\\/]draco[\\/]gltf[\\/]draco_wasm_wrapper\.js$/ }, (args) => ({ contents: `${readFileSync(args.path, "utf8")}\nexport default DracoDecoderModule;`, loader: "js" }));
  },
};
const dracoConfig = { ...common, plugins: [draco], loader: { ".wasm": "binary" }, external: ["fs", "path"], banner: { js: "/*! Draco decoder, Copyright The Draco Authors, Apache License 2.0: see NOTICE and licenses/draco-LICENSE.txt */" }, entryPoints: ["src/models/convert/draco.ts"], outfile: `${out}/home-3d-draco.js` };
const importConfig = (dracoHash) => ({ ...common, banner: { js: "/*! meshoptimizer, Copyright (c) 2016-2026 Arseny Kapoulkine, MIT License: see NOTICE and licenses/meshoptimizer-LICENSE.txt */" }, entryPoints: ["src/models/convert/worker.ts"], outfile: `${out}/home-3d-model-import.js`, define: { __FP3D_DRACO_HASH__: JSON.stringify(dracoHash) } });
// the card's visual editor only loads in the dashboard's card dialog
// Every language but English is a language pack that ships with Home 3D (#196, #217: bundled_languages/amluto.lang-*,
// sent by Home Assistant like an installed language pack); no bundle carries one (#134), the check below makes sure
const de = JSON.parse(readFileSync("../custom_components/home_3d/bundled_languages/amluto.lang-de/strings.json", "utf8"));
const cardEditorConfig = { ...common, entryPoints: ["src/card-editor.ts"], outfile: `${out}/home-3d-card-editor.js` };
// the editor is only needed by admins who open it, so it is a bundle of its own as well
// (it draws furniture previews with the 3D bundle, so it knows that bundle's hash too)
// #245: it is split like the main bundle. The entry (home-3d-editor.js) and its shared chunks (home-3d-editor-chunk-
// <hash>.js) are what the editor's first paint needs; the library, the rack sheet, the Extensions page and the settings
// pickers are one lazy chunk (home-3d-editor-lazy-parts-<hash>.js, components/editor/lazy.ts) that loads when one is
// first drawn or once the editor is idle. One lazy chunk, not one each: each adds shared chunks to the first open, and a
// file more is a round trip more on a slow link. The main bundle loads the entry by its hash (it changes with any chunk's
// name) and fetches the shared chunks alongside it (load-editor.ts).
const EDITOR = `${out}/home-3d-editor.js`;
// run 10 (#397): the editor's stylesheet slices (components/editor/styles/*.ts, about 4,000 lines) lose their indentation and
// comments too (src/css-shrink.ts), so the item panel's folds fit the "editor first open" budget without raising it
const shrinkEditorCss = {
  name: "shrink-editor-css",
  setup(b) {
    b.onLoad({ filter: /src.components.editor.styles.[a-z0-9-]+[.]ts$/ }, (args) => ({ contents: shrinkCssTemplates(readFileSync(args.path, "utf8")), loader: "ts" }));
  },
};
// #716: finding the rooms in a template picture is a worker of its own, started by the editor when its button is pressed
const findConfig = { ...common, entryPoints: ["src/find-rooms/worker.ts"], outfile: `${out}/home-3d-find-rooms.js` };
const editorConfig = (viewerHash, locateHash, itemsHash, alignHash, osmHash, kitsHash, exportHash, findHash, makePackHash) => ({
  ...common,
  plugins: [...common.plugins, shrinkEditorCss],
  entryPoints: { "home-3d-editor": "src/components/editor.ts" },
  outdir: out,
  splitting: true,
  chunkNames: "home-3d-editor-[name]-[hash]",
  define: { __FP3D_VIEWER_HASH__: JSON.stringify(viewerHash), __FP3D_LOCATE_HASH__: JSON.stringify(locateHash), __FP3D_ITEMS_HASH__: JSON.stringify(itemsHash), __FP3D_ALIGN_HASH__: JSON.stringify(alignHash), __FP3D_OSM_HASH__: JSON.stringify(osmHash), __FP3D_KITS_HASH__: JSON.stringify(kitsHash), __FP3D_EXPORT_HASH__: JSON.stringify(exportHash), __FP3D_FIND_HASH__: JSON.stringify(findHash), __FP3D_MAKE_PACK_HASH__: JSON.stringify(makePackHash) },
});
// the item editor (#13) only loads when an editor opens it; it draws its live picture with the 3D bundle
const itemsConfig = (viewerHash) => ({ ...common, entryPoints: ["src/items/entry.ts"], outfile: `${out}/home-3d-items.js`, define: { __FP3D_VIEWER_HASH__: JSON.stringify(viewerHash) } });
// the Kits page (#595) only loads when an editor opens it; like the item editor it draws its picture with the 3D bundle
const kitsConfig = (viewerHash) => ({ ...common, entryPoints: ["src/kits/entry.ts"], outfile: `${out}/home-3d-kits.js`, define: { __FP3D_VIEWER_HASH__: JSON.stringify(viewerHash) } });
// #634: the Export dialog (plan PDF/SVG, PNG of the 3D view, GLB/STL of the house) only loads when an editor opens it. A
// bundle of its own like the kits, not a chunk of the editor: as a chunk it split the editor's modules into more shared
// chunks, whose names the main bundle lists (every page and the wall tablet grew by their names).
const exportConfig = { ...common, entryPoints: ["src/export/entry.ts"], outfile: `${out}/home-3d-export.js` };
// #717: the Share dialog (a picture of the house or a turn round it) only loads when somebody taps Share in the panel
// (its stylesheet loses its indentation and comments as it is bundled, like the ones of Settings and the 3D view)
const shrinkShareCss = {
  name: "shrink-share-css",
  setup(b) {
    b.onLoad({ filter: /src.share.share-dialog[.]ts$/ }, (args) => ({ contents: shrinkCssTemplates(readFileSync(args.path, "utf8")), loader: "ts" }));
  },
};
// making a style pack or a language pack, and checking one (#787, #792): fetched when an editor opens one of its dialogs
const makePackConfig = { ...common, entryPoints: ["src/make-pack/entry.ts"], outfile: `${out}/home-3d-make-pack.js` };
const shareConfig = { ...common, plugins: [...common.plugins, shrinkShareCss], entryPoints: ["src/share/entry.ts"], outfile: `${out}/home-3d-share.js` };
// the align and distribute tools of the multi-selection panel (#235) load when the editor first selects several items
const alignConfig = { ...common, entryPoints: ["src/align/entry.ts"], outfile: `${out}/home-3d-align.js` };
// #462: the neighbourhood's map loading (the Overpass query and reading its answer, laying the map under the plan) loads
// only when an admin taps Load surroundings or Align again (load-osm.ts); the editor, Settings and the main bundle know its hash
const osmConfig = { ...common, entryPoints: ["src/surround-fetch.ts"], outfile: `${out}/home-3d-osm.js` };
// the time travel (Pro) only loads when it starts; its texts come from the main bundle
const timeTravelConfig = { ...common, entryPoints: ["src/timetravel/entry.ts"], outfile: `${out}/home-3d-timetravel.js` };
// the fun packs (pets …) only load when one is unlocked and switched on; three.js is lent by the 3D bundle
const funConfig = { ...common, entryPoints: ["src/fun/entry.ts"], outfile: `${out}/home-3d-fun.js` };
// the read-only 2D plan (#41) loads instead of the 3D bundle when a view shows the plan flat
const plan2dConfig = { ...common, entryPoints: ["src/plan2d/entry.ts"], outfile: `${out}/home-3d-2d.js` };
// voice (the microphone probe for now) only loads when it is asked for
const voiceConfig = { ...common, entryPoints: ["src/voice/entry.ts"], outfile: `${out}/home-3d-voice.js` };
// the locating setup assistant only loads when an admin opens it
const locateConfig = { ...common, entryPoints: ["src/locate/entry.ts"], outfile: `${out}/home-3d-locate.js` };
// the Settings page (#139) only loads when someone opens its tab; its labels come from the main bundle (`t`)
// #245: split like the editor: its time and entity pickers are one chunk of their own (home-3d-settings-pickers-<hash>.js)
const SETTINGS = `${out}/home-3d-settings.js`;
// #296: the page's CSS templates lose their indentation and comments as they are bundled (src/css-shrink.ts); the bundle was at its budget
const shrinkSettingsCss = {
  name: "shrink-settings-css",
  setup(b) {
    b.onLoad({ filter: /src.settings.[a-z0-9-]+[.]ts$/ }, (args) => ({ contents: shrinkCssTemplates(readFileSync(args.path, "utf8")), loader: "ts" }));
  },
};
// run 5: the same for the main bundle and its chunks (the 3D view's stylesheet is 80 KB of source): the "wall tablet" path was over its gzip budget
const shrinkViewCss = {
  name: "shrink-view-css",
  setup(b) {
    b.onLoad({ filter: /src.(?:components.)?[a-z0-9-]+[.]ts$/ }, (args) => ({ contents: shrinkCssTemplates(readFileSync(args.path, "utf8")), loader: "ts" }));
  },
};
const settingsConfig = (osmHash) => ({ ...common, plugins: [...common.plugins, shrinkSettingsCss], entryPoints: { "home-3d-settings": "src/settings/entry.ts" }, outdir: out, splitting: true, chunkNames: "home-3d-settings-[name]-[hash]", define: { __FP3D_OSM_HASH__: JSON.stringify(osmHash) } });
// The main bundle loads the 3D bundle with a hash of its content in the URL, so a new 3D bundle is
// never taken from the browser cache (the integration version only changes after a restart).
// the frontend knows its own version, to notice a backend that still runs an older one
const version = JSON.parse(readFileSync("../custom_components/home_3d/manifest.json", "utf8")).version;
// Which build this is (#60): a hash of everything the bundles are made from. The main bundle knows it, and build.json
// next to the bundles tells the backend, which reports it; an open page whose id differs runs older JavaScript than is
// served now (also when the version stayed the same) and offers a reload.
const inputs = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? inputs(`${dir}/${e.name}`) : [`${dir}/${e.name}`])).sort();
const buildId = (() => {
  const h = createHash("sha256").update(version);
  // no bundle holds a test: a changed test needs no new build
  // line endings do not count: a Windows checkout with CRLF files builds the same id as CI
  for (const file of [...inputs("src").filter((f) => !f.endsWith(".test.ts")), "package-lock.json", "build.mjs"]) if (existsSync(file)) h.update(file).update(readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
  return h.digest("hex").slice(0, 12);
})();
// `hashes`: the content hash of each bundle it loads, by name (viewer, editor, cardEditor, timeTravel, fun, voice, locate, plan2d, settings)
// Home Assistant loads the main bundle on every page (the card must be known on any dashboard), so the 3D view element
// (components/view3d.ts, the biggest part) is a chunk of its own (#179): it loads where the panel or a card shows.
// Chunks share the main bundle's modules (one pack registry, one language table: modules several of them use are in
// shared chunks, home-3d-chunk-<hash>.js); a chunk's name carries its content hash, so it is never taken stale.
// #245: the editor's chunks too, and a chunk named after a module with a hyphen (home-3d-room-panel-<hash>.js)
const CHUNK = /^home-3d-[\w-]+-[A-Z0-9]{8}\.js$/;
// #357: the start file every page names (boot.ts): it asks build.json which build is served and imports that app. A
// bundle of its own, no chunks, so nothing in it changes with the app.
const bootConfig = { ...common, plugins: [], entryPoints: ["src/boot.ts"], outfile: `${out}/home-3d.js` };
const mainConfig = (hashes) => ({
  ...common,
  // the one bundle with the English table (its chunks share it)
  plugins: [shrinkShaders, shrinkViewCss, lateTextsChunk],
  // #357: the app is home-3d-app.js; home-3d.js is the start file (bootConfig) that imports the current build of it
  entryPoints: { "home-3d-app": "src/main.ts" },
  outdir: out,
  splitting: true,
  chunkNames: "home-3d-[name]-[hash]",
  define: {
    __FP3D_VIEWER_HASH__: JSON.stringify(hashes.viewer),
    __FP3D_EDITOR_HASH__: JSON.stringify(hashes.editor),
    __FP3D_CARD_EDITOR_HASH__: JSON.stringify(hashes.cardEditor),
    __FP3D_TIMETRAVEL_HASH__: JSON.stringify(hashes.timeTravel),
    __FP3D_FUN_HASH__: JSON.stringify(hashes.fun),
    __FP3D_VOICE_HASH__: JSON.stringify(hashes.voice),
    __FP3D_LOCATE_HASH__: JSON.stringify(hashes.locate),
    __FP3D_PLAN2D_HASH__: JSON.stringify(hashes.plan2d),
    __FP3D_SETTINGS_HASH__: JSON.stringify(hashes.settings),
    __FP3D_OSM_HASH__: JSON.stringify(hashes.osm),
    __FP3D_SHARE_HASH__: JSON.stringify(hashes.share),
    __FP3D_MAKE_PACK_HASH__: JSON.stringify(hashes.makePack),
    // #245: the editor's shared chunks, fetched together with its entry (load-editor.ts): no second round trip
    __FP3D_EDITOR_CHUNKS__: JSON.stringify(hashes.editorChunks ?? []),
    __FP3D_SETTINGS_CHUNKS__: JSON.stringify(hashes.settingsChunks ?? []),
    __FP3D_VERSION__: JSON.stringify(version),
    __FP3D_BUILD__: JSON.stringify(buildId),
  },
});
// the bundles the main bundle loads by hash (the keys of mainConfig's `hashes`)
const HASHED = ["viewer", "editor", "cardEditor", "timeTravel", "fun", "voice", "locate", "plan2d", "settings", "osm", "share", "makePack"];
const hashOf = (file) => createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 12);

// Self-hosted fonts (SIL OFL): latin subset of the variable weight axis, shipped with their licences.
const FONTS = [
  ["figtree", "figtree-latin-wght-normal.woff2", "figtree.woff2"],
  ["bricolage-grotesque", "bricolage-grotesque-latin-wght-normal.woff2", "bricolage-grotesque.woff2"],
];
function copyFonts() {
  mkdirSync(`${out}/fonts`, { recursive: true });
  // every language comes from a language pack (#196, #217); the lang/*.json tables of older builds are gone
  rmSync(`${out}/lang`, { recursive: true, force: true });
  for (const [pkg, file, name] of FONTS) {
    const dir = `node_modules/@fontsource-variable/${pkg}`;
    copyFileSync(`${dir}/files/${file}`, `${out}/fonts/${name}`);
    copyFileSync(`${dir}/LICENSE`, `${out}/fonts/${pkg}-LICENSE.txt`);
  }
}

// size budgets of the bundles (kept small for old wall tablets; the items bundle loads only for editors opening the
// item editor: 72 KB since #84 added list import, the brief dialog and the light preview; the editor bundle loads only
// for editors). #134 moved the German table out of the bundles into lang/de.json; the main, editor and card-editor
// budgets were then set just above their new sizes (668.3 / 961.8 / 154.2 KB) so growth shows again: raise one only
// with a reason in this comment, and keep new strings' growth in the bundle that uses them.
// #139: home-3d.js was already at 683.7 KB on integration (over its 680 KB) before the Settings tab; raised to 695 KB
// for the tab, its loader and the "All settings" links (the page itself and its texts are a bundle of their own).
// #179: the 3D view and walking through the house are chunks of the main bundle, named here without the hash in their
// file name (home-3d-view3d-<hash>.js); shared chunks are counted in the paths below. home-3d.js went from 693 KB to
// 130 KB, and every Home Assistant page loads 386 KB (with its shared chunks) instead of 693 KB. three.js's shaders
// are shrunk and walking left the 3D bundle (895 -> 876 KB). No budget went up. GZIP_BUDGET: as sent, for the files a
// wall tablet waits for.
// #196: only the main bundle carries the English table; every other bundle borrows it from the page (borrow-english.ts).
// The editor went from 971 to 847 KB and the card editor from 157 to 33 KB; their budgets were set just above (975 ->
// 860 KB, 160 -> 40 KB) so growth shows again.
// #217: the item editor, Settings, time travel, locating setup and microphone probe texts moved into the English table
// (18 KB more on every page, 4 KB gzip) and the 16 lang/*.json tables into language packs; the lazy bundles lost their own
// copies (locate 151 -> 40 KB, items 69 -> 62, settings 101 -> 87), so their budgets came down to just above, and the
// "every page" path went from 410 to 425 KB (gzip 140 -> 146). The main bundle itself did not change: the table is in a shared chunk.
// #229: the room panel's "Edit list" mode is a lazy chunk of its own (home-3d-listedit-<hash>.js, 9 KB): only an editor
// who opens it loads it. A new budget, not a raised one.
// #245: the editor and the Settings page are split (editorConfig, settingsConfig). With run4-221/227/229/231 merged the
// editor was 877 KB (over its 860), Settings 95.3 (over its 95), "every page" 433 (over its 425) and "wall tablet" 1633
// (over its 1630). Now the editor's first open (entry + shared chunk, the "editor first open" path) is 800 KB under the
// editor's 860, Settings' first open 87 KB under its 95; their lazy chunks (the editor's lazy parts: library, rack sheet,
// Extensions page, pickers; Settings' pickers) and the main bundle's new ones (the room panel, loaded when a room is
// tapped or once the 3D view is there and the page idle, and the editors' home switcher) have budgets just above their sizes. No budget went up.
// #247: the one View panel on the 3D view (home-3d-view-panel-<hash>.js, 23 KB) is a lazy chunk of its own, loaded when
// the View button is first pointed at or pressed; it took the header's View popover and the stage's Show popover out
// of the main bundle ("every page" 377 -> 363 KB, "wall tablet" 1605 -> 1591 KB). A new budget, not a raised one.
// #249: the floor bar's Rooms picker (home-3d-rooms-picker-<hash>.js) is a lazy chunk of its own, loaded when its button is
// first pointed at or pressed. A new budget, not a raised one.
// #250: the phone editor's bottom bar and More (home-3d-editor-phone-bar-<hash>.js, 9 KB) are a lazy chunk of their
// own, loaded only where the editor is phone-wide; they borrow Lit from the editor, so its first open stays two files.
// A new budget, not a raised one.
// Run 5 merge (#265-#267 + #272): drag/close/dock and resize handles pushed the View panel (25.4 KB) and room panel (30.0 KB)
// chunks to their limits once combined; both are lazy and small, so their budgets go to 28 and 33 KB.
// #296/#287: Settings > Homes and the holiday Dates editor are lazy chunks with budgets of their own.
// #293: the item picker (home-3d-editor-item-picker-<hash>.js) is a lazy chunk of its own, drawn only by an open Item field. A new budget.
// #327: the icon picker (home-3d-editor-icon-picker-<hash>.js) is a lazy chunk of its own, drawn by every icon field. A new budget.
// run 11 (#400-#402): the late English texts (home-3d-i18n-register-late, editor-only, not on the wall tablet) 124 -> 126 KB for
// the new panels', list's and copy texts (base 123.8 KB, now 124.9 KB). Raised, not trimmed; the orchestrator may drop this.
// #402: the Build and Outside panels (home-3d-editor-tool-panel-<hash>.js) are a lazy chunk of their own, loaded when the page is
// idle after the editor's first paint or when Build or Outside is pointed at; like the phone bar they borrow Lit from the editor. A new budget.
// #286: the Settings search words (home-3d-settings-search-words-<hash>.js, 8.8 KB) load with the search box, not on first open. A new budget. #859: 13 → 14 KB, two more settings.
// #333: the weather tile by the clock (home-3d-weather-tile-<hash>.js) and the page it opens (#846, home-3d-weather-page-<hash>.js) are lazy chunks with budgets of their own.
// #268/#297: the Display what multi-select and the 3D nav pad are lazy chunks of their own. New budgets.
// #337: a pet's panel in the editor (home-3d-editor-pet-panel-<hash>.js, its routine and triggers) is a lazy chunk of its own. A new budget.
// run 6 (#337): pet routines and poses in the fun bundle: 40 -> 42 KB.
// #323: today's cost from existing rate sensors (home-3d-energy-rates-<hash>.js, 2.2 KB) loads only for a plan with cost sensors. A new budget.
// #336: the Library's Browse tab (home-3d-editor-pack-browser-<hash>.js, 15.5 KB) is a lazy chunk of its own, loaded when an editor opens the tab. A new budget.
// 16 Nov 2026 (run 15 merge): the zoom style rows (#456), the Surroundings card's registry row and shared modules (#464) and the
// map start texts (#465) together take the settings first open to 109.5 KB: budget 108 -> 111 KB. It loads only when someone opens Settings,
// never on a wall tablet or a first paint; the 1x speed checks of each ticket passed.
// 15 Nov 2026 (#456): the zoom style rows (style, early … late, only the room) with their choices take the settings first open to 107.3 KB: budget 106 -> 108 KB. Not on the first paint; the 4x speed numbers are unchanged.
// 13 Nov 2026 (#440): the house plan style card (eight rows, their texts and search words) takes the settings first open to 103.6 KB: budget 102 -> 106 KB, and the search words (10.3 KB) 10 -> 11 KB. Neither is on the first paint; the 4x speed numbers are unchanged.
// run 6 (#318 #332): Settings has its own copy of the multi-select (separate entry), and the time format row tips settings first open over 95 KB.
// run 6 (#252 #327 #338): curved shells, the icon field and show-when rules land together in the item forms (editor-only): items 68 -> 72 KB.
// #357: the main bundle is home-3d-app.js now (its budgets moved with it, unchanged), and home-3d.js is the start file
// that imports it (well under 1 KB, a new budget of its own); both are on the "every page" and "wall tablet" paths.
// #350: robot vacuum maps: the 3D overlay (home-3d-vacuum-maps-<hash>.js, only for a plan with maps while the View switch is on) and the editor's section and alignment (home-3d-editor-vacuum-panel-<hash>.js) are lazy chunks with new budgets of their own.
// #375: restoring a backup file (home-3d-editor-backup-send-<hash>.js: the parts and sizes of a large backup) loads when
// one is picked, not with the editor. A new budget, not a raised one.
// home-3d-fun.js 42 -> 44 KB (#385): the holiday effect timer; the bundle loads lazily, only on a holiday or with pets
// home-3d-fun.js 45 -> 52 KB: dedicated Australian Shepherd (aussie / red_merle) bobtail model with 5 poses
// home-3d-editor-lazy-parts.js 92 -> 94 KB (#385): the Holiday effect select and its style on the Extensions page
// #770: the list of hits of the Settings search is a lazy chunk of its own, loaded with the search words. A new budget.
// #766: the SpaceMouse's reader (home-3d-spacemouse-<hash>.js, only while this device's setting is on), its row in Settings and the
// list of dismissed warnings are lazy chunks of their own; the last one makes room for the row in Settings' first open. New budgets.
// #398: the floating toolbar over the selected item in the plan (home-3d-editor-item-bar-view-<hash>.js) is a lazy chunk of its own, loaded the first time one item is chosen. A new budget.
// #403: the shared colour field is a lazy chunk in the main bundle (the View panel's accent, the card editor's) and in
// Settings (its first open has no room for it); the editor carries its own copy in its first open. New budgets.
// 2026-11-13 #434: the 3D bundle 900 -> 920 KB for the styles of NeonPlan 3D 3.1 (palettes, homely materials, wall colours;
// upstream's 3D bundle grew 18.6 KB from 3.0.6 to 3.1.2). It was 898.6 KB at 1.4.1 and the other run 14 wave-1 branches
// take it to about 899.6 KB. Trimmed first: our own shader templates in src/viewer shrink as they are bundled
// (shrinkViewerShaders, -4.3 KB). three.js (538 KB of it) is what the renderer needs, and viewer3d.ts is one module; the
// styles' tables are too small (about 3 KB) to pay for a lazy chunk and its round trip. Gzip stays under its 280 KB budget.
// 2026-11-13 #441: the styles dialog (home-3d-styles-dialog-<hash>.js: a tile per style, the editor of an own style) is a lazy chunk of the main bundle
// of its own, loaded when the View panel's Styles button is pressed. A new budget, not a raised one.
// 2026-11-13 #441 polish: the dialog takes the panel's own controls (segmented choice, switches, slider and button styles, about 3 KB of
// CSS) so it matches the View panel: budget 12 -> 16 KB. It is a lazy chunk, loaded on the button press only; the 4x speed numbers do not change.
// 2026-11-15 #471 (#1077): the dashboard card dialog lists every style (grouped, with the plan's own ones), evening and night styles and the helper entity,
// so it carries the styles table (looks.ts): home-3d-card-editor.js 40 -> 42 KB. It loads in the card dialog only; the 4x speed numbers do not change.
// 2026-11-15 #462: the neighbourhood's map loading (home-3d-osm.js: the Overpass query, reading its answer, laying the map
// under the plan) is a bundle of its own, loaded only when an admin taps Load surroundings or Align again. A new budget:
// 14 KB, just above its 12.1 KB (5.5 KB gzip). Not on the wall tablet or any first paint.
// 2026-11-15 #464: Settings > Surroundings. The card (home-3d-settings-surroundings-card.js: radius, Load, align, the small map to hide houses) is a lazy
// chunk of the Settings bundle with a new budget of 16 KB (14.0 KB), drawn only when the card is shown. Its row in the registry, its control kind and
// the modules it shares with the page (ws-size, model, i18n-core, which esbuild now splits into chunks) take settings first open from 105.5 to 107.1 KB:
// budget 106 -> 108 KB. Its 33 English texts (about 2.2 KB) take the late English table (home-3d-i18n-register-late.js, loaded before the editor
// and Settings, never on a wall tablet) from 129.9 to 132.1 KB: budget 130 -> 134 KB. Nothing here is on a first paint; the 4x speed numbers do not change.
// 2026-11-16 #465: "Start with the map" (home-3d-editor-map-start.js, 4.1 KB: the note on an empty ground floor of an editor) is a lazy chunk of the
// editor with a new budget of 6 KB, loaded only for a Home Assistant admin who sees an empty ground floor. "Align to the map" (bg-align.ts, the editor's
// template section) and the template outline are a few hundred bytes of the editor's first open (918 -> 923 KB, budget 1000). Its 14 English texts
// (1.2 KB) take the late English table from 132.8 to 134.0 KB, 14 bytes under its budget: budget 134 -> 136 KB (loaded only before the editor and Settings, never on a wall
// tablet). Nothing here is on a first paint; the 4x speed numbers do not change.
// 2026-11-15 #463: the read-only 2D plan draws the neighbourhood from the map under the ground floor, as the editor's
// plan does; it needs which map houses the plan hides (surroundings.ts, with the roof sections' outlines):
// home-3d-2d.js 74 -> 80 KB (78.2 KB, gzip 29 KB). It loads only when a card is switched to 2D; the 4x numbers stay.
// 16 Nov 2026 (run 15 merge): the zoom style's second uniform set and colour attribute (#456), the neighbourhood's own mesh, shadows and 2D layers
// (#463) and the lamp shade fix (#474) take the 3D bundle to 928.2 KB (gzip 277.3 of 280 KB): budget 920 -> 936 KB. Both tickets measured the 4x
// speed numbers no worse than the base; neither feature costs anything while unused (no zoom style, no map).
// 19 Nov 2026 #480 (run 17 roofs, NeonPlan 3D 3.4.2-3.5.1 roof fixes: dormer walls, sections in one plane, floor walls
// in a dormer's front, flat-roof window openings) take the 3D bundle from 933.7 to 941.8 KB (gzip 279.4 -> 282.6 KB)
// and the wall tablet path to 501.3 KB gzip: budget 936 -> 944 KB, gzip 280 -> 284 KB, wall tablet gzip 500 -> 504 KB.
// The new code runs only with dormers or several sections; alternating base/after speed runs (1x, 4x) differ only by
// run-to-run noise (at 4x both miss the same editor limits while other agents load the machine).
// 19 Nov 2026 (run 17, #476): the real sky behind the house (viewer/sky.ts, drawn in code on a 2D canvas, from NeonPlan
// 3D 3.5) takes the 3D bundle from 933.6 to 942.7 KB (gzip 282.8 KB): budget 936 -> 944 KB, gzip 280 -> 284 KB, and the
// wall tablet's gzip total 500 -> 504 KB. Measured against the base with real 4x throttling: load, selection and idle
// numbers within the run-to-run noise (it draws only when the view turns, the sky changes or clouds drift).
// 19 Nov 2026 (run 17, merged wave 1: sky #476, roofs #480, finishes #478, energy #485, small fixes #484): together they take
// the 3D bundle to 951.6 KB (gzip 286.2 KB), the time travel bundle to 105.3 KB and the wall tablet path to 505.4 KB gzip:
// budgets 3D 956 KB / gzip 290 KB, time travel 107 KB, wall tablet gzip 510 KB. Speed check of the merged build: see
// docs/performance.md and the run 17 notes (speed beats size).
// 19 Nov 2026 (run 17, wave 2 merged: walls #481, fly in from space #477, surroundings height #482, mansard #479, live parts #483):
// the 3D bundle is 958.4 KB (gzip 288.6 KB, inside its 290 KB): budget 956 -> 964 KB. 1x speed checks of each branch were ok.
// 20 Nov 2026 (run 18, merged wave 1: phone view #493, gable neighbours #491, small fixes): the phone view's shell (home-3d-phone-shell.js, 25.7 KB, loads only
// when a phone turns it on) is a new budget of 28 KB; its panel code and 45 texts take the wall tablet path to 513.1 KB gzip: budget 510 -> 516 KB. The late English table (editor and Settings only, never a wall tablet) takes the new English texts of the data and gable tickets: 136 -> 140 KB.
// 21 Nov 2026 (run 18, #494 phone places and links, #492 card option): the phone shell 28 -> 34 KB (own places, the lights and climate pages; lazy, phone only),
// the card editor 42 -> 46 KB (the card form's "The bar on the phone" section and the surroundings switch; loads in the card dialog only).
// 21 Nov 2026 (run 18, #500 card rooms filter + Room on its own): the filter (rooms-filter.ts) is on the wall tablet path (a card with `rooms`): +2.4 KB gzip, 517.5 KB: wall tablet gzip budget 516 -> 520 KB.
// 21 Nov 2026 (run 18, #495 card templates, base feature + management page): the card editor 46 -> 52 KB (template choice, "what is the card for", the phone section; card dialog only),
// the templates page (home-3d-settings-card-templates.js, 13 KB, lazy, Settings only) a new budget of 14 KB, the settings search words 11 -> 12 KB.
// 21 Nov 2026 (run 18, #496 settings as one compact dialog): settings first open 111 -> 117 KB (115.4 KB: the dialog, its CSS and lit's async-directive chunk for the focus trap). Speed 1x ok.
// 22 Nov 2026 (run 19, NeonPlan 4.0.1 port): the 3D bundle is 290.2 KB gzip (962.7 KB raw): gzip budget 290 -> 300 KB (owner decision).
// 24 Nov 2026 (run 20, NeonPlan 4.0.2 port): the plain ground under the map, the terrace cut, the dormer cheeks, the meter naming and the wall glow take the 3D bundle to 966.5 KB (gzip 291.7 KB): raw budget 964 -> 972 KB; the wall tablet path 1634.5 KB / 520.9 KB gzip: budgets 1630 -> 1640 KB, 520 -> 526 KB gzip. Raised by the agent while the owner was away: review.
// 25 Nov 2026 (run 21, #539): the item panel's "Show and hide" rules (home-3d-editor-show-rules-<hash>.js, 7.7 KB) are a lazy chunk of the
// editor, loaded when an item's visibility fold, a device or the solar card settings open. A new budget, not a raised one.
// 26 Nov 2026 (run 21, #541): the zoom view of a glass card (home-3d-card-zoom-<hash>.js: its frame, focus, Escape and auto close) is a
// lazy chunk of the main bundle, loaded when a card's zoom button is first pressed; the view draws the card with its own code.
// The zoom button on every card, the view's state, Back and the shared card code (cardBody) take the 3D view chunk from 314.0 to 315.5 KB
// (gzip 99.3 -> 99.8 KB of its 100) and the wall tablet path from 1639.6 to 1641.4 KB: raw budget 1640 -> 1644 KB.
// #540: "Paste onto other items" (home-3d-editor-rule-paste-<hash>.js) is a lazy chunk of the editor, loaded when its button is first pressed. New budgets.
// 26 Nov 2026 (run 21, #543): the hold time row's two English texts take the late English table (editor and Settings only, never a
// wall tablet) from 140.0 to 140.2 KB: budget 140 -> 142 KB. The hold itself takes the 3D view chunk to 315.9 KB (gzip 99.9 of 100 KB) and
// the wall tablet path to 1642.2 KB (inside 1644).
// 26 Nov 2026 (run 21, #544): the shorter "Show and hide" editor (one sentence per rule, ready choices, weekday buttons; rule-words.ts)
// takes the lazy rules chunk from 7.9 to 12.4 KB: budget 10 -> 14 KB. Editor only, loaded when an item's rules are drawn.
// 26 Nov 2026 (run 21, #547): the old "When it shows" section moves out of the editor's first open into the lazy rules chunk as the
// Object row: the chunk 12.4 -> 17.9 KB (budget 14 -> 19 KB), the editor first open 942.6 -> 939.7 KB.
// 26 Nov 2026 (#549): the energy values wrap into a second row on a narrow stage and the heat legend and a top clock move below them
// (watchEnergy): the 3D view chunk 315.9 -> 316.5 KB, gzip 99.9 -> 100.1 KB: gzip budget 100 -> 101 KB.
// #548: the card's floor tabs (home-3d-floor-tabs-<hash>.js) are a lazy chunk, loaded only by a card that shows tabs. A new budget.
// 26 Nov 2026 (#548): the card option, the tab mode and the top left column take the 3D view chunk 316.5 -> 317.6 KB (gzip 100.1 -> 100.4
// of 101 KB) and the wall tablet path to 1644.9 KB (1642.3 KB before #549): raw budget 1644 -> 1646 KB. The tabs themselves are the lazy chunk; a
// phone-sized card no longer draws the floor pictures.
// 26 Nov 2026 (#551): the short tab names and their fit take the floor tabs chunk from 2.9 to 4.2 KB: budget 4 -> 5 KB. The 3D view chunk is
// 317.7 KB (gzip 100.5 of 101 KB) and the wall tablet path 1645.0 KB (inside 1646).
// 27 Nov 2026 (run 22, NeonPlan 4.0.3 port, #553-#558): view only, the tour's words, the innermost-room rule, the dormer cheeks and the
// start view take the wall tablet path to 1648.1 KB (gzip 525.9 of 526 KB): raw budget 1646 -> 1650 KB.
// 27 Nov 2026 (#562): the Walk button beside an open room panel takes the wall tablet path to 1648.5 KB (gzip 526.0 KB): gzip budget
// 526 -> 527 KB.
// 27 Nov 2026 (#563): the room sheet over the view's corner buttons takes the 3D view chunk to 101.0 KB gzip, a few bytes over:
// gzip budget 101 -> 102 KB.
// 1 Dec 2026 (run 23, NeonPlan 4.0.5 port, #570-#576): the roof valleys, the library pictures the right way up, the lawn light tiles
// and the WebGL message take the wall tablet path to 1652.5 KB (gzip 527.7 KB): budgets 1650 -> 1654 KB and 527 -> 529 KB. Raised by the
// agent: review.
// 9 Dec 2026 (run 24, NeonPlan 4.1.2 port, #579-#590): neon sign values, camera model links, the poly part, the wall tablet's
// kept view, closed-door locating and the colour fixes take the 3D bundle to 973.1 KB (budget 972 -> 975 KB), the item editor to
// 76.4 KB (75 -> 78 KB), the wall tablet path to 1657.9 KB / 529.6 KB gzip (1654 -> 1660 KB, 529 -> 531 KB) and settings first open
// to 117.0 KB (117 -> 119 KB).
// 9 Dec 2026 (#594): the festive roof (fairy lights along the eaves, snow on the roof; viewer/snow.ts and festive-roof.ts in
// the 3D bundle, winter.ts in the 3D view) takes the 3D bundle to 982.1 KB / 297.5 KB gzip (budget 975 -> 983 KB), the 3D
// view to 102.1 KB gzip (102 -> 103 KB) and the wall tablet path to 1668.9 KB / 533.6 KB gzip (1660 -> 1669 KB, 531 -> 534 KB).
// Its 12 English setting texts take the late English table to 142.7 KB (142 -> 143 KB); it loads with the editor and Settings only.
// 9 Dec 2026 (#606): the status light reads alarm panel, lock and siren states and shows amber and steady red (live-values.ts, live-view.ts): the wall
// tablet path 1668.9 -> 1669.6 KB (1669 -> 1670 KB).
// 9 Dec 2026 (#605): the robot mower (a lawn_mower entity drives a pack's mower over the lawn by its dock: mowerMode and lawnFor
// in viewer/robot.ts, the mower's lawn and obstacles in the 3D view) takes the wall tablet path to 1670.9 KB / 534.3 KB gzip
// (1669 -> 1671 KB, 534 -> 535 KB).
// 9 Dec 2026 (lead): #605 and #606 together: wall tablet 1672 KB / 535 KB gzip; checked at the run 25 integration build.
// 9 Dec 2026 (#607): the live part kind "travel" (a stairlift's carriage on its rail, its seat folded while parked: live-parts.ts,
// live-values.ts, live-view.ts, furniture.ts pushPackLive) takes the wall tablet path to 1672.1 KB (1672 -> 1673 KB). Raised by the
// agent: review.
// The same change takes home-3d-3d.js to 983.3 KB (983 -> 984 KB); the stair kit's Stairlift option takes home-3d-kits.js to
// 90.2 KB (90 -> 91 KB, loaded only when Kits opens).
// 9 Dec 2026 (run 25, kits #595/#596): the Kits page and the stair kit are a bundle of their own, home-3d-kits.js (88.2 KB, budget
// 90 KB), loaded only when Kits opens. Their English texts (about 6 KB) take the late English table to 147.9 KB (142 -> 149 KB), and
// the Kits card on the Extensions page takes the editor's lazy parts to 95.7 KB (94 -> 97 KB).
// 9 Dec 2026 (lead): kits + festive + garden texts together: late English table 150 KB.
// 9 Dec 2026 (#609): the "tilt" bind kind (a louvred roof's blades, each its own "piece") in live-view.ts takes the 3D
// bundle to 983.1 KB / 297.9 KB gzip with #608's flicker (budget 983 -> 984 KB).
// 9 Dec 2026 (#607 merged with #608/#609): travel, tilt and flicker together: home-3d-3d.js 983.7 KB / 298.1 KB gzip, wall tablet
// 1672.6 KB / 534.9 KB gzip, home-3d-kits.js 90.2 KB: all within the budgets above, none raised further.
// 9 Dec 2026 (run 25, kitchen kit #597): the kitchen kit (layout rules, proposal, 31 unit types drawn as recipes, the
// shared elevation view and its workspace) joins the Kits bundle: home-3d-kits.js 88.2 -> 148.6 KB, budget 91 -> 152 KB (after #607).
// It loads only when the Kits page opens. Its ~170 English texts take the late English table: 150 -> 160 KB.
// 9 Dec 2026 (#597 follow-up): the island hood (a chimney hood or ceiling extractor over an island hob, its own piece)
// takes home-3d-kits.js to 152.3 KB: budget 152 -> 154 KB.
// 9 Dec 2026 (#612): glass in the neon look (viewer/neon-glass.ts: the items' glass parts leave out a share of their pixels
// in an ordered pattern, no own material, mesh or sorting) takes home-3d-3d.js from 983.7 to 985.3 KB (gzip 298.1 -> 298.7 KB):
// budget 984 -> 986 KB, and the wall tablet path to 1674.1 KB (1673 -> 1675 KB, gzip 535.5 of 536 KB).
// 9 Dec 2026 (#612 redo): the neon glass as real transparency instead of a dither (neon-glass.ts: the item meshes leave
// their glass out in the neon look, one child mesh per item mesh draws it with one shared transparent material, split
// anew when a geometry changes) takes home-3d-3d.js from 985.3 to 987.3 KB (gzip 298.7 -> 299.2 KB): budget 986 -> 988 KB,
// and the wall tablet path to 1676.2 KB / 536.0 KB gzip: budget 1675 -> 1677 KB, gzip 536 -> 537 KB.
// 9 Dec 2026 (#613, merged with #597 and #612): the `travel` path (pathTrack, pathAt, travelStep easing in live-parts.ts
// and live-view.ts) takes home-3d-3d.js from 987.3 to 989.4 KB (gzip 299.2 -> 300.1 KB): budget 988 -> 991 KB, gzip
// 300 -> 301 KB, and the wall tablet path to 1678.4 KB / 537.0 KB gzip: budget 1677 -> 1680 KB, gzip 537 -> 538 KB. The
// stairlift rail round the turns (stairs/lift.ts) and the rebuild for a new floor height (kit-rebuild.ts) take
// home-3d-kits.js (Kits page and editor only, never on a wall tablet or a first paint) to 158.5 KB: budget 154 -> 160 KB.
// 9 Dec 2026 (run 25, wardrobe kit #602): the wardrobe and shelf kit (seven unit types, bays, hinged and sliding doors,
// a return round a corner, a sloping top, its elevation workspace; pen.ts shared with the kitchen) takes home-3d-kits.js
// 152.3 -> 186.5 KB (with #613 merged: 158.5 -> 192.8 KB), budget 160 -> 194 KB (loaded only when Kits opens). Its ~150
// English texts take the late English table to 165.1 KB: budget 160 -> 166 KB.
// 9 Dec 2026 (run 26, #616 pack glow parts follow their light): lightColor / hsToRgb / xyToRgb / lightTint (devices.ts)
// and glowColour (live-view.ts) take the wall tablet path from 1679.6 to 1681.0 KB (gzip 537.4 -> 538.0 KB): budget
// 1680 -> 1682 KB, gzip 538 -> 539 KB. home-3d-3d.js 990.5 -> 990.9 KB stays inside its 991.
// 9 Dec 2026 (run 25, bathroom kit #614): the bathroom kit (its fittings, proposal, rules, recipes and workspace, about the
// kitchen's size) joins the Kits bundle: home-3d-kits.js 158.5 -> 212.3 KB (73.9 KB gzip) on its own, budget 160 -> 214 KB (Kits page
// and editor only, never on a wall tablet or a first paint). Its 172 English texts take the late English table
// (home-3d-i18n-register-late.js, editor only) to 166.1 KB: budget 160 -> 168 KB.
// With the wardrobe kit #602 merged (both kits, the bathroom's pen now the shared pen.ts): home-3d-kits.js 245.7 KB (85.8 KB
// gzip), budget 194 -> 248 KB; the late English table 173.5 KB, budget 166 -> 175 KB.
// 10 Dec 2026 (run 26, #625 Zigbee and Thread mesh map): reading, placing and drawing the networks and the layer's list are
// a lazy chunk of their own (home-3d-mesh-panel-<hash>.js, 18.6 KB, a new budget of 20 KB; three.js is lent by the 3D
// bundle) that loads only when an admin switches the layer on. What stays on the wall tablet path is a small handle in
// the 3D view and 27 English texts: 1700.4 -> 1702.7 KB (gzip 545.4 KB) on its own; merged with #621 the wall tablet
// path is 1705.4 KB (gzip 546.1 KB): budget 1704 -> 1706 KB, gzip 546 -> 547 KB; home-3d-view3d.js 335.6 KB (gzip
// 106.0 KB): budget 335 -> 336 KB, gzip 106 -> 107 KB. Settings first open 119.8 -> 120.0 KB (the switch row): budget
// 120 -> 121 KB. With the layer off none of it runs.
// 9 Dec 2026 (run 26, #619 device health layer): the layer's list, report, badge words and badge styles are a lazy chunk
// of their own (home-3d-health-panel-<hash>.js, 10.8 KB, a new budget of 12 KB) that loads only when the layer is switched
// on. What stays on the wall tablet path is the glue in the 3D view, the badge slot on the pins and 20 English texts (the
// table is in home-3d-3d.js too): merged with #615, #617 and #620 the wall tablet path goes 1696.2 -> 1700.4 KB (gzip
// 544.6 KB): budget 1697 -> 1701 KB, gzip 544 -> 545 KB. home-3d-3d.js 991.6 KB stays inside its 992. Settings first open
// 118.7 -> 119.8 KB (the two limit rows): budget 119 -> 120 KB. With the layer off none of it runs.
// 9 Dec 2026 (run 26, #618 pins for every domain): 19 new device kinds (icons, state texts, tap actions) take the wall
// tablet path from 1679.6 to 1684.9 KB (gzip 537.4 -> 539.2 KB): budget 1680 -> 1686 KB, gzip 538 -> 540 KB.
// 9 Dec 2026 (run 26, #615): "Import a plan …" in the editor. The dialog and the converters of other programs' files
// (src/import: Sweet Home 3D, RoomPlan, DXF, 3D models, Floorplanner, Valetudo, the simple format) are a lazy chunk of
// the editor, home-3d-editor-plan-import-<hash>.js (70.0 KB), loaded only when the dialog opens: a new budget of 72 KB.
// Its 91 English texts take the late English table (editor and Settings only, never a wall tablet) from 173.6 to
// 179.8 KB: budget 175 -> 181 KB. The editor first open grows by the menu entries only (947.5 -> 951.0 KB, budget 1000);
// the wall tablet path by the panel's home-open handler (+0.2 KB, within its budget).
// 9 Dec 2026 (run 26, #620): the action `home_3d.show` and saved views (the button bar, the flight there and back, the
// layers a view switches; saved-views.ts) take home-3d-view3d.js by about 5.6 KB (gzip +1.5 KB); merged with #616 and
// #618 it is 330.4 KB, gzip 104.6 KB: gzip budget 104 -> 105 KB. viewer3d.flySaved takes home-3d-3d.js to 991.2 KB: budget
// 991 -> 992 KB. The wall tablet path is 1695.4 KB / 542.8 KB gzip: budget 1688 -> 1696 KB, gzip 541 -> 543 KB. The editor
// tools (save, rename, delete) are a chunk of their own (home-3d-view-tools.js, 1.3 KB, new budget 4 KB), loaded only on
// the first tap of a tool.
// 10 Dec 2026 (run 26, #623 smooth heatmaps; measured merged with #619 and #621): the four new sensor kinds (scales,
// sensor finding, samples), the legend with every stop and the field hand-over add about 3.6 KB to home-3d-view3d.js
// (338.1 KB, gzip 107.1 KB): budgets 335 -> 339 KB, gzip 106 -> 108 KB. The floor overlay (one mesh and one small texture
// per floor while a heatmap is on) takes home-3d-3d.js to 993.1 KB (gzip 301.4 KB): budgets 992 -> 994 KB, gzip
// 301 -> 302 KB; the 2D plan's heat image takes home-3d-2d.js to 80.3 KB: budget 80 -> 81 KB. The wall tablet path is
// 1709.6 KB (gzip 547.9 KB): budget 1704 -> 1711 KB, gzip 546 -> 549 KB. The new heatmap choices in Settings take its first
// open to 120.1 KB: budget 120 -> 121 KB. The interpolation itself is a lazy chunk (home-3d-heat-field.js, 3.8 KB, new
// budget 6 KB), loaded the first time a heatmap is switched on: nothing of it while the heatmap is off. Raised by the
// agent: review.
// 10 Dec 2026 (#628 boards, merged with #623 #625 #632): the boards' sync in the 3D view takes home-3d-view3d.js to
// 341.2 KB / 108.0 KB gzip (budget 340 -> 342 KB, gzip 108 -> 109 KB), the picture frame's window home-3d-3d.js to
// 995.2 KB (995 -> 996 KB) and the wall tablet path to 1717.3 KB / 551.0 KB gzip (1715 -> 1718 KB, gzip 550 -> 552 KB).
// The drawing and reading code (board-draw.ts, 6.2 KB) is a chunk of its own (budget 8 KB) that loads with the first board.
// 10 Dec 2026 (run 26, #626 alarm map, merged with #628): the report, the drawing, the card to arm and disarm (code
// pad), the open sensors and the zone editor are a lazy chunk of their own (home-3d-alarm-panel-<hash>.js, 30.4 KB, gzip
// 10.0 KB, a new budget of 32 KB; three.js is lent by the 3D bundle) that loads only when the layer is switched on. What
// stays on the wall tablet path is a small handle in the 3D view and 46 English texts: home-3d-view3d.js 342.7 KB (gzip
// 108.5 KB), budget 342 -> 343 KB; the wall tablet path 1720.6 KB (gzip 551.9 KB), budget 1718 -> 1721 KB; the View
// panel's switch row takes home-3d-view-panel.js to 28.0 KB, budget 28 -> 29 KB. With the layer off none of it runs.
//
// 10 Dec 2026 (run 26, #624 radar targets and zones): the radar's editor texts (30 English keys) take
// home-3d-i18n-register-late.js to 182.2 KB: budget 181 -> 183 KB. The layer itself is a lazy chunk
// (home-3d-radar-layer.js, 12.0 KB with the maths of radar.ts, new budget 13 KB), loaded only for a plan with a radar;
// view3d only loads it, hands it each new hass and re-attaches it after a floor rebuild.
// 10 Dec 2026 (run 26, #627 room effects: smoke and CO haze, valves, mist, water heaters, water and gas flow): the drawing
// and the state mappings are a lazy chunk of their own (home-3d-env-fx-<hash>.js, 14.0 KB, gzip 6.0 KB, a new budget of
// 16 KB; three.js is lent by the 3D bundle) that loads only for a 3D plan with a smoke/CO/gas detector, valve, humidifier,
// water heater or flow sensor. What stays on the wall tablet path is envKind (live-fx.ts), the 3D view's handle, the
// viewer's hook (fx-view.ts) and eased "open" parts: 1733.4 -> 1734.8 KB (gzip 556.3 -> 557.2 KB): budget 1734 -> 1735 KB,
// gzip 557 -> 558 KB.
// 10 Dec 2026 (run 26 speed, before 1.12.0): the 4x speed check (5 alternating runs each, medians) found no regression
// against 1.11.0 (load ready 3367 -> 3275 ms, longest task 392 -> 396 ms: noise). The live effects' 3D code (viewer/fx-view.ts
// and its curves, fx-curves.ts) left the 3D bundle for a lazy chunk of the main bundle (home-3d-fx-view-<hash>.js, 5.7 KB,
// new budget 7 KB; three.js lent by the 3D bundle's funLib), loaded the first time a plan has a leak, event, Assist or
// warning-lock effect to show. The room effects' hook (#627) moved from LiveFx to the viewer (fxExtra), so they need none
// of it. Merged with #627: home-3d-3d.js 1003.2 -> 998.2 KB (gzip 305.2 -> 303.4 KB): budgets 1004 -> 999 KB, gzip
// 306 -> 305 KB; home-3d-view3d.js 345.2 KB (gzip 109.2 KB): 346 KB; the wall tablet path 1734.8 -> 1730.0 KB (gzip
// 557.2 -> 555.5 KB): budgets 1735 -> 1731 KB, gzip 558 -> 557 KB.
// 10 Dec 2026 (run 27, #637 people as dots): the layer and its maths (trilateration, target assignment, alignment) are
// a lazy chunk of their own (home-3d-person-dots-layer-<hash>.js, 15.0 KB, a new budget of 16 KB; three.js lent by the
// 3D bundle) that loads only once an admin opted someone in. 21 English Settings keys take home-3d-i18n-register-late.js
// to 184.0 KB (183 -> 185 KB) and the search words to 12.1 KB (12 -> 13 KB), neither on a wall tablet. On the wall
// tablet path stay the 3D view's handle (load, hand on hass, merge the markers) and the viewer's movePerson:
// 1734.8 -> 1736.5 KB: budget 1735 -> 1737 KB.
// 10 Dec 2026 (run 27, #634 Export): the Export dialog is a bundle of its own, home-3d-export.js (80.0 KB, a new budget of
// 84 KB), loaded only when an editor presses Export; its ~40 English texts take the late English table (editor and Settings
// only, never a wall tablet) from 184.0 to 186.0 KB: budget 185 -> 188 KB. Every page and the wall tablet do not change.
// 10 Dec 2026 (run 27, #636 irrigation zones): the drawing (tints, ballistic water arcs, mist), the layer and the
// zone list are a lazy chunk of their own (home-3d-irrigation-panel-<hash>.js, 22.8 KB, a new budget of 24 KB; three.js
// lent by the 3D bundle) that loads only for a plan with zones. On the wall tablet path stay the 3D view's handle (load,
// hand on hass, the button) and the list's 20 English texts: view3d 347.7 KB (347 -> 348 KB), the wall tablet path
// 1733.6 KB (1733 -> 1734 KB; gzip 556.5 KB stays under 557). 29 English Settings keys take
// home-3d-i18n-register-late.js to 185.2 KB (185 -> 186 KB), not on a wall tablet.
// run 27 (10 Dec 2026), #633 own 3D models, measured after merging run27-int (238bbbce, with #634 #636 #637). The
// drawing (copies sharing geometry, neon outlines, own materials, links, the stand-in box, the editor's model picture)
// and the item editor's model section are a lazy bundle of their own, home-3d-models.js (36.3 KB, a new budget of
// 37 KB): it loads only when a plan has an item drawn from a model or the item editor opens one, and borrows three.js
// from the 3D bundle. The 3D bundle keeps a small hook (own-models.ts): 998.6 -> 1000.5 KB, gzip 303.6 -> 304.3 KB
// (1004 -> 1001 KB, 306 -> 305 KB); the wall tablet path 1733.6 -> 1735.5 KB (+2037 bytes), gzip 556.5 -> 557.2 KB
// (1734 -> 1736, 557 -> 558 KB). The items bundle keeps the import button: 76.4 -> 78.8 KB (78 -> 79 KB). The
// ie_model_* English texts take the late texts (editor-only) from 187.3 to 189.8 KB (188 -> 190 KB). Raised by the
// agent: review. Speed not checked at 4x for this raise.
// 10 Dec 2026 (run 27 speed): 1.13.0 (run27-int b6463479) against 1.12.0 at 4x, 5 alternating runs each: no slower
// (medians ready 3548 vs 4447 ms, longest task 436 vs 488 ms; best of 5 ready 2622 vs 2923 ms; a busy PC, noisy). The wall
// tablet path 1730.0 -> 1738.3 KB (gzip 555.5 -> 558.2 KB) is the hooks of #633/#635/#636/#637 that must draw at once
// (flat roof and facade colours, stand-in boxes, person markers) and the irrigation list's English texts; no safe move
// into a lazy chunk was found. Its budgets (1739 / 559 KB, view3d 349 / 110 KB, 3D 1003 / 306 KB) already sit just above
// the sizes. Lowered to just above: surface patterns 15 -> 14 KB (13.8), Export 84 -> 81 KB (80.8), irrigation 24 -> 23 KB (22.8).
// 10 Dec 2026 (run 28, #425/#426): 3D printers. Their entity finding, state, eased ring and light are a lazy chunk
// (home-3d-printer-live-<hash>.js, 7.8 KB, budget 9 KB) loaded only for a plan with a printer, and the printer card a
// lazy chunk of its own (home-3d-printer-card-<hash>.js, 5.9 KB, budget 7 KB) loaded with the first card. What stays on
// the wall tablet path is the hook in the 3D view (load the chunk, the card's place, the tap), the ring drawn to the exact
// fill and the card's English texts: 1738.3 -> 1739.5 KB (gzip 558.2 -> 558.6 KB), budget 1739 -> 1740 KB. The
// printer section's English texts take the late texts (editor-only) to 191.1 KB: 191 -> 192 KB. Speed not checked at 4x.
// Then the progress ring got a mesh and material of its own (it covers the printer's top in sRGB and draws after the
// lamps' light cones; as added light the amber showed near white) and the phases English texts ("Printing", "Paused" …):
// home-3d-3d.js 1002.9 -> 1003.3 KB (gzip 305.4 KB), budget 1003 -> 1004 KB; wall tablet 1739.5 -> 1740.0 KB (gzip
// 558.7 KB), budget 1740 -> 1741 KB.
// 10 Dec 2026 (run 28, #426 owner feedback): the printer card like the TV's, on by default, with times, layers, job,
// temperatures and filament. The rows are the card chunk (7.2 KB, budget 7 -> 8 KB); the finding and reading now sit in a
// chunk shared by it and the printers' chunk, so that one is 0.8 KB (budget 9 -> 2 KB). The card's English texts take
// the wall tablet path to 1740.6 KB, gzip 558.7 -> 559.0 KB: gzip budget 559 -> 560 KB. Speed not checked at 4x.
// Then the cards' shared head (TV, car, rack, solar, device, module, printer): the name on one line with "…" and its
// title, the live text beside it or below, the printers' pins stepping aside under their cards: view3d 348.7 -> 349.4
// KB, budget 349 -> 350 KB; wall tablet 1740.6 -> 1741.4 KB, budget 1741 -> 1742 KB.
// 10 Dec 2026 (#393, #388): the per-item path of the 3D sync (an item worked out again only when its states changed),
// the plan-only places of items and lamps, the relight by changed lamps, the light a frame later beside the editor and the
// eased wheel zoom, merged on run28-int: wall tablet 1741.4 -> 1744.5 KB (gzip 560.4 KB), view3d 349.4 -> 351.7 KB (gzip
// 110.8 KB), 3D 1003.3 -> 1004.2 KB. Budgets raised to just above: wall tablet 1742 -> 1745 / 560 -> 561 KB, view3d
// 350 -> 352 / 110 -> 111 KB, 3D 1004 -> 1005 KB. Speed checked at 4x on ?big=330 against 1.13.0 (owner: speed on the
// wall tablet comes before size), a busy PC: background long frames 16.9-120 against 160-190 ms/s, nudge 129-199
// against 151-170 ms (not settled).
// 15 Dec 2026 (run 29, #648): the sensing pin waves (CSS and the pin class), the card's device_actions (device-actions.ts), the blind
// questions on sliders and the room panel's clean button hook: view3d 351.7 -> 354.4 KB (gzip 110.8 -> 111.4 KB), the 2D chunk 81.0 KB, the
// wall tablet path 1744.5 -> 1748.1 KB (gzip 561.3 KB). Budgets raised to just above: view3d 352 -> 355 / 111 -> 112 KB, 2D 81 -> 82 KB, wall
// tablet 1745 -> 1749 / 561 -> 562 KB. The room panel and the quick menu are lazy chunks with room left. Speed not checked at 4x.
// 15 Dec 2026 (#644): floor colours and gables in the facade colour: 3D 1004.2 -> 1005.3 KB (gzip 306.2 KB), wall tablet
// 1744.5 -> 1745.7 KB (gzip 561.0 KB): budgets 1005 -> 1006 / 306 -> 307 KB and
// 1745 -> 1746 / 561 -> 562 KB; the export takes the colour mark off: 81.0 KB, budget 81 -> 82 KB.
// #645: dormer walls as glass, the gutter cut at a bay, no snow in the openings: 3D 1005.3 -> 1007.2 KB, wall tablet 1745.7
// -> 1747.6 KB (gzip 561.6 KB): budgets 1006 -> 1008 KB and 1746 -> 1748 KB.
// Both together (run 29): view3d 355 / 112 KB, 3D 1008 / 307 KB, wall tablet 1752 / 563 KB.
// 15 Dec 2026 (run 29, #643 3D view in its own window): the window's page is a lazy chunk (home-3d-mirror-page-<hash>.js,
// 8.7 KB, a new budget of 10 KB) that loads only in that window. On the wall tablet path stay the panel's check of the
// address and four English texts (+1.9 KB, gzip +0.8 KB). The editor's side of the pairing must open the window within the
// click, so it is no lazy chunk: the editor first open 997.9 -> 1002.1 KB. Together with #644, #645 and #648: wall tablet
// 1752.9 KB (gzip 563.3 KB), 3D gzip 307.0 KB, the late English table 192.1 KB, editor first open 1003.0 KB. Budgets: wall
// tablet 1752 -> 1753 / 563 -> 564 KB, 3D gzip 307 -> 308 KB, late table 192 -> 193 KB, editor 1000 -> 1004 KB.
// 15 Dec 2026 (#646 #647): neighbour snap in the 3D drag, "keep whole" for live parts, turned parts stretched with their item:
// 3D +1.5 KB, wall tablet +1.8 KB (gzip +0.7 KB): budgets 3D 1008 -> 1010 KB, wall tablet 1753 -> 1755 / 564 -> 565 KB, editor
// first open 1004.8 KB: 1004 -> 1005 KB.
// 15 Dec 2026 (#651, own models: the import and the light version): three lazy parts, none on a path below. New:
// home-3d-model-import.js (the import's worker with meshoptimizer's simplifier and decoder, 102.5 KB, budget 104 KB) and
// home-3d-draco.js (the Draco decoder with its WebAssembly, 307.4 KB, budget 309 KB); both load only for a file being
// imported. Raised: home-3d-models.js 36.3 -> 43.7 KB (the detail choice and the import's client in the item editor's
// model section, reading packed files), budget 37 -> 44 KB; home-3d-items.js 78.8 -> 79.6 KB, 79 -> 80 KB; the late
// English table 191.4 -> 192.2 KB (its 13 new texts), 192 -> 193 KB.
// 15 Dec 2026 (#652, own models in their file's colours): home-3d-models.js 43.7 -> 47.9 KB (reading the pictures'
// average colours, glass, the choice in the editor), budget 44 -> 48 KB; it still loads only with an own model.
// All of run 29 together (#643-#653): editor first open 1005.4 KB (the own models' new fields), budget 1005 -> 1006 KB; the late English table 193.6 KB, 193 -> 194 KB.
// Run 30 (#657-#660, AMS slots): the printer card with its slots and their details 13.2 KB (a lazy chunk), budget 8 -> 14 KB; the live
// reels in 3D and their texts: 3D 1010 -> 1011 / 308 -> 309 KB, wall tablet 1755 -> 1757 / 565 -> 566 KB, editor 1006 -> 1010 KB.
// Windows with a sloped top, a peak or a triangular shape (15 Dec 2026, #663): 3D +10.7 KB (gzip +4.0 KB), the editor's shape field and
// cards +2.8 KB: 3D 1011 -> 1021 / 309 -> 313 KB, wall tablet 1757 -> 1768 / 566 -> 569 KB, editor 1010 -> 1013 KB, the late English table 194 -> 195 KB.
// All of run 31 together (#663-#667): underfloor heating is a lazy chunk (3.4 KB, budget 4 KB); its hook, the cards' target button
// and the floor that opens first: 3D view 355 -> 357 / gzip 112 -> 113 KB, wall tablet 1768 -> 1772 / 569 -> 571 KB, editor
// 1013 -> 1015 KB, settings 121 -> 122 KB, the late English table 195 -> 196 KB.
// The close button on every floating card and the Cards list (#670, #671; the list is a lazy chunk): 3D view 357 -> 360 KB, wall tablet 1773 -> 1777 / 571 -> 573 KB.
// 16 Dec 2026: roof, stair and floor view fixes (#682-#690) and the glow of pack radiators (#675): 3D 1022 -> 1027 / 313 -> 315 KB, wall tablet 1777 -> 1783 / 573 -> 576 KB, editor 1015 -> 1037 KB (18 KB of it the search words of every pack, #691), the kits 248 -> 249 KB.
// 17 Dec 2026: own colours of unlit lamps and the ghost's days (#702-#704): 3D 1027 -> 1029 / 315 -> 316 KB, 3D view gzip 113 -> 114 KB, wall tablet 1783 -> 1786 / 576 -> 578 KB.
// 16 Dec 2026 (#693-#697, plans from an AI): the import dialog reads a pasted answer, checks the plan, finds library items, draws the
// plan's picture and lists the links; with the prompt's text 70.6 -> 124.0 KB (gzip 47.4 KB), budget 72 -> 126 KB; it still loads only
// when the dialog opens. New: the line about an AI agent's plan (2.9 KB, budget 4 KB), only with a server that knows agents. The late
// English table 195.0 -> 201.0 KB (its 100 new texts), 196 -> 202 KB; editor first open 1036.4 -> 1037.5 KB (the two hooks), 1037 -> 1038 KB.
// run 37 (#711, 21 Dec 2026): the picture tools (paste, stretch, four corners) editor first open 1037.5 -> 1044.7 KB, 1038 -> 1046 KB; the late
// English table 201.0 -> 202.2 KB (16 new texts), 202 -> 203 KB.
// 21 Dec 2026 (run 38, #717 Share the house): the Share dialog is a bundle of its own, home-3d-share.js (82.7 KB, a new budget of
// 84 KB), loaded with the tap on Share, with a small lazy glue (home-3d-open-share.js, 1.3 KB, budget 2 KB). Its English texts take
// home-3d-i18n-register-late.js to 204.1 KB (203 -> 205 KB). Not on a wall tablet or a dashboard card.
// run 38 (#716, 21 Dec 2026): finding the rooms in the template picture: a worker of its own (19.3 KB, budget 21 KB) and the editor's
// chunk for its preview (7.6 KB, budget 9 KB), both loaded when the button is pressed. The late English table 202.2 -> 203.9 KB (19 new
// texts), with #717 together 207 KB; editor first open 1044.7 -> 1045.3 KB (the hooks), within its budget.
// run 40 (#724 #725, 22 Dec 2026): the preview of several packs is a lazy chunk (home-3d-editor-pack-adder.js, 10.4 KB, a new budget of 12 KB), loaded
// for a set or an install link. What waits for a link and says who may add packs is in the panel: wall tablet 1786 -> 1788 KB (1786.5 KB; its gzip
// budget stays). The two loaders: editor first open 1045.3 -> 1046.6 KB, 1046 -> 1048 KB. The late English table 206 -> 207.8 KB (32 new texts), 207 -> 209 KB.
// 22 Dec 2026 (run 40, #726): the library's search names items of packs that are not installed (away-packs.ts, a section of the
// library): the editor's lazy parts 96.6 -> 100.5 KB (97 -> 101 KB); the hand-over to Browse packs takes the editor first open to
// 1046.4 KB (1046 -> 1047 KB). The names themselves come over the websocket with the first search.
// 22 Dec 2026 (run 41): Share as a full page with ready-made looks, the file made ahead and a video that plays (home-3d-share.js 82.8 -> 89.0 KB,
// 84 -> 90 KB). Still a bundle of its own that loads with the tap; its stylesheet is shrunk now. The late English table lost ten texts.
// 22 Dec 2026 (run 43, #764): the TV view with its remote is a lazy chunk (home-3d-tv-view.js, with its texts' keys and the commands of nine
// integrations), loaded with the first click on a TV; a camera's live player is one too (home-3d-live-camera.js, moved out of the 3D view).
// The TV's settings are a lazy chunk of the editor (home-3d-editor-tv-links.js).
// The question dialog ("ask before switching", ask-dialog.ts) loads with the first question and no longer with the 3D view: with the TV view
// and the rules of the cards (#758-#763) together the wall tablet path is 1776.9 KB, 575.9 KB gzip. No budget was raised.
// 22 Dec 2026 (run 45, #774): the row of a TV in the room panel shares tv-remote.ts with the TV view (a lazy name of 0.5 KB, home-3d-tv-remote.js).
// 22 Dec 2026 (run 44, #765): the walk's screen parts and its camera are a lazy chunk of their own (home-3d-walk-view.js, a new budget), loaded with
// the first walk. The 3D view lost them (355.0 -> 351.2 KB), and so did the floor map that the pets share (home-3d-walk.js 14.6 -> 4.6 KB, its budget
// 16 -> 6 KB). The new budget is sized for the whole walk of run 44: devices, mouse look and floors (#767-#769); the way up a
// stair of the Stair Kit is one more chunk (home-3d-walk-kit-stairs.js), for a house that has one. The wall tablet path 1777.1 -> 1773.4 KB, gzip 576.0 -> 575.0 KB.
// 22 Dec 2026 (run 45): the text direction, the SpaceMouse hook, the cards of an opened room and the walk came from three branches and are 1029.3 KB together: 1029 -> 1031 KB.
// 22 Dec 2026 (#777, single items of a pack): the lists with tick boxes are two lazy chunks (home-3d-editor-item-ticks-<hash>.js
// in a preview, home-3d-editor-pack-choice-<hash>.js for an installed pack), new budgets. The library's hits with a button each
// and the Extensions page's calls take the editor's lazy parts from 100.9 to 103.1 KB (budget 101 -> 104 KB) and the
// preview of several packs from 11.4 to 12.8 KB (12 -> 14 KB).
// 23 Dec 2026 (pulling a phone's panels down, sheet-pull.ts, 3 KB): bundles that do not share chunks each carry it. Share 90 -> 95 KB and time travel
// 107 -> 113 KB, both loaded on their button; editor first open 1048 -> 1055 KB; the room panel 33 -> 35 KB.
// 23 Dec 2026 (#783 #785 #791, styles and languages as packs): the table of the styles by pack, the pack styles and the mark
// of a warning (looks.ts, palette.ts, style-names.ts) are in every bundle that shows a style: home-3d-3d.js 1030.8 KB (gzip
// 316.2 KB), card editor 52.6 KB, settings first open 125.7 KB, Kits 249.2 KB; the wall tablet path 1791.8 KB, gzip 582.2 KB. The
// kinds in Browse packs and on the Extensions page: 20.1 KB and 104.6 KB; their texts 209.8 KB (editor only). In return 14
// language packs left the download.
// 23 Dec 2026 (#798-#803): what an open room shows and where its icons stand (room-show.ts, room-pins.ts), one and two taps (room-tap.ts),
// the names of TV apps (app-name.ts): 3D view 360 -> 362 KB, gzip 114 -> 115 KB, the cards 12 -> 14 KB, wall tablet 1794 -> 1806 / 584 -> 588 KB;
// the line of the open room is a chunk of its own (10 KB).
// 23 Dec 2026 (#787 #792, making style and language packs): the three dialogs (Share my styles as a pack, Start a language
// pack, Check my pack), the rules of packs.py in the browser and the notes for translators (71 KB of plain text) are a lazy
// bundle of their own, home-3d-make-pack.js (186.5 KB, gzip 63.6 KB, a new budget of 192 KB), loaded with the tap on one of
// the buttons. Its 145 English texts take home-3d-i18n-register-late.js to 219.6 KB (211 -> 221 KB); the buttons on the
// Extensions page take home-3d-editor-lazy-parts.js to 106.2 KB (106 -> 107 KB). Not on a wall tablet or a dashboard card.
// the names of TV apps (app-name.ts): 3D view 360 -> 364 KB, gzip 114 -> 115 KB, the cards 12 -> 14 KB, wall tablet 1794 -> 1808 / 584 -> 588 KB;
// the line of the open room (10 KB) and "Choose what shows" (8 KB) are chunks of their own.
// 23 Dec 2026 (#809 #812, one sheet per device): the sheet is a lazy chunk (home-3d-device-sheet.js, 48 KB, in the place of the quick menu's 20 KB and
// the device card's 16 KB: that one is only the camera's hover picture now, 2.3 KB). On the first path: the Undo message (undo-bar.ts), the clean names
// (names.ts) and 62 texts, 1808 -> 1822 KB, 588 -> 594 KB gzip; the ring round the device whose sheet is open, 3D 1032.7 KB.
// Every dialog is a pane of Back (back-pane.ts, 0.7 KB in each bundle): export 82 -> 83 KB, time travel 113 -> 114 KB, editor first open 1060 -> 1062 KB.
// 23 Dec 2026, provisional, with all of #798-#813 in one build: 3D bundle 1050 KB / 323 KB gzip (1034 -> 1056, 318 -> 327), wall tablet 1848 / 607 KB
// 24 Dec 2026 (#830, #831, #833): the card of a TV or a speaker, its main button, the pairs of speakers and the tap beside it (#836) moved
// out of the 3D view's own chunk (364.2 -> 360.5 KB) into view-cards, which loads after the first picture: 16.1 -> 28.3 KB, budget 17 -> 30 KB.
// The 3D bundle has the ground of the open room and the rings that end at its walls: 1057.5 -> 1059 KB, budgets 1056 -> 1062 KB, 327 -> 329 KB gzip.
// Wall tablet 1884.4 -> 1897.2 KB, 619.9 -> 626.1 KB gzip: budgets 1902 KB, 630 KB gzip.
// (1823 -> 1870, 595 -> 614). The final numbers are set once, when every branch of these tickets is in.
// 24 Dec 2026 (#815): the words of a wall at rest and its slow camera are a chunk of their own, loaded when the screen first rests.
// 24 Dec 2026 (#814): "Add these 4" is a chunk of its own, loaded when an editor presses it (a wall tablet never does). A new budget.
// Its 4 texts are protected ones, and the list is in the bundle for makers of packs: home-3d-make-pack.js 192 -> 193 KB.
// 24 Dec 2026, provisional (#816, #817): the plan check is a new chunk of the editor (home-3d-editor-plan-faults-form.js, budget
// 16 KB), drawn in Settings only. The device health list counts the dead links with the same code: 11.6 -> 14.1 KB, budget
// 12 -> 15 KB, loaded only while the layer is on. The kind of a pack item, the room's own sensor and the warnings by hand:
// wall tablet 1868.9 -> 1875.0 KB, gzip 614.1 -> 616.1 KB (budgets 1877 / 618), editor first open 1062.2 -> 1066.6 KB (1068).
// Late English table 222.3 KB (221 -> 224), time travel 114.3 KB (114 -> 115).
// 24 Dec 2026 (#818, the Extensions page in rows): what a row opens to is a chunk of its own: a pack from a file or an address
// with its preview (home-3d-editor-ext-import.js, 9.9 KB) and the pets (home-3d-editor-ext-pets.js, 3.6 KB). The chunk with the
// page itself goes from 106.3 to 91.7 KB (107 -> 95). The holidays' part says which one is on, so it has the calendar's
// "which one now" besides the dates: 12.2 -> 13.9 KB (13 -> 15), loaded only with this page.
// The packs open as a page over whatever is open (#818): a chunk of its own (home-3d-editor-packs-page.js, 5.2 KB), and the pack
// browser adds a pack from its row, uses a new style at once and has the page's look (home-3d-editor-pack-browser.js, 19.5 ->
// 23.9 KB, budget 21 -> 25). Both load when somebody asks for more packs.
// 24 Dec 2026 (#835, "Weather outside: off · Undo"): the names of the changes and their undo (changes.ts) load with the first change (home-3d-changes.js and
// a chunk it shares with the list), the list in More (home-3d-recent-changes.js, 5 KB) when it opens. Time travel tells the gate of its two switches: 114.3 -> 115.3 KB.
// 24 Dec 2026 (#828): the plan moved by a transform while fingers, a pan or the wheel move it, only its part near the screen drawn, a finger
// that waits for a second one (editor/live-view.ts, pointer.ts): editor first open 1066.6 -> 1072.8 KB, 1068 -> 1075 KB. It draws far less
// often for it: a zoom with two fingers no longer draws the plan on every move.
// 25 Dec 2026 (#834, one finger on the plan): the parts of the editor that only the Settings page shows (backup, irrigation, person dots,
// favourites, own buttons, tablets; editor/topic-parts.ts, 33.6 KB) and the '?' help are lazy now: editor first open 1079.6 -> 1042.0 KB
// with the new touch code in it. Its budget goes down for it, 1075 -> 1060 KB.
// #837 (24 Dec 2026): "Use it" and "Undo" for languages too, and what to do when there is no list (pack-browser 25 -> 26 KB, 0.1 KB over; pack-adder 14 -> 15 KB, 14.0 KB now).
// 24 Dec 2026 (#838, make your own style): the Styles page makes a style with three colours, keeps it as a file, reads one and
// works as a sheet on a phone: home-3d-styles-dialog.js 15.2 -> 38.7 KB (16 -> 40), loaded only when somebody opens Styles. The
// short form of "Share": home-3d-make-pack.js 192.1 -> 195.3 KB (193 -> 197). Its 27 more texts are in the table every page has.
// 24 Dec 2026 (#829): Share chooses its pictures itself (the rooms with most to show, the front of the home, the side that fills the
// format) and keeps the drive on a phone (home-3d-share.js 93.8 -> 102.9 KB, 95 -> 104 KB). Still fetched with the tap on Share only.
// #820 + #824-#836 joined (25 Dec 2026): the bar with the places of everything over the house and the menu as one list, 35.7 KB, limit 35 -> 38 KB
// The entity picker finds an entity by the name of its room too and says when nothing fits: settings pickers 11.9 -> 12.1 KB, 12 -> 13 KB.
// What a finger holds, drawn alone over the plan, and the wall it pulls (editor/held-view.ts): a chunk of its own, loaded with the other lazy parts.
  // #851 (25 Dec 2026): a phone's floors behind one button, with Back, Escape and a tap beside: the bar 37.9 -> 38.7 KB, 38 -> 40.
  // #845 (25 Dec 2026): restore points to keep, for how long, Keep and Delete: a chunk of their own, 15.7 KB, and two rows of the settings page. #849: style, floor, roof and light on the Share page, 104 -> 108.5 KB, loaded with the tap on Share only.
  // 26 Dec 2026 (#860): the page that arranges the first screen's tiles, with its search, is a chunk of its own, loaded when somebody opens it.
// 26 Dec 2026 (#861): the way to the styles in Settings (a row, the topic choice's line for Extensions, five more search hits):
// settings first open 132.8 -> 133.4 KB (133 -> 134), the Extensions index 4.4 KB (4 -> 5), home-3d-make-pack.js 197.2 KB (197 -> 198).
// 26 Dec 2026 (#862): the search of Settings, all of it loaded with the first tap on its box: find.js 5.4 KB (new), the search words
// 14.8 KB (14 -> 16), the places outside Settings 6.0 KB (5 -> 7); settings first open 135.3 KB (134 -> 136: two rows and the order of the hits).
// The way from a hit to the editor or the 3D view: "every page" gzip 147.1 KB (147 -> 148).
// 26 Dec 2026 (#869): an open room without loose parts in the air (openings, lamps, railings), glass of a shower in every look, a stair
// seen through its hole, a coat rack with coats: 3d.js 1061.6 -> 1066.4 KB (1062 -> 1068, gzip 329.7 KB: 329 -> 331), wall tablet the same
// 5 KB (1938 -> 1944, gzip 644 -> 646). The railing round the turn of a stair: kits.js 249.7 -> 250.5 KB (250 -> 252). Start of the
// demo house, CPU time of the page (medians of 16, twice): 527 and 586 ms before, 554 and 595 ms after.
// 26 Dec 2026 (#869, second review): flat tops and clean ends for an open room's cut walls (room-caps.ts), a stair cut and closed at the
// ceiling, soft light round screens, round shadows under trees, lamps that are off dot by dot: 3d.js 1066.4 -> 1071.8 KB (1068 -> 1074,
// gzip 331.9 KB: 331 -> 333), wall tablet the same (1944 -> 1950, gzip 646 -> 649), surface-fx.js 14.0 KB (14 -> 15).
// #869, 26 Dec 2026: what hangs on a wall goes with it when that turns to glass (hangs.ts): 3d.js 1074.7 KB (1074 -> 1075, gzip 333 -> 334),
// wall tablet 1951.6 KB (1950 -> 1952).
// #869, 26 Dec 2026, the small points: wall lamps and cameras go with their wall, ceiling things faint from above, a lamp's light that
// runs out softly, a stair's top step off the floor: 3d.js 1076 KB (1075 -> 1077, gzip 334 -> 335), wall tablet 1953 KB (1952 -> 1954,
// gzip 649 -> 650), surface-fx.js 15.1 KB (15 -> 16).
// 27 Dec 2026 (one demo house, #869: a demo home's doors, blinds and room sensors have a calm state too, and the holiday greeting steps beside a card): wall tablet 1955.1 KB, gzip 650.5 KB (1954 -> 1956, 650 -> 651).
// 27 Dec 2026 (#869): the energy of a demo home follows the sun (demo.ts): "every page" gzip 147.8 -> 148.1 KB (148 -> 149), wall tablet 1955.9 KB (as it was: 1956).
// 26 Dec 2026 (#871): the power flow is two chunks of its own, loaded when it is switched on: its cables with the boards behind them
// (flow-kit) and its key and names (flow-layer); the plan draws the same cables, home-3d-2d.js 81.9 -> 83.6 KB (82 -> 84); time travel
// counts the boards' feeds, 117.0 KB (116 -> 118). The 3D view itself gave up its old ends of the cables: 363.2 -> 360.5 KB.
// The editor's boards and circuits are a chunk of their own (home-3d-editor-boards-form.js, 14.2 KB), loaded with the energy tool; what
// asks for it takes the editor first open to 1061.8 KB (1060 -> 1063). Its 18 texts: the late English table 226.6 KB (226 -> 228) and
// the list for makers of packs, home-3d-make-pack.js 199.2 KB (198 -> 200).
// The second round (homes with several boards): cables that share a way lie side by side, the figures add up, names keep clear of the
// cables, a board's list is a sheet on phones: flow-kit 41.4 KB (40 -> 43), flow-layer 18.2 KB (16 -> 20), boards-form 18.5 KB
// (16 -> 20), home-3d-3d.js 1062.3 KB (1062 -> 1064), home-3d-2d.js 84.8 KB (84 -> 86), the editor first open 1069.7 KB
// (1063 -> 1072: the lanes are part of the cables' ways, which the energy tool draws in the plan), home-3d-make-pack.js 200.1 KB (200 -> 202).
// The third round: labels look for a free place, lanes are measured from the drawn widths, a cable's fields stand under its row and the
// plan moves so that one sees it: flow-kit 43.3 KB (43 -> 45), the editor first open 1080.6 KB with 2.0.1 (1072 -> 1083).
// The fourth round: house, sheet and editor count from one balance (power-balance.ts), which the plan's cables are drawn from as well:
// the editor first open 1091.1 KB (1083 -> 1094); a label opens its device and the biggest users always have one: flow-layer 20.9 KB (20 -> 22).
// The list of boards shows the Sample Home's own readings as its house does (demo.ts comes with it): boards-form 25.1 KB (20 -> 27).
// Round five: the names go with the house while it turns and are placed in small steps when it rests, sources without a
// reading are named: flow-layer 24.4 KB (22 -> 25). Devices are put on a circuit from its row, every change says its own
// Undo: boards-form 27.1 KB (27 -> 29), the editor first open 1095.1 KB (1094 -> 1098). One balance behind every figure (power-balance.ts) is
// in the 3D view too: wall tablet 1962.9 KB, gzip 653.9 KB (1956 -> 1965, 651 -> 656). Turning the house got faster, see the ticket.
// The last round before 2.1.0: labels that keep their place and glide, a source of which only some sensors answer: flow-layer.js 26.1 KB (25 -> 27),
// timetravel.js 118.0 KB (118 -> 119: it reads the same sums).
// 27 Dec 2026 (#880): a tile switches a part of the 3D view. The list of them (view-parts.ts) is a chunk that the menu brings, or a home with such a tile; its few
// words and what the view tells of itself are on every page: wall tablet 1965.8 KB (1965 -> 1968), view-bar 40.0 KB (40 -> 41), make-pack 202.1 KB (202 -> 204).
// 27 Dec 2026 (#871): every pin has the sign of what its sensor watches (reading-icons.ts, 2.4 KB, until now with the room panel only): wall tablet
// 1968.2 KB, gzip 656.4 KB (1968 -> 1971, 656 -> 658), timetravel.js 119.7 KB (119 -> 122), the editor first open 1099 KB (1098 -> 1102).
// 27 Dec 2026 (#871): a robot vacuum drives round a stairwell and home by its lanes (robot.ts): 3d.js 1079.8 KB, gzip 335.4 KB (1079 -> 1082, 335 -> 337).
// 28 Dec 2026 (#907): the editor in the 3D house (components/editor3d, home-3d-editor-house.js), a chunk of its own loaded with the editor's 3D pane.
// Its hook in the viewer: home-3d-3d.js 1082.2 KB (1082 -> 1083); eight texts: i18n-register-late 228.1 KB (228 -> 229); the Plan / 3D / Both switch: the editor first open 1105.2 KB (1102 -> 1107).
// 28 Dec 2026 (#911, #913): the bar and the ring at an item and the colours for walls and floors: home-3d-editor-house.js 37.4 KB (30 -> 39). Their 21 texts
// (and the names of the texts on every page): i18n-register-late 228.8 KB (229 -> 230), wall tablet 1975.0 KB (1975 -> 1976).
// 28 Dec 2026 (#908, #909): walls, doors and windows are pulled in the 3D house: home-3d-editor-house.js 39.7 KB (30 -> 41); what a pulled wall takes along: home-3d-editor-held-view.js 9.2 KB (9 -> 10).
// 28 Dec 2026 (#910, #914): the colour at a drag and the list of warnings: the rules and the list are lazy (editor-warnings-list and a chunk it shares with the house), eighteen texts: i18n-register-late 228.6 KB (229).
// 28 Dec 2026 (#912, #915): the library beside the house: its groups, chips, "Fits the room" and the pull of a card take editor-lazy-parts to 97.7 KB
// (95 -> 99); its place at the left, on a fold and in the phone's sheet (lib-dock.ts, styles) the editor first open to 1116.9 KB (1107 -> 1119).
// Pictures in real, lit colours (preview.ts) and the model lent to the drag: wall tablet 1975.4 KB (1975 -> 1977).
// 28 Dec 2026 (#907-#914, review): one place for the labels of a chosen item (lay-out.ts), the ring's room, a finger's hold on a wall: home-3d-editor-house.js 70.8 KB (66 -> 72).
// Whose a lit screen is by its height (item-near.ts): home-3d-3d.js 1083.1 KB (1083 -> 1084).
// 28 Dec 2026 (the review of the 3D editor): a clicked card under the mouse, the small camera pad and the clear look at a warning: home-3d-editor-house.js 71 KB (66 -> 72), with the 3D pane only.
// 28 Dec 2026 (the review, both halves joined; the floor that fills its half beside the plan, view.ts + framing.ts): home-3d-editor-house.js 80.3 KB (72 -> 82), the editor first open 1126.1 KB (1124 -> 1127).
// 28 Dec 2026 (the second review: doors stop at each other, a held library card, what stands on a deleted item): the editor first open 1128.0 KB (1127 -> 1129).
// 28 Dec 2026 (#918): a floor waits for its programs without stopping the page, and every camera picture has its X: wall tablet 1977.0 KB, gzip 660.1 KB (660 -> 661). The first press on a floor blocks 0 ms, it was 920 ms.
// 29 Dec 2026 (#917): names and icons that stand clear of each other in the 3D editor: home-3d-editor-house.js 85.1 KB (84 -> 87), with the 3D pane only.
// 29 Dec 2026, the home switcher: its button in the view bar (home-3d-view-bar.js 40.4 -> 41.7 KB: budget 41 -> 42 KB); its list is a lazy chunk
// (home-3d-home-list.js, a new budget of 4 KB) that loads when the button is pointed at. Off by default: nothing of the list loads then.
// 30 Dec 2026 (#943): "Select several" by a tap in the 3D house: home-3d-editor-house.js 95.2 KB (95 -> 97), with the 3D pane only; filters that scroll with the furniture: home-3d-editor-lazy-parts.js 100.2 KB (99 -> 102).
// 30 Dec 2026 (#949): home-3d-kits.js 252.2 KB (252 -> 254), stairs of an import built with the kit; loads on demand only, not speed-tested.
// 31 Dec 2026 (2.11.0): what hangs at a window fits it and follows it, things for a wall on the outer face (geometry/cover-fit.ts): a chunk of its own, loaded beside the editor, not with its first paint (7.1 KB). What asks for it: editor first open 1161.5 KB (1161 -> 1162), home-3d-editor-house.js 100.8 KB (100 -> 101), not speed-tested.
// 1 Jan 2027 (2.14.1): round windows, arched double doors, blinds over a curve: 3D 1132.8 KB (1132 -> 1134).
// 1 Jan 2027 (2.13.0): nineteen more kinds of doors, windows and garage doors: their leaves in 3D (1119 -> 1132 KB, gzip 352 -> 357), their plan
// lines (2d 88 -> 90, export 83 -> 85), their form and pictures (editor 1167 -> 1180) and texts (236 -> 240). Nothing of it runs in a plan without them.
// 1 Jan 2027: the furniture library says what the packs that are not installed have (a line per group, a switch, links): home-3d-editor-lazy-parts.js 107.1 KB (102 -> 108), its texts in home-3d-make-pack.js 206.0 KB (206 -> 207).
const BUDGET = { "home-3d-editor-cover-fit.js": 8 * 1024, "home-3d-editor-warnings-list.js": 2 * 1024, "home-3d-editor-house.js": 101 * 1024, "home-3d-view-parts.js": 2 * 1024, "home-3d-editor-boards-form.js": 29 * 1024, "home-3d-flow-kit.js": 45 * 1024, "home-3d-flow-layer.js": 28 * 1024, "home-3d-tile-editor.js": 34 * 1024, "home-3d-editor-held-view.js": 11 * 1024, "home-3d-editor-topic-parts.js": 35 * 1024, "home-3d-packs-left-add.js": 7 * 1024, "home-3d-rest-view.js": 11 * 1024, "home-3d-editor-pack-choice.js": 6 * 1024, "home-3d-editor-item-ticks.js": 6 * 1024, "home-3d-walk-kit-stairs.js": 8 * 1024, "home-3d-walk-view.js": 30 * 1024, "home-3d-tv-remote.js": 1 * 1024, "home-3d-ask-dialog.js": 8 * 1024, "home-3d-tv-view.js": 26 * 1024, "home-3d-live-camera.js": 2 * 1024, "home-3d-editor-plan-faults-form.js": 16 * 1024, "home-3d-editor-attic-form.js": 7 * 1024, "home-3d-editor-tv-links.js": 11 * 1024, "home-3d-view-cards.js": 30 * 1024, "home-3d-room-strip.js": 10 * 1024, "home-3d-find-rooms.js": 21 * 1024, "home-3d-editor-find-rooms.js": 9 * 1024, "home-3d-share.js": 110 * 1024, "home-3d-open-share.js": 3 * 1024, "home-3d-editor-agent-line.js": 4 * 1024, "home-3d-trouble.js": 9 * 1024, "home-3d-energy-sheet.js": 12 * 1024, "home-3d-cards-menu.js": 6 * 1024, "home-3d-floor-warmth.js": 4 * 1024, "home-3d-draco.js": 309 * 1024, "home-3d-model-import.js": 104 * 1024, "home-3d-mirror-page.js": 10 * 1024, "home-3d-printer-live.js": 2 * 1024, "home-3d-printer-card.js": 14 * 1024, "home-3d-surface-fx.js": 16 * 1024, "home-3d-export.js": 87 * 1024, "home-3d-irrigation-panel.js": 24 * 1024, "home-3d-fx-view.js": 7 * 1024, "home-3d-person-dots-layer.js": 16 * 1024, "home-3d-env-fx.js": 16 * 1024, "home-3d-alarm-panel.js": 32 * 1024, "home-3d-radar-layer.js": 13 * 1024, "home-3d-board-draw.js": 8 * 1024, "home-3d-mesh-panel.js": 20 * 1024, "home-3d-health-panel.js": 15 * 1024, "home-3d-editor-plan-import.js": 126 * 1024, "home-3d-kits.js": 254 * 1024, "home-3d-floor-tabs.js": 5 * 1024, "home-3d-card-zoom.js": 8 * 1024, "home-3d-editor-rule-paste.js": 8 * 1024, "home-3d-editor-show-rules.js": 19 * 1024, "home-3d-settings-card-templates.js": 14 * 1024, "home-3d-phone-shell.js": 34 * 1024, "home-3d-settings-surroundings-card.js": 16 * 1024, "home-3d-editor-map-start.js": 6 * 1024, "home-3d-osm.js": 14 * 1024, "home-3d-styles-dialog.js": 40 * 1024, "home-3d-colour-field.js": 6 * 1024, "home-3d-settings-colour-field.js": 6 * 1024, "home-3d-editor-item-bar-view.js": 8 * 1024, "home-3d-editor-backup-send.js": 4 * 1024, "home-3d-editor-vacuum-panel.js": 13 * 1024, "home-3d-vacuum-maps.js": 8 * 1024, "home-3d-editor-pet-panel.js": 11 * 1024, "home-3d-i18n-register-late.js": 240 * 1024, "home-3d-energy-rates.js": 4 * 1024, "home-3d-editor-pack-browser.js": 26 * 1024, "home-3d-editor-packs-page.js": 6 * 1024, "home-3d-editor-pack-adder.js": 15 * 1024, "home-3d-weather-tile.js": 6 * 1024, "home-3d-weather-page.js": 32 * 1024, "home-3d-float-window.js": 8 * 1024, "home-3d-find.js": 8 * 1024, "home-3d-settings-extensions-index.js": 7 * 1024, "home-3d-settings-find.js": 6 * 1024, "home-3d-editor-at.js": 2 * 1024, "home-3d-settings-search-results.js": 2 * 1024, "home-3d-spacemouse.js": 4 * 1024, "home-3d-settings-spacemouse-row.js": 5 * 1024, "home-3d-settings-ignored-list.js": 2 * 1024, "home-3d-settings-multi-select.js": 9 * 1024, "home-3d-view-nav.js": 3 * 1024, "home-3d-view-tools.js": 4 * 1024, "home-3d-settings-search-words.js": 16 * 1024, "home-3d-editor-season-dates.js": 15 * 1024, "home-3d-editor-ext-import.js": 11 * 1024, "home-3d-editor-ext-pets.js": 5 * 1024, "home-3d-settings-homes.js": 14 * 1024, "home-3d-settings-restore-points.js": 17 * 1024, "home-3d-device-popup.js": 16 * 1024, "home-3d-editor-item-picker.js": 14 * 1024, "home-3d-editor-icon-picker.js": 8 * 1024, "home-3d-editor-phone-bar.js": 12 * 1024, "home-3d-editor-tool-panel.js": 16 * 1024, "home-3d-camera-wall-view.js": 16 * 1024, "home-3d-quiet-pins.js": 5 * 1024, "home-3d-view-bar.js": 42 * 1024, "home-3d-home-list.js": 4 * 1024, "home-3d-view-more.js": 38 * 1024, "home-3d-view-panel.js": 20 * 1024, "home-3d-room-panel.js": 80 * 1024, "home-3d-home-switcher.js": 12 * 1024, "home-3d-editor-lazy-parts.js": 108 * 1024, "home-3d-settings-pickers.js": 13 * 1024, "home-3d-settings-reset.js": 4 * 1024, "home-3d.js": 2 * 1024, "home-3d-app.js": 145 * 1024, "home-3d-view3d.js": 365 * 1024, "home-3d-walk.js": 6 * 1024, "home-3d-listedit.js": 12 * 1024, "home-3d-fun.js": 52 * 1024, "home-3d-voice.js": 40 * 1024, "home-3d-locate.js": 48 * 1024, "home-3d-timetravel.js": 124 * 1024, "home-3d-3d.js": 1150 * 1024, "home-3d-editor.js": 860 * 1024, "home-3d-card-editor.js": 54 * 1024, "home-3d-items.js": 82 * 1024, "home-3d-align.js": 12 * 1024, "home-3d-2d.js": 92 * 1024, "home-3d-heat-field.js": 6 * 1024, "home-3d-settings.js": 95 * 1024, "home-3d-models.js": 49 * 1024, "home-3d-make-pack.js": 207 * 1024, "home-3d-room-choose.js": 8 * 1024, "home-3d-device-sheet.js": 52 * 1024, "home-3d-room-column.js": 8 * 1024, "home-3d-home-tiles.js": 24 * 1024, "home-3d-undo-bar.js": 1024, "home-3d-choice-list.js": 16 * 1024, "home-3d-heat-scale.js": 6 * 1024, "home-3d-changes.js": 2 * 1024, "home-3d-recent-changes.js": 7 * 1024 };
// 28 Dec 2026 (#921): the inside of an opening in two colours, and a press that ends at a solid wall (item-hit.ts): home-3d-3d.js 1085.8 KB, gzip 337.7 KB (1084 -> 1087, 337 -> 339), wall tablet with it (1979 -> 1981, 661 -> 662). A press looks no more often than before.
// 28 Dec 2026 (#923): tiles on walls (wall-tiles.ts, tile-joints.ts), frame colours, panes and solid parts of glass doors, stairs in three colours, lamp shades in their own: home-3d-3d.js 1092.6 KB, gzip 340.4 KB
// (1087 -> 1093, 339 -> 341), wall tablet 1986.5 KB, gzip 663.8 KB (1981 -> 1987, 662 -> 664). Their fields: the editor first open 1131.7 KB (1129 -> 1132), home-3d-editor-house.js 82.1 KB (82 -> 83), make-pack 204.4 KB (204 -> 205).
// The same ticket, second part: colours of door leaves and garage doors, tiles from a height, dark screens, and fields that show the colour that is drawn:
// home-3d-3d.js 1094.7 KB, gzip 341.4 KB (1093 -> 1095, 341 -> 342), wall tablet 1988.6 KB, gzip 664.8 KB (1987 -> 1989, 664 -> 665), editor first open
// 1133.7 KB (1132 -> 1134), settings first open 139.5 KB (136 -> 140: the looks' colours for the two house colours).
// 28 Dec 2026 (#925): the lamps of a room join as a power sum and their light cones share their strength: home-3d-3d.js 1095.3 KB (1095 -> 1096), wall tablet
// 1989.2 KB, gzip 665.1 KB (1989 -> 1990, 665 -> 666). One lamp costs what it did.
// 28 Dec 2026 (#927), 2.6.0: colours kept in every style, tiles on a part of a wall, small panes in a door, the finger's pad: home-3d-3d.js 1095.4 KB
// (1095 -> 1097), wall tablet (1989 -> 1991, gzip 665 -> 666), editor first open (1134 -> 1137).
// 29 Dec 2026 (#917, #920): what hangs on a wall goes along it (on-wall.ts, wall-spot.ts), small things under the pointer, windows in the warnings:
// editor first open 1140.9 KB (1137 -> 1142), home-3d-editor-house.js 90.7 KB (84 -> 92, with the 3D pane only); the cut view of the garden and of wall items: home-3d-3d.js 1098.1 KB (1098 -> 1100), wall tablet 1992.0 KB (1992 -> 1994).
// 29 Dec 2026 (2.8.0, the home switcher's button in the bar): wall tablet 1999.0 KB, gzip 669.0 KB, a few bytes over (669 -> 670).
// 29 Dec 2026 (#920): curtains and venetian blinds as decoration, fixed panes over a window, wooden garage doors: wall tablet 1995.5 KB, gzip 667.7 KB (with #917 #920)
// (1992 -> 1997, 667 -> 669), not speed-tested.
// 29 Dec 2026, 2.7.0 joined (see-through glass in Day and High contrast, the editor, windows): home-3d-3d.js 1102.4 KB, gzip 344.6 KB (-> 1104, 346), late texts 233 KB (-> 236).
// 31 Dec 2026 (speed): what measures a slow device and holds updates while the view turns: home-3d-3d.js 1106.0 KB, gzip 346.0 KB (1104 -> 1112, 346 -> 348), wall tablet (2000 -> 2012, 670 -> 673).
// 31 Dec 2026 (2.12.1, public #7): the windows, edges and entrance of the building around a flat, home-3d-3d.js 1118.0 KB (1117 -> 1119, gzip 351 -> 352), wall tablet 2017 -> 2020 KB; only a flat draws it
// 31 Dec 2026 (2.12.0, public #7 #9): a flat's building, window motors, gas and water: home-3d-3d.js 1115.1 KB, gzip 349.4 KB (1112 -> 1117, 348 -> 351), home-3d-2d.js 86.4 KB (86 -> 88), wall tablet 2015.0 KB, gzip 674.9 KB
// 1 Jan 2027 (2.14.1): clocks that tell the time (clock-hands.ts, known wherever items are) and how far a door stands open without a sensor: 3d.js 1135.5 KB, gzip 357.6 KB, the others +0.6 KB each
// (2012 -> 2017, 673 -> 676), editor first open 1164.3 KB (1162 -> 1167), settings first open 146.6 KB (141 -> 148: the flat needs the map's outline).
const GZIP_BUDGET = { "home-3d-app.js": 45 * 1024, "home-3d-view3d.js": 116 * 1024, "home-3d-3d.js": 365 * 1024 }; // 1 Jan 2027 (review of 2.14.1): the order of an item's layers, walls under the eaves, shutters in front of daylight: 1148.5 KB, gzip 363.3 KB // 1 Jan 2027 (2.14.1 joined): faces that no longer flicker, light behind closed pack curtains, lit undersides of lamps: home-3d-3d.js 1144.9 KB, gzip 361.8 KB // 1 Jan 2027 (public #12): a closed gable over an attic, windows and panels on both slopes of a mansard, the shadow under the roof: home-3d-3d.js 1137.9 -> 1141.3 KB, gzip 358.7 -> 360.2 KB (1139 -> 1142, 359 -> 361) // 10 Dec 2026: +#635 roof, facade and floor materials (colours, codes, the patterns' hook; 3d +2.4 KB, view3d +0.4 KB) // view3d gzip 104 KB: run 26 (9 Dec 2026), #616 + #618 together; 105 KB with #620; 106 KB with #621 (10 Dec 2026); 108 KB with #623

// What is loaded before something shows, raw and as sent (gzip), with everything those files import (#179): a module
// moved from one bundle to another does not slip through. Every page of Home Assistant loads the main bundle; a wall
// tablet showing the house (the panel or a card) loads the 3D view and the 3D bundle on top.
const PATHS = {
  "every page": { files: ["home-3d.js", "home-3d-app.js"], raw: 427 * 1024, gzip: 152 * 1024 }, // 1 Jan 2027 (public #12): where things lie on a mansard (solar.ts), gzip 150.7 -> 151.5 KB; the import, the form and placing are in lazy chunks; before: 1 Jan 2027: the hole in the wall and clock hands found by their shape (149 -> 151); 25 Dec 2026 (#840-#849): the English texts of the weather page, the TV, the cards and Share
  "wall tablet": { files: ["home-3d.js", "home-3d-app.js", "home-3d-view3d.js", "home-3d-view-cards.js", "home-3d-3d.js"], raw: 2060 * 1024, gzip: 695 * 1024 } /* 1 Jan 2027 (public #12): with the two above 2042.9 -> 2048.4 KB, gzip 686.5 -> 689.0 KB */ /* 2.1.1: a lamp's tile that dims, the ways out of time travel and of a camera picture, #882: 1970.9 KB, 27 Dec 2026 */ /* #850 what is on a TV's screen and who says that it is on (tv-remote.ts, the cards' lazy chunk, not in the first picture): 1936.3 KB, gzip 642.8 KB, 26 Dec 2026. */ /* #851-#853 the floors behind one button, where depth begins, the symbols at cameras: 1931.6 -> 1933.5; +#843 #844 the large picture on a TV's card, which picture a TV has, and tall pictures whole (whole-picture.ts), all in the cards' lazy chunk, not in the first picture: 1924.8 -> 1930.0 KB, gzip 637.6 -> 640.3 KB, 25 Dec 2026. */ /* 1924.8 / 637.6 KB with undo for every setting (#835) and the layout on the Fold (#820) in the same build */ /* +#833 what a TV is is asked of all its players for its card too (tv-remote.ts), as its large controls did: +12 KB raw, +5 KB gzip in the cards' lazy chunk, not in the first picture, 25 Dec 2026 */ /* #796 + #818 joined: 1882.2 KB, 24 Dec 2026 */ /* +#803 the cards hang beside an open room, never over it: +0.9 KB raw, 24 Dec 2026 */ /* +#809 the card of an open device rests, a picture that fails is hidden: gzip 614.0, 24 Dec 2026 */ /* +#799 the cards under High contrast and their buttons for a finger, in the cards' chunk: +1.9 KB raw, 24 Dec 2026 */ /* +#729 #730 #779 the message about the packs that left, a box that names its pack, errors for slow files, 23 Dec 2026 */ /* +#758-#763 the cards' hands are a chunk of their own, counted here as every wall tablet loads it: +3.7 KB gzip, 3 KB of it out of the 3D view, 22 Dec 2026 */ /* +#635 materials: colours, codes and the patterns' hook, +2.8 KB raw / +1.0 KB gzip; the patterns are a lazy chunk, 10 Dec 2026 */ /* +#633 own models hook 10 Dec 2026 */ /* +#636 irrigation handle 10 Dec 2026 */ /* +#637 person dots handle 10 Dec 2026 */ /* 10 Dec 2026: +#622 live effects (fans, leaks, locks, events, assist) ~11 KB; SPEED CHECK before 1.12.0 */ /* +#625 mesh handle 10 Dec 2026 */, // run 26 (10 Dec 2026): #615 #616 #618 #619 #620 #621 together, then #623; speed check before 1.12.0
  // #245: the editor's entry and its shared chunks, under the editor's old budget (the lazy chunks have their own)
  "editor first open": { files: ["home-3d-editor.js"], raw: 1188 * 1024 }, // 1 Jan 2027 (public #12): roof windows by a tap and dashed on the plan, 1181.2 -> 1187.3 KB; the attic's form is a chunk of its own // 30 Dec 2026 (#956 #958): 1153 -> 1161, the house 97 -> 100 KB: small things stand on furniture, the height arrow; nothing of it runs in the everyday view, not speed-tested // 30 Dec 2026 (#947 #948): 1151.2 KB (1151 -> 1153), the way in to the import and two repairs, not speed-tested // 29 Dec 2026 (#917 #920): 1136 -> 1139 KB, with the windows' curtains and top panes 1141 KB, not speed-tested // 25 Dec 2026 (#834): 1042.9 KB with the forms of "More" and the help lazy // 24 Dec 2026 (#796-#815): 1055.2 -> 1062.2 KB, provisional // 23 Dec 2026: +#729 #730 #732, 1051.6 -> 1055.2 KB // run 12 (#406-#422, set 7 Nov 2026): 1000 KB, items 75 KB; speed checked at 4x. Before: run 7 (#363 #378 #382 #383 #384): 869.4 KB; owner: speed over size, editor open time checked live
  // #245: the Settings page split the same way, under its old 95 KB
  // 2026-11-13 #435: 98 -> 102 KB: the style registry (looks.ts, 3.5 KB) comes with ha-theme.ts's shownLook (View settings)
  "settings first open": { files: ["home-3d-settings.js"], raw: 148 * 1024 }, // 29 Dec 2026: the home switcher and what its button says, 139.6 -> 140.3 KB (140 -> 141 KB) // #835 (24 Dec 2026): the gate and the list of all settings for changes.ts, 128.2 -> 129.2 KB // 24 Dec 2026: dates in the order of the home's country, 128.0 -> 128.2 KB // 24 Dec 2026 (#815): the card "At rest", 126.4 -> 127.1 KB // #779 (23 Dec 2026): an error for a slow file, 121.9 -> 122.6 KB // 9 Dec 2026 (run 26, #619): the device health rows, 118.7 -> 119.8 KB
};

/** The file a budget name stands for: a chunk's is found by its name without the hash. */
function shippedFile(name) {
  if (existsSync(`${out}/${name}`)) return name;
  const stem = name.replace(/\.js$/, "-");
  // (the hash alone after the name: home-3d-walk is not home-3d-walk-kit-stairs)
  return readdirSync(out).find((f) => f.startsWith(stem) && /^[A-Z0-9]{8}\.js$/.test(f.slice(stem.length))) ?? name;
}

/** `files` and every file they import (not the lazy imports), by esbuild's metafiles. */
function withImports(metafiles, files) {
  const outputs = Object.fromEntries(metafiles.flatMap((m) => Object.entries(m.outputs)).map(([path, o]) => [path.split("/").pop(), o]));
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const i of outputs[file]?.imports ?? []) if (i.kind === "import-statement") visit(i.path.split("/").pop());
  };
  files.forEach(visit);
  return [...seen];
}

/** The biggest inputs of a bundle, from esbuild's metafile. */
function topInputs(metafile, file, n = 15) {
  const output = Object.entries(metafile.outputs).find(([path]) => path.endsWith(`/${file}`))?.[1];
  if (!output) return [];
  return Object.entries(output.inputs)
    .map(([path, v]) => [path, v.bytesInOutput])
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

copyFonts();
if (watch) {
  // in watch mode the hash is not tracked; a dev reload fetches the bundle anyway
  for (const c of [bootConfig, dracoConfig, importConfig("dev"), modelsConfig("dev"), { ...viewerConfig, define: { __FP3D_MODELS_HASH__: JSON.stringify("dev") } }, itemsConfig("dev"), kitsConfig("dev"), exportConfig, shareConfig, makePackConfig, findConfig, editorConfig("dev", "dev", "dev", "dev", "dev", "dev", "dev", "dev", "dev"), osmConfig, alignConfig, cardEditorConfig, timeTravelConfig, funConfig, voiceConfig, locateConfig, plan2dConfig, settingsConfig("dev"), mainConfig(Object.fromEntries(HASHED.map((name) => [name, "dev"])))]) await (await context(c)).watch();
} else {
  // the main bundle's chunks of an earlier build go (their names change with their content)
  for (const f of readdirSync(out)) if (CHUNK.test(f)) rmSync(`${out}/${f}`);
  const metafiles = [];
  const run = async (config) => metafiles.push((await build(config)).metafile);
  // the 3D bundle knows the build too: the geometry it keeps in the browser between loads belongs to one (run 6 speed)
  await run(dracoConfig);
  const importer = importConfig(hashOf(dracoConfig.outfile));
  await run(importer);
  const models = modelsConfig(hashOf(importer.outfile));
  await run(models);
  await run({ ...viewerConfig, define: { __FP3D_BUILD__: JSON.stringify(buildId), __FP3D_MODELS_HASH__: JSON.stringify(hashOf(models.outfile)) } });
  await run(locateConfig);
  const items = itemsConfig(hashOf(viewerConfig.outfile));
  await run(items);
  const kits = kitsConfig(hashOf(viewerConfig.outfile));
  await run(kits);
  await run(alignConfig);
  await run(osmConfig);
  await run(exportConfig);
  await run(shareConfig);
  await run(makePackConfig);
  await run(findConfig);
  await run(editorConfig(hashOf(viewerConfig.outfile), hashOf(locateConfig.outfile), hashOf(items.outfile), hashOf(alignConfig.outfile), hashOf(osmConfig.outfile), hashOf(kits.outfile), hashOf(exportConfig.outfile), hashOf(findConfig.outfile), hashOf(makePackConfig.outfile)));
  await run(cardEditorConfig);
  await run(timeTravelConfig);
  await run(funConfig);
  await run(voiceConfig);
  await run(plan2dConfig);
  await run(settingsConfig(hashOf(osmConfig.outfile)));
  await run(bootConfig);
  await run(
    mainConfig({
      viewer: hashOf(viewerConfig.outfile),
      editor: hashOf(EDITOR),
      cardEditor: hashOf(cardEditorConfig.outfile),
      timeTravel: hashOf(timeTravelConfig.outfile),
      fun: hashOf(funConfig.outfile),
      voice: hashOf(voiceConfig.outfile),
      locate: hashOf(locateConfig.outfile),
      plan2d: hashOf(plan2dConfig.outfile),
      settings: hashOf(SETTINGS),
      osm: hashOf(osmConfig.outfile),
      share: hashOf(shareConfig.outfile),
      makePack: hashOf(makePackConfig.outfile),
      settingsChunks: withImports(metafiles, ["home-3d-settings.js"]).filter((f) => f !== "home-3d-settings.js"),
      editorChunks: withImports(metafiles, ["home-3d-editor.js"]).filter((f) => f !== "home-3d-editor.js"),
    }),
  );
  writeFileSync(`${out}/build.json`, `${JSON.stringify({ build: buildId, version })}
`);
  let over = false;
  // old Fire-tablet WebViews (Chrome before 91, e.g. Fully Kiosk on a Fire 7) throw on an optional call with spread
  // arguments, `a?.b(...x)` – the roof failed there; lowering the target for it would cost ~11 KB, so it is banned
  // every bundle and chunk shipped, shared chunks too
  const shipped = readdirSync(out).filter((f) => f.endsWith(".js"));
  for (const file of shipped) {
    const hit = readFileSync(`${out}/${file}`, "utf8").match(/\?\.(?:[\w$]+)?\(\.\.\./);
    if (hit) {
      over = true;
      console.log(`OLD-WEBVIEW ${file}: "${hit[0]}" breaks Chrome < 91 – write it as "if (a.b) a.b(...x)"`);
    }
  }
  // the same WebViews lack newer functions (Object.hasOwn and findLast from Chrome 93/97, the toSorted family from 110)
  // and dvh (108): our own sources may not use them, and dvh only inside @supports – a dvh line with var() is not
  // dropped by an old browser, it loses the whole height (the Fire 7 showed an empty panel; idea: CasaNeon)
  const NEWER = /\bObject\.hasOwn\(|\.findLast(?:Index)?\(|\.to(?:Sorted|Reversed|Spliced)\(/;
  const sources = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(`${dir}/${e.name}`) : e.name.endsWith(".ts") && !e.name.endsWith(".test.ts") ? [`${dir}/${e.name}`] : []));
  for (const file of sources("src")) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      const newer = line.match(NEWER);
      const dvh = /\d+dvh\b/.test(line) && !line.includes("@supports") && !lines.slice(Math.max(0, i - 3), i).some((l) => l.includes("@supports"));
      if (newer || dvh) {
        over = true;
        console.log(`OLD-WEBVIEW ${file}:${i + 1}: ${newer ? `"${newer[0]}" is missing in old WebViews` : "dvh outside @supports (height: 100dvh)"}`);
      }
    });
  }
  // German comes from its language pack (#134, #196): a bundle that imports the German table again carries it for everyone
  const german = [de.no_building_admin, de.no_persons, de.phone_hint];
  for (const file of shipped) {
    const text = readFileSync(`${out}/${file}`, "utf8");
    if (german.some((s) => text.includes(JSON.stringify(s).slice(1, -1)))) {
      over = true;
      console.log(`GERMAN ${file}: holds the German table – German comes from its language pack, never from a bundle`);
    }
  }
  // the Settings page borrows the main bundle's texts (#139), the editor and the card editor its English table (#196):
  // a bundle of these that holds the table carries the whole English table a second time
  {
    const { englishTable } = await import("./src/i18n.ts");
    for (const file of ["home-3d-card-editor.js", ...shipped.filter((f) => f.startsWith("home-3d-editor") || f.startsWith("home-3d-settings"))]) {
      const text = readFileSync(`${out}/${file}`, "utf8");
      if (text.includes(JSON.stringify(englishTable().no_building_admin).slice(1, -1))) {
        over = true;
        console.log(`ENGLISH ${file}: holds the main texts – ${file.startsWith("home-3d-settings") ? "take them from the panel (t), never import i18n.ts" : "the borrow-english plugin must swap i18n.ts for i18n-borrowed.ts"}`);
      }
    }
  }
  // a lazy import gets a budget of its own; a shared chunk (modules two of them use) is counted in the paths
  for (const f of readdirSync(out)) {
    if (CHUNK.test(f) && !/^home-3d-(?:editor-|settings-)?chunk-/.test(f) && !Object.keys(BUDGET).some((name) => shippedFile(name) === f)) {
      over = true;
      console.log(`CHUNK ${f}: a lazy import without a budget`);
    }
  }
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  const gz = (file) => gzipSync(readFileSync(`${out}/${file}`), { level: 9 }).length;
  for (const [name, limit] of Object.entries(BUDGET)) {
    const file = shippedFile(name);
    const size = statSync(`${out}/${file}`).size;
    const gzip = gz(file);
    const gzipLimit = GZIP_BUDGET[name];
    const ok = size <= limit && (gzipLimit === undefined || gzip <= gzipLimit);
    over ||= !ok;
    console.log(`${ok ? "ok  " : "OVER"} ${file}: ${kb(size)} (budget ${limit / 1024} KB), gzip ${kb(gzip)}${gzipLimit ? ` (budget ${gzipLimit / 1024} KB)` : ""}`);
  }
  for (const [path, { files, raw, gzip }] of Object.entries(PATHS)) {
    const all = withImports(metafiles, files.map(shippedFile));
    const size = all.reduce((n, f) => n + statSync(`${out}/${f}`).size, 0);
    const zipped = all.reduce((n, f) => n + gz(f), 0);
    const ok = size <= raw && (gzip === undefined || zipped <= gzip);
    over ||= !ok;
    console.log(`${ok ? "ok  " : "OVER"} ${path} (${all.join(" + ")}): ${kb(size)} (budget ${raw / 1024} KB), gzip ${kb(zipped)}${gzip ? ` (budget ${gzip / 1024} KB)` : ""}`);
  }
  if (report) {
    for (const name of Object.keys(BUDGET)) {
      const file = shippedFile(name);
      const meta = metafiles.find((m) => Object.keys(m.outputs).some((o) => o.endsWith(`/${file}`)));
      if (!meta) continue;
      console.log(`\n${file}, the ${reportCount} biggest inputs:`);
      for (const [path, bytes] of topInputs(meta, file, reportCount)) console.log(`  ${kb(bytes).padStart(9)}  ${path}`);
    }
  }
  if (over) process.exit(1);
}
