// Lapisan data: Firebase (online) atau penyimpanan lokal (Mode Demo)
import { firebaseConfig } from './config.js?v=20261230c';
import { uid, ymd } from './ui.js?v=20261230c';
import { defaultLevels, DEFAULT_SETTINGS, genSessions } from './logic.js?v=20261230c';

export const DEMO = !firebaseConfig.apiKey || /GANTI/.test(firebaseConfig.apiKey);
const G = 'https://www.gstatic.com/firebasejs/10.12.2/';
let F = null;
export const S = { user: null, profile: null, settings: null };
export const role = () => (S.profile && S.profile.role) || 'none';
export const isStaff = () => ['owner', 'head', 'coach'].includes(role());
export const isAdmin = () => ['owner', 'head'].includes(role());
export const ROLE_LABEL = { owner: 'Pemilik', head: 'Kepala Pelatih', coach: 'Pelatih', parent: 'Orang Tua', pending: 'Menunggu' };

// ---------- cache ----------
const cache = {};
const invalidate = col => { for (const k of Object.keys(cache)) if (k.startsWith(col + '|')) delete cache[k]; };
export const clearCache = () => { for (const k of Object.keys(cache)) delete cache[k]; };
const clean = o => JSON.parse(JSON.stringify(o));

// ---------- penyimpanan lokal (demo) ----------
const LKEY = 'swimpulse_demo_v3';
let mem = null;
function ldb() {
  if (!mem) {
    try { mem = JSON.parse(localStorage.getItem(LKEY)); } catch { mem = null; }
    if (!mem) { mem = seed(); lsave(); }
  }
  return mem;
}
function lsave() {
  try { localStorage.setItem(LKEY, JSON.stringify(mem)); }
  catch (e) { throw new Error('Penyimpanan perangkat penuh (Mode Demo). Kurangi foto atau sambungkan Firebase.'); }
}
export function resetDemo() { try { localStorage.removeItem(LKEY); } catch { } mem = null; clearCache(); }
function match(d, [f, op, v]) {
  const x = d[f];
  if (op === '==') return x == v; if (op === 'in') return v.includes(x);
  if (op === 'array-contains') return Array.isArray(x) && x.includes(v);
  if (op === '>=') return x >= v; if (op === '<=') return x <= v; return true;
}

// ---------- nama siswa selalu HURUF BESAR (dibaca maupun disimpan) supaya rapi di semua dokumen ----------
const B = x => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().toLocaleUpperCase('id-ID') : x;
const hadir = a => Array.isArray(a) ? a.map(n => typeof n === 'string' ? n.replace(/^(.*?)(\s*\(izin\))?$/i, (m, x, y) => B(x) + (y ? ' (izin)' : '')) : n) : a;
function besar(col, d) {
  if (!d) return d; const o = { ...d };
  if (col === 'students' && o.name) o.name = B(o.name);
  if (o.studentName) o.studentName = B(o.studentName);
  if (col === 'reports') {
    if (o.present) o.present = hadir(o.present); if (o.absent) o.absent = hadir(o.absent); if (o.trial) o.trial = B(o.trial);
    if (Array.isArray(o.achievements)) o.achievements = o.achievements.map(t => String(t).replace(/^(.+?)( — )/, (m, x, y) => B(x) + y));
  }
  return o;
}

