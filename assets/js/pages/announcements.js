import { S, list, add, update, remove, isAdmin, isStaff, role } from '../data.js?v=20261128f';
import { $, $$, esc, ic, paint, toast, busy, pageHead, empty, sel, modal, confirmDlg, tgl, ymd, copyText } from '../ui.js?v=20261128f';

export default async function render(root) {
  const all = await list('announcements');
  const mine = all.filter(a => role() !== 'parent' || a.audience !== 'Pelatih').sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.date).localeCompare(a.date));
  const again = () => render(root).then(paint);
  root.innerHTML = pageHead('Pengumuman', 'Informasi dan pembaruan', isStaff() ? `<button class="btn pri" id="nw">${ic('plus')} Buat Pengumuman</button>` : '') +
    (mine.length ? `<div class="list">${mine.map(a => `<article class="card"><div class="card-h"><div><h2 style="margin:0">${a.pinned ? '📌 ' : ''}${esc(a.title)}</h2><div class="muted small">${tgl(a.date)} · ${esc(a.author || '')}</div></div><span class="badge ${a.audience === 'Semua' ? 'pri' : a.audience === 'Pelatih' ? 'vio' : 'ok'}">${esc(a.audience)}</span></div>
      <p style="white-space:pre-wrap">${esc(a.body)}</p>
      <div class="row gap"><button class="btn ghost sm" data-c="${a.id}">${ic('copy')} Salin untuk WA</button>${isAdmin() || (isStaff() && a.author === S.profile.name) ? `<button class="btn ghost sm" data-e="${a.id}">${ic('pencil')} Edit</button><button class="btn ghost sm" data-d="${a.id}" style="color:var(--bad)">${ic('trash-2')} Hapus</button>` : ''}</div></article>`).join('')}</div>`
      : `<div class="card">${empty('Belum ada pengumuman', 'megaphone')}</div>`);
  const nw = $('#nw', root); if (nw) nw.onclick = () => form(null, again);
  $$('[data-e]', root).forEach(b => b.onclick = () => form(all.find(a => a.id === b.dataset.e), again));
  $$('[data-c]', root).forEach(b => b.onclick = () => { const a = all.find(x => x.id === b.dataset.c); copyText(`📢 *${a.title}*\n\n${a.body}\n\n— ${S.settings.name}`); });
  $$('[data-d]', root).forEach(b => b.onclick = async () => { if (await confirmDlg('Hapus pengumuman ini?')) busy(b, async () => { await remove('announcements', b.dataset.d); toast('Pengumuman dihapus'); again(); }); });
}

function form(a, done) {
  const v = a || { title: '', body: '', audience: 'Semua', date: ymd(), pinned: false };
  const m = modal({
    title: a ? 'Edit Pengumuman' : 'Buat Pengumuman', body: `<form id="af" class="form">
    <label class="f"><span>Judul *</span><input name="title" required value="${esc(v.title)}"></label>
    <label class="f"><span>Isi pengumuman *</span><textarea name="body" rows="6" required>${esc(v.body)}</textarea></label>
    <div class="grid2"><label class="f"><span>Untuk</span>${sel('audience', ['Semua', 'Orang Tua', 'Pelatih'], v.audience)}</label><label class="f"><span>Tanggal</span><input type="date" name="date" value="${esc(v.date)}"></label></div>
    <label class="check"><input type="checkbox" name="pinned" ${v.pinned ? 'checked' : ''}> Sematkan di paling atas</label></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="as">${ic('send')} ${a ? 'Simpan' : 'Terbitkan'}</button>`
  });
  $('#as', m.el).onclick = e => {
    const f = $('#af', m.el); if (!f.reportValidity()) return;
    const data = { title: f.title.value.trim(), body: f.body.value.trim(), audience: f.audience.value, date: f.date.value || ymd(), pinned: f.pinned.checked };
    busy(e.currentTarget, async () => { if (a) await update('announcements', a.id, data); else await add('announcements', { ...data, author: S.profile.name, createdAt: new Date().toISOString() }); m.close(); toast('Pengumuman disimpan'); done(); });
  };
}
