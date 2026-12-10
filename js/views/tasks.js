// Görevler: gelen kutusu, alanlar, yaklaşan, bir gün, kayıt defteri
import { ICON, esc, today, addDays, dayLabel, shortDate, lower, DAYS_LONG, dow } from '../util.js';
import { all, get } from '../store.js';
import { openTasks, doneDate, areasSorted, areaOf, goalProgress, activeHabits } from '../logic.js';
import { taskRow, sortTasks, openQuickAdd } from '../tasks-ui.js';
import { registerActions, ring } from '../ui.js';
import { topbar, section, empty } from './common.js';

let q = '';

const inbox = (i) => !i.due && !i.someday && !i.area && !i.goalId;

function filters() {
  const open = openTasks();
  const t = today();
  const out = [
    ['inbox', `${ICON.inbox}Gelen kutusu`, open.filter(inbox).length],
    ['all', `${ICON.tasks}Tümü`, open.length],
    ['upcoming', `${ICON.calendar}Yaklaşan`, open.filter((i) => i.due && i.due > t).length],
    ['someday', `${ICON.moon}Bir gün`, open.filter((i) => i.someday && !i.due).length],
  ];
  areasSorted().forEach((a) => out.push([`area:${a.id}`, `<span>${esc(a.icon)}</span>${esc(a.name)}`, open.filter((i) => i.area === a.id).length]));
  const tags = new Map();
  open.forEach((i) => i.tags.forEach((tg) => tags.set(tg, (tags.get(tg) || 0) + 1)));
  [...tags.keys()].sort((a, b) => a.localeCompare(b, 'tr')).forEach((tg) => out.push([`tag:${tg}`, `#${esc(tg)}`, tags.get(tg)]));
  out.push(['log', `${ICON.archive}Tamamlanan`, 0]);
  return out;
}

const match = (i) => !q || lower(`${i.text} ${i.note} ${i.tags.join(' ')} ${i.checklist.map((c) => c.text).join(' ')}`).includes(lower(q));

function groupByArea(list) {
  const groups = [];
  areasSorted().forEach((a) => {
    const items = list.filter((i) => i.area === a.id);
    if (items.length) groups.push(section(`<span class="area-dot" style="--c:${esc(a.color)}"></span>${esc(a.icon)} ${esc(a.name)}`, `<div class="items">${items.sort(sortTasks).map((i) => taskRow(i, { showArea: false })).join('')}</div>`));
  });
  const rest = list.filter((i) => !i.area || !areaOf(i.area));
  if (rest.length) groups.push(section('Alansız', `<div class="items">${rest.sort(sortTasks).map((i) => taskRow(i)).join('')}</div>`));
  return groups.join('');
}

function byDate(list, opts) {
  const t = today();
  const overdue = list.filter((i) => i.due && i.due < t).sort(sortTasks);
  const tdy = list.filter((i) => i.due === t).sort(sortTasks);
  const soon = list.filter((i) => i.due && i.due > t).sort(sortTasks);
  const nodate = list.filter((i) => !i.due && !i.someday).sort(sortTasks);
  const some = list.filter((i) => !i.due && i.someday).sort(sortTasks);
  return [
    section('<span class="overdue">Gecikmiş</span>', overdue.length ? `<div class="items">${overdue.map((i) => taskRow(i, opts)).join('')}</div>` : ''),
    section('Bugün', tdy.length ? `<div class="items">${tdy.map((i) => taskRow(i, { ...opts, showDate: false })).join('')}</div>` : ''),
    section('Yaklaşan', soon.length ? `<div class="items">${soon.map((i) => taskRow(i, opts)).join('')}</div>` : ''),
    section('Tarihsiz', nodate.length ? `<div class="items">${nodate.map((i) => taskRow(i, opts)).join('')}</div>` : ''),
    section('Bir gün', some.length ? `<div class="items">${some.map((i) => taskRow(i, opts)).join('')}</div>` : ''),
  ].join('');
}

