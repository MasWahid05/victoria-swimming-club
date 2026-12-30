import { akunOrtu } from './akunortu.js?v=20261230i';
import { S, list, get, add, update, set, remove, isStaff, isAdmin, role } from '../data.js?v=20261230i';
import { $, $$, esc, ic, paint, toast, modal, confirmDlg, busy, pageHead, empty, avatar, sel, fd, bar, tgl, tglS, ymd, DAYS, rp, waLink, stars } from '../ui.js?v=20261230i';
import { perBagian, starOf, starPatch, nextLevel, levelOf, progress, isReady, promotionPatch, attTally, byOrder, sortName, ST, tariffOf, cycleNow } from '../logic.js?v=20261230i';

export default async function (root, params) {
  const [a, b] = params;
  if (!a || a === 'pendaftar') {
    const regs = isAdmin() ? await list('registrations', [['status', '==', 'menunggu']]).catch(() => []) : [];
    const tabs = isAdmin() ? `<div class="tabs" role="tablist"><a role="tab" href="#/students" class="${!a ? 'on' : ''}">${ic('users')} Siswa</a><a role="tab" href="#/students/pendaftar" class="${a ? 'on' : ''}">${ic('user-plus')} Pendaftar baru${regs.length ? ` <span class="badge warn">${regs.length}</span>` : ''}</a></div>` : '';
    if (a) { root.innerHTML = pageHead('Siswa', 'Terima pendaftar → otomatis jadi siswa & dapat pesan WA') + tabs + '<div id="pb"></div>'; await (await import('./pending.js?v=20261230i')).default($('#pb', root)); return; }
    await listView(root); root.insertAdjacentHTML('afterbegin', ''); const h = $('.page-head', root); if (h && tabs) h.insertAdjacentHTML('afterend', tabs); return;
  }
  if (a === 'new') return formView(root, null);
  if (b === 'edit') return formView(root, a);
  return detailView(root, a);
}

// ================= DAFTAR =================
async function listView(root) {
  const bio = await import('./biodata.js?v=20261230i');
  const got = await bio.applyFilled().catch(() => 0);
  if (got) toast(`${got} biodata baru dari orang tua sudah masuk ke data siswa`);
  const [students, classes, levels] = await Promise.all([list('students'), list('classes'), list('levels')]);
  const cats = S.settings.categories || [];
  const state = { q: '', status: '', cat: '' };
  const lvName = s => (levelOf(s, levels) || {}).name || 'Belum ada gaya';
  const clsName = s => (classes.find(c => c.id === s.classId) || {}).name || (s.category ? 'Kelas ' + s.category : 'Belum ada kelas');
  root.innerHTML = pageHead('Siswa', `<span id="cnt">${students.length}</span> siswa`, `
    <button class="btn wa" id="bio">${ic('message-circle')} Biodata via WA</button>
    <button class="btn ghost" id="bulk">${ic('list-plus')} Tambah Massal</button>
    <a class="btn pri" href="#/students/new">${ic('plus')} Tambah Siswa</a>`) + `
    <div class="toolbar"><label class="search">${ic('search')}<input type="search" id="q" placeholder="Cari nama siswa atau orang tua…" aria-label="Cari siswa"></label>
      ${sel('st', [['', 'Semua Status'], 'Aktif', 'Cuti', 'Berhenti'], '', 'id="st" aria-label="Filter status"')}</div>
    <div class="chips" id="cats"></div>
    <div class="list two" id="lst" style="margin-top:.9rem"></div>`;
  const draw = () => {
    const base = students.filter(s => (!state.status || (s.status || 'Aktif') === state.status) && (!state.q || (s.name + ' ' + (s.parentName || '')).toLowerCase().includes(state.q)));
    $('#cats', root).innerHTML = [['', 'Semua'], ...cats.map(c => [c, c])].map(([v, l]) => `<button class="chip ${state.cat === v ? 'on' : ''}" data-c="${esc(v)}">${esc(l)} <b>${base.filter(s => !v || s.category === v).length}</b></button>`).join('');
    const rows = base.filter(s => !state.cat || s.category === state.cat).sort(sortName);
    $('#cnt', root).textContent = rows.length;
    $('#lst', root).innerHTML = rows.length ? rows.map(s => {
      const ready = isReady(s, levels);
      return `<a class="item" href="#/students/${s.id}">${avatar(s.name)}<div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${esc(lvName(s))}${levelOf(s, levels) ? ` · ⭐ ${progress(s, levelOf(s, levels)).stars}/${progress(s, levelOf(s, levels)).max}` : ''}</div><div class="s">${esc(clsName(s))}${s.resident ? ' · Penghuni' : ''}</div></div>
      ${ready ? `<span class="badge warn">${ic('award')} Siap gaya baru</span>` : (s.status && s.status !== 'Aktif') ? `<span class="badge ${s.status === 'Cuti' ? 'warn' : 'bad'}">${esc(s.status)}</span>` : ''}${ic('chevron-right', 'chev')}</a>`;
    }).join('') : empty(students.length ? 'Tidak ada siswa yang cocok' : 'Belum ada siswa. Tambahkan siswa pertama Anda.', 'users');
    paint();
  };
  draw();
  $('#q', root).oninput = e => { state.q = e.target.value.toLowerCase().trim(); draw(); };
  $('#st', root).onchange = e => { state.status = e.target.value; draw(); };
  $('#cats', root).onclick = e => { const c = e.target.closest('[data-c]'); if (c) { state.cat = c.dataset.c; draw(); } };
  $('#bulk', root).onclick = () => bulkAdd(classes, levels);
  $('#bio', root).onclick = () => bio.biodataPanel(students);
}

