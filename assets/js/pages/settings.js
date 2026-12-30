import { S, DEMO, get, set, list, update, saveSettings, isAdmin, isStaff, ROLE_LABEL, resetDemo } from '../data.js?v=20261230h';
import { $, $$, esc, ic, paint, toast, busy, pageHead, fd, compressImage, rp, confirmDlg, uid } from '../ui.js?v=20261230h';
import { fillTpl, byOrder, DEFAULT_PROFILE, DEFAULT_PROGRAM_DESC } from '../logic.js?v=20261230h';

const TABS = [
  { k: 'profil', l: 'Profil Saya', d: 'Informasi akun & template pesan', i: 'user', all: true },
  { k: 'tampilan', l: 'Tampilan', d: 'Logo, nama, & warna', i: 'palette' },
  { k: 'ttd', l: 'Tanda Tangan', d: 'Pelatih & management', i: 'pen-line', staff: true },
  { k: 'pengguna', l: 'Pengguna', d: 'Kelola tim & undangan', i: 'users' },
  { k: 'kategori', l: 'Kategori Kelas', d: 'Tipe/kategori kelas', i: 'tags' },
  { k: 'promo', l: 'Tarif & Halaman Depan', d: 'Tarif, rekening, & profil klub', i: 'globe' }
];

export default async function (root, parts = []) {
  const tabs = TABS.filter(t => t.all || (t.staff && isStaff()) || isAdmin());
  let cur = parts[0] || sessionStorage.getItem('sp_set_tab') || 'profil'; if (!tabs.some(t => t.k === cur)) cur = 'profil';
  root.innerHTML = pageHead('Pengaturan', 'Kelola akun, tampilan, dan tim Anda') + `<div class="cols" style="grid-template-columns:minmax(0,1fr)"><nav class="quick" id="tb" style="grid-template-columns:repeat(auto-fill,minmax(170px,1fr))">${tabs.map(t => `<a href="javascript:void 0" data-k="${t.k}" style="${t.k === cur ? 'background:var(--soft);outline:2px solid var(--pri)' : ''}">${ic(t.i)}<span><b>${t.l}</b><br><small class="muted" style="font-weight:500">${t.d}</small></span></a>`).join('')}</nav><div id="tp"></div></div>`;
  const show = async k => {
    cur = k; try { sessionStorage.setItem('sp_set_tab', k); } catch { }
    $$('#tb a', root).forEach(a => a.style.cssText = a.dataset.k === k ? 'background:var(--soft);outline:2px solid var(--pri)' : '');
    const box = $('#tp', root); box.innerHTML = '<div class="loading"><span class="spin"></span></div>';
    await ({ profil, tampilan, ttd, pengguna, kategori, promo })[k](box); paint();
  };
  $('#tb', root).onclick = e => { const a = e.target.closest('[data-k]'); if (a) { e.preventDefault(); show(a.dataset.k); } };
  await show(cur);
}

