// Which program a file comes from, and reading it: by its name and its first bytes.

import { knownPlanVersion, PLAN_VERSION, type Building } from "../model.ts";
import { EXPORT_FORMAT } from "../transfer.ts";
import type { RawPlan, Warning } from "./builder.ts";
import { decodeDxf, readDxf, type DxfLayer, type LayerRole } from "./dxf.ts";
import { isFloorplanner, readFloorplanner } from "./floorplanner.ts";
import { readGltf, readMesh, readObj, readStl, type MeshInfo, type MeshOptions } from "./mesh.ts";
import { isRoomPlan, readRoomPlan } from "./roomplan.ts";
import { isNeonPlan, readNeonPlan, type NeonFile } from "./neonplan.ts";
import { readSh3d } from "./sh3d.ts";
import { isSimple, readSimple, repairPlan } from "./simple.ts";
import { isValetudo, readValetudo } from "./valetudo.ts";
import { isZip, readZip } from "./zip.ts";

export type Kind = "sh3d" | "roomplan" | "floorplanner" | "valetudo" | "dxf" | "mesh" | "simple" | "home3d" | "neonplan";

export interface ReadOptions {
  /** DXF: roles chosen for layers, the unit (metres per unit). */
  roles?: Record<string, LayerRole>;
  dxfUnit?: number | null;
  /** 3D models. */
  mesh?: MeshOptions;
  /** NeonPlan 3D: which of its plans. */
  plan?: number;
}

export interface ReadResult {
  kind: Kind;
  /** Raw floors for the builder; null for a complete Home 3D plan. */
  raw: RawPlan | null;
  /** A complete Home 3D plan (checked and repaired). */
  building: Building | null;
  warnings: Warning[];
  layers?: DxfLayer[];
  dxfUnit?: number;
  mesh?: MeshInfo;
  /** The import format's data as written, for the checks (plan-check.ts). */
  draft?: unknown;
  /** NeonPlan 3D (#947): its plans, their pictures and the names of its pack items. The plan chosen is `building`. */
  neon?: NeonFile;
}

const ext = (name: string) => name.toLowerCase().split(".").pop() ?? "";

/** Reads a file; its triangles are kept between calls with other options (a 3D model is read only once). */
export async function readFile(name: string, bytes: Uint8Array, options: ReadOptions = {}, cache: { tris?: number[] } = {}): Promise<ReadResult> {
  const e = ext(name);
  if (e === "sh3d" || (isZip(bytes) && readZip(bytes).some((x) => x.name === "Home.xml"))) return { kind: "sh3d", raw: await readSh3d(bytes), building: null, warnings: [] };
  if (e === "dxf") {
    const r = readDxf(decodeDxf(bytes), options.roles, options.dxfUnit ?? null);
    return { kind: "dxf", raw: r.plan, building: null, warnings: [], layers: r.layers, dxfUnit: r.unit };
  }
  if (["glb", "gltf", "obj", "stl"].includes(e)) {
    cache.tris ??= e === "obj" ? readObj(new TextDecoder().decode(bytes)) : e === "stl" ? readStl(bytes) : readGltf(bytes);
    const r = readMesh(cache.tris, options.mesh);
    return { kind: "mesh", raw: r.plan, building: null, warnings: [], mesh: r.info };
  }
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error(e === "json" ? "not_json" : "unknown_format");
  }
  if (isNeonPlan(data)) {
    const neon = readNeonPlan(data);
    const plan = neon.plans[options.plan ?? 0] ?? neon.plans[0];
    const r = repairPlan(plan.building);
    // the drawing under a floor: its picture comes along (repairPlan leaves it out)
    r.building.floors.forEach((f, i) => (f.background = plan.building.floors[i].background ?? null));
    return { kind: "neonplan", raw: null, building: r.building, warnings: [...r.warnings, ...plan.warnings], neon };
  }
  const d = data as { format?: string; building?: Building; version?: number; floors?: unknown; settings?: unknown };
  // a plan of a newer Home 3D (#165) is not read as an older one
  const version = (d?.format === EXPORT_FORMAT ? d.building?.version : d?.version) ?? 0;
  if (Number.isInteger(version) && version > PLAN_VERSION) throw new Error("plan_too_new");
  if (d?.format === EXPORT_FORMAT && d.building) {
    const r = repairPlan(d.building);
    return { kind: "home3d", raw: null, building: r.building, warnings: r.warnings };
  }
  if (knownPlanVersion(d?.version) && Array.isArray(d.floors) && d.settings) {
    const r = repairPlan(d as unknown as Building);
    return { kind: "home3d", raw: null, building: r.building, warnings: r.warnings };
  }
  if (isRoomPlan(data)) return { kind: "roomplan", raw: readRoomPlan(data), building: null, warnings: [] };
  if (isValetudo(data)) return { kind: "valetudo", raw: readValetudo(data), building: null, warnings: [] };
  if (isFloorplanner(data)) return { kind: "floorplanner", raw: readFloorplanner(data), building: null, warnings: [] };
  if (isSimple(data)) return { kind: "simple", raw: readSimple(data), building: null, warnings: [], draft: data };
  throw new Error("unknown_format");
}
