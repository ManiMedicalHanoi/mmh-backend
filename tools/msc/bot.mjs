// Bot tải hồ sơ gói thầu từ muasamcong.mof.gov.vn — chạy trên GitHub Actions (workflow "Theo dõi gói thầu — tải hồ sơ")
// hoặc trên 1 máy Windows đã cài Agent của muasamcong (WT_AGENT=1 ⇒ tải được cả file PDF đính kèm).
// Hàng đợi: backend tender-info ▸ MMH_Watch.gs (botNext / botFile / botDone). App: Tender-Result/theo-doi/ (điện thoại + máy tính).
//
// Các bước (đã chạy thử với IB2500491794, 17/11/2026):
//  1. Trang chủ ⇒ gỡ popup ⇒ gõ số vào ô tìm kiếm (trang tự sinh mã reCAPTCHA — không gọi API tìm kiếm trực tiếp được)
//  2. Đọc JSON kết quả (smart/search) ⇒ mở thẳng trang chi tiết (link render=detail-v2)
//  3. Tab Thông báo mời thầu: file đính kèm + "Tải TBMT"; tab Kết quả lựa chọn nhà thầu: file đính kèm + mọi nút "Xuất Excel"
//     (Danh sách nhà thầu, Danh sách hàng hóa — trang tự tạo file, không cần Agent)
//  4. File đính kèm (thẻ tags-fileAttach): trang gọi Agent http://localhost:1234/api/download/file/browser/public?fileId=…
//     ⇒ bot bắt fileId; có Agent ⇒ tự lấy file; không ⇒ ghi tên file vào info.agentFiles (app hiện nút mở trang gói).
// Biến môi trường: WT_URL, WT_BOT_KEY, WT_N (gói / lượt, mặc định 6), WT_MIN (phút nhận gói mới, mặc định 15), WT_PAR (song song, mặc định 3), WT_AGENT (1 = có Agent).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const URL = process.env.WT_URL, KEY = process.env.WT_BOT_KEY, BOT = process.env.WT_BOT_NAME || 'github-actions';
const N = +(process.env.WT_N || 6), PAR = Math.max(1, Math.min(+(process.env.WT_PAR || 3), 5)), AGENT = process.env.WT_AGENT === '1';
const OUT = process.env.WT_OUT || 'wt-out';
const HOME = 'https://muasamcong.mof.gov.vn/';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const safe = (s, n = 150) => String(s || '').replace(/[\\/:*?"<>|\r\n\t]+/g, ' ').trim().slice(0, n) || 'file';
const DRY = process.env.WT_DRY ? process.env.WT_DRY.split(/[ ,]+/).filter(Boolean) : null;   // chạy thử: WT_DRY="IB2500491794 PL2500276110" ⇒ không gọi máy chủ, in kết quả
if (!DRY && (!URL || !KEY)) { say('Thiếu WT_URL / WT_BOT_KEY — dừng.'); process.exit(0); }
fs.mkdirSync(OUT, { recursive: true });
// KHÔNG in trang thành PDF nữa (18/11/2026, người dùng: bản in trang không phải tài liệu thật; tab Kết quả không có nút tải PDF — QĐ phê duyệt / báo cáo đánh giá chỉ tải qua Agent). WT_PRINT=1 ⇒ in như cũ.
const PRINT = process.env.WT_PRINT === '1';
const MIN = +(process.env.WT_MIN || 15), T0 = Date.now();   // lượt chạy nhận gói mới tới hết MIN phút (gói đang làm vẫn làm xong)
setTimeout(() => { say('⏱ quá ' + (MIN + 12) + ' phút — dừng'); process.exit(3); }, (MIN + 12) * 60e3).unref();

async function api(action, body) {
  if (DRY) {
    if (action === 'botNext') { const no = DRY.shift(); return { ok: true, jobs: no ? [{ key: 'dry:' + no, type: /^PL/i.test(no) ? 'khmt' : 'kqdt', no, investor: '', name: no, info: process.env.WT_DRY_WANT ? { want: process.env.WT_DRY_WANT.split(',') } : undefined }] : [] }; }
    if (action === 'botFile') { say(`    [thử] botFile sec=${body.sec} · ${body.name} · ${Math.round(body.b64.length * 0.75 / 1024)} KB`); return { ok: true, name: body.name, url: 'dry://' + body.name }; }
    if (action === 'botDone') { say('    [thử] botDone ' + body.status + ' · ' + body.note); say('    [thử] info ' + String(body.info).slice(0, 3000)); say('    [thử] docs ' + String(body.docs || '').slice(0, 2000)); return { ok: true, sum: 0 }; }
    return { ok: true };
  }
  let busy = 0;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ action, key: KEY, bot: BOT }, body || {})), redirect: 'follow' });
      const t = await r.text();
      let j; try { j = JSON.parse(t); } catch (e) { throw new Error('trả về không phải JSON: ' + t.slice(0, 160)); }
      // 13/12/2026: máy chủ bận khoá ghi ⇒ botDone trước đây bỏ luôn (gói nằm "Đang tải" 30 phút rồi tải lại từ đầu) ⇒ chờ rồi gửi lại
      if (j && j.code === 'BUSY' && /^bot(Done|File)$/.test(action) && busy < 8) { busy++; i--; say('  · máy chủ bận (' + action + ') — chờ 15 giây'); await new Promise(r => setTimeout(r, 15000)); continue; }
      return j;
    } catch (e) { say('  ! ' + action + ' lỗi lần ' + (i + 1) + ': ' + e.message); await new Promise(r => setTimeout(r, 3000 * (i + 1))); }
  }
  return { ok: false, error: 'không gọi được máy chủ' };
}
const MIME = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', zip: 'application/zip', rar: 'application/vnd.rar' };

