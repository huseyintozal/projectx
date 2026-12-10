// GitHub senkronizasyonu: tek JSON dosyası, kayıt bazında birleştirme
import { db, meta, settings, save, emit, mergeDb, replaceDb, fromFile, toFile, canonDb } from './store.js';

export const syncState = { syncing: false, again: false, error: null };
const listeners = new Set();
export const onSyncChange = (fn) => listeners.add(fn);
const notify = () => listeners.forEach((fn) => fn());

export const isConfigured = () => !!(settings.owner && settings.repo && settings.token && settings.path);

function deviceName() {
  const ua = navigator.userAgent;
  for (const [re, n] of [[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Mac/, 'Mac'], [/Windows/, 'Windows'], [/Linux/, 'Linux']]) if (re.test(ua)) return n;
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

const repoPath = () => `/repos/${encodeURIComponent(settings.owner.trim())}/${encodeURIComponent(settings.repo.trim())}`;
const contentsUrl = () => `${repoPath()}/contents/${settings.path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')}`;

function gh(method, url, body) {
  return fetch('https://api.github.com' + url, {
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
}
async function ghError(res) {
  let msg = '';
  try { msg = (await res.json()).message || ''; } catch { /* */ }
  const map = {
    401: 'Token geçersiz veya süresi dolmuş',
    403: 'Erişim reddedildi — token izinlerini kontrol et (Contents: Read and write)',
    404: 'Depo bulunamadı ya da token bu depoya erişemiyor',
  };
  const e = new Error(map[res.status] || `GitHub hatası ${res.status}${msg ? ': ' + msg : ''}`);
  e.status = res.status;
  return e;
}

async function fetchRemote() {
  const ref = settings.branch.trim() ? `?ref=${encodeURIComponent(settings.branch.trim())}` : '';
  const res = await gh('GET', contentsUrl() + ref);
  if (res.status === 404) {
    const r2 = await gh('GET', repoPath());
    if (!r2.ok) throw await ghError(r2);
    return { data: fromFile({}), sha: null };
  }
  if (!res.ok) throw await ghError(res);
  const j = await res.json();
  let text;
  if (j.content && j.encoding === 'base64') text = b64decode(j.content);
  else {
    const r = await gh('GET', `${repoPath()}/git/blobs/${j.sha}`);
    if (!r.ok) throw await ghError(r);
    text = b64decode((await r.json()).content);
  }
  let data;
  try { data = JSON.parse(text || '{}'); } catch { throw new Error(`${settings.path} geçerli bir JSON değil`); }
  return { data: fromFile(data), sha: j.sha };
}

let timer;
export function scheduleSync(delay = 1200) {
  if (!isConfigured()) return;
  clearTimeout(timer);
  timer = setTimeout(() => sync(), delay);
}

export async function sync() {
  if (!isConfigured()) { notify(); return false; }
  if (syncState.syncing) { syncState.again = true; return false; }
  if (!navigator.onLine) { syncState.error = 'Çevrimdışı'; notify(); return false; }
  clearTimeout(timer);
  syncState.syncing = true;
  syncState.again = false;
  notify();
  let ok = false, changedLocal = false;
  try {
    for (let attempt = 0; attempt < 4 && !ok; attempt++) {
      const remote = await fetchRemote();
      const before = canonDb(db);
      const merged = mergeDb(db, remote.data);
      const mergedKey = canonDb(merged);
      if (mergedKey !== canonDb(remote.data)) {
        const body = {
          message: `Notlarım güncellendi (${deviceName()})`,
          content: b64encode(JSON.stringify(toFile(merged), null, 1) + '\n'),
        };
        if (remote.sha) body.sha = remote.sha;
        if (settings.branch.trim()) body.branch = settings.branch.trim();
        const res = await gh('PUT', contentsUrl(), body);
        if (res.status === 409 || res.status === 422) continue;
        if (!res.ok) throw await ghError(res);
      }
      // senkron sırasında yapılan yerel değişiklikleri koru
      const final = mergeDb(db, merged);
      changedLocal = canonDb(final) !== before;
      replaceDb(final);
      meta.dirty = canonDb(db) !== mergedKey;
      meta.lastSync = Date.now();
      syncState.error = null;
      ok = true;
    }
    if (!ok) throw new Error('Çakışma çözülemedi, tekrar denenecek');
  } catch (e) {
    syncState.error = e.message || String(e);
    console.warn('Senkronizasyon hatası:', e);
  } finally {
    syncState.syncing = false;
    save();
    if (changedLocal) emit();
    notify();
    if (ok && (meta.dirty || syncState.again)) scheduleSync(400);
  }
  return ok;
}
