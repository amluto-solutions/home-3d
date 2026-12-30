// "Boards and circuits" of the energy tool (#871): the consumer units as a tree, with their circuits, the devices on them
// and the watts of each now. A tap on a row opens its fields under it. A chunk of its own (lazy.ts); the tree and the
// changes are board-tree.ts.

import { withDemo } from "../../demo.ts";
import type { HomeAssistant } from "../../types.ts";
import { html, nothing } from "lit";
import { boardName, circuitName, partName } from "../../board-names.ts";
import { addCircuit, boardTips, boardTree, feedBy, hang, hangsAt, idleBoards, removeBoard, removeCircuit, setCircuit, sum, type BoardNode, type BoardTip, type Branch, type DashboardPart, type Leaf } from "../../board-tree.ts";
import { boardItems, boardsOf, circuitsOf, FED_BY_GRID, isUnit, mayFeed, NOT_FED, openBoards, SPOT, type Board, type CircuitOf } from "../../boards.ts";
import { furnitureEntities } from "../../devices.ts";
import { formatPower } from "../../format-power.ts";
import { pointInPolygon, type Building, type Floor, type Furniture, type Placement, type Vec2 } from "../../model.ts";
import { ensureRecipes } from "../../pack-recipes.ts";
import type { I18nKey } from "../../i18n.ts";
import { cleanName } from "../../names.ts";
import { energyRole, furnitureSize, getPacks, packType } from "../../packs.ts";
import type { Fp3dEditor } from "../editor.ts";
import { panelIcon } from "./item-sections.ts";
import { loadMultiSelect, need } from "./lazy.ts";

const linksOf = (ed: Fp3dEditor) => ed.keptForPlan("boards|links", () => furnitureEntities(ed.hass!, ed._doc.floors));

/** What the Energy dashboard says about its devices, asked once a page. */
let parts: readonly DashboardPart[] | null = null;
let asked = false;
function dashboard(ed: Fp3dEditor): readonly DashboardPart[] {
  if (!asked && ed.hass) {
    asked = true;
    ed.hass.callWS<{ device_consumption?: DashboardPart[] }>({ type: "energy/get_prefs" }).then(
      (p) => ((parts = p?.device_consumption ?? []), ed.requestUpdate()),
      () => undefined,
    );
  }
  return parts ?? [];
}

/** Changes the plan and says so, with the Undo of exactly this change: the line goes with the next one (planNote). */
function act(ed: Fp3dEditor, say: I18nKey, change: (d: Building) => void): void {
  const before = ed._doc;
  ed.change(change);
  if (ed._doc !== before) ed.sayChange(say);
}

const thingName = (ed: Fp3dEditor, t: Furniture | Placement) => ("id" in t ? ed.energyNames().get(t.id) ?? (t.name?.trim() || ed.typeName(t.type)) : cleanName(ed.hass!, t.entity_id, { plan: ed._doc, own: t.name }));

/** Watts beside a row; what gives says so. */
const watts = (ed: Fp3dEditor, w: number | null) => (w === null ? nothing : w <= -1 ? ed.t("power_gives", { w: formatPower(ed.hass!, -w) }) : formatPower(ed.hass!, w));

let last: { hass: HomeAssistant; doc: Building; out: HomeAssistant } | null = null;
/** The Sample Home has its readings here as in the house. (A copy: the 3D view keeps its own, for the plan it shows.) */
function readings(hass: HomeAssistant, doc: Building): HomeAssistant {
  if (last?.hass !== hass || last.doc !== doc) last = { hass, doc, out: doc.settings?.demo ? withDemo({ ...hass }, doc) : hass };
  return last.out;
}

export function renderBoards(ed: Fp3dEditor) {
  const hass = ed.hass;
  if (!hass) return nothing;
  const doc = ed._doc;
  const n = boardsOf(doc).length;
  return ed.sideFold("energy-boards", "", !!ed._boardSel, `⎓ ${ed.t("boards_title")}${n > 1 ? ` (${n})` : ""}`, boardsOf(doc).map((b) => boardName(hass, doc, b.id)).join(" · ") || ed.t("energy_devices_none"), 0, () => {
    const tree = boardTree(readings(hass, doc), doc, linksOf(ed));
    const idle = idleBoards(doc);
    const open = new Set(openBoards(doc).map((x) => x.id));
    return html`${tree.length ? html`<p class="fp3d-sub">${ed.t("boards_hint")}</p>` : nothing}
      ${boardTips(hass, doc, linksOf(ed), dashboard(ed)).map((tip) => renderTip(ed, tip))}
      <div class="fp3d-tree" role="list">${tree.map((x) => renderBoard(ed, x, 0))}${idle.map((item) => row(ed, `b:${item.id}`, 0, "board", boardName(hass, doc, item.id), ed.t(open.has(item.id) ? "boards_unset" : "boards_fed_none"), nothing, () => boardFields(ed, item)))}</div>
      <div class="fp3d-actions">
        <button class="fp3d-btn" ?disabled=${!ed.isEditor || !ed.floor} @click=${() => void newBoard(ed)}>+ ${ed.t("boards_add")}</button>
      </div>`;
  });
}

