// Formulir biodata via WhatsApp: setiap siswa mendapat tautan unik (tanpa login)
// Koleksi `biodata/{kunci}` → orang tua mengisi → otomatis disalin ke data siswa.
import { S, list, set, update, add } from '../data.js?v=20261128e';
import { $, $$, esc, ic, paint, toast, modal, waLink, avatar, rp } from '../ui.js?v=20261128e';
import { sortName, tariffOf, cycleNow } from '../logic.js?v=20261128e';

const newKey = () => { const a = new Uint8Array(15); crypto.getRandomValues(a); return [...a].map(b => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-4); };
export const formUrl = key => new URL('biodata.html?k=' + key, location.href).href;
export const waMessage = (s, key) => [
  `Assalamu'alaikum Bapak/Ibu${s.parentName ? ' ' + s.parentName : ''} 🙏`,
  '',
  `Dalam rangka pendataan siswa *Victoria Swimming Club*, kami mohon kesediaan Bapak/Ibu untuk mengisi *biodata singkat* ananda *${s.name}*.`,
  '',
  '📝 *Data yang diisi:*',
  '1. Nama lengkap',
  '2. Jenis kelamin & umur',
  '3. Penghuni / non-penghuni apartemen',
  '4. Kelas renang (Regular / Private / Khusus)',
  '5. Siklus latihan saat ini',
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

// Tautan umum (satu untuk semua) — dikirim ke grup WhatsApp
export const generalUrl = () => new URL('biodata.html', location.href).href;
export const groupMessage = () => [
  "Assalamu'alaikum Bapak/Ibu orang tua siswa *Victoria Swimming Club* 🙏",
  '',
  'Dalam rangka pendataan siswa, kami mohon kesediaan Bapak/Ibu untuk mengisi *biodata singkat* putra/putri Bapak/Ibu.',
  '',
  '📝 *Data yang diisi:*',
  '1. Nama lengkap',
  '2. Jenis kelamin & umur',
  '3. Penghuni / non-penghuni apartemen',
  '4. Kelas renang (Regular / Private / Khusus)',
  '5. Siklus latihan saat ini',
  '',
  '👉 *Klik tautan berikut (±1 menit):*',
  generalUrl(),
  '',
  '_Satu formulir untuk satu anak. Bila ada lebih dari satu anak yang ikut latihan, silakan isi kembali setelah selesai._',
  '',
  'Terima kasih atas kerja samanya 🏊‍♂️',
  '',
  'Salam,',
  '*Coach Syaifudin Wahid, M.Pd*',
  'Victoria Swimming Club'
].join('\n');

const norm = x => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim();

// Salin isian yang sudah masuk ke data siswa (dipanggil saat menu Siswa dibuka)
export async function applyFilled() {
  const rows = await list('biodata', [['status', '==', 'terisi']]).catch(() => []);
  let n = 0;
  const all = rows.some(b => !b.studentId) ? await list('students').catch(() => []) : [];
  for (const b of rows) {
    const d = b.data || {};
    const patch = { bioFilledAt: b.filledAt || new Date().toISOString() };
    if (d.name) patch.name = String(d.name).slice(0, 80);
    if (d.gender) patch.gender = d.gender;
    if (typeof d.resident === 'boolean') patch.resident = d.resident;
    if (d.category) patch.category = d.category;
    if (d.cycle) { patch.cycle = +d.cycle; patch.cycleAt = (b.filledAt || new Date().toISOString()).slice(0, 10); }
    if (d.age) { patch.age = +d.age; patch.ageAt = (b.filledAt || new Date().toISOString()).slice(0, 10); }
    try {
      let sid = b.studentId;
      if (!sid) {
        // Dari tautan umum: cocokkan nama dengan siswa yang ada; bila tidak ada → siswa baru
        const same = all.find(x => norm(x.name) === norm(d.name));
        if (same) sid = same.id;
        else {
          sid = await add('students', { name: '', dob: '', gender: 'Laki-laki', program: 'Reguler', category: ((S.settings && S.settings.categories) || ['Regular'])[0], classId: '', levelId: '', status: 'Aktif', resident: false, parentName: '', relation: 'Ibu', parentPhone: '', parentEmail: '', emergencyName: '', emergencyPhone: '', medical: '', consent: true, photoConsent: false, notes: 'Dari formulir biodata WA', joinedAt: patch.bioFilledAt.slice(0, 10), skills: {}, levelHistory: [], createdAt: new Date().toISOString(), ...patch });
          all.push({ id: sid, name: patch.name });
          await update('biodata', b.id, { status: 'diterapkan', appliedAt: new Date().toISOString(), studentId: sid });
          n++; continue;
        }
      }
      await update('students', sid, patch);
      await update('biodata', b.id, { status: 'diterapkan', appliedAt: new Date().toISOString(), studentId: sid });
      n++;
    } catch (e) { console.warn('Biodata gagal diterapkan', b.id, e); }
  }
  return n;
}

// Pastikan siswa punya kunci tautan; buat bila belum ada
export async function ensureKey(s) {
  if (s.bioKey) return s.bioKey;
  const key = newKey();
  await set('biodata', key, { studentId: s.id, studentName: s.name, prefill: { name: s.name || '', gender: s.gender || '', age: s.age ? String(s.age) : '', resident: !!s.resident, category: s.category || '', cycle: s.cycle ? String(cycleNow(s)) : '' }, status: 'dikirim', createdAt: new Date().toISOString(), by: (S.profile && S.profile.name) || '' });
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
      <div class="note ok" style="margin-bottom:1rem">${ic('users')}<div style="flex:1"><b>Tautan umum untuk grup WhatsApp</b><br>
        <span class="small">Satu tautan untuk semua peserta. Setiap isian (nama, jenis kelamin, umur, kelas renang, penghuni/non, siklus) otomatis menjadi data siswa beserta iuran bulanannya di menu Siswa.${docs.filter(d => d.source === 'umum').length ? ` <b>${docs.filter(d => d.source === 'umum').length}</b> sudah mengisi.` : ''}</span>
        <div class="row gap" style="margin-top:.6rem"><button class="btn wa sm" id="gcp">${ic('copy')} Salin pesan untuk grup</button><a class="btn ghost sm" target="_blank" rel="noopener" href="${generalUrl()}">${ic('external-link')} Lihat formulir</a></div></div></div>
      <p class="muted small" style="margin:0">Atau kirim <b>tautan pribadi</b> per siswa yang sudah ada di app — tekan <b>Kirim WA</b>.</p>
      <div class="tabs" role="tablist" style="margin:.6rem 0">
        ${[['belum', 'Belum dikirim', 'send'], ['kirim', 'Menunggu diisi', 'clock'], ['isi', 'Sudah mengisi', 'circle-check']].map(([k, l, i]) => `<a role="tab" href="#" data-t="${k}" class="${state.tab === k ? 'on' : ''}">${ic(i)} ${l} <span class="badge ${k === 'isi' ? 'ok' : k === 'kirim' ? 'warn' : ''}">${cnt[k]}</span></a>`).join('')}
      </div>
      <div class="list">${rows.length ? rows.map(s => `<div class="item">${avatar(s.name)}<div class="grow"><div class="t">${esc(s.name)}</div>
        <div class="s">${stOf(s) === 'isi' ? `${esc(s.category || '-')} · ${s.resident ? 'Penghuni' : 'Non-penghuni'} · <b>${rp(tariffOf(s, S.settings))}/bln</b> · Siklus ${cycleNow(s) || '-'} · ${esc(s.gender || '-')}, ${s.age ? esc(s.age) + ' th' : '-'}` : esc(s.parentName || 'Orang tua') + ' · ' + (s.parentPhone ? esc(s.parentPhone) : '<span style="color:var(--bad)">belum ada no. WA</span>')}</div></div>
        <div class="row gap">${s.parentPhone ? `<button class="btn wa sm" data-wa="${s.id}">${ic('message-circle')} ${stOf(s) === 'belum' ? 'Kirim WA' : 'Kirim ulang'}</button>` : ''}<button class="btn ghost sm" data-cp="${s.id}" title="Salin tautan">${ic('copy')} Salin</button></div></div>`).join('')
        : `<div class="empty">${ic('inbox')}<p>${state.tab === 'isi' ? 'Belum ada yang mengisi.' : state.tab === 'kirim' ? 'Tidak ada yang sedang menunggu.' : act.length ? 'Semua siswa aktif sudah dikirimi tautan 👍' : 'Belum ada siswa di app — pakai tautan umum di atas.'}</p></div>`}</div>`;
    paint();
  };
  draw();
  $('#bp', m.el).onclick = async e => {
    if (e.target.closest('#gcp')) return navigator.clipboard.writeText(groupMessage()).then(() => toast('Pesan disalin — tempel di grup WhatsApp'), () => prompt('Salin pesan ini:', groupMessage()));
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
