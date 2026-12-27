// MULAI SESI — satu layar untuk satu latihan: absen → materi → penilaian → foto → laporan WA
import { S, list, get, add, set, update } from '../data.js?v=20261227d';
import { $, $$, esc, ic, paint, toast, busy, empty, avatar, tgl, ymd, DAYS, compressImage, copyText, confirmDlg, modal, waLink, stars, tglP } from '../ui.js?v=20261227d';
import { cycleState, perBagian, byOrder, sortName, levelOf, isReady, starOf, starPatch } from '../logic.js?v=20261227d';
import { gantiHari, gantiInfo } from './gantihari.js?v=20261227d';
import { newPdf, pdfHead, pdfTable, savePdf, imgFmt } from '../export.js?v=20261227d';

export const reportText = r => {
  const L = [`*LAPORAN LATIHAN — ${String(S.settings.name || '').toUpperCase()}*`, `${r.className} · ${r.label || tgl(r.date)}`, '', `*Kehadiran (${(r.present || []).length} siswa)*`];
  (r.present || []).forEach((n, i) => L.push(`${i + 1}. ${n} ✅`));
  if ((r.absent || []).length) L.push(`Tidak hadir: ${r.absent.join(', ')}`);
  if (r.trial) L.push(`Siswa trial: ${r.trial}`);
  L.push('', '*Materi latihan*'); (r.materials || []).forEach((m, i) => L.push(`${i + 1}. ${m}`)); if (!(r.materials || []).length) L.push('-');
  if ((r.achievements || []).length) { L.push('', '*⭐ Kemampuan baru dikuasai*'); r.achievements.forEach(a => L.push(`• ${a}`)); }
  if (r.closing) L.push('', r.closing);
  return L.join('\n');
};

