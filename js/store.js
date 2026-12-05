// In-memory app state, loaded from IndexedDB at startup and written through on every change.
import * as db from './db.js';
import { uid, todayKey, addDays, weekday, toMin } from './util.js';

export const DEFAULT_SETTINGS = {
  name: 'Hasnu',
  sleepGoal: 8,
  nudgeTimes: ['10:00', '21:00'],
  theme: 'auto',
  notif: false,
  pomo: { focus: 25, short: 5, long: 15, rounds: 4 },
  favBuiltins: [],
  focusLog: {}, // { 'YYYY-MM-DD': { n, min } }
};

export const HABIT_COLORS = ['#D8A7A0', '#A8B8A0', '#B9B4D6', '#D9C3A0', '#A7BFD0', '#C9A08B', '#C7A3B8'];

export const state = {
  habits: [],
  done: new Set(), // "habitId|YYYY-MM-DD"
  sleep: {}, // date (wake-up day) -> entry
  quotes: [],
  settings: structuredClone(DEFAULT_SETTINGS),
};

const listeners = new Set();
export const onChange = (fn) => listeners.add(fn);
const emit = () => listeners.forEach((fn) => fn());

export async function load() {
  const [habits, logs, sleep, quotes, kv] = await Promise.all(['habits', 'logs', 'sleep', 'quotes', 'kv'].map(db.getAll));
  state.habits = habits.sort((a, b) => a.order - b.order);
  state.done = new Set(logs.map((l) => l.id));
  state.sleep = Object.fromEntries(sleep.map((s) => [s.date, s]));
  state.quotes = quotes.sort((a, b) => a.createdAt - b.createdAt);
  const saved = kv.find((x) => x.key === 'settings')?.value || {};
  state.settings = {
    ...structuredClone(DEFAULT_SETTINGS),
    ...saved,
    pomo: { ...DEFAULT_SETTINGS.pomo, ...(saved.pomo || {}) },
  };
}

// ---------- Settings ----------
export async function saveSettings(patch, { silent = false } = {}) {
  Object.assign(state.settings, patch);
  await db.put('kv', { key: 'settings', value: structuredClone(state.settings) });
  if (!silent) emit();
}

// ---------- Habits ----------
export const activeHabits = () => state.habits.filter((h) => !h.archived);
export const archivedHabits = () => state.habits.filter((h) => h.archived);
export const isDone = (hid, k) => state.done.has(`${hid}|${k}`);
export const isScheduled = (h, k) => h.days.includes(weekday(k));
// "Due" = scheduled on that weekday and the habit existed (or was backfilled) then.
export const isDue = (h, k) => isScheduled(h, k) && (k >= h.createdAt || isDone(h.id, k));

export async function toggle(hid, k) {
  const id = `${hid}|${k}`;
  if (state.done.has(id)) {
    state.done.delete(id);
    await db.del('logs', id);
  } else {
    state.done.add(id);
    await db.put('logs', { id, habitId: hid, date: k });
  }
  emit();
}

export async function saveHabit(data) {
  let h;
  if (data.id) {
    h = state.habits.find((x) => x.id === data.id);
    Object.assign(h, data);
  } else {
    h = { archived: false, createdAt: todayKey(), order: state.habits.length, ...data, id: uid() };
    state.habits.push(h);
  }
  await db.put('habits', h);
  emit();
  return h;
}

export async function setArchived(id, archived) {
  const h = state.habits.find((x) => x.id === id);
  h.archived = archived;
  await db.put('habits', h);
  emit();
}

export async function deleteHabit(id) {
  state.habits = state.habits.filter((h) => h.id !== id);
  for (const key of [...state.done]) if (key.startsWith(id + '|')) state.done.delete(key);
  await db.del('habits', id);
  await db.delWhere('logs', (l) => l.habitId === id);
  emit();
}

export async function moveHabit(id, dir) {
  const list = activeHabits();
  const i = list.findIndex((h) => h.id === id);
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  const ordered = [...list, ...archivedHabits()];
  ordered.forEach((h, idx) => (h.order = idx));
  state.habits = ordered;
  await db.putMany('habits', ordered);
  emit();
}

// Consecutive scheduled days completed, ending today (or yesterday if today is still open).
export function streak(h, upTo = todayKey()) {
  let k = upTo;
  if (isDue(h, k) && !isDone(h.id, k)) k = addDays(k, -1);
  let n = 0;
  for (let i = 0; i < 730; i++) {
    if (k < h.createdAt && !isDone(h.id, k)) break;
    if (isScheduled(h, k)) {
      if (isDone(h.id, k)) n++;
      else break;
    }
    k = addDays(k, -1);
  }
  return n;
}

export function bestStreak(h) {
  let best = 0, cur = 0;
  let k = h.createdAt;
  const first = [...state.done].filter((x) => x.startsWith(h.id + '|')).map((x) => x.split('|')[1]).sort()[0];
  if (first && first < k) k = first;
  const end = todayKey();
  while (k <= end) {
    if (isScheduled(h, k)) {
      if (isDone(h.id, k)) best = Math.max(best, ++cur);
      else if (k !== end) cur = 0;
    }
    k = addDays(k, 1);
  }
  return best;
}

