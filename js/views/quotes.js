import { state, saveQuote, deleteQuote, toggleFavBuiltin } from '../store.js';
import { BUILTIN_QUOTES } from '../quotes.js';
import { esc } from '../util.js';
import { openSheet, confirmSheet, toast, icon } from '../ui.js';

export const title = () => 'Quotes';
export const back = '#/today';

let tab = 'ours';

function openQuoteSheet(q = null) {
  openSheet(
    `<h3 class="sheet-title">${q ? 'Edit quote' : 'Add a quote'}</h3>
     <form class="form" data-form>
       <label class="field"><span>Quote</span><textarea name="text" rows="4" required maxlength="300" placeholder="Something that makes you smile…">${esc(q?.text || '')}</textarea></label>
       <label class="field"><span>From (optional)</span><input name="author" maxlength="60" placeholder="Me, you, a favourite book…" value="${esc(q?.author || '')}"></label>
       <div class="btn-row">
         ${q ? `<button type="button" class="btn ghost danger-text" data-del>Delete</button>` : `<button type="button" class="btn ghost" data-close>Cancel</button>`}
         <button class="btn primary">Save</button>
       </div>
     </form>`,
    (el, close) => {
      const f = el.querySelector('[data-form]');
      f.onsubmit = async (e) => {
        e.preventDefault();
        await saveQuote({ ...(q ? { id: q.id } : {}), text: f.text.value.trim(), author: f.author.value.trim() });
        close();
        toast(q ? 'Quote updated' : 'Quote added to the daily mix');
      };
      el.querySelector('[data-del]')?.addEventListener('click', async () => {
        close();
        if (await confirmSheet('Delete this quote?', 'Delete')) deleteQuote(q.id);
      });
      if (!q) setTimeout(() => f.text.focus(), 300);
    }
  );
}

export function render(root) {
  const favs = new Set(state.settings.favBuiltins);
  const mine = state.quotes;

  root.innerHTML = `
    <div class="segmented">
      <button class="${tab === 'ours' ? 'on' : ''}" data-tab="ours">Our quotes (${mine.length})</button>
      <button class="${tab === 'all' ? 'on' : ''}" data-tab="all">Library (${BUILTIN_QUOTES.length})</button>
    </div>
    ${
      tab === 'ours'
        ? `<button class="btn primary block" data-add>${icon('plus', 18)} Add a quote</button>
           ${
             mine.length
               ? `<ul class="quote-list">${mine
                   .map((q) => `<li><button class="quote-item" data-edit="${q.id}"><p>${esc(q.text)}</p>${q.author ? `<span>— ${esc(q.author)}</span>` : ''}</button></li>`)
                   .join('')}</ul>`
               : `<div class="card empty"><p>Write down the little lines that mean something to you both. They’ll show up on the Today screen more often than the library ones.</p></div>`
           }`
        : `<p class="muted small center hint">Star a quote to see it more often.</p>
           <ul class="quote-list">${BUILTIN_QUOTES.map(
             (q, i) => `<li><div class="quote-item">
               <p>${esc(q.text)}</p>${q.author ? `<span>— ${esc(q.author)}</span>` : ''}
               <button class="icon-btn sm star ${favs.has(i) ? 'on' : ''}" data-fav="${i}" aria-label="Favourite">${icon('star', 18)}</button>
             </div></li>`
           ).join('')}</ul>`
    }
  `;
  root.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { tab = b.dataset.tab; render(root); }));
  root.querySelector('[data-add]')?.addEventListener('click', () => openQuoteSheet());
  root.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => openQuoteSheet(state.quotes.find((q) => q.id === b.dataset.edit))));
  root.querySelectorAll('[data-fav]').forEach((b) => (b.onclick = () => toggleFavBuiltin(+b.dataset.fav)));
}
