// Takvim: ay görünümü + seçili günün ajandası
import { ICON, esc, today, addDays, dateStr, parseDate, MONTHS, DAYS_SHORT, longDate, durLabel } from '../util.js';
import { all, get } from '../store.js';
import { occurrences, doneDate, areaOf, checkIndex, activeHabits, doneOn, isDueOn } from '../logic.js';
import { taskRow, sortTasks } from '../tasks-ui.js';
import { registerActions } from '../ui.js';
import { topbar, section } from './common.js';
import { MOODS } from './today.js';

let ym = null; // {y, m}
let sel = null;

function monthGrid(y, m) {
  const first = new Date(y, m, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const start = addDays(-startOffset, dateStr(first));
  const days = [];
  for (let i = 0; i < 42; i++) days.push(addDays(i, start));
  // son satır tamamen sonraki aydaysa at
  if (parseDate(days[35]).getMonth() !== m) days.length = 35;
  return days;
}

function render() {
  const t = today();
  if (!ym) { const d = new Date(); ym = { y: d.getFullYear(), m: d.getMonth() }; }
  if (!sel) sel = t;
  const days = monthGrid(ym.y, ym.m);
  const from = days[0], to = days[days.length - 1];
  const items = all('items').filter((i) => i.type === 'todo');
  const byDay = new Map();
  const push = (d, v) => { if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(v); };
  for (const it of items) {
    if (it.done) { const dd = doneDate(it); if (dd && dd >= from && dd <= to) push(dd, { it, done: true }); continue; }
    if (!it.due) continue;
    const occ = it.repeat ? occurrences(it, from, to) : (it.due >= from && it.due <= to ? [it.due] : []);
    occ.forEach((d, i) => push(d, { it, ghost: it.repeat && d !== it.due }));
  }
  const moods = new Map(all('journal').map((j) => [j.date, j.mood]));
  const idx = checkIndex();
  const habits = activeHabits();

  const cells = days.map((d) => {
    const inMonth = parseDate(d).getMonth() === ym.m;
    const list = (byDay.get(d) || []);
    const open = list.filter((x) => !x.done);
    const overdue = d < t && open.some((x) => !x.ghost);
    const dueH = habits.filter((h) => isDueOn(h, d) && h.freq !== 'weekly');
    const hDone = d <= t ? dueH.filter((h) => doneOn(idx, h, d)).length : 0;
    const hPct = dueH.length && d <= t ? hDone / dueH.length : 0;
    return `<button class="cal-day${inMonth ? '' : ' out'}${d === t ? ' today' : ''}${d === sel ? ' sel' : ''}${overdue ? ' has-overdue' : ''}" data-act="cal-sel" data-v="${d}">
      <span class="cal-num">${parseDate(d).getDate()}</span>
      ${moods.get(d) ? `<span class="cal-mood">${MOODS[moods.get(d)]}</span>` : ''}
      <span class="cal-items">${open.slice(0, 3).map((x) => { const a = areaOf(x.it.area); return `<span class="cal-ev${x.ghost ? ' ghost' : ''}" style="--c:${esc(a?.color || 'var(--accent)')}">${x.it.time ? `<b>${x.it.time}</b> ` : ''}${esc(x.it.text)}</span>`; }).join('')}${open.length > 3 ? `<span class="cal-more">+${open.length - 3}</span>` : ''}</span>
      <span class="cal-dots">${open.slice(0, 4).map((x) => `<i style="background:${esc(areaOf(x.it.area)?.color || 'var(--accent)')}"></i>`).join('')}${list.some((x) => x.done) ? '<i class="d"></i>' : ''}</span>
      ${hPct ? `<span class="cal-hbar" style="width:${Math.round(hPct * 100)}%"></span>` : ''}
    </button>`;
  }).join('');

  // Seçili gün
  const list = byDay.get(sel) || [];
  const fromSel = list.length || parseDate(sel).getMonth() === ym.m ? list : [];
  let selList = fromSel;
  if (!list.length && (sel < from || sel > to)) {
    // seçili gün ay dışında: ayrıca hesapla
    selList = [];
    for (const it of items) {
      if (it.done) { if (doneDate(it) === sel) selList.push({ it, done: true }); continue; }
      if (!it.due) continue;
      if ((it.repeat ? occurrences(it, sel, sel) : [it.due]).includes(sel)) selList.push({ it, ghost: it.repeat && sel !== it.due });
    }
  }
  const open = selList.filter((x) => !x.done).map((x) => x.it).sort(sortTasks);
  const done = selList.filter((x) => x.done).map((x) => x.it);
  const j = get('journal', sel);
  const hDone = habits.filter((h) => doneOn(idx, h, sel));
  const busy = open.reduce((s, i) => s + i.duration, 0);
  const overdueHere = sel === t ? all('items').filter((i) => i.type === 'todo' && !i.done && i.due && i.due < t).length : 0;

  const agenda = `<div class="agenda">
    <div class="agenda-head"><div><h2>${longDate(sel)}</h2><small class="muted">${open.length} görev${busy ? ` · ${durLabel(busy)}` : ''}${overdueHere ? ` · ${overdueHere} gecikmiş (Bugün ekranında)` : ''}</small></div>
      <button class="btn primary sm" data-act="quick-add" data-due="${sel}">${ICON.plus} Ekle</button></div>
    ${open.length ? `<div class="items">${open.map((i) => taskRow(i, { showDate: false, ghostDate: i.due !== sel ? sel : null })).join('')}</div>` : '<p class="muted small pad">Bu gün için görev yok.</p>'}
    ${done.length ? section(`Tamamlanan · ${done.length}`, `<div class="items">${done.map((i) => taskRow(i, { showDate: false })).join('')}</div>`) : ''}
    ${hDone.length ? `<div class="agenda-extra"><span class="muted small">Alışkanlıklar:</span> ${hDone.map((h) => `<span class="hbadge" style="--c:${esc(h.color)}">${esc(h.icon)} ${esc(h.name)}</span>`).join('')}</div>` : ''}
    ${j && (j.mood || j.text) ? `<button class="agenda-journal" data-act="journal-open-date" data-v="${sel}"><span class="mood-big">${MOODS[j.mood] || '📝'}</span><span>${esc((j.win || j.text || '').slice(0, 140)) || 'Günlük kaydı'}</span></button>` : ''}
  </div>`;

  return `${topbar('Takvim', '', `<button class="btn ghost sm" data-act="cal-today">Bugün</button>`)}
  <div class="cal-wrap">
    <div class="cal">
      <div class="cal-head">
        <button class="icon-btn" data-act="cal-nav" data-v="-1" aria-label="Önceki ay">${ICON.chevL}</button>
        <h2>${MONTHS[ym.m]} ${ym.y}</h2>
        <button class="icon-btn" data-act="cal-nav" data-v="1" aria-label="Sonraki ay">${ICON.chevR}</button>
      </div>
      <div class="cal-grid wd">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<span>${DAYS_SHORT[d]}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
    </div>
    ${agenda}
  </div>`;
}

registerActions({
  'cal-sel': (el) => { sel = el.dataset.v; const d = parseDate(sel); if (d.getMonth() !== ym.m) ym = { y: d.getFullYear(), m: d.getMonth() }; window.dispatchEvent(new Event('rerender')); },
  'cal-nav': (el) => { const n = new Date(ym.y, ym.m + Number(el.dataset.v), 1); ym = { y: n.getFullYear(), m: n.getMonth() }; window.dispatchEvent(new Event('rerender')); },
  'cal-today': () => { ym = null; sel = today(); window.dispatchEvent(new Event('rerender')); },
});

export default { id: 'calendar', title: 'Takvim', icon: ICON.calendar, render };
