'use strict';

/* =========================================================
   Notlarım — yapılacaklar ve kısa notlar
   Veriler cihazda (localStorage) tutulur ve isteğe bağlı
   olarak GitHub'daki bir depoya JSON olarak senkronize edilir.
   ========================================================= */

const APP_VERSION = '1.0.0';
const STORE_KEY = 'notlarim.data.v1';
const SETTINGS_KEY = 'notlarim.settings.v1';
const TOMBSTONE_TTL = 60 * 24 * 3600 * 1000; // silinenler 60 gün sonra tamamen kalkar

const NOTE_COLORS = ['', '#f59f00', '#e64980', '#7950f2', '#1c7ed6', '#12b886', '#fa5252', '#868e96'];

/* ---------- Simgeler ---------- */
const ICON = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 01-.6-8.96A6 6 0 0118 9a4 4 0 01-.5 9H7z"/></svg>',
  cloudOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 01-.6-8.96A6 6 0 0118 9a4 4 0 01-.5 9H7z" opacity=".45"/><path d="M4 4l16 16"/></svg>',
  cloudOk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 01-.6-8.96A6 6 0 0118 9a4 4 0 01-.5 9H7z"/><path d="M9.5 13l2 2 3.5-3.5"/></svg>',
  sync: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 01-14 5.3M4 12a8 8 0 0114-5.3"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a4.5 4.5 0 01-.6-8.96A6 6 0 0118 9a4 4 0 01-.5 9H7z"/><path d="M12 10v3M12 15.5v.01"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  todo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M8 12l3 3 5-6"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.5H7a3 3 0 00-3 3v11a3 3 0 003 3h10a3 3 0 003-3V9.5z"/><path d="M14 3.5v6h6M8 13h8M8 17h5"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 3a1 1 0 01.7 1.7L15.4 6l2.6 5.2 1.3-1.3a1 1 0 011.4 1.4l-3.5 3.5-1.4-1.4L13 16.2V21l-1 1-1-1v-4.8l-2.8-2.8-1.4 1.4-3.5-3.5a1 1 0 011.4-1.4L6 11.2 8.6 6 7.3 4.7A1 1 0 018 3z"/></svg>',
  pinOutline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M8 3h8l-1.5 3 2.5 5.5L19 13H5l2-1.5L9.5 6z"/><path d="M12 13v8"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
  text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h9"/></svg>',
  flag: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 21V4h11l-1.5 4L16 12H7v9z"/></svg>',
};

/* ---------- Yardımcılar ---------- */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const pad = (n) => String(n).padStart(2, '0');
const dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => dateStr(new Date());
const addDays = (n, from = new Date()) => { const d = new Date(from); d.setDate(d.getDate() + n); return dateStr(d); };
const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
const lower = (s) => s.toLocaleLowerCase('tr');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linkify = (s) => esc(s).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');

const FIELDS = ['id', 'type', 'text', 'note', 'done', 'due', 'priority', 'tags', 'pinned', 'color', 'createdAt', 'updatedAt', 'completedAt', 'deleted'];
function normalize(it) {
  const o = {
    id: String(it.id || uid()),
    type: it.type === 'note' ? 'note' : 'todo',
    text: String(it.text || ''),
    note: String(it.note || ''),
    done: !!it.done,
    due: /^\d{4}-\d{2}-\d{2}$/.test(it.due || '') ? it.due : null,
    priority: [1, 2, 3].includes(Number(it.priority)) ? Number(it.priority) : 0,
    tags: Array.isArray(it.tags) ? [...new Set(it.tags.map((t) => lower(String(t)).trim()).filter(Boolean))] : [],
    pinned: !!it.pinned,
    color: typeof it.color === 'string' ? it.color : '',
    createdAt: Number(it.createdAt) || Date.now(),
    updatedAt: Number(it.updatedAt) || Date.now(),
    completedAt: Number(it.completedAt) || null,
    deleted: !!it.deleted,
  };
  return o;
}
const canon = (items) => JSON.stringify([...items].map(normalize).sort((a, b) => (a.id < b.id ? -1 : 1)));

/* ---------- Durum ---------- */
const state = {
  items: [],
  view: 'today',
  tag: null,
  query: '',
  addType: 'todo',
  dirty: false,
  lastSync: null,
  syncing: false,
  syncAgain: false,
  syncError: null,
  editing: null,
};

const defaultSettings = { owner: '', repo: '', path: 'notlar.json', branch: '', token: '', theme: 'auto', view: 'today' };
let settings = { ...defaultSettings };

