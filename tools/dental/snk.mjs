// Cào sannhakhoa.vn (09/12/2026): sitemap sản phẩm ⇒ mỗi trang sản phẩm: JSON-LD (tên, hãng, nhóm, giá) + bảng biến thể (quy cách / size, đơn vị, giá, giá gốc)
// + giá theo số lượng + xuất xứ + mô tả + hỏi đáp (quy cách đóng gói). Ghi nối tiếp research/dental/snk/products.jsonl (chạy lại = bỏ qua trang đã có trong ngày, trừ FORCE=1).
// Cách dùng: node tools/dental/snk.mjs [all|<chuỗi lọc url>]   (CONC=4 mặc định)
import fs from 'fs'; import path from 'path'; import * as cheerio from 'cheerio';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const DIR = path.join(ROOT, 'research/dental/snk'); fs.mkdirSync(DIR, { recursive: true });
const OUT = path.join(DIR, 'products.jsonl'), UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const TODAY = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), CONC = +process.env.CONC || 4, sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(u, n = 4) {
  for (let i = 0; i < n; i++) {
    try { const r = await fetch(u, { headers: { 'user-agent': UA, 'accept-language': 'vi-VN' }, signal: AbortSignal.timeout(40000) }); if (r.ok) return await r.text(); if (r.status === 404) return null; }
    catch (e) {}
    await sleep(2000 * (i + 1));
  }
  throw new Error('fetch ' + u);
}
const num = s => { const m = String(s || '').replace(/\s/g, '').match(/\d{1,3}(?:\.\d{3})+|\d+/); return m ? +m[0].replace(/\./g, '') : null; };
const txt = s => String(s || '').replace(/\s+/g, ' ').trim();
function parse(u, h) {
  const $ = cheerio.load(h), ld = {};
  $('script[type="application/ld+json"]').each((_, s) => { try { const j = JSON.parse($(s).html()); ld[j['@type']] = j; } catch (e) {} });
  const P = ld.Product || {}, off = P.offers || {};
  const crumbs = ((ld.BreadcrumbList || {}).itemListElement || []).map(x => x.item && x.item.name).filter(Boolean).slice(1, -1);
  const top = $('.product-info-price .price-block .price-box').first();
  const origin = txt($('strong:contains("Xuất xứ")').first().parent().text()).replace(/^Xuất xứ:\s*/, '');
  // Biến thể: khối script "buyMoreItems = []; ... arr.push({ productVariantId, productVariantName, unit, originalPrice, price, inStock, promotionText })" (đủ mọi màu / size, kể cả trang chỉ có ô chọn)
  const vars = [], jsf = (o, k) => { const m = o.match(new RegExp(k + ':\\s*("((?:[^"\\\\]|\\\\.)*)"|[-\\d.]+)')); return m ? (m[2] !== undefined ? m[2] : +m[1]) : ''; };
  for (const m of h.matchAll(/var buyMoreItems = \[\];([\s\S]*?)arr\.push\(\{([\s\S]*?)\}\);/g)) {
    const o = m[2], bm = [...m[1].matchAll(/quantity:\s*(\d+),\s*price:\s*(\d+)/g)].map(x => 'Từ ' + x[1] + ': ' + (+x[2]).toLocaleString('vi-VN') + 'đ');
    const op = +jsf(o, 'originalPrice') || null, pr = +jsf(o, 'price') || null;
    vars.push({ v: txt(jsf(o, 'productVariantName')), unit: txt(jsf(o, 'unit')), price: pr, old: op && pr && op > pr ? op : null, stock: jsf(o, 'inStock'), promo: txt(jsf(o, 'promotionText')), bm: bm.join('; '), vid: String(jsf(o, 'productVariantId')) });
  }
  if (!vars.length) $('.price-block.grouped .tbody .tr').each((_, tr) => { const t = $(tr);
    vars.push({ v: txt(t.find('.td.item').text()), unit: txt(t.find('.td.unit').text()), price: num(t.find('.special-price .price').first().text()) || num(t.find('.price').first().text()),
      old: num(t.find('.old-price .price').first().text()), vid: t.find('[data-variant-id]').attr('data-variant-id') || '' }); });
  const tiers = []; $('.snk-tier-table tbody tr').each((_, tr) => tiers.push(txt($(tr).text())));
  const faq = [].concat((ld.FAQPage || {}).mainEntity || []).map(q => [txt(q.name), txt(((q.acceptedAnswer || {}).text || '').replace(/^Dạ em chào Bác,?/i, ''))]);
  const desc = $('#tab-description .description'); const specs = {};
  desc.find('table tr').each((_, tr) => { const k = txt($(tr).find('th').text()).replace(/[^\p{L}\p{N} ]/gu, '').trim(); if (k) specs[k] = txt($(tr).find('td').text()); });
  const body = txt(desc.text());
  const pack = [...new Set((body + ' ' + faq.map(f => f[1]).join(' ')).match(/(quy cách[^.;\n]{0,80}|\d+\s*(?:cây|cái|tuýp|ống|lọ|chai|viên|vỉ|syringe|g|gr|ml)\s*\/\s*(?:vỉ|hộp|bộ|lọ|kit|gói|túi)[^.;\n]{0,30})/gi) || [])].slice(0, 4);
  const promoTxt = [...new Set($('.snk-pcard__promo, .promotion-label, .snk-campaign, [class*="campaign"]').first().parents().length ? [] : [])];
  const sold = txt($('.product-info-main :contains("Đã bán")').last().text()).match(/Đã bán\s*([\d.,k]+)/i);
  return { site: 'sannhakhoa.vn', url: u, id: P.productID || (u.match(/-p\.(\d+)/) || [])[1], name: P.name || txt($('h1').first().text()), brand: (P.brand || {}).name || '',
    origin, cat: P.category || '', path: crumbs.join(' > '), price: off.price != null ? +off.price : num(top.find('.special-price .price').text()),
    old: num(top.find('.old-price .price').text()), pct: txt(top.find('.promotion-label').text()), range: txt($('.product-info-price .price-box').first().text()).match(/[\d.]+₫\s*~\s*[\d.]+₫/)?.[0] || '',
    stock: (off.availability || '').split('/').pop(), vat: (txt($('.snk-fact-vat').text()).match(/\d+%/) || [''])[0], tiers, vars, specs, pack, faq: faq.slice(0, 8),
    desc: body.slice(0, 2500), img: ((P.image || [])[0] || {}).url || '', at: TODAY };
}
const urlsF = path.join(DIR, 'urls.txt');
let urls = fs.existsSync(urlsF) && process.env.FRESH !== '1' ? fs.readFileSync(urlsF, 'utf8').split('\n').filter(Boolean) : [];
if (!urls.length) {
  const idx = await get('https://sannhakhoa.vn/sitemap.xml');
  for (const sm of idx.match(/https:\/\/sannhakhoa\.vn\/sitemap\/sitemap-p-\d+\.xml/g)) urls.push(...((await get(sm)).match(/<loc>[^<]+/g) || []).map(s => s.slice(5)));
  urls = [...new Set(urls)]; fs.writeFileSync(urlsF, urls.join('\n'));
}
// Ưu tiên: CATS = danh sách trang danh mục (vd. composite-dac-cat.35,…) ⇒ sản phẩm trong đó được cào trước.
if (process.env.CATS) { const pr = [];
  for (const c of process.env.CATS.split(',').filter(Boolean)) for (let pg = 1; pg < 40; pg++) {
    const h = await get('https://sannhakhoa.vn/' + c + (pg > 1 ? '?page=' + pg : '')).catch(() => null); if (!h) break;
    const ls = [...new Set((h.match(/href=["']?(?:https:\/\/sannhakhoa\.vn)?\/?([a-z0-9-]+-p\.\d+)/g) || []).map(x => 'https://sannhakhoa.vn/' + x.replace(/^href=["']?(https:\/\/sannhakhoa\.vn)?\/?/, '')))];
    const nw = ls.filter(u => !pr.includes(u)); if (!nw.length) break; pr.push(...nw); }
  console.log('Ưu tiên', pr.length, 'sản phẩm từ danh mục'); urls = [...new Set([...pr, ...urls])]; }
const arg = process.argv[2] || 'all'; if (arg !== 'all') urls = urls.filter(u => u.includes(arg));
const done = new Set(); if (fs.existsSync(OUT) && process.env.FORCE !== '1') for (const l of fs.readFileSync(OUT, 'utf8').split('\n')) { try { const j = JSON.parse(l); if (j.at === TODAY || j.gone) done.add(j.url); } catch (e) {} }
const todo = urls.filter(u => !done.has(u)); console.log('sannhakhoa:', urls.length, 'trang, còn', todo.length);
let k = 0, err = 0; const w = fs.createWriteStream(OUT, { flags: 'a' });
async function worker() { while (todo.length) { const u = todo.shift(); try { const h = await get(u); w.write(JSON.stringify(h ? parse(u, h) : { url: u, gone: 1, at: TODAY }) + '\n'); } catch (e) { err++; if (err < 4) console.log("ERR", u, e.message); } if (++k % 200 === 0) console.log(k, 'xong, lỗi', err); await sleep(250); } }
await Promise.all(Array.from({ length: CONC }, worker)); w.end(); console.log('Xong', k, 'lỗi', err);
