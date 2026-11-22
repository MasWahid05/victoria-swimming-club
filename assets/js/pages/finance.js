import { S, list, add, update, remove } from '../data.js';
import { $, $$, esc, ic, paint, toast, busy, pageHead, empty, sel, fd, modal, confirmDlg, rp, ym, ymd, tglS, bulan, MONTHS, loadScript, LIB, waLink } from '../ui.js';
import { sortName, tariffOf, residentLabel } from '../logic.js';
import { newPdf, pdfHead, pdfTable, savePdf, toExcel, pdfSign } from '../export.js';
import { palette, chartDefaults } from './stats.js';

export default async function render(root, _p, ctx) {
  const [pays, students] = await Promise.all([list('payments'), list('students')]);
  const cats = S.settings.categories || [];
  let month = sessionStorage.getItem('sp_fin_month') || ym();
  const again = () => render(root, _p, ctx).then(paint);
  const draw = async () => {
    const mp = pays.filter(p => (p.month || p.date.slice(0, 7)) === month).sort((a, b) => b.date.localeCompare(a.date));
    const paid = mp.filter(p => p.status === 'Lunas');
    const total = paid.reduce((a, p) => a + (+p.amount || 0), 0);
    const byCat = cats.map(c => ({ c, sum: paid.filter(p => p.category === c).reduce((a, p) => a + (+p.amount || 0), 0), n: paid.filter(p => p.category === c).length }));
    const unpaid = students.filter(s => (s.status || 'Aktif') === 'Aktif' && !paid.some(p => p.studentId === s.id)).sort(sortName);
    const months = []; const [Y, M] = month.split('-').map(Number);
    for (let i = 5; i >= 0; i--) { const x = new Date(Y, M - 1 - i, 1); months.push(ym(x)); }
    root.innerHTML = pageHead('Laporan Keuangan', 'Ringkasan pendapatan per program dan performa bulanan', `
      <button class="btn ghost" id="xe">${ic('file-spreadsheet')} Export Excel</button><button class="btn ghost" id="xp">${ic('file-down')} Export PDF</button><button class="btn pri" id="ad">${ic('plus')} Tambah Pembayaran</button>`) + `
    <div class="row gap" style="margin-bottom:1rem"><button class="icon-btn" id="mp" aria-label="Bulan sebelumnya">${ic('chevron-left')}</button><input type="month" id="mm" value="${month}" style="width:auto"><button class="icon-btn" id="mn" aria-label="Bulan berikutnya">${ic('chevron-right')}</button></div>
    <div class="card" style="background:linear-gradient(135deg,var(--pri),#0e7490);color:#fff;border:0"><small style="opacity:.85;font-weight:600">Total Pendapatan ${bulan(month)}</small><div style="font-size:2rem;font-weight:800">${rp(total)}</div><small style="opacity:.85">${paid.length} transaksi lunas · ${mp.length - paid.length} belum lunas</small></div>
    <div class="stats" style="margin-top:1rem;grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${byCat.map(x => `<div class="stat"><small>Kelas ${esc(x.c)}</small><b style="font-size:1.25rem">${rp(x.sum)}</b><small>${x.n} pembayaran</small></div>`).join('')}</div>
    <div class="cols even"><div class="card"><h2>Pendapatan per Program</h2><div class="chart-box"><canvas id="f1" role="img" aria-label="Grafik pendapatan per program"></canvas></div></div>
    <div class="card"><h2>Tren 6 Bulan Terakhir</h2><div class="chart-box"><canvas id="f2" role="img" aria-label="Grafik tren pendapatan"></canvas></div></div></div>
    <div class="card" style="margin-top:1rem"><div class="card-h"><h2>Transaksi ${bulan(month)}</h2><span class="muted small">${mp.length} transaksi</span></div>
      ${mp.length ? `<div class="tblw"><table class="tbl"><thead><tr><th>Tanggal</th><th>Siswa</th><th>Keterangan</th><th class="num">Jumlah</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${mp.map(p => `<tr><td>${tglS(p.date)}</td><td><b>${esc(p.studentName)}</b><br><small class="muted">${esc(p.category)} · ${esc(p.method || '')}</small></td><td>${esc(p.note || '')}</td><td class="num"><b>${rp(p.amount)}</b></td><td><span class="badge ${p.status === 'Lunas' ? 'ok' : 'warn'}">${esc(p.status)}</span></td>
        <td style="white-space:nowrap"><button class="icon-btn" data-k="${p.id}" title="Kwitansi PDF" aria-label="Kwitansi">${ic('receipt')}</button><button class="icon-btn" data-e="${p.id}" title="Edit" aria-label="Edit">${ic('pencil')}</button><button class="icon-btn" data-d="${p.id}" title="Hapus" aria-label="Hapus">${ic('trash-2')}</button></td></tr>`).join('')}</tbody></table></div>` : empty('Belum ada transaksi bulan ini', 'wallet')}
    </div>
    <div class="card"><div class="card-h"><h2>Belum bayar ${bulan(month)}</h2><span class="badge warn">${unpaid.length} siswa</span></div>
      ${unpaid.length ? `<div class="list two">${unpaid.map(s => `<div class="item"><div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${esc(s.category || '')} · ${residentLabel(s)} · tarif ${rp(tariffOf(s, S.settings))}</div></div>
        ${s.parentPhone ? `<a class="icon-btn" title="Ingatkan via WA" aria-label="Ingatkan via WA" target="_blank" rel="noopener" href="${waLink(s.parentPhone, `Assalamu'alaikum Bapak/Ibu ${s.parentName || ''}. Kami mengingatkan pembayaran latihan renang *${s.name}* untuk bulan ${bulan(month)} sebesar ${rp(tariffOf(s, S.settings))}.${S.settings.bank && S.settings.bank.number ? `\n\nTransfer ke ${S.settings.bank.name} ${S.settings.bank.number} a.n. ${S.settings.bank.holder}.` : ''}\n\nTerima kasih 🙏 — ${S.settings.name}`)}">${ic('message-circle')}</a>` : ''}
        <button class="btn soft sm" data-pay="${s.id}">${ic('plus')} Catat</button></div>`).join('')}</div>` : '<p class="muted">Semua siswa aktif sudah membayar 🎉</p>'}</div>`;
    paint();
    $('#mm', root).onchange = e => { month = e.target.value || ym(); sessionStorage.setItem('sp_fin_month', month); draw(); };
    const shift = n => { const [y, m] = month.split('-').map(Number); month = ym(new Date(y, m - 1 + n, 1)); sessionStorage.setItem('sp_fin_month', month); draw(); };
    $('#mp', root).onclick = () => shift(-1); $('#mn', root).onclick = () => shift(1);
    $('#ad', root).onclick = () => payForm(null, students, month, again);
    $$('[data-pay]', root).forEach(b => b.onclick = () => payForm({ studentId: b.dataset.pay }, students, month, again));
    $$('[data-e]', root).forEach(b => b.onclick = () => payForm(pays.find(p => p.id === b.dataset.e), students, month, again));
    $$('[data-d]', root).forEach(b => b.onclick = async () => { if (await confirmDlg('Hapus transaksi ini?')) busy(b, async () => { await remove('payments', b.dataset.d); toast('Transaksi dihapus'); again(); }); });
    $$('[data-k]', root).forEach(b => b.onclick = () => busy(b, () => receipt(pays.find(p => p.id === b.dataset.k))));
    const rows = mp.map(p => ({ Tanggal: p.date, Siswa: p.studentName, Program: p.category, Keterangan: p.note || '', Metode: p.method || '', Status: p.status, Jumlah: +p.amount || 0 }));
    $('#xe', root).onclick = e => busy(e.currentTarget, () => toExcel(`keuangan-${month}`, { ['Transaksi ' + month]: rows, Ringkasan: byCat.map(x => ({ Program: x.c, Pembayaran: x.n, Total: x.sum })).concat([{ Program: 'TOTAL', Pembayaran: paid.length, Total: total }]), 'Belum Bayar': unpaid.map(s => ({ Siswa: s.name, Program: s.category, 'No. WA': s.parentPhone || '' })) }));
    $('#xp', root).onclick = e => busy(e.currentTarget, async () => {
      const doc = await newPdf(); let y = pdfHead(doc, 'Laporan Keuangan ' + bulan(month), `Total pendapatan (lunas): ${rp(total)}`);
      y = pdfTable(doc, y, ['Program', 'Pembayaran', 'Total'], byCat.map(x => [x.c, x.n, rp(x.sum)]).concat([['TOTAL', paid.length, rp(total)]]), { columnStyles: { 2: { halign: 'right' } } });
      y = pdfTable(doc, y, ['Tanggal', 'Siswa', 'Program', 'Keterangan', 'Status', 'Jumlah'], mp.map(p => [tglS(p.date), p.studentName, p.category, p.note || '', p.status, rp(p.amount)]), { columnStyles: { 5: { halign: 'right' } } });
      savePdf(doc, 'keuangan-' + month);
    });
    await loadScript(LIB.chart); chartDefaults(); const C = window.Chart;
    new C($('#f1', root), { type: 'bar', data: { labels: cats, datasets: [{ data: byCat.map(x => x.sum), backgroundColor: palette, borderRadius: 8, maxBarThickness: 46 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => rp(c.raw) } } }, scales: { y: { ticks: { callback: v => (v / 1000) + 'rb' } }, x: { grid: { display: false } } } } });
    new C($('#f2', root), { type: 'bar', data: { labels: months.map(m => MONTHS[+m.slice(5) - 1].slice(0, 3) + ' ' + m.slice(2, 4)), datasets: cats.map((c, i) => ({ label: 'Kelas ' + c, data: months.map(m => pays.filter(p => (p.month || p.date.slice(0, 7)) === m && p.status === 'Lunas' && p.category === c).reduce((a, p) => a + (+p.amount || 0), 0)), backgroundColor: palette[i], borderRadius: 4 })) }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => c.dataset.label + ': ' + rp(c.raw) } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { callback: v => (v / 1000) + 'rb' } } } } });
  };
  await draw();
}

