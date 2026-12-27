// ABSEN PERTEMUAN — tiap latihan cukup absen + foto. Materi & bintang diisi sekali per siklus di evaluasi.js
import { S, list, get, add, set, update } from '../data.js?v=20261227q';
import { $, $$, esc, ic, paint, toast, busy, empty, avatar, tgl, ymd, compressImage, copyText, confirmDlg, modal, waLink, tglP } from '../ui.js?v=20261227q';
import { cycleState, sortName, pesertaSiklus, posisiSiklus } from '../logic.js?v=20261227q';
import { gantiHari, gantiInfo } from './gantihari.js?v=20261227q';
import { ubahTanggal, hapusPertemuan, cekSiklus, simpanSiklus } from './ubahsiklus.js?v=20261227q';
import { newPdf, pdfHead, pdfTable, savePdf, imgFmt } from '../export.js?v=20261227q';

export const reportText = r => {
  const L = [`*LAPORAN LATIHAN — ${String(S.settings.name || '').toUpperCase()}*`, `${r.className} · ${r.label || tgl(r.date)}`, '', `*Kehadiran (${(r.present || []).length} siswa)*`];
  (r.present || []).forEach((n, i) => L.push(`${i + 1}. ${n} ✅`));
  if ((r.absent || []).length) L.push(`Tidak hadir: ${r.absent.join(', ')}`);
  if (r.trial) L.push(`Siswa trial: ${r.trial}`);
  if ((r.materials || []).length) { L.push('', '*Materi latihan*'); r.materials.forEach((m, i) => L.push(`${i + 1}. ${m}`)); }
  if ((r.achievements || []).length) { L.push('', '*⭐ Kemampuan baru dikuasai*'); r.achievements.forEach(a => L.push(`• ${a}`)); }
  if (r.closing) L.push('', r.closing);
  return L.join('\n');
};

// opt dari tabel siklus: { info, pindah(tanggal|'evaluasi'), tersimpan(tanggal, info), tutup(), kotor }. Dibuka lewat alamat lama #/sesi/… → dialihkan ke tabel.
const alihkan = ke => { history.replaceState(null, '', '#/schedule/siklus/' + ke); dispatchEvent(new HashChangeEvent('hashchange')); };

