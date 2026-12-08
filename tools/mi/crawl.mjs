// MMG Market Intelligence (08/12/2026, người dùng yêu cầu) — crawl giá bán lẻ composite · bond · tẩy trắng ở web nha khoa VN.
// Chạy trên GitHub Actions (máy Claude bị chặn mạng). Ghi research/mi/crawl.json (chỉ dữ liệu công khai của trang bán hàng).
// Bước 1: tìm trang sản phẩm (sitemap · ô tìm kiếm của shop · DuckDuckGo) ⇒ Bước 2: mở từng trang bằng Chromium, đọc JSON-LD / giá / biến thể / mô tả.
import fs from 'fs'; import { chromium } from 'playwright';
const CFG = JSON.parse(fs.readFileSync('tools/mi/sites.json', 'utf8'));
const EXTRA = fs.existsSync('tools/mi/urls.txt') ? fs.readFileSync('tools/mi/urls.txt', 'utf8').split(/\s+/).filter(u => /^https?:/.test(u)) : [];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nd = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const KW = /composit|compo\b|flow|bulk|nano ?hybrid|filtek|z350|z250|p60|supreme|tetric|n-?ceram|estelite|palfique|omnichroma|beautifil|g-?aenial|gaenial|solare|clearfil|ap-?x|majesty|charm ?fil|denfil|empress|harmonize|simplishade|herculite|ceram\.?x|spectra|grandio|admira|brilliant|luna|forma|vittra|dia-?fil|escom|xs-?fil|t ?com|any-?com|ultrafil|zirconfill|nt premium|quadrant|neofil|polofil|aelite|reveal|everx|sdr|venus|gradia|essentia|kalore|ruby ?comp|nanofil|fusion flo|dengen|vertise|tokuyama|bond|keo dan|adhesive|adper|scotchbond|optibond|premio|futurabond|tri-?s|peak|econom|bonding|tay trang|tay-trang|whiten|bleach|opalescence|pola ?(office|night|day)|whiteness|zoom|boost|nite ?white|gingiv|barrier|opaldam|desensiti|ultraez|remin|mani ?(fill|bond|shine)|manifill|manibond|manishine/;
const DROP = /mui khoan|tram may|tram tay|tram gai|file may|k file|h file|ghe nha|may tay|den chieu|den quang|chi khau|implant|thach cao|xi mang|cement|mac cai|chinh nha|bracket|gang tay|khau trang|ban chai|kem danh rang|\.(jpg|png|webp|pdf)$/;
const out = { at: new Date().toISOString(), sites: {}, ddg: {}, pages: [], tiki: {}, errs: [] };
async function get(url, opt = {}) {
  try {
    const r = await fetch(url, { ...opt, headers: { 'user-agent': UA, 'accept-language': 'vi-VN,vi;q=0.9', ...(opt.headers || {}) }, signal: AbortSignal.timeout(25000), redirect: 'follow' });
    return { s: r.status, t: await r.text(), u: r.url, ct: r.headers.get('content-type') || '' };
  } catch (e) { return { s: 0, t: '', e: String(e).slice(0, 120) }; }
}
const locs = t => [...t.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<\]]+)/g)].map(m => m[1].trim());
async function sitemap(root) {
  const seen = new Set(), urls = new Set(); const q = ['/sitemap.xml', '/sitemap_index.xml', '/product-sitemap.xml', '/sitemap_products_1.xml', '/wp-sitemap.xml'].map(p => root + p);
  let n = 0;
  while (q.length && n < 60) {
    const u = q.shift(); if (seen.has(u)) continue; seen.add(u); n++;
    const r = await get(u); if (r.s !== 200 || !/<(urlset|sitemapindex)/.test(r.t)) continue;
    for (const l of locs(r.t)) { if (/\.xml(\?|$)/i.test(l)) { if (/product|san-pham|sanpham|post-type-product|sitemap_products|page|post|collection|categor/i.test(l) || n < 5) q.push(l); } else urls.add(l); }
  }
  return [...urls];
}
const slugOk = u => { let s; try { s = nd(decodeURIComponent(new URL(u).pathname)); } catch (e) { s = nd(u); } s = s.replace(/[-_/]+/g, ' '); return KW.test(s) && !DROP.test(s); };
async function ddg(q) {
  const r = await get('https://html.duckduckgo.com/html/', { method: 'POST', body: new URLSearchParams({ q, kl: 'vn-vi' }), headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  const res = []; const re = /class="result__a" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g; let m;
  while ((m = re.exec(r.t)) && res.length < 15) { let u = m[1]; const k = u.match(/uddg=([^&]+)/); if (k) u = decodeURIComponent(k[1]); res.push({ u, t: m[2].replace(/<[^>]+>/g, '').trim() }); }
  return { s: r.s, res };
}
const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'vi-VN', userAgent: UA, viewport: { width: 1366, height: 900 } });
await ctx.route(/\.(png|jpe?g|webp|gif|svg|woff2?|ttf|mp4)(\?|$)/i, r => r.abort());
async function searchSite(page, root) {
  const found = new Set(); const pats = ['/search?q=%s', '/search?type=product&q=%s', '/?s=%s&post_type=product', '/tim-kiem?keyword=%s', '/tim-kiem?q=%s', '/search?keyword=%s'];
  let good = null;
  for (const term of CFG.terms) {
    for (const p of good ? [good] : pats) {
      const u = root + p.replace('%s', encodeURIComponent(term));
      try {
        await page.goto(u, { timeout: 25000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1200);
        const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => [a.href.split('#')[0], (a.innerText || a.title || '').trim().slice(0, 140)]).filter(([h]) => h.startsWith(location.origin)));
        const hit = links.filter(([h, t]) => slugOk(h) || KW.test(nd(t)));
        if (hit.length) { good = good || p; hit.forEach(([h]) => found.add(h)); }
      } catch (e) {}
      if (good) break;
    }
  }
  return [...found];
}
function cleanCand(list, root) {
  const host = new URL(root).hostname.replace(/^www\./, '');
  return [...new Set(list)].filter(u => { try { return new URL(u).hostname.replace(/^www\./, '') === host; } catch (e) { return false; } }).filter(u => !/[?&](s|q|keyword|page|orderby|filter)=|\/(search|tim-kiem|cart|gio-hang|account|tag|tags|blog|tin-tuc|wp-content)\b|\/page\/\d/i.test(u));
}
async function readPage(page, u) {
  await page.goto(u, { timeout: 30000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1800);
  return await page.evaluate(() => {
    const T = e => (e && (e.innerText || e.textContent) || '').replace(/\s+/g, ' ').trim();
    const ld = []; document.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { const j = JSON.parse(s.textContent); const walk = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk); const t = [].concat(o['@type'] || []); if (t.some(x => /Product|Offer/i.test(x))) ld.push(o); if (o['@graph']) walk(o['@graph']); }; walk(j); } catch (e) {} });
    const meta = {}; document.querySelectorAll('meta[property],meta[itemprop],meta[name]').forEach(m => { const k = m.getAttribute('property') || m.getAttribute('itemprop') || m.getAttribute('name'); if (/price|currency|availability|og:title|og:type|description|sku|brand/i.test(k)) meta[k] = (m.content || '').slice(0, 300); });
    const h1 = T(document.querySelector('h1'));
    const priceEls = [...document.querySelectorAll('[class*="price" i], [id*="price" i], .woocommerce-Price-amount, .product-price, .giaban, .gia')].slice(0, 25).map(e => ({ c: (e.className && e.className.baseVal === undefined ? e.className : '').toString().slice(0, 60), t: T(e).slice(0, 120), del: !!e.closest('del,s,.old,.price-old,.compare-price,.old-price,[class*="compare" i],[class*="old" i]') })).filter(x => /\d/.test(x.t));
    const dels = [...document.querySelectorAll('del, s, .price-old, .old-price, .compare-price, [class*="compare-price" i], [class*="price-compare" i]')].slice(0, 8).map(T).filter(x => /\d/.test(x));
    const vars = []; const f = document.querySelector('form.variations_form'); if (f && f.dataset.product_variations) { try { JSON.parse(f.dataset.product_variations).forEach(v => vars.push({ a: v.attributes, p: v.display_price, rp: v.display_regular_price, sku: v.sku, stock: v.is_in_stock })); } catch (e) {} }
    const opts = [...document.querySelectorAll('select option, [data-value], .swatch-element, .variant, .product-variants label')].slice(0, 40).map(T).filter(x => x && x.length < 80);
    const all = (document.body.innerText || '').replace(/[ \t]+/g, ' ');
    const i = h1 ? all.indexOf(h1) : 0; const near = all.slice(Math.max(0, i), Math.max(0, i) + 1500);
    const desc = T(document.querySelector('#tab-description, .woocommerce-Tabs-panel--description, .product-description, .description, [class*="description" i], .product-content, .tab-content')).slice(0, 4000);
    const stock = (all.match(/(hết hàng|còn hàng|tạm hết|liên hệ|out of stock|in stock|đặt trước|ngừng kinh doanh)/i) || [])[0] || '';
    const crumbs = T(document.querySelector('.breadcrumb, .breadcrumbs, nav[aria-label*="breadcrumb" i], .woocommerce-breadcrumb')).slice(0, 200);
    const isProd = !!document.querySelector('[itemtype*="Product"], form.cart, form[action*="cart"], .single-product, button[name="add-to-cart"], [class*="add-to-cart" i], [class*="addtocart" i], [class*="btn-buy" i], #add-to-cart') || ld.length > 0;
    return { title: document.title.slice(0, 200), h1: h1.slice(0, 200), canon: (document.querySelector('link[rel=canonical]') || {}).href || '', ld: JSON.stringify(ld).slice(0, 6000), meta, priceEls, dels, vars, opts: [...new Set(opts)].slice(0, 30), near, desc, stock, crumbs, isProd };
  });
}
async function shopifyJson(u) { if (!/\/products\//.test(u)) return null; const r = await get(u.split('?')[0] + '.js'); if (r.s !== 200 || !/^\s*\{/.test(r.t)) return null; try { const j = JSON.parse(r.t); return { title: j.title, vendor: j.vendor, variants: (j.variants || []).map(v => ({ t: v.title, sku: v.sku, p: v.price, cp: v.compare_at_price, av: v.available })) }; } catch (e) { return null; } }
async function site(root) {
  const page = await ctx.newPage(); const st = out.sites[root] = { home: 0, sm: 0, srch: 0, cand: 0, read: 0, prod: 0 };
  try { const r = await get(root + '/'); st.home = r.s; st.homeFinal = r.u; } catch (e) {}
  const sm = await sitemap(root); st.sm = sm.length; const smHit = sm.filter(slugOk); st.smHit = smHit.length;
  let srch = []; try { srch = await searchSite(page, root); } catch (e) {} st.srch = srch.length;
  const cand = cleanCand([...smHit, ...srch], root).slice(0, 320);
  st.cand = cand.length;
  for (const u of cand) {
    try { const x = await readPage(page, u); st.read++; if (!x.isProd) continue; const sj = await shopifyJson(u); out.pages.push({ site: root, u, at: new Date().toISOString(), ...x, sj }); st.prod++; }
    catch (e) { out.errs.push([u, String(e).slice(0, 100)]); }
  }
  await page.close(); console.log(root, JSON.stringify(st));
}
const save = () => { fs.mkdirSync('work', { recursive: true }); fs.writeFileSync('work/crawl.json', JSON.stringify(out)); };
// 1) shop theo danh sách (song song, mỗi shop 1 tab)
const roots = CFG.sites; const pool = [...roots];
await Promise.all(Array.from({ length: 8 }, async () => { while (pool.length) { const r = pool.shift(); try { await site(r); } catch (e) { out.errs.push([r, String(e).slice(0, 120)]); } save(); } }));
// 2) DuckDuckGo: tìm shop / trang mới
const extra = new Set(EXTRA);
for (const q of CFG.ddg) { const d = await ddg(q); out.ddg[q] = d; d.res.forEach(r => { try { const h = new URL(r.u).hostname; if (/\.vn$|\.com$|\.net$/.test(h) && !/facebook|youtube|tiktok|wikipedia|3m\.com|solventum|ultradent\.com$|gc\.dental|ivoclar\.com|kuraray|tokuyama|shopee|lazada|tiki/.test(h) && slugOk(r.u)) extra.add(r.u.split('#')[0]); } catch (e) {} }); await sleep(1500); }
const known = new Set(out.pages.map(p => p.u)); const ex = [...extra].filter(u => !known.has(u)).slice(0, 260); out.extraN = ex.length;
const pool2 = [...ex];
await Promise.all(Array.from({ length: 6 }, async () => { const page = await ctx.newPage(); while (pool2.length) { const u = pool2.shift(); try { const x = await readPage(page, u); const sj = await shopifyJson(u); out.pages.push({ site: new URL(u).origin, src: 'ddg', u, at: new Date().toISOString(), ...x, sj }); } catch (e) { out.errs.push([u, String(e).slice(0, 100)]); } } await page.close(); }));
// 3) Tiki (sàn thương mại — chỉ để đối chiếu, không phải shop nha khoa)
for (const q of ['filtek z350', 'tetric n-bond', 'single bond universal', 'opalescence boost', 'pola office', 'whiteness hp', 'composite nha khoa', 'keo dán nha khoa']) {
  const t = await get('https://tiki.vn/api/v2/products?limit=20&q=' + encodeURIComponent(q), { headers: { accept: 'application/json' } });
  try { out.tiki[q] = { s: t.s, it: (JSON.parse(t.t).data || []).slice(0, 10).map(x => ({ n: x.name, p: x.price, lp: x.list_price, u: 'https://tiki.vn/' + x.url_path, seller: x.seller_name || '' })) }; } catch (e) { out.tiki[q] = { s: t.s }; }
}
save(); await b.close();
console.log('pages', out.pages.length, 'errs', out.errs.length);
