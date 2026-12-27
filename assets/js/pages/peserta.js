// PESERTA SIKLUS — siapa yang ikut, libur (hanya siklus ini), atau tidak lanjut (mulai siklus ini dan seterusnya)
import { sekaligus } from '../data.js?v=20261227t';
import { $, $$, esc, ic, toast, modal, busy, empty, avatar } from '../ui.js?v=20261227t';
import { posisiSiklus, sortName, tulisSiklus } from '../logic.js?v=20261227t';

const PILIH = [['ikut', 'Ikut'], ['libur', 'Libur siklus ini'], ['keluar', 'Tidak lanjut']];
const kelasnya = (c, students) => students.filter(s => s.classId === c.id).sort(sortName);

export const barisPeserta = (c, k, students) => kelasnya(c, students).map(s => { const p = posisiSiklus(c, s, k), st = s.status || 'Aktif';
  return `<div class="ps-row">${avatar(s.name, 'sm')}<span class="nm">${esc(s.name)}${p === 'keluar' ? `<br><small class="muted">Status: ${esc(st)}</small>` : ''}</span><select data-ps="${s.id}" aria-label="${esc(s.name)}, siklus ${k}">${PILIH.map(([v, l]) => `<option value="${v}" ${v === p ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`; }).join('');
export const bacaPeserta = el => Object.fromEntries($$('[data-ps]', el).map(x => [x.dataset.ps, x.value]));

// ubah pilihan menjadi tulisan data: { patch untuk kelas, ops untuk siswa }
export function tulisPeserta(c, k, students, map, pilihan) {
  const libur = Object.fromEntries(Object.entries(c.libur || {}).map(([q, v]) => [q, [...v]])), keluar = { ...(c.keluar || {}) }, ops = [];
  const cuti = (q, id) => { const a = libur['s' + q] ||= []; if (!a.includes(id)) a.push(id); };
  for (const s of kelasnya(c, students)) {
    const p = pilihan[s.id], dulu = posisiSiklus(c, s, k); if (!p || p === dulu) continue;
    const mulai = keluar[s.id], st = s.status || 'Aktif'; delete keluar[s.id];
    if (libur['s' + k]) libur['s' + k] = libur['s' + k].filter(x => x !== s.id);
    // kembali ikut setelah sempat berhenti: siklus yang terlewat tetap tercatat libur
    if (dulu === 'keluar' && p !== 'keluar' && mulai) Object.keys(map).map(Number).filter(q => q >= mulai && q < k).forEach(q => cuti(q, s.id));
    if (p === 'libur') cuti(k, s.id);
    if (p === 'keluar') keluar[s.id] = k;
    const baru = p === 'keluar' ? 'Berhenti' : 'Aktif'; if (baru !== st) ops.push(['update', 'students', s.id, { status: baru }]);
  }
  return { patch: { libur, keluar }, ops };
}

export function aturPeserta(c, st, k, students, selesai) {
  const rows = barisPeserta(c, k, students);
  const m = modal({ title: `Siswa siklus ${k} · ${c.name}`, body: rows ? `<p class="muted small" style="margin-top:0"><b>Libur</b>: tidak ikut siklus ${k} saja, siklus berikutnya otomatis ikut lagi. <b>Tidak lanjut</b>: berhenti mulai siklus ${k}. Absen dan raport siklus sebelumnya tetap tersimpan.</p><div id="pl">${rows}</div>` : empty('Belum ada siswa di kelas ini.', 'users'),
    foot: `<button class="btn ghost" data-x>Batal</button>${rows ? `<button class="btn pri" id="ps">${ic('check')} Simpan</button>` : ''}` });
  const b = $('#ps', m.el); if (b) b.onclick = () => busy(b, async () => {
    const { patch, ops } = tulisPeserta(c, k, students, st.map, bacaPeserta(m.el));
    await sekaligus([...ops, ['update', 'classes', c.id, { ...tulisSiklus(st.map), ...patch }]]); m.close(); toast('Daftar siswa siklus disimpan'); selesai();
  });
}