function bulkAdd(classes, levels) {
  const cats = S.settings.categories || [];
  const m = modal({
    title: 'Tambah Siswa Massal', wide: true, body: `<form id="bf" class="form">
    <p class="muted small">Satu siswa per baris. Format: <b>Nama Siswa ; Nama Orang Tua ; No. WA</b> (orang tua & WA boleh dikosongkan). Bisa ditempel langsung dari Excel (kolom dipisah Tab).</p>
    <textarea name="rows" rows="9" required placeholder="Raka Pratama ; Ibu Sari ; 081234567890&#10;Nadia Putri ; Bapak Dedi ; 081298765432&#10;Bima Saputra"></textarea>
    <div class="grid3">
      <label class="f"><span>Kategori</span>${sel('category', cats, cats[0])}</label>
      <label class="f"><span>Kelas</span>${sel('classId', [['', '— Tanpa kelas —'], ...classes.map(c => [c.id, c.name])], '')}</label>
      <label class="check full"><input type="checkbox" name="resident"> Semua siswa ini penghuni Apartemen Victoria</label>
      <label class="f"><span>Gaya awal</span>${sel('levelId', [['', '— Ikuti gaya kelas —'], ...[...levels].sort(byOrder).map(l => [l.id, l.name])], '')}</label>
    </div></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="bs">${ic('check')} Simpan Semua</button>`
  });
  $('#bs', m.el).onclick = e => {
    const v = fd($('#bf', m.el));
    const rows = v.rows.split('\n').map(r => r.split(/[;\t]/).map(x => x.trim())).filter(r => r[0]);
    if (!rows.length) return toast('Isi minimal satu nama', 'err');
    const c = classes.find(x => x.id === v.classId);
    busy(e.currentTarget, async () => {
      for (const [name, parentName = '', parentPhone = ''] of rows) {
        await add('students', { ...blank(), name, parentName, parentPhone, resident: !!v.resident, category: c ? c.category : v.category, classId: v.classId, levelId: v.levelId || (c ? c.levelId : '') });
      }
      m.close(); toast(`${rows.length} siswa ditambahkan`); dispatchEvent(new HashChangeEvent('hashchange'));
    });
  };
}
export const blank = () => ({ name: '', dob: '', gender: '', program: 'Reguler', category: (S.settings.categories || ['Regular'])[0], classId: '', levelId: '', status: 'Aktif', resident: false, parentName: '', relation: 'Ibu', parentPhone: '', parentEmail: '', emergencyName: '', emergencyPhone: '', medical: '', consent: false, photoConsent: false, notes: '', joinedAt: ymd(), skills: {}, levelHistory: [], createdAt: new Date().toISOString() });

