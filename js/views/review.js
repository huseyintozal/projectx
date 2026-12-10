// Haftalık değerlendirme: adım adım rehber
import { ICON, esc, today, addDays, isoWeek, dow, durLabel, dayLabel, weekStart, shortDate } from '../util.js';
import { all, get, upsert, update } from '../store.js';
import { openTasks, doneDate, checkIndex, activeHabits, habitRate, goalProgress, areasSorted } from '../logic.js';
import { registerActions, ring, confetti, chime, toast, haptic } from '../ui.js';
import { sortTasks } from '../tasks-ui.js';
import { topbar } from './common.js';
import { MOODS } from './today.js';

let step = 0;
let draft = null; // gelecek hafta taslağı
const STEPS = ['Geçen hafta', 'Gecikmişler', 'Gelen kutusu', 'Bir gün listesi', 'Hedefler', 'Gelecek hafta'];

const targetWeekStart = () => ([5, 6, 0].includes(dow(today())) ? addDays(7, weekStart()) : weekStart());

function row(i, btns) {
  return `<div class="plan-row"><div class="plan-text"><b>${esc(i.text)}</b><small class="muted">${i.due ? dayLabel(i.due) : i.someday ? 'Bir gün' : 'Tarihsiz'}</small></div><div class="plan-btns">${btns}</div></div>`;
}

function stepBody() {
  const t = today();
  const since = addDays(-6, t);
  if (step === 0) {
    const done = all('items').filter((i) => i.type === 'todo' && i.done && doneDate(i) >= since);
    const idx = checkIndex();
    const hs = activeHabits();
    const hr = hs.length ? hs.reduce((s, h) => s + habitRate(idx, h, 7), 0) / hs.length : 0;
    const focus = all('focus').filter((f) => f.date >= since).reduce((s, f) => s + f.minutes, 0);
    const moods = all('journal').filter((j) => j.date >= since && j.mood).map((j) => j.mood);
    const mAvg = moods.length ? Math.round(moods.reduce((a, b) => a + b, 0) / moods.length) : 0;
    return `<p class="muted">Önce kutla. Son 7 günde neler yaptın?</p>
      <div class="summary-grid four">
        <div class="sum"><b>${done.length}</b><small>görev</small></div>
        <div class="sum"><b>%${Math.round(hr * 100)}</b><small>alışkanlık</small></div>
        <div class="sum"><b>${durLabel(focus) || '0 dk'}</b><small>odak</small></div>
        <div class="sum"><b>${mAvg ? MOODS[mAvg] : '—'}</b><small>ruh hali</small></div>
      </div>
      ${done.length ? `<div class="wins">${done.sort((a, b) => (a.priority || 9) - (b.priority || 9)).slice(0, 8).map((i) => `<div class="win">✓ ${esc(i.text)}</div>`).join('')}</div>` : '<p class="muted small">Bu hafta sakin geçmiş. Sorun değil — yeni hafta yeni başlangıç.</p>'}`;
  }
  if (step === 1) {
    const list = openTasks().filter((i) => i.due && i.due < t).sort(sortTasks);
    return `<p class="muted">Takvimde geride kalanlar. Her birine bir karar ver.</p>
      ${list.length ? list.map((i) => row(i, `<button class="chip" data-act="plan-move" data-id="${i.id}" data-v="${t}">Bugün</button><button class="chip" data-act="plan-move" data-id="${i.id}" data-v="${addDays(7)}">Haftaya</button><button class="chip" data-act="plan-move" data-id="${i.id}" data-v="someday">Bir gün</button><button class="chip ghost" data-act="plan-del" data-id="${i.id}">Sil</button>`)).join('') : '<div class="empty sm"><div class="big">✅</div><p>Gecikmiş görev yok!</p></div>'}`;
  }
  if (step === 2) {
    const list = openTasks().filter((i) => !i.due && !i.someday && !i.area && !i.goalId).sort(sortTasks);
    const areas = areasSorted();
    return `<p class="muted">Gelen kutusunu boşalt: bir alana ata, tarih ver ya da ertele.</p>
      ${list.length ? list.map((i) => `<div class="plan-row col"><div class="plan-text"><b>${esc(i.text)}</b></div>
        <div class="plan-btns">${areas.map((a) => `<button class="chip" data-act="rv-area" data-id="${i.id}" data-v="${a.id}" title="${esc(a.name)}">${esc(a.icon)}</button>`).join('')}
        <button class="chip" data-act="plan-move" data-id="${i.id}" data-v="${addDays(1)}">Yarın</button><button class="chip" data-act="plan-move" data-id="${i.id}" data-v="${addDays(7)}">Haftaya</button><button class="chip" data-act="plan-move" data-id="${i.id}" data-v="someday">Bir gün</button><button class="chip ghost" data-act="plan-del" data-id="${i.id}">Sil</button></div></div>`).join('') : '<div class="empty sm"><div class="big">📭</div><p>Gelen kutusu boş!</p></div>'}`;
  }
  if (step === 3) {
    const list = openTasks().filter((i) => i.someday && !i.due).sort(sortTasks);
    const ws = targetWeekStart();
    return `<p class="muted">“Bir gün” dediklerinden birinin zamanı geldi mi?</p>
      ${list.length ? list.map((i) => row(i, `<button class="chip" data-act="plan-move" data-id="${i.id}" data-v="${ws < t ? t : ws}">Bu haftaya al</button><button class="chip ghost" data-act="plan-del" data-id="${i.id}">Sil</button>`)).join('') : '<p class="muted small">Bir gün listen boş.</p>'}`;
  }
  if (step === 4) {
    const goals = all('goals').filter((g) => !g.done);
    return `<p class="muted">Hedeflerine bu hafta hangi adımla yaklaşacaksın?</p>
      ${goals.length ? goals.map((g) => `<button class="plan-row" data-act="goal-open" data-id="${g.id}">${ring(goalProgress(g), 40, 4, 'var(--accent)', `<small>${Math.round(goalProgress(g) * 100)}</small>`)}<div class="plan-text"><b>${esc(g.icon)} ${esc(g.title)}</b><small class="muted">${g.due ? `Son tarih ${shortDate(g.due)}` : 'Son tarih yok'} · adım eklemek için dokun</small></div></button>`).join('') : `<p class="muted small">Henüz hedefin yok.</p><button class="btn ghost sm" data-act="goal-new">${ICON.plus} Hedef ekle</button>`}`;
  }
  const ws = targetWeekStart();
  const rec = get('days', `w-${isoWeek(ws)}`);
  if (!draft) draft = { top: [0, 1, 2].map((i) => rec?.top[i] || ''), note: rec?.note || '' };
  const top = draft.top;
  return `<p class="muted">${shortDate(ws)} – ${shortDate(addDays(6, ws))} haftası için en önemli 3 şey ne? Bunlar her gün “Bugün” ekranında görünecek.</p>
    ${top.map((x, i) => `<div class="grat"><span>${i + 1}</span><input class="input" id="rvTop${i}" value="${esc(x)}" placeholder="${['Projeyi teslim et', 'Üç kez spora git', 'Annemi ziyaret et'][i]}" data-input="rv-top" data-i="${i}"></div>`).join('')}
    <textarea class="input" id="rvNote" rows="3" placeholder="Kendine bir not (isteğe bağlı)" data-input="rv-note">${esc(draft.note)}</textarea>`;
}

