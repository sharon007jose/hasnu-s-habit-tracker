import { state, saveSleep, deleteSleep, sleepMins, bedScale } from '../store.js';
import { todayKey, addDays, esc, fmtDur, fmtClock, fmtShort, toMin, avg, stdev, DOW1, weekday } from '../util.js';
import { openSheet, barChart, confirmSheet, toast, icon } from '../ui.js';

export const title = () => 'Sleep';

const QUALITY = ['', 'Rough', 'Meh', 'Okay', 'Good', 'Great'];

function lastEntry() {
  const keys = Object.keys(state.sleep).sort();
  return keys.length ? state.sleep[keys[keys.length - 1]] : null;
}

export function openSleepSheet(date = todayKey()) {
  const e = state.sleep[date];
  const last = lastEntry();
  const v = e || { date, bed: last?.bed || '23:00', wake: last?.wake || '07:00', quality: 0, note: '' };
  openSheet(
    `<h3 class="sheet-title">Log sleep</h3>
     <form class="form" data-form>
       <label class="field"><span>Woke up on</span><input type="date" name="date" value="${v.date}" max="${todayKey()}" required></label>
       <div class="field-row">
         <label class="field"><span>Bedtime</span><input type="time" name="bed" value="${v.bed}" required></label>
         <label class="field"><span>Woke up</span><input type="time" name="wake" value="${v.wake}" required></label>
       </div>
       <p class="muted small center" data-dur></p>
       <div class="field"><span>How did it feel?</span>
         <div class="quality" role="radiogroup">
           ${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" class="q-btn ${v.quality === n ? 'on' : ''}" data-q="${n}" aria-checked="${v.quality === n}"><b>${n}</b><span>${QUALITY[n]}</span></button>`).join('')}
         </div>
       </div>
       <label class="field"><span>Note (optional)</span><input type="text" name="note" maxlength="140" placeholder="Dreams, coffee, late show…" value="${esc(v.note)}"></label>
       <div class="btn-row">
         ${e ? `<button type="button" class="btn ghost danger-text" data-del>Delete</button>` : `<button type="button" class="btn ghost" data-close>Cancel</button>`}
         <button class="btn primary" type="submit">Save</button>
       </div>
     </form>`,
    (el, close) => {
      const f = el.querySelector('[data-form]');
      let quality = v.quality;
      const upd = () => {
        const m = (toMin(f.wake.value) - toMin(f.bed.value) + 1440) % 1440;
        el.querySelector('[data-dur]').textContent = f.bed.value && f.wake.value ? `${fmtDur(m)} of sleep` : '';
      };
      f.bed.oninput = f.wake.oninput = upd;
      upd();
      el.querySelectorAll('.q-btn').forEach((b) =>
        (b.onclick = () => {
          quality = +b.dataset.q;
          el.querySelectorAll('.q-btn').forEach((x) => {
            x.classList.toggle('on', x === b);
            x.setAttribute('aria-checked', x === b);
          });
        })
      );
      f.onsubmit = async (ev) => {
        ev.preventDefault();
        if (e && f.date.value !== date) await deleteSleep(date);
        await saveSleep({ date: f.date.value, bed: f.bed.value, wake: f.wake.value, quality, note: f.note.value.trim() });
        close();
        toast('Sleep saved');
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => {
        close();
        if (await confirmSheet('Delete this sleep entry?', 'Delete')) deleteSleep(date);
      });
    }
  );
}

export function render(root) {
  const today = todayKey();
  const goal = state.settings.sleepGoal;
  const keys = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const entries = keys.map((k) => state.sleep[k]).filter(Boolean);
  const durs = entries.map(sleepMins);
  const beds = entries.map(bedScale);
  const quals = entries.map((e) => e.quality).filter(Boolean);
  const a = avg(durs);
  const recent = Object.keys(state.sleep).sort().reverse().slice(0, 14);

  const stat = (label, value, sub = '') =>
    `<div class="stat"><span class="stat-label">${label}</span><span class="stat-value">${value}</span>${sub ? `<span class="stat-sub">${sub}</span>` : ''}</div>`;

  root.innerHTML = `
    <button class="btn primary block" data-log>${icon('plus', 18)} ${state.sleep[today] ? 'Edit last night' : 'Log last night'}</button>

    <section class="card">
      <div class="card-head"><h3>Last 7 nights</h3><span class="muted small">goal ${goal}h</span></div>
      ${barChart({
        values: keys.map((k) => (state.sleep[k] ? sleepMins(state.sleep[k]) / 60 : null)),
        labels: keys.map((k) => DOW1[weekday(k)]),
        max: Math.max(goal + 1, ...durs.map((d) => d / 60)),
        goal,
        color: 'var(--sleep)',
        fmt: (v) => v.toFixed(1),
        highlight: 6,
      })}
      <div class="stats">
        ${stat('Average', a != null ? fmtDur(a) : '–', a != null ? (a >= goal * 60 - 15 ? 'on goal' : `${fmtDur(goal * 60 - a)} short`) : '')}
        ${stat('Bedtime', beds.length ? fmtClock(avg(beds)) : '–', beds.length > 1 ? `±${Math.round(stdev(beds))} min` : '')}
        ${stat('Quality', quals.length ? avg(quals).toFixed(1) + '/5' : '–', quals.length ? QUALITY[Math.round(avg(quals))] : '')}
      </div>
    </section>

    <div class="section-head"><h3>Recent nights</h3></div>
    ${
      recent.length
        ? `<ul class="list">${recent
            .map((k) => {
              const e = state.sleep[k];
              const m = sleepMins(e);
              return `<li><button class="list-row" data-edit="${k}">
                <span class="lr-main"><b>${fmtShort(k)}</b><span class="muted small">${fmtClock(toMin(e.bed))} → ${fmtClock(toMin(e.wake))}${e.note ? ' · ' + esc(e.note) : ''}</span></span>
                <span class="lr-side"><b class="${m < goal * 60 - 60 ? 'warn' : ''}">${fmtDur(m)}</b><span class="dots">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= (e.quality || 0) ? 'on' : ''}"></i>`).join('')}</span></span>
              </button></li>`;
            })
            .join('')}</ul>`
        : `<div class="card empty"><p>No nights logged yet. Each morning, tap <b>Log last night</b>. It takes 5 seconds.</p></div>`
    }
  `;
  root.querySelector('[data-log]').onclick = () => openSleepSheet(today);
  root.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => openSleepSheet(b.dataset.edit)));
}

