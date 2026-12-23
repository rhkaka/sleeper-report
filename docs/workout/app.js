import { AREAS, LIFTS, TYPES, byId } from "./lifts.js";
import { figure } from "./figures.js";
import { pick, reshuffle, swap, swapOptions } from "./picker.js";
import { createStore } from "./store.js";

const $ = (s) => document.querySelector(s);
const app = $("#app"), sheet = $("#sheet"), toastEl = $("#toast");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const typeName = (t) => TYPES[t]?.name ?? "Workout";
const typeClass = (t) => (TYPES[t] ? t : "");
// Inside Claude the artifact has a database. Anywhere else, this is a plain web app that saves on the device.
const standalone = !window.claude;
const doneCount = (s) => s.lifts.filter((l) => l.done).length;

let storage;
try { storage = window.localStorage; storage.getItem("x"); } catch { storage = { getItem: () => null, setItem() {} }; }
const store = createStore({
  storage, onChange: () => { store.closeStale(); follow(); render(); },
  use: async () => (window.claude?.use ? window.claude.use("db") : null),
});

/* ---------- words ---------- */

function dayOf(s) { const [y, m, d] = s.date.split("-").map(Number); return new Date(y, m - 1, d); }
function daysAgo(s) { const t = new Date(); return Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - dayOf(s)) / 86400000); }
function when(s) {
  const n = daysAgo(s), d = dayOf(s);
  if (n === 0) return "Today";
  if (n === 1) return "Yesterday";
  const year = d.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year });
}
function lastDone(type) {
  if (!store.ready) return "Checking history";
  const s = store.history.find((h) => h.type === type && doneCount(h));
  if (!s) return "Not done yet";
  const n = daysAgo(s);
  return n < 2 ? when(s) : `${when(s)}, ${n} days ago`;
}

const TICK = `<svg class="tick" viewBox="0 0 18 18" aria-hidden="true"><path d="M2.5 9.5 7 14l8.5-10" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
const BACK = `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M14 3 6 11l8 8" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;
const PLATE = `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#0002"/><circle cx="100" cy="100" r="90" fill="var(--day)"/><circle cx="100" cy="100" r="74" fill="none" stroke="#0003" stroke-width="5"/><path d="M30 76a74 74 0 0 1 58-49" fill="none" stroke="#fff6" stroke-width="4"/><circle cx="100" cy="100" r="42" fill="#0002"/><circle cx="100" cy="100" r="34" fill="#c9c8c4"/><path d="M69 92a32 32 0 0 1 26-24" fill="none" stroke="#fff" stroke-width="4"/><circle cx="100" cy="100" r="14" fill="#171717"/></svg>`;

/* ---------- views ---------- */

const VIEWS = ["workout", "history", "lifts"];
let view = "home", touched = false, shown = "";

function go(next) { touched = true; if (location.hash.slice(1) === (next === "home" ? "" : next)) route(); else location.hash = next === "home" ? "" : next; }
function route() {
  const h = location.hash.slice(1);
  view = VIEWS.includes(h) ? h : "home";
  render();
  scrollTo(0, 0);
}
addEventListener("hashchange", route);

/** Until the person taps something, an open session is what they came back for. */
function follow() { if (!touched && view === "home" && store.open) { touched = true; location.hash = "workout"; } }

function render() {
  if (view === "workout" && !store.open) { view = "home"; if (location.hash) location.hash = ""; }
  const html = { home, workout, history: past, lifts: library }[view]();
  if (html === shown) return;
  // Swap only the cards that changed, so pictures don't flash and the page doesn't jump.
  const draft = document.createElement("template");
  draft.innerHTML = html;
  if (app.dataset.view === view) patch(app, draft.content);
  else app.replaceChildren(draft.content);
  app.dataset.view = view;
  shown = html;
}
function patch(old, fresh) {
  const a = [...old.childNodes], b = [...fresh.childNodes];
  if (a.length !== b.length) return old.replaceChildren(...b);
  a.forEach((x, i) => {
    const y = b[i];
    if (x.isEqualNode(y)) return;
    if (x.nodeType === 1 && x.nodeName === y.nodeName && !x.dataset.whole && x.children.length) {
      for (const { name } of [...x.attributes]) if (!y.hasAttribute(name)) x.removeAttribute(name);
      for (const { name, value } of y.attributes) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
      patch(x, y);
    } else x.replaceWith(y);
  });
}

