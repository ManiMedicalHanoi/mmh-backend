// Dò (CHỈ ĐỌC, không đăng nhập) trang "Hỗ trợ lập giá dự thầu" của muasamcong: địa chỉ, ô nhập, lệnh tìm kiếm / Xuất Excel.
// Workflow "KQTT theo từ khoá — dò trang" (kqtt-probe.yml). Không gọi máy chủ MMH.
import { chromium } from 'playwright';
import fs from 'node:fs';
const OUT = process.env.PROBE_OUT || 'probe-out'; fs.mkdirSync(OUT, { recursive: true });
const HOME = 'https://muasamcong.mof.gov.vn/';
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1440, height: 900 }, acceptDownloads: true, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' });
const pg = await ctx.newPage();
const NET = [];
pg.on('request', r => { const u = r.url(); if (/\.(js|css|png|jpe?g|svg|woff2?|gif|ico)(\?|$)/i.test(u) || /google|gstatic|facebook/.test(u)) return; if (r.method() !== 'GET' || /api|search|export|excel|price|gia|goods/i.test(u)) NET.push({ t: 'req', m: r.method(), url: u.replace(/token=[^&]+/, 'token=…').slice(0, 300), body: (r.postData() || '').slice(0, 2000) }); });
pg.on('response', async r => { const u = r.url(); if (r.request().method() === 'GET' && !/api|search|export|excel|price|goods/i.test(u)) return; if (/\.(js|css|png|jpe?g|svg|woff2?)(\?|$)/i.test(u)) return; let s = ''; try { const ct = r.headers()['content-type'] || ''; s = /json|text/.test(ct) ? (await r.text()).slice(0, 1500) : ct; } catch (e) {} NET.push({ t: 'res', st: r.status(), url: u.replace(/token=[^&]+/, 'token=…').slice(0, 300), ct: r.headers()['content-type'] || '', cd: r.headers()['content-disposition'] || '', body: s }); });
async function closePopups() { await pg.evaluate(() => { [...document.querySelectorAll('body *')].filter(e => { const cs = getComputedStyle(e); return cs.position === 'fixed' && e.offsetWidth > innerWidth * 0.6 && e.offsetHeight > innerHeight * 0.6 && +cs.zIndex >= 50; }).forEach(e => e.remove()); document.body.style.overflow = 'auto'; }).catch(() => {}); }
await pg.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 90000 });
await pg.waitForTimeout(8000); await closePopups();
const links = await pg.evaluate(() => [...document.querySelectorAll('a')].map(a => [(a.innerText || a.title || '').trim().replace(/\s+/g, ' ').slice(0, 80), a.getAttribute('href') || '']).filter(x => x[1] && x[1] !== '#'));
say('SỐ LINK', links.length);
fs.writeFileSync(OUT + '/links.json', JSON.stringify(links, null, 1));
links.filter(x => /giá|gia|price|lap|lập|hàng hóa|hang-hoa|tra cứu|tra-cuu/i.test(x.join(' '))).forEach(x => say('LINK', JSON.stringify(x)));
// tìm chữ / đường dẫn trong mã JS của trang
const scripts = await pg.evaluate(() => [...document.scripts].map(s => s.src).filter(Boolean));
say('SCRIPTS', scripts.length);
const hits = [];
for (const s of scripts.slice(0, 80)) {
  try {
    const t = await (await ctx.request.get(s, { timeout: 30000 })).text();
    for (const re of [/lập giá dự thầu/gi, /lap-gia|lapgia|bid-price|bidPrice|price-support|support-price|ho-tro-lap-gia/gi, /Thời gian đăng tải KQLCNT/gi, /Xuất Excel/gi]) {
      let m; re.lastIndex = 0; let k = 0;
      while ((m = re.exec(t)) && k < 6) { hits.push({ s: s.slice(-80), re: String(re), ctx: t.slice(Math.max(0, m.index - 300), m.index + 300) }); k++; }
    }
  } catch (e) {}
}
fs.writeFileSync(OUT + '/js-hits.json', JSON.stringify(hits, null, 1));
say('JS HITS', hits.length); hits.slice(0, 30).forEach(h => say('HIT', h.s, h.re, JSON.stringify(h.ctx.slice(150, 450))));
// thử các đường dẫn có thể là trang này
const tries = [...new Set(links.filter(x => /giá|price|lap-gia|ho-tro/i.test(x.join(' '))).map(x => x[1]))].slice(0, 6);
for (const u0 of tries.concat((process.env.PROBE_URLS || '').split(/\s+/).filter(Boolean))) {
  const u = u0.startsWith('http') ? u0 : new URL(u0, HOME).href;
  say('MỞ', u);
  NET.length = 0;
  await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(e => say('goto lỗi', e.message.split('\n')[0]));
  await pg.waitForTimeout(8000); await closePopups();
  const form = await pg.evaluate(() => ({ url: location.href, title: document.title,
    h: [...document.querySelectorAll('h1,h2,h3,h4,.title')].filter(e => e.offsetParent).map(e => e.innerText.trim()).filter(Boolean).slice(0, 15),
    inputs: [...document.querySelectorAll('input,select,textarea')].filter(e => e.offsetParent).map(e => ({ tag: e.tagName, type: e.type, ph: e.placeholder, name: e.name, id: e.id, cls: String(e.className).slice(0, 120), val: e.value })).slice(0, 40),
    labels: [...new Set([...document.querySelectorAll('label,button,[role=tab],.ant-tabs-tab,li,span')].filter(e => e.offsetParent && e.children.length < 3).map(e => e.innerText.trim()).filter(t => t && t.length < 70))].slice(0, 120),
    body: document.body.innerText.slice(0, 3000) }));
  say('FORM', JSON.stringify(form).slice(0, 6000));
  await pg.screenshot({ path: OUT + '/page_' + tries.indexOf(u0) + '.png', fullPage: true }).catch(() => {});
  say('NET', JSON.stringify(NET.slice(0, 30)).slice(0, 6000));
}
fs.writeFileSync(OUT + '/net.json', JSON.stringify(NET, null, 1));
await b.close();
