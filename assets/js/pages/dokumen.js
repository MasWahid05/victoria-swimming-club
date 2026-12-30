// DOKUMEN — laporan siklus (Management), raport siswa (orang tua), invoice honor pelatih & invoice iuran.
// Semua dibuat otomatis dari absen & foto tiap pertemuan, evaluasi siklus (materi, bintang), kurikulum, dan keuangan.
import { S, list, update, sekaligus, saveSettings, isAdmin, role } from '../data.js?v=20261230f';
import { $, $$, esc, ic, paint, toast, busy, pageHead, empty, sel, confirmDlg, rp, ym, ymd, tgl, tglS, bulan, DAYS, waLink, avatar } from '../ui.js?v=20261230f';
import { timeSort, tampilOrtu, pesertaSiklus, ditagih, namaPelatih, cyclesOf, docOf, starOf, sortName, tariffOf, residentLabel, cycleNow, byOrder } from '../logic.js?v=20261230f';
import { newPdf, imgFmt } from '../export.js?v=20261230f';
import { terbilang } from './finance.js?v=20261230f';

const BLUE = [3, 105, 161], BLUE2 = [2, 132, 199], LIGHT = [236, 246, 253], INK = [15, 27, 45], MUT = [100, 116, 139], OK = [22, 163, 74], BAD = [220, 38, 38];
const POTONGAN = 100000; // honor pelatih per siswa = tarif PENGHUNI − potongan, sama untuk semua siswa; selisih tarif non-penghuni masuk Management
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const ST_LABEL = { H: 'Hadir', S: 'Sakit', I: 'Izin', A: 'Tidak hadir' };
const clubName = () => (S.settings && S.settings.name) || 'Victoria Swimming Club';
const coachSig = () => (role() !== 'parent' && S.profile.signature) || (S.settings.signatures || {}).coach || '';
const mgmt = () => S.settings.signatures || {};

const cycleLabel = cy => `Siklus ${cy.k} · ${tglS(cy.from)}${cy.until !== cy.from ? ' – ' + tglS(cy.until) : ''} · ${cy.reps.length}/${cy.per} sesi${cy.done ? '' : ' (berjalan)'}`;
// status kehadiran siswa di satu sesi
export const statusOf = (sid, r, att) => { const a = att.find(x => x.classId === r.classId && x.date === r.date); const v = a && a.records && a.records[sid]; return v || ((r.presentIds || []).includes(sid) ? 'H' : ''); };
// siswa yang tercatat di siklus (absen + hadir), cadangan: anggota kelas sekarang
export function cycleStudents(c, cy, att, students) {
  const ids = new Set();
  cy.reps.forEach(r => { (r.presentIds || []).forEach(i => ids.add(i)); const a = att.find(x => x.classId === c.id && x.date === r.date); if (a) Object.keys(a.records || {}).forEach(i => ids.add(i)); });
  const got = students.filter(s => ids.has(s.id));
  return (got.length ? got : pesertaSiklus(c, cy.k, students)).sort(sortName);
}
const cycleAt = (s, date) => { if (!s.cycle) return 0; const a = new Date(s.cycleAt || date), b = new Date(date); return Math.max(1, +s.cycle + (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0)); };

// ================= HALAMAN =================
export default async function render(root, [tab0, cid0, k0]) {
  if (tab0 === 'honor') { location.replace('#/invoice'); return; }
  if (cid0) try { sessionStorage.setItem('sp_dok_pick', JSON.stringify({ cid: cid0, k: +k0 || 0 })); } catch { }
  const [classes, reports, att, students, levels] = await Promise.all([list('classes'), list('reports'), list('attendance'), list('students'), list('levels')]);
  const admin = isAdmin();
  const TABS = [['siklus', '1. Laporan Management', 'file-text'], ['raport', '2. Raport Siswa', 'graduation-cap'], ['honor', '3. Invoice', 'receipt'], ...(admin ? [['iuran', 'Iuran Orang Tua', 'wallet']] : [])];
  const tab = TABS.some(t => t[0] === tab0) ? tab0 : 'siklus';
  root.innerHTML = pageHead('Dokumen', 'Terisi otomatis dari absen dan evaluasi siklus. Dokumen terbuka setelah semua absen dan evaluasinya terisi.') +
    `<div class="tabs" role="tablist" style="flex-wrap:wrap">${TABS.map(([k, l, i]) => `<a role="tab" href="#/${k === 'honor' ? 'invoice' : 'dokumen/' + k}" class="${tab === k ? 'on' : ''}">${ic(i)} ${l}</a>`).join('')}</div><div id="db" style="margin-top:1rem"></div>`;
  // salin tanda tangan pemilik ke pengaturan klub (sekali saja) supaya raport di akun orang tua ikut bertanda tangan
  if (admin && S.profile.signature && !(S.settings.signatures || {}).coach) await saveSettings({ signatures: { ...mgmt(), coach: S.profile.signature, coachName: S.profile.name } }).catch(() => { });
  if (!coachSig()) $('#db', root).insertAdjacentHTML('beforebegin', `<div class="note warn" style="margin-top:1rem">${ic('pen-line')}<div style="flex:1"><b>Tanda tangan Anda belum disimpan</b><p class="small" style="margin:.2rem 0 .6rem">Simpan sekali saja, lalu otomatis muncul di laporan, raport, dan invoice.</p><a class="btn pri sm" href="#/settings/ttd">Tambah tanda tangan</a></div></div>`);
  const box = $('#db', root);
  const ctx = { classes, reports, att, students, levels };
  if (tab === 'siklus') tabSiklus(box, ctx);
  if (tab === 'raport') tabRaport(box, ctx);
  if (tab === 'iuran') tabIuran(box, ctx);
  paint();
}

// pemilih kelas + siklus yang dipakai bersama
function pickers(box, ctx, onChange, key) {
  const doneOf = c => cyclesOf(c, ctx.reports).filter(x => x.siap);
  const withRep = ctx.classes.filter(c => doneOf(c).length);
  if (!withRep.length) { box.innerHTML = lockedCard(ctx); return null; }
  let saved = {}; try { saved = JSON.parse(sessionStorage.getItem('sp_dok_pick') || '{}'); } catch { }
  const st = { cid: withRep.some(c => c.id === saved.cid) ? saved.cid : withRep[0].id, k: saved.k || 0 };
  box.innerHTML = `<div class="card form grid2"><label class="f"><span>Kelas</span>${sel('c', withRep.map(c => [c.id, `${c.name} · ${DAYS[c.day]} ${c.start}`]), st.cid, 'id="pc"')}</label><label class="f"><span>Siklus</span><select id="pk"></select></label></div><div id="${key}" style="margin-top:1rem"></div>`;
  const fillK = () => {
    const c = ctx.classes.find(x => x.id === st.cid); const cys = doneOf(c);
    if (!cys.some(x => x.k === +st.k)) st.k = cys[cys.length - 1].k;
    $('#pk', box).innerHTML = cys.map(cy => `<option value="${cy.k}" ${cy.k === +st.k ? 'selected' : ''}>${esc(cycleLabel(cy))}</option>`).join('');
    try { sessionStorage.setItem('sp_dok_pick', JSON.stringify(st)); } catch { }
    onChange(c, cys.find(x => x.k === +st.k), $('#' + key, box));
  };
  $('#pc', box).onchange = e => { st.cid = e.target.value; st.k = 0; fillK(); };
  $('#pk', box).onchange = e => { st.k = +e.target.value; fillK(); };
  fillK();
  return st;
}

// semua kelas masih berjalan → tunjukkan kurang berapa pertemuan lagi
const lockedCard = ctx => { const run = ctx.classes.filter(c => c.status !== 'Selesai').map(c => { const cys = cyclesOf(c, ctx.reports); return { c, cy: cys.find(x => x.done && !x.siap) || cys.pop() }; }).filter(x => x.cy);
  return `<div class="card">${empty('Belum ada siklus yang lengkap. Isi absen tiap pertemuan di Jadwal. Setelah semua absen terisi, isi evaluasi siklusnya, lalu laporan management, raport, dan invoice terbuka.', 'lock')}${run.map(({ c, cy }) => `<div class="row-between small" style="padding:.35rem 0"><span>${esc(c.name)}</span>${cy.done ? `<a class="btn pri sm" href="#/evaluasi/${c.id}/${cy.k}">Isi evaluasi siklus ${cy.k}</a>` : `<b>${cy.reps.length}/${cy.per} pertemuan</b>`}</div>`).join('')}</div>`; };
// catat bahwa dokumen siklus sudah dibuat, supaya Beranda tahu langkah berikutnya
async function markDoc(c, k, key) {
  const docs = { ...(c.docs || {}), ['s' + k]: { ...docOf(c, k), [key]: ymd() } };
  try { await update('classes', c.id, { docs }); c.docs = docs; } catch (e) { console.warn(e); }
}

