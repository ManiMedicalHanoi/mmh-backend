/* chụp ảnh cho phiếu góp ý PDF: đúng màn hình của từng phần, khoanh vùng đang nói tới. node pdfanh.cjs <cổng> <0,1,2…> (0 = ảnh bìa) ⇒ soat/p-n.png */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), ANH = process.env.ANH || require('os').tmpdir();
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
const R = path.resolve(__dirname, process.env.APP || '..'), cong = +process.argv[2], CAN = process.argv[3].split(',').map(Number);
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; fs.readFile(path.join(R, u), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': TY[path.extname(u)] || 'application/octet-stream' }); r.end(d); } }); }).listen(cong);
const A = {
  0: [{ vai: 'gd', pv: 'cty' }], 1: [{ vai: 'nv' }], 2: [{ vai: 'nv' }, '#viec'], 3: [{ vai: 'nv' }, '.dong-v[data-id="bc-4"]'], 4: [{ vai: 'nv', mo: 'ws-2', chiChon: 1 }, '#khung3d'],
  5: [{ vai: 'nv', mo: 'ws-2', chiChon: 1 }, '#phieu', "const k=document.getElementById('kq');k.value='Đã chốt 42 khách, còn 8 khách chờ trả lời.'"],
  6: [{ vai: 'tn' }, '#them', "const o=document.getElementById('thO');MH.moThem(true);o.value='Vy thiết kế standee khuyến mại thứ Sáu';o.dispatchEvent(new Event('input',{bubbles:true}))"],
  7: [{ vai: 'nv', ky: 'tuan' }, '#viec'], 8: [{ vai: 'gd', pv: 'cty' }, '#viec'], 9: [{ vai: 'gd', pv: 'giao' }, '#viec'], 10: [{ vai: 'nv' }, '#dayNut']
};
(async () => {
  const bia = CAN[0] === 0, b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: bia ? { width: 1440, height: 850 } : { width: 1180, height: 678 }, deviceScaleFactor: 1.5, reducedMotion: 'reduce' }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://127.0.0.1:${cong}/?mau=5&dpr=1.5&vai=nv`); await p.addStyleTag({ content: '.thu{display:none!important}body{grid-template-rows:100dvh!important}#bao{display:none!important}#kh{position:fixed;z-index:90;border:3px solid #ffe100;border-radius:16px;box-shadow:0 0 0 9999px rgba(8,20,28,.42);pointer-events:none}' });
  await p.waitForFunction(() => window.MH && MH.canh(), null, { timeout: 40000 }); await p.evaluate(async () => { await MH.canh().nap; }); await p.waitForTimeout(500);
  for (const n of CAN) {
    const [d, soi, l] = A[n]; await p.evaluate(([d, l]) => { const c = document.getElementById('kh'); if (c) c.remove(); MH.dat({ pv: 'toi', ky: 'ngay', mo: '', ...d }, true); const o = document.getElementById('thO'); if (o.value) { o.value = ''; o.dispatchEvent(new Event('input', { bubbles: true })); } if (l) (0, eval)(`{${l}}`); }, [d, l]); await p.waitForTimeout(500);
    await p.evaluate(() => { document.activeElement && document.activeElement.matches('button') && document.activeElement.blur(); delete document.documentElement.dataset.yen; MH.canh().yen(); }); await p.waitForFunction(() => document.documentElement.dataset.yen, null, { timeout: 40000 }).catch(() => console.log('chưa yên', n));
    if (soi) await p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(), k = 5, e = document.createElement('div'); e.id = 'kh'; const x = Math.max(3, r.left - k), y = Math.max(3, r.top - k); Object.assign(e.style, { left: x + 'px', top: y + 'px', width: Math.min(innerWidth - 3, r.right + k) - x + 'px', height: Math.min(innerHeight - 3, r.bottom + k) - y + 'px' }); document.body.append(e); }, soi);
    await p.waitForTimeout(150); await p.screenshot({ path: ANH + `/p-${n}.png` }); console.log('ảnh', n);
  }
  await b.close(); srv.close();
})();
