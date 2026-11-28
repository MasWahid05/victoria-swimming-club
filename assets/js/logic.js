// Logika bisnis bersama (level, progres, absensi, template)
import { ymd, uid } from './ui.js?v=20261128g';

export const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
export const levelOf = (s, levels) => levels.find(l => l.id === s.levelId) || null;
export function progress(s, level) {
  if (!level) return { done: 0, total: 0, pct: 0 };
  const comps = level.competencies || [];
  const done = comps.filter(c => s.skills && s.skills[c.id]).length;
  return { done, total: comps.length, pct: comps.length ? Math.round(done / comps.length * 100) : 0 };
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
  if (!nx) throw new Error('Siswa sudah di level tertinggi');
  const cur = levelOf(s, levels);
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
  L(1, 'Level 1 — Adaptasi Air', 'Water Safety Badge', ['Masuk & keluar kolam dengan aman', 'Berjalan di air setinggi dada', 'Membasahi wajah tanpa takut', 'Meniup gelembung di dalam air', 'Memasukkan wajah ke air 5 detik', 'Berpegangan di tepi sambil menendang', 'Melompat masuk ke air dengan bantuan', 'Memahami aturan keselamatan kolam']),
  L(2, 'Level 2 — Kepercayaan Air', 'Water Confidence Badge', ['Mengapung telungkup (star float) 5 detik', 'Mengapung telentang dengan bantuan', 'Berdiri kembali dari posisi mengapung', 'Meluncur telungkup 3 meter', 'Meluncur telentang 3 meter', 'Mengambil benda di dasar kolam dangkal', 'Bobbing — napas berirama 10 kali', 'Tendangan kaki dengan papan 5 meter']),
  L(3, 'Level 3 — Gaya Dasar', 'Basic Stroke Badge', ['Tendangan gaya bebas tanpa papan 10 m', 'Gerakan lengan gaya bebas 10 m', 'Ambil napas ke samping', 'Gaya punggung dasar 10 m', 'Meluncur dengan tolakan dinding', 'Mengapung tegak (treading) 15 detik', 'Renang 15 m tanpa berhenti']),
  L(4, 'Level 4 — Pengembangan Gaya', 'Stroke Master Badge', ['Gaya bebas terkoordinasi 25 m', 'Gaya punggung 25 m', 'Tendangan gaya dada', 'Gerakan lengan gaya dada', 'Gaya dada terkoordinasi 15 m', 'Treading water 30 detik', 'Pembalikan sederhana (open turn)']),
  L(5, 'Level 5 — Teknik Lanjutan', 'Advanced Technique Badge', ['Gaya bebas napas bilateral 50 m', 'Gaya dada 25 m', 'Tendangan lumba-lumba', 'Gaya kupu-kupu dasar 10 m', 'Flip turn gaya bebas', 'Start dari tepi kolam', 'Renang 100 m gaya campuran ringan']),
  L(6, 'Level 6 — Pra-Kompetisi', 'Pre-Competition Badge', ['Gaya kupu-kupu 25 m', 'Start dari balok start', 'Pembalikan sesuai aturan tiap gaya', 'Renang 200 m tanpa berhenti', 'Menjaga tempo dengan pace clock', 'Dolphin kick bawah air 5 m']),
  L(7, 'Level 7 — Kompetisi', 'Competition Champion Badge', ['100 m gaya ganti perorangan', 'Mencapai target waktu 50 m gaya bebas', 'Strategi lomba & pemanasan', 'Estafet & pergantian perenang', 'Mengikuti lomba resmi / simulasi'])
];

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
  levels: [['Level 1 — Adaptasi Air', 'Water Safety Badge'], ['Level 2 — Kepercayaan Air', 'Water Confidence Badge'], ['Level 3 — Gaya Dasar', 'Basic Stroke Badge'], ['Level 4 — Pengembangan Gaya', 'Stroke Master Badge'], ['Level 5 — Teknik Lanjutan', 'Advanced Technique Badge'], ['Level 6 — Pra-Kompetisi', 'Pre-Competition Badge'], ['Level 7 — Kompetisi', 'Competition Champion Badge']].map(([name, badge]) => ({ name, badge }))
};
