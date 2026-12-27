// JADWAL → TAB SIKLUS: pilih satu siklus, lalu masukkan sendiri kelas yang ikut beserta tanggal pertemuannya.
// Disimpan di classes.siklus = { '3': ['2026-11-29', …] }.
import { list, update } from '../data.js?v=20261227k';
import { $, $$, esc, ic, paint, toast, modal, confirmDlg, busy, pageHead, empty, DAYS, tgl, tglP } from '../ui.js?v=20261227k';
import { cycleState, tulisSiklus, usulTanggal, mingguan, timeSort } from '../logic.js?v=20261227k';
import { gantiInfo } from './gantihari.js?v=20261227k';

export const tabsJadwal = on => `<div class="tabs" role="tablist">${[['', 'Kelas', 'calendar-days'], ['siklus', 'Siklus', 'refresh-cw']].map(([k, l, i]) => `<a role="tab" href="#/schedule${k ? '/' + k : ''}" class="${on === k ? 'on' : ''}" aria-selected="${on === k}">${ic(i)} ${l}</a>`).join('')}</div>`;

export async function tabSiklus(root, [, k0, buka]) {
  const [classes, students, reports] = await Promise.all([list('classes'), list('students'), list('reports')]);
  const rows = classes.sort(timeSort).map(c => ({ c, st: cycleState(c, reports), n: students.filter(s => s.classId === c.id && (s.status || 'Aktif') === 'Aktif').length }));
  const maks = Math.max(1, ...rows.flatMap(x => x.st.cys.map(y => y.k)));
  const k = +k0 >= 1 && +k0 <= 99 ? +k0 : Math.max(1, ...rows.filter(x => x.st.run).map(x => x.st.run.k), rows.some(x => x.st.run) ? 1 : maks);
  const isi = y => rows.filter(x => x.st.cys.some(z => z.k === y)).length;
  const masuk = rows.filter(x => x.st.cys.some(y => y.k === k)), luar = rows.filter(x => !masuk.includes(x) && x.c.status !== 'Selesai');
  const again = y => { const h = `#/schedule/siklus/${y || k}`; if (location.hash === h) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = h; };

  root.innerHTML = pageHead('Jadwal', 'Pilih siklusnya, lalu masukkan kelas yang ikut.') + tabsJadwal('siklus') +
    `<div class="chips">${Array.from({ length: Math.max(maks + 1, k) }, (_, i) => i + 1).map(y => `<a class="chip ${y === k ? 'on' : ''}" href="#/schedule/siklus/${y}" style="text-decoration:none">Siklus ${y}${isi(y) ? ` (${isi(y)})` : ''}</a>`).join('')}</div>
    <div class="row-between" style="margin:1rem 0 .7rem"><h2 class="h2" style="margin:0">Siklus ${k} <span class="muted small" style="font-weight:600">· ${masuk.length} kelas</span></h2>${luar.length ? `<button class="btn pri" id="tb">${ic('plus')} Masukkan kelas</button>` : ''}</div>
    ${masuk.length ? `<div class="grid-cards">${masuk.map(({ c, st, n }) => { const y = st.cys.find(z => z.k === k), nx = y.slots.find(t => !t.r); return `<article class="cls"><div class="cls-top"><div class="cls-time">${esc(c.start)}<small>${DAYS[c.day]}</small></div><div style="flex:1;min-width:0"><h3>${esc(c.name)}</h3><div class="muted small">${n} siswa · ${y.reps.length}/${y.per} pertemuan terisi</div></div><span class="badge ${y.siap ? 'ok' : y.done ? 'warn' : 'pri'}">${y.siap ? 'Selesai' : y.done ? 'Perlu evaluasi' : y.reps.length ? 'Berjalan' : 'Belum mulai'}</span></div>
      <div class="cyc">${y.slots.map(t => `<span class="${t.r ? 'on' : t === nx ? 'nx' : ''}"><small>${t.r ? '✓' : t.n}</small>${tglP(t.date)}${gantiInfo(c, t.date) ? '<small>pengganti</small>' : ''}</span>`).join('')}</div>
      <div class="row gap">${nx ? `<a class="btn pri sm" href="#/sesi/${c.id}/${nx.date}">${ic('clipboard-check')} Isi absen</a>` : `<a class="btn ${y.siap ? 'ghost' : 'pri'} sm" href="#/evaluasi/${c.id}/${k}">${ic('star')} ${y.siap ? 'Lihat evaluasi' : 'Isi evaluasi'}</a>`}
        <button class="btn ghost sm" data-u="${c.id}">${ic('pencil')} Ubah</button>${y.reps.length ? '' : `<button class="btn ghost sm" data-k="${c.id}" style="color:var(--bad)">${ic('x')} Keluarkan</button>`}</div></article>`; }).join('')}</div>`
      : `<div class="card">${empty(classes.length ? `Belum ada kelas di siklus ${k}. Tekan "Masukkan kelas" untuk memilih kelasnya.` : 'Belum ada kelas. Buat dulu di tab Kelas.', 'calendar-plus')}</div>`}`;
  paint();
  const cari = id => rows.find(x => x.c.id === id);
  const tb = $('#tb', root); if (tb) tb.onclick = () => tambah(k, luar, again);
  $$('[data-u]', root).forEach(b => b.onclick = () => ubah(cari(b.dataset.u), k, again));
  $$('[data-k]', root).forEach(b => b.onclick = async () => {
    const { c, st } = cari(b.dataset.k); if (!(await confirmDlg(`Keluarkan ${c.name} dari siklus ${k}? Kelas dan siswanya tetap ada.`, 'Keluarkan'))) return;
    busy(b, async () => { const map = { ...st.map }; delete map[k]; await update('classes', c.id, tulisSiklus(map)); toast('Kelas dikeluarkan dari siklus'); again(); });
  });
  // dibuka dari Beranda: langsung ke pilihan kelas dengan kelas itu sudah dicentang
  if (buka && luar.some(x => x.c.id === buka)) { history.replaceState(null, '', `#/schedule/siklus/${k}`); tambah(k, luar, again, buka); }
}

