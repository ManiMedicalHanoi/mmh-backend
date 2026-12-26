/* thử đọc câu gõ nhanh */
import { readFileSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { fileURLToPath, pathToFileURL } from 'node:url';
const T = tmpdir() + '/hn-du-lieu.mjs'; writeFileSync(T, readFileSync(fileURLToPath(new URL('../js/du-lieu.js', import.meta.url)), 'utf8'));
const D = await import(pathToFileURL(T)), S = D.taoSo(), N = Object.keys(D.NGUOI);
const L = [
  ['Thiết kế poster khuyến mại thứ Sáu', { loai: 'anpham', han: '2027-01-08', kt: '' }],
  ['Họp với đại lý chiều mai 14h', { loai: 'hop', han: '2027-01-07', gio: '14:00' }],
  ['Linh gửi danh sách khách mời workshop Đà Nẵng trước 17h', { ai: 'linh', gio: '17:00', kt: 'ws' }],
  ['Vy thiết kế standee khuyến mại thứ Sáu', { ai: 'vy', loai: 'anpham', han: '2027-01-08' }],
  ['Nam báo cáo kết quả đào tạo thứ Bảy', { ai: 'nam', han: '2027-01-09' }],
  ['Mai gọi khách hàng mới', { loai: 'khachhang', han: '2027-01-07' }],
  ['Gửi báo giá cho đại lý miền Bắc 12/01', { loai: 'khohang', han: '2027-01-12', kt: '' }],
  ['Kiểm kê kho tuần sau', { loai: 'khohang', han: '2027-01-11' }],
  ['Khảo sát bác sĩ thứ 2 tuần sau', { loai: 'khaosat', han: '2027-01-11' }],
  ['Đăng bài MANI Shine hôm nay 9h30', { loai: 'baidang', han: '2027-01-06', gio: '09:30' }]
];
let h = 0;
for (const [c, m] of L) { const r = D.docCau(c, S.KT, N), s = Object.entries(m).filter(([k, v]) => r[k] !== v); if (s.length) { h++; console.log('HỎNG', c, JSON.stringify(r)); } else console.log('đạt ', c); }
console.log(h ? h + ' câu sai' : 'mọi câu đúng');