export default async function render(root, [classId, dateParam], opt = {}) {
  const c = await get('classes', classId);
  if (!c) { root.innerHTML = empty('Kelas tidak ditemukan', 'calendar-x'); return; }
  let date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam || '') ? dateParam : ymd();
  const [all, attDoc, reps] = await Promise.all([
    list('students'),
    get('attendance', `${classId}_${date}`).catch(() => null), list('reports', [['classId', '==', classId]])
  ]);
  // anggota kelas + siswa yang sudah tercatat di absen tanggal ini (walau sekarang sudah keluar/pindah)
  const tercatat = (attDoc && attDoc.records) || {};
  const old = reps.find(r => r.date === date);
  // hanya tanggal pertemuan yang ditetapkan di Jadwal yang bisa diisi
  const st = cycleState(c, reps);
  if (!old && !st.cys.some(x => x.slots.some(t => t.date === date && !t.r))) {
    if (opt.pindah) { root.innerHTML = `<div class="card">${empty('Tanggal ini sudah tidak ada di siklus. Pilih tanggal lain di tabel.', 'calendar-x')}</div>`; paint(); return; }
    return alihkan(st.next ? `${st.next.k}/${classId}/${st.next.date}` : `${st.baru}/${classId}`); }
  if (!opt.pindah) return alihkan(`${st.cys.find(x => x.slots.some(t => t.date === date)).k}/${classId}/${date}`);
  const cy = st.cys.find(x => x.slots.some(t => t.date === date)), slot = cy.slots.find(t => t.date === date);
  const ikut = pesertaSiklus(c, cy.k, all), studs = all.filter(s => tercatat[s.id] || ikut.includes(s)).sort(sortName);
  const off = all.filter(s => s.classId === classId && !studs.includes(s)).sort(sortName);
  const terisi = cy.slots.filter(t => t.r).length + (old ? 0 : 1), pos = { n: slot.n, cy: { k: cy.k, per: cy.per, done: terisi >= cy.per } };
  let nanti = !old && date > ymd(); // belum waktunya
  // state
  const att = {}; studs.forEach(s => att[s.id] = (attDoc && attDoc.records[s.id]) || 'H');
  let ubah = false; const rep = opt.info; opt.kotor = () => ubah;
  const photos = old ? [...(old.photos || [])] : [];
  let trial = old ? old.trial || '' : '';

  const count = () => Object.values(att).filter(v => v === 'H').length;
  const draw = () => {
    root.innerHTML = `<div class="sik-kepala"><div><h2>Pertemuan ${pos.n} dari ${pos.cy.per} · ${tgl(date)}</h2>${old ? `<span class="badge ok">${ic('check')} Sudah tersimpan, bisa diedit</span>` : ''}</div>
      <div class="row gap">${slot.r ? `<button type="button" class="btn soft sm" id="ut">${ic('calendar-days')} Ubah tanggal</button><button type="button" class="btn ghost sm" id="hp" style="color:var(--bad)">${ic('trash-2')} Hapus</button>` : `<button type="button" class="btn soft sm" id="gs">${ic('repeat')} Ganti hari</button>`}<button type="button" class="icon-btn" id="tt" aria-label="Tutup">${ic('x')}</button></div></div>
    ${rep && !ubah ? hasilSimpan() : ''}
    ${nanti ? `<div class="note" style="margin-bottom:.8rem">${ic('calendar-clock')}<div>Pertemuan ${slot.n} dijadwalkan <b>${tgl(date)}</b>. Hari itu belum tiba. Kalau latihannya sudah berlangsung di tanggal lain, isi saja absen dan fotonya. Tanggalnya ditanyakan saat menyimpan.</div></div>` : ''}
    ${gantiInfo(c, date) ? `<div class="note" style="margin-bottom:.8rem">${ic('repeat')}<div>Hari pengganti dari <b>${tgl(gantiInfo(c, date).dari)}</b>${gantiInfo(c, date).alasan ? ` (${esc(gantiInfo(c, date).alasan)})` : ''}.</div></div>` : ''}
    <section class="card sec" id="s1"><h2>Absen ${count()}/${studs.length} hadir <span class="muted small" style="font-weight:600">— semua sudah "Hadir", ketuk yang tidak datang</span></h2>
      ${studs.length ? studs.map(s => `<div class="who-row">${avatar(s.name, 'sm')}<span class="nm">${esc(s.name)}</span>
        <button class="pill-btn h ${att[s.id] === 'H' ? 'on' : ''}" data-a="${s.id}" data-v="H" aria-label="${esc(s.name)} hadir">Hadir</button>
        <button class="pill-btn i ${['I', 'S'].includes(att[s.id]) ? 'on' : ''}" data-a="${s.id}" data-v="I" aria-label="${esc(s.name)} izin atau sakit">Izin</button>
        <button class="pill-btn a ${att[s.id] === 'A' ? 'on' : ''}" data-a="${s.id}" data-v="A" aria-label="${esc(s.name)} tidak hadir">Absen</button></div>`).join('')
        : empty('Belum ada siswa di kelas ini. Tambahkan lewat Jadwal → tombol Siswa.', 'users')}
      <div class="row-between small" style="margin-top:.7rem"><span class="muted">${off.length ? `Tidak ikut siklus ${cy.k}: ${off.map(s => `${esc(s.name)} (${posisiSiklus(c, s, cy.k) === 'libur' ? 'libur' : esc((s.status || 'berhenti').toLowerCase())})`).join(', ')}` : 'Ada yang libur atau tidak lanjut?'}</span><button type="button" class="btn ghost sm" id="pst">${ic('user-minus')} Atur</button></div>
      <label class="f" style="margin-top:.8rem"><span>Siswa trial / tamu (opsional)</span><input id="trial" value="${esc(trial)}" placeholder="Nama, pisahkan dengan koma"></label>
    </section>

    <section class="card sec" id="s2"><h2>Foto kegiatan <span class="muted small" style="font-weight:600">(maks. 4)</span></h2>
      <div class="photos">${photos.map((p, i) => `<figure><img src="${p}" alt="Foto ${i + 1}"><button type="button" data-rp="${i}" aria-label="Hapus foto">${ic('x')}</button></figure>`).join('')}</div>
      ${photos.length < 4 ? `<label class="drop" style="margin-top:.5rem">${ic('camera')}<span>Ambil / pilih foto</span><input type="file" accept="image/*" multiple id="pf" hidden></label>` : ''}
    </section>
    <p class="muted small" style="margin:.8rem 0 0">Materi dan bintang diisi sekali saja setelah absen ${pos.cy.per} pertemuan siklus ini lengkap.</p>
    <div class="savebar"><button class="btn pri" id="sv" ${studs.length ? '' : 'disabled'}>${ic('check')} Simpan Pertemuan ${pos.n}</button></div>`;
    paint(); bind();
  };

  const bind = () => {
    $$('[data-a]', root).forEach(b => b.onclick = () => { att[b.dataset.a] = b.dataset.v; ubah = true; keepScroll(draw); });
    $('#tt', root).onclick = opt.tutup; $('#pst', root).onclick = () => opt.peserta(date);
    const buka = t => { ubah = false; opt.pindah(t); }, text = rep && reportText(rep);
    const lj = $('#lj', root); if (lj) lj.onclick = () => opt.pindah(lj.dataset.ke);
    const cp = $('#cp', root); if (cp) { cp.onclick = () => copyText(text); $('#pd', root).onclick = e => busy(e.currentTarget, () => reportPdfSave(rep)); }
    const gs = $('#gs', root); if (gs) gs.onclick = () => gantiHari(c, st, slot, buka);
    const ut = $('#ut', root); if (ut) ut.onclick = async () => { if (ubah && !(await confirmDlg('Absen atau foto yang baru diubah belum disimpan dan akan hilang. Lanjut ubah tanggal?', 'Lanjut', false))) return; ubahTanggal(c, st, slot, buka); };
    const hp = $('#hp', root); if (hp) hp.onclick = () => busy(hp, async () => { if (await hapusPertemuan(c, st, slot)) buka(date); });
    $('#trial', root).oninput = e => { trial = e.target.value; ubah = true; };
    $$('[data-rp]', root).forEach(b => b.onclick = () => { photos.splice(+b.dataset.rp, 1); ubah = true; keepScroll(draw); });
    const pf = $('#pf', root);
    if (pf) pf.onchange = async () => { for (const f of [...pf.files].slice(0, 4 - photos.length)) { try { photos.push(await compressImage(f, 900, 0.6)); ubah = true; } catch (e) { toast(e.message, 'err'); } } keepScroll(draw); };
    $('#sv', root).onclick = e => save(e.currentTarget);
  };
  const keepScroll = fn => { const y = window.scrollY; fn(); window.scrollTo(0, y); };

  // jadwalnya belum tiba tetapi absen sudah mau disimpan: tanyakan kapan latihannya, lalu tanggal pertemuan ikut dibetulkan
  const tanyaTanggal = () => new Promise(res => {
    let hasil = false;
    const m = modal({ title: `Kapan pertemuan ${slot.n} berlangsung?`, body: `<p style="margin-top:0">Di jadwal, pertemuan ini tanggal <b>${tgl(date)}</b> dan hari itu belum tiba. Pilih tanggal latihan yang sebenarnya. Absen dan foto yang sudah diisi tidak hilang.</p>
      <form class="form" id="tf"><label class="f"><span>Tanggal latihan</span><input type="date" name="t" max="${ymd()}" required></label><p class="small" id="tk" style="margin:0" role="status"></p></form>`,
      foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="tg">${ic('check')} Simpan</button>` });
    const f = $('#tf', m.el), kt = $('#tk', m.el);
    const cek = () => { kt.style.color = ''; const v = f.t.value; if (!v) { kt.textContent = ''; return null; }
      try { if (v > ymd()) throw new Error('Tanggal itu belum tiba'); const x = cy.slots.map(t => t === slot ? v : t.date), s = cekSiklus(st, cy.k, cy.k, x); if (s) throw new Error(s); kt.textContent = `Jadwal siklus ${cy.k} menjadi: ` + [...x].sort().map(tglP).join(' · '); return x; }
      catch (e) { kt.textContent = e.message; kt.style.color = 'var(--bad)'; return null; } };
    f.t.oninput = cek; f.onsubmit = e => { e.preventDefault(); $('#tg', m.el).click(); };
    $('#tg', m.el).onclick = e => {
      if (!f.t.value) return toast('Pilih tanggal latihannya dulu', 'err'); const patch = cek(), baru = f.t.value; if (!patch) return;
      busy(e.currentTarget, async () => {
        await simpanSiklus(c, st, cy.k, cy.k, patch);
        cy.slots.sort((a, b) => (a === slot ? baru : a.date).localeCompare(b === slot ? baru : b.date)).forEach((t, i) => { t.i = i; t.n = i + 1; }); pos.n = slot.n; // urutan mengikuti tanggal
        date = slot.date = baru; nanti = false; hasil = true; m.close();
      });
    };
    new MutationObserver((_, o) => { if (!document.body.contains(m.el)) { o.disconnect(); res(hasil); } }).observe(document.body, { childList: true });
  });

  async function save(btn) {
    if (nanti) { if (!(await tanyaTanggal())) return; keepScroll(draw); btn = $('#sv', root); }
    if (!photos.length && !(await confirmDlg('Foto kegiatan belum ada, padahal dipakai di laporan management. Tetap simpan? (Bisa ditambah nanti)', 'Tetap simpan', false))) return;
    await busy(btn, async () => {
      // 1) absensi
      const records = {}; studs.forEach(s => records[s.id] = att[s.id]);
      await set('attendance', `${classId}_${date}`, { classId, date, records, by: S.profile.name, updatedAt: new Date().toISOString() });
      // 2) catatan pertemuan (materi lama, bila ada, tidak disentuh)
      const isi = { type: 'harian', classId, className: c.name, date, label: tgl(date),
        presentIds: studs.filter(s => att[s.id] === 'H').map(s => s.id), present: studs.filter(s => att[s.id] === 'H').map(s => s.name),
        absent: studs.filter(s => att[s.id] !== 'H').map(s => s.name + (att[s.id] === 'A' ? '' : ' (izin)')),
        trial: trial.trim(), photos, author: S.profile.name, updatedAt: new Date().toISOString() };
      const baru = { materials: [], achievements: [], closing: S.settings.dailyClosing || '' };
      if (old) await update('reports', old.id, isi); else await add('reports', { ...baru, ...isi, createdAt: new Date().toISOString() });
      toast(`Absen pertemuan ${pos.n} tersimpan`); ubah = false; await opt.tersimpan(date, { ...baru, ...(old || {}), ...isi });
    });
  }

  // setelah disimpan tetap di sini: tombol lanjut & pesan WhatsApp tampil di atas isian
  function hasilSimpan() {
    const lanjut = cy.slots.find(t => !t.r), ev = cy.done && !cy.siap;
    return `<div class="note ok" style="margin-bottom:.8rem">${ic('circle-check')}<div style="flex:1"><b>Pertemuan ${pos.n} tersimpan.</b> ${ev ? `Absen siklus ${cy.k} sudah lengkap, tinggal evaluasi.` : lanjut ? `${cy.reps.length} dari ${cy.per} pertemuan sudah terisi.` : ''}
      <div class="row gap" style="margin-top:.6rem">${ev ? `<button type="button" class="btn pri sm" id="lj" data-ke="evaluasi">${ic('star')} Isi evaluasi siklus ${cy.k}</button>` : lanjut ? `<button type="button" class="btn pri sm" id="lj" data-ke="${lanjut.date}">Isi pertemuan ${lanjut.n} ${ic('arrow-right')}</button>` : ''}
        <a class="btn wa sm" target="_blank" rel="noopener" href="${esc(waLink('', reportText(rep)))}">${ic('send')} Kirim WA</a><button type="button" class="btn ghost sm" id="cp">${ic('copy')} Salin pesan</button><button type="button" class="btn ghost sm" id="pd">${ic('file-down')} PDF</button></div></div></div>`;
  }
  draw();
}

export async function reportPdfSave(r) {
  const doc = await newPdf();
  let y = pdfHead(doc, 'Laporan Latihan — ' + r.className, r.label || tgl(r.date));
  y = pdfTable(doc, y, ['No', 'Hadir'], (r.present || []).map((n, k) => [k + 1, n]).concat(r.trial ? [['Trial', r.trial]] : []));
  if ((r.absent || []).length) y = pdfTable(doc, y, ['Tidak hadir'], r.absent.map(n => [n]));
  if ((r.materials || []).length) y = pdfTable(doc, y, ['No', 'Materi Latihan'], (r.materials || []).map((n, k) => [k + 1, n]));
  if ((r.achievements || []).length) y = pdfTable(doc, y, ['Kemampuan baru dikuasai'], r.achievements.map(n => [n]));
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const ps = r.photos || [];
  if (ps.length) { const w = (W - 34) / 2, h = w * 0.66; ps.forEach((p, k) => { if (k % 2 === 0 && y + h > H - 20) { doc.addPage(); y = 20; } try { doc.addImage(p, imgFmt(p), 14 + (k % 2) * (w + 6), y, w, h); } catch { } if (k % 2 === 1 || k === ps.length - 1) y += h + 6; }); }
  savePdf(doc, `laporan-${String(r.className).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${r.date}`);
}
