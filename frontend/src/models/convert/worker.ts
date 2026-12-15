// The import of own 3D models as a bundle of its own (#651, home-3d-model-import.js): a worker the item editor starts
// for a file and ends after it, so a large file never stalls the page and a file made to hang the decoder only costs
// its own worker. Holds meshoptimizer (MIT); the Draco decoder (Apache-2.0) is a second file loaded for a Draco file.

import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";
import { ModelError, parseModel } from "../gltf.ts";
import { pictureTools } from "./canvas.ts";
import { convertModel, lightVersion, type Converted, type Tools } from "./convert.ts";
import type { Detail } from "./details.ts";
import type * as DracoBundle from "./draco.ts";
import type { MeshoptSimplifier as Simplifier } from "./reduce.ts";
import { dracoUnpack, meshoptUnpack, type MeshoptDecoder as Decoder } from "./unpack.ts";

declare const __FP3D_DRACO_HASH__: string;

/** What the page asks for: both versions of a file, or the light one of a stored file. */
export interface ImportJob {
  data: ArrayBuffer;
  keep: string[];
  /** Null: only the light version. */
  detail: Detail | null;
}

export type ImportAnswer = { ok: true; made: Partial<Converted> & Pick<Converted, "light" | "lightTriangles"> } | { ok: false; code: string; detail: string };

const tools: Tools = {
  simplifier: MeshoptSimplifier as unknown as Simplifier,
  pictures: pictureTools(),
  async unpack(needs) {
    const decoder = MeshoptDecoder as unknown as Decoder;
    if (needs.meshopt) await decoder.ready;
    let draco: ReturnType<typeof dracoUnpack> | null = null;
    if (needs.draco) {
      const url = new URL(`./home-3d-draco.js?v=${__FP3D_DRACO_HASH__}`, import.meta.url).href;
      draco = dracoUnpack(await ((await import(/* @vite-ignore */ url)) as typeof DracoBundle).loadDraco());
    }
    return { meshopt: needs.meshopt ? meshoptUnpack(decoder) : null, draco };
  },
};

async function answer(job: ImportJob): Promise<ImportAnswer> {
  try {
    if (!tools.simplifier.supported) throw Object.assign(new Error("no WebAssembly"), { code: "unavailable" });
    await tools.simplifier.ready.catch(() => {
      throw Object.assign(new Error("WebAssembly did not start"), { code: "unavailable" });
    });
    if (job.detail) return { ok: true, made: await convertModel(job.data, job.detail, job.keep, tools) };
    const light = await lightVersion(parseModel(job.data), job.keep, tools);
    return { ok: true, made: { light: light.data, lightTriangles: light.triangles } };
  } catch (err) {
    const e = err as { code?: unknown; message?: string };
    // a file too large for this device's memory ends as a RangeError
    const code = typeof e?.code === "string" ? e.code : err instanceof RangeError ? "too_large" : "not_gltf";
    return { ok: false, code: err instanceof ModelError ? err.code : code, detail: String(e?.message ?? err) };
  }
}

const scope = self as unknown as { onmessage: ((e: MessageEvent<ImportJob>) => void) | null; postMessage(m: ImportAnswer, transfer: Transferable[]): void };
scope.onmessage = (e) =>
  void answer(e.data).then((a) => scope.postMessage(a, a.ok ? [...new Set([a.made.light, ...(a.made.normal ? [a.made.normal] : [])])] : []));
