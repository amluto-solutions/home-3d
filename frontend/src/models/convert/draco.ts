// Google's Draco decoder (Apache-2.0, as it ships with three.js) as a bundle of its own (#651, home-3d-draco.js): the
// import's worker loads it for a file packed with Draco, nothing else does. Its WebAssembly is inside the bundle.

import DracoDecoderModule from "three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js";
import wasm from "three/examples/jsm/libs/draco/gltf/draco_decoder.wasm";
import type { DracoModule } from "./unpack.ts";

export function loadDraco(): Promise<DracoModule> {
  return new Promise((ok, fail) => {
    const config = {
      wasmBinary: (wasm as Uint8Array).buffer,
      onModuleLoaded: (m: DracoModule & { then?: unknown }) => {
        // the module has a `then` of its own: a promise would wait for it forever
        delete m.then;
        ok(m);
      },
      onAbort: (why: unknown) => fail(new Error(String(why))),
    };
    (DracoDecoderModule as (c: typeof config) => unknown)(config);
  });
}
