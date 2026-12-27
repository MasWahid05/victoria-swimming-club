// RAPORT ORANG TUA — raport perkembangan anak per siklus: lihat di layar + unduh PDF.
// Hanya membaca data yang memang boleh dibaca akun orang tua (anaknya sendiri & kelas anaknya).
import { S, list, get } from '../data.js?v=20261227a';
import { $, esc, ic, paint, busy, toast, pageHead, empty, sel, tglS, DAYS, avatar, bar, stars } from '../ui.js?v=20261227a';
import { starOf, cyclesOf } from '../logic.js?v=20261227a';
import { raportData, pdfRaport, noteText, ST_LABEL } from './dokumen.js?v=20261227a';

const TONE = { H: 'ok', S: 'warn', I: 'warn', A: 'bad' };

export default async function render(root, [kid0]) {
  const cids = (S.profile.classIds || []).slice(0, 30);
  const [kidsRaw, levels, classes, att, reports] = await Promise.all([
    Promise.all((S.profile.studentIds || []).map(id => get('students', id).catch(() => null))),
    list('levels'), list('classes'),
    cids.length ? list('attendance', [['classId', 'in', cids]]) : [],
    cids.length ? list('reports', [['classId', 'in', cids]]) : []
  ]);
  const kids = kidsRaw.filter(Boolean);
  const head = pageHead('Raport Anak', 'Hasil belajar renang per siklus — bisa dilihat di sini atau diunduh sebagai PDF.');
  if (!kids.length) { root.innerHTML = head + `<div class="card">${empty('Akun Anda belum terhubung dengan data siswa. Hubungi admin atau pelatih.', 'link')}</div>`; return; }
  const ctx = { levels, classes, att, reports };

  // siklus lengkap yang mencatat anak ini, terbaru di atas (raport terbit setelah siklus lengkap)
  const cyclesFor = s => classes.filter(c => cids.includes(c.id)).flatMap(c => cyclesOf(c, reports).map(cy => ({ c, cy })))
    .filter(({ c, cy }) => cy.done && raportData(s, c, cy, ctx).st.some(x => x.v))
    .sort((a, b) => b.cy.until.localeCompare(a.cy.until));

  const st = { kid: kids.some(k => k.id === kid0) ? kid0 : kids[0].id, i: 0 };
  root.innerHTML = head + `<div class="card form grid2" id="rf"></div><div id="ro" style="margin-top:1rem"></div>`;

  const draw = () => {
    const s = kids.find(k => k.id === st.kid); const cys = cyclesFor(s); const cur = cys[st.i];
    const label = ({ c, cy }) => `Siklus ${cy.k} · ${tglS(cy.from)} – ${tglS(cy.until)}${cids.length > 1 ? ' · ' + c.name : ''}`;
    $('#rf', root).innerHTML = `<label class="f"><span>Anak</span>${sel('k', kids.map(k => [k.id, k.name]), st.kid, 'id="rk"')}</label>
      <label class="f"><span>Siklus</span><select id="rc" ${cys.length ? '' : 'disabled'}>${cys.map((x, i) => `<option value="${i}" ${i === st.i ? 'selected' : ''}>${esc(label(x))}</option>`).join('') || '<option>Belum ada</option>'}</select></label>`;
    $('#rk', root).onchange = e => { st.kid = e.target.value; st.i = 0; draw(); };
    $('#rc', root).onchange = e => { st.i = +e.target.value; draw(); };
    const out = $('#ro', root);
    const kc = classes.find(c => c.id === s.classId), run = kc && cyclesOf(kc, reports).pop();
    const jalan = run && !run.done ? `<div class="note" style="margin-bottom:1rem">${ic('lock')}<div>Siklus ${run.k} sedang berjalan: <b>${run.reps.length} dari ${run.per} pertemuan</b>. Raportnya terbit otomatis setelah lengkap.</div></div>` : '';
    if (!cur) { out.innerHTML = jalan || `<div class="card">${empty(`Raport ${s.name} terbit setelah satu siklus latihan (4 pertemuan) lengkap.`, 'graduation-cap')}</div>`; paint(); return; }
    const { c, cy } = cur; const d = raportData(s, c, cy, ctx); const isNew = id => d.newSkills.some(k => k.id === id);
    out.innerHTML = `${jalan}<div class="card">
      <div class="row gap">${avatar(s.name, 'lg')}<div style="flex:1;min-width:160px"><h2 style="margin:0">${esc(s.name)}</h2><div class="muted small">${esc(c.name)} · ${DAYS[c.day]} ${esc(c.start)}–${esc(c.end)}${c.coach ? ` · ${esc(c.coach)}` : ''}</div></div>
        <button class="btn pri" id="dl">${ic('file-down')} Unduh PDF</button></div>
      <div class="kv" style="margin-top:1rem"><div><small>Kehadiran</small><b>${d.nH}/${cy.reps.length} sesi (${d.pct}%)</b></div><div><small>Sedang belajar</small><b>${esc(d.lv ? d.lv.name : 'Belum ditetapkan')}</b></div><div><small>Bintang</small><b>⭐ ${d.starSum}/${d.starMax}</b></div><div><small>Tahap baru dikuasai</small><b>${d.newSkills.length}</b></div>${d.doneStyles.length ? `<div><small>Gaya yang sudah lulus</small><b>🏅 ${esc(d.doneStyles.join(', '))}</b></div>` : ''}</div>
    </div>
    <div class="cols even" style="margin-top:1rem">
      <div class="card"><h2>Kehadiran</h2><div class="list">${d.st.map((x, i) => `<div class="row-between small"><span>Sesi ${i + 1} · ${tglS(x.r.date)}</span><span class="badge ${TONE[x.v] || ''}">${ST_LABEL[x.v] || 'Belum dicatat'}</span></div>`).join('')}</div></div>
      <div class="card"><h2>Catatan Pelatih</h2><p style="margin:0">${esc(noteText(s, c, cy, d))}</p>
        <h2 style="margin-top:1.2rem">Materi yang Dipelajari</h2>${d.mats.length ? `<ol class="small" style="margin:0;padding-left:1.2rem">${d.mats.map(m => `<li>${esc(m)}</li>`).join('')}</ol>` : '<p class="muted small">Belum ada materi tercatat.</p>'}</div>
    </div>
    ${d.lv ? `<div class="card" style="margin-top:1rem"><div class="card-h"><h2>${esc(d.lv.name)}</h2><span class="muted small">Nilai terkini · ${d.lvDone}/${d.lvComp.length} tahap dikuasai</span></div>${bar(d.starMax ? Math.floor(d.starSum / d.starMax * 100) : 0)}
      <div class="comp-list" style="margin-top:.8rem">${d.lvComp.map(k => { const ok = (s.skills || {})[k.id]; return `<div class="comp ${ok ? 'done' : ''}">${ic(ok ? 'circle-check' : 'circle')}<span style="flex:1">${esc(k.name)}</span>${isNew(k.id) ? '<span class="badge pri">Baru</span>' : ''}${stars(starOf(s, k.id))}</div>`; }).join('')}</div>
      <p class="muted small" style="margin-bottom:0">Gaya berikutnya terbuka setelah semua tahap mencapai bintang 5.</p></div>` : ''}`;
    $('#dl', out).onclick = e => busy(e.currentTarget, () => pdfRaport([s], c, cy, ctx, x => noteText(x, c, cy, d)));
    paint();
  };
  draw();
}
