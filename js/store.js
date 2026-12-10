// Veri deposu: koleksiyonlar, kalıcılık, birleştirme
import { uid, lower, today } from './util.js';

const KEY = 'notlarim.data.v2';
const OLD_KEY = 'notlarim.data.v1';
const SETTINGS_KEY = 'notlarim.settings.v1';
const TOMBSTONE_TTL = 60 * 24 * 3600 * 1000;

export const COLS = ['items', 'habits', 'checks', 'goals', 'journal', 'areas', 'focus', 'days'];
export const db = Object.fromEntries(COLS.map((c) => [c, []]));
export const meta = { dirty: false, lastSync: null };
export const hooks = { afterCommit: null };

export const DEFAULT_AREAS = [
  { id: 'area-is', name: 'İş', icon: '💼', color: '#3e7bfa', order: 1 },
  { id: 'area-saglik', name: 'Sağlık', icon: '💪', color: '#12b886', order: 2 },
  { id: 'area-ev', name: 'Ev', icon: '🏠', color: '#f59f00', order: 3 },
  { id: 'area-finans', name: 'Finans', icon: '💰', color: '#2f9e44', order: 4 },
  { id: 'area-kisisel', name: 'Kişisel gelişim', icon: '🌱', color: '#7950f2', order: 5 },
  { id: 'area-sosyal', name: 'Sosyal', icon: '❤️', color: '#e64980', order: 6 },
];

/* ---------- Normalizasyon ---------- */
const str = (v, max = 20000) => String(v ?? '').slice(0, max);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const bool = (v) => !!v;
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null);
const hm = (v) => (/^\d{2}:\d{2}$/.test(v || '') ? v : null);
const base = (r) => ({
  id: str(r.id || uid(), 200),
  createdAt: num(r.createdAt) || Date.now(),
  updatedAt: num(r.updatedAt) || Date.now(),
  deleted: bool(r.deleted),
});
const tags = (t) => (Array.isArray(t) ? [...new Set(t.map((x) => lower(String(x)).trim()).filter(Boolean))] : []);

function repeat(r) {
  if (!r || typeof r !== 'object') return null;
  const types = ['daily', 'weekdays', 'weekly', 'monthly', 'yearly'];
  if (!types.includes(r.type)) return null;
  return {
    type: r.type,
    every: Math.max(1, Math.min(365, num(r.every, 1))),
    days: Array.isArray(r.days) ? [...new Set(r.days.map(Number).filter((d) => d >= 0 && d <= 6))].sort() : [],
  };
}

export const N = {
  items: (r) => ({
    ...base(r),
    type: r.type === 'note' ? 'note' : 'todo',
    text: str(r.text),
    note: str(r.note),
    done: bool(r.done),
    due: date(r.due),
    time: hm(r.time),
    duration: Math.max(0, Math.min(1440, num(r.duration))),
    priority: [1, 2, 3].includes(Number(r.priority)) ? Number(r.priority) : 0,
    tags: tags(r.tags),
    area: str(r.area, 200),
    goalId: str(r.goalId, 200),
    repeatOf: str(r.repeatOf, 200),
    repeat: repeat(r.repeat),
    checklist: Array.isArray(r.checklist) ? r.checklist.map((c) => ({ id: str(c.id || uid(), 100), text: str(c.text, 1000), done: bool(c.done) })) : [],
    someday: bool(r.someday),
    remind: bool(r.remind),
    pinned: bool(r.pinned),
    color: str(r.color, 20),
    completedAt: num(r.completedAt) || null,
  }),
  habits: (r) => ({
    ...base(r),
    name: str(r.name, 300),
    icon: str(r.icon || '✨', 16),
    color: str(r.color || '#7950f2', 20),
    area: str(r.area, 200),
    freq: ['daily', 'days', 'weekly'].includes(r.freq) ? r.freq : 'daily',
    days: Array.isArray(r.days) ? r.days.map(Number).filter((d) => d >= 0 && d <= 6) : [],
    weekly: Math.max(1, Math.min(7, num(r.weekly, 3))),
    target: Math.max(1, Math.min(100, num(r.target, 1))),
    unit: str(r.unit, 30),
    time: hm(r.time),
    order: num(r.order),
    archived: bool(r.archived),
  }),
  checks: (r) => ({ ...base(r), habitId: str(r.habitId, 200), date: date(r.date) || today(), count: Math.max(0, num(r.count)) }),
  goals: (r) => ({
    ...base(r),
    title: str(r.title, 500),
    why: str(r.why, 5000),
    icon: str(r.icon || '🎯', 16),
    area: str(r.area, 200),
    due: date(r.due),
    mode: ['tasks', 'number', 'manual'].includes(r.mode) ? r.mode : 'tasks',
    current: num(r.current),
    target: Math.max(0, num(r.target, 100)),
    unit: str(r.unit, 30),
    done: bool(r.done),
    completedAt: num(r.completedAt) || null,
  }),
  journal: (r) => ({
    ...base(r),
    date: date(r.date) || date(r.id) || today(),
    mood: Math.max(0, Math.min(5, num(r.mood))),
    energy: Math.max(0, Math.min(5, num(r.energy))),
    text: str(r.text, 50000),
    gratitude: Array.isArray(r.gratitude) ? r.gratitude.slice(0, 3).map((g) => str(g, 500)) : [],
    win: str(r.win, 1000),
  }),
  areas: (r) => ({ ...base(r), name: str(r.name, 100), icon: str(r.icon || '📁', 16), color: str(r.color || '#868e96', 20), order: num(r.order) }),
  focus: (r) => ({ ...base(r), taskId: str(r.taskId, 200), date: date(r.date) || today(), minutes: Math.max(0, Math.min(600, num(r.minutes))), label: str(r.label, 300) }),
  days: (r) => ({ ...base(r), intention: str(r.intention, 1000), top: Array.isArray(r.top) ? r.top.slice(0, 5).map((t) => str(t, 300)) : [], note: str(r.note, 5000), planned: bool(r.planned) }),
};

