import { ICON, esc } from '../util.js';

/** Her ekranın üst başlığı */
export function topbar(title, sub = '', right = '') {
  return `<header class="topbar">
    <div class="title-wrap"><h1>${title}</h1>${sub ? `<div class="subtitle">${sub}</div>` : ''}</div>
    <div class="top-actions">
      ${right}
      <button class="icon-btn" data-act="palette" title="Ara ve komutlar (Ctrl+K)" aria-label="Ara">${ICON.search}</button>
      <button class="icon-btn sync-btn mobile-only" data-act="sync-now" aria-label="Senkronize et"></button>
      <button class="icon-btn mobile-only" data-act="settings" aria-label="Ayarlar">${ICON.gear}</button>
    </div>
  </header>`;
}

export const section = (title, body, { right = '', cls = '' } = {}) => (body ? `<section class="section ${cls}">
  ${title || right ? `<div class="section-head"><h2>${title}</h2>${right}</div>` : ''}${body}</section>` : '');

export const empty = (icon, title, text = '', btn = '') => `<div class="empty"><div class="big">${icon}</div><p><b>${esc(title)}</b></p>${text ? `<p class="small muted">${text}</p>` : ''}${btn}</div>`;

export const chipsRow = (items, active, act) => `<div class="chipbar">${items.map(([v, label, count]) => `<button class="fchip${v === active ? ' active' : ''}" data-act="${act}" data-v="${esc(v)}">${label}${count ? `<span class="count">${count}</span>` : ''}</button>`).join('')}</div>`;