async function profil(box) {
  const p = S.profile; const st = S.settings;
  box.innerHTML = `<form id="pf" class="card form grid2"><h2 class="full">Profil Saya</h2>
    <label class="f"><span>Nama lengkap</span><input name="name" required value="${esc(p.name)}"></label>
    <label class="f"><span>${p.idMasuk ? 'ID masuk' : 'Email'}</span><input value="${esc(p.idMasuk || p.email)}" disabled></label>
    <label class="f"><span>No. telepon</span><input name="phone" inputmode="tel" value="${esc(p.phone || '')}" placeholder="+62 8xx xxxx xxxx"></label>
    <label class="f"><span>Peran</span><input value="${ROLE_LABEL[p.role]}" disabled></label>
    <div class="full"><button class="btn pri" id="ps">${ic('check')} Simpan Perubahan</button></div></form>
  ${isAdmin() ? `<form id="tf" class="card form"><h2>Template Pesan Laporan</h2><p class="muted small">Kalimat pembuka & penutup laporan mingguan ke orang tua. Variabel: <code>{student_name}</code> <code>{parent_name}</code> <code>{academy_name}</code></p>
    <label class="f"><span>Nama akademi</span><input name="name" value="${esc(st.name)}" placeholder="Nama akademi Anda"></label>
    <label class="f"><span>Kalimat pembuka</span><textarea name="openingTpl" rows="3">${esc(st.openingTpl)}</textarea></label>
    <label class="f"><span>Kalimat penutup</span><textarea name="closingTpl" rows="3">${esc(st.closingTpl)}</textarea></label>
    <label class="f"><span>Penutup laporan harian (default)</span><input name="dailyClosing" value="${esc(st.dailyClosing || '')}"></label>
    <div class="row gap"><button class="btn pri" id="ts">${ic('check')} Simpan Template</button><button type="button" class="btn ghost" id="tv">${ic('eye')} Preview</button></div><div class="preview" id="tpv" hidden></div></form>` : ''}
  ${DEMO ? `<div class="card"><h2>Mode Demo</h2><p class="muted">Kembalikan semua data contoh ke kondisi awal.</p><button class="btn ghost" id="rd" style="color:var(--bad)">${ic('rotate-ccw')} Reset data demo</button></div>` : ''}`;
  $('#pf', box).onsubmit = e => { e.preventDefault(); const v = fd(e.target); busy($('#ps', box), async () => { await update('users', S.user.uid, { name: v.name.trim(), phone: v.phone.trim() }); Object.assign(S.profile, v); toast('Profil disimpan'); }); };
  const tf = $('#tf', box);
  if (tf) {
    tf.onsubmit = e => { e.preventDefault(); busy($('#ts', box), async () => { await saveSettings(fd(tf)); toast('Template disimpan'); dispatchEvent(new Event('sp:render')); }); };
    $('#tv', box).onclick = () => { const v = fd(tf); const vars = { student_name: 'Raka', parent_name: 'Ibu Sari', academy_name: v.name }; const pv = $('#tpv', box); pv.hidden = false; pv.textContent = fillTpl(v.openingTpl, vars) + '\n\n(… isi laporan …)\n\n' + fillTpl(v.closingTpl, vars); };
  }
  const rd = $('#rd', box); if (rd) rd.onclick = async () => { if (await confirmDlg('Reset semua data demo ke awal?', 'Reset')) { resetDemo(); location.reload(); } };
}

async function tampilan(box) {
  const st = S.settings; let logo = st.logo || '';
  box.innerHTML = `<form id="vf" class="card form grid2"><h2 class="full">Tampilan & Identitas</h2>
    <div class="full row gap"><div class="auth-logo" id="lp" style="margin:0">${logo ? `<img src="${logo}" alt="Logo">` : ic('waves')}</div>
      <label class="btn ghost">${ic('upload')} Unggah logo<input type="file" accept="image/*" id="lf" hidden></label>${logo ? `<button type="button" class="btn ghost" id="lr">Hapus</button>` : ''}</div>
    <label class="f"><span>Nama akademi</span><input name="name" required value="${esc(st.name)}"></label>
    <label class="f"><span>Warna utama</span><input type="color" name="color" value="${esc(st.color || '#0284c7')}"></label>
    <label class="f full"><span>Alamat (tampil di kop PDF)</span><input name="address" value="${esc(st.address || '')}"></label>
    <label class="f"><span>No. telepon/WA akademi</span><input name="phone" value="${esc(st.phone || '')}"></label>
    <div class="full"><button class="btn pri" id="vs">${ic('check')} Simpan</button></div></form>`;
  const f = $('#vf', box);
  $('#lf', box).onchange = async e => { const file = e.target.files[0]; if (!file) return; logo = await compressImage(file, 256, 0.9, 'image/png'); $('#lp', box).innerHTML = `<img src="${logo}" alt="Logo">`; };
  const lr = $('#lr', box); if (lr) lr.onclick = () => { logo = ''; $('#lp', box).innerHTML = ic('waves'); paint(); };
  f.color.oninput = () => document.documentElement.style.setProperty('--pri', f.color.value);
  f.onsubmit = e => { e.preventDefault(); busy($('#vs', box), async () => { await saveSettings({ ...fd(f), logo }); toast('Tampilan disimpan'); dispatchEvent(new Event('sp:render')); }); };
}

