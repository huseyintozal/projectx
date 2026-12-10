// Hedefler: hayat alanlarına bağlı, görevlerle ilerleyen hedefler
import { ICON, esc, today, diffDays, shortDate, uid } from '../util.js';
import { all, get, add, update, remove } from '../store.js';
import { goalProgress, goalTasks, areasSorted, areaOf } from '../logic.js';
import { registerActions, openSheet, rerenderSheet, ring, toast, confetti, chime, confirmSheet } from '../ui.js';
import { taskRow, sortTasks, celebrateXp } from '../tasks-ui.js';
import { topbar, section, empty } from './common.js';

const GOAL_ICONS = ['🎯', '🏆', '💪', '📚', '💰', '🏠', '✈️', '🧠', '❤️', '🎓', '🏃', '🎸', '💼', '🌱', '🚀', '⭐'];
let areaFilter = '';

function dueLabel(g) {
  if (!g.due) return '';
  const n = diffDays(today(), g.due);
  if (n < 0) return `<span class="overdue">${-n} gün geçti</span>`;
  if (n === 0) return '<span class="overdue">Bugün son gün</span>';
  return `${n} gün kaldı · ${shortDate(g.due)}`;
}

function goalCard(g) {
  const p = goalProgress(g);
  const a = areaOf(g.area);
  const ts = goalTasks(g);
  const color = a?.color || 'var(--accent)';
  const sub = g.mode === 'tasks' ? `${ts.filter((t) => t.done).length}/${ts.length} adım` : g.mode === 'number' ? `${g.current} / ${g.target} ${esc(g.unit)}` : `%${Math.round(g.current)}`;
  const next = ts.filter((t) => !t.done).sort(sortTasks)[0];
  return `<button class="gcard${g.done ? ' done' : ''}" data-act="goal-open" data-id="${g.id}" style="--c:${esc(color)}">
    <div class="gcard-top">
      ${ring(p, 64, 6, color, `<b>${Math.round(p * 100)}</b><small>%</small>`)}
      <div class="gcard-text"><span class="g-ic">${esc(g.icon)}</span><b>${esc(g.title)}</b>
        <small class="muted">${a ? `${esc(a.icon)} ${esc(a.name)} · ` : ''}${sub}</small>
        ${g.due && !g.done ? `<small class="muted">${dueLabel(g)}</small>` : ''}
        ${g.done ? '<small class="ok">Tamamlandı 🏆</small>' : ''}
      </div>
    </div>
    ${next && !g.done ? `<div class="gcard-next"><span class="muted small">Sıradaki adım:</span> ${esc(next.text)}</div>` : ''}
  </button>`;
}

function render() {
  const goals = all('goals').filter((g) => !areaFilter || g.area === areaFilter);
  const active = goals.filter((g) => !g.done).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const done = goals.filter((g) => g.done);
  const areas = areasSorted();
  return `${topbar('Hedefler', 'Büyük hayaller, küçük adımlar. Her hedefe görevler bağla; bitirdikçe ilerler.', `<button class="btn primary sm" data-act="goal-new">${ICON.plus}<span class="hide-xs">Yeni</span></button>`)}
  <div class="chipbar"><button class="fchip${!areaFilter ? ' active' : ''}" data-act="goal-area" data-v="">Tümü</button>${areas.map((a) => `<button class="fchip${areaFilter === a.id ? ' active' : ''}" data-act="goal-area" data-v="${a.id}">${esc(a.icon)} ${esc(a.name)}</button>`).join('')}</div>
  ${active.length ? `<div class="ggrid">${active.map(goalCard).join('')}</div>` : empty('🎯', 'Henüz hedef yok', 'Bu yıl neyi başarmak istiyorsun? Bir hedef koy, onu küçük adımlara böl.', `<button class="btn primary" data-act="goal-new">${ICON.plus} Hedef ekle</button>`)}
  ${done.length ? section(`Başarılanlar · ${done.length}`, `<div class="ggrid">${done.map(goalCard).join('')}</div>`) : ''}`;
}