function render() {
  const last = all('days').filter((d) => d.id.startsWith('r-')).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  return `${topbar('Haftalık değerlendirme', last ? `Son değerlendirme: ${new Date(last.updatedAt).toLocaleDateString('tr-TR')}` : 'Her hafta 10 dakika: kafan boşalsın, haftan netleşsin.')}
  <div class="stepper">${STEPS.map((s, i) => `<button class="${i === step ? 'active' : i < step ? 'done' : ''}" data-act="rv-go" data-v="${i}"><span>${i < step ? '✓' : i + 1}</span><small>${s}</small></button>`).join('')}</div>
  <div class="rv-card">
    <h2>${STEPS[step]}</h2>
    ${stepBody()}
    <div class="sheet-foot">
      ${step ? '<button class="btn ghost" data-act="rv-prev">Geri</button>' : '<span></span>'}
      ${step < STEPS.length - 1 ? '<button class="btn primary" data-act="rv-next">Devam</button>' : '<button class="btn primary" data-act="rv-finish">Haftayı başlat 🚀</button>'}
    </div>
  </div>`;
}

const rr = () => window.dispatchEvent(new Event('rerender'));
registerActions({
  'rv-go': (el) => { step = Number(el.dataset.v); rr(); },
  'rv-prev': () => { step = Math.max(0, step - 1); rr(); window.scrollTo({ top: 0 }); },
  'rv-next': () => { step = Math.min(STEPS.length - 1, step + 1); rr(); window.scrollTo({ top: 0 }); },
  'rv-top': (el) => { draft.top[Number(el.dataset.i)] = el.value; },
  'rv-note': (el) => { draft.note = el.value; },
  'rv-area': (el) => { const it = get('items', el.dataset.id); if (it) { update('items', it, { area: el.dataset.v }); haptic(); } },
  'rv-finish': () => {
    const ws = targetWeekStart();
    const top = (draft?.top || ['', '', '']).map((x) => x.trim());
    upsert('days', `w-${isoWeek(ws)}`, { top, note: draft?.note || '' });
    draft = null;
    upsert('days', `r-${isoWeek()}`, { planned: true });
    step = 0;
    chime('level');
    confetti({ count: 150 });
    toast('Haftan hazır! Bugün ekranında önceliklerini göreceksin.');
    location.hash = '#today';
  },
});

export default { id: 'review', title: 'Değerlendirme', icon: ICON.review, render };