/** One row of the tree, and under it what it opens. */
function row(ed: Fp3dEditor, key: string, depth: number, kind: "board" | "circuit" | "leaf", name: string, sub: unknown, now: unknown, open: () => unknown) {
  const on = ed._boardSel === key;
  return html`<div role="listitem" class="fp3d-tree-item fp3d-tree-${kind}" style=${`--depth:${depth}`}>
    <button type="button" class="fp3d-tree-row" aria-expanded=${on} data-row=${key} @click=${() => (ed._boardSel = on ? null : key)}>
      <span class="fp3d-tree-name">${name}${sub ? html`<small>${sub}</small>` : nothing}</span><b>${now}</b>
      <span class="fp3d-fold-chev" aria-hidden="true">${panelIcon("chevron")}</span>
    </button>
    ${on ? html`<div class="fp3d-tree-open">${open()}</div>` : nothing}
  </div>`;
}

/** Things with a name of their own under their board: they give, store or take much. */
const bigOne = (l: Leaf) => "id" in l.thing && ["inverter", "home_battery", "wallbox"].includes(energyRole(l.thing.type) ?? "");

/** Where a board's power comes from now and, when it gives some back, where that goes; without a reading: what feeds it. */
function boardLine(ed: Fp3dEditor, node: BoardNode): unknown {
  const hass = ed.hass!;
  const up = node.board.parent ? boardName(hass, ed._doc, node.board.parent) : ed.t("holo_grid");
  const w = (n: number) => formatPower(hass, n);
  if (!node.from.length && !node.back) return `${ed.t("boards_fed_by")}: ${node.board.parent ? up : ed.t("boards_fed_grid")}`;
  const circuits = node.circuits.map((c) => c.circuit);
  const from = node.from.map((x) => `${partName(hass, ed._doc, x, circuits, parts)}${x.watts ? ` ${w(x.watts)}` : ""}`).join(" + ");
  return html`${from ? `${ed.t("flow_from")}: ${from}` : nothing}${from && node.back ? html`<br />` : nothing}${node.back ? `${ed.t("flow_to")}: ${up} ${w(node.back)}` : nothing}`;
}

function renderBoard(ed: Fp3dEditor, node: BoardNode, depth: number): unknown {
  const id = node.board.id;
  const name = boardName(ed.hass!, ed._doc, id);
  const [big, loose] = [node.loose.filter(bigOne), node.loose.filter((l) => !bigOne(l))];
  return html`${row(ed, `b:${id}`, depth, "board", name, boardLine(ed, node), !node.watts && node.from.some((x) => !x.watts) ? "–" : watts(ed, node.watts), () => (node.board.item ? boardFields(ed, node.board.item) : nothing))}
    ${node.circuits.map((c) => renderCircuit(ed, c, depth + 1))}
    ${big.map((l) => html`${row(ed, `d:${l.key}`, depth + 1, "circuit", thingName(ed, l.thing), l.behind && l.sun ? `${ed.t("energy_solar")} ${formatPower(ed.hass!, l.sun)}` : "", watts(ed, l.watts), () => renderLeaves(ed, [l], name))}
      ${l.behind?.map((x) => row(ed, `d:${x.key}`, depth + 2, "circuit", thingName(ed, x.thing), "", watts(ed, x.watts), () => renderLeaves(ed, [x], thingName(ed, l.thing))))}`)}
    ${loose.length ? row(ed, `x:${id}`, depth + 1, "circuit", ed.t("circuit_loose"), ed.t("circuit_devices", { n: loose.length }), watts(ed, sum(loose.map((l) => l.watts))), () => renderLeaves(ed, loose, name)) : nothing}
    ${node.unknown ? html`<div role="listitem" class="fp3d-tree-item fp3d-tree-rest" style=${`--depth:${depth + 1}`}><span>${ed.t("flow_unmeasured")}</span><b>${formatPower(ed.hass!, node.unknown)}</b></div>` : nothing}
    ${ed.isEditor
      ? html`<div class="fp3d-tree-item" style=${`--depth:${depth + 1}`}><button type="button" class="fp3d-btn fp3d-tree-add" @click=${() => {
          let made = "";
          act(ed, "circuit_added", (d) => (made = addCircuit(d, id, ed.t("circuit_new"))));
          ed._boardSel = `c:${made}`;
        }}>+ ${ed.t("circuit_add")}</button></div>`
      : nothing}
    ${node.boards.map((x) => renderBoard(ed, x, depth + 1))}`;
}