function loadAll() {
  try { settings = { ...defaultSettings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { /* yoksay */ }
  try {
    const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (d && Array.isArray(d.items)) {
      state.items = d.items.map(normalize);
      state.dirty = !!d.dirty;
      state.lastSync = d.lastSync || null;
    }
  } catch { /* yoksay */ }
  state.view = settings.view || 'today';
}
function saveLocal() {
  localStorage.setItem(STORE_KEY, JSON.stringify({ items: state.items, dirty: state.dirty, lastSync: state.lastSync }));
}
function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }

/* Bir değişiklik sonrası çağrılır */
function commit(item) {
  if (item) item.updatedAt = Date.now();
  state.dirty = true;
  saveLocal();
  render();
  scheduleSync();
}

/* ---------- Hızlı ekleme ayrıştırıcı ---------- */
const WEEKDAYS = {
  pazar: 0, paz: 0,
  pazartesi: 1, pzt: 1, pts: 1,
  salı: 2, sal: 2,
  çarşamba: 3, çar: 3, çrş: 3, carsamba: 3,
  perşembe: 4, per: 4, prş: 4, persembe: 4,
  cuma: 5, cum: 5,
  cumartesi: 6, cmt: 6,
};
function parseQuick(raw) {
  let text = ` ${raw} `;
  const tags = [];
  let due = null;
  let priority = 0;

  text = text.replace(/\s#([\p{L}\p{N}_\-/]+)/gu, (_, t) => { tags.push(lower(t)); return ' '; });
  text = text.replace(/\s!([123])?(?=\s)/g, (_, n) => { priority = n ? Number(n) : 1; return ' '; });

  text = text.replace(/\s(bugün|bugun)(?=\s)/giu, () => { due = today(); return ' '; });
  text = text.replace(/\s(yarın|yarin)(?=\s)/giu, () => { due = addDays(1); return ' '; });
  text = text.replace(/\s@(haftaya)(?=\s)/giu, () => { due = addDays(7); return ' '; });
  text = text.replace(/\s@([\p{L}]+)(?=\s)/gu, (m, w) => {
    const wd = WEEKDAYS[lower(w)];
    if (wd === undefined) return m;
    const now = new Date();
    let diff = (wd - now.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    due = addDays(diff);
    return ' ';
  });
  text = text.replace(/\s@(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?=\s)/g, (m, d, mo, y) => {
    const now = new Date();
    let year = y ? Number(y.length === 2 ? '20' + y : y) : now.getFullYear();
    let dt = new Date(year, Number(mo) - 1, Number(d));
    if (dt.getMonth() !== Number(mo) - 1) return m; // geçersiz tarih
    if (!y && dateStr(dt) < today()) dt = new Date(year + 1, Number(mo) - 1, Number(d));
    due = dateStr(dt);
    return ' ';
  });
  text = text.replace(/\s@(\d{4}-\d{2}-\d{2})(?=\s)/g, (_, iso) => { due = iso; return ' '; });

  return { text: text.replace(/\s+/g, ' ').trim(), tags: [...new Set(tags)], due, priority };
}

/* ---------- Tarih biçimleme ---------- */
const fmtShort = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });
const fmtWeekday = new Intl.DateTimeFormat('tr-TR', { weekday: 'long' });
const fmtLong = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
function dueLabel(due) {
  const t = today();
  if (due === t) return 'Bugün';
  if (due === addDays(1)) return 'Yarın';
  if (due === addDays(-1)) return 'Dün';
  const d = parseDate(due);
  const diff = Math.round((d - parseDate(t)) / 86400000);
  if (diff > 1 && diff < 7) return fmtWeekday.format(d).replace(/^\p{L}/u, (c) => c.toLocaleUpperCase('tr'));
  const s = fmtShort.format(d);
  return d.getFullYear() !== new Date().getFullYear() ? `${s} ${d.getFullYear()}` : s;
}
function relTime(ts) {
  if (!ts) return '';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 45) return 'az önce';
  if (s < 3600) return `${Math.round(s / 60)} dk önce`;
  if (s < 86400) return `${Math.round(s / 3600)} sa önce`;
  return `${Math.round(s / 86400)} gün önce`;
}

/* ---------- Görünümler ---------- */
const VIEWS = [
  { id: 'today', label: 'Bugün' },
  { id: 'all', label: 'Tümü' },
  { id: 'upcoming', label: 'Yaklaşan' },
  { id: 'notes', label: 'Notlar' },
  { id: 'done', label: 'Tamamlanan' },
];

const alive = () => state.items.filter((i) => !i.deleted);
const openTodos = () => alive().filter((i) => i.type === 'todo' && !i.done);

function sortTodos(a, b) {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  const ad = a.due || '9999', bd = b.due || '9999';
  if (ad !== bd) return ad < bd ? -1 : 1;
  const ap = a.priority || 9, bp = b.priority || 9;
  if (ap !== bp) return ap - bp;
  return b.createdAt - a.createdAt;
}
const sortNotes = (a, b) => (a.pinned !== b.pinned ? (a.pinned ? -1 : 1) : b.updatedAt - a.updatedAt);

