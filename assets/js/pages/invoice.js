import { S, list, saveSettings, isAdmin } from '../data.js?v=20261128g';
import { $, $$, esc, ic, paint, toast, busy, pageHead, empty, rp, ymd, ym, tgl, tglS, bulan, DAYS } from '../ui.js?v=20261128g';
import { newPdf, pdfHead, pdfTable, savePdf, pdfSign } from '../export.js?v=20261128g';
import { terbilang } from './finance.js?v=20261128g';

export default async function (root) {
  const [classes, students, att] = await Promise.all([list('classes'), list('students'), list('attendance')]);
  const inv = S.settings.invoice || {}; const sig = S.settings.signatures || {};
  let pref = {}; try { pref = JSON.parse(localStorage.getItem('sp_invoice_pref') || '{}'); } catch { }
  const d = new Date(); const first = ym(d) + '-01';
  const v = { no: `INV/${ym().replace('-', '')}/${String(Math.floor(Math.random() * 900) + 100)}`, date: ymd(), to: pref.to || inv.to || '', subject: '', coach: pref.coach || S.profile.name, period: '', bank: pref.bank || inv.bank || '', number: pref.number || inv.number || '', holder: pref.holder || inv.holder || S.profile.name, from: first, until: ymd() };
  const fees = {}; const picked = new Set();
  const mine = classes.filter(c => isAdmin() || !c.coach || c.coach.toLowerCase().includes(S.profile.name.toLowerCase().split(' ')[0]));
  const list_ = mine.length ? mine : classes;

  root.innerHTML = pageHead('Invoice Honor Pelatih', 'Pilih kelas yang sudah selesai, isi tarif per siswa — total dihitung otomatis lalu dibuat PDF.') + `
  <form id="vf" class="card form grid2" onsubmit="return false">
    <label class="f"><span>No. Invoice</span><input name="no" value="${esc(v.no)}"></label>
    <label class="f"><span>Tanggal</span><input type="date" name="date" value="${esc(v.date)}"></label>
    <label class="f"><span>Kepada (Management)</span><input name="to" value="${esc(v.to)}" placeholder="Management Kolam Renang …"></label>
    <label class="f"><span>Perihal (kosong = otomatis)</span><input name="subject" placeholder="Honor Pelatih Kelas …"></label>
    <label class="f"><span>Nama Pelatih</span><input name="coach" value="${esc(v.coach)}"></label>
    <label class="f"><span>Periode (kosong = otomatis)</span><input name="period" placeholder="${bulan(ym())}"></label>
    <label class="f"><span>Bank</span><input name="bank" value="${esc(v.bank)}" placeholder="BCA / BRI / Mandiri"></label>
    <label class="f"><span>No. Rekening</span><input name="number" inputmode="numeric" value="${esc(v.number)}"></label>
    <label class="f"><span>Atas Nama</span><input name="holder" value="${esc(v.holder)}"></label>
    <div class="grid2"><label class="f"><span>Kelas dari tanggal</span><input type="date" name="from" value="${v.from}"></label><label class="f"><span>Sampai tanggal</span><input type="date" name="until" value="${v.until}"></label></div>
  </form>
  <div id="cl" class="list" style="margin-top:1rem"></div>
  <div class="card" style="margin-top:1rem;position:sticky;bottom:84px;z-index:5"><div class="row-between"><div><small class="muted">Total Tagihan (<span id="tc">0</span> kelas)</small><div style="font-size:1.5rem;font-weight:800" id="tt">Rp 0</div></div><button class="btn pri" id="mk">${ic('file-down')} Buat PDF Invoice</button></div></div>`;
  const f = $('#vf', root);
  const calc = () => {
    const from = f.from.value, until = f.until.value;
    return list_.map(c => {
      const sess = att.filter(a => a.classId === c.id && a.date >= from && a.date <= until);
      const ids = new Set(sess.flatMap(a => Object.keys(a.records || {})));
      const n = students.filter(s => s.classId === c.id && (s.status || 'Aktif') === 'Aktif').length || ids.size;
      const hadir = sess.reduce((a, x) => a + Object.values(x.records || {}).filter(r => r === 'H').length, 0);
      const total = (c.sessionDates || []).filter(x => x >= from && x <= until).length || c.totalSessions || 0;
      const done = sess.length; const finished = c.status === 'Selesai' || (total && done >= total);
      const fee = fees[c.id] ?? (+inv.fee || 150000);
      return { c, n, hadir, done, total, finished, fee, sub: fee * n };
    });
  };
  const draw = () => {
    const rows = calc();
    $('#cl', root).innerHTML = rows.length ? rows.map(r => `<div class="card" style="padding:.9rem"><div class="row gap" style="flex-wrap:nowrap;align-items:flex-start"><input type="checkbox" data-pick="${r.c.id}" ${picked.has(r.c.id) ? 'checked' : ''} aria-label="Pilih ${esc(r.c.name)}" style="margin-top:4px">
      <div style="flex:1;min-width:0"><b>${esc(r.c.name)}</b> <span class="badge ${r.finished ? 'ok' : 'pri'}">${r.finished ? 'Selesai' : 'Berjalan'}</span><div class="muted small">${DAYS[r.c.day]} ${esc(r.c.start)} · ${r.done}/${r.total} sesi · ${r.n} siswa · ${r.hadir} kehadiran</div>
      <div class="row gap" style="margin-top:.5rem"><label class="f" style="flex:1;min-width:140px"><span>Fee / siswa (Rp)</span><input type="number" min="0" step="5000" data-fee="${r.c.id}" value="${r.fee}"></label><div style="text-align:right"><small class="muted">Subtotal</small><div class="bold">${rp(r.sub)}</div></div></div></div></div></div>`).join('') : `<div class="card">${empty('Belum ada kelas', 'calendar-x')}</div>`;
    const sel_ = rows.filter(r => picked.has(r.c.id));
    $('#tc', root).textContent = sel_.length; $('#tt', root).textContent = rp(sel_.reduce((a, r) => a + r.sub, 0));
    paint();
  };
  // pilih otomatis kelas yang sudah selesai
  calc().filter(r => r.finished).forEach(r => picked.add(r.c.id));
  draw();
  f.from.onchange = draw; f.until.onchange = draw;
  $('#cl', root).addEventListener('change', e => { const p = e.target.dataset.pick; if (p) { e.target.checked ? picked.add(p) : picked.delete(p); draw(); } });
  $('#cl', root).addEventListener('input', e => { const id = e.target.dataset.fee; if (id) { fees[id] = +e.target.value || 0; const rows = calc().filter(r => picked.has(r.c.id)); $('#tt', root).textContent = rp(rows.reduce((a, r) => a + r.sub, 0)); } });
  $('#cl', root).addEventListener('focusout', e => { if (e.target.dataset.fee) draw(); });
  $('#mk', root).onclick = e => {
    const rows = calc().filter(r => picked.has(r.c.id));
    if (!rows.length) return toast('Centang minimal satu kelas', 'err');
    const x = Object.fromEntries(new FormData(f));
    try { localStorage.setItem('sp_invoice_pref', JSON.stringify({ to: x.to, coach: x.coach, bank: x.bank, number: x.number, holder: x.holder })); } catch { }
    busy(e.currentTarget, async () => {
      if (isAdmin()) await saveSettings({ invoice: { to: x.to, bank: x.bank, number: x.number, holder: x.holder, fee: rows[0].fee } }).catch(() => { });
      const total = rows.reduce((a, r) => a + r.sub, 0);
      const subject = x.subject || `Honor Pelatih Kelas ${rows.map(r => r.c.name).join(', ')}`;
      const period = x.period || `${tglS(x.from)} – ${tglS(x.until)}`;
      const doc = await newPdf(); const W = doc.internal.pageSize.getWidth();
      let y = pdfHead(doc, 'INVOICE', `No. ${x.no}`);
      doc.setFontSize(10); doc.setFont('helvetica', 'normal');
      const meta = [['Tanggal', tgl(x.date)], ['Kepada', x.to || '-'], ['Perihal', subject], ['Pelatih', x.coach], ['Periode', period]];
      meta.forEach(([k, val]) => { doc.setFont('helvetica', 'bold'); doc.text(k, 14, y); doc.setFont('helvetica', 'normal'); const lines = doc.splitTextToSize(': ' + val, W - 60); doc.text(lines, 44, y); y += 5.5 * lines.length; });
      y += 3;
      y = pdfTable(doc, y, ['No', 'Kelas', 'Sesi', 'Siswa', 'Fee/Siswa', 'Subtotal'], rows.map((r, i) => [i + 1, `${r.c.name}\n${DAYS[r.c.day]} ${r.c.start}`, `${r.done}/${r.total}`, r.n, rp(r.fee), rp(r.sub)]).concat([[{ content: 'TOTAL', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold' } }, { content: rp(total), styles: { fontStyle: 'bold' } }]]), { columnStyles: { 4: { halign: 'right' }, 5: { halign: 'right' } } });
      doc.setFont('helvetica', 'italic'); doc.text(doc.splitTextToSize(`Terbilang: ${terbilang(total)} rupiah`, W - 28), 14, y); y += 9;
      if (x.number) { doc.setFont('helvetica', 'normal'); doc.text(`Mohon ditransfer ke: ${x.bank} ${x.number} a.n. ${x.holder}`, 14, y); y += 12; }
      pdfSign(doc, y, [{ title: 'Pelatih,', img: S.profile.signature || sig.coach, name: x.coach }, { title: 'Mengetahui, Management', img: sig.management, name: sig.managementName || '' }]);
      savePdf(doc, `invoice-${x.no.replace(/\//g, '-')}`);
    });
  };
}
