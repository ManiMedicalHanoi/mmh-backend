// 09/12/2026 — kiểm tra lại giá composite / bond / tẩy trắng của file "Price calculation MMG" (người dùng yêu cầu).
// Đọc tools/pricecheck/urls.json (link trang bán trong file) ⇒ lấy giá hiện tại từng link:
// Shopify (.js) · WooCommerce Store API · JSON-LD / microdata / meta ⇒ work/pricecheck.json. Chỉ giá công khai.
import fs from 'node:fs';
let L = JSON.parse(fs.readFileSync('tools/pricecheck/urls.json', 'utf8'));
const ONLY = fs.existsSync('tools/pricecheck/retry.json') ? new Set(JSON.parse(fs.readFileSync('tools/pricecheck/retry.json', 'utf8'))) : null;
if (ONLY) L = L.filter(x => ONLY.has(x.url));
let PW = null; // trình duyệt thật cho trang không đọc được bằng fetch
async function render(url) {
  try { if (!PW) { const { chromium } = await import('playwright'); const b = await chromium.launch(); PW = await b.newContext({ userAgent: UA, locale: 'vi-VN' }); }
    const pg = await PW.newPage(); const r = await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); await pg.waitForTimeout(2500);
    const h = await pg.content(); const st = r ? r.status() : 0; const fin = pg.url(); await pg.close(); return { st, t: h, final: fin };
  } catch (e) { return { st: 0, t: '', err: String(e.message || e) }; } }
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const num = v => { if (v == null) return null; const s = String(v).replace(/[^\d.,]/g, ''); if (!s) return null;
  const n = /[.,]\d{3}(?!\d)/.test(s) ? +s.replace(/[.,]/g, '') : +s.replace(',', '.'); return isFinite(n) && n > 0 ? Math.round(n) : null; };
