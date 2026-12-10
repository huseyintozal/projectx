// Alışkanlıklar: seriler, haftalık ızgara, ısı haritası, şablonlar
import { ICON, esc, today, addDays, weekStart, DAYS_SHORT, parseDate, MONTHS_SHORT, uid } from '../util.js';
import { all, get, add, update, remove } from '../store.js';
import { activeHabits, checkIndex, countOn, doneOn, isDueOn, habitStreak, habitRate, setCheck, tapHabit, areasSorted, areaOf, habitStart } from '../logic.js';
import { registerActions, openSheet, rerenderSheet, ring, toast, haptic, chime, burstFrom, confirmSheet } from '../ui.js';
import { celebrateXp } from '../tasks-ui.js';
import { topbar, section, empty } from './common.js';

export const HABIT_COLORS = ['#7950f2', '#3e7bfa', '#12b886', '#f59f00', '#e64980', '#fa5252', '#15aabf', '#82c91e'];
const ICONS = ['💧', '📚', '🏃', '🧘', '💪', '🥗', '😴', '⏰', '✍️', '🗣️', '🎸', '🚶', '🧹', '💊', '🚭', '🍬', '📵', '🙏', '🌞', '💰', '🧠', '🎨', '🦷', '🌱'];
const TEMPLATES = [
  { name: 'Su iç', icon: '💧', color: '#15aabf', target: 8, unit: 'bardak', area: 'area-saglik' },
  { name: 'Kitap oku', icon: '📚', color: '#7950f2', target: 1, area: 'area-kisisel' },
  { name: 'Spor yap', icon: '🏃', color: '#12b886', freq: 'weekly', weekly: 3, area: 'area-saglik' },
  { name: 'Meditasyon', icon: '🧘', color: '#3e7bfa', area: 'area-saglik' },
  { name: '10.000 adım', icon: '🚶', color: '#82c91e', area: 'area-saglik' },
  { name: 'Erken kalk', icon: '⏰', color: '#f59f00', area: 'area-kisisel' },
  { name: 'Dil çalış', icon: '🗣️', color: '#e64980', area: 'area-kisisel' },
  { name: 'Şekersiz gün', icon: '🍬', color: '#fa5252', area: 'area-saglik' },
  { name: 'Günlük yaz', icon: '✍️', color: '#7950f2', area: 'area-kisisel' },
  { name: 'Harcama kaydet', icon: '💰', color: '#2f9e44', area: 'area-finans' },
  { name: 'Ekransız 1 saat', icon: '📵', color: '#868e96', area: 'area-kisisel' },
  { name: 'Ailemi ara', icon: '❤️', color: '#e64980', freq: 'weekly', weekly: 2, area: 'area-sosyal' },
];

export const freqLabel = (h) => (h.freq === 'weekly' ? `Haftada ${h.weekly} kez` : h.freq === 'days' ? h.days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAYS_SHORT[d]).join(' ') : 'Her gün');

function habitCard(h, idx) {
  const t = today();
  const ws = weekStart(t);
  const st = habitStreak(idx, h);
  const c = countOn(idx, h, t);
  const rate = habitRate(idx, h, 30);
  const weekDone = h.freq === 'weekly' ? [0, 1, 2, 3, 4, 5, 6].filter((i) => doneOn(idx, h, addDays(i, ws))).length : 0;
  const week = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = addDays(i, ws);
    const due = isDueOn(h, d);
    const done = doneOn(idx, h, d);
    const part = !done && countOn(idx, h, d) > 0;
    const future = d > t;
    return `<button class="wday${done ? ' done' : ''}${part ? ' part' : ''}${!due ? ' off' : ''}${d === t ? ' today' : ''}" ${future ? 'disabled' : ''} data-act="habit-tap" data-id="${h.id}" data-d="${d}" aria-label="${DAYS_SHORT[parseDate(d).getDay()]}"><small>${DAYS_SHORT[parseDate(d).getDay()][0]}</small>${done ? ICON.check : ''}</button>`;
  }).join('');
  return `<div class="hcard" style="--c:${esc(h.color)}">
    <button class="hcard-main" data-act="habit-detail" data-id="${h.id}">
      <span class="h-bubble">${esc(h.icon)}</span>
      <span class="hcard-text"><b>${esc(h.name)}</b>
        <small>${freqLabel(h)}${h.freq === 'weekly' ? ` · bu hafta ${weekDone}/${h.weekly}` : ''} · %${Math.round(rate * 100)}</small></span>
      <span class="streak${st.current ? ' on' : ''}">${ICON.fire}${st.current}</span>
    </button>
    <div class="hcard-week">${week}</div>
    <button class="hcard-today${c >= h.target ? ' done' : ''}" data-act="habit-tap" data-id="${h.id}" data-d="${t}" aria-label="Bugün işaretle">
      ${ring(c / h.target, 52, 5, h.color, c >= h.target ? ICON.check : h.target > 1 ? `<b>${c}</b><small>/${h.target}</small>` : '')}
    </button>
  </div>`;
}

