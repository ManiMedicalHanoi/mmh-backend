// LUỒNG B — QUÉT GÓI THẦU THEO DANH SÁCH CHỦ ĐẦU TƯ (không cần bản tin Báo Đấu thầu). Chạy trên GitHub Actions (workflow "Theo dõi gói thầu — quét chủ đầu tư").
// 18/12/2026. Trang muasamcong tự sinh mã reCAPTCHA cho mỗi lượt tìm ⇒ bot dùng trình duyệt thật: gõ vào ô tìm kiếm, bấm Enter, rồi SỬA THÂN yêu cầu
// smart/search ngay trên đường đi (page.route) ⇒ tìm đúng loại tin (TBMT / KHLCNT), đúng chủ đầu tư (mã định danh nếu đã biết), 50 dòng / trang, trang n.
//   SW_MODE = run  : hỏi máy chủ danh sách chủ đầu tư đến lượt (botSweepList) ⇒ quét ⇒ gửi gói tìm được (botSweepPut) — máy chủ tự bỏ số gói đã có.
//             dry  : như run nhưng KHÔNG gửi gì (botSweepPut dry=1 — máy chủ chỉ đếm gói mới).
//             local: không gọi máy chủ; quét SW_INVS (tên, cách nhau ";") ⇒ ghi out/sweep.json (thử trên nhánh).
// Biến: WT_URL, WT_BOT_KEY, SW_MAX_MIN (phút tối đa / lượt, mặc định 40), SW_N (số chủ đầu tư / lần hỏi), SW_ONLY (chỉ tên chứa chữ này), SW_OUT.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const MODE = process.env.SW_MODE || 'run';
const OUT = process.env.SW_OUT || 'sweep-out'; fs.mkdirSync(OUT, { recursive: true });
const URL0 = process.env.WT_URL || '', KEY = process.env.WT_BOT_KEY || '';
const MAX_MS = (+process.env.SW_MAX_MIN || 40) * 60000, T0 = Date.now();
const HOME = 'https://muasamcong.mof.gov.vn/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const SIZE = 50, MAX_PAGE = 8;
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
const day = s => String(s || '').slice(0, 10);

async function api(action, body) {
  for (let i = 0, busy = 0; i < 4 && busy < 16; i++) {
    try {
      const r = await fetch(URL0, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ action, key: KEY, bot: 'GitHub · quét chủ đầu tư' }, body)), redirect: 'follow' });
      const j = JSON.parse(await r.text());
      if (j.busy) { busy++; i--; say('máy chủ bận, chờ 30 giây'); await new Promise(r => setTimeout(r, 30000)); continue; }
      return j;
    } catch (e) { say('lỗi gọi máy chủ', action, e.message); await new Promise(r => setTimeout(r, 5000 * (i + 1))); }
  }
  return { ok: false, error: 'không gọi được máy chủ' };
}

/* ── trình duyệt ── */
const b = await chromium.launch();
/* 23/12/2026: 1 tab chỉ quét được ~22 chủ đầu tư / 40 phút trong khi 237 chủ đầu tư chờ (5 ngày mới hết 1 vòng) ⇒ mỗi lượt SW_PAR tab song song,
   workflow chạy SW_SHARDS máy, máy chủ chia chủ đầu tư theo phần (shard / of) ⇒ không trùng. Mỗi tab có trình duyệt con + thân yêu cầu WANT riêng. */
async function mkTab() {
const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1440, height: 900 }, userAgent: UA });
const pg = await ctx.newPage();
let WANT = null;   // thân yêu cầu muốn gửi ở lượt tìm kế tiếp
await pg.route('**/smart/search**', async route => {
  const req = route.request();
  if (req.method() !== 'POST' || !WANT) return route.continue();
  const body = JSON.stringify(WANT); WANT = null;
  return route.continue({ postData: body, headers: Object.assign({}, req.headers(), { 'content-type': 'application/json' }) });
});
async function closePopups() {
  for (let i = 0, busy = 0; i < 4 && busy < 16; i++) {
    const r = await pg.evaluate(() => { const big = e => { const cs = getComputedStyle(e); return cs.position === 'fixed' && e.offsetWidth > innerWidth * 0.6 && e.offsetHeight > innerHeight * 0.6 && +cs.zIndex >= 50 && cs.display !== 'none'; };
      const ov = [...document.querySelectorAll('body *')].filter(big); if (!ov.length) return ''; ov.forEach(e => e.remove()); document.body.style.overflow = 'auto'; return 'gỡ'; }).catch(() => '');
    if (!r) return; await pg.waitForTimeout(300);
  }
}
async function home() {
  await pg.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await pg.waitForSelector('input[placeholder*="IB000202"]:visible', { timeout: 45000 });
  await pg.waitForTimeout(1500); await closePopups();
}
/** 1 lượt tìm: q = {kind:'tb'|'kh', word, fields, page} ⇒ {total, content} */
async function search(q) {
  const typ = q.kind === 'kh' ? 'es-plan-project-p' : 'es-notify-contractor';
  const body = [{ pageSize: SIZE, pageNumber: String(q.page), query: [{ index: 'es-contractor-selection', keyWord: q.word, matchType: 'all-1', matchFields: q.fields, filters: [{ fieldName: 'type', searchType: 'in', fieldValues: [typ] }] }] }];
  for (let t = 0; t < 3; t++) {
    try {
      await home();
      const box = pg.locator('input[placeholder*="IB000202"]:visible').first();
      await box.fill(q.word.slice(0, 60));
      WANT = body;
      const wait = pg.waitForResponse(r => /smart\/search/.test(r.url()) && r.request().method() === 'POST', { timeout: 45000 });
      const sent = pg.waitForRequest(r => /smart\/search/.test(r.url()) && r.method() === 'POST', { timeout: 9000 }).then(() => 1).catch(() => 0);
      await box.press('Enter');
      if (!(await sent)) {   // Enter đôi khi chỉ chọn gợi ý / đóng danh sách thả xuống ⇒ bấm nút tìm kiếm
        await pg.keyboard.press('Escape').catch(() => {});
        const btn = pg.locator('button:has-text("Tìm kiếm"):visible, .search-button:visible, button[type=submit]:visible').first();
        if (await btn.count()) await btn.click({ timeout: 5000 }).catch(() => {}); else await box.press('Enter').catch(() => {});
      }
      const r = await wait, j = await r.json();
      const p = j.page || {};
      return { total: p.totalElements || 0, content: p.content || [] };
    } catch (e) { say('  thử lại tìm kiếm:', e.message.split('\n')[0]); WANT = null; await pg.waitForTimeout(3000 * (t + 1)); }
  }
  return { total: -1, content: [], err: true };
}

