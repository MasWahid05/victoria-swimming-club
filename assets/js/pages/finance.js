import { S, list, add, update, remove } from '../data.js?v=20261227p';
import { $, $$, esc, ic, paint, toast, busy, pageHead, empty, sel, fd, modal, confirmDlg, rp, ym, ymd, tglS, bulan, MONTHS, waLink, avatar, bar } from '../ui.js?v=20261227p';
import { sortName, tariffOf, residentLabel, ditagih } from '../logic.js?v=20261227p';
import { newPdf, pdfHead, pdfTable, savePdf, toExcel, pdfSign } from '../export.js?v=20261227p';

// KEUANGAN — satu daftar tagihan per bulan. Ketuk "Lunas", selesai.
export default async function render(root) {
  const [pays, students, classes] = await Promise.all([list('payments'), list('students'), list('classes')]);
  let month = (() => { try { return sessionStorage.getItem('sp_fin_month') || ym(); } catch { return ym(); } })();
  const cls = id => (classes.find(c => c.id === id) || {}).name || 'Belum ada kelas';
  const again = () => render(root).then(paint);
  const draw = () => {
    const mp = pays.filter(p => (p.month || String(p.date).slice(0, 7)) === month);
    const paidOf = sid => mp.find(p => p.studentId === sid && p.status === 'Lunas');
    const roster = students.filter(s => ditagih(s, classes.find(c => c.id === s.classId), month) || mp.some(p => p.studentId === s.id));
    const rows = roster.map(s => ({ s, p: paidOf(s.id), t: tariffOf(s, S.settings) })).sort((a, b) => (!!a.p - !!b.p) || sortName(a.s, b.s));
    const got = mp.filter(p => p.status === 'Lunas').reduce((a, p) => a + (+p.amount || 0), 0);
    const owe = rows.filter(r => !r.p).reduce((a, r) => a + r.t, 0);
    const nPaid = rows.filter(r => r.p).length;
    const pct = rows.length ? Math.round(nPaid / rows.length * 100) : 0;
    const unpaid = rows.filter(r => !r.p);
    root.innerHTML = pageHead('Keuangan', 'Tagihan dibuat otomatis untuk setiap siswa aktif sesuai tarif penghuni / non-penghuni.', `<button class="btn ghost" id="xe">${ic('file-spreadsheet')} Excel</button><a class="btn ghost" href="#/dokumen/iuran">${ic('file-down')} Invoice Iuran</a><a class="btn ghost" href="#/dokumen/honor">${ic('receipt')} Invoice Honor</a>`) + `
    <div class="row gap" style="margin-bottom:1rem;flex-wrap:nowrap"><button class="icon-btn" id="mp" aria-label="Bulan sebelumnya">${ic('chevron-left')}</button><div style="flex:1;text-align:center"><b style="font-size:1.15rem">${bulan(month)}</b></div><button class="icon-btn" id="mn" aria-label="Bulan berikutnya">${ic('chevron-right')}</button></div>
    <div class="stats" style="grid-template-columns:1fr 1fr">
      <div class="stat"><span class="si ok">${ic('circle-check')}</span><b style="font-size:1.3rem">${rp(got)}</b><small>Terkumpul · ${nPaid} siswa</small></div>
      <div class="stat"><span class="si bad">${ic('clock')}</span><b style="font-size:1.3rem">${rp(owe)}</b><small>Belum bayar · ${unpaid.length} siswa</small></div>
    </div>
    ${bar(pct, pct === 100 ? 'ok' : '')}<p class="muted small" style="margin:.3rem 0 1rem">${pct}% siswa sudah membayar</p>
    ${unpaid.length ? `<button class="btn soft block" id="remind" style="margin-bottom:1rem">${ic('message-circle')} Ingatkan ${unpaid.length} siswa yang belum bayar</button>` : rows.length ? `<div class="note ok" style="margin-bottom:1rem">${ic('party-popper')}<div>Semua siswa sudah membayar bulan ini 🎉</div></div>` : ''}
    ${rows.length ? `<div class="list">${rows.map(({ s, p, t }) => `<div class="item">${avatar(s.name, 'sm')}<div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${esc(cls(s.classId))} · ${residentLabel(s)} · ${rp(p ? p.amount : t)}</div>${p ? `<div class="s" style="color:var(--ok)">Lunas ${tglS(p.date)} · ${esc(p.method || '')}</div>` : ''}</div>
      ${p ? `<button class="icon-btn" data-k="${p.id}" title="Kwitansi PDF" aria-label="Kwitansi ${esc(s.name)}">${ic('receipt')}</button><button class="icon-btn" data-u="${p.id}" title="Batalkan" aria-label="Batalkan pembayaran ${esc(s.name)}">${ic('undo-2')}</button>`
        : `${s.parentPhone ? `<a class="icon-btn" target="_blank" rel="noopener" href="${waLink(s.parentPhone, remindText(s, t, month))}" title="Ingatkan via WA" aria-label="Ingatkan ${esc(s.name)}">${ic('message-circle')}</a>` : ''}<button class="btn pri sm" data-pay="${s.id}">${ic('check')} Lunas</button>`}</div>`).join('')}</div>`
      : `<div class="card">${empty('Belum ada siswa aktif.', 'users')}</div>`}`;
    paint();
    const shift = n => { const [y, m] = month.split('-').map(Number); month = ym(new Date(y, m - 1 + n, 1)); try { sessionStorage.setItem('sp_fin_month', month); } catch { } draw(); };
    $('#mp', root).onclick = () => shift(-1); $('#mn', root).onclick = () => shift(1);
    $$('[data-pay]', root).forEach(b => b.onclick = () => { const s = students.find(x => x.id === b.dataset.pay); markPaid(s, tariffOf(s, S.settings), month, again); });
    $$('[data-k]', root).forEach(b => b.onclick = () => busy(b, () => receipt(pays.find(p => p.id === b.dataset.k))));
    $$('[data-u]', root).forEach(b => b.onclick = async () => { const p = pays.find(x => x.id === b.dataset.u); if (await confirmDlg(`Batalkan pembayaran ${p.studentName} (${rp(p.amount)})?`, 'Batalkan')) busy(b, async () => { await remove('payments', p.id); toast('Pembayaran dibatalkan'); again(); }); });
    const rm = $('#remind', root);
    if (rm) rm.onclick = () => modal({ title: 'Ingatkan pembayaran', body: `<p class="muted small">Ketuk satu per satu — WhatsApp terbuka dengan pesan siap kirim.</p><div class="list">${unpaid.map(({ s, t }) => `<div class="item"><div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${esc(s.parentName || '')} · ${rp(t)}</div></div>${s.parentPhone ? `<a class="btn wa sm" target="_blank" rel="noopener" href="${waLink(s.parentPhone, remindText(s, t, month))}">${ic('send')} Kirim</a>` : '<span class="muted small">tanpa nomor</span>'}</div>`).join('')}</div>` });
    $('#xe', root).onclick = e => busy(e.currentTarget, () => toExcel(`tagihan-${month}`, { ['Tagihan ' + month]: rows.map(({ s, p, t }) => ({ Siswa: s.name, Kelas: cls(s.classId), Kategori: s.category || '', Status: residentLabel(s), Tarif: t, Pembayaran: p ? 'Lunas' : 'Belum', Tanggal: p ? p.date : '', Metode: p ? p.method : '', Jumlah: p ? +p.amount : 0 })) }));
  };
  draw();
}

