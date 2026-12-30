// AKUN ORANG TUA — ID masuk = nama anak, sandi sementara dibuat sistem, dikirim admin lewat WhatsApp,
// lalu wajib diganti orang tua saat pertama masuk (lihat renderGanti di main.js).
import { S, DEMO, list, update, sekaligus, buatAkunOrtu, isAdmin } from '../data.js?v=20261230d';
import { $, $$, esc, ic, paint, toast, modal, confirmDlg, busy, pageHead, empty, avatar, waLink, copyText } from '../ui.js?v=20261230d';
import { sortName } from '../logic.js?v=20261230d';

const alamat = () => location.origin + location.pathname + '?raport'; // ?raport: alamat baru supaya WhatsApp mengambil kartu gambarnya
// kelas yang pernah diikuti anak (supaya raport kelas lamanya tetap terbaca) + kelasnya sekarang
const kelasAnak = (s, att) => [...new Set([...att.filter(a => (a.records || {})[s.id]).map(a => a.classId), s.classId].filter(Boolean))];
const sama = (a = [], b = []) => a.length === b.length && a.every(x => b.includes(x));

export const pesanAkun = (s, a) => [`Selamat pagi ${/^(ibu|bapak|bpk|pak|bu)\b/i.test(s.parentName || '') ? s.parentName : 'Bapak/Ibu' + (s.parentName ? ' ' + s.parentName : '')} 🙏`, '', `Berikut akun untuk melihat raport renang *${s.name}* di ${S.settings.name}:`, '',
  `🌐 ${alamat()}`, `👤 ID: *${a.id}*`, `🔑 Kata sandi sementara: *${a.sandi}*`, '',
  'Saat pertama masuk, Bapak/Ibu akan diminta membuat kata sandi sendiri. Mohon jangan dibagikan ke orang lain ya. Terima kasih 🙏', S.settings.name].join('\n');

// buat akun baru, atau sandi baru bila orang tua lupa (akun lama otomatis tidak berlaku)
async function buat(s) {
  const [students, att, users] = await Promise.all([list('students'), list('attendance'), list('users')]);
  const lama = s.akunOrtu;
  // dua anak bernama sama: yang kedua memakai angka di belakang
  let id = lama && lama.id; if (!id) { const ada = students.filter(x => x.id !== s.id && x.akunOrtu).map(x => x.akunOrtu.id); id = s.name; for (let n = 2; ada.includes(id); n++) id = `${s.name} ${n}`; }
  const { email, sandi, tulis } = await buatAkunOrtu(id);
  const cids = kelasAnak(s, att), akun = { id, email, dibuat: new Date().toISOString() };
  const ops = [['set', 'invites', email, { email, role: 'parent', studentIds: [s.id], classIds: cids, name: s.parentName || `Orang tua ${s.name}`, idMasuk: id, gantiSandi: true, by: S.profile.name, createdAt: akun.dibuat }],
    ['update', 'students', s.id, { akunOrtu: akun }], ...tulis];
  if (lama && lama.email !== email) { ops.push(['remove', 'invites', lama.email]); users.filter(u => u.email === lama.email && u.role === 'parent').forEach(u => ops.push(['remove', 'users', u.id])); }
  await sekaligus(ops); s.akunOrtu = akun;
  return { id, sandi };
}

