// Kerangka aplikasi: login, menu, router
import { start, S, DEMO, isStaff, isAdmin, role, ROLE_LABEL, logout, loginGoogle, loginEmail, registerEmail, resetPassword, demoLogin, gantiSandi, samaNama, POLA_SEMENTARA, add, list, refreshProfile } from './data.js?v=20261230j';
import { $, $$, esc, ic, paint, toast, modal, busy, errMsg, sel, avatar } from './ui.js?v=20261230j';

// Menu utama dibuat sesedikit mungkin: 4 tombol + "Lainnya"
const NAV = [
  { p: 'dashboard', l: 'Beranda', i: 'house', r: 'all', main: true },
  { p: 'students', l: 'Siswa', i: 'users', r: 'staff', main: true },
  { p: 'schedule', l: 'Jadwal', i: 'calendar-days', r: 'staff', main: true },
  { p: 'dokumen', l: 'Dokumen', i: 'folder-open', r: 'staff', main: true },
  { p: 'invoice', l: 'Invoice', i: 'receipt', r: 'staff' },
  { p: 'raport', l: 'Lihat Raport', i: 'graduation-cap', r: 'all' },
  { p: 'finance', l: 'Keuangan', i: 'wallet', r: 'admin' },
  { p: 'laporan', l: 'Laporan', i: 'file-text', r: 'all' },
  { p: 'curriculum', l: 'Kurikulum', i: 'waves', r: 'staff' },
  { p: 'attendance', l: 'Rekap Absen', i: 'clipboard-check', r: 'staff' },
  { p: 'announcements', l: 'Pengumuman', i: 'megaphone', r: 'all' },
  { p: 'akunortu', l: 'Akun Orang Tua', i: 'key-round', r: 'admin' },
  { p: 'coaches', l: 'Tim Pelatih', i: 'user-cog', r: 'admin' },
  { p: 'settings', l: 'Pengaturan', i: 'settings', r: 'all' }
];
const EXTRA = { assess: 'staff', child: 'all', sesi: 'staff', evaluasi: 'staff', pending: 'admin', stats: 'staff' };
const isMain = n => n.main === true;
const MODULE = { child: 'students' };
const can = r => r === 'all' || (r === 'staff' && isStaff()) || (r === 'admin' && isAdmin()) || (r === 'parent' && role() === 'parent');
const navFor = () => NAV.filter(n => can(n.r) && !(role() === 'parent' && ['dashboard', 'raport', 'laporan', 'announcements', 'settings'].indexOf(n.p) < 0));
const label = n => (role() === 'parent' && n.p === 'dashboard') ? 'Beranda' : (role() === 'parent' && n.p === 'raport') ? 'Raport' : n.l;

function applyTheme() {
  const c = S.settings && S.settings.color;
  if (c) document.documentElement.style.setProperty('--pri', c);
  document.title = `${(S.settings && S.settings.name) || 'Victoria Swimming Club'}`;
}

function render() {
  const app = $('#app');
  applyTheme(); if (S.profile || S.error) tutupInfo();
  if (S.error) {
    app.innerHTML = `<div class="auth"><div class="auth-card">${ic('triangle-alert', 'big bad')}<h1>Tidak bisa memuat akun</h1><p class="muted">${esc(errMsg(S.error))}</p><button class="btn pri block" id="lo">Keluar</button></div></div>`;
    $('#lo').onclick = async () => { await logout(); location.reload(); }; paint(); return;
  }
  if (!S.profile) return renderLogin(app);
  if (role() === 'pending') return renderPending(app);
  if (S.profile.gantiSandi) return renderGanti(app);
  renderShell(app); route();
  if (isAdmin() && !selaras) { selaras = true; setTimeout(() => import('./pages/akunortu.js?v=20261230j').then(m => m.selaraskan()).catch(e => console.warn(e)), 4000); }
}
let selaras = false;