function notice() {
  if (store.status === "local" && !standalone) return `<p class="note">Saving on this phone only. Your history isn’t backed up to Claude in this view.</p>`;
  if (store.status === "late") return `<p class="note">No connection to your saved history yet. Changes are kept on this phone and sent when it’s back.</p>`;
  return "";
}

function home() {
  const open = store.open;
  return `<div class="home">
    <header><h1>Workout picker</h1><button data-do="go" data-to="history">History</button><button data-do="go" data-to="lifts">Lifts</button></header>
    ${notice()}
    <div class="days">${Object.keys(TYPES).map((t) => `<button class="day ${t}" data-do="start" data-type="${t}" ${store.ready ? "" : "disabled"}>${PLATE}<span class="big">${TYPES[t].name}</span><small>${esc(lastDone(t))}</small></button>`).join("")}</div>
    ${open ? `<button class="resume" data-do="go" data-to="workout"><span>${esc(typeName(open.type))} is open, ${doneCount(open)} of ${open.lifts.length} done</span><b>Resume</b></button>` : ""}
  </div>`;
}

const flipped = new Set(); // lifts showing their finish pose
const card = (l) => {
  const lift = byId[l.lift];
  if (l.done) return `<li class="card done" data-whole="1"><span class="thumb">${figure(l.lift, 0)}</span><div><h2>${TICK}${esc(l.name)}</h2><p class="area">${esc(l.sets)} × ${esc(l.reps)}</p></div><button data-do="tick" data-slot="${l.slot}" aria-label="Undo ${esc(l.name)}">Undo</button></li>`;
  return `<li class="card" data-whole="1">
    ${lift ? `<button class="photo" data-do="flip" data-id="${esc(l.lift)}" aria-pressed="${flipped.has(l.lift)}" aria-label="${esc(l.name)}: show finish position">${figure(l.lift, 0)}${figure(l.lift, 1)}<span>${flipped.has(l.lift) ? "Finish" : "Start"}</span></button>` : ""}
    <div class="info"><div><h2>${esc(l.name)}</h2><p class="area">${esc(AREAS[l.area])}</p></div>
    <p class="dose"><span class="big" style="color:var(--ink)">${esc(l.sets)} × ${esc(l.reps)}</span><span>Rest ${esc(l.rest)}</span></p>
    <p>${esc(lift?.cue)}</p>
    <div class="acts"><button class="btn" data-do="swap" data-slot="${l.slot}">Swap</button><button class="btn go" data-do="tick" data-slot="${l.slot}">${TICK}Done</button></div></div></li>`;
};

function workout() {
  const s = store.open, n = doneCount(s), all = n === s.lifts.length;
  return `<header class="bar ${typeClass(s.type)}"><button data-do="go" data-to="home" aria-label="Back to days">${BACK}</button><h1>${esc(typeName(s.type))}</h1>
      <span class="pips" role="img" aria-label="${n} of ${s.lifts.length} done">${s.lifts.map((l) => `<i class="${l.done ? "on" : ""}"></i>`).join("")}</span>
      <button data-do="shuffle" ${all ? "disabled style='visibility:hidden'" : ""}>Reshuffle</button></header>
    <div>${notice()}</div>
    <div class="wrap"><ol class="cards">${s.lifts.map(card).join("")}</ol></div>
    <div class="foot"><button class="btn ${all ? "go" : ""}" data-do="finish">Finish workout</button></div>`;
}