function renderCircuit(ed: Fp3dEditor, b: Branch, depth: number) {
  const c = b.circuit;
  const change = (patch: Parameters<typeof setCircuit>[2]) => {
    let id = c.id;
    act(ed, "circuit_changed", (d) => (id = setCircuit(d, c, patch)));
    ed._boardSel = `c:${id}`;
  };
  return row(ed, `c:${c.id}`, depth, "circuit", circuitName(ed.hass!, ed._doc, c, parts), b.leaves.length ? ed.t("circuit_devices", { n: withBehind(b.leaves).length }) : c.sensor ? "" : ed.t("circuit_none"), watts(ed, b.watts), () => html`
    <div class="fp3d-form">
      ${nameField(ed, circuitName(ed.hass!, ed._doc, c, parts), (name) => change({ name }))}
      ${ed.entitySelect(ed.t("furn_power"), c.sensor, undefined, ed.entityOptions((id) => ed.isPowerSensor(id)), (v) => change({ power: v && v !== "none" ? v : null }))}
      ${boardsOf(ed._doc).length > 1 ? choice(ed, ed.t("hangs_on"), c.board, boardsOf(ed._doc).map((x) => [x.id, boardName(ed.hass!, ed._doc, x.id)]), (board) => change({ board })) : nothing}
      ${roomsField(ed, c, (rooms) => change({ rooms }))}
    </div>
    ${b.leaves.length ? renderLeaves(ed, withBehind(b.leaves), circuitName(ed.hass!, ed._doc, c, parts)) : html`<p class="fp3d-sub">${ed.t("circuit_none")}. ${ed.t("circuit_how")}</p>`}
    ${addDevice(ed, c)}
    ${remove(ed, ed.t("circuit_delete"), () => {
      act(ed, "circuit_deleted", (d) => removeCircuit(d, c));
      ed._boardSel = `b:${c.board}`;
      showRow(ed);
    })}`);
}

/** The devices of the whole tree, whatever they hang on. */
const allLeaves = (nodes: readonly BoardNode[]): Leaf[] => nodes.flatMap((n) => [...withBehind([...n.circuits.flatMap((c) => c.leaves), ...n.loose]), ...allLeaves(n.boards)]);

/** One more device for a circuit, chosen from all that are not on it. */
function addDevice(ed: Fp3dEditor, c: CircuitOf) {
  if (!ed.isEditor) return nothing;
  const doc = ed._doc;
  const tree = boardTree(ed.hass!, doc, linksOf(ed));
  const here = new Set(tree.flatMap(function on(n: BoardNode): string[] {
    return [...n.circuits.filter((x) => x.circuit.id === c.id).flatMap((x) => x.leaves.map((l) => l.key)), ...n.boards.flatMap(on)];
  }));
  const others = allLeaves(tree).filter((l) => !here.has(l.key)).map((l): [string, string] => [l.key, thingName(ed, l.thing)]).sort((x, y) => x[1].localeCompare(y[1]));
  if (!others.length) return nothing;
  return html`<label class="fp3d-field fp3d-wide">${ed.t("circuit_add_device")}
    <select data-add-device @change=${(e: Event) => {
      const el = e.target as HTMLSelectElement;
      const key = el.value;
      el.value = "";
      if (key) move(ed, key, `c:${c.id}`);
    }}><option value="">${ed.t("entity_none")}</option>${others.map(([key, name]) => html`<option value=${key}>${name}</option>`)}</select></label>`;
}