// ---------- WAJIB GANTI SANDI (orang tua, pertama kali masuk) ----------
function renderGanti(app) {
  const id = S.profile.idMasuk || S.profile.email;
  app.innerHTML = `<div class="auth"><div class="modal-bg ganti"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="gj">
    <div class="modal-h"><h3 id="gj">Buat kata sandi sendiri</h3></div>
    <form id="gf" class="form modal-b"><p class="small" style="margin:0">Selamat datang! ID Anda: <b>${esc(id)}</b>. Sebelum melanjutkan, ganti kata sandi sementara dengan kata sandi buatan sendiri.</p>
      <input type="text" name="u" autocomplete="username" value="${esc(id)}" hidden>
      <label class="f"><span>Kata sandi baru (minimal 8 karakter)</span><input name="a" type="password" required minlength="8" autocomplete="new-password"></label>
      <label class="f"><span>Ulangi kata sandi baru</span><input name="b" type="password" required minlength="8" autocomplete="new-password"></label>
      <label class="check"><input type="checkbox" id="gl"> Tampilkan kata sandi</label><p class="small" id="ge" role="alert" style="margin:0;color:var(--bad)"></p>
      <button class="btn pri block" id="gs">Simpan & lanjut</button><button type="button" class="btn ghost block" id="gk">Keluar</button></form></div></div></div>`;
  paint(); const f = $('#gf');
  $('#gl').onchange = e => { f.a.type = f.b.type = e.target.checked ? 'text' : 'password'; };
  $('#gk').onclick = async () => { await logout(); render(); };
  f.onsubmit = e => {
    e.preventDefault(); const a = f.a.value, salah = POLA_SEMENTARA.test(a) ? 'Jangan pakai kata sandi dari sistem. Buat yang baru.' : samaNama(a, id) ? 'Kata sandi jangan sama dengan nama anak.' : a !== f.b.value ? 'Kedua kata sandi belum sama.' : '';
    $('#ge').textContent = salah; if (salah) return;
    busy($('#gs'), async () => { await gantiSandi(a); toast('Kata sandi baru tersimpan'); location.hash = '#/dashboard'; render(); });
  };
}