// ================= 1. LAPORAN SIKLUS (Management) =================
function tabSiklus(box, ctx) {
  pickers(box, ctx, (c, cy, out) => {
    const studs = cycleStudents(c, cy, ctx.att, ctx.students);
    const hadir = cy.reps.reduce((t, r) => t + (r.presentIds || r.present || []).length, 0);
    const trial = cy.reps.filter(r => r.trial).length; const foto = cy.reps.reduce((t, r) => t + (r.photos || []).length, 0);
    out.innerHTML = `<div class="card"><div class="card-h"><h2>Ringkasan ${esc(c.name)} — Siklus ${cy.k}</h2><span class="badge ${cy.done ? 'ok' : 'warn'}">${cy.done ? 'Selesai' : 'Berjalan'} ${cy.reps.length}/${cy.per}</span></div>
      <div class="kv"><div><small>Total pertemuan</small><b>${cy.reps.length}</b></div><div><small>Total kehadiran</small><b>${hadir} siswa-hadir</b></div><div><small>Siswa</small><b>${studs.length}</b></div><div><small>Siswa trial</small><b>${trial}</b></div><div><small>Materi siklus</small><b>${cy.mats.length} materi</b></div><div><small>Foto kegiatan</small><b>${foto} foto</b></div><div><small>Periode</small><b>${tglS(cy.from)} – ${tglS(cy.until)}</b></div></div>
      <div class="list" style="margin-top:1rem">${cy.reps.map((r, i) => `<div class="item"><span class="lvl-num" style="width:38px;height:38px">${i + 1}</span><div class="grow"><div class="t">${tgl(r.date)}</div><div class="s">${(r.presentIds || r.present || []).length} hadir · ${(r.photos || []).length} foto</div></div>${(r.photos || []).length ? '' : `<span class="badge warn">tanpa foto</span>`}</div>`).join('')}</div>
      <div class="grid2" style="margin-top:1rem"><label class="f"><span>Tanda tangan Management (nama)</span><input id="mn" value="${esc(mgmt().managementName || '')}" placeholder="Nama perwakilan Management"></label><label class="f"><span>Nama pelatih</span><input id="cn" value="${esc(namaPelatih(c.coach || S.profile.name))}"></label></div>
      <button class="btn pri block" id="mk" style="margin-top:1rem">${ic('file-down')} Unduh Laporan Management (PDF)</button>
      <div class="row gap" style="margin-top:.6rem"><a class="btn ghost sm" href="#/evaluasi/${c.id}/${cy.k}">${ic('pencil')} Ubah evaluasi</a><a class="btn ghost sm" href="#/dokumen/raport">Lanjut: 2. Raport Siswa ${ic('arrow-right')}</a></div>
      <p class="muted small" style="margin:.5rem 0 0">Isi: satu halaman Laporan Harian Kelas per pertemuan (materi, rekap kehadiran, foto kegiatan, tanda tangan pelatih & Management).</p></div>`;
    paint();
    $('#mk', out).onclick = e => busy(e.currentTarget, async () => { const mn = $('#mn', out).value.trim(); if (isAdmin() && mn !== (mgmt().managementName || '')) await saveSettings({ signatures: { ...mgmt(), managementName: mn } }).catch(() => { }); await pdfSiklus(c, cy, studs, ctx, { mgmtName: $('#mn', out).value.trim(), coach: $('#cn', out).value.trim() }); await markDoc(c, cy.k, 'lap'); });
  }, 'sk');
}

async function pdfSiklus(c, cy, studs, ctx, o) {
  const [doc, ...logos] = await Promise.all([newPdf(), gambar('assets/img/logo-victoria-swimm.png'), gambar('assets/img/victoria-square.png')]); const W = doc.internal.pageSize.getWidth();
  // satu halaman per pertemuan, urut dari sesi 1 sampai sesi terakhir
  cy.reps.forEach((r, i) => {
    if (i) doc.addPage();
    let yy = band(doc, ['LAPORAN HARIAN KELAS'], `SIKLUS KE-${cy.k} · SESI ${i + 1} DARI ${cy.per}`, `${clubName()} · ${tglP(r.date)}`, logos);
    yy = infoBox(doc, yy, [['Kelas', c.name], ['Tanggal', tgl(r.date)], ['Pelatih', namaPelatih(r.author || o.coach)], ['Siklus', `Ke-${cy.k} (${i + 1}/${cy.per} sesi)`]]);
    yy = section(doc, yy, 'A. Materi Latihan');
    doc.setFontSize(10); doc.setTextColor(...INK); doc.setFont('helvetica', 'normal');
    // materi berlaku untuk satu siklus; daftar panjang dibagi dua kolom supaya muat satu halaman
    const mt = cy.ev ? cy.mats : r.materials || [], dua = mt.length > 6, per1 = dua ? Math.ceil(mt.length / 2) : mt.length, y0 = yy; let ya = yy;
    if (dua) doc.setFontSize(9);
    (mt.length ? mt : ['-']).forEach((m, k) => { if (dua && k === per1) yy = y0; const ln = doc.splitTextToSize(mt.length ? `${k + 1}. ${m}` : m, dua ? (W - 40) / 2 : W - 34); doc.text(ln, dua && k >= per1 ? W / 2 + 2 : 18, yy); yy += (dua ? 4.6 : 5.2) * ln.length; ya = Math.max(ya, yy); });
    yy = ya;
    yy += 3;
    yy = section(doc, yy, 'B. Rekap Kehadiran');
    const list_ = studs.map(s => [s.name, statusOf(s.id, r, ctx.att)]).filter(x => x[1]);
    const rows = list_.length ? list_ : (r.present || []).map(n => [n, 'H']);
    const nH = rows.filter(x => x[1] === 'H').length;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...OK); doc.text(`Hadir: ${nH}`, 18, yy); doc.setTextColor(...BAD); doc.text(`Tidak Hadir: ${rows.length - nH}`, 60, yy); yy += 4;
    yy = table(doc, yy, ['No', 'Nama Siswa', 'Status'], rows.map((x, k) => [k + 1, x[0], ST_LABEL[x[1]] || x[1]]).concat(r.trial ? [['', r.trial, 'Trial']] : []), { didParseCell: d => { if (d.section === 'body' && d.column.index === 2) d.cell.styles.textColor = d.cell.raw === 'Hadir' ? OK : d.cell.raw === 'Trial' ? BLUE : BAD; } });
    yy = section(doc, yy, 'C. Foto Kegiatan');
    yy = photos(doc, yy, r.photos || [], 4, 44);
    signs(doc, yy, [{ title: 'Pelatih Renang Victoria Square', img: coachSig(), name: namaPelatih(r.author || o.coach) }, { title: 'Management Victoria Square', img: mgmt().management, name: o.mgmtName }]);
  });
  footer(doc, `${clubName()} - Laporan Harian Terkumpul - Dibuat ${tglP(ymd())}`);
  doc.save(`LAPORAN Siklus ${cy.k} ${c.name.replace(/[\\/:*?"<>|]/g, '-')}.pdf`);
  toast('PDF laporan siklus diunduh');
}

// unduh langsung dari tabel siklus, tanpa membuka menu Dokumen. jenis: 'laporan' | 'raport'
export async function unduhDokumen(jenis, classId, k) {
  const [classes, reports, att, students, levels] = await Promise.all([list('classes'), list('reports'), list('attendance'), list('students'), list('levels')]);
  const ctx = { classes, reports, att, students, levels }, c = classes.find(x => x.id === classId), cy = cyclesOf(c, reports).find(x => x.k === k && x.siap);
  if (!cy) return toast('Lengkapi absen dan evaluasinya dulu', 'err');
  const studs = cycleStudents(c, cy, att, students);
  if (jenis === 'laporan') { await pdfSiklus(c, cy, studs, ctx, { mgmtName: mgmt().managementName || '', coach: namaPelatih(c.coach || S.profile.name) }); return markDoc(c, cy.k, 'lap'); }
  if (!studs.length) return toast('Belum ada siswa tercatat di siklus ini', 'err');
  const catatan = s => { let n = savedNote(s, c, cy); if (n == null) try { n = localStorage.getItem(`sp_raport_${c.id}_${cy.k}_${s.id}`); } catch { } return (n || '').trim() || autoNote(s, raportData(s, c, cy, ctx)); };
  await pdfRaport(studs, c, cy, ctx, catatan);
}

