// Uygulama giriş noktası: yönlendirme, iskelet, senkron, hatırlatmalar, kısayollar
import { $, $$, ICON, esc, today, nowHM, relTime } from './util.js';
import { load, loadSettings, settings, subscribe, hooks, meta, all, get } from './store.js';
import { scheduleSync, sync, syncState, onSyncChange, isConfigured } from './sync.js';
import { bindGlobalActions, registerActions, refreshSheets, toast, topSheet, closeTop, closeAllSheets } from './ui.js';
import { openQuickAdd } from './tasks-ui.js';
import { applyTheme, openSettings, openPalette } from './settings.js';
import { activityMap, totals, levelInfo, dayStreak, openTasks, areasSorted } from './logic.js';
import today_ from './views/today.js';
import tasks from './views/tasks.js';
import calendar from './views/calendar.js';
import habits from './views/habits.js';
import goals from './views/goals.js';
import journal from './views/journal.js';
import focus, { focusTick } from './views/focus.js';
import matrix from './views/matrix.js';
import stats from './views/stats.js';
import review from './views/review.js';
import notes from './views/notes.js';

const VIEWS = [today_, tasks, calendar, habits, goals, journal, focus, notes, matrix, review, stats];
const BY_ID = Object.fromEntries(VIEWS.map((v) => [v.id, v]));
const TABBAR = ['today', 'tasks', 'calendar', 'habits'];

function route() {
  const [id, ...rest] = location.hash.replace(/^#/, '').split('/');
  return { view: BY_ID[id] || today_, param: rest.join('/') ? decodeURIComponent(rest.join('/')) : '' };
}

/* ---------- İskelet ---------- */
function renderNav() {
  const { view } = route();
  const open = openTasks();
  const t = today();
  const counts = { today: open.filter((i) => i.due && i.due <= t).length, tasks: open.filter((i) => !i.due && !i.someday && !i.area && !i.goalId).length };
  const m = activityMap();
  const lv = levelInfo(totals(m));
  const st = dayStreak(m);
  $('#sideNav').innerHTML = VIEWS.map((v) => `<a href="#${v.id}" class="nav-link${v === view ? ' active' : ''}">${v.icon}<span>${v.title}</span>${counts[v.id] ? `<span class="count">${counts[v.id]}</span>` : ''}</a>`).join('');
  $('#sideAreas').innerHTML = areasSorted().map((a) => `<a href="#tasks/area:${a.id}" class="nav-link sm"><span class="area-dot" style="--c:${esc(a.color)}"></span><span>${esc(a.icon)} ${esc(a.name)}</span><span class="count muted">${open.filter((i) => i.area === a.id).length || ''}</span></a>`).join('');
  $('#sideLevel').innerHTML = `<button class="side-level" data-act="go" data-v="stats"><b>Sv ${lv.level}</b> <span>${esc(lv.name)}</span><span class="fire">${ICON.fire}${st.current}</span><div class="xpbar"><span style="width:${Math.round(lv.pct * 100)}%"></span></div></button>`;
  $('#tabbar').innerHTML = TABBAR.map((id) => { const v = BY_ID[id]; return `<a href="#${id}" class="tab${v === view ? ' active' : ''}">${v.icon}<span>${v.title}</span>${counts[id] ? `<i class="badge-dot">${counts[id]}</i>` : ''}</a>`; }).join('')
    + `<button class="tab${!TABBAR.includes(view.id) ? ' active' : ''}" data-act="more">${ICON.menu}<span>Daha</span></button>`;
}

function renderSync() {
  $$('.sync-btn').forEach((btn) => {
    btn.classList.remove('ok', 'error', 'spin');
    let icon = ICON.cloudOff, title = 'GitHub bağlı değil — ayarlardan bağla';
    if (isConfigured()) {
      if (syncState.syncing) { icon = ICON.sync; btn.classList.add('spin'); title = 'Senkronize ediliyor…'; }
      else if (syncState.error) { icon = ICON.cloudErr; btn.classList.add('error'); title = `Hata: ${syncState.error}`; }
      else if (meta.dirty) { icon = ICON.cloud; title = 'Gönderilmeyi bekleyen değişiklikler var'; }
      else { icon = ICON.cloudOk; btn.classList.add('ok'); title = `Senkronize edildi (${relTime(meta.lastSync)})`; }
    }
    btn.innerHTML = icon + (isConfigured() && meta.dirty && !syncState.syncing ? '<span class="dot"></span>' : '');
    btn.title = title;
    btn.setAttribute('aria-label', title);
  });
}

let lastView = null;
function render() {
  const { view, param } = route();
  // odak ve imleç konumunu koru
  const ae = document.activeElement;
  let restore = null;
  if (ae && $('#view').contains(ae) && (ae.dataset.input || ae.dataset.enter || ae.dataset.change)) {
    restore = { sel: `[data-${ae.dataset.input ? 'input' : ae.dataset.enter ? 'enter' : 'change'}="${ae.dataset.input || ae.dataset.enter || ae.dataset.change}"]`, start: ae.selectionStart, end: ae.selectionEnd, val: ae.value, id: ae.dataset.i };
  }
  const scroll = window.scrollY;
  let html;
  try { html = view.render(param); } catch (e) {
    console.error(e);
    html = `<div class="empty"><div class="big">😵</div><p><b>Bu ekran çizilirken bir hata oluştu.</b></p><p class="small muted">${esc(e.message)}</p></div>`;
  }
  $('#view').innerHTML = html;
  if (lastView === view.id) window.scrollTo(0, scroll);
  else { window.scrollTo(0, 0); lastView = view.id; }
  if (restore) {
    const cands = $$(restore.sel, $('#view'));
    const el = restore.id !== undefined ? cands.find((c) => c.dataset.i === restore.id) : cands[0];
    if (el) { el.focus(); try { el.setSelectionRange(restore.start, restore.end); } catch { /* */ } }
  }
  renderNav();
  renderSync();
  document.title = view.id === 'today' ? 'Notlarım' : `${view.title} · Notlarım`;
  focusTick();
}

let raf = 0;
const scheduleRender = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { render(); refreshSheets(); }); };

