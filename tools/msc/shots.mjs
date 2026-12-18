// Chụp ảnh THẬT các màn hình muasamcong cho bộ PowerPoint đào tạo "Tra cứu & phân tích thông tin đấu thầu" (14/12/2026).
// CHỈ ĐỌC — không gọi máy chủ MMH. Chạy bằng workflow "Muasamcong — chụp ảnh đào tạo" (msc-shots.yml) khi sửa research/shots/run.txt trên nhánh claude/**.
// Biến: SH_TB (số TBMT có đủ 4 bước), SH_INV (tên chủ đầu tư để tìm), SH_TB2 (số TBMT dự phòng), SH_OUT (thư mục ảnh).
// Mỗi cảnh: khoanh đỏ + đánh số các ô cần đọc, lưu JPEG + ghi chữ trang (text.json) để soạn nội dung slide đúng nhãn của trang.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const OUT = process.env.SH_OUT || 'shots-out'; fs.mkdirSync(OUT, { recursive: true });
const TB = (process.env.SH_TB || 'IB2600604507').trim(), TB2 = (process.env.SH_TB2 || 'IB2500491794').trim();
const INV = process.env.SH_INV || 'Bệnh viện Mắt Trung ương';
const HOME = 'https://muasamcong.mof.gov.vn/';
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const TXT = {}; const SAVE = () => fs.writeFileSync(path.join(OUT, 'text.json'), JSON.stringify(TXT, null, 1));

