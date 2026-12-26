// YÊU CẦU LÀM RÕ HSMT (26/12/2026, người dùng yêu cầu). Chạy trên GitHub Actions (workflow "Theo dõi gói thầu — yêu cầu làm rõ").
// Trang gói thầu muasamcong có tab "Làm rõ HSMT": trang gọi POST …/services/lcnt_tbmt_yclr {notifyNo, processApply} ⇒ MỌI yêu cầu làm rõ của gói
// (mã CID…, ngày hỏi, câu hỏi, câu trả lời, tệp hỏi, tệp trả lời) theo từng lần sửa thông báo. Bot mở 1 gói bất kỳ rồi bấm lại tab, mỗi lần SỬA THÂN yêu cầu
// sang số TBMT cần hỏi (trang tự sinh mã reCAPTCHA) ⇒ vài giây / gói, không phải tìm + mở từng gói.
// Tệp đính kèm chỉ tải được qua VNeGP Agent ⇒ máy chủ giao mã tệp cho tiện ích "MMH Tải hồ sơ thầu" (MMH_WatchLamRo.gs ▸ wtaList_).
//   LR_MODE = run (hỏi máy chủ botLr op=list ⇒ op=put) | dry (hỏi danh sách, không ghi) | local (LR_NOS = các số, chỉ in số đếm)
// Kho công khai ⇒ nhật ký chỉ in số TBMT + số đếm, không in nội dung hỏi đáp.
import { chromium } from 'playwright';
import fs from 'node:fs';
const MODE = process.env.LR_MODE || 'run', URL0 = process.env.WT_URL || '', KEY = process.env.WT_BOT_KEY || '';
const MAX_MS = (+process.env.LR_MIN || 25) * 60e3, T0 = Date.now(), PAR = Math.max(1, Math.min(+process.env.LR_PAR || 3, 4)), OUT = process.env.LR_OUT || '';
const HOME = 'https://muasamcong.mof.gov.vn/', SEED = (process.env.LR_SEED || 'IB2600621876 IB2600593722 IB2600604507').split(/[ ,]+/);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a), sleep = ms => new Promise(r => setTimeout(r, ms));

async function api(body) {
  for (let i = 0, busy = 0; i < 4 && busy < 12; i++) {
    try {
      const r = await fetch(URL0, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ action: 'botLr', key: KEY, bot: 'GitHub · làm rõ' }, body)), redirect: 'follow' });
      const j = JSON.parse(await r.text());
      if (j.code === 'BUSY') { busy++; i--; await sleep(15000); continue; }
      return j;
    } catch (e) { say('lỗi gọi máy chủ', body.op, e.message.slice(0, 120)); await sleep(5000 * (i + 1)); }
  }
  return { ok: false, error: 'không gọi được máy chủ' };
}
const j0 = s => { try { return typeof s === 'string' ? JSON.parse(s) : s || []; } catch (e) { return []; } };
const t16 = s => String(s || '').slice(0, 16).replace('T', ' ');
/** phản hồi của trang ⇒ [{id: CID…, v: lần sửa TBMT, t: tiêu đề, q: giờ hỏi, a: giờ trả lời, m: [[mục, hỏi, trả lời]], qf: [tên tệp hỏi, mã tệp], af: [tên tệp trả lời, mã tệp], ex}] */
function parse(j) {
  const out = [];
  for (const V of (j && j.biduClarifyReqInvAndContentViewVersionDTOList) || []) for (const x of V.biduClarifyReqInvAndContentViewList || []) {
    const Q = j0(x.clarifyReqContent), A = j0(x.clarifyResContent), ans = {}; A.forEach(a => { ans[a.id] = a.response; });
    out.push({ no: x.notyfyNo || '', id: x.reqNo || x.id, v: V.notifyVersion || '', t: x.reqName || '', q: t16(x.signReqDate || x.reqDate), a: t16(x.signResDate),
      m: (Q.length ? Q : A).map(m => [m.subjectName || '', String(m.question || '').slice(0, 6000), String(ans[m.id] || m.response || '').slice(0, 6000)]),
      qf: x.clarify_file_id ? [x.clarify_file_name || '', x.clarify_file_id] : null, af: x.clarifyResFileId ? [x.clarifyResFileName || '', x.clarifyResFileId] : null, ex: x.replyAdditional ? String(x.replyAdditional).slice(0, 3000) : '' });
  }
  return out;
}

