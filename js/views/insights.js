import { state } from '../store.js';
import { weekReport } from '../analysis.js';
import { todayKey, weekStart, addDays, fmtShort, fmtDur, fmtClock, esc, DOW1, weekday } from '../util.js';
import { barChart, icon } from '../ui.js';

export const title = () => 'Insights';

let ws = null;

const delta = (cur, prev, unit = 'pts', scale = 100) => {
  if (cur == null || prev == null) return '';
  const d = Math.round((cur - prev) * scale);
  if (!d) return `<span class="delta">same as last week</span>`;
  return `<span class="delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)} ${unit} vs last week</span>`;
};

export function render(root) {
  const thisWeek = weekStart(todayKey());
  ws ||= thisWeek;
  const r = weekReport(ws);
  const end = addDays(ws, 6);
  const goal = state.settings.sleepGoal;
  const AREA = { habit: 'Habits', sleep: 'Sleep', focus: 'Focus' };

  root.innerHTML = `
    <div class="month-nav card">
      <button class="icon-btn" data-week="-7" aria-label="Previous week">${icon('left')}</button>
      <h3>${ws === thisWeek ? 'This week' : ws === addDays(thisWeek, -7) ? 'Last week' : `${fmtShort(ws)} – ${fmtShort(end)}`}
        <span class="muted small block">${fmtShort(ws)} – ${fmtShort(end)}</span></h3>
      <button class="icon-btn" data-week="7" aria-label="Next week" ${ws >= thisWeek ? 'disabled' : ''}>${icon('right')}</button>
    </div>

    <div class="tiles">
      <div class="tile"><span class="stat-label">Habits</span><span class="tile-value">${r.overall != null ? Math.round(r.overall * 100) + '%' : '–'}</span>${delta(r.overall, r.prevOverall)}</div>
      <div class="tile sleep"><span class="stat-label">Avg sleep</span><span class="tile-value">${r.sleep.avgMin != null ? fmtDur(r.sleep.avgMin) : '–'}</span>${delta(r.sleep.avgMin, r.prevSleep.avgMin, 'min', 1)}</div>
      <div class="tile sage"><span class="stat-label">Focus</span><span class="tile-value">${r.focus.n}</span><span class="delta">${Math.round(r.focus.min)} min total</span></div>
    </div>

    ${
      r.wins.length
        ? `<section class="card"><div class="card-head"><h3>What went well</h3></div>
            <ul class="bullets wins">${r.wins.map((w) => `<li>${w}</li>`).join('')}</ul></section>`
        : ''
    }

    <section class="card">
      <div class="card-head"><h3>Areas to improve</h3></div>
      ${
        r.improve.length
          ? `<ul class="improve">${r.improve
              .map((x) => `<li><span class="tag ${x.area}">${AREA[x.area]}</span><b>${esc(x.title)}</b><p>${x.text}</p></li>`)
              .join('')}</ul>`
          : `<p class="muted">Nothing stands out. A lovely, balanced week. Keep doing what you’re doing.</p>`
      }
    </section>

    <section class="card">
      <div class="card-head"><h3>Daily completion</h3>${r.bestDay ? `<span class="muted small">best: ${DOW1[weekday(r.bestDay.k)]} ${fmtShort(r.bestDay.k)}</span>` : ''}</div>
      ${barChart({
        values: r.daily.map((d) => (d.pct == null ? null : Math.round(d.pct * 100))),
        labels: r.daily.map((d) => DOW1[weekday(d.k)]),
        max: 100,
        fmt: (v) => v + '%',
      })}
    </section>

    <section class="card">
      <div class="card-head"><h3>Habits</h3></div>
      ${
        r.habits.length
          ? `<ul class="hb-list">${r.habits
              .map(
                (x) => `<li style="--c:${x.h.color}">
                <div class="hb-top"><span>${esc(x.h.emoji || '')} ${esc(x.h.name)}</span><b>${x.pct != null ? Math.round(x.pct * 100) + '%' : '–'}</b></div>
                <div class="week-dots">${x.days.map((d) => `<i class="${d.done ? 'done' : d.due && !d.future ? 'miss' : 'off'}"></i>`).join('')}</div>
                <div class="muted small">${x.done}/${x.due} days${x.prev.pct != null && x.pct != null ? ` · last week ${Math.round(x.prev.pct * 100)}%` : ''} · streak ${x.streak}</div>
              </li>`
              )
              .join('')}</ul>`
          : '<p class="muted">Add habits to see them here.</p>'
      }
    </section>

    <section class="card">
      <div class="card-head"><h3>Sleep</h3><span class="muted small">${r.sleep.n} night${r.sleep.n === 1 ? '' : 's'} logged</span></div>
      ${barChart({
        values: r.sleep.perDay.map((m) => (m == null ? null : m / 60)),
        labels: r.daily.map((d) => DOW1[weekday(d.k)]),
        max: Math.max(goal + 1, ...r.sleep.perDay.filter(Boolean).map((m) => m / 60)),
        goal,
        color: 'var(--sleep)',
        fmt: (v) => v.toFixed(1),
      })}
      <div class="stats">
        <div class="stat"><span class="stat-label">Avg bedtime</span><span class="stat-value">${r.sleep.avgBed != null ? fmtClock(r.sleep.avgBed) : '–'}</span></div>
        <div class="stat"><span class="stat-label">Consistency</span><span class="stat-value">${r.sleep.n > 1 ? '±' + Math.round(r.sleep.sdBed) + 'm' : '–'}</span></div>
        <div class="stat"><span class="stat-label">Quality</span><span class="stat-value">${r.sleep.avgQ != null ? r.sleep.avgQ.toFixed(1) : '–'}</span></div>
      </div>
    </section>
  `;

  root.querySelectorAll('[data-week]').forEach(
    (b) =>
      (b.onclick = () => {
        ws = addDays(ws, +b.dataset.week);
        render(root);
        window.scrollTo(0, 0);
      })
  );
}
