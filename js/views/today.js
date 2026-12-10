// Bugün: günün panosu, zaman çizelgesi, alışkanlıklar, ruh hali, planlama ritüelleri
import { ICON, esc, today, addDays, longDate, greeting, isoWeek, nowHM, hmToMin, minToHM, durLabel, dayLabel } from '../util.js';
import { all, get, upsert, update, remove, settings, emit } from '../store.js';
import { openTasks, doneDate, activeHabits, isDueOn, checkIndex, countOn, doneOn, tapHabit, habitStreak, activityMap, totals, levelInfo, dayStreak } from '../logic.js';
import { taskRow, sortTasks, openQuickAdd, celebrateXp } from '../tasks-ui.js';
import { registerActions, openSheet, rerenderSheet, ring, toast, confetti, chime, haptic, burstFrom } from '../ui.js';
import { topbar, section, empty } from './common.js';

let planInt = null, sdWin = null;
export const MOODS = ['', '😞', '🙁', '😐', '🙂', '😄'];
export const MOOD_NAMES = ['', 'Kötü', 'Durgun', 'İdare eder', 'İyi', 'Harika'];

function focusToday() {
  const t = today();
  return all('focus').filter((f) => f.date === t).reduce((s, f) => s + f.minutes, 0);
}

export function habitChip(h, idx, d = today()) {
  const c = countOn(idx, h, d);
  const done = c >= h.target;
  const st = habitStreak(idx, h);
  return `<button class="hchip${done ? ' done' : ''}" data-act="habit-tap" data-id="${h.id}" data-d="${d}" style="--c:${esc(h.color)}">
    ${ring(c / h.target, 46, 4, h.color, `<span class="h-ic">${esc(h.icon)}</span>`)}
    <span class="h-name">${esc(h.name)}</span>
    <span class="h-sub">${h.target > 1 ? `${c}/${h.target}${h.unit ? ' ' + esc(h.unit) : ''}` : st.current ? `🔥 ${st.current}` : done ? 'Tamam' : '—'}</span>
  </button>`;
}

