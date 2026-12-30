import { S, list, get, update, role, isAdmin } from '../data.js?v=20261230b';
import { $, $$, busy, confirmDlg, esc, ic, tgl, tglS, tglP, ymd, ym, DAYS, empty, avatar, bar, copyText, waLink, rp } from '../ui.js?v=20261230b';
import { tampilOrtu, isGaya, cycleState, docOf, isReady, attTally, levelOf, progress, timeSort, tariffOf } from '../logic.js?v=20261230b';
import { gantiHari, gantiInfo } from './gantihari.js?v=20261230b';

// Beranda staf = satu alur: pendaftar → jadwal → absen tiap pertemuan → evaluasi siklus → dokumen siklus → invoice
export default async function (root) {
  if (role() === 'parent') return parentHome(root);
  const admin = isAdmin();
  const [students, classes, levels, reports, regs, pays] = await Promise.all([
    list('students'), list('classes'), list('levels'), list('reports'),
    admin ? list('registrations', [['status', '==', 'menunggu']]).catch(() => []) : [],
    admin ? list('payments').catch(() => []) : []
  ]);
  const active = students.filter(s => (s.status || 'Aktif') === 'Aktif');
  const today = ymd(), month = ym();
  const members = c => active.filter(s => s.classId === c.id);
  const noClass = active.filter(s => !s.classId || !classes.some(c => c.id === s.classId));
  const cls = classes.filter(c => c.status !== 'Selesai').map(c => {
    const st = cycleState(c, reports), cy = st.wait, d = cy ? docOf(c, cy.k) : {};
    return { c, st, cy, n: members(c).length, isToday: (st.next && st.next.date === today) || reports.some(r => r.classId === c.id && r.date === today), due: !!st.next && st.next.date <= today, doneToday: reports.some(r => r.classId === c.id && r.date === today), ev: !!cy && !cy.siap, lap: !!cy && cy.siap && !d.lap, inv: !!cy && cy.siap && !d.inv };
  }).sort((a, b) => (b.due && !!b.n) - (a.due && !!a.n) || (b.ev || b.lap || b.inv) - (a.ev || a.lap || a.inv) || (a.st.next ? a.st.next.date : '9').localeCompare(b.st.next ? b.st.next.date : '9') || timeSort(a.c, b.c));
  const isi = cls.filter(x => x.due && x.n), eva = cls.filter(x => x.ev), lap = cls.filter(x => x.lap), inv = cls.filter(x => x.inv);
  const paidIds = new Set(pays.filter(p => (p.month || String(p.date).slice(0, 7)) === month && p.status === 'Lunas').map(p => p.studentId));
  const unpaid = active.filter(s => !paidIds.has(s.id));
  const ready = active.filter(s => isReady(s, levels));
  const site = location.origin + location.pathname.replace(/app\.html$/, '');
  const dok = (t, x) => `#/dokumen/${t}/${x.c.id}/${x.cy.k}`;

  // langkah: [judul, jumlah yang menunggu, keterangan bila ada, keterangan bila kosong, tautan]
  const flow = [
    ...(admin ? [['Terima pendaftar', regs.length, `${regs.length} orang menunggu diterima`, 'Tidak ada pendaftar baru', '#/students/pendaftar']] : []),
    ['Masukkan ke jadwal', classes.length ? noClass.length : (active.length ? noClass.length : 1), classes.length ? `${noClass.length} siswa belum punya kelas` : 'Belum ada kelas, buat dulu', 'Semua siswa sudah punya kelas', classes.length ? '#/schedule/atur' : '#/schedule'],
    ['Absen & foto tiap pertemuan', isi.length, `${isi.length} kelas menunggu absen`, cls.length ? 'Semua absen sudah diisi' : 'Belum ada kelas', isi.length === 1 ? `#/sesi/${isi[0].c.id}/${isi[0].st.next.date}` : ''],
    ['Evaluasi siklus', eva.length, `${eva.length} siklus menunggu materi & bintang`, 'Terbuka setelah semua absen terisi', eva.length ? `#/evaluasi/${eva[0].c.id}/${eva[0].cy.k}` : ''],
    ['Laporan management & raport', lap.length, `${lap.length} siklus lengkap, siap diunduh`, 'Terbuka setelah evaluasi siklus', lap.length ? dok('siklus', lap[0]) : '#/dokumen/siklus'],
    ['Buat invoice', inv.length, `${inv.length} siklus belum diinvoice`, 'Terbuka setelah evaluasi siklus', '#/invoice']
  ];
  const kelas = x => {
    const { c, st, cy } = x; const selesai = x.lap || x.inv;
    const dots = `<div class="cyc">${st.slots.map(t => `<span class="${t.r ? 'on' : t === st.next ? 'nx' : ''}"><small>${t.r ? '✓' : t.n}</small>${tglP(t.date)}${gantiInfo(c, t.date) ? '<small>pengganti</small>' : ''}</span>`).join('')}</div>`;
    return `<article class="cls"><div class="cls-top"><div class="cls-time">${esc(c.start)}<small>${DAYS[c.day]}</small></div>
      <div style="flex:1;min-width:0"><h3>${esc(c.name)}</h3><div class="muted small">${x.n} siswa · ${esc((levels.find(l => l.id === c.levelId) || {}).name || 'tanpa gaya')}</div></div>${x.isToday ? `<span class="badge ${x.doneToday ? 'ok' : 'pri'}">${x.doneToday ? 'Sudah diisi' : 'Hari ini'}</span>` : ''}</div>
      ${x.ev ? `<div class="cyc-done"><b>Absen siklus ${cy.k} lengkap</b><span class="muted small" style="margin:.2rem 0 .6rem">Tinggal pilih materi dan beri bintang. Setelah itu laporan, raport, dan invoice terbuka.</span><a class="btn pri block" style="color:#fff" href="#/evaluasi/${c.id}/${cy.k}">${ic('star')} Isi evaluasi siklus ${cy.k}</a><button type="button" class="lnk" data-beres="${c.id}" data-k="${cy.k}">Tandai siklus ini sudah beres</button></div>` : ''}
      ${selesai ? `<div class="cyc-done"><b>Siklus ${cy.k} lengkap</b>
        <a href="#/evaluasi/${c.id}/${cy.k}" class="ok">${ic('circle-check')}<span>Evaluasi materi & bintang</span>${ic('chevron-right')}</a>
        <a href="${dok('siklus', x)}" class="${x.lap ? '' : 'ok'}">${ic(x.lap ? 'file-down' : 'circle-check')}<span>Laporan management</span>${ic('chevron-right')}</a>
        <a href="${dok('raport', x)}" class="ok">${ic('circle-check')}<span>Raport siswa <small>${tampilOrtu(x.c, x.cy.k) ? 'tampil ke orang tua' : 'belum tampil ke orang tua'}</small></span>${ic('chevron-right')}</a>
        <a href="#/invoice" class="${x.inv ? '' : 'ok'}">${ic(x.inv ? 'receipt' : 'circle-check')}<span>Invoice</span>${ic('chevron-right')}</a>
        <button type="button" class="lnk" data-beres="${c.id}" data-k="${cy.k}">Tandai siklus ini sudah beres</button></div>` : ''}
      <div class="row-between small"><b>${st.k ? `Siklus ${st.k} <span class="muted" style="font-weight:500">· ${st.filled}/${st.per} pertemuan</span>` : 'Belum masuk siklus'}</b>${st.next ? `<button type="button" class="lnk2" data-ganti="${c.id}">${ic('repeat')} Ganti hari</button>` : ''}</div>${dots}
      ${!x.n ? `<a class="btn ghost block" href="#/schedule/atur">${ic('user-plus')} Masukkan siswa dulu</a>` : !st.next ? `<a class="btn ${x.cy ? 'ghost' : 'pri'} block" href="#/schedule/siklus/${st.baru}/${c.id}">${ic('calendar-plus')} Masukkan ke siklus ${st.baru}</a>` : x.due ? `<a class="btn pri block" href="#/sesi/${c.id}/${st.next.date}">${ic('clipboard-check')} Isi absen & foto pertemuan ${st.next.n} · ${tglP(st.next.date)}</a>` : `<a class="btn ghost block" href="#/sesi/${c.id}/${x.doneToday ? today : st.next.date}">${x.doneToday ? `${ic('pencil')} Lihat absen hari ini` : `${ic('calendar-clock')} Pertemuan ${st.next.n}: ${tgl(st.next.date).replace(/ \d{4}$/, '')}`}</a>`}</article>`;
  };
  const alert = (n, href, icn, cl, t, s) => n ? `<a class="alert ${cl}" href="${href}">${ic(icn)}<div><b>${t}</b><small>${s}</small></div>${ic('chevron-right')}</a>` : '';

  root.innerHTML = `
  <div class="page-head"><div><h1>Halo, ${esc(S.profile.name.split(' ')[0])} 👋</h1><p class="muted">${tgl(today)}</p></div></div>
  <ol class="flow">${flow.map(([t, n, on, off, h], i) => `<li class="${n ? 'todo' : ''}"><a href="${h || 'javascript:void 0'}" ${h ? '' : 'data-kelas'}><span class="no">${i + 1}</span><span class="tx"><b>${t}</b><small>${n ? on : off}</small></span>${n ? `<span class="ct">${n}</span>` : ''}</a></li>`).join('')}</ol>
  <h2 class="h2" id="kelas" style="margin:1.4rem 0 .7rem">Kelas</h2>
  ${cls.length ? `<div class="grid-cards">${cls.map(kelas).join('')}</div>` : `<div class="card">${empty('Belum ada kelas. Buat dulu di menu Jadwal.', 'calendar-plus')}<a class="btn pri block" href="#/schedule">Buat jadwal</a></div>`}
  <div class="alerts" style="margin-top:1.2rem">
    ${admin ? alert(levels.length && !isGaya(levels) ? 1 : 0, '#/curriculum', 'waves', 'warn', 'Pasang materi rinci per gaya', '122 tahap dari Gaya Bebas sampai Gaya Ganti, sekali ketuk') : ''}
    ${alert(ready.length, '#/students', 'award', 'ok', `${ready.length} siswa siap belajar gaya berikutnya`, 'Semua tahap sudah bintang 5 — buka paspor siswa')}
    ${admin ? alert(unpaid.length, '#/finance', 'wallet', 'warn', `${unpaid.length} siswa belum bayar iuran bulan ini`, `Total ${rp(unpaid.reduce((a, s) => a + tariffOf(s, S.settings), 0))}`) : ''}
  </div>
  ${admin ? `<div class="card" style="margin-top:1.2rem"><h2>${ic('share-2')} Bagikan link pendaftaran</h2><p class="muted small">Calon siswa mengisi formulir, lalu namanya muncul di langkah 1.</p>
    <div class="row gap"><button class="btn ghost" id="cp">${ic('copy')} Salin link</button><a class="btn wa" target="_blank" rel="noopener" href="${waLink('', `🏊 Pendaftaran les renang ${S.settings.name} sudah dibuka!\nKelas Regular, Private & Khusus — tarif khusus penghuni Apartemen Victoria.\n\nDaftar di sini (1 menit): ${site}#daftar`)}">${ic('send')} Bagikan ke WA</a></div></div>` : ''}`;
  const cp = $('#cp', root); if (cp) cp.onclick = () => copyText(site + '#daftar', 'Link pendaftaran disalin');
  $$('[data-beres]', root).forEach(b => b.onclick = async () => {
    const c = classes.find(x => x.id === b.dataset.beres), k = 's' + b.dataset.k;
    if (!(await confirmDlg(`Tandai siklus ${b.dataset.k} ${c.name} sudah beres? Laporan & invoice tetap bisa diunduh lagi dari menu Dokumen.`, 'Sudah beres', false))) return;
    busy(b, async () => { await update('classes', c.id, { docs: { ...(c.docs || {}), [k]: { lap: today, inv: today, ...((c.docs || {})[k] || {}) } } }); dispatchEvent(new HashChangeEvent('hashchange')); });
  });
  $$('[data-ganti]', root).forEach(b => b.onclick = () => { const x = cls.find(y => y.c.id === b.dataset.ganti); gantiHari(x.c, x.st, x.st.next, () => dispatchEvent(new HashChangeEvent('hashchange'))); });
  const k = $('[data-kelas]', root); if (k) k.onclick = e => { e.preventDefault(); $('#kelas', root).scrollIntoView({ behavior: 'smooth' }); };
}

