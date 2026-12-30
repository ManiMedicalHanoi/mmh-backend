// YÊU CẦU LÀM RÕ HSMT (26/12/2026, người dùng yêu cầu). Chạy trên GitHub Actions (workflow "Theo dõi gói thầu — yêu cầu làm rõ").
// Trang gói thầu muasamcong có tab "Làm rõ HSMT": trang gọi POST …/services/lcnt_tbmt_yclr {notifyNo, processApply} ⇒ MỌI yêu cầu làm rõ của gói
// (mã CID…, ngày hỏi, câu hỏi, câu trả lời, tệp hỏi, tệp trả lời) theo từng lần sửa thông báo. Bot mở thẳng trang gói bằng link đã lưu (máy chủ gửi kèm),
// bấm tab, đọc phản hồi trang nhận được ⇒ ~10 giây / gói; chưa có link ⇒ tìm theo số như bot.mjs. Trang chỉ gọi 1 lần / lần mở ⇒ không bấm lại được cho gói khác.
// Tệp đính kèm chỉ tải được qua VNeGP Agent ⇒ máy chủ giao mã tệp cho tiện ích "MMH Tải hồ sơ thầu" (MMH_WatchLamRo.gs ▸ wtaList_).
//   LR_MODE = run (hỏi máy chủ botLr op=list ⇒ op=put) | dry (hỏi danh sách, không ghi) | local (LR_NOS = các số, chỉ in số đếm)
// Kho công khai ⇒ nhật ký chỉ in số TBMT + số đếm, không in nội dung hỏi đáp.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { luat, docGoi, dongMayChu, tuChaoGia } from './phamvi.mjs';   // 30/12/2026: đọc luôn phạm vi cung cấp + giá từng phần của gói (trang trả sẵn, không cần Agent)
const MODE = process.env.LR_MODE || 'run', URL0 = process.env.WT_URL || '', KEY = process.env.WT_BOT_KEY || '';
const MAX_MS = (+process.env.LR_MIN || 25) * 60e3, T0 = Date.now(), PAR = Math.max(1, Math.min(+process.env.LR_PAR || 3, 4)), OUT = process.env.LR_OUT || '';
const HOME = 'https://muasamcong.mof.gov.vn/', SH = +process.env.LR_SHARD || 0, OF = Math.max(1, +process.env.LR_SHARDS || 1);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a), sleep = ms => new Promise(r => setTimeout(r, ms));