// ================= FORMULIR =================
async function formView(root, id) {
  const [classes, levels] = await Promise.all([list('classes'), list('levels')]);
  const s = id ? await get('students', id) : blank();
  if (!s) { root.innerHTML = empty('Siswa tidak ditemukan', 'user-x'); return; }
  const cats = S.settings.categories || [];
  const lvls = [...levels].sort(byOrder);
  root.innerHTML = `<a href="#/students${id ? '/' + id : ''}" class="small">${ic('arrow-left')} Kembali</a>` + pageHead(id ? 'Edit Siswa' : 'Tambah Siswa Baru') + `
  <form id="sf" class="stack">
    <fieldset class="card"><legend>Data siswa</legend><div class="grid2">
      <label class="f full"><span>Nama siswa *</span><input name="name" required value="${esc(s.name)}"></label>
      ${id ? '' : '<p class="muted small full" style="margin:0">Cukup isi nama. Data lainnya boleh dilengkapi kapan saja.</p>'}
      <label class="f"><span>Nama orang tua / wali</span><input name="parentName" value="${esc(s.parentName)}"></label>
      <label class="f"><span>No. WhatsApp orang tua</span><input name="parentPhone" inputmode="tel" value="${esc(s.parentPhone)}" placeholder="08xxxxxxxxxx"></label>
      <label class="f full"><span>Kelas</span>${sel('classId', [['', '— Pilih kelas (bisa nanti) —'], ...classes.map(c => [c.id, `${c.name} · ${DAYS[c.day]} ${c.start} · ${c.category}`])], s.classId)}</label>
      <label class="check full"><input type="checkbox" name="resident" ${s.resident ? 'checked' : ''}> Penghuni Apartemen Victoria (tarif penghuni)</label>
    </div></fieldset>
    <details class="card" ${id ? 'open' : ''}><summary style="cursor:pointer;font-weight:700">Data tambahan (opsional)</summary><div class="grid2" style="margin-top:.8rem">
      <label class="f"><span>Tanggal lahir</span><input type="date" name="dob" value="${esc(s.dob)}"></label>
      <label class="f"><span>Jenis kelamin</span>${sel('gender', [['', '— Belum diisi —'], 'Laki-laki', 'Perempuan'], s.gender)}</label>
      <label class="f"><span>Kategori kelas</span>${sel('category', cats, s.category)}</label>
      <label class="f"><span>Gaya yang dipelajari</span>${sel('levelId', [['', 'Ikuti gaya kelas'], ...lvls.map(l => [l.id, l.name])], s.levelId)}</label>
      <label class="f"><span>Status</span>${sel('status', ['Aktif', 'Cuti', 'Berhenti'], s.status)}</label>
      <label class="f"><span>Tanggal bergabung</span><input type="date" name="joinedAt" value="${esc(s.joinedAt)}"></label>
      <label class="f"><span>Hubungan</span>${sel('relation', ['Ayah', 'Ibu', 'Wali', 'Diri sendiri', 'Lainnya'], s.relation)}</label>
      <label class="f"><span>Email orang tua (untuk portal)</span><input type="email" name="parentEmail" value="${esc(s.parentEmail)}"></label>
      <label class="f"><span>Kontak darurat</span><input name="emergencyName" value="${esc(s.emergencyName)}" placeholder="Nama"></label>
      <label class="f"><span>No. darurat</span><input name="emergencyPhone" inputmode="tel" value="${esc(s.emergencyPhone)}"></label>
      <label class="f full"><span>Catatan kesehatan</span><textarea name="medical" rows="2" placeholder="Alergi, asma, dll.">${esc(s.medical)}</textarea></label>
      <label class="check full"><input type="checkbox" name="photoConsent" ${s.photoConsent ? 'checked' : ''}> Boleh difoto untuk laporan/kegiatan</label>
      <label class="f full"><span>Catatan</span><textarea name="notes" rows="2">${esc(s.notes)}</textarea></label>
    </div></details>
    <input type="hidden" name="program" value="${esc(s.program || 'Reguler')}">
    <div class="savebar"><button class="btn pri" id="sv">${ic('check')} ${id ? 'Simpan Perubahan' : 'Tambah Siswa'}</button></div>
  </form>`;
  const f = $('#sf', root);
  f.classId.onchange = () => { const c = classes.find(x => x.id === f.classId.value); if (c) { f.category.value = c.category; if (!f.levelId.value) f.levelId.value = c.levelId || ''; } };
  f.addEventListener('submit', () => { const c = classes.find(x => x.id === f.classId.value); if (c) { f.category.value = c.category; if (!f.levelId.value) f.levelId.value = c.levelId || ''; } }, true);
  f.onsubmit = e => {
    e.preventDefault();
    const v = fd(f); v.consent = true; v.photoConsent = f.photoConsent.checked; v.resident = f.resident.checked;
    if (id && levelOf(s, levels) && v.levelId !== s.levelId) {
      const at = i => lvls.findIndex(l => l.id === i), nx = nextLevel(s, levels);
      if (at(v.levelId) > at(s.levelId) && !(isReady(s, levels) && nx && nx.id === v.levelId)) return toast(`Gaya berikutnya masih terkunci — semua tahap ${levelOf(s, levels).name} harus bintang 5 dulu`, 'err');
    }
    busy($('#sv', root), async () => {
      if (id) {
        await update('students', id, v);
        if (v.classId !== s.classId) await syncParents(id, v.classId);
        toast('Data siswa disimpan'); location.hash = '#/students/' + id;
      } else {
        const nid = await add('students', { ...s, ...v }); toast('Siswa ditambahkan'); location.hash = '#/students/' + nid;
      }
    });
  };
}