/** Hangs a device on a circuit or a board. */
function move(ed: Fp3dEditor, key: string, to: string): void {
  act(ed, "note_changed", (d) => {
    const t = d.floors.flatMap((f): (Furniture | Placement)[] => [...f.furniture, ...f.placements]).find((x) => ("id" in x ? `f:${x.id}` : `p:${x.entity_id}`) === key);
    if (t) hang(t, to);
  });
}

/** With what stands behind an inverter after it. */
const withBehind = (leaves: readonly Leaf[]): Leaf[] => leaves.flatMap((l) => [l, ...(l.behind ?? [])]);

const renderLeaves = (ed: Fp3dEditor, leaves: readonly Leaf[], now: string) =>
  leaves.length
    ? html`<div class="fp3d-tree-leaves">${leaves.map(
        (l) => html`<div class="fp3d-tree-leaf"><button type="button" class="fp3d-tree-go" aria-pressed=${ed.live.shown?.key === l.key} title=${ed.t("card_show_plan")} @click=${() => goTo(ed, l)}>${thingName(ed, l.thing)}</button><b>${watts(ed, l.watts)}</b>
          ${hangSelect(ed, l.thing, (to) => move(ed, l.key, to), thingName(ed, l.thing), now)}</div>`,
      )}</div>`
    : nothing;

/** Shows a device in the plan, by its name and a ring; the tree stays where it is. */
function goTo(ed: Fp3dEditor, l: Leaf): void {
  ed.live.shown = { key: l.key, floorId: l.floorId, x: l.x, z: l.z, name: thingName(ed, l.thing) };
  ed._floorId = l.floorId;
  ed.showPoint(l.x, l.z);
  ed.requestUpdate();
}

const choice = (ed: Fp3dEditor, label: string, value: string, options: readonly (readonly [string, string])[], set: (v: string) => void, short = "") => html`<label class="fp3d-field fp3d-wide"
  >${short || label}
  <select aria-label=${label} ?disabled=${!ed.isEditor} @change=${(e: Event) => set((e.target as HTMLSelectElement).value)}>
    ${options.map(([id, name]) => html`<option value=${id} ?selected=${id === value}>${name}</option>`)}
  </select></label
>`;

const nameField = (ed: Fp3dEditor, value: string, set: (v: string) => void) => html`<label class="fp3d-field fp3d-wide"
  >${ed.t("floor_name")}
  <input type="text" maxlength="60" .value=${value} ?disabled=${!ed.isEditor} @change=${(e: Event) => {
    const v = (e.target as HTMLInputElement).value.trim();
    if (v && v !== value) set(v);
  }} /></label
>`;

const remove = (ed: Fp3dEditor, text: string, go: () => void) => (ed.isEditor ? html`<div class="fp3d-actions fp3d-tree-delete"><button type="button" class="fp3d-btn fp3d-danger" @click=${go}>${text}</button></div>` : nothing);

/** Where a device hangs: a circuit or straight on a unit; without a choice its room or the main unit says so. */
export function hangSelect(ed: Fp3dEditor, t: Furniture | Placement, set: (to: string) => void, whose = "", now = "") {
  const hass = ed.hass!;
  const doc = ed._doc;
  const boards = boardsOf(doc);
  const circuits = circuitsOf(doc, boards);
  // without a choice: where it hangs all the same
  const options: [string, string][] = [["", now ? ed.t("entity_auto", { name: now }) : ed.t("theme_group_auto")]];
  for (const b of boards) {
    const name = boardName(hass, doc, b.id);
    options.push([`b:${b.id}`, name]);
    for (const c of circuits) if (c.board === b.id) options.push([`c:${c.id}`, `${boards.length > 1 ? `${name} → ` : ""}${circuitName(hass, doc, c, parts)}`]);
  }
  return choice(ed, whose ? `${whose}: ${ed.t("hangs_on")}` : ed.t("hangs_on"), hangsAt(t, circuits), options, set, whose ? ed.t("flow_circuit") : "");
}

function roomsField(ed: Fp3dEditor, c: CircuitOf, set: (rooms: string[]) => void) {
  need(loadMultiSelect);
  const floors = ed._doc.floors;
  return html`<label class="fp3d-field fp3d-wide">${ed.t("circuit_rooms")}
    <h3d-multi-select
      .options=${floors.flatMap((f) => f.rooms.map((r) => ({ id: r.id, label: r.name || f.name, ...(floors.length > 1 ? { note: f.name } : {}) })))}
      .value=${[...c.rooms]}
      .locked=${[]}
      .label=${ed.t("circuit_rooms")}
      .placeholder=${ed.t("entity_none")}
      .searchLabel=${ed.t("multi_search")}
      .emptyText=${ed.t("multi_none")}
      .removeLabel=${ed.t("multi_remove")}
      ?disabled=${!ed.isEditor}
      @change=${(e: CustomEvent<{ value: string[] }>) => (e.stopPropagation(), set(e.detail.value))}
    ></h3d-multi-select></label>`;
}

