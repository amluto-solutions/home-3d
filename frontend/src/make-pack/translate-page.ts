// translate.html: a page of its own to translate on, next to the pack in the ZIP file of "Start a language pack". Every
// English text with its note and a field under it; it works from the disk without internet, keeps what is typed in the
// browser and saves a strings.json that is a valid pack file at any time. JSON has to be written by nobody.

import { directionOf } from "../text-direction.ts";
import { hasWords, openKeys, type Table } from "./language-work.ts";
import { noteOf } from "./text-notes.ts";

/** The texts of the page itself, in the language of whoever translates. */
export const PAGE_TEXTS = ["title", "hint", "search", "todo", "done", "all", "more", "save", "open", "same", "count", "missing", "extra", "none", "saved", "wrong_file"] as const;

export interface TranslatePage {
  /** The pack: what is typed is kept under its id. */
  id: string;
  language: string;
  /** The language's name, for the title. */
  name: string;
  english: Table;
  now: Table;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** The language of the page's own texts. */
  shown: string;
}

/** JSON inside a script element: "</script>" in a text must not end it. */
const inScript = (data: unknown): string => JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const escape = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// The page's script. Kept in plain old JavaScript: it is written into the file as it stands here.
const SCRIPT = String.raw`
(function () {
  var D = JSON.parse(document.getElementById("data").textContent), T = D.t, KEEP = "home3d.translate." + D.id;
  var typed = {}, filter = "todo", most = 40, dirty = false;
  var $ = function (id) { return document.getElementById(id); };
  try { typed = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch (e) { typed = {}; }
  function keep() { try { localStorage.setItem(KEEP, JSON.stringify(typed)); } catch (e) { dirty = true; } }
  function holes(s) { return (s.match(/\{[A-Za-z0-9_]+\}/g) || []).filter(function (h, i, a) { return a.indexOf(h) === i; }); }
  function text(r) { return r[0] in typed ? typed[r[0]] : r[3]; }
  function done(r) { return r[0] in typed ? typed[r[0]] !== "" : r[3] !== r[1]; }
  function fault(r) {
    var now = text(r); if (!now) return "";
    var ours = holes(r[1]), theirs = holes(now);
    var gone = ours.filter(function (h) { return theirs.indexOf(h) < 0; }), more = theirs.filter(function (h) { return ours.indexOf(h) < 0; });
    return (gone.length ? T.missing.replace("{list}", gone.join(" ")) + " " : "") + (more.length ? T.extra.replace("{list}", more.join(" ")) : "");
  }
  function count() {
    var n = D.rows.filter(done).length;
    $("count").textContent = T.count.replace("{n}", n.toLocaleString(D.shown)).replace("{m}", D.rows.length.toLocaleString(D.shown));
    $("bar").value = n; $("bar").max = D.rows.length;
  }
  function el(tag, cls, words) { var e = document.createElement(tag); if (cls) e.className = cls; if (words) e.textContent = words; return e; }
  function row(r) {
    var box = el("li", "row"), id = "f-" + r[0], label = el("label", "en", r[1]), note = el("p", "note", r[2]), field = el("textarea"), warn = el("p", "warn"), same = el("button", "same", T.same);
    label.htmlFor = id; label.lang = "en"; label.dir = "ltr"; note.id = id + "-n"; note.lang = "en"; note.dir = "ltr"; warn.id = id + "-w"; warn.setAttribute("role", "status");
    note.appendChild(el("code", "", r[0]));
    field.id = id; field.lang = D.language; field.dir = D.dir; field.rows = r[1].length > 70 ? 3 : 1; field.setAttribute("aria-describedby", note.id + " " + warn.id);
    field.value = done(r) ? text(r) : "";
    same.type = "button";
    function look() { warn.textContent = fault(r); box.classList.toggle("ok", done(r) && !warn.textContent); }
    field.oninput = function () { if (field.value.trim()) typed[r[0]] = field.value.trim(); else if (r[3] === r[1]) delete typed[r[0]]; else typed[r[0]] = ""; dirty = true; $("said").textContent = ""; keep(); look(); count(); };
    same.onclick = function () { field.value = r[1]; field.oninput(); field.focus(); };
    box.append(label, note, field, same, warn); look();
    return box;
  }
  function draw() {
    var q = $("search").value.trim().toLowerCase();
    var rows = D.rows.filter(function (r) { return (filter === "all" || (filter === "done") === done(r)) && (!q || (r[0] + " " + r[1] + " " + text(r) + " " + r[2]).toLowerCase().indexOf(q) >= 0); });
    var list = $("list"); list.textContent = "";
    rows.slice(0, most).forEach(function (r) { list.appendChild(row(r)); });
    $("more").hidden = rows.length <= most; $("none").hidden = rows.length > 0;
    ["todo", "done", "all"].forEach(function (f) { $("show-" + f).setAttribute("aria-pressed", String(f === filter)); });
  }
  ["todo", "done", "all"].forEach(function (f) { $("show-" + f).onclick = function () { filter = f; most = 40; draw(); }; });
  $("search").oninput = function () { most = 40; draw(); };
  $("more").onclick = function () { var n = most; most += 40; draw(); var next = $("list").children[n]; if (next) next.querySelector("textarea").focus(); };
  $("save").onclick = function () {
    var out = {}, first = [], rest = [];
    // what is still open comes first; it stays English, so the file is a valid pack at any time
    D.rows.forEach(function (r) { (done(r) ? rest : first).push(r); });
    first.concat(rest).forEach(function (r) { out[r[0]] = (done(r) && text(r)) || r[1]; });
    Object.keys(D.rest).forEach(function (k) { out[k] = D.rest[k]; });
    var url = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2) + "\n"], { type: "application/json" })), a = el("a");
    a.href = url; a.download = "strings.json"; a.click(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    dirty = false; $("said").textContent = T.saved;
  };
  $("open").onchange = function () {
    var file = $("open").files[0]; $("open").value = "";
    if (file) file.text().then(function (s) {
      var data = JSON.parse(s); if (!data || typeof data !== "object") throw 0;
      D.rows.forEach(function (r) { var v = data[r[0]]; if (typeof v === "string" && v && v !== r[1] && v !== r[3]) typed[r[0]] = v; });
      keep(); count(); draw(); $("said").textContent = "";
    }).catch(function () { $("said").textContent = T.wrong_file; });
  };
  window.onbeforeunload = function (e) { if (dirty) { e.preventDefault(); return ""; } };
  count(); draw();
})();
`;

