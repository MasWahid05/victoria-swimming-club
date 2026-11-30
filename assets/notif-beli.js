/* Notifikasi pembelian/pendaftaran (gaya Inveetan). Pemakaian:
   NotifBeli({ items:[{nama, aksi, produk, ket, tgl:'2026-11-28'}], href:'#', warna:{bg,teks,redup,aksen,garis}, hanyaDi:h=>true })
   Data diisi hanya dari pengguna asli yang sudah memberi izin. */
(function () {
  window.NotifBeli = function (o) {
    if (!o || !o.items || !o.items.length) return;
    var w = Object.assign({ bg: '#fff', teks: '#16202a', redup: '#64748b', aksen: '#0f766e', garis: 'rgba(0,0,0,.08)', avBg: 'rgba(15,118,110,.12)' }, o.warna || {});
    var css = '.nb{position:fixed;left:18px;bottom:18px;z-index:9990;width:min(380px,calc(100% - 100px));display:flex;gap:12px;align-items:center;background:' + w.bg + ';color:' + w.teks + ';border:1px solid ' + w.garis + ';border-radius:16px;padding:12px 38px 12px 12px;box-shadow:0 18px 44px rgba(0,0,0,.22);text-decoration:none;font:inherit;opacity:0;transform:translateY(24px) scale(.97);pointer-events:none;transition:opacity .45s ease,transform .45s cubic-bezier(.2,.9,.3,1.2)}'
      + '.nb.show{opacity:1;transform:none;pointer-events:auto}'
      + '.nb:before{content:"";position:absolute;left:0;top:14px;bottom:14px;width:3px;border-radius:0 3px 3px 0;background:' + w.aksen + '}'
      + '.nb .nb-av{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:' + w.avBg + ';color:' + w.aksen + ';font-weight:800;font-size:.95rem}'
      + '.nb .nb-tx{font-size:.84rem;line-height:1.45;min-width:0}.nb .nb-tx b{font-weight:700}.nb .nb-pk{color:' + w.aksen + ';font-weight:700}'
      + '.nb .nb-tx small{display:flex;align-items:center;gap:6px;margin-top:3px;color:' + w.redup + ';font-size:.74rem}'
      + '.nb .nb-tx small i{flex:none;width:7px;height:7px;border-radius:50%;background:#22a565;box-shadow:0 0 0 3px rgba(34,165,101,.18)}'
      + '.nb .nb-x{position:absolute;top:6px;right:6px;width:28px;height:28px;border:0;border-radius:50%;background:transparent;color:' + w.redup + ';font-size:1.15rem;line-height:1;cursor:pointer}'
      + '.nb .nb-x:hover{background:' + w.avBg + '}'
      + '@media (max-width:600px){.nb{left:12px;bottom:14px;width:calc(100% - 92px)}.nb .nb-av{width:40px;height:40px}}'
      + '@media (prefers-reduced-motion:reduce){.nb{transition:opacity .2s}}';
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var el = document.createElement('a'); el.className = 'nb'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.href = o.href || '#';
    el.innerHTML = '<span class="nb-av"></span><span class="nb-tx"></span><button class="nb-x" type="button" aria-label="Tutup notifikasi">×</button>';
    document.body.appendChild(el);
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var inisial = function (n) { return n.replace(/^((Ibu|Bapak|Bpk|Pak|Bu|Ir|Dr|Drs)\.?\s+)+/i, '').split(/[\s,]+/).filter(Boolean).slice(0, 2).map(function (x) { return x[0].toUpperCase(); }).join(''); };
    var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    var tgl = function (s) { var m = String(s || '').match(/(\d{4})-(\d{2})-(\d{2})/); if (!m) return s || ''; var d = Math.round((new Date(new Date().toDateString()) - new Date(+m[1], m[2] - 1, +m[3])) / 864e5), rel = d <= 0 ? 'hari ini' : d === 1 ? 'kemarin' : d < 7 ? d + ' hari lalu' : ''; return +m[3] + ' ' + BLN[m[2] - 1] + ' ' + m[1] + (rel ? ' (' + rel + ')' : ''); };
    var items = o.items.slice(), i = 0, tm, stop = false, kunci = 'nbOff:' + location.pathname;
    for (var k = items.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)), t = items[k]; items[k] = items[j]; items[j] = t; }
    try { stop = sessionStorage.getItem(kunci) === '1'; } catch (e) {}
    var boleh = function () { return !o.hanyaDi || o.hanyaDi(); };
    function tampil() {
      if (stop) return;
      if (!boleh()) { el.classList.remove('show'); tm = setTimeout(tampil, 4000); return; }
      var x = items[i++ % items.length];
      el.querySelector('.nb-av').textContent = inisial(x.nama);
      el.querySelector('.nb-tx').innerHTML = '<b>' + esc(x.nama) + '</b> ' + esc(x.aksi) + ' <span class="nb-pk">' + esc(x.produk) + '</span><small><i></i>' + esc([x.ket, tgl(x.tgl)].filter(Boolean).join(' · ')) + '</small>';
      el.classList.add('show');
      tm = setTimeout(function () { el.classList.remove('show'); tm = setTimeout(tampil, 9000); }, 6000);
    }
    el.querySelector('.nb-x').onclick = function (e) { e.preventDefault(); e.stopPropagation(); stop = true; clearTimeout(tm); el.classList.remove('show'); try { sessionStorage.setItem(kunci, '1'); } catch (er) {} };
    tm = setTimeout(tampil, o.tunda || 5000);
  };
})();
