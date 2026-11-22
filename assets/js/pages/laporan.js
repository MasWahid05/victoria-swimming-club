import { S, list, get, add, set, update, remove, role, isStaff } from '../data.js';
import { $, $$, esc, ic, paint, toast, busy, pageHead, empty, sel, tgl, tglS, ymd, DAYS, copyText, compressImage, waLink, confirmDlg, modal, avatar, bar } from '../ui.js';
import { byOrder, levelOf, progress, sortName, fillTpl, attTally, ST } from '../logic.js';
import { newPdf, pdfHead, pdfTable, savePdf, toWord, toExcel, imgFmt } from '../export.js';

export default async function (root) {
  if (role() === 'parent') return parentReports(root);
  root.innerHTML = `<div class="tabs" role="tablist"><button data-t="h" class="on">${ic('sun')} Harian</button><button data-t="m">${ic('calendar-range')} Mingguan</button><button data-t="s">${ic('repeat')} Siklus</button></div><div id="tab"></div>`;
  const [classes, students, levels] = await Promise.all([list('classes'), list('students'), list('levels')]);
  const ctx = { classes, students, levels };
  const show = t => { $$('[data-t]', root).forEach(b => b.classList.toggle('on', b.dataset.t === t)); const box = $('#tab', root); box.innerHTML = '<div class="loading"><span class="spin"></span></div>'; ({ h: daily, m: weekly, s: cycle })[t](box, ctx).then(paint); };
  $$('[data-t]', root).forEach(b => b.onclick = () => show(b.dataset.t));
  show('h');
}

const reportText = (r, st = S.settings) => {
  const lines = [`*LAPORAN LATIHAN — ${(st.name || '').toUpperCase()}*`, `${r.className}`, `${r.label || tgl(r.date)}`, '', `*Absen siswa*`];
  (r.present || []).forEach((n, i) => lines.push(`${i + 1}. ${n} ✅`));
  if (!(r.present || []).length) lines.push('-');
  if (r.trial) lines.push('', `*Siswa trial:* ${r.trial}`);
  lines.push('', '*Materi latihan*');
  (r.materials || []).filter(Boolean).forEach((m, i) => lines.push(`${i + 1}. ${m}`));
  if (!(r.materials || []).filter(Boolean).length) lines.push('-');
  if (r.closing) lines.push('', r.closing);
  return lines.join('\n');
};

