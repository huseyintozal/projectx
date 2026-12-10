// Görev satırı, görev düzenleyici ve hızlı ekleme
import { $, $$, esc, linkify, ICON, today, addDays, dayLabel, durLabel, uid, lower, DAYS_SHORT } from './util.js';
import { all, get, add, update, remove, N, canonCol, settings } from './store.js';
import { completeTask, repeatLabel, areasSorted, areaOf, isOverdue, levelInfo, totals, firstOccurrence } from './logic.js';
import { parseQuick, chipsFor } from './parse.js';
import { registerActions, openSheet, rerenderSheet, toast, haptic, chime, burstFrom, confetti, confirmSheet } from './ui.js';

export const NOTE_COLORS = ['', '#f59f00', '#e64980', '#7950f2', '#1c7ed6', '#12b886', '#fa5252', '#868e96'];
const PRIO = ['', 'Yüksek', 'Orta', 'Düşük'];

/* ---------- Satır ---------- */
export function taskRow(it, { showDate = true, showArea = true, compact = false, ghostDate = null } = {}) {
  const meta = [];
  const t = today();
  if (it.time) meta.push(`<span class="m-time">${ICON.clock}${it.time}${it.duration ? ` · ${durLabel(it.duration)}` : ''}</span>`);
  else if (it.duration) meta.push(`<span>${ICON.clock}${durLabel(it.duration)}</span>`);
  if (showDate && it.due && !ghostDate) {
    const cls = isOverdue(it) ? 'overdue' : it.due === t ? 'today' : '';
    meta.push(`<span class="${cls}">${ICON.calendar}${dayLabel(it.due)}</span>`);
  }
  if (it.someday && !it.due) meta.push(`<span>${ICON.moon}Bir gün</span>`);
  if (it.repeat) meta.push(`<span>${ICON.repeat}${esc(repeatLabel(it.repeat))}</span>`);
  if (it.checklist.length) {
    const d = it.checklist.filter((c) => c.done).length;
    meta.push(`<span class="${d === it.checklist.length ? 'today' : ''}">${ICON.list}${d}/${it.checklist.length}</span>`);
  }
  if (it.note && !compact) meta.push(`<span>${ICON.text}</span>`);
  if (it.remind && it.time && !it.done) meta.push(`<span>${ICON.bell}</span>`);
  const area = showArea && areaOf(it.area);
  if (area) meta.push(`<span class="m-area" style="--c:${esc(area.color)}">${esc(area.icon)} ${esc(area.name)}</span>`);
  const goal = it.goalId && get('goals', it.goalId);
  if (goal && !goal.deleted) meta.push(`<span class="m-goal">${esc(goal.icon)} ${esc(goal.title)}</span>`);
  it.tags.forEach((tg) => meta.push(`<span class="tag">#${esc(tg)}</span>`));
  return `<div class="item${it.done ? ' done' : ''}${ghostDate ? ' ghost' : ''}" data-id="${it.id}">
    <button class="check${it.priority ? ' p' + it.priority : ''}" data-act="task-toggle" data-id="${it.id}" aria-label="${it.done ? 'Geri al' : 'Tamamla'}">${ICON.check}</button>
    <div class="body" data-act="task-open" data-id="${it.id}">
      <div class="text">${linkify(it.text) || '<span class="muted">Başlıksız</span>'}</div>
      ${meta.length ? `<div class="meta">${meta.join('')}</div>` : ''}
    </div>
    ${it.pinned ? `<span class="pin-ic">${ICON.pin}</span>` : ''}
  </div>`;
}

export const taskList = (items, opts) => (items.length ? `<div class="items">${items.map((i) => taskRow(i, opts)).join('')}</div>` : '');

export function sortTasks(a, b) {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  const ad = a.due || '9999', bd = b.due || '9999';
  if (ad !== bd) return ad < bd ? -1 : 1;
  const at = a.time || '99', bt = b.time || '99';
  if (at !== bt) return at < bt ? -1 : 1;
  const ap = a.priority || 9, bp = b.priority || 9;
  if (ap !== bp) return ap - bp;
  return a.createdAt - b.createdAt;
}

