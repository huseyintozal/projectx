// Notlar: renkli kartlar
import { ICON, esc, linkify, lower, relTime } from '../util.js';
import { all } from '../store.js';
import { areaOf } from '../logic.js';
import { registerActions } from '../ui.js';
import { topbar, empty } from './common.js';

let q = '';

function noteCard(n) {
  const a = areaOf(n.area);
  return `<article class="note-card" data-act="task-open" data-id="${n.id}" style="--note-color:${esc(n.color || 'transparent')}">
    ${n.pinned ? `<span class="pin-ic">${ICON.pin}</span>` : ''}
    ${n.text ? `<h4>${linkify(n.text)}</h4>` : ''}
    ${n.note ? `<div class="note-body">${linkify(n.note)}</div>` : ''}
    <div class="meta">${a ? `<span class="m-area" style="--c:${esc(a.color)}">${esc(a.icon)} ${esc(a.name)}</span>` : ''}${n.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join('')}<span>${relTime(n.updatedAt)}</span></div>
  </article>`;
}

function render() {
  const notes = all('items').filter((i) => i.type === 'note' && (!q || lower(`${i.text} ${i.note} ${i.tags.join(' ')}`).includes(lower(q))))
    .sort((a, b) => (a.pinned !== b.pinned ? (a.pinned ? -1 : 1) : b.updatedAt - a.updatedAt));
  return `${topbar('Notlar', '', `<button class="btn primary sm" data-act="quick-add" data-type="note">${ICON.plus}<span class="hide-xs">Not</span></button>`)}
  <div class="searchline"><input type="search" placeholder="Notlarda ara…" value="${esc(q)}" data-input="notes-search"></div>
  ${notes.length ? `<div class="notes-grid">${notes.map(noteCard).join('')}</div>` : empty('📝', q ? 'Sonuç yok' : 'Henüz not yok', 'Şifreler değil ama fikirler, listeler, tarifler, film önerileri… hepsi buraya.')}`;
}

registerActions({
  'notes-search': (el) => { q = el.value; clearTimeout(el._t); el._t = setTimeout(() => window.dispatchEvent(new Event('rerender')), 150); },
});

export default { id: 'notes', title: 'Notlar', icon: ICON.notes, render };