async function ttd(box) {
  const sig = S.settings.signatures || {}; let mine = S.profile.signature || ''; let mg = sig.management || '';
  box.innerHTML = `<div class="cols even">
    <div class="card"><h2>Tanda tangan saya (pelatih)</h2><p class="muted small">Otomatis muncul di laporan management, raport siswa, dan invoice.</p>${pad('a', mine)}<div class="row gap" style="margin-top:.6rem"><label class="btn ghost sm">${ic('upload')} Unggah gambar<input type="file" accept="image/*" data-up="a" hidden></label><button class="btn ghost sm" data-clr="a">Bersihkan</button><button class="btn pri sm" id="sa">${ic('check')} Simpan</button></div></div>
    ${isAdmin() ? `<div class="card"><h2>Tanda tangan management</h2><p class="muted small">Otomatis muncul di laporan management dan kwitansi.</p><label class="f"><span>Nama penanda tangan</span><input id="mn" value="${esc(sig.managementName || '')}"></label>${pad('b', mg)}<div class="row gap" style="margin-top:.6rem"><label class="btn ghost sm">${ic('upload')} Unggah gambar<input type="file" accept="image/*" data-up="b" hidden></label><button class="btn ghost sm" data-clr="b">Bersihkan</button><button class="btn pri sm" id="sb">${ic('check')} Simpan</button></div></div>` : ''}
  </div>`;
  const pads = {};
  // ukuran area gambar baru diketahui setelah halaman benar-benar tampil
  const siap = () => { const cs = $$('canvas.sig', box); if (cs.length && !cs[0].getBoundingClientRect().width) { if (n++ < 100) setTimeout(siap, 50); return; } cs.forEach(c => pads[c.dataset.p] = drawPad(c)); }; let n = 0; siap();
  $$('[data-clr]', box).forEach(b => b.onclick = () => pads[b.dataset.clr].clear());
  $$('[data-up]', box).forEach(i => i.onchange = async () => { const f = i.files[0]; if (!f) return; const url = URL.createObjectURL(f); try { pads[i.dataset.up].load(await rapikan(url)); toast('Gambar dimuat, tekan Simpan'); } catch { toast('Gambar tidak bisa dibaca', 'err'); } URL.revokeObjectURL(url); i.value = ''; });
  $('#sa', box).onclick = e => busy(e.currentTarget, async () => {
    const d = pads.a.data() && await rapikan(pads.a.data()); await update('users', S.user.uid, { signature: d }); S.profile.signature = d;
    // salinan di pengaturan klub supaya raport yang diunduh orang tua juga bertanda tangan
    if (isAdmin()) await saveSettings({ signatures: { ...(S.settings.signatures || {}), coach: d, coachName: S.profile.name } });
    toast('Tanda tangan disimpan');
  });
  const sb = $('#sb', box); if (sb) sb.onclick = e => busy(e.currentTarget, async () => { await saveSettings({ signatures: { ...(S.settings.signatures || {}), management: pads.b.data() && await rapikan(pads.b.data()), managementName: $('#mn', box).value.trim() } }); toast('Tanda tangan management disimpan'); });
}
const pad = (k, img) => `<canvas class="sig" data-p="${k}" data-img="${img ? 'y' : ''}" aria-label="Area tanda tangan"></canvas>${img ? `<img src="${img}" hidden data-src="${k}" alt="">` : ''}<p class="muted small">Tanda tangani dengan jari atau mouse.</p>`;
// latar putih → transparan, lalu potong sisi kosong supaya tanda tangan pas di dokumen
function rapikan(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onerror = rej; im.onload = () => {
    const k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas'); const w = c.width = Math.round(im.width * k), h = c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h), d = px.data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let i = 0; i < d.length; i += 4) { const t = Math.min(d[i], d[i + 1], d[i + 2]); if (t > 205) d[i + 3] = 0; else if (t > 150) d[i + 3] = Math.round(d[i + 3] * (205 - t) / 55); if (d[i + 3] > 40) { const p = i / 4, x = p % w, y = (p - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < 0) return res(''); g.putImageData(px, 0, 0);
    const o = document.createElement('canvas'), z = Math.min(1, 480 / (x1 - x0 + 1)); o.width = Math.max(1, Math.round((x1 - x0 + 1) * z)); o.height = Math.max(1, Math.round((y1 - y0 + 1) * z)); o.getContext('2d').drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, o.width, o.height); res(o.toDataURL('image/png'));
  }; im.src = src; });
}
function drawPad(c) {
  const r = c.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
  c.width = r.width * dpr; c.height = r.height * dpr; const g = c.getContext('2d'); g.scale(dpr, dpr);
  g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0f1b2d';
  let drawing = false, dirty = false;
  const img = c.parentElement.querySelector(`img[data-src="${c.dataset.p}"]`);
  const load = src => { const im = new Image(); im.onload = () => { g.clearRect(0, 0, c.width, c.height); const s = Math.min(r.width / im.width, r.height / im.height) * 0.9; g.drawImage(im, (r.width - im.width * s) / 2, (r.height - im.height * s) / 2, im.width * s, im.height * s); dirty = true; }; im.src = src; };
  if (img) load(img.src);
  const pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  c.addEventListener('pointerdown', e => { drawing = true; dirty = true; c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...pos(e)); });
  c.addEventListener('pointermove', e => { if (!drawing) return; g.lineTo(...pos(e)); g.stroke(); });
  ['pointerup', 'pointercancel'].forEach(t => c.addEventListener(t, () => drawing = false));
  return { load, clear: () => { g.clearRect(0, 0, c.width, c.height); dirty = false; }, data: () => dirty ? c.toDataURL('image/png') : '' };
}

