// Odak: Pomodoro zamanlayıcı, göreve bağlı seanslar
import { ICON, esc, today, addDays, durLabel, DAYS_SHORT, parseDate, pad } from '../util.js';
import { all, get, add, settings } from '../store.js';
import { openTasks } from '../logic.js';
import { registerActions, toast, chime, confetti, ring } from '../ui.js';
import { celebrateXp, sortTasks } from '../tasks-ui.js';
import { topbar, section } from './common.js';

const KEY = 'notlarim.focus.v1';
const st = { mode: 'focus', running: false, endsAt: 0, remaining: 0, taskId: '', cycles: 0, startedAt: 0 };
try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* */ }
const persist = () => localStorage.setItem(KEY, JSON.stringify(st));

const dur = (m = st.mode) => (m === 'focus' ? settings.pomo : m === 'short' ? settings.shortBreak : settings.longBreak) * 60000;
const left = () => (st.running ? Math.max(0, st.endsAt - Date.now()) : st.remaining || dur());
const fmt = (ms) => { const s = Math.ceil(ms / 1000); return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`; };
const MODE_NAMES = { focus: 'Odak', short: 'Kısa mola', long: 'Uzun mola' };

export const focusState = () => ({ ...st, left: left(), total: dur() });

export function startFocus(taskId) {
  if (taskId !== undefined) st.taskId = taskId;
  st.mode = 'focus';
  st.remaining = 0;
  st.running = true;
  st.endsAt = Date.now() + dur('focus');
  st.startedAt = Date.now();
  persist();
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  if (location.hash !== '#focus') location.hash = '#focus'; else window.dispatchEvent(new Event('rerender'));
  toast('Odak seansı başladı. Telefonu kenara koy 📵');
}

function setMode(m) { st.mode = m; st.running = false; st.remaining = 0; persist(); }

function logSession(minutes) {
  if (minutes < 1) return;
  const it = st.taskId ? get('items', st.taskId) : null;
  celebrateXp(() => add('focus', { taskId: st.taskId || '', date: today(), minutes: Math.round(minutes), label: it?.text || '' }));
}

async function notify(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: 'focus' });
    else new Notification(title, { body, icon: 'icons/icon-192.png' });
  } catch { /* */ }
}

/** Her saniye çağrılır */
export function focusTick() {
  if (st.running && Date.now() >= st.endsAt) {
    const wasFocus = st.mode === 'focus';
    st.running = false;
    st.remaining = 0;
    if (wasFocus) {
      st.cycles++;
      logSession(settings.pomo);
      st.mode = st.cycles % 4 === 0 ? 'long' : 'short';
      chime('timer');
      confetti({ count: 60 });
      notify('Odak seansı bitti 🎉', `${settings.pomo} dakika odaklandın. Şimdi ${MODE_NAMES[st.mode].toLowerCase()} zamanı.`);
      toast(`Harika! ${settings.pomo} dk odak tamamlandı. Mola zamanı ☕`);
      // molayı otomatik başlat
      st.running = true;
      st.endsAt = Date.now() + dur();
    } else {
      st.mode = 'focus';
      chime('timer');
      notify('Mola bitti', 'Yeni bir odak seansına hazır mısın?');
      toast('Mola bitti. Hazırsan yeni seans başlat 💪');
    }
    persist();
    window.dispatchEvent(new Event('rerender'));
  }
  const tEl = document.getElementById('fTime');
  if (tEl) {
    const l = left(), total = dur();
    tEl.textContent = fmt(l);
    const c = document.getElementById('fArc');
    if (c) c.style.strokeDashoffset = String(Number(c.dataset.len) * (l / total));
  }
  const bar = document.getElementById('focusBar');
  if (bar) {
    const show = st.running && location.hash !== '#focus';
    bar.hidden = !show;
    if (show) {
      const it = st.taskId ? get('items', st.taskId) : null;
      bar.innerHTML = `<button data-act="go" data-v="focus"><span class="fb-dot ${st.mode}"></span><b>${fmt(left())}</b> ${MODE_NAMES[st.mode]}${it ? ` · ${esc(it.text)}` : ''}</button>`;
    }
  }
  if (st.running) document.title = `${fmt(left())} · ${MODE_NAMES[st.mode]}`;
  else if (document.title.includes('·')) document.title = 'Notlarım';
}

function render() {
  const t = today();
  const sessions = all('focus').filter((f) => f.date === t).sort((a, b) => b.createdAt - a.createdAt);
  const mins = sessions.reduce((s, f) => s + f.minutes, 0);
  const tasks = openTasks().filter((i) => !i.due || i.due <= addDays(1)).sort(sortTasks).slice(0, 40);
  const cur = st.taskId ? get('items', st.taskId) : null;
  const size = 260, stroke = 14, r = (size - stroke) / 2, len = 2 * Math.PI * r;
  const l = left(), total = dur();
  const week = [6, 5, 4, 3, 2, 1, 0].map((i) => { const d = addDays(-i, t); return { d, m: all('focus').filter((f) => f.date === d).reduce((s, f) => s + f.minutes, 0) }; });
  const maxW = Math.max(60, ...week.map((w) => w.m));
  const color = st.mode === 'focus' ? 'var(--accent)' : 'var(--ok)';

  return `${topbar('Odak', 'Bir göreve kilitlen, gerisini zamanlayıcı halletsin.')}
  <div class="focus">
    <div class="seg">${['focus', 'short', 'long'].map((m) => `<button class="${st.mode === m ? 'active' : ''}" data-act="focus-mode" data-v="${m}">${MODE_NAMES[m]}</button>`).join('')}</div>
    <div class="timer ${st.running ? 'running' : ''} ${st.mode}">
      <svg viewBox="0 0 ${size} ${size}">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--track)" stroke-width="${stroke}" fill="none"/>
        <circle id="fArc" data-len="${len}" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-width="${stroke}" fill="none" stroke-linecap="round" stroke-dasharray="${len}" stroke-dashoffset="${len * (l / total)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
      </svg>
      <div class="timer-in"><div id="fTime" class="timer-time">${fmt(l)}</div><div class="timer-mode">${MODE_NAMES[st.mode]} · ${st.cycles % 4}/4</div></div>
    </div>
    <div class="focus-task">
      <select class="select" data-change="focus-task">
        <option value="">${cur ? '— Görevsiz odak —' : 'Hangi göreve odaklanacaksın?'}</option>
        ${cur && !tasks.includes(cur) ? `<option value="${cur.id}" selected>${esc(cur.text)}</option>` : ''}
        ${tasks.map((i) => `<option value="${i.id}" ${st.taskId === i.id ? 'selected' : ''}>${esc(i.text)}</option>`).join('')}
      </select>
    </div>
    <div class="focus-ctrl">
      <button class="icon-btn lg" data-act="focus-reset" title="Sıfırla" aria-label="Sıfırla">${ICON.stop}</button>
      <button class="play-btn" data-act="focus-toggle" aria-label="${st.running ? 'Duraklat' : 'Başlat'}">${st.running ? ICON.pause : ICON.play}</button>
      <button class="icon-btn lg" data-act="focus-skip" title="Atla" aria-label="Atla">${ICON.skip}</button>
    </div>
    ${cur && st.mode === 'focus' ? `<button class="btn ghost sm" data-act="focus-done-task">${ICON.check} “${esc(cur.text)}” bitti</button>` : ''}
  </div>
  <div class="summary-grid">
    <div class="sum"><b>${sessions.length}</b><small>seans bugün</small></div>
    <div class="sum"><b>${durLabel(mins) || '0 dk'}</b><small>odak bugün</small></div>
    <div class="sum"><b>${durLabel(week.reduce((s, w) => s + w.m, 0)) || '0 dk'}</b><small>son 7 gün</small></div>
  </div>
  ${section('Son 7 gün', `<div class="bars">${week.map((w) => `<div class="bar-col"><div class="bar" style="height:${Math.round((w.m / maxW) * 100)}%" title="${w.m} dk"></div><small>${DAYS_SHORT[parseDate(w.d).getDay()]}</small></div>`).join('')}</div>`)}
  ${sessions.length ? section('Bugünkü seanslar', `<div class="items">${sessions.map((f) => `<div class="item"><span class="sess-ic">⏱️</span><div class="body"><div class="text">${esc(f.label || 'Serbest odak')}</div><div class="meta"><span>${f.minutes} dk</span><span>${new Date(f.createdAt).toTimeString().slice(0, 5)}</span></div></div></div>`).join('')}</div>`) : ''}
  <p class="muted small center">İpucu: Uygulama kapalıyken zamanlayıcı bildirim gönderemez. Ekranı açık tutarsan ya da uygulamaya döndüğünde seans kaydedilir.</p>`;
}

registerActions({
  'focus-mode': (el) => { setMode(el.dataset.v); window.dispatchEvent(new Event('rerender')); },
  'focus-task': (el) => { st.taskId = el.value; persist(); window.dispatchEvent(new Event('rerender')); },
  'focus-toggle': () => {
    if (st.running) { st.remaining = Math.max(0, st.endsAt - Date.now()); st.running = false; }
    else {
      st.endsAt = Date.now() + (st.remaining || dur());
      if (!st.remaining) st.startedAt = Date.now();
      st.running = true;
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    }
    persist();
    window.dispatchEvent(new Event('rerender'));
  },
  'focus-reset': () => {
    // yarım kalan odak seansını da say
    if (st.mode === 'focus' && (st.running || st.remaining)) {
      const spent = (dur() - left()) / 60000;
      if (spent >= 5) { logSession(spent); toast(`${Math.round(spent)} dk odak kaydedildi`); }
    }
    st.running = false; st.remaining = 0; persist();
    window.dispatchEvent(new Event('rerender'));
  },
  'focus-skip': () => {
    if (st.mode === 'focus') { const spent = (dur() - left()) / 60000; if (spent >= 5) logSession(spent); st.cycles++; st.mode = st.cycles % 4 === 0 ? 'long' : 'short'; }
    else st.mode = 'focus';
    st.running = false; st.remaining = 0; persist();
    window.dispatchEvent(new Event('rerender'));
  },
  'focus-done-task': async (el) => {
    const it = get('items', st.taskId);
    if (!it) return;
    const spent = (dur() - left()) / 60000;
    if (st.mode === 'focus' && spent >= 1) logSession(spent);
    st.running = false; st.remaining = 0; st.taskId = ''; persist();
    el.dataset.id = it.id;
    const { actions } = await import('../ui.js');
    actions['task-toggle'](el);
  },
});

export default { id: 'focus', title: 'Odak', icon: ICON.focus, render };
