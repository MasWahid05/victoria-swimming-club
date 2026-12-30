import { S, list, get, add, set, update, remove, sekaligus, isAdmin } from '../data.js?v=20261230d';
import { $, $$, esc, ic, paint, toast, modal, confirmDlg, busy, pageHead, empty, sel, fd, DAYS, ymd, tgl, tglP, avatar } from '../ui.js?v=20261230d';
import { cycleState, tulisSiklus, byOrder, genSessions, mingguan, timeSort, sortName, ST } from '../logic.js?v=20261230d';
import { toIcs, newPdf, pdfHead, pdfTable, savePdf } from '../export.js?v=20261230d';
import { gantiHari, gantiInfo } from './gantihari.js?v=20261230d';
import { tabSiklus, tabsJadwal } from './siklus.js?v=20261230d';
import { blank } from './students.js?v=20261230d';
import { board, syncSoon } from './kelasboard.js?v=20261230d';

export default async function render(root, parts = []) {
  if (!['kelas', 'atur'].includes(parts[0])) return tabSiklus(root, parts);
  root.onclick = null;
  const [classes, students, levels, reports] = await Promise.all([list('classes'), list('students'), list('levels'), list('reports')]);
  const lvName = id => (levels.find(l => l.id === id) || {}).name || '-';
  const members = c => students.filter(s => s.classId === c.id && (s.status || 'Aktif') === 'Aktif');
  let day = 'all';
  const today = ymd();
  root.innerHTML = pageHead('Jadwal Kelas', `${classes.length} kelas terjadwal`, `
    <button class="btn wa" id="kb">${ic('move')} Atur Siswa ke Kelas</button>
    <button class="btn ghost" id="dl">${ic('download')} Unduh Daftar</button>
    <button class="btn ghost" id="ics">${ic('calendar-plus')} Sync ke Kalender</button>
    ${isAdmin() ? `<button class="btn pri" id="addC">${ic('plus')} Tambah Kelas</button>` : ''}`) +
    tabsJadwal('kelas') + `<div class="chips" id="days">${[['all', 'Semua'], ...[1, 2, 3, 4, 5, 6, 0].map(d => [d, DAYS[d]])].map(([v, l]) => `<button class="chip ${v === 'all' ? 'on' : ''}" data-d="${v}">${l}</button>`).join('')}</div><div id="cl"></div>`;

  const draw = () => {
    const rows = classes.filter(c => day === 'all' || +c.day === +day).sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7) || String(a.start).localeCompare(b.start));
    if (!rows.length) { $('#cl', root).innerHTML = `<div class="card" style="margin-top:1rem">${empty(classes.length ? 'Tidak ada kelas di hari ini' : 'Belum ada kelas. Tambahkan kelas pertama.', 'calendar-x')}</div>`; return paint(); }
    let html = '', last = null;
    for (const c of rows) {
      if (c.day !== last) { if (last !== null) html += '</div>'; html += `<h2 class="day-h">${DAYS[c.day]}</h2><div class="grid-cards">`; last = c.day; }
      const n = members(c).length; const st = cycleState(c, reports);
      const full = n >= (+c.capacity || 99);
      html += `<article class="cls"><div class="cls-top"><div class="cls-time">${esc(c.start)}<small>–${esc(c.end)}</small></div>
        <div style="flex:1;min-width:0"><h3>${esc(c.name)}</h3><div class="muted small">${esc(lvName(c.levelId))}</div><div class="muted small">${ic('user')} ${esc(c.coach || '-')}</div></div>
        <span class="badge ${c.status === 'Selesai' ? '' : full ? 'warn' : 'ok'}">${c.status === 'Selesai' ? 'Selesai' : full ? 'Penuh' : 'Tersedia'}</span></div>
        <div class="row-between small"><b>${st.k ? `Siklus ${st.k}` : 'Belum masuk siklus'}</b><span class="muted">${st.filled}/${st.per} pertemuan</span></div><div class="cyc">${st.slots.map(t => `<span class="${t.r ? 'on' : t === st.next ? 'nx' : ''}"><small>${t.r ? '✓' : t.n}</small>${tglP(t.date)}${gantiInfo(c, t.date) ? '<small>pengganti</small>' : ''}</span>`).join('')}</div>
        <div class="row-between small muted"><span>${ic('map-pin')} ${esc(c.location || '-')} · Lane ${esc(c.lane || '-')}</span><span><b style="color:var(--txt)">${n}/${esc(c.capacity || '-')}</b> siswa</span></div>
        <div class="cls-act3">
          ${st.next ? `<a class="btn pri sm" href="#/sesi/${c.id}/${st.next.date}" title="Absen & foto pertemuan berikutnya">${ic('clipboard-check')}<span>Isi Absen</span></a>
          <button class="btn ghost sm" data-a="gh" data-id="${c.id}" title="Ganti hari pertemuan">${ic('repeat')}<span>Ganti hari</span></button>` : `<a class="btn pri sm" href="#/schedule/siklus/${st.baru}/${c.id}" title="Masukkan kelas ke siklus ${st.baru}">${ic('calendar-plus')}<span>Siklus ${st.baru}</span></a>`}
          <button class="btn ghost sm" data-a="mem" data-id="${c.id}" title="Atur siswa di kelas ini">${ic('users')}<span>Siswa</span></button>
          <button class="btn ghost sm" data-a="edit" data-id="${c.id}" title="Ubah kelas">${ic('pencil')}<span>Ubah</span></button>
        </div></article>`;
    }
    $('#cl', root).innerHTML = html + '</div>'; paint();
  };
  draw();
  const again = () => render(root, ['kelas']).then(paint);
  $('#days', root).onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; day = b.dataset.d; $$('.chip', $('#days', root)).forEach(x => x.classList.toggle('on', x === b)); draw(); };
  $('#cl', root).onclick = e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const c = classes.find(x => x.id === b.dataset.id);
    if (b.dataset.a === 'edit') classForm(c, levels, again, classes);
    if (b.dataset.a === 'gh') { const st = cycleState(c, reports); gantiHari(c, st, st.next, again); }
    if (b.dataset.a === 'mem') memberModal(c, students, again);
    if (b.dataset.a === 'att') attendanceModal(c, members(c), again);
  };
  const ac = $('#addC', root); if (ac) ac.onclick = () => classForm(null, levels, again, classes);
  $('#kb', root).onclick = () => board(root, again);
  $('#ics', root).onclick = () => { if (!classes.length) return toast('Belum ada kelas', 'err'); toIcs(classes.filter(c => c.status !== 'Selesai'), lvName); toast('File kalender (.ics) diunduh — buka untuk menambahkan ke Google/Apple Calendar'); };
  $('#dl', root).onclick = e => busy(e.currentTarget, async () => {
    const doc = await newPdf('l'); let y = pdfHead(doc, 'Daftar Jadwal Kelas', tgl(ymd()));
    y = pdfTable(doc, y, ['Hari', 'Jam', 'Kelas', 'Kategori', 'Gaya', 'Pelatih', 'Lokasi', 'Siswa'], [...classes].sort(timeSort).map(c => [DAYS[c.day], `${c.start}–${c.end}`, c.name, c.category, lvName(c.levelId), c.coach || '-', `${c.location || '-'} / Lane ${c.lane || '-'}`, `${members(c).length}/${c.capacity || '-'}`]));
    for (const c of [...classes].sort(timeSort)) {
      const ms = members(c).sort(sortName); if (!ms.length) continue;
      if (y > 170) { doc.addPage(); y = 20; }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(`${c.name} — ${DAYS[c.day]} ${c.start}`, 14, y); y += 3;
      y = pdfTable(doc, y, ['No', 'Nama Siswa', 'Orang Tua', 'No. WA'], ms.map((s, i) => [i + 1, s.name, s.parentName || '-', s.parentPhone || '-']));
    }
    savePdf(doc, 'jadwal-kelas');
  });
  if (parts[0] === 'atur') await board(root, again);
}