async function pengguna(box) { const { team } = await import('./coaches.js?v=20261230h'); await team(box); }

async function kategori(box) {
  const cats = [...(S.settings.categories || [])];
  const draw = () => {
    box.innerHTML = `<div class="card"><h2>Kategori Kelas</h2><p class="muted small">Dipakai untuk mengelompokkan kelas, siswa, rekap absen, dan keuangan.</p>
    <div class="form" id="cl">${cats.map((c, i) => `<div class="mat-row"><span>${i + 1}.</span><input data-i="${i}" value="${esc(c)}" aria-label="Kategori ${i + 1}"><button type="button" class="icon-btn" data-rm="${i}" aria-label="Hapus">${ic('x')}</button></div>`).join('')}</div>
    <div class="row gap" style="margin-top:.8rem"><button class="btn soft sm" id="ca">${ic('plus')} Tambah kategori</button><button class="btn pri" id="cs">${ic('check')} Simpan</button></div>
    <p class="muted small" style="margin-top:.6rem">Mengganti nama kategori tidak otomatis mengubah kategori siswa/kelas yang sudah ada.</p></div>`;
    paint();
    $('#cl', box).oninput = e => { if (e.target.dataset.i != null) cats[+e.target.dataset.i] = e.target.value; };
    $('#cl', box).onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { cats.splice(+b.dataset.rm, 1); draw(); } };
    $('#ca', box).onclick = () => { cats.push(''); draw(); $$('#cl input', box).pop().focus(); };
    $('#cs', box).onclick = e => { const clean = [...new Set(cats.map(c => c.trim()).filter(Boolean))]; if (!clean.length) return toast('Minimal satu kategori', 'err'); busy(e.currentTarget, async () => { await saveSettings({ categories: clean }); toast('Kategori disimpan'); }); };
  };
  draw();
}

