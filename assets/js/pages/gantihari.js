// GANTI HARI — pelatih berhalangan / kolam libur: pindahkan satu pertemuan ke tanggal pengganti
import { S, update } from '../data.js?v=20261227f';
import { $, esc, ic, paint, toast, busy, modal, sel, tgl, tglP, copyText, waLink } from '../ui.js?v=20261227f';
import { geserPertemuan } from '../logic.js?v=20261227f';

export const gantiInfo = (c, date) => (c.ganti || {})[date] || null;

// st = cycleState kelas, slot = pertemuan yang dipilih, selesai(tanggalBaru)
export function gantiHari(c, st, slot, selesai) {
  const buka = st.slots.filter(t => !t.r); let cur = buka.find(t => t.i === slot.i) || buka[0];
  const m = modal({
    title: 'Ganti hari latihan', body: `<form id="gf" class="form">
      <label class="f"><span>Pertemuan yang diganti</span>${sel('i', buka.map(t => [t.i, `Pertemuan ${t.n} · ${tgl(t.date)}`]), cur.i)}</label>
      <label class="f"><span>Hari pengganti</span><input type="date" name="t" required></label><p class="small" id="hr" style="margin:-.4rem 0 0"></p>
      <label class="f"><span>Alasan (opsional, ikut di pesan WA)</span><input name="a" placeholder="Coach berhalangan, kolam libur, …"></label>
      <label class="check"><input type="checkbox" name="ikut"> Pertemuan sesudahnya ikut bergeser</label>
      <p class="muted small" id="kt" style="margin:0"></p></form>`,
    foot: `<button class="btn ghost" data-x>Batal</button><button class="btn pri" id="go">${ic('check')} Ganti hari</button>`
  });
  const f = $('#gf', m.el);
  const hitung = () => {
    const t = f.t.value; $('#hr', m.el).textContent = t ? `→ ${tgl(t)}` : ''; const kt = $('#kt', m.el);
    if (!t) { kt.textContent = 'Kalau tidak dicentang, hanya pertemuan ini yang pindah. Pertemuan lain tetap di jadwalnya.'; return null; }
    try { const p = geserPertemuan(c, cur.i, t, f.ikut.checked); const awal = cur.i - (cur.n - 1); kt.textContent = 'Jadwal siklus menjadi: ' + p.sessionDates.slice(awal, awal + st.per).map((d, j) => { const s = st.slots[j]; return tglP(s && s.r ? s.r.date : d); }).join(' · '); kt.style.color = ''; return p; }
    catch (e) { kt.textContent = e.message; kt.style.color = 'var(--bad)'; return null; }
  };
  f.i.onchange = () => { cur = buka.find(t => t.i === +f.i.value); hitung(); };
  f.t.oninput = f.ikut.onchange = hitung; hitung();
  $('#go', m.el).onclick = e => {
    if (!f.reportValidity()) return; const t = f.t.value; if (t === cur.date) return toast('Tanggalnya masih sama', 'err');
    const patch = hitung(); if (!patch) return;
    busy(e.currentTarget, async () => {
      const dari = (gantiInfo(c, cur.date) || {}).dari || cur.date, ganti = { ...(c.ganti || {}) }; delete ganti[cur.date];
      if (dari !== t) ganti[t] = { dari, alasan: f.a.value.trim() };
      await update('classes', c.id, { ...patch, ganti }); Object.assign(c, patch, { ganti });
      const pesan = `Assalamu'alaikum Bapak/Ibu 🙏\n\nInfo perubahan jadwal *${c.name}* (${S.settings.name}):\n\nPertemuan ${cur.n} yang semula *${tgl(cur.date)}* diganti menjadi *${tgl(t)}*, pukul ${c.start}–${c.end}.${ganti[t] && ganti[t].alasan ? `\nAlasan: ${ganti[t].alasan}` : ''}\n\nMohon maaf atas perubahannya. Terima kasih 🏊`;
      $('.modal-b', m.el).innerHTML = `<div class="note ok">${ic('circle-check')}<div>Pertemuan ${cur.n} sekarang <b>${tgl(t)}</b>.</div></div><p>Beri tahu orang tua:</p><div class="preview">${esc(pesan)}</div>`;
      $('.modal-f', m.el).innerHTML = `<button class="btn ghost" data-x>Selesai</button><button class="btn ghost" id="sl">${ic('copy')} Salin</button><a class="btn wa" target="_blank" rel="noopener" href="${waLink('', pesan)}">${ic('send')} Kirim WA</a>`;
      $('#sl', m.el).onclick = () => copyText(pesan); paint(); selesai(t);
    });
  };
  paint();
}