// ================= 2. RAPORT SISWA (orang tua) =================
// centang siklus & kelas yang raportnya boleh dilihat orang tua; langsung tersimpan
function aturTampil(el, ctx, berubah) {
  const semua = [...ctx.classes].sort(timeSort).flatMap(c => cyclesOf(c, ctx.reports).filter(x => x.siap).map(cy => ({ id: c.id + '|' + cy.k, c, cy, k: cy.k })));
  if (!semua.length) return;
  const ks = [...new Set(semua.map(x => x.k))].sort((a, b) => b - a), di = k => semua.filter(x => x.k === k), admin = isAdmin(), buka = new Set();
  const simpan = async (xs, on) => {
    const baru = new Map(); xs.forEach(({ c, k }) => { const m = baru.get(c) || { ...(c.raportTampil || {}) }; if (on) m['s' + k] = true; else delete m['s' + k]; baru.set(c, m); });
    $$('input', el).forEach(i => i.disabled = true);
    try { await sekaligus([...baru].map(([c, m]) => ['update', 'classes', c.id, { raportTampil: m }])); baru.forEach((m, c) => { c.raportTampil = m; }); toast(on ? 'Raport tampil di akun orang tua' : 'Raport disembunyikan dari orang tua'); berubah(); }
    catch (e) { toast('Belum tersimpan: ' + e.message, 'err'); }
    draw();
  };
  const draw = () => {
    el.innerHTML = `<div class="card"><h2 style="margin-top:0">Tampil di akun orang tua</h2><p class="muted small" style="margin-top:0">Orang tua hanya melihat raport siklus yang dicentang di sini.${admin ? ' Langsung tersimpan.' : ' Hanya admin yang bisa mengubahnya.'}</p>
      ${ks.map(k => { const xs = di(k), n = xs.filter(x => tampilOrtu(x.c, k)).length; return `<details class="inv-k ort" data-k="${k}" ${buka.has(k) ? 'open' : ''}><summary><input type="checkbox" data-ts="${k}" ${n === xs.length ? 'checked' : ''} ${admin ? '' : 'disabled'} aria-label="Tampilkan raport siklus ${k}"><b>Siklus ${k}</b><span class="badge ${n ? 'ok' : ''}">${n === xs.length ? 'Tampil' : n ? `${n} dari ${xs.length} kelas tampil` : 'Tidak tampil'}</span></summary>
        ${xs.map(x => `<label class="inv-r"><input type="checkbox" data-tk="${x.id}" ${tampilOrtu(x.c, k) ? 'checked' : ''} ${admin ? '' : 'disabled'}><span class="grow"><b>${esc(x.c.name)}</b><br><small class="muted">${tglS(x.cy.from)} – ${tglS(x.cy.until)}</small></span></label>`).join('')}</details>`; }).join('')}</div>`;
    $$('.inv-k', el).forEach(d => d.ontoggle = () => d.open ? buka.add(+d.dataset.k) : buka.delete(+d.dataset.k));
    $$('[data-ts]', el).forEach(e => { const xs = di(+e.dataset.ts), n = xs.filter(x => tampilOrtu(x.c, x.k)).length; e.indeterminate = n > 0 && n < xs.length; e.onchange = () => simpan(xs, n < xs.length); });
    $$('[data-tk]', el).forEach(e => e.onchange = () => simpan(semua.filter(x => x.id === e.dataset.tk), e.checked));
    paint();
  };
  draw();
}
function tabRaport(box0, ctx) {
  box0.innerHTML = '<div id="tmp"></div><div id="rpt" style="margin-top:1rem"></div>';
  const box = $('#rpt', box0), status = (c, k) => tampilOrtu(c, k) ? 'Raport siklus ini <b>tampil</b> di akun orang tua (menu <b>Raport</b>).' : 'Raport siklus ini <b>belum tampil</b> di akun orang tua. Centang siklusnya di atas untuk menampilkan.';
  let kini = null; aturTampil($('#tmp', box0), ctx, () => { const e = $('#rts', box); if (e && kini) e.innerHTML = status(...kini); });
  pickers(box, ctx, (c, cy, out) => {
    kini = [c, cy.k];
    const studs = cycleStudents(c, cy, ctx.att, ctx.students);
    const noteKey = s => `sp_raport_${c.id}_${cy.k}_${s.id}`;
    // catatan disimpan online di data siswa (terlihat orang tua); catatan lama di perangkat ini tetap terbaca
    const getNote = s => { const on = savedNote(s, c, cy); if (on != null) return on; try { return localStorage.getItem(noteKey(s)) || ''; } catch { return ''; } };
    out.innerHTML = `<div class="card"><div class="card-h"><h2>Raport ${esc(c.name)} — Siklus ${cy.k}</h2><button class="btn pri sm" id="all">${ic('file-down')} Unduh semua (1 PDF)</button></div>
      <p class="muted small" style="margin-top:0"><span id="rts">${status(c, cy.k)}</span> Catatan pelatih boleh diisi atau dibiarkan. Tombol WA membuka chat orang tua berisi ringkasan raport — lampirkan PDF-nya di WhatsApp.</p>
      <div class="list">${studs.map(s => { const d = raportData(s, c, cy, ctx); return `<div class="card" style="padding:.8rem"><div class="row gap" style="flex-wrap:nowrap">${avatar(s.name, 'sm')}<div class="grow" style="flex:1;min-width:0"><b>${esc(s.name)}</b><div class="muted small">Hadir ${d.nH}/${cy.reps.length} · ${d.newSkills.length} kemampuan baru · ${esc(d.lv ? `${d.lv.name} ⭐ ${d.starSum}/${d.starMax}` : 'Belum ada gaya')}</div></div></div>
        <label class="f" style="margin-top:.5rem"><span>Catatan pelatih</span><textarea rows="2" data-note="${s.id}" placeholder="${esc(autoNote(s, d))}">${esc(getNote(s))}</textarea></label>
        <div class="row gap" style="margin-top:.5rem"><a class="btn ghost sm" href="#/raport/${s.id}/${c.id}_${cy.k}">${ic('eye')} Lihat</a><button class="btn ghost sm" data-pdf="${s.id}">${ic('file-down')} PDF</button>${s.parentPhone ? `<a class="btn wa sm" data-wa="${s.id}" target="_blank" rel="noopener" href="#">${ic('message-circle')} Kirim WA</a>` : '<span class="muted small">Belum ada no. WA orang tua</span>'}</div></div>`; }).join('') || empty('Belum ada siswa tercatat di siklus ini', 'users')}</div><div class="row gap" style="margin-top:.8rem"><a class="btn ghost sm" href="#/invoice">Lanjut: 3. Invoice ${ic('arrow-right')}</a></div></div>`;
    paint();
    const noteOf = s => { const t = $(`[data-note="${s.id}"]`, out); return (t && t.value.trim()) || autoNote(s, raportData(s, c, cy, ctx)); };
    out.addEventListener('input', e => { const id = e.target.dataset.note; if (!id) return; const s = studs.find(x => x.id === id); try { localStorage.setItem(noteKey(s), e.target.value); } catch { } });
    out.onchange = async e => {
      const id = e.target.dataset.note; if (!id) return; const s = studs.find(x => x.id === id);
      const raportNotes = { ...(s.raportNotes || {}), [`${c.id}_${cy.k}`]: e.target.value.trim() };
      try { await update('students', id, { raportNotes }); s.raportNotes = raportNotes; toast('Catatan tersimpan'); } catch (er) { toast('Catatan belum tersimpan: ' + er.message, 'err'); }
    };
    out.addEventListener('click', e => {
      const p = e.target.closest('[data-pdf]'), w = e.target.closest('[data-wa]');
      if (p) { const s = studs.find(x => x.id === p.dataset.pdf); busy(p, () => pdfRaport([s], c, cy, ctx, noteOf)); }
      if (w) { const s = studs.find(x => x.id === w.dataset.wa); w.href = waLink(s.parentPhone, raportWa(s, c, cy, raportData(s, c, cy, ctx), noteOf(s))); }
    });
    $('#all', out).onclick = e => { if (!studs.length) return toast('Tidak ada siswa', 'err'); busy(e.currentTarget, () => pdfRaport(studs, c, cy, ctx, noteOf)); };
  }, 'rp');
}

export function raportData(s, c, cy, ctx) {
  const st = cy.reps.map(r => ({ r, v: statusOf(s.id, r, ctx.att) }));
  const nH = st.filter(x => x.v === 'H').length;
  const levels = [...ctx.levels].sort(byOrder);
  const lv = levels.find(l => l.id === (s.levelId || c.levelId));
  const compName = {}; levels.forEach(l => (l.competencies || []).forEach(k => { compName[k.id] = { name: k.name, level: l.name }; }));
  const sk = s.skills || {};
  const newSkills = Object.entries(sk).filter(([id, d]) => d >= cy.from && d <= cy.until && compName[id]).map(([id, d]) => ({ id, ...compName[id], d }));
  const lvComp = lv ? (lv.competencies || []) : []; const lvDone = lvComp.filter(k => sk[k.id]).length;
  const starSum = lvComp.reduce((a, k) => a + starOf(s, k.id), 0), starMax = lvComp.length * 5;
  const doneStyles = levels.filter(l => l !== lv && (l.competencies || []).length && l.competencies.every(k => sk[k.id])).map(l => l.name);
  // tahap yang dilatih / dinilai di siklus ini (lintas gaya bila siswa naik gaya di tengah siklus)
  const matSet = new Set(st.filter(x => x.v === 'H').flatMap(x => x.r.materials || [])), at = s.starAt || {};
  // evaluasi siklus menyimpan bintang saat itu, jadi raport siklus lama tidak ikut berubah
  const ev = cy.ev && (s.evals || {})[`${c.id}_${cy.k}`], semua = levels.flatMap(l => (l.competencies || []).map(k => ({ ...k, gaya: l.name, n: ev && ev[k.id] != null ? ev[k.id] : starOf(s, k.id) })));
  let latih = ev ? semua.filter(k => ev[k.id] != null) : semua.filter(k => matSet.has(k.name) || (at[k.id] >= cy.from && at[k.id] <= cy.until) || newSkills.some(x => x.id === k.id));
  if (!latih.length) latih = lvComp.map(k => ({ ...k, gaya: lv.name, n: starOf(s, k.id) })).filter(k => k.n);
  const mats = ev ? [...latih.map(k => k.name), ...cy.mats.filter(m => !semua.some(k => k.name === m))] : [...matSet];
  const pics = st.filter(x => x.v === 'H').flatMap(x => x.r.photos || []).slice(0, 2);
  return { latih, starSum, starMax, doneStyles, st, nH, lv, lvComp, lvDone, newSkills, mats, pics, pct: cy.reps.length ? Math.round(nH / cy.reps.length * 100) : 0 };
}
const sapa = s => { const n = s.name.split(' ')[0]; return n.length > 1 ? n[0] + n.slice(1).toLowerCase() : n; };
const autoNote = (s, d) => d.pct >= 75
  ? `${sapa(s)} menunjukkan perkembangan yang baik selama siklus ini. Mohon tetap semangat dan rutin berlatih pada siklus berikutnya.`
  : `${sapa(s)} sudah berusaha dengan baik pada siklus ini. Mohon lebih rutin hadir pada siklus berikutnya agar kemampuannya berkembang lebih cepat.`;
