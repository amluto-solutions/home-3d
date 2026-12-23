// A SpaceMouse and WebHID made up for the tests (#766): nobody needs the device to run them.
import type { HidDevice } from "./spacemouse.ts";

export class FakeMouse extends EventTarget {
  opened = false;
  opens = 0;
  forgotten = false;
  collections = [{ usagePage: 1, usage: 8 }];
  constructor(usage = 8) {
    super();
    this.collections = [{ usagePage: 1, usage }];
  }
  async open(): Promise<void> {
    this.opens++;
    this.opened = true;
  }
  async close(): Promise<void> {
    this.opened = false;
  }
  async forget(): Promise<void> {
    this.forgotten = true;
  }
  /** A report of the device: 1 (push, or push and turn) or 2 (turn), in its own counts. */
  report(reportId: number, ...counts: number[]): void {
    if (!this.opened) return;
    this.dispatchEvent(Object.assign(new Event("inputreport"), { reportId, data: new DataView(Int16Array.from(counts).buffer) }));
  }
}

export class FakeHid extends EventTarget {
  asked: unknown = null;
  /** What the browser's question gives back. */
  answer: FakeMouse[] | Error = [];
  devices: FakeMouse[];
  constructor(devices: FakeMouse[] = []) {
    super();
    this.devices = devices;
  }
  async getDevices(): Promise<HidDevice[]> {
    return this.devices.filter((d) => !d.forgotten) as unknown as HidDevice[];
  }
  async requestDevice(o: unknown): Promise<HidDevice[]> {
    this.asked = o;
    if (this.answer instanceof Error) throw this.answer;
    for (const d of this.answer) if (!this.devices.includes(d)) this.devices.push(d);
    return this.answer as unknown as HidDevice[];
  }
  unplug(d: FakeMouse): void {
    this.devices = this.devices.filter((x) => x !== d);
    d.opened = false;
    this.dispatchEvent(Object.assign(new Event("disconnect"), { device: d }));
  }
  plug(d: FakeMouse): void {
    this.devices.push(d);
    this.dispatchEvent(Object.assign(new Event("connect"), { device: d }));
  }
}

/** The page round it: seen and in use, unless a test says otherwise. */
export function fakePage(hid?: FakeHid) {
  const store = new Map<string, string>();
  const doc = Object.assign(new EventTarget(), { hidden: false, focus: true, hasFocus: () => doc.focus });
  const win = new EventTarget();
  const set = (k: string, value: unknown) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  set("navigator", hid ? { hid, userAgent: "" } : { userAgent: "" });
  set("document", doc);
  set("window", win);
  set("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  return { store, doc, win };
}

export const settle = (ms = 0) => new Promise((r) => setTimeout(r, ms));
