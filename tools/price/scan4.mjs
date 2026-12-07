// v4: mở từng trang sản phẩm ⇒ tên, giá (tất cả số đ), quy cách (vỉ / hộp n cây), các lựa chọn (biến thể); chẩn đoán 49p / thfamily / vnq10.
import fs from 'fs'; import { chromium } from 'playwright';
const P = JSON.parse(fs.readFileSync('tools/price/pages.json', 'utf8'));
const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1366, height: 900 } });
const out = { at: new Date().toISOString(), pages: [], diag: [] };
async function read(page, u, full) {
  try {
    const r = await page.goto(u, { timeout: 25000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(3000);
    const x = await page.evaluate(() => {
      const txt = document.body ? document.body.innerText.replace(/[ \t]+/g, ' ') : '';
      const h1 = ((document.querySelector('h1') || {}).innerText || '').trim();
      const mainEl = document.querySelector('.product-detail, .product-single, .product, main, #main') || document.body;
      const mt = (mainEl.innerText || '').replace(/\s+/g, ' ');
      const i = mt.indexOf(h1.slice(0, 20));
      const near = i >= 0 ? mt.slice(i, i + 1500) : mt.slice(0, 1500);
      const opts = [...document.querySelectorAll('select option, .swatch-element, .variant, [class*=variant] label, [class*=option] label')].map(e => (e.innerText || e.value || '').trim()).filter(Boolean).slice(0, 30);
      const pk = [...new Set((txt.match(/(vỉ|hộp|bộ|gói|set)\s*(gồm|có)?\s*\d+\s*(cây|cái|trâm|file|chiếc)|\d+\s*(cây|cái|trâm|file|chiếc)\s*\/\s*(vỉ|hộp|gói|set|bộ)|quy cách[^.\n]{0,60}/gi) || []))].slice(0, 6);
      return { title: document.title, h1, near, opts, pk };
    });
    return { u, s: r && r.status(), ...x, body: full ? (await page.evaluate(() => document.body.innerText.slice(0, 1500))) : undefined };
  } catch (e) { return { u, err: String(e).slice(0, 100) }; }
}
const pg = await ctx.newPage();
for (const u of P.diag) out.diag.push(await read(pg, u, true));
const pages = [await ctx.newPage(), await ctx.newPage(), await ctx.newPage()];
let k = 0; await Promise.all(pages.map(async p => { while (k < P.pages.length) { const u = P.pages[k++]; out.pages.push(await read(p, u)); } }));
await b.close(); fs.mkdirSync('work', { recursive: true }); fs.writeFileSync('work/prices.json', JSON.stringify(out, null, 1));
