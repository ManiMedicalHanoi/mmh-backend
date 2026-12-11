// 11/12/2026: cào lại giá FineDam · Dengodam · Whiteessence · Beyond Blast (+ CharmDam) — trang trực tiếp + tìm DuckDuckGo / Bing (.vn) ⇒ work/whiten3/
import fs from 'fs'; import { chromium } from 'playwright';
const OUT = 'work/whiten3'; fs.mkdirSync(`${OUT}/pages`, { recursive: true });
const DIRECT = [
  'https://dentpro.vn/san-pham/tay-trang-rang-white-essence-whitening-pro/',
  'https://dentpro.vn/tay-trang-rang-nhat-ban-white-essence-whitening-pro/',
  'https://dentpro.vn/?s=white+essence&post_type=product',
  'https://global.beyonddent.com/product/blast-extra-strength-paste/',
  'https://europe.beyonddent.com/product/blast-extra-strength-paste/',
  'https://usdentaldepot.com/beyond-blast-accessory-1-pack-beyond-by-bl101c',
  'https://www.dengendental.com/dengodam-gingival-barrier-4-1-5ml-syringe.html',
  'https://www.dentrealstore.com/products/fine-dam-gingival-barrier-4-1-2-ml',
  'https://sannhakhoa.vn/vat-lieu-tay-trang-rang-beyond-blast-treatment-kit-p.12117',
];
const QS = ['FineDam che nướu', 'Fine Dam Spident', 'Dengodam', 'Dengen che nướu', 'White Essence Whitening Pro', 'Whiteessence tẩy trắng', 'Beyond Blast tẩy trắng', 'CharmDam che nướu', 'Dentkist che nướu'];
const ENG = [q => `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q + ' giá')}&kl=vn-vi`, q => `https://www.bing.com/search?q=${encodeURIComponent(q + ' giá site:.vn')}&cc=VN`];
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1366, height: 1000 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' });
const log = []; let k = 0; const seen = new Set();
async function grab(url, tag) {
  if (seen.has(url)) return; seen.add(url);
  const page = await ctx.newPage();
  try {
    const r = await page.goto(url, { timeout: 45000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(3000);
    const t = await page.evaluate(() => document.body ? document.body.innerText : '');
    const id = `${tag}_${(k++).toString().padStart(3, '0')}`;
    fs.writeFileSync(`${OUT}/pages/${id}.txt`, `URL: ${url}\nHTTP: ${r && r.status()}\n\n${t.replace(/\n{3,}/g, '\n\n').slice(0, 20000)}`);
    log.push([id, url, r && r.status(), t.length]);
  } catch (e) { log.push(['ERR', url, String(e.message).slice(0, 150)]); }
  await page.close();
}
for (const u of DIRECT) await grab(u, 'd');
const links = [];
for (const q of QS) for (const eng of ENG) {
  const url = eng(q); const page = await ctx.newPage();
  try {
    await page.goto(url, { timeout: 45000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500);
    const hs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.href));
    const out = [];
    for (let h of hs) {
      try { const u = new URL(h); if (u.host.includes('duckduckgo.com') && u.searchParams.get('uddg')) h = u.searchParams.get('uddg'); } catch { continue; }
      let u; try { u = new URL(h); } catch { continue; }
      if (/duckduckgo|bing\.com|microsoft|msn\.com|go\.microsoft/.test(u.host)) continue;
      if (!/\.vn$/.test(u.host) && !/shopee|lazada|tiki/.test(u.host)) continue;
      out.push(h.split('#')[0]);
    }
    const uniq = [...new Set(out)].slice(0, 6); links.push([q, url, uniq]);
    for (const h of uniq) await grab(h, 's');
  } catch (e) { log.push(['ERRS', url, String(e.message).slice(0, 150)]); }
  await page.close();
}
fs.writeFileSync(`${OUT}/log.json`, JSON.stringify({ log, links }, null, 1));
console.log(log.map(x => x.join(' | ')).join('\n')); await b.close();
