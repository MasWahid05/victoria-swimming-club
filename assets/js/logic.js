// Logika bisnis bersama (level, progres, absensi, template)
import { ymd, uid } from './ui.js?v=20261230g';
import { MATERI, VERSI_MATERI, susunGaya, perBagian } from './kurikulum.js?v=20261230g';
export { susunGaya, perBagian };

export const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
export const levelOf = (s, levels) => levels.find(l => l.id === s.levelId) || null;
// ---------- bintang 1–5 per tahap ----------
// stars[id] = 1..5; skills[id] = tanggal saat mencapai bintang 5 (= dikuasai)
export const MAX_STAR = 5;
export const starOf = (s, id) => (s && s.skills && s.skills[id]) ? MAX_STAR : Math.min(MAX_STAR - 1, +((s && s.stars) || {})[id] || 0);
export function starPatch(s, id, n, date = ymd()) {
  const skills = { ...(s.skills || {}) }, stars = { ...(s.stars || {}) }, starAt = { ...(s.starAt || {}), [id]: date }; // starAt = kapan terakhir dinilai
  if (n <= 0) delete starAt[id];
  if (n >= MAX_STAR) { skills[id] = skills[id] || date; stars[id] = MAX_STAR; }
  else { delete skills[id]; if (n > 0) stars[id] = n; else delete stars[id]; }
  return { skills, stars, starAt };
}
export function progress(s, level) {
  if (!level) return { done: 0, total: 0, pct: 0, stars: 0, max: 0 };
  const comps = level.competencies || [];
  const done = comps.filter(c => starOf(s, c.id) === MAX_STAR).length;
  const stars = comps.reduce((a, c) => a + starOf(s, c.id), 0), max = comps.length * MAX_STAR;
  return { done, total: comps.length, stars, max, pct: max ? Math.floor(stars / max * 100) : 0 };
}
export function isReady(s, levels) {
  const l = levelOf(s, levels); const p = progress(s, l);
  return !!l && p.total > 0 && p.done === p.total && !!nextLevel(s, levels);
}
export function nextLevel(s, levels) {
  const sorted = [...levels].sort(byOrder);
  if (!s.levelId) return sorted[0] || null;
  const i = sorted.findIndex(l => l.id === s.levelId);
  return i < 0 ? sorted[0] : sorted[i + 1] || null;
}
export function promotionPatch(s, levels) {
  const nx = nextLevel(s, levels);
  if (!nx) throw new Error('Siswa sudah menyelesaikan gaya terakhir');
  const cur = levelOf(s, levels);
  // gaya berikutnya terkunci sampai SEMUA tahap gaya sekarang bintang 5
  if (cur && !isReady(s, levels)) throw new Error(`${nx.name} masih terkunci — semua tahap ${cur.name} harus bintang 5 dulu`);
  const hist = [...(s.levelHistory || []), { levelId: nx.id, levelName: nx.name, fromName: cur ? cur.name : '-', badge: cur ? cur.badge : '', date: ymd() }];
  return { patch: { levelId: nx.id, levelHistory: hist }, next: nx };
}