const top = (title) => `<header class="bar"><button data-do="go" data-to="home" aria-label="Back to days">${BACK}</button><h1>${title}</h1></header><div>${notice()}</div>`;

function past() {
  const list = store.history;
  const body = list.length
    ? `<ul class="rows">${list.map((s) => `<li><button class="row" data-do="open" data-id="${esc(s.id)}"><span class="disc ${typeClass(s.type)}"></span><span><b>${esc(typeName(s.type))}</b><small>${esc(when(s))}</small></span><span>${doneCount(s)} ${s.status === "timed-out" ? "done" : `of ${s.lifts.length}`}</span></button></li>`).join("")}</ul>`
    : `<div class="empty"><h2>${store.ready ? "No workouts yet" : "Checking history"}</h2>${store.ready ? `<p>Finish a workout and it shows up here. The picker uses it to keep the next one different.</p><button class="btn go" data-do="go" data-to="home">Pick a day</button>` : ""}</div>`;
  const backup = standalone ? `<section class="backup"><h2>Backup</h2><p class="lead">Workouts are saved only in this browser on this phone. Clearing it erases them, so save a copy now and then.</p>
    <div class="pair"><button class="btn" data-do="export" ${list.length || store.off.size ? "" : "disabled"}>Save a backup</button><button class="btn" data-do="import">Load a backup</button></div></section>` : "";
  return `${top("History")}<div class="wrap">${body}${backup}</div>`;
}

const equipment = [...new Set(LIFTS.map((l) => l.equipment))];
function library() {
  const off = store.off;
  const chip = (e) => {
    const of = LIFTS.filter((l) => l.equipment === e), on = of.filter((l) => !off.has(l.id)).length;
    return `<button data-do="equipment" data-name="${e}" aria-pressed="${on === of.length ? "true" : on ? "mixed" : "false"}">${e} ${on === of.length ? on : `${on} of ${of.length}`}</button>`;
  };
  return `${top("Lifts")}<div class="wrap">
    <p class="lead">Turn off anything your gym doesn’t have or you’d rather not do. It won’t be picked again. ${LIFTS.length - off.size} of ${LIFTS.length} are on.</p>
    <h2>By equipment</h2><div class="chips">${equipment.map(chip).join("")}</div>
    <h2>By muscle area</h2>
    <div class="areas">${Object.entries(AREAS).map(([a, name]) => `<section><h3>${name}</h3><ul class="rows">${LIFTS.filter((l) => l.area === a).map((l) =>
      `<li><button class="row lift" role="switch" data-do="toggle" data-id="${l.id}" aria-checked="${!off.has(l.id)}"><span class="thumb">${figure(l.id, 0)}</span><span><b>${esc(l.name)}</b><small>${l.equipment}</small></span><span class="sw"></span></button></li>`).join("")}</ul></section>`).join("")}</div></div>`;
}

/* ---------- sheets ---------- */

