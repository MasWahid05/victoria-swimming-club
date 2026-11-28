import { S, list, get, role, isAdmin } from '../data.js?v=20261128e';
import { $, esc, ic, tgl, tglS, ymd, ym, DAYS, empty, avatar, bar, copyText, waLink, rp } from '../ui.js?v=20261128e';
import { isReady, attTally, levelOf, progress, timeSort, tariffOf } from '../logic.js?v=20261128e';

// Beranda staf: apa yang harus dikerjakan hari ini, dalam satu layar
export default async function (root) {
  if (role() === 'parent') return parentHome(root);
  const admin = isAdmin();
  const [students, classes, levels, reports, regs, pays] = await Promise.all([
    list('students'), list('classes'), list('levels'), list('reports'),
    admin ? list('registrations', [['status', '==', 'menunggu']]).catch(() => []) : [],
    admin ? list('payments').catch(() => []) : []
  ]);
  const active = students.filter(s => (s.status || 'Aktif') === 'Aktif');
  const activeCls = classes.filter(c => c.status !== 'Selesai');
  const today = ymd(), dow = new Date().getDay(), month = ym();
  const todays = activeCls.filter(c => +c.day === dow).sort(timeSort);
  const upcoming = activeCls.filter(c => +c.day !== dow).sort((a, b) => ((a.day - dow + 7) % 7) - ((b.day - dow + 7) % 7) || String(a.start).localeCompare(b.start)).slice(0, 4);
  const members = c => active.filter(s => s.classId === c.id);
  const doneToday = c => reports.find(r => r.classId === c.id && r.date === today);
  const ready = active.filter(s => isReady(s, levels));
  const paidIds = new Set(pays.filter(p => (p.month || String(p.date).slice(0, 7)) === month && p.status === 'Lunas').map(p => p.studentId));
  const unpaid = active.filter(s => !paidIds.has(s.id));
  const unpaidSum = unpaid.reduce((a, s) => a + tariffOf(s, S.settings), 0);
  const noClass = active.filter(s => !s.classId);
  const site = location.origin + location.pathname.replace(/app\.html$/, '');

  // Langkah awal (hilang sendiri setelah semua selesai)
  const steps = [
    [classes.length > 0, 'Buat kelas & jadwal', '#/schedule', 'calendar-plus'],
    [students.length > 0, 'Tambah siswa (bisa sekaligus banyak)', '#/students', 'user-plus'],
    [students.length > 0 && noClass.length === 0, 'Masukkan setiap siswa ke kelasnya', '#/schedule', 'users'],
    [!!(S.settings.tariffsResident && S.settings.tariffsResident.Regular), 'Cek tarif penghuni & non-penghuni', '#/settings', 'badge-percent']
  ];
  const setupLeft = steps.filter(s => !s[0]).length;

  const classCard = c => {
    const r = doneToday(c); const n = members(c).length;
    return `<div class="cls"><div class="cls-top"><div class="cls-time">${esc(c.start)}<small>–${esc(c.end)}</small></div>
      <div style="flex:1;min-width:0"><h3>${esc(c.name)}</h3><div class="muted small">${n} siswa · ${esc((levels.find(l => l.id === c.levelId) || {}).name || 'tanpa level')}</div></div>
      ${r ? `<span class="badge ok">${ic('check')} Selesai</span>` : ''}</div>
      ${r ? `<a class="btn ghost block" href="#/sesi/${c.id}/${today}">${ic('file-text')} Lihat / kirim ulang laporan</a>` : `<a class="btn pri block" href="#/sesi/${c.id}/${today}">${ic('play')} Mulai Sesi</a>`}</div>`;
  };
  const alert = (n, href, icn, cls, t, s) => n ? `<a class="alert ${cls}" href="${href}">${ic(icn)}<div><b>${t}</b><small>${s}</small></div>${ic('chevron-right')}</a>` : '';

  root.innerHTML = `
  <div class="page-head"><div><h1>Halo, ${esc(S.profile.name.split(' ')[0])} 👋</h1><p class="muted">${tgl(today)}</p></div></div>
  ${setupLeft ? `<div class="card setup"><h2>${ic('rocket')} Langkah awal</h2><p class="muted small">Selesaikan ${setupLeft} langkah ini sekali saja. Kotak ini hilang sendiri setelah selesai.</p>
    <ol class="steps-list">${steps.map(([ok, t, h, i]) => `<li class="${ok ? 'ok' : ''}"><a href="${h}">${ic(ok ? 'circle-check' : i)}<span>${t}</span>${ok ? '' : ic('chevron-right')}</a></li>`).join('')}</ol></div>` : ''}
  <div class="alerts">
    ${alert(regs.length, '#/students/pendaftar', 'user-plus', 'warn', `${regs.length} pendaftar baru`, 'Ketuk untuk menyetujui')}
    ${admin ? alert(unpaid.length, '#/finance', 'wallet', 'bad', `${unpaid.length} siswa belum bayar ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][new Date().getMonth()]}`, `Total ${rp(unpaidSum)}`) : ''}
    ${alert(ready.length, '#/students', 'award', 'ok', `${ready.length} siswa siap naik level`, 'Buka paspor siswa → Naikkan Level')}
    ${alert(noClass.length && classes.length ? noClass.length : 0, '#/schedule', 'triangle-alert', 'warn', `${noClass.length} siswa belum punya kelas`, 'Atur lewat Jadwal → tombol Siswa')}
  </div>
  <h2 class="h2" style="margin:1.2rem 0 .7rem">Kelas hari ini · ${DAYS[dow]}</h2>
  ${todays.length ? `<div class="grid-cards">${todays.map(classCard).join('')}</div>` : `<div class="card">${empty(classes.length ? 'Tidak ada kelas hari ini. Selamat beristirahat!' : 'Belum ada kelas. Buat dulu di menu Jadwal.', 'coffee')}</div>`}
  ${upcoming.length ? `<h2 class="h2" style="margin:1.4rem 0 .7rem">Berikutnya</h2><div class="list">${upcoming.map(c => `<a class="item" href="#/schedule"><div class="cls-time">${esc(c.start)}<small>${DAYS[c.day].slice(0, 3)}</small></div><div class="grow"><div class="t">${esc(c.name)}</div><div class="s">${DAYS[c.day]} · ${members(c).length} siswa</div></div>${ic('chevron-right', 'chev')}</a>`).join('')}</div>` : ''}
  ${admin ? `<div class="card" style="margin-top:1.4rem"><h2>${ic('share-2')} Bagikan link pendaftaran</h2><p class="muted small">Calon siswa cukup isi formulir di halaman depan — data langsung masuk ke Siswa → Pendaftar.</p>
    <div class="row gap"><button class="btn ghost" id="cp">${ic('copy')} Salin link</button><a class="btn wa" target="_blank" rel="noopener" href="${waLink('', `🏊 Pendaftaran les renang ${S.settings.name} sudah dibuka!\nKelas Regular, Private & Khusus — tarif khusus penghuni Apartemen Victoria.\n\nDaftar di sini (1 menit): ${site}#daftar`)}">${ic('send')} Bagikan ke WA</a></div></div>` : ''}`;
  const cp = $('#cp', root); if (cp) cp.onclick = () => copyText(site + '#daftar', 'Link pendaftaran disalin');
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
    return `<a class="card" href="#/child/${s.id}" style="text-decoration:none;color:inherit;display:grid;gap:.8rem">
      <div class="row gap">${avatar(s.name, 'lg')}<div class="grow"><h2 style="margin:0">${esc(s.name)}</h2><div class="muted small">${esc(c ? `${c.name} · ${DAYS[c.day]} ${c.start}` : s.category || '')}</div></div></div>
      <div><div class="row-between small"><b>${esc(l ? l.name : 'Belum ada level')}</b><span>${pr.done}/${pr.total} kompetensi</span></div>${bar(pr.pct)}</div>
      <div class="kv"><div><small>Kehadiran</small><b>${t.H}/${t.total} sesi</b></div><div><small>Lencana</small><b>🏅 ${badges}</b></div><div><small>Status</small><b>${esc(s.status || 'Aktif')}</b></div></div>
      <span class="btn soft sm">Lihat paspor perkembangan ${ic('arrow-right')}</span></a>`;
  }).join('')}</div>` : `<div class="card">${empty('Akun Anda belum terhubung dengan data siswa. Hubungi admin atau pelatih.', 'link')}</div>`}
  <div class="cols even" style="margin-top:1rem">
    <div class="card"><div class="card-h"><h2>Laporan latihan</h2><a href="#/laporan" class="small">Lihat semua</a></div><p class="muted">Lihat materi, absensi, dan foto kegiatan setiap sesi.</p><a class="btn pri" href="#/laporan">${ic('file-text')} Buka laporan</a></div>
    <div class="card"><div class="card-h"><h2>Pengumuman</h2></div>${anns.length ? anns.map(a => `<div style="margin-bottom:.7rem"><b>${esc(a.title)}</b><div class="muted small">${tglS(a.date)}</div><p class="small">${esc(a.body)}</p></div>`).join('') : empty('Belum ada pengumuman', 'megaphone')}</div>
  </div>`;
}
