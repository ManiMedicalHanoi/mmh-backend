/* soát bố cục ở mọi vai × cách xem × từng việc × cỡ màn hình (không vẽ 3D nên nhanh).
   node bo.cjs <cổng> <cỡ1,cỡ2,…> [gy] [them]     gy = mở khung Góp ý; them = đang gõ việc mới; APP=<thư mục> để thử bản khác */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), ANH = process.env.ANH || require('os').tmpdir();
const TY = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
const R = path.resolve(__dirname, process.env.APP || '..'), cong = +process.argv[2], CO = process.argv[3].split(',').map(s => s.split('x').map(Number)), GY = process.argv.includes('gy'), THEM = process.argv.includes('them');
const srv = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; fs.readFile(path.join(R, u), (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': TY[path.extname(u)] || 'application/octet-stream' }); r.end(d); } }); }).listen(cong);
const XEM = [['nv', 'toi', 'ngay'], ['nv', 'toi', 'tuan'], ['tn', 'toi', 'ngay'], ['tn', 'toi', 'tuan'], ['tn', 'nhom'], ['tn', 'giao'], ['bp', 'toi', 'ngay'], ['bp', 'toi', 'tuan'], ['bp', 'nhom'], ['bp', 'giao'], ['gd', 'toi', 'ngay'], ['gd', 'toi', 'tuan'], ['gd', 'cty'], ['gd', 'giao'], ['gd', 'cty', 'ngay', 'mkt'], ['gd', 'cty', 'ngay', 'kt']];
const soat = ([vai, pv, ky, phong, GY, THEM]) => {
  const $ = i => document.getElementById(i), O = new Set(), nho = innerWidth < 860, them = (t) => O.add(t);
  const kh = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; }, hien = e => e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const chu = e => { const r = document.createRange(); r.selectNodeContents(e); const q = [...r.getClientRects()].filter(z => z.width > 1); return q.length ? { l: Math.min(...q.map(z => z.left)), r: Math.max(...q.map(z => z.right)), t: Math.min(...q.map(z => z.top)), b: Math.max(...q.map(z => z.bottom)) } : null; };
  const de = (a, c) => { const x = Math.min(a.r, c.r) - Math.max(a.l, c.l), y = Math.min(a.b, c.b) - Math.max(a.t, c.t); return x > 1 && y > 2 ? [Math.round(x), Math.round(y)] : null; };
  MH.dat({ vai, pv, ky: ky || 'ngay', phong: phong || '' }, true); if (THEM) { $('thO').focus(); $('thO').value = 'Vy thiết kế standee khuyến mại thứ Sáu'; $('thO').dispatchEvent(new Event('input', { bubbles: true })); }
  const A = kh($('app')), so = { viec: Math.round(kh($('viec')).h), cao: 0, dai: 0 };
  /* thanh đầu */
  const D = ['.hieu', '#pv', '.dau-phai', '#ky'].map(s => document.querySelector(s)).filter(hien).map(e => [e.id || e.className, kh(e)]); D.forEach((a, i) => { D.slice(i + 1).forEach(c => { const d = de(a[1], c[1]); if (d) them(`ĐẦU TRANG CHẠM ${a[0]} × ${c[0]} ${d}`); }); if (a[1].l < A.l - 1 || a[1].r > A.r + 1) them(`ĐẦU TRANG RA NGOÀI ${a[0]}`); });
  const h1 = $('don'), hc = chu(h1); if (hien(h1)) { const dong = Math.round((hc.b - hc.t) / parseFloat(getComputedStyle(h1).lineHeight)); if (dong > 2) them(`TIÊU ĐỀ ${dong} dòng: ${h1.textContent}`); so.h1 = dong; }
  /* cột trái */
  if (!nho || !THEM) { if (so.viec < (nho ? 170 : 150)) them(`DANH SÁCH THẤP ${so.viec}px`); }
  const T = kh($('them')); if (T.b > A.b + 1 || T.t < A.t) them(`Ô THÊM VIỆC RA NGOÀI ${Math.round(T.t - A.t)}…${Math.round(T.b - A.b)}`);
  document.querySelectorAll('.dong-v').forEach(e => { const c = e.querySelector('.c'), h = e.querySelector('.h'), a = chu(c), q = chu(h); if (a && q) { const d = de(a, q); if (d) them(`DÒNG CHẠM HẠN ${c.innerText.split('\n')[0]} ${d}`); } const r = kh(e); if (a && (a.t < r.t - 1 || a.b > r.b + 1)) them(`CHỮ TRÀN DÒNG ${c.innerText.split('\n')[0]}`); });
  /* từng việc bên phải */
  const L = nho || THEM ? [] : [...document.querySelectorAll('.dong-v')].map(e => e.dataset.id);
  for (const id of L.length ? L : ['']) {
    if (id) { MH.dat({ vai, pv, ky: ky || 'ngay', phong: phong || '', mo: id, chiChon: 1 }, true); if (MH.st.mo !== id) them('KHÔNG CHỌN ĐƯỢC ' + id); }
    if (nho) break; const P = $('phieu'), p = kh(P), k = kh($('khung3d')); if (P.hidden) { them('không có phần chi tiết ' + id); continue; } so.cao = Math.max(so.cao, Math.round(p.h)); so.k = Math.min(so.k || 9999, Math.round(k.h)); so.kw = Math.round(k.w);
    if (p.b > A.b + 1) them(`PHIẾU RA NGOÀI ${id || ''} ${Math.round(p.b - A.b)}px`); if (k.h < 130) them(`CẢNH 3D THẤP ${id} ${Math.round(k.h)}px`); if (P.scrollHeight > P.clientHeight + 1) { so.dai++; }
    const n = P.querySelector('.chinh'); if (n) { const r = kh(n); if (r.b > Math.min(p.b, A.b) + 1 || r.t < p.t) them(`NÚT CHÍNH KHUẤT ${id} ${n.textContent}`); }
    P.querySelectorAll('button').forEach(e => { const r = kh(e), t = chu(e); if (t && (t.l < r.l + 2 || t.r > r.r - 2) && e.matches('.chinh,.phu-nut')) them(`CHỮ TRÀN NÚT ${e.textContent}`); });
    P.querySelectorAll('.buoc button').forEach(e => { const a = chu(e.querySelector('span')), c = chu(e.querySelector('em')); if (a && c && de(a, c)) them(`SUB-TASK CHẠM NGƯỜI ${e.innerText.split('\n')[0]}`); });
  }
  document.querySelectorAll('.doan button,.kpi,.day-nut,.chinh,.phu-nut,select').forEach(e => { if (!hien(e) || e.tagName === 'SELECT') return; const r = kh(e), t = chu(e); if (t && (t.l < r.l + 3 || t.r > r.r - 3) && e.matches('.doan button,.chinh,.phu-nut')) them('CHỮ TRÀN NÚT ' + e.textContent + ' ' + Math.round(t.l - r.l) + ',' + Math.round(r.r - t.r)); });
  if (document.documentElement.scrollWidth > innerWidth) them('TRÀN NGANG ' + document.documentElement.scrollWidth); return [[...O], so];
};
(async () => {
  const b = await chromium.launch(); let n = 0, k = 0;
  await Promise.all(CO.map(async ([w, h]) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce', hasTouch: w < 700, isMobile: w < 700 }); p.on('pageerror', e => { n++; console.log('ERR', w, e.message); });
    await p.goto(`http://127.0.0.1:${cong}/?khong3d=1&vai=nv`); await p.waitForFunction(() => window.MH); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250); if (GY) { await p.click('#gopNut'); await p.waitForTimeout(700); }
    const g = { viec: 9999, cao: 0, k: 9999, dai: 0 };
    for (const [vai, pv, ky, phong] of XEM) { const [L, so] = await p.evaluate(soat, [vai, pv, ky, phong, GY, THEM]); k++; g.viec = Math.min(g.viec, so.viec); g.cao = Math.max(g.cao, so.cao); g.k = Math.min(g.k, so.k || 9999); g.kw = so.kw; g.dai += so.dai; L.forEach(t => { n++; console.log(`${w}x${h} ${vai}/${phong || pv}${ky && !phong && pv === 'toi' ? '/' + ky : ''}: ${t}`); }); }
    console.log(`  ${w}x${h}: danh sách thấp nhất ${g.viec}, phiếu cao nhất ${g.cao}, cảnh 3D nhỏ nhất ${g.kw}×${g.k}, phiếu phải cuộn ${g.dai}`); await p.close();
  }));
  console.log(n ? n + ' chỗ cần xem / ' + k + ' màn hình' : 'ĐẠT, ' + k + ' màn hình'); await b.close(); srv.close();
})().catch(e => { console.log('DỪNG', e.message.slice(0, 400)); process.exit(1); });