// kalimat perpanjangan siklus (tarif sesuai kategori & status penghuni)
export const perpanjangan = (s, cy) => { const t = tariffOf(s, S.settings); return ['Siklus latihan ' + s.name + ` telah selesai (${cy.reps.length}/${cy.per} pertemuan). Untuk melanjutkan program latihan pada siklus berikutnya, mohon lakukan pembayaran perpanjangan${t ? ' sebesar ' : ''}`, t ? rp(t) : '', ' ke admin Management.']; };
export const periode = cy => { const a = bulan(cy.from.slice(0, 7)), b = bulan(cy.until.slice(0, 7)); return a === b ? a : `${a.slice(-4) === b.slice(-4) ? a.slice(0, -5) : a} – ${b}`; };
const tglP = d => tgl(d).replace(/^[^,]+, /, '');
const savedNote = (s, c, cy) => (s.raportNotes || {})[`${c.id}_${cy.k}`];
export const noteText = (s, c, cy, d) => savedNote(s, c, cy) || autoNote(s, d);
const coachName = c => namaPelatih(c.coach || (role() === 'parent' ? mgmt().coachName : S.profile.name));
const raportWa = (s, c, cy, d, note) => [
  `Assalamu'alaikum Bapak/Ibu ${s.parentName || ''} 🙏`, '',
  `Berikut *raport perkembangan ${s.name}* di ${clubName()}:`, '',
  `📘 Kelas: ${c.name} (Siklus ${cy.k}, ${tglS(cy.from)} – ${tglS(cy.until)})`,
  `✅ Kehadiran: ${d.nH}/${cy.reps.length} sesi (${d.pct}%)`,
  `🏊 Sedang belajar: ${d.lv ? `${d.lv.name} — ⭐ ${d.starSum}/${d.starMax} bintang` : '-'}`,
  ...(d.doneStyles.length ? [`🏅 Sudah dikuasai: ${d.doneStyles.join(', ')}`] : []),
  ...(d.newSkills.length ? ['', '⭐ *Kemampuan baru dikuasai:*', ...d.newSkills.map(k => `• ${k.name}`)] : []),
  ...(d.mats.length ? ['', '📝 *Materi yang dipelajari:*', ...d.mats.slice(0, 8).map((m, i) => `${i + 1}. ${m}`)] : []),
  '', `💬 *Catatan pelatih:* ${note}`, '',
  'Raport lengkap (PDF) kami lampirkan. Terima kasih 🙏', '', `*${namaPelatih(S.profile.name)}*`, clubName()
].join('\n');

// Format sama dengan contoh "Laporan Siklus & Evaluasi Siswa", penilaiannya memakai bintang 1–5
const NAVY = [27, 54, 93], TEAL = [15, 118, 110], ABU = [248, 249, 252], TEKS = [55, 65, 81];
export async function pdfRaport(studs, c, cy, ctx, noteOf) {
  const [doc, logoL, logoR] = await Promise.all([newPdf(), gambar('assets/img/logo-victoria-swimm.png'), gambar('assets/img/victoria-square.png')]);
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 18, IW = W - M * 2;
  const judul = (y, t) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...NAVY); doc.text(t, M, y); return y + 4; };
  const tabel = (y, o) => { doc.autoTable({ startY: y, theme: 'plain', margin: { left: M, right: M, top: 20, bottom: 18 }, ...o, styles: { font: 'times', fontSize: 10.5, textColor: TEKS, cellPadding: 1.75, valign: 'middle', ...(o.styles || {}) } }); return doc.lastAutoTable.finalY; };
  studs.forEach((s, idx) => {
    if (idx) doc.addPage();
    const d = raportData(s, c, cy, ctx);
    // kepala: dua logo + judul
    if (logoL) doc.addImage(logoL, 'PNG', M, 11, 27, 19.8); if (logoR) doc.addImage(logoR, 'PNG', W - M - 33, 11.5, 33, 19.3);
    const cx = W / 2 - 3;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...TEAL); doc.text(clubName().toUpperCase(), cx, 17, { align: 'center' });
    doc.setFontSize(14.5); doc.setTextColor(...NAVY); doc.text('LAPORAN SIKLUS & EVALUASI SISWA', cx, 24, { align: 'center' });
    doc.setFont('times', 'italic'); doc.setFontSize(11); doc.setTextColor(...TEKS); doc.text(`Laporan Hasil Pembelajaran — Siklus ke-${!c.startCycle && s.cycle ? cycleAt(s, cy.until) : cy.k}`, cx, 30.5, { align: 'center' });
    // informasi siswa & program
    let y = judul(39, 'INFORMASI SISWA & PROGRAM');
    const tebal = { fontStyle: 'bold', textColor: NAVY };
    y = tabel(y, { body: [['Nama Siswa', s.name, 'Periode Siklus', periode(cy)], ['Gaya', d.lv ? d.lv.name : '-', 'Jumlah Pertemuan', `${cy.reps.length} Sesi`], ['Program', `Swimming Class ${c.category || s.category || ''}`, 'Kehadiran', `${d.nH} dari ${cy.reps.length} sesi (${d.pct}%)`], ['Pelatih', coachName(c), 'Tanggal Laporan', tglP(cy.until)]], columnStyles: { 0: { ...tebal, cellWidth: 30 }, 2: { ...tebal, cellWidth: 38 } }, didParseCell: q => { if (q.row.index % 2 === 0) q.cell.styles.fillColor = ABU; } });
    // evaluasi kemampuan (bintang)
    y = judul(y + 8.5, 'EVALUASI KEMAMPUAN SISWA');
    doc.setFont('times', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...TEKS); doc.text(`Kemampuan yang Dilatih Pada Siklus Ini (${d.latih.length} Indikator):`, M, y + 2.5); y += 5.5;
    if (d.latih.length) {
      const half = Math.ceil(d.latih.length / 2), sel2 = k => k ? [k.name, k.n] : ['', null];
      const g = { lineColor: [120, 130, 120] }, sw = 25;
      y = tabel(y, { body: Array.from({ length: half }, (_, r) => [...sel2(d.latih[r]), ...sel2(d.latih[r + half])]), styles: { fontSize: 10, fillColor: [234, 239, 222], cellPadding: 1.7 },
        columnStyles: { 0: { ...g, cellWidth: IW / 2 - sw, lineWidth: { left: 0.2, top: 0.2, bottom: 0.2 } }, 1: { ...g, cellWidth: sw, lineWidth: { right: 0.2, top: 0.2, bottom: 0.2 } }, 2: { ...g, cellWidth: IW / 2 - sw, lineWidth: { left: 0.2, top: 0.2, bottom: 0.2 } }, 3: { ...g, cellWidth: sw, lineWidth: { right: 0.2, top: 0.2, bottom: 0.2 } } },
        didParseCell: q => { if (q.column.index % 2) q.cell.text = ['']; }, didDrawCell: q => { if (typeof q.cell.raw === 'number' && q.column.index % 2) pdfStars(doc, q.cell.x + 3.6, q.cell.y + q.cell.height / 2, q.cell.raw); } });
    } else { doc.setFont('times', 'italic'); doc.text('Belum ada kemampuan yang dinilai pada siklus ini.', M, y + 2); y += 5; }
    doc.setFont('times', 'italic'); doc.setFontSize(9); doc.setTextColor(...MUT); doc.text('1 bintang = baru mencoba · 3 bintang = bisa dengan bantuan · 5 bintang = sudah menguasai', M, y + 4.5);
    if (d.lv) { doc.setFont('times', 'bold'); doc.setTextColor(...NAVY); doc.text(`Total ${d.lv.name}: ${d.starSum}/${d.starMax} bintang`, W - M, y + 4.5, { align: 'right' }); }
    y += 4.5;
    // rekap kehadiran
    y = judul(ensure(doc, y + 8.5, 20 + cy.reps.length * 7.5), 'REKAP KEHADIRAN');
    y = tabel(y, { head: [['Sesi', 'Tanggal', 'Kelas', 'Status Kehadiran']], body: d.st.map((x, i) => [i + 1, tglP(x.r.date), c.name, ST_LABEL[x.v] || '-']), styles: { halign: 'center' }, headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' }, columnStyles: { 0: { cellWidth: 20 } },
      didParseCell: q => { if (q.section !== 'body') return; if (q.row.index % 2) q.cell.styles.fillColor = ABU; if (q.column.index === 3) { q.cell.styles.fontStyle = 'bold'; q.cell.styles.textColor = q.cell.raw === 'Hadir' ? TEAL : BAD; } } });
    // evaluasi pelatih
    doc.setFont('times', 'italic'); doc.setFontSize(11); const nt = doc.splitTextToSize(`“ ${noteOf(s)} ”`, IW - 8), nh = nt.length * 5 + 6;
    y += 8.5; if (y + nh + 72 > H - 8) { doc.addPage(); y = 22; }
    y = judul(y, 'EVALUASI PELATIH');
    doc.setFillColor(...ABU); doc.rect(M, y, IW, nh, 'F'); doc.setFont('times', 'italic'); doc.setFontSize(11); doc.setTextColor(...TEKS); doc.text(nt, M + 4, y + 6.5); y += nh + 4.5;
    // notifikasi perpanjangan
    const [a, uang, z] = perpanjangan(s, cy); doc.setFont('times', 'normal'); doc.setFontSize(10.5);
    const kata = (a + uang + z).split(' '), baris = [[]]; let lebar = 0; const spasi = doc.getTextWidth(' '); const emas = [180, 83, 9];
    kata.forEach((t, i) => { const on = uang && i >= a.trim().split(' ').length && i < a.trim().split(' ').length + uang.split(/\s/).length; doc.setFont('times', on ? 'bold' : 'normal'); const l = [...t].reduce((w, h) => w + doc.getTextWidth(h), 0); if (lebar + l > IW - 10) { baris.push([]); lebar = 0; } baris[baris.length - 1].push([t, on, lebar]); lebar += l + spasi; });
    const ph = baris.length * 5 + 11; doc.setFillColor(254, 243, 199); doc.rect(M, y, IW, ph, 'F');
    doc.setFont('times', 'bold'); doc.setFontSize(11.5); doc.setTextColor(...emas); doc.text('NOTIFIKASI PERPANJANGAN SIKLUS', M + 4, y + 6.5); doc.setFontSize(10.5);
    baris.forEach((b, i) => b.forEach(([t, on, x]) => { doc.setFont('times', on ? 'bold' : 'normal'); doc.setTextColor(...(on ? emas : TEKS)); doc.text(t, M + 4 + x, y + 12.5 + i * 5); })); y += ph + 5;
    // tanda tangan pelatih
    const tx = W - M - 38; doc.setFont('times', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...INK); doc.text('Mengetahui,', tx, y + 2, { align: 'center' }); doc.text('Pelatih Victoria Swim', tx, y + 7, { align: 'center' });
    const sg = coachSig(); if (sg) { try { ttdGambar(doc, sg, tx, y + 27, 42, 18); } catch { } }
    doc.setFont('times', 'bold'); doc.text(coachName(c), tx, y + 30, { align: 'center' });
  });
  doc.save(studs.length === 1 ? `Laporan_Siklus_${slug(studs[0].name)}_Siklus${cy.k}_Victoria-Swim.pdf` : `Laporan_Siklus_${slug(c.name)}_Siklus${cy.k}_semua-siswa.pdf`);
  toast(studs.length === 1 ? 'Raport diunduh' : `${studs.length} raport diunduh dalam 1 PDF`);
}

