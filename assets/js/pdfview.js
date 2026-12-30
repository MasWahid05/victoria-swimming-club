// Menampilkan PDF langsung di layar (browser HP tidak bisa membuka PDF di dalam halaman, jadi digambar per halaman).
import { $, esc, ic, paint, toast, loadScript, LIB } from './ui.js?v=20261230h';

export async function lihatPdf({ data, unduh }, judul) {
  const el = document.createElement('div'); el.className = 'pdfv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', judul);
  el.innerHTML = `<div class="pdfv-h"><b>${esc(judul)}</b><button type="button" class="icon-btn" data-z aria-label="Perbesar atau kecilkan">${ic('zoom-in')}</button><button type="button" class="icon-btn" data-u aria-label="Unduh lagi">${ic('file-down')}</button><button type="button" class="btn pri sm" data-t>Tutup</button></div><div class="pdfv-b"><div class="loading"><span class="spin"></span></div></div>`;
  document.body.appendChild(el); document.body.classList.add('noscroll'); paint();
  const tutup = () => { el.remove(); if (!$('.modal-bg')) document.body.classList.remove('noscroll'); removeEventListener('hashchange', tutup); document.removeEventListener('keydown', esk); };
  const esk = e => { if (e.key === 'Escape') tutup(); };
  addEventListener('hashchange', tutup); document.addEventListener('keydown', esk);
  $('[data-t]', el).onclick = tutup; $('[data-u]', el).onclick = unduh; $('[data-z]', el).onclick = () => el.classList.toggle('besar');
  $('[data-t]', el).focus();
  try {
    await loadScript(LIB.pdfjs); const L = window.pdfjsLib, akar = LIB.pdfjs.replace('build/pdf.min.js', '');
    L.GlobalWorkerOptions.workerSrc = akar + 'build/pdf.worker.min.js';
    const pdf = await L.getDocument({ data: data.slice(0), standardFontDataUrl: akar + 'standard_fonts/' }).promise, b = $('.pdfv-b', el), kanvas = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const h = await pdf.getPage(n), v = h.getViewport({ scale: 1600 / h.getViewport({ scale: 1 }).width }), k = document.createElement('canvas');
      k.width = v.width; k.height = v.height; k.setAttribute('role', 'img'); k.setAttribute('aria-label', `${judul}, halaman ${n}`);
      await h.render({ canvasContext: k.getContext('2d'), viewport: v }).promise; kanvas.push(k);
    }
    b.replaceChildren(...kanvas);
  } catch (e) { console.warn(e); tutup(); toast('PDF sudah diunduh. Buka dari folder unduhan di HP Anda.'); }
}
