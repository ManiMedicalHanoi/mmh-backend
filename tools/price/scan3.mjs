// v3: tìm thẳng trong ô tìm kiếm của các shop nha khoa VN (49p, sannhakhoa, nhakhoamall, thfamily, vnq10) ⇒ thẻ sản phẩm (tên + giá + link).
import fs from 'fs'; import { chromium } from 'playwright';
const Q = JSON.parse(fs.readFileSync('tools/price/queries.json', 'utf8'));
const SITES = ['https://49p.vn', 'https://sannhakhoa.vn', 'https://nhakhoamall.com', 'https://thfamily.vn', 'https://www.vnq10.vn'];
const TERMS = [...new Set(['trâm máy', 'trâm niti', 'trâm xoay', 'file máy'].concat(Q.items.map(x => x[1].replace(/^trâm /, ''))))];
const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1366, height: 900 } });
const out = { at: new Date().toISOString(), sites: {}, cards: [], log: [] };
async function cards(page, site, term) {
  return page.evaluate(([site, term]) => {
    const R = [], seen = new Set();
    document.querySelectorAll('a[href]').forEach(a => {
      const h = a.href; if (!h.startsWith(location.origin) || seen.has(h)) return;
      if (!/\/products\/|-p\.\d+|-b\d+\.php|\/san-pham\/|\.html$/.test(h)) return;
      let el = a, box = null;
      for (let i = 0; i < 6 && el; i++, el = el.parentElement) { const t = el.innerText || ''; if (/\d{1,3}([.,]\d{3})+\s*(đ|₫|VNĐ|vnđ)/i.test(t) && t.length < 600) { box = el; break; } }
      if (!box) return; seen.add(h);
      const name = (a.getAttribute('title') || a.innerText || '').trim() || (box.querySelector('h3,h2,h4,.name,.title') || {}).innerText || '';
      R.push({ site, term, u: h, n: name.replace(/\s+/g, ' ').slice(0, 200), box: box.innerText.replace(/\s+/g, ' ').slice(0, 300) });
    });
    return R;
  }, [site, term]);
}
async function runSite(site) {
  const page = await ctx.newPage();
  let ok = 0, how = '';
  for (const term of TERMS) {
    try {
      const tryUrls = [site + '/search?q=' + encodeURIComponent(term) + '&type=product', site + '/tim-kiem?keyword=' + encodeURIComponent(term), site + '/search?keyword=' + encodeURIComponent(term), site + '/?s=' + encodeURIComponent(term) + '&post_type=product'];
      let got = [];
      for (const u of (how ? [how.replace('@@', encodeURIComponent(term))] : tryUrls)) {
        const r = await page.goto(u, { timeout: 20000, waitUntil: 'domcontentloaded' }).catch(e => null);
        await page.waitForTimeout(2500);
        got = await cards(page, site, term);
        if (got.length && !how) how = u.replace(encodeURIComponent(term), '@@');
        if (got.length) break;
      }
      if (!got.length && !how) { // ô tìm kiếm
        await page.goto(site, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(2000);
        const inp = await page.$('input[type=search], input[name=q], input[name=keyword], input[name=key], input[name=s], input[placeholder*="ìm"]');
        if (inp) { await inp.fill(term).catch(() => {}); await inp.press('Enter').catch(() => {}); await page.waitForTimeout(3500); got = await cards(page, site, term);
          if (got.length) { const u = page.url(); if (u.includes(encodeURIComponent(term)) || u.includes(term.replace(/ /g, '+'))) how = u.replace(encodeURIComponent(term), '@@').replace(term.replace(/ /g, '+'), '@@'); } }
      }
      out.cards.push(...got); ok += got.length;
    } catch (e) { out.log.push(site + ' ' + term + ' ' + String(e).slice(0, 80)); }
  }
  out.sites[site] = { how, n: ok }; console.log(site, how, ok);
  fs.mkdirSync('work', { recursive: true }); fs.writeFileSync('work/prices.json', JSON.stringify(out, null, 1));
}
await Promise.all(SITES.map(runSite));
await b.close();
fs.mkdirSync('work', { recursive: true }); fs.writeFileSync('work/prices.json', JSON.stringify(out, null, 1));