// ================= 3. INVOICE HONOR PELATIH (ke Management) =================
// menu Invoice: centang siklus dan kelasnya. Tiap siklus menjadi satu invoice sendiri, tidak dicampur dengan siklus lain.
export async function halamanInvoice(root, k0) {
  const [classes, reports, att, students] = await Promise.all([list('classes'), list('reports'), list('attendance'), list('students')]);
  root.innerHTML = pageHead('Invoice', 'Centang siklus dan kelas yang mau ditagihkan ke Management. Kelas dalam siklus yang sama digabung menjadi satu invoice.') + '<div id="db"></div>';
  tabHonor($('#db', root), { classes, reports, att, students }, k0); paint();
}
function tabHonor(box, ctx, k0) {
  const inv = S.settings.invoice || {}; let pot = +(S.settings.potongan ?? POTONGAN);
  const harga = c => +(S.settings.tariffsResident || {})[c.category] || 0, honor = c => Math.max(0, harga(c) - pot);
  // siswa satu kelas dipisah penghuni / non-penghuni karena bayarannya beda
  const bagian = x => [true, false].map(res => { const siswa = x.studs.filter(s => !!s.resident === res), f = honor(x.c), bayar = tariffOf({ resident: res, category: x.c.category }, S.settings); return { res, siswa, bayar, f, pot: Math.max(0, bayar - f) }; }).filter(g => g.siswa.length);
  let pref = {}; try { pref = JSON.parse(localStorage.getItem('sp_invoice_pref') || '{}'); } catch { }
  // pick = 'idKelas|siklus' yang dicentang, hanya dari siklus yang sudah selesai dan dievaluasi
  const semua = [...ctx.classes].sort(timeSort).flatMap(c => cyclesOf(c, ctx.reports).filter(x => x.siap).map(cy => {
    const studs = cycleStudents(c, cy, ctx.att, ctx.students);
    return { id: c.id + '|' + cy.k, k: cy.k, c, cy, studs, hadir: cy.reps.reduce((t, r) => t + studs.filter(s => statusOf(s.id, r, ctx.att) === 'H').length, 0) };
  }));
  if (!semua.length) { box.innerHTML = lockedCard(ctx); return; }
  const sudah = x => docOf(x.c, x.k).inv, ks = [...new Set(semua.map(x => x.k))].sort((a, b) => b - a), di = k => semua.filter(x => x.k === k);
  // tercentang otomatis: kelas yang belum diinvoice di siklus yang dibuka (atau siklus terbaru yang belum lengkap invoicenya)
  const awal = ks.includes(k0) ? k0 : ks.find(k => di(k).some(x => !sudah(x))) || ks[0];
  const pick = new Set(di(awal).filter(x => !sudah(x)).map(x => x.id)), buka = new Set([awal]);
  // nomor urut: INV/VSC/tahun/bulan/001, naik setiap invoice dibuat
  const no = `INV/VSC/${ym().replace('-', '/')}/${String((+inv.seq || 0) + 1).padStart(3, '0')}`;
  box.innerHTML = `<div id="hl" class="list"></div>
    <details class="card" style="margin-top:1rem" ${pref.number || inv.number ? '' : 'open'}><summary style="cursor:pointer;font-weight:700">Data rekening, penerima & fee</summary><div style="margin-top:.8rem"><form class="form grid2" id="hf" onsubmit="return false">
      <label class="f"><span>No. Invoice berikutnya</span><input name="no" value="${esc(no)}"></label>
      <label class="f"><span>Tanggal</span><input type="date" name="date" value="${ymd()}"></label>
      <label class="f"><span>Kepada (Management)</span><input name="to" value="${esc(pref.to || inv.to || 'Management Apartemen Victoria Square')}"></label>
      <label class="f"><span>Nama Pelatih</span><input name="coach" value="${esc(namaPelatih(pref.coach || S.profile.name))}"></label>
      <label class="f"><span>Bank</span><input name="bank" value="${esc(pref.bank || inv.bank || '')}" placeholder="CIMB Niaga"></label>
      <label class="f"><span>No. Rekening</span><input name="number" inputmode="numeric" value="${esc(pref.number || inv.number || '')}"></label>
      <label class="f"><span>Atas Nama</span><input name="holder" value="${esc(pref.holder || inv.holder || S.profile.name)}"></label>
      <label class="f"><span>Perihal (kosong = otomatis)</span><input name="subject" placeholder="Honor Pelatih Kelas …"></label>
    </form>
    <div style="margin-top:1.2rem"><h2 style="margin-top:0">Pembagian per siswa per siklus</h2><label class="f"><span>Bagian Management dari siswa penghuni (Rp)</span><input type="number" min="0" step="5000" inputmode="numeric" id="pot" value="${pot}"></label><div id="bagi" style="margin-top:.6rem"></div><p class="muted small" style="margin-bottom:0">Honor pelatih sama untuk penghuni dan non-penghuni. Selisih tarif non-penghuni masuk ke Management. Tarif mengikuti Pengaturan.</p></div></div></details>`;
  const rowsOf = k => di(k).filter(x => pick.has(x.id)).map(x => ({ ...x, gs: bagian(x), f: honor(x.c), sub: honor(x.c) * x.studs.length }));
  const draw = () => {
    $('#bagi', box).innerHTML = Object.keys(S.settings.tariffsResident || {}).flatMap(k => [true, false].map(res => { const b = tariffOf({ resident: res, category: k }, S.settings), f = honor({ category: k }); return `<div class="small" style="padding:.4rem 0;border-top:1px solid var(--line-2)"><b>${esc(k)} ${res ? 'penghuni' : 'non-penghuni'}</b> · bayar ${rp(b)}<br>Pelatih <b>${rp(f)}</b> · Management ${rp(Math.max(0, b - f))}</div>`; })).join('');
    $('#hl', box).innerHTML = ks.map(k => { const xs = di(k), rows = rowsOf(k), n = rows.length, blm = xs.filter(x => !sudah(x)).length;
      return `<details class="card inv-k" data-k="${k}" ${buka.has(k) ? 'open' : ''}><summary><input type="checkbox" data-sik="${k}" ${n === xs.length ? 'checked' : ''} aria-label="Pilih siklus ${k}"><b>Siklus ${k}</b><span class="muted small">${n} dari ${xs.length} kelas dipilih</span><span class="badge ${blm ? 'warn' : 'ok'}">${blm ? `${blm} belum diinvoice` : 'Sudah diinvoice'}</span></summary>
        ${xs.map(x => { const f = honor(x.c); return `<label class="inv-r"><input type="checkbox" data-pick="${x.id}" ${pick.has(x.id) ? 'checked' : ''}><span class="grow"><b>${esc(x.c.name)}</b> ${sudah(x) ? `<span class="badge ok">Diinvoice ${tglS(sudah(x))}</span>` : ''}<br><small class="muted">${tglS(x.cy.from)} – ${tglS(x.cy.until)} · ${x.cy.reps.length} sesi · ${x.studs.length} siswa × ${rp(f)}${bagian(x).map(g => `<br>${g.siswa.length} ${g.res ? 'penghuni' : 'non-penghuni'}: bayar ${rp(g.bayar)}, Management ${rp(g.pot)}`).join('')}<br>${esc(x.studs.map(s => s.name).join(', '))}</small></span><b class="nw">${rp(f * x.studs.length)}</b></label>`; }).join('')}
        <div class="inv-t"><div><small class="muted">Bayaran siswa ${rp(jml(rows, 'bayar'))}<br>Untuk Management − ${rp(jml(rows, 'pot'))}</small><b>${rp(rows.reduce((t, r) => t + r.sub, 0))}</b><small class="muted">Honor pelatih siklus ${k} (${n} kelas)</small></div><button type="button" class="btn pri" data-mk="${k}" ${n ? '' : 'disabled'}>${ic('file-down')} Unduh Invoice Siklus ${k}</button></div></details>`; }).join('');
    $$('.inv-k', box).forEach(d => d.ontoggle = () => d.open ? buka.add(+d.dataset.k) : buka.delete(+d.dataset.k));
    $$('[data-sik]', box).forEach(e => { const k = +e.dataset.sik, xs = di(k), n = rowsOf(k).length; e.indeterminate = n > 0 && n < xs.length;
      e.onchange = () => { const blm = xs.filter(x => !sudah(x)); n ? xs.forEach(x => pick.delete(x.id)) : (blm.length ? blm : xs).forEach(x => pick.add(x.id)); if (!n) buka.add(k); draw(); }; });
    $$('[data-mk]', box).forEach(b => b.onclick = () => unduh(b, +b.dataset.mk));
    paint();
  };
  draw();
  box.addEventListener('change', e => {
    const p = e.target.dataset.pick;
    if (p) { e.target.checked ? pick.add(p) : pick.delete(p); draw(); $(`[data-pick="${p}"]`, box).focus({ preventScroll: true }); }
    if (e.target.id === 'pot') { pot = Math.max(0, +e.target.value || 0); draw(); }
  });
  let proses = false; // satu per satu, supaya nomor invoice tidak kembar
  async function unduh(btn, k) {
    if (proses) return toast('Tunggu, invoice sebelumnya masih dibuat');
    const rows = rowsOf(k);
    if (!rows.length) return toast('Centang minimal satu kelas', 'err');
    const dobel = rows.filter(r => docOf(r.c, r.cy.k).inv);
    if (dobel.length && !(await confirmDlg(`${dobel.map(r => `${r.c.name} siklus ${r.cy.k}`).join(', ')} sudah pernah dibuatkan invoice. Buat lagi?`, 'Buat lagi', false))) return;
    const x = Object.fromEntries(new FormData($('#hf', box)));
    try { localStorage.setItem('sp_invoice_pref', JSON.stringify({ to: x.to, coach: x.coach, bank: x.bank, number: x.number, holder: x.holder })); } catch { }
    if (proses) return; proses = true;
    await busy(btn, async () => {
      if (isAdmin()) await saveSettings({ invoice: { ...(S.settings.invoice || {}), to: x.to, bank: x.bank, number: x.number, holder: x.holder, seq: Math.max(+(S.settings.invoice || {}).seq || 0, +(String(x.no).match(/(\d+)\s*$/) || [])[1] || 0) }, potongan: pot }).catch(() => { });
      await pdfHonor(rows, x);
      for (const r of rows) await markDoc(r.c, r.cy.k, 'inv');
      rows.forEach(r => pick.delete(r.id));
      const no = $('#hf [name=no]', box); no.value = no.value.replace(/(\d+)\s*$/, a => String(+a + 1).padStart(a.trim().length, '0')); // nomor untuk invoice siklus berikutnya
      draw();
    }).finally(() => { proses = false; });
  }
}

