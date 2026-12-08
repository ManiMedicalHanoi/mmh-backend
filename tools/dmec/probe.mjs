// Tra cứu CHỈ ĐỌC trang công khai DMEC / IMDA (Bộ Y tế): hồ sơ công bố / số lưu hành của kính soi góc (gonio) — 08/12/2026.
// Máy Claude bị chặn *.moh.gov.vn ⇒ chạy trên GitHub Actions (workflow dmec-probe.yml), kết quả ⇒ research/dmec/.
import { chromium } from 'playwright';
import fs from 'fs';
const OUT = process.env.OUT || 'work/dmec';
fs.mkdirSync(OUT, { recursive: true });
const KW = (process.env.KW || 'soi góc|gonio|Volk|Ocular Instruments|iPrism|Glaukos|Kahook|Swan|Tanito|mở bè|trabecul').split('|');
const DOCS = [
  ['andaman-volk', 'https://imda.moh.gov.vn/documents/10182/79651797/upload_00011075_1770271387366.pdf?version=1.0&fileId=79688138'],
  ['ptn-112403', 'https://imda.moh.gov.vn/documents/10182/12396766/PTN_HOSO_112403_1571364589851.pdf?version=1.0&fileId=12397105'],
  ['ptn-93654-volk', 'https://vimda.moh.gov.vn/documents/10182/8410635/PTN_HOSO_93654_1536906424600.pdf?version=1.0&fileId=8415858'],
  ['ptn-61710-bachquang', 'https://vimda.moh.gov.vn/documents/10182/921058/PTN_HOSO_61710_1500293694606.pdf?version=1.0'],
  ['ptn-61951', 'https://vimda.moh.gov.vn/documents/10182/921058/PTN_HOSO_61951_1500294859353.pdf?version=1.0'],
  ['ptn-88335', 'https://imda.moh.gov.vn/documents/10182/7624078/PTN_HOSO_88335_1526518710289.pdf?version=1.0&fileId=7624465'],
  ['ptn-695217', 'https://imda.moh.gov.vn/documents/10182/81740768/PTN_HOSO_695217_1775707986882.pdf?version=1.0&fileId=81772227'],
  ['ptn-603703', 'https://vimda.moh.gov.vn/documents/10182/75826884/PTN_HOSO_603703_1762849787328.pdf?version=1.0&fileId=75859271'],
  ['up-23301', 'https://imda.moh.gov.vn/documents/10182/87036071/upload_00023301_1786423567611.pdf?version=1.0&fileId=87059572'],
].map(([n, u]) => [n, u.replace('https://imda.', 'https://vimda.')]);
const PAGES = process.env.HOST ? [] : [];
const PAGES_OLD = [
  ['vb-297129', 'https://dmec.moh.gov.vn/widget/van-ban-cong-bo?p_p_id=vanbancongbo_WAR_trangthietbiyteportlet&p_p_lifecycle=0&p_p_state=normal&p_p_mode=view&_vanbancongbo_WAR_trangthietbiyteportlet_hoSoId=396324&_vanbancongbo_WAR_trangthietbiyteportlet_vanBanId=297129&_vanbancongbo_WAR_trangthietbiyteportlet_doanhNghiepId=21103&_vanbancongbo_WAR_trangthietbiyteportlet_redirectVanBanURL=/widget/van-ban-cong-bo/-/vanbancongbo_WAR_trangthietbiyteportlet&_vanbancongbo_WAR_trangthietbiyteportlet_jspPage=/html/ttbyte/portlet/vanbancongbo/xemhoso_tuybien.jsp'],
  ['pl-11018', 'https://dmec.moh.gov.vn/cong-khai-phan-loai-ttbyt?p_p_id=vanbancongkhaipl_WAR_trangthietbiyteportlet&p_p_lifecycle=0&p_p_state=normal&p_p_mode=view&p_p_col_id=column-1&p_p_col_count=1&_vanbancongkhaipl_WAR_trangthietbiyteportlet_jspPage=/html/ttbyte/portlet/vanbancongkhaipl/add_congbo.jsp&_vanbancongkhaipl_WAR_trangthietbiyteportlet_congBoId=11018&_vanbancongkhaipl_WAR_trangthietbiyteportlet_view=true'],
];
const log = [];
const note = (...a) => { const s = a.join(' '); console.log(s); log.push(s); };
const safe = k => k.replace(/[^a-z0-9]+/gi, '_');
const b = await chromium.launch();
const ctx = await b.newContext({ ignoreHTTPSErrors: true, acceptDownloads: true, locale: 'vi-VN' });
const page = await ctx.newPage();
page.setDefaultTimeout(45000);