/* ── chuyển 1 dòng kết quả ⇒ gói gọn gửi máy chủ ── */
const arr = v => Array.isArray(v) ? v : v == null ? [] : [v];
function tbItem(x) {
  const win = arr(x.bidWinningPrice).reduce((s, v) => s + (+v || 0), 0);
  return { t: /kqlcnt/.test(x.stepCode || '') ? 'kq' : 'tb', no: x.notifyNo, ver: x.notifyVersion || '00', name: arr(x.bidName)[0] || '', plan: x.planNo || '',
    price: arr(x.bidPrice).reduce((s, v) => s + (+v || 0), 0) || '', form: x.bidForm || '', mode: x.bidMode || '', field: arr(x.investField).join(','),
    pub: x.publicDate || '', close: x.bidCloseDate || '', open: x.bidOpenDate || '', dec: x.decisionDate || '', pubKq: x.publicDateKqlcnt || '',
    winner: arr(x.winningContractorName).length ? arr(x.winningContractorName).join('; ') : arr(x.contractorName).join('; '), win: win || '',
    step: x.stepCode || '', st: x.statusForNotify || '', inv: x.investorName || '', code: x.investorCode || '', prov: (arr(x.locations)[0] || {}).provName || '',
    lots: x.isMultiLot ? 1 : 0, join: x.numBidderJoin == null ? '' : x.numBidderJoin };
}
function khItem(x) {
  const pk = arr(x.bidNamePlanNew).map((p, i) => ({ name: (p && p.name) || '', price: arr(x.bidPrice)[i] == null ? '' : arr(x.bidPrice)[i] }));
  return { t: 'kh', no: x.planNo, ver: x.planVersion || '00', name: x.name || '', proj: x.pname || '', total: x.investTotal || '', pub: x.publicDate || '', dec: x.decisionDate || '',
    pk: pk.length ? pk : [{ name: arr(x.bidName)[0] || x.name || '', price: arr(x.bidPrice)[0] || '' }], inv: x.investorName || '', code: x.investorCode || '',
    prov: (arr(x.locations)[0] || {}).provName || '', field: arr(x.investField).join(',') };
}

/** Quét 1 chủ đầu tư ⇒ {code, items, pages, seen} */
async function sweepInv(inv) {
  const target = norm(inv.name); let code = inv.code || '';
  const out = { code, items: [], pages: 0, seen: 0, other: 0, err: 0 };
  const mine = x => code ? x.investorCode === code : norm(x.investorName) === target;
  for (const kind of ['tb', 'kh']) {
    const since = kind === 'kh' ? inv.sinceKh || inv.since : inv.since;
    for (let page = 0; page < MAX_PAGE; page++) {
      if (Date.now() - T0 > MAX_MS) { out.cut = 1; return out; }
      const byCode = !!code;
      const q = byCode ? { kind, word: code, fields: ['investorCode'], page }
        : { kind, word: inv.name, fields: kind === 'kh' ? ['investorName', 'procuringEntityName'] : ['investorName'], page };
      let r = await search(q); out.pages++;
      if (r.err) { out.err++; break; }
      // mã chưa chắc tìm được theo trường investorCode ⇒ quay về tìm theo tên
      if (byCode && page === 0 && r.total === 0) {
        r = await search({ kind, word: inv.name, fields: kind === 'kh' ? ['investorName', 'procuringEntityName'] : ['investorName'], page }); out.pages++;
        code = ''; out.code = '';
      }
      let older = 0;
      for (const x of r.content) {
        out.seen++;
        if (!code && norm(x.investorName) === target && x.investorCode) { code = x.investorCode; out.code = code; }
        if (!mine(x)) { out.other++; continue; }
        const d = day(kind === 'kh' ? x.publicDate : (x.publicDateKqlcnt || x.publicDate));
        if (since && d && d < since) { older++; continue; }
        out.items.push(kind === 'kh' ? khItem(x) : tbItem(x));
      }
      const oldest = r.content.reduce((m, x) => { const d = day(x.publicDate); return d && (!m || d < m) ? d : m; }, '');
      if (!r.content.length || (page + 1) * SIZE >= r.total) break;
      if (since && oldest && oldest < since && older >= r.content.length / 2) break;   // đã đi quá mốc
    }
  }
  return out;
}

