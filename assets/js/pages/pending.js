import { S, list, add, update, ROLE_LABEL } from '../data.js';
import { $$, esc, ic, paint, toast, busy, pageHead, empty, avatar, modal, sel, tglS, waLink, ymd } from '../ui.js';

export default async function render(root) {
  const [regs, users, classes, students] = await Promise.all([list('registrations'), list('users'), list('classes'), list('students')]);
  const waiting = regs.filter(r => r.status === 'menunggu').sort((a, b) => String(a.createdAt).localeCompare(b.createdAt));
  const done = regs.filter(r => r.status !== 'menunggu').sort((a, b) => String(b.createdAt).localeCompare(a.createdAt)).slice(0, 10);
  const pendingUsers = users.filter(u => u.role === 'pending' && !waiting.some(r => r.uid === u.id));
  const link = location.origin + location.pathname;
  root.innerHTML = pageHead('Persetujuan Pendaftaran', 'Pendaftaran peserta baru dan akun yang menunggu ditinjau') + `
  <div class="card"><div class="card-h"><h2>Pendaftaran siswa</h2><span class="badge warn">${waiting.length}</span></div>
    ${waiting.length ? `<div class="list">${waiting.map(r => `<div class="item" style="flex-wrap:wrap">${avatar(r.studentName)}<div class="grow"><div class="t">${esc(r.studentName)}</div><div class="s">${esc(r.parentName)} · ${esc(r.email)} · ${esc(r.phone || '')}</div><div class="s">${r.resident ? 'Penghuni · ' : 'Non-penghuni · '}Kelas ${esc(r.category)}${r.className ? ' · ' + esc(r.className) : ''} · ${tglS(String(r.createdAt).slice(0, 10))}</div></div>
      <div class="row gap"><button class="btn ghost sm" data-no="${r.id}" style="color:var(--bad)">${ic('x')} Tolak</button><button class="btn pri sm" data-ok="${r.id}">${ic('check')} Setujui</button></div></div>`).join('')}</div>` : empty('Tidak ada pendaftaran yang menunggu', 'inbox')}
  </div>
  <div class="card"><div class="card-h"><h2>Akun baru tanpa pendaftaran</h2><span class="badge">${pendingUsers.length}</span></div>
    <p class="muted small">Biasanya pelatih yang belum diundang, atau orang tua yang belum mengisi formulir.</p>
    ${pendingUsers.length ? `<div class="list">${pendingUsers.map(u => `<div class="item" style="flex-wrap:wrap">${avatar(u.name)}<div class="grow"><div class="t">${esc(u.name)}</div><div class="s">${esc(u.email)}</div></div>
      <div class="row gap"><button class="btn ghost sm" data-role="coach" data-u="${u.id}">Jadikan Pelatih</button><button class="btn ghost sm" data-par="${u.id}">Orang Tua…</button></div></div>`).join('')}</div>` : empty('Tidak ada', 'user-check')}
  </div>
  ${done.length ? `<div class="card"><h2>Riwayat keputusan</h2><div class="list">${done.map(r => `<div class="row-between small"><span>${esc(r.studentName)} — ${esc(r.parentName)}</span><span class="badge ${r.status === 'disetujui' ? 'ok' : 'bad'}">${esc(r.status)}</span></div>`).join('')}</div></div>` : ''}`;
  paint();
  const again = () => render(root).then(paint);

  $$('[data-ok]', root).forEach(b => b.onclick = () => {
    const r = waiting.find(x => x.id === b.dataset.ok);
    const m = modal({
      title: 'Setujui pendaftaran', body: `<form class="form" id="af"><p>Buat data siswa <b>${esc(r.studentName)}</b> dan aktifkan akun orang tua <b>${esc(r.email)}</b>.</p>
      <label class="f"><span>Masukkan ke kelas</span>${sel('classId', [['', '— Belum ada kelas —'], ...classes.map(c => [c.id, `${c.name} (${c.category})`])], r.classId || '')}</label></form>`,
      foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ap">${ic('check')} Setujui</button>`
    });
    m.el.querySelector('#ap').onclick = e => busy(e.currentTarget, async () => {
      const cid = m.el.querySelector('[name=classId]').value; const c = classes.find(x => x.id === cid);
      const sid = await add('students', { name: r.studentName, dob: '', gender: 'Laki-laki', program: 'Reguler', category: c ? c.category : r.category, classId: cid, levelId: c ? c.levelId || '' : '', status: 'Aktif', resident: !!r.resident, parentName: r.parentName, relation: 'Ibu', parentPhone: r.phone || '', parentEmail: r.email, emergencyName: '', emergencyPhone: '', medical: '', consent: true, photoConsent: false, notes: 'Mendaftar lewat aplikasi', joinedAt: ymd(), skills: {}, levelHistory: [], createdAt: new Date().toISOString() });
      const u = users.find(x => x.id === r.uid);
      if (u) await update('users', u.id, { role: 'parent', studentIds: [...new Set([...(u.studentIds || []), sid])], classIds: [...new Set([...(u.classIds || []), cid].filter(Boolean))] });
      await update('registrations', r.id, { status: 'disetujui', decidedBy: S.profile.name, decidedAt: new Date().toISOString() });
      m.close(); toast(`${r.studentName} terdaftar`);
      if (r.phone) window.open(waLink(r.phone, `Assalamu'alaikum Bapak/Ibu ${r.parentName}. Pendaftaran ${r.studentName} di ${S.settings.name} sudah DISETUJUI${c ? ` — kelas ${c.name}` : ''}. Silakan masuk kembali ke aplikasi: ${link}`), '_blank', 'noopener');
      again();
    });
  });
  $$('[data-no]', root).forEach(b => b.onclick = () => busy(b, async () => { await update('registrations', b.dataset.no, { status: 'ditolak', decidedBy: S.profile.name, decidedAt: new Date().toISOString() }); toast('Pendaftaran ditolak'); again(); }));
  $$('[data-role]', root).forEach(b => b.onclick = () => busy(b, async () => { await update('users', b.dataset.u, { role: b.dataset.role }); toast('Akun dijadikan ' + ROLE_LABEL[b.dataset.role]); again(); }));
  $$('[data-par]', root).forEach(b => b.onclick = () => {
    const u = users.find(x => x.id === b.dataset.par);
    const m = modal({
      title: 'Jadikan orang tua', body: `<p class="muted small">Pilih anak dari <b>${esc(u.name)}</b>:</p><div class="checks">${[...students].sort((a, b) => a.name.localeCompare(b.name)).map(s => `<label class="check"><input type="checkbox" value="${s.id}">${esc(s.name)}</label>`).join('')}</div>`,
      foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="pp">${ic('check')} Simpan</button>`
    });
    m.el.querySelector('#pp').onclick = e => {
      const ids = [...m.el.querySelectorAll('input:checked')].map(i => i.value);
      if (!ids.length) return toast('Pilih minimal satu siswa', 'err');
      busy(e.currentTarget, async () => { await update('users', u.id, { role: 'parent', studentIds: ids, classIds: [...new Set(ids.map(i => (students.find(s => s.id === i) || {}).classId).filter(Boolean))] }); m.close(); toast('Akun orang tua aktif'); again(); });
    };
  });
}