function render() {
  const t = today();
  const m = activityMap();
  const lv = levelInfo(totals(m));
  const streak = dayStreak(m);
  const open = openTasks();
  const overdue = open.filter((i) => i.due && i.due < t).sort(sortTasks);
  const todays = open.filter((i) => i.due === t);
  const timed = todays.filter((i) => i.time).sort((a, b) => (a.time < b.time ? -1 : 1));
  const anytime = todays.filter((i) => !i.time).sort(sortTasks);
  const doneToday = all('items').filter((i) => i.type === 'todo' && i.done && doneDate(i) === t).sort((a, b) => b.completedAt - a.completedAt);
  const total = doneToday.length + todays.length + overdue.length;
  const pct = total ? doneToday.length / total : 0;
  const idx = checkIndex();
  const habits = activeHabits().filter((h) => isDueOn(h, t));
  const habitsDone = habits.filter((h) => doneOn(idx, h, t)).length;
  const day = get('days', `d-${t}`);
  const week = get('days', `w-${isoWeek()}`);
  const journal = get('journal', t);
  const fm = focusToday();
  const hour = new Date().getHours();
  const name = settings.name ? `, ${esc(settings.name)}` : '';

  const right = hour >= 17
    ? `<button class="btn ghost sm" data-act="shutdown">${ICON.moon}<span class="hide-xs">Günü kapat</span></button>`
    : `<button class="btn ghost sm" data-act="plan-day">${ICON.sparkle}<span class="hide-xs">Günü planla</span></button>`;

  const hero = `<div class="hero">
    <div class="hero-main">
      <div class="hero-greet">${greeting()}${name} 👋</div>
      <div class="hero-date">${longDate(t)}</div>
      <div class="hero-stats">
        <span class="pill fire" title="Üst üste aktif gün">${ICON.fire}${streak.current} gün seri</span>
        <span class="pill" data-act="go" data-v="stats" title="Seviye">${ICON.star}Sv ${lv.level} · ${esc(lv.name)}</span>
        ${fm ? `<span class="pill">${ICON.focus}${durLabel(fm)} odak</span>` : ''}
      </div>
      <div class="xpbar" title="${lv.into}/${lv.need} XP"><span style="width:${Math.round(lv.pct * 100)}%"></span></div>
      <div class="xp-label">${lv.into} / ${lv.need} XP · sonraki seviyeye ${lv.need - lv.into}</div>
    </div>
    <div class="hero-ring">${ring(pct, 96, 9, 'var(--accent)', `<b>${doneToday.length}</b><small>/${total}</small>`)}<div class="ring-cap">${total ? (pct === 1 ? 'Hepsi bitti! 🎉' : 'bugün') : 'plan boş'}</div></div>
  </div>`;

  const intention = `<div class="intention">
    <span class="int-ic">🎯</span>
    <input class="int-input" placeholder="Bugünün odağı ne? (tek bir cümle)" value="${esc(day?.intention || '')}" data-change="set-intention" data-enter="blur" enterkeyhint="done">
  </div>
  ${week && week.top.filter(Boolean).length ? `<div class="week-top"><span class="muted small">Bu haftanın öncelikleri:</span> ${week.top.filter(Boolean).map((x) => `<span class="wt">${esc(x)}</span>`).join('')}</div>` : ''}`;

  const habitsHtml = habits.length
    ? section(`Alışkanlıklar <span class="muted">${habitsDone}/${habits.length}</span>`, `<div class="hstrip">${habits.map((h) => habitChip(h, idx)).join('')}</div>`, { right: '<button class="link" data-act="go" data-v="habits">Tümü</button>' })
    : section('Alışkanlıklar', `<button class="cta-card" data-act="go" data-v="habits">${ICON.habits}<span><b>İlk alışkanlığını ekle</b><br><small class="muted">Su içmek, kitap okumak, spor… her gün bir tık, seri büyüsün 🔥</small></span></button>`);

  // Zaman çizelgesi
  let timeline = '';
  if (timed.length) {
    const now = nowHM();
    let placedNow = false;
    const rows = [];
    for (const it of timed) {
      if (!placedNow && it.time > now) { rows.push(`<div class="tl-now"><span>${now}</span></div>`); placedNow = true; }
      const end = it.duration ? minToHM(hmToMin(it.time) + it.duration) : '';
      rows.push(`<div class="tl-row"><div class="tl-time"><b>${it.time}</b>${end ? `<small>${end}</small>` : ''}</div>${taskRow(it, { showDate: false })}</div>`);
    }
    if (!placedNow) rows.push(`<div class="tl-now"><span>${now}</span></div>`);
    timeline = section('Program', `<div class="timeline">${rows.join('')}</div>`);
  }

  const busy = todays.reduce((s, i) => s + (i.duration || 0), 0) + overdue.reduce((s, i) => s + (i.duration || 0), 0);

  const moodCard = journal && journal.mood
    ? `<button class="mood-card set" data-act="go" data-v="journal"><span class="mood-big">${MOODS[journal.mood]}</span><span><b>Bugün: ${MOOD_NAMES[journal.mood]}</b><br><small class="muted">${journal.text ? 'Günlüğe yazdın ✓' : 'Günlüğe birkaç satır yaz →'}</small></span></button>`
    : `<div class="mood-card"><div><b>Bugün nasıl hissediyorsun?</b></div><div class="mood-row">${[1, 2, 3, 4, 5].map((n) => `<button data-act="quick-mood" data-v="${n}" title="${MOOD_NAMES[n]}">${MOODS[n]}</button>`).join('')}</div></div>`;

  const nothing = !overdue.length && !todays.length;

  return `${topbar('Bugün', '', right)}
  ${hero}
  ${intention}
  ${habitsHtml}
  ${overdue.length ? section(`<span class="overdue">Gecikmiş · ${overdue.length}</span>`, `<div class="items">${overdue.map((i) => taskRow(i)).join('')}</div>`, { right: '<button class="link" data-act="overdue-today">Hepsini bugüne al</button>' }) : ''}
  ${timeline}
  ${anytime.length ? section(`Gün içinde${busy ? ` <span class="muted">· ${durLabel(busy)} planlı</span>` : ''}`, `<div class="items">${anytime.map((i) => taskRow(i, { showDate: false })).join('')}</div>`) : ''}
  ${nothing ? empty(doneToday.length ? '🏆' : '☀️', doneToday.length ? 'Bugünlük her şey bitti!' : 'Bugün için plan yok', doneToday.length ? 'Harika iş çıkardın. Biraz dinlenmeyi hak ettin.' : 'Aklındakileri ekle ya da planlama ritüelini başlat.', `<div class="row center"><button class="btn primary" data-act="quick-add">${ICON.plus} Görev ekle</button><button class="btn ghost" data-act="plan-day">${ICON.sparkle} Günü planla</button></div>`) : ''}
  <div class="grid-2">
    ${moodCard}
    <button class="mood-card" data-act="go" data-v="focus"><span class="mood-big">⏱️</span><span><b>${fm ? `${durLabel(fm)} odaklandın` : 'Odak seansı başlat'}</b><br><small class="muted">${settings.pomo} dakikalık Pomodoro ile derin çalışma</small></span></button>
  </div>
  ${doneToday.length ? `<details class="section done-list"><summary><h2>Bugün tamamlanan · ${doneToday.length}</h2></summary><div class="items">${doneToday.map((i) => taskRow(i, { showDate: false })).join('')}</div></details>` : ''}
  `;
}