// ---------- LOGIN ----------
function renderLogin(app, mode = 'login') {
  const st = S.settings || {};
  app.innerHTML = `<div class="auth"><div class="auth-card">
    <a href="./" class="auth-logo"><img src="${st.logo || 'assets/img/icon-256.png'}" alt="" style="background:#fff"></a>
    <h1>${mode === 'login' ? 'Selamat Datang' : 'Buat Akun'}</h1>
    <p class="muted">${mode === 'login' ? 'Masuk ke akun Anda' : 'Daftar sebagai pelatih atau orang tua siswa'}</p>
    ${DEMO ? `<div class="note">${ic('flask-conical')}<div><b>Mode Demo</b> — Firebase belum disambungkan. Coba aplikasinya dengan data contoh:</div></div>
      <div class="demo-btns">
        <button class="btn pri" data-demo="owner">${ic('crown')} Masuk sebagai Pemilik</button>
        <button class="btn ghost" data-demo="coach">${ic('user-round')} Pelatih</button>
        <button class="btn ghost" data-demo="parent">${ic('heart-handshake')} Orang Tua</button>
        <button class="btn ghost" data-demo="pending">${ic('hourglass')} Pendaftar baru</button>
      </div>` : `
    <button class="btn google block" id="g">${googleSvg} Lanjut dengan Google</button>
    <p class="center muted small" style="margin:.5rem 0 0">Khusus admin dan pelatih</p>
    <div class="or"><span>ATAU</span></div>
    <form id="f" class="form">
      ${mode === 'register' ? `<label class="f"><span>Nama lengkap</span><input name="name" required autocomplete="name"></label>` : ''}
      ${mode === 'login' ? `<label class="f"><span>Nama anak atau email</span><input name="email" type="text" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Nama lengkap anak"></label>` : `<label class="f"><span>Email</span><input name="email" type="email" required autocomplete="email" placeholder="anda@contoh.com"></label>`}
      <label class="f"><span class="row-between">Kata sandi ${mode === 'login' ? '<a href="#" id="fp">Lupa kata sandi?</a>' : ''}</span><input name="pw" type="password" required minlength="6" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}"></label>
      <button class="btn pri block" id="sb">${mode === 'login' ? 'Masuk' : 'Daftar'}</button>
    </form>
    <p class="center muted small">${mode === 'login' ? 'Belum punya akun? <a href="#" id="sw">Daftar</a>' : 'Sudah punya akun? <a href="#" id="sw">Masuk</a>'}</p>`}
    <p class="center small"><a href="./">← Kembali ke Beranda</a></p>
  </div></div>`;
  paint();
  $$('[data-demo]').forEach(b => b.onclick = () => busy(b, async () => { await demoLogin(b.dataset.demo); render(); }));
  if (DEMO) return;
  if (mode === 'login') infoMasuk();
  $('#g').onclick = e => busy(e.currentTarget, loginGoogle);
  $('#sw').onclick = e => { e.preventDefault(); renderLogin(app, mode === 'login' ? 'register' : 'login'); };
  const fp = $('#fp'); if (fp) fp.onclick = async e => {
    e.preventDefault(); const em = $('#f').email.value;
    if (!em) return toast('Isi nama anak atau email dulu, lalu klik "Lupa kata sandi"', 'err');
    if (!em.includes('@')) return modal({ title: 'Lupa kata sandi?', body: '<p style="margin:0">Hubungi admin klub lewat WhatsApp. Admin akan mengirim kata sandi sementara yang baru.</p>', foot: '<button class="btn pri" data-x>Mengerti</button>' });
    try { await resetPassword(em); toast('Tautan reset kata sandi dikirim ke ' + em); } catch (er) { toast(errMsg(er), 'err'); }
  };
  $('#f').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    busy($('#sb'), () => mode === 'login' ? loginEmail(f.email.value, f.pw.value) : registerEmail(f.name.value, f.email.value, f.pw.value));
  };
}
// petunjuk cara masuk: muncul sampai "Saya mengerti" dicentang, lalu tidak muncul lagi di perangkat itu
function infoMasuk() {
  const K = 'vsc_info_masuk'; try { if (localStorage.getItem(K)) return; } catch { }
  if ($('#im')) return;
  const el = document.createElement('div'); el.className = 'modal-bg ganti'; el.id = 'im';
  el.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="imj"><div class="modal-h"><h3 id="imj">Cara masuk</h3></div>
    <div class="modal-b"><div class="note">${ic('heart-handshake')}<div><b>Siswa dan orang tua</b><br>Masuk dengan <b>nama anak</b> dan <b>kata sandi</b> yang dikirim admin lewat WhatsApp. Jangan memakai tombol Google.</div></div>
      <div class="note" style="margin-top:.7rem">${ic('shield-check')}<div><b>Admin dan pelatih</b><br>Tombol <b>Lanjut dengan Google</b> hanya untuk admin dan pelatih.</div></div>
      <label class="check" style="margin-top:1rem"><input type="checkbox" id="imc"> Saya mengerti</label></div>
    <div class="modal-f"><button class="btn pri block" id="imo" disabled>Lanjut</button></div></div>`;
  document.body.appendChild(el); document.body.classList.add('noscroll'); paint();
  $('#imc').onchange = e => { $('#imo').disabled = !e.target.checked; };
  $('#imo').onclick = () => { try { localStorage.setItem(K, '1'); } catch { } tutupInfo(); const f = $('#f'); if (f) f.email.focus(); };
}
const tutupInfo = () => { const e = $('#im'); if (e) { e.remove(); document.body.classList.remove('noscroll'); } };
const googleSvg = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

// ---------- MENUNGGU PERSETUJUAN ----------
async function renderPending(app) {
  const st = S.settings || {};
  const [regs, classes] = await Promise.all([list('registrations', [['uid', '==', S.user.uid]]).catch(() => []), list('classes').catch(() => [])]);
  const mine = regs.sort((a, b) => String(b.createdAt).localeCompare(a.createdAt))[0];
  const cats = st.categories || ['Regular'];
  app.innerHTML = `<div class="auth"><div class="auth-card wide">
    <div class="auth-logo">${ic('hourglass')}</div>
    <h1>Akun menunggu persetujuan</h1>
    <p class="muted">Halo <b>${esc(S.profile.name)}</b> (${esc(S.profile.email)}). Admin ${esc(st.name || '')} akan meninjau akun Anda.</p>
    ${mine ? `<div class="note ${mine.status === 'ditolak' ? 'bad' : ''}">${ic(mine.status === 'ditolak' ? 'circle-x' : 'clock')}<div>Pendaftaran <b>${esc(mine.studentName)}</b> — ${esc(mine.className || mine.category)}<br>Status: <b>${esc(mine.status)}</b></div></div>` : `
    <h2 class="h3">Daftarkan anak Anda</h2>
    <form id="rf" class="form grid2">
      <label class="f"><span>Nama siswa *</span><input name="studentName" required></label>
      <label class="f"><span>Nama orang tua *</span><input name="parentName" required value="${esc(S.profile.name)}"></label>
      <label class="f"><span>No. WhatsApp *</span><input name="phone" required inputmode="tel" placeholder="08xxxxxxxxxx"></label>
      <label class="f"><span>Program</span>${sel('category', cats, cats[0])}</label>
      <label class="check full"><input type="checkbox" name="resident"> Saya penghuni Apartemen Victoria</label>
      <label class="f full"><span>Pilih kelas</span>${sel('classId', [['', '— Belum tahu / pilih nanti —'], ...classes.map(c => [c.id, `${c.name} (${c.category})`])], '')}</label>
      <button class="btn pri full" id="rb">Kirim Pendaftaran</button>
    </form>
    <p class="muted small center">Anda pelatih? Tidak perlu mengisi formulir — minta admin menyetujui akun Anda.</p>`}
    <div class="row gap center-x"><button class="btn ghost" id="rl">${ic('refresh-cw')} Cek status</button><button class="btn ghost" id="lo">${ic('log-out')} Keluar</button></div>
  </div></div>`;
  paint();
  $('#lo').onclick = async () => { await logout(); render(); };
  $('#rl').onclick = e => busy(e.currentTarget, async () => { await refreshProfile(); render(); });
  const rf = $('#rf');
  if (rf) rf.onsubmit = e => {
    e.preventDefault(); const v = Object.fromEntries(new FormData(rf)); const c = classes.find(x => x.id === v.classId);
    busy($('#rb'), async () => {
      await add('registrations', { ...v, resident: !!v.resident, uid: S.user.uid, email: S.profile.email, className: c ? c.name : '', status: 'menunggu', createdAt: new Date().toISOString() });
      toast('Pendaftaran terkirim'); renderPending(app);
    });
  };
}

// ---------- KERANGKA ----------
function renderShell(app) {
  const st = S.settings || {}; const items = navFor(); const p = S.profile;
  const bottom = role() === 'parent' ? items : items.filter(isMain);
  const brand = `<a class="brand" href="#/dashboard">${st.logo ? `<img src="${st.logo}" alt="">` : `<img src="assets/img/icon-256.png" alt="" style="background:#fff">`}<span>${esc(st.name || 'Victoria Swimming Club')}</span></a>`;
  app.innerHTML = `<div class="shell">
    <aside class="side">${brand}
      <nav class="side-nav" aria-label="Menu utama">${bottom.map(n => `<a href="#/${n.p}" data-p="${n.p}">${ic(n.i)}<span>${label(n)}</span></a>`).join('')}
        ${role() !== 'parent' ? `<p class="side-sec">Lainnya</p>${items.filter(n => !bottom.includes(n)).map(n => `<a href="#/${n.p}" data-p="${n.p}">${ic(n.i)}<span>${label(n)}</span></a>`).join('')}` : ''}</nav>
      <div class="side-user">${avatar(p.name)}<div><b>${esc(p.name)}</b><small>${ROLE_LABEL[p.role]}</small></div><button class="icon-btn" id="lo1" title="Keluar" aria-label="Keluar">${ic('log-out')}</button></div>
    </aside>
    <div class="mainwrap">
      <header class="top">${brand}<button class="icon-btn" id="um" aria-label="Akun">${avatar(p.name, 'sm')}</button></header>
      ${DEMO ? `<div class="demo-bar">${ic('flask-conical')} Mode Demo — data contoh tersimpan di perangkat ini. Sambungkan Firebase agar data online & bisa dipakai bersama.</div>` : ''}
      <main id="main" tabindex="-1"></main>
    </div>
    <nav class="bnav" aria-label="Menu bawah">${bottom.map(n => `<a href="#/${n.p}" data-p="${n.p}">${ic(n.i)}<span>${label(n)}</span></a>`).join('')}
      ${role() !== 'parent' ? `<button id="more">${ic('menu')}<span>Lainnya</span></button>` : ''}</nav>
  </div>`;
  paint();
  const out = async () => { await logout(); location.hash = ''; render(); };
  $('#lo1').onclick = out;
  const sheet = () => {
    const rest = items.filter(n => !bottom.includes(n));
    const m = modal({ title: 'Menu', body: `<div class="sheet-grid">${rest.map(n => `<a href="#/${n.p}" data-x>${ic(n.i)}<span>${n.l}</span></a>`).join('')}</div>
      <div class="sheet-user">${avatar(p.name)}<div><b>${esc(p.name)}</b><small>${ROLE_LABEL[p.role]} · ${esc(p.idMasuk || p.email)}</small></div><button class="btn ghost sm" id="lo2">${ic('log-out')} Keluar</button></div>` });
    $('#lo2', m.el).onclick = () => { m.close(); out(); };
  };
  const more = $('#more'); if (more) more.onclick = sheet;
  $('#um').onclick = () => {
    const m = modal({ title: 'Akun', body: `<div class="sheet-user">${avatar(p.name)}<div><b>${esc(p.name)}</b><small>${ROLE_LABEL[p.role]} · ${esc(p.idMasuk || p.email)}</small></div></div><div class="row gap"><a class="btn ghost" href="#/settings" data-x>${ic('settings')} Pengaturan</a><button class="btn danger" id="lo3">${ic('log-out')} Keluar</button></div>` });
    $('#lo3', m.el).onclick = () => { m.close(); out(); };
  };
}

let ticket = 0;
async function route() {
  if (!S.profile || role() === 'pending' || !$('#main')) return;
  const parts = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/').filter(Boolean);
  const page = parts[0] || 'dashboard';
  if (page === 'pending') { location.hash = '#/students/pendaftar'; return; }
  if (page === 'stats') { location.hash = '#/dashboard'; return; }
  const nav = NAV.find(n => n.p === page);
  const r = nav ? nav.r : EXTRA[page];
  if (!r || !can(r)) { location.hash = '#/dashboard'; return; }
  $$('.side-nav a, .bnav a').forEach(a => a.classList.toggle('on', a.dataset.p === page || (['assess', 'sesi'].includes(page) && a.dataset.p === 'schedule') || (page === 'pending' && a.dataset.p === 'students') || (page === 'child' && a.dataset.p === 'dashboard')));
  const main = $('#main'); const my = ++ticket;
  main.innerHTML = '<div class="loading"><span class="spin"></span></div>';
  try {
    const mod = await import(`./pages/${MODULE[page] || page}.js?v=20261230j`);
    if (my !== ticket) return;
    const box = document.createElement('div'); box.className = 'page';
    await mod.default(box, parts.slice(1), { rerender: () => route() });
    if (my !== ticket) return;
    main.replaceChildren(box);
  } catch (e) {
    console.error(e);
    if (my === ticket) main.innerHTML = `<div class="page"><div class="card err">${ic('triangle-alert')} <b>Gagal memuat halaman.</b><p class="muted">${esc(errMsg(e))}</p><button class="btn ghost" onclick="location.reload()">Muat ulang</button></div></div>`;
  }
  paint(); window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
window.addEventListener('sp:render', render);

start(render).catch(e => { console.error(e); $('#app').innerHTML = `<div class="auth"><div class="auth-card"><h1>Gagal memulai</h1><p class="muted">${esc(e.message)}</p></div></div>`; });
