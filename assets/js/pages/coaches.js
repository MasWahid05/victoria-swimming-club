import { S, list, set, update, remove, ROLE_LABEL } from '../data.js?v=20261230b';
import { $, $$, esc, ic, paint, toast, busy, pageHead, empty, avatar, sel, confirmDlg, waLink, tglS } from '../ui.js?v=20261230b';

export default async function (root) {
  root.innerHTML = pageHead('Pelatih & Pengguna', 'Undang pelatih dan atur peran setiap akun') + '<div id="team"></div>';
  await team($('#team', root));
}

export async function team(box) {
  const [users, invites] = await Promise.all([list('users'), list('invites')]);
  const staff = users.filter(u => ['owner', 'head', 'coach'].includes(u.role));
  const parents = users.filter(u => u.role === 'parent');
  const pendingInv = invites.filter(i => !i.idMasuk && !users.some(u => u.email === i.id));
  const link = location.origin + location.pathname;
  const roleSel = u => u.role === 'owner' || u.id === S.user.uid ? `<span class="badge pri">${ROLE_LABEL[u.role]}</span>` : sel('r', [['coach', 'Pelatih'], ['head', 'Kepala Pelatih'], ['parent', 'Orang Tua']], u.role, `data-u="${u.id}" aria-label="Peran ${esc(u.name)}" style="width:auto;min-height:38px"`);
  const row = u => `<div class="item">${avatar(u.name)}<div class="grow"><div class="t">${esc(u.name)}</div><div class="s">${esc(u.idMasuk ? 'ID: ' + u.idMasuk : u.email)}${u.role === 'parent' ? ` · ${(u.studentIds || []).length} anak` : ''}</div></div>${roleSel(u)}${u.role !== 'owner' && u.id !== S.user.uid ? `<button class="icon-btn" data-rm="${u.id}" title="Hapus peran" aria-label="Hapus peran ${esc(u.name)}">${ic('user-minus')}</button>` : ''}</div>`;
  box.innerHTML = `<div class="card"><h2>Undang via Email</h2><p class="muted small">Pelatih masuk dengan email ini (Google atau email+sandi) dan langsung mendapat perannya.</p>
    <form id="inv" class="row gap" style="flex-wrap:wrap"><input type="email" name="email" required placeholder="email pelatih…" style="flex:2;min-width:200px" aria-label="Email pelatih">
    ${sel('role', [['coach', 'Pelatih'], ['head', 'Kepala Pelatih']], 'coach', 'style="flex:1;min-width:150px" aria-label="Peran"')}<button class="btn pri" id="ib">${ic('send')} Undang</button></form>
    ${pendingInv.length ? `<p class="sec-title" style="margin-top:1rem">Undangan belum dipakai</p><div class="list" style="margin-top:.5rem">${pendingInv.map(i => `<div class="item"><span class="av sm">${ic('mail')}</span><div class="grow"><div class="t">${esc(i.id)}</div><div class="s">${ROLE_LABEL[i.role]} · ${tglS((i.createdAt || '').slice(0, 10))}</div></div><a class="icon-btn" target="_blank" rel="noopener" title="Kirim via WA" href="${waLink('', `Halo! Anda diundang sebagai ${ROLE_LABEL[i.role]} di ${S.settings.name}. Masuk dengan email ${i.id} di: ${link}`)}">${ic('message-circle')}</a><button class="icon-btn" data-ri="${esc(i.id)}" aria-label="Batalkan undangan">${ic('x')}</button></div>`).join('')}</div>` : ''}
  </div>
  <div class="card"><div class="card-h"><h2>Tim Pelatih</h2><span class="muted small">${staff.length} akun</span></div><div class="list">${staff.map(row).join('')}</div></div>
  <div class="card"><div class="card-h"><h2>Akun Orang Tua</h2><span class="muted small">${parents.length} akun</span></div>${parents.length ? `<div class="list">${parents.map(row).join('')}</div>` : '<p class="muted">Buat akunnya di menu <a href="#/akunortu"><b>Akun Orang Tua</b></a>.</p>'}</div>`;
  paint();
  const again = () => team(box);
  $('#inv', box).onsubmit = e => {
    e.preventDefault(); const f = e.target; const email = f.email.value.trim().toLowerCase();
    busy($('#ib', box), async () => {
      const ex = users.find(u => u.email === email);
      if (ex) { await update('users', ex.id, { role: f.role.value }); toast(`${ex.name} sekarang ${ROLE_LABEL[f.role.value]}`); }
      else { await set('invites', email, { email, role: f.role.value, studentIds: [], classIds: [], by: S.profile.name, createdAt: new Date().toISOString() }); toast('Undangan dibuat untuk ' + email); }
      again();
    });
  };
  $$('select[data-u]', box).forEach(s => s.onchange = async () => {
    try { await update('users', s.dataset.u, { role: s.value }); toast('Peran diperbarui'); } catch (e) { toast(e.message, 'err'); again(); }
  });
  $$('[data-rm]', box).forEach(b => b.onclick = async () => {
    const u = users.find(x => x.id === b.dataset.rm);
    if (await confirmDlg(`Cabut akses ${u.name}? Akun akan kembali berstatus "menunggu persetujuan".`, 'Cabut akses')) busy(b, async () => { await update('users', u.id, { role: 'pending', studentIds: [], classIds: [] }); toast('Akses dicabut'); again(); });
  });
  $$('[data-ri]', box).forEach(b => b.onclick = () => busy(b, async () => { await remove('invites', b.dataset.ri); toast('Undangan dibatalkan'); again(); }));
}