/* ---------- Planlama ritüeli ---------- */
function planHTML() {
  const t = today();
  const open = openTasks();
  const overdue = open.filter((i) => i.due && i.due < t).sort(sortTasks);
  const todays = open.filter((i) => i.due === t).sort(sortTasks);
  const cands = open.filter((i) => i.due !== t && !(i.due && i.due < t) && !i.repeat && ((!i.due && !i.someday) || (i.due && i.due <= addDays(7)))).sort(sortTasks).slice(0, 25);
  const day = get('days', `d-${t}`);
  const busy = todays.reduce((s, i) => s + (i.duration || 30), 0);
  const nowM = Math.max(hmToMin(nowHM()), hmToMin(settings.dayStart || '07:00'));
  const free = Math.max(0, hmToMin(settings.dayEnd || '23:00') - nowM);
  const pctBusy = free ? Math.min(1, busy / free) : 1;
  const row = (i, btns) => `<div class="plan-row"><div class="plan-text"><b>${esc(i.text)}</b><small class="muted">${i.due ? dayLabel(i.due) : 'Tarihsiz'}${i.duration ? ' · ' + durLabel(i.duration) : ''}</small></div><div class="plan-btns">${btns}</div></div>`;
  return `<h2>☀️ Günü planla</h2>
  <p class="muted">Birkaç dakika ayır: dünden kalanları ele al, bugüne ne sığar karar ver, niyetini koy.</p>
  ${overdue.length ? `<div class="step"><div class="step-n">1</div><div class="step-body"><h3>Dünden kalanlar</h3>
    ${overdue.map((i) => row(i, `<button class="chip" data-act="plan-move" data-id="${i.id}" data-v="${t}">Bugün</button><button class="chip" data-act="plan-move" data-id="${i.id}" data-v="${addDays(1)}">Yarın</button><button class="chip" data-act="plan-move" data-id="${i.id}" data-v="someday">Bir gün</button><button class="chip ghost" data-act="plan-del" data-id="${i.id}">Sil</button>`)).join('')}
  </div></div>` : ''}
  <div class="step"><div class="step-n">${overdue.length ? 2 : 1}</div><div class="step-body"><h3>Bugüne ekle</h3>
    ${cands.length ? cands.map((i) => row(i, `<button class="chip" data-act="plan-move" data-id="${i.id}" data-v="${t}">+ Bugün</button>`)).join('') : '<p class="muted small">Eklenecek bekleyen görev yok.</p>'}
    <button class="btn ghost sm" data-act="quick-add" data-due="${t}">${ICON.plus} Yeni görev</button>
  </div></div>
  <div class="step"><div class="step-n">${overdue.length ? 3 : 2}</div><div class="step-body"><h3>Gerçekçi mi?</h3>
    <div class="cap-bar ${pctBusy > 0.85 ? 'warn' : ''}"><span style="width:${Math.round(pctBusy * 100)}%"></span></div>
    <p class="small muted">${todays.length} görev ≈ <b>${durLabel(busy) || '0 dk'}</b> (süresiz görevler 30 dk sayıldı) · bugün kalan zamanın ≈ <b>${durLabel(free)}</b>${pctBusy > 0.85 ? ' — biraz fazla olabilir, bazılarını ertelemeyi düşün.' : ' — sığar 👍'}</p>
  </div></div>
  <div class="step"><div class="step-n">${overdue.length ? 4 : 3}</div><div class="step-body"><h3>Günün niyeti</h3>
    <input class="input" id="planIntention" placeholder="Bugün en çok neyi başarmak istiyorsun?" value="${esc(planInt ?? day?.intention ?? '')}" data-input="plan-int">
  </div></div>
  <div class="sheet-foot"><span></span><button class="btn primary" data-act="plan-finish">Planı başlat 🚀</button></div>`;
}

