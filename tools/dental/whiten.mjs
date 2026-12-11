// 11/12/2026: tẩy trắng tại phòng khám — tải IFU / trang hãng (số ca / bộ) + trang bán VN (giá) + tìm giá sản phẩm chưa có ⇒ work/whiten/{pdf,txt}.
import fs from 'fs'; import { chromium } from 'playwright';
const OUT = 'work/whiten'; for (const d of ['pdf', 'txt']) fs.mkdirSync(`${OUT}/${d}`, { recursive: true });
const DOCS = {
  sdi_pola_ce: 'https://www.sdi.com.au/wp-content/uploads/instructions/instruction_EN/in_po_en_CE.pdf',
  sdi_pola_au: 'https://www.sdi.com.au/pdfs/instructions/au/polaoffice_sdi_instructions_au.pdf',
  sdi_polaplus: 'https://www.sdi.com.au/images/stories/instructions/instructions_pdf/pola_off_+/in_pola_off_+_en.pdf',
  sdi_pola_bro: 'https://www.sdi.com.au/images/stories/brochures/brochures_EN/Pola_Collection_Bro_ENG_EU.pdf',
  ud_boost_ifu: 'https://cdn.shopify.com/s/files/1/0136/0828/8320/files/Opalescence-Boost-Whitening-IFU-US-1006467AR05.pdf',
  ud_boost: 'https://www.ultradent.com/products/categories/whitening/in-office/opalescence-boost',
  ph_zoom_ifu: 'https://www.documents.philips.com/assets/20201026/a00ebaf5659242a6ba90ac6000727202.pdf',
  ph_zoom: 'https://www.usa.philips.com/c-p/DIS999_11/zoom-whitespeed-in-office-whitening-treatment',
  fgm_hpmaxx_intl: 'https://fgmdentalgroup.com/intl/wit-hp-maxx/',
  fgm_hpmaxx_latam: 'https://fgmdentalgroup.com/latam/productos-blanqueadores/whiteness-hp-maxx/',
  by_max5: 'https://home.beyonddent.com/product/max5-treatment-kit/',
  by_solo: 'https://home.beyonddent.com/product/solo-treatment-kit/',
  ws_flash_ifu: 'https://www.stomart.ru/upload/iblock/fc0/dzy1xtnjbd92ntxegxccpchvd5o5qchl/instrukciya-white-smile-gmbh-flash-chairside-light-whitening-system-nabor-dlya-klinicheskogo-otbelivaniya-zubov.pdf',
  ws_flash: 'https://www.whitesmile.com/power-whitening/',
  dsp_calcium: 'https://lojadsp.com.br/dsp-white-clinic-35-calcium-dsp-biomedical',
  vigo_cat: 'https://vigodent.com.br/wp-content/uploads/2024/05/Catalogo_Vigodent_2024.pdf',
  unica_office: 'https://www.unicagroup.it/medical-office-bleaching.php',
  jsi_wgel: 'https://www.jsidental.com/products/w-gel-teeth-whitening-kit',
  // trang bán VN
  vn_dsp: 'https://invenkey.com/vat-lieu-lam-trang-rang-dsp-white-clinic-35-calcium',
  vn_dsp_h2o2: 'https://invenkey.com/vat-lieu-lam-trang-rang-dsp-white-clinic-35-h-o-mini-kit',
  vn_magic: 'https://nhakhoamall.com/tay-trang-tai-phong-khong-can-chieu-den-magic-white-office-35-brazil-b326.php',
  vn_zoom_snk: 'https://sannhakhoa.vn/tay-trang-rang-philips-zoom-whitespeeds-cong-nghe-led-p.15966',
  vn_wgel_snk: 'https://sannhakhoa.vn/gel-tay-trang-w-gel-35-nong-do-cao-vi-cam-p.11249',
  vn_wgel_mall: 'https://nhakhoamall.com/tay-trang-rang-tai-phong-w-gel-hop-b129.php',
  vn_hpmaxx_snk: 'https://sannhakhoa.vn/bo-tay-trang-rang-whiteness-hp-maxx-mini-35-2-benh-nhan-p.12243',
  vn_hpmaxx_mara: 'https://marathondental.vn/tay-trang-rang-whiteness-hp-maxx',
  vn_unica_snk: 'https://sannhakhoa.vn/tay-trang-tai-phong-unica-the-smile-strong-p.18524',
  vn_mani_snk: 'https://sannhakhoa.vn/mani-bleach-n-shine-kit-tay-trang-nha-khoa-hieu-qua-p.12682',
  vn_pola_snk: 'https://sannhakhoa.vn/pola-office-35-sdi-gel-tay-trang-rang-p.10877',
  vn_boost_mall: 'https://nhakhoamall.com/vat-lieu-tay-trang-rang-tai-phong-opalescence-boost-nong-do-40-h2o2-ultradent-b811.php',
  vn_ws_snk: 'https://sannhakhoa.vn/thuoc-tay-trang-rang-tai-phong-whitesmile-flash-32-set-2-benh-nhan-p.12423',
};
const Q = ['Whiteessence Whitening Pro giá', 'White Essence tẩy trắng răng Whitening Pro', 'whiteessence whitening pro kit 10 patients',
  'DSP White Clinic 35% calcium giá', 'Magic White Office 35% giá', 'Philips Zoom WhiteSpeed chairside kit giá tẩy trắng', 'W-Gel MDCLUS tẩy trắng giá bệnh nhân',
  'Whiteness HP Maxx 35% mini kit giá', 'Medent Zoom tẩy trắng tại phòng giá', 'Unica The Smile Strong 2 patients kit'];
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1366, height: 900 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' });
const log = [];
async function grab(k, u) {
  try {
    if (/\.pdf(\?|$)/i.test(u)) { const r = await ctx.request.get(u, { timeout: 60000 }); const buf = await r.body(); fs.writeFileSync(`${OUT}/pdf/${k}.pdf`, buf); log.push([k, u, r.status(), buf.length]); return; }
    const page = await ctx.newPage();
    const r = await page.goto(u, { timeout: 60000, waitUntil: 'domcontentloaded' }); await page.waitForTimeout(4000);
    const ct = r ? (r.headers()['content-type'] || '') : '';
    if (/pdf/.test(ct)) { const buf = await r.body(); fs.writeFileSync(`${OUT}/pdf/${k}.pdf`, buf); log.push([k, u, r.status(), 'pdf', buf.length]); await page.close(); return; }
    const t = await page.evaluate(() => document.body ? document.body.innerText : '');
    const pdfs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => /\.pdf|ifu|instruction/i.test(h)))].slice(0, 30));
    fs.writeFileSync(`${OUT}/txt/${k}.txt`, `URL: ${u}\nHTTP: ${r && r.status()}\nPDF links:\n${pdfs.join('\n')}\n\n${t.slice(0, 80000)}`);
    log.push([k, u, r && r.status(), t.length]); await page.close();
  } catch (e) { log.push([k, u, 'ERR', String(e.message).slice(0, 200)]); }
}
for (const [k, u] of Object.entries(DOCS)) await grab(k, u);
for (const [i, q] of Q.entries()) {
  const page = await ctx.newPage();
  try {
    await page.goto('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q), { timeout: 45000 }); await page.waitForTimeout(2000);
    const res = await page.evaluate(() => [...document.querySelectorAll('.result')].map(x => ({ t: x.querySelector('.result__a')?.innerText, u: x.querySelector('.result__a')?.href, s: x.querySelector('.result__snippet')?.innerText })).slice(0, 10));
    fs.writeFileSync(`${OUT}/txt/q${i}.json`, JSON.stringify({ q, res }, null, 1));
    let n = 0;
    for (const x of res) {
      let u = x.u || ''; const m = u.match(/uddg=([^&]+)/); if (m) u = decodeURIComponent(m[1]);
      if (!/\.vn\//.test(u) || /sannhakhoa|49p\.vn/.test(u) || n >= 3) continue;
      n++; await grab(`q${i}_${n}`, u);
    }
    log.push(['q' + i, q, res.length]);
  } catch (e) { log.push(['q' + i, q, 'ERR', String(e.message).slice(0, 200)]); }
  await page.close();
}
fs.writeFileSync(`${OUT}/log.json`, JSON.stringify(log, null, 1)); console.log(log); await b.close();