try { luat(process.env.LR_LUAT || '.'); } catch (e) { say('chưa nạp được quy tắc nhóm sản phẩm:', e.message.slice(0, 100)); }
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
/** 1 tab ⇒ hàm ask(it): mở trang gói (link đã lưu, chưa có ⇒ tìm theo số), bấm tab "Làm rõ HSMT", đọc phản hồi trang nhận được. null = không đọc được, [] = không có yêu cầu nào, 'none' = muasamcong không có số này (tìm không ra) */
async function mkTab(k) {
  const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1440, height: 900 }, userAgent: UA }), pg = await ctx.newPage();
  await pg.route(/^https?:\/\/(localhost|127\.0\.0\.1):1234\//, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await pg.route(/\.(png|jpe?g|gif|webp|woff2?|ttf|mp4)(\?|$)/i, r => r.abort());
  // ô tìm kiếm tự gắn bộ lọc caseKHKQ ⇒ gói rút gọn không hiện (như bot.mjs)
  await pg.route(/smart\/search/, async route => {
    let body = route.request().postData() || '';
    try { const j = JSON.parse(body); (Array.isArray(j) ? j : [j]).forEach(q => (q.query || []).forEach(x => { x.filters = (x.filters || []).filter(f => f.fieldName !== 'caseKHKQ'); })); body = JSON.stringify(j); } catch (e) {}
    await route.continue({ postData: body });
  });
  const TAB = ':is(a,button,li,span):text-is("Làm rõ HSMT"):visible', PV = { ttc: null, hsmt: null, log: [] };
  pg.on('response', async r => { const u = r.url(), f = u.split('/').pop().split('?')[0]; if (process.env.LR_DBG && /\/services\//.test(u)) PV.log.push(f); if (r.request().method() !== 'POST') return;
    // đấu thầu, chào hàng: lcnt_tbmt_ttc_* + lcnt_tbmt_hsmt · chào giá trực tuyến rút gọn: online-reoffer/detail + lcnt_tbmcgtt_hsmt
    const kd = /lcnt_(tbmt|tbmcgtt)_hsmt/.test(u) ? 'hsmt' : /lcnt_tbmt_ttc/.test(u) || /online-reoffer\/detail/.test(u) ? 'ttc' : ''; if (!kd) return;
    try { const j = await r.json(); fs.mkdirSync('/tmp/sk', { recursive: true }); fs.writeFileSync('/tmp/sk/' + (process.env.LR_NOS || '').slice(0, 12) + '-' + kd + '.json', JSON.stringify(j)); PV[kd] = kd === 'ttc' && /reoffer/.test(u) ? tuChaoGia(j) : j; } catch (e) {} });
  /** phạm vi cung cấp của gói đang mở; null = chưa đọc được (lượt sau đọc lại) */
  async function hang(it) {
    const cho = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms;) { if (f()) return true; await sleep(300); } return !!f(); };
    // gói đã có kết quả: trang mở sẵn tab Kết quả ⇒ phải bấm "Thông báo mời thầu" thì trang mới gọi thông tin chung và hiện tab "Hồ sơ mời thầu" (30/12/2026)
    const TB = ':is(a,button,li,span):text-is("Thông báo mời thầu"):visible';
    if (it.lr === 0 && !PV.hsmt) await cho(() => PV.hsmt && PV.ttc, 12000);   // chào giá trực tuyến: trang tự gọi ngay khi mở
    if (!PV.ttc && !PV.hsmt) { if (it.lr === 0) await pg.locator(TB).first().waitFor({ timeout: 15000 }).catch(() => {}); await clean(pg); await pg.locator(TB).last().click({ timeout: 4000 }).catch(() => {}); await cho(() => PV.ttc, 9000); }
    if (process.env.LR_DBG) say('  [dò] ' + it.no + ' ttc ' + !!PV.ttc + ' · tab: ' + (await pg.evaluate(() => [...document.querySelectorAll('a,button,li,span')].filter(e => e.offsetParent && !e.children.length && /^(Thông báo mời thầu|Hồ sơ mời thầu|Làm rõ|Biên bản|Kết quả|Thông tin chung)/.test((e.innerText || '').trim())).map(e => e.tagName + ':' + e.innerText.trim().slice(0, 40)).slice(0, 14).join(' | ')).catch(() => '')) + ' · gọi: ' + [...new Set(PV.log)].join(' '));
    if (!PV.hsmt) for (let i = 0; i < 2 && !PV.hsmt; i++) { await clean(pg); await pg.locator(':is(a,button,li,span):text-is("Hồ sơ mời thầu"):visible').last().click({ timeout: 4000 }).catch(() => {}); await cho(() => PV.hsmt, 9000); }
    if (!PV.ttc && !PV.hsmt) return null;
    const g = docGoi(PV.ttc, PV.hsmt), D = dongMayChu(g, { inv: it.i || '', name: it.nm || '' }, 250);
    return { ok: PV.hsmt ? 1 : 0, all: D.all, co: D.co, rows: D.rows, price: g.price, sec: g.sec, lots: g.lots.length, plan: g.plan };
  }
  async function find(no) {
    await pg.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await pg.waitForSelector('input[placeholder*="IB000202"]:visible', { timeout: 40000 }); await sleep(2000); await clean(pg);
    const box = pg.locator('input[placeholder*="IB000202"]:visible').first(); await box.fill(no);
    const r = pg.waitForResponse(x => /smart\/search/.test(x.url()) && (x.request().postData() || '').includes(no), { timeout: 30000 }); await box.press('Enter');
    const items = ((await (await r).json()).page || {}).content || [], hit = items.filter(x => String(x.notifyNo || '').toUpperCase().startsWith(no))[0];
    if (!hit) return 'none';
    const a = pg.locator(`a[href*="render=detail"][href*="&id=${hit.id}&"]`).first(); await a.waitFor({ timeout: 25000, state: 'attached' });
    const h = await a.getAttribute('href'); return h.startsWith('/') ? 'https://muasamcong.mof.gov.vn' + h : h;
  }
  const ask = async function (it) {
    let u = it.u || '', why = '';
    for (let i = 0; i < 3; i++) {
      try {
        if (!u || i === 2) u = await find(it.no);
        if (u === 'none') { say(`[${k}] ${it.no}: tìm trên muasamcong không ra`); return 'none'; }
        PV.ttc = null; PV.hsmt = null; PV.log.length = 0;
        await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 45000 });
        const t = pg.locator(TAB).first();
        if (it.lr === 0) { it.pv = await hang(it).catch(() => null); if (it.pv && it.pv.ok) return []; why = 'chưa đọc được phạm vi cung cấp'; if (i) break; continue; }
        // trang kết quả nhập ngoài hệ thống / chào giá rút gọn: không có mục Làm rõ
        const has = await Promise.race([t.waitFor({ timeout: 30000 }).then(() => 1, () => 0), pg.waitForFunction(() => /Thông tin chung/.test(document.body.innerText) && !/Làm rõ HSMT/.test(document.body.innerText) && document.querySelectorAll('.infomation__content').length > 5, null, { timeout: 30000, polling: 1500 }).then(() => sleep(4000)).then(() => 2, () => 0)]);
        if (has === 2 && !(await t.count())) { if (it.g) it.pv = await hang(it).catch(() => null); return []; }   // chào giá trực tuyến không có mục Làm rõ nhưng có phạm vi cung cấp
        if (!has) { why = 'trang chưa hiện mục Làm rõ'; continue; }
        const wait = pg.waitForResponse(r => /lcnt_tbmt_yclr/.test(r.url()) && r.request().method() === 'POST', { timeout: 20000 }).catch(() => null);
        for (let c = 0; c < 3; c++) { await clean(pg); await t.click({ timeout: 4000 }).catch(() => {}); const w = await Promise.race([wait, sleep(3500).then(() => 0)]); if (w) break; }
        const r = await wait; if (!r || r.status() !== 200) { why = r ? 'HTTP ' + r.status() : 'không có phản hồi'; continue; }
        if (!(r.request().postData() || '').includes(it.no)) { why = 'link mở ra gói khác'; u = ''; continue; }
        const L = parse(await r.json()); if (it.g) it.pv = await hang(it).catch(() => null);
        return L;
      } catch (e) { why = e.message.split('\n')[0].slice(0, 90); }
      await sleep(1500 * (i + 1));
    }
    say(`[${k}] ${it.no}: ${why}`); it.treo = /Timeout|closed|crash/i.test(why) ? 1 : 0; return null;
  };
  ask.dong = () => ctx.close().catch(() => {});
  return ask;
}

