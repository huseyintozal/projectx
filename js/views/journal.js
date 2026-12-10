// Günlük: ruh hali, enerji, şükran, serbest yazı, yılın pikselleri
import { ICON, esc, today, addDays, longDate, dayLabel, parseDate, MONTHS_SHORT, pad } from '../util.js';
import { all, get, upsert } from '../store.js';
import { registerActions, toast, haptic } from '../ui.js';
import { celebrateXp } from '../tasks-ui.js';
import { topbar, section } from './common.js';
import { MOODS, MOOD_NAMES } from './today.js';

export const MOOD_COLORS = ['', '#e8590c', '#f59f00', '#a9b1bd', '#69db7c', '#2f9e44'];
const PROMPTS = [
  'Bugün seni en çok ne güldürdü?',
  'Bugün neyi farklı yapardın?',
  'Bugün kendinle gurur duyduğun bir an?',
  'Şu an aklını en çok meşgul eden şey ne?',
  'Yarın için tek bir dileğin olsa ne olurdu?',
  'Bugün kime teşekkür etmek istersin?',
  'Bugün yeni ne öğrendin?',
  'Enerjini en çok ne yükseltti, ne düşürdü?',
  'Bu hafta seni ne motive ediyor?',
  'Bugün kendine nasıl iyi davrandın?',
];

let cur = null;

function yearPixels(year) {
  const moods = new Map(all('journal').filter((j) => j.mood).map((j) => [j.date, j.mood]));
  let html = '<div class="pixels"><div class="px-row head"><span></span>';
  for (let m = 0; m < 12; m++) html += `<span>${MONTHS_SHORT[m][0]}</span>`;
  html += '</div>';
  for (let d = 1; d <= 31; d++) {
    html += `<div class="px-row"><span class="px-d">${d % 5 === 0 || d === 1 ? d : ''}</span>`;
    for (let m = 0; m < 12; m++) {
      const dt = new Date(year, m, d);
      if (dt.getMonth() !== m) { html += '<i class="none"></i>'; continue; }
      const s = `${year}-${pad(m + 1)}-${pad(d)}`;
      const v = moods.get(s);
      html += `<i ${v ? `style="background:${MOOD_COLORS[v]}"` : ''} class="${s === today() ? 'now' : ''}${s > today() ? ' fut' : ''}" title="${s}${v ? ' · ' + MOOD_NAMES[v] : ''}" data-act="journal-open-date" data-v="${s}"></i>`;
    }
    html += '</div>';
  }
  return html + `</div><div class="px-legend">${[1, 2, 3, 4, 5].map((n) => `<span><i style="background:${MOOD_COLORS[n]}"></i>${MOOD_NAMES[n]}</span>`).join('')}</div>`;
}