// tanggal yang sama tidak boleh dipakai dua siklus di kelas yang sama
const bentrok = (map, k, dates) => { const d = Object.entries(map).find(([q, v]) => +q !== k && v.some(x => dates.includes(x))); return d ? `Ada tanggal yang sudah dipakai di siklus ${d[0]}` : new Set(dates).size < dates.length ? 'Ada tanggal yang sama' : ''; };

function tambah(k, luar, again, pilih) {
  const m = modal({
    title: `Masukkan kelas ke siklus ${k}`, wide: true,
    body: `<p class="muted small" style="margin-top:0">Centang kelas yang ikut siklus ${k}, lalu cek tanggal pertemuan pertamanya. Pertemuan berikutnya otomatis berjarak 1 minggu.</p>
      <div id="dk">${luar.map(({ c, st }) => `<div class="card" style="padding:.8rem;margin-bottom:.6rem;box-shadow:none"><label class="check" style="border:0;padding:0"><input type="checkbox" value="${c.id}" ${c.id === pilih || luar.length === 1 ? 'checked' : ''}><span style="flex:1"><b>${esc(c.name)}</b><br><small class="muted">${DAYS[c.day]} ${esc(c.start)}${st.cys.length ? ` · terakhir siklus ${st.cys[st.cys.length - 1].k}` : ''}</small></span></label>
        <div data-t="${c.id}" hidden style="margin-top:.6rem"><label class="f"><span>Tanggal pertemuan 1</span><input type="date" value="${usulTanggal(c, st.map, k)}"></label><div class="cyc" style="margin-top:.5rem"></div></div></div>`).join('')}</div>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ok">${ic('check')} Masukkan</button>`
  });
  const dates = c => mingguan($(`[data-t="${c.id}"] input`, m.el).value, +c.totalSessions || 4);
  const lihat = () => { let n = 0; luar.forEach(({ c }) => { const on = $(`#dk input[value="${c.id}"]`, m.el).checked, t = $(`[data-t="${c.id}"]`, m.el); t.hidden = !on; if (on) { n++; $('.cyc', t).innerHTML = dates(c).map((d, i) => `<span><small>${i + 1}</small>${tglP(d)}</span>`).join(''); } }); $('#ok', m.el).disabled = !n; };
  $('#dk', m.el).addEventListener('input', lihat); lihat();
  $('#ok', m.el).onclick = e => {
    const ps = luar.filter(({ c }) => $(`#dk input[value="${c.id}"]`, m.el).checked);
    for (const { c, st } of ps) { const d = dates(c), x = !d.length ? 'Isi tanggal pertemuan 1' : bentrok(st.map, k, d); if (x) return toast(`${c.name}: ${x}`, 'err'); }
    busy(e.currentTarget, async () => { for (const { c, st } of ps) await update('classes', c.id, tulisSiklus({ ...st.map, [k]: dates(c) })); m.close(); toast(`${ps.length} kelas masuk siklus ${k}`); again(); });
  };
}