return sweepInv;
}

/* ── chạy ── */
const LOG = [];
let total = { inv: 0, items: 0, added: { khmt: 0, tbmt: 0, kqdt: 0 } };
if (MODE === 'local') {
  const names = (process.env.SW_INVS || 'Bệnh viện đa khoa Đồng Nai').split(';').map(s => s.trim()).filter(Boolean);
  const since = process.env.SW_SINCE || new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  const sweepInv = await mkTab();
  for (const name of names) {
    say('▶', name);
    const r = await sweepInv({ name, since });
    say(`  ${r.pages} lượt tìm · ${r.seen} dòng · ${r.other} của chủ đầu tư khác · ${r.items.length} gói · mã ${r.code || '-'}`);
    const c = r.items.reduce((m, x) => (m[x.t] = (m[x.t] || 0) + 1, m), {});
    say('  theo loại:', JSON.stringify(c));
    LOG.push({ name, since, code: r.code, pages: r.pages, seen: r.seen, other: r.other, n: c, sample: r.items.slice(0, 4), kh: r.items.filter(x => x.t === 'kh').slice(0, 2), kq: r.items.filter(x => x.t === 'kq').slice(0, 2) });
  }
} else {
  if (!URL0 || !KEY) { console.error('Thiếu WT_URL / WT_BOT_KEY'); process.exit(1); }
  const dry = MODE === 'dry';
  const PAR = Math.max(1, Math.min(4, +process.env.SW_PAR || 2)), SH = +process.env.SW_SHARD || 0, OF = +process.env.SW_SHARDS || 1;
  const queue = []; let done = false, asking = null, rounds = 0;
  const more = async () => {   // hỏi thêm chủ đầu tư đến lượt (chỉ 1 tab hỏi 1 lúc)
    if (done || queue.length) return;
    if (!asking) asking = (async () => {
      const L = await api('botSweepList', { n: +process.env.SW_N || 12, only: process.env.SW_ONLY || '', peek: dry ? 1 : '', shard: SH, of: OF });
      if (!L.ok) { say('Lỗi danh sách:', L.error || JSON.stringify(L).slice(0, 200)); done = true; }
      else if (!L.invs || !L.invs.length) { say('Không còn chủ đầu tư đến lượt quét.'); done = true; }
      else { say(`Lượt ${++rounds}: ${L.invs.length} chủ đầu tư (còn ${L.left} đến lượt)`); queue.push(...L.invs); if (dry) done = true; }
    })().finally(() => { asking = null; });
    await asking;
  };
  await Promise.all(Array.from({ length: PAR }, async (_, t) => {
    await new Promise(r => setTimeout(r, t * 8000));
    const sweepInv = await mkTab();
    while (Date.now() - T0 < MAX_MS) {
      if (!queue.length) await more();
      const inv = queue.shift(); if (!inv) { if (done) break; continue; }
      say(`[${t + 1}] ▶`, inv.name, inv.code || '', 'từ', inv.since);
      const r = await sweepInv(inv);
      total.inv++; total.items += r.items.length;
      const P = await api('botSweepPut', { k: inv.k, name: inv.name, code: r.code, items: r.items, pages: r.pages, seen: r.seen, err: r.err, cut: r.cut || 0, dry: dry ? 1 : '' });
      const a = P.added || {};
      ['khmt', 'tbmt', 'kqdt'].forEach(k => total.added[k] += a[k] || 0);
      say(`[${t + 1}]   ${inv.name.slice(0, 40)}: ${r.items.length} gói đọc được · mới: KHLCNT ${a.khmt || 0} · TBMT ${a.tbmt || 0} · KQ ${a.kqdt || 0}${P.ok ? '' : ' · LỖI ' + (P.error || '')}`);
      LOG.push({ name: inv.name, code: r.code, pages: r.pages, items: r.items.length, added: a, err: P.ok ? '' : P.error });
    }
  }));
}
fs.writeFileSync(path.join(OUT, 'sweep.json'), JSON.stringify({ mode: MODE, at: new Date().toISOString(), min: Math.round((Date.now() - T0) / 6e4), total, log: LOG }, null, 1));
say('XONG', JSON.stringify(total), Math.round((Date.now() - T0) / 6e4) + ' phút');
await b.close();