const remindText = (s, t, month) => {
  const b = S.settings.bank || {};
  return `Assalamu'alaikum Bapak/Ibu ${s.parentName || ''} 🙏\nKami mengingatkan biaya les renang *${s.name}* bulan ${bulan(month)} sebesar *${rp(t)}* (${residentLabel(s).toLowerCase()}, kelas ${s.category}).${b.number ? `\n\nTransfer ke ${b.name} ${b.number} a.n. ${b.holder}.` : ''}\n\nTerima kasih — ${S.settings.name}`;
};

function markPaid(s, t, month, done) {
  const m = modal({
    title: `Lunas — ${s.name}`, body: `<form id="pf" class="form">
    <label class="f"><span>Jumlah</span><input type="number" name="amount" min="0" step="5000" value="${t}" required></label>
    <div><span class="f"><span>Dibayar dengan</span></span><div class="chipset" id="mt" style="margin-top:.35rem">${['Tunai', 'Transfer', 'QRIS'].map((x, i) => `<button type="button" class="${i === 0 ? 'on' : ''}" data-m="${x}">${x}</button>`).join('')}</div></div>
    <label class="f"><span>Tanggal bayar</span><input type="date" name="date" value="${ymd()}" required></label></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ok">${ic('check')} Simpan Lunas</button>`
  });
  let method = 'Tunai';
  $('#mt', m.el).onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; method = b.dataset.m; $$('#mt button', m.el).forEach(x => x.classList.toggle('on', x === b)); };
  $('#ok', m.el).onclick = e => {
    const f = $('#pf', m.el); if (!f.reportValidity()) return; const v = fd(f);
    busy(e.currentTarget, async () => {
      await add('payments', { date: v.date, month, studentId: s.id, studentName: s.name, category: s.category || '', resident: !!s.resident, amount: +v.amount, method, status: 'Lunas', note: 'SPP ' + bulan(month), createdAt: new Date().toISOString() });
      m.close(); toast(`${s.name} lunas ${bulan(month)}`); done();
    });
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
