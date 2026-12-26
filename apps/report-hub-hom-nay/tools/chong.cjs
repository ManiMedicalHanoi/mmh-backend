/* tìm chữ chồng chữ, chữ bị che, tràn ngang ở mọi vai × cách xem × cỡ màn hình (không vẽ 3D nên nhanh). node chong.cjs <cổng> <cỡ1,cỡ2,…> */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
const R = path.join(__dirname, '..'), cong = +process.argv[2], CO = process.argv[3].split(',').map(s => s.split('x').map(Number));
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; fs.readFile(path.join(R, u), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': TY[path.extname(u)] || 'application/octet-stream' }); r.end(d); } }); }).listen(cong);
const XEM = [['nv', 'toi', 'ngay'], ['nv', 'toi', 'tuan'], ['tn', 'toi', 'ngay'], ['tn', 'toi', 'tuan'], ['tn', 'nhom'], ['tn', 'giao'], ['bp', 'toi', 'ngay'], ['bp', 'toi', 'tuan'], ['bp', 'nhom'], ['bp', 'giao'], ['gd', 'toi', 'ngay'], ['gd', 'toi', 'tuan'], ['gd', 'cty'], ['gd', 'giao'], ['gd', 'toi', 'ngay', 'mkt'], ['gd', 'toi', 'ngay', 'kd']];
(async () => {
  const b = await chromium.launch(); let n = 0, k = 0;
  await Promise.all(CO.map(async ([w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce', hasTouch: w < 700, isMobile: w < 700 }); p.on('pageerror', e => { n++; console.log('ERR', w, e.message); });
    await p.goto(`http://127.0.0.1:${cong}/?khong3d=1&vai=nv`); await p.waitForFunction(() => window.MH); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
    for (const [vai, pv, ky, phong] of XEM) {
      const L = await p.evaluate(([vai, pv, ky, phong]) => {
        MH.dat({ vai, pv, ky: ky || 'ngay', phong: phong || '' }, true); const O = [], g = e => { const r = document.createRange(); r.selectNodeContents(e); const q = [...r.getClientRects()].filter(z => z.width > 1); return q.length ? { l: Math.min(...q.map(z => z.left)), r: Math.max(...q.map(z => z.right)), t: Math.min(...q.map(z => z.top)), b: Math.max(...q.map(z => z.bottom)) } : null; };
        const N = [...document.querySelectorAll('.tram .n')].map(e => [e.innerText.replace(/\n+/g, ' / ').slice(0, 46), g(e)]).filter(q => q[1]); const hien = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
        const khac = ['#tuan', '#them', '#tieu', '#pv', '#ky', '#kpiNut', '#dayNut', '#anhNg', '.hieu', '#lui'].map(s => document.querySelector(s)).filter(hien).map(e => [e.id || 'logo', e.id === 'tieu' ? g(e) : (r => ({ l: r.left, r: r.right, t: r.top, b: r.bottom }))(e.getBoundingClientRect())]).concat([...document.querySelectorAll('.cot-ten,.hang-ten')].map(e => ['cột ' + e.innerText, g(e)])).filter(q => q[1]);
        const de = (a, c) => { const x = Math.min(a.r, c.r) - Math.max(a.l, c.l), y = Math.min(a.b, c.b) - Math.max(a.t, c.t); return x > 2 && y > 3 ? [Math.round(x), Math.round(y)] : null; };
        N.forEach((a, i) => { N.slice(i + 1).forEach(c => { const d = de(a[1], c[1]); if (d) O.push(`CHỮ CHỒNG ${a[0]} × ${c[0]} ${d}`); }); khac.forEach(c => { const d = de(a[1], c[1]); if (d) O.push(`CHẠM ${a[0]} × ${c[0]} ${d}`); }); if (a[1].l < -1 || a[1].r > innerWidth + 1) O.push(`RA NGOÀI ${a[0]} ${Math.round(a[1].l)}…${Math.round(a[1].r)}`); });
        khac.forEach((a, i) => khac.slice(i + 1).forEach(c => { if (innerWidth < 860 && a[0] === 'logo' && c[0] === 'lui') return; /* điện thoại: nút quay lại thay chỗ logo */ const d = de(a[1], c[1]); if (d) O.push(`KHUNG CHẠM ${a[0]} × ${c[0]} ${d}`); }));
        document.querySelectorAll('.doan button,.kpi,.day-nut,.chinh').forEach(e => { if (!e.getClientRects().length) return; const r = e.getBoundingClientRect(), t = g(e); if (t && (t.l < r.left + 5 || t.r > r.right - 4) && e.matches('.doan button,.chinh')) O.push('CHỮ TRÀN NÚT ' + e.textContent + ' ' + Math.round(t.l - r.left) + ',' + Math.round(r.right - t.r)); }); if (document.documentElement.scrollWidth > innerWidth) O.push('TRÀN NGANG ' + document.documentElement.scrollWidth); if (!N.length) O.push('không có việc nào'); return O;
      }, [vai, pv, ky, phong]); k++;
      L.forEach(t => { n++; console.log(`${w}x${h} ${vai}/${phong || pv}${ky && !phong ? '/' + ky : ''}: ${t}`); });
    }
    await p.close();
  }));
  console.log(n ? n + ' chỗ cần xem / ' + k + ' màn hình' : 'KHÔNG CHỒNG CHỮ, ' + k + ' màn hình'); await b.close(); srv.close();
})();