function render(param = 'inbox') {
  const f = param || 'inbox';
  const t = today();
  const open = openTasks().filter(match);
  const fl = filters();
  let body = '', title = 'Görevler', sub = '', defaults = {};

  if (f === 'inbox') {
    const list = open.filter(inbox).sort(sortTasks);
    sub = 'Tarih ya da alan atanmamış her şey burada. Boşalt, düzenle, rahatla.';
    body = list.length ? `<div class="items">${list.map((i) => taskRow(i)).join('')}</div>` : empty('📭', 'Gelen kutusu tertemiz', 'Yeni bir şey aklına gelince hemen ekle, sonra düzenlersin.');
  } else if (f === 'all') {
    body = open.length ? groupByArea(open) : empty('✨', 'Hiç açık görev yok', 'Aşağıdaki + düğmesiyle başla.');
  } else if (f === 'upcoming') {
    const list = open.filter((i) => i.due && i.due > t);
    const groups = new Map();
    list.sort(sortTasks).forEach((i) => { if (!groups.has(i.due)) groups.set(i.due, []); groups.get(i.due).push(i); });
    body = groups.size ? [...groups].map(([d, items]) => section(`${dayLabel(d)}${dayLabel(d) !== shortDate(d) ? ` <span class="muted">· ${shortDate(d)}</span>` : ''}${dayLabel(d) === shortDate(d) ? ` <span class="muted">· ${DAYS_LONG[dow(d)]}</span>` : ''}`, `<div class="items">${items.map((i) => taskRow(i, { showDate: false })).join('')}</div>`)).join('') : empty('📅', 'Yaklaşan bir şey yok', '“yarın”, “@cuma”, “15 aralık” gibi yazarak tarih verebilirsin.');
  } else if (f === 'someday') {
    const list = open.filter((i) => i.someday && !i.due).sort(sortTasks);
    sub = 'Bir gün yapmak istediklerin. Haftalık değerlendirmede gözden geçir.';
    defaults = { someday: true };
    body = list.length ? `<div class="items">${list.map((i) => taskRow(i)).join('')}</div>` : empty('🌙', 'Bir gün listesi boş', 'Hayaller, fikirler, “bir ara bakarım” dediklerin buraya.');
  } else if (f.startsWith('area:')) {
    const a = areaOf(f.slice(5));
    if (!a) return render('all');
    title = `${a.icon} ${esc(a.name)}`;
    defaults = { area: a.id };
    const list = open.filter((i) => i.area === a.id);
    const goals = all('goals').filter((g) => g.area === a.id && !g.done);
    const habits = activeHabits().filter((h) => h.area === a.id);
    const doneCount = all('items').filter((i) => i.area === a.id && i.done && doneDate(i) >= addDays(-30)).length;
    sub = `${list.length} açık görev · son 30 günde ${doneCount} tamamlandı`;
    body = `${goals.length || habits.length ? `<div class="area-summary">
      ${goals.map((g) => `<button class="mini-card" data-act="goal-open" data-id="${g.id}">${ring(goalProgress(g), 34, 4, a.color, `<small>${Math.round(goalProgress(g) * 100)}</small>`)}<span>${esc(g.icon)} ${esc(g.title)}</span></button>`).join('')}
      ${habits.map((h) => `<button class="mini-card" data-act="go" data-v="habits"><span class="h-ic">${esc(h.icon)}</span><span>${esc(h.name)}</span></button>`).join('')}
    </div>` : ''}${list.length ? byDate(list, { showArea: false }) : empty(a.icon, 'Bu alanda açık görev yok', `Eklerken <code>+${esc(lower(a.name).split(' ')[0])}</code> yazarak bu alana atayabilirsin.`)}`;
  } else if (f.startsWith('tag:')) {
    const tg = f.slice(4);
    title = `#${esc(tg)}`;
    defaults = { tags: [tg] };
    const list = open.filter((i) => i.tags.includes(tg));
    const notes = all('items').filter((i) => i.type === 'note' && i.tags.includes(tg));
    body = byDate(list, {}) + (notes.length ? section('Notlar', `<div class="items">${notes.map((n) => taskRow(n)).join('')}</div>`) : '');
  } else if (f === 'log') {
    title = 'Tamamlanan';
    const list = all('items').filter((i) => i.type === 'todo' && i.done && match(i)).sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0)).slice(0, 300);
    const groups = new Map();
    list.forEach((i) => { const d = doneDate(i) || '—'; if (!groups.has(d)) groups.set(d, []); groups.get(d).push(i); });
    sub = `Toplam ${all('items').filter((i) => i.type === 'todo' && i.done).length} görev tamamladın 💪`;
    body = groups.size ? [...groups].map(([d, items]) => section(`${d === '—' ? '—' : dayLabel(d)} <span class="muted">· ${items.length}</span>`, `<div class="items">${items.map((i) => taskRow(i, { showDate: false })).join('')}</div>`)).join('') : empty('🏁', 'Henüz tamamlanan yok', 'İlk görevini bitir, burada birikmeye başlasın.');
  }

  return `${topbar(title, sub)}
  <div class="chipbar">${fl.map(([v, label, count]) => `<button class="fchip${v === f ? ' active' : ''}" data-act="go" data-v="tasks/${esc(v)}">${label}${count ? `<span class="count">${count}</span>` : ''}</button>`).join('')}</div>
  ${f !== 'log' ? `<div class="inline-add">
    <span class="plus-ic">${ICON.plus}</span>
    <input placeholder="Görev ekle… (yarın 10:00, #etiket, +alan, !)" data-enter="tasks-add" data-defaults='${esc(JSON.stringify(defaults))}' enterkeyhint="done" autocomplete="off">
  </div>` : ''}
  <div class="searchline"><input type="search" placeholder="Bu listede ara…" value="${esc(q)}" data-input="tasks-search"></div>
  ${body}`;
}

registerActions({
  'tasks-search': (el) => {
    q = el.value;
    clearTimeout(el._t);
    el._t = setTimeout(() => window.dispatchEvent(new Event('rerender')), 150);
  },
  'tasks-add': async (el) => {
    const raw = el.value.trim();
    if (!raw) return;
    const { parseQuick } = await import('../parse.js');
    const { add } = await import('../store.js');
    const { uid } = await import('../util.js');
    const p = parseQuick(raw);
    const d = JSON.parse(el.dataset.defaults || '{}');
    let area = p.area || d.area || '';
    if (p.areaName) area = add('areas', { name: p.areaName, icon: '📁', color: '#868e96', order: 99 }, { silent: true }).id;
    add('items', {
      id: uid(), type: 'todo', text: p.text, tags: p.tags.length ? p.tags : d.tags || [], due: p.due, time: p.time, duration: p.duration,
      priority: p.priority, repeat: p.repeat, area, someday: p.someday || (!p.due && d.someday) || false, remind: p.remind,
    });
    requestAnimationFrame(() => document.querySelector('.inline-add input')?.focus());
  },
});

export default { id: 'tasks', title: 'Görevler', icon: ICON.tasks, render };