// ---------- API data ----------
export async function list(col, where = []) {
  const key = col + '|' + JSON.stringify(where);
  if (cache[key]) return cache[key];
  let out;
  if (DEMO) {
    const t = ldb()[col] || {};
    out = Object.entries(t).map(([id, d]) => ({ id, ...d })).filter(d => where.every(w => match(d, w)));
  } else {
    const { collection, query, where: W, getDocs } = F.fs;
    const q = query(collection(F.db, col), ...where.map(w => W(...w)));
    out = (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
  }
  out = out.map(d => besar(col, d));
  cache[key] = out;
  return out;
}
export async function get(col, id) {
  if (DEMO) { const d = (ldb()[col] || {})[id]; return d ? besar(col, { id, ...clean(d) }) : null; }
  const s = await F.fs.getDoc(F.fs.doc(F.db, col, id));
  return s.exists() ? besar(col, { id: s.id, ...s.data() }) : null;
}
export async function add(col, data) {
  data = besar(col, data);
  invalidate(col);
  if (DEMO) { const id = uid(); (ldb()[col] ??= {})[id] = clean(data); lsave(); return id; }
  return (await F.fs.addDoc(F.fs.collection(F.db, col), clean(data))).id;
}
export async function set(col, id, data) {
  data = besar(col, data);
  invalidate(col);
  if (DEMO) { (ldb()[col] ??= {})[id] = clean(data); lsave(); return; }
  await F.fs.setDoc(F.fs.doc(F.db, col, id), clean(data));
}
export async function update(col, id, patch) {
  patch = besar(col, patch);
  invalidate(col);
  if (DEMO) { const t = ldb()[col] ??= {}; t[id] = { ...(t[id] || {}), ...clean(patch) }; lsave(); return; }
  await F.fs.updateDoc(F.fs.doc(F.db, col, id), clean(patch));
}
export async function remove(col, id) {
  invalidate(col);
  if (DEMO) { delete (ldb()[col] || {})[id]; lsave(); return; }
  await F.fs.deleteDoc(F.fs.doc(F.db, col, id));
}
// beberapa tulisan sekaligus: berhasil semua atau tidak sama sekali. ops = [['set'|'update'|'remove', koleksi, id, data], …]
export async function sekaligus(ops) {
  if (DEMO) { for (const [op, col, id, d] of ops) await ({ set, update, remove })[op](col, id, d); return; }
  const b = F.fs.writeBatch(F.db);
  for (const [op, col, id, d] of ops) { const r = F.fs.doc(F.db, col, id); if (op === 'remove') b.delete(r); else b[op](r, clean(besar(col, d))); }
  await b.commit(); ops.forEach(o => invalidate(o[1]));
}
export async function saveSettings(patch) {
  S.settings = { ...S.settings, ...patch };
  await update('settings', 'academy', patch);
}

// ---------- otentikasi ----------
let pendingName = '';
export async function start(cb) {
  if (DEMO) {
    let r = null; try { r = sessionStorage.getItem('swimpulse_demo_role'); } catch { }
    if (r) await demoProfile(r);
    cb(); return;
  }
  const [{ initializeApp, deleteApp }, A, FS] = await Promise.all([import(G + 'firebase-app.js'), import(G + 'firebase-auth.js'), import(G + 'firebase-firestore.js')]);
  const app = initializeApp(firebaseConfig);
  let db;
  try { db = FS.initializeFirestore(app, { localCache: FS.persistentLocalCache({ tabManager: FS.persistentMultipleTabManager() }) }); }
  catch { db = FS.getFirestore(app); }
  F = { app, initializeApp, deleteApp, db, fs: FS, fa: A, auth: A.getAuth(app) };
  A.onAuthStateChanged(F.auth, async u => {
    clearCache(); S.user = u; S.profile = null; S.settings = null; S.error = null;
    if (u) { try { await ensureProfile(u); } catch (e) { console.error(e); S.error = e; } }
    cb();
  });
}

async function ensureProfile(u) {
  const email = (u.email || '').toLowerCase();
  let st = await get('settings', 'academy');
  let p = await get('users', u.uid);
  if (!p) {
    let r = 'pending', extra = {};
    if (!st) {
      st = { ...DEFAULT_SETTINGS, ownerUid: u.uid };
      await set('settings', 'academy', st);
      r = 'owner';
    } else {
      const inv = await get('invites', email).catch(() => null);
      if (!inv && email.endsWith('@' + DOMAIN_ORTU)) throw new Error('Kata sandi akun ini sudah diperbarui admin. Silakan keluar, lalu masuk lagi dengan kata sandi yang baru.');
      if (inv) { r = inv.role; extra = { studentIds: inv.studentIds || [], classIds: inv.classIds || [], ...(inv.idMasuk ? { name: inv.name, idMasuk: inv.idMasuk, gantiSandi: true } : {}) }; }
    }
    p = { name: pendingName || u.displayName || email.split('@')[0], email, phone: '', role: r, studentIds: [], classIds: [], ...extra, createdAt: new Date().toISOString() };
    await set('users', u.uid, p);
    if (r === 'owner') {
      for (const l of defaultLevels()) await add('levels', l);
      await set('public', 'landing', { profile: null });
    }
    p = { id: u.uid, ...p };
  }
  S.profile = p; S.settings = st || { ...DEFAULT_SETTINGS };
}
export async function refreshProfile() {
  if (DEMO) { await demoProfile(S.profile.role); return; }
  if (F && F.auth.currentUser) { clearCache(); await ensureProfile(F.auth.currentUser); }
}
export async function loginGoogle() { await F.fa.signInWithPopup(F.auth, new F.fa.GoogleAuthProvider()); }
// ID orang tua = nama anak. Firebase butuh bentuk email, jadi nama diubah menjadi alamat dalam yang tidak bisa menerima surat.
// Sandi baru = akun baru bernomor (g2, g3, …); nomor terakhir dicatat di public/masuk dengan kunci teracak, tanpa nama anak.
const DOMAIN_ORTU = 'ortu.victoria.invalid';
const ringkas = id => String(id || '').normalize('NFD').toLowerCase().replace(/[^a-z0-9]+/g, '');
const emailOrtu = (id, g) => `${ringkas(id)}${g > 1 ? '.g' + g : ''}@${DOMAIN_ORTU}`;
const kunciId = async id => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('vsc-ortu|' + ringkas(id))))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
const nomorAkun = async id => +(((await get('public', 'masuk').catch(() => null)) || {}).g || {})[await kunciId(id)] || 1;
export const samaNama = (a, b) => ringkas(a) === ringkas(b);
export const POLA_SEMENTARA = /^[a-z2-9]{4}-[a-z2-9]{4}$/;
function sandiAcak() { const A = 'abcdefghjkmnpqrstuvwxyz23456789', o = []; while (o.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && o.length < 8) o.push(A[b % 31]); return o.slice(0, 4).join('') + '-' + o.slice(4).join(''); }
// membuat akun lewat sambungan terpisah, supaya admin tidak ikut keluar dari akunnya
export async function buatAkunOrtu(id) {
  if (!ringkas(id)) throw new Error('Nama siswa belum bisa dipakai sebagai ID');
  const sandi = sandiAcak(), dulu = await get('public', 'masuk'); let g = dulu && dulu.g && dulu.g[await kunciId(id)] || 1, email = emailOrtu(id, g);
  if (!DEMO) {
    const A = F.fa, app2 = F.initializeApp(firebaseConfig, 'akun-' + uid());
    try {
      const auth2 = A.initializeAuth(app2, { persistence: A.inMemoryPersistence });
      for (let coba = 0; ; coba++) {
        email = emailOrtu(id, g);
        try { await A.createUserWithEmailAndPassword(auth2, email, sandi); break; }
        catch (e) { if (e.code !== 'auth/email-already-in-use' || coba > 30) throw e; g++; }
      }
      await A.signOut(auth2);
    } finally { await F.deleteApp(app2).catch(() => { }); }
  }
  return { email, sandi, tulis: g > 1 ? [['set', 'public', 'masuk', { g: { ...((dulu && dulu.g) || {}), [await kunciId(id)]: g } }]] : [] };
}
export async function gantiSandi(baru) {
  if (!DEMO) await F.fa.updatePassword(F.auth.currentUser, baru);
  await update('users', S.user.uid, { gantiSandi: false, sandiDiganti: new Date().toISOString() });
  S.profile = { ...S.profile, gantiSandi: false };
}
export async function loginEmail(e, p) { const id = e.trim(); await F.fa.signInWithEmailAndPassword(F.auth, id.includes('@') ? id : emailOrtu(id, await nomorAkun(id)), p); }
export async function registerEmail(name, e, p) {
  pendingName = name.trim();
  const c = await F.fa.createUserWithEmailAndPassword(F.auth, e.trim(), p);
  await F.fa.updateProfile(c.user, { displayName: pendingName });
}
export async function resetPassword(e) { await F.fa.sendPasswordResetEmail(F.auth, e.trim()); }
export async function logout() {
  if (DEMO) { try { sessionStorage.removeItem('swimpulse_demo_role'); } catch { } S.profile = null; S.user = null; return; }
  await F.fa.signOut(F.auth);
}
export async function demoLogin(r) { try { sessionStorage.setItem('swimpulse_demo_role', r); } catch { } await demoProfile(r); }
async function demoProfile(r) {
  const id = 'demo-' + r;
  S.user = { uid: id, email: id + '@demo.local' };
  S.profile = await get('users', id);
  S.settings = await get('settings', 'academy');
}

