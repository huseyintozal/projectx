// İstatistikler: seviye, rozetler, ısı haritası, grafikler, hayat çarkı
import { ICON, esc, today, addDays, DAYS_SHORT, DAYS_LONG, parseDate, durLabel, dow } from '../util.js';
import { all } from '../store.js';
import { activityMap, totals, levelInfo, dayStreak, doneDate, checkIndex, activeHabits, habitRate, habitStreak, areasSorted } from '../logic.js';
import { ring } from '../ui.js';
import { topbar, section } from './common.js';
import { heatmap } from './habits.js';
import { MOODS } from './today.js';
import { MOOD_COLORS } from './journal.js';

function badges(ctx) {
  const B = [
    ['🌱', 'İlk adım', 'İlk görevini tamamla', ctx.done >= 1],
    ['✋', 'Isınma turu', '10 görev tamamla', ctx.done >= 10],
    ['💯', 'Yüzler kulübü', '100 görev tamamla', ctx.done >= 100],
    ['🚀', 'Makine', '500 görev tamamla', ctx.done >= 500],
    ['🔥', 'Ateşlendi', '3 gün üst üste aktif ol', ctx.bestStreak >= 3],
    ['📅', 'Bir hafta', '7 günlük seri', ctx.bestStreak >= 7],
    ['🗓️', 'Bir ay', '30 günlük seri', ctx.bestStreak >= 30],
    ['💎', 'Elmas seri', '100 günlük seri', ctx.bestStreak >= 100],
    ['🌀', 'Alışkanlık başladı', 'Bir alışkanlıkta 7 günlük seri', ctx.habitBest >= 7],
    ['🏅', 'Alışkanlık ustası', 'Bir alışkanlıkta 30 günlük seri', ctx.habitBest >= 30],
    ['⏱️', 'Derin çalışma', 'Toplam 10 saat odaklan', ctx.focus >= 600],
    ['🧘', 'Zen', 'Toplam 50 saat odaklan', ctx.focus >= 3000],
    ['📓', 'Sevgili günlük', '7 günlük kaydı yaz', ctx.journal >= 7],
    ['📖', 'Anı defteri', '30 günlük kaydı yaz', ctx.journal >= 30],
    ['🎯', 'Hedefe kilitli', 'İlk hedefini tamamla', ctx.goals >= 1],
    ['🏆', 'Şampiyon', '5 hedef tamamla', ctx.goals >= 5],
    ['⭐', 'Seviye 5', '5. seviyeye ulaş', ctx.level >= 5],
    ['👑', 'Seviye 10', '10. seviyeye ulaş', ctx.level >= 10],
  ];
  return B;
}