function render() {
  const t = today();
  const idx = checkIndex();
  const habits = activeHabits();
  const due = habits.filter((h) => isDueOn(h, t) && h.freq !== 'weekly');
  const done = due.filter((h) => doneOn(idx, h, t)).length;
  const archived = all('habits').filter((h) => h.archived);
  const existing = new Set(habits.map((h) => h.name.toLocaleLowerCase('tr')));
  const temps = TEMPLATES.filter((x) => !existing.has(x.name.toLocaleLowerCase('tr')));

  const head = habits.length ? `<div class="habit-hero">
    ${ring(due.length ? done / due.length : 0, 72, 7, 'var(--accent)', `<b>${done}</b><small>/${due.length}</small>`)}
    <div><b>${done === due.length && due.length ? 'Bugünkü tüm alışkanlıklar tamam! 🔥' : 'Bugünkü alışkanlıklar'}</b>
    <p class="muted small">Daire düğmeye dokun ya da hafta ızgarasında geçmiş günleri işaretle. Ayrıntılar için alışkanlığa dokun.</p></div>
  </div>` : '';

  return `${topbar('Alışkanlıklar', '', `<button class="btn primary sm" data-act="habit-new">${ICON.plus}<span class="hide-xs">Yeni</span></button>`)}
  ${head}
  ${habits.length ? `<div class="hlist">${habits.map((h) => habitCard(h, idx)).join('')}</div>` : empty('🌱', 'Küçük adımlar, büyük değişim', 'Her gün tekrar edeceğin bir şey seç. Seri büyüdükçe bırakmak zorlaşır 🔥', `<button class="btn primary" data-act="habit-new">${ICON.plus} Alışkanlık ekle</button>`)}
  ${temps.length ? section('Hızlı başlangıç şablonları', `<div class="templates">${temps.map((x) => `<button class="tpl" data-act="habit-tpl" data-v="${esc(x.name)}" style="--c:${x.color}"><span>${x.icon}</span>${esc(x.name)}${x.target > 1 ? ` <small>${x.target} ${esc(x.unit)}</small>` : ''}${x.freq === 'weekly' ? ` <small>haftada ${x.weekly}</small>` : ''}</button>`).join('')}</div>`) : ''}
  ${archived.length ? `<details class="section"><summary><h2>Arşiv · ${archived.length}</h2></summary><div class="items">${archived.map((h) => `<div class="item"><span class="h-ic">${esc(h.icon)}</span><div class="body" data-act="habit-detail" data-id="${h.id}"><div class="text">${esc(h.name)}</div></div><button class="btn ghost sm" data-act="habit-unarchive" data-id="${h.id}">Geri al</button></div>`).join('')}</div></details>` : ''}`;
}

/* ---------- Isı haritası ---------- */
export function heatmap(valueOf, { weeks = 26, color = 'var(--accent)', end = today() } = {}) {
  const lastWs = weekStart(end);
  const start = addDays(-7 * (weeks - 1), lastWs);
  let cols = '';
  let months = '';
  let lastM = -1;
  for (let w = 0; w < weeks; w++) {
    const ws = addDays(7 * w, start);
    const m = parseDate(ws).getMonth();
    months += `<span>${m !== lastM ? MONTHS_SHORT[m] : ''}</span>`;
    lastM = m;
    let cells = '';
    for (let i = 0; i < 7; i++) {
      const d = addDays(i, ws);
      if (d > end) { cells += '<i class="fut"></i>'; continue; }
      const v = valueOf(d);
      cells += `<i title="${d}" style="${v > 0 ? `background:color-mix(in srgb, ${color} ${Math.round(25 + 75 * Math.min(1, v))}%, var(--track))` : ''}"></i>`;
    }
    cols += `<div class="hm-col">${cells}</div>`;
  }
  return `<div class="heatmap"><div class="hm-months" style="grid-template-columns:repeat(${weeks},12px)">${months}</div><div class="hm-grid">${cols}</div></div>`;
}

