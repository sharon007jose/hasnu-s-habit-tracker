// Timestamp-based Pomodoro engine. Survives backgrounding, reloads and tab switches.
import { state, logFocusSession } from './store.js';
import { show } from './notify.js';
import { toast } from './ui.js';

const KEY = 'hh-pomo';
export const PHASES = { focus: 'Focus', short: 'Short break', long: 'Long break' };

let s = load();
let viewListener = null;
let audioCtx = null;

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && v.phase) return v;
  } catch {}
  return { phase: 'focus', status: 'idle', endAt: 0, remaining: null, round: 0 };
}
const save = () => localStorage.setItem(KEY, JSON.stringify(s));

export const duration = (phase = s.phase) => state.settings.pomo[phase] * 60_000;
export const get = () => s;
export function remaining() {
  if (s.status === 'running') return Math.max(0, s.endAt - Date.now());
  if (s.status === 'paused') return s.remaining;
  return duration();
}

export function setView(fn) {
  viewListener = fn;
}
const notifyView = () => viewListener?.();

function unlockAudio() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch {}
}

function chime() {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  [659.25, 783.99, 1046.5].forEach((f, i) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t0 + i * 0.18);
    g.gain.linearRampToValueAtTime(0.18, t0 + i * 0.18 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + i * 0.18 + 0.9);
    o.connect(g).connect(audioCtx.destination);
    o.start(t0 + i * 0.18);
    o.stop(t0 + i * 0.18 + 1);
  });
  navigator.vibrate?.([120, 80, 120]);
}

export function start() {
  unlockAudio();
  if (s.status === 'paused') s.endAt = Date.now() + s.remaining;
  else s.endAt = Date.now() + duration();
  s.status = 'running';
  s.remaining = null;
  save();
  notifyView();
}

export function pause() {
  if (s.status !== 'running') return;
  s.remaining = Math.max(0, s.endAt - Date.now());
  s.status = 'paused';
  save();
  notifyView();
}

export function reset() {
  s.status = 'idle';
  s.remaining = null;
  save();
  notifyView();
}

export function setPhase(phase) {
  s = { ...s, phase, status: 'idle', remaining: null };
  save();
  notifyView();
}

function nextPhase(completedFocus) {
  if (s.phase === 'focus') {
    if (completedFocus) s.round += 1;
    return s.round > 0 && s.round % state.settings.pomo.rounds === 0 ? 'long' : 'short';
  }
  if (s.phase === 'long') s.round = 0;
  return 'focus';
}

export function skip() {
  s.phase = nextPhase(false);
  s.status = 'idle';
  s.remaining = null;
  save();
  notifyView();
}

async function complete() {
  const was = s.phase;
  // Update state synchronously so the next tick can't complete the same session twice.
  s.phase = nextPhase(was === 'focus');
  s.status = 'idle';
  s.remaining = null;
  save();
  chime();
  if (was === 'focus') await logFocusSession(state.settings.pomo.focus);
  const title = was === 'focus' ? 'Focus session done ✨' : 'Break’s over';
  const body = was === 'focus' ? `Time for a ${PHASES[s.phase].toLowerCase()}. Stretch, sip some water.` : 'Ready for another focus round?';
  if (document.hidden) show(title, body, 'pomodoro');
  else toast(title);
  notifyView();
}

function tick() {
  if (s.status === 'running' && Date.now() >= s.endAt) complete();
  else if (s.status === 'running') notifyView();
}

export function init() {
  setInterval(tick, 500);
  document.addEventListener('visibilitychange', tick);
}