function radar(areas) {
  const n = areas.length;
  if (n < 3) return '';
  const S = 300, c = S / 2, R = 100;
  const max = Math.max(1, ...areas.map((a) => a.v));
  const pt = (i, r) => { const ang = -Math.PI / 2 + (2 * Math.PI * i) / n; return [c + Math.cos(ang) * r, c + Math.sin(ang) * r]; };
  let grid = '';
  [0.25, 0.5, 0.75, 1].forEach((k) => { grid += `<polygon points="${areas.map((_, i) => pt(i, R * k).join(',')).join(' ')}" fill="none" stroke="var(--line)"/>`; });
  areas.forEach((_, i) => { const [x, y] = pt(i, R); grid += `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="var(--line)"/>`; });
  const poly = areas.map((a, i) => pt(i, R * (0.08 + 0.92 * (a.v / max))).join(',')).join(' ');
  const labels = areas.map((a, i) => {
    const [x, y] = pt(i, R + 26);
    const anchor = Math.abs(x - c) < 10 ? 'middle' : x > c ? 'start' : 'end';
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="middle" class="rl">${esc(a.icon)} ${esc(a.name.length > 12 ? a.name.slice(0, 11) + '…' : a.name)}</text>`;
  }).join('');
  return `<svg class="radar" viewBox="-40 -10 380 320">${grid}<polygon points="${poly}" fill="color-mix(in srgb, var(--accent) 25%, transparent)" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>${areas.map((a, i) => { const [x, y] = pt(i, R * (0.08 + 0.92 * (a.v / max))); return `<circle cx="${x}" cy="${y}" r="4" fill="${esc(a.color)}"/>`; }).join('')}${labels}</svg>`;
}

function moodChart(days = 30) {
  const t = today();
  const pts = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(-i, t);
    const j = all('journal').find((x) => x.date === d && x.mood);
    if (j) pts.push({ x: days - 1 - i, y: j.mood, d });
  }
  if (pts.length < 2) return '<p class="muted small pad">Ruh hali grafiği için en az iki gün kayıt gerekli. Bugün ekranından tek dokunuşla ekleyebilirsin.</p>';
  const W = 600, H = 180, px = (x) => 20 + (x / (days - 1)) * (W - 40), py = (y) => H - 20 - ((y - 1) / 4) * (H - 40);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${px(p.x).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ');
  const area = `${path} L${px(pts[pts.length - 1].x)},${H - 20} L${px(pts[0].x)},${H - 20} Z`;
  return `<svg class="linechart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    ${[1, 2, 3, 4, 5].map((y) => `<line x1="20" x2="${W - 20}" y1="${py(y)}" y2="${py(y)}" stroke="var(--line)" stroke-dasharray="3 5"/>`).join('')}
    <path d="${area}" fill="color-mix(in srgb, var(--accent) 14%, transparent)"/>
    <path d="${path}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    ${pts.map((p) => `<circle cx="${px(p.x)}" cy="${py(p.y)}" r="5" fill="${MOOD_COLORS[p.y]}" stroke="var(--surface)" stroke-width="2" vector-effect="non-scaling-stroke"><title>${p.d}: ${MOODS[p.y]}</title></circle>`).join('')}
  </svg><div class="chart-legend"><span>${MOODS[1]} kötü</span><span>${days} gün</span><span>harika ${MOODS[5]}</span></div>`;
}

function render() {
  const t = today();
  const m = activityMap();
  const xp = totals(m);
  const lv = levelInfo(xp);
  const streak = dayStreak(m);
  const doneItems = all('items').filter((i) => i.type === 'todo' && i.done);
  const focusMin = all('focus').reduce((s, f) => s + f.minutes, 0);
  const idx = checkIndex();
  const habits = activeHabits();
  const habitBest = Math.max(0, ...habits.map((h) => habitStreak(idx, h).best));
  const journal = all('journal').filter((j) => j.mood || j.text).length;
  const goalsDone = all('goals').filter((g) => g.done).length;

  // son 14 gün
  const days14 = [];
  for (let i = 13; i >= 0; i--) {
    const d = addDays(-i, t);
    days14.push({ d, n: doneItems.filter((x) => doneDate(x) === d).length });
  }
  const max14 = Math.max(3, ...days14.map((x) => x.n));
  const weekN = days14.slice(7).reduce((s, x) => s + x.n, 0), prevN = days14.slice(0, 7).reduce((s, x) => s + x.n, 0);
  const trend = prevN ? Math.round(((weekN - prevN) / prevN) * 100) : null;

  // haftanın günleri
  const byDow = [0, 0, 0, 0, 0, 0, 0];
  doneItems.forEach((x) => { const d = doneDate(x); if (d) byDow[dow(d)]++; });
  const bestDow = byDow.some(Boolean) ? byDow.indexOf(Math.max(...byDow)) : -1;

  // hayat çarkı (son 30 gün)
  const since = addDays(-30, t);
  const areas = areasSorted().map((a) => {
    const tasks = doneItems.filter((x) => x.area === a.id && doneDate(x) >= since).length;
    const hs = habits.filter((h) => h.area === a.id);
    let checks = 0;
    hs.forEach((h) => { for (const [d, c] of idx.get(h.id) || []) if (d >= since && c) checks++; });
    const goalsP = all('goals').filter((g) => g.area === a.id && g.done && g.completedAt && new Date(g.completedAt) >= parseDate(since)).length;
    return { ...a, v: tasks * 2 + checks + goalsP * 10 };
  });
  const weakest = areas.length && areas.some((a) => a.v) ? areas.reduce((a, b) => (b.v < a.v ? b : a)) : null;

  const ctx = { done: doneItems.length, bestStreak: streak.best, habitBest, focus: focusMin, journal, goals: goalsDone, level: lv.level };
  const bs = badges(ctx);
  const got = bs.filter((b) => b[3]).length;

  return `${topbar('İstatistikler', 'Ne kadar yol aldığını gör.')}
  <div class="lvcard">
    ${ring(lv.pct, 110, 10, 'var(--accent)', `<b>${lv.level}</b><small>seviye</small>`)}
    <div><div class="lv-name">${esc(lv.name)}</div><div class="muted small">${xp.toLocaleString('tr')} XP toplam · sonraki seviyeye ${lv.need - lv.into} XP</div>
      <div class="xpbar"><span style="width:${Math.round(lv.pct * 100)}%"></span></div>
      <div class="muted small">Görev +10 (öncelik bonusu +2/5/10) · Alışkanlık +5 · Günlük +15 · Odak dakikası +1 · Hedef +100</div></div>
  </div>
  <div class="kpis">
    <div class="kpi"><span>${ICON.fire}</span><b>${streak.current}</b><small>gün seri · en iyi ${streak.best}</small></div>
    <div class="kpi"><span>${ICON.tasks}</span><b>${doneItems.length}</b><small>görev tamamlandı</small></div>
    <div class="kpi"><span>${ICON.focus}</span><b>${durLabel(focusMin) || '0 dk'}</b><small>toplam odak</small></div>
    <div class="kpi"><span>${ICON.journal}</span><b>${journal}</b><small>günlük kaydı</small></div>
  </div>
  ${section('Son bir yıl', `<div class="card-pad">${heatmap((d) => (m.get(d) || 0) / 60, { weeks: 53 })}<p class="muted small">Her kare bir gün; renk ne kadar koyuysa o gün o kadar aktiftin.</p></div>`)}
  ${section(`Son 14 gün <span class="muted">· bu hafta ${weekN} görev${trend !== null ? ` (${trend >= 0 ? '▲' : '▼'} %${Math.abs(trend)})` : ''}</span>`, `<div class="card-pad"><div class="bars tall">${days14.map((x) => `<div class="bar-col${x.d === t ? ' now' : ''}"><span class="bar-v">${x.n || ''}</span><div class="bar" style="height:${Math.round((x.n / max14) * 100)}%"></div><small>${DAYS_SHORT[parseDate(x.d).getDay()].slice(0, 2)}</small></div>`).join('')}</div>
    ${bestDow >= 0 ? `<p class="muted small">En verimli günün: <b>${DAYS_LONG[bestDow]}</b></p>` : ''}</div>`)}
  <div class="grid-2">
    ${section('Hayat çarkı · 30 gün', `<div class="card-pad">${radar(areas) || '<p class="muted small">En az 3 hayat alanı gerekli.</p>'}${weakest ? `<p class="muted small">En az ilgilendiğin alan: <b>${esc(weakest.icon)} ${esc(weakest.name)}</b>. Bu hafta ona küçük bir adım ayırmaya ne dersin?</p>` : '<p class="muted small">Görevlere ve alışkanlıklara alan atadıkça çark şekillenir.</p>'}</div>`)}
    ${section('Ruh hali · 30 gün', `<div class="card-pad">${moodChart()}</div>`)}
  </div>
  ${habits.length ? section('Alışkanlık başarısı · 30 gün', `<div class="card-pad">${habits.map((h) => { const r = habitRate(idx, h, 30); return `<div class="hbar"><span>${esc(h.icon)} ${esc(h.name)}</span><div class="hbar-track"><div style="width:${Math.round(r * 100)}%;background:${esc(h.color)}"></div></div><b>%${Math.round(r * 100)}</b></div>`; }).join('')}</div>`) : ''}
  ${section(`Rozetler <span class="muted">${got}/${bs.length}</span>`, `<div class="badges">${bs.map(([e, n, d, ok]) => `<div class="badge${ok ? ' ok' : ''}" title="${esc(d)}"><span>${e}</span><b>${esc(n)}</b><small>${esc(d)}</small></div>`).join('')}</div>`)}`;
}

export default { id: 'stats', title: 'İstatistik', icon: ICON.stats, render };