/* ---------- Hatırlatmalar ---------- */
const NOTIFIED_KEY = 'notlarim.notified.v1';
async function checkReminders() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const t = today();
  const now = nowHM();
  let sent = {};
  try { sent = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}'); } catch { /* */ }
  const due = openTasks().filter((i) => i.remind && i.time && i.due === t && i.time <= now && !sent[`${i.id}_${t}_${i.time}`]);
  for (const it of due) {
    sent[`${it.id}_${t}_${it.time}`] = 1;
    // 30 dakikadan eskiyse sessizce geç
    const [h, m] = it.time.split(':').map(Number);
    const late = (Date.now() - new Date().setHours(h, m, 0, 0)) / 60000;
    if (late > 30) continue;
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const opts = { body: `${it.time}${it.duration ? ' · ' + it.duration + ' dk' : ''}`, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: it.id, data: { url: './#today' } };
      if (reg) await reg.showNotification(`⏰ ${it.text}`, opts); else new Notification(`⏰ ${it.text}`, opts);
    } catch { /* */ }
  }
  // eski kayıtları temizle
  Object.keys(sent).forEach((k) => { if (!k.includes(`_${t}_`)) delete sent[k]; });
  localStorage.setItem(NOTIFIED_KEY, JSON.stringify(sent));
}

/* ---------- Eylemler ---------- */
registerActions({
  'go': (el) => { closeAllSheets(); location.hash = `#${el.dataset.v}`; },
  'quick-add': (el) => {
    const d = {};
    if (el?.dataset?.due) d.due = el.dataset.due;
    const { view, param } = route();
    if (view.id === 'tasks' && param.startsWith('area:')) d.area = param.slice(5);
    if (view.id === 'tasks' && param === 'someday') d.someday = true;
    if (view.id === 'today' && !d.due) d.due = today();
    const type = el?.dataset?.type || (view.id === 'notes' ? 'note' : view.id === 'habits' ? 'habit' : view.id === 'goals' ? 'goal' : 'todo');
    openQuickAdd(d, type);
  },
  'sync-now': async () => {
    if (!isConfigured()) { openSettings(); return; }
    const ok = await sync();
    toast(ok ? 'Senkronize edildi ✓' : `Senkronize edilemedi: ${syncState.error}`);
  },
  'more': () => {
    import('./ui.js').then(({ openSheet }) => openSheet({
      html: `<h2>Tüm bölümler</h2><div class="more-grid">${VIEWS.map((v) => `<a href="#${v.id}" class="more-item" onclick="this.closest('dialog').close()">${v.icon}<span>${v.title}</span></a>`).join('')}
        <button class="more-item" data-act="settings">${ICON.gear}<span>Ayarlar</span></button></div>`,
    }));
  },
});


/* ---------- Başlat ---------- */
loadSettings();
load();
applyTheme();
bindGlobalActions();
hooks.afterCommit = () => { scheduleSync(); renderSync(); };
subscribe(scheduleRender);
onSyncChange(renderSync);
window.addEventListener('rerender', scheduleRender);
window.addEventListener('hashchange', () => { closeAllSheets(); render(); });

$('#fab').innerHTML = ICON.plus;
$('.side-bottom .gear').outerHTML = ICON.gear;
render();

// ?new=todo|note kısayolları
const np = new URLSearchParams(location.search).get('new');
if (np) { history.replaceState(null, '', location.pathname + location.hash); openQuickAdd({ due: today() }, np === 'note' ? 'note' : 'todo'); }

// Klavye kısayolları
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!topSheet()) openPalette(); return; }
  if (topSheet()) return;
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (e.key === 'Escape' && typing) { document.activeElement.blur(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); $('#fab').click(); }
  else if (e.key === '/') { e.preventDefault(); openPalette(); }
  else if (e.key === 'f' || e.key === 'F') { location.hash = '#focus'; }
  else if (/^[1-9]$/.test(e.key) && VIEWS[Number(e.key) - 1]) { location.hash = `#${VIEWS[Number(e.key) - 1].id}`; }
});

// Senkron zamanlaması
window.addEventListener('online', () => { syncState.error = null; scheduleSync(200); });
window.addEventListener('offline', renderSync);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { scheduleRender(); scheduleSync(300); checkReminders(); } });
window.addEventListener('focus', () => scheduleSync(300));
setInterval(() => { if (document.visibilityState === 'visible') scheduleSync(0); }, 60_000);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
window.addEventListener('storage', (e) => { if (e.key === 'notlarim.data.v2') { load(); scheduleRender(); } });

// Saniyelik saat: odak zamanlayıcısı, gün değişimi, hatırlatmalar
let lastDay = today(), lastMin = nowHM();
setInterval(() => {
  focusTick();
  if (today() !== lastDay) { lastDay = today(); scheduleRender(); }
  if (nowHM() !== lastMin) { lastMin = nowHM(); checkReminders(); if (route().view.id === 'today') scheduleRender(); }
}, 1000);
checkReminders();
scheduleSync(100);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW kaydı başarısız', e));
}