// Perbarui daftar kelas yang boleh dilihat akun orang tua siswa ini
async function syncParents(studentId, classId) {
  const users = await list('users', [['studentIds', 'array-contains', studentId]]).catch(() => []);
  for (const u of users) {
    const kids = await Promise.all((u.studentIds || []).map(i => get('students', i).catch(() => null)));
    const cids = [...new Set(kids.filter(Boolean).map(k => k.id === studentId ? classId : k.classId).filter(Boolean))];
    await update('users', u.id, { classIds: cids });
  }
}

// ================= DETAIL / PASPOR =================
const buka = new Set(); // bagian yang sedang dibuka, supaya tidak menutup saat memberi bintang
async function detailView(root, id) {
  const s = await get('students', id);
  const parent = role() === 'parent';
  if (!s || (parent && !(S.profile.studentIds || []).includes(id))) { root.innerHTML = empty('Siswa tidak ditemukan', 'user-x'); return; }
  const [levels, classes] = await Promise.all([list('levels'), list('classes')]);
  const att = s.classId ? await list('attendance', [['classId', '==', s.classId]]).catch(() => []) : [];
  const pays = isAdmin() ? await list('payments', [['studentId', '==', id]]).catch(() => []) : [];
  const lv = levelOf(s, levels); const pr = progress(s, lv); const c = classes.find(x => x.id === s.classId);
  const t = attTally(att)[id] || { H: 0, S: 0, I: 0, A: 0, total: 0 };
  const lvls = [...levels].sort(byOrder);
  const curIdx = lvls.findIndex(l => l.id === s.levelId);
  const ready = isReady(s, levels);
  const myAtt = att.filter(a => a.records && a.records[id]).sort((a, b) => b.date.localeCompare(a.date));
  const age = s.dob ? Math.floor((Date.now() - new Date(s.dob)) / 31557600000) : null;
  const staff = isStaff();

  root.innerHTML = `<a href="${parent ? '#/dashboard' : '#/students'}" class="small">${ic('arrow-left')} Kembali</a>
  <div class="card" style="margin-top:.6rem"><div class="row gap" style="align-items:flex-start">
    ${avatar(s.name, 'lg')}<div class="grow" style="flex:1;min-width:180px"><h1 style="margin:0">${esc(s.name)}</h1>
      <div class="muted">${esc(lv ? lv.name : 'Belum ada gaya')}${c ? ' · ' + esc(c.name) : ''}</div>
      <div class="row gap" style="margin-top:.4rem"><span class="badge ${s.status === 'Aktif' || !s.status ? 'ok' : 'warn'}">${esc(s.status || 'Aktif')}</span>${ready ? `<span class="badge warn">${ic('award')} Siap gaya berikutnya</span>` : ''}${s.medical ? `<span class="badge bad">${ic('heart-pulse')} Catatan medis</span>` : ''}</div></div>
    ${staff ? `<div class="head-act">${s.parentPhone ? `<button class="btn ghost sm" id="bwa">${ic('message-circle')} Biodata via WA</button>` : ''}<a class="btn ghost sm" href="#/raport/${id}">${ic('eye')} Lihat Raport</a><button class="btn ghost sm" id="lk">${ic('key-round')} Akun Orang Tua</button><a class="btn ghost sm" href="#/students/${id}/edit">${ic('pencil')} Edit</a>${isAdmin() ? `<button class="btn ghost sm" id="del" style="color:var(--bad)">${ic('trash-2')} Hapus</button>` : ''}</div>` : ''}
  </div>
  <div class="kv" style="margin-top:1rem">
    <div><small>Jenis Kelamin</small><b>${esc(s.gender || '-')}</b></div>
    <div><small>Umur</small><b>${s.age ? esc(s.age) + ' th' : age != null ? age + ' th' : '-'}</b></div>
    ${staff ? `<div><small>Iuran per bulan</small><b>${rp(tariffOf(s, S.settings))} · ${esc(s.category || '-')} ${s.resident ? 'Penghuni' : 'Non-penghuni'}</b></div>
    <div><small>Siklus (4x pertemuan)</small><b>${cycleNow(s) ? 'Siklus ke-' + cycleNow(s) : '-'}</b></div>` : ''}
    <div><small>Tanggal Lahir</small><b>${s.dob ? tglS(s.dob) + (age != null ? ` (${age} th)` : '') : '-'}</b></div>
    <div><small>Program</small><b>${esc(s.program || '-')} · ${esc(s.category || '')}</b></div>
    <div><small>Orang Tua</small><b>${esc(s.parentName || '-')} ${s.relation ? `(${esc(s.relation)})` : ''}</b></div>
    <div><small>Telepon Orang Tua</small><b>${s.parentPhone ? `<a href="${waLink(s.parentPhone, '')}" target="_blank" rel="noopener">${esc(s.parentPhone)}</a>` : '-'}</b></div>
    <div><small>Bergabung</small><b>${tglS(s.joinedAt)}</b></div>
    <div><small>Status Hunian</small><b>${s.resident ? 'Penghuni Apartemen' : 'Non-penghuni'}</b></div>
    <div><small>Pelatih</small><b>${esc((c && c.coach) || '-')}</b></div>
    <div><small>Jadwal</small><b>${c ? `${DAYS[c.day]}, ${esc(c.start)}–${esc(c.end)}` : '-'}</b></div>
    ${staff ? `<div><small>Kontak Darurat</small><b>${esc(s.emergencyName || '-')} ${esc(s.emergencyPhone || '')}</b></div>` : ''}
  </div>
  ${s.medical && staff ? `<div class="note bad" style="margin-top:1rem">${ic('heart-pulse')}<div><b>Catatan medis:</b> ${esc(s.medical)}</div></div>` : ''}
  </div>

  <div class="stats" style="margin-top:1rem">
    <div class="stat"><span class="si ok">${ic('calendar-check')}</span><b>${t.H}/${t.total}</b><small>Kehadiran</small></div>
    <div class="stat"><span class="si">${ic('circle-check')}</span><b>${pr.done}/${pr.total}</b><small>Tahap Dikuasai</small></div>
    <div class="stat"><span class="si vio">${ic('star')}</span><b>${pr.stars}/${pr.max}</b><small>Bintang Gaya Ini</small></div>
    <div class="stat"><span class="si warn">${ic('award')}</span><b>${(s.levelHistory || []).length}</b><small>Gaya Diselesaikan</small></div>
  </div>

  <div class="cols">
    <div class="card"><div class="card-h"><h2>Paspor Perkembangan</h2>${staff && (ready || !lv) && lvls.length ? `<button class="btn pri sm" id="promo">${ic(lv ? 'lock-open' : 'play')} ${lv ? 'Buka ' : 'Mulai '}${esc(nextLevel(s, levels).name)}</button>` : ''}</div>
      ${lvls.length ? `<div class="passport">${lvls.map((l, i) => {
        const p = progress(s, l); const got = curIdx > i || (curIdx === i && p.total && p.done === p.total); const cur = i === curIdx; const lock = i > Math.max(curIdx, 0);
        return `<details class="pp-level ${lock ? 'lock' : ''} ${got ? 'got' : ''} ${cur ? 'cur' : ''}" ${cur ? 'open' : ''}><summary><span class="medal">${lock ? '🔒' : '🏅'}</span><div class="grow" style="flex:1;min-width:0"><b>${esc(l.name)}</b><div class="muted small">${lock ? `Terbuka setelah ${esc(lvls[i - 1].name)} semua bintang 5` : `⭐ ${p.stars}/${p.max} · ${p.done}/${p.total} tahap dikuasai`}</div>${bar(p.pct, got ? 'ok' : '')}</div>${cur ? '<span class="badge pri">Sekarang</span>' : got ? '<span class="badge ok">Lulus</span>' : ''}</summary>
          <div class="comp-list">${perBagian(l.competencies).map(([g, ks]) => { const got = ks.reduce((a, k) => a + starOf(s, k.id), 0);
            const isi = ks.map(k => { const n = starOf(s, k.id); const d = s.skills && s.skills[k.id];
              return `<div class="star-row ${n === 5 ? 'done' : ''}"><span class="nm">${esc(k.name)}${k.ket || d ? `<br><small class="muted">${d ? 'Dikuasai ' + tglS(d) : esc(k.ket)}</small>` : ''}</span>${stars(n, staff && !lock ? `data-k="${k.id}"` : '', k.name)}</div>`; }).join('');
            return g ? `<details class="bag" data-bag="${l.id}|${esc(g)}" ${buka.has(l.id + '|' + g) ? 'open' : ''}><summary><b>${esc(g)}</b><span class="muted small">⭐ ${got}/${ks.length * 5}</span>${ic('chevron-down', 'chev')}</summary>${isi}</details>` : isi; }).join('')}</div></details>`;
      }).join('')}</div>` : empty('Gaya belum dikonfigurasi. Atur di menu Kurikulum.', 'graduation-cap')}
    </div>
    <div class="stack">
      <div class="card"><h2>Riwayat Kenaikan Gaya</h2>${(s.levelHistory || []).length ? `<div class="list">${[...s.levelHistory].reverse().map(h => `<div class="item"><span style="font-size:1.4rem">🏅</span><div class="grow"><div class="t">${esc(h.levelName)}</div><div class="s">Dari ${esc(h.fromName || '-')} · ${tglS(h.date)}</div></div></div>`).join('')}</div>` : `<p class="muted">Belum ada riwayat kenaikan gaya.</p>`}</div>
      <div class="card"><h2>Riwayat Kehadiran</h2>${myAtt.length ? `<div class="list">${myAtt.slice(0, 10).map(a => { const v = a.records[id]; return `<div class="row-between small"><span>${tgl(a.date)}</span><span class="badge ${v === 'H' ? 'ok' : v === 'A' ? 'bad' : 'warn'}">${ST[v]}</span></div>`; }).join('')}</div>` : '<p class="muted">Belum ada catatan absensi.</p>'}</div>
      ${isAdmin() ? `<div class="card"><div class="card-h"><h2>Pembayaran</h2><a class="small" href="#/finance">Keuangan</a></div>${pays.length ? pays.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map(p => `<div class="row-between small" style="padding:.3rem 0"><span>${tglS(p.date)} · ${esc(p.note || '')}</span><b>${rp(p.amount)}</b><span class="badge ${p.status === 'Lunas' ? 'ok' : 'warn'}">${esc(p.status)}</span></div>`).join('') : '<p class="muted">Belum ada pembayaran.</p>'}</div>` : ''}
    </div>
  </div>`;

  const refresh = () => detailView(root, id).then(paint);
  if (staff) {
    $$('details[data-bag]', root).forEach(x => x.ontoggle = () => x.open ? buka.add(x.dataset.bag) : buka.delete(x.dataset.bag));
    $$('.stars button[data-k]', root).forEach(b => b.onclick = async () => {
      const k = b.dataset.k, n = +b.dataset.n; const patch = starPatch(s, k, n === starOf(s, k) ? n - 1 : n); // ketuk bintang yang sama = turun 1
      try { await update('students', id, patch); const y = window.scrollY; await refresh(); window.scrollTo(0, y); } catch (e) { toast(e.message, 'err'); }
    });
    const pb = $('#promo', root);
    if (pb) pb.onclick = () => busy(pb, async () => { const { patch, next } = promotionPatch(s, levels); await update('students', id, patch); toast(`🏅 ${s.name} mulai belajar ${next.name}`); refresh(); });
    $('#lk', root).onclick = () => isAdmin() ? akunOrtu(s, () => { }, () => linkParent(s, c)) : linkParent(s, c);
    const bwa = $('#bwa', root);
    if (bwa) bwa.onclick = async () => {
      const win = window.open('', '_blank');
      try { const bio = await import('./biodata.js?v=20261230i'); const key = await bio.ensureKey(s); win.location.href = waLink(s.parentPhone, bio.waMessage(s, key)); await update('biodata', key, { sentAt: new Date().toISOString() }); toast('WhatsApp dibuka'); }
      catch (e) { win && win.close(); toast(e.message, 'err'); }
    };
    const del = $('#del', root);
    if (del) del.onclick = async () => { if (await confirmDlg(`Hapus data ${s.name}? Riwayat penilaian ikut terhapus.`)) busy(del, async () => { await remove('students', id); toast('Siswa dihapus'); location.hash = '#/students'; }); };
  }
}