const CSS = `
:root{color-scheme:light dark;--bg:#f5f6f8;--card:#fff;--text:#16202c;--muted:#56616f;--line:#d3d9e1;--accent:#0b62b0;--warn:#a32a00}
@media (prefers-color-scheme:dark){:root{--bg:#0d1420;--card:#151f2e;--text:#e8eef6;--muted:#a3b0c0;--line:#2c3a4e;--accent:#7cc0ff;--warn:#ffb08a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,sans-serif}
header{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);z-index:1}
header>div,main{max-width:820px;margin:0 auto;padding:12px 16px}h1{font-size:20px;margin:0 0 4px}.hint{margin:0 0 8px;color:var(--muted);font-size:14px}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}progress{width:100%;height:8px;accent-color:var(--accent)}
button,.file,input[type=search]{font:inherit;color:var(--text);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:6px 12px;min-height:40px}
button,.file{cursor:pointer}button[aria-pressed=true]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}.main{background:var(--accent);border-color:var(--accent);color:var(--card)}
input[type=search]{flex:1;min-width:160px}.file input{position:absolute;opacity:0;width:1px;height:1px}
:focus-visible,.file:focus-within{outline:2px solid var(--accent);outline-offset:2px}
ul{list-style:none;margin:0;padding:0;display:grid;gap:12px}.row{background:var(--card);border:1px solid var(--line);border-inline-start-width:4px;border-radius:10px;padding:12px 14px;display:grid;grid-template-columns:1fr auto;gap:4px 10px;align-items:start}
.row.ok{border-inline-start-color:var(--accent)}.en{font-weight:600;grid-column:1/-1;white-space:pre-wrap}.note{grid-column:1/-1;margin:0;color:var(--muted);font-size:14px}.note code{margin-inline-start:8px;opacity:.75;overflow-wrap:anywhere}
textarea{width:100%;font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px 10px;resize:vertical;field-sizing:content;min-height:42px}
.same{font-size:14px}.warn{grid-column:1/-1;margin:0;color:var(--warn);font-size:14px}.warn:empty{display:none}#more{margin:16px auto;display:block}#more[hidden],#none[hidden]{display:none}
@media (max-width:560px){.row{grid-template-columns:1fr}.same{justify-self:start}}
`;

/** The page as one HTML file. */
export function translatePage(p: TranslatePage): string {
  const texts = Object.fromEntries(PAGE_TEXTS.map((k) => [k, p.t(`mp_page_${k}`)]));
  const keys = openKeys(p.english);
  const words = keys.filter((k) => hasWords(p.english[k]!));
  const rest = Object.fromEntries(keys.filter((k) => !hasWords(p.english[k]!)).map((k) => [k, p.now[k] ?? p.english[k]!]));
  const data = { id: p.id, language: p.language, dir: directionOf(p.language), shown: p.shown, t: texts, rest, rows: words.map((k) => [k, p.english[k], noteOf(k, p.english[k]!), p.now[k] ?? p.english[k]]) };
  const title = escape(p.t("mp_page_title", { language: p.name }));
  const button = (f: string): string => `<button type="button" id="show-${f}" aria-pressed="false">${escape(texts[f]!)}</button>`;
  return `<!doctype html>
<html lang="${escape(p.shown)}" dir="${directionOf(p.shown)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${CSS}</style>
</head>
<body>
<header><div>
<h1>${title}</h1>
<p class="hint">${escape(texts.hint!)}</p>
<div class="bar"><span id="count" role="status"></span><progress id="bar" aria-labelledby="count"></progress></div>
<div class="bar" style="margin-top:8px"><input type="search" id="search" placeholder="${escape(texts.search!)}" aria-label="${escape(texts.search!)}">${["todo", "done", "all"].map(button).join("")}
<button type="button" id="save" class="main">${escape(texts.save!)}</button><label class="file">${escape(texts.open!)}<input type="file" id="open" accept=".json"></label><span id="said" role="status"></span></div>
</div></header>
<main><ul id="list"></ul><p id="none" hidden>${escape(texts.none!)}</p><button type="button" id="more">${escape(texts.more!)}</button></main>
<script type="application/json" id="data">${inScript(data)}</script>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