const HOST = process.env.HOST || 'https://vimda.moh.gov.vn';
try { await page.goto(HOST + '/', { waitUntil: 'domcontentloaded', timeout: 90000 }); await page.waitForTimeout(4000); } catch (e) { note('HOST lỗi', e.message.slice(0, 120)); }
for (const [n, u] of DOCS) {
  try { const r = await ctx.request.get(u, { timeout: 60000, headers: { Referer: HOST + '/' } }); const buf = await r.body(); fs.writeFileSync(`${OUT}/${n}.pdf`, buf); note('PDF', n, r.status(), buf.length); }
  catch (e) { note('PDF lỗi', n, e.message.slice(0, 160)); }
}

async function dump(n) {
  const t = await page.evaluate(() => document.body.innerText);
  const links = await page.$$eval('a', as => as.map(a => a.innerText.trim().replace(/\s+/g, ' ') + ' | ' + a.href));
  fs.writeFileSync(`${OUT}/${n}.txt`, `URL ${page.url()}\n\n${t}\n\n# LINK\n${links.join('\n')}`);
  return t;
}
for (const [n, u] of PAGES) {
  try { await page.goto(u, { waitUntil: 'networkidle', timeout: 90000 }); const t = await dump(n); note('TRANG', n, t.length); }
  catch (e) { note('TRANG lỗi', n, e.message.slice(0, 160)); }
}

const found = new Set();
try {
  await page.goto(HOST + '/', { waitUntil: 'networkidle', timeout: 90000 });
  await dump('home');
  const links = await page.$$eval('a', as => as.map(a => [a.innerText.trim().replace(/\s+/g, ' '), a.href]));
  for (const [t, h] of links) if (/tra c|cong-bo|cong-khai|so-luu|ho-so|luu-hanh|tim|tra-cuu|van-ban/i.test(t + ' ' + h) && h.startsWith(HOST)) found.add(h.split('#')[0]);
  note('TRANG CHỦ', links.length, 'link, mục tra cứu:', found.size);
} catch (e) { note('TRANG CHỦ lỗi', e.message.slice(0, 160)); }


let i = 0;
for (const u of [...found].slice(0, 14)) {
  i++;
  try {
    await page.goto(u, { waitUntil: 'networkidle', timeout: 90000 });
    const forms = await page.evaluate(() => [...document.querySelectorAll('input,select,button')].filter(e => e.offsetParent).map(e => `${e.tagName} type=${e.type} name=${e.name} id=${e.id} ph=${e.placeholder || ''} val=${(e.value || e.innerText || '').slice(0, 40)}`).join('\n'));
    fs.writeFileSync(`${OUT}/s${i}.form.txt`, u + '\n' + forms);
    const n0 = (await page.$$('input[type=text]:visible, input:not([type]):visible')).length;
    note('TRA CỨU', i, u.slice(0, 140), 'ô chữ', n0);
    if (!n0) continue;
    for (const k of KW) {
      try {
        await page.goto(u, { waitUntil: 'networkidle', timeout: 90000 });
        const inp = (await page.$$('input[type=text]:visible, input:not([type]):visible'))[0];
        await inp.fill(k);
        const btn = await page.$('button:has-text("Tìm"), input[type=submit], input[value*="Tìm"], a:has-text("Tìm kiếm")');
        if (btn) await btn.click().catch(() => inp.press('Enter')); else await inp.press('Enter');
        await page.waitForLoadState('networkidle', { timeout: 60000 }).catch(() => {});
        await page.waitForTimeout(3000);
        const rows = await page.$$eval('table tr', trs => trs.map(tr => [...tr.cells].map(c => c.innerText.trim().replace(/\s+/g, ' ')).join(' ¦ ')).filter(Boolean));
        await dump(`s${i}-${safe(k)}`);
        fs.appendFileSync(`${OUT}/s${i}-${safe(k)}.txt`, `\n\n# BẢNG\n${rows.join('\n')}`);
        note('   ', k, 'dòng bảng', rows.length);
      } catch (e) { note('   lỗi', k, e.message.slice(0, 120)); }
    }
  } catch (e) { note('TRA CỨU lỗi', u.slice(0, 140), e.message.slice(0, 120)); }
}
fs.writeFileSync(`${OUT}/log.txt`, log.join('\n'));
await b.close();
