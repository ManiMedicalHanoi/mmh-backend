// 10/12/2026 — đọc MÔ TẢ sản phẩm (quy cách, số ống, số g / ml, số ca) của các link trong tools/pricecheck/desc.json
// ⇒ work/desc.json. Shopify: thêm danh sách biến thể (tên + giá). Mục có "q" ⇒ tìm trang bán lẻ VN bằng DuckDuckGo.
import fs from 'node:fs';
const L = JSON.parse(fs.readFileSync('tools/pricecheck/desc.json', 'utf8'));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const { chromium } = await import('playwright');
const br = await chromium.launch(); const ctx = await br.newContext({ userAgent: UA, locale: 'vi-VN' });
const clean = s => s.replace(/\s+/g, ' ').trim();
async function page(url) {
  const pg = await ctx.newPage();
  try { await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); await pg.waitForTimeout(3000);
    const r = await pg.evaluate(() => {
      document.querySelectorAll('script,style,noscript,header,footer,nav,aside').forEach(e => e.remove());
      const pick = ['.product-description','.product__description','.woocommerce-Tabs-panel--description','#tab-description','.product-single__description','.rte','.description','.product-detail','.product-content','.entry-content','.single-product','main','article','body'];
      let best = ''; for (const s of pick) { const e = document.querySelector(s); if (e && e.innerText && e.innerText.length > 200) { best = e.innerText; break; } }
      const h1 = document.querySelector('h1'); const sel = [...document.querySelectorAll('select option:checked, input[type=radio]:checked + label, .variant-selected')].map(e => e.innerText).join(' | ');
      return { title: h1 ? h1.innerText : document.title, sel, text: best };
    });
    let variants = null;
    if (/\/products\//.test(url)) { try { const u = new URL(url); const h = u.pathname.split('/products/')[1].split('/')[0];
      const j = await (await fetch(`${u.origin}/products/${h}.js`, { headers: { 'user-agent': UA } })).json();
      variants = j.variants.map(v => ({ id: v.id, t: v.title, p: v.price / 100 })); r.body = clean((j.description || '').replace(/<[^>]+>/g, ' ')).slice(0, 6000); } catch {} }
    return { title: clean(r.title), sel: r.sel, variants, text: clean(r.text).slice(0, 6000), body: r.body };
  } catch (e) { return { err: String(e.message || e) }; } finally { await pg.close(); } }
const out = [];
for (const it of L) {
  if (it.url) { out.push({ ...it, ...(await page(it.url)) }); continue; }
  const pg = await ctx.newPage(); let links = [];
  try { await pg.goto('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(it.q + ' giá'), { timeout: 45000 });
    links = await pg.$$eval('a.result__a', a => a.map(x => ({ href: x.href, t: x.innerText })).slice(0, 6)); } catch {} await pg.close();
  const res = { ...it, links, pages: [] };
  for (const l of links.slice(0, 3)) { let h = l.href; const m = h.match(/uddg=([^&]+)/); if (m) h = decodeURIComponent(m[1]); res.pages.push({ url: h, ...(await page(h)) }); }
  out.push(res);
}
fs.mkdirSync('work', { recursive: true }); fs.writeFileSync('work/desc.json', JSON.stringify(out, null, 1));
await br.close();
