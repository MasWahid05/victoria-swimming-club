import { S, list, remove, role } from '../data.js?v=20261227o';
import { $, $$, esc, ic, paint, toast, busy, pageHead, empty, sel, tgl, tglS, copyText, confirmDlg, modal, waLink } from '../ui.js?v=20261227o';
import { reportText, reportPdfSave } from './sesi.js?v=20261227o';

// Riwayat laporan latihan (dibuat dari tombol "Isi absen pertemuan")
export default async function render(root) {
  if (role() === 'parent') return parentReports(root);
  const [reports, classes] = await Promise.all([list('reports'), list('classes')]);
  let cid = '';
  const rows = () => reports.filter(r => !cid || r.classId === cid).sort((a, b) => b.date.localeCompare(a.date) || String(b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
  root.innerHTML = pageHead('Riwayat Laporan', 'Dibuat otomatis dari tombol <b>Isi absen pertemuan</b> di Beranda.', `<a class="btn pri" href="#/dokumen/siklus">${ic('folder-open')} Laporan Siklus & Raport</a>`) +
    `<div class="toolbar">${sel('c', [['', 'Semua kelas'], ...classes.map(c => [c.id, c.name])], '', 'id="fc" aria-label="Filter kelas"')}</div><div class="list" id="ls"></div>`;
  const draw = () => {
    const r = rows();
    $('#ls', root).innerHTML = r.length ? r.map(x => `<div class="item" style="flex-wrap:wrap"><span class="lvl-num" style="width:40px;height:40px">${ic('file-text')}</span><div class="grow"><div class="t">${esc(x.className)}</div><div class="s">${tglS(x.date)} · ${(x.present || []).length} hadir${(x.photos || []).length ? ` · ${x.photos.length} foto` : ''}${(x.achievements || []).length ? ` · ⭐ ${x.achievements.length}` : ''}</div></div>
      <div class="row gap"><button class="btn soft sm" data-v="${x.id}">${ic('send')} Kirim</button><a class="btn ghost sm" href="#/sesi/${x.classId}/${x.date}">${ic('pencil')} Ubah</a><button class="icon-btn" data-d="${x.id}" aria-label="Hapus laporan">${ic('trash-2')}</button></div></div>`).join('')
      : `<div class="card">${empty('Belum ada laporan. Mulai dari Beranda → Isi absen pertemuan.', 'file-text')}</div>`;
    paint();
  };
  draw();
  $('#fc', root).onchange = e => { cid = e.target.value; draw(); };
  $('#ls', root).onclick = async e => {
    const v = e.target.closest('[data-v]'), d = e.target.closest('[data-d]');
    if (v) {
      const r = reports.find(x => x.id === v.dataset.v); const text = reportText(r);
      const m = modal({ title: `${r.className} · ${tglS(r.date)}`, body: `<div class="preview">${esc(text)}</div>${(r.photos || []).length ? `<div class="photos" style="margin-top:.6rem">${r.photos.map(p => `<figure><img src="${p}" alt=""></figure>`).join('')}</div>` : ''}`,
        foot: `<button class="btn ghost" id="pd">${ic('file-down')} PDF</button><button class="btn ghost" id="cp">${ic('copy')} Salin</button><a class="btn wa" target="_blank" rel="noopener" href="${waLink('', text)}">${ic('send')} Buka WhatsApp</a>` });
      $('#cp', m.el).onclick = () => copyText(text);
      $('#pd', m.el).onclick = ev => busy(ev.currentTarget, () => reportPdfSave(r));
    }
    if (d && await confirmDlg('Hapus laporan ini? Absensi & nilai siswa tidak ikut terhapus.')) busy(d, async () => { await remove('reports', d.dataset.d); reports.splice(reports.findIndex(x => x.id === d.dataset.d), 1); draw(); toast('Laporan dihapus'); });
  };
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
    <div style="padding:0 1rem 1rem">${(r.materials || []).length ? `<p class="sec-title">Materi latihan</p><ol class="small">${r.materials.map(m => `<li>${esc(m)}</li>`).join('')}</ol>` : `<p class="muted small">Materi dan bintang dinilai per siklus. Lihat di menu <b>Raport</b>.</p>`}
    ${(r.photos || []).length ? `<div class="photos">${r.photos.map((p, i) => `<figure><img src="${p}" alt="Foto kegiatan ${i + 1}" loading="lazy"></figure>`).join('')}</div>` : ''}
    ${r.closing ? `<p class="muted" style="margin-top:.6rem">${esc(r.closing)}</p>` : ''}</div></details>`;
  }).join('')}</div>` : `<div class="card">${empty('Belum ada laporan untuk kelas anak Anda', 'file-text')}</div>`);
}
