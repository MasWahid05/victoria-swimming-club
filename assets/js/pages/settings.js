import { S, DEMO, get, set, update, saveSettings, isAdmin, isStaff, ROLE_LABEL, resetDemo } from '../data.js';
import { $, $$, esc, ic, paint, toast, busy, pageHead, fd, compressImage, rp, confirmDlg, uid } from '../ui.js';
import { fillTpl, DEFAULT_PLANS } from '../logic.js';

const TABS = [
  { k: 'profil', l: 'Profil Saya', d: 'Informasi akun & template pesan', i: 'user', all: true },
  { k: 'tampilan', l: 'Tampilan', d: 'Logo, nama, & warna', i: 'palette' },
  { k: 'ttd', l: 'Tanda Tangan', d: 'Pelatih & management', i: 'pen-line', staff: true },
  { k: 'pengguna', l: 'Pengguna', d: 'Kelola tim & undangan', i: 'users' },
  { k: 'kategori', l: 'Kategori Kelas', d: 'Tipe/kategori kelas', i: 'tags' },
  { k: 'promo', l: 'Promosi & Iklan', d: 'Tarif, pembayaran, & harga paket', i: 'badge-percent' }
];

export default async function (root) {
  const tabs = TABS.filter(t => t.all || (t.staff && isStaff()) || isAdmin());
  let cur = sessionStorage.getItem('sp_set_tab') || 'profil'; if (!tabs.some(t => t.k === cur)) cur = 'profil';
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
    <label class="f"><span>Email</span><input value="${esc(p.email)}" disabled></label>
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
    <div class="card"><h2>Tanda tangan saya (pelatih)</h2><p class="muted small">Dipakai di Invoice Honor.</p>${pad('a', mine)}<div class="row gap" style="margin-top:.6rem"><button class="btn ghost sm" data-clr="a">Bersihkan</button><button class="btn pri sm" id="sa">${ic('check')} Simpan</button></div></div>
    ${isAdmin() ? `<div class="card"><h2>Tanda tangan management</h2><p class="muted small">Dipakai di kwitansi & invoice.</p><label class="f"><span>Nama penanda tangan</span><input id="mn" value="${esc(sig.managementName || '')}"></label>${pad('b', mg)}<div class="row gap" style="margin-top:.6rem"><button class="btn ghost sm" data-clr="b">Bersihkan</button><button class="btn pri sm" id="sb">${ic('check')} Simpan</button></div></div>` : ''}
  </div>`;
  const pads = {}; $$('canvas.sig', box).forEach(c => pads[c.dataset.p] = drawPad(c));
  $$('[data-clr]', box).forEach(b => b.onclick = () => pads[b.dataset.clr].clear());
  $('#sa', box).onclick = e => busy(e.currentTarget, async () => { const d = pads.a.data(); await update('users', S.user.uid, { signature: d }); S.profile.signature = d; toast('Tanda tangan disimpan'); });
  const sb = $('#sb', box); if (sb) sb.onclick = e => busy(e.currentTarget, async () => { await saveSettings({ signatures: { ...sig, management: pads.b.data(), managementName: $('#mn', box).value.trim() } }); toast('Tanda tangan management disimpan'); });
}
const pad = (k, img) => `<canvas class="sig" data-p="${k}" data-img="${img ? 'y' : ''}" aria-label="Area tanda tangan"></canvas>${img ? `<img src="${img}" hidden data-src="${k}" alt="">` : ''}<p class="muted small">Tanda tangani dengan jari atau mouse.</p>`;
function drawPad(c) {
  const r = c.getBoundingClientRect(); const dpr = window.devicePixelRatio || 1;
  c.width = r.width * dpr; c.height = r.height * dpr; const g = c.getContext('2d'); g.scale(dpr, dpr);
  g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0f1b2d';
  let drawing = false, dirty = false;
  const img = c.parentElement.querySelector(`img[data-src="${c.dataset.p}"]`);
  if (img) { const im = new Image(); im.onload = () => { const s = Math.min(r.width / im.width, r.height / im.height); g.drawImage(im, (r.width - im.width * s) / 2, (r.height - im.height * s) / 2, im.width * s, im.height * s); dirty = true; }; im.src = img.src; }
  const pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  c.addEventListener('pointerdown', e => { drawing = true; dirty = true; c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...pos(e)); });
  c.addEventListener('pointermove', e => { if (!drawing) return; g.lineTo(...pos(e)); g.stroke(); });
  ['pointerup', 'pointercancel'].forEach(t => c.addEventListener(t, () => drawing = false));
  return { clear: () => { g.clearRect(0, 0, c.width, c.height); dirty = false; }, data: () => dirty ? c.toDataURL('image/png') : '' };
}

async function pengguna(box) { const { team } = await import('./coaches.js'); await team(box); }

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
  const st = S.settings; const cats = st.categories || []; const tf = st.tariffs || {}; const bank = st.bank || {};
  const pub = (await get('public', 'landing').catch(() => null)) || {};
  const plans = JSON.parse(JSON.stringify(pub.plans || DEFAULT_PLANS));
  box.innerHTML = `<form id="tf" class="card form"><h2>Tarif & Pembayaran Akademi</h2><p class="muted small">Tarif bulanan per kategori dipakai otomatis saat mencatat pembayaran & pengingat WA.</p>
    <div class="grid3">${cats.map(c => `<label class="f"><span>Tarif ${esc(c)} (Rp)</span><input type="number" min="0" step="5000" name="t_${esc(c)}" value="${esc(tf[c] || '')}"></label>`).join('')}</div>
    <div class="grid3"><label class="f"><span>Bank</span><input name="bname" value="${esc(bank.name || '')}"></label><label class="f"><span>No. rekening</span><input name="bnum" inputmode="numeric" value="${esc(bank.number || '')}"></label><label class="f"><span>Atas nama</span><input name="bholder" value="${esc(bank.holder || '')}"></label></div>
    <div><button class="btn pri" id="tsv">${ic('check')} Simpan Tarif</button></div></form>
  <div class="card"><div class="card-h"><div><h2>Paket Harga di Halaman Depan</h2><p class="muted small" style="margin:0">Tampil di bagian "Harga" pada halaman depan (index.html).</p></div><a class="btn ghost sm" href="./" target="_blank">${ic('external-link')} Lihat halaman depan</a></div>
    <label class="f" style="margin-bottom:1rem"><span>No. WhatsApp admin (tombol "Beli Sekarang")</span><input id="wa" value="${esc(pub.waAdmin || '')}" placeholder="6281234567890"></label>
    <div class="grid3" id="pl">${plans.map((p, i) => `<fieldset class="form" data-i="${i}"><legend>Paket ${i + 1}</legend>
      <label class="f"><span>Nama</span><input data-f="name" value="${esc(p.name)}"></label>
      <label class="f"><span>Deskripsi</span><input data-f="desc" value="${esc(p.desc)}"></label>
      <div class="grid2"><label class="f"><span>Harga (Rp)</span><input type="number" min="0" data-f="price" value="${esc(p.price)}"></label><label class="f"><span>Per</span><input data-f="period" value="${esc(p.period)}"></label></div>
      <label class="f"><span>Fitur (satu per baris)</span><textarea data-f="features" rows="6">${esc((p.features || []).join('\n'))}</textarea></label>
      <label class="check"><input type="radio" name="pop" value="${i}" ${p.popular ? 'checked' : ''}> Tandai "Paling Populer"</label></fieldset>`).join('')}</div>
    <button class="btn pri" id="psv" style="margin-top:1rem">${ic('check')} Simpan Paket</button></div>`;
  const f = $('#tf', box);
  f.onsubmit = e => { e.preventDefault(); const v = fd(f); busy($('#tsv', box), async () => { await saveSettings({ tariffs: Object.fromEntries(cats.map(c => [c, +v['t_' + c] || 0])), bank: { name: v.bname, number: v.bnum, holder: v.bholder } }); toast('Tarif & rekening disimpan'); }); };
  $('#psv', box).onclick = e => {
    const pop = (box.querySelector('[name=pop]:checked') || {}).value;
    const out = $$('#pl fieldset', box).map((fs, i) => { const g = k => fs.querySelector(`[data-f=${k}]`).value; return { name: g('name').trim(), desc: g('desc').trim(), price: +g('price') || 0, period: g('period').trim(), features: g('features').split('\n').map(x => x.trim()).filter(Boolean), popular: String(i) === pop }; });
    busy(e.currentTarget, async () => { await set('public', 'landing', { plans: out, waAdmin: $('#wa', box).value.replace(/\D/g, '') }); toast('Paket harga disimpan — halaman depan ikut berubah'); });
  };
}
