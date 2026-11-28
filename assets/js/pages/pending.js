// Pendaftar baru: dari formulir halaman depan (tanpa akun) atau dari akun aplikasi
import { S, list, add, update, remove, ROLE_LABEL } from '../data.js?v=20261128g';
import { $$, esc, ic, paint, toast, busy, empty, avatar, modal, tglS, waLink, ymd, rp, confirmDlg, DAYS } from '../ui.js?v=20261128g';
import { tariffOf } from '../logic.js?v=20261128g';

export default async function render(root) {
  const [regs, users, classes, students] = await Promise.all([list('registrations'), list('users').catch(() => []), list('classes'), list('students')]);
  const waiting = regs.filter(r => r.status === 'menunggu').sort((a, b) => String(a.createdAt).localeCompare(b.createdAt));
  const done = regs.filter(r => r.status !== 'menunggu').sort((a, b) => String(b.decidedAt || b.createdAt).localeCompare(a.decidedAt || a.createdAt)).slice(0, 8);
  const pendingUsers = users.filter(u => u.role === 'pending' && !waiting.some(r => r.uid === u.id));
  const filled = c => students.filter(s => s.classId === c.id && (s.status || 'Aktif') === 'Aktif').length;
  const age = d => d ? Math.floor((Date.now() - new Date(d)) / 31557600000) + ' th' : '';
  root.innerHTML = `
  ${waiting.length ? `<div class="list">${waiting.map(r => `<div class="card" style="padding:1rem">
      <div class="row gap" style="align-items:flex-start;flex-wrap:nowrap">${avatar(r.studentName)}<div style="flex:1;min-width:0"><b>${esc(r.studentName)}</b> ${r.dob ? `<span class="muted small">(${age(r.dob)})</span>` : ''}
        <div class="muted small">${esc(r.parentName)} · <a href="${waLink(r.phone, '')}" target="_blank" rel="noopener">${esc(r.phone || '-')}</a></div>
        <div class="row gap" style="margin-top:.4rem"><span class="badge ${r.resident ? 'pri' : ''}">${r.resident ? 'Penghuni' : 'Non-penghuni'}</span><span class="badge vio">${esc(r.category)}</span>${(r.days || []).length ? `<span class="badge">${esc(r.days.join(', '))}</span>` : ''}${r.session ? `<span class="badge">${esc(r.session.split(' (')[0])}</span>` : ''}${r.ability ? `<span class="badge">${esc(r.ability)}</span>` : ''}</div>
        ${r.medical ? `<div class="small" style="color:var(--bad);margin-top:.3rem">${ic('heart-pulse')} ${esc(r.medical)}</div>` : ''}
        <div class="muted small" style="margin-top:.3rem">Masuk ${tglS(String(r.createdAt).slice(0, 10))}${r.source === 'web' ? ' · lewat formulir web' : ' · lewat akun aplikasi'}</div></div></div>
      <div class="row gap" style="margin-top:.8rem;justify-content:flex-end"><button class="btn ghost sm" data-no="${r.id}">${ic('x')} Tolak</button><button class="btn pri sm" data-ok="${r.id}">${ic('check')} Terima & masukkan kelas</button></div></div>`).join('')}</div>`
    : `<div class="card">${empty('Tidak ada pendaftar baru. Bagikan link pendaftaran dari Beranda.', 'inbox')}</div>`}
  ${pendingUsers.length ? `<div class="card" style="margin-top:1rem"><h2>Akun menunggu peran</h2><p class="muted small">Orang yang membuat akun di aplikasi tapi belum mengisi formulir — biasanya pelatih baru.</p><div class="list">${pendingUsers.map(u => `<div class="item" style="flex-wrap:wrap">${avatar(u.name)}<div class="grow"><div class="t">${esc(u.name)}</div><div class="s">${esc(u.email)}</div></div>
      <div class="row gap"><button class="btn ghost sm" data-role="coach" data-u="${u.id}">Jadikan Pelatih</button><button class="btn ghost sm" data-par="${u.id}">Orang Tua…</button></div></div>`).join('')}</div></div>` : ''}
  ${done.length ? `<details class="card" style="margin-top:1rem"><summary style="cursor:pointer;font-weight:700">Riwayat keputusan (${done.length})</summary><div class="list" style="margin-top:.6rem">${done.map(r => `<div class="row-between small"><span>${esc(r.studentName)} — ${esc(r.parentName)}</span><span class="badge ${r.status === 'disetujui' ? 'ok' : 'bad'}">${esc(r.status)}</span></div>`).join('')}</div></details>` : ''}`;
  paint();
  const again = () => dispatchEvent(new HashChangeEvent('hashchange'));

  $$('[data-ok]', root).forEach(b => b.onclick = () => {
    const r = waiting.find(x => x.id === b.dataset.ok);
    // kelas yang cocok: kategori sama & hari sesuai pilihan diutamakan
    const want = new Set((r.days || []).map(d => d.replace("'", '')));
    const score = c => (c.category === r.category ? 2 : 0) + (want.has(DAYS[c.day].replace("'", '')) ? 1 : 0);
    const opts = classes.filter(c => c.status !== 'Selesai').sort((a, b) => score(b) - score(a));
    const tariff = tariffOf({ resident: r.resident, category: r.category }, S.settings);
    const m = modal({
      title: `Terima ${r.studentName}`, body: `<p class="muted small">Pilih kelas. Kelas yang cocok dengan pilihan pendaftar ditandai ⭐.</p>
      <div class="list" id="cl">${opts.map((c, i) => { const full = filled(c) >= (+c.capacity || 99); return `<label class="item" style="cursor:pointer"><input type="radio" name="cls" value="${c.id}" ${i === 0 && !full ? 'checked' : ''}><div class="grow"><div class="t">${score(c) >= 2 ? '⭐ ' : ''}${esc(c.name)}</div><div class="s">${DAYS[c.day]} ${esc(c.start)} · ${esc(c.category)} · ${filled(c)}/${esc(c.capacity || '-')} siswa${full ? ' · PENUH' : ''}</div></div></label>`; }).join('')}
      <label class="item" style="cursor:pointer"><input type="radio" name="cls" value="" ${opts.length ? '' : 'checked'}><div class="grow"><div class="t">Belum ada kelas</div><div class="s">Atur kelasnya nanti</div></div></label></div>
      <div class="note" style="margin-top:.8rem">${ic('wallet')}<div>Tarif bulanan: <b>${rp(tariff)}</b> (${r.resident ? 'penghuni' : 'non-penghuni'}, ${esc(r.category)})</div></div>`,
      foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ap">${ic('check')} Terima & kirim WA</button>`
    });
    m.el.querySelector('#ap').onclick = e => busy(e.currentTarget, async () => {
      const cid = (m.el.querySelector('[name=cls]:checked') || {}).value || ''; const c = classes.find(x => x.id === cid);
      const notes = [r.ability && `Kemampuan awal: ${r.ability}`, (r.days || []).length && `Pilihan hari: ${r.days.join(', ')}`, r.session && `Sesi: ${r.session}`].filter(Boolean).join(' · ');
      const sid = await add('students', { name: r.studentName, dob: r.dob || '', gender: 'Laki-laki', program: 'Reguler', category: c ? c.category : r.category, classId: cid, levelId: c ? c.levelId || '' : '', status: 'Aktif', resident: !!r.resident, parentName: r.parentName, relation: 'Ibu', parentPhone: r.phone || '', parentEmail: r.email || '', emergencyName: '', emergencyPhone: '', medical: r.medical || '', consent: true, photoConsent: false, notes, joinedAt: ymd(), skills: {}, levelHistory: [], createdAt: new Date().toISOString() });
      const u = r.uid && users.find(x => x.id === r.uid);
      if (u) await update('users', u.id, { role: 'parent', studentIds: [...new Set([...(u.studentIds || []), sid])], classIds: [...new Set([...(u.classIds || []), cid].filter(Boolean))] });
      await update('registrations', r.id, { status: 'disetujui', studentId: sid, decidedBy: S.profile.name, decidedAt: new Date().toISOString() });
      m.close(); toast(`${r.studentName} sudah jadi siswa`);
      const bank = S.settings.bank || {};
      if (r.phone) window.open(waLink(r.phone, `Assalamu'alaikum Bapak/Ibu ${r.parentName} 🙏\n\nPendaftaran *${r.studentName}* di ${S.settings.name} sudah kami TERIMA.\n${c ? `\n🏊 Kelas: ${c.name}\n📅 Jadwal: setiap ${DAYS[c.day]}, ${c.start}–${c.end}\n` : ''}💰 Biaya: ${rp(tariff)}/bulan (4x pertemuan)${bank.number ? `\n🏦 Transfer: ${bank.name} ${bank.number} a.n. ${bank.holder}` : ''}\n\nSampai jumpa di kolam! 🌊`), '_blank', 'noopener');
      again();
    });
  });
  $$('[data-no]', root).forEach(b => b.onclick = async () => {
    const r = waiting.find(x => x.id === b.dataset.no);
    if (!(await confirmDlg(`Tolak pendaftaran ${r.studentName}?`, 'Tolak'))) return;
    busy(b, async () => { await update('registrations', r.id, { status: 'ditolak', decidedBy: S.profile.name, decidedAt: new Date().toISOString() }); toast('Pendaftaran ditolak'); again(); });
  });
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
