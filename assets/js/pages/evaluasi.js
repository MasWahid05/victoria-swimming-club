// EVALUASI SIKLUS — diisi sekali setelah absen semua pertemuan lengkap: materi → bintang.
// Hasilnya mengisi Laporan Management, Raport, dan paspor siswa.
import { S, list, get, update } from '../data.js?v=20261230b';
import { $, $$, esc, ic, paint, toast, busy, empty, confirmDlg, stars, tglP } from '../ui.js?v=20261230b';
import { tampilOrtu, cyclesOf, evalOf, perBagian, byOrder, levelOf, isReady, starOf, starPatch } from '../logic.js?v=20261230b';
import { cycleStudents, statusOf, unduhDokumen } from './dokumen.js?v=20261230b';

// opt dari tabel siklus (lihat sesi.js); alamat lama #/evaluasi/… dialihkan ke tabel
export default async function render(root, [classId, k0], opt = {}) {
  const c = await get('classes', classId);
  if (!c) { root.innerHTML = empty('Kelas tidak ditemukan', 'calendar-x'); return; }
  const [students, levels, att, reps] = await Promise.all([list('students'), list('levels'), list('attendance', [['classId', '==', classId]]), list('reports', [['classId', '==', classId]])]);
  const cys = cyclesOf(c, reps), cy = cys.find(x => x.k === +k0) || cys.find(x => x.done && !x.siap) || cys[cys.length - 1];
  if (!opt.pindah) { history.replaceState(null, '', cy && cy.done ? `#/schedule/siklus/${cy.k}/${classId}/evaluasi` : `#/sesi/${classId}`); return dispatchEvent(new HashChangeEvent('hashchange')); }
  let ubah = false; opt.kotor = () => ubah;
  if (!cy || !cy.done) {
    root.innerHTML = `<div class="card">${empty(`Evaluasi ${c.name} terbuka setelah absen semua pertemuan terisi${cy ? ` (baru ${cy.reps.length} dari ${cy.per})` : ''}.`, 'lock')}</div>`;
    paint(); return;
  }
  const key = `${c.id}_${cy.k}`, lama = s => (s.evals || {})[key] || {};
  const semua = cycleStudents(c, cy, att, students), hadir = s => cy.reps.filter(r => statusOf(s.id, r, att) === 'H').length;
  const studs = semua.filter(hadir), absenTerus = semua.filter(s => !hadir(s));
  const lv = levels.find(l => l.id === c.levelId) || null, lvOf = s => levelOf(s, levels) || lv;
  // tahap milik gaya siswa sekarang, atau yang sudah dinilai di siklus ini (bila siswa sudah naik gaya)
  const punya = (s, k) => lama(s)[k.id] != null || !!(lvOf(s) && (lvOf(s).competencies || []).some(x => x.id === k.id));
  const styles = [...levels].sort(byOrder).filter(l => l === lv || studs.some(s => (l.competencies || []).some(k => punya(s, k))));
  const comps = styles.flatMap(l => l.competencies || []);
  const mats = new Set(cy.mats.filter(m => comps.some(k => k.name === m)));
  let extra = cy.mats.filter(m => !comps.some(k => k.name === m)).join('\n');
  const buka = new Set(); styles.forEach(l => perBagian(l.competencies).forEach(([g, ks]) => { if (ks.some(k => mats.has(k.name))) buka.add(l.id + '|' + g); }));
  const nilai = {}; // sid -> { tahap: bintang } yang diubah di layar ini
  const cur = (s, k) => (nilai[s.id] || {})[k] ?? lama(s)[k] ?? starOf(s, k);

  const draw = () => {
    const pilih = comps.filter(k => mats.has(k.name));
    root.innerHTML = `<div class="sik-kepala"><div><h2>Evaluasi siklus ${cy.k} · ${tglP(cy.from)} – ${tglP(cy.until)}</h2>${cy.ev ? `<span class="badge ok">${ic('check')} Sudah tersimpan, bisa diedit</span>` : ''}</div><button type="button" class="icon-btn" id="tt" aria-label="Tutup">${ic('x')}</button></div>
    ${opt.info && !ubah ? `<div class="note ok" style="margin-bottom:.8rem">${ic('circle-check')}<div style="flex:1"><b>Evaluasi siklus ${cy.k} tersimpan.</b> ${tampilOrtu(c, cy.k) ? 'Raport tampil di akun orang tua.' : `Raport belum tampil di akun orang tua, centang siklus ini di <a href="#/dokumen/raport/${c.id}/${cy.k}"><b>Raport Siswa</b></a>.`}${opt.info.siap.length ? ` <b>${opt.info.siap.map(esc).join(', ')}</b> sudah bintang 5 di semua tahap; buka paspor siswa untuk membuka gaya berikutnya.` : ''}
      <div class="row gap" style="margin-top:.6rem"><button type="button" class="btn pri sm" data-un="laporan">${ic('file-down')} Laporan management</button><button type="button" class="btn ghost sm" data-un="raport">${ic('file-down')} Raport semua siswa</button><a class="btn ghost sm" href="#/dokumen/raport/${c.id}/${cy.k}">${ic('send')} Kirim raport ke orang tua</a></div></div></div>` : ''}

    <section class="card sec"><h2>Absen ${cy.per} pertemuan ${ic('circle-check')}</h2>
      ${semua.map(s => `<div class="row-between small" style="padding:.3rem 0"><span>${esc(s.name)}</span><b>${hadir(s)}/${cy.reps.length} hadir</b></div>`).join('')}
      <div class="row gap" style="margin-top:.5rem">${cy.reps.map((r, i) => `<button type="button" class="btn ghost sm" data-ke="${r.date}">${ic('pencil')} Pertemuan ${i + 1}${(r.photos || []).length ? '' : ' (tanpa foto)'}</button>`).join('')}</div></section>

    <section class="card sec"><h2><span class="num">1</span> Materi yang diajarkan siklus ini</h2>
      ${comps.length ? `<p class="muted small">Buka bagiannya, lalu ketuk semua gerakan yang dilatih selama ${cy.per} pertemuan.</p>${styles.map(l => `${styles.length > 1 ? `<p class="sec-title" style="margin:.8rem 0 .4rem">${esc(l.name)}</p>` : ''}${perBagian(l.competencies).map(([g, ks]) => { const chips = `<div class="chipset">${ks.map(k => `<button type="button" class="${mats.has(k.name) ? 'on' : ''}" data-m="${esc(k.name)}" title="${esc(k.ket || '')}">${mats.has(k.name) ? '✓ ' : ''}${esc(k.name)}</button>`).join('')}</div>`; const n = ks.filter(k => mats.has(k.name)).length, id = l.id + '|' + g; return g ? `<details class="bag" data-bag="${esc(id)}" ${buka.has(id) ? 'open' : ''}><summary><b>${esc(g)}</b>${n ? `<span class="badge pri">${n} dipilih</span>` : `<span class="muted small">${ks.length} tahap</span>`}${ic('chevron-down', 'chev')}</summary>${chips}</details>` : chips; }).join('')}`).join('')}`
        : `<p class="muted small">Kelas ini belum punya gaya, tulis materi manual di bawah.</p>`}
      <label class="f" style="margin-top:.8rem"><span>Materi lain (satu per baris)</span><textarea id="extra" rows="2" placeholder="Pemanasan, permainan air, …">${esc(extra)}</textarea></label></section>

    <section class="card sec"><h2><span class="num">2</span> Beri bintang</h2>
      ${!pilih.length ? `<p class="muted">Pilih materi di langkah 1 dulu, lalu beri bintang 1–5 untuk tiap siswa.</p>`
        : `<p class="muted small">1 = baru mencoba · 3 = bisa dengan bantuan · 5 = sudah menguasai. Ketuk bintang yang sama untuk menurunkan.</p><div class="stack">${pilih.map(k => `<div><b class="small">${esc(k.name)}</b>${k.ket ? `<div class="muted small">⭐5: ${esc(k.ket)}</div>` : ''}${studs.filter(s => punya(s, k)).map(s => { const n = cur(s, k.id);
          return `<div class="star-row ${n === 5 ? 'done' : ''}"><span class="nm">${esc(s.name)}</span>${stars(n, `data-p="${s.id}" data-k="${k.id}"`, `${s.name} ${k.name}`)}</div>`; }).join('') || '<p class="muted small">Tidak ada siswa yang sedang belajar tahap ini</p>'}</div>`).join('')}</div>`}
      ${absenTerus.length ? `<p class="muted small" style="margin-bottom:0">Tidak dinilai karena tidak pernah hadir di siklus ini: ${esc(absenTerus.map(s => s.name).join(', '))}</p>` : ''}</section>

    <div class="savebar"><button class="btn pri" id="sv">${ic('check')} Simpan Evaluasi Siklus ${cy.k}</button></div>`;
    paint(); bind();
  };
  const ulang = () => { const y = window.scrollY; draw(); window.scrollTo(0, y); };
  const bind = () => {
    $('#tt', root).onclick = opt.tutup; $$('[data-ke]', root).forEach(b => b.onclick = () => opt.pindah(b.dataset.ke));
    $$('[data-un]', root).forEach(b => b.onclick = () => busy(b, () => unduhDokumen(b.dataset.un, c.id, cy.k)));
    $$('details[data-bag]', root).forEach(x => x.ontoggle = () => x.open ? buka.add(x.dataset.bag) : buka.delete(x.dataset.bag));
    $$('[data-m]', root).forEach(b => b.onclick = () => { const m = b.dataset.m; mats.has(m) ? mats.delete(m) : mats.add(m); ubah = true; ulang(); });
    $$('[data-p]', root).forEach(b => b.onclick = () => { const s = studs.find(x => x.id === b.dataset.p), k = b.dataset.k, n = +b.dataset.n; (nilai[s.id] ??= {})[k] = n === cur(s, k) ? n - 1 : n; ubah = true; ulang(); });
    $('#extra', root).oninput = e => { extra = e.target.value; ubah = true; };
    $('#sv', root).onclick = e => save(e.currentTarget);
  };

  async function save(btn) {
    const pilih = comps.filter(k => mats.has(k.name)), lain = extra.split('\n').map(x => x.trim()).filter(Boolean);
    if (!pilih.length && !lain.length) return toast('Pilih materi yang diajarkan dulu', 'err');
    if (studs.some(s => pilih.some(k => punya(s, k) && !cur(s, k.id))) && !(await confirmDlg('Bintang sebagian siswa masih kosong. Tetap simpan? (Bisa dilengkapi nanti)', 'Tetap simpan', false))) return;
    await busy(btn, async () => {
      for (const s of studs) {
        const punyaku = pilih.filter(k => punya(s, k));
        const evals = { ...(s.evals || {}), [key]: Object.fromEntries(punyaku.map(k => [k.id, cur(s, k.id)])) };
        // bintang baru masuk paspor, kecuali tahap itu sudah dinilai lagi di siklus sesudahnya
        const sesudah = k => Object.entries(s.evals || {}).some(([q, e]) => q.startsWith(c.id + '_') && +q.slice(c.id.length + 1) > cy.k && e[k] != null);
        let p = { skills: s.skills, stars: s.stars, starAt: s.starAt }, ada = false;
        punyaku.forEach(k => { const n = (nilai[s.id] || {})[k.id]; if (n != null && n !== starOf(s, k.id) && !sesudah(k.id)) { p = starPatch(p, k.id, n, cy.until); ada = true; } });
        const patch = { evals, ...(ada ? p : {}) }; await update('students', s.id, patch); Object.assign(s, patch);
      }
      // terakhir: tanda evaluasi di kelas → dokumen & raport terbuka
      const evals = { ...(c.evals || {}), ['s' + cy.k]: { ...(evalOf(c, cy.k) || {}), materials: [...pilih.map(k => k.name), ...lain], at: new Date().toISOString(), by: S.profile.name } };
      await update('classes', c.id, { evals }); c.evals = evals;
      toast(`Evaluasi siklus ${cy.k} tersimpan`); ubah = false; await opt.tersimpan('evaluasi', { siap: studs.filter(s => { const l = lvOf(s); return l && isReady({ ...s, levelId: l.id }, levels); }).map(s => s.name) });
    });
  }

  draw();
}