function linkParent(s, c) {
  const link = location.origin + location.pathname;
  const m = modal({
    title: 'Hubungkan Akun Orang Tua', body: `<form id="lf" class="form">
    <p class="muted small">Masukkan email Google/akun orang tua. Setelah masuk ke aplikasi dengan email ini, orang tua otomatis bisa melihat paspor perkembangan, absensi, dan laporan <b>${esc(s.name)}</b>.</p>
    <label class="f"><span>Email orang tua</span><input type="email" name="email" required value="${esc(s.parentEmail || '')}"></label></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ls">${ic('link')} Hubungkan</button>`
  });
  $('#ls', m.el).onclick = e => {
    const email = $('#lf', m.el).email.value.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('Email tidak valid', 'err');
    busy(e.currentTarget, async () => {
      const users = await list('users', [['email', '==', email]]);
      const u = users[0];
      if (u) {
        if (['owner', 'head', 'coach'].includes(u.role)) throw new Error('Email ini milik akun staf.');
        const sids = [...new Set([...(u.studentIds || []), s.id])]; const cids = [...new Set([...(u.classIds || []), s.classId].filter(Boolean))];
        await update('users', u.id, { role: 'parent', studentIds: sids, classIds: cids });
      } else {
        const inv = await get('invites', email).catch(() => null);
        await set('invites', email, { email, role: 'parent', studentIds: [...new Set([...(inv && inv.studentIds || []), s.id])], classIds: [...new Set([...(inv && inv.classIds || []), s.classId].filter(Boolean))], by: S.profile.name, createdAt: new Date().toISOString() });
      }
      if (!s.parentEmail) await update('students', s.id, { parentEmail: email });
      const msg = `Assalamu'alaikum Bapak/Ibu ${s.parentName || ''}.\n\nAkun orang tua untuk *${s.name}* di ${S.settings.name} sudah aktif. Silakan masuk dengan email ${email} di:\n${link}\n\nDi sana Bapak/Ibu bisa memantau raport (unduh PDF), perkembangan, absensi, dan laporan latihan.`;
      $('.modal-b', m.el).innerHTML = `<div class="note ok">${ic('circle-check')}<div>${u ? 'Akun <b>' + esc(email) + '</b> sudah terhubung.' : 'Undangan dibuat. Akun akan terhubung otomatis saat orang tua pertama kali masuk dengan <b>' + esc(email) + '</b>.'}</div></div>`;
      $('.modal-f', m.el).innerHTML = `<button class="btn ghost" data-x>Tutup</button>${s.parentPhone ? `<a class="btn wa" target="_blank" rel="noopener" href="${waLink(s.parentPhone, msg)}">${ic('message-circle')} Kirim info via WA</a>` : ''}`;
      paint();
    });
  };
}
