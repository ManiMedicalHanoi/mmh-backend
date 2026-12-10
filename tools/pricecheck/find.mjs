// 10/12/2026 — tìm trang bán lẻ VN của 1 sản phẩm: mở trang tìm kiếm của từng web, lấy link có tên khớp,
// rồi đọc từng trang sản phẩm (tên, giá, biến thể Shopify, đoạn quy cách) ⇒ work/find.json.
import fs from 'node:fs';
const L = JSON.parse(fs.readFileSync('tools/pricecheck/find.json', 'utf8'));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const { chromium } = await import('playwright');
const br = await chromium.launch(); const ctx = await br.newContext({ userAgent: UA, locale: 'vi-VN' });
const clean = s => (s || '').replace(/\s+/g, ' ').trim();
async function open(url) { const pg = await ctx.newPage();
  try { await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 40000 }); await pg.waitForTimeout(2500);
    const r = await pg.evaluate(() => ({ title: document.title, h1: (document.querySelector('h1') || {}).innerText || '',
      links: [...document.querySelectorAll('a[href]')].map(a => ({ h: a.href, t: (a.innerText || a.title || '').trim() })).filter(x => x.t),
      ld: [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent).join('\n').slice(0, 8000),
      meta: (document.querySelector('meta[property="product:price:amount"]') || {}).content || '',
      text: (() => { document.querySelectorAll('script,style,noscript,header,footer,nav').forEach(e => e.remove()); return document.body ? document.body.innerText : ''; })() }));
    r.final = pg.url(); return r; } catch (e) { return { err: String(e.message || e) }; } finally { await pg.close(); } }
const out = [];
for (const it of L) {
  const re = new RegExp(it.re, 'i'); const cand = new Map(); const tried = [];
  for (const u of it.urls) { const r = await open(u); tried.push({ u, err: r.err, n: (r.links || []).length });
    for (const l of r.links || []) { let h = l.h; const m = h.match(/uddg=([^&]+)/); if (m) h = decodeURIComponent(m[1]);
      if (re.test(l.t) && !/search|tim-kiem|\?s=|bing\.com|duckduckgo|facebook|youtube|tiktok/i.test(h)) cand.set(h.split('#')[0], l.t); } }
  const pages = [];
  for (const [h, t] of [...cand].slice(0, 14)) { const r = await open(h); let variants = null;
    if (/\/products\//.test(h)) { try { const u = new URL(h); const hd = u.pathname.split('/products/')[1].split('/')[0];
      const j = await (await fetch(`${u.origin}/products/${hd}.js`, { headers: { 'user-agent': UA } })).json(); variants = j.variants.map(v => ({ id: v.id, t: v.title, p: v.price / 100, a: v.available })); } catch {} }
    const tx = clean(r.text); const i = tx.search(/quy cách|đóng gói|thành phần|bao gồm|gồm:|thông tin sản phẩm/i);
    pages.push({ url: h, link: t, title: clean(r.h1 || r.title), meta: r.meta, variants, ld: (r.ld || '').slice(0, 1500), pack: i >= 0 ? tx.slice(Math.max(0, i - 100), i + 700) : '', price: (tx.match(/\d{1,3}(?:[.,]\d{3})+\s*(?:₫|đ|VNĐ)/g) || []).slice(0, 6), err: r.err }); }
  out.push({ key: it.key, tried, pages });
}
fs.mkdirSync('work', { recursive: true }); fs.writeFileSync('work/find.json', JSON.stringify(out, null, 1)); await br.close();