export const ST = { H: 'Hadir', S: 'Sakit', I: 'Izin', A: 'Tidak Hadir' };
export function attTally(docs) {
  const t = {};
  for (const a of docs) for (const [sid, st] of Object.entries(a.records || {})) {
    t[sid] ??= { H: 0, S: 0, I: 0, A: 0, total: 0 };
    t[sid][st] = (t[sid][st] || 0) + 1; t[sid].total++;
  }
  return t;
}
export function genSessions(startDate, day, n) {
  if (!startDate) return [];
  const d = new Date(startDate + 'T00:00:00');
  let guard = 0; while (d.getDay() !== +day && guard++ < 7) d.setDate(d.getDate() + 1);
  const out = []; for (let i = 0; i < (+n || 0); i++) { out.push(ymd(d)); d.setDate(d.getDate() + 7); }
  return out;
}
// Tarif bulanan siswa: penghuni apartemen memakai tarif khusus
// Siklus = 4x pertemuan (1 bulan). Siklus sekarang = siklus saat mengisi + bulan yang sudah lewat sejak itu.
// Nama sesi: jam baku = Sesi 1 / Sesi 2; jam lain = sesi baru menurut waktunya (Pagi/Siang/Sore/Malam)
export const SESI_BAKU = { '15:00': 'Sesi 1', '16:00': 'Sesi 2' };
export const waktuSesi = start => { const h = parseInt(String(start), 10); return h < 11 ? 'Pagi' : h < 15 ? 'Siang' : h < 18 ? 'Sore' : 'Malam'; };
// Beri nama semua slot satu hari: [{start}] → nama urut, mis. Sesi Pagi 1, Sesi Pagi 2
export function namaSesi(starts) {
  const out = {}; const count = {};
  [...new Set(starts)].sort().forEach(st => {
    if (SESI_BAKU[st]) { out[st] = SESI_BAKU[st]; return; }
    const w = waktuSesi(st); count[w] = (count[w] || 0) + 1; out[st] = `Sesi ${w} ${count[w]}`;
  });
  return out;
}
export const cycleNow = s => { if (!s || !s.cycle) return 0; const a = new Date(s.cycleAt || Date.now()), b = new Date(); return +s.cycle + Math.max(0, (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0)); };
export const tariffOf = (s, st) => +(((s && s.resident ? st.tariffsResident : st.tariffs) || {})[s && s.category]) || 0;
export const residentLabel = s => s && s.resident ? 'Penghuni' : 'Non-penghuni';
export const fillTpl = (t, v) => (t || '').replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
export const sortName = (a, b) => (a.name || '').localeCompare(b.name || '', 'id');
export const timeSort = (a, b) => (a.day - b.day) || String(a.start).localeCompare(String(b.start));

export const defaultLevels = () => susunGaya(uid);
// true bila kurikulum sudah per gaya DAN memakai materi rinci terbaru
const BAKU = new Set(MATERI.map(g => g.name));
export const isGaya = levels => levels.length > 0 && !levels.some(l => !l.gaya || (BAKU.has(l.name) && (l.versi || 1) < VERSI_MATERI));

export const DEFAULT_SETTINGS = {
  name: 'Victoria Swimming Club',
  address: '', phone: '', logo: '', color: '#0284c7',
  categories: ['Regular', 'Private', 'Khusus'],
  tariffs: { Regular: 350000, Private: 450000, Khusus: 600000 },          // non-penghuni apartemen
  tariffsResident: { Regular: 250000, Private: 350000, Khusus: 500000 },  // penghuni apartemen
  bank: { name: '', number: '', holder: '' },
  openingTpl: 'Assalamu\'alaikum / Selamat pagi, Bapak/Ibu {parent_name}.\n\nBerikut laporan perkembangan {student_name} minggu ini:',
  closingTpl: 'Terima kasih atas kepercayaan Bapak/Ibu kepada kami.\n\n_Laporan ini dikirim oleh {academy_name}. Untuk pertanyaan, hubungi admin atau pelatih anak Anda._',
  dailyClosing: 'Sampai bertemu kembali di pertemuan berikutnya 👍🏽 tetap semangat 🔥',
  signatures: { coach: '', coachName: '', management: '', managementName: '' },
  invoice: { to: '', bank: '', number: '', holder: '', fee: 150000 }
};

