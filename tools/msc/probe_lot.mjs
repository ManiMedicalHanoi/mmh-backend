// Dò (CHỈ ĐỌC) giá từng phần (lô), bảo đảm dự thầu từng phần trên trang TBMT muasamcong: bảng đang hiện + trường trong phản hồi API. Workflow "Theo dõi gói thầu — dò tìm kiếm" (p1 = lot).
import { chromium } from 'playwright';
import fs from 'node:fs';
const NOS = (process.env.PROBE_NOS || '').split(/[ ,]+/).filter(Boolean), OUT = process.env.PROBE_OUT || 'probe-out';
fs.mkdirSync(OUT, { recursive: true });
const HOME = 'https://muasamcong.mof.gov.vn/', say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', acceptDownloads: true, viewport: { width: 1440, height: 1000 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' });
const noPop = pg => pg.evaluate(() => { [...document.querySelectorAll('body *')].filter(e => { const cs = getComputedStyle(e); return cs.position === 'fixed' && e.offsetWidth > innerWidth * 0.6 && e.offsetHeight > innerHeight * 0.6 && +cs.zIndex >= 50; }).forEach(e => e.remove()); document.body.style.overflow = 'auto'; }).catch(() => {});
const khoa = (o, p, out) => { if (Array.isArray(o)) { if (o.length) khoa(o[0], p + '[' + o.length + ']', out); return; } if (o && typeof o === 'object') { for (const k in o) khoa(o[k], p + '.' + k, out); return; } if (/lot|price|guarantee|deposit|estimate|amount|bidSec|qty|quantity|uom|unit/i.test(p)) out.push(p + '=' + String(o).slice(0, 60)); };
async function one(no) {
  const pg = await ctx.newPage(), L = [], bare = no.replace(/-\d+$/, ''), plan = /^PL/.test(bare);
  pg.on('response', async r => { const u = r.url(); if (!/services|api\//.test(u) || /\.js|\.css/.test(u)) return; let t = ''; try { t = await r.text(); } catch (e) {} L.push({ u: u.replace(/token=[^&]+/, 'token=…'), q: (r.request().postData() || '').slice(0, 300), t }); });
  await pg.route(/smart\/search/, async route => { let body = route.request().postData() || ''; try { const j = JSON.parse(body); (Array.isArray(j) ? j : [j]).forEach(q => (q.query || []).forEach(x => { x.filters = (x.filters || []).filter(f => f.fieldName !== 'caseKHKQ'); })); body = JSON.stringify(j); } catch (e) {} await route.continue({ postData: body }); });
  const sel0 = 'input[placeholder*="IB000202"]:visible', sel1 = 'input[placeholder*="KHLCNT"]:visible';
  for (let i = 0; i < 3; i++) {
    await pg.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
    await pg.waitForSelector(sel0, { timeout: 45000 }).catch(() => {});
    await pg.waitForTimeout(2500 + i * 2500); await noPop(pg);
    let s = sel0; if (plan) { await pg.locator('label:has-text("KHLCNT"):visible').first().click({ timeout: 4000 }).catch(() => {}); await pg.waitForTimeout(900); if (await pg.locator(sel1).count()) s = sel1; }
    const box = pg.locator(s).first(); await box.fill(bare).catch(() => {}); await box.press('Enter').catch(() => {});
    if (await pg.waitForSelector('a[href*="render=detail"]', { timeout: 25000 }).then(() => true, () => false)) break;
  }
  const href = await pg.evaluate(() => { const a = document.querySelector('a[href*="render=detail"]'); return a ? a.getAttribute('href') : ''; });
  if (!href) { say(no, 'không thấy link'); await pg.close(); return; }
  L.length = 0; await pg.goto(href.startsWith('/') ? 'https://muasamcong.mof.gov.vn' + href : href, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
  await pg.waitForTimeout(12000); await noPop(pg);
  const bang = () => pg.evaluate(() => [...document.querySelectorAll('table')].filter(t => t.offsetParent && /phần|lô|giá|bảo đảm|dự toán/i.test(t.innerText)).map(t => t.innerText.replace(/[ \t]+/g, ' ').slice(0, 1800)).slice(0, 6));
  if (!process.env.PROBE_API) for (const t of ['', 'Thông báo mời thầu', 'Hồ sơ mời thầu', 'Thông tin chung', 'Danh sách phần/lô']) {
    if (t) { const l = pg.locator(`:is(a,button,li,span,div,[role=tab]):text-is("${t}"):visible`).last(); if (!(await l.count())) continue; await l.click({ timeout: 6000 }).catch(() => {}); await pg.waitForTimeout(3500); await noPop(pg); }
    const B = await bang(); say(no, 'BẢNG', JSON.stringify(t), B.length, JSON.stringify(B).slice(0, 5200));
  }
  if (plan) {   // KHLCNT: chờ bảng gói thầu, bấm tên gói đầu tiên xem trang trả về danh sách phần (lô) + giá không
    await pg.waitForFunction(() => /Giá gói thầu|Danh sách gói thầu/i.test(document.body.innerText), null, { timeout: 40000 }).catch(() => {}); await pg.waitForTimeout(2500); await noPop(pg);
    say(no, 'CHỮ', JSON.stringify(await pg.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 2500))));
    for (const q of ['Xem chi tiết', 'Chi tiết']) { const l = pg.locator(`:is(a,button,span,div):text-is("${q}"):visible`).first(); if (await l.count()) { await l.click({ timeout: 5000 }).catch(() => {}); await pg.waitForTimeout(6000); } }
    const t0 = await pg.evaluate(() => { const T = [...document.querySelectorAll('table')].find(t => t.offsetParent && /Giá gói thầu/i.test(t.innerText)); if (!T) return ''; const C = [...T.querySelectorAll('tbody a, tbody span, tbody button, tbody td')].filter(e => (e.innerText || '').trim().length > 15); if (!C.length) return ''; const e = C.find(x => /^(A|BUTTON|SPAN)$/.test(x.tagName)) || C[0]; e.setAttribute('data-plk', '1'); return e.tagName + ' ' + e.innerText.slice(0, 80); });
    say(no, 'BẤM GÓI', t0); if (t0) { await pg.locator('[data-plk]').first().click({ timeout: 5000 }).catch(() => {}); await pg.waitForTimeout(8000); say(no, 'CHỮ SAU', JSON.stringify(await pg.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 3000)))); }
  }
  const btn = await pg.evaluate(() => [...new Set([...document.querySelectorAll('a,button,span,div')].filter(e => e.offsetParent && e.children.length <= 1 && /phần|lô\b|chi tiết|xem/i.test(e.innerText || '') && (e.innerText || '').trim().length < 70).map(e => e.tagName + ' ' + e.innerText.trim().replace(/\s+/g, ' ')))].slice(0, 40));
  say(no, 'NÚT', JSON.stringify(btn));
  if (plan) for (const x of L) { let j = null; try { j = JSON.parse(x.t); } catch (e) {} if (!j) continue; const o = []; khoa(j, '', o); say(no, 'API', x.u.slice(0, 160), x.q.slice(0, 160), x.t.length, o.slice(0, 70).join(' | ').slice(0, 3800)); }
  // in hẳn cấu trúc phần (lô) + webform phạm vi cung cấp (dữ liệu công khai trên trang gói)
  for (const x of L) { let j = null; try { j = JSON.parse(x.t); } catch (e) {} if (!j) continue;
    if (/lcnt_tbmt_ttc/.test(x.u)) { const N1 = ((j.bidNoContractorResponse || {}).bidNotification) || {}, LL = N1.lotDTOList || []; say(no, 'LÔ', LL.length); LL.slice(0, 3).forEach(l => say('   ', JSON.stringify(Object.fromEntries(Object.entries(l).filter(([k, v]) => v != null))).slice(0, 700))); }
    if (/lcnt_tbmt_hsmt/.test(x.u)) for (const d of j.bidoInvBiddingDTO || []) { let v = {}; try { v = JSON.parse(d.formValue || '{}'); } catch (e) {} const T = (v.Table || []).filter(r => r && (r.qty || r.quantity)); if (T.length) say(no, 'HÀNG', d.formCode, T.length, 'dòng đầu', JSON.stringify(Object.fromEntries(Object.entries(T[0]).filter(([k, x]) => x != null && x !== ''))).slice(0, 700), '| dòng cuối', JSON.stringify(Object.fromEntries(Object.entries(T[T.length - 1]).filter(([k, x]) => x != null && x !== ''))).slice(0, 500), '| dòng lô', (v.Table || []).filter(r => r && r.lotNo).length); }
    if (process.env.PROBE_FULL && /lcnt_tbmt_hsmt/.test(x.u)) for (const d of j.bidoInvBiddingDTO || []) say(no, 'MẪU', JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k, v]) => v != null).map(([k, v]) => [k, String(typeof v === 'string' ? v : JSON.stringify(v)).slice(0, /form|content|value|json|data/i.test(k) ? 1500 : 90)]))).slice(0, 2600)); }
  fs.writeFileSync(`${OUT}/${bare}_api.json`, JSON.stringify(L.map(x => ({ ...x, t: x.t.slice(0, 200000) })), null, 1));
  await pg.screenshot({ path: `${OUT}/${bare}.png`, fullPage: true }).catch(() => {});
  await pg.close();
}
for (const no of NOS) await one(no).catch(e => say(no, 'LỖI', e.message.split('\n')[0]));
await b.close();