function ubah({ c, st }, k, again) {
  const y = st.cys.find(z => z.k === k), kosong = !y.reps.length;
  const m = modal({
    title: `${c.name} · siklus ${k}`, body: `<form id="uf" class="form"><label class="f"><span>Nomor siklus</span><input type="number" name="k" min="1" max="99" required value="${k}"></label>
      ${y.slots.map((t, i) => `<label class="f"><span>Pertemuan ${t.n}${t.r ? ' (absen sudah diisi, tidak bisa diubah)' : ''}</span><input type="date" data-i="${i}" required value="${t.date}" ${t.r ? 'disabled' : ''}></label>`).join('')}
      <p class="muted small" style="margin:0">${kosong ? 'Mengganti pertemuan 1 ikut menggeser pertemuan sesudahnya. ' : ''}Kalau hanya berhalangan satu hari, pakai tombol Ganti hari di tab Kelas supaya ada pesan untuk orang tua.</p></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ok">${ic('check')} Simpan</button>`
  });
  const f = $('#uf', m.el), inp = $$('[data-i]', f);
  if (kosong) inp[0].onchange = () => mingguan(inp[0].value, inp.length).forEach((d, i) => inp[i].value = d);
  $('#ok', m.el).onclick = e => {
    if (!f.reportValidity()) return; const baru = +f.k.value, d = inp.map(x => x.value);
    if (baru !== k && st.map[baru]) return toast(`Kelas ini sudah ada di siklus ${baru}`, 'err');
    const map = { ...st.map }; delete map[k]; const x = bentrok(map, 0, d) || (d.some((t, i) => i && t < d[i - 1]) ? 'Tanggal harus berurutan' : ''); if (x) return toast(x, 'err');
    busy(e.currentTarget, async () => { map[baru] = d; await update('classes', c.id, { ...tulisSiklus(map), ...(baru !== k ? await pindahNomor(c, k, baru) : {}) }); m.close(); toast(`Siklus ${baru} disimpan`); again(baru); });
  };
}

// nomor siklus berubah → tanda dokumen, evaluasi & catatan raport ikut pindah ke nomor barunya
async function pindahNomor(c, dari, ke) {
  const geser = (o, a, b) => { const x = { ...(o || {}) }; delete x[b]; if (a in x) { x[b] = x[a]; delete x[a]; } return x; };
  const a = `${c.id}_${dari}`, b = `${c.id}_${ke}`;
  for (const s of await list('students')) { const p = {}; for (const f of ['raportNotes', 'evals']) if (s[f] && a in s[f]) p[f] = geser(s[f], a, b); if (Object.keys(p).length) await update('students', s.id, p); }
  return { docs: geser(c.docs, 's' + dari, 's' + ke), evals: geser(c.evals, 's' + dari, 's' + ke) };
}