// Isi bawaan halaman depan (profil klub) — diubah dari Pengaturan → Halaman Depan
export const DEFAULT_PROGRAM_DESC = {
  Regular: 'Belajar bersama dalam kelompok kecil siswa selevel. Seru, hemat, dan cocok untuk pemula maupun lanjutan.',
  Private: 'Berdua bersama coach — pendampingan lebih intens, cocok untuk kakak-adik atau teman.',
  Khusus: 'Satu siswa satu coach. Fokus penuh untuk yang takut air, dewasa, atau persiapan lomba.'
};
const PAX = { Regular: 'Coach & 5 Siswa', Private: 'Coach & 2 Siswa', Khusus: 'Coach & 1 Siswa' };
const PRICE_R = { Regular: 250000, Private: 350000, Khusus: 500000 };
const PRICE_N = { Regular: 350000, Private: 450000, Khusus: 600000 };
const sesi = day => [{ day, start: '15:00', end: '16:00', name: 'Sesi 1', category: '', level: '', capacity: 0, filled: 0 }, { day, start: '16:00', end: '17:00', name: 'Sesi 2', category: '', level: '', capacity: 0, filled: 0 }];
export const DEFAULT_PROFILE = {
  name: 'Victoria Swimming Club',
  tagline: 'Belajar berenang dengan aman, menyenangkan & profesional bersama Coach Syaifudin Wahid, M.Pd — di kolam renang Apartemen Victoria.',
  address: 'Apartement Victoria, Jl. Gatot Subroto KM 3 No. 78, RT 004/001, Kel. Cimone, Kec. Karawaci, Kota Tangerang, Banten',
  wa: '6282123919694', waName: 'Management Victoria Building Management', coachName: 'Syaifudin Wahid, M.Pd',
  instagram: '', mapsUrl: '', mapsEmbed: '', logo: '', color: '',
  info: { duration: '60 menit / sesi', frequency: '4x pertemuan dalam satu bulan', days: "Selasa, Jum'at, Sabtu & Minggu", session1: '15.00 – 16.00', session2: '16.00 – 17.00', ages: 'Anak-anak, remaja, dewasa', levelText: 'Pemula – Menengah – Lanjutan' },
  programs: ['Regular', 'Private', 'Khusus'].map(n => ({ name: n, pax: PAX[n], desc: DEFAULT_PROGRAM_DESC[n], priceResident: PRICE_R[n], priceNon: PRICE_N[n] })),
  schedule: [2, 5, 6, 0].flatMap(sesi),
  levels: MATERI.map(({ name, badge }) => ({ name, badge }))
};

// nama resmi pelatih utama lengkap dengan gelarnya, walau di akun/kelas tertulis singkat; pelatih lain tetap namanya sendiri
export const namaPelatih = n => { const full = DEFAULT_PROFILE.coachName, b = x => String(x || '').split(',')[0].trim().toLowerCase().replace(/\s+/g, ' '); return !b(n) || b(n) === b(full) ? full : n; };

