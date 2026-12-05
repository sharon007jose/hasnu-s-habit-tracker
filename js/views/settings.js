import { state, saveSettings, exportData, importData, wipe } from '../store.js';
import * as N from '../notify.js';
import { esc, todayKey } from '../util.js';
import { confirmSheet, toast, icon } from '../ui.js';

export const title = () => 'Settings';
export const back = '#/today';

export function render(root) {
  const s = state.settings;
  const perm = N.permission();
  const standalone = N.isStandalone();

  let notifHtml;
  if (perm === 'granted' && s.notif) notifHtml = `<p class="ok-text">${icon('check', 16)} Notifications are on</p>`;
  else if (perm === 'denied') notifHtml = `<p class="muted small">Notifications are blocked. Turn them on in iOS Settings → Notifications → Hasnu’s Habits.</p>`;
  else if (!standalone) notifHtml = `<p class="muted small">Add the app to your Home Screen first (Share → Add to Home Screen), then open it from there to turn on notifications.</p>`;
  else if (perm === 'unsupported') notifHtml = `<p class="muted small">This browser doesn’t support notifications. iOS 16.4 or later is needed.</p>`;
  else notifHtml = `<button class="btn primary" data-enable>${icon('bell', 18)} Enable reminders</button>`;

  root.innerHTML = `
    ${
      !standalone
        ? `<section class="card install">
            <h3>Install on your iPhone</h3>
            <ol><li>Open this page in <b>Safari</b></li><li>Tap the <b>Share</b> button</li><li>Choose <b>Add to Home Screen</b></li></ol>
          </section>`
        : ''
    }

    <section class="card form">
      <h3>You</h3>
      <label class="field"><span>Your name</span><input name="name" value="${esc(s.name)}" maxlength="24"></label>
      <label class="field"><span>Sleep goal (hours)</span><input name="sleepGoal" type="number" min="5" max="11" step="0.5" value="${s.sleepGoal}" inputmode="decimal"></label>
      <div class="field"><span>Theme</span>
        <div class="segmented">${['auto', 'light', 'dark'].map((t) => `<button class="${s.theme === t ? 'on' : ''}" data-theme="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
      </div>
    </section>

    <section class="card form">
      <h3>Reminders</h3>
      <p class="muted small">At these times, any habits left for the day show up as a gentle nudge, and the app icon shows how many are left.</p>
      <ul class="time-list">
        ${s.nudgeTimes
          .map((t, i) => `<li><input type="time" value="${t}" data-time="${i}"><button class="icon-btn sm" data-rm="${i}" aria-label="Remove">${icon('close', 16)}</button></li>`)
          .join('')}
      </ul>
      ${s.nudgeTimes.length < 5 ? `<button class="link" data-addtime>${icon('plus', 16)} Add a time</button>` : ''}
      <div class="notif-box">${notifHtml}</div>
      <p class="muted tiny">This app keeps everything on your phone and has no server, so iOS can only deliver notifications while the app is open or was recently in use. Opening it once a day keeps the reminders working.</p>
    </section>

    <section class="card">
      <h3>Quotes</h3>
      <a class="list-row" href="#/quotes"><span class="lr-main"><b>Our quotes & library</b><span class="muted small">${state.quotes.length} of your own</span></span>${icon('right', 18)}</a>
    </section>

    <section class="card">
      <h3>Your data</h3>
      <p class="muted small">Everything is stored only on this phone. Make a backup now and then.</p>
      <div class="btn-col">
        <button class="btn ghost" data-export>Export backup</button>
        <label class="btn ghost file-btn">Import backup<input type="file" accept="application/json,.json" data-import hidden></label>
        <button class="btn ghost danger-text" data-wipe>Erase everything</button>
      </div>
    </section>

    <p class="muted tiny center">Made with love for ${esc(s.name)} ♡</p>
  `;

  const nameIn = root.querySelector('[name=name]');
  nameIn.onchange = () => saveSettings({ name: nameIn.value.trim() || 'Hasnu' });
  const goalIn = root.querySelector('[name=sleepGoal]');
  goalIn.onchange = () => {
    const v = parseFloat(goalIn.value);
    if (v >= 4 && v <= 12) saveSettings({ sleepGoal: v });
  };
  root.querySelectorAll('[data-theme]').forEach((b) => (b.onclick = () => saveSettings({ theme: b.dataset.theme })));

  const times = () => [...s.nudgeTimes];
  root.querySelectorAll('[data-time]').forEach(
    (inp) =>
      (inp.onchange = () => {
        if (!inp.value) return;
        const t = times();
        t[+inp.dataset.time] = inp.value;
        saveSettings({ nudgeTimes: [...new Set(t)].sort() });
      })
  );
  root.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => saveSettings({ nudgeTimes: times().filter((_, i) => i !== +b.dataset.rm) })));
  root.querySelector('[data-addtime]')?.addEventListener('click', () => {
    const t = times();
    const candidates = ['08:00', '12:30', '18:00', '21:00', '22:00'].filter((x) => !t.includes(x));
    saveSettings({ nudgeTimes: [...t, candidates[0] || '20:00'].sort() });
  });
  root.querySelector('[data-enable]')?.addEventListener('click', async () => {
    const p = await N.enable();
    toast(p === 'granted' ? 'Reminders enabled' : 'Notifications not allowed');
    render(root);
  });

  root.querySelector('[data-export]').onclick = async () => {
    const json = JSON.stringify(exportData(), null, 2);
    const name = `hasnus-habits-${todayKey()}.json`;
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Hasnu’s Habits backup' });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  root.querySelector('[data-import]').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!(await confirmSheet('Replace everything on this phone with this backup?', 'Import'))) return;
      await importData(data);
      toast('Backup restored');
    } catch (err) {
      toast(err.message || 'Could not read that file');
    }
  };
  root.querySelector('[data-wipe]').onclick = async () => {
    if (await confirmSheet('Erase all habits, sleep logs, quotes and settings? This can’t be undone.', 'Erase')) {
      await wipe();
      localStorage.clear();
      toast('All cleared');
    }
  };
}