function payForm(p, students, month, done) {
  const editing = p && p.id;
  const v = { date: ymd(), month, studentId: '', amount: '', method: 'Tunai', status: 'Lunas', note: 'SPP ' + bulan(month), ...(p || {}) };
  const tariff = id => { const s = students.find(x => x.id === id); return s ? tariffOf(s, S.settings) || '' : ''; };
  if (!v.amount && v.studentId) v.amount = tariff(v.studentId);
  const m = modal({
    title: editing ? 'Edit Pembayaran' : 'Tambah Pembayaran', body: `<form id="pf" class="form grid2">
    <label class="f full"><span>Siswa *</span>${sel('studentId', [['', 'Pilih siswa…'], ...[...students].sort(sortName).map(s => [s.id, `${s.name} (${s.category || '-'})`])], v.studentId, 'required')}</label>
    <label class="f"><span>Tanggal bayar</span><input type="date" name="date" required value="${esc(v.date)}"></label>
    <label class="f"><span>Untuk bulan</span><input type="month" name="month" required value="${esc(v.month)}"></label>
    <label class="f"><span>Jumlah (Rp) *</span><input type="number" name="amount" min="0" step="1000" required value="${esc(v.amount)}"></label>
    <label class="f"><span>Metode</span>${sel('method', ['Tunai', 'Transfer', 'QRIS', 'Lainnya'], v.method)}</label>
    <label class="f"><span>Status</span>${sel('status', ['Lunas', 'Belum Lunas'], v.status)}</label>
    <label class="f"><span>Keterangan</span><input name="note" value="${esc(v.note)}"></label></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ps">${ic('check')} Simpan</button>`
  });
  const f = $('#pf', m.el);
  f.studentId.onchange = () => { if (!editing) f.amount.value = tariff(f.studentId.value); };
  f.month.onchange = () => { if (/^SPP /.test(f.note.value)) f.note.value = 'SPP ' + bulan(f.month.value); };
  $('#ps', m.el).onclick = e => {
    if (!f.reportValidity()) return;
    const d = fd(f); const s = students.find(x => x.id === d.studentId);
    const data = { ...d, amount: +d.amount, studentName: s.name, category: s.category || '', resident: !!s.resident };
    busy(e.currentTarget, async () => { if (editing) await update('payments', p.id, data); else await add('payments', { ...data, createdAt: new Date().toISOString() }); m.close(); toast('Pembayaran disimpan'); done(); });
  };
}