export function classForm(c, levels, done, all = [], siklusAwal = 1) {
  const others = all.filter(x => !c || x.id !== c.id);
  const cats = S.settings.categories || [];
  const CAP = { Regular: 5, Private: 2, Khusus: 1 };
  const lv1 = ([...levels].sort(byOrder)[0] || {}).id || '';
  const v = c || { name: '', category: cats[0], day: 2, start: '15:00', end: '16:00', levelId: lv1, coach: S.profile.name, location: 'Kolam Apartemen Victoria', lane: '', capacity: CAP[cats[0]] || 5, startDate: ymd(), totalSessions: 4, status: 'Berjalan', sessionDates: [] };
  const m = modal({
    title: c ? 'Ubah Kelas' : 'Tambah Kelas', wide: true, body: `<form id="cf" class="form">
    <div class="grid2">
      <label class="f"><span>Kategori</span>${sel('category', cats, v.category)}</label>
      <label class="f"><span>Hari</span>${sel('day', [2, 5, 6, 0, 1, 3, 4].map(d => [d, DAYS[d]]), v.day)}</label>
    </div>
    <div><span class="f"><span>Waktu</span></span><div class="chipset" id="ses" style="margin-top:.35rem"><button type="button" data-s="15:00|16:00">Sesi 1 · 15.00–16.00</button><button type="button" data-s="16:00|17:00">Sesi 2 · 16.00–17.00</button></div>
      <div class="grid2" style="margin-top:.5rem"><label class="f"><span>Mulai</span><input type="time" name="start" required value="${esc(v.start)}"></label><label class="f"><span>Selesai</span><input type="time" name="end" required value="${esc(v.end)}"></label></div></div>
    <div class="grid2">
      <label class="f"><span>Nama kelas *</span><input name="name" required value="${esc(v.name)}" placeholder="otomatis"></label>
      <label class="f"><span>Kuota siswa</span><input type="number" min="1" name="capacity" value="${esc(v.capacity)}"></label>
      <label class="f"><span>Gaya yang diajarkan</span>${sel('levelId', [['', '— Campuran / belum —'], ...[...levels].sort(byOrder).map(l => [l.id, l.name])], v.levelId)}</label>
      <label class="f"><span>Pelatih</span><input name="coach" value="${esc(v.coach)}"></label>
    </div>
    ${c ? `<div class="note">${ic('refresh-cw')}<div>Siklus dan tanggal pertemuan diatur di <a href="#/schedule/siklus" data-x><b>Jadwal → Tabel Siklus</b></a>.</div></div>` : `<div class="card" style="background:var(--soft);box-shadow:none"><h3 style="margin:0">Siklus & tanggal pertemuan</h3>
      <div class="grid2" style="margin-top:.6rem"><label class="f"><span>Masuk siklus ke-</span><input type="number" min="1" max="99" name="startCycle" required value="${esc(v.startCycle || siklusAwal)}"></label>
      <label class="f"><span>Tanggal pertemuan 1</span><input type="date" name="startDate" required value="${esc((v.sessionDates || [])[0] || v.startDate)}"></label></div>
      <div id="pv" class="cyc" style="margin-top:.7rem"></div><p class="muted small" style="margin:.5rem 0 0">Pertemuan berikutnya otomatis berjarak 1 minggu, dan bisa diubah nanti di Tabel Siklus. Siklus selanjutnya juga Anda masukkan dari sana.</p></div>`}
    <details><summary style="cursor:pointer;font-weight:700;color:var(--mut)">Pengaturan lanjutan</summary><div class="grid2" style="margin-top:.7rem">
      <label class="f"><span>Lokasi</span><input name="location" value="${esc(v.location)}"></label>
      <label class="f"><span>Lane</span><input name="lane" value="${esc(v.lane)}"></label>
      <label class="f"><span>Pertemuan per siklus</span><input type="number" min="1" max="60" name="totalSessions" value="${esc(v.totalSessions)}"></label>
      <label class="f"><span>Status</span>${sel('status', ['Berjalan', 'Selesai'], v.status)}</label>
    </div></details>
    </form>`,
    foot: `${c && isAdmin() ? `<button class="btn ghost" id="cd" style="color:var(--bad);margin-right:auto">${ic('trash-2')} Hapus</button>` : ''}<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="cs">${ic('check')} Simpan</button>`
  });
  const f = $('#cf', m.el);
  const bacaTgl = () => mingguan(f.startDate.value, +f.totalSessions.value || 4);
  const lihat = () => { if (!c) $('#pv', m.el).innerHTML = bacaTgl().map((d, i) => `<span><small>${i + 1}</small>${tglP(d)}</span>`).join(''); };
  let autoName = !c;
  // nama seragam: "Regular N1", "Private N2", "Khusus N1" — nomor berikutnya dalam kategori yang sama
  const rapi = n => String(n || '').trim().replace(/\s+/g, ' ');
  const nameIt = () => { if (!autoName) return; const k = f.category.value, ada = others.filter(x => x.category === k).map(x => +(/N\s*(\d+)\s*$/i.exec(x.name || '') || [])[1] || 0); f.name.value = `${k} N${Math.max(0, ...ada) + 1}`; };
  const markSes = () => $$('#ses button', m.el).forEach(b => b.classList.toggle('on', b.dataset.s === `${f.start.value}|${f.end.value}`));
  $('#ses', m.el).onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; [f.start.value, f.end.value] = b.dataset.s.split('|'); markSes(); nameIt(); };
  f.name.oninput = () => { autoName = false; };
  f.category.addEventListener('change', () => { if (!c) f.capacity.value = CAP[f.category.value] || f.capacity.value; nameIt(); });
  f.day.addEventListener('change', nameIt); f.start.addEventListener('change', () => { markSes(); nameIt(); });
  markSes(); nameIt();
  // tanggal & hari selalu cocok: ganti tanggal → harinya mengikuti, ganti hari → tanggalnya maju ke hari itu
  if (!c) {
    f.startDate.value = genSessions(f.startDate.value, f.day.value, 1)[0]; lihat();
    f.startDate.addEventListener('change', () => { if (!f.startDate.value) return; f.day.value = new Date(f.startDate.value + 'T00:00:00').getDay(); nameIt(); lihat(); });
    f.day.addEventListener('change', () => { f.startDate.value = genSessions(f.startDate.value || ymd(), f.day.value, 1)[0]; lihat(); });
    f.totalSessions.addEventListener('change', lihat);
  }
  $('#cs', m.el).onclick = e => {
    if (!f.reportValidity()) return;
    const d = fd(f), siklus = c ? {} : tulisSiklus({ [+d.startCycle || 1]: bacaTgl() });
    d.name = rapi(d.name);
    if (others.some(x => rapi(x.name).toLowerCase() === d.name.toLowerCase())) return toast(`Nama ${d.name} sudah dipakai kelas lain`, 'err');
    const data = { ...d, day: +d.day, capacity: +d.capacity || 0, totalSessions: +d.totalSessions || 4, ...siklus };
    busy(e.currentTarget, async () => { if (c) { const lap = d.name === c.name ? [] : (await list('reports', [['classId', '==', c.id]])).map(x => ['update', 'reports', x.id, { className: d.name }]); await sekaligus([['update', 'classes', c.id, data], ...lap]); } else await add('classes', data); m.close(); toast('Kelas disimpan'); syncSoon(); done(); });
  };
  const cd = $('#cd', m.el);
  if (cd) cd.onclick = async () => { if (await confirmDlg(`Hapus kelas ${c.name}? Siswa tetap ada, hanya keluar dari kelas ini.`)) busy(cd, async () => { await remove('classes', c.id); for (const s of await list('students', [['classId', '==', c.id]]).catch(() => [])) await update('students', s.id, { classId: '' }).catch(() => { }); m.close(); toast('Kelas dihapus'); syncSoon(); done(); }); };
}

