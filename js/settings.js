// Ayarlar ve komut paleti
import { ICON, esc, fold, today, uid } from './util.js';
import { db, all, get, add, update, remove, settings, saveSettings, meta, emit, mergeDb, replaceDb, fromFile, toFile, commit } from './store.js';
import { areasSorted } from './logic.js';
import { registerActions, openSheet, rerenderSheet, toast, confirmSheet, closeTop } from './ui.js';
import { isConfigured, sync, syncState } from './sync.js';
import { relTime } from './util.js';

export const ACCENTS = { iris: '#5b4fe9', ocean: '#1c7ed6', forest: '#2f9e44', sunset: '#f76707', rose: '#d6336c', graphite: '#495057' };
const AREA_ICONS = ['💼', '💪', '🏠', '💰', '🌱', '❤️', '🎓', '✈️', '🎨', '🧠', '👨‍👩‍👧', '🐾', '⚽', '🎵', '📚', '🛠️', '🙏', '🌍'];
const AREA_COLORS = ['#3e7bfa', '#12b886', '#f59f00', '#2f9e44', '#7950f2', '#e64980', '#15aabf', '#fa5252', '#868e96'];

export function applyTheme() {
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.style.setProperty('--accent-base', ACCENTS[settings.accent] || ACCENTS.iris);
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#111117' : '#f5f5fa'));
}

function syncStatusText() {
  if (!isConfigured()) return ['', 'Bağlı değil — veriler yalnızca bu cihazda.'];
  if (syncState.syncing) return ['', 'Senkronize ediliyor…'];
  if (syncState.error) return ['err', '⚠️ ' + syncState.error];
  return ['ok', `✓ Bağlı: ${settings.owner}/${settings.repo} · son senkron ${relTime(meta.lastSync)}`];
}

let editingArea = null;

