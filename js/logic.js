// Alan mantığı: tekrarlar, alışkanlık serileri, hedef ilerlemesi, XP/seviye
import { db, all, add, update, get } from './store.js';
import { today, addDays, parseDate, dateStr, dow, diffDays, weekStart, uid } from './util.js';

/* ---------- Tekrarlanan görevler ---------- */
export function stepDate(s, r) {
  const d = parseDate(s);
  switch (r.type) {
    case 'daily': return addDays(r.every, s);
    case 'weekdays': { let n = addDays(1, s); while ([0, 6].includes(dow(n))) n = addDays(1, n); return n; }
    case 'weekly': {
      if (!r.days.length) return addDays(7 * r.every, s);
      let n = s;
      for (let i = 0; i < 8; i++) {
        n = addDays(1, n);
        if (r.days.includes(dow(n))) break;
      }
      // hafta değiştiyse (pazartesi geçildiyse) ek hafta atla
      if (r.every > 1 && weekStart(n) !== weekStart(s)) n = addDays(7 * (r.every - 1), n);
      return n;
    }
    case 'monthly': {
      const day = d.getDate();
      const t = new Date(d.getFullYear(), d.getMonth() + r.every, 1);
      const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
      t.setDate(Math.min(day, last));
      return dateStr(t);
    }
    case 'yearly': {
      const t = new Date(d.getFullYear() + r.every, d.getMonth(), 1);
      const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
      t.setDate(Math.min(d.getDate(), last));
      return dateStr(t);
    }
  }
  return addDays(1, s);
}

/** Tekrarın ilk uygun günü (başlangıç dahil) */
export function firstOccurrence(r, from = today()) {
  if (r.type === 'weekdays') { let n = from; while ([0, 6].includes(dow(n))) n = addDays(1, n); return n; }
  if (r.type === 'weekly' && r.days.length) { let n = from; for (let i = 0; i < 7 && !r.days.includes(dow(n)); i++) n = addDays(1, n); return n; }
  return from;
}

export function nextDue(item) {
  const t = today();
  let n = stepDate(item.due || t, item.repeat);
  let guard = 0;
  while (n <= t && guard++ < 1000) n = stepDate(n, item.repeat);
  return n;
}

/** Takvimde gösterim için: tekrarlanan görevin [from, to] arasındaki tarihleri */
export function occurrences(item, from, to) {
  if (!item.repeat || !item.due) return item.due && item.due >= from && item.due <= to ? [item.due] : [];
  const out = [];
  let n = item.due, guard = 0;
  while (n < from && guard++ < 3000) n = stepDate(n, item.repeat);
  while (n <= to && guard++ < 3000) { out.push(n); n = stepDate(n, item.repeat); }
  return out;
}

export const repeatLabel = (r) => {
  if (!r) return '';
  const DN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const ev = r.every > 1 ? `${r.every} ` : '';
  switch (r.type) {
    case 'daily': return r.every > 1 ? `${r.every} günde bir` : 'Her gün';
    case 'weekdays': return 'Hafta içi';
    case 'weekly': return r.days.length ? `${r.every > 1 ? r.every + ' haftada bir ' : 'Her '}${r.days.map((d) => DN[d]).join(', ')}` : (r.every > 1 ? `${r.every} haftada bir` : 'Her hafta');
    case 'monthly': return r.every > 1 ? `${ev}ayda bir` : 'Her ay';
    case 'yearly': return 'Her yıl';
  }
  return '';
};

/** Görevi tamamla. Tekrarlıysa: tamamlanmış bir kopyasını kayda geçir, asıl görevi ileri taşı */
export function completeTask(item) {
  if (item.done) {
    update('items', item, { done: false, completedAt: null });
    return { undone: true };
  }
  if (item.repeat) {
    const log = add('items', {
      ...item, id: uid(), done: true, completedAt: Date.now(), repeat: null, repeatOf: item.id,
      checklist: item.checklist.map((c) => ({ ...c })),
    }, { silent: true });
    const prevDue = item.due;
    update('items', item, { due: nextDue(item), checklist: item.checklist.map((c) => ({ ...c, done: false })) });
    return { log, prevDue };
  }
  update('items', item, { done: true, completedAt: Date.now() });
  return {};
}

export const doneDate = (it) => (it.completedAt ? dateStr(new Date(it.completedAt)) : null);
export const openTasks = () => all('items').filter((i) => i.type === 'todo' && !i.done);
export const isOverdue = (it) => !it.done && it.due && it.due < today();

/* ---------- Alışkanlıklar ---------- */
export function checkIndex() {
  const idx = new Map();
  for (const c of db.checks) {
    if (c.deleted || !c.count) continue;
    if (!idx.has(c.habitId)) idx.set(c.habitId, new Map());
    idx.get(c.habitId).set(c.date, c.count);
  }
  return idx;
}
export const countOn = (idx, h, d) => idx.get(h.id)?.get(d) || 0;
export const isDueOn = (h, d) => (h.freq === 'days' ? h.days.includes(dow(d)) : true);
export const doneOn = (idx, h, d) => countOn(idx, h, d) >= h.target;
export const habitStart = (h) => dateStr(new Date(Math.min(h.createdAt, Date.now())));

export function setCheck(h, d, count) {
  const id = `${h.id}_${d}`;
  const ex = get('checks', id);
  if (ex) update('checks', ex, { count: Math.max(0, count), deleted: false });
  else add('checks', { id, habitId: h.id, date: d, count: Math.max(0, count) });
}
/** Dokununca: hedef 1 ise aç/kapa, değilse bir artır (hedefe ulaşmışsa sıfırla) */
export function tapHabit(h, d, idx = checkIndex()) {
  const c = countOn(idx, h, d);
  const next = c >= h.target ? 0 : c + 1;
  setCheck(h, d, next);
  return next >= h.target && c < h.target;
}

