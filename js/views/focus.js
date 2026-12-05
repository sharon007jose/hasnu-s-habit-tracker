import { state, saveSettings } from '../store.js';
import * as P from '../pomodoro.js';
import { todayKey, pad } from '../util.js';
import { icon } from '../ui.js';

export const title = () => 'Focus';

const fmt = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};

export function render(root) {
  const cfg = state.settings.pomo;
  const SIZE = 260, STROKE = 10, R = (SIZE - STROKE) / 2, C = 2 * Math.PI * R;

  root.innerHTML = `
    <div class="phase-tabs" role="tablist">
      ${Object.entries(P.PHASES).map(([k, v]) => `<button role="tab" class="phase-tab" data-phase="${k}">${v}</button>`).join('')}
    </div>

    <section class="timer-wrap">
      <svg class="timer" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}">
        <circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${R}" fill="none" stroke="var(--track)" stroke-width="${STROKE}"/>
        <circle data-arc cx="${SIZE / 2}" cy="${SIZE / 2}" r="${R}" fill="none" stroke="var(--accent)" stroke-width="${STROKE}" stroke-linecap="round"
          stroke-dasharray="${C}" transform="rotate(-90 ${SIZE / 2} ${SIZE / 2})"/>
      </svg>
      <div class="timer-center">
        <span class="timer-time" data-time></span>
        <span class="timer-label muted" data-label></span>
      </div>
    </section>

    <div class="rounds" data-rounds></div>

    <div class="timer-controls">
      <button class="icon-btn lg ghost" data-reset aria-label="Reset">${icon('reset', 22)}</button>
      <button class="play-btn" data-play aria-label="Start"></button>
      <button class="icon-btn lg ghost" data-skip aria-label="Skip">${icon('skip', 22)}</button>
    </div>

    <section class="card today-focus" data-today></section>

    <details class="card settings-details">
      <summary>Timer lengths</summary>
      ${[['focus', 'Focus', 5, 90], ['short', 'Short break', 1, 30], ['long', 'Long break', 5, 45], ['rounds', 'Rounds before long break', 2, 8]]
        .map(([k, l, min, max]) => `<div class="stepper-row"><span>${l}</span>
          <div class="stepper"><button data-step="${k}" data-d="-1" data-min="${min}" data-max="${max}">−</button>
          <b>${cfg[k]}${k === 'rounds' ? '' : ' min'}</b>
          <button data-step="${k}" data-d="1" data-min="${min}" data-max="${max}">+</button></div></div>`)
        .join('')}
    </details>
  `;

  const arc = root.querySelector('[data-arc]');
  const update = () => {
    const s = P.get();
    const rem = P.remaining();
    const total = P.duration();
    arc.style.strokeDashoffset = C * (1 - rem / total);
    arc.style.stroke = s.phase === 'focus' ? 'var(--accent)' : 'var(--sage)';
    root.querySelector('[data-time]').textContent = fmt(rem);
    root.querySelector('[data-label]').textContent =
      s.status === 'running' ? (s.phase === 'focus' ? 'Stay with it' : 'Rest a little') : s.status === 'paused' ? 'Paused' : P.PHASES[s.phase];
    root.querySelectorAll('[data-phase]').forEach((b) => {
      b.classList.toggle('on', b.dataset.phase === s.phase);
      b.setAttribute('aria-selected', b.dataset.phase === s.phase);
    });
    const play = root.querySelector('[data-play]');
    play.innerHTML = icon(s.status === 'running' ? 'pause' : 'play', 30);
    play.setAttribute('aria-label', s.status === 'running' ? 'Pause' : 'Start');
    const r = cfg.rounds;
    const inCycle = s.round % r === 0 && s.round > 0 && s.phase === 'long' ? r : s.round % r;
    root.querySelector('[data-rounds]').innerHTML = Array.from({ length: r }, (_, i) => `<i class="${i < inCycle ? 'on' : ''}"></i>`).join('');
    const f = state.settings.focusLog[todayKey()] || { n: 0, min: 0 };
    root.querySelector('[data-today]').innerHTML = `<div class="stats">
      <div class="stat"><span class="stat-label">Sessions today</span><span class="stat-value">${f.n}</span></div>
      <div class="stat"><span class="stat-label">Focused</span><span class="stat-value">${f.min >= 60 ? `${Math.floor(f.min / 60)}h ${f.min % 60}m` : `${f.min}m`}</span></div>
    </div>`;
  };
  P.setView(update);
  update();

  root.querySelector('[data-play]').onclick = () => (P.get().status === 'running' ? P.pause() : P.start());
  root.querySelector('[data-reset]').onclick = P.reset;
  root.querySelector('[data-skip]').onclick = P.skip;
  root.querySelectorAll('[data-phase]').forEach((b) => (b.onclick = () => P.setPhase(b.dataset.phase)));
  root.querySelectorAll('[data-step]').forEach(
    (b) =>
      (b.onclick = async () => {
        const k = b.dataset.step;
        const step = k === 'focus' || k === 'long' ? 5 : 1;
        const v = Math.min(+b.dataset.max, Math.max(+b.dataset.min, cfg[k] + +b.dataset.d * step));
        await saveSettings({ pomo: { ...cfg, [k]: v } });
        root.querySelector('.settings-details').open = true;
      })
  );
}
