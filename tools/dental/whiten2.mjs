// 11/12/2026: tẩy trắng · che nướu · chống ê — quét ô tìm kiếm các web bán vật tư nha khoa VN (ngoài sannhakhoa / 49p) ⇒ work/whiten2/{cards.json, pages/*.txt}.
import fs from 'fs'; import { chromium } from 'playwright';
const OUT = 'work/whiten2'; fs.mkdirSync(`${OUT}/pages`, { recursive: true }); fs.mkdirSync(`${OUT}/search`, { recursive: true });
const SITES = {
  nhavietdental: 'https://nhavietdental.vn/?s={q}&post_type=product',
  cuahangnhakhoa: 'https://cuahangnhakhoa.vn/?s={q}&post_type=product',
  shopnhakhoa: 'https://shopnhakhoa.vn/catalogsearch/result/?q={q}',
  nhakhoamall: 'https://nhakhoamall.com/search.php?keyword={q}',
  dentaluck: 'https://dentaluck.com.vn/?s={q}&post_type=product',
  anphu: 'https://vatlieunhakhoaanphu.com/?s={q}&post_type=product',
  thfamily: 'https://thfamily.vn/search?query={q}',
  hainha: 'https://hainha.com/search?q={q}',
  marathon: 'https://marathondental.vn/search?q={q}',
  medent: 'https://medent.vn/?s={q}',
  seadent: 'https://seadent.com.vn/?s={q}',
  invenkey: 'https://invenkey.com/index.php?route=product/search&search={q}',
};
const QS = ['tẩy trắng', 'che nướu', 'chống ê', 'desensitizer', 'opalescence', 'pola', 'whiteness', 'gluma', 'white essence', 'beyond', 'bleach'];
const KW = /t[ẩa]y tr[ắa]ng|che n[ưu][ớo]u|c[áa]ch ly n[ưu][ớo]u|b[ảa]o v[ệe] n[ưu][ớo]u|ch[ốo]ng [êe]|[êe] bu[ốo]t|nh[ạa]y c[ảa]m|desens|bleach|whiten|\bdam\b|opal|pola|zoom|beyond|gingiv|gluma|remin|mousse|relief|soothe|ultra ?ez|kf ?2|any.?flu|vivasens|seal|white ?essence|smile|blanc|hp max/i;
const PRICE = /\d{1,3}(?:[.,]\d{3})+\s*(?:₫|đ|vnđ|vnd)/i;
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1366, height: 1000 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' });
const cards = {}; const log = [];
const T0 = Date.now(); const LIM = 140 * 60e3;
for (const [site, tpl] of Object.entries(SITES)) {
  let fails = 0;
  for (const q of QS) {
    if (Date.now() - T0 > LIM * 0.55) break;
    if (fails >= 3) break;
    const url = tpl.replace('{q}', encodeURIComponent(q));
    const page = await ctx.newPage();
    try {
      const r = await page.goto(url, { timeout: 45000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(3500);
      const host = new URL(url).host;
      const got = await page.evaluate(([host, PS]) => {
        const P = new RegExp(PS, 'i'); const res = [];
        for (const a of document.querySelectorAll('a[href]')) {
          let h; try { h = new URL(a.href); } catch { continue; }
          if (h.host !== host) continue;
          const t = (a.innerText || a.title || '').trim(); if (t.length < 8) continue;
          let el = a;
          for (let i = 0; i < 5 && el; i++) { el = el.parentElement; if (!el) break; const tx = el.innerText || ''; if (tx.length > 900) break; if (P.test(tx)) { res.push({ name: t.slice(0, 200), href: h.href.split('#')[0], card: tx.replace(/\s+/g, ' ').slice(0, 600) }); break; } }
        }
        return res;
      }, [host, PRICE.source]);
      fs.writeFileSync(`${OUT}/search/${site}__${q.replace(/\W+/g, '_')}.txt`, `URL: ${url}\nHTTP: ${r && r.status()}\n\n` + (await page.evaluate(() => document.body ? document.body.innerText : '')).slice(0, 40000));
      let n = 0; for (const c of got) { if (!cards[c.href]) { cards[c.href] = { site, q, ...c }; n++; } }
      log.push([site, q, r && r.status(), got.length, n]);
    } catch (e) { fails++; log.push([site, q, 'ERR', String(e.message).slice(0, 150)]); }
    await page.close();
  }
}
// trang sản phẩm khớp từ khoá
const bySite = {};
for (const c of Object.values(cards)) { if (!KW.test(c.name + ' ' + c.card)) continue; (bySite[c.site] ||= []).push(c); }
let k = 0;
for (const [site, arr] of Object.entries(bySite)) {
  for (const c of arr.slice(0, 35)) {
    if (Date.now() - T0 > LIM) break;
    const page = await ctx.newPage();
    try {
      const r = await page.goto(c.href, { timeout: 45000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500);
      const t = await page.evaluate(() => document.body ? document.body.innerText : '');
      const id = `${site}_${(k++).toString().padStart(3, '0')}`; c.file = id;
      fs.writeFileSync(`${OUT}/pages/${id}.txt`, `URL: ${c.href}\nHTTP: ${r && r.status()}\n\n${t.replace(/\n{3,}/g, '\n\n').slice(0, 15000)}`);
    } catch (e) { c.err = String(e.message).slice(0, 120); }
    await page.close();
  }
}
fs.writeFileSync(`${OUT}/cards.json`, JSON.stringify(Object.values(cards), null, 1));
fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log));
console.log(log.map(x => x.join(' | ')).join('\n')); console.log('cards', Object.keys(cards).length); await b.close();
