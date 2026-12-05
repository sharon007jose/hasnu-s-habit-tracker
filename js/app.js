import { load, onChange, seed, state } from './store.js';
import { fmtLong, todayKey } from './util.js';
import { icon } from './ui.js';
import * as pomodoro from './pomodoro.js';
import { startNudges, updateBadge, renderBanner } from './notify.js';
import * as today from './views/today.js';
import * as habits from './views/habits.js';
import * as sleep from './views/sleep.js';
import * as focus from './views/focus.js';
import * as insights from './views/insights.js';
import * as settings from './views/settings.js';
import * as quotes from './views/quotes.js';

const routes = { today, habits, sleep, focus, insights, settings, quotes };
const TABS = [
  ['today', 'Today'],
  ['habits', 'Habits'],
  ['sleep', 'Sleep'],
  ['focus', 'Focus'],
  ['insights', 'Insights'],
];

const view = document.getElementById('view');
let lastRoute = null;

function parseRoute() {
  const [name, query] = location.hash.replace(/^#\/?/, '').split('?');
  return { name: routes[name] ? name : 'today', query };
}

function applyTheme() {
  const t = state.settings.theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]').setAttribute('content', dark ? '#1B1A1E' : '#FAF7F4');
}

function render() {
  const { name, query } = parseRoute();
  const v = routes[name];
  const changed = name !== lastRoute;
  const y = window.scrollY;

  pomodoro.setView(null);
  document.getElementById('topTitle').textContent = v.title();
  document.getElementById('topDate').textContent = fmtLong(todayKey());
  const backBtn = document.getElementById('backBtn');
  backBtn.hidden = !v.back;
  backBtn.href = v.back || '#/today';
  document.getElementById('settingsBtn').hidden = name === 'settings';
  document.querySelectorAll('.tabbar a').forEach((a) => {
    const on = a.dataset.route === name;
    a.classList.toggle('on', on);
    a.setAttribute('aria-current', on ? 'page' : 'false');
  });

  v.render(view, query);
  renderBanner();

  if (changed) {
    window.scrollTo(0, 0);
    view.classList.remove('enter');
    void view.offsetWidth;
    view.classList.add('enter');
  } else {
    window.scrollTo(0, y);
  }
  lastRoute = name;
}

function buildChrome() {
  document.getElementById('tabbar').innerHTML = TABS.map(
    ([r, label]) => `<a href="#/${r}" data-route="${r}">${icon(r, 24)}<span>${label}</span></a>`
  ).join('');
  document.getElementById('settingsBtn').innerHTML = icon('settings', 22);
  document.getElementById('backBtn').innerHTML = icon('back', 22);
}

async function boot() {
  buildChrome();
  await load();
  if (new URLSearchParams(location.search).has('seed')) {
    await seed();
    history.replaceState(null, '', location.pathname + location.hash);
  }
  applyTheme();
  render();
  onChange(() => {
    applyTheme();
    render();
    updateBadge();
  });
  window.addEventListener('hashchange', render);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  // Re-render when coming back on a new day (the app may stay alive for days on iOS).
  let day = todayKey();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && todayKey() !== day) {
      day = todayKey();
      render();
    }
  });

  pomodoro.init();
  startNudges();
  navigator.storage?.persist?.().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}

boot();