const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'vi-VN', acceptDownloads: true, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5,
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' });
const pg = await ctx.newPage();
let SEARCH = [];
pg.on('response', async r => { if (/smart\/search/.test(r.url()) && r.request().method() === 'POST') { try { const j = await r.json(); SEARCH.push(j); } catch (e) {} } });
// bỏ bộ lọc caseKHKQ như bot (gói đăng KH + KQ cùng lúc vẫn ra)
await pg.route(/smart\/search/, async route => {
  let body = route.request().postData() || '';
  try { const j = JSON.parse(body); (Array.isArray(j) ? j : [j]).forEach(q => (q.query || []).forEach(x => { x.filters = (x.filters || []).filter(f => f.fieldName !== 'caseKHKQ'); })); body = JSON.stringify(j); } catch (e) {}
  await route.continue({ postData: body });
});
await pg.route(/^https?:\/\/(localhost|127\.0\.0\.1):1234\//, r => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));

async function closePopups() {
  for (let i = 0; i < 4; i++) {
    const r = await pg.evaluate(() => {
      const big = e => { const cs = getComputedStyle(e); return cs.position === 'fixed' && e.offsetWidth > innerWidth * 0.6 && e.offsetHeight > innerHeight * 0.6 && +cs.zIndex >= 50 && cs.display !== 'none' && cs.visibility !== 'hidden' && !e.id.startsWith('mmhmk'); };
      const ov = [...document.querySelectorAll('body *')].filter(big); if (!ov.length) return '';
      for (const o of ov) for (const b of o.querySelectorAll('button,a,[role=button]')) { const t = (b.innerText || b.getAttribute('aria-label') || '').trim(); if (/^(đóng|đóng thông báo|close|bỏ qua|đã hiểu|tôi đã hiểu|ok|x|×|✕)$/i.test(t)) { b.click(); return 'bấm'; } }
      ov.forEach(e => e.remove()); document.body.style.overflow = 'auto'; return 'gỡ';
    }).catch(() => ''); if (!r) return; await pg.waitForTimeout(300);
  }
}
/* khoanh đỏ + số: marks = [[regex nhãn | 'css:selector', số], …]. Trả số ô đã khoanh. */
async function mark(marks, opt = {}) {
  if (process.env.SH_NOMARK) return 0;   // ảnh sạch (không khoanh đỏ) cho hoạt ảnh
  return pg.evaluate(([M, O]) => {
    document.querySelectorAll('.mmhmk').forEach(e => e.remove());
    const vis = e => e.offsetParent && e.getBoundingClientRect().width > 2;
    let n = 0, first = null;
    for (const [q, num, wide] of M) {
      let el = null;
      if (q.startsWith('css:')) el = [...document.querySelectorAll(q.slice(4))].find(vis);
      else {
        const R = new RegExp(q, 'i');
        const C = [...document.querySelectorAll('body *')].filter(e => vis(e) && !e.classList.contains('mmhmk') && R.test((e.innerText || e.placeholder || '').trim()) && (e.innerText || '').trim().length < (wide ? 2000 : 220));
        el = C.filter(e => !C.some(o => o !== e && e.contains(o)))[0];
        // nhãn trong khối "nhãn ⇒ giá trị" ⇒ khoanh cả dòng
        if (el && !wide) { const row = el.closest('.infomation__content'); if (row && vis(row)) el = row; }
        if (el && wide) { let p = el; for (let i = 0; i < 6 && p.parentElement; i++) { p = p.parentElement; if (p.tagName === 'TABLE' || p.matches('.card,.box,section')) { el = p; break; } } }
      }
      if (!el) continue;
      const r = el.getBoundingClientRect(), x = r.left + scrollX, y = r.top + scrollY;
      const box = document.createElement('div'); box.className = 'mmhmk';
      Object.assign(box.style, { position: 'absolute', left: (x - 5) + 'px', top: (y - 4) + 'px', width: (r.width + 10) + 'px', height: (r.height + 8) + 'px', border: '3px solid #D92D20', borderRadius: '6px', zIndex: 2147483646, pointerEvents: 'none', boxSizing: 'border-box' });
      const tag = document.createElement('div'); tag.className = 'mmhmk'; tag.textContent = num;
      Object.assign(tag.style, { position: 'absolute', left: (x - 18) + 'px', top: (y - 16) + 'px', width: '26px', height: '26px', borderRadius: '50%', background: '#D92D20', color: '#fff', font: '700 15px/26px Arial', textAlign: 'center', zIndex: 2147483647, pointerEvents: 'none' });
      document.body.append(box, tag); n++; if (!first) first = y;
    }
    if (O.scroll && first !== null) scrollTo(0, Math.max(0, first - 140));
    return n;
  }, [marks, opt]).catch(e => { say('  mark lỗi', e.message.split('\n')[0]); return 0; });
}
async function shot(name, opt = {}) {
  await pg.waitForTimeout(500);
  const f = path.join(OUT, name + '.jpg');
  await pg.screenshot({ path: f, type: 'jpeg', quality: 78, fullPage: !!opt.full }).catch(e => say('  ảnh lỗi', e.message.split('\n')[0]));
  TXT[name] = await pg.evaluate(() => ({ url: location.href, text: document.body.innerText.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').slice(0, 9000) })).catch(() => ({}));
  SAVE(); say('  ảnh', name);
}
const tab = async t => { const L = pg.locator(`:is(a,button,li,span,div,[role=tab]):text-is("${t}"):visible`).last(); if (!(await L.count())) { say('  không thấy tab', t); return false; } await L.click({ timeout: 8000 }).catch(() => {}); await pg.waitForTimeout(2500); await closePopups(); return true; };
const waitText = (src, ms) => pg.waitForFunction(s => new RegExp(s, 'i').test(document.body.innerText), src, { timeout: ms }).then(() => true, () => false);
async function home() { await pg.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 90000 }); await pg.waitForSelector('input[placeholder*="IB000202"]:visible', { timeout: 45000 }); await pg.waitForTimeout(3000); await closePopups(); }
async function search(q, sel = 'input[placeholder*="IB000202"]:visible') {
  const box = pg.locator(sel).first(); SEARCH = [];
  for (let i = 0; i < 3; i++) { await box.fill(''); await box.fill(q); await box.press('Enter'); if (await waitText('Tìm thấy|kết quả|Không tìm thấy', 20000)) break; await pg.waitForTimeout(3000); }
  await pg.waitForTimeout(3500); await closePopups();
}
const ONLY = (process.env.SH_SCENES || '').split(/[ ,]+/).filter(Boolean);
async function step(name, fn) { if (ONLY.length && !ONLY.some(x => name.startsWith(x))) return; try { say('▶', name); await fn(); } catch (e) { say('  ✗', name, e.message.split('\n')[0]); await shot('loi_' + name).catch(() => {}); } }

let detailUrl = '', planNo = '';
async function openDetail(no) {
  const L = pg.locator('a[href*="render=detail"]'); await L.first().waitFor({ timeout: 20000 });
  let href = '';
  for (const a of await L.all()) { const t = await a.evaluate(e => (e.closest('div,li,tr') || e).innerText).catch(() => ''); if (t.includes(no)) { href = await a.getAttribute('href'); break; } }
  if (!href) href = await L.first().getAttribute('href');
  detailUrl = href.startsWith('/') ? 'https://muasamcong.mof.gov.vn' + href : href;
  await pg.goto(detailUrl, { waitUntil: 'domcontentloaded', timeout: 90000 }); await pg.waitForTimeout(4000); await closePopups();
}

// 1 ─ trang chủ + ô tìm kiếm
await step('01_trang_chu', async () => {
  await home();
  const ph = await pg.evaluate(() => [...document.querySelectorAll('input')].filter(e => e.offsetParent).map(e => e.placeholder).filter(Boolean)).catch(() => []);
  const opts = await pg.evaluate(() => [...document.querySelectorAll('label')].filter(e => e.offsetParent).map(e => e.innerText.trim()).filter(t => t && t.length < 50)).catch(() => []);
  TXT._home = { ph, opts }; SAVE();
  await mark([['css:input[placeholder*="IB000202"]', 1], ['^TBMT$|^Thông báo mời thầu$', 2], ['^KHLCNT$', 3]]);
  await shot('01_trang_chu');
});
// 2 ─ tìm theo số TBMT
await step('02_tim_so_tbmt', async () => {
  await home(); await search(TB);
  TXT._search_tb = SEARCH.map(j => ((j.page || {}).content || []).slice(0, 3)); SAVE();
  await mark([['css:input[placeholder*="IB000202"]', 1], [TB, 2, 1]]);
  await shot('02_tim_so_tbmt');
});
// 3 ─ trang chi tiết: Thông tin chung
await step('03_thong_tin_chung', async () => {
  await openDetail(TB);
  await tab('Thông báo mời thầu'); await tab('Thông tin chung');
  await waitText('Hình thức lựa chọn nhà thầu', 30000); await pg.waitForTimeout(2500);
  await shot('03_chi_tiet_dau_trang');
  await mark([['^Mã TBMT', 1], ['^Chủ đầu tư', 2], ['^Hình thức lựa chọn nhà thầu', 3], ['^Loại hợp đồng', 4], ['^Thời gian thực hiện (hợp đồng|gói thầu)', 5]], { scroll: 1 });
  await shot('03a_thong_tin_chung_1');
  await mark([['^Giá gói thầu', 1], ['^Thời điểm đóng thầu', 2], ['^Thời điểm mở thầu', 3], ['^Số tiền bảo đảm dự thầu', 4], ['^Hiệu lực hồ sơ dự thầu', 5]], { scroll: 1 });
  await shot('03b_thong_tin_chung_2');
  await pg.evaluate(() => document.querySelectorAll('.mmhmk').forEach(e => e.remove()));
  await shot('03_full', { full: true });
  planNo = await pg.evaluate(() => { const m = document.body.innerText.match(/PL\d{10}/); return m ? m[0] : ''; }).catch(() => '');
  TXT._planNo = planNo; SAVE();
});
// 4 ─ Hồ sơ mời thầu (các chương, Chương V yêu cầu kỹ thuật)
await step('04_ho_so_moi_thau', async () => {
  if (!(await tab('Hồ sơ mời thầu'))) return;
  await pg.waitForFunction(() => [...document.querySelectorAll('td,span,a')].some(td => td.offsetParent && /\.(pdf|docx?|xlsx?|zip|rar)\s*$/i.test(td.innerText)), null, { timeout: 25000 }).catch(() => {});
  await pg.waitForTimeout(1500);
  await mark([['Chương V', 1], ['Chương III', 2], ['Tải tất cả', 3]], { scroll: 1 });
  await shot('04_ho_so_moi_thau');
  await shot('04_full', { full: true });
});
// 5 ─ Biên bản mở thầu
await step('05_bien_ban_mo_thau', async () => {
  if (!(await tab('Biên bản mở thầu'))) return;
  await waitText('Tổng số nhà thầu|Thông tin nhà thầu|Xuất Excel', 25000); await pg.waitForTimeout(2000);
  await mark([['^Tổng số nhà thầu', 1], ['^Thời điểm hoàn thành mở thầu', 2], ['^Xuất Excel$', 3]], { scroll: 1 });
  await shot('05a_bien_ban_mo_thau');
  await mark([['Giá dự thầu', 1, 1]], { scroll: 1 });
  await shot('05b_bang_nha_thau');
  await pg.evaluate(() => document.querySelectorAll('.mmhmk').forEach(e => e.remove()));
  await shot('05_full', { full: true });
  const d = await Promise.all([pg.waitForEvent('download', { timeout: 45000 }).catch(() => null), pg.locator(':is(a,button):text-is("Xuất Excel"):visible').first().click({ timeout: 8000 }).catch(() => null)]).then(x => x[0]);
  if (d) { await d.saveAs(path.join(OUT, 'mo_thau_nha_thau.xlsx')); say('  Excel nhà thầu tham dự'); }
});
// 6 ─ Kết quả lựa chọn nhà thầu
await step('06_ket_qua', async () => {
  if (!(await tab('Kết quả lựa chọn nhà thầu'))) return;
  await waitText('Xuất Excel|Quyết định phê duyệt|Nhà thầu trúng', 25000); await pg.waitForTimeout(2500);
  await mark([['^Số quyết định phê duyệt', 1], ['^Ngày phê duyệt', 2], ['^Giá trúng thầu|^Giá trị trúng thầu', 3], ['^Thời gian thực hiện hợp đồng', 4]], { scroll: 1 });
  await shot('06a_ket_qua');
  await mark([['^Xuất Excel$', 1]], { scroll: 1 });
  await shot('06b_ket_qua_excel');
  await pg.evaluate(() => document.querySelectorAll('.mmhmk').forEach(e => e.remove()));
  await shot('06_full', { full: true });
  const btns = pg.locator(':is(a,button):text-is("Xuất Excel"):visible'); const n = await btns.count();
  for (let k = 0; k < n; k++) {
    const d = await Promise.all([pg.waitForEvent('download', { timeout: 60000 }).catch(() => null), btns.nth(k).click({ timeout: 8000 }).catch(() => null)]).then(x => x[0]);
    if (d) { const nm = 'ket_qua_' + k + '_' + d.suggestedFilename().replace(/[^\w.]+/g, '_'); await d.saveAs(path.join(OUT, nm)); say('  Excel', nm); }
    await closePopups();
  }
});
// 7 ─ Kế hoạch lựa chọn nhà thầu (theo Mã KHLCNT của gói)
await step('07_khlcnt', async () => {
  planNo = planNo || process.env.SH_PL || '';
  if (!planNo) { say('  không có mã KHLCNT'); return; }
  await home();
  await pg.locator('label:has-text("KHLCNT"):visible').first().click({ timeout: 5000 }).catch(() => {});
  await pg.waitForTimeout(1200);
  const sel = (await pg.locator('input[placeholder*="KHLCNT"]:visible').count()) ? 'input[placeholder*="KHLCNT"]:visible' : 'input[placeholder*="IB000202"]:visible';
  await search(planNo, sel);
  await mark([['^KHLCNT$', 1], ['css:' + sel.replace(':visible', ''), 2], [planNo, 3, 1]]);
  await shot('07a_tim_khlcnt');
  await openDetail(planNo);
  await waitText('Mã KHLCNT|Danh sách gói thầu', 45000); await pg.waitForTimeout(6000); await closePopups();
  await mark([['^Mã KHLCNT', 1], ['^Tên KHLCNT|^Tên dự toán mua sắm', 2], ['^Dự toán mua sắm|^Tổng mức đầu tư', 3]], { scroll: 1 });
  await shot('07b_khlcnt_chung');
  await mark([['Danh sách gói thầu|Giá gói thầu', 1, 1]], { scroll: 1 });
  await shot('07c_khlcnt_danh_sach_goi');
  await pg.evaluate(() => document.querySelectorAll('.mmhmk').forEach(e => e.remove()));
  await shot('07_full', { full: true });
});
// 8 ─ tìm theo tên chủ đầu tư
await step('08_tim_chu_dau_tu', async () => {
  await home(); await search(INV);
  TXT._search_inv = SEARCH.map(j => ({ total: (j.page || {}).totalElements, first: ((j.page || {}).content || []).slice(0, 5) })); SAVE();
  await mark([['css:input[placeholder*="IB000202"]', 1], ['Tìm thấy|kết quả', 2]]);
  await shot('08a_tim_chu_dau_tu');
  await shot('08_full', { full: true });
  // bộ lọc / tra cứu nâng cao nếu có
  const adv = pg.locator(':is(a,button,span):has-text("Tìm kiếm nâng cao"):visible').first();
  if (await adv.count()) { await adv.click({ timeout: 5000 }).catch(() => {}); await pg.waitForTimeout(3000); await closePopups(); await shot('08b_tim_nang_cao'); await shot('08b_full', { full: true }); }
});
// 9 ─ gói dự phòng (đủ các bước) — chụp nhanh 4 tab
await step('09_goi_2', async () => {
  if (!TB2) return;
  await home(); await search(TB2); await openDetail(TB2);
  await waitText('Hình thức lựa chọn nhà thầu', 30000); await pg.waitForTimeout(2000);
  await shot('09a_goi2_chung', { full: true });
  for (const [t, nm] of [['Hồ sơ mời thầu', '09b_goi2_hsmt'], ['Biên bản mở thầu', '09c_goi2_mo_thau'], ['Kết quả lựa chọn nhà thầu', '09d_goi2_ket_qua']]) {
    if (await tab(t)) { await pg.waitForTimeout(3000); await shot(nm, { full: true }); }
  }
});
// 10 ─ Hỗ trợ lập giá dự thầu (epricefe) — trang cần tài khoản nhà thầu
await step('10_ho_tro_lap_gia', async () => {
  await pg.goto('https://muasamcong.mof.gov.vn/epricefe/', { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
  await pg.waitForTimeout(9000); await closePopups();
  await shot('10a_ho_tro_lap_gia');
  const g = pg.locator(':is(a,button,span,div,li):text-is("Hàng hóa"):visible').first();
  if (await g.count()) { await g.click({ timeout: 5000 }).catch(() => {}); await pg.waitForTimeout(2500); }
  const t = pg.locator(':is(a,button,span,div,li):text-is("Thiết bị, vật tư y tế"):visible').first();
  if (await t.count()) { await t.click({ timeout: 5000 }).catch(() => {}); await pg.waitForTimeout(3000); }
  await mark([['^Hàng hóa$', 1], ['^Thiết bị, vật tư y tế$', 2], ['Từ khóa|Từ khoá', 3], ['Thời gian đăng tải', 4], ['^Tìm kiếm$', 5]]);
  await shot('10b_ho_tro_lap_gia_form');
  await shot('10_full', { full: true });
});

// 11 ─ gói ĐÃ CÓ KẾT QUẢ (SH_TB3): thông tin chung ⇒ tab Kết quả ⇒ danh sách nhà thầu ⇒ danh sách hàng hóa ⇒ Xuất Excel
await step('11_kq', async () => {
  const no = process.env.SH_TB3; if (!no) return;
  await home(); await search(no); await openDetail(no);
  await tab('Thông báo mời thầu'); await tab('Thông tin chung');
  await waitText('Hình thức lựa chọn nhà thầu', 30000); await pg.waitForTimeout(2500);
  await mark([['^Hình thức lựa chọn nhà thầu', 1], ['^Phương thức lựa chọn nhà thầu', 2], ['^Loại hợp đồng', 3], ['^Thời gian thực hiện (hợp đồng|gói thầu)', 4]], { scroll: 1 });
  await shot('11a_kq_thong_tin_chung');
  await pg.evaluate(() => document.querySelectorAll('.mmhmk').forEach(e => e.remove()));
  await shot('11a_full', { full: true });
  if (!(await tab('Kết quả lựa chọn nhà thầu'))) return;
  await waitText('Xuất Excel|Quyết định phê duyệt|Nhà thầu trúng', 30000); await pg.waitForTimeout(3500);
  await shot('11b_kq_dau');
  await mark([['^Số quyết định phê duyệt', 1], ['^Ngày phê duyệt', 2], ['^Quyết định phê duyệt$', 3]], { scroll: 1 });
  await shot('11c_kq_quyet_dinh');
  await mark([['Danh sách nhà thầu', 1], ['Giá trúng thầu', 2], ['Lý do không đáp ứng', 3]], { scroll: 1 });
  await shot('11d_kq_nha_thau');
  await mark([['^Danh sách hàng hóa', 1], ['Ký mã hiệu|Nhãn hiệu|Xuất xứ', 2]], { scroll: 1 });
  await shot('11e_kq_hang_hoa');
  await pg.evaluate(() => document.querySelectorAll('.mmhmk').forEach(e => e.remove()));
  await shot('11_full', { full: true });
  const btns = pg.locator(':is(a,button):text-is("Xuất Excel"):visible'); const n = await btns.count();
  for (let k = 0; k < n; k++) {
    const d = await Promise.all([pg.waitForEvent('download', { timeout: 60000 }).catch(() => null), btns.nth(k).click({ timeout: 8000 }).catch(() => null)]).then(x => x[0]);
    if (d) { const nm = 'kq_' + k + '_' + d.suggestedFilename().replace(/[^\w.]+/g, '_'); await d.saveAs(path.join(OUT, nm)); say('  Excel', nm); }
    await closePopups();
  }
  if (await tab('Biên bản mở thầu')) { await waitText('Tổng số nhà thầu|Xuất Excel', 20000); await pg.waitForTimeout(2500);
    await mark([['^Tổng số nhà thầu', 1], ['Giá dự thầu', 2, 1]], { scroll: 1 }); await shot('11f_kq_mo_thau'); }
});
// 12 ─ tìm theo CHỦ ĐẦU TƯ (tích ô "Chủ đầu tư") + tab Chưa đóng thầu
await step('12_cdt', async () => {
  await home();
  await pg.locator('label:has-text("Chủ đầu tư"):visible').first().click({ timeout: 5000 }).catch(() => {});
  await pg.waitForTimeout(800);
  await search(INV);
  await mark([['css:input[placeholder*="IB000202"]', 1], ['^Chủ đầu tư$', 2], ['^Tất cả \\(', 3], ['^Chưa đóng thầu', 4]]);
  await shot('12a_tim_cdt');
  const t = pg.locator(':is(a,div,span,li):text-matches("^Chưa đóng thầu")').first();
  if (await t.count()) { await t.click({ timeout: 5000 }).catch(() => {}); await pg.waitForTimeout(3500); await closePopups(); }
  await mark([['^Chưa đóng thầu', 1], ['Thời điểm đóng thầu', 2]], { scroll: 1 });
  await shot('12b_cdt_chua_dong');
});

// 13 ─ file Google Sheet đăng ký theo dõi công khai (SH_SHEET) — chỉ xem, không ghi
await step('13_sheet', async () => {
  const u = process.env.SH_SHEET; if (!u) return;
  for (const [gid, nm] of [['', '13a_sheet_dang_ky'], ['guide', '13b_sheet_huong_dan'], ['inv', '13c_sheet_danh_muc']]) {
    await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
    await pg.waitForTimeout(9000);
    const want = { '': 'Đăng ký theo dõi', guide: 'Hướng dẫn', inv: 'Danh mục chủ đầu tư' }[gid];
    const t = pg.locator(`.docs-sheet-tab:has-text("${want}")`).first();
    if (await t.count()) { await t.click({ timeout: 5000 }).catch(() => {}); await pg.waitForTimeout(3500); }
    await shot(nm);
  }
});
await b.close();
SAVE();
say('Xong. Ảnh:', fs.readdirSync(OUT).join(', '));