function matches(it) {
  if (state.tag && !it.tags.includes(state.tag)) return false;
  if (state.query) {
    const q = lower(state.query);
    return lower(`${it.text} ${it.note} ${it.tags.join(' ')}`).includes(q);
  }
  return true;
}

function buildSections() {
  const t = today();
  const todos = openTodos().filter(matches).sort(sortTodos);
  const notes = alive().filter((i) => i.type === 'note').filter(matches).sort(sortNotes);

  if (state.query) {
    const done = alive().filter((i) => i.type === 'todo' && i.done).filter(matches);
    return [
      { title: 'Yapılacaklar', items: todos },
      { title: 'Notlar', items: notes, kind: 'notes' },
      { title: 'Tamamlanan', items: done },
    ];
  }

  switch (state.view) {
    case 'today': {
      const overdue = todos.filter((i) => i.due && i.due < t);
      const tdy = todos.filter((i) => i.due === t);
      const pinnedNoDate = todos.filter((i) => i.pinned && (!i.due || i.due > t));
      return [
        { title: 'Gecikmiş', items: overdue, cls: 'overdue' },
        { title: 'Bugün', items: tdy, always: !overdue.length },
        { title: 'Sabitlenenler', items: pinnedNoDate },
      ];
    }
    case 'all': {
      const pinnedNotes = notes.filter((n) => n.pinned);
      return [
        { title: 'Yapılacaklar', items: todos, always: true },
        { title: 'Sabit notlar', items: pinnedNotes, kind: 'notes' },
      ];
    }
    case 'upcoming': {
      const groups = new Map();
      todos.filter((i) => i.due && i.due > t).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : sortTodos(a, b)))
        .forEach((i) => { if (!groups.has(i.due)) groups.set(i.due, []); groups.get(i.due).push(i); });
      const secs = [...groups].map(([d, items]) => ({ title: `${dueLabel(d)} · ${fmtShort.format(parseDate(d))}`, items }));
      const nodate = todos.filter((i) => !i.due);
      if (nodate.length) secs.push({ title: 'Tarihsiz', items: nodate });
      return secs;
    }
    case 'notes':
      return [{ title: '', items: notes, kind: 'notes', always: true }];
    case 'done': {
      const done = alive().filter((i) => i.type === 'todo' && i.done).filter(matches)
        .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
      return [{ title: done.length ? `${done.length} tamamlandı` : '', items: done, action: done.length ? 'clearDone' : null, always: true }];
    }
  }
  return [];
}

/* ---------- Çizim ---------- */
function render() {
  renderHeader();
  renderTabs();
  renderTags();
  renderList();
  renderSync();
}

function renderHeader() {
  const v = VIEWS.find((x) => x.id === state.view);
  $('#viewTitle').textContent = state.query ? 'Arama' : (state.tag ? `#${state.tag}` : v.label);
  let sub = '';
  if (state.view === 'today' && !state.query) sub = fmtLong.format(new Date());
  else if (state.tag && !state.query) sub = v.label;
  $('#viewSubtitle').textContent = sub;
}

function renderTabs() {
  const t = today();
  const todos = openTodos();
  const counts = {
    today: todos.filter((i) => i.due && i.due <= t).length,
    all: todos.length,
    upcoming: todos.filter((i) => i.due && i.due > t).length,
    notes: alive().filter((i) => i.type === 'note').length,
    done: 0,
  };
  const overdue = todos.some((i) => i.due && i.due < t);
  $('#tabs').innerHTML = VIEWS.map((v) => {
    const c = counts[v.id];
    const alert = v.id === 'today' && overdue && state.view !== 'today';
    return `<button class="tab${v.id === state.view && !state.query ? ' active' : ''}" data-view="${v.id}">${v.label}${c ? `<span class="count${alert ? ' alert' : ''}">${c}</span>` : ''}</button>`;
  }).join('');
}

function renderTags() {
  const counts = new Map();
  alive().filter((i) => !(i.type === 'todo' && i.done)).forEach((i) => i.tags.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1)));
  if (state.tag && !counts.has(state.tag)) counts.set(state.tag, 0);
  const tags = [...counts.keys()].sort((a, b) => a.localeCompare(b, 'tr'));
  $('#tagBar').innerHTML = tags.map((t) => `<button class="tag-chip${state.tag === t ? ' active' : ''}" data-tag="${esc(t)}">#${esc(t)}</button>`).join('');
}

