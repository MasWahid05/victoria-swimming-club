// Papan Kelas: seret siswa (hasil biodata) ke kelas. Bisa seret (mouse & layar sentuh) atau ketuk-lalu-ketuk.
// Setiap perubahan otomatis memperbarui jadwal di halaman depan (public/landing).
import { S, list, get, set, update, isAdmin } from '../data.js?v=20261230a';
import { $, $$, esc, ic, paint, toast, confirmDlg, pageHead, DAYS, rp } from '../ui.js?v=20261230a';
import { byOrder, sortName, tariffOf, cycleNow } from '../logic.js?v=20261230a';

// Salin daftar kelas + jumlah terisi ke halaman depan (tanpa nama siswa)
export async function syncLanding() {
  if (!isAdmin()) return false;
  const [classes, levels, students, cur] = await Promise.all([list('classes'), list('levels'), list('students'), get('public', 'landing').catch(() => null)]);
  const prof = { ...((cur && cur.profile) || {}) };
  const lv = id => (levels.find(l => l.id === id) || {}).name || '';
  const showSeat = !prof.hideSeat;
  prof.schedule = classes.filter(c => c.status !== 'Selesai').map(c => ({ day: +c.day, start: c.start, end: c.end, name: c.name, category: c.category, level: lv(c.levelId), capacity: showSeat ? (+c.capacity || 0) : 0, filled: students.filter(s => s.classId === c.id && (s.status || 'Aktif') === 'Aktif').length }));
  if (levels.length) prof.levels = [...levels].sort(byOrder).map(l => ({ name: l.name, badge: l.badge || '' }));
  prof.scheduleAt = new Date().toISOString();
  await set('public', 'landing', { ...(cur || {}), profile: prof });
  return true;
}
let syncT = null;
export const syncSoon = () => { clearTimeout(syncT); syncT = setTimeout(() => syncLanding().catch(e => console.warn('Jadwal halaman depan gagal diperbarui', e)), 1200); };

const dayOrder = d => (+d + 6) % 7;

