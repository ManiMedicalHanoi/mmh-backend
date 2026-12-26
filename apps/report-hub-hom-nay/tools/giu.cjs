/* thử giữ chữ đang gõ: bàn phím bật lên, cảnh 3D tải xong giữa chừng, trang có bản mới. node giu.cjs <cổng> <a|b|c> */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), ANH = process.env.ANH || require('os').tmpdir();
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
const R = path.join(__dirname, '..'), cong = +process.argv[2], ca = process.argv[3];
let hong = 0; const ok = (t, d) => { console.log((d ? 'ĐẠT  ' : 'HỎNG ') + t); if (!d) hong++; };
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; const tre = ca === 'b' && u === '/js/canh.js' ? 2500 : 0; setTimeout(() => fs.readFile(path.join(R, u), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': TY[path.extname(u)] || 'application/octet-stream' }); r.end(d); } }), tre); }).listen(cong);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const moi = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', ...o }), p = await c.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => { hong++; console.log('ERR', e.message, (e.stack || '').split('\n')[1]); }); return p; };
  const mo = async (p, q) => { await p.goto(`http://127.0.0.1:${cong}/?${q}`); await p.waitForFunction(() => window.MH); await p.waitForTimeout(200); };
  if (ca === 'a') {
    const p = await moi(); await mo(p, 'khong3d=1&vai=nv'); await p.click('.tram[data-id=ws]'); await p.click('#kq'); await p.keyboard.type('Đã chốt 42 khách');
    await p.setViewportSize({ width: 390, height: 420 }); await p.waitForTimeout(500);
    ok('bàn phím bật lên: chữ còn', await p.inputValue('#kq') === 'Đã chốt 42 khách'); ok('bàn phím bật lên: vẫn đang ở ô gõ', await p.evaluate(() => document.activeElement.id === 'kq'));
    await p.keyboard.type(', còn 8 khách chờ trả lời'); ok('gõ tiếp được', /còn 8 khách/.test(await p.inputValue('#kq'))); await p.screenshot({ path: ANH + '/giu-phim.png' });
    await p.setViewportSize({ width: 390, height: 760 }); await p.waitForTimeout(500); await p.click('.phieu .dong'); await p.waitForTimeout(200); await p.click('.tram[data-id=ws]');
    ok('đóng nhầm phiếu rồi mở lại: chữ còn', /còn 8 khách/.test(await p.inputValue('#kq'))); await p.click('[data-viec=ghi]'); await p.waitForTimeout(100); ok('lưu tiến độ', /còn 8 khách/.test(await p.evaluate(() => MH.so.tim('ws').buoc.map(x => x.kq || '').join(' ')))); await p.click('.phieu .dong');
    await p.click('#thO'); await p.keyboard.type('Họp chiều mai'); await p.setViewportSize({ width: 390, height: 430 }); await p.waitForTimeout(400); ok('thêm việc: chữ còn khi bàn phím bật', await p.inputValue('#thO') === 'Họp chiều mai'); const r = await p.evaluate(() => { const q = document.querySelector('#them button[type=submit]').getBoundingClientRect(); return [q.top, q.bottom, innerHeight]; }); ok('thêm việc: nút Thêm việc vẫn trong màn hình ' + r.map(Math.round), r[0] >= 0 && r[1] <= r[2] + 1); await p.screenshot({ path: ANH + '/giu-them.png' });
    await p.click('#them button[type=submit]'); await p.setViewportSize({ width: 390, height: 760 }); await p.waitForTimeout(700); ok('gõ xong: màn hình sắp lại đủ chiều cao', await p.evaluate(() => { const L = MH.TRAM(); return L.length > 0 && Math.max(...L.map(t => t.y)) > 360; })); ok('việc mới đã có', await p.evaluate(() => MH.so.KT.some(k => k.buoc.some(x => /^Họp/.test(x.t) && x.han === '2027-01-07'))));
  }
  if (ca === 'b') {
    const p = await moi({ viewport: { width: 1100, height: 700 }, isMobile: false }); await mo(p, 'vai=nv&mau=2&dpr=1'); ok('chưa có cảnh 3D, vẫn mở được việc', !(await p.evaluate(() => !!MH.canh()))); await p.click('.tram[data-id=ws]'); await p.click('#kq'); await p.keyboard.type('Đã chốt danh sách');
    await p.waitForFunction(() => MH.canh(), null, { timeout: 40000 }); await p.waitForTimeout(500); ok('cảnh 3D tải xong: phiếu còn mở, chữ còn', await p.inputValue('#kq') === 'Đã chốt danh sách'); ok('cảnh 3D tải xong: vẫn đang ở ô gõ', await p.evaluate(() => document.activeElement.id === 'kq' && document.activeElement.selectionStart === 17));
  }
  if (ca === 'c') {
    const gia = () => { const q = JSON.parse(sessionStorage.getItem('_h') || 'null'); let f = null; window.claude = { hot: { data: q || undefined, snapshot: x => { f = x; }, ready: async s => { await s(q || {}); } }, use: async () => null }; window._chup = () => sessionStorage.setItem('_h', JSON.stringify(f())); };
    const p = await moi(); await p.addInitScript(gia); await mo(p, 'khong3d=1'); await p.click('[data-m=thu]'); await p.selectOption('#vaiChon', 'tn'); await p.click('[data-pv=nhom]'); await p.click('.tram[data-id=tl]'); await p.fill('#kq', 'Gửi trong sáng nay'); await p.click('[data-viec=nhac]'); await p.waitForTimeout(200); await p.click('.tram[data-id=tl]'); await p.fill('#kq', 'Nhắc lần hai');
    await p.evaluate(() => _chup()); await p.reload(); await p.waitForFunction(() => window.MH); await p.waitForTimeout(300);
    ok('trang có bản mới: còn vai và phạm vi', await p.evaluate(() => MH.st.vai === 'tn' && MH.st.pv === 'nhom' && MH.st.mo === 'tl')); ok('chữ gõ dở còn', await p.inputValue('#kq') === 'Nhắc lần hai'); ok('việc đã nhắc còn', await p.evaluate(() => MH.so.tim('tl').buoc.some(x => x.nhac && x.nhac.t === 'Gửi trong sáng nay')));
    await p.click('.phieu .dong'); await p.click('#gopNut'); await p.click('[data-di="1"]'); await p.click('[data-y=sua]'); await p.fill('#gyT', 'Chữ to hơn'); await p.evaluate(() => { localStorage.clear(); _chup(); }); await p.reload(); await p.waitForFunction(() => window.MH); await p.waitForTimeout(700);
    ok('bảng góp ý mở lại đúng phần', /Phần 2\/10/.test(await p.textContent('#gy'))); ok('góp ý gõ dở còn', await p.inputValue('#gyT') === 'Chữ to hơn' && await p.getAttribute('[data-y=sua]', 'aria-pressed') === 'true');
  }
  console.log(hong ? hong + ' HỎNG' : 'TẤT CẢ ĐẠT ' + ca); await b.close(); srv.close();
})();