function settingsHTML() {
  const [cls, txt] = syncStatusText();
  const areas = areasSorted();
  const notif = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<h2>Ayarlar</h2>
  <section class="card">
    <h3>Profil</h3>
    <input class="input" placeholder="Adın (karşılamada kullanılır)" value="${esc(settings.name)}" data-change="set-name">
  </section>

  <section class="card">
    <h3>Görünüm</h3>
    <div class="seg">${[['auto', 'Otomatik'], ['light', 'Açık'], ['dark', 'Koyu']].map(([k, l]) => `<button class="${settings.theme === k ? 'active' : ''}" data-act="set-theme" data-v="${k}">${l}</button>`).join('')}</div>
    <div class="swatches">${Object.entries(ACCENTS).map(([k, c]) => `<button class="swatch${settings.accent === k ? ' active' : ''}" style="--c:${c}" data-act="set-accent" data-v="${k}" aria-label="${k}"></button>`).join('')}</div>
    <label class="toggle"><input type="checkbox" ${settings.sound ? 'checked' : ''} data-change="set-sound"> Tamamlama sesleri</label>
  </section>

  <section class="card">
    <h3>GitHub senkronizasyonu</h3>
    <p class="muted small">Tüm verilerin (görevler, alışkanlıklar, hedefler, günlük…) GitHub'daki <b>özel</b> bir depoda tek bir JSON dosyasında saklanır. Her cihazda aynı bilgileri gir.</p>
    <div class="grid2">
      <div class="field"><label>Kullanıcı adı</label><input class="input" id="ghOwner" value="${esc(settings.owner)}" placeholder="kullanici" autocapitalize="off" spellcheck="false"></div>
      <div class="field"><label>Depo</label><input class="input" id="ghRepo" value="${esc(settings.repo)}" placeholder="notlarim" autocapitalize="off" spellcheck="false"></div>
      <div class="field"><label>Dosya</label><input class="input" id="ghPath" value="${esc(settings.path)}" placeholder="notlar.json" autocapitalize="off" spellcheck="false"></div>
      <div class="field"><label>Dal (boş = varsayılan)</label><input class="input" id="ghBranch" value="${esc(settings.branch)}" placeholder="main" autocapitalize="off" spellcheck="false"></div>
    </div>
    <div class="field"><label>Erişim anahtarı (token)</label><input class="input" id="ghToken" type="password" value="${esc(settings.token)}" placeholder="github_pat_…" autocomplete="off" spellcheck="false">
      <p class="muted small">GitHub → Settings → Developer settings → <b>Fine-grained tokens</b>. Sadece not deposunu seç, <i>Contents: Read and write</i> izni ver.</p></div>
    <div class="row"><button class="btn primary" data-act="gh-connect">Kaydet ve senkronize et</button>${isConfigured() ? '<button class="btn ghost" data-act="gh-disconnect">Bağlantıyı kaldır</button>' : ''}</div>
    <p class="small ${cls}" id="ghStatus">${esc(txt)}</p>
  </section>

  <section class="card">
    <h3>Hayat alanları</h3>
    <p class="muted small">Görevleri, alışkanlıkları ve hedefleri alanlara ayır; hayat çarkın dengeyi göstersin. Hızlı eklemede <code>+alan</code> yaz.</p>
    <div class="area-list">${areas.map((a) => editingArea === a.id ? `<div class="area-edit">
        <input class="input" value="${esc(a.name)}" data-change="area-name" data-id="${a.id}">
        <div class="emoji-grid sm">${AREA_ICONS.map((i) => `<button class="${a.icon === i ? 'active' : ''}" data-act="area-set" data-id="${a.id}" data-k="icon" data-v="${i}">${i}</button>`).join('')}</div>
        <div class="swatches">${AREA_COLORS.map((c) => `<button class="swatch${a.color === c ? ' active' : ''}" style="--c:${c}" data-act="area-set" data-id="${a.id}" data-k="color" data-v="${c}"></button>`).join('')}</div>
        <div class="row"><button class="btn danger" data-act="area-del" data-id="${a.id}">Sil</button><button class="btn ghost sm" data-act="area-edit" data-id="">Bitti</button></div>
      </div>` : `<button class="area-row" data-act="area-edit" data-id="${a.id}"><span class="area-dot" style="--c:${esc(a.color)}"></span>${esc(a.icon)} ${esc(a.name)}<span class="muted small">${ICON.edit}</span></button>`).join('')}</div>
    <div class="inline-add"><span class="plus-ic">${ICON.plus}</span><input placeholder="Yeni alan (ör. Eğitim)" data-enter="area-add"></div>
  </section>

  <section class="card">
    <h3>Odak ve gün</h3>
    <div class="grid2">
      <div class="field"><label>Odak (dk)</label><input class="input" type="number" min="5" max="180" value="${settings.pomo}" data-change="set-num" data-k="pomo"></div>
      <div class="field"><label>Kısa mola (dk)</label><input class="input" type="number" min="1" max="60" value="${settings.shortBreak}" data-change="set-num" data-k="shortBreak"></div>
      <div class="field"><label>Uzun mola (dk)</label><input class="input" type="number" min="1" max="90" value="${settings.longBreak}" data-change="set-num" data-k="longBreak"></div>
      <div class="field"><label>Gün bitişi</label><input class="input" type="time" value="${settings.dayEnd}" data-change="set-str" data-k="dayEnd"></div>
    </div>
  </section>

  <section class="card">
    <h3>Hatırlatmalar</h3>
    <p class="muted small">Saati olan görevler için uygulama açıkken (veya arka planda yakın zamanda açıldıysa) bildirim gösterilir. Tarayıcı uygulamaları sunucusuz arka plan bildirimi gönderemez; o yüzden sabah uygulamayı bir kez açman yeterli.</p>
    ${notif === 'granted' ? '<p class="ok small">✓ Bildirim izni verildi</p>' : notif === 'denied' ? '<p class="err small">Bildirimler tarayıcı ayarlarından engellenmiş.</p>' : notif === 'unsupported' ? '<p class="muted small">Bu tarayıcı bildirimleri desteklemiyor. iPhone\'da önce “Ana Ekrana Ekle” ile kurman gerekir.</p>' : '<button class="btn ghost" data-act="notif-enable">Bildirimlere izin ver</button>'}
  </section>

  <section class="card">
    <h3>Yedek</h3>
    <div class="row">
      <button class="btn ghost" data-act="export">Dışa aktar (JSON)</button>
      <label class="btn ghost file-btn">İçe aktar<input type="file" accept="application/json,.json" hidden data-change="import"></label>
    </div>
  </section>

  <section class="card help">
    <h3>Hızlı ekleme dili</h3>
    <ul class="small">
      <li><code>bugün</code> <code>yarın</code> <code>cuma</code> <code>haftaya</code> <code>3 gün sonra</code> <code>15 aralık</code> <code>@15.12</code> — tarih</li>
      <li><code>14:30</code> <code>saat 9</code> <code>sabah</code> <code>akşam</code> — saat (hatırlatma açılır)</li>
      <li><code>30dk</code> <code>1 saat</code> — süre</li>
      <li><code>her gün</code> <code>hafta içi</code> <code>her pazartesi ve perşembe</code> <code>her ay</code> <code>2 günde bir</code> — tekrar</li>
      <li><code>!</code> yüksek · <code>!2</code> orta · <code>!3</code> düşük öncelik</li>
      <li><code>#etiket</code> · <code>+alan</code> · <code>@birgün</code></li>
    </ul>
    <h3>Kısayollar</h3>
    <ul class="small"><li><code>N</code> yeni · <code>Ctrl/⌘ K</code> komut paleti · <code>1-9</code> ekranlar · <code>F</code> odak</li></ul>
  </section>
  <div class="sheet-foot"><span class="muted small">Notlarım v2.0</span><button class="btn primary" data-act="close-top">Kapat</button></div>`;
}

export function openSettings() { openSheet({ html: settingsHTML, refresh: () => {} }); }

registerActions({
  'settings': openSettings,
  'close-top': () => closeTop(),
  'set-name': (el) => { settings.name = el.value.trim(); saveSettings(); emit(); },
  'set-theme': (el) => { settings.theme = el.dataset.v; saveSettings(); applyTheme(); rerenderSheet(); },
  'set-accent': (el) => { settings.accent = el.dataset.v; saveSettings(); applyTheme(); rerenderSheet(); },
  'set-sound': (el) => { settings.sound = el.checked; saveSettings(); },
  'set-num': (el) => { settings[el.dataset.k] = Math.max(1, Number(el.value) || 1); saveSettings(); },
  'set-str': (el) => { settings[el.dataset.k] = el.value; saveSettings(); },
  'notif-enable': async () => { try { await Notification.requestPermission(); } catch { /* */ } rerenderSheet(); },
  'gh-connect': async (el) => {
    const v = (id) => document.getElementById(id).value.trim();
    settings.owner = v('ghOwner').replace(/^https?:\/\/github\.com\//, '').replace(/\/.*$/, '');
    settings.repo = v('ghRepo').replace(/\.git$/, '');
    settings.path = v('ghPath') || 'notlar.json';
    settings.branch = v('ghBranch');
    settings.token = v('ghToken');
    saveSettings();
    const st = document.getElementById('ghStatus');
    if (!isConfigured()) { st.className = 'small err'; st.textContent = 'Kullanıcı adı, depo ve token gerekli.'; return; }
    el.disabled = true;
    st.className = 'small';
    st.textContent = 'Senkronize ediliyor…';
    syncState.error = null;
    await sync();
    el.disabled = false;
    const [cls, txt] = syncStatusText();
    st.className = `small ${cls}`;
    st.textContent = txt;
  },
  'gh-disconnect': () => { settings.token = ''; saveSettings(); syncState.error = null; rerenderSheet(); toast('GitHub bağlantısı kaldırıldı (veriler cihazda duruyor)'); emit(); },
  'area-edit': (el) => { editingArea = el.dataset.id || null; rerenderSheet(); },
  'area-set': (el) => { const a = get('areas', el.dataset.id); update('areas', a, { [el.dataset.k]: el.dataset.v }); rerenderSheet(); },
  'area-name': (el) => { const a = get('areas', el.dataset.id); if (el.value.trim()) update('areas', a, { name: el.value.trim() }); },
  'area-add': (el) => {
    const name = el.value.trim();
    if (!name) return;
    const a = add('areas', { id: uid(), name, icon: '📁', color: AREA_COLORS[all('areas').length % AREA_COLORS.length], order: all('areas').length + 1 });
    editingArea = a.id;
    rerenderSheet();
  },
  'area-del': async (el) => {
    const a = get('areas', el.dataset.id);
    if (!(await confirmSheet({ title: `“${a.name}” silinsin mi?`, text: 'Bu alandaki görevler silinmez, alansız kalır.', ok: 'Sil', danger: true }))) return;
    remove('areas', a);
    editingArea = null;
    rerenderSheet();
  },
  'export': () => {
    const blob = new Blob([JSON.stringify(toFile(db), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `notlarim-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  'import': async (el) => {
    const f = el.files[0];
    el.value = '';
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const incoming = fromFile(Array.isArray(data) ? { items: data } : data);
      replaceDb(mergeDb(db, incoming));
      commit([]);
      const n = Object.values(incoming).reduce((s, a) => s + a.length, 0);
      toast(`${n} kayıt içe aktarıldı`);
    } catch { toast('Dosya okunamadı'); }
  },
});