async function closePopups(pg) {
  for (let i = 0; i < 4; i++) {
    const r = await pg.evaluate(() => {
      const big = e => { const cs = getComputedStyle(e); return cs.position === 'fixed' && e.offsetWidth > innerWidth * 0.6 && e.offsetHeight > innerHeight * 0.6 && +cs.zIndex >= 50 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
      const ov = [...document.querySelectorAll('body *')].filter(big);
      if (!ov.length) return '';
      for (const o of ov) for (const b of o.querySelectorAll('button,a,[role=button]')) {
        const t = (b.innerText || b.getAttribute('aria-label') || '').trim();
        if (/^(đóng|đóng thông báo|close|bỏ qua|đã hiểu|tôi đã hiểu|ok|x|×|✕)$/i.test(t)) { b.click(); return 'bấm ' + t; }
      }
      ov.forEach(e => e.remove()); document.body.style.overflow = 'auto'; return 'gỡ';
    }).catch(() => '');
    if (!r) return;
    await pg.waitForTimeout(300);
  }
}
const waitText = (pg, src, ms) => pg.waitForFunction(s => new RegExp(s, 'i').test(document.body.innerText), src, { timeout: ms }).then(() => true, () => false);

/* gõ số + Enter, chờ đúng phản hồi tìm kiếm; trang chưa sẵn mã reCAPTCHA ⇒ thử lại (tối đa 3 lần) */
async function searchFor(pg, box, no) {
  for (let i = 0; i < 3; i++) {
    await pg.waitForTimeout(1500 + i * 2500);
    await box.fill(''); await box.fill(no);
    const r = await Promise.all([pg.waitForResponse(x => /search/.test(x.url()) && /token=/.test(x.url()) && (x.request().postData() || '').includes(no), { timeout: 25000 }).catch(() => null), box.press('Enter')]).then(x => x[0]);
    if (r) return r;
    await closePopups(pg);
  }
  throw new Error('Trang tìm kiếm muasamcong không phản hồi (thử 3 lần)');
}

const FLT = new Map();   // trang ⇒ 'all' = lượt tìm bỏ mọi bộ lọc
/* tìm số ⇒ mở trang chi tiết; trả { url, investor, bidName, planNo, planName, prov } */
async function openPackage(pg, no) {
  const bare = no.toUpperCase().replace(/-\d+$/, ''), plan = /^PL/.test(bare);
  await pg.goto(HOME, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await pg.waitForSelector('input[placeholder*="IB000202"]:visible', { timeout: 30000 });
  await closePopups(pg);
  let sel = 'input[placeholder*="IB000202"]:visible';
  if (plan) {
    await pg.locator('label:has-text("KHLCNT"):visible').first().click({ timeout: 4000 }).catch(() => {});
    await pg.waitForTimeout(800);
    if (await pg.locator('input[placeholder*="KHLCNT"]:visible').count()) sel = 'input[placeholder*="KHLCNT"]:visible';
  }
  const box = pg.locator(sel).first();
  const mine = x => String(x.notifyNo || x.planNo || '').toUpperCase().startsWith(bare);
  let res = await searchFor(pg, box, bare);
  let items = []; try { items = (await res.json()).page.content || []; } catch (e) {}
  // 05/12/2026: gói kết quả nhập ngoài hệ thống (es-bide-contractor-input-result-other — chỉ định thầu, mua sắm trực tiếp không qua mạng)
  // không có trong loại es-notify-contractor ⇒ tìm lại bỏ MỌI bộ lọc (đã thử IB2600537766). Kết quả lẫn hợp đồng (es-ct-contract) ⇒ ưu tiên thông báo.
  if (!plan && !items.some(mine)) {
    FLT.set(pg, 'all');
    try { await pg.waitForTimeout(800); res = await searchFor(pg, box, bare); items = (await res.json()).page.content || []; } catch (e) {}
    FLT.delete(pg);
  }
  const RANK = ['es-notify-contractor', 'es-bide-contractor-input-result-other'];
  const rk = x => { const i = RANK.indexOf(x.type); return i < 0 ? 9 : i; };
  const hit = items.filter(mine).sort((a, b) => rk(a) - rk(b))[0] || (plan ? items[0] : null);
  if (!hit) return null;
  let link = pg.locator(`a[href*="render=detail"][href*="&id=${hit.id}&"]`).first();
  if (!(await link.count())) { await pg.waitForTimeout(3000); if (!(await link.count())) link = pg.locator('a[href*="render=detail"]').first(); }
  await link.waitFor({ timeout: 20000 });
  let url = await link.getAttribute('href');
  if (url && url.startsWith('/')) url = 'https://muasamcong.mof.gov.vn' + url;
  await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  const one = v => Array.isArray(v) ? v[0] : (v || '');
  const loc = (hit.locations || [])[0] || {};
  return { url, plan, investor: one(hit.investorName) || one(hit.procuringEntityName) || '', bidName: plan ? (hit.name || one(hit.bidName)) : one(hit.bidName),
    planNo: one(hit.planNo), planName: one(hit.planName) || (plan ? hit.name || '' : ''), prov: loc.provName || loc.provinceName || '',
    posted: vnTime(one(hit.publicDate)), close: vnTime(hit.bidCloseDate), price: hit.investTotal || '' };
}

const vnTime = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/); return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] + ':' + m[5] : '') : ''; };
/* nhãn hay gặp trên trang TBMT / KQLCNT / KHLCNT — dùng khi trang không theo khối .infomation__content */
const KNOWN = ['Mã TBMT', 'Ngày đăng tải', 'Mã KHLCNT', 'Tên KHLCNT', 'Phân loại KHLCNT', 'Tên dự toán mua sắm', 'Tên gói thầu', 'Bên mời thầu', 'Chủ đầu tư', 'Chi tiết nguồn vốn',
  'Lĩnh vực', 'Hình thức lựa chọn nhà thầu', 'Loại hợp đồng', 'Trong nước/ Quốc tế', 'Phương thức lựa chọn nhà thầu', 'Thời gian thực hiện hợp đồng', 'Thời gian thực hiện gói thầu',
  'Gói thầu có nhiều phần/lô', 'Số lượng phần (lô)', 'Hình thức dự thầu', 'Địa điểm thực hiện gói thầu', 'Thời điểm đóng thầu', 'Thời điểm mở thầu', 'Hiệu lực hồ sơ dự thầu',
  'Số tiền bảo đảm dự thầu', 'Số quyết định phê duyệt', 'Ngày phê duyệt', 'Cơ quan ban hành quyết định', 'Số lượng gói thầu', 'Dự toán mua sắm', 'Giá gói thầu', 'Giá dự toán',
  'Thời gian đăng tải', 'Trạng thái đăng tải', 'Tổng số nhà thầu tham dự', 'Thời điểm hoàn thành mở thầu', 'Tên chủ đầu tư', 'Hình thức LCNT', 'Giá trúng thầu', 'Nhà thầu trúng thầu', 'Tên nhà thầu trúng thầu', 'Ngày phê duyệt kết quả'];
/* đọc mọi cặp "nhãn ⇒ giá trị" đang hiện + bảng "Danh sách gói thầu" (KHLCNT) */
async function readFields(pg) {
  return pg.evaluate(KN => {
    const o = {};
    for (const r of document.querySelectorAll('.infomation__content')) {
      if (!r.offsetParent) continue;
      const t = r.querySelector('.infomation__content__title'); if (!t) continue;
      const k = t.innerText.trim().replace(/:$/, ''); if (!k || o[k]) continue;
      const v = r.innerText.replace(t.innerText, '').replace(/\s+\n/g, '\n').trim().slice(0, 500);
      if (v) o[k] = v;
    }
    const tb = [...document.querySelectorAll('table')].find(t => t.offsetParent && /Giá gói thầu/.test(t.innerText) && /Tên gói thầu/.test(t.innerText));
    let txt = document.body.innerText;
    if (tb) txt = txt.split(tb.innerText).join('\n');          // bảng gói thầu đọc riêng ở dưới, không lẫn vào nhãn ⇒ giá trị
    const lines = [].concat(...txt.split('\n').map(x => x.split('\t'))).map(x => x.trim()).filter(Boolean);
    const nInfo = Object.keys(o).length;
    for (let i = 0; nInfo < 5 && i < lines.length - 1; i++) {     // chỉ khi trang không theo khối .infomation__content (vd. KHLCNT dạng bảng)
      const k = lines[i];
      if (KN.indexOf(k) >= 0 && !o[k] && KN.indexOf(lines[i + 1]) < 0) o[k] = (lines[i + 1] + (/^\d\d:\d\d$/.test(lines[i + 1]) && /^\d\d\/\d\d\/\d{4}$/.test(lines[i + 2] || '') ? ' ' + lines[i + 2] : '')).slice(0, 500);
    }
    if (tb) {
      const hr = [...tb.querySelectorAll('tr')].find(tr => tr.querySelector('th') && /Giá gói thầu/.test(tr.innerText)) || tb.querySelector('tr');
      const head = [...hr.querySelectorAll('th,td')].map(th => th.innerText.trim().replace(/\s*\(VND\)\s*$/, ''));
      const rows = [...tb.querySelectorAll('tr')].filter(tr => tr !== hr && !tr.querySelector('th')).map(tr => [...tr.querySelectorAll('td')].map(td => td.innerText.trim())).filter(r => r.length >= Math.min(head.length - 2, 6));
      o._pkgs = rows.slice(0, 30);
    }
    return o;
  }, KNOWN).catch(() => ({}));
}
/* chờ trang điền giá trị thật (nhãn hiện trước, số liệu đến sau) */
const waitValues = (pg, re, ms) => pg.waitForFunction(s => { const R = new RegExp(s); return [...document.querySelectorAll('.infomation__content')].some(r => r.offsetParent && R.test(r.innerText)) || (/^PL/.test(s) && new RegExp('[\\n\\t]\\s*' + s).test(document.body.innerText)); }, re, { timeout: ms || 40000 }).then(() => true, () => false);

