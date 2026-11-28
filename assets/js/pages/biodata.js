// Formulir biodata via WhatsApp: setiap siswa mendapat tautan unik (tanpa login)
// Koleksi `biodata/{kunci}` → orang tua mengisi → otomatis disalin ke data siswa.
import { S, list, set, update } from '../data.js?v=20261128b';
import { $, $$, esc, ic, paint, toast, modal, waLink, avatar } from '../ui.js?v=20261128b';
import { sortName } from '../logic.js?v=20261128b';

const newKey = () => { const a = new Uint8Array(15); crypto.getRandomValues(a); return [...a].map(b => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-4); };
export const formUrl = key => new URL('biodata.html?k=' + key, location.href).href;
export const waMessage = (s, key) => [
  `Assalamu'alaikum Bapak/Ibu${s.parentName ? ' ' + s.parentName : ''} 🙏`,
  '',
  `Dalam rangka pendataan siswa *Victoria Swimming Club*, kami mohon kesediaan Bapak/Ibu untuk mengisi *biodata singkat* ananda *${s.name}*.`,
  '',
  '📝 *Data yang diisi:*',
  '1. Nama lengkap',
  '2. Kelas',
  '3. Jenis kelamin',
  '4. Umur',
  '',
  '👉 *Klik tautan berikut (±1 menit):*',
  formUrl(key),
  '',
  '_Tautan ini khusus untuk ananda, mohon tidak dibagikan._',
  '',
  'Terima kasih atas kerja samanya 🏊‍♂️',
  '',
  'Salam,',
  '*Coach Syaifudin Wahid, M.Pd*',
  'Victoria Swimming Club'
].join('\n');

// Salin isian yang sudah masuk ke data siswa (dipanggil saat menu Siswa dibuka)
export async function applyFilled() {
  const rows = await list('biodata', [['status', '==', 'terisi']]).catch(() => []);
  let n = 0;
  for (const b of rows) {
    const d = b.data || {};
    const patch = { bioFilledAt: b.filledAt || new Date().toISOString() };
    if (d.name) patch.name = String(d.name).slice(0, 80);
    if (d.gender) patch.gender = d.gender;
    if (d.grade != null) patch.grade = String(d.grade).slice(0, 20);
    if (d.age) { patch.age = +d.age; patch.ageAt = (b.filledAt || new Date().toISOString()).slice(0, 10); }
    try {
      await update('students', b.studentId, patch);
      await update('biodata', b.id, { status: 'diterapkan', appliedAt: new Date().toISOString() });
      n++;
    } catch (e) { console.warn('Biodata gagal diterapkan', b.id, e); }
  }
  return n;
}

// Pastikan siswa punya kunci tautan; buat bila belum ada
export async function ensureKey(s) {
  if (s.bioKey) return s.bioKey;
  const key = newKey();
  await set('biodata', key, { studentId: s.id, studentName: s.name, prefill: { name: s.name || '', gender: s.gender || '', grade: s.grade || '', age: s.age ? String(s.age) : '' }, status: 'dikirim', createdAt: new Date().toISOString(), by: (S.profile && S.profile.name) || '' });
  await update('students', s.id, { bioKey: key });
  s.bioKey = key;
  return key;
}