/* ---------- Tamamlama + ödül ---------- */
export function celebrateXp(fn, el) {
  const before = levelInfo(totals());
  const res = fn();
  const after = levelInfo(totals());
  const gained = after.xp - before.xp;
  if (gained > 0 && el) floatText(el, `+${gained} XP`);
  if (after.level > before.level) {
    setTimeout(() => {
      chime('level');
      confetti({ count: 160 });
      openSheet({
        html: `<div class="levelup"><div class="lv-badge">${after.level}</div><h2>Seviye atladın!</h2>
          <p class="muted">Artık <b>${esc(after.name)}</b> seviyesindesin. Böyle devam!</p>
          <div class="sheet-foot"><span></span><button class="btn primary" onclick="this.closest('dialog').close()">Harika</button></div></div>`,
      });
    }, 350);
  }
  return res;
}

export function floatText(el, text) {
  const r = el.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = 'float-xp';
  f.textContent = text;
  f.style.left = `${r.left + r.width / 2}px`;
  f.style.top = `${r.top}px`;
  (el.closest('dialog') || document.body).appendChild(f);
  setTimeout(() => f.remove(), 1100);
}

function toggleTask(el) {
  const it = get('items', el.dataset.id);
  if (!it) return;
  const wasDone = it.done;
  const row = el.closest('.item');
  if (!wasDone) {
    row?.classList.add('completing');
    haptic(15);
    chime('done');
    burstFrom(el, it.priority === 1 ? 50 : 24);
  }
  const res = celebrateXp(() => completeTask(it), el);
  if (wasDone) return;
  if (res.log) {
    toast(`Tamamlandı · sonraki: ${dayLabel(it.due)}`, 'Geri al', () => {
      remove('items', res.log, { silent: true });
      update('items', it, { due: res.prevDue });
    });
  } else {
    toast('Tamamlandı 🎉', 'Geri al', () => update('items', it, { done: false, completedAt: null }));
  }
}

/* ---------- Düzenleyici ---------- */
let ed = null; // { id, isNew, draft }

function draftFrom(it) { return JSON.parse(JSON.stringify(N.items(it))); }

export function openTaskEditor(idOrDefaults) {
  let isNew = false, draft;
  if (typeof idOrDefaults === 'string') {
    const it = get('items', idOrDefaults);
    if (!it) return;
    draft = draftFrom(it);
  } else {
    isNew = true;
    draft = draftFrom({ id: uid(), type: 'todo', ...(idOrDefaults || {}) });
  }
  ed = { id: draft.id, isNew, draft };
  const sheet = openSheet({
    html: editorHTML,
    cls: 'editor',
    onClose: saveEditor,
  });
  requestAnimationFrame(() => {
    $$('textarea', sheet.dlg).forEach(autosize);
    if (isNew) $('.ed-title', sheet.dlg)?.focus();
  });
}

const autosize = (el) => { el.style.height = 'auto'; if (el.scrollHeight > 0) el.style.height = el.scrollHeight + 'px'; };

function chip(label, act, val, active, extra = '') {
  return `<button type="button" class="chip${active ? ' active' : ''}" data-act="${act}" data-v="${esc(val)}" ${extra}>${label}</button>`;
}

