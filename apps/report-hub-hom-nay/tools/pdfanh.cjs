/* chụp ảnh cho phiếu góp ý PDF, chỉ phần app: node pdfanh.cjs <cổng> <1,2,3…> */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), ANH = process.env.ANH || require('os').tmpdir();
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
const R = path.join(__dirname, '..'), cong = +process.argv[2], CAN = process.argv[3].split(',').map(Number);
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; fs.readFile(path.join(R, u), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': TY[path.extname(u)] || 'application/octet-stream' }); r.end(d); } }); }).listen(cong);
const A = {
  1: [{ vai: 'nv' }], 2: [{ vai: 'tn' }], 3: [{ vai: 'nv' }, "MH.moViec('bc')"], 4: [{ vai: 'tn', pv: 'nhom' }],
  5: [{ vai: 'nv' }, "MH.moViec('ws');const k=document.getElementById('kq');k.value='Đã chốt 42 khách, còn 8 khách chờ trả lời.'"],
  6: [{ vai: 'nv' }, "const o=document.getElementById('thO');o.focus();o.value='Thiết kế poster khuyến mại thứ Sáu';o.dispatchEvent(new Event('input',{bubbles:true}))"],
  7: [{ vai: 'nv', ky: 'tuan' }], 8: [{ vai: 'gd', pv: 'cty' }], 9: [{ vai: 'gd', pv: 'giao' }], 10: [{ vai: 'nv' }, "document.getElementById('dayNut').click()"]
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1180, height: 700 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${cong}/?mau=5&dpr=1.5&vai=nv`); await p.addStyleTag({ content: '.thu{display:none!important}body{grid-template-rows:100dvh!important}.day-du{top:0!important}#bao{display:none!important}' });
  await p.waitForFunction(() => window.MH && MH.canh(), null, { timeout: 40000 }); await p.evaluate(async () => { await MH.canh().nap; }); await p.waitForTimeout(500);
  for (const n of CAN) {
    const [d, l] = A[n]; await p.evaluate(([d, l]) => { MH.dat({ pv: 'toi', ky: 'ngay', ...d }, true); if (l) (0, eval)(`{${l}}`); }, [d, l]); await p.waitForTimeout(500);
    await p.evaluate(() => { document.activeElement && document.activeElement.matches('button') && document.activeElement.blur(); delete document.documentElement.dataset.yen; MH.canh().yen(); }); await p.waitForFunction(() => document.documentElement.dataset.yen, null, { timeout: 40000 }).catch(() => console.log('chưa yên', n)); await p.waitForTimeout(150);
    await p.screenshot({ path: `${ANH}/p-${n}.png` }); console.log('ảnh', n);
  }
  await b.close(); srv.close();
})();