const jml = (rows, key) => rows.reduce((t, r) => t + r.gs.reduce((a, g) => a + g[key] * g.siswa.length, 0), 0);
// kop invoice: dua logo di kiri-kanan, judul di tengah (sama dengan raport)
function kopInvoice(doc, judul, no, [logoL, logoR]) {
  const W = doc.internal.pageSize.getWidth(), m = W / 2;
  if (logoL) doc.addImage(logoL, 'PNG', 14, 9, 28.5, 20.9); if (logoR) doc.addImage(logoR, 'PNG', W - 14 - 34, 9.5, 34, 19.9);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...BLUE); doc.text(clubName().toUpperCase(), m, 14, { align: 'center' });
  doc.setFontSize(16); doc.setTextColor(...INK); doc.text(judul, m, 21.5, { align: 'center' });
  doc.setFontSize(10); doc.setTextColor(...BLUE); doc.text(no, m, 28, { align: 'center' });
  doc.setDrawColor(...BLUE); doc.setLineWidth(0.6); doc.line(14, 33, W - 14, 33);
}
async function pdfHonor(rows, x) {
  const [doc, ...logos] = await Promise.all([newPdf(), gambar('assets/img/logo-victoria-swimm.png'), gambar('assets/img/victoria-square.png')]); const W = doc.internal.pageSize.getWidth();
  const total = rows.reduce((t, r) => t + r.sub, 0);
  const from = rows.map(r => r.cy.from).sort()[0], until = rows.map(r => r.cy.until).sort().pop();
  const period = periode({ from, until });
  const k = rows[0].k, subject = x.subject || (rows.length === 1 ? `Honor Pelatih Kelas ${rows[0].c.name}` : `Honor Pelatih Siklus ${k} (${rows.length} Kelas)`);
  // kepala
  kopInvoice(doc, 'INVOICE HONOR PELATIH', x.no, logos);
  // kotak penerima & pelatih
  let y = 38; const bw = W - 28, half = bw / 2;
  doc.setFillColor(...LIGHT); doc.roundedRect(14, y, bw, 34, 2, 2, 'F');
  const kv = (cx, yy, k, v) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUT); doc.text(k, cx, yy); doc.setFont('helvetica', 'bold'); doc.setTextColor(...INK); doc.text(doc.splitTextToSize(String(v), half - 30)[0], cx + 22, yy); };
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...BLUE); doc.text('PENERIMA TAGIHAN (MANAGEMENT)', 19, y + 7); doc.text('DETAIL PELATIH', 14 + half + 4, y + 7);
  kv(19, y + 14, 'Kepada:', x.to); kv(19, y + 20.5, 'Tanggal:', tgl(x.date).replace(/^\w+, /, '')); kv(19, y + 27, 'Perihal:', subject);
  const usedCat = [...new Set(rows.map(r => r.c.category))];
  kv(14 + half + 4, y + 14, 'Pelatih:', x.coach); kv(14 + half + 4, y + 20.5, 'Periode:', period); kv(14 + half + 4, y + 27, 'Honor:', usedCat.length === 1 ? `${usedCat[0]} ${rp(rows[0].f)} /siswa` : 'Lihat rincian per kelas');
  y += 44;
  y = section(doc, y, `1. Rincian Pelaksanaan Kelas ${rows.length === 1 ? rows[0].c.name : `Siklus ${k}`}`);
  y = table(doc, y, ['No', 'Nama Kelas', 'Jumlah Sesi', 'Jumlah Siswa', 'Total Kehadiran', 'Status Siklus'], rows.map((r, i) => [i + 1, String(r.c.name).toLowerCase().includes(String(r.c.category).toLowerCase()) ? r.c.name : `${r.c.category} - ${r.c.name}`, `${r.cy.reps.length} / ${r.cy.per} Sesi`, `${r.studs.length} Siswa`, `${r.hadir} Hadir`, `${r.cy.done ? 'Selesai' : 'Berjalan'} (${r.cy.reps.length}/${r.cy.per}) · Siklus ${r.cy.k}`]), { rapat: true, columnStyles: { 0: { halign: 'center', cellWidth: 10 } } });
  y = section(doc, y, '2. Rincian Siswa & Perhitungan Honor Pelatih');
  y = table(doc, y, ['No', 'Nama Kelas', 'Daftar Siswa Terdaftar', 'Siswa', 'Bayaran / Siswa', 'Untuk Mgmt', 'Honor / Siswa', 'Subtotal'], rows.flatMap((r, i) => r.gs.map((g, n) => [n ? '' : i + 1, `${r.c.name}\n${g.res ? 'Penghuni' : 'Non-penghuni'}`, g.siswa.map(s => s.name).join(', '), g.siswa.length, rp(g.bayar), rp(g.pot), rp(g.f), rp(g.f * g.siswa.length)])), { rapat: true, rowPageBreak: 'avoid', columnStyles: { 0: { halign: 'center', cellWidth: 10 }, 1: { cellWidth: 29 }, 3: { halign: 'center', cellWidth: 15 }, 4: { halign: 'right', cellWidth: 23 }, 5: { halign: 'right', cellWidth: 23 }, 6: { halign: 'right', cellWidth: 23 }, 7: { halign: 'right', fontStyle: 'bold', cellWidth: 26 } } });
  // pembayaran + total
  y = ensure(doc, y, Math.max(76, 44 + rows.length * 5.5));
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...BLUE); doc.text('Informasi Pembayaran:', 14, y + 6);
  doc.setFontSize(9); [['Bank', x.bank || '-'], ['No. Rekening', x.number || '-'], ['Atas Nama', x.holder || '-']].forEach(([k, v], i) => { doc.setFont('helvetica', 'normal'); doc.setTextColor(...MUT); doc.text(k + ':', 14, y + 13 + i * 6); doc.setFont('helvetica', 'bold'); doc.setTextColor(k === 'No. Rekening' ? BLUE[0] : INK[0], k === 'No. Rekening' ? BLUE[1] : INK[1], k === 'No. Rekening' ? BLUE[2] : INK[2]); doc.text(v, 40, y + 13 + i * 6); });
  const tx = 14 + half + 2, th = 41 + rows.length * 5.5;
  doc.setFillColor(...LIGHT); doc.roundedRect(tx, y, half - 2, th, 2, 2, 'F');
  doc.setFontSize(9); rows.forEach((r, i) => { doc.setFont('helvetica', 'normal'); doc.setTextColor(...INK); doc.text(doc.splitTextToSize(`${rows.length === 1 ? 'Subtotal ' : ''}${r.c.name}:`, half - 38)[0], tx + 5, y + 7 + i * 5.5); doc.setFont('helvetica', 'bold'); doc.text(rp(r.sub), tx + half - 8, y + 7 + i * 5.5, { align: 'right' }); });
  const by = y + 9 + rows.length * 5.5; doc.setDrawColor(203, 213, 225); doc.setLineWidth(0.3); doc.line(tx + 5, by - 3.5, tx + half - 8, by - 3.5);
  [['Total bayaran siswa:', rp(jml(rows, 'bayar'))], ['Untuk Management:', '- ' + rp(jml(rows, 'pot'))]].forEach(([a, b], i) => { doc.setFont('helvetica', 'normal'); doc.setTextColor(...MUT); doc.text(a, tx + 5, by + 1.5 + i * 5.5); doc.text(b, tx + half - 8, by + 1.5 + i * 5.5, { align: 'right' }); });
  const ty = by + 15; doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...MUT); doc.text('TOTAL HONOR PELATIH:', tx + 5, ty); doc.setFontSize(16); doc.setTextColor(...BLUE); doc.text(rp(total), tx + 5, ty + 8);
  signs(doc, y + 40, [{ title: 'Yang Mengajukan,', img: coachSig(), name: x.coach, sub: 'Pelatih Utama' }, null]);
  footer(doc, `${clubName()} — Invoice ${x.no}`);
  doc.save(`invoice-siklus-${k}-${x.no.replace(/\//g, '-')}.pdf`);
  toast(`Invoice siklus ${k} diunduh`);
}