// ============ HARIAN ============
async function daily(box, { classes, students, levels }) {
  const reports = (await list('reports')).filter(r => (r.type || 'harian') === 'harian').sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(a.createdAt));
  const blank = () => ({ id: null, classId: '', date: ymd(), label: '', matMode: 'kur', materials: [''], presentIds: [], trial: '', photos: [], closing: S.settings.dailyClosing || '', markAtt: true });
  let r = blank();
  const cls = () => classes.find(c => c.id === r.classId);
  const members = () => students.filter(s => s.classId === r.classId && (s.status || 'Aktif') === 'Aktif').sort(sortName);
  const build = () => { const c = cls(); return { type: 'harian', classId: r.classId, className: c ? c.name : '', date: r.date, label: r.label || tgl(r.date), materials: r.materials.filter(x => x && x.trim()), presentIds: r.presentIds, present: members().filter(s => r.presentIds.includes(s.id)).map(s => s.name), trial: r.trial.trim(), photos: r.photos, closing: r.closing, author: S.profile.name }; };

  box.innerHTML = pageHead('Laporan Harian', 'Buat laporan kegiatan, salin ke WhatsApp, atau unduh sebagai PDF/Word', `<button class="btn ghost" id="rs">${ic('rotate-ccw')} Reset</button>`) + `
  <div class="cols"><form id="df" class="card form" onsubmit="return false"></form>
  <div class="stack"><div class="card"><h2>Preview Laporan</h2><div class="preview" id="pv"></div><div id="pp" class="photos" style="margin-top:.6rem"></div>
    <div class="row gap" style="margin-top:.8rem"><button class="btn wa" id="cw">${ic('copy')} Copy ke WhatsApp</button><button class="btn ghost" id="pdf">${ic('file-down')} PDF</button><button class="btn ghost" id="wd">${ic('file-type')} Word</button></div></div>
    <div class="card"><div class="card-h"><h2>Laporan Tersimpan</h2><button class="btn ghost sm" id="pk">${ic('download')} PDF per Kelas</button></div><div class="list" id="sv"></div></div></div></div>`;

  const form = $('#df', box);
  const drawForm = () => {
    const c = cls(); const lv = c && levels.find(l => l.id === c.levelId); const ms = members();
    const dates = c ? (c.sessionDates || []) : [];
    form.innerHTML = `
    <label class="f"><span>Pilih Kelas</span>${sel('classId', [['', 'Pilih kelas…'], ...classes.map(x => [x.id, `${x.name} — ${DAYS[x.day]} ${x.start}`])], r.classId)}</label>
    <div class="grid2"><label class="f"><span>Tanggal Sesi</span>${dates.length ? sel('dsel', [...new Set([...dates, r.date])].sort().map(d => [d, tglS(d)]), r.date) : `<input type="date" name="date" value="${esc(r.date)}">`}</label>
    <label class="f"><span>Label Hari & Tanggal</span><input name="label" value="${esc(r.label)}" placeholder="${esc(tgl(r.date))}"></label></div>
    ${c && !dates.length ? `<p class="muted small">Kelas ini belum punya tanggal sesi. Gunakan tanggal manual.</p>` : ''}
    <div><div class="row-between"><span class="f"><span>Materi Latihan</span></span><div class="seg" role="group"><button type="button" data-mm="kur" class="${r.matMode === 'kur' ? 'on' : ''}" style="padding:0 .7rem">Kurikulum</button><button type="button" data-mm="man" class="${r.matMode === 'man' ? 'on' : ''}" style="padding:0 .7rem">Manual</button></div></div>
      ${r.matMode === 'kur' ? (lv ? `<div class="checks" style="margin-top:.5rem">${(lv.competencies || []).map(k => `<label class="check"><input type="checkbox" data-mat="${esc(k.name)}" ${r.materials.includes(k.name) ? 'checked' : ''}>${esc(k.name)}</label>`).join('')}</div>` : `<p class="muted small">Pilih kelas yang punya level untuk memakai daftar kompetensi.</p>`)
        : `<div class="form" style="margin-top:.5rem" id="ml">${r.materials.map((m, i) => `<div class="mat-row"><span>${i + 1}.</span><input data-mi="${i}" value="${esc(m)}" placeholder="Materi latihan…"><button type="button" class="icon-btn" data-mr="${i}" aria-label="Hapus">${ic('x')}</button></div>`).join('')}<button type="button" class="btn soft sm" id="ma">${ic('plus')} Tambah materi</button></div>`}
    </div>
    <div><div class="row-between"><span class="f"><span>Siswa Hadir (${r.presentIds.length}/${ms.length})</span></span>${ms.length ? `<button type="button" class="btn ghost sm" id="pa">Pilih Semua</button>` : ''}</div>
      ${ms.length ? `<div class="checks" style="margin-top:.4rem">${ms.map(s => `<label class="check"><input type="checkbox" data-st="${s.id}" ${r.presentIds.includes(s.id) ? 'checked' : ''}>${esc(s.name)}</label>`).join('')}</div>` : `<p class="muted small">Pilih kelas dulu untuk menampilkan siswa.</p>`}
      ${ms.length ? `<label class="check small"><input type="checkbox" name="markAtt" ${r.markAtt ? 'checked' : ''}> Sekalian simpan ke absensi (yang tidak dicentang = tidak hadir)</label>` : ''}</div>
    <label class="f"><span>Siswa Trial (opsional)</span><input name="trial" value="${esc(r.trial)}" placeholder="Nama siswa trial…"></label>
    <div><span class="f"><span>Foto Kegiatan (maks. 4)</span></span>
      <label class="drop" style="margin-top:.3rem">${ic('image-plus')}<span>Klik untuk unggah foto</span><input type="file" accept="image/*" multiple id="ph" hidden></label></div>
    <label class="f"><span>Pesan Penutup</span><textarea name="closing" rows="2">${esc(r.closing)}</textarea></label>
    <div class="row gap"><button type="button" class="btn pri" id="sa">${ic('save')} ${r.id ? 'Perbarui Laporan' : 'Simpan Laporan'}</button>${r.id ? `<span class="badge pri">Mengedit laporan tersimpan</span>` : ''}</div>`;
    paint(); drawPreview();
  };
  const drawPreview = () => {
    $('#pv', box).textContent = reportText(build());
    $('#pp', box).innerHTML = r.photos.map((p, i) => `<figure><img src="${p}" alt="Foto kegiatan ${i + 1}"><button type="button" data-rp="${i}" aria-label="Hapus foto">${ic('x')}</button></figure>`).join('');
    paint();
  };
  const drawSaved = () => {
    $('#sv', box).innerHTML = reports.length ? reports.slice(0, 30).map(x => `<div class="item"><span class="grow"><span class="t">${esc(x.className)}</span><span class="s">${esc(x.label || tgl(x.date))} · ${(x.present || []).length} siswa${(x.photos || []).length ? ` · ${x.photos.length} foto` : ''}</span></span><button class="btn ghost sm" data-ld="${x.id}">Muat</button><button class="icon-btn" data-dl="${x.id}" aria-label="Hapus laporan">${ic('trash-2')}</button></div>`).join('') : empty('Belum ada laporan tersimpan', 'file-text');
    paint();
  };
  drawForm(); drawSaved();

  form.addEventListener('change', async e => {
    const t = e.target;
    if (t.name === 'classId') { r.classId = t.value; const c = cls(); r.presentIds = []; r.materials = r.matMode === 'kur' ? [] : ['']; if (c && (c.sessionDates || []).length) { const d = [...c.sessionDates].reverse().find(x => x <= ymd()) || c.sessionDates[0]; r.date = d; } await prefillAtt(); drawForm(); return; }
    if (t.name === 'dsel' || t.name === 'date') { r.date = t.value; await prefillAtt(); drawForm(); return; }
    if (t.name === 'markAtt') r.markAtt = t.checked;
    if (t.dataset.mat) { const n = t.dataset.mat; r.materials = t.checked ? [...r.materials.filter(Boolean), n] : r.materials.filter(x => x !== n); }
    if (t.dataset.st) { r.presentIds = t.checked ? [...r.presentIds, t.dataset.st] : r.presentIds.filter(x => x !== t.dataset.st); drawForm(); return; }
    if (t.id === 'ph') {
      const files = [...t.files].slice(0, 4 - r.photos.length);
      if (!files.length) return toast('Maksimal 4 foto', 'err');
      for (const f of files) { try { r.photos.push(await compressImage(f, 900, 0.62)); } catch (er) { toast(er.message, 'err'); } }
      t.value = ''; drawPreview(); return;
    }
    drawPreview();
  });
  form.addEventListener('input', e => {
    const t = e.target;
    if (['label', 'trial', 'closing'].includes(t.name)) r[t.name] = t.value;
    if (t.dataset.mi != null) r.materials[+t.dataset.mi] = t.value;
    drawPreview();
  });
  form.addEventListener('click', e => {
    const mm = e.target.closest('[data-mm]'); if (mm) { r.matMode = mm.dataset.mm; if (r.matMode === 'man' && !r.materials.length) r.materials = ['']; drawForm(); }
    if (e.target.closest('#ma')) { r.materials.push(''); drawForm(); $$('[data-mi]', form).pop().focus(); }
    const mr = e.target.closest('[data-mr]'); if (mr) { r.materials.splice(+mr.dataset.mr, 1); if (!r.materials.length) r.materials = ['']; drawForm(); }
    if (e.target.closest('#pa')) { const ms = members(); r.presentIds = r.presentIds.length === ms.length ? [] : ms.map(s => s.id); drawForm(); }
    if (e.target.closest('#sa')) save(e.target.closest('#sa'));
  });
  $('#pp', box).onclick = e => { const b = e.target.closest('[data-rp]'); if (b) { r.photos.splice(+b.dataset.rp, 1); drawPreview(); } };
  async function prefillAtt() {
    if (!r.classId) return;
    const a = await get('attendance', `${r.classId}_${r.date}`).catch(() => null);
    if (a) r.presentIds = Object.entries(a.records || {}).filter(([, v]) => v === 'H').map(([k]) => k);
  }
  async function save(btn) {
    if (!r.classId) return toast('Pilih kelas dulu', 'err');
    busy(btn, async () => {
      const data = build();
      if (r.id) await update('reports', r.id, data); else { r.id = await add('reports', { ...data, createdAt: new Date().toISOString() }); }
      if (r.markAtt && members().length) {
        const old = await get('attendance', `${r.classId}_${r.date}`).catch(() => null); const records = { ...(old ? old.records : {}) };
        for (const s of members()) records[s.id] = r.presentIds.includes(s.id) ? 'H' : (records[s.id] && records[s.id] !== 'H' ? records[s.id] : 'A');
        await set('attendance', `${r.classId}_${r.date}`, { classId: r.classId, date: r.date, records, by: S.profile.name, updatedAt: new Date().toISOString() });
      }
      const fresh = await list('reports'); reports.splice(0, reports.length, ...fresh.filter(x => (x.type || 'harian') === 'harian').sort((a, b) => b.date.localeCompare(a.date)));
      toast('Laporan disimpan'); drawForm(); drawSaved();
    });
  }
  $('#rs', box).onclick = () => { r = blank(); drawForm(); };
  $('#cw', box).onclick = () => { if (!r.classId) return toast('Pilih kelas dulu', 'err'); copyText(reportText(build())); };
  $('#pdf', box).onclick = e => { if (!r.classId) return toast('Pilih kelas dulu', 'err'); busy(e.currentTarget, async () => { const doc = await newPdf(); reportPdf(doc, build(), 0); savePdf(doc, `laporan-${slug(build().className)}-${r.date}`); }); };
  $('#wd', box).onclick = () => { if (!r.classId) return toast('Pilih kelas dulu', 'err'); const d = build(); toWord(`laporan-${slug(d.className)}-${r.date}`, wordHtml(d)); };
  $('#sv', box).onclick = async e => {
    const ld = e.target.closest('[data-ld]'), dl = e.target.closest('[data-dl]');
    if (ld) { const x = reports.find(y => y.id === ld.dataset.ld); const c = classes.find(y => y.id === x.classId); const lv = c && levels.find(l => l.id === c.levelId); const kur = lv && x.materials.every(m => (lv.competencies || []).some(k => k.name === m));
      r = { id: x.id, classId: x.classId, date: x.date, label: x.label === tgl(x.date) ? '' : x.label, matMode: kur ? 'kur' : 'man', materials: x.materials.length ? [...x.materials] : [''], presentIds: [...(x.presentIds || [])], trial: x.trial || '', photos: [...(x.photos || [])], closing: x.closing || '', markAtt: true };
      drawForm(); window.scrollTo({ top: 0, behavior: 'smooth' }); toast('Laporan dimuat — silakan ubah lalu simpan'); }
    if (dl && await confirmDlg('Hapus laporan ini?')) busy(dl, async () => { await remove('reports', dl.dataset.dl); reports.splice(reports.findIndex(y => y.id === dl.dataset.dl), 1); if (r.id === dl.dataset.dl) r = blank(); drawForm(); drawSaved(); toast('Laporan dihapus'); });
  };
  $('#pk', box).onclick = () => {
    const m = modal({ title: 'Download PDF per Kelas', body: `<label class="f"><span>Kelas</span>${sel('k', classes.map(c => [c.id, c.name]), r.classId || (classes[0] || {}).id, 'id="kk"')}</label>`, foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="kg">${ic('file-down')} Unduh</button>` });
    $('#kg', m.el).onclick = e => busy(e.currentTarget, async () => {
      const cid = $('#kk', m.el).value; const rs = reports.filter(x => x.classId === cid).sort((a, b) => a.date.localeCompare(b.date));
      if (!rs.length) throw new Error('Belum ada laporan untuk kelas ini');
      const doc = await newPdf(); rs.forEach((x, i) => reportPdf(doc, x, i)); savePdf(doc, `laporan-${slug(rs[0].className)}-semua`); m.close();
    });
  };
}
const slug = s => String(s || 'kelas').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function reportPdf(doc, r, i) {
  if (i > 0) doc.addPage();
  let y = pdfHead(doc, 'Laporan Latihan — ' + r.className, r.label || tgl(r.date));
  y = pdfTable(doc, y, ['No', 'Siswa Hadir'], (r.present || []).map((n, k) => [k + 1, n]).concat(r.trial ? [['Trial', r.trial]] : []));
  y = pdfTable(doc, y, ['No', 'Materi Latihan'], (r.materials || []).map((n, k) => [k + 1, n]));
  const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight();
  if (r.photos && r.photos.length) {
    const w = (W - 28 - 6 * (Math.min(r.photos.length, 2) - 1)) / Math.min(r.photos.length, 2); const h = w * 0.66;
    r.photos.forEach((p, k) => { if (k % 2 === 0 && y + h > H - 20) { doc.addPage(); y = 20; } try { doc.addImage(p, imgFmt(p), 14 + (k % 2) * (w + 6), y, w, h); } catch { } if (k % 2 === 1 || k === r.photos.length - 1) y += h + 6; });
  }
  if (r.closing) { if (y > H - 30) { doc.addPage(); y = 20; } doc.setFontSize(10); doc.setFont('helvetica', 'italic'); doc.text(doc.splitTextToSize(r.closing.replace(/[^\x20-\x7E -ÿ]/g, ''), W - 28), 14, y); }
}
function wordHtml(r) {
  return `<h1>Laporan Latihan — ${esc(S.settings.name)}</h1><p><b>${esc(r.className)}</b><br>${esc(r.label || tgl(r.date))}</p>
  <h3>Siswa Hadir</h3><ol>${(r.present || []).map(n => `<li>${esc(n)}</li>`).join('')}</ol>${r.trial ? `<p><b>Siswa trial:</b> ${esc(r.trial)}</p>` : ''}
  <h3>Materi Latihan</h3><ol>${(r.materials || []).map(n => `<li>${esc(n)}</li>`).join('')}</ol>
  ${(r.photos || []).map(p => `<img src="${p}" width="300" style="margin:4px">`).join('')}<p><i>${esc(r.closing || '')}</i></p>`;
}

// ============ MINGGUAN (per siswa ke orang tua) ============
async function weekly(box, { classes, students, levels }) {
  const end = ymd(); const st = new Date(); st.setDate(st.getDate() - 6);
  let cid = (classes[0] || {}).id || '', from = ymd(st), to = end;
  box.innerHTML = pageHead('Laporan Mingguan', 'Pesan perkembangan per siswa untuk dikirim ke WhatsApp orang tua (memakai template di Pengaturan)') + `
  <div class="card"><div class="grid3"><label class="f"><span>Kelas</span>${sel('c', classes.map(c => [c.id, c.name]), cid, 'id="wc"')}</label><label class="f"><span>Dari</span><input type="date" id="wf" value="${from}"></label><label class="f"><span>Sampai</span><input type="date" id="wt" value="${to}"></label></div></div>
  <div id="wl" class="list" style="margin-top:1rem"></div>`;
  const draw = async () => {
    const c = classes.find(x => x.id === cid); if (!c) { $('#wl', box).innerHTML = empty('Belum ada kelas', 'calendar-x'); return paint(); }
    const [att, reps] = await Promise.all([list('attendance', [['classId', '==', cid]]), list('reports', [['classId', '==', cid]])]);
    const inR = d => d >= from && d <= to;
    const tally = attTally(att.filter(a => inR(a.date)));
    const mats = [...new Set(reps.filter(r => inR(r.date)).flatMap(r => r.materials || []))];
    const ms = students.filter(s => s.classId === cid && (s.status || 'Aktif') === 'Aktif').sort(sortName);
    const msgs = ms.map(s => {
      const lv = levelOf(s, levels); const p = progress(s, lv); const t = tally[s.id] || { H: 0, total: 0 };
      const newSkills = lv ? (lv.competencies || []).filter(k => s.skills && s.skills[k.id] && inR(s.skills[k.id])).map(k => k.name) : [];
      const v = { student_name: s.name, parent_name: s.parentName || 'orang tua', academy_name: S.settings.name };
      const text = [fillTpl(S.settings.openingTpl, v), '', `📅 Periode: ${tglS(from)} – ${tglS(to)}`, `🏊 Kelas: ${c.name}`, `✅ Kehadiran: ${t.H} dari ${t.total} sesi`, `🎯 Level: ${lv ? lv.name : '-'} (${p.done}/${p.total} kompetensi, ${p.pct}%)`,
        newSkills.length ? `\n⭐ *Kemampuan baru dikuasai:*\n${newSkills.map(n => '• ' + n).join('\n')}` : '', mats.length ? `\n📝 *Materi latihan:*\n${mats.map(n => '• ' + n).join('\n')}` : '', '', fillTpl(S.settings.closingTpl, v)].filter(x => x !== null).join('\n').replace(/\n{3,}/g, '\n\n');
      return { s, text, p };
    });
    $('#wl', box).innerHTML = msgs.length ? msgs.map(({ s, text, p }, i) => `<details class="card" style="padding:0"><summary style="padding:.9rem 1rem;cursor:pointer;list-style:none;display:flex;gap:.8rem;align-items:center">${avatar(s.name)}<div style="flex:1;min-width:0"><b>${esc(s.name)}</b><div class="muted small">${esc(s.parentName || '-')} · ${esc(s.parentPhone || 'tanpa nomor')}</div>${bar(p.pct)}</div>${ic('chevron-down', 'chev')}</summary>
      <div style="padding:0 1rem 1rem"><div class="preview">${esc(text)}</div><div class="row gap" style="margin-top:.6rem"><button class="btn ghost sm" data-cp="${i}">${ic('copy')} Salin</button>${s.parentPhone ? `<a class="btn wa sm" target="_blank" rel="noopener" href="${waLink(s.parentPhone, text)}">${ic('send')} Kirim ke WA ortu</a>` : '<span class="muted small">Nomor WA orang tua belum diisi</span>'}</div></div></details>`).join('') : empty('Belum ada siswa di kelas ini', 'users');
    paint();
    $$('[data-cp]', box).forEach(b => b.onclick = () => copyText(msgs[+b.dataset.cp].text));
  };
  $('#wc', box).onchange = e => { cid = e.target.value; draw(); };
  $('#wf', box).onchange = e => { from = e.target.value; draw(); };
  $('#wt', box).onchange = e => { to = e.target.value; draw(); };
  await draw();
}

// ============ SIKLUS (rekap satu paket sesi) ============
async function cycle(box, { classes, students, levels }) {
  let cid = (classes[0] || {}).id || '';
  box.innerHTML = pageHead('Laporan Siklus', 'Rekap satu paket sesi per kelas: kehadiran, kompetensi, dan kesiapan naik level') + `
  <div class="card"><div class="grid3"><label class="f"><span>Kelas</span>${sel('c', classes.map(c => [c.id, c.name]), cid, 'id="yc"')}</label><label class="f"><span>Dari</span><input type="date" id="yf"></label><label class="f"><span>Sampai</span><input type="date" id="yt"></label></div></div><div id="yl" style="margin-top:1rem"></div>`;
  const setRange = () => { const c = classes.find(x => x.id === cid); const d = (c && c.sessionDates) || []; $('#yf', box).value = d[0] || c && c.startDate || ymd(); $('#yt', box).value = d[d.length - 1] || ymd(); };
  const draw = async () => {
    const c = classes.find(x => x.id === cid); if (!c) { $('#yl', box).innerHTML = `<div class="card">${empty('Belum ada kelas')}</div>`; return paint(); }
    const from = $('#yf', box).value, to = $('#yt', box).value; const inR = d => d >= from && d <= to;
    const att = (await list('attendance', [['classId', '==', cid]])).filter(a => inR(a.date));
    const tally = attTally(att); const lv = levels.find(l => l.id === c.levelId);
    const ms = students.filter(s => s.classId === cid).sort(sortName);
    const rows = ms.map(s => { const l = levelOf(s, levels) || lv; const p = progress(s, l); const t = tally[s.id] || { H: 0, S: 0, I: 0, A: 0, total: 0 }; const gained = l ? (l.competencies || []).filter(k => s.skills && s.skills[k.id] && inR(s.skills[k.id])).length : 0; return { s, l, p, t, gained, ready: p.total && p.done === p.total }; });
    $('#yl', box).innerHTML = `<div class="stats"><div class="stat"><span class="si">${ic('calendar')}</span><b>${att.length}/${(c.sessionDates || []).filter(inR).length || c.totalSessions || '-'}</b><small>Sesi terlaksana</small></div><div class="stat"><span class="si ok">${ic('users')}</span><b>${ms.length}</b><small>Siswa</small></div><div class="stat"><span class="si vio">${ic('trending-up')}</span><b>${rows.length ? Math.round(rows.reduce((a, r) => a + r.p.pct, 0) / rows.length) : 0}%</b><small>Rata-rata progres</small></div><div class="stat"><span class="si warn">${ic('award')}</span><b>${rows.filter(r => r.ready).length}</b><small>Siap naik level</small></div></div>
    <div class="card"><div class="card-h"><h2>${esc(c.name)} — ${tglS(from)} s.d. ${tglS(to)}</h2><div class="row gap"><button class="btn ghost sm" id="yx">${ic('file-spreadsheet')} Excel</button><button class="btn pri sm" id="yp">${ic('file-down')} PDF</button></div></div>
    <div class="tblw"><table class="tbl"><thead><tr><th>Siswa</th><th class="num">Hadir</th><th class="num">S/I</th><th class="num">Absen</th><th>Level & Progres</th><th class="num">Skill baru</th><th>Status</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.s.name)}</b></td><td class="num">${r.t.H}</td><td class="num">${r.t.S + r.t.I}</td><td class="num">${r.t.A}</td><td style="min-width:170px"><small>${esc(r.l ? r.l.name : '-')}</small>${bar(r.p.pct, r.ready ? 'ok' : '')}<small class="muted">${r.p.done}/${r.p.total}</small></td><td class="num">${r.gained}</td><td>${r.ready ? '<span class="badge warn">Siap naik</span>' : '<span class="badge">Lanjut</span>'}</td></tr>`).join('') || `<tr><td colspan="7">${empty('Belum ada siswa')}</td></tr>`}</tbody></table></div></div>`;
    paint();
    const data = rows.map(r => ({ Siswa: r.s.name, Hadir: r.t.H, 'Sakit/Izin': r.t.S + r.t.I, 'Tidak Hadir': r.t.A, Level: r.l ? r.l.name : '-', Kompetensi: `${r.p.done}/${r.p.total}`, 'Progres %': r.p.pct, 'Skill baru': r.gained, Status: r.ready ? 'Siap naik level' : 'Lanjut' }));
    $('#yx', box).onclick = e => busy(e.currentTarget, () => toExcel(`siklus-${slug(c.name)}-${to}`, { Siklus: data }));
    $('#yp', box).onclick = e => busy(e.currentTarget, async () => {
      const doc = await newPdf('l'); let y = pdfHead(doc, `Laporan Siklus — ${c.name}`, `${tgl(from)} s.d. ${tgl(to)} · Pelatih: ${c.coach || '-'} · ${att.length} sesi`);
      y = pdfTable(doc, y, Object.keys(data[0] || { Siswa: '' }), data.map(Object.values));
      savePdf(doc, `siklus-${slug(c.name)}-${to}`);
    });
  };
  $('#yc', box).onchange = e => { cid = e.target.value; setRange(); draw(); };
  $('#yf', box).onchange = draw; $('#yt', box).onchange = draw;
  setRange(); await draw();
}

