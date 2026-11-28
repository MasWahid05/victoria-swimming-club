// MULAI SESI — satu layar untuk satu latihan: absen → materi → penilaian → foto → laporan WA
import { S, list, get, add, set, update } from '../data.js?v=20261128b';
import { $, $$, esc, ic, paint, toast, busy, empty, avatar, tgl, ymd, DAYS, compressImage, copyText, modal, waLink } from '../ui.js?v=20261128b';
import { sortName, levelOf, nextLevel } from '../logic.js?v=20261128b';
import { newPdf, pdfHead, pdfTable, savePdf, imgFmt } from '../export.js?v=20261128b';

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
  // state
  const att = {}; studs.forEach(s => att[s.id] = (attDoc && attDoc.records[s.id]) || 'H');
  const comps = (lv && lv.competencies) || [];
  const mats = new Set((old && old.materials || []).filter(m => comps.some(k => k.name === m)));
  let extra = old ? (old.materials || []).filter(m => !comps.some(k => k.name === m)).join('\n') : '';
  const passNew = {}; // sid -> Set(compId)
  let photos = old ? [...(old.photos || [])] : [];
  let trial = old ? old.trial || '' : '';
  let closing = old ? old.closing : (S.settings.dailyClosing || '');

  const count = () => Object.values(att).filter(v => v === 'H').length;
  const draw = () => {
    const selComps = comps.filter(k => mats.has(k.name));
    const present = studs.filter(s => att[s.id] === 'H');
    root.innerHTML = `<a href="#/dashboard" class="small">${ic('arrow-left')} Beranda</a>
    <div class="page-head" style="margin-top:.4rem"><div><h1>${esc(c.name)}</h1><p class="muted">${tgl(date)} · ${esc(c.start)}–${esc(c.end)}${lv ? ' · ' + esc(lv.name) : ''}</p></div>${old ? `<span class="badge ok">${ic('check')} Laporan sudah tersimpan — Anda sedang mengedit</span>` : ''}</div>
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
      ${comps.length ? `<p class="muted small">Ketuk materi yang dilatih hari ini (dari kurikulum ${esc(lv.name)}).</p><div class="chipset" id="mc">${comps.map(k => `<button type="button" class="${mats.has(k.name) ? 'on' : ''}" data-m="${esc(k.name)}">${mats.has(k.name) ? '✓ ' : ''}${esc(k.name)}</button>`).join('')}</div>`
        : `<p class="muted small">Kelas ini belum punya level, tulis materi manual di bawah.</p>`}
      <label class="f" style="margin-top:.8rem"><span>Materi lain (satu per baris)</span><textarea id="extra" rows="2" placeholder="Pemanasan, permainan air, …">${esc(extra)}</textarea></label>
    </section>

    <section class="card sec" id="s3"><h2><span class="num">3</span> Siapa yang sudah bisa? <span class="muted small" style="font-weight:600">(opsional)</span></h2>
      ${!selComps.length ? `<p class="muted">Pilih materi di langkah 2 dulu — lalu ketuk nama siswa yang sudah menguasainya. Hasilnya otomatis masuk ke paspor perkembangan siswa.</p>`
        : `<div class="grid-pass">${selComps.map(k => `<div><b class="small">${esc(k.name)}</b><div class="chipset" style="margin-top:.35rem">${present.filter(s => lvOf(s) && (lvOf(s).competencies || []).some(x => x.id === k.id)).map(s => {
          const had = s.skills && s.skills[k.id]; const on = had || (passNew[s.id] && passNew[s.id].has(k.id));
          return `<button type="button" class="${on ? 'on' : ''}" ${had ? 'disabled title="Sudah lulus sebelumnya"' : ''} data-p="${s.id}" data-k="${k.id}">${on ? '✓ ' : ''}${esc(s.name.split(' ')[0])}</button>`; }).join('') || '<span class="muted small">Tidak ada siswa hadir di level ini</span>'}</div></div>`).join('')}</div>`}
    </section>

    <section class="card sec" id="s4"><h2><span class="num">4</span> Foto & pesan penutup</h2>
      <div class="photos" id="ph">${photos.map((p, i) => `<figure><img src="${p}" alt="Foto ${i + 1}"><button type="button" data-rp="${i}" aria-label="Hapus foto">${ic('x')}</button></figure>`).join('')}</div>
      ${photos.length < 4 ? `<label class="drop" style="margin-top:.5rem">${ic('camera')}<span>Ambil / pilih foto (maks. 4)</span><input type="file" accept="image/*" multiple id="pf" hidden></label>` : ''}
      <label class="f" style="margin-top:.8rem"><span>Pesan penutup untuk orang tua</span><textarea id="cl" rows="2">${esc(closing)}</textarea></label>
    </section>
    <div class="savebar"><button class="btn pri" id="sv" ${studs.length ? '' : 'disabled'}>${ic('send')} Simpan & Buat Laporan WA</button></div>`;
    paint(); bind();
  };

  const bind = () => {
    $$('[data-go]', root).forEach(a => a.onclick = e => { e.preventDefault(); $('#' + a.dataset.go, root).scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $$('[data-a]', root).forEach(b => b.onclick = () => { att[b.dataset.a] = b.dataset.v; keepScroll(draw); });
    $$('[data-m]', root).forEach(b => b.onclick = () => { const m = b.dataset.m; mats.has(m) ? mats.delete(m) : mats.add(m); keepScroll(draw); });
    $$('[data-p]', root).forEach(b => b.onclick = () => { const s = b.dataset.p, k = b.dataset.k; (passNew[s] ??= new Set()); passNew[s].has(k) ? passNew[s].delete(k) : passNew[s].add(k); keepScroll(draw); });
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
    await busy(btn, async () => {
      // 1) absensi
      const records = {}; studs.forEach(s => records[s.id] = att[s.id]);
      await set('attendance', `${classId}_${date}`, { classId, date, records, by: S.profile.name, updatedAt: new Date().toISOString() });
      // 2) kemampuan baru → paspor siswa
      const achievements = [];
      for (const s of studs) {
        const ks = passNew[s.id]; if (!ks || !ks.size) continue;
        const skills = { ...(s.skills || {}) }; ks.forEach(k => { skills[k] = date; const comp = comps.find(x => x.id === k); if (comp) achievements.push(`${s.name.split(' ')[0]} — ${comp.name}`); });
        await update('students', s.id, { skills }); s.skills = skills;
      }
      // 3) laporan
      const materials = [...comps.filter(k => mats.has(k.name)).map(k => k.name), ...extra.split('\n').map(x => x.trim()).filter(Boolean)];
      const rep = { type: 'harian', classId, className: c.name, date, label: tgl(date), materials,
        presentIds: studs.filter(s => att[s.id] === 'H').map(s => s.id), present: studs.filter(s => att[s.id] === 'H').map(s => s.name),
        absent: studs.filter(s => att[s.id] !== 'H').map(s => s.name + (att[s.id] === 'A' ? '' : ' (izin)')),
        achievements: [...(old && old.achievements || []), ...achievements], trial: trial.trim(), photos, closing: closing.trim(), author: S.profile.name, updatedAt: new Date().toISOString() };
      if (old) await update('reports', old.id, rep); else rep.id = await add('reports', { ...rep, createdAt: new Date().toISOString() });
      const ready = studs.filter(s => { const l = lvOf(s); return l && (l.competencies || []).length && l.competencies.every(k => s.skills && s.skills[k.id]) && nextLevel(s, levels); });
      done(rep, ready);
    });
  }

  function done(rep, ready) {
    const text = reportText(rep);
    const m = modal({
      title: '✅ Sesi tersimpan', body: `<p>Absensi, nilai, dan laporan sudah tersimpan. Kirim laporan ke grup WhatsApp orang tua:</p>
      <div class="preview">${esc(text)}</div>
      ${ready.length ? `<div class="note ok" style="margin-top:.8rem">${ic('award')}<div><b>${ready.map(s => esc(s.name)).join(', ')}</b> sudah lulus semua kompetensi — buka paspor siswa untuk menaikkan level.</div></div>` : ''}
      ${photos.length ? `<p class="muted small" style="margin-top:.6rem">${ic('image')} Foto tidak ikut tersalin — lampirkan manual di WhatsApp, atau kirim PDF laporan.</p>` : ''}`,
      foot: `<button class="btn ghost" id="pd">${ic('file-down')} PDF</button><button class="btn ghost" id="cp">${ic('copy')} Salin</button><a class="btn wa" target="_blank" rel="noopener" href="${waLink('', text)}">${ic('send')} Buka WhatsApp</a>`
    });
    $('#cp', m.el).onclick = () => copyText(text);
    $('#pd', m.el).onclick = e => busy(e.currentTarget, () => reportPdfSave(rep));
    new MutationObserver((_, o) => { if (!document.body.contains(m.el)) { o.disconnect(); location.hash = '#/dashboard'; } }).observe(document.body, { childList: true });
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