// ---------- Sleep ----------
export const sleepMins = (e) => (toMin(e.wake) - toMin(e.bed) + 1440) % 1440;
// Bedtime on a continuous scale: 21:00 -> 1260, 00:30 -> 1470 (so averaging works across midnight).
export const bedScale = (e) => {
  const m = toMin(e.bed);
  return m < 12 * 60 ? m + 1440 : m;
};

export async function saveSleep(entry) {
  state.sleep[entry.date] = entry;
  await db.put('sleep', entry);
  emit();
}
export async function deleteSleep(date) {
  delete state.sleep[date];
  await db.del('sleep', date);
  emit();
}

// ---------- Quotes ----------
export async function saveQuote(q) {
  if (q.id) {
    const cur = state.quotes.find((x) => x.id === q.id);
    Object.assign(cur, q);
    await db.put('quotes', cur);
  } else {
    const nq = { fav: false, createdAt: Date.now(), ...q, id: uid() };
    state.quotes.push(nq);
    await db.put('quotes', nq);
  }
  emit();
}
export async function deleteQuote(id) {
  state.quotes = state.quotes.filter((q) => q.id !== id);
  await db.del('quotes', id);
  emit();
}
export async function toggleFavBuiltin(i) {
  const favs = new Set(state.settings.favBuiltins);
  favs.has(i) ? favs.delete(i) : favs.add(i);
  await saveSettings({ favBuiltins: [...favs] });
}

// ---------- Focus ----------
export async function logFocusSession(minutes) {
  const k = todayKey();
  const log = { ...state.settings.focusLog };
  const cur = log[k] || { n: 0, min: 0 };
  log[k] = { n: cur.n + 1, min: cur.min + minutes };
  await saveSettings({ focusLog: log }, { silent: true });
}

// ---------- Backup ----------
export function exportData() {
  return {
    app: 'hansus-habits',
    version: 1,
    exportedAt: new Date().toISOString(),
    habits: state.habits,
    logs: [...state.done].map((id) => {
      const [habitId, date] = id.split('|');
      return { id, habitId, date };
    }),
    sleep: Object.values(state.sleep),
    quotes: state.quotes,
    settings: state.settings,
  };
}

export async function importData(data) {
  if (!data || data.app !== 'hansus-habits') throw new Error('This file is not a Hasnu’s Habits backup.');
  await wipe({ reload: false });
  await db.putMany('habits', data.habits || []);
  await db.putMany('logs', data.logs || []);
  await db.putMany('sleep', data.sleep || []);
  await db.putMany('quotes', data.quotes || []);
  await db.put('kv', { key: 'settings', value: data.settings || DEFAULT_SETTINGS });
  await load();
  emit();
}

export async function wipe({ reload = true } = {}) {
  await Promise.all(db.STORE_NAMES.map(db.clear));
  if (reload) {
    await load();
    emit();
  }
}

// ---------- Demo data (open the app with ?seed=1) ----------
export async function seed() {
  if (state.habits.length && !location.search.includes('seed=force')) return;
  const today = todayKey();
  const start = addDays(today, -27);
  const defs = [
    ['Drink 2L water', '💧', 0, [0, 1, 2, 3, 4, 5, 6], 0.85, 0.7],
    ['Read 20 minutes', '📖', 2, [0, 1, 2, 3, 4, 5, 6], 0.6, 0.35],
    ['Move my body', '🧘', 1, [0, 2, 4], 0.75, 0.75],
    ['Skincare', '🌙', 6, [0, 1, 2, 3, 4, 5, 6], 0.9, 0.85],
    ['Journal', '✍️', 3, [0, 1, 2, 3, 4, 5, 6], 0.35, 0.3],
  ];
  const habits = defs.map(([name, emoji, c, days], i) => ({
    id: uid(), name, emoji, color: HABIT_COLORS[c], days, createdAt: start, order: i, archived: false,
  }));
  const logs = [];
  for (let k = start; k < today; k = addDays(k, 1)) {
    const weekend = weekday(k) >= 5;
    habits.forEach((h, i) => {
      if (!h.days.includes(weekday(k))) return;
      if (Math.random() < (weekend ? defs[i][5] : defs[i][4])) logs.push({ id: `${h.id}|${k}`, habitId: h.id, date: k });
    });
  }
  const sleep = [];
  const focusLog = {};
  for (let k = addDays(today, -21); k <= today; k = addDays(k, 1)) {
    const weekend = weekday(k) >= 5;
    const bed = 22 * 60 + 45 + Math.round((Math.random() * 90 + (weekend ? 60 : 0)) / 5) * 5;
    const dur = 6 * 60 + Math.round((Math.random() * 150 + (weekend ? 40 : 0)) / 5) * 5;
    const f = (m) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    if (Math.random() < 0.85) sleep.push({ date: k, bed: f(bed), wake: f(bed + dur), quality: 2 + Math.floor(Math.random() * 4), note: '' });
    if (!weekend && Math.random() < 0.7) {
      const n = 1 + Math.floor(Math.random() * 4);
      focusLog[k] = { n, min: n * 25 };
    }
  }
  await db.putMany('habits', habits);
  await db.putMany('logs', logs);
  await db.putMany('sleep', sleep);
  await saveSettings({ focusLog }, { silent: true });
  await load();
  emit();
}