async function receipt(p) {
  const doc = await newPdf(); const st = S.settings;
  let y = pdfHead(doc, 'KWITANSI PEMBAYARAN', `No. KW/${p.date.replace(/-/g, '')}/${p.id.slice(-5).toUpperCase()}`);
  y = pdfTable(doc, y, ['Keterangan', ''], [['Telah diterima dari', `Orang tua / wali ${p.studentName}`], ['Program', p.category], ['Untuk pembayaran', p.note || ('SPP ' + bulan(p.month || p.date.slice(0, 7)))], ['Tanggal', tglS(p.date)], ['Metode', p.method || '-'], ['Status', p.status], ['Jumlah', rp(p.amount)]], { theme: 'plain', showHead: 'never', columnStyles: { 0: { fontStyle: 'bold', cellWidth: 55 } } });
  doc.setFontSize(10); doc.setFont('helvetica', 'italic'); doc.text(`Terbilang: ${terbilang(+p.amount)} rupiah`, 14, y); y += 14;
  pdfSign(doc, y, [{ title: 'Penerima,', img: st.signatures && st.signatures.management, name: (st.signatures && st.signatures.managementName) || st.name }]);
  savePdf(doc, `kwitansi-${p.studentName.toLowerCase().replace(/\s+/g, '-')}-${p.date}`);
}
export function terbilang(n) {
  const a = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  n = Math.floor(Math.abs(n));
  if (n < 12) return a[n]; if (n < 20) return terbilang(n - 10) + ' belas'; if (n < 100) return (terbilang(Math.floor(n / 10)) + ' puluh ' + terbilang(n % 10)).trim();
  if (n < 200) return ('seratus ' + terbilang(n - 100)).trim(); if (n < 1000) return (terbilang(Math.floor(n / 100)) + ' ratus ' + terbilang(n % 100)).trim();
  if (n < 2000) return ('seribu ' + terbilang(n - 1000)).trim(); if (n < 1e6) return (terbilang(Math.floor(n / 1000)) + ' ribu ' + terbilang(n % 1000)).trim();
  if (n < 1e9) return (terbilang(Math.floor(n / 1e6)) + ' juta ' + terbilang(n % 1e6)).trim();
  return (terbilang(Math.floor(n / 1e9)) + ' miliar ' + terbilang(n % 1e9)).trim();
}