async function get(url, json) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, accept: json ? 'application/json' : 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(25000) });
      const t = await r.text();
      if (r.status === 429 || r.status >= 500) { await sleep(4000 * (i + 1)); continue; }
      return { st: r.status, t, final: r.url };
    } catch (e) { if (i === 2) return { st: 0, t: '', err: String(e.message || e) }; await sleep(3000); }
  }
  return { st: 0, t: '' };
}
function fromHtml(h) {
  const out = { prices: [], name: null, stock: null, how: [] };
  for (const m of h.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let j; try { j = JSON.parse(m[1].trim()); } catch { continue; }
    const walk = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk);
      const ty = [].concat(o['@type'] || []).join(',');
      if (/Product/i.test(ty)) { out.name = out.name || o.name;
        for (const of of [].concat(o.offers || [])) { for (const k of ['price', 'lowPrice', 'highPrice']) { const p = num(of[k]); if (p) out.prices.push(p); }
          if (of.availability) out.stock = /InStock/i.test(of.availability); } out.how.push('jsonld'); }
      Object.values(o).forEach(walk); };
    walk(j);
  }
  if (!out.prices.length) {
    const mm = h.match(/product:price:amount"\s+content="([^"]+)"/i) || h.match(/itemprop="price"[^>]*content="([^"]+)"/i);
    if (mm && num(mm[1])) { out.prices.push(num(mm[1])); out.how.push('meta'); }
  }
  if (!out.prices.length) { // chữ trên trang: mọi khối có class giá
    for (const blk of h.matchAll(/class="[^"]*(?:price|gia|Price)[^"]*"[^>]*>([\s\S]{0,300})/g)) {
      const p = [...blk[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').matchAll(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:₫|đ|VNĐ|vnđ|VND|&#8363;|<)/g)].map(x => num(x[1])).filter(Boolean);
      if (p.length) { out.prices.push(...p); out.how.push('text'); if (out.prices.length >= 4) break; } }
    if (out.prices.length) { const txt = h.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const i = txt.search(/\d{1,3}(?:[.,]\d{3})+\s*(?:₫|đ)/); out.ctx = i >= 0 ? txt.slice(Math.max(0, i - 160), i + 80) : null; }
  }
  if (!out.prices.length && /liên hệ|lien-he/i.test(h)) out.contact = true;
  if (!out.name) { const t = h.match(/<title>([^<]+)/i); out.name = t && t[1].trim(); }
  if (out.stock == null && /hết hàng|out of stock|outofstock/i.test(h)) out.stock = false;
  return out;
}
async function one(it) {
  const u = new URL(it.url), host = u.hostname.replace(/^www\./, '');
  const res = { url: it.url, host, src: it.src, at: new Date().toISOString() };
  // Shopify
  if (/\/products\//.test(u.pathname)) {
    const r = await get(`${u.origin}${u.pathname.replace(/\/$/, '')}.js`, true);
    if (r.st === 200) { try { const j = JSON.parse(r.t); const vid = u.searchParams.get('variant');
      res.how = 'shopify'; res.name = j.title; res.status = 200;
      res.variants = j.variants.map(v => ({ id: v.id, t: v.title, p: Math.round(v.price / 100), cp: v.compare_at_price ? Math.round(v.compare_at_price / 100) : null, ok: v.available }));
      const sel = vid ? res.variants.find(v => String(v.id) === vid) : null;
      res.price = sel ? sel.p : (res.variants.length === 1 ? res.variants[0].p : null);
      res.list = sel ? sel.cp : null; res.stock = sel ? sel.ok : j.available; return res; } catch {} }
  }
  // WooCommerce
  const slug = (u.pathname.match(/\/(?:san-pham|product)\/([^/]+?)(?:\.html)?\/?$/) || [])[1];
  if (slug && !/\.html$/.test(u.pathname)) {
    const r = await get(`${u.origin}/wp-json/wc/store/v1/products?slug=${encodeURIComponent(slug)}`, true);
    if (r.st === 200) { try { const a0 = JSON.parse(r.t); const a = a0.filter(q => decodeURIComponent(q.slug) === decodeURIComponent(slug)); if (a.length) { const p = a[0].prices, d = 10 ** (p.currency_minor_unit || 0);
      res.how = 'woo'; res.status = 200; res.name = a[0].name; res.price = Math.round(+p.price / d) || null; res.list = Math.round(+p.regular_price / d) || null;
      res.sale = p.sale_price && p.sale_price !== p.regular_price ? Math.round(+p.sale_price / d) : null; res.stock = a[0].is_in_stock;
      if (p.price_range) res.range = [Math.round(+p.price_range.min_amount / d), Math.round(+p.price_range.max_amount / d)];
      if (a[0].type === 'variable') res.variable = true; return res; } } catch {} }
  }
  let r = await get(it.url, false);
  if (r.st !== 200 && ONLY) { const rr = await render(it.url); if (rr.st) { r = rr; res.rendered = true; } }
  res.status = r.st; res.final = r.final; if (r.err) res.err = r.err;
  if (r.st !== 200) return res;
  let h = fromHtml(r.t);
  if (!h.prices.length && ONLY) { const rr = await render(it.url); if (rr.st === 200) { const h2 = fromHtml(rr.t); if (h2.prices.length) { h = h2; h.how.push('render'); } } }
  res.how = 'html:' + h.how.join('+'); res.name = h.name; res.stock = h.stock; res.ctx = h.ctx; res.contact = h.contact;
  const ps = [...new Set(h.prices)]; res.prices = ps; res.price = ps.length ? Math.max(...ps) : null; if (ps.length > 1) res.min = Math.min(...ps);
  return res;
}
const byHost = {}; for (const it of L) { const h = new URL(it.url).hostname; (byHost[h] = byHost[h] || []).push(it); }
const out = [];
await Promise.all(Object.values(byHost).map(async list => { for (const it of list) { out.push(await one(it)); await sleep(900); } }));
fs.mkdirSync('work', { recursive: true });
fs.writeFileSync('work/pricecheck.json', JSON.stringify(out)); if (PW) await PW.browser().close();
const ok = out.filter(x => x.price || (x.variants && x.variants.length)).length;
console.log('links', out.length, 'có giá', ok);
const st = {}; for (const x of out) { const k = x.host + ' ' + (x.how || 'x') + ' ' + x.status; st[k] = (st[k] || 0) + 1; } console.log(st);
