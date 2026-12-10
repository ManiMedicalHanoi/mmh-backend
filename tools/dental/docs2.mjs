// Luồng 2 · vòng 2 (09/12/2026): dòng SP chưa có tài liệu sau vòng sitemap (research/dental/out/need_docs.json do docs_match.py ghi)
// ⇒ tìm bằng máy tìm kiếm (DuckDuckGo HTML, dự phòng Bing) "<hãng> <model> instructions for use pdf" / "… brochure pdf"
// ⇒ chỉ nhận kết quả trên TÊN MIỀN CHÍNH THỐNG của hãng (brands.json base + dom) ⇒ trang sản phẩm thì mở bằng Playwright lấy link PDF.
// Chạy trên GitHub Actions. node tools/dental/docs2.mjs [hãng,hãng] ⇒ work/docs2/<hãng>.json
import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const OUT = path.join(ROOT, 'work/docs2'); fs.mkdirSync(OUT, { recursive: true });
const BR = JSON.parse(fs.readFileSync(new URL('./brands.json', import.meta.url)));
const NEED = JSON.parse(fs.readFileSync(path.join(ROOT, 'research/dental/out/need_docs.json')));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms)), na = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const only = (process.argv[2] || '').split(',').filter(Boolean);
const reg = h => { const p = h.replace(/^www\./, '').split('.'); return p.slice(/^(com|co|net|org|ac)$/.test(p[p.length - 2]) && p.length > 2 ? -3 : -2).join('.'); };
const KIND = [['SDS', /\bsds\b|msds|safety.?data|sicherheitsdaten/i], ['IFU', /ifu|instruction|directions|gebrauch|mode.d.emploi|instrucciones|manual/i], ['Brochure / catalogue', /brochure|catalog|flyer|leaflet|prospekt|sales.?sheet|product.?(info|guide|sheet)/i], ['Tài liệu kỹ thuật', /technical|scientific|documentation|data.?sheet|tds|product.?profile|whitepaper|study|report/i]];
const kindOf = s => (KIND.find(k => k[1].test(s)) || ['PDF'])[0];
const b = await chromium.launch(); const ctx = await b.newContext({ userAgent: UA, locale: 'en-US' }); const pg = await ctx.newPage();
let engine = 'ddg', ddgFail = 0;
async function ddg(q) {
  try { const r = await fetch('https://html.duckduckgo.com/html/', { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/x-www-form-urlencoded' }, body: 'q=' + encodeURIComponent(q), signal: AbortSignal.timeout(25000) });
    const x = await r.text(); if (r.status !== 200 || /anomaly|captcha/i.test(x.slice(0, 5000)) && !/result__a/.test(x)) return null;
    return [...x.matchAll(/<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => { let u = m[1].replace(/&amp;/g, '&'); const k = u.match(/uddg=([^&]+)/); if (k) u = decodeURIComponent(k[1]); return { u, t: m[2].replace(/<[^>]+>/g, '').trim() }; });
  } catch (e) { return null; } }
async function bing(q) {
  try { await pg.goto('https://www.bing.com/search?setlang=en&q=' + encodeURIComponent(q), { timeout: 30000, waitUntil: 'domcontentloaded' }); await sleep(1500);
    return await pg.evaluate(() => [...document.querySelectorAll('li.b_algo h2 a')].map(a => ({ u: a.href, t: a.innerText.trim() })));
  } catch (e) { return []; } }
async function search(q) {
  if (engine === 'ddg') { const r = await ddg(q); if (r) { ddgFail = 0; return r; } if (++ddgFail >= 3) { engine = 'bing'; console.log('· chuyển sang Bing'); } }
  return await bing(q);
}
async function pdfsOn(u) {
  try { await pg.goto(u, { timeout: 40000, waitUntil: 'domcontentloaded' }); await sleep(2500);
    return await pg.evaluate(() => ({ title: document.title, links: [...document.querySelectorAll('a[href]')].map(a => ({ u: a.href, t: (a.innerText || a.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 120) })).filter(a => /\.pdf(\?|#|$)/i.test(a.u) || /instructions for use|\bifu\b|brochure|technical|download/i.test(a.t)) }));
  } catch (e) { return { title: '', links: [] }; } }
for (const [brand, cfg] of Object.entries(BR)) {
  if (only.length && !only.includes(brand)) continue;
  const lines = NEED.filter(l => (cfg.alias || [brand]).some(a => na(l.brand) === na(a)));
  if (!lines.length) continue;
  const doms = [...new Set([...(cfg.base || []).map(u => reg(new URL(u).hostname)), ...(cfg.dom || [])])];
  const okDom = u => { try { const h = new URL(u).hostname; return doms.some(d => h === d || h.endsWith('.' + d)); } catch (e) { return false; } };
  const t0 = Date.now(), res = [];
  for (const l of lines.slice(0, cfg.max2 || 60)) {
    const nm = (l.kw && l.kw.length ? l.kw : [l.model]).join(' '), hits = [], seen = new Set(), pages = [];
    for (const suf of ['instructions for use pdf', 'brochure pdf']) {
      const r = (await search(`${cfg.q || brand} ${nm} ${suf}`)) || [];
      for (const x of r.slice(0, 10)) { if (!okDom(x.u) || seen.has(x.u)) continue; seen.add(x.u);
        if (/\.pdf(\?|#|$)/i.test(x.u)) hits.push({ u: x.u, t: x.t, k: kindOf(x.t + ' ' + x.u), via: 'search' }); else if (pages.length < 2) pages.push(x); }
      await sleep(3500);
    }
    for (const p of pages) { const x = await pdfsOn(p.u);
      for (const a of x.links) if (!seen.has(a.u) && okDom(a.u)) { seen.add(a.u); hits.push({ u: a.u, t: a.t, k: kindOf(a.t + ' ' + a.u), via: 'page', page: p.u, ptitle: x.title }); }
      await sleep(2000); }
    res.push({ model: l.model, name: l.name, kw: l.kw, pages: pages.map(p => p.u), hits });
  }
  fs.writeFileSync(path.join(OUT, brand.replace(/\W+/g, '_') + '.json'), JSON.stringify({ brand, doms, engine, lines: res }, null, 1));
  console.log(brand, '· dòng', res.length, '· có link', res.filter(r => r.hits.length).length, '· máy tìm', engine, '·', Math.round((Date.now() - t0) / 1000) + 's');
}
await b.close();