function editorHTML() {
  const d = ed.draft;
  const t = today();
  const isTodo = d.type === 'todo';
  const goals = all('goals').filter((g) => !g.done || g.id === d.goalId);
  const r = d.repeat;
  const rt = r ? r.type : '';
  return `
  <div class="sheet-head">
    <div class="seg">
      <button type="button" class="${isTodo ? 'active' : ''}" data-act="ed-type" data-v="todo">Görev</button>
      <button type="button" class="${!isTodo ? 'active' : ''}" data-act="ed-type" data-v="note">Not</button>
    </div>
    <div class="row-tight">
      ${isTodo ? `<button type="button" class="icon-btn" data-act="ed-focus" title="Bu göreve odaklan">${ICON.focus}</button>` : ''}
      <button type="button" class="icon-btn${d.pinned ? ' active' : ''}" data-act="ed-pin" title="Sabitle">${d.pinned ? ICON.pin : ICON.pinOff}</button>
    </div>
  </div>
  <textarea class="ed-title" rows="1" placeholder="${isTodo ? 'Ne yapılacak?' : 'Başlık'}" data-input="ed-field" data-f="text">${esc(d.text)}</textarea>
  <textarea class="ed-note" rows="2" placeholder="Not, ayrıntı, bağlantı…" data-input="ed-field" data-f="note">${esc(d.note)}</textarea>

  ${isTodo ? `
  <div class="field">
    <label>Alt görevler</label>
    <div class="checklist">
      ${d.checklist.map((c) => `<div class="cl-item${c.done ? ' done' : ''}">
        <button type="button" class="check sm" data-act="ed-cl-toggle" data-v="${c.id}">${ICON.check}</button>
        <input value="${esc(c.text)}" data-input="ed-cl-text" data-v="${c.id}" placeholder="Alt görev">
        <button type="button" class="icon-btn sm" data-act="ed-cl-del" data-v="${c.id}" aria-label="Sil">${ICON.x}</button>
      </div>`).join('')}
      <div class="cl-item add"><span class="plus-ic">${ICON.plus}</span><input placeholder="Alt görev ekle ve Enter'a bas" data-enter="ed-cl-add" enterkeyhint="enter"></div>
    </div>
  </div>

  <div class="field">
    <label>Ne zaman</label>
    <div class="chips">
      ${chip('Bugün', 'ed-due', t, d.due === t && !d.someday)}
      ${chip('Yarın', 'ed-due', addDays(1), d.due === addDays(1))}
      ${chip('Haftaya', 'ed-due', addDays(7), d.due === addDays(7))}
      ${chip('🌙 Bir gün', 'ed-due', 'someday', d.someday)}
      <input type="date" class="date-input" value="${d.due || ''}" data-change="ed-date">
      ${d.due || d.someday ? chip('Temizle', 'ed-due', '', false, 'class="chip ghost"') : ''}
    </div>
  </div>

  <div class="field">
    <label>Saat ve süre</label>
    <div class="chips">
      <input type="time" class="date-input" value="${d.time || ''}" data-change="ed-time">
      ${[15, 30, 45, 60, 90, 120].map((m) => chip(durLabel(m), 'ed-dur', m, d.duration === m)).join('')}
      ${d.time ? `<button type="button" class="chip${d.remind ? ' active' : ''}" data-act="ed-remind">${ICON.bell} Hatırlat</button>` : ''}
      ${d.time || d.duration ? chip('Temizle', 'ed-time-clear', '', false) : ''}
    </div>
  </div>

  <div class="field">
    <label>Tekrar</label>
    <div class="chips">
      ${chip('Yok', 'ed-rep', '', !r)}
      ${chip('Her gün', 'ed-rep', 'daily', rt === 'daily')}
      ${chip('Hafta içi', 'ed-rep', 'weekdays', rt === 'weekdays')}
      ${chip('Haftalık', 'ed-rep', 'weekly', rt === 'weekly')}
      ${chip('Aylık', 'ed-rep', 'monthly', rt === 'monthly')}
      ${chip('Yıllık', 'ed-rep', 'yearly', rt === 'yearly')}
    </div>
    ${r && ['daily', 'weekly', 'monthly'].includes(rt) ? `<div class="chips">
      <span class="muted small">Her</span>
      <input type="number" min="1" max="99" class="num-input" value="${r.every}" data-change="ed-every">
      <span class="muted small">${{ daily: 'günde', weekly: 'haftada', monthly: 'ayda' }[rt]} bir</span>
    </div>` : ''}
    ${rt === 'weekly' ? `<div class="daypick">${[1, 2, 3, 4, 5, 6, 0].map((x) => `<button type="button" class="${r.days.includes(x) ? 'active' : ''}" data-act="ed-repday" data-v="${x}">${DAYS_SHORT[x]}</button>`).join('')}</div>` : ''}
  </div>

  <div class="field">
    <label>Öncelik</label>
    <div class="seg prio">${[0, 3, 2, 1].map((p) => `<button type="button" class="${d.priority === p ? 'active' : ''}" data-act="ed-prio" data-v="${p}" data-p="${p}">${p ? PRIO[p] : 'Yok'}</button>`).join('')}</div>
  </div>` : `
  <div class="field">
    <label>Renk</label>
    <div class="swatches">${NOTE_COLORS.map((c) => `<button type="button" class="swatch${d.color === c ? ' active' : ''}" data-act="ed-color" data-v="${c}" style="--c:${c || 'var(--surface)'}" aria-label="Renk"></button>`).join('')}</div>
  </div>`}

  <div class="field">
    <label>Hayat alanı</label>
    <div class="chips">
      ${chip('Yok', 'ed-area', '', !d.area)}
      ${areasSorted().map((a) => chip(`${esc(a.icon)} ${esc(a.name)}`, 'ed-area', a.id, d.area === a.id, `style="--c:${esc(a.color)}"`)).join('')}
    </div>
  </div>

  ${isTodo && goals.length ? `<div class="field">
    <label>Hedefe bağla</label>
    <select class="select" data-change="ed-goal">
      <option value="">— Hedef yok —</option>
      ${goals.map((g) => `<option value="${g.id}" ${d.goalId === g.id ? 'selected' : ''}>${esc(g.icon)} ${esc(g.title)}</option>`).join('')}
    </select>
  </div>` : ''}

  <div class="field">
    <label>Etiketler</label>
    <input class="input" value="${esc(d.tags.join(', '))}" placeholder="iş, ev, alışveriş" data-input="ed-tags">
  </div>

  <div class="sheet-foot">
    ${ed.isNew ? '<span></span>' : `<button type="button" class="btn danger" data-act="ed-delete">Sil</button>`}
    <button type="button" class="btn primary" data-act="ed-done">${ed.isNew ? 'Ekle' : 'Tamam'}</button>
  </div>`;
}

