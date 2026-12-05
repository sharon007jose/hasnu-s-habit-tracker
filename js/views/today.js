import { state, activeHabits, isDue, isDone, toggle, streak, sleepMins } from '../store.js';
import { quoteOfDay } from '../quotes.js';
import { todayKey, greeting, esc, fmtDur, fmtClock, toMin } from '../util.js';
import { ring, icon } from '../ui.js';
import { openSleepSheet } from './sleep.js';

let quoteOffset = 0;
let popId = null;

export const title = () => 'Today';

export function render(root) {
  const k = todayKey();
  const s = state.settings;
  const habits = activeHabits();
  const due = habits.filter((h) => isDue(h, k));
  const extra = habits.filter((h) => !isDue(h, k));
  const doneN = due.filter((h) => isDone(h.id, k)).length;
  const pct = due.length ? doneN / due.length : 0;
  const q = quoteOfDay(k, quoteOffset);
  const sl = state.sleep[k];

  const msg = !due.length
    ? 'A free day, no habits scheduled.'
    : doneN === due.length
      ? 'All done today. So proud of you.'
      : `${doneN} of ${due.length} habits done`;

  const row = (h) => {
    const d = isDone(h.id, k);
    const st = streak(h);
    return `<li><button class="habit-row ${d ? 'done' : ''} ${popId === h.id ? 'pop' : ''}" data-id="${h.id}" style="--c:${h.color}" aria-pressed="${d}">
      <span class="h-emoji">${esc(h.emoji || '·')}</span>
      <span class="h-main"><span class="h-name">${esc(h.name)}</span>
        <span class="h-meta">${st ? `${st} day streak` : 'Start a streak today'}</span></span>
      <span class="h-check">${icon('check', 18)}</span>
    </button></li>`;
  };

  root.innerHTML = `
    <section class="card hero">
      <div class="hero-text">
        <p class="muted">${greeting()},</p>
        <h2 class="display">${esc(s.name)}</h2>
        <p class="muted small">${msg}</p>
      </div>
      ${ring(pct, { size: 92, label: due.length ? `${doneN}/${due.length}` : '–' })}
    </section>

    <section class="card quote-card">
      <span class="quote-mark">${icon('quote', 22)}</span>
      <p class="quote-text">${esc(q.text)}</p>
      <div class="quote-foot">
        <span class="quote-author">${q.author ? '— ' + esc(q.author) : q.mine ? '— ours' : ''}</span>
        <span>
          <a class="icon-btn sm" href="#/quotes" aria-label="All quotes">${icon('star', 17)}</a>
          <button class="icon-btn sm" data-shuffle aria-label="Another quote">${icon('shuffle', 17)}</button>
        </span>
      </div>
    </section>

    <div class="section-head"><h3>Today’s habits</h3><a href="#/habits" class="link">Manage</a></div>
    ${
      habits.length
        ? `<ul class="habit-list">${due.map(row).join('') || '<li class="empty-inline">Nothing scheduled today.</li>'}</ul>
           ${extra.length ? `<details class="extra"><summary>Not scheduled today (${extra.length})</summary><ul class="habit-list">${extra.map(row).join('')}</ul></details>` : ''}`
        : `<div class="card empty"><p>No habits yet. Add a first small one, like drinking water.</p><a class="btn primary" href="#/habits?new">${icon('plus', 18)} Add a habit</a></div>`
    }

    <div class="section-head"><h3>Last night</h3><a href="#/sleep" class="link">Sleep</a></div>
    <button class="card sleep-quick" data-sleep>
      ${
        sl
          ? `<span class="sq-big">${fmtDur(sleepMins(sl))}</span>
             <span class="muted small">${fmtClock(toMin(sl.bed))} → ${fmtClock(toMin(sl.wake))} · quality ${sl.quality || '–'}/5</span>`
          : `<span class="sq-big muted">How did you sleep?</span><span class="muted small">Tap to log last night</span>`
      }
    </button>
  `;
  popId = null;

  root.querySelectorAll('.habit-row').forEach((b) =>
    b.addEventListener('click', () => {
      popId = isDone(b.dataset.id, k) ? null : b.dataset.id;
      toggle(b.dataset.id, k);
    })
  );
  root.querySelector('[data-shuffle]').onclick = () => {
    quoteOffset++;
    render(root);
  };
  root.querySelector('[data-sleep]').onclick = () => openSleepSheet(k);
}
