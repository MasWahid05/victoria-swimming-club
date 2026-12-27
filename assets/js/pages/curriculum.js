import { S, list, add, update, remove, saveSettings, isAdmin } from '../data.js?v=20261227a';
import { $, $$, esc, ic, paint, toast, modal, confirmDlg, busy, pageHead, empty, uid } from '../ui.js?v=20261227a';
import { byOrder, defaultLevels, isGaya, starOf } from '../logic.js?v=20261227a';
import { syncLanding } from './kelasboard.js?v=20261227a';

export default async function render(root) {
  const [levels, students] = await Promise.all([list('levels'), list('students')]);
  const lv = [...levels].sort(byOrder);
  const admin = isAdmin();
  root.innerHTML = pageHead('Kurikulum per Gaya', 'Setiap tahap dinilai bintang 1–5. Gaya berikutnya terbuka setelah semua tahap bintang 5.', admin ? `<button class="btn pri" id="addL">${ic('plus')} Tambah Gaya</button>` : '') +
    (admin && lv.length && !isGaya(lv) ? `<div class="note" style="margin-bottom:1rem">${ic('waves')}<div style="flex:1"><b>Kurikulum Anda masih memakai level lama.</b><p class="small" style="margin:.3rem 0 .7rem">Ganti ke kurikulum per gaya: Bebas → Punggung → Dada → Kupu-kupu. Kemampuan siswa yang tahapnya sama tetap tercatat, dan kurikulum lama disimpan sebagai cadangan.</p><button class="btn pri sm" id="gy">${ic('refresh-cw')} Pakai kurikulum per gaya</button></div></div>` : '') +
    (lv.length ? `<div class="list">${lv.map(l => {
      const n = students.filter(s => s.levelId === l.id).length;
      return `<details class="card" style="padding:0"><summary class="lvl-card" style="padding:1rem;cursor:pointer;list-style:none"><span class="lvl-num">${esc(l.order)}</span><div class="grow" style="flex:1;min-width:0"><b>${esc(l.name)}</b><div class="muted small">${(l.competencies || []).length} tahap · 🏅 ${esc(l.badge || '-')} · ${n} siswa</div></div>${ic('chevron-down', 'chev')}</summary>
        <div style="padding:0 1rem 1rem"><ol class="small" style="margin:0 0 .8rem;padding-left:1.3rem;display:grid;gap:.2rem">${(l.competencies || []).map(c => `<li>${esc(c.name)}</li>`).join('')}</ol>
        ${admin ? `<div class="row gap"><button class="btn ghost sm" data-e="${l.id}">${ic('pencil')} Edit</button><button class="btn ghost sm" data-d="${l.id}" style="color:var(--bad)">${ic('trash-2')} Hapus</button></div>` : ''}</div></details>`;
    }).join('')}</div>` : `<div class="card">${empty('Belum ada gaya. Tambahkan gaya pertama.', 'graduation-cap')}</div>`);
  const again = () => render(root).then(paint);
  if (!admin) return;
  const gy = $('#gy', root);
  if (gy) gy.onclick = async () => {
    if (!(await confirmDlg(`Ganti ${lv.length} level lama menjadi 4 gaya renang? ${students.length} siswa dan semua kelas dipindahkan otomatis.`, 'Ganti', false))) return;
    busy(gy, async () => { await toGaya(lv, students); toast('Kurikulum per gaya aktif'); again(); });
  };
  $('#addL', root).onclick = () => editLevel(null, lv, again);
  $$('[data-e]', root).forEach(b => b.onclick = () => editLevel(lv.find(l => l.id === b.dataset.e), lv, again));
  $$('[data-d]', root).forEach(b => b.onclick = async () => {
    const l = lv.find(x => x.id === b.dataset.d); const n = students.filter(s => s.levelId === l.id).length;
    if (await confirmDlg(`Hapus ${l.name}?${n ? ` ${n} siswa di gaya ini akan menjadi "belum ada gaya".` : ''}`)) busy(b, async () => { await remove('levels', l.id); toast('Gaya dihapus'); again(); });
  });
}

