// MENU INVOICE — centang siklus dan kelas yang sudah selesai, satu invoice per siklus. #/invoice/<siklus>
import { halamanInvoice } from './dokumen.js?v=20261227q';
export default (root, [k]) => halamanInvoice(root, +k || 0);