function saveEditor() {
  if (!ed) return;
  const { id, isNew, draft, discard } = ed;
  ed = null;
  if (discard) return;
  draft.text = draft.text.trim();
  draft.checklist = draft.checklist.filter((c) => c.text.trim());
  if (isNew) {
    if (!draft.text && !draft.note.trim()) return;
    if (draft.repeat && !draft.due) draft.due = firstOccurrence(draft.repeat);
    add('items', draft);
    toast('Eklendi ✓');
    return;
  }
  const it = get('items', id);
  if (!it || it.deleted) return;
  if (!draft.text && !draft.note.trim() && !draft.checklist.length) { deleteTask(it); return; }
  if (draft.repeat && !draft.due) draft.due = firstOccurrence(draft.repeat);
  const next = N.items({ ...draft, updatedAt: it.updatedAt });
  if (canonCol('items', [next]) === canonCol('items', [it])) return;
  update('items', it, next);
}

export function deleteTask(it) {
  remove('items', it);
  toast('Silindi', 'Geri al', () => update('items', it, { deleted: false }));
}

const rr = () => rerenderSheet();
registerActions({
  'task-toggle': toggleTask,
  'task-open': (el) => openTaskEditor(el.dataset.id),
  'ed-field': (el) => { ed.draft[el.dataset.f] = el.value; autosize(el); },
  'ed-tags': (el) => { ed.draft.tags = el.value.split(/[,\s]+/).map((x) => lower(x.replace(/^#/, '')).trim()).filter(Boolean); },
  'ed-type': (el) => { ed.draft.type = el.dataset.v; if (el.dataset.v === 'note') ed.draft.done = false; rr(); },
  'ed-pin': () => { ed.draft.pinned = !ed.draft.pinned; rr(); },
  'ed-due': (el) => {
    const v = el.dataset.v;
    if (v === 'someday') { ed.draft.someday = true; ed.draft.due = null; }
    else { ed.draft.someday = false; ed.draft.due = v || null; }
    rr();
  },
  'ed-date': (el) => { ed.draft.due = el.value || null; if (el.value) ed.draft.someday = false; rr(); },
  'ed-time': (el) => { ed.draft.time = el.value || null; if (el.value) { ed.draft.remind = true; if (!ed.draft.due && !ed.draft.someday) ed.draft.due = today(); } rr(); },
  'ed-time-clear': () => { ed.draft.time = null; ed.draft.duration = 0; ed.draft.remind = false; rr(); },
  'ed-dur': (el) => { const m = Number(el.dataset.v); ed.draft.duration = ed.draft.duration === m ? 0 : m; rr(); },
  'ed-remind': async () => {
    ed.draft.remind = !ed.draft.remind;
    if (ed.draft.remind && 'Notification' in window && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch { /* */ }
    }
    rr();
  },
  'ed-rep': (el) => {
    const v = el.dataset.v;
    if (!v) ed.draft.repeat = null;
    else {
      const days = v === 'weekly' ? [new Date((ed.draft.due ? ed.draft.due + 'T12:00' : Date.now())).getDay()] : [];
      ed.draft.repeat = { type: v, every: 1, days };
      if (!ed.draft.due) ed.draft.due = firstOccurrence(ed.draft.repeat);
      ed.draft.someday = false;
    }
    rr();
  },
  'ed-every': (el) => { ed.draft.repeat.every = Math.max(1, Number(el.value) || 1); },
  'ed-repday': (el) => {
    const x = Number(el.dataset.v), ds = ed.draft.repeat.days;
    ed.draft.repeat.days = ds.includes(x) ? (ds.length > 1 ? ds.filter((y) => y !== x) : ds) : [...ds, x].sort();
    rr();
  },
  'ed-prio': (el) => { ed.draft.priority = Number(el.dataset.v); rr(); },
  'ed-color': (el) => { ed.draft.color = el.dataset.v; rr(); },
  'ed-area': (el) => { ed.draft.area = el.dataset.v; rr(); },
  'ed-goal': (el) => { ed.draft.goalId = el.value; },
  'ed-cl-toggle': (el) => { const c = ed.draft.checklist.find((x) => x.id === el.dataset.v); c.done = !c.done; haptic(); rr(); },
  'ed-cl-text': (el) => { const c = ed.draft.checklist.find((x) => x.id === el.dataset.v); if (c) c.text = el.value; },
  'ed-cl-del': (el) => { ed.draft.checklist = ed.draft.checklist.filter((x) => x.id !== el.dataset.v); rr(); },
  'ed-cl-add': (el) => {
    const v = el.value.trim();
    if (!v) return;
    ed.draft.checklist.push({ id: uid(), text: v, done: false });
    rr();
    requestAnimationFrame(() => $('.editor .cl-item.add input')?.focus());
  },
  'ed-done': (el) => el.closest('dialog').close(),
  'ed-delete': async (el) => {
    const dlg = el.closest('dialog');
    const it = get('items', ed.id);
    ed.discard = true;
    dlg.close();
    if (it) deleteTask(it);
  },
  'ed-focus': async (el) => {
    const id = ed.id;
    const isNew = ed.isNew;
    el.closest('dialog').close();
    const { startFocus } = await import('./views/focus.js');
    if (!isNew || get('items', id)) startFocus(id);
  },
});

/* ---------- Hızlı ekleme ---------- */
let qa = null; // { type, defaults, added: [] }

export function openQuickAdd(defaults = {}, type = 'todo') {
  qa = { type, defaults, added: [] };
  openSheet({ html: quickHTML, cls: 'quick', onClose: () => { qa = null; } });
  requestAnimationFrame(() => $('#qaInput')?.focus());
}

function quickHTML() {
  const types = [['todo', 'Görev'], ['note', 'Not'], ['habit', 'Alışkanlık'], ['goal', 'Hedef']];
  const hint = {
    todo: 'Örnek: <code>Faturayı öde yarın 10:00 +finans !</code> · <code>her pazartesi spor 1 saat</code>',
    note: 'Aklındakini yaz. <code>#etiket</code> ve <code>+alan</code> kullanabilirsin.',
    habit: 'Örnek: <code>Su iç</code> · <code>Kitap oku</code> — ayrıntıları sonra seçersin.',
    goal: 'Örnek: <code>10 kilo ver</code> · <code>Yeni dil öğren</code> — ayrıntıları sonra seçersin.',
  }[qa.type];
  return `
  <div class="seg full">${types.map(([k, l]) => `<button type="button" class="${qa.type === k ? 'active' : ''}" data-act="qa-type" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="qa-box">
    <input id="qaInput" class="qa-input" placeholder="${{ todo: 'Ne yapacaksın?', note: 'Not yaz…', habit: 'Hangi alışkanlığı kazanmak istiyorsun?', goal: 'Hedefin ne?' }[qa.type]}" data-input="qa-preview" data-enter="qa-submit" enterkeyhint="done" autocomplete="off" maxlength="2000">
    <button type="button" class="add-btn" data-act="qa-submit" aria-label="Ekle">${ICON.plus}</button>
  </div>
  <div class="preview" id="qaPreview"></div>
  <p class="muted small hint">${hint}</p>
  ${qa.type === 'todo' || qa.type === 'note' ? `<button type="button" class="btn ghost sm" data-act="qa-detail">Ayrıntılı ekle…</button>` : ''}
  <div class="qa-added">${qa.added.slice(-5).reverse().map((t) => `<div class="qa-added-item">✓ ${esc(t)}</div>`).join('')}</div>`;
}

function itemFromParse(p, type) {
  let area = p.area || qa.defaults.area || '';
  if (p.areaName) {
    const a = add('areas', { name: p.areaName, icon: '📁', color: '#868e96', order: 99 }, { silent: true });
    area = a.id;
  }
  return {
    ...qa.defaults,
    id: uid(), type, text: p.text,
    tags: p.tags.length ? p.tags : (qa.defaults.tags || []),
    due: p.someday ? null : (p.due ?? qa.defaults.due ?? null),
    time: p.time, duration: p.duration, priority: p.priority, repeat: p.repeat,
    area, someday: p.someday || (!p.due && qa.defaults.someday) || false, remind: p.remind,
  };
}

registerActions({
  'qa-type': async (el) => {
    const v = el.dataset.v;
    const val = $('#qaInput')?.value || '';
    qa.type = v;
    rerenderSheet();
    const inp = $('#qaInput');
    if (inp) { inp.value = val; inp.focus(); actions_preview(); }
  },
  'qa-preview': () => actions_preview(),
  'qa-submit': async () => {
    const inp = $('#qaInput');
    const raw = inp.value.trim();
    if (!raw) return;
    if (qa.type === 'habit' || qa.type === 'goal') {
      const dlg = inp.closest('dialog');
      dlg.close();
      if (qa.type === 'habit') (await import('./views/habits.js')).openHabitEditor(null, { name: raw });
      else (await import('./views/goals.js')).openGoalEditor(null, { title: raw });
      return;
    }
    const p = parseQuick(raw);
    if (!p.text) return;
    add('items', itemFromParse(p, qa.type));
    haptic();
    qa.added.push(p.text);
    inp.value = '';
    actions_preview();
    $('.qa-added').innerHTML = qa.added.slice(-5).reverse().map((t) => `<div class="qa-added-item">✓ ${esc(t)}</div>`).join('');
    inp.focus();
  },
  'qa-detail': (el) => {
    const raw = $('#qaInput').value.trim();
    const p = parseQuick(raw);
    const data = itemFromParse(p, qa.type);
    el.closest('dialog').close();
    openTaskEditor(data);
  },
});

function actions_preview() {
  const inp = $('#qaInput');
  const box = $('#qaPreview');
  if (!inp || !box) return;
  const raw = inp.value;
  if (!raw.trim() || qa.type === 'habit' || qa.type === 'goal') { box.innerHTML = ''; return; }
  const p = parseQuick(raw);
  const a = p.area ? areaOf(p.area) : null;
  const def = !p.due && qa.defaults.due ? { ...p, due: qa.defaults.due } : p;
  const chips = chipsFor(def, a ? `${a.icon} ${a.name}` : p.areaName ? `📁 ${p.areaName} (yeni)` : (qa.defaults.area && areaOf(qa.defaults.area) ? `${areaOf(qa.defaults.area).icon} ${areaOf(qa.defaults.area).name}` : ''));
  box.innerHTML = chips.map((c) => `<span>${esc(c)}</span>`).join('');
}