export async function board(root, back) {
  const [classes, students] = await Promise.all([list('classes'), list('students')]);
  const act = students.filter(s => (s.status || 'Aktif') === 'Aktif');
  const live = classes.filter(c => c.status !== 'Selesai').sort((a, b) => dayOrder(a.day) - dayOrder(b.day) || String(a.start).localeCompare(b.start));
  const state = { cat: '', sel: null };
  const cats = S.settings.categories || ['Regular', 'Private', 'Khusus'];

  root.innerHTML = `<a href="#/schedule" class="small" id="bk">${ic('arrow-left')} Kembali ke Jadwal</a>` + pageHead('Atur Siswa ke Kelas', 'Seret nama siswa ke kartu kelas — atau ketuk nama, lalu ketuk kelas tujuan. Jadwal di halaman pendaftaran ikut diperbarui otomatis.') +
    `<div class="kb">
      <section class="kb-pool" data-zone="" aria-label="Siswa belum punya kelas">
        <div class="kb-pool-h"><b>${ic('inbox')} Belum punya kelas <span class="badge warn" id="pc">0</span></b></div>
        <div class="chips sm" id="pf"></div>
        <div class="kb-list" id="pl"></div>
      </section>
      <section class="kb-classes" id="kc"></section>
    </div>`;
  $('#bk', root).onclick = e => { e.preventDefault(); back(); };

  const chip = s => `<div class="kb-chip ${state.sel === s.id ? 'sel' : ''}" data-sid="${s.id}" tabindex="0" role="button" aria-label="${esc(s.name)} — seret ke kelas">
    <span class="kb-grip" aria-hidden="true">⠿</span><span class="grow"><b>${esc(s.name)}</b><small>${esc(s.category || '-')} · ${s.resident ? 'Penghuni' : 'Non'}${s.age ? ' · ' + esc(s.age) + ' th' : ''}${cycleNow(s) ? ' · S' + cycleNow(s) : ''}</small></span></div>`;
  const draw = () => {
    const pool = act.filter(s => !s.classId || !live.some(c => c.id === s.classId));
    $('#pc', root).textContent = pool.length;
    $('#pf', root).innerHTML = [['', 'Semua'], ...cats.map(c => [c, c])].map(([v, l]) => `<button class="chip ${state.cat === v ? 'on' : ''}" data-c="${esc(v)}">${esc(l)} <b>${pool.filter(s => !v || s.category === v).length}</b></button>`).join('');
    const shown = pool.filter(s => !state.cat || s.category === state.cat).sort(sortName);
    $('#pl', root).innerHTML = shown.length ? shown.map(chip).join('') : `<p class="muted small" style="margin:.4rem 0">${pool.length ? 'Tidak ada di kategori ini.' : 'Semua siswa sudah punya kelas 🎉'}</p>`;
    let html = '', last = null;
    if (!live.length) html = `<div class="card"><p class="muted" style="margin:0">Belum ada kelas. Kembali ke Jadwal → <b>Tambah Kelas</b> (pilih kategori, hari & sesi), lalu atur siswanya di sini.</p></div>`;
    for (const c of live) {
      if (c.day !== last) { html += `${last !== null ? '</div>' : ''}<h2 class="day-h">${DAYS[c.day]}</h2><div class="kb-grid">`; last = c.day; }
      const mem = act.filter(s => s.classId === c.id).sort(sortName); const cap = +c.capacity || 0; const full = cap && mem.length >= cap;
      const fee = mem.reduce((t, s) => t + tariffOf(s, S.settings), 0);
      html += `<article class="kb-class ${full ? 'full' : ''}" data-zone="${c.id}" aria-label="Kelas ${esc(c.name)}">
        <div class="kb-class-h"><div class="cls-time">${esc(c.start)}<small>–${esc(c.end)}</small></div><div style="flex:1;min-width:0"><b>${esc(c.name)}</b><div class="muted small">${esc(c.category || '')}${c.coach ? ' · ' + esc(c.coach) : ''}</div></div>
          <span class="badge ${full ? 'bad' : mem.length ? 'ok' : ''}">${mem.length}/${cap || '∞'}</span></div>
        <div class="kb-drop">${mem.map(chip).join('') || `<span class="kb-hint">${ic('move')} Seret siswa ke sini</span>`}</div>
        ${mem.length && isAdmin() ? `<div class="muted small">Iuran kelas: <b>${rp(fee)}</b>/bulan</div>` : ''}
      </article>`;
    }
    $('#kc', root).innerHTML = html + (last !== null ? '</div>' : '');
    paint();
  };
  draw();

  async function moveTo(sid, cid) {
    const s = act.find(x => x.id === sid); if (!s) return;
    state.sel = null;
    if ((s.classId || '') === cid || (!cid && !live.some(c => c.id === s.classId))) return draw();
    const c = live.find(x => x.id === cid);
    const patch = { classId: cid || '' };
    if (c) {
      const n = act.filter(x => x.classId === c.id).length;
      if (+c.capacity && n >= +c.capacity && !(await confirmDlg(`Kelas ${c.name} sudah penuh (${n}/${c.capacity}). Tetap masukkan ${s.name}?`, 'Tetap masukkan', false))) return draw();
      if (c.category && s.category && c.category !== s.category) {
        if (!(await confirmDlg(`${s.name} mendaftar kelas ${s.category}, sedangkan ${c.name} adalah kelas ${c.category}. Pindahkan dan ubah kategorinya menjadi ${c.category}? (iuran bulanan ikut berubah)`, 'Ya, pindahkan', false))) return draw();
      }
      if (c.category) patch.category = c.category;
      if (!s.levelId && c.levelId) patch.levelId = c.levelId;
    }
    const prev = { classId: s.classId || '', category: s.category, levelId: s.levelId };
    Object.assign(s, patch); draw();
    try {
      await update('students', s.id, patch);
      await syncParentsOf(s);
      toast(c ? `${s.name} → ${c.name}` : `${s.name} dikeluarkan dari kelas`);
      syncSoon();
    } catch (e) { Object.assign(s, prev); draw(); toast('Gagal menyimpan: ' + e.message, 'err'); }
  }

  // ---------- seret: pointer events (mouse + sentuh) ----------
  let drag = null;
  const zoneAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.closest('[data-zone]'); };
  const clearHi = () => $$('.kb-over', root).forEach(z => z.classList.remove('kb-over'));
  root.addEventListener('pointerdown', e => {
    const c = e.target.closest('.kb-chip'); if (!c || e.button > 0) return;
    drag = { sid: c.dataset.sid, el: c, x: e.clientX, y: e.clientY, on: false, id: e.pointerId };
    if (e.pointerType === 'mouse') e.preventDefault(); // cegah seleksi teks / seret bawaan browser
  });
  const onMove = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      drag.on = true;
      const r = drag.el.getBoundingClientRect();
      drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add('kb-ghost'); drag.ghost.style.width = r.width + 'px';
      drag.dx = e.clientX - r.left; drag.dy = e.clientY - r.top;
      document.body.appendChild(drag.ghost); drag.el.classList.add('kb-dragging');
      try { drag.el.setPointerCapture(e.pointerId); } catch { }
    }
    e.preventDefault();
    drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px,${e.clientY - drag.dy}px)`;
    clearHi(); const z = zoneAt(e.clientX, e.clientY); if (z) z.classList.add('kb-over');
    // gulir otomatis di tepi layar & tepi daftar
    if (e.clientY < 70) scrollBy(0, -14); else if (e.clientY > innerHeight - 70) scrollBy(0, 14);
  };
  const onUp = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; clearHi();
    if (!d.on) return; // ketukan biasa → ditangani click
    d.ghost.remove(); d.el.classList.remove('kb-dragging');
    d.dragged = true; root._justDragged = Date.now();
    const z = zoneAt(e.clientX, e.clientY);
    if (z) moveTo(d.sid, z.dataset.zone);
  };
  addEventListener('pointermove', onMove, { passive: false });
  addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp);
  const stop = () => { removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp); removeEventListener('hashchange', stop); };
  addEventListener('hashchange', stop);

  // ---------- ketuk-lalu-ketuk & papan ketik ----------
  root.addEventListener('click', e => {
    if (root._justDragged && Date.now() - root._justDragged < 300) return;
    const f = e.target.closest('#pf [data-c]'); if (f) { state.cat = f.dataset.c; return draw(); }
    const c = e.target.closest('.kb-chip');
    if (c) { state.sel = state.sel === c.dataset.sid ? null : c.dataset.sid; draw(); if (state.sel) toast('Sekarang ketuk kelas tujuan (atau kotak "Belum punya kelas")'); return; }
    const z = e.target.closest('[data-zone]');
    if (z && state.sel) moveTo(state.sel, z.dataset.zone);
  });
  root.addEventListener('keydown', e => { const c = e.target.closest('.kb-chip'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); c.click(); } });
}

// Akun orang tua yang terhubung ikut melihat kelas baru
async function syncParentsOf(s) {
  const users = await list('users', [['studentIds', 'array-contains', s.id]]).catch(() => []);
  for (const u of users) {
    const kids = await Promise.all((u.studentIds || []).map(i => get('students', i).catch(() => null)));
    const cids = [...new Set(kids.filter(Boolean).map(k => k.id === s.id ? s.classId : k.classId).filter(Boolean))];
    await update('users', u.id, { classIds: cids }).catch(() => { });
  }
}
