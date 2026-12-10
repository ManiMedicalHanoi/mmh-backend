// Cào 49p.vn (Shopify, 09/12/2026): trình duyệt thật qua lớp "Verifying your connection" ⇒ /products.json (250 / trang) + /collections.json + sản phẩm theo từng collection
// ⇒ research/dental/p49/products.jsonl (1 dòng / sản phẩm: hãng = vendor, loại = product_type, tags, mọi biến thể: sku, tuỳ chọn, giá, giá gạch, còn hàng) + collections.json.
import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..'), DIR = path.join(ROOT, 'research/dental/p49'); fs.mkdirSync(DIR, { recursive: true });
const TODAY = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const px = process.env.HTTPS_PROXY || process.env.https_proxy;
const b = await chromium.launch(px ? { proxy: { server: px } } : {}); const ctx = await b.newContext({ locale: 'vi-VN', ignoreHTTPSErrors: !!px });
const p = await ctx.newPage(); await p.goto('https://49p.vn/', { timeout: 90000, waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6000);
const J = async u => { for (let i = 0; i < 5; i++) { const r = await p.evaluate(async u => { try { const r = await fetch(u); return [r.status, await r.text()]; } catch (e) { return [0, e.message]; } }, u);
  if (r[0] === 200) { try { return JSON.parse(r[1]); } catch (e) {} } if (r[0] === 403) { await p.reload({ waitUntil: 'domcontentloaded' }); } await p.waitForTimeout(3000 * (i + 1)); } throw new Error('fetch ' + u); };
const strip = h => String(h || '').replace(/<(br|\/p|\/li|\/h\d|\/tr)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
const prods = [];
for (let pg = 1; pg < 200; pg++) { const j = await J(`/products.json?limit=250&page=${pg}`); if (!j.products.length) break; prods.push(...j.products); console.log('trang', pg, prods.length); await p.waitForTimeout(1200); }
const cols = []; for (let pg = 1; pg < 50; pg++) { const j = await J(`/collections.json?limit=250&page=${pg}`); if (!j.collections.length) break; cols.push(...j.collections.map(c => ({ id: c.id, h: c.handle, t: c.title, n: c.products_count }))); }
const inCol = {}; let ci = 0;
for (const c of cols) { if (!c.n || c.h === 'all' || c.n > 3000) continue; ci++;
  for (let pg = 1; pg <= Math.ceil(c.n / 250) + 1; pg++) { let j; try { j = await J(`/collections/${c.h}/products.json?limit=250&page=${pg}`); } catch (e) { break; } if (!j.products.length) break;
    for (const x of j.products) (inCol[x.id] = inCol[x.id] || []).push(c.t); await p.waitForTimeout(500); }
  if (ci % 25 === 0) console.log('collection', ci, '/', cols.length); }
fs.writeFileSync(path.join(DIR, 'collections.json'), JSON.stringify(cols, null, 1));
const out = prods.map(x => ({ site: '49p.vn', url: 'https://49p.vn/products/' + x.handle, id: String(x.id), name: x.title, brand: x.vendor || '', type: x.product_type || '', tags: x.tags || [],
  cols: [...new Set(inCol[x.id] || [])], opts: (x.options || []).map(o => o.name), created: (x.created_at || '').slice(0, 10), updated: (x.updated_at || '').slice(0, 10),
  vars: (x.variants || []).map(v => ({ v: v.title === 'Default Title' ? '' : v.title, sku: v.sku || '', price: +v.price || null, old: +v.compare_at_price || null, ok: v.available, g: v.grams || 0 })),
  desc: strip(x.body_html).slice(0, 3000), img: ((x.images || [])[0] || {}).src || '', at: TODAY }));
fs.writeFileSync(path.join(DIR, 'products.jsonl'), out.map(o => JSON.stringify(o)).join('\n') + '\n');
console.log('49p xong:', out.length, 'sản phẩm,', cols.length, 'collection'); await b.close();
