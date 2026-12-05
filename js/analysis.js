// Weekly stats and kind, rule-based "areas to improve".
import { state, activeHabits, isDue, isDone, sleepMins, bedScale, streak } from './store.js';
import { addDays, weekKeys, weekday, todayKey, avg, stdev, fmtClock, fmtDur, DOW_FULL, hash } from './util.js';

function habitWeek(h, ws) {
  const today = todayKey();
  const keys = weekKeys(ws).filter((k) => k <= today);
  // Today is still in progress: it only counts once it's checked off.
  const due = keys.filter((k) => isDue(h, k) && (k < today || isDone(h.id, k)));
  const done = due.filter((k) => isDone(h.id, k));
  const dueWE = due.filter((k) => weekday(k) >= 5);
  const dueWD = due.filter((k) => weekday(k) < 5);
  return {
    h,
    due: due.length,
    done: done.length,
    pct: due.length ? done.length / due.length : null,
    weekendPct: dueWE.length ? dueWE.filter((k) => isDone(h.id, k)).length / dueWE.length : null,
    weekdayPct: dueWD.length ? dueWD.filter((k) => isDone(h.id, k)).length / dueWD.length : null,
    days: weekKeys(ws).map((k) => ({ k, due: isDue(h, k), done: isDone(h.id, k), future: k >= today })),
  };
}

function sleepWeek(ws) {
  const keys = weekKeys(ws);
  const entries = keys.map((k) => state.sleep[k]).filter(Boolean);
  const durs = entries.map(sleepMins);
  const beds = entries.map(bedScale);
  return {
    n: entries.length,
    perDay: keys.map((k) => (state.sleep[k] ? sleepMins(state.sleep[k]) : null)),
    avgMin: avg(durs),
    avgQ: avg(entries.map((e) => e.quality).filter(Boolean)),
    avgBed: avg(beds),
    sdBed: stdev(beds),
    short: durs.filter((d) => d < (state.settings.sleepGoal - 1) * 60).length,
  };
}

export function weekReport(ws) {
  const today = todayKey();
  const prevWs = addDays(ws, -7);
  const habits = activeHabits().map((h) => ({ ...habitWeek(h, ws), prev: habitWeek(h, prevWs), streak: streak(h) }));
  const tot = (arr, f) => arr.reduce((a, x) => a + f(x), 0);
  const due = tot(habits, (x) => x.due);
  const done = tot(habits, (x) => x.done);
  const pDue = tot(habits, (x) => x.prev.due);
  const pDone = tot(habits, (x) => x.prev.done);

  // Per-day completion
  const daily = weekKeys(ws).map((k) => {
    const d = activeHabits().filter((h) => isDue(h, k));
    const n = d.filter((h) => isDone(h.id, k)).length;
    const open = k > today || (k === today && n < d.length);
    return { k, due: d.length, done: n, pct: open || !d.length ? null : n / d.length };
  });
  const scored = daily.filter((d) => d.pct != null);
  const bestDay = scored.length ? scored.reduce((a, b) => (b.pct > a.pct ? b : a)) : null;
  const perfectDays = scored.filter((d) => d.pct === 1).length;

  const sleep = sleepWeek(ws);
  const prevSleep = sleepWeek(prevWs);

  const focus = weekKeys(ws).reduce(
    (a, k) => {
      const f = state.settings.focusLog[k];
      return f ? { n: a.n + f.n, min: a.min + f.min } : a;
    },
    { n: 0, min: 0 }
  );

  const r = {
    ws,
    habits,
    daily,
    overall: due ? done / due : null,
    prevOverall: pDue ? pDone / pDue : null,
    bestDay,
    perfectDays,
    sleep,
    prevSleep,
    focus,
    elapsedDays: weekKeys(ws).filter((k) => k <= today).length,
  };
  r.wins = wins(r);
  r.improve = improvements(r);
  return r;
}

const pick = (arr, seed) => arr[hash(seed) % arr.length];

const HABIT_TIPS = [
  (n) => `Try “habit stacking”: do <b>${n}</b> right after something you already do every day, like your morning coffee.`,
  (n) => `Make <b>${n}</b> smaller for now. Two minutes still counts and keeps the chain alive.`,
  (n) => `Set out what you need for <b>${n}</b> the night before, so starting takes zero effort.`,
  (n) => `Pick a fixed time for <b>${n}</b> and add it as a reminder time in Settings.`,
  (n) => `If <b>${n}</b> keeps slipping, try fewer days a week. A realistic plan beats a perfect one.`,
];

