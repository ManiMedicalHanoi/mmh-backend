// Tra cứu nâng cao vimda.moh.gov.vn ▸ Kết quả dịch vụ công (van-ban-cong-bo): theo Tên TBYT / Tên doanh nghiệp — CHỈ ĐỌC (08/12/2026).
// Mỗi từ khoá ⇒ bảng kết quả (≤ 5 trang) + tải PDF "Văn bản công bố" của dòng có chữ khớp MATCH.
import { chromium } from 'playwright';
import fs from 'fs';
const OUT = process.env.OUT || 'work/dmec';
fs.mkdirSync(OUT, { recursive: true });
const URL = 'https://vimda.moh.gov.vn/web/guest/van-ban-cong-bo';
const Q = (process.env.Q || 'tb:soi góc|tb:gonio|tb:Volk|tb:thấu kính quan sát|tb:kính phẫu thuật|tb:Kính khám và điều trị mắt|dn:Andaman|dn:Thiên Trường|dn:Bách Quang|dn:Việt Can|tb:Ocular|tb:iPrism|tb:móc|tb:Kahook').split('|');
const MATCH = /volk|gonio|soi góc|ocular|iprism|glaukos|kahook|tanito|thấu kính|bách quang|andaman|thiên trường/i;
const log = [];
const note = (...a) => { const s = a.join(' '); console.log(s); log.push(s); };
const safe = k => k.replace(/[^a-z0-9]+/gi, '_');
const b = await chromium.launch();
const ctx = await b.newContext({ ignoreHTTPSErrors: true, locale: 'vi-VN' });
const page = await ctx.newPage();
page.setDefaultTimeout(45000);
const all = [];
let pdfN = 0;
for (const q of Q) {
  const [kind, k] = q.split(':');
  try {
    await page.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
    const adv = await page.$('text=Tìm kiếm nâng cao');
    if (adv) { await adv.click(); await page.waitForTimeout(1500); }
    if (!fs.existsSync(`${OUT}/adv.form.txt`)) fs.writeFileSync(`${OUT}/adv.form.txt`, await page.evaluate(() => [...document.querySelectorAll('input,select')].map(e => `${e.offsetParent ? 'V' : 'h'} ${e.tagName} type=${e.type} name=${e.name} ph=${e.placeholder || ''}`).join('\n')));
    const sel = kind === 'dn' ? 'input[name*="tenDoanhNghiep" i], input[name*="doanhNghiep" i], input[placeholder*="doanh nghiệp" i]'
                              : 'input[name*="tenThietBi" i], input[name*="tenTTB" i], input[name*="tenTbyt" i], input[name*="thietBi" i], input[placeholder*="thiết bị" i]';
    let inp = await page.$(sel);
    if (!inp) { // dự phòng: ô chữ đứng sau nhãn
      const lab = kind === 'dn' ? 'Tên doanh nghiệp' : 'Tên thiết bị y tế';
      inp = await page.$(`xpath=//*[normalize-space(text())="${lab}"]/following::input[@type="text"][1]`);
    }
    if (!inp) { note('không thấy ô', q); continue; }
    await inp.fill(k);
    const btn = await page.$('input[type=submit][value*="Tìm"], button:has-text("Tìm kiếm")');
    if (btn) await btn.click(); else await inp.press('Enter');
    await page.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(2500);
    let rows = [];
    for (let pg = 1; pg <= 5; pg++) {
      const r = await page.$$eval('table tr', trs => trs.filter(tr => tr.cells.length >= 7).map(tr => ({
        cells: [...tr.cells].map(c => c.innerText.trim().replace(/\s+/g, ' ')),
        links: [...tr.querySelectorAll('a')].map(a => a.href).filter(h => h && !h.startsWith('javascript')),
      })));
      rows.push(...r.filter(x => /^\d+$/.test(x.cells[0])));
      const next = await page.$('a:has-text("Sau"), a:has-text("›"), a[title*="Trang sau" i], li.next:not(.disabled) a');
      if (!next) break;
      const before = rows.length;
      await next.click().catch(() => {}); await page.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(2000);
      if (pg > 1 && rows.length === before) break;
    }
    note(q, 'dòng', rows.length);
    for (const r of rows) all.push({ q, ...r });
  } catch (e) { note('lỗi', q, e.message.slice(0, 140)); }
}
// tải văn bản công bố của dòng khớp (bỏ trùng)
const seen = new Set();
for (const r of all) {
  if (!MATCH.test(r.cells.join(' '))) continue;
  for (const h of r.links) {
    if (seen.has(h) || pdfN >= 40) continue; seen.add(h);
    try {
      const res = await ctx.request.get(h, { timeout: 60000 });
      const ct = res.headers()['content-type'] || '';
      const buf = await res.body();
      const nm = `cb-${++pdfN}-${safe(r.cells[2] || r.cells[1] || '')}`.slice(0, 80);
      if (/pdf/i.test(ct) || buf.slice(0, 4).toString() === '%PDF') { fs.writeFileSync(`${OUT}/${nm}.pdf`, buf); r.pdf = nm; }
      else { fs.writeFileSync(`${OUT}/${nm}.html`, buf); r.html = nm; }
      note('tải', nm, res.status(), buf.length);
    } catch (e) { note('tải lỗi', h.slice(0, 100), e.message.slice(0, 100)); }
  }
}
fs.writeFileSync(`${OUT}/search.json`, JSON.stringify(all, null, 1));
fs.writeFileSync(`${OUT}/search-log.txt`, log.join('\n'));
await b.close();