/* ---------- Ayrıntı ---------- */
let detailId = null;
function detailHTML() {
  const g = get('goals', detailId);
  if (!g || g.deleted) return '<p>Bulunamadı</p>';
  const p = goalProgress(g);
  const a = areaOf(g.area);
  const color = a?.color || 'var(--accent)';
  const ts = goalTasks(g).sort((x, y) => (x.done - y.done) || sortTasks(x, y));
  return `<div class="detail-head" style="--c:${esc(color)}">
    ${ring(p, 76, 7, color, `<b>${Math.round(p * 100)}</b><small>%</small>`)}
    <div><h2>${esc(g.icon)} ${esc(g.title)}</h2><small class="muted">${a ? `${esc(a.icon)} ${esc(a.name)}` : 'Alan yok'}${g.due ? ` · ${dueLabel(g)}` : ''}</small></div>
  </div>
  ${g.why ? `<div class="why"><span class="muted small">Neden önemli?</span><p>${esc(g.why)}</p></div>` : ''}
  ${g.mode === 'number' ? `<div class="counter big"><button class="icon-btn" data-act="goal-step" data-id="${g.id}" data-v="-1">−</button>
    <input type="number" class="num-input" value="${g.current}" data-change="goal-set" data-id="${g.id}"><span class="muted">/ ${g.target} ${esc(g.unit)}</span>
    <button class="icon-btn" data-act="goal-step" data-id="${g.id}" data-v="1">+</button></div>` : ''}
  ${g.mode === 'manual' ? `<div class="field"><label>İlerleme: %${Math.round(g.current)}</label><input type="range" min="0" max="100" step="5" value="${g.current}" data-change="goal-set" data-id="${g.id}"></div>` : ''}
  <div class="field"><label>Adımlar (görevler)</label>
    ${ts.length ? `<div class="items">${ts.map((t) => taskRow(t, { showArea: false })).join('')}</div>` : '<p class="muted small">Bu hedefe giden ilk adım ne? Aşağıya yaz.</p>'}
    <div class="inline-add"><span class="plus-ic">${ICON.plus}</span><input placeholder="Adım ekle… (yarın, #etiket, !)" data-enter="goal-add-step" data-id="${g.id}" enterkeyhint="done"></div>
  </div>
  <div class="sheet-foot">
    <button class="btn ghost" data-act="goal-edit" data-id="${g.id}">${ICON.edit} Düzenle</button>
    <button class="btn ${g.done ? 'ghost' : 'primary'}" data-act="goal-complete" data-id="${g.id}">${g.done ? 'Yeniden aç' : 'Hedefe ulaştım 🏆'}</button>
  </div>`;
}

/* ---------- Düzenleyici ---------- */
let gd = null;
export function openGoalEditor(id, defaults = {}) {
  const g = id ? get('goals', id) : null;
  gd = { id: g?.id || uid(), isNew: !g, d: g ? JSON.parse(JSON.stringify(g)) : { title: '', why: '', icon: '🎯', area: areaFilter || '', due: null, mode: 'tasks', current: 0, target: 10, unit: '', ...defaults } };
  openSheet({ html: goalEdHTML, onClose: saveGoal, cls: 'editor' });
}
function goalEdHTML() {
  const d = gd.d;
  return `<h2>${gd.isNew ? 'Yeni hedef' : 'Hedefi düzenle'}</h2>
  <input class="input lg" placeholder="Hedefin ne? (ör. Yarı maraton koş)" value="${esc(d.title)}" data-input="gd-text" data-k="title" ${gd.isNew ? 'data-autofocus' : ''}>
  <textarea class="input" rows="2" placeholder="Bu neden senin için önemli? (zor günlerde sana hatırlatacağız)" data-input="gd-text" data-k="why">${esc(d.why)}</textarea>
  <div class="field"><label>Simge</label><div class="emoji-grid">${GOAL_ICONS.map((i) => `<button class="${d.icon === i ? 'active' : ''}" data-act="gd-set" data-k="icon" data-v="${i}">${i}</button>`).join('')}</div></div>
  <div class="field"><label>Hayat alanı</label><div class="chips">
    <button class="chip${!d.area ? ' active' : ''}" data-act="gd-set" data-k="area" data-v="">Yok</button>
    ${areasSorted().map((a) => `<button class="chip${d.area === a.id ? ' active' : ''}" data-act="gd-set" data-k="area" data-v="${a.id}">${esc(a.icon)} ${esc(a.name)}</button>`).join('')}
  </div></div>
  <div class="field"><label>Son tarih</label><div class="chips"><input type="date" class="date-input" value="${d.due || ''}" data-change="gd-due">${d.due ? '<button class="chip ghost" data-act="gd-set" data-k="due" data-v="">Temizle</button>' : ''}</div></div>
  <div class="field"><label>İlerleme nasıl ölçülsün?</label>
    <div class="seg">${[['tasks', 'Adımlarla'], ['number', 'Sayıyla'], ['manual', 'Elle %']].map(([k, l]) => `<button class="${d.mode === k ? 'active' : ''}" data-act="gd-set" data-k="mode" data-v="${k}">${l}</button>`).join('')}</div>
    ${d.mode === 'number' ? `<div class="chips"><span class="muted small">Hedef</span><input type="number" class="num-input" value="${d.target}" data-change="gd-num" data-k="target"><input class="input sm" placeholder="birim (kg, km, kitap, ₺…)" value="${esc(d.unit)}" data-input="gd-text" data-k="unit"><span class="muted small">Şu an</span><input type="number" class="num-input" value="${d.current}" data-change="gd-num" data-k="current"></div>` : ''}
    <small class="muted">${{ tasks: 'Bu hedefe bağladığın görevler bittikçe ilerler.', number: 'Örn. 0/12 kitap, 0/5000 ₺ birikim.', manual: 'İlerlemeyi kendin ayarlarsın.' }[d.mode]}</small>
  </div>
  <div class="sheet-foot">${gd.isNew ? '<span></span>' : '<button class="btn danger" data-act="gd-delete">Sil</button>'}<button class="btn primary" data-act="gd-save">${gd.isNew ? 'Oluştur' : 'Kaydet'}</button></div>`;
}
function saveGoal() {
  if (!gd || gd.discard) { gd = null; return; }
  const { id, isNew, d } = gd;
  gd = null;
  if (!d.title.trim()) return;
  if (isNew) {
    add('goals', { ...d, id, title: d.title.trim() });
    toast(`${d.icon} Hedef eklendi. Şimdi ilk adımı yaz!`);
    detailId = id;
    setTimeout(() => openSheet({ html: detailHTML, refresh: (s) => rerenderSheet(s) }), 250);
  } else {
    const g = get('goals', id);
    if (g) update('goals', g, { ...d, title: d.title.trim() });
  }
}