// ---------- beranda orang tua ----------
async function parentHome(root) {
  const p = S.profile;
  const kids = (await Promise.all((p.studentIds || []).map(id => get('students', id).catch(() => null)))).filter(Boolean);
  const levels = await list('levels').catch(() => []);
  const cids = (p.classIds || []).slice(0, 30);
  const [att, ann, classes] = await Promise.all([
    cids.length ? list('attendance', [['classId', 'in', cids]]).catch(() => []) : [],
    list('announcements').catch(() => []), list('classes').catch(() => [])
  ]);
  const tally = attTally(att);
  const anns = ann.filter(a => a.audience !== 'Pelatih').sort((a, b) => String(b.date).localeCompare(a.date)).slice(0, 3);
  root.innerHTML = `<div class="page-head"><div><h1>Halo, ${esc(p.name)} 👋</h1><p class="muted">Pantau perkembangan renang anak Anda di ${esc(S.settings.name || '')}</p></div></div>
  ${kids.length ? `<div class="grid-cards">${kids.map(s => {
    const l = levelOf(s, levels); const pr = progress(s, l); const t = tally[s.id] || { H: 0, total: 0 }; const c = classes.find(x => x.id === s.classId);
    const badges = (s.levelHistory || []).filter(h => h.badge).length;
    return `<div class="card" style="display:grid;gap:.8rem">
      <div class="row gap">${avatar(s.name, 'lg')}<div class="grow"><h2 style="margin:0">${esc(s.name)}</h2><div class="muted small">${esc(c ? `${c.name} · ${DAYS[c.day]} ${c.start}` : s.category || '')}</div></div></div>
      <div><div class="row-between small"><b>${esc(l ? l.name : 'Belum ada gaya')}</b><span>⭐ ${pr.stars}/${pr.max}</span></div>${bar(pr.pct)}</div>
      <div class="kv"><div><small>Kehadiran</small><b>${t.H}/${t.total} sesi</b></div><div><small>Lencana</small><b>🏅 ${badges}</b></div><div><small>Status</small><b>${esc(s.status || 'Aktif')}</b></div></div>
      <div class="row gap"><a class="btn pri sm" href="#/raport/${s.id}">${ic('graduation-cap')} Lihat raport</a><a class="btn soft sm" href="#/child/${s.id}">Paspor perkembangan ${ic('arrow-right')}</a></div></div>`;
  }).join('')}</div>` : `<div class="card">${empty('Akun Anda belum terhubung dengan data siswa. Hubungi admin atau pelatih.', 'link')}</div>`}
  <div class="cols even" style="margin-top:1rem">
    <div class="card"><div class="card-h"><h2>Laporan latihan</h2><a href="#/laporan" class="small">Lihat semua</a></div><p class="muted">Lihat kehadiran dan foto kegiatan. Materi dan bintang ada di raport tiap akhir siklus.</p><a class="btn pri" href="#/laporan">${ic('file-text')} Buka laporan</a></div>
    <div class="card"><div class="card-h"><h2>Pengumuman</h2></div>${anns.length ? anns.map(a => `<div style="margin-bottom:.7rem"><b>${esc(a.title)}</b><div class="muted small">${tglS(a.date)}</div><p class="small">${esc(a.body)}</p></div>`).join('') : empty('Belum ada pengumuman', 'megaphone')}</div>
  </div>`;
}