function weekCount(idx, h, ws) {
  let n = 0;
  for (let i = 0; i < 7; i++) if (doneOn(idx, h, addDays(i, ws))) n++;
  return n;
}

export function habitStreak(idx, h) {
  const t = today();
  const start = habitStart(h);
  if (h.freq === 'weekly') {
    let ws = weekStart(t), cur = 0, best = 0, run = 0;
    const thisMet = weekCount(idx, h, ws) >= h.weekly;
    // geriye doğru haftalar
    let w = thisMet ? ws : addDays(-7, ws);
    while (w >= weekStart(start) && weekCount(idx, h, w) >= h.weekly) { cur++; w = addDays(-7, w); }
    // en iyi
    for (let w2 = weekStart(start); w2 <= ws; w2 = addDays(7, w2)) {
      if (weekCount(idx, h, w2) >= h.weekly) { run++; best = Math.max(best, run); } else if (w2 !== ws) run = 0;
    }
    return { current: cur, best: Math.max(best, cur), unit: 'hafta' };
  }
  let cur = 0, d = t;
  if (!doneOn(idx, h, t)) d = addDays(-1, t);
  let guard = 0;
  while (d >= start && guard++ < 2000) {
    if (isDueOn(h, d)) { if (doneOn(idx, h, d)) cur++; else break; }
    d = addDays(-1, d);
  }
  let best = 0, run = 0;
  const from = diffDays(start, t) > 730 ? addDays(-730, t) : start;
  for (let x = from; x <= t; x = addDays(1, x)) {
    if (!isDueOn(h, x)) continue;
    if (doneOn(idx, h, x)) { run++; best = Math.max(best, run); } else if (x !== t) run = 0;
  }
  return { current: cur, best: Math.max(best, cur), unit: 'gün' };
}

export function habitRate(idx, h, days = 30) {
  const t = today();
  const start = habitStart(h);
  let due = 0, done = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(-i, t);
    if (d < start) break;
    if (h.freq === 'weekly') { if (doneOn(idx, h, d)) done++; continue; }
    if (!isDueOn(h, d)) continue;
    if (d === t && !doneOn(idx, h, d)) continue; // bugün henüz bitmedi
    due++;
    if (doneOn(idx, h, d)) done++;
  }
  if (h.freq === 'weekly') {
    const weeks = Math.max(1, Math.min(days, diffDays(start, t) + 1) / 7);
    return Math.min(1, done / (weeks * h.weekly));
  }
  return due ? done / due : 0;
}

export const activeHabits = () => all('habits').filter((h) => !h.archived).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

/* ---------- Hedefler ---------- */
export function goalTasks(g) { return all('items').filter((i) => i.goalId === g.id && i.type === 'todo' && !i.repeatOf); }
export function goalProgress(g) {
  if (g.done) return 1;
  if (g.mode === 'tasks') {
    const ts = goalTasks(g);
    return ts.length ? ts.filter((t) => t.done).length / ts.length : 0;
  }
  if (g.mode === 'number') return g.target ? Math.max(0, Math.min(1, g.current / g.target)) : 0;
  return Math.max(0, Math.min(1, g.current / 100));
}

/* ---------- Puanlar, seviye, seri ---------- */
export function activityMap() {
  const m = new Map();
  const addTo = (d, n) => { if (d) m.set(d, (m.get(d) || 0) + n); };
  for (const i of db.items) if (!i.deleted && i.type === 'todo' && i.done) addTo(doneDate(i), 10 + [0, 10, 5, 2][i.priority]);
  for (const c of db.checks) if (!c.deleted && c.count) addTo(c.date, 5);
  for (const j of db.journal) if (!j.deleted && (j.mood || j.text.trim())) addTo(j.date, 15);
  for (const f of db.focus) if (!f.deleted) addTo(f.date, f.minutes);
  for (const g of db.goals) if (!g.deleted && g.done && g.completedAt) addTo(dateStr(new Date(g.completedAt)), 100);
  return m;
}

export const LEVEL_NAMES = ['Çaylak', 'Meraklı', 'Hevesli', 'Planlayıcı', 'Düzenli', 'Kararlı', 'Disiplinli', 'Odak Ustası', 'Usta', 'Üstat', 'Bilge', 'Efsane'];
export function levelInfo(xp) {
  // seviye n -> n+1 için 100*n XP gerekir
  let level = 1, need = 100, acc = 0;
  while (xp >= acc + need) { acc += need; level++; need = 100 * level; }
  return {
    level, xp, into: xp - acc, need,
    pct: (xp - acc) / need,
    name: LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, Math.floor((level - 1) / 2))],
  };
}
export function totals(m = activityMap()) {
  let xp = 0;
  m.forEach((v) => { xp += v; });
  return xp;
}
export function dayStreak(m = activityMap()) {
  let d = today(), cur = 0;
  if (!m.get(d)) d = addDays(-1, d);
  while (m.get(d)) { cur++; d = addDays(-1, d); }
  let best = 0, run = 0;
  const keys = [...m.keys()].sort();
  if (keys.length) {
    for (let x = keys[0]; x <= today(); x = addDays(1, x)) {
      if (m.get(x)) { run++; best = Math.max(best, run); } else run = 0;
    }
  }
  return { current: cur, best };
}

/* ---------- Alanlar ---------- */
export const areasSorted = () => all('areas').sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'tr'));
export const areaOf = (id) => (id ? get('areas', id) : null);
