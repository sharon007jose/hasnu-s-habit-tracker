// Shared UI bits: bottom sheets, toasts, confirmation, SVG charts and icons.
import { esc } from './util.js';

export function openSheet(html, onMount) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-backdrop"></div>
    <div class="sheet" role="dialog" aria-modal="true"><div class="sheet-handle"></div>${html}</div>`;
  document.getElementById('sheet-root').append(wrap);
  document.body.classList.add('sheet-open');
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  const close = () => {
    wrap.classList.remove('open');
    document.body.classList.remove('sheet-open');
    setTimeout(() => wrap.remove(), 280);
  };
  wrap.querySelector('.sheet-backdrop').addEventListener('click', close);
  wrap.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  onMount?.(wrap.querySelector('.sheet'), close);
  return close;
}

export function confirmSheet(message, okLabel = 'Confirm', danger = true) {
  return new Promise((resolve) => {
    let answered = false;
    openSheet(
      `<p class="sheet-msg">${esc(message)}</p>
       <div class="btn-row">
         <button class="btn ghost" data-close>Cancel</button>
         <button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(okLabel)}</button>
       </div>`,
      (el, close) => {
        el.querySelector('[data-ok]').onclick = () => { answered = true; resolve(true); close(); };
        el.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => !answered && resolve(false)));
        el.parentElement.querySelector('.sheet-backdrop').addEventListener('click', () => !answered && resolve(false));
      }
    );
  });
}

let toastTimer;
export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    document.body.append(t);
  }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// Progress ring. pct 0..1
export function ring(pct, { size = 84, stroke = 7, color = 'var(--accent)', label = `${Math.round(pct * 100)}%`, sub = '' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-label="${esc(label)}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--track)" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, Math.max(0, pct)))}" transform="rotate(-90 ${size / 2} ${size / 2})" class="ring-fill"/>
    <text x="50%" y="${sub ? '46%' : '50%'}" text-anchor="middle" dominant-baseline="central" class="ring-label">${esc(label)}</text>
    ${sub ? `<text x="50%" y="66%" text-anchor="middle" dominant-baseline="central" class="ring-sub">${esc(sub)}</text>` : ''}
  </svg>`;
}

// Simple vertical bar chart. values may contain null (no data).
export function barChart({ values, labels, max, goal = null, color = 'var(--accent)', fmt = (v) => v, highlight = -1, height = 150 }) {
  const W = 320, H = height, top = 18, bottom = 22, n = values.length;
  const plotH = H - top - bottom;
  const slot = W / n;
  const bw = Math.min(26, slot * 0.55);
  const m = max || Math.max(1, ...values.filter((v) => v != null), goal || 0);
  const y = (v) => top + plotH * (1 - v / m);
  let out = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">`;
  out += `<line x1="0" x2="${W}" y1="${top + plotH}" y2="${top + plotH}" class="axis"/>`;
  if (goal != null) out += `<line x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/>`;
  values.forEach((v, i) => {
    const cx = slot * i + slot / 2;
    if (v != null && v > 0) {
      const h = Math.max(3, plotH * (v / m));
      out += `<rect x="${cx - bw / 2}" y="${top + plotH - h}" width="${bw}" height="${h}" rx="${Math.min(6, bw / 2)}" fill="${color}" opacity="${highlight === -1 || highlight === i ? 1 : 0.55}"/>`;
      out += `<text x="${cx}" y="${top + plotH - h - 5}" text-anchor="middle" class="bar-val">${esc(fmt(v))}</text>`;
    } else {
      out += `<circle cx="${cx}" cy="${top + plotH - 3}" r="2" class="nodata"/>`;
    }
    out += `<text x="${cx}" y="${H - 6}" text-anchor="middle" class="bar-lbl">${esc(labels[i])}</text>`;
  });
  return out + '</svg>';
}

// Thin line icons (stroke = currentColor).
const P = {
  today: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.4 2.4 4.8-5"/>',
  habits: '<rect x="3.5" y="4.5" width="17" height="16" rx="3"/><path d="M3.5 9h17M8 2.8v3.4M16 2.8v3.4"/><circle cx="8.5" cy="13.5" r=".9" fill="currentColor"/><circle cx="12" cy="13.5" r=".9" fill="currentColor"/><circle cx="15.5" cy="13.5" r=".9" fill="currentColor"/><circle cx="8.5" cy="17" r=".9" fill="currentColor"/>',
  sleep: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  focus: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.6M9.5 2.8h5"/>',
  insights: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  left: '<path d="M14.5 6l-6 6 6 6"/>',
  right: '<path d="M9.5 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  shuffle: '<path d="M4 7h3.5c4 0 5 10 9 10H20M17 14l3 3-3 3M4 17h3.5c1.6 0 2.7-1.6 3.6-3.5M13 9.5c.9-1.4 2-2.5 3.5-2.5H20M17 4l3 3-3 3"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>',
  skip: '<path d="M6 5.5v13l9-6.5zM18 5.5v13"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>',
  quote: '<path d="M9.5 7C6.5 8 5 10.5 5 13.5V17h4.5v-4.5H7.2C7.4 10.6 8.4 9.4 10 8.8zM18.5 7c-3 1-4.5 3.5-4.5 6.5V17h4.5v-4.5h-2.3c.2-1.9 1.2-3.1 2.8-3.7z"/>',
};
export const icon = (name, size = 22, cls = '') =>
  `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