function todoHTML(it) {
  const t = today();
  const meta = [];
  if (it.due) {
    const cls = !it.done && it.due < t ? 'overdue' : it.due === t ? 'today' : '';
    meta.push(`<span class="${cls}">${ICON.cal}${dueLabel(it.due)}</span>`);
  }
  if (it.priority) meta.push(`<span style="color:var(--p${it.priority})">${ICON.flag}${['', 'Yüksek', 'Orta', 'Düşük'][it.priority]}</span>`);
  if (it.note) meta.push(`<span>${ICON.text}</span>`);
  it.tags.forEach((tg) => meta.push(`<span class="tag">#${esc(tg)}</span>`));
  return `<div class="item${it.done ? ' done' : ''}" data-id="${it.id}">
    <button class="check${it.priority ? ' p' + it.priority : ''}" data-act="toggle" aria-label="${it.done ? 'Geri al' : 'Tamamla'}">${ICON.check}</button>
    <div class="body" data-act="edit">
      <div class="text">${linkify(it.text)}</div>
      ${meta.length ? `<div class="meta">${meta.join('')}</div>` : ''}
    </div>
    ${it.pinned ? `<span class="pin-ic">${ICON.pin}</span>` : ''}
  </div>`;
}

function noteHTML(it) {
  const tags = it.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join('');
  return `<article class="note-card" data-id="${it.id}" data-act="edit" style="--note-color:${esc(it.color || 'transparent')}">
    ${it.pinned ? `<span class="pin-ic">${ICON.pin}</span>` : ''}
    ${it.text ? `<h4>${linkify(it.text)}</h4>` : ''}
    ${it.note ? `<div class="note-body">${linkify(it.note)}</div>` : ''}
    ${tags ? `<div class="meta">${tags}</div>` : ''}
  </article>`;
}

function emptyHTML() {
  if (state.query) return `<div class="empty"><div class="big">🔍</div><p>“${esc(state.query)}” için sonuç yok.</p></div>`;
  const msgs = {
    today: ['☀️', 'Bugün için yapılacak yok.', 'Aşağıdan yeni bir şey ekle — “yarın” veya “#iş” yazabilirsin.'],
    all: ['✨', 'Liste boş.', 'Aklına geleni hemen aşağıya yaz.'],
    upcoming: ['📅', 'Yaklaşan bir şey yok.', 'Tarih vermek için “yarın”, “@cuma” veya “@15.12” yaz.'],
    notes: ['📝', 'Henüz not yok.', 'Soldaki düğmeyle not moduna geçip yazabilirsin.'],
    done: ['🎉', 'Tamamlanan bir şey yok.', ''],
  };
  const [icon, a, b] = msgs[state.view];
  return `<div class="empty"><div class="big">${icon}</div><p><b>${a}</b></p><p class="small">${b}</p></div>`;
}

function renderList() {
  const secs = buildSections().filter((s) => s.items.length || s.always);
  const total = secs.reduce((n, s) => n + s.items.length, 0);
  if (!total) { $('#list').innerHTML = emptyHTML(); return; }
  $('#list').innerHTML = secs.filter((s) => s.items.length).map((s) => `
    <section class="section">
      ${s.title || s.action ? `<div class="section-head"><h2 class="${s.cls || ''}">${esc(s.title)}</h2>${s.action === 'clearDone' ? '<button class="link" data-act="clearDone">Temizle</button>' : ''}</div>` : ''}
      ${s.kind === 'notes'
        ? `<div class="notes-grid">${s.items.map(noteHTML).join('')}</div>`
        : `<div class="items">${s.items.map(todoHTML).join('')}</div>`}
    </section>`).join('');
}

function renderSync() {
  const btn = $('#syncBtn');
  btn.className = 'icon-btn sync-btn';
  let icon = ICON.cloudOff, title = 'GitHub bağlı değil — ayarlardan bağla';
  if (isConfigured()) {
    if (state.syncing) { icon = ICON.sync; btn.classList.add('spin'); title = 'Senkronize ediliyor…'; }
    else if (state.syncError) { icon = ICON.alert; btn.classList.add('error'); title = `Hata: ${state.syncError}`; }
    else if (state.dirty) { icon = ICON.cloud; title = 'Gönderilmeyi bekleyen değişiklikler var'; }
    else { icon = ICON.cloudOk; btn.classList.add('ok'); title = `Senkronize edildi (${relTime(state.lastSync)})`; }
  }
  btn.innerHTML = icon + (isConfigured() && state.dirty && !state.syncing ? '<span class="dot"></span>' : '');
  btn.title = title;
  btn.setAttribute('aria-label', title);
}

/* ---------- Eylemler ---------- */
function addItem(raw) {
  const p = parseQuick(raw);
  if (!p.text && !p.tags.length) return;
  const it = normalize({
    id: uid(), type: state.addType, text: p.text || p.tags.map((t) => '#' + t).join(' '),
    tags: p.tags.length ? p.tags : (state.tag ? [state.tag] : []),
    due: p.due || (state.addType === 'todo' && state.view === 'today' && !state.query ? today() : null),
    priority: p.priority,
  });
  state.items.push(it);
  // Eklenen öğe bulunduğumuz görünümde görünmüyorsa uygun görünüme geç
  if (it.type === 'note' && !['notes', 'all'].includes(state.view)) setView('notes');
  else if (it.type === 'todo' && ['notes', 'done'].includes(state.view)) setView(it.due ? (it.due <= today() ? 'today' : 'upcoming') : 'all');
  else if (it.type === 'todo' && state.view === 'today' && it.due && it.due > today()) toast(`“${dueLabel(it.due)}” için eklendi`, 'Göster', () => setView('upcoming'));
  commit(it);
}

