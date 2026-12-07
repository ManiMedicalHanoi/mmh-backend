// v2: trình duyệt thật (Playwright) — Bing tìm trang bán hàng ⇒ mở trang ⇒ đọc giá; thử thêm Lazada / Shopee trang tìm kiếm.
import fs from 'fs'; import { chromium } from 'playwright';
const Q = JSON.parse(fs.readFileSync('tools/price/queries.json', 'utf8'));
const out = { at: new Date().toISOString(), probe: {}, items: [], stat: {} };
const st = k => out.stat[k] = (out.stat[k] || 0) + 1;
const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'vi-VN', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' });
const page = await ctx.newPage(); const pg2 = await ctx.newPage();
async function bing(q, n = 10) {
  try {
    await page.goto('https://www.bing.com/search?q=' + encodeURIComponent(q) + '&setlang=vi&cc=VN&count=20', { timeout: 30000 });
    await page.waitForTimeout(1200);
    const r = await page.$$eval('li.b_algo', ls => ls.map(l => ({ u: (l.querySelector('h2 a') || {}).href, t: (l.querySelector('h2') || {}).innerText, sn: (l.querySelector('.b_caption p, p') || {}).innerText || '' })));
    st('bing' + r.length ? 'ok' : 'empty'); return r.filter(x => x.u).slice(0, n);
  } catch (e) { st('bingErr'); return []; }
}
async function readPage(u) {
  try {
    await pg2.goto(u, { timeout: 30000, waitUntil: 'domcontentloaded' }); await pg2.waitForTimeout(2500);
    return await pg2.evaluate(() => {
      const P = []; document.querySelectorAll('script[type="application/ld+json"]').forEach(s => { const m = s.textContent.match(/"price"\s*:\s*"?([\d.]+)/g); if (m) m.forEach(x => P.push(Number(x.replace(/[^\d.]/g, '')))); });
      const mp = document.querySelector('meta[property="product:price:amount"]'); if (mp) P.push(Number(mp.content));
      const txt = document.body ? document.body.innerText.replace(/\s+/g, ' ') : '';
      const vnd = [...txt.matchAll(/(\d{1,3}(?:[.,]\d{3})+)\s*(?:đ|₫|VNĐ|VND|vnđ)/gi)].map(m => Number(m[1].replace(/[.,]/g, ''))).filter(x => x >= 20000 && x <= 20000000);
      const h1 = (document.querySelector('h1') || {}).innerText || '';
      const pk = (txt.match(/(vỉ|hộp|bộ|gói)\s*(gồm\s*)?\d+\s*(cây|cái|trâm|file)|\d+\s*(cây|cái|trâm|file)\s*\/\s*(vỉ|hộp|gói)/i) || [])[0] || '';
      return { title: document.title.slice(0, 160), h1: h1.slice(0, 160), ld: [...new Set(P.filter(x => x >= 20000 && x <= 20000000))].slice(0, 6), vnd: [...new Set(vnd)].slice(0, 10), pk };
    });
  } catch (e) { return { err: String(e).slice(0, 80) }; }
}
for (const q of Q.probe.concat(['49p trâm nội nha', '49p dental', 'trâm protaper giá vỉ 6 cây'])) out.probe[q] = await bing(q, 15);
for (const [name, q] of Q.items) {
  const it = { name, q, web: [] };
  const res = await bing(q + ' trâm nội nha giá');
  const seen = new Set();
  for (const r of res) {
    const host = (r.u.match(/^https?:\/\/([^/]+)/) || [])[1] || '';
    if (seen.has(host) || /youtube|facebook|wikipedia|dentsply\.com|vdw-dental\.com|fkg\.ch|coltene\.com|pinterest|instagram|tiktok/i.test(host)) continue;
    seen.add(host);
    it.web.push({ u: r.u, t: r.t, sn: r.sn.slice(0, 220), ...(await readPage(r.u)) });
    if (it.web.length >= 6) break;
  }
  out.items.push(it); console.log(name, res.length, it.web.length, it.web.map(w => (w.ld || []).concat(w.vnd || []).slice(0, 3).join('/')).join(' ; '));
}
await b.close();
fs.mkdirSync('work', { recursive: true }); fs.writeFileSync('work/prices.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out.stat));
