// Giving a small file to the person (#838), the way the Share page does (share/hand-over.ts): a phone's share sheet where
// it takes the file, else a download. The answer says which, so that the page can say what happened: a download inside
// the Home Assistant app is the app's to save, and old versions of it do nothing.

import { canShare, download, inCompanion, share } from "./share/hand-over.ts";

/** "sent": given to the share sheet; "closed": the person closed that; "saved": in the downloads; "app": the app saves it, or not. */
export type Given = "sent" | "closed" | "saved" | "app";

const touch = (): boolean => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

export async function giveFile(file: File): Promise<Given> {
  // on a computer "save" is a file in the downloads
  if (touch() && canShare(file)) {
    const how = await share(file).catch(() => "late" as const);
    if (how !== "late") return how === "done" ? "sent" : "closed";
  }
  download(file);
  return inCompanion() ? "app" : "saved";
}
