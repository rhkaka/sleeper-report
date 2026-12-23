// Chooses lifts. Pure functions: no screen, storage or clock access.
//
// history: finished sessions, any order: [{ type, startedAt, lifts: [{ lift, done }] }]
// Only lifts with done === true count as done.

import { LIFTS, TYPES, byId, dose } from "./lifts.js";
import { hasFigure } from "./figures.js";

const DAY = 86400000;
const MAX_SAME_EQUIPMENT = 2;

const doneIn = (s) => s.lifts.filter((l) => l.done).map((l) => l.lift);

/** What the rules need to know about the past. */
export function look(history, type, now) {
  const past = history.filter((s) => s.lifts.some((l) => l.done)).sort((a, b) => b.startedAt - a.startedAt);
  const same = past.filter((s) => s.type === type);
  const lastDone = {};
  for (const s of past) for (const id of doneIn(s)) lastDone[id] ??= s.startedAt;
  return {
    now, lastDone,
    last: new Set(same.slice(0, 1).flatMap(doneIn)),
    lastTwo: new Set(same.slice(0, 2).flatMap(doneIn)),
  };
}

/**
 * Options for one slot, split by how far the rules had to be relaxed.
 * Order of relaxing: rule 5 (equipment), 4 (seven days), then 3 (last two
 * sessions, giving up the older one first). Rules 1 and 2 always hold.
 */
export function options({ type, slot, off = new Set(), inSession, exclude = new Set(), seen }) {
  const areas = TYPES[type].slots[slot];
  const taken = new Set(inSession);
  const base = LIFTS.filter((l) =>
    areas.includes(l.area) && hasFigure(l.id) && !off.has(l.id) && !taken.has(l.id) && !exclude.has(l.id));

  const count = {};
  for (const id of taken) count[byId[id].equipment] = (count[byId[id].equipment] ?? 0) + 1;
  const equipmentOk = (l) => (count[l.equipment] ?? 0) < MAX_SAME_EQUIPMENT;
  const weekOk = (l) => !(seen.now - (seen.lastDone[l.id] ?? -Infinity) < 7 * DAY);
  const twoOk = (l) => !seen.lastTwo.has(l.id);
  const lastOk = (l) => !seen.last.has(l.id);

  const levels = [
    (l) => twoOk(l) && weekOk(l) && equipmentOk(l),
    (l) => twoOk(l) && weekOk(l),
    twoOk,
    lastOk,
    () => true,
  ];
  const level = levels.findIndex((ok) => base.some(ok));
  const pool = level < 0 ? [] : base.filter(levels[level]);
  return {
    level, pool,
    rest: base.filter((l) => !pool.includes(l)),
    recent: (l) => !weekOk(l) || !twoOk(l),
  };
}

const daysSince = (l, seen) => Math.min(60, Math.max(1, (seen.now - (seen.lastDone[l.id] ?? -Infinity)) / DAY));

/** Random, weighted by days since the lift was last done. Never done counts as 60 days. */
function draw(pool, seen, random) {
  const w = pool.map((l) => daysSince(l, seen));
  let r = random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((r -= w[i]) < 0) return pool[i];
  return pool[pool.length - 1];
}

const entry = (lift, slot, replaced = null) => ({
  slot, lift: lift.id, name: lift.name, area: lift.area, ...dose(lift, slot), done: false, replaced,
});

/** Six new lifts, or null if a slot has no active lift at all. */
export function pick({ type, history, off, now, random = Math.random }) {
  return fill({ type, history, off, now, random, keep: [], avoid: new Set() });
}

/** New lifts for every slot that is not ticked. Ticked lifts are returned untouched. */
export function reshuffle({ type, lifts, history, off, now, random = Math.random }) {
  const avoid = new Set(lifts.filter((l) => !l.done).map((l) => l.lift));
  return fill({ type, history, off, now, random, keep: lifts.filter((l) => l.done), avoid });
}

function fill({ type, history, off, now, random, keep, avoid }) {
  const seen = look(history, type, now);
  const out = [...keep];
  for (let slot = 0; slot < TYPES[type].slots.length; slot++) {
    if (keep.some((l) => l.slot === slot)) continue;
    const ask = { type, slot, off, seen, inSession: out.map((l) => l.lift) };
    // A reshuffle avoids what is on screen, unless that would bring back a recent lift.
    const plain = options(ask);
    const fresh = options({ ...ask, exclude: avoid });
    const { pool } = fresh.level >= 0 && (fresh.level <= 2 || fresh.level <= plain.level) ? fresh : plain;
    if (!pool.length) return null;
    out.push(entry(draw(pool, seen, random), slot));
  }
  return out.sort((a, b) => a.slot - b.slot);
}

/** Choices to replace one lift: best first, each marked if done recently. */
export function swapOptions({ type, lifts, slot, history, off, now }) {
  const seen = look(history, type, now);
  const current = lifts.find((l) => l.slot === slot).lift;
  const o = options({
    type, slot, off, seen, exclude: new Set([current]),
    inSession: lifts.filter((l) => l.slot !== slot).map((l) => l.lift),
  });
  const show = (list) => list
    .sort((a, b) => daysSince(b, seen) - daysSince(a, seen))
    .map((l) => ({ lift: l, recent: o.recent(l) }));
  return { best: show(o.pool), others: show(o.rest) };
}

export function swap({ lifts, slot, to }) {
  return lifts.map((l) => (l.slot === slot && !l.done ? entry(byId[to], slot, l.lift) : l));
}
