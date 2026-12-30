// JADWAL → TAB SIKLUS: pilih satu siklus, lalu masukkan sendiri kelas yang ikut beserta tanggal pertemuannya.
// Disimpan di classes.siklus = { '3': ['2026-11-29', …] }.
import { list, sekaligus, isAdmin } from '../data.js?v=20261230b';
import { $, $$, esc, ic, paint, toast, modal, confirmDlg, busy, pageHead, empty, DAYS, tglP, ymd } from '../ui.js?v=20261230b';
import { pesertaSiklus, posisiSiklus, cycleState, tulisSiklus, usulTanggal, mingguan, timeSort } from '../logic.js?v=20261230b';
import { tambahPertemuan, cekSiklus, simpanSiklus, hapusPertemuan, hapusSiklus } from './ubahsiklus.js?v=20261230b';
import { aturPeserta, barisPeserta, bacaPeserta, tulisPeserta } from './peserta.js?v=20261230b';
import { syncSoon } from './kelasboard.js?v=20261230b';
import { gantiHari, gantiInfo } from './gantihari.js?v=20261230b';
import { classForm, memberModal } from './schedule.js?v=20261230b';
import sesi from './sesi.js?v=20261230b';
import evaluasi from './evaluasi.js?v=20261230b';
import { unduhDokumen } from './dokumen.js?v=20261230b';

export const tabsJadwal = on => `<div class="tabs" role="tablist">${[['siklus', 'Tabel Siklus', 'refresh-cw'], ['kelas', 'Detail Kelas', 'calendar-days']].map(([k, l, i]) => `<a role="tab" href="#/schedule/${k}" class="${on === k ? 'on' : ''}" aria-selected="${on === k}">${ic(i)} ${l}</a>`).join('')}</div>`;