const b = await chromium.launch();
const clean = pg => pg.evaluate(() => { [...document.querySelectorAll('body *')].filter(e => { const c = getComputedStyle(e); return c.position === 'fixed' && e.offsetWidth > innerWidth * 0.6 && e.offsetHeight > innerHeight * 0.6 && +c.zIndex >= 50; }).forEach(e => e.remove()); document.body.style.overflow = 'auto'; }).catch(() => {});
/** mở trang chi tiết 1 gói có tab "Làm rõ HSMT" ⇒ hàm ask(no, apply) */
async function mkTab(k) {
  const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1440, height: 900 }, userAgent: UA }), pg = await ctx.newPage();
  let WANT = null;
  await pg.route('**/services/lcnt_tbmt_yclr**', async route => {
    if (!WANT) return route.continue();
    return route.continue({ postData: JSON.stringify(WANT), headers: Object.assign({}, route.request().headers(), { 'content-type': 'application/json' }) });
  });
  await pg.route(/^https?:\/\/(localhost|127\.0\.0\.1):1234\//, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  const TAB = ':is(a,button,li,span):text-is("Làm rõ HSMT"):visible', OTHER = ':is(a,button,li,span):text-is("Thông tin chung"):visible';
  async function open() {
    for (let i = 0; i < 4; i++) {
      const no = SEED[(k + i) % SEED.length];
      try {
        await pg.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await pg.waitForSelector('input[placeholder*="IB000202"]:visible', { timeout: 45000 }); await sleep(2500); await clean(pg);
        const box = pg.locator('input[placeholder*="IB000202"]:visible').first(); await box.fill(no); await box.press('Enter');
        await pg.waitForSelector('a[href*="render=detail"]', { timeout: 40000 });
        const h = await pg.evaluate(() => document.querySelector('a[href*="render=detail"]').getAttribute('href'));
        await pg.goto(h.startsWith('/') ? 'https://muasamcong.mof.gov.vn' + h : h, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await pg.locator(TAB).first().waitFor({ timeout: 45000 }); await sleep(1500); await clean(pg);
        return true;
      } catch (e) { say(`[${k}] mở trang gói lỗi: ${e.message.split('\n')[0]}`); await sleep(4000); }
    }
    return false;
  }
  if (!(await open())) return null;
  return async function ask(no, apply) {
    for (let i = 0; i < 3; i++) {
      WANT = { notifyNo: no, processApply: apply || 'LDT' };
      const wait = pg.waitForResponse(r => /lcnt_tbmt_yclr/.test(r.url()) && r.request().method() === 'POST', { timeout: 20000 }).catch(() => null);
      await pg.locator(OTHER).first().click({ timeout: 5000 }).catch(() => {}); await sleep(250);
      await pg.locator(TAB).first().click({ timeout: 5000 }).catch(async () => { await clean(pg); await pg.locator(TAB).first().click({ timeout: 5000, force: true }).catch(() => {}); });
      const r = await wait; WANT = null;
      if (r && r.status() === 200) { try { const L = parse(await r.json()); if (L.every(x => !x.no || x.no === no)) return L; say(`[${k}] ${no}: trang trả về gói khác`); } catch (e) {} }
      if (i === 1 && !(await open())) break;
      await sleep(1500 * (i + 1));
    }
    return null;
  };
}

let Q = [], more = null;
if (MODE === 'local') Q = (process.env.LR_NOS || '').split(/[ ,]+/).filter(Boolean).map(no => ({ no }));
else {
  if (!URL0 || !KEY) { console.error('Thiếu WT_URL / WT_BOT_KEY'); process.exit(1); }
  const L = await api({ op: 'list', n: +process.env.LR_N || 400, only: process.env.LR_NOS || '' });
  if (!L.ok) { console.error('::error::' + (L.error || 'botLr list lỗi')); process.exit(1); }
  Q = L.items || []; say(`Máy chủ giao ${Q.length} gói cần xem yêu cầu làm rõ (còn hạn đóng thầu ${L.open}, đến lượt ${L.due})`);
}
const total = { pk: 0, has: 0, req: 0, ans: 0, err: 0, files: 0 }, RES = []; let BUF = [];
async function flush(force) {
  if (MODE !== 'run' || !BUF.length || (!force && BUF.length < 25)) return;
  const P = BUF; BUF = [];
  const r = await api({ op: 'put', items: P }); if (!r.ok) { say('::error::ghi lỗi: ' + (r.error || '')); total.err += P.length; } else say(`  ghi ${P.length} gói · ${r.changed || 0} gói có thay đổi · ${r.docs || 0} bản tổng hợp`);
}
await Promise.all(Array.from({ length: Math.min(PAR, Math.max(1, Math.ceil(Q.length / 5))) }, async (_, k) => {
  await sleep(k * 5000); const ask = await mkTab(k); if (!ask) { say(`[${k}] không mở được trang muasamcong`); return; }
  while (Q.length && Date.now() - T0 < MAX_MS) {
    const it = Q.shift(), L = await ask(it.no, it.ap); total.pk++;
    if (!L) { total.err++; say(`[${k}] ${it.no}: không đọc được`); continue; }
    const na = L.filter(x => x.a || x.af || x.m.some(m => m[2])).length, nf = L.reduce((s, x) => s + (x.qf ? 1 : 0) + (x.af ? 1 : 0), 0);
    if (L.length) { total.has++; total.req += L.length; total.ans += na; total.files += nf; say(`[${k}] ${it.no}: ${L.length} yêu cầu · ${na} đã trả lời · ${nf} tệp`); }
    RES.push({ no: it.no, n: L.length }); BUF.push({ no: it.no, L }); await flush();
  }
}));
await flush(true);
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ total, RES }));
say('XONG', JSON.stringify(total), Math.round((Date.now() - T0) / 1000) + ' giây'); await b.close();
if (total.pk && total.err >= total.pk) process.exit(1);