const canonRec = (col, r) => JSON.stringify(N[col](r));
export const canonCol = (col, arr) => JSON.stringify([...arr].map((r) => N[col](r)).sort((a, b) => (a.id < b.id ? -1 : 1)));
export const canonDb = (d) => COLS.map((c) => canonCol(c, d[c] || [])).join('\n');

/* ---------- Kalıcılık ---------- */
export function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* */ }
  if (raw && raw.db) {
    COLS.forEach((c) => { db[c] = (raw.db[c] || []).map(N[c]); });
    meta.dirty = !!raw.dirty;
    meta.lastSync = raw.lastSync || null;
  } else {
    // v1'den göç
    try {
      const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
      if (old && Array.isArray(old.items)) {
        db.items = old.items.map(N.items);
        meta.dirty = true;
        meta.lastSync = old.lastSync || null;
      }
    } catch { /* */ }
  }
  ensureDefaults();
  save();
}

function ensureDefaults() {
  for (const a of DEFAULT_AREAS) {
    if (!db.areas.some((x) => x.id === a.id)) db.areas.push(N.areas({ ...a, createdAt: 1, updatedAt: 1 }));
  }
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ db, dirty: meta.dirty, lastSync: meta.lastSync }));
  } catch (e) {
    console.error('Kaydedilemedi', e);
  }
}

const listeners = new Set();
export const subscribe = (fn) => listeners.add(fn);
export const emit = () => listeners.forEach((fn) => fn());

/** Bir veya birden çok kaydı güncellenmiş say, kaydet, ekranı yenile, senkronu planla */
export function commit(recs, { silent = false } = {}) {
  const now = Date.now();
  (Array.isArray(recs) ? recs : recs ? [recs] : []).forEach((r) => { r.updatedAt = now; });
  meta.dirty = true;
  save();
  if (!silent) emit();
  hooks.afterCommit && hooks.afterCommit();
}

/* ---------- Erişim ---------- */
export const all = (col) => db[col].filter((r) => !r.deleted);
export const get = (col, id) => db[col].find((r) => r.id === id);
export function add(col, data, opts) {
  const rec = N[col]({ ...data, createdAt: Date.now(), updatedAt: Date.now() });
  const i = db[col].findIndex((r) => r.id === rec.id);
  if (i >= 0) db[col][i] = rec; else db[col].push(rec);
  commit(rec, opts);
  return rec;
}
export function update(col, rec, patch, opts) {
  Object.assign(rec, patch);
  Object.assign(rec, N[col](rec));
  commit(rec, opts);
  return rec;
}
export function remove(col, rec, opts) {
  rec.deleted = true;
  commit(rec, opts);
}
/** Kimliği sabit tek kayıt (günlük, gün planı vb.) — yoksa oluştur */
export function upsert(col, id, patch, opts) {
  let rec = get(col, id);
  if (!rec) {
    rec = N[col]({ id, ...patch });
    db[col].push(rec);
  } else {
    Object.assign(rec, patch, { deleted: false });
    Object.assign(rec, N[col](rec));
  }
  commit(rec, opts);
  return rec;
}

/* ---------- Birleştirme (son yazan kazanır, kayıt bazında) ---------- */
export function mergeCol(col, a, b) {
  const m = new Map();
  for (const r of [...a, ...b]) {
    const ex = m.get(r.id);
    if (!ex || r.updatedAt > ex.updatedAt) m.set(r.id, r);
  }
  const cutoff = Date.now() - TOMBSTONE_TTL;
  return [...m.values()].filter((r) => !(r.deleted && r.updatedAt < cutoff));
}
export function mergeDb(a, b) {
  const out = {};
  COLS.forEach((c) => { out[c] = mergeCol(c, a[c] || [], b[c] || []); });
  return out;
}
export function replaceDb(next) {
  COLS.forEach((c) => { db[c] = next[c]; });
  ensureDefaults();
}
export function fromFile(data) {
  const out = {};
  COLS.forEach((c) => { out[c] = Array.isArray(data?.[c]) ? data[c].map(N[c]) : []; });
  return out;
}
export const toFile = (d) => {
  const out = { app: 'notlarim', version: 2, updatedAt: new Date().toISOString() };
  COLS.forEach((c) => { out[c] = d[c].map(N[c]).sort((x, y) => x.createdAt - y.createdAt || (x.id < y.id ? -1 : 1)); });
  return out;
};

/* ---------- Ayarlar ---------- */
const defaultSettings = {
  owner: '', repo: '', path: 'notlar.json', branch: '', token: '',
  theme: 'auto', accent: 'iris', name: '',
  pomo: 25, shortBreak: 5, longBreak: 15, sound: true, notify: false,
  dayStart: '07:00', dayEnd: '23:00',
};
export const settings = { ...defaultSettings };
export function loadSettings() {
  try { Object.assign(settings, defaultSettings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch { /* */ }
}
export function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }

// Hata ayıklama/test için
export const _debug = { canonRec };