export function memberModal(c, students, done) {
  const pool = students.filter(s => (s.status || 'Aktif') === 'Aktif').sort((a, b) => (b.classId === c.id) - (a.classId === c.id) || sortName(a, b));
  const m = modal({
    title: `Siswa — ${c.name}`, body: `<p class="muted small">Centang siswa yang mengikuti kelas ini (kuota ${esc(c.capacity || '-')}).</p>
    <form id="mb" class="row gap" style="flex-wrap:nowrap;align-items:flex-end;margin-bottom:.7rem"><label class="f" style="flex:1;min-width:0"><span>Siswa baru (cukup nama)</span><input name="n" autocomplete="off" placeholder="Nama siswa"></label><button class="btn soft">${ic('plus')} Tambah</button></form>
    <label class="search" style="position:relative;display:block;margin-bottom:.6rem"><input type="search" id="mq" placeholder="Cari…" aria-label="Cari siswa"></label>
    <div id="ml">${pool.map(s => `<label class="check" data-n="${esc(s.name.toLowerCase())}"><input type="checkbox" value="${s.id}" ${s.classId === c.id ? 'checked' : ''}>${avatar(s.name, 'sm')}<span style="flex:1">${esc(s.name)}<br><small class="muted">${s.classId && s.classId !== c.id ? 'Sekarang di kelas lain' : esc(s.category || '')}</small></span></label>`).join('') || empty('Belum ada siswa aktif')}</div>`,
    foot: `<span class="muted small" id="mc" style="margin-right:auto"></span><button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ms">${ic('check')} Simpan</button>`
  });
  const cnt = () => { $('#mc', m.el).textContent = $$('#ml input:checked', m.el).length + ' dipilih'; };
  cnt(); $('#ml', m.el).onchange = cnt;
  $('#mq', m.el).oninput = e => { const q = e.target.value.toLowerCase(); $$('#ml [data-n]', m.el).forEach(l => l.style.display = l.dataset.n.includes(q) ? '' : 'none'); };
  // siswa baru cukup nama: masuk daftar dalam keadaan tercentang, dibuat saat Simpan
  const fb = $('#mb', m.el), tambahNama = () => {
    const n = fb.n.value.replace(/\s+/g, ' ').trim(); if (!n) return true;
    const sama = x => x.toLowerCase() === n.toLowerCase();
    if (pool.some(s => sama(s.name)) || $$('#ml [data-baru]', m.el).some(x => sama(x.dataset.baru))) { toast(`${n.toUpperCase()} sudah ada di daftar, tinggal dicentang`, 'err'); return false; }
    if (!$('#ml label', m.el)) $('#ml', m.el).innerHTML = '';
    $('#ml', m.el).insertAdjacentHTML('afterbegin', `<label class="check" data-n="${esc(n.toLowerCase())}"><input type="checkbox" data-baru="${esc(n)}" checked>${avatar(n, 'sm')}<span style="flex:1">${esc(n.toUpperCase())}<br><small class="muted">Siswa baru</small></span></label>`);
    fb.n.value = ''; cnt(); return true;
  };
  fb.onsubmit = e => { e.preventDefault(); if (tambahNama()) fb.n.focus(); };
  $('#ms', m.el).onclick = e => { if (tambahNama()) busy(e.currentTarget, async () => {
    for (const x of $$('#ml [data-baru]:checked', m.el)) { await add('students', { ...blank(), name: x.dataset.baru, classId: c.id, category: c.category, levelId: c.levelId || '' }); x.remove(); }
    for (const box of $$('#ml input:not([data-baru])', m.el)) {
      const s = pool.find(x => x.id === box.value);
      if (box.checked && s.classId !== c.id) await update('students', s.id, { classId: c.id, category: c.category, levelId: s.levelId || c.levelId || '' });
      if (!box.checked && s.classId === c.id) await update('students', s.id, { classId: '' });
    }
    m.close(); toast('Daftar siswa kelas diperbarui'); syncSoon(); done();
  }); };
}

