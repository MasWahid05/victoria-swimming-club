import { S, list } from '../data.js?v=20261128h';
import { esc, ic, pageHead, loadScript, LIB, MONTHS } from '../ui.js?v=20261128h';
import { byOrder } from '../logic.js?v=20261128h';

export const palette = ['#0284c7', '#16a34a', '#f59e0b', '#7c3aed', '#db2777', '#0d9488', '#ea580c', '#64748b'];
export function chartDefaults() {
  const C = window.Chart; const cs = getComputedStyle(document.documentElement);
  C.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
  C.defaults.color = cs.getPropertyValue('--mut').trim() || '#5b6b80';
  C.defaults.borderColor = cs.getPropertyValue('--line').trim() || '#e2e8f0';
  C.defaults.plugins.legend.labels.boxWidth = 12;
}

export default async function (root) {
  const [students, classes, levels, att] = await Promise.all([list('students'), list('classes'), list('levels'), list('attendance')]);
  const active = students.filter(s => (s.status || 'Aktif') === 'Aktif');
  const promos = students.reduce((a, s) => a + (s.levelHistory || []).length, 0);
  const lv = [...levels].sort(byOrder);
  const perLevel = [{ name: 'Belum ada level', n: active.filter(s => !s.levelId || !levels.some(l => l.id === s.levelId)).length }, ...lv.map(l => ({ name: l.name, n: active.filter(s => s.levelId === l.id).length }))];
  const cats = S.settings.categories || [];
  const perCat = cats.map(c => ({ name: c, n: active.filter(s => s.category === c).length }));
  const status = ['Aktif', 'Cuti', 'Berhenti'].map(k => ({ k, n: students.filter(s => (s.status || 'Aktif') === k).length }));
  // tren kehadiran 6 bulan
  const months = []; const d = new Date(); d.setDate(1);
  for (let i = 5; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); months.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`); }
  const rate = months.map(m => { let h = 0, t = 0; att.filter(a => a.date.startsWith(m)).forEach(a => Object.values(a.records || {}).forEach(v => { t++; if (v === 'H') h++; })); return t ? Math.round(h / t * 100) : null; });

  root.innerHTML = pageHead('Statistik', 'Ringkasan statistik klub') + `
  <div class="stats">
    <div class="stat"><span class="si">${ic('users')}</span><b>${students.length}</b><small>Total Siswa</small></div>
    <div class="stat"><span class="si ok">${ic('user-check')}</span><b>${active.length}</b><small>Siswa Aktif</small></div>
    <div class="stat"><span class="si vio">${ic('calendar-days')}</span><b>${classes.filter(c => c.status !== 'Selesai').length}</b><small>Kelas Aktif</small></div>
    <div class="stat"><span class="si warn">${ic('award')}</span><b>${promos}</b><small>Kenaikan Level</small></div>
  </div>
  <div class="cols even">
    <div class="card"><h2>Siswa per Level</h2><div class="chart-box"><canvas id="c1" aria-label="Grafik siswa per level" role="img"></canvas></div></div>
    <div class="card"><h2>Distribusi Program</h2><div class="chart-box"><canvas id="c2" aria-label="Grafik distribusi program" role="img"></canvas></div></div>
    <div class="card"><h2>Tingkat Kehadiran 6 Bulan</h2><div class="chart-box"><canvas id="c3" aria-label="Grafik tingkat kehadiran" role="img"></canvas></div></div>
    <div class="card"><h2>Status Siswa</h2><div class="stats" style="grid-template-columns:repeat(3,1fr);margin:0">${status.map((s, i) => `<div class="stat" style="box-shadow:none"><b style="color:${['var(--ok)', 'var(--warn)', 'var(--bad)'][i]}">${s.n}</b><small>${s.k}</small></div>`).join('')}</div>
      <p class="sec-title" style="margin-top:1rem">Per kelas</p><div class="list" style="margin-top:.5rem">${classes.map(c => { const n = active.filter(s => s.classId === c.id).length; return `<div class="row-between small"><span>${esc(c.name)}</span><b>${n}/${esc(c.capacity || '-')}</b></div>`; }).join('') || '<p class="muted">Belum ada kelas</p>'}</div></div>
  </div>`;
  await loadScript(LIB.chart); chartDefaults();
  const C = window.Chart; const q = id => root.querySelector(id);
  new C(q('#c1'), { type: 'bar', data: { labels: perLevel.map(x => x.name.replace(/^Level \d+ — /, '')), datasets: [{ label: 'Siswa', data: perLevel.map(x => x.n), backgroundColor: palette[0], borderRadius: 6, maxBarThickness: 28 }] }, options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { precision: 0 }, grid: { display: false } }, y: { grid: { display: false } } } } });
  new C(q('#c2'), { type: 'doughnut', data: { labels: perCat.map(x => x.name), datasets: [{ data: perCat.map(x => x.n), backgroundColor: palette, borderWidth: 2, borderColor: getComputedStyle(document.documentElement).getPropertyValue('--card') }] }, options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom' } } } });
  new C(q('#c3'), { type: 'line', data: { labels: months.map(m => MONTHS[+m.slice(5) - 1].slice(0, 3) + ' ' + m.slice(2, 4)), datasets: [{ label: '% hadir', data: rate, borderColor: palette[1], backgroundColor: 'rgba(22,163,74,.12)', fill: true, tension: .35, spanGaps: true, pointRadius: 4 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { min: 0, max: 100, ticks: { callback: v => v + '%' } }, x: { grid: { display: false } } } } });
}
