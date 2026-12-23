// Sessions and settings. Every change is saved on this device at once, then
// copied to the artifact's database, so ticks survive a closed app or bad signal.
//
// status: "loading" (database not heard from yet) | "synced" | "late" (no answer
//         in 10 s, still trying) | "local" (no database here: this device only)

const KEY = "workout-picker-v1";
const STALE = 12 * 3600000;
const WINDOW = 1000;
const clone = (x) => JSON.parse(JSON.stringify(x));

export function createStore({ use, storage, clock = Date.now, onChange = () => {}, timeout = 10000, retry = 5000 }) {
  let data = { sessions: {}, settings: { off: [], updatedAt: 0 }, dirty: {}, known: false };
  try { data = { ...data, ...JSON.parse(storage.getItem(KEY)) }; } catch {}
  let status = "loading", db = null, flushing = false, timer = null, heard = new Set();

  const keep = () => { try { storage.setItem(KEY, JSON.stringify(data)); } catch {} };
  const changed = () => { keep(); onChange(); };
  const setStatus = (s) => { if (status !== s) { status = s; onChange(); } };

  const get = (path) => path === "settings/lifts" ? data.settings : data.sessions[path.slice(9)];
  const mark = (path) => { data.dirty[path] = (data.dirty[path] ?? 0) + 1; changed(); flush(); };

  async function flush() {
    // Wait for the first full read, so an old copy here never overwrites a newer one there.
    if (!db || flushing || heard.size < 2) return;
    flushing = true;
    clearTimeout(timer);
    try {
      let path;
      while ((path = Object.keys(data.dirty)[0])) {
        const mark = data.dirty[path], body = get(path), ref = db.doc(path);
        await Promise.race([
          body ? ref.set(clone(body)) : ref.delete(),
          new Promise((_, no) => setTimeout(() => no(new Error("slow")), 15000)),
        ]);
        if (data.dirty[path] === mark) delete data.dirty[path];
        keep();
      }
      setStatus("synced");
    } catch {
      setStatus("late");
      timer = setTimeout(flush, retry);
    } finally { flushing = false; }
  }

  function takeSessions(snap) {
    for (const d of snap.docs) {
      const path = "sessions/" + d.id, mine = data.sessions[d.id], theirs = d.data();
      if (!theirs || !Array.isArray(theirs.lifts)) continue;
      if (path in data.dirty && (!mine || mine.updatedAt >= theirs.updatedAt)) continue;
      if (mine && mine.updatedAt > theirs.updatedAt) continue;
      data.sessions[d.id] = clone(theirs);
      delete data.dirty[path];
    }
    if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites && snap.docs.length < WINDOW) {
      const there = new Set(snap.docs.map((d) => d.id));
      for (const id of Object.keys(data.sessions))
        if (!there.has(id) && !("sessions/" + id in data.dirty)) delete data.sessions[id];
    }
  }

  async function connect() {
    const wait = setTimeout(() => setStatus("late"), timeout);
    try { db = await use(); } catch { db = null; }
    if (!db) { clearTimeout(wait); data.known = true; return setStatus("local"); }
    const answered = (name, snap) => {
      if (!snap.metadata.fromCache) {
        heard.add(name);
        if (heard.size === 2) { clearTimeout(wait); data.known = true; status = "synced"; }
      }
      changed();
      flush();
    };
    const failed = () => { clearTimeout(wait); db = null; setStatus("local"); };
    db.collection("sessions").orderBy("startedAt", "desc").limit(WINDOW)
      .onSnapshot((s) => { takeSessions(s); answered("sessions", s); }, failed);
    db.doc("settings/lifts").onSnapshot((s) => {
      const theirs = s.exists && s.data();
      if (theirs && Array.isArray(theirs.off) && theirs.updatedAt > data.settings.updatedAt) {
        data.settings = clone(theirs);
        delete data.dirty["settings/lifts"];
      }
      answered("settings", s);
    }, failed);
  }

  const all = () => Object.entries(data.sessions).map(([id, s]) => ({ id, ...s })).sort((a, b) => b.startedAt - a.startedAt);

  const store = {
    connect, flush,
    get status() { return status; },
    /** False only on a new device whose history has not arrived yet. */
    get ready() { return data.known || status !== "loading"; },
    get off() { return new Set(data.settings.off); },
    get open() { return all().find((s) => s.status === "open") ?? null; },
    get history() { return all().filter((s) => s.status !== "open"); },

    start(type, lifts) {
      const now = clock(), d = new Date(now);
      const id = now.toString(36) + "-" + Math.random().toString(36).slice(2, 8);
      const date = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
      data.sessions[id] = { type, status: "open", date, startedAt: now, updatedAt: now, lifts: clone(lifts) };
      mark("sessions/" + id);
      return id;
    },
    setLifts(id, lifts) {
      const s = data.sessions[id];
      if (s?.status !== "open") return;
      data.sessions[id] = { ...s, lifts: clone(lifts), updatedAt: clock() };
      mark("sessions/" + id);
    },
    /** Saves ticked lifts as completed and the rest as skipped. */
    finish(id) {
      const s = data.sessions[id];
      if (s?.status !== "open") return;
      data.sessions[id] = { ...s, status: "finished", endedAt: clock(), updatedAt: clock() };
      mark("sessions/" + id);
    },
    remove(id) { delete data.sessions[id]; mark("sessions/" + id); },
    setOff(ids) { data.settings = { off: [...ids].sort(), updatedAt: clock() }; mark("settings/lifts"); },

    /** Everything saved, as text for a backup file. */
    backup() { return JSON.stringify({ app: "workout-picker", version: 1, sessions: data.sessions, settings: data.settings }, null, 1); },
    /**
     * Adds a backup's workouts to what is here; where both have one, the newer wins.
     * Returns how many workouts were added or updated. Throws if it isn't a backup.
     */
    restore(text, isLift) {
      const b = JSON.parse(text);
      if (b?.app !== "workout-picker" || !b.sessions || typeof b.sessions !== "object") throw new Error("not a backup");
      const num = Number.isFinite;
      const good = ([id, s]) => /^[\w-]{1,64}$/.test(id) && s && ["open", "finished", "timed-out"].includes(s.status)
        && typeof s.type === "string" && /^\d{4}-\d\d-\d\d$/.test(s.date) && num(s.startedAt) && num(s.updatedAt)
        && Array.isArray(s.lifts) && s.lifts.length && s.lifts.every((l) => l && Number.isInteger(l.slot) && isLift(l.lift));
      let n = 0;
      for (const [id, s] of Object.entries(b.sessions).filter(good)) {
        if (data.sessions[id]?.updatedAt >= s.updatedAt) continue;
        data.sessions[id] = s; n++;
        mark("sessions/" + id);
      }
      const set = b.settings;
      if (Array.isArray(set?.off) && num(set.updatedAt) && set.updatedAt > data.settings.updatedAt) {
        data.settings = { off: set.off.filter(isLift), updatedAt: set.updatedAt };
        mark("settings/lifts");
      }
      return n;
    },

    /** Closes sessions open for 12 hours, and any older one left open on another device. */
    closeStale() {
      if (status === "loading") return;
      all().filter((s) => s.status === "open").forEach((s, i) => {
        if (i === 0 && clock() - s.startedAt < STALE) return;
        const lifts = s.lifts.filter((l) => l.done);
        if (!lifts.length) return store.remove(s.id);
        const { id, ...rest } = s;
        // +1 rather than now: a real change made on another device still wins.
        data.sessions[id] = { ...rest, lifts, status: "timed-out", updatedAt: s.updatedAt + 1 };
        mark("sessions/" + id);
      });
    },
  };
  return store;
}
