// Dò cấu trúc sannhakhoa.vn + 49p.vn (09/12/2026): robots, sitemap, trang danh mục / sản phẩm, mọi phản hồi JSON (tìm API) ⇒ work/probe/*.
import fs from 'fs'; import { chromium } from 'playwright';
const OUT = 'work/probe'; fs.mkdirSync(OUT, { recursive: true });
const PAGES = {
  snk: ['https://sannhakhoa.vn/', 'https://sannhakhoa.vn/tim-kiem?keyword=composite', 'https://sannhakhoa.vn/tram-may-mani-jizai-file-niti-cat-tron-tru-an-toan-p.15722'],
  p49: ['https://49p.vn/', 'https://49p.vn/search?type=product&q=composite', 'https://49p.vn/collections/all']
};
const TXT = ['https://sannhakhoa.vn/robots.txt', 'https://sannhakhoa.vn/sitemap.xml', 'https://49p.vn/robots.txt', 'https://49p.vn/sitemap.xml', 'https://49p.vn/products.json', 'https://49p.vn/collections/all/products.json'];
const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1366, height: 900 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' });
const log = [];
for (const u of TXT) { try { const r = await ctx.request.get(u, { timeout: 30000 }); const t = await r.text(); log.push([u, r.status(), t.length]); fs.writeFileSync(`${OUT}/${u.replace(/\W+/g, '_').slice(-60)}.txt`, t.slice(0, 200000)); } catch (e) { log.push([u, 'ERR', e.message]); } }
for (const [k, list] of Object.entries(PAGES)) for (const [i, u] of list.entries()) {
  const page = await ctx.newPage(); const js = [];
  page.on('response', async r => { try { const ct = r.headers()['content-type'] || ''; if (/json/.test(ct) || /api|ajax|graphql/i.test(r.url())) { const t = await r.text(); js.push({ u: r.url(), m: r.request().method(), post: (r.request().postData() || '').slice(0, 500), st: r.status(), t: t.slice(0, 3000) }); } } catch (e) {} });
  try { await page.goto(u, { timeout: 45000, waitUntil: 'networkidle' }); } catch (e) { log.push([u, 'goto', e.message]); }
  await page.waitForTimeout(2500);
  const html = await page.content(); fs.writeFileSync(`${OUT}/${k}${i}.html`, html);
  fs.writeFileSync(`${OUT}/${k}${i}.txt`, await page.evaluate(() => document.body.innerText));
  const links = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.href))]);
  fs.writeFileSync(`${OUT}/${k}${i}.links.txt`, links.join('\n')); fs.writeFileSync(`${OUT}/${k}${i}.xhr.json`, JSON.stringify(js, null, 1));
  log.push([u, 'ok', html.length, js.length, links.length]); await page.close();
}
fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1)); console.log(log); await b.close();
