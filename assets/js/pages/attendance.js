import { S, list } from '../data.js?v=20261128h';
import { $, $$, esc, ic, paint, busy, pageHead, empty, avatar, tglS, ymd } from '../ui.js?v=20261128h';
import { attTally, sortName, ST } from '../logic.js?v=20261128h';
import { toExcel } from '../export.js?v=20261128h';

export default async function (root) {
  const [students, classes, att] = await Promise.all([list('students'), list('classes'), list('attendance')]);
  const cats = S.settings.categories || [];
  const tally = attTally(att);
  const cls = id => classes.find(c => c.id === id);
  let cat = '';
  const rowsFor = k => students.filter(s => !k || s.category === k).sort(sortName).map(s => {
    const t = tally[s.id] || { H: 0, S: 0, I: 0, A: 0, total: 0 }; const c = cls(s.classId);
    return { s, c, t };
  });
  const history = att.flatMap(a => Object.entries(a.records || {}).map(([sid, v]) => ({ date: a.date, sid, v, cid: a.classId }))).sort((a, b) => b.date.localeCompare(a.date));
  const sum = k => rowsFor(k).reduce((o, { t }) => (o.H += t.H, o.SI += t.S + t.I, o.A += t.A, o), { H: 0, SI: 0, A: 0 });
  const xRows = k => rowsFor(k).map(({ s, c, t }) => ({ 'Nama Siswa': s.name, Kategori: s.category || '', Kelas: c ? c.name : '-', Pelatih: c ? c.coach : '-', Hadir: t.H, Sakit: t.S, Izin: t.I, 'Tidak Hadir': t.A, 'Total Sesi': t.total, 'Persentase Hadir': t.total ? Math.round(t.H / t.total * 100) + '%' : '-' }));
  const xHist = k => history.filter(h => { const s = students.find(x => x.id === h.sid); return s && (!k || s.category === k); }).map(h => ({ Tanggal: h.date, Siswa: (students.find(x => x.id === h.sid) || {}).name || '-', Kelas: (cls(h.cid) || {}).name || '-', Status: ST[h.v] }));

  root.innerHTML = pageHead('Rekap Kehadiran', 'Pantau dan ekspor data absensi siswa per kelas/program', `<button class="btn pri" id="xa">${ic('file-spreadsheet')} Export Excel (Semua)</button>`) + `
  <div class="stats" id="st"></div>
  <div class="chips" id="cats"></div>
  <div class="card" style="margin-top:.9rem"><div class="card-h"><h2 id="tt"></h2><span class="muted small" id="tn"></span></div><div class="tblw"><table class="tbl"><thead><tr><th>Nama Siswa</th><th>Kelas</th><th class="num">Hadir</th><th class="num">Sakit/Izin</th><th class="num">Absen</th><th class="num">%</th></tr></thead><tbody id="tb"></tbody></table></div></div>
  <div class="cols even" style="margin-top:1rem">
    <div class="card"><h2>Export Per Program</h2><p class="muted small">Unduh data absensi siswa terpisah untuk setiap jenis kelas</p><div class="list">${cats.map(k => `<div class="item"><span class="grow"><span class="t">Kelas ${esc(k)}</span><span class="s">${students.filter(s => s.category === k).length} siswa</span></span><button class="btn ghost sm" data-x="${esc(k)}">${ic('download')} Excel</button></div>`).join('')}</div></div>
    <div class="card"><h2>Riwayat Kehadiran Terbaru</h2>${history.length ? `<div class="tblw"><table class="tbl"><thead><tr><th>Tanggal</th><th>Siswa</th><th>Status</th></tr></thead><tbody>${history.slice(0, 25).map(h => `<tr><td>${tglS(h.date)}</td><td>${esc((students.find(x => x.id === h.sid) || {}).name || '(siswa dihapus)')}</td><td><span class="badge ${h.v === 'H' ? 'ok' : h.v === 'A' ? 'bad' : 'warn'}">${ST[h.v]}</span></td></tr>`).join('')}</tbody></table></div>` : empty('Belum ada absensi', 'clipboard')}</div>
  </div>`;
  const draw = () => {
    const tot = sum(cat); const n = rowsFor(cat).length;
    $('#st', root).innerHTML = `<div class="stat"><span class="si">${ic('users')}</span><b>${n}</b><small>Total Siswa</small></div><div class="stat"><span class="si ok">${ic('circle-check')}</span><b>${tot.H}</b><small>Total Hadir</small></div><div class="stat"><span class="si warn">${ic('thermometer')}</span><b>${tot.SI}</b><small>Sakit / Izin</small></div><div class="stat"><span class="si bad">${ic('circle-x')}</span><b>${tot.A}</b><small>Total Tidak Hadir</small></div>`;
    $('#cats', root).innerHTML = [['', 'Semua'], ...cats.map(c => [c, c])].map(([v, l]) => `<button class="chip ${cat === v ? 'on' : ''}" data-c="${esc(v)}">${esc(l)} <b>${rowsFor(v).length}</b></button>`).join('');
    $('#tt', root).textContent = 'Daftar Siswa — ' + (cat || 'Semua'); $('#tn', root).textContent = n + ' siswa';
    $('#tb', root).innerHTML = rowsFor(cat).map(({ s, c, t }) => `<tr><td><a href="#/students/${s.id}" class="row gap" style="flex-wrap:nowrap;color:inherit">${avatar(s.name, 'sm')}<b>${esc(s.name)}</b></a></td><td>${c ? `${esc(c.name)}<br><small class="muted">${esc(c.coach || '')}</small>` : '-'}</td><td class="num">${t.H}</td><td class="num">${t.S + t.I}</td><td class="num">${t.A}</td><td class="num">${t.total ? Math.round(t.H / t.total * 100) + '%' : '-'}</td></tr>`).join('') || `<tr><td colspan="6">${empty('Tidak ada siswa')}</td></tr>`;
    paint();
  };
  draw();
  $('#cats', root).onclick = e => { const b = e.target.closest('[data-c]'); if (b) { cat = b.dataset.c; draw(); } };
  $('#xa', root).onclick = e => busy(e.currentTarget, () => toExcel(`rekap-absen-${ymd()}`, { 'Semua Siswa': xRows(''), ...Object.fromEntries(cats.map(k => ['Kelas ' + k, xRows(k)])), Riwayat: xHist('') }));
  $$('[data-x]', root).forEach(b => b.onclick = () => busy(b, () => toExcel(`absen-kelas-${b.dataset.x.toLowerCase()}-${ymd()}`, { ['Kelas ' + b.dataset.x]: xRows(b.dataset.x), Riwayat: xHist(b.dataset.x) })));
}