export async function attendanceModal(c, members, done, presetDate) {
  const dates = c.sessionDates || []; const today = ymd();
  const def = presetDate || (dates.includes(today) ? today : [...dates].reverse().find(d => d <= today) || today);
  const opts = [...new Set([...dates, def])].sort().map(d => [d, `${tgl(d)}${d === today ? ' (hari ini)' : ''}`]);
  const m = modal({
    title: `Absensi — ${c.name}`, body: `<label class="f"><span>Tanggal sesi</span>${sel('date', opts, def, 'id="ad"')}</label>
    <div class="row gap" style="margin:.8rem 0"><button class="btn soft sm" id="allH">${ic('check-check')} Semua Hadir</button><span class="muted small">H = Hadir · S = Sakit · I = Izin · A = Tidak hadir</span></div>
    <div id="al"></div>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="as">${ic('check')} Simpan Absensi</button>`
  });
  let rec = {};
  const load = async () => {
    const d = $('#ad', m.el).value; const doc = await get('attendance', `${c.id}_${d}`).catch(() => null);
    rec = { ...(doc ? doc.records : {}) };
    $('#al', m.el).innerHTML = members.length ? [...members].sort(sortName).map(s => `<div class="att-row">${avatar(s.name, 'sm')}<span class="grow">${esc(s.name)}</span><span class="seg" data-s="${s.id}">${['H', 'S', 'I', 'A'].map(v => `<button type="button" data-v="${v}" class="${rec[s.id] === v ? 'on' : ''}" aria-label="${ST[v]}">${v}</button>`).join('')}</span></div>`).join('') : empty('Belum ada siswa di kelas ini. Atur lewat tombol "Siswa".', 'users');
    paint();
  };
  await load();
  $('#ad', m.el).onchange = load;
  $('#al', m.el).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const sid = b.parentElement.dataset.s; rec[sid] = b.dataset.v; $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b)); };
  $('#allH', m.el).onclick = () => { members.forEach(s => rec[s.id] = 'H'); $$('#al .seg', m.el).forEach(sg => $$('button', sg).forEach(x => x.classList.toggle('on', x.dataset.v === 'H'))); };
  $('#as', m.el).onclick = e => {
    const d = $('#ad', m.el).value; const missing = members.filter(s => !rec[s.id]).length;
    busy(e.currentTarget, async () => {
      const records = {}; for (const s of members) if (rec[s.id]) records[s.id] = rec[s.id];
      await set('attendance', `${c.id}_${d}`, { classId: c.id, date: d, records, by: S.profile.name, updatedAt: new Date().toISOString() });
      m.close(); toast(`Absensi ${tgl(d)} disimpan${missing ? ` (${missing} siswa belum diisi)` : ''}`); done && done();
    });
  };
}
