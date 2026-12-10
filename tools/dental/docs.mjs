// Luồng 2 (09/12/2026): tìm tài liệu chính thống (IFU, brochure / catalogue, tài liệu kỹ thuật) trên WEB HÃNG cho các dòng SP trong research/dental/out/lines_mat.json.
// Theo skill mmh-market-scan ▸ site_crawl: robots ⇒ sitemap (cả sitemap con) ⇒ URL có từ khoá tên SP ⇒ mở trang (Playwright) ⇒ mọi link PDF / tải về + chữ của link.
// Chạy trên GitHub Actions (máy phiên Claude bị chặn trang hãng). node tools/dental/docs.mjs [hãng,hãng]  ⇒ work/docs/<hãng>.json
import fs from 'fs'; import path from 'path'; import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const ARGS = process.argv.slice(2).join(' ').split(/[\s,]+/).filter(Boolean); const SET = (ARGS.find(a => a.startsWith('set=')) || 'set=').slice(4);
const OUT = path.join(ROOT, 'work/docs' + (SET ? '_' + SET : '')); fs.mkdirSync(OUT, { recursive: true });
const BR = JSON.parse(fs.readFileSync(new URL('./brands.json', import.meta.url)));
const LINES = JSON.parse(fs.readFileSync(path.join(ROOT, `research/dental/out/lines_${SET || 'mat'}.json`)));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms)), na = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const only = ARGS.filter(a => !a.startsWith('set='));
let BP = null;
async function get(u) { try { const r = await fetch(u, { headers: { 'user-agent': UA, accept: '*/*' }, signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.text(); } catch (e) {}
  try { if (!BP) BP = await ctx.newPage(); const r = await BP.goto(u, { timeout: 40000, waitUntil: 'domcontentloaded' }); if (r && r.ok()) return await r.text(); } catch (e) {} return ''; }
async function sitemap(bases, cap = 60000) {
  const todo = [], seen = new Set(), out = [];
  for (const b of bases) { const rb = await get(new URL('/robots.txt', b).href); todo.push(...[...rb.matchAll(/^sitemap:\s*(\S+)/gim)].map(m => m[1]), new URL('/sitemap.xml', b).href, new URL('/sitemap_index.xml', b).href); }
  while (todo.length && out.length < cap) { const u = todo.shift(); if (seen.has(u)) continue; seen.add(u); if (seen.size > 400) break;
    const x = await get(u); for (const m of x.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) { const l = m[1].replace(/&amp;/g, '&'); (/\.xml(\.gz)?(\?|$)/.test(l) ? todo : out).push(l); } }
  return [...new Set(out)];
}
// từ khoá của 1 dòng SP: tên model (từ trong tên SP không phải tiếng Việt, bỏ hãng / từ chung)
const GEN = new Set('tram tay may mui khoan kim cuong file files nitni niti noi nha rotary hand bur burs diamond carbide fg ra hp mm vi hop cay cai sterile tiet trung vivadent espe solventum sirona noritake dentsply ivoclar kuraray universal4 refill syr ref intro basic starter mau shade a1 a2 a3 a3.5 b1 b2 c2 opaque enamel dentin trong suot ml 2.5ml 5ml 4mm 4g 2g 3g composite compozit keo dan bond nha khoa tay trang rang gel the he chinh hang cho va voi cua tai phong nha mau hop lo chai ong tuyp kit set refill intro dental ml g syringe'.split(' '));
function kws(l, brand) { const b = new Set(na(brand).split(/\W+/)); const w = String(l.name).split(/[\s\-–,()/|+:™®]+/).filter(x => x && !/[̀-ͯđĐ]/.test(x.normalize('NFD'))).map(x => na(x).replace(/[^a-z0-9]/g, '')).filter(x => x.length > 1 && !GEN.has(x) && !b.has(x) && !/^\d+([.,]\d+)?(g|ml|mm|gr)?$/.test(x));
  return [...new Set(w)].slice(0, 5); }
const KIND = [['IFU', /ifu|instruction|directions|gebrauch|mode d.emploi|instrucciones|use\b|hdsd/i], ['Brochure / catalogue', /brochure|catalog|flyer|leaflet|folder|product (info|guide)|prospekt/i], ['Tài liệu kỹ thuật', /technical|scientific|documentation|data ?sheet|tds|product profile|whitepaper|study|ftp|spec/i], ['SDS', /sds|msds|safety data|sicherheitsdaten/i]];
const kindOf = s => (KIND.find(k => k[1].test(s)) || ['PDF'])[0];
const b = await chromium.launch(); const ctx = await b.newContext({ userAgent: UA, locale: 'en-US' });
for (const [brand, cfg] of Object.entries(BR)) {
  if (only.length && !only.includes(brand)) continue;
  const lines = LINES.filter(l => (cfg.alias || [brand]).some(a => na(l.brand) === na(a)));
  if (!lines.length) continue;
  const t0 = Date.now(); let urls = [];
  try { urls = await sitemap(cfg.base); } catch (e) {}
  const pat = cfg.path ? new RegExp(cfg.path, 'i') : null;
  const cand = new Map(); // url ⇒ dòng SP khớp
  for (const l of lines) { l.kw = kws(l, brand); if (!l.kw.length) continue;
    const hit = urls.filter(u => (!pat || pat.test(u)) && l.kw.slice(0, 2).every(k => na(decodeURIComponent(u)).replace(/[^a-z0-9]/g, '').includes(k)) && !/\/(blog|news|events?|press|career|jobs)\//i.test(u));
    const best = hit.sort((a, c) => a.length - c.length).slice(0, 3);
    for (const u of best) (cand.get(u) || cand.set(u, []).get(u)).push(l.model); }
  const pages = []; const page = await ctx.newPage();
  for (const [u, models] of [...cand.entries()].slice(0, cfg.max || 120)) {
    try { await page.goto(u, { timeout: 40000, waitUntil: 'domcontentloaded' }); await sleep(2500);
      const x = await page.evaluate(() => ({ title: document.title, h1: (document.querySelector('h1') || {}).innerText || '',
        links: [...document.querySelectorAll('a[href]')].map(a => ({ h: a.href, t: (a.innerText || a.getAttribute('title') || a.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 120) }))
          .filter(a => /\.pdf(\?|#|$)|download|\/ifu|eifu|document|media\/|asset/i.test(a.h) && !/mailto:|javascript:/.test(a.h)) }));
      const docs = [...new Map(x.links.filter(a => /\.pdf(\?|#|$)/i.test(a.h) || /download|ifu|instruction|brochure|technical/i.test(a.t)).map(a => [a.h, { u: a.h, t: a.t, k: kindOf(a.t + ' ' + a.h) }])).values()].slice(0, 40);
      pages.push({ url: u, title: x.title, h1: x.h1, models, docs });
    } catch (e) { pages.push({ url: u, models, err: e.message.slice(0, 80) }); }
    await sleep(cfg.delay || 2000);
  }
  await page.close();
  fs.writeFileSync(path.join(OUT, brand.replace(/\W+/g, '_') + '.json'), JSON.stringify({ brand, base: cfg.base, sitemapUrls: urls.length, lines: lines.map(l => ({ model: l.model, name: l.name, kw: l.kw })), pages }, null, 1));
  console.log(brand, '· sitemap', urls.length, '· trang khớp', cand.size, '· PDF', pages.reduce((s, p) => s + (p.docs || []).length, 0), '·', Math.round((Date.now() - t0) / 1000) + 's');
}
await b.close();
