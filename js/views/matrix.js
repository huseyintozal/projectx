// Eisenhower matrisi: önemli / acil
import { ICON, esc, today, addDays } from '../util.js';
import { get, update } from '../store.js';
import { openTasks } from '../logic.js';
import { taskRow, sortTasks } from '../tasks-ui.js';
import { registerActions, toast, haptic } from '../ui.js';
import { topbar } from './common.js';

const important = (i) => i.priority === 1 || i.priority === 2;
const urgent = (i) => !!i.due && i.due <= addDays(1);

const Q = [
  { id: 'q1', title: 'Hemen yap', sub: 'Önemli · Acil', emoji: '🔥', test: (i) => important(i) && urgent(i) },
  { id: 'q2', title: 'Planla', sub: 'Önemli · Acil değil', emoji: '🗓️', test: (i) => important(i) && !urgent(i) },
  { id: 'q3', title: 'Devret / hızlı bitir', sub: 'Önemsiz · Acil', emoji: '⚡', test: (i) => !important(i) && urgent(i) },
  { id: 'q4', title: 'Ele / sonra', sub: 'Önemsiz · Acil değil', emoji: '🧺', test: (i) => !important(i) && !urgent(i) },
];

function render() {
  const open = openTasks().filter((i) => !i.someday || i.due);
  return `${topbar('Öncelik matrisi', 'Önemli olanı acil olandan ayır. Görevleri sürükleyip bırakabilir ya da oklarla taşıyabilirsin.')}
  <div class="matrix">
    ${Q.map((q) => {
      const list = open.filter(q.test).sort(sortTasks);
      return `<div class="quad ${q.id}" data-q="${q.id}">
        <div class="quad-head"><span>${q.emoji}</span><div><b>${q.title}</b><small>${q.sub}</small></div><span class="count">${list.length}</span></div>
        <div class="quad-list">${list.length ? list.map((i) => `<div class="drag" draggable="true" data-drag="${i.id}">${taskRow(i, { compact: true })}<div class="qmove">${Q.filter((x) => x.id !== q.id).map((x) => `<button data-act="mx-move" data-id="${i.id}" data-v="${x.id}" title="${x.title}">${x.emoji}</button>`).join('')}</div></div>`).join('') : '<p class="muted small pad">Boş</p>'}</div>
      </div>`;
    }).join('')}
  </div>`;
}

function moveTo(it, q) {
  const t = today();
  const patch = {};
  const imp = q === 'q1' || q === 'q2';
  const urg = q === 'q1' || q === 'q3';
  if (imp && !important(it)) patch.priority = 1;
  if (!imp && important(it)) patch.priority = 3;
  if (urg && !urgent(it)) patch.due = t;
  if (!urg && urgent(it)) patch.due = addDays(7, t);
  patch.someday = false;
  update('items', it, patch);
  haptic();
  toast(`Taşındı: ${Q.find((x) => x.id === q).title}`);
}

let dragId = null;
document.addEventListener('dragstart', (e) => { const d = e.target.closest?.('[data-drag]'); if (d) { dragId = d.dataset.drag; e.dataTransfer.effectAllowed = 'move'; d.classList.add('dragging'); } });
document.addEventListener('dragend', (e) => { e.target.closest?.('[data-drag]')?.classList.remove('dragging'); document.querySelectorAll('.quad.over').forEach((x) => x.classList.remove('over')); });
document.addEventListener('dragover', (e) => { const q = e.target.closest?.('.quad'); if (q && dragId) { e.preventDefault(); q.classList.add('over'); } });
document.addEventListener('dragleave', (e) => { const q = e.target.closest?.('.quad'); if (q && !q.contains(e.relatedTarget)) q.classList.remove('over'); });
document.addEventListener('drop', (e) => {
  const q = e.target.closest?.('.quad');
  if (!q || !dragId) return;
  e.preventDefault();
  const it = get('items', dragId);
  dragId = null;
  if (it) moveTo(it, q.dataset.q);
});

registerActions({
  'mx-move': (el) => { const it = get('items', el.dataset.id); if (it) moveTo(it, el.dataset.v); },
});

export default { id: 'matrix', title: 'Matris', icon: ICON.matrix, render };