let Q = [];
if (MODE === 'local') Q = (process.env.LR_NOS || '').split(/[ ,]+/).filter(Boolean).map(no => no.endsWith(':0') ? { no: no.slice(0, -2), g: 1, lr: 0 } : { no, g: 1 });   // "IB…:0" = gói cũ, chỉ đọc phạm vi cung cấp
else {
  if (!URL0 || !KEY) { console.error('Thiếu WT_URL / WT_BOT_KEY'); process.exit(1); }
  const L = await api({ op: 'list', n: +process.env.LR_N || 400, only: process.env.LR_NOS || '', shard: SH, of: OF });
  if (!L.ok) { console.error('::error::' + (L.error || 'botLr list lỗi')); process.exit(1); }
  Q = L.items || []; if (L.pv != null) say(`Gói chưa đọc phạm vi cung cấp: ${L.pv}`); say(`Máy chủ giao ${Q.length} gói cần xem yêu cầu làm rõ (còn hạn đóng thầu ${L.open}, đến lượt ${L.due})`);
}
const total = { pk: 0, has: 0, req: 0, ans: 0, err: 0, none: 0, files: 0, pv: 0, pvMmh: 0, pvGia: 0, pvErr: 0 }, RES = []; let BUF = [], PUT = Promise.resolve();
/** gửi máy chủ từng đợt (lần lượt); máy chủ hết giờ ⇒ trả rest ⇒ gửi lại phần đó */
function flush(force) {
  if (MODE !== 'run' || !BUF.length || (!force && BUF.length < 25)) return PUT;
  const P = BUF; BUF = [];
  PUT = PUT.then(async () => {
    for (let L = P, i = 0; L.length && i < 6; i++) {
      const r = await api({ op: 'put', items: L });
      if (!r.ok) { say('::error::ghi lỗi: ' + (r.error || '')); total.err += L.length; return; }
      say(`  ghi ${r.n || 0} gói · ${r.changed || 0} gói có thay đổi${(r.errs || []).length ? ' · ' + r.errs.length + ' lỗi: ' + String(r.errs[0]).slice(0, 160) : ''}`);
      L = L.filter(x => (r.rest || []).includes(x.no));
    }
  });
  return PUT;
}
await Promise.all(Array.from({ length: Math.min(PAR, Math.max(1, Math.ceil(Q.length / 3))) }, async (_, k) => {
  await sleep(k * 3000); let ask = await mkTab(k);
  while (Q.length && Date.now() - T0 < MAX_MS) {
    const it = Q.shift(), L = await ask(it); total.pk++;
    if (it.treo) { await ask.dong(); ask = await mkTab(k); }   // trang treo ⇒ mở tab mới, nếu không mọi gói sau đều hết giờ (30/12/2026)
    if (it.pv) { const co = it.pv.rows.filter(r => r.g); total.pv++; if (co.length) total.pvMmh++; if (co.some(r => r.price)) total.pvGia++; if (MODE !== 'run' || co.length) say(`[${k}] ${it.no}: phạm vi cung cấp ${it.pv.lots} phần · ${it.pv.all} mặt hàng · nhóm MMH ${co.length}, có đơn giá ${co.filter(r => r.price).length}, có thông số ${co.filter(r => r.spec).length}`);
      if (MODE === 'run') { const r = await api({ action: 'botText', op: 'itput', id: 'wf:' + it.no, bare: it.no, sec: 'tbmt', kind: 'Phạm vi cung cấp', name: 'Phạm vi cung cấp (trang mời thầu)', url: it.u || '', items: it.pv.rows, all: it.pv.all, total: it.pv.price, plan: it.pv.plan, model: 'muasamcong' }); if (!r.ok) { total.pvErr++; say('  ghi phạm vi cung cấp lỗi: ' + String(r.error || '').slice(0, 120)); } } }
    else if (it.g) total.pvErr++;
    if (it.lr === 0) continue;
    if (L === 'none') { total.none++; continue; }
    if (!L) { total.err++; continue; }
    const na = L.filter(x => x.a || x.af || x.m.some(m => m[2])).length, nf = L.reduce((s, x) => s + (x.qf ? 1 : 0) + (x.af ? 1 : 0), 0);
    if (L.length) { total.has++; total.req += L.length; total.ans += na; total.files += nf; say(`[${k}] ${it.no}: ${L.length} yêu cầu · ${na} đã trả lời · ${nf} tệp`); }
    RES.push({ no: it.no, n: L.length }); BUF.push({ no: it.no, L, c: it.c, i: it.i, nm: it.nm, p: it.p }); await flush();
  }
}));
await flush(true);
if (OUT) fs.writeFileSync(OUT, JSON.stringify({ total, RES }));
say('XONG', JSON.stringify(total), Math.round((Date.now() - T0) / 1000) + ' giây'); await b.close();
// 1 đến 2 gói tìm không ra là chuyện của gói đó, không phải bot hỏng (28/12/2026: lượt chỉ còn đúng gói này ⇒ báo lỗi oan); từ 5 gói trở lên mà không gói nào ra ⇒ trang tìm kiếm đổi
if (total.pk && (total.err >= total.pk || (total.none >= total.pk && total.none >= 5))) process.exit(1);