const setItem = (ed: Fp3dEditor, id: string, patch: Partial<Furniture>) =>
  act(ed, "note_changed", (d) => {
    const item = d.floors.flatMap((f) => f.furniture).find((f) => f.id === id);
    if (item) Object.assign(item, patch);
  });

/** What feeds this unit and the sensor on that feed: in the tree and in the item's own form. */
export function feedFields(ed: Fp3dEditor, item: Furniture) {
  const hass = ed.hass!;
  const doc = ed._doc;
  const me = boardsOf(doc).find((b) => b.id === item.id);
  const others = boardItems(doc).filter(({ item: o }) => o.id !== item.id && o.fed_by !== NOT_FED && mayFeed(doc, item.id, o.id));
  return html`${choice(ed, ed.t("boards_fed_by"), me ? (me.parent ?? FED_BY_GRID) : NOT_FED, [[FED_BY_GRID, ed.t("boards_fed_grid")], ...others.map(({ item: o }): [string, string] => [o.id, boardName(hass, doc, o.id)]), [NOT_FED, ed.t("boards_fed_none")]], (by) => act(ed, "note_changed", (d) => feedBy(d, item.id, by)))}
    ${me?.parent ? feedSensor(ed, me, item) : nothing}`;
}

/** The main board's sensor is the one at the street, which the energy settings may name too. */
function gridSensor(ed: Fp3dEditor, item: Furniture) {
  const own = ed._doc.energy.grid;
  const set = (v: string | null) => (own ? ed.change((d) => void (d.energy.grid = v)) : setItem(ed, item.id, { power: v }));
  return ed.entitySelect(ed.t("energy_grid"), own ?? item.power ?? linksOf(ed).get(item.id)?.power ?? null, undefined, ed.entityOptions((id) => ed.isPowerSensor(id)), (v) => set(v && v !== "none" ? v : null));
}

const feedSensor = (ed: Fp3dEditor, me: Board, item: Furniture) => html`
  ${ed.entitySelect(ed.t("furn_power"), item.power ?? null, undefined, ed.entityOptions((id) => ed.isPowerSensor(id)), (v) => setItem(ed, item.id, { power: v && v !== "none" ? v : null }))}
  <p class="fp3d-sub fp3d-wide">${ed.t("boards_feed_hint")}</p>
  ${me.sensor
    ? html`<label class="fp3d-check fp3d-wide"><input type="checkbox" .checked=${me.invert} ?disabled=${!ed.isEditor} @change=${(e: Event) => setItem(ed, item.id, { feed_invert: (e.target as HTMLInputElement).checked || undefined })} /> ${ed.t("boards_feed_flip")}</label>`
    : nothing}`;

function boardFields(ed: Fp3dEditor, item: Furniture) {
  const at = ed._doc.floors.find((f) => f.furniture.some((x) => x.id === item.id))!;
  return html`<div class="fp3d-form">
      ${nameField(ed, boardName(ed.hass!, ed._doc, item.id), (name) => setItem(ed, item.id, { name }))}
      ${feedFields(ed, item)}
      ${boardsOf(ed._doc)[0]?.id === item.id ? gridSensor(ed, item) : nothing}
    </div>
    <div class="fp3d-actions">
      <button type="button" class="fp3d-btn" @click=${() => {
        ed._floorId = at.id;
        ed.selectItem("furniture", item.id);
        ed.showPoint(item.x, item.z);
      }}>${ed.t("card_show_plan")}</button>
      ${ed.isEditor
        ? html`<button type="button" class="fp3d-btn fp3d-danger" @click=${() => deleteBoard(ed, item.id)}>${ed.t("devices_remove")}</button>`
        : nothing}
    </div>`;
}

