// Utilitas tampilan bersama
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const ic = (n, c = '') => `<i data-lucide="${n}" class="ic ${c}"></i>`;
export function paint() { try { window.lucide && window.lucide.createIcons(); } catch (e) { /* abaikan */ } }

export const pad = n => String(n).padStart(2, '0');
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const ym = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const D = s => new Date(s + 'T00:00:00');
export const tgl = s => s ? D(s).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '-';
export const tglS = s => s ? D(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
export const tglP = s => s ? D(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '-';
export const bulan = m => { const [y, mm] = m.split('-'); return `${MONTHS[+mm - 1]} ${y}`; };
export const rp = n => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
export const initials = n => (n || '?').replace(/[^\p{L}\p{N}\s]/gu, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const waNum = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d; return d; };
export const waLink = (p, t) => `https://wa.me/${waNum(p)}?text=${encodeURIComponent(t)}`;

export function toast(msg, type = 'ok') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.innerHTML = `${ic(type === 'err' ? 'circle-alert' : 'circle-check')}<span>${esc(msg)}</span>`;
  box.appendChild(t); paint();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, type === 'err' ? 5000 : 2800);
}

export function modal({ title, body, foot = '', wide = false, onOpen }) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-bg';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-h"><h3>${esc(title)}</h3><button type="button" class="icon-btn" data-x aria-label="Tutup">${ic('x')}</button></div>
    <div class="modal-b">${body}</div>${foot ? `<div class="modal-f">${foot}</div>` : ''}</div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('noscroll');
  const close = () => { wrap.remove(); if (!$('.modal-bg')) document.body.classList.remove('noscroll'); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('mousedown', e => { if (e.target === wrap) close(); });
  wrap.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
  paint();
  const first = wrap.querySelector('input:not([type=hidden]),select,textarea');
  if (first && matchMedia('(min-width:700px)').matches) setTimeout(() => first.focus(), 30);
  onOpen && onOpen(wrap);
  return { el: wrap, close };
}

export function confirmDlg(msg, ok = 'Hapus', danger = true) {
  return new Promise(res => {
    let done = false;
    const m = modal({ title: 'Konfirmasi', body: `<p>${esc(msg)}</p>`, foot: `<button class="btn ghost" data-x>Batal</button><button class="btn ${danger ? 'danger' : 'pri'}" data-ok>${esc(ok)}</button>` });
    m.el.querySelector('[data-ok]').onclick = () => { done = true; m.close(); res(true); };
    new MutationObserver((_, o) => { if (!document.body.contains(m.el)) { o.disconnect(); if (!done) res(false); } }).observe(document.body, { childList: true });
  });
}

export async function busy(btn, fn) {
  if (btn) { btn.disabled = true; btn.dataset.t = btn.innerHTML; btn.innerHTML = '<span class="spin sm"></span> Memproses…'; }
  try { return await fn(); }
  catch (e) { console.error(e); toast(errMsg(e), 'err'); }
  finally { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = btn.dataset.t; paint(); } }
}

export function errMsg(e) {
  const c = e && (e.code || '');
  const map = {
    'auth/invalid-credential': 'Nama anak / email atau kata sandi salah.',
    'auth/wrong-password': 'Kata sandi salah.',
    'auth/user-not-found': 'Akun tidak ditemukan.',
    'auth/email-already-in-use': 'Email sudah terdaftar. Silakan masuk.',
    'auth/too-many-requests': 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.',
    'auth/requires-recent-login': 'Demi keamanan, silakan keluar lalu masuk lagi sebelum mengganti kata sandi.',
    'auth/weak-password': 'Kata sandi minimal 6 karakter.',
    'auth/invalid-email': 'Format email tidak valid.',
    'auth/popup-closed-by-user': 'Jendela login ditutup.',
    'auth/unauthorized-domain': 'Domain ini belum diizinkan di Firebase (Authentication → Settings → Authorized domains).',
    'auth/operation-not-allowed': 'Metode login ini belum diaktifkan di Firebase Authentication.',
    'permission-denied': 'Akses ditolak. Peran akun Anda tidak mengizinkan tindakan ini.',
    'unavailable': 'Koneksi internet terputus. Perubahan akan dikirim saat online.'
  };
  return map[c] || (e && e.message) || 'Terjadi kesalahan.';
}

export async function copyText(t, msg = 'Teks disalin — tinggal tempel di WhatsApp') {
  try { await navigator.clipboard.writeText(t); }
  catch { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  toast(msg);
}

const scripts = {};
export function loadScript(src) {
  return scripts[src] ??= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete scripts[src]; rej(new Error('Gagal memuat pustaka. Periksa koneksi internet.')); };
    document.head.appendChild(s);
  });
}
export const LIB = {
  chart: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  jspdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  autotable: 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js',
  pdfjs: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'
};

export function compressImage(file, max = 1000, q = 0.7, type = 'image/jpeg') {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const g = c.getContext('2d'); if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
      g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL(type, q));
    };
    img.onerror = () => rej(new Error('Gambar tidak bisa dibaca'));
    img.src = url;
  });
}

export function download(name, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

export const pageHead = (t, sub = '', act = '') => `<div class="page-head"><div><h1>${esc(t)}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${act ? `<div class="head-act">${act}</div>` : ''}</div>`;
export const empty = (t, icn = 'inbox') => `<div class="empty">${ic(icn)}<p>${esc(t)}</p></div>`;
export const avatar = (n, cls = '') => `<span class="av ${cls}" aria-hidden="true">${esc(initials(n))}</span>`;
export const sel = (name, opts, val, extra = '') => `<select name="${name}" ${extra}>${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
export const fd = form => Object.fromEntries(new FormData(form));
export const bar = (pct, cls = '') => `<div class="prog ${cls}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.max(0, Math.min(100, pct))}%"></span></div>`;
// Bintang 1–5. attr diisi = bisa diketuk (data-n = nilai), kosong = hanya tampilan
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z"/></svg>';
export const stars = (n, attr = '', name = '') => attr
  ? `<span class="stars" role="group" aria-label="Bintang ${esc(name)}">${[1, 2, 3, 4, 5].map(i => `<button type="button" class="${i <= n ? 'on' : ''}" ${attr} data-n="${i}" aria-label="${i} bintang" aria-pressed="${i === n}">${STAR}</button>`).join('')}</span>`
  : `<span class="stars ro" role="img" aria-label="${n} dari 5 bintang">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;