registerActions({
  'goal-area': (el) => { areaFilter = el.dataset.v; window.dispatchEvent(new Event('rerender')); },
  'goal-new': () => openGoalEditor(null),
  'goal-open': (el) => { detailId = el.dataset.id; openSheet({ html: detailHTML, refresh: (s) => rerenderSheet(s) }); },
  'goal-edit': (el) => { el.closest('dialog').close(); openGoalEditor(el.dataset.id); },
  'goal-step': (el) => { const g = get('goals', el.dataset.id); update('goals', g, { current: g.current + Number(el.dataset.v) }); },
  'goal-set': (el) => { const g = get('goals', el.dataset.id); update('goals', g, { current: Number(el.value) || 0 }); },
  'goal-add-step': async (el) => {
    const raw = el.value.trim();
    if (!raw) return;
    const { parseQuick } = await import('../parse.js');
    const g = get('goals', el.dataset.id);
    const p = parseQuick(raw);
    add('items', { id: uid(), type: 'todo', text: p.text, tags: p.tags, due: p.due, time: p.time, duration: p.duration, priority: p.priority, repeat: p.repeat, area: p.area || g.area, goalId: g.id, remind: p.remind });
    requestAnimationFrame(() => document.querySelector('[data-enter="goal-add-step"]')?.focus());
  },
  'goal-complete': (el) => {
    const g = get('goals', el.dataset.id);
    if (g.done) { update('goals', g, { done: false, completedAt: null }); return; }
    celebrateXp(() => update('goals', g, { done: true, completedAt: Date.now() }), el);
    chime('level');
    confetti({ count: 200 });
    toast(`🏆 ${g.title} — tebrikler, başardın!`);
  },
  'gd-text': (el) => { gd.d[el.dataset.k] = el.value; },
  'gd-num': (el) => { gd.d[el.dataset.k] = Number(el.value) || 0; },
  'gd-due': (el) => { gd.d.due = el.value || null; rerenderSheet(); },
  'gd-set': (el) => { gd.d[el.dataset.k] = el.dataset.v || (el.dataset.k === 'due' ? null : ''); rerenderSheet(); },
  'gd-save': (el) => el.closest('dialog').close(),
  'gd-delete': async (el) => {
    const id = gd.id;
    gd.discard = true;
    el.closest('dialog').close();
    if (await confirmSheet({ title: 'Hedef silinsin mi?', text: 'Bağlı görevler silinmez, sadece hedeften ayrılır.', ok: 'Sil', danger: true })) {
      const g = get('goals', id);
      if (g) remove('goals', g);
    }
  },
});

export default { id: 'goals', title: 'Hedefler', icon: ICON.goals, render };
