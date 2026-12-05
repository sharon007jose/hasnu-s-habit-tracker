import {
  state, activeHabits, archivedHabits, isDue, isDone, isScheduled, toggle, saveHabit, setArchived,
  deleteHabit, moveHabit, streak, bestStreak, HABIT_COLORS,
} from '../store.js';
import { todayKey, dateKey, daysInMonth, fmtMonth, esc, DOW1, weekday } from '../util.js';
import { openSheet, confirmSheet, toast, icon } from '../ui.js';

export const title = () => 'Habits';

const EMOJIS = ['💧', '📖', '🧘', '🏃‍♀️', '🌙', '✍️', '🥗', '🍎', '💊', '🧴', '🪥', '🌿', '☀️', '🎧', '🎨', '🧹', '📵', '💤', '🙏', '💰', '🗣️', '🎹', '🚶‍♀️', '☕️'];

const now = new Date();
let ym = { y: now.getFullYear(), m: now.getMonth() };

export function openHabitSheet(h = null) {
  const v = h || { name: '', emoji: EMOJIS[0], color: HABIT_COLORS[0], days: [0, 1, 2, 3, 4, 5, 6] };
  let days = new Set(v.days);
  let emoji = v.emoji;
  let color = v.color;

  openSheet(
    `<h3 class="sheet-title">${h ? 'Edit habit' : 'New habit'}</h3>
     <form class="form" data-form>
       <label class="field"><span>Name</span><input name="name" required maxlength="40" placeholder="e.g. Read 10 pages" value="${esc(v.name)}" autocomplete="off"></label>
       <div class="field"><span>Icon</span>
         <div class="emoji-grid">${EMOJIS.map((e) => `<button type="button" class="emoji-btn ${e === emoji ? 'on' : ''}" data-emoji="${e}">${e}</button>`).join('')}</div>
       </div>
       <div class="field"><span>Color</span>
         <div class="swatches">${HABIT_COLORS.map((c) => `<button type="button" class="swatch ${c === color ? 'on' : ''}" data-color="${c}" style="--c:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
       </div>
       <div class="field"><span>Repeat on</span>
         <div class="day-chips">${DOW1.map((d, i) => `<button type="button" class="chip ${days.has(i) ? 'on' : ''}" data-day="${i}">${d}</button>`).join('')}</div>
         <div class="chip-presets"><button type="button" class="link" data-preset="all">Every day</button><button type="button" class="link" data-preset="wk">Weekdays</button><button type="button" class="link" data-preset="we">Weekends</button></div>
       </div>
       <div class="btn-row">
         <button type="button" class="btn ghost" data-close>Cancel</button>
         <button class="btn primary" type="submit">${h ? 'Save' : 'Add habit'}</button>
       </div>
       ${
         h
           ? `<div class="btn-row secondary">
                <button type="button" class="btn ghost" data-archive>${h.archived ? 'Restore' : 'Archive'}</button>
                <button type="button" class="btn ghost danger-text" data-delete>Delete</button>
              </div>`
           : ''
       }
     </form>`,
    (el, close) => {
      const f = el.querySelector('[data-form]');
      const syncDays = () => el.querySelectorAll('[data-day]').forEach((b) => b.classList.toggle('on', days.has(+b.dataset.day)));
      el.querySelectorAll('[data-emoji]').forEach((b) =>
        (b.onclick = () => {
          emoji = b.dataset.emoji;
          el.querySelectorAll('[data-emoji]').forEach((x) => x.classList.toggle('on', x === b));
        })
      );
      el.querySelectorAll('[data-color]').forEach((b) =>
        (b.onclick = () => {
          color = b.dataset.color;
          el.querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('on', x === b));
        })
      );
      el.querySelectorAll('[data-day]').forEach((b) =>
        (b.onclick = () => {
          const d = +b.dataset.day;
          days.has(d) ? days.delete(d) : days.add(d);
          syncDays();
        })
      );
      el.querySelectorAll('[data-preset]').forEach((b) =>
        (b.onclick = () => {
          days = new Set({ all: [0, 1, 2, 3, 4, 5, 6], wk: [0, 1, 2, 3, 4], we: [5, 6] }[b.dataset.preset]);
          syncDays();
        })
      );
      f.onsubmit = async (e) => {
        e.preventDefault();
        if (!days.size) return toast('Pick at least one day');
        await saveHabit({ ...(h ? { id: h.id } : {}), name: f.name.value.trim(), emoji, color, days: [...days].sort() });
        close();
        toast(h ? 'Habit updated' : 'Habit added');
      };
      el.querySelector('[data-archive]')?.addEventListener('click', async () => {
        await setArchived(h.id, !h.archived);
        close();
        toast(h.archived ? 'Archived. History kept.' : 'Restored');
      });
      el.querySelector('[data-delete]')?.addEventListener('click', async () => {
        close();
        if (await confirmSheet(`Delete “${h.name}” and all its history? This can’t be undone.`, 'Delete')) deleteHabit(h.id);
      });
      if (!h) setTimeout(() => f.name.focus(), 300);
    }
  );
}

function monthGrid(h) {
  const { y, m } = ym;
  const n = daysInMonth(y, m);
  const today = todayKey();
  const first = dateKey(new Date(y, m, 1));
  let cells = '';
  for (let i = 0; i < weekday(first); i++) cells += '<span class="cell blank"></span>';
  let due = 0, done = 0;
  for (let d = 1; d <= n; d++) {
    const k = dateKey(new Date(y, m, d, 12));
    const future = k > today;
    const sched = isScheduled(h, k);
    const dn = isDone(h.id, k);
    if (!future && isDue(h, k)) {
      due++;
      if (dn) done++;
    }
    const cls = ['cell', dn ? 'done' : '', sched ? 'sched' : 'off', future ? 'future' : '', k === today ? 'today' : ''].join(' ');
    cells += `<button class="${cls}" data-k="${k}" ${future ? 'disabled' : ''} aria-label="${k}${dn ? ' done' : ''}">${d}</button>`;
  }
  return { cells, due, done };
}

export function render(root, query) {
  const habits = activeHabits();
  const archived = archivedHabits();
  const { y, m } = ym;
  const nowD = new Date();
  const isCurrentMonth = y === nowD.getFullYear() && m === nowD.getMonth();

  root.innerHTML = `
    <div class="month-nav card">
      <button class="icon-btn" data-month="-1" aria-label="Previous month">${icon('left')}</button>
      <h3>${fmtMonth(y, m)}</h3>
      <button class="icon-btn" data-month="1" aria-label="Next month" ${isCurrentMonth ? 'disabled' : ''}>${icon('right')}</button>
    </div>

    ${habits
      .map((h, i) => {
        const g = monthGrid(h);
        const pct = g.due ? Math.round((g.done / g.due) * 100) : 0;
        return `<section class="card habit-card" style="--c:${h.color}">
          <div class="hc-head">
            <span class="h-emoji">${esc(h.emoji || '·')}</span>
            <div class="hc-title"><b>${esc(h.name)}</b>
              <span class="muted small">${g.done}/${g.due} · ${pct}% · streak ${streak(h)} · best ${bestStreak(h)}</span></div>
            <div class="hc-actions">
              ${i > 0 ? `<button class="icon-btn sm" data-up="${h.id}" aria-label="Move up">${icon('up', 16)}</button>` : ''}
              <button class="icon-btn sm" data-edit="${h.id}" aria-label="Edit">${icon('edit', 16)}</button>
            </div>
          </div>
          <div class="hc-bar"><i style="width:${pct}%"></i></div>
          <div class="cal">${DOW1.map((d) => `<span class="cal-dow">${d}</span>`).join('')}${g.cells}</div>
        </section>`;
      })
      .join('')}

    ${!habits.length ? `<div class="card empty"><p>Build your month one little habit at a time.</p></div>` : ''}
    <button class="btn primary block" data-new>${icon('plus', 18)} New habit</button>
    <p class="muted small center hint">Tap any past day to mark it done or undone.</p>

    ${
      archived.length
        ? `<details class="extra"><summary>Archived (${archived.length})</summary>
            <ul class="list">${archived.map((h) => `<li><button class="list-row" data-edit="${h.id}"><span class="lr-main"><b>${esc(h.emoji || '')} ${esc(h.name)}</b></span><span class="muted small">Edit</span></button></li>`).join('')}</ul>
          </details>`
        : ''
    }
  `;

  root.querySelectorAll('[data-month]').forEach((b) =>
    (b.onclick = () => {
      const d = new Date(ym.y, ym.m + +b.dataset.month, 1);
      ym = { y: d.getFullYear(), m: d.getMonth() };
      render(root);
    })
  );
  root.querySelectorAll('.habit-card').forEach((card, i) => {
    const h = habits[i];
    card.querySelectorAll('.cell[data-k]').forEach((c) => (c.onclick = () => toggle(h.id, c.dataset.k)));
  });
  root.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => openHabitSheet(state.habits.find((h) => h.id === b.dataset.edit))));
  root.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => moveHabit(b.dataset.up, -1)));
  root.querySelector('[data-new]').onclick = () => openHabitSheet();

  if (query === 'new') {
    history.replaceState(null, '', '#/habits');
    openHabitSheet();
  }
}