function openSheet(html) { sheet.innerHTML = `<div class="sheet">${html}</div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); });
let answer = null;
sheet.addEventListener("close", () => { answer?.(null); answer = null; });
/** Shows a question. Resolves to the chosen value, or null if dismissed. */
function ask(title, text, choices) {
  openSheet(`<h2 id="sheet-title">${esc(title)}</h2><p>${esc(text)}</p>${choices.map(([v, label, cls = ""]) => `<button class="btn ${cls}" data-do="answer" data-value="${v}">${esc(label)}</button>`).join("")}`);
  return new Promise((r) => (answer = r));
}
let toastTimer;
function toast(text) { toastEl.textContent = text; toastEl.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("on"), 3200); }

function swapSheet(slot, more = false) {
  const s = store.open, l = s.lifts.find((x) => x.slot === slot);
  const { best, others } = swapOptions({ type: s.type, lifts: s.lifts, slot, history: store.history, off: store.off, now: Date.now() });
  const row = ({ lift, recent }) => `<li><button class="row" data-do="choose" data-slot="${slot}" data-id="${lift.id}"><span class="thumb">${figure(lift.id, 1)}</span><span><b>${esc(lift.name)}</b><small>${lift.equipment}</small>${recent ? ` <small class="mark">done recently</small>` : ""}</span></button></li>`;
  const list = more ? [...best, ...others] : best;
  openSheet(`<div><h2 id="sheet-title">Swap ${esc(l.name)}</h2><p class="area">${esc(AREAS[l.area])}</p></div>
    ${list.length ? `<ul class="rows">${list.map(row).join("")}</ul>` : `<p>No other lift for this muscle area is switched on. You can turn more on under Lifts.</p>`}
    ${!more && others.length ? `<button class="btn" data-do="more" data-slot="${slot}">Show ${others.length} more</button>` : ""}
    <button class="btn" data-do="close">Keep this lift</button>`);
}

function sessionSheet(id, sure = false) {
  const s = store.history.find((x) => x.id === id);
  if (!s) return sheet.close();
  openSheet(`<div><h2 id="sheet-title">${esc(typeName(s.type))}</h2><p class="area">${esc(when(s))}${s.status === "timed-out" ? ". Closed by itself after 12 hours, ticked lifts only" : ""}</p></div>
    <ul class="rows">${s.lifts.map((l) => `<li class="row ${l.done ? "" : "skipped"}"><span class="thumb">${figure(l.lift, 1)}</span><span><b>${l.done ? TICK : ""}${esc(l.name)}</b><small>${l.done ? `${esc(l.sets)} × ${esc(l.reps)}` : "Skipped"}${l.replaced ? `, swapped in for ${esc(byId[l.replaced]?.name ?? "another lift")}` : ""}</small></span></li>`).join("")}</ul>
    ${sure ? `<p>Delete this workout? Its lifts will count as not done. This can’t be undone.</p>` : ""}
    <button class="btn bad" data-do="${sure ? "delete-now" : "delete"}" data-id="${esc(id)}">${sure ? "Yes, delete it" : "Delete workout"}</button>
    <button class="btn" data-do="close">Close</button>`);
  if (sure) sheet.scrollTop = sheet.scrollHeight;
}

/* ---------- actions ---------- */

async function start(type) {
  const open = store.open;
  if (open) {
    if (open.type === type) return go("workout");
    const n = doneCount(open);
    const a = await ask(`${typeName(open.type)} is still open`, n ? `${n} of ${open.lifts.length} lifts are ticked.` : "Nothing is ticked yet.",
      [["resume", `Resume ${typeName(open.type)}`, "go"], ["new", n ? `Finish it and start ${typeName(type)}` : `Discard it and start ${typeName(type)}`]]);
    if (a === "resume") return go("workout");
    if (a !== "new") return;
    if (n) store.finish(open.id); else store.remove(open.id);
  }
  const lifts = pick({ type, history: store.history, off: store.off, now: Date.now() });
  if (!lifts) return toast("A muscle area has no lifts switched on. Check Lifts.");
  touched = true;
  store.start(type, lifts);
  go("workout");
}

async function finish() {
  const s = store.open, n = doneCount(s), left = s.lifts.length - n;
  if (!n) {
    if (await ask("Nothing is ticked", "There is nothing to save yet.", [["stay", "Keep going", "go"], ["drop", "Discard workout", "bad"]]) !== "drop") return;
    store.remove(s.id);
    return go("home");
  }
  if (left && await ask(`${n} of ${s.lifts.length} done`, `The other ${left === 1 ? "lift is" : `${left} are`} saved as skipped and can come up again next time.`,
    [["yes", "Finish workout", "go"], ["no", "Keep going"]]) !== "yes") return;
  store.finish(s.id);
  go("home");
  toast(`${typeName(s.type)} saved, ${n} of ${s.lifts.length} done`);
}

function setOff(off, what) {
  const count = (set, a) => LIFTS.filter((l) => l.area === a && !set.has(l.id)).length;
  const empty = Object.keys(AREAS).filter((a) => !count(off, a));
  if (empty.length) return toast(`${what} has to stay on: ${empty.map((a) => AREAS[a]).join(" and ")} would have no lifts left`);
  const before = store.off;
  const thin = Object.keys(AREAS).find((a) => count(off, a) < 3 && count(off, a) < count(before, a));
  store.setOff(off);
  if (thin) toast(`${AREAS[thin]} is down to ${count(off, thin)}, so lifts there will repeat sooner`);
}

async function saveBackup() {
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  const file = new File([store.backup()], `workouts-${day}.json`, { type: "application/json" });
  // Phones: the share sheet can save to Files. Elsewhere: a download.
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast("Backup saved");
}
const picker = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" });
picker.addEventListener("change", async () => {
  const file = picker.files[0];
  picker.value = "";
  if (!file) return;
  try {
    const n = store.restore(await file.text(), (id) => Object.hasOwn(byId, id));
    toast(n ? `${n} workout${n === 1 ? "" : "s"} loaded` : "Nothing new in that backup");
  } catch { toast("That file isn’t a workout backup"); }
});

const act = {
  export: saveBackup,
  import: () => picker.click(),
  go: (d) => go(d.to),
  start: (d) => start(d.type),
  finish,
  close: () => sheet.close(),
  answer: (d) => { const r = answer; answer = null; sheet.close(); r?.(d.value); },
  flip(d, el) {
    const on = el.getAttribute("aria-pressed") !== "true";
    if (on) flipped.add(d.id); else flipped.delete(d.id);
    el.setAttribute("aria-pressed", on);
    el.querySelector("span").textContent = on ? "Finish" : "Start";
  },
  tick(d) {
    const s = store.open;
    store.setLifts(s.id, s.lifts.map((l) => (l.slot === +d.slot ? { ...l, done: !l.done } : l)));
  },
  shuffle() {
    const s = store.open;
    const lifts = reshuffle({ type: s.type, lifts: s.lifts, history: store.history, off: store.off, now: Date.now() });
    if (!lifts) return toast("A muscle area has no lifts switched on. Check Lifts.");
    store.setLifts(s.id, lifts);
    toast(doneCount(s) ? "New lifts picked. Ticked ones stayed." : "New lifts picked");
  },
  swap: (d) => swapSheet(+d.slot),
  more: (d) => swapSheet(+d.slot, true),
  choose(d) { const s = store.open; if (s) store.setLifts(s.id, swap({ lifts: s.lifts, slot: +d.slot, to: d.id })); sheet.close(); },
  open: (d) => sessionSheet(d.id),
  delete: (d) => sessionSheet(d.id, true),
  "delete-now"(d) { store.remove(d.id); sheet.close(); toast("Workout deleted"); },
  toggle(d) { const off = store.off; if (!off.delete(d.id)) off.add(d.id); setOff(off, byId[d.id].name); },
  equipment(d) {
    const off = store.off, ids = LIFTS.filter((l) => l.equipment === d.name).map((l) => l.id);
    const allOn = ids.every((id) => !off.has(id));
    ids.forEach((id) => (allOn ? off.add(id) : off.delete(id)));
    setOff(off, d.name);
  },
};
document.addEventListener("click", (e) => { const el = e.target.closest("[data-do]"); if (el && !el.disabled) act[el.dataset.do](el.dataset, el); });

const wake = () => { if (document.visibilityState === "visible") { store.closeStale(); store.flush(); shown = ""; render(); } };
document.addEventListener("visibilitychange", wake);
addEventListener("online", wake);
setInterval(wake, 5 * 60000);

if (location.hash) touched = true;
view = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
follow();
render();
store.connect();
if (standalone) navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear saved workouts
