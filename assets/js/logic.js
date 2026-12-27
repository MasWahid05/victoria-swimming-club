// Logika bisnis bersama (level, progres, absensi, template)
import { ymd, uid } from './ui.js?v=20261227a';

export const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
export const levelOf = (s, levels) => levels.find(l => l.id === s.levelId) || null;
// ---------- bintang 1–5 per tahap ----------
// stars[id] = 1..5; skills[id] = tanggal saat mencapai bintang 5 (= dikuasai)
export const MAX_STAR = 5;
export const starOf = (s, id) => (s && s.skills && s.skills[id]) ? MAX_STAR : Math.min(MAX_STAR - 1, +((s && s.stars) || {})[id] || 0);
export function starPatch(s, id, n, date = ymd()) {
  const skills = { ...(s.skills || {}) }, stars = { ...(s.stars || {}) };
  if (n >= MAX_STAR) { skills[id] = skills[id] || date; stars[id] = MAX_STAR; }
  else { delete skills[id]; if (n > 0) stars[id] = n; else delete stars[id]; }
  return { skills, stars };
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

const L = (order, name, badge, comps) => ({ order, name, badge, competencies: comps.map(n => ({ id: uid(), name: n })) });
export const defaultLevels = () => [
  L(1, 'Gaya Bebas', 'Lencana Gaya Bebas', ['Meniup gelembung di dalam air', 'Mengapung telungkup (star float) 5 detik', 'Meluncur telungkup 3 meter', 'Tendangan gaya bebas tanpa papan 10 m', 'Gerakan lengan gaya bebas 10 m', 'Ambil napas ke samping', 'Gaya bebas terkoordinasi 25 m']),
  L(2, 'Gaya Punggung', 'Lencana Gaya Punggung', ['Mengapung telentang dengan bantuan', 'Meluncur telentang 3 meter', 'Tendangan kaki gaya punggung 10 m', 'Gerakan lengan gaya punggung 10 m', 'Gaya punggung dasar 10 m', 'Gaya punggung 25 m']),
  L(3, 'Gaya Dada', 'Lencana Gaya Dada', ['Meluncur & posisi badan gaya dada', 'Tendangan gaya dada', 'Gerakan lengan gaya dada', 'Ambil napas gaya dada', 'Gaya dada terkoordinasi 15 m', 'Gaya dada 25 m']),
  L(4, 'Gaya Kupu-kupu', 'Lencana Gaya Kupu-kupu', ['Gerakan badan bergelombang', 'Tendangan lumba-lumba', 'Gerakan lengan gaya kupu-kupu', 'Ambil napas gaya kupu-kupu', 'Gaya kupu-kupu dasar 10 m', 'Gaya kupu-kupu 25 m'])
].map(l => ({ ...l, gaya: true }));
// kurikulum lama (7 level) belum bertanda "gaya"
export const isGaya = levels => levels.length > 0 && levels.every(l => l.gaya);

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
  levels: ['Gaya Bebas', 'Gaya Punggung', 'Gaya Dada', 'Gaya Kupu-kupu'].map(name => ({ name, badge: 'Lencana ' + name }))
};

// ---------- siklus kelas: laporan pertemuan dikelompokkan per 4 (atau sesuai "Sesi per paket") ----------
export function cyclesOf(c, reports) {
  const per = +c.totalSessions || 4;
  const rs = reports.filter(r => r.classId === c.id).sort((a, b) => a.date.localeCompare(b.date));
  const out = [];
  for (let i = 0; i < rs.length; i += per) { const reps = rs.slice(i, i + per); out.push({ k: out.length + 1, reps, per, done: reps.length >= per, from: reps[0].date, until: reps[reps.length - 1].date }); }
  return out;
}
// posisi kelas sekarang: siklus ke berapa, pertemuan berikutnya ke berapa, dan siklus lengkap yang menunggu dokumen
export function cycleState(c, reports) {
  const cys = cyclesOf(c, reports), per = +c.totalSessions || 4, last = cys[cys.length - 1];
  const run = last && !last.done ? last : null;
  return { cys, per, k: run ? run.k : cys.length + 1, filled: run ? run.reps.length : 0, next: run ? run.reps.length + 1 : 1, // siklus lengkap paling lama yang laporan/invoicenya belum dibuat
    wait: cys.find(x => x.done && !(docOf(c, x.k).lap && docOf(c, x.k).inv)) || null };
}
// tanda dokumen siklus yang sudah dibuat (disimpan di data kelas): { lap: tanggal, inv: tanggal }
export const docOf = (c, k) => (c.docs || {})['s' + k] || {};
// tanggal pertemuan yang paling mungkin mau diisi: hari ini bila memang harinya, kalau tidak hari latihan terakhir yang belum ada laporannya
export function dateToFill(c, reports) {
  const now = new Date(), today = ymd(now); if (now.getDay() === +c.day) return today;
  const d = new Date(now); d.setDate(d.getDate() - ((d.getDay() - c.day + 7) % 7)); const prev = ymd(d);
  const last = reports.filter(r => r.classId === c.id).map(r => r.date).sort().pop() || '';
  return prev > last && prev >= (c.startDate || '') ? prev : today;
}