/* ---------- Komut paleti ---------- */
const COMMANDS = [
  ['➕', 'Yeni görev', () => import('./tasks-ui.js').then((m) => m.openQuickAdd({}, 'todo'))],
  ['📝', 'Yeni not', () => import('./tasks-ui.js').then((m) => m.openQuickAdd({}, 'note'))],
  ['🌱', 'Yeni alışkanlık', () => import('./views/habits.js').then((m) => m.openHabitEditor(null))],
  ['🎯', 'Yeni hedef', () => import('./views/goals.js').then((m) => m.openGoalEditor(null))],
  ['⏱️', 'Odak seansı başlat', () => import('./views/focus.js').then((m) => m.startFocus())],
  ['☀️', 'Günü planla', () => { location.hash = '#today'; setTimeout(() => document.querySelector('[data-act="plan-day"]')?.click(), 50); }],
  ['🌙', 'Günü kapat', () => { location.hash = '#today'; setTimeout(() => import('./ui.js').then((u) => u.actions.shutdown()), 50); }],
  ['🔁', 'Haftalık değerlendirme', () => { location.hash = '#review'; }],
  ['☀️', 'Bugün', () => { location.hash = '#today'; }],
  ['✅', 'Görevler', () => { location.hash = '#tasks'; }],
  ['📅', 'Takvim', () => { location.hash = '#calendar'; }],
  ['🔥', 'Alışkanlıklar', () => { location.hash = '#habits'; }],
  ['🎯', 'Hedefler', () => { location.hash = '#goals'; }],
  ['📓', 'Günlük', () => { location.hash = '#journal'; }],
  ['🧭', 'Öncelik matrisi', () => { location.hash = '#matrix'; }],
  ['📊', 'İstatistikler', () => { location.hash = '#stats'; }],
  ['🗒️', 'Notlar', () => { location.hash = '#notes'; }],
  ['🌓', 'Temayı değiştir', () => { settings.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; saveSettings(); applyTheme(); }],
  ['☁️', 'Şimdi senkronize et', () => sync()],
  ['⚙️', 'Ayarlar', () => openSettings()],
];