/* ---------- Günü kapatma ritüeli ---------- */
function shutdownHTML() {
  const t = today();
  const open = openTasks().filter((i) => i.due && i.due <= t).sort(sortTasks);
  const doneToday = all('items').filter((i) => i.type === 'todo' && i.done && doneDate(i) === t);
  const idx = checkIndex();
  const habits = activeHabits().filter((h) => isDueOn(h, t));
  const j = get('journal', t);
  return `<h2>🌙 Günü kapat</h2>
  <div class="summary-grid">
    <div class="sum"><b>${doneToday.length}</b><small>görev bitti</small></div>
    <div class="sum"><b>${habits.filter((h) => doneOn(idx, h, t)).length}/${habits.length}</b><small>alışkanlık</small></div>
    <div class="sum"><b>${durLabel(focusToday()) || '0 dk'}</b><small>odak</small></div>
  </div>
  ${open.length ? `<div class="step"><div class="step-n">1</div><div class="step-body"><h3>Bitmeyenler (${open.length})</h3>
    ${open.map((i) => `<div class="plan-row"><div class="plan-text"><b>${esc(i.text)}</b></div><div class="plan-btns"><button class="chip" data-act="plan-move" data-id="${i.id}" data-v="${addDays(1)}">Yarın</button><button class="chip" data-act="plan-move" data-id="${i.id}" data-v="someday">Bir gün</button></div></div>`).join('')}
    <button class="btn ghost sm" data-act="all-tomorrow">Hepsini yarına taşı</button>
  </div></div>` : '<p class="muted">Bugünün tüm görevleri bitti. 👏</p>'}
  <div class="step"><div class="step-n">${open.length ? 2 : 1}</div><div class="step-body"><h3>Bugün nasıldı?</h3>
    <div class="mood-row big">${[1, 2, 3, 4, 5].map((n) => `<button class="${j?.mood === n ? 'active' : ''}" data-act="quick-mood" data-v="${n}" data-stay="1">${MOODS[n]}<small>${MOOD_NAMES[n]}</small></button>`).join('')}</div>
    <input class="input" id="sdWin" placeholder="Bugünün en güzel anı / küçük zaferi neydi?" value="${esc(sdWin ?? j?.win ?? '')}" data-input="sd-win">
  </div></div>
  <div class="sheet-foot"><button class="btn ghost" data-act="go-journal-close">Günlüğe yaz</button><button class="btn primary" data-act="shutdown-finish">Günü kapat ✨</button></div>`;
}

