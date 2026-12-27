import { list, get, update } from '../data.js?v=20261227h';
import { $, $$, esc, ic, paint, toast, busy, empty, avatar, bar, stars, DAYS } from '../ui.js?v=20261227h';
import { perBagian, byOrder, levelOf, nextLevel, progress, isReady, promotionPatch, sortName, starOf, starPatch } from '../logic.js?v=20261227h';

// Penilaian bintang di tepi kolam: per tahap (semua siswa) atau per siswa (semua tahap)
export default async function render(root, [classId]) {
  const c = await get('classes', classId);
  if (!c) { root.innerHTML = empty('Kelas tidak ditemukan', 'calendar-x'); return; }
  const [studentsAll, levels] = await Promise.all([list('students', [['classId', '==', classId]]), list('levels')]);
  const students = studentsAll.filter(s => (s.status || 'Aktif') === 'Aktif').sort(sortName);
  const lvOf = s => levelOf(s, levels) || levels.find(l => l.id === c.levelId);
  const styles = [...levels].sort(byOrder).filter(l => l.id === c.levelId || students.some(s => lvOf(s) === l));
  let lvId = styles.some(l => l.id === c.levelId) ? c.levelId : (styles[0] || {}).id;
  let mode = 'comp', compIdx = 0; const open = new Set();

  const draw = () => {
    const lv = levels.find(l => l.id === lvId);
    const comps = (lv && lv.competencies) || [];
    if (compIdx >= comps.length) compIdx = 0;
    const comp = comps[compIdx]; const here = students.filter(s => lvOf(s) === lv);
    const y = window.scrollY;
    root.innerHTML = `<a href="#/schedule" class="small">${ic('arrow-left')} Jadwal</a>
    <div class="page-head" style="margin-top:.5rem"><div><h1>Penilaian Gaya</h1><p class="muted">${esc(c.name)} · ${DAYS[c.day]} ${esc(c.start)} · ${students.length} siswa</p></div></div>
    ${styles.length > 1 ? `<div class="chips" style="margin-bottom:.6rem">${styles.map(l => `<button class="chip ${l.id === lvId ? 'on' : ''}" data-l="${l.id}">${esc(l.name)}</button>`).join('')}</div>` : ''}
    <div class="tabs" role="tablist"><button class="${mode === 'comp' ? 'on' : ''}" data-m="comp">${ic('zap')} Per Tahap (cepat)</button><button class="${mode === 'stud' ? 'on' : ''}" data-m="stud">${ic('user')} Per Siswa</button></div>
    ${!lv || !comp ? `<div class="card">${empty('Kelas ini belum punya gaya. Atur di tombol Status pada Jadwal.', 'graduation-cap')}</div>` : !here.length ? `<div class="card">${empty(students.length ? 'Tidak ada siswa di gaya ini.' : 'Belum ada siswa di kelas ini.', 'users')}</div>` : mode === 'comp' ? `
      <div class="card"><label class="f"><span>Tahap (${compIdx + 1}/${comps.length})</span>
        <div class="row gap" style="flex-wrap:nowrap"><button class="icon-btn" id="pv" aria-label="Sebelumnya" ${compIdx === 0 ? 'disabled' : ''}>${ic('chevron-left')}</button>
        <select id="cp">${perBagian(comps).map(([g, ks]) => { const o = ks.map(k => { const i = comps.indexOf(k); return `<option value="${i}" ${i === compIdx ? 'selected' : ''}>${i + 1}. ${esc(k.name)}</option>`; }).join(''); return g ? `<optgroup label="${esc(g)}">${o}</optgroup>` : o; }).join('')}</select>
        <button class="icon-btn" id="nx" aria-label="Berikutnya" ${compIdx >= comps.length - 1 ? 'disabled' : ''}>${ic('chevron-right')}</button></div></label>
        ${comp.ket ? `<p class="small" style="margin:.7rem 0 0"><b>Bintang 5:</b> ${esc(comp.ket)}</p>` : ''}
        <p class="muted small">1 = baru mencoba · 3 = bisa dengan bantuan · 5 = sudah menguasai. Ketuk bintang yang sama untuk menurunkan.</p>
        ${here.map(s => { const n = starOf(s, comp.id), p = progress(s, lv); return `<div class="star-row ${n === 5 ? 'done' : ''}">${avatar(s.name, 'sm')}<span class="nm">${esc(s.name)}<br><small class="muted">⭐ ${p.stars}/${p.max}${isReady({ ...s, levelId: lv.id }, levels) ? ' · siap gaya berikutnya' : ''}</small></span>${stars(n, `data-s="${s.id}" data-k="${comp.id}"`, s.name)}</div>`; }).join('')}</div>` : `
      <div class="list">${here.map(s => { const p = progress(s, lv); const ready = isReady({ ...s, levelId: lv.id }, levels);
        return `<details class="card" data-d="${s.id}" style="padding:0" ${open.has(s.id) ? 'open' : ''}><summary style="padding:.9rem 1rem;cursor:pointer;list-style:none;display:flex;gap:.8rem;align-items:center">${avatar(s.name)}<div style="flex:1;min-width:0"><b>${esc(s.name)}</b><div class="muted small">⭐ ${p.stars}/${p.max} · ${p.done}/${p.total} tahap</div>${bar(p.pct, p.pct === 100 ? 'ok' : '')}</div>${ready ? `<button class="btn pri sm" data-p="${s.id}">${ic('lock-open')} Buka ${esc(nextLevel({ ...s, levelId: lv.id }, levels).name)}</button>` : ''}</summary>
        <div style="padding:0 1rem 1rem">${perBagian(comps).map(([g, ks]) => (g ? `<p class="sec-title" style="margin:1.1rem 0 .2rem">${esc(g)}</p>` : '') + ks.map(k => { const n = starOf(s, k.id); return `<div class="star-row ${n === 5 ? 'done' : ''}"><span class="nm">${esc(k.name)}</span>${stars(n, `data-s="${s.id}" data-k="${k.id}"`, k.name)}</div>`; }).join('')).join('')}</div></details>`; }).join('')}</div>`}`;
    paint(); bind(); window.scrollTo(0, y);
  };

  const bind = () => {
    $$('[data-m]', root).forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
    $$('[data-l]', root).forEach(b => b.onclick = () => { lvId = b.dataset.l; compIdx = 0; draw(); });
    $$('details[data-d]', root).forEach(d => d.ontoggle = () => d.open ? open.add(d.dataset.d) : open.delete(d.dataset.d));
    const cp = $('#cp', root); if (cp) cp.onchange = () => { compIdx = +cp.value; draw(); };
    const pv = $('#pv', root); if (pv) pv.onclick = () => { compIdx--; draw(); };
    const nx = $('#nx', root); if (nx) nx.onclick = () => { compIdx++; draw(); };
    $$('.stars button', root).forEach(b => b.onclick = async () => {
      const s = students.find(x => x.id === b.dataset.s), k = b.dataset.k, n = +b.dataset.n;
      const before = { skills: s.skills || {}, stars: s.stars || {} }; const patch = starPatch(s, k, n === starOf(s, k) ? n - 1 : n);
      Object.assign(s, patch); draw();
      try { await update('students', s.id, patch); if (n === 5 && isReady({ ...s, levelId: lvId }, levels)) toast(`🎉 ${s.name} bintang 5 di semua tahap — gaya berikutnya bisa dibuka`); }
      catch (e) { Object.assign(s, before); draw(); toast(e.message, 'err'); }
    });
    $$('[data-p]', root).forEach(b => b.onclick = e => {
      e.preventDefault(); const s = students.find(x => x.id === b.dataset.p);
      busy(b, async () => { const { patch, next } = promotionPatch({ ...s, levelId: lvId }, levels); await update('students', s.id, patch); Object.assign(s, patch); if (!styles.includes(next)) { styles.push(next); styles.sort(byOrder); } toast(`🏅 ${s.name} mulai belajar ${next.name}`); draw(); });
    });
  };
  draw();
}
