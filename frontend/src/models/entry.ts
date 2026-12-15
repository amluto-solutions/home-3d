// The own models bundle (#633, home-3d-models.js): reads a GLB or glTF file as data (no code in it runs), draws its
// outlines, decodes its pictures, and draws the items made from it in the 3D view and the item editor. Loaded only when
// a plan has such an item or the item editor opens one; three.js is lent by the 3D bundle (layer.ts lend).

export { ModelError, modelNames, namedBox, parseModel, MAX_TRIANGLES, WARN_TRIANGLES, type ParsedModel } from "./gltf.ts";
export { edgeLines } from "./edges.ts";
export { readModel, type ReadModel } from "./read.ts";
export { lend, OwnModels, type ModelHost, type ModelLib } from "./layer.ts";
export { inspectModel, modelPicture, type ModelInspection } from "./picture.ts";
export { freshLight, importModelFile, modelSection, readModelState, type ModelEditorHost, type ModelState } from "./editor.ts";