/* nhãn của 1 phần tử (file đính kèm / nút Excel): tiêu đề dòng chứa nó, bỏ "Chương V:", "Phần 2:" và tên file */
async function labelOf(el) {
  return el.evaluate(e => {
    const own = (e.innerText || '').trim();
    const clean = s => String(s || '').replace(own, '').replace(/\s+/g, ' ').replace(/^\s*\d+(\.\d+)*\s*/, '').replace(/^(Chương|Phần)\s+[\dIVXLC]+[A-Z]?\s*[.:\-]?\s*/i, '').replace(/[\w.\- ()]+\.(pdf|docx?|xlsx?|zip|rar)\b/gi, '').replace(/\s*(Xuất Excel|Tải về|Tải xuống)\s*/gi, ' ').trim();
    const ic = e.closest('.infomation__content'); if (ic) { const t = ic.querySelector('.infomation__content__title'); if (t) return clean(t.innerText); }
    const tr = e.closest('tr');
    if (tr) { const tds = [...tr.querySelectorAll('th,td')].map(td => clean(td.innerText)).filter(x => x && !/^\d+(\.\d+)*$/.test(x)); if (tds[0]) return tds[0]; }
    let n = e;
    for (let i = 0; i < 6 && n; i++, n = n.parentElement) {
      let p = n.previousElementSibling;
      for (let k = 0; k < 3 && p; k++, p = p.previousElementSibling) { const t = clean(p.innerText); if (t && t.length < 120) return t; }
    }
    return '';
  }).catch(() => '');
}
/* 1 dòng bảng "Danh sách gói thầu" (KHLCNT): tiêu đề 2 tầng làm lệch cột ⇒ nhận theo nội dung ô */
function pkgRow(r) {
  const o = {}, dur = [];
  r.forEach(v => {
    if (!o['Giá gói thầu'] && /^\d{1,3}(\.\d{3}){2,}$/.test(v)) o['Giá gói thầu'] = v;
    else if (!o['Hình thức LCNT'] && /^(Đấu thầu|Chào hàng|Chỉ định|Mua sắm trực tiếp|Tự thực hiện|Đàm phán|Lựa chọn nhà thầu trong trường hợp đặc biệt)/i.test(v)) o['Hình thức LCNT'] = v;
    else if (!o['Phương thức LCNT'] && /^(Một|Hai) giai đoạn|túi hồ sơ/i.test(v)) o['Phương thức LCNT'] = v;
    else if (!o['Loại hợp đồng'] && /^(Trọn gói|Đơn giá|Theo thời gian|Theo chi phí|Theo kết quả|Hỗn hợp)/i.test(v)) o['Loại hợp đồng'] = v;
    else if (/^\d+([.,]\d+)?\s*(tháng|ngày|năm|tuần)$/i.test(v)) dur.push(v);
    else if (!o['Chi tiết nguồn vốn'] && /(nguồn|vốn|ngân sách|quỹ|thu sự nghiệp)/i.test(v) && v.length > 12) o['Chi tiết nguồn vốn'] = v;
  });
  if (dur.length) o['Thời gian thực hiện gói thầu'] = dur[dur.length - 1];   // ô thời gian cuối = thời gian thực hiện (trước là thời gian tổ chức LCNT)
  return o;
}
const extOf = n => ((String(n).match(/\.([a-z0-9]{2,5})$/i) || [])[1] || '').toLowerCase();
function docName(no, label, ext, used) {
  let base = safe(no + ' - ' + (label || 'Tài liệu'), 140), nm = base + (ext ? '.' + ext : ''), k = 2;
  while (used.has(nm)) nm = base + ' (' + (k++) + ')' + (ext ? '.' + ext : '');
  used.add(nm); return nm;
}
/* tên loại tài liệu chuẩn theo nhãn trên trang */
function docType(sec, label, fname) {
  const t = (label + ' ' + fname).toLowerCase();
  if (sec === 'kq') {
    if (/quyết định|quyet dinh|qđ|qd/.test(t)) return 'Quyết định phê duyệt KQLCNT';
    if (/báo cáo|bao cao|đánh giá|danh gia/.test(t)) return 'Báo cáo đánh giá tổng hợp E-HSDT';
    if (/nhà thầu|nha.?thau/.test(t)) return 'Danh sách nhà thầu';
    if (/hàng hóa|hàng hoá|hang.?hoa/.test(t)) return 'Danh sách hàng hóa';
  }
  if (sec === 'tbmt' && /quyết định|quyet dinh/.test(t)) return 'Quyết định phê duyệt HSMT';
  if (sec === 'kh' && /quyết định|quyet dinh/.test(t)) return 'Quyết định phê duyệt KHLCNT';
  if (sec === 'mo') return /nhà thầu|nha.?thau/.test(t) ? 'Nhà thầu tham dự' : 'Biên bản mở thầu';
  return label || (sec === 'kq' ? 'Tài liệu kết quả' : sec === 'kh' ? 'Tài liệu KHLCNT' : 'Tài liệu TBMT');
}

/* người dùng chọn tải 1 số loại tài liệu (app ▸ Chọn tài liệu ⇒ info.want): tbmt · hsmt · kq · nt · hh · qd · kh; trống = tất cả */
function wants(c, ...keys) { const W = (c.job.info || {}).want; return !W || !W.length || keys.some(k => W.indexOf(k) >= 0); }
function keyOf(sec, type, prefix) {
  if (/^Danh sách nhà thầu/.test(type)) return ['nt'];
  if (/^Danh sách hàng hóa/.test(type)) return ['hh'];
  if (/^(Quyết định|Báo cáo)/.test(type)) return sec === 'kh' ? ['qd', 'kh'] : ['qd'];
  if (prefix === 'HSMT') return ['hsmt'];
  if (sec === 'mo') return ['mo'];
  return [sec === 'kq' ? 'kq' : sec];
}

