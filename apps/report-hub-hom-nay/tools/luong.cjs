/* thử luồng dữ liệu giữa các vai theo bố cục danh sách + chi tiết (không vẽ 3D để chạy nhanh): node luong.cjs <cổng> <rộng>x<cao> */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
const R = path.resolve(__dirname, process.env.APP || '..'), cong = +process.argv[2], [w, h] = process.argv[3].split('x').map(Number), nho = w < 860;
let hong = 0, n = 0; const ok = (t, d, x) => { n++; if (!d) { hong++; console.log('HỎNG ' + t + (x ? ' → ' + x : '')); } };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; fs.readFile(path.join(R, u), (e, d) => { if (e) { hong++; console.log('404', u); r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': TY[path.extname(u)] || 'application/octet-stream' }); r.end(d); } }); }).listen(cong);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce', hasTouch: w < 700, isMobile: w < 700 }); p.setDefaultTimeout(4000);
  p.on('pageerror', e => { hong++; console.log('ERR', e.message, (e.stack || '').split('\n')[1]); }); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/fonts.g|net::ERR/.test(m.text())) console.log('C', m.text().slice(0, 300)); });
  const cho = (ms = 90) => p.waitForTimeout(ms), vai = async v => { if (nho) await p.selectOption('#vaiChon', v); else await p.click(`[data-vai=${v}]`); await cho(); }, nut = async s => { await p.click(s); await cho(); };
  const ds = () => p.evaluate(() => { let g = ''; const L = []; document.querySelectorAll('#viec > *').forEach(e => { if (e.tagName === 'H2') g = e.firstChild.textContent; else if (e.matches('.dong-v')) L.push(g + ' | ' + e.dataset.id + ' | ' + e.innerText.replace(/\n+/g, ' / ')); }); return L; });
  const don = () => p.textContent('#don'), bao = () => p.textContent('#bao'), mo = id => nut(`.dong-v[data-id="${id}"]`), ve = async () => { if (nho && await p.isVisible('#ctLui')) await nut('#ctLui'); }, phieu = () => p.textContent('#phieu');
  await p.goto(`http://127.0.0.1:${cong}/?khong3d=1&vai=nv`); await p.waitForFunction(() => window.MH); await cho(250);

  ok('nhân viên có 3 việc hôm nay', await don() === '3 việc cần làm hôm nay', await don()); let T = await ds(); ok('việc được nhắc đứng đầu', /bc-4 .*Giám đốc nhắc/.test(T[0]), T[0]);
  await mo('bc-4'); ok('thấy lời nhắc của Giám đốc', /Gửi trước 15:00 để tôi kịp xem/.test(await phieu()));
  await p.fill('#kq', 'Đã gửi báo cáo qua email.'); await nut('[data-viec=xong]'); await cho(150); ok('hoàn thành: còn 2 việc', await don() === '2 việc cần làm hôm nay', await don()); ok('báo chuyển sang Giám đốc', /Tiếp theo, Giám đốc xem báo cáo tháng 12/.test(await bao()), await bao());
  if (nho) ok('điện thoại: xong thì về danh sách', await p.isVisible('#viec') && !await p.isVisible('#phieu'));
  await nut('#bao button'); ok('hoàn tác: lại 3 việc', await don() === '3 việc cần làm hôm nay', await don());
  await mo('bc-4'); await p.fill('#kq', 'Mới tổng hợp xong số liệu.'); await nut('[data-viec=ghi]'); ok('lưu tiến độ', /Đã lưu tiến độ/.test(await bao())); ok('tiến độ còn trong ô', await p.inputValue('#kq') === 'Mới tổng hợp xong số liệu.');
  await p.fill('#kq', 'Đã gửi báo cáo qua email.'); await nut('[data-viec=xong]'); await cho(150);

  await vai('gd'); T = await ds(); ok('Giám đốc: báo cáo tháng 12 tới lượt', T.some(t => /^Cần làm \| bc-5 .*Xem báo cáo tháng 12/.test(t)), T.join('\n')); ok('Giám đốc có việc cần duyệt', T.some(t => /^Cần duyệt \| ct-1 /.test(t)));
  await nut('[data-pv=giao]'); T = await ds(); ok('Đã giao: việc của Linh đã xong', T.some(t => /^Đã xong \| bc-4 /.test(t)), T.join('\n')); await mo('bc-4'); ok('đọc được kết quả của Linh', /Đã gửi báo cáo qua email/.test(await phieu())); await ve();
  await p.click('#thO'); await p.fill('#thO', 'Linh gửi danh sách khách mời workshop Đà Nẵng trước 17h'); await cho(); ok('tự nhận người làm là Linh', await p.inputValue('#thAi') === 'linh'); ok('nút đổi thành Giao việc', await p.textContent('#thNut') === 'Giao việc');
  await nut('#thNut'); T = await ds(); ok('việc giao mới hiện ngay ở Chưa nhận', T.some(t => /^Chưa nhận \| .*Gửi danh sách khách mời workshop Đà Nẵng/.test(t)), T.join('\n')); ok('thông báo đã giao', /Đã giao Linh/.test(await bao())); ok('việc mới được chọn sẵn', /Gửi danh sách khách mời/.test(await p.textContent('.dong-v.chon')));
  await nut('#bao button'); T = await ds(); const dong = T.find(t => /Giám đốc vừa giao/.test(t)) || ''; ok('màn hình Linh có việc mới từ Giám đốc', !!dong, T.join('\n')); const idm = (dong.split(' | ')[1] || '').trim();
  await mo(idm); ok('mở việc thì báo đã nhận', /Đã báo cho Giám đốc/.test(await bao()), await bao()); await ve(); await vai('gd'); await nut('[data-pv=giao]'); T = await ds(); ok('hết ở nhóm Chưa nhận', !T.some(t => t.startsWith('Chưa nhận') && t.includes(idm)), T.join('\n'));

  await vai('tn'); await nut('[data-pv=nhom]'); T = await ds(); ok('trưởng nhóm: việc trễ đứng đầu', /^Trễ hạn \| tl \| .*Trễ 2 ngày/.test(T[0]), T[0]); await mo('tl'); await p.fill('#kq', 'Gửi bản thiết kế trong sáng nay.'); await nut('[data-viec=nhac]'); ok('đã nhắc Vy', /Đã nhắc Vy/.test(await bao()), await bao()); T = await ds(); ok('dòng có nhãn Đã nhắc', /Đã nhắc/.test(T[0]), T[0]);
  await vai('bp'); await nut('[data-pv=nhom]'); ok('bộ phận gồm 2 phòng', /^\d+ Key task chưa xong$/.test(await don()) && (await ds()).length === 13, (await ds()).length + ' ' + await don());

  await vai('nv'); await p.click('#thO'); await p.fill('#thO', 'Họp với đại lý chiều mai 14h'); await cho(); ok('nhận loại việc Họp, hạn ngày mai', await p.inputValue('#thLoai') === 'hop' && await p.inputValue('#thHan') === '2027-01-07');
  await nut('#thNut'); T = await ds(); ok('việc mới hiện ở Tuần này, đúng ngày', T.some(t => /^Thứ Năm, 07\/01 \| .*Họp với đại lý.*14:00/.test(t)), T.join('\n')); await nut('[data-ky=ngay]');
  if (nho) { await nut('[data-sap]'); ok('xem việc sắp đến hạn', /còn lại trong tuần/.test(await don())); await nut('[data-ky=ngay]'); }

  await vai('gd'); await mo('ct-1'); ok('có nút Duyệt, Yêu cầu chỉnh sửa', /Duyệt/.test(await p.textContent('[data-viec=xong]')) && await p.isVisible('[data-viec=tra]')); await nut('[data-viec=xong]'); await cho(150); ok('duyệt xong chuyển sang Quân', /Tiếp theo, Quân khảo sát địa điểm workshop/.test(await bao()), await bao());
  await nut('[data-pv=cty]'); ok('năm phòng ban', (await ds()).length === 5); await mo('p-mkt'); await nut('#phieu .chinh'); ok('vào phòng Marketing', await p.textContent('#ngay') === 'Marketing', await p.textContent('#ngay')); await nut('#lui'); ok('quay lại năm phòng ban', (await ds()).length === 5);
  await mo('p-kd'); await nut('#phieu [data-kt]'); ok('mở thẳng Key task của phòng', await p.textContent('#ngay') === 'Kinh doanh' && /sub-task/.test(await phieu())); await ve(); await nut('#lui');

  await nut('#kpiNut'); ok('KPI từng phòng', /Kinh doanh/.test(await p.textContent('#hop'))); await nut('#hop .dong'); await nut('#tuan'); ok('danh sách đã xong trong tuần', (await p.$$('#hop .ds li')).length > 10); await p.keyboard.press('Escape'); await cho(); ok('Esc đóng bảng', !await p.isVisible('#hop'));
  await nut('#anhNg'); await nut('[data-day]'); ok('mở Report Hub đầy đủ', await p.isVisible('#dayDu img')); await nut('#dayDong'); ok('về màn hình Hôm nay', !await p.isVisible('#dayDu'));
  if (!nho) { await vai('nv'); await p.focus('.dong-v'); await p.keyboard.press('ArrowDown'); await cho(); ok('phím mũi tên chọn việc kế', await p.evaluate(() => document.querySelectorAll('.dong-v')[1].classList.contains('chon'))); }
  console.log(hong ? `CÓ ${hong} LỖI` : `TẤT CẢ ĐẠT ${n} bước`, w + 'x' + h); await b.close(); srv.close();
})().catch(e => { console.log('DỪNG', e.message.slice(0, 500)); process.exit(1); });