export function akunOrtu(s, selesai = () => { }, lain) {
  if (!isAdmin()) return toast('Hanya admin yang bisa membuat akun orang tua', 'err');
  const ada = s.akunOrtu;
  const m = modal({ title: `Akun orang tua · ${s.name}`, body: `<p style="margin-top:0">ID untuk masuk: <b>${esc(ada ? ada.id : s.name)}</b></p><p class="muted small">${ada ? 'Lupa kata sandi? Buat sandi sementara yang baru. Sandi lama langsung tidak berlaku, ID-nya tetap sama.' : 'Sistem membuat kata sandi sementara untuk Anda kirim lewat WhatsApp. Saat pertama masuk, orang tua wajib menggantinya dengan kata sandi sendiri.'}</p>
      ${lain && !ada ? '<button type="button" class="lnk" id="ae">Orang tua mau masuk dengan email Google</button>' : ''}`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="ab">${ic('key-round')} ${ada ? 'Buat sandi baru' : 'Buat akun'}</button>` });
  const ae = $('#ae', m.el); if (ae) ae.onclick = () => { m.close(); lain(); };
  $('#ab', m.el).onclick = e => busy(e.currentTarget, async () => {
    const a = await buat(s), pesan = pesanAkun(s, a);
    $('.modal-b', m.el).innerHTML = `<div class="note ok">${ic('circle-check')}<div><b>Akun siap.</b> Kirim sekarang: kata sandi ini hanya ditampilkan sekali.</div></div>
      <div class="kv" style="margin-top:1rem"><div><small>ID</small><b>${esc(a.id)}</b></div><div><small>Kata sandi sementara</small><b id="as" style="font-family:monospace;font-size:1.15rem">${esc(a.sandi)}</b></div></div>
      ${s.parentPhone ? '' : '<p class="muted small">Nomor WhatsApp orang tua belum diisi, jadi Anda memilih kontaknya sendiri di WhatsApp.</p>'}${DEMO ? '<p class="muted small">Mode Demo: akun ini hanya contoh.</p>' : ''}`;
    $('.modal-f', m.el).innerHTML = `<button class="btn ghost" data-x>Selesai</button><button class="btn ghost" id="ac">${ic('copy')} Salin</button><a class="btn wa" target="_blank" rel="noopener" href="${waLink(s.parentPhone || '', pesan)}">${ic('message-circle')} Kirim WA</a>`;
    $('#ac', m.el).onclick = () => copyText(pesan); paint(); selesai();
  });
}

// status akun: belum dibuat → belum masuk → belum ganti sandi → aktif
const statusAkun = (s, users) => { if (!s.akunOrtu) return ['', 'Belum ada akun']; const u = users.find(x => x.email === s.akunOrtu.email); return !u ? ['warn', 'Belum masuk'] : u.gantiSandi ? ['warn', 'Belum ganti sandi'] : ['ok', 'Aktif']; };

export default async function render(root) {
  const [students, users] = await Promise.all([list('students'), list('users')]); await selaraskan().catch(() => { });
  const xs = students.filter(s => (s.status || 'Aktif') === 'Aktif' || s.akunOrtu).sort(sortName), n = xs.filter(s => s.akunOrtu).length;
  root.innerHTML = pageHead('Akun Orang Tua', 'ID masuk memakai nama anak. Kata sandi sementara dikirim lewat WhatsApp dan wajib diganti saat pertama masuk.') +
    `<div class="card"><div class="card-h"><h2>Daftar siswa</h2><span class="muted small">${n} dari ${xs.length} punya akun</span></div>${xs.length ? `<div class="list">${xs.map(s => { const [t, l] = statusAkun(s, users); return `<div class="item">${avatar(s.name, 'sm')}<div class="grow"><div class="t">${esc(s.akunOrtu ? s.akunOrtu.id : s.name)}</div><div class="s"><span class="badge ${t}">${l}</span></div></div><button class="btn ${s.akunOrtu ? 'ghost' : 'pri'} sm" data-ao="${s.id}">${s.akunOrtu ? 'Sandi baru' : 'Buat akun'}</button></div>`; }).join('')}</div>` : empty('Belum ada siswa', 'users')}</div>`;
  $$('[data-ao]', root).forEach(b => b.onclick = () => akunOrtu(students.find(s => s.id === b.dataset.ao), () => render(root).then(paint)));
}

// anak pindah kelas → akun orang tuanya ikut mendapat kelas yang baru
export async function selaraskan() {
  if (!isAdmin()) return;
  const [students, att, users, invites] = await Promise.all([list('students'), list('attendance'), list('users'), list('invites')]), ops = [];
  const cek = (col, d) => { if (d.role !== 'parent' || !(d.studentIds || []).length) return; const cids = [...new Set([...(d.classIds || []), ...students.filter(s => d.studentIds.includes(s.id)).flatMap(s => kelasAnak(s, att))])]; if (!sama(cids, d.classIds)) ops.push(['update', col, d.id, { classIds: cids }]); };
  users.forEach(u => cek('users', u)); invites.filter(i => !users.some(u => u.email === i.id)).forEach(i => cek('invites', i));
  if (ops.length) await sekaligus(ops);
}