function wins(r) {
  const out = [];
  const g = state.settings.sleepGoal * 60;
  const stars = r.habits.filter((x) => x.pct != null && x.pct >= 0.8 && x.due >= 2);
  if (stars.length) out.push(`You kept <b>${stars.map((x) => x.h.name).join(', ')}</b> going ${stars.length > 1 ? 'strong' : 'really well'} (80%+).`);
  const ups = r.habits.filter((x) => x.pct != null && x.prev.pct != null && x.pct - x.prev.pct >= 0.2);
  if (ups.length) out.push(`<b>${ups[0].h.name}</b> improved by ${Math.round((ups[0].pct - ups[0].prev.pct) * 100)} points from last week.`);
  const longest = r.habits.reduce((a, x) => (x.streak > (a?.streak || 0) ? x : a), null);
  if (longest && longest.streak >= 5) out.push(`${longest.streak}-day streak on <b>${longest.h.name}</b>. Keep it glowing.`);
  if (r.perfectDays) out.push(`${r.perfectDays} perfect day${r.perfectDays > 1 ? 's' : ''} with every habit done.`);
  if (r.sleep.n >= 3 && r.sleep.avgMin >= g - 15) out.push(`You averaged ${fmtDur(r.sleep.avgMin)} of sleep, right on your goal.`);
  if (r.sleep.n >= 4 && r.sleep.sdBed <= 30) out.push('Your bedtime was nice and consistent this week.');
  if (r.focus.n >= 4) out.push(`${r.focus.n} focus sessions (${Math.round(r.focus.min / 60 * 10) / 10}h of deep work).`);
  return out.slice(0, 3);
}

function improvements(r) {
  const out = [];
  const g = state.settings.sleepGoal * 60;
  const seed = r.ws;

  // Habits that are struggling
  r.habits
    .filter((x) => x.pct != null && x.due >= 2 && x.pct < 0.5)
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 2)
    .forEach((x) => {
      out.push({
        area: 'habit',
        title: `${x.h.name} · ${Math.round(x.pct * 100)}%`,
        text: pick(HABIT_TIPS, seed + x.h.id)(x.h.name),
      });
    });

  // Weekend dip
  const dip = r.habits.find((x) => x.weekdayPct != null && x.weekendPct != null && x.weekdayPct - x.weekendPct >= 0.4);
  if (dip) {
    out.push({
      area: 'habit',
      title: `Weekends dip for ${dip.h.name}`,
      text: `Weekdays ${Math.round(dip.weekdayPct * 100)}% vs weekends ${Math.round(dip.weekendPct * 100)}%. Plan a cozy weekend version, or schedule it for weekdays only.`,
    });
  }

  // Overall drop
  if (r.overall != null && r.prevOverall != null && r.prevOverall - r.overall >= 0.15) {
    out.push({
      area: 'habit',
      title: 'A softer week than last',
      text: `Overall completion went from ${Math.round(r.prevOverall * 100)}% to ${Math.round(r.overall * 100)}%. That’s okay. Pick just one habit to protect next week.`,
    });
  }

  // Weakest weekday
  const worst = r.daily.filter((d) => d.pct != null && d.due >= 2).sort((a, b) => a.pct - b.pct)[0];
  if (worst && worst.pct <= 0.34 && r.bestDay && r.bestDay.pct - worst.pct >= 0.5) {
    out.push({
      area: 'habit',
      title: `${DOW_FULL[weekday(worst.k)]} was the toughest`,
      text: `Only ${worst.done} of ${worst.due} habits done. Check what made that day busy and plan a lighter version for it.`,
    });
  }

  // Sleep
  const s = r.sleep;
  if (r.elapsedDays >= 4 && s.n < Math.min(4, r.elapsedDays - 1)) {
    out.push({
      area: 'sleep',
      title: 'Log sleep more often',
      text: `Only ${s.n} night${s.n === 1 ? '' : 's'} logged. A quick log each morning makes the weekly picture much clearer.`,
    });
  }
  if (s.n >= 3 && s.avgMin < g - 30) {
    out.push({
      area: 'sleep',
      title: `Sleep below goal · ${fmtDur(s.avgMin)}`,
      text: `About ${fmtDur(g - s.avgMin)} short of your ${state.settings.sleepGoal}h goal each night. Try starting your wind-down 20 minutes earlier.`,
    });
  }
  if (s.n >= 3 && s.sdBed > 60) {
    out.push({
      area: 'sleep',
      title: 'Bedtime is all over the place',
      text: `Your bedtime varied by about ±${Math.round(s.sdBed)} min. A steady bedtime, even on weekends, helps you fall asleep faster.`,
    });
  }
  if (s.n >= 3 && s.avgBed > 24 * 60 + 30) {
    out.push({
      area: 'sleep',
      title: `Late nights · around ${fmtClock(s.avgBed)}`,
      text: 'Try putting your phone away 30 minutes before bed and swapping scrolling for a few pages of a book.',
    });
  }
  if (s.n >= 3 && s.avgQ != null && s.avgQ < 3) {
    out.push({
      area: 'sleep',
      title: 'Sleep quality is low',
      text: 'Keep your room cool and dark, and avoid caffeine after 2 pm. Notes on rough nights help you spot patterns.',
    });
  }

  // Focus
  if (r.focus.n === 0 && r.elapsedDays >= 5) {
    out.push({
      area: 'focus',
      title: 'Try one focus session',
      text: 'Even a single 25-minute Pomodoro on a busy day builds momentum. Start one from the Focus tab.',
    });
  }

  return out.slice(0, 5);
}
