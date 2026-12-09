// 09/12/2026 — kiểm tra lại giá composite / bond / tẩy trắng của file "Price calculation MMG" (người dùng yêu cầu).
// Đọc tools/pricecheck/urls.json (link trang bán trong file) ⇒ lấy giá hiện tại từng link:
// Shopify (.js) · WooCommerce Store API · JSON-LD / microdata / meta ⇒ work/pricecheck.json. Chỉ giá công khai.
import fs from 'node:fs';
const L = JSON.parse(fs.readFileSync('tools/pricecheck/urls.json', 'utf8'));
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
  if (!out.prices.length) { // chữ trên trang: giá đầu tiên có ₫ / đ trong khối giá
    const blk = h.match(/class="[^"]*(?:price|gia)[^"]*"[^>]*>([\s\S]{0,400})/i);
    if (blk) { const p = [...blk[1].replace(/<[^>]+>/g, ' ').matchAll(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:₫|đ|VNĐ|vnđ|&#8363;)/g)].map(x => num(x[1])); if (p.length) { out.prices.push(...p); out.how.push('text'); } }
  }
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
    if (r.st === 200) { try { const a = JSON.parse(r.t); if (a.length) { const p = a[0].prices, d = 10 ** (p.currency_minor_unit || 0);
      res.how = 'woo'; res.status = 200; res.name = a[0].name; res.price = Math.round(+p.price / d) || null; res.list = Math.round(+p.regular_price / d) || null;
      res.sale = p.sale_price && p.sale_price !== p.regular_price ? Math.round(+p.sale_price / d) : null; res.stock = a[0].is_in_stock;
      if (p.price_range) res.range = [Math.round(+p.price_range.min_amount / d), Math.round(+p.price_range.max_amount / d)];
      if (a[0].type === 'variable') res.variable = true; return res; } } catch {} }
  }
  const r = await get(it.url, false);
  res.status = r.st; res.final = r.final; if (r.err) res.err = r.err;
  if (r.st !== 200) return res;
  const h = fromHtml(r.t); res.how = 'html:' + h.how.join('+'); res.name = h.name; res.stock = h.stock;
  const ps = [...new Set(h.prices)]; res.prices = ps; res.price = ps.length ? Math.max(...ps) : null; if (ps.length > 1) res.min = Math.min(...ps);
  return res;
}
const byHost = {}; for (const it of L) { const h = new URL(it.url).hostname; (byHost[h] = byHost[h] || []).push(it); }
const out = [];
await Promise.all(Object.values(byHost).map(async list => { for (const it of list) { out.push(await one(it)); await sleep(900); } }));
fs.mkdirSync('work', { recursive: true });
fs.writeFileSync('work/pricecheck.json', JSON.stringify(out));
const ok = out.filter(x => x.price || (x.variants && x.variants.length)).length;
console.log('links', out.length, 'có giá', ok);
const st = {}; for (const x of out) { const k = x.host + ' ' + (x.how || 'x') + ' ' + x.status; st[k] = (st[k] || 0) + 1; } console.log(st);
