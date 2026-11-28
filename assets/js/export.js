// Ekspor: Excel, PDF, Word, kalender
import { S } from './data.js?v=20261128h';
import { loadScript, LIB, download, DAYS, pad, ymd, tgl } from './ui.js?v=20261128h';

export async function toExcel(filename, sheets) {
  await loadScript(LIB.xlsx);
  const X = window.XLSX; const wb = X.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    const ws = X.utils.json_to_sheet(rows.length ? rows : [{ Keterangan: 'Tidak ada data' }]);
    const keys = Object.keys(rows[0] || { Keterangan: '' });
    ws['!cols'] = keys.map(k => ({ wch: Math.min(40, Math.max(k.length, ...rows.map(r => String(r[k] ?? '').length)) + 2) }));
    X.utils.book_append_sheet(wb, ws, name.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Data');
  }
  X.writeFile(wb, filename.endsWith('.xlsx') ? filename : filename + '.xlsx');
}

export async function newPdf(orientation = 'p') {
  await loadScript(LIB.jspdf); await loadScript(LIB.autotable);
  if (!defaultLogo) defaultLogo = await fetch('assets/img/icon-256.png').then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); })).catch(() => '');
  return new window.jspdf.jsPDF({ orientation, unit: 'mm', format: 'a4' });
}
let defaultLogo = '';
export const imgFmt = d => (String(d).startsWith('data:image/png') ? 'PNG' : 'JPEG');

// Kop dokumen; mengembalikan posisi y berikutnya
export function pdfHead(doc, title, sub = '') {
  const st = S.settings || {}; const W = doc.internal.pageSize.getWidth();
  let x = 14;
  const logo = st.logo || defaultLogo;
  if (logo) { try { doc.addImage(logo, imgFmt(logo), 14, 9, 16, 16); x = 34; } catch { } }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(15, 27, 45);
  doc.text(st.name || 'Victoria Swimming Club', x, 16);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90, 105, 125);
  doc.text([st.address, st.phone].filter(Boolean).join(' · ') || ' ', x, 21.5);
  doc.setDrawColor(2, 132, 199); doc.setLineWidth(0.6); doc.line(14, 28, W - 14, 28);
  doc.setTextColor(15, 27, 45); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(title, 14, 37);
  let y = 37;
  if (sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90, 105, 125); y += 6; doc.text(sub, 14, y); }
  doc.setTextColor(15, 27, 45);
  return y + 7;
}
export function pdfTable(doc, y, head, body, opt = {}) {
  doc.autoTable({ startY: y, head: [head], body, theme: 'grid', styles: { fontSize: 9, cellPadding: 2.2, font: 'helvetica' }, headStyles: { fillColor: [2, 132, 199], textColor: 255 }, alternateRowStyles: { fillColor: [244, 247, 251] }, margin: { left: 14, right: 14 }, ...opt });
  return doc.lastAutoTable.finalY + 6;
}
export function pdfFoot(doc) {
  const n = doc.getNumberOfPages(); const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(140); doc.text(`Dicetak ${tgl(ymd())} · Halaman ${i}/${n}`, W / 2, H - 8, { align: 'center' }); }
}
export function pdfSign(doc, y, blocks) {
  const W = doc.internal.pageSize.getWidth(); const H = doc.internal.pageSize.getHeight();
  if (y > H - 55) { doc.addPage(); y = 20; }
  const colW = (W - 28) / blocks.length;
  blocks.forEach((b, i) => {
    const cx = 14 + colW * i + colW / 2;
    doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.text(b.title, cx, y, { align: 'center' });
    if (b.img) { try { doc.addImage(b.img, imgFmt(b.img), cx - 20, y + 3, 40, 18); } catch { } }
    doc.setFont('helvetica', 'bold'); doc.text(b.name || '(.................................)', cx, y + 28, { align: 'center' });
  });
  return y + 36;
}
export const savePdf = (doc, name) => { pdfFoot(doc); doc.save(name.endsWith('.pdf') ? name : name + '.pdf'); };

export function toWord(filename, bodyHtml) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${filename}</title>
  <style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt}h1{font-size:16pt;color:#0369a1}table{border-collapse:collapse}td,th{border:1px solid #cbd5e1;padding:4px 8px}</style></head><body>${bodyHtml}</body></html>`;
  download(filename + '.doc', new Blob(['﻿', html], { type: 'application/msword' }));
}

export function toIcs(classes, levelName = () => '') {
  const map = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const f = (d, t) => d.replace(/-/g, '') + 'T' + String(t || '00:00').replace(':', '') + '00';
  const esc = s => String(s || '').replace(/([,;\\])/g, '\\$1');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VictoriaSwimmingClub//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  for (const c of classes) {
    const first = (c.sessionDates && c.sessionDates[0]) || nextDay(c.day);
    L.push('BEGIN:VEVENT', `UID:${c.id}@swimpulse`, `DTSTAMP:${stamp}`, `DTSTART:${f(first, c.start)}`, `DTEND:${f(first, c.end)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${map[+c.day]}${c.totalSessions ? ';COUNT=' + c.totalSessions : ''}`,
      `SUMMARY:${esc('Renang — ' + c.name)}`, `LOCATION:${esc([c.location, c.lane ? 'Lane ' + c.lane : ''].filter(Boolean).join(' · '))}`,
      `DESCRIPTION:${esc([levelName(c.levelId), c.coach ? 'Pelatih: ' + c.coach : ''].filter(Boolean).join(' — '))}`, 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  download('jadwal-renang.ics', new Blob([L.join('\r\n')], { type: 'text/calendar' }));
}
function nextDay(day) { const d = new Date(); while (d.getDay() !== +day) d.setDate(d.getDate() + 1); return ymd(d); }
export const dayName = d => DAYS[+d] || '-';
export { pad };
