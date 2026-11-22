import { S, list, get, role, isAdmin } from '../data.js';
import { esc, ic, tgl, tglS, ymd, DAYS, empty, avatar, bar } from '../ui.js';
import { isReady, attTally, levelOf, progress, timeSort, byOrder } from '../logic.js';

export default async function (root) {
  if (role() === 'parent') return parentHome(root);
  const [students, classes, levels, att, ann, regs] = await Promise.all([
    list('students'), list('classes'), list('levels'), list('attendance'), list('announcements'),
    isAdmin() ? list('registrations', [['status', '==', 'menunggu']]).catch(() => []) : []
  ]);
  const active = students.filter(s => (s.status || 'Aktif') === 'Aktif');
  const activeCls = classes.filter(c => c.status !== 'Selesai');
  const ready = active.filter(s => isReady(s, levels));
  let h = 0, tot = 0; for (const a of att) for (const v of Object.values(a.records || {})) { tot++; if (v === 'H') h++; }
  const rate = tot ? Math.round(h / tot * 100) + '%' : '—';
  const today = new Date().getDay();
  const todays = activeCls.filter(c => +c.day === today).sort(timeSort);
  const upcoming = activeCls.filter(c => +c.day !== today).sort((a, b) => ((a.day - today + 7) % 7) - ((b.day - today + 7) % 7) || String(a.start).localeCompare(b.start)).slice(0, 3);
  const latestAnn = ann.sort((a, b) => String(b.date).localeCompare(a.date)).slice(0, 3);
  const count = id => students.filter(s => s.classId === id && (s.status || 'Aktif') === 'Aktif').length;
  const clsItem = c => `<a class="item" href="#/schedule"><div class="cls-time">${esc(c.start)}<small>${esc(c.end)}</small></div><div class="grow"><div class="t">${esc(c.name)}</div><div class="s">${DAYS[c.day]} · ${esc((levels.find(l => l.id === c.levelId) || {}).name || '-')} · ${count(c.id)} siswa</div></div>${ic('chevron-right', 'chev')}</a>`;

  root.innerHTML = `
  <div class="page-head"><div><h1>Halo, ${esc(S.profile.name.split(' ')[0])} 👋</h1><p class="muted">Ringkasan operasional ${esc(S.settings.name || 'klub renang')} · ${tgl(ymd())}</p></div></div>
  ${regs.length ? `<a class="note warn" href="#/pending" style="margin-bottom:1rem;text-decoration:none">${ic('user-plus')}<div><b>${regs.length} pendaftaran baru</b> menunggu persetujuan →</div></a>` : ''}
  <div class="stats">
    <div class="stat"><span class="si">${ic('users')}</span><b>${active.length}</b><small>Siswa Aktif</small></div>
    <div class="stat"><span class="si ok">${ic('calendar-check')}</span><b>${activeCls.length}</b><small>Kelas Aktif</small></div>
    <a class="stat" href="#/students" style="text-decoration:none;color:inherit"><span class="si warn">${ic('award')}</span><b>${ready.length}</b><small>Menunggu Promosi</small></a>
    <div class="stat"><span class="si vio">${ic('trending-up')}</span><b>${rate}</b><small>Tingkat Kehadiran</small></div>
  </div>
  <div class="cols">
    <div class="stack">
      <div class="card"><div class="card-h"><h2>Kelas hari ini</h2><span class="badge pri">${DAYS[today]}</span></div>
        <div class="list">${todays.length ? todays.map(clsItem).join('') : empty('Tidak ada kelas hari ini', 'coffee')}</div>
        ${upcoming.length ? `<p class="sec-title" style="margin:1rem 0 .5rem">Berikutnya</p><div class="list">${upcoming.map(clsItem).join('')}</div>` : ''}
      </div>
      ${ready.length ? `<div class="card"><div class="card-h"><h2>Siap naik level</h2><span class="badge warn">${ready.length}</span></div><div class="list">${ready.slice(0, 6).map(s => `<a class="item" href="#/students/${s.id}">${avatar(s.name, 'sm')}<div class="grow"><div class="t">${esc(s.name)}</div><div class="s">Lulus semua kompetensi ${esc((levelOf(s, levels) || {}).name || '')}</div></div>${ic('award', 'chev')}</a>`).join('')}</div></div>` : ''}
    </div>
    <div class="stack">
      <div class="card"><h2>Aksi cepat</h2><div class="quick">
        <a href="#/students/new">${ic('user-plus')}Tambah Siswa</a>
        <a href="#/schedule">${ic('clipboard-check')}Absen Kelas</a>
        <a href="#/laporan">${ic('send')}Laporan Harian</a>
        <a href="#/curriculum">${ic('graduation-cap')}Kurikulum</a>
        ${isAdmin() ? `<a href="#/finance">${ic('wallet')}Keuangan</a>` : `<a href="#/invoice">${ic('receipt')}Invoice</a>`}
        <a href="#/announcements">${ic('megaphone')}Pengumuman</a>
      </div></div>
      <div class="card"><div class="card-h"><h2>Pengumuman</h2><a href="#/announcements" class="small">Lihat semua</a></div>
        ${latestAnn.length ? latestAnn.map(a => `<div class="item" style="margin-bottom:.5rem"><span class="si" style="color:var(--pri)">${ic('megaphone')}</span><div class="grow"><div class="t">${esc(a.title)}</div><div class="s">${tglS(a.date)} · ${esc(a.audience)}</div></div></div>`).join('') : empty('Belum ada pengumuman', 'megaphone')}
      </div>
    </div>
  </div>`;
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
