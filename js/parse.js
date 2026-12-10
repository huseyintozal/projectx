// Türkçe doğal dil hızlı ekleme ayrıştırıcısı
import { today, addDays, dateStr, dow, lower, fold, dayLabel, pad, durLabel } from './util.js';
import { firstOccurrence, repeatLabel, areasSorted } from './logic.js';

const WD = {
  pazartesi: 1, pzt: 1, salı: 2, sali: 2, sal: 2, çarşamba: 3, carsamba: 3, çar: 3, çrş: 3, crs: 3,
  perşembe: 4, persembe: 4, per: 4, prş: 4, cuma: 5, cum: 5, cumartesi: 6, cmt: 6, pazar: 0, paz: 0,
};
const WD_LONG = ['pazartesi', 'salı', 'sali', 'çarşamba', 'carsamba', 'perşembe', 'persembe', 'cumartesi', 'cuma', 'pazar'];
const MONTHS = { ocak: 1, şubat: 2, subat: 2, mart: 3, nisan: 4, mayıs: 5, mayis: 5, haziran: 6, temmuz: 7, ağustos: 8, agustos: 8, eylül: 9, eylul: 9, ekim: 10, kasım: 11, kasim: 11, aralık: 12, aralik: 12 };
const SUF = "(?:'?(?:ya|ye|a|e|da|de|ta|te|dan|den|günü|gunu))?";
const wdAlt = Object.keys(WD).sort((a, b) => b.length - a.length).join('|');
const monAlt = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join('|');

const nextWeekday = (wd, allowToday = false) => {
  const t = today();
  let diff = (wd - dow(t) + 7) % 7;
  if (diff === 0 && !allowToday) diff = 7;
  return addDays(diff);
};

