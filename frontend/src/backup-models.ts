// The own 3D models' files in a Home 3D backup (#653): gathered when a backup is made, uploaded again before it is
// restored. Part of the backup page's lazy bundle (backup-send.ts).
//
// A restore trusts nothing in the file: only files the backup's own items name are read, each under 10 MB and all under
// the limit below before they are decoded, and each goes through the item editor's upload (admins only), which checks it
// like a new model and names it by its content. A file that comes back under another name is not the one the item names.

import type { BackupFile } from "./api.ts";
import { fetchModelFile, uploadModel } from "./model-files.ts";
import type { PackItem } from "./packs.ts";
import type { HomeAssistant } from "./types.ts";

/** The most the model files of one backup take together (their own size; about a third more as text in the file). */
export const MAX_BACKUP_MODEL_BYTES = 100 * 1024 * 1024;
/** The largest model file Home Assistant takes (models.py MAX_MODEL_BYTES). */
const MAX_MODEL_BYTES = 10 * 1024 * 1024;

const FILE = /^[0-9a-f]{32}\.(glb|gltf)$/;

type Source = Pick<BackupFile, "building" | "homes" | "items">;

/** The model files a backup's items and its plans' copies of them name, each with its item's name. The light versions
 * come first: they are small, and they are what a tablet draws. */
export function backupModelFiles(data: Source): Map<string, string> {
  const light = new Map<string, string>();
  const full = new Map<string, string>();
  const take = (item: PackItem | undefined | null) => {
    const model = item?.model;
    if (!model || typeof model !== "object") return;
    const name = typeof item.name === "object" && item.name ? (Object.values(item.name)[0] ?? item.id) : item.id;
    for (const [to, file] of [[light, model.light?.file], [full, model.file]] as const) if (typeof file === "string" && FILE.test(file) && !to.has(file)) to.set(file, String(name));
  };
  for (const item of Array.isArray(data.items) ? data.items : []) take(item);
  for (const b of [data.building, ...(data.homes ?? []).map((h) => h.building)]) for (const c of Object.values((b as { recipes?: Record<string, { recipe?: PackItem }> } | undefined)?.recipes ?? {})) take(c?.recipe);
  return new Map([...light, ...full]);
}

/** Bytes as base64, in pieces (a spread of megabytes is too many arguments). */
function toBase64(data: ArrayBuffer): string {
  const bytes = new Uint8Array(data);
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000) as unknown as number[]);
  return btoa(text);
}

/** The model files of a backup being made: as many as fit in `limit`, and the items whose files were left out. */
export async function collectModels(hass: HomeAssistant, data: Source, limit = MAX_BACKUP_MODEL_BYTES): Promise<{ models: Record<string, string>; left: string[] }> {
  const models: Record<string, string> = {};
  const left = new Set<string>();
  let used = 0;
  for (const [file, name] of backupModelFiles(data)) {
    // one file at a time: a home may have many, and each is megabytes
    const bytes = used < limit ? await fetchModelFile(hass, file).catch(() => null) : null;
    if (!bytes || used + bytes.byteLength > limit) {
      left.add(name);
      continue;
    }
    models[file] = toBase64(bytes);
    used += bytes.byteLength;
  }
  return { models, left: [...left] };
}

/**
 * Uploads a backup's model files before its items are restored; the items whose file could not be, with the reason's
 * code. A backup from before #653 has none: nothing is sent.
 */
export async function restoreModels(hass: HomeAssistant, data: Source & Pick<BackupFile, "models">, limit = MAX_BACKUP_MODEL_BYTES): Promise<{ sent: number; failed: Map<string, string> }> {
  const failed = new Map<string, string>();
  let sent = 0;
  let used = 0;
  const models = data.models && typeof data.models === "object" ? data.models : {};
  for (const [file, name] of backupModelFiles(data)) {
    const text = Object.prototype.hasOwnProperty.call(models, file) ? models[file] : undefined;
    if (text === undefined) continue;
    try {
      // the size is known from the text: nothing too large is decoded
      const size = typeof text === "string" ? Math.floor((text.length * 3) / 4) - 2 : Infinity;
      if (size > MAX_MODEL_BYTES || used + size > limit) throw { code: "too_large" };
      const raw = atob(text);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      used += bytes.length;
      const stored = await uploadModel(hass, new Blob([bytes]));
      if (stored.file !== file) throw { code: "not_the_file" };
      sent++;
    } catch (err) {
      failed.set(name, String((err as { code?: unknown } | null)?.code ?? "failed"));
    }
  }
  return { sent, failed };
}
