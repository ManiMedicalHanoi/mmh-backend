// LUỒNG B — QUÉT GÓI THẦU THEO DANH SÁCH CHỦ ĐẦU TƯ (không cần bản tin Báo Đấu thầu). Chạy trên GitHub Actions (workflow "Theo dõi gói thầu — quét chủ đầu tư").
// Bước 0 (SW_MODE=probe): ghi lại thân yêu cầu smart/search + mẫu phản hồi khi tìm theo chủ đầu tư (TBMT) và KHLCNT ⇒ sweep-out/probe.json.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const OUT = process.env.SW_OUT || 'sweep-out'; fs.mkdirSync(OUT, { recursive: true });
const HOME = 'https://muasamcong.mof.gov.vn/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const INV = process.env.SW_INV || 'Bệnh viện đa khoa Đồng Nai';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', viewport: { width: 1440, height: 900 }, userAgent: UA });
const pg = await ctx.newPage();
const LOG = [];
pg.on('request', r => { if (/search/.test(r.url()) && r.method() === 'POST') LOG.push({ t: 'req', url: r.url().replace(/token=[^&]+/, 'token=…'), body: r.postData() }); });
pg.on('response', async r => { if (/search/.test(r.url()) && r.request().method() === 'POST') { try { const j = await r.json(); const p = j.page || {}; LOG.push({ t: 'res', url: r.url().replace(/token=[^&]+/, 'token=…'), total: p.totalElements, size: p.size, keys: Object.keys(j), first: (p.content || []).slice(0, 3) }); } catch (e) { LOG.push({ t: 'res', err: e.message }); } } });
async function closePopups() {
  for (let i = 0; i < 4; i++) {
    const r = await pg.evaluate(() => { const big = e => { const cs = getComputedStyle(e); return cs.position === 'fixed' && e.offsetWidth > innerWidth * 0.6 && e.offsetHeight > innerHeight * 0.6 && +cs.zIndex >= 50 && cs.display !== 'none'; };
      const ov = [...document.querySelectorAll('body *')].filter(big); if (!ov.length) return ''; ov.forEach(e => e.remove()); document.body.style.overflow = 'auto'; return 'gỡ'; }).catch(() => '');
    if (!r) return; await pg.waitForTimeout(300);
  }
}
async function home() { await pg.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 90000 }); await pg.waitForSelector('input[placeholder*="IB000202"]:visible', { timeout: 45000 }); await pg.waitForTimeout(3000); await closePopups(); }
const mark = s => LOG.push({ t: 'step', s });
await home(); mark('home');
const labels = await pg.evaluate(() => [...document.querySelectorAll('label')].filter(e => e.offsetParent).map(e => e.innerText.trim()).filter(Boolean).slice(0, 60));
LOG.push({ t: 'labels', labels });
// A: tích "Chủ đầu tư" rồi tìm tên
await pg.locator('label:has-text("Chủ đầu tư"):visible').first().click({ timeout: 5000 }).catch(e => mark('no cdt label ' + e.message));
await pg.waitForTimeout(800);
let box = pg.locator('input[placeholder*="IB000202"]:visible').first();
await box.fill(INV); await box.press('Enter'); await pg.waitForTimeout(8000); mark('search inv TBMT');
// trang 2
const nx = pg.locator('button:has-text("2"):visible, li:has-text("2"):visible, a:text-is("2"):visible').first();
if (await nx.count()) { await nx.click({ timeout: 5000 }).catch(() => {}); await pg.waitForTimeout(6000); mark('page 2'); }
// B: KHLCNT
await home();
await pg.locator('label:has-text("KHLCNT"):visible').first().click({ timeout: 4000 }).catch(e => mark('no khlcnt ' + e.message));
await pg.waitForTimeout(1000);
const labels2 = await pg.evaluate(() => [...document.querySelectorAll('label')].filter(e => e.offsetParent).map(e => e.innerText.trim()).filter(Boolean).slice(0, 60));
LOG.push({ t: 'labels-khlcnt', labels: labels2 });
await pg.locator('label:has-text("Chủ đầu tư"):visible').first().click({ timeout: 4000 }).catch(e => mark('no cdt (kh) ' + e.message));
box = pg.locator('input[placeholder*="KHLCNT"]:visible, input[placeholder*="IB000202"]:visible').first();
await box.fill(INV); await box.press('Enter'); await pg.waitForTimeout(8000); mark('search inv KHLCNT');
await pg.screenshot({ path: path.join(OUT, 'khlcnt.jpg'), type: 'jpeg', quality: 60 });
// C: tìm theo mã chủ đầu tư
await home();
await pg.locator('label:has-text("Mã chủ đầu tư"):visible').first().click({ timeout: 4000 }).catch(e => mark('no ma cdt ' + e.message));
box = pg.locator('input[placeholder*="IB000202"]:visible').first();
await box.fill(process.env.SW_CODE || 'vn3600242620'); await box.press('Enter'); await pg.waitForTimeout(8000); mark('search code');
fs.writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(LOG, null, 1));
say('xong', LOG.length);
await b.close();