// ================= 4. INVOICE IURAN (orang tua) =================
async function tabIuran(box, ctx) {
  const pays = await list('payments').catch(() => []);
  let month = ym();
  const draw = () => {
    const mp = pays.filter(p => (p.month || String(p.date).slice(0, 7)) === month);
    const paid = sid => mp.find(p => p.studentId === sid && p.status === 'Lunas');
    const rows = ctx.students.filter(s => paid(s.id) || ditagih(s, ctx.classes.find(c => c.id === s.classId), month)).sort(sortName).map(s => ({ s, p: paid(s.id), t: tariffOf(s, S.settings), c: ctx.classes.find(c => c.id === s.classId) }));
    const unpaid = rows.filter(r => !r.p);
    box.innerHTML = `<div class="card form grid2"><label class="f"><span>Bulan tagihan</span><input type="month" id="im" value="${month}"></label><div class="f"><span>&nbsp;</span><button class="btn pri" id="ia" ${unpaid.length ? '' : 'disabled'}>${ic('file-down')} PDF semua yang belum bayar (${unpaid.length})</button></div></div>
      <p class="muted small">Nominal mengikuti tarif di Pengaturan (kelas × penghuni / non-penghuni). Status Lunas diambil dari menu Keuangan.</p>
      <div class="list">${rows.map(({ s, p, t, c }) => `<div class="item">${avatar(s.name, 'sm')}<div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${esc(c ? c.name : s.category || '-')} · ${residentLabel(s)} · ${rp(p ? p.amount : t)} · <b style="color:${p ? 'var(--ok)' : 'var(--bad)'}">${p ? 'Lunas' : 'Belum bayar'}</b></div></div>
        <button class="icon-btn" data-iv="${s.id}" title="Invoice PDF" aria-label="Invoice ${esc(s.name)}">${ic('file-down')}</button>${s.parentPhone ? `<a class="icon-btn" target="_blank" rel="noopener" href="${waLink(s.parentPhone, iuranWa(s, t, month, c, p))}" title="Kirim via WA" aria-label="Kirim tagihan ${esc(s.name)} via WA">${ic('message-circle')}</a>` : ''}</div>`).join('') || empty('Belum ada siswa aktif', 'users')}</div>`;
    paint();
    $('#im', box).onchange = e => { month = e.target.value || ym(); draw(); };
    $$('[data-iv]', box).forEach(b => b.onclick = () => { const r = rows.find(x => x.s.id === b.dataset.iv); busy(b, () => pdfIuran([r], month)); });
    $('#ia', box).onclick = e => busy(e.currentTarget, () => pdfIuran(unpaid, month));
  };
  draw();
}
const iuranWa = (s, t, month, c, p) => {
  const b = S.settings.bank || {};
  return [`Assalamu'alaikum Bapak/Ibu ${s.parentName || ''} 🙏`, '', `Berikut *tagihan iuran les renang* ${clubName()}:`, '',
    `👤 Siswa: *${s.name}*`, `🏊 Kelas: ${c ? c.name : s.category} (${s.category || '-'}, ${residentLabel(s).toLowerCase()})`, `📅 Periode: ${bulan(month)} — 4x pertemuan`, `💰 Jumlah: *${rp(p ? p.amount : t)}*`, `📌 Status: ${p ? 'LUNAS ✅ — terima kasih!' : 'Belum dibayar'}`,
    ...(!p && b.number ? ['', `Transfer ke *${b.name} ${b.number}* a.n. ${b.holder}`] : []), '', 'Invoice PDF terlampir. Terima kasih 🙏', clubName()].join('\n');
};

async function pdfIuran(rows, month) {
  const [doc, ...logos] = await Promise.all([newPdf(), gambar('assets/img/logo-victoria-swimm.png'), gambar('assets/img/victoria-square.png')]); const W = doc.internal.pageSize.getWidth(); const b = S.settings.bank || {};
  rows.forEach(({ s, p, t, c }, idx) => {
    if (idx) doc.addPage();
    const amount = p ? +p.amount : t;
    const no = `INV/SPP/${month.replace('-', '')}/${s.id.slice(-5).toUpperCase()}`;
    kopInvoice(doc, 'INVOICE IURAN LES RENANG', no, logos);
    let y = infoBox(doc, 38, [['Kepada', `Orang tua / wali ${s.parentName || ''}`.trim()], ['Tanggal', tgl(ymd()).replace(/^\w+, /, '')], ['Nama Siswa', s.name], ['Periode', bulan(month)], ['Kelas', c ? `${c.name} · ${DAYS[c.day]} ${c.start}` : (s.category || '-')], ['Status hunian', residentLabel(s)]]);
    y = section(doc, y, 'Rincian Tagihan');
    y = table(doc, y, ['No', 'Keterangan', 'Periode', 'Jumlah'], [[1, `Iuran les renang kelas ${s.category || '-'} (${residentLabel(s).toLowerCase()}) — 4x pertemuan @60 menit`, bulan(month), rp(amount)], [{ content: 'TOTAL', colSpan: 3, styles: { halign: 'right', fontStyle: 'bold' } }, { content: rp(amount), styles: { fontStyle: 'bold' } }]], { columnStyles: { 0: { halign: 'center', cellWidth: 10 }, 3: { halign: 'right', cellWidth: 34 } } });
    doc.setFont('helvetica', 'italic'); doc.setFontSize(9); doc.setTextColor(...MUT); doc.text(doc.splitTextToSize(`Terbilang: ${terbilang(amount)} rupiah`, W - 28), 14, y - 1); y += 8;
    // status
    doc.setFillColor(...(p ? [220, 252, 231] : [254, 226, 226])); doc.roundedRect(14, y, 60, 14, 2, 2, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...(p ? OK : BAD)); doc.text(p ? 'LUNAS' : 'BELUM LUNAS', 44, y + 9, { align: 'center' });
    if (p) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...MUT); doc.text(`Dibayar ${tglS(p.date)} · ${p.method || ''}`, 80, y + 9); }
    else if (b.number) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...MUT); doc.text('Mohon transfer ke:', 80, y + 5); doc.setFont('helvetica', 'bold'); doc.setTextColor(...INK); doc.text(`${b.name || ''} ${b.number} a.n. ${b.holder || ''}`, 80, y + 11); }
    y += 24;
    signs(doc, y, [{ title: 'Hormat kami,', img: mgmt().management, name: mgmt().managementName || clubName() }]);
  });
  footer(doc, `${clubName()} — Invoice Iuran ${bulan(month)}`);
  doc.save(rows.length === 1 ? `invoice-iuran-${slug(rows[0].s.name)}-${month}.pdf` : `invoice-iuran-${month}.pdf`);
  toast(rows.length === 1 ? 'Invoice diunduh' : `${rows.length} invoice diunduh dalam 1 PDF`);
}

