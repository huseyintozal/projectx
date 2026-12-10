// Arayüz altyapısı: eylem kaydı, alt pencereler, bildirim, konfeti, ses
import { $, esc } from './util.js';
import { settings } from './store.js';

/* ---------- Eylemler (data-act) ---------- */
export const actions = {};
export function registerActions(map) { Object.assign(actions, map); }

export function bindGlobalActions() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (e.target.closest('a[href]') && !el.matches('a')) return;
    const fn = actions[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (el && actions[el.dataset.change]) actions[el.dataset.change](el, e);
  });
  document.addEventListener('input', (e) => {
    const el = e.target.closest('[data-input]');
    if (el && actions[el.dataset.input]) actions[el.dataset.input](el, e);
  });
  document.addEventListener('keydown', (e) => {
    const el = e.target.closest('[data-enter]');
    if (el && e.key === 'Enter' && !e.shiftKey && !e.isComposing && actions[el.dataset.enter]) { e.preventDefault(); actions[el.dataset.enter](el, e); }
  });
}

/* ---------- Alt pencere (sheet) ---------- */
const stack = [];
export const topSheet = () => stack[stack.length - 1];

export function openSheet({ html, cls = '', onClose, refresh, wide = false } = {}) {
  const dlg = document.createElement('dialog');
  dlg.className = `sheet ${wide ? 'wide' : ''} ${cls}`;
  dlg.innerHTML = `<div class="sheet-inner"><div class="sheet-handle"></div>${typeof html === 'function' ? html() : html}</div>`;
  document.body.appendChild(dlg);
  const entry = { dlg, onClose, refresh, render: typeof html === 'function' ? html : null };
  stack.push(entry);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => {
    const i = stack.indexOf(entry);
    if (i >= 0) stack.splice(i, 1);
    try { onClose && onClose(); } finally {
      dlg.classList.add('closing');
      setTimeout(() => dlg.remove(), 10);
    }
  });
  dlg.showModal();
  // klavyeyi hemen açmasın diye yalnızca data-autofocus olanı odakla
  const af = dlg.querySelector('[data-autofocus]');
  if (af) setTimeout(() => af.focus(), 60); else dlg.querySelector('.sheet-inner').focus?.();
  return entry;
}
export function rerenderSheet(entry = topSheet()) {
  if (!entry || !entry.render) return;
  const inner = entry.dlg.querySelector('.sheet-inner');
  const st = inner.scrollTop;
  inner.innerHTML = `<div class="sheet-handle"></div>${entry.render()}`;
  inner.querySelectorAll('textarea').forEach((t) => { t.style.height = 'auto'; if (t.scrollHeight) t.style.height = t.scrollHeight + 'px'; });
  inner.scrollTop = st;
}
export function refreshSheets() { stack.forEach((s) => { if (s.refresh) s.refresh(s); }); }
export function closeTop() {
  const t = stack.pop();
  if (!t) return;
  if (t.dlg.open) t.dlg.close();
  else { try { t.onClose && t.onClose(); } finally { t.dlg.remove(); } }
}
export function closeAllSheets() { let guard = 0; while (stack.length && guard++ < 50) closeTop(); }

/** Onay penceresi (confirm yerine) */
export function confirmSheet({ title, text = '', ok = 'Tamam', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    const s = openSheet({
      html: `<h2>${esc(title)}</h2>${text ? `<p class="muted">${esc(text)}</p>` : ''}
        <div class="sheet-foot"><button class="btn ghost" data-close>Vazgeç</button><button class="btn ${danger ? 'danger-fill' : 'primary'}" data-ok>${esc(ok)}</button></div>`,
      onClose: () => { if (!answered) resolve(false); },
    });
    s.dlg.querySelector('[data-close]').onclick = () => s.dlg.close();
    s.dlg.querySelector('[data-ok]').onclick = () => { answered = true; resolve(true); s.dlg.close(); };
  });
}

/* ---------- Bildirim (toast) ---------- */
let toastTimer;
export function toast(msg, actionLabel, action, ms) {
  let el = $('#toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = '<span></span><button type="button"></button>';
    document.body.appendChild(el);
  }
  el.querySelector('span').textContent = msg;
  const btn = el.querySelector('button');
  btn.textContent = actionLabel || '';
  btn.onclick = () => { el.classList.remove('show'); action && action(); };
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  // açık bir pencere varsa onun üstünde görünsün
  const top = topSheet();
  (top ? top.dlg : document.body).appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms || (actionLabel ? 5000 : 2600));
}

/* ---------- His: titreşim, ses, konfeti ---------- */
export const haptic = (ms = 12) => { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* */ } };

let actx;
export function chime(kind = 'done') {
  if (!settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = { done: [880, 1320], level: [523, 659, 784, 1047], timer: [660, 880, 660, 880], habit: [740, 988] }[kind] || [880];
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const t0 = actx.currentTime + i * 0.09;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
      o.connect(g).connect(actx.destination);
      o.start(t0);
      o.stop(t0 + 0.4);
    });
  } catch { /* */ }
}

export function confetti({ x = innerWidth / 2, y = innerHeight / 2, count = 80, spread = 1 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'confetti';
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr;
  c.height = innerHeight * dpr;
  (topSheet()?.dlg || document.body).appendChild(c);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  const colors = ['#7c6cf2', '#ff6b9a', '#ffd43b', '#38d9a9', '#4dabf7', '#ff922b'];
  const parts = Array.from({ length: count }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9 * spread;
    const v = 6 + Math.random() * 7;
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, w: 5 + Math.random() * 5, h: 8 + Math.random() * 6, c: colors[(Math.random() * colors.length) | 0], life: 0 };
  });
  let frame = 0;
  (function tick() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    let alive = 0;
    for (const p of parts) {
      p.life++;
      p.vy += 0.28;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      if (p.y < innerHeight + 20) alive++;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, 1 - p.life / 140);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.life / 6)));
      ctx.restore();
    }
    if (alive && frame++ < 160) requestAnimationFrame(tick); else c.remove();
  })();
}

/** Bir öğenin konumundan konfeti */
export function burstFrom(el, count = 40) {
  if (!el) return confetti({ count });
  const r = el.getBoundingClientRect();
  confetti({ x: r.left + r.width / 2, y: r.top + r.height / 2, count, spread: 1.6 });
}

/* ---------- Küçük bileşenler ---------- */
export function ring(pct, size = 44, stroke = 5, color = 'var(--accent)', inner = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return `<span class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--track)" stroke-width="${stroke}" fill="none"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-width="${stroke}" fill="none" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.max(0, Math.min(1, pct)))}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>
    <span class="ring-in">${inner}</span></span>`;
}