function toggleDone(id) {
  const it = state.items.find((i) => i.id === id);
  if (!it) return;
  it.done = !it.done;
  it.completedAt = it.done ? Date.now() : null;
  commit(it);
  if (it.done) {
    toast('Tamamlandı', 'Geri al', () => { it.done = false; it.completedAt = null; commit(it); });
  }
}

function deleteItem(id) {
  const it = state.items.find((i) => i.id === id);
  if (!it) return;
  it.deleted = true;
  commit(it);
  toast('Silindi', 'Geri al', () => { it.deleted = false; commit(it); });
}

function clearDone() {
  const done = alive().filter((i) => i.type === 'todo' && i.done && matches(i));
  if (!done.length) return;
  done.forEach((i) => { i.deleted = true; i.updatedAt = Date.now(); });
  commit();
  toast(`${done.length} öğe temizlendi`, 'Geri al', () => { done.forEach((i) => { i.deleted = false; i.updatedAt = Date.now(); }); commit(); });
}

function setView(v) {
  state.view = v;
  settings.view = v;
  saveSettings();
  if (state.query) { state.query = ''; $('#searchInput').value = ''; $('#searchWrap').hidden = true; $('#searchBtn').classList.remove('active'); }
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  updateComposer();
}

/* ---------- Bildirim (toast) ---------- */
let toastTimer;
function toast(msg, actionLabel, action) {
  const el = $('#toast');
  $('#toastText').textContent = msg;
  const btn = $('#toastAction');
  btn.textContent = actionLabel || '';
  btn.onclick = () => { el.hidden = true; action && action(); };
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, actionLabel ? 5000 : 2800);
}

/* ---------- Hızlı ekleme çubuğu ---------- */
function updateComposer() {
  const tb = $('#typeToggle');
  tb.innerHTML = state.addType === 'todo' ? ICON.todo : ICON.note;
  tb.title = state.addType === 'todo' ? 'Yapılacak (nota geçmek için dokun)' : 'Not (yapılacağa geçmek için dokun)';
  $('#quickInput').placeholder = state.addType === 'todo' ? 'Yapılacak ekle…  (#etiket  yarın  !)' : 'Not yaz…  (#etiket)';
  const val = $('#quickInput').value;
  $('#addBtn').disabled = !val.trim();
  const p = parseQuick(val);
  const chips = [];
  if (p.due) chips.push(`📅 ${dueLabel(p.due)}`);
  else if (val.trim() && state.addType === 'todo' && state.view === 'today' && !state.query) chips.push('📅 Bugün');
  if (p.priority) chips.push(['', '🔴 Yüksek', '🟠 Orta', '🔵 Düşük'][p.priority]);
  p.tags.forEach((t) => chips.push('#' + t));
  if (!p.tags.length && state.tag && val.trim()) chips.push('#' + state.tag);
  $('#preview').innerHTML = val.trim() ? chips.map((c) => `<span>${esc(c)}</span>`).join('') : '';
}

/* ---------- Düzenleyici ---------- */
function autosize(el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }

function openEditor(id) {
  const it = state.items.find((i) => i.id === id);
  if (!it) return;
  state.editing = { id, draft: { ...it, tags: [...it.tags] } };
  const d = state.editing.draft;
  $('#edText').value = d.text;
  $('#edNote').value = d.note;
  $('#edTags').value = d.tags.join(', ');
  $('#edDue').value = d.due || '';
  $('#edMeta').textContent = `Oluşturuldu ${relTime(d.createdAt)}`;
  $('#edColor').innerHTML = NOTE_COLORS.map((c) => `<button type="button" class="swatch" data-color="${c}" style="--c:${c || 'var(--surface)'}" aria-label="${c ? 'Renk' : 'Renksiz'}"></button>`).join('');
  refreshEditor();
  const dlg = $('#editor');
  dlg.showModal();
  requestAnimationFrame(() => { autosize($('#edText')); autosize($('#edNote')); });
}

function refreshEditor() {
  const d = state.editing.draft;
  $$('#edType button').forEach((b) => b.classList.toggle('active', b.dataset.type === d.type));
  $$('#edPrio button').forEach((b) => b.classList.toggle('active', Number(b.dataset.p) === d.priority));
  $$('#edColor .swatch').forEach((b) => b.classList.toggle('active', b.dataset.color === d.color));
  $$('#dueField .chip[data-due]').forEach((b) => {
    const v = b.dataset.due === '' ? null : addDays(Number(b.dataset.due));
    b.classList.toggle('active', v === d.due && (v !== null || b.dataset.due === '' && !d.due));
  });
  $('#edDue').value = d.due || '';
  $('#edPin').innerHTML = d.pinned ? ICON.pin : ICON.pinOutline;
  $('#edPin').classList.toggle('active', d.pinned);
  $('#dueField').hidden = d.type !== 'todo';
  $('#prioField').hidden = d.type !== 'todo';
  $('#colorField').hidden = d.type !== 'note';
}