let pal = { q: '', sel: 0, results: [] };
function palResults() {
  const q = fold(pal.q.trim());
  const res = [];
  COMMANDS.forEach(([ic, label, fn]) => { if (!q || fold(label).includes(q)) res.push({ ic, label, sub: 'Komut', fn }); });
  if (q) {
    all('items').filter((i) => fold(`${i.text} ${i.note} ${i.tags.join(' ')}`).includes(q)).slice(0, 12).forEach((i) => res.push({
      ic: i.type === 'note' ? '🗒️' : i.done ? '✔️' : '⬜', label: i.text || '(başlıksız)', sub: i.type === 'note' ? 'Not' : i.done ? 'Tamamlanan' : 'Görev',
      fn: () => import('./tasks-ui.js').then((m) => m.openTaskEditor(i.id)),
    }));
    all('habits').filter((h) => fold(h.name).includes(q)).forEach((h) => res.push({ ic: h.icon, label: h.name, sub: 'Alışkanlık', fn: () => { location.hash = '#habits'; } }));
    all('goals').filter((g) => fold(g.title).includes(q)).forEach((g) => res.push({ ic: g.icon, label: g.title, sub: 'Hedef', fn: () => { location.hash = '#goals'; setTimeout(() => import('./ui.js').then((u) => { const b = document.createElement('button'); b.dataset.id = g.id; u.actions['goal-open'](b); }), 60); } }));
    all('journal').filter((j) => fold(`${j.text} ${j.win} ${j.gratitude.join(' ')}`).includes(q)).slice(0, 5).forEach((j) => res.push({ ic: '📓', label: (j.win || j.text).slice(0, 60) || j.date, sub: `Günlük · ${j.date}`, fn: () => import('./views/journal.js').then((m) => { m.setJournalDate(j.date); location.hash = '#journal'; window.dispatchEvent(new Event('rerender')); }) }));
    res.push({ ic: '➕', label: `“${pal.q.trim()}” görevi ekle`, sub: 'Hızlı ekle', fn: async () => {
      const { parseQuick } = await import('./parse.js');
      const p = parseQuick(pal.q);
      add('items', { id: uid(), type: 'todo', text: p.text, tags: p.tags, due: p.due, time: p.time, duration: p.duration, priority: p.priority, repeat: p.repeat, area: p.area, someday: p.someday, remind: p.remind });
      toast('Eklendi ✓');
    } });
  }
  pal.results = res.slice(0, 30);
  pal.sel = Math.min(pal.sel, pal.results.length - 1);
}
function palListHTML() {
  return pal.results.map((r, i) => `<button class="pal-item${i === pal.sel ? ' sel' : ''}" data-act="pal-run" data-i="${i}"><span class="pal-ic">${esc(r.ic)}</span><span class="pal-label">${esc(r.label)}</span><small>${esc(r.sub)}</small></button>`).join('');
}
export function openPalette() {
  pal = { q: '', sel: 0, results: [] };
  palResults();
  const s = openSheet({ html: `<div class="pal"><input id="palInput" class="input lg" placeholder="Ara ya da komut yaz… (ör. odak, takvim, süt al yarın)" autocomplete="off" data-input="pal-q"><div class="pal-list" id="palList">${palListHTML()}</div></div>`, cls: 'palette' });
  const inp = s.dlg.querySelector('#palInput');
  setTimeout(() => inp.focus(), 30);
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      pal.sel = (pal.sel + (e.key === 'ArrowDown' ? 1 : -1) + pal.results.length) % pal.results.length;
      document.getElementById('palList').innerHTML = palListHTML();
      document.querySelector('.pal-item.sel')?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); runPal(pal.sel); }
  });
}
function runPal(i) {
  const r = pal.results[i];
  if (!r) return;
  closeTop();
  setTimeout(() => r.fn(), 30);
}
registerActions({
  'palette': openPalette,
  'pal-q': (el) => { pal.q = el.value; pal.sel = 0; palResults(); document.getElementById('palList').innerHTML = palListHTML(); },
  'pal-run': (el) => runPal(Number(el.dataset.i)),
});
