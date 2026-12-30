// RAPORT ORANG TUA — raport perkembangan anak per siklus: lihat di layar + unduh PDF.
// Orang tua: hanya anaknya sendiri & siklus yang dicentang admin.
// Admin/pelatih: tampilan yang sama untuk semua siswa, satu per satu, termasuk siklus yang belum ditampilkan (diberi tanda).
import { S, list, get, isStaff } from '../data.js?v=20261230f';
import { $, esc, ic, paint, busy, toast, pageHead, empty, sel, tglS, avatar, bar, stars } from '../ui.js?v=20261230f';
import { tampilOrtu, sortName, namaPelatih, perBagian, starOf, cyclesOf } from '../logic.js?v=20261230f';
import { perpanjangan, periode, raportData, pdfRaport, noteText, ST_LABEL } from './dokumen.js?v=20261230f';

const TONE = { H: 'ok', S: 'warn', I: 'warn', A: 'bad' };

export default async function render(root, [kid0, siklus0]) {
  const staf = isStaff(), cids = staf ? [] : (S.profile.classIds || []).slice(0, 30);
  const [kidsRaw, levels, classes, att, reports] = await Promise.all([
    staf ? list('students') : Promise.all((S.profile.studentIds || []).map(id => get('students', id).catch(() => null))),
    list('levels'), list('classes'),
    staf ? list('attendance') : cids.length ? list('attendance', [['classId', 'in', cids]]) : [],
    staf ? list('reports') : cids.length ? list('reports', [['classId', 'in', cids]]) : []
  ]);
  const kids = kidsRaw.filter(Boolean); if (staf) kids.sort(sortName);
  const head = staf ? pageHead('Lihat Raport Siswa', 'Tampilan raport seperti yang dilihat orang tua. Pilih siswa atau tekan panah untuk melihat satu per satu.') : pageHead('Raport Anak', 'Hasil belajar renang per siklus — bisa dilihat di sini atau diunduh sebagai PDF.');
  if (!kids.length) { root.innerHTML = head + `<div class="card">${empty(staf ? 'Belum ada siswa' : 'Akun Anda belum terhubung dengan data siswa. Hubungi admin atau pelatih.', 'link')}</div>`; return; }
  const ctx = { levels, classes, att, reports };

  // siklus lengkap yang mencatat anak ini DAN dicentang admin (Dokumen → Raport Siswa), terbaru di atas
  const cyclesFor = s => classes.filter(c => staf || cids.includes(c.id)).flatMap(c => cyclesOf(c, reports).map(cy => ({ c, cy })))
    .filter(({ c, cy }) => cy.siap && (staf || tampilOrtu(c, cy.k)) && raportData(s, c, cy, ctx).st.some(x => x.v))
    .sort((a, b) => b.cy.until.localeCompare(a.cy.until));

  const st = { kid: kids.some(k => k.id === kid0) ? kid0 : kids[0].id, i: 0 };
  if (staf && siklus0) st.i = Math.max(0, cyclesFor(kids.find(k => k.id === st.kid)).findIndex(x => `${x.c.id}_${x.cy.k}` === siklus0));
  root.innerHTML = head + `<div class="card form grid2" id="rf"></div><div id="ro" style="margin-top:1rem"></div>`;

  const draw = () => {
    const s = kids.find(k => k.id === st.kid); const cys = cyclesFor(s); const cur = cys[st.i];
    const label = ({ c, cy }) => `Siklus ${cy.k} · ${tglS(cy.from)} – ${tglS(cy.until)}${staf || cids.length > 1 ? ' · ' + c.name : ''}${staf && !tampilOrtu(c, cy.k) ? ' · belum tampil' : ''}`;
    $('#rf', root).innerHTML = `<label class="f"><span>${staf ? 'Siswa' : 'Anak'}</span>${sel('k', kids.map(k => [k.id, k.name]), st.kid, 'id="rk"')}</label>
      <label class="f"><span>Siklus</span><select id="rc" ${cys.length ? '' : 'disabled'}>${cys.map((x, i) => `<option value="${i}" ${i === st.i ? 'selected' : ''}>${esc(label(x))}</option>`).join('') || '<option>Belum ada</option>'}</select></label>${staf ? `<div class="row-between full"><button type="button" class="btn ghost sm" data-geser="-1">${ic('chevron-left')} Sebelumnya</button><span class="muted small">${kids.indexOf(s) + 1} dari ${kids.length} siswa</span><button type="button" class="btn ghost sm" data-geser="1">Berikutnya ${ic('chevron-right')}</button></div>` : ''}`;
    root.querySelectorAll('[data-geser]').forEach(b => b.onclick = () => { st.kid = kids[(kids.indexOf(s) + +b.dataset.geser + kids.length) % kids.length].id; st.i = 0; draw(); });
    $('#rk', root).onchange = e => { st.kid = e.target.value; st.i = 0; draw(); };
    $('#rc', root).onchange = e => { st.i = +e.target.value; draw(); };
    const out = $('#ro', root);
    const kc = classes.find(c => c.id === s.classId), run = kc && cyclesOf(kc, reports).pop();
    const jalan = run && !run.siap ? run.done ? `<div class="note" style="margin-bottom:1rem">${ic('hourglass')}<div>Siklus ${run.k} sudah selesai (${run.per} pertemuan). Raportnya terbit setelah pelatih mengisi evaluasi.</div></div>` : `<div class="note" style="margin-bottom:1rem">${ic('lock')}<div>Siklus ${run.k} sedang berjalan: <b>${run.reps.length} dari ${run.per} pertemuan</b>. Raportnya terbit setelah siklus lengkap dan dievaluasi pelatih.</div></div>` : '';
    const siapkan = staf ? cur ? tampilOrtu(cur.c, cur.cy.k) ? `<div class="note ok" style="margin-bottom:1rem">${ic('eye')}<div>Raport ini <b>sudah tampil</b> di akun orang tua.</div></div>` : `<div class="note" style="margin-bottom:1rem">${ic('eye-off')}<div>Raport ini <b>belum tampil</b> di akun orang tua. Centang siklus ${cur.cy.k} · ${esc(cur.c.name)} di <a href="#/dokumen/raport"><b>Dokumen → Raport Siswa</b></a>.</div></div>` : '' : run && run.siap && !tampilOrtu(kc, run.k) && raportData(s, kc, run, ctx).st.some(x => x.v) ? `<div class="note" style="margin-bottom:1rem">${ic('hourglass')}<div>Raport siklus ${run.k} sedang disiapkan pelatih dan belum diterbitkan.</div></div>` : '';
    if (!cur) { out.innerHTML = jalan || siapkan || `<div class="card">${empty(`Raport ${s.name} terbit setelah satu siklus latihan selesai, dievaluasi, dan diterbitkan pelatih.`, 'graduation-cap')}</div>`; paint(); return; }
    const { c, cy } = cur; const d = raportData(s, c, cy, ctx); const isNew = id => d.newSkills.some(k => k.id === id);
    const baris = k => `<div class="star-row ${k.n === 5 ? 'done' : ''}"><span class="nm">${esc(k.name)}${isNew(k.id) ? ' <span class="badge pri">Baru</span>' : ''}</span>${stars(k.n)}</div>`;
    const [pa, uang, pz] = perpanjangan(s, cy);
    out.innerHTML = `${jalan}${siapkan}<div class="card">
      <div class="row gap">${avatar(s.name, 'lg')}<div style="flex:1;min-width:160px"><h2 style="margin:0">${esc(s.name)}</h2><div class="muted small">Laporan Siklus & Evaluasi Siswa · Siklus ke-${cy.k}</div></div>
        <button class="btn pri" id="dl">${ic('file-down')} Unduh PDF</button></div>
      <div class="kv" style="margin-top:1rem"><div><small>Periode</small><b>${esc(periode(cy))}</b></div><div><small>Kehadiran</small><b>${d.nH} dari ${cy.reps.length} sesi (${d.pct}%)</b></div><div><small>Gaya</small><b>${esc(d.lv ? d.lv.name : 'Belum ditetapkan')}</b></div><div><small>Bintang gaya ini</small><b>⭐ ${d.starSum}/${d.starMax}</b></div><div><small>Kelas</small><b>${esc(c.name)}</b></div><div><small>Pelatih</small><b>${esc(namaPelatih(c.coach))}</b></div>${d.doneStyles.length ? `<div><small>Gaya yang sudah lulus</small><b>🏅 ${esc(d.doneStyles.join(', '))}</b></div>` : ''}</div>
    </div>
    <div class="card" style="margin-top:1rem"><h2>Evaluasi Kemampuan</h2><p class="muted small">${d.latih.length} kemampuan dilatih pada siklus ini. 1 = baru mencoba, 3 = bisa dengan bantuan, 5 = sudah menguasai.</p>${d.latih.map(baris).join('') || '<p class="muted small">Belum ada kemampuan yang dinilai.</p>'}</div>
    <div class="cols even" style="margin-top:1rem">
      <div class="card"><h2>Rekap Kehadiran</h2><div class="list">${d.st.map((x, i) => `<div class="row-between small"><span>Sesi ${i + 1} · ${tglS(x.r.date)}</span><span class="badge ${TONE[x.v] || ''}">${ST_LABEL[x.v] || 'Belum dicatat'}</span></div>`).join('')}</div></div>
      <div class="card"><h2>Evaluasi Pelatih</h2><p style="margin:0">“${esc(noteText(s, c, cy, d))}”</p></div>
    </div>
    ${st.i === 0 && (!run || (run.done && run.k === cy.k)) ? `<div class="note" style="margin-top:1rem;background:var(--warn-s)">${ic('pin')}<div><b>Perpanjangan siklus</b><p class="small" style="margin:.3rem 0 0">${esc(pa)}<b>${esc(uang)}</b>${esc(pz)}</p></div></div>` : ''}
    ${d.lv ? `<details class="card" style="margin-top:1rem"><summary style="cursor:pointer;font-weight:700">Semua tahap ${esc(d.lv.name)} (${d.lvDone}/${d.lvComp.length} dikuasai)</summary><div style="margin-top:.8rem">${bar(d.starMax ? Math.floor(d.starSum / d.starMax * 100) : 0)}
      ${perBagian(d.lvComp).map(([g, ks]) => `${g ? `<p class="sec-title" style="margin:1.1rem 0 .2rem">${esc(g)}</p>` : ''}${ks.map(k => baris({ ...k, n: starOf(s, k.id) })).join('')}`).join('')}</div>
      <p class="muted small" style="margin-bottom:0">Gaya berikutnya terbuka setelah semua tahap mencapai bintang 5.</p></details>` : ''}`;
    $('#dl', out).onclick = e => busy(e.currentTarget, () => pdfRaport([s], c, cy, ctx, x => noteText(x, c, cy, d)));
    paint();
  };
  draw();
}