function saveEditor() {
  if (!state.editing) return;
  const { id, draft } = state.editing;
  state.editing = null;
  const it = state.items.find((i) => i.id === id);
  if (!it || it.deleted) return;
  draft.text = $('#edText').value.trim();
  draft.note = $('#edNote').value.replace(/\s+$/, '');
  draft.tags = $('#edTags').value.split(/[,\s]+/).map((t) => lower(t.replace(/^#/, '')).trim()).filter(Boolean);
  if (!draft.text && !draft.note) { deleteItem(id); return; }
  const next = normalize({ ...draft, updatedAt: it.updatedAt });
  if (canon([next]) === canon([it])) return;
  Object.assign(it, next);
  commit(it);
}

/* ---------- GitHub senkronizasyonu ---------- */
const isConfigured = () => !!(settings.owner && settings.repo && settings.token && settings.path);

function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  if (/Mac/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows';
  if (/Linux/.test(ua)) return 'Linux';
  return 'cihaz';
}

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

async function gh(method, url, body) {
  const res = await fetch('https://api.github.com' + url, {
    method,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${settings.token.trim()}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res;
}

async function ghError(res) {
  let msg = '';
  try { msg = (await res.json()).message || ''; } catch { /* yoksay */ }
  const map = {
    401: 'Token geçersiz veya süresi dolmuş',
    403: 'Erişim reddedildi — token izinlerini kontrol et (Contents: Read and write)',
    404: 'Depo bulunamadı ya da token bu depoya erişemiyor',
  };
  const e = new Error(map[res.status] || `GitHub hatası ${res.status}${msg ? ': ' + msg : ''}`);
  e.status = res.status;
  return e;
}

function contentsUrl() {
  const p = settings.path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
  return `/repos/${encodeURIComponent(settings.owner.trim())}/${encodeURIComponent(settings.repo.trim())}/contents/${p}`;
}

async function fetchRemote() {
  const ref = settings.branch.trim() ? `?ref=${encodeURIComponent(settings.branch.trim())}` : '';
  const res = await gh('GET', contentsUrl() + ref);
  if (res.status === 404) {
    // Dosya mı yok, depo mu? Depoyu kontrol et.
    const r2 = await gh('GET', `/repos/${encodeURIComponent(settings.owner.trim())}/${encodeURIComponent(settings.repo.trim())}`);
    if (!r2.ok) throw await ghError(r2);
    return { items: [], sha: null };
  }
  if (!res.ok) throw await ghError(res);
  const j = await res.json();
  let text;
  if (j.content && j.encoding === 'base64') text = b64decode(j.content);
  else {
    // 1 MB üstü dosyalar için blob API
    const r = await gh('GET', `/repos/${encodeURIComponent(settings.owner.trim())}/${encodeURIComponent(settings.repo.trim())}/git/blobs/${j.sha}`);
    if (!r.ok) throw await ghError(r);
    text = b64decode((await r.json()).content);
  }
  let data;
  try { data = JSON.parse(text || '{}'); } catch { throw new Error(`${settings.path} geçerli bir JSON değil`); }
  return { items: (data.items || []).map(normalize), sha: j.sha };
}

/* Son yazan kazanır — öğe bazında updatedAt karşılaştırması */
function mergeItems(a, b) {
  const m = new Map();
  for (const it of [...a, ...b]) {
    const ex = m.get(it.id);
    if (!ex || it.updatedAt > ex.updatedAt) m.set(it.id, it);
  }
  const cutoff = Date.now() - TOMBSTONE_TTL;
  return [...m.values()].filter((i) => !(i.deleted && i.updatedAt < cutoff));
}

let syncTimer;
function scheduleSync(delay = 1200) {
  if (!isConfigured()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => sync(), delay);
}

async function sync() {
  if (!isConfigured()) { renderSync(); return false; }
  if (state.syncing) { state.syncAgain = true; return false; }
  if (!navigator.onLine) { state.syncError = 'Çevrimdışı'; renderSync(); return false; }
  clearTimeout(syncTimer);
  state.syncing = true;
  state.syncAgain = false;
  renderSync();
  let ok = false;
  try {
    for (let attempt = 0; attempt < 4 && !ok; attempt++) {
      const remote = await fetchRemote();
      const merged = mergeItems(state.items.map(normalize), remote.items);
      const mergedKey = canon(merged);
      if (mergedKey !== canon(remote.items)) {
        const payload = {
          app: 'notlarim', version: 1, updatedAt: new Date().toISOString(),
          items: merged.map(normalize).sort((x, y) => x.createdAt - y.createdAt),
        };
        const body = {
          message: `Notlar güncellendi (${deviceName()})`,
          content: b64encode(JSON.stringify(payload, null, 1) + '\n'),
        };
        if (remote.sha) body.sha = remote.sha;
        if (settings.branch.trim()) body.branch = settings.branch.trim();
        const res = await gh('PUT', contentsUrl(), body);
        if (res.status === 409 || res.status === 422) continue; // başka cihaz araya girdi; tekrar dene
        if (!res.ok) throw await ghError(res);
      }
      // Senkron sırasında yapılan yerel değişiklikleri koru
      state.items = mergeItems(state.items, merged);
      state.dirty = canon(state.items) !== mergedKey;
      state.lastSync = Date.now();
      state.syncError = null;
      ok = true;
    }
    if (!ok) throw new Error('Çakışma çözülemedi, tekrar denenecek');
  } catch (e) {
    state.syncError = e.message || String(e);
    console.warn('Senkronizasyon hatası:', e);
  } finally {
    state.syncing = false;
    saveLocal();
    render();
    if (ok && (state.dirty || state.syncAgain)) scheduleSync(400);
  }
  return ok;
}

/* ---------- Ayarlar ---------- */
function openSettings() {
  $('#ghOwner').value = settings.owner;
  $('#ghRepo').value = settings.repo;
  $('#ghPath').value = settings.path;
  $('#ghBranch').value = settings.branch;
  $('#ghToken').value = settings.token;
  $('#appVersion').textContent = `Notlarım v${APP_VERSION}`;
  refreshSettings();
  $('#settings').showModal();
}
function refreshSettings() {
  $$('#themeSeg button').forEach((b) => b.classList.toggle('active', b.dataset.theme === settings.theme));
  const st = $('#ghStatus');
  st.className = 'small';
  if (!isConfigured()) st.textContent = 'Bağlı değil — notlar yalnızca bu cihazda.';
  else if (state.syncing) st.textContent = 'Senkronize ediliyor…';
  else if (state.syncError) { st.textContent = '⚠️ ' + state.syncError; st.classList.add('err'); }
  else { st.textContent = `✓ Bağlı: ${settings.owner}/${settings.repo} · son senkron ${relTime(state.lastSync)}`; st.classList.add('ok'); }
  $('#ghDisconnect').hidden = !isConfigured();
}

function applyTheme() {
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $$('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#121218' : '#f6f6fb'));
}

function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'notlarim', version: 1, exportedAt: new Date().toISOString(), items: state.items }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `notlarim-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importData(file) {
  try {
    const data = JSON.parse(await file.text());
    const items = (Array.isArray(data) ? data : data.items || []).map(normalize);
    state.items = mergeItems(state.items, items);
    commit();
    toast(`${items.length} öğe içe aktarıldı`);
  } catch {
    toast('Dosya okunamadı');
  }
}

/* ---------- Olaylar ---------- */
function bindEvents() {
  $('#searchBtn').innerHTML = ICON.search;
  $('#settingsBtn').innerHTML = ICON.gear;
  $('#addBtn').innerHTML = ICON.plus;

  $('#tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (b) setView(b.dataset.view);
  });
  $('#tagBar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tag]');
    if (!b) return;
    state.tag = state.tag === b.dataset.tag ? null : b.dataset.tag;
    render();
    updateComposer();
  });

  $('#list').addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const id = act.closest('[data-id]')?.dataset.id;
    if (act.dataset.act === 'toggle') toggleDone(id);
    else if (act.dataset.act === 'edit') openEditor(id);
    else if (act.dataset.act === 'clearDone') clearDone();
  });

  // Hızlı ekleme
  const input = $('#quickInput');
  input.addEventListener('input', updateComposer);
  $('#composer').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!input.value.trim()) return;
    addItem(input.value);
    input.value = '';
    updateComposer();
  });
  $('#typeToggle').addEventListener('click', () => {
    state.addType = state.addType === 'todo' ? 'note' : 'todo';
    updateComposer();
    input.focus();
  });

  // Arama
  $('#searchBtn').addEventListener('click', () => {
    const w = $('#searchWrap');
    w.hidden = !w.hidden;
    $('#searchBtn').classList.toggle('active', !w.hidden);
    if (!w.hidden) $('#searchInput').focus();
    else { state.query = ''; $('#searchInput').value = ''; render(); }
  });
  $('#searchInput').addEventListener('input', (e) => { state.query = e.target.value.trim(); render(); });

  // Senkron düğmesi
  $('#syncBtn').addEventListener('click', async () => {
    if (!isConfigured()) { openSettings(); return; }
    const ok = await sync();
    toast(ok ? 'Senkronize edildi' : `Senkronize edilemedi: ${state.syncError}`);
  });
  $('#settingsBtn').addEventListener('click', openSettings);

  // Düzenleyici
  const ed = $('#editor');
  ed.addEventListener('close', saveEditor);
  ed.addEventListener('click', (e) => { if (e.target === ed) ed.close(); }); // arka plana dokununca kapat
  $('#edText').addEventListener('input', (e) => autosize(e.target));
  $('#edNote').addEventListener('input', (e) => autosize(e.target));
  $('#edText').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#edNote').focus(); } });
  $('#edType').addEventListener('click', (e) => {
    const b = e.target.closest('[data-type]');
    if (!b) return;
    state.editing.draft.type = b.dataset.type;
    if (b.dataset.type === 'note') state.editing.draft.done = false;
    refreshEditor();
  });
  $('#edPrio').addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    state.editing.draft.priority = Number(b.dataset.p);
    refreshEditor();
  });
  $('#dueField').addEventListener('click', (e) => {
    const b = e.target.closest('[data-due]');
    if (!b) return;
    state.editing.draft.due = b.dataset.due === '' ? null : addDays(Number(b.dataset.due));
    refreshEditor();
  });
  $('#edDue').addEventListener('change', (e) => { state.editing.draft.due = e.target.value || null; refreshEditor(); });
  $('#edColor').addEventListener('click', (e) => {
    const b = e.target.closest('[data-color]');
    if (!b) return;
    state.editing.draft.color = b.dataset.color;
    refreshEditor();
  });
  $('#edPin').addEventListener('click', () => { state.editing.draft.pinned = !state.editing.draft.pinned; refreshEditor(); });
  $('#edDelete').addEventListener('click', () => {
    const id = state.editing.id;
    state.editing = null;
    ed.close();
    deleteItem(id);
  });

  // Ayarlar
  const sd = $('#settings');
  sd.addEventListener('click', (e) => { if (e.target === sd) sd.close(); });
  $('#themeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme]');
    if (!b) return;
    settings.theme = b.dataset.theme;
    saveSettings();
    applyTheme();
    refreshSettings();
  });
  $('#ghConnect').addEventListener('click', async () => {
    settings.owner = $('#ghOwner').value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/.*$/, '');
    settings.repo = $('#ghRepo').value.trim().replace(/\.git$/, '');
    settings.path = $('#ghPath').value.trim() || 'notlar.json';
    settings.branch = $('#ghBranch').value.trim();
    settings.token = $('#ghToken').value.trim();
    saveSettings();
    if (!isConfigured()) { refreshSettings(); $('#ghStatus').textContent = 'Kullanıcı adı, depo ve token gerekli.'; $('#ghStatus').className = 'small err'; return; }
    state.syncError = null;
    const btn = $('#ghConnect');
    btn.disabled = true;
    refreshSettings();
    const p = sync();
    refreshSettings();
    await p;
    btn.disabled = false;
    refreshSettings();
  });
  $('#ghDisconnect').addEventListener('click', () => {
    settings.token = '';
    saveSettings();
    $('#ghToken').value = '';
    state.syncError = null;
    refreshSettings();
    renderSync();
    toast('GitHub bağlantısı kaldırıldı (notlar cihazda duruyor)');
  });
  $('#exportBtn').addEventListener('click', exportData);
  $('#importInput').addEventListener('change', (e) => { if (e.target.files[0]) importData(e.target.files[0]); e.target.value = ''; });

  // Kısayollar
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return;
    const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName);
    if (e.key === 'Escape' && typing) document.activeElement.blur();
    if (typing) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); input.focus(); }
    if (e.key === '/') { e.preventDefault(); $('#searchBtn').click(); }
  });

  // Ne zaman senkronize edelim
  window.addEventListener('online', () => { state.syncError = null; scheduleSync(200); });
  window.addEventListener('offline', renderSync);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { render(); scheduleSync(300); }
  });
  window.addEventListener('focus', () => scheduleSync(300));
  setInterval(() => { if (document.visibilityState === 'visible') scheduleSync(0); }, 60_000);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  // Başka sekmede değişiklik olursa
  window.addEventListener('storage', (e) => {
    if (e.key === STORE_KEY) { loadAll(); render(); }
  });

  // Gün değişince görünümü yenile
  let lastDay = today();
  setInterval(() => { if (today() !== lastDay) { lastDay = today(); render(); } }, 30_000);
}

/* ---------- Başlat ---------- */
loadAll();
applyTheme();
bindEvents();
render();
updateComposer();
if (new URLSearchParams(location.search).get('new')) {
  state.addType = new URLSearchParams(location.search).get('new') === 'note' ? 'note' : 'todo';
  updateComposer();
  $('#quickInput').focus();
}
scheduleSync(100);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW kaydı başarısız', e));
}