// ---------- data contoh untuk Mode Demo (nama fiktif) ----------
function seed() {
  const db = { settings: {}, users: {}, levels: {}, classes: {}, students: {}, attendance: {}, reports: {}, payments: {}, announcements: {}, registrations: {}, invites: {}, public: {} };
  db.settings.academy = { ...DEFAULT_SETTINGS, name: 'Victoria Swimming Club (Demo)', address: 'Kolam Renang Tirta, Jl. Contoh No. 1', ownerUid: 'demo-owner' };
  const lv = defaultLevels(); const lvIds = lv.map(l => { const id = uid(); db.levels[id] = l; return id; });
  const today = new Date(); const back = n => { const d = new Date(today); d.setDate(d.getDate() - n); return ymd(d); };
  const cls = [
    { name: 'Regular N1', category: 'Regular', day: 0, start: '16:00', end: '17:00', levelId: lvIds[0], capacity: 8 },
    { name: 'Regular N2', category: 'Regular', day: 2, start: '16:00', end: '17:00', levelId: lvIds[1], capacity: 8 },
    { name: 'Regular N3', category: 'Regular', day: 2, start: '15:00', end: '16:00', levelId: lvIds[2], capacity: 8 },
    { name: 'Private P1', category: 'Private', day: 6, start: '07:30', end: '08:30', levelId: lvIds[0], capacity: 3 }
  ];
  const clsIds = cls.map(c => {
    const id = uid(); const sd = back(42);
    db.classes[id] = { ...c, coach: 'Pelatih Demo', location: 'Kolam Tirta', lane: '2', startDate: sd, totalSessions: 4, sessionDates: genSessions(sd, c.day, 8), status: 'Berjalan' };
    return id;
  });
  const names = [['Raka Pratama', 'L'], ['Nadia Putri', 'P'], ['Bima Saputra', 'L'], ['Alya Rahma', 'P'], ['Dafa Ramadhan', 'L'], ['Keisha Amalia', 'P'], ['Fikri Hidayat', 'L'], ['Salsa Nabila', 'P'], ['Gilang Mahesa', 'L'], ['Zahra Aulia', 'P'], ['Arka Wijaya', 'L'], ['Mira Lestari', 'P']];
  const stIds = names.map(([n, g], i) => {
    const ci = i < 4 ? 0 : i < 7 ? 1 : i < 10 ? 2 : 3; const c = db.classes[clsIds[ci]]; const level = db.levels[c.levelId];
    const skills = {}, stars = {}; lv.filter(l => l.order < level.order).forEach(l => l.competencies.forEach(k => { skills[k.id] = back(50); stars[k.id] = 5; }));
    level.competencies.forEach((k, j) => { if (j < (i % 5) + 1) { skills[k.id] = back(14 - j); stars[k.id] = 5; } else if (j < (i % 5) + 3) stars[k.id] = 4 - (j % 3); });
    const id = uid();
    db.students[id] = { name: n, gender: g === 'L' ? 'Laki-laki' : 'Perempuan', dob: `20${15 + (i % 6)}-0${(i % 9) + 1}-1${i % 9}`, program: ci === 3 ? 'Privat' : 'Reguler', category: c.category, classId: clsIds[ci], levelId: c.levelId, status: 'Aktif', parentName: 'Orang Tua ' + n.split(' ')[0], relation: 'Ibu', parentPhone: '0812000000' + String(i).padStart(2, '0'), parentEmail: '', emergencyName: '', emergencyPhone: '', medical: i === 3 ? 'Asma ringan — bawa inhaler' : '', consent: true, photoConsent: i % 4 !== 0, notes: '', joinedAt: back(60), skills, stars, levelHistory: [], createdAt: new Date().toISOString() };
    return id;
  });
  // absensi + laporan pertemuan yang sudah lewat: kelas 1 siklus lengkap, lainnya masih berjalan
  clsIds.forEach((cid, ci) => {
    const c = db.classes[cid]; const members = stIds.filter(s => db.students[s].classId === cid); const mats = db.levels[c.levelId].competencies.map(k => k.name);
    c.sessionDates.filter(d => d < ymd()).slice(0, [4, 2, 3, 0][ci]).forEach((d, k) => {
      const records = {}; members.forEach((s, j) => { records[s] = (j + k) % 7 === 3 ? 'A' : (j + k) % 9 === 5 ? 'S' : 'H'; });
      db.attendance[cid + '_' + d] = { classId: cid, date: d, records };
      const ids = members.filter(s => records[s] === 'H');
      db.reports[uid()] = { type: 'harian', classId: cid, className: c.name, date: d, label: '', materials: mats.slice(k, k + 2), presentIds: ids, present: ids.map(i => db.students[i].name), absent: members.filter(s => records[s] !== 'H').map(i => db.students[i].name), trial: '', photos: [], closing: DEFAULT_SETTINGS.dailyClosing, author: 'Pelatih Demo', createdAt: new Date().toISOString() };
    });
  });
  const m = ymd().slice(0, 7);
  stIds.slice(0, 7).forEach((s, i) => { db.payments[uid()] = { date: back(i + 1), month: m, studentId: s, studentName: db.students[s].name, category: db.students[s].category, amount: db.settings.academy.tariffs[db.students[s].category], method: i % 2 ? 'Transfer' : 'Tunai', status: 'Lunas', note: 'SPP ' + m, createdAt: new Date().toISOString() }; });
  db.announcements[uid()] = { title: 'Libur latihan tanggal merah', body: 'Latihan pada hari libur nasional ditiadakan dan diganti di pekan berikutnya. Terima kasih.', audience: 'Semua', date: back(2), author: 'Pemilik Demo', createdAt: new Date().toISOString() };
  db.users['demo-owner'] = { name: 'Pemilik Demo', email: 'pemilik@demo.local', phone: '', role: 'owner', studentIds: [], classIds: [] };
  db.users['demo-coach'] = { name: 'Pelatih Demo', email: 'pelatih@demo.local', phone: '', role: 'coach', studentIds: [], classIds: [] };
  db.users['demo-parent'] = { name: 'Orang Tua Raka', email: 'ortu@demo.local', phone: '', role: 'parent', studentIds: [stIds[0]], classIds: [clsIds[0]] };
  db.users['demo-pending'] = { name: 'Calon Orang Tua', email: 'calon@demo.local', phone: '', role: 'pending', studentIds: [], classIds: [] };
  db.registrations[uid()] = { uid: 'demo-pending', email: 'calon@demo.local', parentName: 'Calon Orang Tua', phone: '081200009999', studentName: 'Kirana Ayu', category: 'Regular', classId: clsIds[0], className: db.classes[clsIds[0]].name, status: 'menunggu', createdAt: new Date().toISOString() };
  db.public.landing = { plans: null, waAdmin: '' };
  return db;
}