// Satu halaman kerja: tiap baris = satu kelas. Absen, foto & evaluasi terbuka tepat di bawah barisnya dan tetap di sini setelah disimpan.
// alamat: #/schedule/siklus/<k>/<kelas>/<tanggal | evaluasi>; tanpa tanggal & kelas belum ikut → pilihan memasukkan kelas
export async function tabSiklus(root, [, k0, cid0, isi0]) {
  let classes, rows, students, levels, k = +k0 >= 1 && +k0 <= 99 ? +k0 : 0, kini = null, giliran = 0;
  const panel = document.createElement('div'); panel.className = 'sik-isi';
  const muat = async () => {
    let reports; [classes, students, reports, levels] = await Promise.all([list('classes'), list('students'), list('reports'), list('levels')]);
    rows = [...classes].sort(timeSort).map(c => ({ c, st: cycleState(c, reports) }));
    if (!k) try { k = +sessionStorage.getItem('sp_siklus') || 0; } catch { } // kembali ke siklus yang terakhir dibuka
    if (!k) k = Math.max(1, ...rows.filter(x => x.st.run).map(x => x.st.run.k), rows.some(x => x.st.run) ? 1 : Math.max(1, ...rows.flatMap(x => x.st.cys.map(y => y.k))));
  };
  const cari = id => rows.find(x => x.c.id === id), siklusnya = x => x.st.cys.find(y => y.k === k);
  const alamat = () => { try { sessionStorage.setItem('sp_siklus', k); } catch { } history.replaceState(null, '', `#/schedule/siklus/${k}${kini ? `/${kini.cid}/${kini.isi}` : ''}`); };
  const luar = () => rows.filter(x => !siklusnya(x) && x.c.status !== 'Selesai');

  const baris = x => {
    const { c, st } = x, y = siklusnya(x), n = pesertaSiklus(c, k, students).length, off = students.filter(s => s.classId === c.id && posisiSiklus(c, s, k) === 'libur').length, nx = y.slots.find(t => !t.r), on = kini && kini.cid === c.id;
    return `<div class="sik-row ${on ? 'on' : ''}" data-row="${c.id}">
      <div class="sik-nm"><b>${esc(c.name)}</b><small>${DAYS[c.day]} ${esc(c.start)}</small> <button type="button" class="lnk2" data-ps1 aria-label="Atur siswa ${esc(c.name)} siklus ${k}">${n} siswa${off ? ` · ${off} libur` : ''}</button></div>
      <div class="cyc pilih">${y.slots.map(t => `<button type="button" data-b="${t.date}" class="${t.r ? 'on' : t === nx ? 'nx' : ''} ${on && kini.isi === t.date ? 'ini' : ''}" aria-label="${esc(c.name)} pertemuan ${t.n}, ${tglP(t.date)}, ${t.r ? 'sudah diisi' : 'belum diisi'}"><small>${t.r ? '✓' : t.n}</small>${tglP(t.date)}${gantiInfo(c, t.date) ? '<small>pengganti</small>' : ''}</button>`).join('')}<button type="button" class="tbp" data-tp aria-label="Tambah pertemuan ${esc(c.name)}" title="Tambah pertemuan">${ic('plus')}</button></div>
      <div class="sik-ev"><button type="button" class="btn sm ${y.siap ? 'soft' : y.done ? 'pri' : 'ghost'}" data-b="evaluasi" ${y.done ? '' : 'disabled title="Terbuka setelah semua absen terisi"'}>${ic(y.done ? 'star' : 'lock')} Evaluasi${y.siap ? ' ✓' : ''}</button></div>
      <div class="sik-dok">${y.siap ? `<button type="button" class="btn ghost sm" data-d="laporan" title="Unduh Laporan Management (PDF)">${ic('file-down')} Laporan</button><button type="button" class="btn ghost sm" data-d="raport" title="Unduh raport semua siswa (PDF)">${ic('file-down')} Raport</button><a class="btn ghost sm" href="#/invoice/${k}" title="Buka invoice honor siklus ${k}">${ic('receipt')} Invoice</a>` : `<span class="muted small">Dokumen terbuka setelah evaluasi</span>`}</div>
      <button type="button" class="icon-btn sik-mn" data-menu aria-label="Kelola ${esc(c.name)}">${ic('ellipsis-vertical')}</button></div>`;
  };

  const draw = () => {
    const y0 = window.scrollY, masuk = rows.filter(siklusnya), sisa = luar(), maks = Math.max(1, ...rows.flatMap(x => x.st.cys.map(y => y.k)));
    const jml = q => rows.filter(x => x.st.cys.some(z => z.k === q)).length;
    root.innerHTML = pageHead('Jadwal', 'Ketuk tanggal untuk mengisi absen & foto. Semuanya dikerjakan di halaman ini.', `<a class="btn ghost" href="#/schedule/atur">${ic('move')} Atur Siswa</a>${isAdmin() ? `<button class="btn pri" id="addC">${ic('plus')} Tambah Kelas</button>` : ''}`) + tabsJadwal('siklus') +
      `<div class="chips">${Array.from({ length: Math.max(maks + 1, k) }, (_, i) => i + 1).map(q => `<button type="button" class="chip ${q === k ? 'on' : ''}" data-q="${q}">Siklus ${q}${jml(q) ? ` (${jml(q)})` : ''}</button>`).join('')}</div>
      <div class="sik">${masuk.length ? `<div class="sik-row sik-h"><span>Kelas</span><span>Pertemuan</span><span>Evaluasi</span><span>Dokumen</span><span></span></div>${masuk.map(baris).join('')}` : `<div style="padding:1rem">${empty(classes.length ? `Belum ada kelas di siklus ${k}. Masukkan dari daftar di bawah.` : 'Belum ada kelas. Tekan "Tambah Kelas".', 'calendar-plus')}</div>`}</div>
      ${sisa.length ? `<div class="card" style="margin-top:1rem"><div class="row-between"><h2 class="h2" style="margin:0">Belum masuk siklus ${k}</h2>${sisa.length > 1 ? `<button class="btn ghost sm" id="tb">${ic('plus')} Masukkan beberapa</button>` : ''}</div>${sisa.map(({ c, st }) => `<div class="row-between" style="padding:.55rem 0;border-top:1px solid var(--line);margin-top:.55rem"><span><b>${esc(c.name)}</b><br><small class="muted">${DAYS[c.day]} ${esc(c.start)}${st.cys.length ? ` · terakhir siklus ${st.cys[st.cys.length - 1].k}` : ''}</small></span><button class="btn soft sm" data-masuk="${c.id}">${ic('plus')} Masukkan</button></div>`).join('')}</div>` : ''}`;
    const r = kini && $(`[data-row="${kini.cid}"]`, root); if (r) r.after(panel);
    paint(); window.scrollTo(0, y0);
  };
  const segar = async () => { await muat(); if (kini && !(cari(kini.cid) && siklusnya(cari(kini.cid)))) kini = null; alamat(); draw(); };
  const again = async ke => { kini = null; if (ke) k = ke; await segar(); };
  const kotorBoleh = async () => !(kini && kini.opt && kini.opt.kotor && kini.opt.kotor()) || confirmDlg('Isian yang baru diubah belum disimpan dan akan hilang. Lanjut?', 'Lanjut', false);
  const keBaris = () => { const r = kini && $(`[data-row="${kini.cid}"]`, root); if (r) r.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

  // buka absen satu tanggal atau evaluasi di bawah baris kelasnya; info = hasil simpan yang baru saja terjadi
  async function buka(cid, isi, info) {
    const my = ++giliran, opt = { info, pindah: async (d, i) => { if (i || await kotorBoleh()) return buka(cid, d, i); }, tersimpan: (d, i) => buka(cid, d, i), tutup, peserta: async d => { if (!(await kotorBoleh())) return; const x = cari(cid); aturPeserta(x.c, x.st, k, students, () => { syncSoon(); buka(cid, d); }); } };
    kini = { cid, isi, opt }; await segar(); if (!kini || my !== giliran) return;
    if (!info) panel.innerHTML = '<div class="loading"><span class="spin"></span></div>';
    const box = document.createElement('div');
    try { await (isi === 'evaluasi' ? evaluasi : sesi)(box, [cid, isi === 'evaluasi' ? k : isi], opt); }
    catch (e) { console.error(e); box.innerHTML = `<div class="card err">${ic('triangle-alert')} <b>Gagal memuat.</b> Periksa internet lalu ketuk lagi tanggalnya.</div>`; }
    if (my !== giliran) return;
    panel.replaceChildren(box); paint(); keBaris();
  }
  async function tutup() { if (!(await kotorBoleh())) return; giliran++; kini = null; alamat(); draw(); }

  root.onclick = async e => {
    const b = e.target.closest('button'); if (!b || panel.contains(b) || !root.contains(b)) return;
    const row = b.closest('[data-row]'), x = row && cari(row.dataset.row);
    if (b.dataset.b) { const sama = kini && kini.cid === x.c.id && kini.isi === b.dataset.b; if (sama) return tutup(); if (await kotorBoleh()) buka(x.c.id, b.dataset.b); }
    else if ('ps1' in b.dataset) { if (await kotorBoleh()) aturPeserta(x.c, x.st, k, students, () => { syncSoon(); again(); }); }
    else if ('tp' in b.dataset) { if (await kotorBoleh()) tambahPertemuan(x.c, x.st, k, d => buka(x.c.id, d)); }
    else if (b.dataset.d) busy(b, () => unduhDokumen(b.dataset.d, x.c.id, k));
    else if (b.dataset.q) { if (!(await kotorBoleh())) return; giliran++; kini = null; k = +b.dataset.q; alamat(); draw(); }
    else if (b.dataset.masuk) { const y = luar().filter(z => z.c.id === b.dataset.masuk); tambah(k, y, students, again, b.dataset.masuk); }
    else if (b.id === 'tb') tambah(k, luar(), students, again);
    else if (b.id === 'addC') classForm(null, levels, again, classes, k);
    else if ('menu' in b.dataset) menu(x);
  };
  const menu = async x => {
    if (!(await kotorBoleh())) return; const { c, st } = x, nx = siklusnya(x).slots.find(t => !t.r);
    const m = modal({ title: c.name, body: `<div class="sik-menu">${[['ps', 'user-minus', `Siswa libur / tidak lanjut di siklus ${k}`], ['siswa', 'users', 'Atur siswa di kelas ini'], ['tgl', 'calendar-days', 'Ubah tanggal, jumlah pertemuan, nomor siklus'], ...(nx ? [['ganti', 'repeat', 'Ganti hari + pesan ke orang tua']] : []), ['kelas', 'pencil', 'Ubah data kelas'], ['hapus', 'trash-2', `Hapus dari siklus ${k}`]].map(([a, i, l]) => `<button type="button" class="btn ghost block" data-m="${a}" ${a === 'hapus' ? 'style="color:var(--bad)"' : ''}>${ic(i)} ${l}</button>`).join('')}</div>` });
    m.el.addEventListener('click', async e => {
      const a = (e.target.closest('[data-m]') || { dataset: {} }).dataset.m; if (!a) return; m.close();
      if (a === 'ps') aturPeserta(c, st, k, students, () => { syncSoon(); again(); });
      if (a === 'siswa') memberModal(c, students, again); if (a === 'tgl') ubah(x, k, again); if (a === 'kelas') classForm(c, levels, again, classes);
      if (a === 'ganti') gantiHari(c, st, nx, () => again()); if (a === 'hapus') { try { if (await hapusSiklus(c, st, k)) again(); } catch (er) { console.error(er); toast('Gagal menghapus. Periksa internet lalu coba lagi.', 'err'); } }
    });
  };

  await muat(); draw();
  const x0 = cid0 && cari(cid0);
  if (x0 && siklusnya(x0) && isi0) await buka(cid0, isi0).then(() => setTimeout(keBaris, 60));
  else if (x0 && !siklusnya(x0)) { alamat(); tambah(k, luar().filter(x => x === x0), students, again, cid0); }
}

// tanggal yang sama tidak boleh dipakai dua siklus di kelas yang sama
const bentrok = (map, k, dates) => { const d = Object.entries(map).find(([q, v]) => +q !== k && v.some(x => dates.includes(x))); return d ? `Ada tanggal yang sudah dipakai di siklus ${d[0]}` : new Set(dates).size < dates.length ? 'Ada tanggal yang sama' : ''; };

function tambah(k, luar, students, again, pilih) {
  const m = modal({
    title: `Masukkan kelas ke siklus ${k}`, wide: true,
    body: `<p class="muted small" style="margin-top:0">Centang kelas yang ikut siklus ${k}, lalu cek tanggal pertemuan pertamanya. Pertemuan berikutnya otomatis berjarak 1 minggu.</p>
      <div id="dk">${luar.map(({ c, st }) => `<div class="card" style="padding:.8rem;margin-bottom:.6rem;box-shadow:none"><label class="check" style="border:0;padding:0"><input type="checkbox" value="${c.id}" ${c.id === pilih || luar.length === 1 ? 'checked' : ''}><span style="flex:1"><b>${esc(c.name)}</b><br><small class="muted">${DAYS[c.day]} ${esc(c.start)}${st.cys.length ? ` · terakhir siklus ${st.cys[st.cys.length - 1].k}` : ''}</small></span></label>
        <div data-t="${c.id}" hidden style="margin-top:.6rem"><label class="f"><span>Tanggal pertemuan 1</span><input type="date" value="${usulTanggal(c, st.map, k)}"></label><div class="cyc" style="margin-top:.5rem"></div>${students.some(s => s.classId === c.id) ? `<details style="margin-top:.7rem" ${luar.length === 1 ? 'open' : ''}><summary class="small" style="cursor:pointer;font-weight:700">Ada siswa yang libur atau tidak lanjut?</summary><div style="margin-top:.4rem">${barisPeserta(c, k, students)}</div></details>` : ''}</div></div>`).join('')}</div>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ok">${ic('check')} Masukkan</button>`
  });
  const dates = c => mingguan($(`[data-t="${c.id}"] input`, m.el).value, +c.totalSessions || 4);
  const lihat = () => { let n = 0; luar.forEach(({ c }) => { const on = $(`#dk input[value="${c.id}"]`, m.el).checked, t = $(`[data-t="${c.id}"]`, m.el); t.hidden = !on; if (on) { n++; $('.cyc', t).innerHTML = dates(c).map((d, i) => `<span><small>${i + 1}</small>${tglP(d)}</span>`).join(''); } }); $('#ok', m.el).disabled = !n; };
  $('#dk', m.el).addEventListener('input', lihat); lihat();
  $('#ok', m.el).onclick = e => {
    const ps = luar.filter(({ c }) => $(`#dk input[value="${c.id}"]`, m.el).checked);
    for (const { c, st } of ps) { const d = dates(c), x = !d.length ? 'Isi tanggal pertemuan 1' : bentrok(st.map, k, d); if (x) return toast(`${c.name}: ${x}`, 'err'); }
    busy(e.currentTarget, async () => { const semua = []; for (const { c, st } of ps) { const map = { ...st.map, [k]: dates(c) }, { patch, ops } = tulisPeserta(c, k, students, map, bacaPeserta($(`[data-t="${c.id}"]`, m.el))); semua.push(...ops, ['update', 'classes', c.id, { ...tulisSiklus(map), ...patch }]); } await sekaligus(semua); syncSoon(); m.close(); toast(`${ps.length} kelas masuk siklus ${k}`); again(); });
  };
}

function ubah({ c, st }, k, again) {
  const y = st.cys.find(z => z.k === k), kosong = !y.reps.length;
  // baris pertemuan: t = pertemuan yang sudah ada, d = tanggal (null = dibuang)
  const brs = y.slots.map(t => ({ t, d: t.date }));
  const m = modal({
    title: `${c.name} · siklus ${k}`, body: `<form id="uf" class="form"><label class="f"><span>Nomor siklus</span><input type="number" name="k" min="1" max="99" required value="${k}"></label>
      <div id="ub" class="form"></div><button type="button" class="btn soft" id="up">${ic('plus')} Tambah pertemuan</button>
      <p class="muted small" style="margin:0">${kosong ? 'Mengganti pertemuan 1 ikut menggeser pertemuan sesudahnya.' : 'Kalau tanggal diubah, absen dan fotonya ikut pindah. Urutan pertemuan mengikuti tanggalnya.'} Tombol merah menghapus isi absen; kalau pertemuannya masih kosong, pertemuan itu dibuang dari siklus.</p></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ok">${ic('check')} Simpan</button>`
  });
  const f = $('#uf', m.el), ada = () => brs.filter(b => b.d !== null);
  const gambar = () => {
    $('#ub', f).innerHTML = brs.map((b, i) => b.d === null ? '' : `<div class="row gap" style="flex-wrap:nowrap;align-items:flex-end"><label class="f" style="flex:1;min-width:0"><span>Pertemuan ${ada().indexOf(b) + 1}${b.t && b.t.r ? ' ✓ absen terisi' : b.t ? '' : ' (baru)'}</span><input type="date" data-i="${i}" required value="${b.d}" ${b.t && b.t.r ? `max="${ymd()}"` : ''}></label>${(b.t && b.t.r) || ada().length > 1 ? `<button type="button" class="btn ghost" data-h="${i}" style="color:var(--bad)" aria-label="${b.t && b.t.r ? 'Hapus isi' : 'Buang'} pertemuan ${ada().indexOf(b) + 1}">${ic('trash-2')}</button>` : ''}</div>`).join(''); paint();
  };
  gambar();
  $('#ub', f).onchange = e => { const i = e.target.dataset.i; if (i == null) return; brs[i].d = e.target.value; if (kosong && brs[i] === ada()[0] && e.target.value) { const a = ada(); mingguan(e.target.value, a.length).forEach((d, j) => a[j].d = d); gambar(); } };
  $('#ub', f).onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; const x = brs[+b.dataset.h];
    if (x.t && x.t.r) return busy(b, async () => { if (await hapusPertemuan(c, st, x.t)) { m.close(); again(); } });
    x.t ? x.d = null : brs.splice(+b.dataset.h, 1); gambar(); };
  $('#up', f).onclick = () => { brs.push({ d: mingguan(ada().map(b => b.d).filter(Boolean).sort().pop() || ymd(), 2)[1] }); gambar(); };
  $('#ok', m.el).onclick = e => {
    $$('[data-i]', f).forEach(x => brs[x.dataset.i].d = x.value);
    const baru = +f.k.value, d = brs.map(b => b.d), x = cekSiklus(st, k, baru, d); if (x) return toast(x, 'err');
    busy(e.currentTarget, async () => { await simpanSiklus(c, st, k, baru, d); m.close(); toast(`Siklus ${baru} disimpan`); again(baru); });
  };
}
