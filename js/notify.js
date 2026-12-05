// Notifications without a server: permission, Home Screen badge, in-app nudges,
// and best-effort local notifications while the app is still running in the background.
import { state, activeHabits, isDue, isDone, saveSettings } from './store.js';
import { todayKey, nowMin, toMin, esc } from './util.js';
import { icon } from './ui.js';

export const supported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const permission = () => (supported() ? Notification.permission : 'unsupported');

export async function enable() {
  if (!supported()) return 'unsupported';
  const p = await Notification.requestPermission();
  await saveSettings({ notif: p === 'granted' });
  if (p === 'granted') show('Reminders are on', 'I’ll nudge you when habits are waiting.', 'welcome');
  return p;
}

export async function show(title, body, tag = 'hh') {
  if (!state.settings.notif || permission() !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
    return true;
  } catch {
    try {
      new Notification(title, { body, tag });
      return true;
    } catch {
      return false;
    }
  }
}

export const pendingToday = () => {
  const k = todayKey();
  return activeHabits().filter((h) => isDue(h, k) && !isDone(h.id, k));
};

export function updateBadge() {
  if (!('setAppBadge' in navigator)) return;
  const n = pendingToday().length;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}

// ---- Nudge slots (the reminder times set in Settings) ----
const NUDGE_KEY = 'hh-nudge';
function nudgeState() {
  const k = todayKey();
  let s;
  try { s = JSON.parse(localStorage.getItem(NUDGE_KEY)); } catch {}
  if (!s || s.date !== k) s = { date: k, dismissed: [], notified: [] };
  return s;
}
const saveNudge = (s) => localStorage.setItem(NUDGE_KEY, JSON.stringify(s));

// Latest reminder time that has passed today, or null.
function currentSlot() {
  const now = nowMin();
  const passed = (state.settings.nudgeTimes || []).filter((t) => toMin(t) <= now).sort();
  return passed.length ? passed[passed.length - 1] : null;
}

export function renderBanner() {
  const el = document.getElementById('banner');
  const slot = currentSlot();
  const pending = pendingToday();
  const ns = nudgeState();
  const route = location.hash.replace('#/', '') || 'today';
  if (!slot || !pending.length || ns.dismissed.includes(slot) || route === 'today') {
    el.innerHTML = '';
    return;
  }
  const names = pending.slice(0, 3).map((h) => esc(h.name)).join(', ') + (pending.length > 3 ? '…' : '');
  el.innerHTML = `<div class="banner">
    <span class="banner-ico">${icon('bell', 18)}</span>
    <a href="#/today" class="banner-text"><b>${pending.length} habit${pending.length > 1 ? 's' : ''} waiting</b><span>${names}</span></a>
    <button class="icon-btn sm" aria-label="Dismiss" data-dismiss>${icon('close', 16)}</button>
  </div>`;
  el.querySelector('[data-dismiss]').onclick = () => {
    ns.dismissed.push(slot);
    saveNudge(ns);
    el.innerHTML = '';
  };
}

function tick() {
  updateBadge();
  renderBanner();
  const slot = currentSlot();
  if (!slot || !document.hidden) return;
  const ns = nudgeState();
  const pending = pendingToday();
  if (pending.length && !ns.notified.includes(slot)) {
    ns.notified.push(slot);
    saveNudge(ns);
    show(
      `${pending.length} habit${pending.length > 1 ? 's' : ''} left today`,
      pending.map((h) => `${h.emoji || '•'} ${h.name}`).join('  ·  '),
      'nudge'
    );
  }
}

export function startNudges() {
  tick();
  setInterval(tick, 30_000);
  document.addEventListener('visibilitychange', tick);
}
