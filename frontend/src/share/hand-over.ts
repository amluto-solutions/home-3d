// Handing the finished file over (#717): the device's share sheet, a download, the clipboard. What is there is asked
// for at run time. The share sheet and the clipboard need a secure page (https); Android's WebView has no share sheet,
// so the Home Assistant app for Android offers the download only.

/** Whether the share sheet takes this file. */
export function canShare(file: File): boolean {
  try {
    return typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

/** "late": the browser wants a fresh tap, the making took too long after the last one. */
export async function share(file: File): Promise<"done" | "closed" | "late"> {
  try {
    // only the file: a title or text would be words the person did not see
    await navigator.share({ files: [file] });
    return "done";
  } catch (err) {
    const name = (err as Error)?.name;
    if (name === "AbortError") return "closed";
    if (name === "NotAllowedError") return "late";
    throw err;
  }
}

export const canCopy = (): boolean => typeof ClipboardItem === "function" && typeof navigator.clipboard?.write === "function";

/** Copies a picture. The clipboard gets the promise at once: Safari counts the tap only until the first wait. */
export const copyPicture = (png: Promise<Blob>): Promise<void> => navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);

/** Whether the page runs inside a Home Assistant app: it saves downloads in its own way, or not at all in old versions. */
export function inCompanion(win: unknown = typeof window === "undefined" ? undefined : window): boolean {
  const w = win as { externalApp?: unknown; externalAppV2?: unknown; webkit?: { messageHandlers?: { getExternalAuth?: unknown; externalBus?: unknown } } } | undefined;
  return !!(w?.externalApp || w?.externalAppV2 || w?.webkit?.messageHandlers?.getExternalAuth || w?.webkit?.messageHandlers?.externalBus);
}

/** How long a download's address stays good: the Android app reads it only after it was handed the download. */
export const KEEP_MS = 120_000;

/** Hands the file to the browser as a download. */
export function download(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), KEEP_MS);
}