let detailId = null;
function detailHTML() {
  const h = get('habits', detailId);
  if (!h) return '<p>Bulunamadı</p>';
  const idx = checkIndex();
  const st = habitStreak(idx, h);
  const r30 = habitRate(idx, h, 30), r90 = habitRate(idx, h, 90);
  const total = [...(idx.get(h.id)?.entries() || [])].filter(([, c]) => c >= h.target).length;
  const a = areaOf(h.area);
  return `<div class="detail-head" style="--c:${esc(h.color)}">
      <span class="h-bubble lg">${esc(h.icon)}</span>
      <div><h2>${esc(h.name)}</h2><small class="muted">${freqLabel(h)}${h.target > 1 ? ` · günde ${h.target} ${esc(h.unit)}` : ''}${a ? ` · ${esc(a.icon)} ${esc(a.name)}` : ''}</small></div>
    </div>
    <div class="summary-grid four">
      <div class="sum"><b>🔥 ${st.current}</b><small>şu anki seri (${st.unit})</small></div>
      <div class="sum"><b>🏆 ${st.best}</b><small>en iyi seri</small></div>
      <div class="sum"><b>%${Math.round(r30 * 100)}</b><small>son 30 gün</small></div>
      <div class="sum"><b>${total}</b><small>toplam gün</small></div>
    </div>
    ${heatmap((d) => (isDueOn(h, d) || h.freq === 'weekly' ? Math.min(1, countOn(idx, h, d) / h.target) : 0), { weeks: 26, color: h.color })}
    <p class="small muted">Son 90 günde başarı oranın: <b>%${Math.round(r90 * 100)}</b>. Başlangıç: ${habitStart(h)}</p>
    ${h.target > 1 ? `<div class="counter"><span class="muted">Bugün</span>
      <button class="icon-btn" data-act="habit-dec" data-id="${h.id}">−</button><b>${countOn(idx, h, today())} / ${h.target}</b><button class="icon-btn" data-act="habit-inc" data-id="${h.id}">+</button></div>` : ''}
    <div class="sheet-foot">
      <button class="btn ghost" data-act="habit-archive" data-id="${h.id}">${h.archived ? 'Arşivden çıkar' : 'Arşivle'}</button>
      <button class="btn primary" data-act="habit-edit" data-id="${h.id}">${ICON.edit} Düzenle</button>
    </div>`;
}

/* ---------- Düzenleyici ---------- */
let hd = null;
export function openHabitEditor(id, defaults = {}) {
  const h = id ? get('habits', id) : null;
  hd = { id: h?.id || uid(), isNew: !h, d: h ? JSON.parse(JSON.stringify(h)) : { name: '', icon: '✨', color: HABIT_COLORS[(all('habits').length) % HABIT_COLORS.length], freq: 'daily', days: [1, 2, 3, 4, 5], weekly: 3, target: 1, unit: '', area: '', ...defaults } };
  openSheet({ html: habitEdHTML, onClose: saveHabit, cls: 'editor' });
  if (!h) requestAnimationFrame(() => document.querySelector('#hdName')?.focus());
}
function habitEdHTML() {
  const d = hd.d;
  return `<h2>${hd.isNew ? 'Yeni alışkanlık' : 'Alışkanlığı düzenle'}</h2>
  <div class="hd-top"><span class="h-bubble lg" style="--c:${esc(d.color)}">${esc(d.icon)}</span>
    <input id="hdName" class="input lg" placeholder="Örn. Kitap oku" value="${esc(d.name)}" data-input="hd-name"></div>
  <div class="field"><label>Simge</label><div class="emoji-grid">${ICONS.map((i) => `<button class="${d.icon === i ? 'active' : ''}" data-act="hd-set" data-k="icon" data-v="${i}">${i}</button>`).join('')}</div></div>
  <div class="field"><label>Renk</label><div class="swatches">${HABIT_COLORS.map((c) => `<button class="swatch${d.color === c ? ' active' : ''}" style="--c:${c}" data-act="hd-set" data-k="color" data-v="${c}"></button>`).join('')}</div></div>
  <div class="field"><label>Sıklık</label>
    <div class="seg">${[['daily', 'Her gün'], ['days', 'Belirli günler'], ['weekly', 'Haftada X kez']].map(([k, l]) => `<button class="${d.freq === k ? 'active' : ''}" data-act="hd-set" data-k="freq" data-v="${k}">${l}</button>`).join('')}</div>
    ${d.freq === 'days' ? `<div class="daypick">${[1, 2, 3, 4, 5, 6, 0].map((x) => `<button class="${d.days.includes(x) ? 'active' : ''}" data-act="hd-day" data-v="${x}">${DAYS_SHORT[x]}</button>`).join('')}</div>` : ''}
    ${d.freq === 'weekly' ? `<div class="chips">${[1, 2, 3, 4, 5, 6].map((n) => `<button class="chip${d.weekly === n ? ' active' : ''}" data-act="hd-set" data-k="weekly" data-v="${n}" data-num="1">${n} kez</button>`).join('')}</div>` : ''}
  </div>
  <div class="field"><label>Günlük hedef</label>
    <div class="chips"><input type="number" class="num-input" min="1" max="100" value="${d.target}" data-change="hd-target">
    <input class="input sm" placeholder="birim (bardak, sayfa, dk…)" value="${esc(d.unit)}" data-input="hd-unit"></div>
    <small class="muted">1'den büyükse her dokunuşta bir artar (ör. 8 bardak su).</small>
  </div>
  <div class="field"><label>Hayat alanı</label><div class="chips">
    <button class="chip${!d.area ? ' active' : ''}" data-act="hd-set" data-k="area" data-v="">Yok</button>
    ${areasSorted().map((a) => `<button class="chip${d.area === a.id ? ' active' : ''}" data-act="hd-set" data-k="area" data-v="${a.id}">${esc(a.icon)} ${esc(a.name)}</button>`).join('')}
  </div></div>
  <div class="sheet-foot">
    ${hd.isNew ? '<span></span>' : '<button class="btn danger" data-act="hd-delete">Sil</button>'}
    <button class="btn primary" data-act="hd-save">${hd.isNew ? 'Oluştur' : 'Kaydet'}</button>
  </div>`;
}
function saveHabit() {
  if (!hd || hd.discard) { hd = null; return; }
  const { id, isNew, d } = hd;
  hd = null;
  if (!d.name.trim()) return;
  if (d.freq === 'days' && !d.days.length) d.freq = 'daily';
  if (isNew) { add('habits', { ...d, id, name: d.name.trim(), order: all('habits').length }); toast(`${d.icon} ${d.name} eklendi — serin başlasın!`); }
  else { const h = get('habits', id); if (h) update('habits', h, { ...d, name: d.name.trim() }); }
}