function render() {
  if (!cur) cur = today();
  const j = get('journal', cur) || { mood: 0, energy: 0, text: '', gratitude: [], win: '' };
  const prompt = PROMPTS[parseDate(cur).getDate() % PROMPTS.length];
  const entries = all('journal').filter((x) => x.date !== cur && (x.mood || x.text || x.win)).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 30);
  const g = [0, 1, 2].map((i) => j.gratitude[i] || '');
  const last30 = all('journal').filter((x) => x.mood && x.date > addDays(-30)).map((x) => x.mood);
  const avg = last30.length ? last30.reduce((a, b) => a + b, 0) / last30.length : 0;
  const count = all('journal').filter((x) => x.mood || x.text).length;

  return `${topbar('Günlük', `${count} kayıt${avg ? ` · son 30 gün ortalaman ${MOODS[Math.round(avg)]}` : ''}`)}
  <div class="jnav">
    <button class="icon-btn" data-act="journal-day" data-v="-1" aria-label="Önceki gün">${ICON.chevL}</button>
    <div><b>${dayLabel(cur)}</b><small class="muted">${longDate(cur)}</small></div>
    <button class="icon-btn" data-act="journal-day" data-v="1" ${cur >= today() ? 'disabled' : ''} aria-label="Sonraki gün">${ICON.chevR}</button>
  </div>
  <div class="jcard">
    <label class="jlabel">Ruh halin</label>
    <div class="mood-row big">${[1, 2, 3, 4, 5].map((n) => `<button class="${j.mood === n ? 'active' : ''}" data-act="journal-mood" data-v="${n}" style="--c:${MOOD_COLORS[n]}">${MOODS[n]}<small>${MOOD_NAMES[n]}</small></button>`).join('')}</div>
    <label class="jlabel">Enerjin</label>
    <div class="energy">${[1, 2, 3, 4, 5].map((n) => `<button class="${j.energy >= n ? 'on' : ''}" data-act="journal-energy" data-v="${n}" aria-label="Enerji ${n}">${ICON.bolt}</button>`).join('')}</div>
    <label class="jlabel">Minnettar olduğun 3 şey</label>
    ${g.map((x, i) => `<div class="grat"><span>${i + 1}</span><input class="input" value="${esc(x)}" placeholder="${['Sağlığım', 'Bir arkadaşın mesajı', 'Güzel bir kahve'][i]}…" data-input="journal-grat" data-i="${i}"></div>`).join('')}
    <label class="jlabel">Günün küçük zaferi</label>
    <input class="input" value="${esc(j.win)}" placeholder="Bugün başardığın, seni mutlu eden bir şey" data-input="journal-field" data-k="win">
    <label class="jlabel">${esc(prompt)}</label>
    <textarea class="input jtext" rows="6" placeholder="Aklından geçenleri yaz…" data-input="journal-field" data-k="text">${esc(j.text)}</textarea>
    <div class="jsaved muted small" id="jsaved">${get('journal', cur) ? 'Otomatik kaydedildi ✓' : 'Yazdıkça otomatik kaydedilir'}</div>
  </div>
  ${section(`Yılın pikselleri · ${parseDate(cur).getFullYear()}`, `<div class="card-pad">${yearPixels(parseDate(cur).getFullYear())}</div>`)}
  ${entries.length ? section('Önceki kayıtlar', `<div class="jlist">${entries.map((x) => `<button class="jentry" data-act="journal-open-date" data-v="${x.date}"><span class="mood-big">${MOODS[x.mood] || '📝'}</span><span><b>${dayLabel(x.date)}</b><small class="muted">${esc((x.win || x.text || x.gratitude.filter(Boolean).join(', ')).slice(0, 120))}</small></span></button>`).join('')}</div>`) : ''}`;
}

let saveT;
function save(patch, silent = true) {
  const d = cur;
  const ex = get('journal', d);
  const run = () => upsert('journal', d, { date: d, ...(ex ? {} : { mood: 0, text: '', gratitude: [] }), ...patch }, { silent });
  if (!ex || !silent) celebrateXp(run); else run();
  const s = document.getElementById('jsaved');
  if (s) s.textContent = 'Otomatik kaydedildi ✓';
}

registerActions({
  'journal-day': (el) => { cur = addDays(Number(el.dataset.v), cur); if (cur > today()) cur = today(); window.dispatchEvent(new Event('rerender')); },
  'journal-open-date': (el) => {
    const v = el.dataset.v;
    if (v > today()) return;
    cur = v;
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    if (location.hash !== '#journal') location.hash = '#journal'; else window.dispatchEvent(new Event('rerender'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },
  'journal-mood': (el) => { haptic(); save({ mood: Number(el.dataset.v) }, false); },
  'journal-energy': (el) => { haptic(); const ex = get('journal', cur); const v = Number(el.dataset.v); save({ energy: ex?.energy === v ? v - 1 : v }, false); },
  'journal-field': (el) => { clearTimeout(saveT); const k = el.dataset.k, v = el.value; saveT = setTimeout(() => save({ [k]: v }), 400); },
  'journal-grat': (el) => {
    clearTimeout(saveT);
    const i = Number(el.dataset.i), v = el.value;
    saveT = setTimeout(() => {
      const ex = get('journal', cur);
      const g = [0, 1, 2].map((k) => (ex?.gratitude[k] || ''));
      g[i] = v;
      save({ gratitude: g });
    }, 400);
  },
});

export const setJournalDate = (d) => { cur = d; };
export default { id: 'journal', title: 'Günlük', icon: ICON.journal, render };