async function attachments(pg, ctx2, sec, prefix) {
  const { job, files, docs, cap, used } = ctx2;
  // file đính kèm = thẻ tags.tags-fileAttach + mọi phần tử lá đang hiện có chữ là tên file (.pdf/.doc…) — trang KHLCNT, bảng HSMT không dùng thẻ tags
  await pg.evaluate(() => {
    document.querySelectorAll('[data-wtf]').forEach(e => e.removeAttribute('data-wtf'));
    const RX = /\.(pdf|docx?|xlsx?|zip|rar|7z)$/i; let n = 0;
    for (const e of document.querySelectorAll('tags.tags-fileAttach, body a, body span, body div, body td, body p, body li, body button')) {
      if (!e.offsetParent || e.closest('[data-wtf]') || e.querySelector('[data-wtf]')) continue;
      const t = (e.innerText || '').trim();
      if (!t || t.length > 250) continue;
      if (e.matches('tags.tags-fileAttach') || (RX.test(t) && ![...e.children].some(c => RX.test((c.innerText || '').trim())))) e.setAttribute('data-wtf', String(n++));
    }
  }).catch(() => {});
  const items = pg.locator('[data-wtf]');
  const n = await items.count(), seen = ctx2.seenF || (ctx2.seenF = new Set());
  for (let i = 0; i < n; i++) {
    const el = items.nth(i), orig = safe((await el.innerText().catch(() => '')).trim());
    if (!orig || seen.has(orig)) continue; seen.add(orig);
    const label = (await labelOf(el)) || orig.replace(/\.[a-z0-9]+$/i, '');
    const type = (prefix ? prefix + ' - ' : '') + docType(sec, label, orig);
    if (!wants(ctx2, ...keyOf(sec, type, prefix))) continue;
    const name = docName(ctx2.no, type, extOf(orig), used);
    cap.length = 0;
    await el.click({ timeout: 5000 }).catch(() => {});
    for (let k = 0; k < 30 && !cap.length; k++) await pg.waitForTimeout(100);
    await closePopups(pg);
    const fid = cap[cap.length - 1] || '';
    if (AGENT && fid) {
      try {
        const r = await fetch('http://localhost:1234/api/download/file/browser/public?fileId=' + encodeURIComponent(fid), { headers: { Origin: 'https://muasamcong.mof.gov.vn' } });
        const buf = Buffer.from(await r.arrayBuffer());
        if (r.ok && buf.length > 100) { const f = path.join(OUT, job.key.replace(/\W+/g, '_') + '_' + name); fs.writeFileSync(f, buf); files.push({ name, file: f, sec, type }); say(`    ⬇ ${name} (Agent, ${buf.length} byte)`); continue; }
      } catch (e) { say('    ! Agent: ' + e.message); }
    }
    ctx2.agentFiles.push({ name: orig, fileId: fid, tab: sec, type });
    docs.push({ sec, docType: type, name: orig, agent: true });
    say(`    · ${type} (${orig}) — cần Agent`);
  }
}

async function excels(pg, ctx2, sec, fixType) {
  if (sec === 'mo' ? !(wants(ctx2, 'mo') || ctx2.forceMo) : !wants(ctx2, 'nt', 'hh')) return;
  const btns = pg.locator(':is(a,button):text-is("Xuất Excel"):visible');
  const n = await btns.count();
  for (let k = 0; k < n; k++) {
    const b = btns.nth(k);
    await b.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    const label = await labelOf(b);
    let d = null;
    for (let t = 0; t < 2 && !d; t++) {    // trang chậm ⇒ bấm lại 1 lần, chờ lâu hơn
      if (t) { say(`    · Xuất Excel #${k + 1}: chưa ra file — bấm lại`); await closePopups(pg); await pg.waitForTimeout(3000); }
      d = await Promise.all([pg.waitForEvent('download', { timeout: t ? 75000 : 45000 }).catch(() => null), b.click({ timeout: 8000, force: t > 0 }).catch(() => null)]).then(x => x[0]);
    }
    await closePopups(pg);
    if (!d) { say(`    · Xuất Excel #${k + 1}: không ra file`); ctx2.miss = (ctx2.miss || 0) + 1; continue; }
    const sug = d.suggestedFilename(), type = fixType || docType(sec, label, sug);
    if (!(sec === 'mo' && ctx2.forceMo) && !wants(ctx2, ...keyOf(sec, type, ''))) { say(`    · bỏ qua ${type} (không chọn)`); continue; }
    const name = docName(ctx2.no, type, extOf(sug) || 'xlsx', ctx2.used), f = path.join(OUT, ctx2.job.key.replace(/\W+/g, '_') + '_' + name);
    await d.saveAs(f);
    ctx2.files.push({ name, file: f, sec, type });
    say(`    ⬇ ${name} (${fs.statSync(f).size} byte)`);
  }
}
/* in trang đang xem thành PDF (bản lưu nội dung trang muasamcong — không cần Agent) */
async function printPage(pg, ctx2, sec, type) {
  if (!wants(ctx2, sec)) return;
  try {
    const name = docName(ctx2.no, type, 'pdf', ctx2.used), f = path.join(OUT, ctx2.job.key.replace(/\W+/g, '_') + '_' + name);
    await pg.emulateMedia({ media: 'screen' });
    await pg.evaluate(() => { document.querySelectorAll('header, footer, .header, .footer, #header, #footer').forEach(e => e.style.display = 'none'); }).catch(() => {});
    await pg.pdf({ path: f, format: 'A4', printBackground: true, margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' } });
    if (fs.statSync(f).size > 3000) { ctx2.files.push({ name, file: f, sec, type }); say(`    ⬇ ${name} (in trang)`); }
  } catch (e) { say('    ! in PDF: ' + e.message.split('\n')[0]); }
}
/* chờ số liệu; trang chậm ⇒ tải lại 1 lần rồi chờ tiếp */
// 15/12/2026 (tăng tốc): once = gói không cần tài liệu TBMT (lượt chỉ tải kết quả) ⇒ chờ 1 lần, không tải lại trang
// (log 15/12: gói chỉ định thầu / mua sắm trực tiếp không có ô TBMT ⇒ mất 40 + 3 + 40 giây chờ rồi "0 file").
async function ensureValues(pg, url, re, tabs, once) {
  for (let i = 0; i < 2; i++) {
    for (const t of tabs) await clickTab(pg, t);
    if (await waitValues(pg, re, once ? 15000 : 40000)) return true;
    if (i || once) break;
    say('    · trang chậm — tải lại');
    await pg.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }).catch(() => {});
    await pg.waitForTimeout(3000); await closePopups(pg);
  }
  return false;
}
/* nút "Tải TBMT" (và "Tải KQLCNT" / "Tải KHLCNT" nếu có): trang tự dựng PDF bằng pdfmake trên trình duyệt (file như người dùng tải tay).
   Bắt file theo 3 đường: sự kiện download · móc pdfMake.createPdf lấy base64 · trang mới (blob:) ⇒ không được thì mới in trang. */

