// UBAH & HAPUS — membetulkan pertemuan/siklus yang sudah tersimpan. Setiap aksi ditulis sekaligus (atomik), jadi tidak pernah tersimpan setengah.
import { get, list, sekaligus } from '../data.js?v=20261230h';
import { $, ic, toast, modal, confirmDlg, busy, tgl, tglP, ymd } from '../ui.js?v=20261230h';
import { tulisSiklus, mingguan } from '../logic.js?v=20261230h';

const idAbsen = (c, d) => `${c.id}_${d}`;
const tanpa = (o, ks) => { const x = { ...(o || {}) }; ks.forEach(k => delete x[k]); return x; };

// st = cycleState; k = nomor siklus sekarang; ke = nomor baru; baru[i] = tanggal baru pertemuan ke-i (null = pertemuan dibuang),
// tanggal lebihnya = pertemuan tambahan. Urutan pertemuan mengikuti tanggalnya.
export function cekSiklus(st, k, ke, semua) {
  const y = st.cys.find(x => x.k === k), baru = semua.filter(d => d !== null);
  if (!baru.length) return 'Minimal satu pertemuan';
  if (y.slots.some((t, i) => t.r && semua[i] === null)) return 'Hapus dulu isi absennya sebelum membuang pertemuan';
  if (!ke || ke < 1 || ke > 99) return 'Nomor siklus belum benar';
  if (baru.some(d => !d)) return 'Semua tanggal harus diisi';
  if (ke !== k && st.map[ke]) return `Kelas ini sudah ada di siklus ${ke}`;
  if (new Set(baru).size < baru.length) return 'Ada dua pertemuan dengan tanggal yang sama';
  const lain = st.cys.find(x => x.k !== k && x.slots.some(t => baru.includes(t.date))); if (lain) return `Ada tanggal yang sudah dipakai di siklus ${lain.k}`;
  if (y.slots.some((t, i) => t.r && semua[i] > ymd())) return 'Pertemuan yang absennya sudah diisi tidak bisa dipindah ke tanggal yang belum tiba';
  return '';
}

export async function simpanSiklus(c, st, k, ke, baru) {
  const y = st.cys.find(x => x.k === k), map = tanpa(st.map, [k]); map[ke] = baru.filter(d => d !== null).sort();
  const pindah = y.slots.map((t, i) => ({ t, d: baru[i] })).filter(x => x.t.date !== x.d && !(x.d === null && x.t.r));
  const patch = { ...tulisSiklus(map), ganti: tanpa(c.ganti, pindah.map(x => x.t.date)) }, ops = [];
  // absen disimpan per tanggal → salin ke tanggal baru, lalu hapus yang lama (semua dibaca dulu, jadi tanggal boleh saling bertukar)
  const isi = pindah.filter(x => x.t.r), absen = await Promise.all(isi.map(x => get('attendance', idAbsen(c, x.t.date))));
  isi.forEach((x, i) => { ops.push(['update', 'reports', x.t.r.id, { date: x.d, label: tgl(x.d) }]); if (absen[i]) { const { id, ...a } = absen[i]; ops.push(['set', 'attendance', idAbsen(c, x.d), { ...a, date: x.d }]); } });
  isi.forEach(x => { if (!isi.some(z => z.d === x.t.date)) ops.push(['remove', 'attendance', idAbsen(c, x.t.date)]); });
  if (ke !== k) {
    // tanda dokumen, evaluasi & catatan raport ikut pindah ke nomor barunya
    const geser = (o, a, b) => { const x = tanpa(o, [b]); if (a in x) { x[b] = x[a]; delete x[a]; } return x; };
    const a = `${c.id}_${k}`, b = `${c.id}_${ke}`;
    for (const s of await list('students')) { const p = {}; for (const f of ['raportNotes', 'evals']) if (s[f] && a in s[f]) p[f] = geser(s[f], a, b); if (Object.keys(p).length) ops.push(['update', 'students', s.id, p]); }
    Object.assign(patch, { docs: geser(c.docs, 's' + k, 's' + ke), evals: geser(c.evals, 's' + k, 's' + ke), libur: geser(c.libur, 's' + k, 's' + ke), raportTampil: geser(c.raportTampil, 's' + k, 's' + ke), keluar: Object.fromEntries(Object.entries(c.keluar || {}).map(([i, q]) => [i, q === k ? ke : q])) });
  }
  await sekaligus([...ops, ['update', 'classes', c.id, patch]]); Object.assign(c, patch);
}

