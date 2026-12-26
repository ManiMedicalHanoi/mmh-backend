// Dò (CHỈ ĐỌC) mục "Làm rõ" trên trang gói thầu muasamcong: tên tab, bảng, lệnh API, tệp đính kèm. Workflow "Theo dõi gói thầu — dò tìm kiếm" (p1 = lr).
import { chromium } from 'playwright';
import fs from 'node:fs';
const NOS = (process.env.PROBE_NOS || '').split(/[ ,]+/).filter(Boolean), OUT = process.env.PROBE_OUT || 'probe-out';
fs.mkdirSync(OUT, { recursive: true });
const HOME = 'https://muasamcong.mof.gov.vn/', say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', acceptDownloads: true, viewport: { width: 1440, height: 1000 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' });
const noPop = pg => pg.evaluate(() => { [...document.querySelectorAll('body *')].filter(e => { const cs = getComputedStyle(e); return cs.position === 'fixed' && e.offsetWidth > innerWidth * 0.6 && e.offsetHeight > innerHeight * 0.6 && +cs.zIndex >= 50; }).forEach(e => e.remove()); document.body.style.overflow = 'auto'; }).catch(() => {});
async function one(no) {
  const pg = await ctx.newPage(), L = [], out = { no }; const bare = no.replace(/-\d+$/, '');
  pg.on('response', async r => { const u = r.url(); if (!/services|api\//.test(u) || /search|\.js|\.css/.test(u)) return; let t = ''; try { t = await r.text(); } catch (e) {} L.push({ u: u.replace(/token=[^&]+/, 'token=…'), m: r.request().method(), q: (r.request().postData() || '').slice(0, 400), s: r.status(), t }); });
  await pg.route(/^https?:\/\/(localhost|127\.0\.0\.1):1234\//, async route => { L.push({ u: route.request().url(), m: 'AGENT', q: '', s: 0, t: '' }); await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
  await pg.route(/smart\/search/, async route => { let body = route.request().postData() || ''; try { const j = JSON.parse(body); (Array.isArray(j) ? j : [j]).forEach(q => (q.query || []).forEach(x => { x.filters = (x.filters || []).filter(f => f.fieldName !== 'caseKHKQ'); })); body = JSON.stringify(j); } catch (e) {} await route.continue({ postData: body }); });
  for (let i = 0; i < 3; i++) {
    await pg.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
    await pg.waitForSelector('input[placeholder*="IB000202"]:visible', { timeout: 45000 }).catch(() => {});
    await pg.waitForTimeout(2500 + i * 2500); await noPop(pg);
    const box = pg.locator('input[placeholder*="IB000202"]:visible').first(); await box.fill(bare).catch(() => {}); await box.press('Enter').catch(() => {});
    if (await pg.waitForSelector('a[href*="render=detail"]', { timeout: 25000 }).then(() => true, () => false)) break;
  }
  const href = await pg.evaluate(() => { const a = document.querySelector('a[href*="render=detail"]'); return a ? a.getAttribute('href') : ''; });
  if (!href) { say(no, 'không thấy link'); await pg.close(); return; }
  const url = href.startsWith('/') ? 'https://muasamcong.mof.gov.vn' + href : href; L.length = 0;
  await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
  await pg.locator(':text-is("Làm rõ HSMT"):visible').first().waitFor({ timeout: 45000 }).catch(() => {}); await pg.waitForTimeout(2000); await noPop(pg);
  const words = () => pg.evaluate(() => { const C = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && /làm rõ|tiền đấu thầu|kiến nghị/i.test(e.innerText || '') && (e.innerText || '').trim().length < 90); return C.filter(e => !C.some(o => o !== e && e.contains(o))).map(e => e.tagName + '.' + String(e.className || '').slice(0, 50) + ' "' + e.innerText.trim().replace(/\s+/g, ' ') + '"').slice(0, 30); });
  const tabs = () => pg.evaluate(() => [...new Set([...document.querySelectorAll('[role=tab], .ant-tabs-tab, .nav-link, .nav-item, li.tab, .tab-item, [class*=tab] > a, [class*=tab] > li, [class*=tab] > button')].filter(e => e.offsetParent).map(e => e.innerText.trim().replace(/\s+/g, ' ')).filter(t => t && t.length < 60))]);
  out.url = url.slice(0, 700); out.tabs = await tabs(); out.words = await words();
  say(no, 'TAB', JSON.stringify(out.tabs)); say(no, 'CHỮ', JSON.stringify(out.words));
  for (const t of ['Thông báo mời thầu', 'Hồ sơ mời thầu']) { const l = pg.locator(`:is(a,button,li,span,div,[role=tab]):text-is("${t}"):visible`).last(); if (await l.count()) { await l.click({ timeout: 6000 }).catch(() => {}); await pg.waitForTimeout(2500); await noPop(pg); const w = await words(); if (JSON.stringify(w) !== JSON.stringify(out.words)) say(no, 'CHỮ sau', t, JSON.stringify(w)); } }
  const n0 = L.length;
  const hits = await pg.evaluate(() => { document.querySelectorAll('[data-lr]').forEach(e => e.removeAttribute('data-lr')); const C = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && /làm rõ/i.test(e.innerText || '') && (e.innerText || '').trim().length < 60); const f = C.filter(e => !C.some(o => o !== e && e.contains(o))); f.forEach((e, i) => e.setAttribute('data-lr', i)); return f.map(e => e.innerText.trim()); });
  for (let i = 0; i < Math.min(hits.length, 5); i++) {
    const l = pg.locator(`[data-lr="${i}"]`); if (!(await l.count())) continue;
    await l.click({ timeout: 6000 }).catch(() => {}); await pg.waitForTimeout(6000); await noPop(pg);
    const d = await pg.evaluate(() => ({ url: location.href.slice(0, 200), tables: [...document.querySelectorAll('table')].filter(t => t.offsetParent).map(t => t.innerText.replace(/[ \t]+/g, ' ').slice(0, 1500)).slice(0, 5), html: ([...document.querySelectorAll('table')].filter(t => t.offsetParent && /làm rõ|trả lời|yêu cầu/i.test(t.innerText)).map(t => t.outerHTML.replace(/\s+/g, ' ').slice(0, 2500))[0]) || '' }));
    say(no, 'BẤM', JSON.stringify(hits[i]), JSON.stringify(d).slice(0, 5000)); await pg.screenshot({ path: `${OUT}/${bare}_lr${i}.png`, fullPage: true }).catch(() => {});
  }
  // tên tệp trong mục Làm rõ: bấm 2 tệp đầu xem trang gọi gì (Agent localhost:1234 hay tải thẳng)
  const inf = await pg.evaluate(() => { const C = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && /\.(pdf|docx?|xlsx?|zip|rar)$/i.test((e.innerText || '').trim()) && !e.children.length); C.forEach((e, i) => e.setAttribute('data-ff', i)); return C.map(e => e.tagName + '.' + e.className + ' "' + e.innerText.trim() + '" < ' + e.parentElement.tagName + '.' + e.parentElement.className).slice(0, 20); });
  say(no, 'TỆP', JSON.stringify(inf));
  for (let i = 0; i < Math.min(inf.length, 2); i++) { const n1 = L.length, dl = pg.waitForEvent('download', { timeout: 6000 }).catch(() => null); await pg.locator(`[data-ff="${i}"]`).click({ timeout: 5000 }).catch(e => say('  bấm lỗi', e.message.split('\n')[0])); const d = await dl; say(no, 'BẤM TỆP', i, d ? 'TẢI THẲNG ' + d.suggestedFilename() + ' ' + d.url().slice(0, 200) : 'không tải thẳng'); L.slice(n1).forEach(x => say('   GỌI', x.m, x.u.slice(0, 260), x.q, x.s, x.t.length)); }
  // bấm dòng đầu / biểu tượng xem trong bảng làm rõ
  const rows = await pg.evaluate(() => { const t = [...document.querySelectorAll('table')].filter(t => t.offsetParent && /làm rõ|trả lời|yêu cầu/i.test(t.innerText))[0]; if (!t) return 0; let k = 0; t.querySelectorAll('tbody a, tbody button, tbody svg, tbody img, tbody i').forEach(e => { if (e.offsetParent || e.tagName === 'svg') e.setAttribute('data-lrv', k++); }); return k; });
  say(no, 'phần tử bấm được trong bảng làm rõ:', rows);
  for (let i = 0; i < Math.min(rows, 3); i++) {
    const n1 = L.length; await pg.locator(`[data-lrv="${i}"]`).first().click({ timeout: 5000, force: true }).catch(e => say('  bấm lỗi', e.message.split('\n')[0])); await pg.waitForTimeout(5000);
    const md = await pg.evaluate(() => [...document.querySelectorAll('.modal, .ant-modal, [role=dialog], .modal-content')].filter(e => e.offsetParent || getComputedStyle(e).position === 'fixed').map(e => (e.innerText || '').replace(/\s+/g, ' ').slice(0, 1500)).filter(Boolean).slice(0, 3));
    say(no, 'BẤM DÒNG', i, 'url', pg.url().slice(0, 160), 'hộp', JSON.stringify(md)); L.slice(n1).forEach(x => say('   API', x.m, x.u.slice(0, 200), x.q, x.s, x.t.slice(0, 1500)));
    await pg.screenshot({ path: `${OUT}/${bare}_dong${i}.png`, fullPage: true }).catch(() => {});
  }
  L.slice(n0).forEach(x => say('  API(làm rõ)', x.m, x.u.slice(0, 220), x.q, x.s, x.t.slice(0, 2500)));
  L.filter((x, i) => i < n0).forEach(x => say('  API(trang)', x.m, x.u.slice(0, 180), x.q.slice(0, 160), x.s, /clar|lamro|lam-ro/i.test(x.t + x.u) ? 'CÓ clar: ' + (x.t.match(/.{0,200}clar.{0,600}/i) || [''])[0] : x.t.length));
  fs.writeFileSync(`${OUT}/${bare}_api.json`, JSON.stringify(L.map(x => ({ ...x, t: x.t.slice(0, 60000) })), null, 1));
  await pg.close();
}
const Q = NOS.slice(); await Promise.all([0, 1].map(async i => { await new Promise(r => setTimeout(r, i * 5000)); while (Q.length) { const no = Q.shift(); await one(no).catch(e => say(no, 'LỖI', e.message.split('\n')[0])); } }));
await b.close();