export default async function render(root, [classId, dateParam]) {
  const c = await get('classes', classId);
  if (!c) { root.innerHTML = empty('Kelas tidak ditemukan', 'calendar-x'); return; }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(dateParam || '') ? dateParam : ymd();
  const [all, levels, attDoc, reps] = await Promise.all([
    list('students', [['classId', '==', classId]]), list('levels'),
    get('attendance', `${classId}_${date}`).catch(() => null), list('reports', [['classId', '==', classId]])
  ]);
  const studs = all.filter(s => (s.status || 'Aktif') === 'Aktif').sort(sortName);
  const old = reps.find(r => r.date === date);
  const lv = levels.find(l => l.id === c.levelId) || null;
  const lvOf = s => levelOf(s, levels) || lv;
  // hanya tanggal pertemuan yang ditetapkan di Jadwal yang bisa diisi
  const st = cycleState(c, reps);
  if (!old && !st.slots.some(t => t.date === date && !t.r)) { history.replaceState(null, '', `#/sesi/${classId}/${st.next.date}`); return render(root, [classId, st.next.date]); }
  const cy = st.cys.find(x => x.slots.some(t => t.date === date)), slot = cy.slots.find(t => t.date === date);
  const terisi = cy.slots.filter(t => t.r).length + (old ? 0 : 1), pos = { n: slot.n, cy: { k: cy.k, per: cy.per, done: terisi >= cy.per } };
  const nanti = !old && date > ymd(); // belum waktunya
  // state
  const att = {}; studs.forEach(s => att[s.id] = (attDoc && attDoc.records[s.id]) || 'H');
  // gaya yang dilatih di kelas ini = gaya kelas + gaya tiap siswa (bisa berbeda-beda)
  const styles = [...levels].sort(byOrder).filter(l => l === lv || studs.some(s => lvOf(s) === l));
  const comps = styles.flatMap(l => l.competencies || []);
  const mats = new Set((old && old.materials || []).filter(m => comps.some(k => k.name === m)));
  let extra = old ? (old.materials || []).filter(m => !comps.some(k => k.name === m)).join('\n') : '';
  const buka = new Set(); // bagian materi yang sedang dibuka
  styles.forEach(l => perBagian(l.competencies).forEach(([g, ks]) => { if (ks.some(k => mats.has(k.name))) buka.add(l.id + '|' + g); }));
  const nilai = {}; // sid -> { compId: bintang }
  const cur = (s, k) => (nilai[s.id] && nilai[s.id][k] !== undefined) ? nilai[s.id][k] : starOf(s, k);
  let photos = old ? [...(old.photos || [])] : [];
  let trial = old ? old.trial || '' : '';
  let closing = old ? old.closing : (S.settings.dailyClosing || '');

  const count = () => Object.values(att).filter(v => v === 'H').length;
  const draw = () => {
    const selComps = comps.filter(k => mats.has(k.name));
    const present = studs.filter(s => att[s.id] === 'H');
    root.innerHTML = `<a href="#/dashboard" class="small">${ic('arrow-left')} Beranda</a>
    <div class="page-head" style="margin-top:.4rem"><div><h1>${esc(c.name)}</h1><p class="muted"><b>Siklus ${pos.cy.k} · Pertemuan ${pos.n} dari ${pos.cy.per}</b> · ${tgl(date)}, ${esc(c.start)}–${esc(c.end)}</p></div>${old ? `<span class="badge ok">${ic('check')} Laporan sudah tersimpan — Anda sedang mengedit</span>` : ''}</div>
    <div class="card" style="padding:.8rem;margin-bottom:.8rem"><div class="row-between small"><b>Tanggal siklus ${cy.k}</b>${slot.r || slot.i === undefined ? '' : `<button type="button" class="btn soft sm" id="gs">${ic('repeat')} Ganti hari</button>`}</div>
      <div class="cyc pilih" style="margin-top:.5rem">${cy.slots.map(t => `<button type="button" data-tg="${t.date}" class="${t.r ? 'on' : ''} ${t === slot ? 'ini' : ''}" ${!t.r && t.date > ymd() && t !== st.next ? 'disabled' : ''} aria-pressed="${t === slot}"><small>${t.r ? '✓ ' : ''}Pertemuan ${t.n}</small>${tglP(t.date)}</button>`).join('')}</div></div>
    ${nanti ? `<div class="note" style="margin-bottom:.8rem">${ic('calendar-clock')}<div>Pertemuan ${slot.n} dijadwalkan <b>${tgl(date)}</b>. Laporannya bisa disimpan mulai hari itu. Kalau tidak bisa melatih hari itu, tekan <b>Ganti hari</b>.</div></div>` : ''}
    ${gantiInfo(c, date) ? `<div class="note" style="margin-bottom:.8rem">${ic('repeat')}<div>Hari pengganti dari <b>${tgl(gantiInfo(c, date).dari)}</b>${gantiInfo(c, date).alasan ? ` (${esc(gantiInfo(c, date).alasan)})` : ''}.</div></div>` : ''}
    <nav class="stepper" aria-label="Langkah"><a href="javascript:void 0" data-go="s1" class="done"><b>1</b>Absen ${count()}/${studs.length}</a><a href="javascript:void 0" data-go="s2" class="${mats.size || extra.trim() ? 'done' : ''}"><b>2</b>Materi</a><a href="javascript:void 0" data-go="s3"><b>3</b>Nilai</a><a href="javascript:void 0" data-go="s4"><b>4</b>Foto</a></nav>

    <section class="card sec" id="s1"><h2><span class="num">1</span> Absen <span class="muted small" style="font-weight:600">— semua sudah "Hadir", ketuk yang tidak datang</span></h2>
      ${studs.length ? studs.map(s => `<div class="who-row">${avatar(s.name, 'sm')}<span class="nm">${esc(s.name)}</span>
        <button class="pill-btn h ${att[s.id] === 'H' ? 'on' : ''}" data-a="${s.id}" data-v="H" aria-label="${esc(s.name)} hadir">Hadir</button>
        <button class="pill-btn i ${['I', 'S'].includes(att[s.id]) ? 'on' : ''}" data-a="${s.id}" data-v="I" aria-label="${esc(s.name)} izin atau sakit">Izin</button>
        <button class="pill-btn a ${att[s.id] === 'A' ? 'on' : ''}" data-a="${s.id}" data-v="A" aria-label="${esc(s.name)} tidak hadir">Absen</button></div>`).join('')
        : empty('Belum ada siswa di kelas ini. Tambahkan lewat Jadwal → tombol Siswa.', 'users')}
      <label class="f" style="margin-top:.8rem"><span>Siswa trial / tamu (opsional)</span><input id="trial" value="${esc(trial)}" placeholder="Nama, pisahkan dengan koma"></label>
    </section>

    <section class="card sec" id="s2"><h2><span class="num">2</span> Materi latihan</h2>
      ${comps.length ? `<p class="muted small">Buka bagiannya, lalu ketuk tahap yang dilatih hari ini.</p>${styles.map(l => `${styles.length > 1 ? `<p class="sec-title" style="margin:.8rem 0 .4rem">${esc(l.name)}</p>` : ''}${perBagian(l.competencies).map(([g, ks]) => { const chips = `<div class="chipset">${ks.map(k => `<button type="button" class="${mats.has(k.name) ? 'on' : ''}" data-m="${esc(k.name)}" title="${esc(k.ket || '')}">${mats.has(k.name) ? '✓ ' : ''}${esc(k.name)}</button>`).join('')}</div>`; const n = ks.filter(k => mats.has(k.name)).length, id = l.id + '|' + g; return g ? `<details class="bag" data-bag="${esc(id)}" ${buka.has(id) ? 'open' : ''}><summary><b>${esc(g)}</b>${n ? `<span class="badge pri">${n} dipilih</span>` : `<span class="muted small">${ks.length} tahap</span>`}${ic('chevron-down', 'chev')}</summary>${chips}</details>` : chips; }).join('')}`).join('')}`
        : `<p class="muted small">Kelas ini belum punya gaya, tulis materi manual di bawah.</p>`}
      <label class="f" style="margin-top:.8rem"><span>Materi lain (satu per baris)</span><textarea id="extra" rows="2" placeholder="Pemanasan, permainan air, …">${esc(extra)}</textarea></label>
    </section>

    <section class="card sec" id="s3"><h2><span class="num">3</span> Beri bintang <span class="muted small" style="font-weight:600">(opsional)</span></h2>
      ${!selComps.length ? `<p class="muted">Pilih materi di langkah 2 dulu — lalu beri bintang 1–5 untuk tiap siswa. Hasilnya otomatis masuk ke paspor dan raport siswa.</p>`
        : `<p class="muted small">1 = baru mencoba · 3 = bisa dengan bantuan · 5 = sudah menguasai. Ketuk bintang yang sama untuk menurunkan.</p><div class="stack">${selComps.map(k => `<div><b class="small">${esc(k.name)}</b>${k.ket ? `<div class="muted small">⭐5: ${esc(k.ket)}</div>` : ''}${present.filter(s => lvOf(s) && (lvOf(s).competencies || []).some(x => x.id === k.id)).map(s => { const n = cur(s, k.id);
          return `<div class="star-row ${n === 5 ? 'done' : ''}"><span class="nm">${esc(s.name)}</span>${stars(n, `data-p="${s.id}" data-k="${k.id}"`, `${s.name} ${k.name}`)}</div>`; }).join('') || '<p class="muted small">Tidak ada siswa hadir yang sedang belajar tahap ini</p>'}</div>`).join('')}</div>`}
    </section>

    <section class="card sec" id="s4"><h2><span class="num">4</span> Foto & pesan penutup</h2>
      <div class="photos" id="ph">${photos.map((p, i) => `<figure><img src="${p}" alt="Foto ${i + 1}"><button type="button" data-rp="${i}" aria-label="Hapus foto">${ic('x')}</button></figure>`).join('')}</div>
      ${photos.length < 4 ? `<label class="drop" style="margin-top:.5rem">${ic('camera')}<span>Ambil / pilih foto (maks. 4)</span><input type="file" accept="image/*" multiple id="pf" hidden></label>` : ''}
      <label class="f" style="margin-top:.8rem"><span>Pesan penutup untuk orang tua</span><textarea id="cl" rows="2">${esc(closing)}</textarea></label>
    </section>
    <div class="savebar"><button class="btn pri" id="sv" ${studs.length && !nanti ? '' : 'disabled'}>${ic('send')} Simpan Laporan Pertemuan ${pos.n}</button></div>`;
    paint(); bind();
  };

  const bind = () => {
    $$('[data-go]', root).forEach(a => a.onclick = e => { e.preventDefault(); $('#' + a.dataset.go, root).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $$('[data-a]', root).forEach(b => b.onclick = () => { att[b.dataset.a] = b.dataset.v; keepScroll(draw); });
    $$('details[data-bag]', root).forEach(x => x.ontoggle = () => x.open ? buka.add(x.dataset.bag) : buka.delete(x.dataset.bag));
    $$('[data-m]', root).forEach(b => b.onclick = () => { const m = b.dataset.m; mats.has(m) ? mats.delete(m) : mats.add(m); keepScroll(draw); });
    $$('[data-p]', root).forEach(b => b.onclick = () => { const s = studs.find(x => x.id === b.dataset.p), k = b.dataset.k, n = +b.dataset.n; (nilai[s.id] ??= {})[k] = n === cur(s, k) ? n - 1 : n; keepScroll(draw); });
    $$('[data-tg]', root).forEach(b => b.onclick = async () => {
      if (b.dataset.tg === date) return;
      if ((mats.size || extra.trim() || photos.length || Object.keys(nilai).length) && !(await confirmDlg('Pindah tanggal akan mengosongkan isian yang belum disimpan.', 'Pindah', false))) return;
      location.hash = `#/sesi/${classId}/${b.dataset.tg}`;
    });
    const gs = $('#gs', root); if (gs) gs.onclick = () => gantiHari(c, st, slot, () => { const t = cycleState(c, reps).next.date; const ke = `#/sesi/${classId}/${t}`; if (location.hash === ke) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = ke; });
    $('#trial', root).oninput = e => trial = e.target.value;
    $('#extra', root).oninput = e => extra = e.target.value;
    $('#cl', root).oninput = e => closing = e.target.value;
    $$('[data-rp]', root).forEach(b => b.onclick = () => { photos.splice(+b.dataset.rp, 1); keepScroll(draw); });
    const pf = $('#pf', root);
    if (pf) pf.onchange = async () => { for (const f of [...pf.files].slice(0, 4 - photos.length)) { try { photos.push(await compressImage(f, 900, 0.6)); } catch (e) { toast(e.message, 'err'); } } keepScroll(draw); };
    $('#sv', root).onclick = e => save(e.currentTarget);
  };
  const keepScroll = fn => { const y = window.scrollY; fn(); window.scrollTo(0, y); };

  async function save(btn) {
    const kosong = [!mats.size && !extra.trim() && 'materi', !photos.length && 'foto'].filter(Boolean);
    const tanpa = studs.some(s => att[s.id] === 'H' && comps.some(k => mats.has(k.name) && (lvOf(s) && (lvOf(s).competencies || []).some(x => x.id === k.id)) && !cur(s, k.id))); if (tanpa) kosong.push('bintang sebagian siswa');
    if (kosong.length && !(await confirmDlg(`Bagian ${kosong.join(', ')} masih kosong, padahal dipakai di laporan management dan raport. Tetap simpan? (Bisa dilengkapi nanti)`, 'Tetap simpan', false))) return;
    await busy(btn, async () => {
      // 1) absensi
      const records = {}; studs.forEach(s => records[s.id] = att[s.id]);
      await set('attendance', `${classId}_${date}`, { classId, date, records, by: S.profile.name, updatedAt: new Date().toISOString() });
      // 2) bintang → paspor siswa
      const achievements = [];
      for (const s of studs) {
        const ks = Object.entries(nilai[s.id] || {}).filter(([k, n]) => n !== starOf(s, k)); if (!ks.length) continue;
        let patch = { skills: s.skills, stars: s.stars, starAt: s.starAt };
        ks.forEach(([k, n]) => { patch = starPatch(patch, k, n, date); const comp = comps.find(x => x.id === k); if (n === 5 && comp) achievements.push(`${s.name.split(' ')[0]} — ${comp.name}`); });
        await update('students', s.id, patch); Object.assign(s, patch);
      }
      // 3) laporan
      const materials = [...comps.filter(k => mats.has(k.name)).map(k => k.name), ...extra.split('\n').map(x => x.trim()).filter(Boolean)];
      const rep = { type: 'harian', classId, className: c.name, date, label: tgl(date), materials,
        presentIds: studs.filter(s => att[s.id] === 'H').map(s => s.id), present: studs.filter(s => att[s.id] === 'H').map(s => s.name),
        absent: studs.filter(s => att[s.id] !== 'H').map(s => s.name + (att[s.id] === 'A' ? '' : ' (izin)')),
        achievements: [...(old && old.achievements || []), ...achievements], trial: trial.trim(), photos, closing: closing.trim(), author: S.profile.name, updatedAt: new Date().toISOString() };
      if (old) await update('reports', old.id, rep); else rep.id = await add('reports', { ...rep, createdAt: new Date().toISOString() });
      const ready = studs.filter(s => { const l = lvOf(s); return l && isReady({ ...s, levelId: l.id }, levels); });
      done(rep, ready);
    });
  }

  function done(rep, ready) {
    const text = reportText(rep);
    const m = modal({
      title: `✅ Laporan pertemuan ${pos.n} tersimpan`, body: `${pos.cy.done ? `<div class="note ok" style="margin-bottom:.8rem">${ic('party-popper')}<div><b>Siklus ${pos.cy.k} lengkap!</b> Laporan management dan raport siswa sudah terisi otomatis, invoice sudah bisa dibuat.<div class="row gap" style="margin-top:.6rem"><a class="btn pri sm" data-x href="#/dokumen/siklus/${classId}/${pos.cy.k}">Buka dokumen siklus ${ic('arrow-right')}</a></div></div></div>` : `<p>${pos.n} dari ${pos.cy.per} pertemuan siklus ${pos.cy.k} sudah terisi.</p>`}<p>Kirim laporan ke grup WhatsApp orang tua:</p>
      <div class="preview">${esc(text)}</div>
      ${ready.length ? `<div class="note ok" style="margin-top:.8rem">${ic('award')}<div><b>${ready.map(s => esc(s.name)).join(', ')}</b> sudah bintang 5 di semua tahap — buka paspor siswa untuk membuka gaya berikutnya.</div></div>` : ''}
      ${photos.length ? `<p class="muted small" style="margin-top:.6rem">${ic('image')} Foto tidak ikut tersalin — lampirkan manual di WhatsApp, atau kirim PDF laporan.</p>` : ''}`,
      foot: `<button class="btn ghost" id="pd">${ic('file-down')} PDF</button><button class="btn ghost" id="cp">${ic('copy')} Salin</button><a class="btn wa" target="_blank" rel="noopener" href="${waLink('', text)}">${ic('send')} Buka WhatsApp</a>`
    });
    $('#cp', m.el).onclick = () => copyText(text);
    $('#pd', m.el).onclick = e => busy(e.currentTarget, () => reportPdfSave(rep));
    new MutationObserver((_, o) => { if (!document.body.contains(m.el)) { o.disconnect(); if (location.hash.startsWith('#/sesi')) location.hash = '#/dashboard'; } }).observe(document.body, { childList: true });
  }
  draw();
}

export async function reportPdfSave(r) {
  const doc = await newPdf();
  let y = pdfHead(doc, 'Laporan Latihan — ' + r.className, r.label || tgl(r.date));
  y = pdfTable(doc, y, ['No', 'Hadir'], (r.present || []).map((n, k) => [k + 1, n]).concat(r.trial ? [['Trial', r.trial]] : []));
  if ((r.absent || []).length) y = pdfTable(doc, y, ['Tidak hadir'], r.absent.map(n => [n]));
  y = pdfTable(doc, y, ['No', 'Materi Latihan'], (r.materials || []).map((n, k) => [k + 1, n]));
  if ((r.achievements || []).length) y = pdfTable(doc, y, ['Kemampuan baru dikuasai'], r.achievements.map(n => [n]));
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const ps = r.photos || [];
  if (ps.length) { const w = (W - 34) / 2, h = w * 0.66; ps.forEach((p, k) => { if (k % 2 === 0 && y + h > H - 20) { doc.addPage(); y = 20; } try { doc.addImage(p, imgFmt(p), 14 + (k % 2) * (w + 6), y, w, h); } catch { } if (k % 2 === 1 || k === ps.length - 1) y += h + 6; }); }
  savePdf(doc, `laporan-${String(r.className).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${r.date}`);
}