// ================= alat bantu PDF =================
// kepala biru: judul, keterangan siklus, dan dua logo di panel putih sebelah kanan
function band(doc, titles, siklus, sub, [logoL, logoR] = []) {
  const W = doc.internal.pageSize.getWidth(), PW = 58, PH = 22, TW = W - 28 - PW - 5;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); const ln = titles.flatMap(t => doc.splitTextToSize(t, TW));
  const h = Math.max(36, 25 + ln.length * 7.5);
  doc.setFillColor(...BLUE); doc.rect(0, 0, W, h, 'F'); doc.setTextColor(255, 255, 255); doc.text(ln, 14, 14, { lineHeightFactor: 1.25 });
  let y = 14 + ln.length * 7.5; doc.setFontSize(12); doc.text(siklus, 14, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(doc.splitTextToSize(sub, TW)[0], 14, y + 6.5);
  if (logoL || logoR) {
    const x = W - 14 - PW, py = (h - PH) / 2; doc.setFillColor(255, 255, 255); doc.roundedRect(x, py, PW, PH, 2.5, 2.5, 'F');
    if (logoL) doc.addImage(logoL, 'PNG', x + 3, py + 2.6, 22.9, 16.8); if (logoR) doc.addImage(logoR, 'PNG', x + 28.5, py + 3.3, 26.3, 15.4);
  }
  doc.setTextColor(...INK);
  return h + 8;
}
function infoBox(doc, y, pairs) {
  const W = doc.internal.pageSize.getWidth(); const half = (W - 28) / 2; const rowsN = Math.ceil(pairs.length / 2); const h = rowsN * 7.5 + 6;
  doc.setFillColor(...LIGHT); doc.roundedRect(14, y, W - 28, h, 2.5, 2.5, 'F');
  pairs.forEach(([k, v], i) => { const x = 20 + (i % 2) * half, yy = y + 8 + Math.floor(i / 2) * 7.5; doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUT); doc.text(k + ':', x, yy); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...(k === 'Siklus' ? BLUE2 : INK)); doc.text(doc.splitTextToSize(String(v ?? '-'), half - 34)[0] || '-', x + 26, yy); });
  doc.setTextColor(...INK);
  return y + h + 7;
}
function ensure(doc, y, need) { const H = doc.internal.pageSize.getHeight(); if (y + need > H - 18) { doc.addPage(); return 20; } return y; }
function section(doc, y, title) {
  const W = doc.internal.pageSize.getWidth(); y = ensure(doc, y, 22);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(...BLUE); doc.text(title, 14, y);
  doc.setDrawColor(...BLUE2); doc.setLineWidth(0.4); doc.line(14, y + 2, W - 14, y + 2); doc.setTextColor(...INK);
  return y + 8;
}
function table(doc, y, head, body, opt = {}) {
  doc.autoTable({ startY: y, head: [head], body, theme: 'plain', styles: { fontSize: opt.rapat ? 8.5 : 9, cellPadding: opt.rapat ? 1.7 : 2.4, font: 'helvetica', textColor: INK, lineColor: [226, 232, 240], lineWidth: { bottom: 0.2 } }, headStyles: { fillColor: BLUE, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [246, 249, 252] }, margin: { left: 14, right: 14, top: 20 }, ...opt });
  return doc.lastAutoTable.finalY + 8;
}
function photos(doc, y, ps, max, reserve = 0) {
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const list_ = ps.slice(0, max); if (!list_.length) { doc.setFontSize(9); doc.setTextColor(...MUT); doc.setFont('helvetica', 'italic'); doc.text('Tidak ada foto pada sesi ini.', 14, y); return y + 8; }
  const gap = 5; let kol = 2, w = (W - 28 - gap) / 2, h = w * 0.68;
  // perkecil foto agar tanda tangan tetap di halaman yang sama (minimal tinggi 32 mm)
  if (reserve) { const rows = Math.ceil(list_.length / 2), avail = H - 18 - reserve - y; if (rows * (h + gap) > avail) { const h2 = avail / rows - gap; if (h2 >= 32) { h = h2; w = h / 0.68; } else if (list_.length > 2) { kol = list_.length; w = Math.min(60, (W - 28 - gap * (kol - 1)) / kol); h = w * 0.68; } } }
  const x0 = 14 + ((W - 28) - (w * kol + gap * (kol - 1))) / 2;
  list_.forEach((p, k) => {
    if (k % kol === 0) y = ensure(doc, y, h + 4);
    const x = x0 + (k % kol) * (w + gap);
    try { const pr = doc.getImageProperties(p); const r = Math.min(w / pr.width, h / pr.height); const iw = pr.width * r, ih = pr.height * r; doc.setFillColor(241, 245, 249); doc.rect(x, y, w, h, 'F'); doc.addImage(p, imgFmt(p), x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); } catch { }
    if (k % kol === kol - 1 || k === list_.length - 1) y += h + gap;
  });
  return y + 2;
}
// tempel tanda tangan sesuai perbandingan aslinya (tidak gepeng), alasnya di garis nama
function ttdGambar(doc, img, cx, bawah, mw, mh) { const p = doc.getImageProperties(img), k = Math.min(mw / p.width, mh / p.height), w = p.width * k, h = p.height * k; doc.addImage(img, imgFmt(img), cx - w / 2, bawah - h, w, h); }
function signs(doc, y, blocks) {
  const W = doc.internal.pageSize.getWidth(); y = ensure(doc, y + 2, 36);
  const colW = (W - 28) / blocks.length;
  blocks.forEach(b => {
    if (!b) return;
    const i = blocks.indexOf(b); const cx = 14 + colW * i + colW / 2;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...INK); doc.text(b.title, cx, y, { align: 'center' });
    if (b.img) { try { ttdGambar(doc, b.img, cx, y + 23, 44, 20); } catch { } }
    doc.setDrawColor(148, 163, 184); doc.setLineWidth(0.3); doc.line(cx - 32, y + 22, cx + 32, y + 22);
    doc.text(b.name || ' ', cx, y + 27, { align: 'center' });
    if (b.sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUT); doc.text(b.sub, cx, y + 32, { align: 'center' }); }
  });
  return y + 36;
}
// 5 bintang digambar sebagai bentuk (huruf bawaan PDF tidak punya simbol bintang)
function pdfStars(doc, x, y, n, kosong = [200, 206, 194]) {
  for (let i = 0; i < 5; i++) {
    const pt = k => { const r = k % 2 ? 0.75 : 1.8, a = -Math.PI / 2 + k * Math.PI / 5; return [x + i * 4.1 + r * Math.cos(a), y + r * Math.sin(a)]; };
    const p = Array.from({ length: 10 }, (_, k) => pt(k)); doc.setFillColor(...(i < n ? [245, 158, 11] : kosong));
    doc.lines(p.slice(1).map((q, k) => [q[0] - p[k][0], q[1] - p[k][1]]), p[0][0], p[0][1], [1, 1], 'F', true);
  }
}
// gambar logo → data PNG kecil (disimpan sementara supaya cepat)
const logoCache = {};
const gambar = src => logoCache[src] ??= new Promise(res => { const im = new Image(); im.onload = () => { const k = Math.min(1, 420 / im.width), cv = document.createElement('canvas'); cv.width = im.width * k; cv.height = im.height * k; cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/png')); }; im.onerror = () => res(null); im.src = src; });
function footer(doc, text) {
  const n = doc.getNumberOfPages(); const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.3); doc.line(14, H - 13, W - 14, H - 13); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUT); doc.text(text, 14, H - 8); doc.text(`Halaman ${i} dari ${n}`, W - 14, H - 8, { align: 'right' }); }
}