function saveMood(n) {
  const t = today();
  const j = get('journal', t);
  celebrateXp(() => upsert('journal', t, { date: t, mood: n, ...(j ? {} : { text: '', gratitude: [] }) }));
}

registerActions({
  'set-intention': (el) => upsert('days', `d-${today()}`, { intention: el.value.trim() }, { silent: true }),
  'blur': (el) => el.blur(),
  'overdue-today': () => {
    const t = today();
    const list = openTasks().filter((i) => i.due && i.due < t);
    list.forEach((i) => update('items', i, { due: t }, { silent: true }));
    emit();
    toast(`${list.length} görev bugüne alındı`);
  },
  'habit-tap': (el) => {
    const h = get('habits', el.dataset.id);
    if (!h) return;
    const d = el.dataset.d || today();
    let completed = false;
    celebrateXp(() => { completed = tapHabit(h, d); }, el);
    if (completed) { haptic(20); chime('habit'); burstFrom(el, 30); }
  },
  'quick-mood': (el) => {
    saveMood(Number(el.dataset.v));
    haptic();
    if (el.dataset.stay) rerenderSheet();
    else toast(`Kaydedildi: ${MOODS[el.dataset.v]} ${MOOD_NAMES[el.dataset.v]}`, 'Günlüğe yaz', () => { location.hash = '#journal'; });
  },
  'plan-day': () => { planInt = null; openSheet({ html: planHTML, refresh: (s) => rerenderSheet(s), cls: 'ritual' }); },
  'shutdown': () => { sdWin = null; openSheet({ html: shutdownHTML, refresh: (s) => rerenderSheet(s), cls: 'ritual' }); },
  'plan-int': (el) => { planInt = el.value; },
  'sd-win': (el) => { sdWin = el.value; },
  'plan-move': (el) => {
    const it = get('items', el.dataset.id);
    if (!it) return;
    const v = el.dataset.v;
    if (v === 'someday') update('items', it, { due: null, someday: true, time: it.repeat ? it.time : null });
    else update('items', it, { due: v, someday: false });
    haptic();
  },
  'plan-del': (el) => { const it = get('items', el.dataset.id); if (it) remove('items', it); },
  'all-tomorrow': () => {
    const t = today();
    const list = openTasks().filter((i) => i.due && i.due <= t && !i.repeat);
    list.forEach((i) => update('items', i, { due: addDays(1) }, { silent: true }));
    const rep = openTasks().filter((i) => i.due && i.due <= t && i.repeat);
    rep.forEach((i) => update('items', i, { due: addDays(1) }, { silent: true }));
    emit();
    toast(`${list.length + rep.length} görev yarına taşındı`);
  },
  'plan-finish': (el) => {
    const v = document.getElementById('planIntention')?.value.trim() || '';
    upsert('days', `d-${today()}`, { intention: v, planned: true });
    el.closest('dialog').close();
    chime('level');
    confetti({ count: 90 });
    toast('Plan hazır. Hadi başlayalım! 💪');
  },
  'shutdown-finish': (el) => {
    const win = document.getElementById('sdWin')?.value.trim();
    const t = today();
    if (win) upsert('journal', t, { date: t, win });
    el.closest('dialog').close();
    confetti({ count: 70 });
    toast('İyi geceler 🌙 Yarın görüşürüz.');
  },
  'go-journal-close': (el) => {
    const win = document.getElementById('sdWin')?.value.trim();
    const t = today();
    if (win) upsert('journal', t, { date: t, win });
    el.closest('dialog').close();
    location.hash = '#journal';
  },
});

export default { id: 'today', title: 'Bugün', icon: ICON.today, render };