// tambah satu pertemuan ke siklus (jumlah pertemuan per siklus bebas, tidak harus 4)
export function tambahPertemuan(c, st, k, selesai) {
  const y = st.cys.find(x => x.k === k), ada = y.slots.map(t => t.date), usul = mingguan([...ada].sort().pop() || ymd(), 2)[1];
  const m = modal({ title: `Tambah pertemuan · ${c.name}`, body: `<form class="form" id="tf"><p class="small" style="margin:0">Siklus ${k} sekarang ${ada.length} pertemuan.${y.done ? ' Evaluasi yang sudah diisi tetap ada; laporan dan raport terbuka lagi setelah absen pertemuan tambahan ini diisi.' : ''}</p><label class="f"><span>Tanggal pertemuan tambahan</span><input type="date" name="t" value="${usul}" required></label><p class="small" id="tk" style="margin:0" role="status"></p></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="tg">${ic('plus')} Tambah</button>` });
  const f = $('#tf', m.el), kt = $('#tk', m.el);
  const cek = () => { const d = [...ada, f.t.value], x = cekSiklus(st, k, k, d); kt.textContent = x || `Jadwal siklus ${k} menjadi: ` + [...d].sort().map(tglP).join(' · '); kt.style.color = x ? 'var(--bad)' : ''; return !x; };
  f.t.oninput = cek; cek(); f.onsubmit = e => { e.preventDefault(); $('#tg', m.el).click(); };
  $('#tg', m.el).onclick = e => { if (cek()) busy(e.currentTarget, async () => { const t = f.t.value; await simpanSiklus(c, st, k, k, [...ada, t]); m.close(); toast(`Siklus ${k} menjadi ${ada.length + 1} pertemuan`); selesai(t); }); };
}

// tanya tanggal baru untuk satu pertemuan yang sudah tersimpan
export function ubahTanggal(c, st, slot, selesai) {
  const y = st.cys.find(x => x.k === slot.k);
  const m = modal({ title: `Ubah tanggal pertemuan ${slot.n}`, body: `<form class="form" id="tf"><p class="small" style="margin:0">Sekarang tercatat <b>${tgl(slot.date)}</b>. Absen dan fotonya ikut pindah ke tanggal baru.</p><label class="f"><span>Tanggal yang benar</span><input type="date" name="t" max="${ymd()}" value="${slot.date}" required></label><p class="small" id="tk" style="margin:0" role="status"></p></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="tg">${ic('check')} Simpan</button>` });
  const f = $('#tf', m.el), kt = $('#tk', m.el), baru = () => y.slots.map(t => t === slot ? f.t.value : t.date);
  const cek = () => { const x = cekSiklus(st, slot.k, slot.k, baru()); kt.textContent = x || `Jadwal siklus ${slot.k} menjadi: ` + baru().sort().map(tglP).join(' · '); kt.style.color = x ? 'var(--bad)' : ''; return !x; };
  f.t.oninput = cek; cek(); f.onsubmit = e => { e.preventDefault(); $('#tg', m.el).click(); };
  $('#tg', m.el).onclick = e => { if (!cek()) return; const t = f.t.value; if (t === slot.date) return toast('Tanggalnya masih sama', 'err'); busy(e.currentTarget, async () => { await simpanSiklus(c, st, slot.k, slot.k, baru()); m.close(); toast(`Pertemuan pindah ke ${tglP(t)}`); selesai(t); }); };
}

// kosongkan satu pertemuan: absen & fotonya dihapus, tanggalnya tetap di jadwal dan bisa diisi lagi
export async function hapusPertemuan(c, st, slot) {
  const f = (slot.r.photos || []).length;
  if (!(await confirmDlg(`Hapus absen${f ? ` dan ${f} foto` : ''} pertemuan ${slot.n} (${tgl(slot.date)}) kelas ${c.name}? Yang dihapus tidak bisa dikembalikan. Tanggalnya tetap ada di jadwal dan bisa diisi ulang.`, 'Hapus'))) return false;
  const y = st.cys.find(x => x.k === slot.k);
  await sekaligus([['remove', 'reports', slot.r.id], ['remove', 'attendance', idAbsen(c, slot.date)], ['update', 'classes', c.id, tulisSiklus({ ...st.map, [slot.k]: y.slots.map(t => t.date) })]]);
  toast(`Isi pertemuan ${slot.n} dihapus`); return true;
}

// hapus satu siklus beserta isinya. Bintang di data siswa tidak disentuh.
export async function hapusSiklus(c, st, k) {
  const y = st.cys.find(x => x.k === k), n = y.reps.length, f = y.reps.reduce((a, r) => a + (r.photos || []).length, 0);
  if (!(await confirmDlg(n ? `Hapus siklus ${k} dari ${c.name}? Absen ${n} pertemuan, ${f} foto, dan evaluasi siklus ini ikut terhapus dan tidak bisa dikembalikan. Kelas, siswa, dan bintangnya tetap ada.` : `Keluarkan ${c.name} dari siklus ${k}? Kelas dan siswanya tetap ada.`, n ? 'Hapus siklus' : 'Keluarkan'))) return false;
  const key = `${c.id}_${k}`, ops = y.slots.filter(t => t.r).flatMap(t => [['remove', 'reports', t.r.id], ['remove', 'attendance', idAbsen(c, t.date)]]);
  for (const s of await list('students')) { const p = {}; for (const q of ['raportNotes', 'evals']) if (s[q] && key in s[q]) p[q] = tanpa(s[q], [key]); if (Object.keys(p).length) ops.push(['update', 'students', s.id, p]); }
  await sekaligus([...ops, ['update', 'classes', c.id, { ...tulisSiklus(tanpa(st.map, [k])), docs: tanpa(c.docs, ['s' + k]), evals: tanpa(c.evals, ['s' + k]), libur: tanpa(c.libur, ['s' + k]), raportTampil: tanpa(c.raportTampil, ['s' + k]), ganti: tanpa(c.ganti, y.slots.map(t => t.date)) }]]);
  toast(n ? `Siklus ${k} dihapus` : 'Kelas dikeluarkan dari siklus'); return true;
}