export async function biodataPanel(students) {
  const docs = await list('biodata').catch(() => []);
  const byKey = Object.fromEntries(docs.map(d => [d.id, d]));
  const act = students.filter(s => (s.status || 'Aktif') === 'Aktif').sort(sortName);
  const stOf = s => { const d = s.bioKey && byKey[s.bioKey]; return s.bioFilledAt || (d && d.status !== 'dikirim') ? 'isi' : d && d.sentAt ? 'kirim' : 'belum'; };
  const state = { tab: 'belum' };
  const m = modal({ title: 'Biodata Siswa via WhatsApp', wide: true, body: '<div id="bp"></div>', foot: '<button class="btn ghost" data-x>Tutup</button>' });
  const draw = () => {
    const cnt = { belum: 0, kirim: 0, isi: 0 }; act.forEach(s => cnt[stOf(s)]++);
    const rows = act.filter(s => stOf(s) === state.tab);
    $('#bp', m.el).innerHTML = `
      <p class="muted small" style="margin-top:0">Setiap siswa punya <b>tautan pribadi</b> (tanpa login). Tekan <b>Kirim WA</b> → WhatsApp terbuka dengan pesan siap kirim ke orang tua. Isian (nama lengkap, kelas, jenis kelamin, umur) otomatis masuk ke data siswa.</p>
      <div class="tabs" role="tablist" style="margin:.6rem 0">
        ${[['belum', 'Belum dikirim', 'send'], ['kirim', 'Menunggu diisi', 'clock'], ['isi', 'Sudah mengisi', 'circle-check']].map(([k, l, i]) => `<a role="tab" href="#" data-t="${k}" class="${state.tab === k ? 'on' : ''}">${ic(i)} ${l} <span class="badge ${k === 'isi' ? 'ok' : k === 'kirim' ? 'warn' : ''}">${cnt[k]}</span></a>`).join('')}
      </div>
      <div class="list">${rows.length ? rows.map(s => `<div class="item">${avatar(s.name)}<div class="grow"><div class="t">${esc(s.name)}</div>
        <div class="s">${stOf(s) === 'isi' ? `${esc(s.gender || '-')} · ${s.age ? esc(s.age) + ' th' : '-'} · Kelas ${esc(s.grade || '-')}` : esc(s.parentName || 'Orang tua') + ' · ' + (s.parentPhone ? esc(s.parentPhone) : '<span style="color:var(--bad)">belum ada no. WA</span>')}</div></div>
        <div class="row gap">${s.parentPhone ? `<button class="btn wa sm" data-wa="${s.id}">${ic('message-circle')} ${stOf(s) === 'belum' ? 'Kirim WA' : 'Kirim ulang'}</button>` : ''}<button class="btn ghost sm" data-cp="${s.id}" title="Salin tautan">${ic('copy')} Salin</button></div></div>`).join('')
        : `<div class="empty">${ic('inbox')}<p>${state.tab === 'isi' ? 'Belum ada yang mengisi.' : state.tab === 'kirim' ? 'Tidak ada yang sedang menunggu.' : 'Semua siswa aktif sudah dikirimi tautan 👍'}</p></div>`}</div>`;
    paint();
  };
  draw();
  $('#bp', m.el).onclick = async e => {
    const t = e.target.closest('[data-t]'); if (t) { e.preventDefault(); state.tab = t.dataset.t; return draw(); }
    const w = e.target.closest('[data-wa]'), c = e.target.closest('[data-cp]');
    const s = act.find(x => x.id === (w || c || {}).dataset?.[w ? 'wa' : 'cp']); if (!s) return;
    // Buka jendela dulu (agar tidak diblokir), lalu isi alamatnya setelah kunci dibuat
    const win = w ? window.open('', '_blank') : null;
    try {
      const key = await ensureKey(s);
      if (w) {
        const url = waLink(s.parentPhone, waMessage(s, key));
        if (win) win.location.href = url; else location.href = url;
        const now = new Date().toISOString();
        await update('biodata', key, { sentAt: now }); byKey[key] = { ...(byKey[key] || { status: 'dikirim' }), sentAt: now };
        toast('WhatsApp dibuka untuk ' + s.name);
      } else {
        byKey[key] = byKey[key] || { status: 'dikirim' };
        await navigator.clipboard.writeText(waMessage(s, key)).then(() => toast('Pesan + tautan disalin'), () => prompt('Salin tautan ini:', formUrl(key)));
      }
      draw();
    } catch (er) { if (win) win.close(); toast(er.message, 'err'); }
  };
}