// ============ TAMPILAN ORANG TUA ============
async function parentReports(root) {
  const cids = (S.profile.classIds || []).slice(0, 30);
  const reps = cids.length ? await list('reports', [['classId', 'in', cids]]).catch(() => []) : [];
  const kids = (S.profile.studentIds || []);
  reps.sort((a, b) => b.date.localeCompare(a.date));
  root.innerHTML = pageHead('Laporan Latihan', 'Catatan setiap sesi dari pelatih') + (reps.length ? `<div class="list">${reps.map(r => {
    const mine = (r.presentIds || []).some(id => kids.includes(id));
    return `<details class="card" style="padding:0"><summary style="padding:1rem;cursor:pointer;list-style:none;display:flex;gap:.8rem;align-items:center"><span class="lvl-num">${ic('file-text')}</span><div style="flex:1;min-width:0"><b>${esc(r.className)}</b><div class="muted small">${esc(r.label || tgl(r.date))}</div></div><span class="badge ${mine ? 'ok' : 'warn'}">${mine ? 'Anak hadir' : 'Tidak hadir'}</span></summary>
    <div style="padding:0 1rem 1rem"><p class="sec-title">Materi latihan</p><ol class="small">${(r.materials || []).map(m => `<li>${esc(m)}</li>`).join('') || '<li>-</li>'}</ol>
    ${(r.photos || []).length ? `<div class="photos">${r.photos.map((p, i) => `<figure><img src="${p}" alt="Foto kegiatan ${i + 1}" loading="lazy"></figure>`).join('')}</div>` : ''}
    ${r.closing ? `<p class="muted" style="margin-top:.6rem">${esc(r.closing)}</p>` : ''}</div></details>`;
  }).join('')}</div>` : `<div class="card">${empty('Belum ada laporan untuk kelas anak Anda', 'file-text')}</div>`);
}