// ---------- siklus kelas ----------
// Kelas masuk ke suatu siklus karena dimasukkan pelatih di Jadwal → Siklus: classes.siklus = { nomor: [tanggal pertemuan] }.
// Kelas yang belum punya data itu dibaca dari bentuk lama (startCycle + sessionDates + laporan).
const perOf = c => +c.totalSessions || 4;
const geserHari = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return ymd(x); };
// n tanggal pertemuan pertama. Setelah daftar di Jadwal habis, lanjut otomatis tiap minggu di hari kelasnya.
function tanggalPertemuan(c, n) {
  const out = [...new Set((c.sessionDates && c.sessionDates.length ? c.sessionDates : genSessions(c.startDate || ymd(), c.day, perOf(c))))].sort();
  while (out.length < n) { let d = geserHari(out[out.length - 1], 7); const beda = ((+c.day - new Date(d + 'T00:00:00').getDay()) + 10) % 7 - 3; out.push(geserHari(d, beda)); }
  return out;
}
// bentuk lama: siklus menyambung otomatis sejak tanggal mulai
function petaLama(c, reports) {
  const per = perOf(c), rs = reports.filter(r => r.classId === c.id).sort((a, b) => a.date.localeCompare(b.date));
  const d0 = tanggalPertemuan(c, 1)[0], pre = rs.filter(r => r.date < d0), post = rs.filter(r => r.date >= d0);
  // laporan sebelum tanggal mulai = siklus-siklus terdahulu
  const lama = []; for (let i = 0; i < pre.length; i += per) lama.push(pre.slice(i, i + per));
  const awal = Math.max(+c.startCycle || 1, lama.length + 1);
  const out = lama.map((reps, i) => ({ k: awal - lama.length + i, slots: reps.map((r, j) => ({ n: j + 1, date: r.date, r })) }));
  // laporan sesudahnya menempati pertemuan sesuai tanggalnya; yang tidak persis masuk ke pertemuan kosong terdekat
  const isi = {}; let dates = tanggalPertemuan(c, per); const akhir = rs.length ? rs[rs.length - 1].date : '';
  while (dates[dates.length - 1] <= akhir) dates = tanggalPertemuan(c, dates.length + per);
  const sisa = []; post.forEach(r => { const x = dates.indexOf(r.date); if (x >= 0 && !isi[x]) isi[x] = r; else sisa.push(r); });
  sisa.forEach(r => { let x = 0; while (x + 1 < dates.length && dates[x + 1] <= r.date) x++; while (isi[x]) x++; isi[x] = r; });
  const jml = Math.max(-1, ...Object.keys(isi).map(Number)) + 1; const siklus = Math.max(1, Math.ceil(jml / per)) + 1; dates = tanggalPertemuan(c, siklus * per);
  for (let s = 0; s < siklus; s++) out.push({ k: awal + s, i0: s * per, slots: Array.from({ length: per }, (_, j) => ({ n: j + 1, i: s * per + j, date: isi[s * per + j] ? isi[s * per + j].date : dates[s * per + j], r: isi[s * per + j] })) });
  return { per, all: out, awal };
}
function siklusMap(c, reports) {
  if (c.siklus) return c.siklus;
  const { all, awal } = petaLama(c, reports), out = {};
  all.forEach(x => { if (x.k === awal || x.slots.some(t => t.r)) out[x.k] = x.slots.map(t => t.date); });
  return out;
}
// data yang disimpan di kelas; sessionDates/startDate/startCycle mengikuti siklus terakhir (dipakai kalender)
export function tulisSiklus(map) {
  const k = Math.max(0, ...Object.keys(map).map(Number)), d = [...(map[k] || [])].sort();
  return { siklus: map, sessionDates: d, startCycle: k || 1, ...(d.length ? { startDate: d[0] } : {}) };
}
export const mingguan = (d, n) => d ? Array.from({ length: n }, (_, i) => geserHari(d, i * 7)) : [];
// usulan tanggal pertemuan 1 untuk siklus k: menyambung siklus sebelumnya / mendahului siklus sesudahnya, di hari kelasnya
export function usulTanggal(c, map, k) {
  const pas = d => geserHari(d, ((+c.day - new Date(d + 'T00:00:00').getDay()) + 10) % 7 - 3), ks = Object.keys(map).map(Number).filter(q => (map[q] || []).length).sort((a, b) => a - b);
  const pre = ks.filter(q => q < k).pop(), post = ks.find(q => q > k), per = perOf(c);
  if (pre) { const d = [...map[pre]].sort().pop(); return pas(geserHari(d, 7 + (k - pre - 1) * per * 7)); }
  if (post) return pas(geserHari([...map[post]].sort()[0], -7 * per * (post - k)));
  return genSessions(ymd(), c.day, 1)[0];
}
// semua siklus kelas: { k, slots: [{ n, i, k, date, r }] }; r = laporan yang mengisi pertemuan itu
function peta(c, reports) {
  const map = siklusMap(c, reports), rs = reports.filter(r => r.classId === c.id).sort((a, b) => a.date.localeCompare(b.date));
  const all = Object.keys(map).map(Number).sort((a, b) => a - b).map(k => ({ k, slots: [...map[k]].sort().map(date => ({ k, date })) }));
  const lepas = []; rs.forEach(r => { const t = all.flatMap(x => x.slots).find(t => t.date === r.date && !t.r); if (t) t.r = r; else lepas.push(r); });
  // laporan di luar tanggal siklus mana pun tetap ditampilkan sebagai pertemuan tambahan, jangan sampai hilang
  lepas.forEach(r => { const x = all.filter(y => y.slots.length && y.slots[0].date <= r.date).pop() || all[0]; if (x) x.slots.push({ k: x.k, date: r.date, r }); });
  all.forEach(x => x.slots.sort((a, b) => a.date.localeCompare(b.date)).forEach((t, i) => { t.i = i; t.n = i + 1; }));
  return { all, map };
}
// evaluasi siklus (materi & bintang) diisi sekali setelah absen lengkap; disimpan di classes.evals.s<k> = { materials, at, by }
export const evalOf = (c, k) => (c.evals || {})['s' + k] || null;
// done = absen lengkap; siap = absen lengkap + evaluasi terisi (dokumen terbuka).
// Siklus lama yang materinya dulu diisi tiap pertemuan, atau dokumennya sudah dibuat, tetap dianggap siap.
const bentuk = (x, c) => { const per = x.slots.length, reps = x.slots.filter(t => t.r).map(t => t.r), ev = evalOf(c, x.k), done = per > 0 && reps.length >= per, d = docOf(c, x.k);
  const siap = done && !!(ev || d.lap || d.inv || reps.every(r => (r.materials || []).length));
  return { k: x.k, slots: x.slots, reps, per, done, siap, ev, mats: ev ? ev.materials || [] : [...new Set(reps.flatMap(r => r.materials || []))], from: reps.length ? reps[0].date : '', until: reps.length ? reps[reps.length - 1].date : '' }; };
