/* thử luồng dữ liệu giữa các vai (không vẽ 3D để chạy nhanh): node luong.cjs <cổng> <rộng>x<cao> */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), ANH = process.env.ANH || require('os').tmpdir();
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
const R = path.join(__dirname, '..'), cong = +process.argv[2], [w, h] = process.argv[3].split('x').map(Number);
let hong = 0; const ok = (t, d) => { console.log((d ? 'ĐẠT  ' : 'HỎNG ') + t); if (!d) hong++; };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; fs.readFile(path.join(R, u), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': TY[path.extname(u)] || 'application/octet-stream' }); r.end(d); } }); }).listen(cong);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce', hasTouch: w < 700, isMobile: w < 700 });
  p.setDefaultTimeout(4000);
  p.on('pageerror', e => { hong++; console.log('ERR', e.message, (e.stack || '').split('\n')[1]); });
  p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/fonts.g|net::ERR/.test(m.text())) console.log('C', m.text().slice(0, 300)); });
  const cho = () => p.waitForTimeout(80);
  const vai = async v => { if (w < 860) await p.selectOption('#vaiChon', v); else await p.click(`[data-vai=${v}]`); await cho(); };
  const nut = async s => { await p.click(s); await cho(); };
  const tram = () => p.$$eval('.tram', L => L.map(e => e.dataset.id + ': ' + e.innerText.replace(/\n+/g, ' | ')));
  const so = () => p.textContent('#so'), bao = () => p.textContent('#bao');
  await p.goto(`http://127.0.0.1:${cong}/?khong3d=1&vai=nv`); await p.waitForFunction(() => window.MH); await p.waitForTimeout(200);

  ok('nhân viên có 3 việc hôm nay', await so() === '3');
  await nut('.tram[data-id=bc]'); ok('thấy lời nhắc của Giám đốc', /Gửi bản cuối trước 15:00/.test(await p.textContent('#phieu')));
  await p.fill('#kq', 'Đã gửi bản cuối qua email.'); await nut('[data-viec=xong]'); await p.waitForTimeout(150);
  ok('hoàn thành: còn 2 việc', await so() === '2'); ok('báo chuyển sang Giám đốc', /Chuyển sang Giám đốc/.test(await bao()));
  await nut('#bao button'); ok('hoàn tác: lại 3 việc', await so() === '3');
  await nut('.tram[data-id=bc]'); await p.fill('#kq', 'Đã gửi bản cuối qua email.'); await nut('[data-viec=xong]'); await p.waitForTimeout(150);

  await vai('gd'); let T = await tram(); ok('Giám đốc: báo cáo tháng 12 tới lượt xem', T.some(t => /^bc: .*Hôm nay 17:00/.test(t)));
  await nut('[data-pv=giao]'); ok('Đã giao: việc của Linh đã hoàn thành', await p.$eval('.tram[data-id="bc-4"]', e => e.classList.contains('xong')));
  await p.click('#thO'); await p.fill('#thO', 'Linh gửi danh sách khách mời workshop Đà Nẵng trước 17h'); await cho();
  ok('tự nhận người làm là Linh', await p.inputValue('#thAi') === 'linh'); await p.screenshot({ path: `${ANH}/l${w}-them.png` });
  await nut('#them button[type=submit]'); T = await tram(); ok('việc giao mới hiện ngay', T.some(t => /Linh: gửi danh sách khách mời workshop Đà Nẵng/.test(t))); ok('thông báo đã giao', /Đã giao Linh/.test(await bao()));
  await nut('#bao button'); T = await tram(); ok('màn hình Linh có việc mới từ Giám đốc', T.some(t => /Giám đốc giao việc mới/.test(t)));
  const idm = (T.find(t => /giao việc mới/.test(t)) || '').split(':')[0]; await p.screenshot({ path: `${ANH}/l${w}-linh.png` });
  await nut(`.tram[data-id="${idm}"]`); await nut('.phieu .dong'); await vai('gd'); await nut('[data-pv=giao]');
  ok('Linh đã mở xem: không còn ở nhóm chưa nhận', await p.evaluate(() => MH.so.giao('gd').filter(m => m.cot === 'chua').every(m => m.b.ai !== 'linh')));

  await vai('tn'); await nut('[data-pv=nhom]'); T = await tram(); ok('trưởng nhóm: việc trễ đứng đầu', /^tl: Trễ hạn 2 ngày/.test(T[0]));
  await nut('.tram[data-id=tl]'); await p.fill('#kq', 'Gửi bản thiết kế trong sáng nay.'); await nut('[data-viec=nhac]'); ok('đã nhắc Vy', /Đã nhắc Vy/.test(await bao()));

  await vai('nv'); await p.click('#thO'); await p.fill('#thO', 'Họp với đại lý chiều mai 14h'); await cho();
  ok('nhận loại việc Họp, hạn ngày mai', await p.inputValue('#thLoai') === 'hop' && await p.inputValue('#thHan') === '2027-01-07');
  await nut('#them button[type=submit]'); T = await tram(); ok('việc mới hiện ở tuần này', T.some(t => /Họp với đại lý/.test(t)));

  await vai('gd'); T = await tram(); ok('Giám đốc có việc chờ duyệt', T.some(t => /Chờ bạn duyệt/.test(t)));
  await nut('.tram[data-id=ct]'); ok('có nút Duyệt', /Duyệt/.test(await p.textContent('[data-viec=xong]'))); await nut('[data-viec=xong]'); await p.waitForTimeout(150); ok('duyệt xong chuyển sang Quân', /Chuyển sang Quân/.test(await bao()));
  await nut('[data-pv=cty]'); await nut('.tram[data-id=p-mkt]'); ok('vào phòng Marketing', /Phòng Marketing/.test(await p.textContent(w < 860 ? '#ngayNho' : '#ngay')));
  await nut('#lui'); ok('quay lại năm phòng ban', (await tram()).length === 5);

  await nut('#kpiNut'); ok('KPI từng phòng', /Kinh doanh/.test(await p.textContent('#hop'))); await nut('#hop .dong');
  await nut('#tuan'); ok('danh sách đã xong trong tuần', (await p.$$('#hop .ds li')).length > 10); await p.keyboard.press('Escape'); await cho();
  await nut('#anhNg'); await nut('[data-day]'); ok('mở Report Hub đầy đủ', await p.isVisible('#dayDu img')); await nut('#dayDong');
  console.log(hong ? `CÓ ${hong} LỖI` : 'TẤT CẢ ĐẠT', w); await b.close(); srv.close();
})().catch(e => { console.log('DỪNG', e.message.slice(0, 500)); process.exit(1); });
