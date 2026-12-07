// Cách dùng: push nhánh claude/** sửa tools/price/** ⇒ workflow "Giá bán lẻ — quét trâm máy NiTi" ghi research/price/shops.json lên nhánh.
// v5: dò trang nội nha / trâm của nhiều shop nha khoa VN (BFS theo link có chữ tram|file|noi-nha|endo|niti…) ⇒ trang sản phẩm: tên, giá, quy cách.
import fs from 'fs'; import { chromium } from 'playwright';
const SITES = {
  'https://49p.vn': ['/search?type=product&q=tr%C3%A2m+m%C3%A1y', '/search?type=product&q=protaper', '/search?type=product&q=niti', '/search?type=product&q=file', '/search?type=product&q=tr%C3%A2m'],
  'https://nhakhoamall.com': ['/'],
  'https://dentaluck.com.vn': ['/?s=tr%C3%A2m+m%C3%A1y&post_type=product', '/?s=file&post_type=product', '/?s=niti&post_type=product'],
  'https://vietnha.vn': ['/?s=tr%C3%A2m&post_type=product', '/shop/dung-cu-nha-khoa/chuan-doan/tham-tram/'],
  'https://thienminhdental.com': ['/?s=tr%C3%A2m&post_type=product', '/tram-may-protaper/'],
  'https://sannhakhoa.vn': ['/chuong-trinh/khuyen-mai-noi-nha', '/tim-kiem?keyword=tr%C3%A2m+m%C3%A1y', '/tim-kiem?keyword=file']
};
const KEEP = /tram|file|noi-nha|endo|niti|protaper|wave|reciproc|rotary|hyflex|race|jizai|rogin|neolix|neoniti|mtwo|edm|shaper|curve|s3|m3|mg3|blue|gold|t%C3%A2m|tr%C3%A2m|search|tim-kiem|\?s=|collections|danh-muc|category|page/i;
const DROP = /\.(jpg|png|pdf|webp)|cart|gio-hang|account|login|tai-khoan|wishlist|compare|#|blog|tin-tuc|lien-he|tram-quang|den-tram|composite|xi-mang|con-|bond/i;
const MAXP = 260, out = { at: new Date().toISOString(), prods: [], stat: {} };
const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1366, height: 900 } });
async function site(root, starts) {
  const page = await ctx.newPage(), q = starts.map(s => root + s), seen = new Set(q); let n = 0;
  while (q.length && n < MAXP) {
    const u = q.shift(); n++;
    try {
      await page.goto(u, { timeout: 20000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500);
      const x = await page.evaluate(() => {
        const links = [...document.querySelectorAll('a[href]')].map(a => a.href.split('#')[0]).filter(h => h.startsWith(location.origin));
        const h1 = ((document.querySelector('h1') || {}).innerText || '').trim();
        const all = (document.body.innerText || '').replace(/[ \t]+/g, ' ');
        const i = h1 ? all.indexOf(h1) : -1; const near = i >= 0 ? all.slice(i, i + 900) : '';
        const ld = []; document.querySelectorAll('script[type="application/ld+json"]').forEach(s => { (s.textContent.match(/"price"\s*:\s*"?[\d.]+/g) || []).forEach(m => ld.push(Number(m.replace(/[^\d.]/g, '')))); });
        const mp = document.querySelector('meta[property="product:price:amount"], meta[itemprop=price]'); if (mp) ld.push(Number(mp.content));
        const isProd = !!document.querySelector('[itemtype*="Product"], form[action*="cart"], .product-single, .single-product, button[name="add-to-cart"], .btn-addtocart, #add-to-cart, [class*="add-to-cart"], [class*="addtocart"]') || ld.length > 0;
        return { links, h1, near, ld, isProd };
      });
      const pr = (x.near.match(/\d{1,3}(?:[.,]\d{3})+\s*(?:đ|₫|VNĐ|vnđ)/gi) || []).map(s => Number(s.replace(/[^\d]/g, ''))).filter(v => v >= 20000 && v < 30000000);
      if (x.isProd && x.h1 && /tr[âa]m|file|niti|protaper|wave|reciproc|hyflex|race|jizai|rogin|shaper|endo/i.test(x.h1))
        out.prods.push({ site: root, u, h1: x.h1.slice(0, 160), ld: [...new Set(x.ld)].slice(0, 6), pr: [...new Set(pr)].slice(0, 6),
          pk: [...new Set((x.near.match(/(vỉ|hộp|bộ|gói|set)\s*(gồm|có)?\s*\(?\d+\s*(cây|cái|trâm|file|chiếc)|\d+\s*(cây|cái|trâm|file|chiếc)\s*\/\s*(vỉ|hộp|gói|set|bộ)|quy cách[^\n]{0,50}/gi) || []))].slice(0, 5),
          near: x.near.slice(0, 500) });
      for (const h of x.links) if (!seen.has(h) && KEEP.test(h) && !DROP.test(h)) { seen.add(h); q.push(h); }
    } catch (e) { out.stat[root + ' err'] = (out.stat[root + ' err'] || 0) + 1; }
  }
  out.stat[root] = n; console.log(root, n, out.prods.filter(p => p.site === root).length);
  fs.mkdirSync('work', { recursive: true }); fs.writeFileSync('work/prices.json', JSON.stringify(out, null, 1));
}
await Promise.all(Object.entries(SITES).map(([r, s]) => site(r, s)));
await b.close(); fs.writeFileSync('work/prices.json', JSON.stringify(out, null, 1));