export function parseQuick(raw) {
  let s = ` ${raw} `;
  const r = { tags: [], due: null, time: null, duration: 0, priority: 0, repeat: null, area: '', areaName: '', someday: false, remind: false };
  const rep = (re, fn) => { s = s.replace(re, (...a) => { const out = fn(...a); return out === undefined ? ' ' : out; }); };

  rep(/\s#([\p{L}\p{N}_\-/]+)/gu, (_, t) => { r.tags.push(lower(t)); });
  rep(/\s\+([\p{L}\p{N}_\-]+)/gu, (m, a) => {
    const f = fold(a);
    const areas = areasSorted();
    const hit = areas.find((x) => fold(x.name) === f) || areas.find((x) => fold(x.name).startsWith(f)) || areas.find((x) => fold(x.name).split(/\s+/).some((w) => w.startsWith(f)));
    if (hit) r.area = hit.id; else r.areaName = a.charAt(0).toLocaleUpperCase('tr') + a.slice(1);
  });
  rep(/\s!([123])?(?=\s)/g, (_, n) => { r.priority = n ? Number(n) : 1; });
  rep(/\s@(birgün|birgun|bir-gün|sonra|someday)(?=\s)/giu, () => { r.someday = true; });
  rep(/\s(hatırlat|hatirlat)(?=\s)/giu, () => { r.remind = true; });

  // Tekrarlar
  rep(/\s(?:her\s?gün|hergün|hergun|her\s+gun|her\s+sabah|her\s+akşam|her\s+aksam|günlük)(?=\s)/giu, () => { r.repeat = { type: 'daily', every: 1, days: [] }; });
  rep(/\s(?:her\s+)?(\d+)\s+günde\s+bir(?=\s)/giu, (_, n) => { r.repeat = { type: 'daily', every: Number(n), days: [] }; });
  rep(/\shafta\s?içi(?:\s+her\s+gün)?(?=\s)/giu, () => { r.repeat = { type: 'weekdays', every: 1, days: [] }; });
  rep(/\shafta\s?sonları(?=\s)/giu, () => { r.repeat = { type: 'weekly', every: 1, days: [6, 0] }; });
  rep(new RegExp(`\\sher\\s+((?:${wdAlt})(?:\\s*(?:,|ve|-)\\s*(?:${wdAlt}))*)${SUF}(?=\\s)`, 'giu'), (_, list) => {
    const days = list.split(/\s*(?:,|ve|-)\s*/).map((w) => WD[lower(w)]).filter((d) => d !== undefined);
    r.repeat = { type: 'weekly', every: 1, days: [...new Set(days)] };
  });
  rep(/\s(?:her\s+hafta|haftalık)(?=\s)/giu, () => { r.repeat = { type: 'weekly', every: 1, days: [] }; });
  rep(/\s(\d+)\s+haftada\s+bir(?=\s)/giu, (_, n) => { r.repeat = { type: 'weekly', every: Number(n), days: [] }; });
  rep(/\s(?:her\s+ay|aylık)(?=\s)/giu, () => { r.repeat = { type: 'monthly', every: 1, days: [] }; });
  rep(/\s(\d+)\s+ayda\s+bir(?=\s)/giu, (_, n) => { r.repeat = { type: 'monthly', every: Number(n), days: [] }; });
  rep(/\s(?:her\s+yıl|her\s+sene|yıllık)(?=\s)/giu, () => { r.repeat = { type: 'yearly', every: 1, days: [] }; });

  // Tarihler
  rep(/\s(?:bugün|bugun)(?:'?(?:de|den))?(?=\s)/giu, () => { r.due = today(); });
  rep(/\s(?:yarın|yarin)(?:'?(?:a|da|dan))?(?=\s)/giu, () => { r.due = addDays(1); });
  rep(/\s(?:öbür\s?gün|obur\s?gun|ertesi\s+gün)(?=\s)/giu, () => { r.due = addDays(2); });
  rep(/\s(?:haftaya|gelecek\s+hafta|önümüzdeki\s+hafta)(?=\s)/giu, () => { r.due = addDays(7); });
  rep(/\s(\d+)\s+gün\s+sonra(?=\s)/giu, (_, n) => { r.due = addDays(Number(n)); });
  rep(/\s(\d+)\s+hafta\s+sonra(?=\s)/giu, (_, n) => { r.due = addDays(7 * Number(n)); });
  rep(/\s(?:ay\s?sonu)(?=\s)/giu, () => { const d = new Date(); r.due = dateStr(new Date(d.getFullYear(), d.getMonth() + 1, 0)); });
  rep(new RegExp(`\\s@(${wdAlt})${SUF}(?=\\s)`, 'giu'), (_, w) => { r.due = nextWeekday(WD[lower(w)]); });
  rep(new RegExp(`\\s(${WD_LONG.join('|')})${SUF}(?=\\s)`, 'giu'), (_, w) => { r.due = nextWeekday(WD[lower(w)]); });
  const setDM = (d, m, y) => {
    const now = new Date();
    let year = y ? Number(String(y).length === 2 ? '20' + y : y) : now.getFullYear();
    let dt = new Date(year, m - 1, d);
    if (dt.getMonth() !== m - 1) return false;
    if (!y && dateStr(dt) < today()) dt = new Date(year + 1, m - 1, d);
    r.due = dateStr(dt);
    return true;
  };
  rep(/\s@(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?=\s)/g, (m, d, mo, y) => (setDM(Number(d), Number(mo), y) ? ' ' : m));
  rep(new RegExp(`\\s(\\d{1,2})\\s+(${monAlt})(?:\\s+(\\d{4}))?(?:'?(?:da|de|ta|te|a|e|ya|ye))?(?=\\s)`, 'giu'), (m, d, mon, y) => (setDM(Number(d), MONTHS[lower(mon)], y) ? ' ' : m));
  rep(/\s@(\d{4}-\d{2}-\d{2})(?=\s)/g, (_, iso) => { r.due = iso; });

  // Saat
  const setTime = (h, m) => { if (h > 23 || m > 59) return false; r.time = `${pad(h)}:${pad(m)}`; return true; };
  rep(/\s(?:saat\s+|@)?(\d{1,2}):(\d{2})(?:'?(?:de|da|te|ta|e|a|ye|ya))?(?=\s)/giu, (m, h, mi) => (setTime(Number(h), Number(mi)) ? ' ' : m));
  rep(/\ssaat\s+(\d{1,2})(?:'?(?:de|da|te|ta|e|a|ye|ya))?(?=\s)/giu, (m, h) => {
    let hh = Number(h);
    if (hh >= 1 && hh <= 6) hh += 12;
    return setTime(hh, 0) ? ' ' : m;
  });
  rep(/\s(?:sabah)(?=\s)/giu, (m) => { if (!r.time) { r.time = '09:00'; return ' '; } return m; });
  rep(/\s(?:öğlen|öğle)(?=\s)/giu, (m) => { if (!r.time) { r.time = '12:30'; return ' '; } return m; });
  rep(/\s(?:akşam)(?=\s)/giu, (m) => { if (!r.time) { r.time = '19:00'; return ' '; } return m; });

  // Süre
  rep(/\s(\d+(?:[.,]\d+)?)\s?(dk|dakika|dakikalık|sa|saat|saatlik)(?=\s)/giu, (_, n, u) => {
    const v = parseFloat(n.replace(',', '.'));
    r.duration = Math.round(/^d/i.test(u) ? v : v * 60);
  });

  if (r.repeat && !r.due) r.due = firstOccurrence(r.repeat, today());
  if (r.time && !r.due && !r.someday) r.due = today();
  if (r.time) r.remind = true;
  r.tags = [...new Set(r.tags)];
  r.text = s.replace(/\s+/g, ' ').trim();
  return r;
}

/** Önizleme etiketleri */
export function chipsFor(p, areaLabel) {
  const c = [];
  if (p.someday) c.push('🌙 Bir gün');
  if (p.due) c.push(`📅 ${dayLabel(p.due)}`);
  if (p.time) c.push(`⏰ ${p.time}`);
  if (p.duration) c.push(`⏳ ${durLabel(p.duration)}`);
  if (p.repeat) c.push(`🔁 ${repeatLabel(p.repeat)}`);
  if (p.priority) c.push(['', '🔴 Yüksek', '🟠 Orta', '🔵 Düşük'][p.priority]);
  if (areaLabel) c.push(areaLabel);
  p.tags.forEach((t) => c.push('#' + t));
  return c;
}