// Pindah dari level lama ke kurikulum per gaya. Aman diulang bila terputus di tengah jalan.
async function toGaya(cur, students) {
  const olds = cur.filter(l => !l.gaya), made = cur.filter(l => l.gaya);
  if (!(made.length && S.settings.kurikulumLama)) await saveSettings({ kurikulumLama: { at: new Date().toISOString(), levels: olds } });
  // tahap yang namanya sama memakai id lama supaya nilai siswa tidak hilang
  const oldId = {}; olds.forEach(l => (l.competencies || []).forEach(k => { oldId[k.name] = k.id; }));
  const styles = [];
  for (const g of defaultLevels()) {
    const ada = made.find(l => l.name === g.name); if (ada) { styles.push(ada); continue; }
    const data = { ...g, competencies: g.competencies.map(k => ({ id: oldId[k.name] || k.id, name: k.name })) };
    styles.push({ id: await add('levels', data), ...data });
  }
  const gone = new Set(olds.map(l => l.id));
  for (const c of await list('classes')) if (gone.has(c.levelId)) await update('classes', c.id, { levelId: styles[0].id });
  for (const s of students) if (gone.has(s.levelId)) {
    const g = styles.find(l => !l.competencies.every(k => starOf(s, k.id) === 5)) || styles[styles.length - 1];
    await update('students', s.id, { levelId: g.id });
  }
  for (const l of olds) await remove('levels', l.id);
  await syncLanding().catch(e => console.warn(e));
}

function editLevel(l, all, done) {
  const comps = l ? [...(l.competencies || [])] : [{ id: uid(), name: '' }];
  const nextOrder = all.length ? Math.max(...all.map(x => +x.order || 0)) + 1 : 1;
  const m = modal({
    title: l ? 'Edit Gaya' : 'Tambah Gaya', wide: true, body: `<form id="lf" class="form">
    <div class="grid3"><label class="f"><span>Urutan</span><input type="number" name="order" min="1" required value="${esc(l ? l.order : nextOrder)}"></label>
    <label class="f" style="grid-column:span 2"><span>Nama gaya *</span><input name="name" required value="${esc(l ? l.name : '')}" placeholder="Gaya Bebas"></label></div>
    <label class="f"><span>Nama lencana (badge)</span><input name="badge" value="${esc(l ? l.badge : '')}" placeholder="Lencana Gaya Bebas"></label>
    <div><div class="row-between"><span class="f"><span>Tahapan yang dinilai</span></span><button type="button" class="btn soft sm" id="ac">${ic('plus')} Tambah</button></div>
    <div id="cl" class="form" style="margin-top:.5rem"></div></div>
    <p class="muted small">Menghapus tahap juga menghapus bintang siswa pada tahap tersebut.</p></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ls">${ic('check')} Simpan</button>`
  });
  const cl = $('#cl', m.el);
  const draw = () => {
    cl.innerHTML = comps.map((c, i) => `<div class="mat-row"><span>${i + 1}.</span><input data-i="${i}" value="${esc(c.name)}" placeholder="Nama tahap" aria-label="Tahap ${i + 1}"><button type="button" class="icon-btn" data-up="${i}" aria-label="Naikkan">${ic('arrow-up')}</button><button type="button" class="icon-btn" data-rm="${i}" aria-label="Hapus">${ic('x')}</button></div>`).join('');
    paint();
  };
  draw();
  cl.oninput = e => { const i = e.target.dataset.i; if (i != null) comps[i].name = e.target.value; };
  cl.onclick = e => {
    const r = e.target.closest('[data-rm]'), u = e.target.closest('[data-up]');
    if (r) { comps.splice(+r.dataset.rm, 1); draw(); }
    if (u && +u.dataset.up > 0) { const i = +u.dataset.up; [comps[i - 1], comps[i]] = [comps[i], comps[i - 1]]; draw(); }
  };
  $('#ac', m.el).onclick = () => { comps.push({ id: uid(), name: '' }); draw(); const ins = $$('input[data-i]', cl); ins[ins.length - 1].focus(); };
  $('#ls', m.el).onclick = e => {
    const f = $('#lf', m.el); if (!f.reportValidity()) return;
    const data = { order: +f.order.value, name: f.name.value.trim(), badge: f.badge.value.trim(), competencies: comps.filter(c => c.name.trim()).map(c => ({ id: c.id, name: c.name.trim() })) };
    busy(e.currentTarget, async () => { if (l) await update('levels', l.id, data); else await add('levels', { ...data, gaya: !all.length || isGaya(all) }); m.close(); toast('Gaya disimpan'); done(); });
  };
}
