// Own 3D model files (#633) in Home Assistant: an admin uploads a GLB or glTF (custom_components/home_3d/models.py
// checks it and keeps it under its content hash), and the 3D view and the item editor fetch it, signed in. Small and
// free of three.js: the item editor and the 3D view both use it.

import type { HomeAssistant } from "./types.ts";

/** Where the files are: POST a file to the folder, GET one by its name. */
export const MODELS_URL = "/api/home_3d/models";

/** What the backend kept: the file's name (the item's `model.file`), its size, triangles and whether it is heavy. */
export interface StoredModel {
  file: string;
  bytes: number;
  triangles: number;
  heavy: boolean;
}

type Fetching = { fetchWithAuth?: (path: string, init?: RequestInit) => Promise<Response> } | undefined;

/** An error with the backend's code (not_gltf, external, compressed, too_large, unauthorized …). */
export class ModelFileError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

function signedFetch(hass: Fetching): (path: string, init?: RequestInit) => Promise<Response> {
  if (!hass?.fetchWithAuth) throw new ModelFileError("not_connected", "Home Assistant is not connected");
  return hass.fetchWithAuth.bind(hass);
}

/** Uploads a model file; throws ModelFileError with the backend's code when it is refused. */
export async function uploadModel(hass: HomeAssistant | Fetching, file: Blob): Promise<StoredModel> {
  const res = await signedFetch(hass as Fetching)(MODELS_URL, { method: "POST", body: file, headers: { "Content-Type": "application/octet-stream" } });
  const body = (await res.json().catch(() => ({}))) as Partial<StoredModel> & { code?: string; message?: string };
  if (!res.ok || typeof body.file !== "string") throw new ModelFileError(body.code ?? (res.status === 403 || res.status === 401 ? "unauthorized" : res.status === 404 ? "needs_update" : "failed"), body.message ?? res.statusText);
  return { file: body.file, bytes: body.bytes ?? file.size, triangles: body.triangles ?? 0, heavy: !!body.heavy };
}

/** A stored model file's bytes. */
export async function fetchModelFile(hass: HomeAssistant | Fetching, file: string): Promise<ArrayBuffer> {
  if (!/^[0-9a-f]{32}\.(glb|gltf)$/.test(file)) throw new ModelFileError("not_found", file);
  const res = await signedFetch(hass as Fetching)(`${MODELS_URL}/${file}`);
  if (!res.ok) throw new ModelFileError(res.status === 404 ? "not_found" : "failed", `${res.status} ${res.statusText}`);
  return res.arrayBuffer();
}
