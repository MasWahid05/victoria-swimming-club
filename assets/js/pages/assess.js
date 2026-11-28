import { list, get, update } from '../data.js?v=20261128d';
import { $, $$, esc, ic, paint, toast, busy, empty, avatar, bar, ymd, DAYS, confirmDlg } from '../ui.js?v=20261128d';
import { levelOf, progress, isReady, promotionPatch, sortName } from '../logic.js?v=20261128d';

// Penilaian cepat di tepi kolam: pilih kompetensi → ketuk siswa yang lulus
export default async function render(root, [classId]) {
  const c = await get('classes', classId);
  if (!c) { root.innerHTML = empty('Kelas tidak ditemukan', 'calendar-x'); return; }
  const [studentsAll, levels] = await Promise.all([list('students', [['classId', '==', classId]]), list('levels')]);
  const students = studentsAll.filter(s => (s.status || 'Aktif') === 'Aktif').sort(sortName);
  // level yang dinilai: level kelas, atau level masing-masing siswa (bila beda)
  const lvIds = [...new Set([c.levelId, ...students.map(s => s.levelId)].filter(Boolean))];
  let lvId = c.levelId || lvIds[0];
  let mode = 'comp', compIdx = 0;

  const draw = () => {
    const lv = levels.find(l => l.id === lvId);
    const comps = (lv && lv.competencies) || [];
    if (compIdx >= comps.length) compIdx = 0;
    const comp = comps[compIdx];
    root.innerHTML = `<a href="#/schedule" class="small">${ic('arrow-left')} Jadwal</a>
    <div class="page-head" style="margin-top:.5rem"><div><h1>Penilaian Skill</h1><p class="muted">${esc(c.name)} · ${DAYS[c.day]} ${esc(c.start)} · ${students.length} siswa</p></div></div>
    ${lvIds.length > 1 ? `<div class="chips" id="lv" style="margin-bottom:.6rem">${lvIds.map(id => `<button class="chip ${id === lvId ? 'on' : ''}" data-l="${id}">${esc((levels.find(l => l.id === id) || {}).name || '?')}</button>`).join('')}</div>` : ''}
    <div class="tabs" role="tablist"><button class="${mode === 'comp' ? 'on' : ''}" data-m="comp">${ic('zap')} Per Kompetensi (cepat)</button><button class="${mode === 'stud' ? 'on' : ''}" data-m="stud">${ic('user')} Per Siswa</button></div>
    ${!lv ? `<div class="card">${empty('Kelas ini belum punya level. Atur di tombol Status pada Jadwal.', 'graduation-cap')}</div>` : !students.length ? `<div class="card">${empty('Belum ada siswa di kelas ini.', 'users')}</div>` : mode === 'comp' ? `
      <div class="card"><label class="f"><span>Kompetensi (${compIdx + 1}/${comps.length})</span>
        <div class="row gap" style="flex-wrap:nowrap"><button class="icon-btn" id="pv" aria-label="Sebelumnya" ${compIdx === 0 ? 'disabled' : ''}>${ic('chevron-left')}</button>
        <select id="cp">${comps.map((k, i) => `<option value="${i}" ${i === compIdx ? 'selected' : ''}>${i + 1}. ${esc(k.name)}</option>`).join('')}</select>
        <button class="icon-btn" id="nx" aria-label="Berikutnya" ${compIdx >= comps.length - 1 ? 'disabled' : ''}>${ic('chevron-right')}</button></div></label>
        <div class="row-between" style="margin:.9rem 0 .6rem"><span class="muted small">Ketuk siswa yang sudah menguasai</span><button class="btn soft sm" id="all">${ic('check-check')} Semua lulus</button></div>
        <div class="list">${students.filter(s => (s.levelId || c.levelId) === lvId).map(s => { const d = s.skills && s.skills[comp.id];
          return `<button class="tick ${d ? 'on' : ''}" data-s="${s.id}"><span class="box">${ic('check')}</span>${avatar(s.name, 'sm')}<span class="grow">${esc(s.name)}<br><small class="muted">${progress(s, lv).done}/${comps.length} kompetensi</small></span>${isReady(s, levels) ? `<span class="badge warn">${ic('award')} Siap naik</span>` : ''}</button>`; }).join('') || empty('Tidak ada siswa di level ini')}</div></div>` : `
      <div class="list">${students.filter(s => (s.levelId || c.levelId) === lvId).map(s => { const p = progress(s, lv);
        return `<details class="card" style="padding:0"><summary style="padding:.9rem 1rem;cursor:pointer;list-style:none;display:flex;gap:.8rem;align-items:center">${avatar(s.name)}<div style="flex:1;min-width:0"><b>${esc(s.name)}</b><div class="muted small">${p.done}/${p.total} kompetensi</div>${bar(p.pct, p.pct === 100 ? 'ok' : '')}</div>${isReady(s, levels) ? `<button class="btn pri sm" data-p="${s.id}">${ic('award')} Naikkan</button>` : ''}</summary>
        <div class="comp-list" style="padding:0 1rem 1rem">${comps.map(k => { const d = s.skills && s.skills[k.id]; return `<button type="button" class="comp ${d ? 'done' : ''}" data-s="${s.id}" data-k="${k.id}">${ic(d ? 'circle-check' : 'circle')}<span style="flex:1">${esc(k.name)}</span></button>`; }).join('')}</div></details>`; }).join('')}</div>`}`;
    paint();
    bind(comps, comp);
  };

  const toggle = async (s, kid, val) => {
    const skills = { ...(s.skills || {}) };
    const on = val === undefined ? !skills[kid] : val;
    if (on) skills[kid] = skills[kid] || ymd(); else delete skills[kid];
    s.skills = skills;
    await update('students', s.id, { skills });
  };

  const bind = (comps, comp) => {
    $$('[data-m]', root).forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
    $$('[data-l]', root).forEach(b => b.onclick = () => { lvId = b.dataset.l; compIdx = 0; draw(); });
    const cp = $('#cp', root); if (cp) cp.onchange = () => { compIdx = +cp.value; draw(); };
    const pv = $('#pv', root); if (pv) pv.onclick = () => { compIdx--; draw(); };
    const nx = $('#nx', root); if (nx) nx.onclick = () => { compIdx++; draw(); };
    $$('.tick[data-s]', root).forEach(b => b.onclick = async () => {
      const s = students.find(x => x.id === b.dataset.s);
      b.classList.toggle('on');
      try { await toggle(s, comp.id); if (isReady(s, levels)) toast(`🎉 ${s.name} lulus semua kompetensi — siap naik level`); draw(); }
      catch (e) { b.classList.toggle('on'); toast(e.message, 'err'); }
    });
    const all = $('#all', root);
    if (all) all.onclick = () => busy(all, async () => { for (const s of students.filter(x => (x.levelId || c.levelId) === lvId)) await toggle(s, comp.id, true); toast('Semua siswa ditandai lulus'); draw(); });
    $$('.comp[data-k]', root).forEach(b => b.onclick = async () => {
      const s = students.find(x => x.id === b.dataset.s);
      try { await toggle(s, b.dataset.k); const open = b.closest('details'); draw(); const d = $$(`details`, root).find(x => x.querySelector(`[data-s="${s.id}"]`)); if (open && d) d.open = true; }
      catch (e) { toast(e.message, 'err'); }
    });
    $$('[data-p]', root).forEach(b => b.onclick = async e => {
      e.preventDefault(); const s = students.find(x => x.id === b.dataset.p);
      const { patch, next } = promotionPatch(s, levels);
      if (!(await confirmDlg(`Naikkan ${s.name} ke ${next.name}?`, 'Naikkan', false))) return;
      busy(b, async () => { await update('students', s.id, patch); Object.assign(s, patch); toast(`🏅 ${s.name} naik ke ${next.name}`); draw(); });
    });
  };
  draw();
}