/* chẩn đoán (WT_DBG=1): liệt kê nút / link có chữ Tải / Xuất / In đang hiện */
async function dbgBtns(pg, label) {
  if (!process.env.WT_DBG) return;
  const L = await pg.evaluate(() => [...document.querySelectorAll('button,a,[role=button],span,div')].filter(e => e.offsetParent && e.children.length <= 2 && /^(Tải|Xuất|In |Download|Quyết định|.*\.pdf$)/i.test((e.innerText || '').trim()) && (e.innerText || '').trim().length < 90)
    .map(e => e.tagName + '.' + String(e.className || '').slice(0, 30) + ' "' + (e.innerText || '').trim().replace(/\s+/g, ' ') + '"').filter((x, i, a) => a.indexOf(x) === i).slice(0, 25)).catch(() => []);
  say('    [dbg ' + label + '] ' + L.join(' | '));
}
async function pagePdf(pg, ctx2, sec, type, re) {
  if (!wants(ctx2, sec)) return true;
  // phần tử NHỎ NHẤT đang hiện có chữ đúng "Tải TBMT"… (không lấy khối cha chứa cả đoạn chữ)
  const found = await pg.evaluate(src => {
    const R = new RegExp(src, 'i'); document.querySelectorAll('[data-wtb]').forEach(e => e.removeAttribute('data-wtb'));
    const C = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && R.test((e.innerText || '').trim()) && (e.innerText || '').trim().length <= 30);
    const leaf = C.filter(e => !C.some(o => o !== e && e.contains(o)));
    const el = leaf[0]; if (!el) return '';
    const clickable = el.closest('a,button,[role=button],tags,span') || el; clickable.setAttribute('data-wtb', '1'); return (el.innerText || '').trim();
  }, re.source).catch(() => '');
  if (!found) return false;
  const btn = pg.locator('[data-wtb]').first(), txt = found;
  await pg.evaluate(() => {
    window.__wtPdf = null;
    const hook = () => { const M = window.pdfMake; if (!M || !M.createPdf || M.__wt) return;
      const o = M.createPdf; M.__wt = 1;
      M.createPdf = function () { window.__wtCalls = (window.__wtCalls || 0) + 1; const d = o.apply(this, arguments); const keep = b => { if (b && !window.__wtPdf && /^JVBER/.test(String(b))) window.__wtPdf = b; };
        ['download', 'open', 'print'].forEach(k => { const f = d[k]; if (!f) return; d[k] = function () { try { const r = d.getBase64(keep); if (r && r.then) r.then(keep).catch(() => {}); } catch (e) {} return k === 'download' ? f.apply(d, arguments) : undefined; }; });
        return d; };
    };
    hook(); window.__wtHookT = setInterval(hook, 200);
    // mọi file dựng trên trình duyệt (pdfmake / FileSaver / blob) đều đi qua URL.createObjectURL ⇒ giữ lại bản PDF
    if (!window.__wtCou) { window.__wtCou = 1; const cou = URL.createObjectURL;
      URL.createObjectURL = function (b) { try { if (b && b.size > 1000 && (/pdf/i.test(b.type || '') || !b.type)) { const r = new FileReader(); r.onload = () => { const s = String(r.result || ''), x = s.slice(s.indexOf(',') + 1); if (!window.__wtPdf && /^JVBER/.test(x)) window.__wtPdf = x; else (window.__wtBlobs = window.__wtBlobs || []).push((b.type || '?') + ' ' + b.size); }; r.readAsDataURL(b); } } catch (e) {} return cou.apply(this, arguments); }; }
    window.__wtLog = []; const ce = console.error; console.error = function () { try { window.__wtLog.push([].map.call(arguments, String).join(' ').slice(0, 200)); } catch (e) {} return ce.apply(this, arguments); };
  }).catch(() => {});
  const nres = []; const onres = r => { if (/services\//.test(r.url())) nres.push(r.status() + ' ' + r.url().split('?')[0].split('/services/')[1]); }; pg.on('response', onres);
  const ctx = pg.context();
  const dlP = pg.waitForEvent('download', { timeout: 60000 }).catch(() => null);
  const popP = ctx.waitForEvent('page', { timeout: 60000 }).catch(() => null);
  await btn.click({ timeout: 8000 }).catch(() => {});
  let buf = null, how = '', popDone = false;
  const t0 = Date.now();
  while (!buf && Date.now() - t0 < 60000) {
    const b64 = await pg.evaluate(() => window.__wtPdf).catch(() => null);
    if (b64) { buf = Buffer.from(b64, 'base64'); how = 'pdfmake'; break; }
    const d = await Promise.race([dlP, new Promise(r => setTimeout(() => r(undefined), 700))]);
    if (d) { const f = path.join(OUT, 'tmp_' + Date.now() + '.pdf'); await d.saveAs(f); buf = fs.readFileSync(f); how = 'download'; break; }
    const pop = popDone ? undefined : await Promise.race([popP, new Promise(r => setTimeout(() => r(undefined), 10))]);
    if (pop) {
      popDone = true;
      await pop.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
      const b = await pop.evaluate(async () => { const r = await fetch(location.href); const a = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }).catch(() => null);
      let bb = b ? Buffer.from(b, 'base64') : null;
      // 13/12/2026: gói đã có kết quả ⇒ "Tải TBMT" mở TAB MỚI là trang HTML dựng thông báo trên trình duyệt (không phải file PDF)
      // ⇒ chờ tab tự tải file / dựng xong rồi lưu tab thành PDF (trước đây lấy nhầm vỏ HTML 2,8 KB ⇒ ~1/2 gói mời thầu thiếu TBMT).
      if (!bb || bb.slice(0, 4).toString() !== '%PDF') {
        const pu = pop.url();
        const dl2 = await pop.waitForEvent('download', { timeout: 15000 }).catch(() => null);
        if (dl2) { const f2 = path.join(OUT, 'tmp_' + Date.now() + '.pdf'); await dl2.saveAs(f2).catch(() => {}); try { bb = fs.readFileSync(f2); } catch (e) { bb = null; } how = 'tab mới (tải)'; }
        if (!bb || bb.slice(0, 4).toString() !== '%PDF') {   // trình xem tài liệu có nút "Tải về" ⇒ bấm để lấy file gốc (có chữ, đọc được)
          const tv = pop.locator(':is(a,button,span,div):text-is("Tải về"):visible').last();
          if (await tv.waitFor({ timeout: 15000 }).then(() => true, () => false)) {
            const dl3P = pop.waitForEvent('download', { timeout: 40000 }).catch(() => null);
            const pop2P = ctx.waitForEvent('page', { timeout: 40000 }).catch(() => null);
            await tv.click({ timeout: 8000 }).catch(() => {});
            const r3 = await Promise.race([dl3P, pop2P]);
            if (r3 && typeof r3.saveAs === 'function') { const f3 = path.join(OUT, 'tmp_' + Date.now() + '.pdf'); await r3.saveAs(f3).catch(() => {}); try { bb = fs.readFileSync(f3); how = 'tab mới · Tải về'; } catch (e) {} }
            else if (r3) { await r3.waitForLoadState('load', { timeout: 20000 }).catch(() => {});
              const b3 = await r3.evaluate(async () => { const r = await fetch(location.href); const a = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); }).catch(() => null);
              await r3.close().catch(() => {}); if (b3) { bb = Buffer.from(b3, 'base64'); how = 'tab mới · Tải về'; } }
          }
        }
        if (!bb || bb.slice(0, 4).toString() !== '%PDF') {
          await pop.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
          await pop.waitForFunction(() => (document.body.innerText || '').length > 400, null, { timeout: 15000 }).catch(() => {});
          const txt2 = await pop.evaluate(() => (document.body.innerText || '').length).catch(() => 0);
          if (txt2 > 400) { bb = await pop.pdf({ format: 'A4', printBackground: true, margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' } }).catch(() => null); how = 'in tab mới'; }
          else say('    · tab mới chưa có nội dung: ' + String(pu).slice(0, 140));
        }
      } else how = 'tab mới';
      await pop.close().catch(() => {});
      if (bb && bb.slice(0, 4).toString() === '%PDF') { buf = bb; break; }
    }
    if (d === null) break;
  }
  await pg.evaluate(() => clearInterval(window.__wtHookT)).catch(() => {});
  pg.off('response', onres);
  if (!buf) { const dbg = await pg.evaluate(() => ({ pm: !!window.pdfMake, calls: window.__wtCalls || 0, tag: (document.querySelector('[data-wtb]') || {}).outerHTML, log: (window.__wtLog || []).slice(0, 5) })).catch(() => ({})); say('    · dò "' + txt + '": pdfMake=' + dbg.pm + ' · createPdf ' + dbg.calls + ' lần · nút ' + String(dbg.tag || '').slice(0, 160) + ' · API ' + nres.slice(0, 8).join(' | ') + (dbg.log && dbg.log.length ? ' · lỗi trang: ' + dbg.log.join(' / ') : '')); }
  await closePopups(pg);
  if (!buf || buf.length < 1500 || buf.slice(0, 4).toString() !== '%PDF') { const bl = await pg.evaluate(() => (window.__wtBlobs || []).slice(0, 4).join(', ')).catch(() => ''); say(`    · "${txt}": chưa lấy được file PDF${buf ? ' (' + buf.length + ' byte, ' + how + ', đầu: ' + JSON.stringify(buf.slice(0, 40).toString('latin1')) + ')' : ''}${bl ? ' · blob khác: ' + bl : ''}`); return false; }
  const name = docName(ctx2.no, type, 'pdf', ctx2.used), f = path.join(OUT, ctx2.job.key.replace(/\W+/g, '_') + '_' + name);
  fs.writeFileSync(f, buf); ctx2.files.push({ name, file: f, sec, type });
  say(`    ⬇ ${name} ("${txt}", ${how}, ${buf.length} byte)`);
  return true;
}
/* file "Biên bản mở thầu" ở khung phải (biểu tượng PDF + nút tải, không có đuôi .pdf trong chữ): bấm thử ⇒ tải thẳng / Agent (fileId) */
async function bbmtFile(pg, c) {
  if (c.agentFiles.some(a => a.tab === 'mo') || c.files.some(f => f.sec === 'mo' && /\.pdf$/i.test(f.name))) return;
  const n = await pg.evaluate(() => {
    document.querySelectorAll('[data-wtm]').forEach(e => e.removeAttribute('data-wtm')); let k = 0;
    const C = [...document.querySelectorAll('body *')].filter(e => e.offsetParent && /^\s*Biên bản mở thầu\s*$/i.test(e.textContent || '') && !e.closest('[role=tab],[role=tablist],.ant-tabs-tab,nav'));
    const leaf = C.filter(e => !C.some(o => o !== e && e.contains(o)));
    window.__wtDbg = leaf.map(e => e.tagName + '.' + String(e.className || '').slice(0, 40) + ' < ' + (e.parentElement ? e.parentElement.tagName + '.' + String(e.parentElement.className || '').slice(0, 40) + ' [' + e.parentElement.innerHTML.replace(/\s+/g, ' ').slice(0, 220) + ']' : '')).slice(0, 6);
    leaf.forEach(e => { const box = e.closest('a,button,[role=button],li,div') || e; box.setAttribute('data-wtm', String(k++)); });
    return k;
  }).catch(() => 0);
  for (let i = n - 1; i >= 0; i--) {
    const el = pg.locator(`[data-wtm="${i}"]`); c.cap.length = 0;
    const dlP = pg.waitForEvent('download', { timeout: 12000 }).catch(() => null);
    await el.click({ timeout: 5000, force: true }).catch(() => {});
    const icon = el.locator('svg,img,i,[class*=icon]').last(); if (await icon.count()) await icon.click({ timeout: 3000, force: true }).catch(() => {});
    const d = await dlP; await closePopups(pg);
    if (d) { const name = docName(c.no, 'Biên bản mở thầu', 'pdf', c.used), f = path.join(OUT, c.job.key.replace(/\W+/g, '_') + '_' + name); await d.saveAs(f); c.files.push({ name, file: f, sec: 'mo', type: 'Biên bản mở thầu' }); say(`    ⬇ ${name} (tải thẳng)`); return; }
    const fid = c.cap[c.cap.length - 1];
    if (fid) { c.agentFiles.push({ name: 'Biên bản mở thầu.pdf', fileId: fid, tab: 'mo', type: 'Biên bản mở thầu' }); c.docs.push({ sec: 'mo', docType: 'Biên bản mở thầu', name: 'Biên bản mở thầu.pdf', agent: true }); say('    · Biên bản mở thầu — cần Agent'); return; }
  }
  const dbg = await pg.evaluate(() => window.__wtDbg || []).catch(() => []);
  say('    · Biên bản mở thầu: chưa thấy file (' + n + ' chỗ bấm) · ' + dbg.join(' || '));
}
async function clickTab(pg, text) {
  const t = pg.locator(`:is(a,button,li,span,div,[role=tab]):text-is("${text}"):visible`).last();
  if (!(await t.count())) return false;
  await t.click({ timeout: 8000 }).catch(async () => { await closePopups(pg); await t.click({ timeout: 8000, force: true }).catch(() => {}); });
  await pg.waitForTimeout(800); await closePopups(pg);   // 15/12/2026: 1500 ⇒ 800 ms (sau đó luôn chờ chữ / số liệu của tab)
  return true;
}

async function doJob(pg, job, cap) {
  const t0 = Date.now();
  say(`▶ ${job.key} · ${job.investor} · ${String(job.name).slice(0, 70)}`);
  const pk = await openPackage(pg, job.no);
  if (!pk) { await api('botDone', { hit: job.key, status: 'error', note: 'Không tìm thấy số ' + job.no + ' trên muasamcong' }); return; }
  const c = { job, no: job.no.toUpperCase().replace(/-\d+$/, ''), files: [], docs: [], agentFiles: [], cap, used: new Set() };
  const info = { url: pk.url, investor: pk.investor, bidName: pk.bidName, planNo: pk.planNo, planName: pk.planName, prov: pk.prov, posted: pk.posted, fields: {}, kqFields: {} };
  if (pk.plan) {   // Kế hoạch lựa chọn nhà thầu
    if (!(await ensureValues(pg, pk.url, 'PL\\d{8}', []))) say('    · KHLCNT chưa hiện số liệu');
    await closePopups(pg);
    info.fields = await readFields(pg);
    const F = info.fields, PK = F._pkgs || [], P0 = pkgRow(PK[0] || []); delete F._pkgs;
    info.pkgs = PK.length;
    const put = (k, v) => { if (v && !F[k]) F[k] = v; };
    put('Giá gói thầu', F['Dự toán mua sắm'] || pk.price); put('Ngày đăng tải', pk.posted || F['Thời gian đăng tải']);
    put('Chi tiết nguồn vốn', P0['Chi tiết nguồn vốn']); put('Hình thức lựa chọn nhà thầu', P0['Hình thức LCNT']); put('Phương thức lựa chọn nhà thầu', P0['Phương thức LCNT']);
    put('Loại hợp đồng', P0['Loại hợp đồng']); put('Thời gian thực hiện gói thầu', P0['Thời gian thực hiện gói thầu']);
    info.planNo = info.fields['Mã KHLCNT'] || info.planNo || c.no;
    info.planName = info.fields['Tên KHLCNT'] || info.fields['Tên dự toán mua sắm'] || info.fields['Tên dự án'] || info.planName;
    if (!(await pagePdf(pg, c, 'kh', 'Kế hoạch lựa chọn nhà thầu', /^Tải\s*(KHLCNT|KH\s*LCNT|kế hoạch)/i)) && PRINT) await printPage(pg, c, 'kh', 'Kế hoạch lựa chọn nhà thầu');
    await attachments(pg, c, 'kh', '');
    await excels(pg, c, 'kh');
  } else {
    // dữ liệu tab chỉ tải khi mở tab (gói đã có kết quả mặc định mở tab Kết quả)
    // 13/12/2026 làn "thời hạn hợp đồng" (want = ['info']): chỉ đọc ô thời gian thực hiện — không tải file, không mở tab khác (trước ~90 giây / gói).
    // Gói có kết quả mặc định mở tab Kết quả ⇒ đọc "Thời gian thực hiện hợp đồng" ngay; không có thì mới chờ trang TBMT ("… gói thầu").
    if (((c.job.info || {}).want || []).join() === 'info') {
      const durOf = F => (F || {})['Thời gian thực hiện hợp đồng'] || (F || {})['Thời gian thực hiện gói thầu'] || '';
      await clickTab(pg, 'Kết quả lựa chọn nhà thầu');
      await waitText(pg, 'Thời gian thực hiện', 20000); await pg.waitForTimeout(500);
      info.kqFields = await readFields(pg); delete info.kqFields._pkgs;
      if (!durOf(info.kqFields)) {
        if (await ensureValues(pg, pk.url, 'IB\\d{8}', ['Thông báo mời thầu', 'Thông tin chung'])) { info.fields = await readFields(pg); delete info.fields._pkgs; }
      }
      const d = await api('botDone', { hit: job.key, status: 'nofile', note: 'chỉ đọc thời hạn hợp đồng', info: JSON.stringify(info), docs: '[]' });
      say(`  ✓ ${job.no}: thời hạn · ${durOf(info.kqFields) || durOf(info.fields) || '(chưa thấy)'} · ${Math.round((Date.now() - t0) / 1000)} giây${d.ok === false ? ' · lỗi ' + (d.error || '') : ''}`);
      return;
    }
    if (!(await ensureValues(pg, pk.url, 'IB\\d{8}', ['Thông báo mời thầu', 'Thông tin chung'], !wants(c, 'tbmt', 'hsmt')))) say('    · Thông tin chung chưa hiện số TBMT');   // 20/12/2026: gói chỉ cần biên bản mở thầu cũng chỉ chờ 1 lần (đo 13–20/12: 71% gói tải bù mất ~85 giây chờ ô này rồi vẫn không có)
    await pg.waitForTimeout(400); await closePopups(pg);
    info.fields = await readFields(pg); delete info.fields._pkgs;
    const put = (k, v) => { if (v && !info.fields[k]) info.fields[k] = v; };
    put('Ngày đăng tải', pk.posted); put('Thời điểm đóng thầu', pk.close);
    if (!info.planNo) info.planNo = info.fields['Mã KHLCNT'] || '';
    await dbgBtns(pg, 'TBMT');
    if (!(await pagePdf(pg, c, 'tbmt', 'Thông báo mời thầu', /^Tải\s*(TBMT|thông báo)/i)) && PRINT) await printPage(pg, c, 'tbmt', 'Thông báo mời thầu');
    await attachments(pg, c, 'tbmt', '');
    if (wants(c, 'hsmt') && await clickTab(pg, 'Hồ sơ mời thầu')) {   // bảng chương HSMT tải chậm ⇒ chờ tới khi có tên file trong bảng
      await pg.waitForFunction(() => [...document.querySelectorAll('td')].some(td => td.offsetParent && /\.(pdf|docx?|xlsx?|zip|rar)\s*$/i.test(td.innerText)), null, { timeout: 20000 }).catch(() => say('    · tab HSMT chưa hiện file'));
      await attachments(pg, c, 'tbmt', 'HSMT');
    }
    // Biên bản mở thầu (người dùng 18/11/2026): PDF biên bản + Excel "Nhà thầu tham dự" ⇒ thư mục "Biên bản mở thầu", tên file có số nhà thầu
    if (wants(c, 'mo') && await clickTab(pg, 'Biên bản mở thầu')) {
      await waitText(pg, 'Tổng số nhà thầu|Thông tin nhà thầu|Xuất Excel', 25000); await pg.waitForTimeout(600); await closePopups(pg);
      info.moFields = await readFields(pg); delete info.moFields._pkgs;
      const nT = parseInt(String(info.moFields['Tổng số nhà thầu tham dự'] || '').replace(/\D/g, ''), 10);
      if (!(await pagePdf(pg, c, 'mo', 'Biên bản mở thầu', /^Tải\s*(biên bản|BBMT)/i))) { await attachments(pg, c, 'mo', ''); await bbmtFile(pg, c); }
      await excels(pg, c, 'mo', (nT ? nT + ' ' : '') + 'Nhà thầu tham dự');
    }
    if (await clickTab(pg, 'Kết quả lựa chọn nhà thầu')) {
      await waitText(pg, 'Xuất Excel|Quyết định phê duyệt|Nhà thầu trúng', 25000); await pg.waitForTimeout(600); await closePopups(pg);
      info.kqFields = await readFields(pg); delete info.kqFields._pkgs;
      await dbgBtns(pg, 'KQ');
      if (!(await pagePdf(pg, c, 'kq', 'Kết quả lựa chọn nhà thầu', /^Tải\s*(KQLCNT|KQ\s*LCNT|kết quả)/i)) && PRINT) await printPage(pg, c, 'kq', 'Kết quả lựa chọn nhà thầu');
      await attachments(pg, c, 'kq', '');
      await excels(pg, c, 'kq');
    }
    // 13/12/2026: gói ÍT nhà thầu ⇒ trang Kết quả KHÔNG có nút xuất "Danh sách nhà thầu" (rà 12/2026: ~1/2 gói có kết quả thiếu danh sách này);
    // danh sách nằm ở tab Biên bản mở thầu ("n Nhà thầu tham dự") ⇒ chọn tải nhà thầu mà chưa có file ⇒ lấy bù từ tab đó (chỉ file Excel).
    if (wants(c, 'nt') && !wants(c, 'mo') && !c.files.some(f => /^Danh sách nhà thầu|Nhà thầu tham dự/.test(f.type)) && await clickTab(pg, 'Biên bản mở thầu')) {
      await waitText(pg, 'Tổng số nhà thầu|Thông tin nhà thầu|Xuất Excel', 20000); await pg.waitForTimeout(600); await closePopups(pg);
      const mf = await readFields(pg); const nT = parseInt(String(mf['Tổng số nhà thầu tham dự'] || '').replace(/\D/g, ''), 10);
      if (!info.moFields || !Object.keys(info.moFields).length) { info.moFields = mf; delete info.moFields._pkgs; }
      c.forceMo = 1; await excels(pg, c, 'mo', (nT ? nT + ' ' : '') + 'Nhà thầu tham dự'); c.forceMo = 0;
    }
  }
  // 05/12/2026: trang "kết quả nhập ngoài hệ thống" chỉ có 1 trang = kết quả ⇒ tài liệu đọc ở phần TBMT thực ra là của kết quả
  if (/type=es-bide-contractor-input-result-other/.test(pk.url)) {
    const kqT = t => /^Quyết định phê duyệt/.test(t) ? 'Quyết định phê duyệt KQLCNT' : t;
    [c.files, c.agentFiles, c.docs].forEach(L => L.forEach(x => { if (x.sec === 'tbmt' || x.tab === 'tbmt') { if (x.sec) x.sec = 'kq'; if (x.tab) x.tab = 'kq'; if (x.type) x.type = kqT(x.type); if (x.docType) x.docType = kqT(x.docType); } }));
    if (!Object.keys(info.kqFields || {}).length) info.kqFields = info.fields;
  }
  let up = 0;
  for (const f of c.files) {
    const ext = extOf(f.name);
    const r = await api('botFile', { hit: job.key, name: f.name, kind: f.type, sec: f.sec, planNo: info.planNo, investor: pk.investor, bidName: pk.bidName, mime: MIME[ext] || 'application/octet-stream', b64: fs.readFileSync(f.file).toString('base64') });
    if (r.ok) { up++; c.docs.push({ sec: f.sec, docType: f.type, name: r.name || f.name, url: r.url }); }
    else say('    ! gửi file lỗi: ' + (r.error || ''));
  }
  info.agentFiles = c.agentFiles;
  const ag = c.agentFiles.length;
  const d = await api('botDone', { hit: job.key, status: up ? 'done' : 'nofile', note: up + ' file' + (ag ? ' · ' + ag + ' file cần Agent' : '') + (c.miss ? ' · ' + c.miss + ' file Excel chưa xuất được (bấm Tải lại)' : ''), info: JSON.stringify(info), docs: JSON.stringify(c.docs) });
  say(`  ✓ ${job.no}: ${up} file${ag ? ' + ' + ag + ' cần Agent' : ''} · tổng hợp ${d.sum || 0} dòng · ${Math.round((Date.now() - t0) / 1000)} giây`);
}

const b = await chromium.launch(process.env.WT_CHANNEL ? { channel: process.env.WT_CHANNEL } : {});
const ctx = await b.newContext({ locale: 'vi-VN', acceptDownloads: true, viewport: { width: 1440, height: 900 }, userAgent: UA });
let total = 0;
// 21/11/2026: ô tìm kiếm trang chủ tự gắn bộ lọc caseKHKQ ≠ 1 ⇒ gói đăng KH + KQ cùng lúc (Chỉ định thầu rút gọn, Mua sắm trực tiếp…) không bao giờ hiện
// ⇒ bỏ bộ lọc này trong yêu cầu tìm kiếm (giữ nguyên mã reCAPTCHA của trang). Đã thử: IB2600578840 (CĐTRG, BV TWQĐ 108) tìm thấy + mở đủ tab.
async function dropCaseKHKQ(pg) {
  await pg.route(/smart\/search/, async route => {
    let body = route.request().postData() || '';
    const all = FLT.get(pg) === 'all';
    try { const j = JSON.parse(body); (Array.isArray(j) ? j : [j]).forEach(q => (q.query || []).forEach(x => { x.filters = all ? [] : (x.filters || []).filter(f => f.fieldName !== 'caseKHKQ'); })); body = JSON.stringify(j); } catch (e) {}
    await route.continue({ postData: body });
  });
}
/* 20/12/2026 — XIN VIỆC THEO LÔ: trước đây mỗi tab xin 1 gói / lần ⇒ 52% thời gian của tab là chờ máy chủ trả việc (đo 13–20/12, 395 gói).
   Nay cả bot dùng chung 1 hàng đệm: hết thì xin 1 lô (gấp đôi số tab, ≤ 10); gần hết giờ chỉ xin từng gói; gói thừa lúc dừng ⇒ trả lại (botDone status=release). */
const BUF = []; let fetching = null, drained = false, nextBusy = 0, nppN = 0;
async function takeJob() {
  for (;;) {
    if (BUF.length) return BUF.shift();
    if (drained) return null;
    if (!fetching) fetching = (async () => {
      const left = MIN * 60e3 - (Date.now() - T0), n = DRY ? 1 : (left > 9 * 60e3 ? Math.min(10, PAR * 2) : 1), t = Date.now();
      const q = await api('botNext', { n, lane: process.env.WT_LANE || '' });   // 13/12/2026: WT_LANE=info ⇒ chỉ gói cần đọc trang (thời hạn hợp đồng)
      // 29/11/2026: máy chủ bận (khoá ghi đang giữ) ≠ hết việc ⇒ chờ rồi hỏi lại (tối đa 9 lần liền = 3 phút; bước tự đặt tải của máy chủ giữ khoá 0,5–2 phút mỗi 30 phút)
      if (q.ok && q.busy && nextBusy < 9) { nextBusy++; say('  · máy chủ bận — chờ 20 giây'); await new Promise(r => setTimeout(r, 20000)); return; }
      nextBusy = 0;
      if (!q.ok || !q.jobs || !q.jobs.length) { drained = true; return; }
      if (!DRY) say(`  · nhận ${q.jobs.length} gói · máy chủ trả sau ${Math.round((Date.now() - t) / 100) / 10} giây${q.ms != null ? ' (xử lý ' + q.ms + ' ms)' : ''}${q.left != null ? ' · còn ' + q.left : ''}`);
      BUF.push(...q.jobs);
    })().finally(() => { fetching = null; });
    await fetching;
  }
}
async function worker() {
  const pg = await ctx.newPage(), cap = [];
  await dropCaseKHKQ(pg);
  await pg.route(/^https?:\/\/(localhost|127\.0\.0\.1):1234\//, async route => {
    const m = route.request().url().match(/fileId=([\w-]+)/); if (m) cap.push(m[1]);
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });   // bot tự gọi Agent (nếu có) ⇒ trang không tải lần 2
  });
  for (;;) {
    if (total >= N || Date.now() - T0 > MIN * 60e3) break;
    const job = await takeJob();
    if (!job) break;
    total++;
    if (typeof (job.info || {}).pri === 'number' && job.info.pri < 0) nppN++;   // gói ưu tiên (NPP đang dự / gói được tích theo dõi) ⇒ workflow gọi báo cáo NPP ngay
    try { await doJob(pg, job, cap); }
    catch (e) {
      say('  ✗ ' + job.no + ': ' + e.message.split('\n')[0]);
      await pg.screenshot({ path: path.join(OUT, job.no + '_loi.png') }).catch(() => {});
      await api('botDone', { hit: job.key, status: 'error', note: e.message.split('\n')[0].slice(0, 300) });
    }
  }
  await pg.close();
}
await Promise.all(Array.from({ length: PAR }, (_, i) => new Promise(r => setTimeout(r, i * 4000)).then(worker)));   // lệch nhau 4 giây — không tranh mã reCAPTCHA
if (BUF.length && !DRY) {   // gói đã nhận theo lô mà chưa kịp làm ⇒ trả lại hàng chờ (không tính 1 lần thử)
  const r = await api('botDone', { status: 'release', hit: BUF.flatMap(j => [j.key].concat(j.sib || [])).filter((k, i, a) => a.indexOf(k) === i).join(',') });
  say(`  · trả lại ${BUF.length} gói chưa làm` + (r && r.released != null ? ` (${r.released} dòng)` : ''));
}
await b.close();
say(`Xong: ${total} gói.`);
// 29/11/2026: workflow chỉ gọi lượt kế / báo cáo NPP khi lượt này thật sự lấy được gói (trước đây "0 gói" vẫn gọi lại mãi)
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `got=${total}\nnpp=${nppN}\n`);