// siklus yang sudah punya laporan
export function cyclesOf(c, reports) { return peta(c, reports).all.map(x => bentuk(x, c)).filter(x => x.reps.length); }
// posisi kelas sekarang. run/next = null bila semua siklusnya sudah terisi (kelas belum dimasukkan ke siklus berikutnya)
export function cycleState(c, reports) {
  const { all, map } = peta(c, reports), cys = all.map(x => bentuk(x, c));
  const run = cys.find(x => x.slots.some(t => !t.r)) || null, x = run || cys[cys.length - 1] || { k: 0, slots: [], reps: [], per: perOf(c) };
  return { cys, map, run, k: x.k, per: x.per, slots: x.slots, filled: x.reps.length, next: run ? run.slots.find(t => !t.r) : null,
    baru: (cys.length ? cys[cys.length - 1].k : 0) + 1, // siklus berikutnya yang bisa dimasuki
    // siklus lengkap paling lama yang laporan/invoicenya belum dibuat
    wait: cys.find(x => x.done && !(docOf(c, x.k).lap && docOf(c, x.k).inv)) || null };
}
// raport siklus k tampil di akun orang tua hanya kalau dicentang admin: classes.raportTampil = { s<k>: true }
export const tampilOrtu = (c, k) => !!(c.raportTampil || {})['s' + k];

// ---------- peserta siklus ----------
// classes.libur = { s<k>: [idSiswa] } libur di siklus itu saja; classes.keluar = { idSiswa: k } tidak lanjut mulai siklus k.
// Kalau status siswanya diaktifkan lagi, catatan keluar tidak berlaku.
export function posisiSiklus(c, s, k) {
  const aktif = (s.status || 'Aktif') === 'Aktif', mulai = (c.keluar || {})[s.id];
  if (!aktif && (!mulai || k >= mulai)) return 'keluar';
  return ((c.libur || {})['s' + k] || []).includes(s.id) ? 'libur' : 'ikut';
}
export const pesertaSiklus = (c, k, students) => students.filter(s => s.classId === c.id && posisiSiklus(c, s, k) === 'ikut');
// ditagih pada bulan itu? Libur/berhenti di semua siklus kelasnya pada bulan tsb → tidak ditagih
export function ditagih(s, c, month) {
  const aktif = (s.status || 'Aktif') === 'Aktif'; if (!c) return aktif;
  const ks = Object.entries(c.siklus || {}).filter(([, d]) => d.some(x => x.startsWith(month))).map(([k]) => +k);
  return ks.length ? ks.some(k => posisiSiklus(c, s, k) === 'ikut') : aktif;
}

// ganti tanggal satu pertemuan di siklusnya; ikut = pertemuan sesudahnya (yang belum diisi) ikut bergeser
export function geserPertemuan(st, slot, baru, ikut) {
  const cy = st.cys.find(x => x.k === slot.k), beda = Math.round((new Date(baru + 'T00:00:00') - new Date(slot.date + 'T00:00:00')) / 864e5);
  const out = cy.slots.map((t, j) => j === slot.i ? baru : ikut && j > slot.i && !t.r ? geserHari(t.date, beda) : t.date);
  if (slot.i > 0 && out[slot.i] <= out[slot.i - 1]) throw new Error('Tanggal harus sesudah pertemuan sebelumnya');
  if (out[slot.i + 1] && out[slot.i] >= out[slot.i + 1]) throw new Error('Tanggal melewati pertemuan berikutnya. Centang "Pertemuan sesudahnya ikut bergeser".');
  const lain = st.cys.find(x => x.k !== cy.k && x.slots.some(t => out.includes(t.date))); if (lain) throw new Error(`Tanggal bentrok dengan siklus ${lain.k}. Ubah dulu di Jadwal → Siklus.`);
  return tulisSiklus({ ...st.map, [cy.k]: out });
}
// tanda dokumen siklus yang sudah dibuat (disimpan di data kelas): { lap: tanggal, inv: tanggal }
export const docOf = (c, k) => (c.docs || {})['s' + k] || {};