async function promo(box) {
  const st = S.settings; const cats = st.categories || []; const tf = st.tariffs || {}; const tr = st.tariffsResident || {}; const bank = st.bank || {};
  const pub = (await get('public', 'landing').catch(() => null)) || {};
  const pf = { ...DEFAULT_PROFILE, ...(pub.profile || {}) };
  const info = { ...DEFAULT_PROFILE.info, ...(pf.info || {}) };
  const prog = c => (pf.programs || []).find(x => x.name === c) || DEFAULT_PROFILE.programs.find(x => x.name === c) || {};
  box.innerHTML = `<form id="tf" class="card form"><h2>Tarif Bulanan & Rekening</h2><p class="muted small">Tarif dipilih otomatis sesuai status siswa (penghuni / non-penghuni Apartemen Victoria) saat mencatat pembayaran & pengingat WA.</p>
    <div class="tblw"><table class="tbl"><thead><tr><th>Kategori</th><th>Penghuni (Rp)</th><th>Non-penghuni (Rp)</th></tr></thead><tbody>
    ${cats.map(c => `<tr><td><b>${esc(c)}</b></td><td><input type="number" min="0" step="5000" name="r_${esc(c)}" value="${esc(tr[c] || '')}" aria-label="Tarif penghuni ${esc(c)}"></td><td><input type="number" min="0" step="5000" name="t_${esc(c)}" value="${esc(tf[c] || '')}" aria-label="Tarif non-penghuni ${esc(c)}"></td></tr>`).join('')}
    </tbody></table></div>
    <div class="grid3"><label class="f"><span>Bank</span><input name="bname" value="${esc(bank.name || '')}"></label><label class="f"><span>No. rekening</span><input name="bnum" inputmode="numeric" value="${esc(bank.number || '')}"></label><label class="f"><span>Atas nama</span><input name="bholder" value="${esc(bank.holder || '')}"></label></div>
    <div><button class="btn pri" id="tsv">${ic('check')} Simpan Tarif</button></div></form>
  <form id="hf" class="card form" onsubmit="return false"><div class="card-h"><div><h2>Halaman Depan (Profil Klub)</h2><p class="muted small" style="margin:0">Nama, logo, warna, jadwal, dan daftar gaya diambil otomatis dari data aplikasi saat Anda menekan "Terbitkan".</p></div><a class="btn ghost sm" href="./" target="_blank" rel="noopener">${ic('external-link')} Lihat halaman depan</a></div>
    <label class="f"><span>Kalimat sambutan</span><textarea name="tagline" rows="2">${esc(pf.tagline)}</textarea></label>
    <div class="grid2">
      <label class="f"><span>No. WhatsApp admin *</span><input name="wa" required inputmode="tel" value="${esc(pf.wa)}" placeholder="08xxxxxxxxxx"></label>
      <label class="f"><span>Nama kontak WA</span><input name="waName" value="${esc(pf.waName)}"></label>
      <label class="f"><span>Nama pelatih utama</span><input name="coachName" value="${esc(pf.coachName)}"></label>
      <label class="f"><span>Instagram (opsional)</span><input name="instagram" value="${esc(pf.instagram)}" placeholder="@victoriaswimm"></label>
      <label class="f full"><span>Alamat kolam renang</span><textarea name="address" rows="2">${esc(pf.address)}</textarea></label>
      <label class="f full"><span>Tautan Google Maps (opsional)</span><input name="mapsUrl" type="url" value="${esc(pf.mapsUrl)}" placeholder="https://maps.app.goo.gl/…"></label>
    </div>
    <p class="sec-title">Informasi kelas</p>
    <div class="grid2">${[['duration', 'Durasi'], ['frequency', 'Frekuensi'], ['days', 'Hari latihan'], ['session1', 'Sesi 1'], ['session2', 'Sesi 2'], ['ages', 'Usia'], ['levelText', 'Level']].map(([k, l]) => `<label class="f"><span>${l}</span><input data-info="${k}" value="${esc(info[k] || '')}"></label>`).join('')}</div>
    <p class="sec-title">Program kelas</p>
    ${cats.map(c => { const g = prog(c); return `<fieldset class="form"><legend>Kelas ${esc(c)}</legend><label class="f"><span>Isi kelas</span><input data-pax="${esc(c)}" value="${esc(g.pax || '')}" placeholder="Coach & 5 Siswa"></label><label class="f"><span>Deskripsi</span><textarea data-desc="${esc(c)}" rows="2">${esc(g.desc || DEFAULT_PROGRAM_DESC[c] || '')}</textarea></label></fieldset>`; }).join('')}
    <label class="check"><input type="checkbox" name="showPrice" ${pf.hidePrice ? '' : 'checked'}> Tampilkan tarif penghuni & non-penghuni</label>
    <label class="check"><input type="checkbox" name="showSeat" ${pf.hideSeat ? '' : 'checked'}> Tampilkan sisa kuota tiap kelas di jadwal</label>
    <div><button class="btn pri" id="hsv">${ic('send')} Terbitkan ke Halaman Depan</button></div>
    ${pub.profile && pub.profile.updatedAt ? `<p class="muted small">Terakhir diterbitkan: ${new Date(pub.profile.updatedAt).toLocaleString('id-ID')}</p>` : '<p class="muted small">Belum pernah diterbitkan — halaman depan masih memakai isi bawaan.</p>'}
  </form>`;
  const f = $('#tf', box);
  f.onsubmit = e => { e.preventDefault(); const v = fd(f); busy($('#tsv', box), async () => { await saveSettings({ tariffs: Object.fromEntries(cats.map(c => [c, +v['t_' + c] || 0])), tariffsResident: Object.fromEntries(cats.map(c => [c, +v['r_' + c] || 0])), bank: { name: v.bname, number: v.bnum, holder: v.bholder } }); toast('Tarif & rekening disimpan'); }); };
  $('#hsv', box).onclick = e => {
    const h = $('#hf', box); if (!h.reportValidity()) return;
    const v = fd(h); const T = S.settings.tariffs || {}, R = S.settings.tariffsResident || {};
    busy(e.currentTarget, async () => {
      const [classes, levels, students] = await Promise.all([list('classes'), list('levels'), list('students')]);
      const lv = id => (levels.find(l => l.id === id) || {}).name || '';
      const showSeat = h.showSeat.checked, showPrice = h.showPrice.checked;
      const profile = {
        name: S.settings.name || DEFAULT_PROFILE.name, logo: S.settings.logo || '', color: S.settings.color || '',
        tagline: v.tagline.trim(), wa: v.wa.replace(/\D/g, '').replace(/^0/, '62').replace(/^8/, '628'), waName: v.waName.trim(), coachName: v.coachName.trim(),
        instagram: v.instagram.trim(), address: v.address.trim(), mapsUrl: v.mapsUrl.trim(), hideSeat: !showSeat, hidePrice: !showPrice,
        info: Object.fromEntries($$('[data-info]', h).map(i => [i.dataset.info, i.value.trim()])),
        programs: cats.map(c => ({ name: c, pax: $(`[data-pax="${c}"]`, h).value.trim(), desc: $(`[data-desc="${c}"]`, h).value.trim(), priceResident: showPrice ? (+R[c] || 0) : 0, priceNon: showPrice ? (+T[c] || 0) : 0 })),
        schedule: classes.filter(c => c.status !== 'Selesai').map(c => ({ day: +c.day, start: c.start, end: c.end, name: c.name, category: c.category, level: lv(c.levelId), capacity: showSeat ? (+c.capacity || 0) : 0, filled: students.filter(s => s.classId === c.id && (s.status || 'Aktif') === 'Aktif').length })),
        levels: [...levels].sort(byOrder).map(l => ({ name: l.name, badge: l.badge || '' })),
        updatedAt: new Date().toISOString()
      };
      await set('public', 'landing', { profile });
      toast('Halaman depan diperbarui');
      promo(box).then(paint);
    });
  };
}