/** Takes a board out: what hangs on it goes to the board that takes over, and so does the sensor at the street. */
export function deleteBoard(ed: Fp3dEditor, id: string): void {
  const name = boardName(ed.hass!, ed._doc, id);
  let main: string | null | undefined;
  ed.change((d) => (main = removeBoard(d, id, linksOf(ed))));
  ed._boardSel = main ? `b:${main}` : null;
  if (main) showRow(ed);
  // another main board, or none: nobody is to find that out by the figures
  if (main) ed.sayChange("boards_main_now", undefined, { name: boardName(ed.hass!, ed._doc, main) });
  else ed.sayChange(main === null ? "boards_none_left" : "note_deleted", undefined, { name });
}

/** The consumer unit a new board looks like: the last one of the plan, else the library's. */
function unitType(ed: Fp3dEditor): { type: string; like: Furniture | null } {
  const like = boardItems(ed._doc).map((x) => x.item).filter(isUnit).at(-1) ?? null;
  const all = getPacks().flatMap((p) => p.items.filter((i) => i.family === "consumer_unit").map((i) => packType(p.id, i.id)));
  return { type: like?.type ?? all.find((t) => t.endsWith(":consumer_unit_10")) ?? all[0] ?? "meter", like };
}

/** How far from the last unit a new one goes (m): their signs in the plan stand clear of each other. */
const NEXT = 0.9;
const UNIT: [number, number, number] = [0.31, 0.11, 0.26];

/** The open row stays in sight when the list around it has changed. */
function showRow(ed: Fp3dEditor): void {
  void ed.updateComplete.then(() => ed.renderRoot.querySelector(`[data-row="${CSS.escape(ed._boardSel ?? "")}"]`)?.scrollIntoView({ block: "start" }));
}

/** One more consumer unit in the plan, beside the last one and fed by the main one; the tree opens it. The first one feeds all. */
export async function newBoard(ed: Fp3dEditor): Promise<void> {
  if (!ed.hass || !ed.isEditor || !ed.floor) return;
  const { type, like } = unitType(ed);
  await ensureRecipes(ed.hass, [type]);
  const doc = ed._doc;
  const main = boardsOf(doc)[0];
  const had = boardItems(doc).filter(({ item }) => isUnit(item) || boardsOf(doc).some((x) => x.id === item.id)).map(({ item }) => boardName(ed.hass!, doc, item.id));
  let n = had.length + 1;
  while (had.includes(`${ed.t("flow_board")} ${n}`)) n++;
  const at = like && doc.floors.find((f) => f.furniture.some((x) => x.id === like.id));
  if (at) ed._floorId = at.id;
  const [w, d, h] = like ? [like.w, like.d, like.h] : type === "meter" ? UNIT : furnitureSize(type);
  const more: Partial<Furniture> = { w, d, h, name: n > 1 ? `${ed.t("flow_board")} ${n}` : ed.t("boards_main"), ...(main && main.id !== SPOT ? { fed_by: main.id } : {}), ...(like?.mount_y != null ? { mount_y: like.mount_y } : {}) };
  const id = ed.addEnergyDevice(type, { ...more, ...(at ? beside(at, like!) : {}) }, false);
  if (!id) return;
  ed._boardSel = `b:${id}`;
  showRow(ed);
  ed.sayChange("boards_added");
}

/** Along the wall of a unit, on the side with room for one more. */
function beside(floor: Floor, like: Furniture): Partial<Furniture> {
  const a = (like.rotation * Math.PI) / 180;
  const room = floor.rooms.find((r) => pointInPolygon([like.x, like.z], r.points));
  const spots = [NEXT, -NEXT, NEXT * 2, -NEXT * 2].map((s): Vec2 => [like.x + Math.cos(a) * s, like.z + Math.sin(a) * s]);
  const free = (p: Vec2) => (!room || pointInPolygon(p, room.points)) && !floor.furniture.some((f) => energyRole(f.type) && Math.hypot(f.x - p[0], f.z - p[1]) < NEXT * 0.8);
  const [x, z] = spots.find(free) ?? spots.find((p) => !room || pointInPolygon(p, room.points)) ?? [like.x, like.z];
  return { x, z, rotation: like.rotation };
}

const renderTip = (ed: Fp3dEditor, tip: BoardTip) => html`<div class="fp3d-tree-tip">
  <span>${tip.kind === "inside" ? ed.t("boards_tip_inside", { n: tip.n }) : ed.t("boards_tip_channels", { name: tip.name, n: tip.n })}</span>
  <button type="button" class="fp3d-btn" ?disabled=${!ed.isEditor} @click=${() => act(ed, "note_changed", (d) => tip.use(d))}>${ed.t("boards_tip_apply")}</button>
</div>`;

export { hang };