registerActions({
  'habit-new': () => openHabitEditor(null),
  'habit-tpl': (el) => {
    const x = TEMPLATES.find((t) => t.name === el.dataset.v);
    if (!x) return;
    add('habits', { ...x, id: uid(), order: all('habits').length, area: get('areas', x.area) ? x.area : '' });
    haptic();
    toast(`${x.icon} ${x.name} eklendi`);
  },
  'habit-detail': (el) => { detailId = el.dataset.id; openSheet({ html: detailHTML, refresh: (s) => rerenderSheet(s) }); },
  'habit-edit': (el) => { el.closest('dialog').close(); openHabitEditor(el.dataset.id); },
  'habit-archive': (el) => { const h = get('habits', el.dataset.id); update('habits', h, { archived: !h.archived }); el.closest('dialog').close(); toast(h.archived ? 'Arşivlendi' : 'Arşivden çıkarıldı'); },
  'habit-unarchive': (el) => { const h = get('habits', el.dataset.id); update('habits', h, { archived: false }); },
  'habit-inc': (el) => { const h = get('habits', el.dataset.id); const c = countOn(checkIndex(), h, today()); celebrateXp(() => setCheck(h, today(), c + 1), el); if (c + 1 === h.target) { chime('habit'); burstFrom(el, 30); } },
  'habit-dec': (el) => { const h = get('habits', el.dataset.id); const c = countOn(checkIndex(), h, today()); setCheck(h, today(), c - 1); },
  'hd-name': (el) => { hd.d.name = el.value; },
  'hd-unit': (el) => { hd.d.unit = el.value; },
  'hd-target': (el) => { hd.d.target = Math.max(1, Number(el.value) || 1); },
  'hd-set': (el) => { hd.d[el.dataset.k] = el.dataset.num ? Number(el.dataset.v) : el.dataset.v; rerenderSheet(); },
  'hd-day': (el) => { const x = Number(el.dataset.v); hd.d.days = hd.d.days.includes(x) ? hd.d.days.filter((y) => y !== x) : [...hd.d.days, x]; rerenderSheet(); },
  'hd-save': (el) => el.closest('dialog').close(),
  'hd-delete': async (el) => {
    const id = hd.id;
    hd.discard = true;
    el.closest('dialog').close();
    if (await confirmSheet({ title: 'Alışkanlık silinsin mi?', text: 'Geçmiş kayıtları da silinir. Sadece ara vermek istiyorsan arşivlemek daha iyi.', ok: 'Sil', danger: true })) {
      const h = get('habits', id);
      if (h) remove('habits', h);
    }
  },
});

export default { id: 'habits', title: 'Alışkanlıklar', icon: ICON.habits, render };
