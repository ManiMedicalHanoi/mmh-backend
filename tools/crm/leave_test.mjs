// Thử Nghỉ phép (MMH_Leave.gs) + kiểm ngày trống (MMH_DayGap.gs) + mục Nghỉ phép trong báo cáo tuần — nạp ĐỦ mã của từng backend CRM VN, giả lập Google Sheet.
// Chạy: node tools/crm/leave_test.mjs   (dữ liệu bịa; không gọi mạng). Sheet giả tự đổi chữ "25/12/2026" thành ngày ở ô KHÔNG định dạng '@' (như Sheet thật).
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import crypto from 'node:crypto';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../..');
const NOW = '2026-12-25T02:00:00Z';                                    // 9:00 thứ Sáu 25/12/2026 giờ VN
let fail = 0, n = 0;
const ok = (c, t, x) => { n++; if (!c) { fail++; console.log('  ✗ ' + t, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

function ctx(dir) {
  const RD = Date; class D extends RD { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return new RD(NOW).getTime(); } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
  class Rng { constructor(s, r, c, h = 1, w = 1) { Object.assign(this, { s, r, c, h, w }); }
    getValues() { return Array.from({ length: this.h }, (_, i) => Array.from({ length: this.w }, (_, j) => (this.s.d[this.r + i] || [])[this.c + j] ?? '')); } getValue() { return this.getValues()[0][0]; }
    setValues(v) { if (v.length !== this.h || v[0].length !== this.w) throw new Error('kích thước không khớp'); v.forEach((row, i) => { const R = this.s.d[this.r + i] = this.s.d[this.r + i] || []; row.forEach((x, j) => { const at = (this.s.f[this.r + i] || [])[this.c + j] === '@'; let m;
      if (!at && typeof x === 'string' && (m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(x))) x = new RD(+m[3], m[1] - 1, +m[2]); R[this.c + j] = x; }); }); return this; }
    setValue(v) { return new Rng(this.s, this.r, this.c).setValues([[v]]) && this; }
    setNumberFormat(f) { for (let i = 0; i < this.h; i++) for (let j = 0; j < this.w; j++) (this.s.f[this.r + i] = this.s.f[this.r + i] || [])[this.c + j] = f; return this; } }
  for (const k of ['setFontWeight', 'setFontSize', 'setFontColor', 'setBackground', 'setWrap']) Rng.prototype[k] = function () { return this; };
  class Sh { constructor(nm) { this.nm = nm; this.d = []; this.f = []; this.mr = 1000; } getName() { return this.nm; } getMaxRows() { return this.mr; } getMaxColumns() { return 26; } insertRowsAfter(_, k) { this.mr += k; }
    getLastRow() { for (let i = this.d.length - 1; i > 0; i--) if ((this.d[i] || []).some(x => x !== '' && x != null)) return i; return 0; } getRange(r, c, h, w) { return new Rng(this, r, c, h, w); } setFrozenRows() {} setColumnWidth() {} }
  const book = { sh: [], getId: () => 'ID_GIA_LAP_12345678', getSheets() { return this.sh; }, getSheetByName(x) { return this.sh.find(s => s.nm === x) || null; }, insertSheet(x) { const s = new Sh(x); this.sh.push(s); return s; } };
  const cache = {}, props = {}, vn = d => new RD(d.getTime() + 7 * 36e5).toISOString(), any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => '' : any(), apply: () => any() });
  const lock = { tryLock: () => true, waitLock() {}, releaseLock() {} };
  const c = vm.createContext({ console, Date: D, book,
    SpreadsheetApp: { flush() {}, openById: () => book, getActiveSpreadsheet: () => book, CopyPasteType: {} }, LockService: { getScriptLock: () => lock, getDocumentLock: () => lock },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, removeAll() {}, getAll: () => ({}), putAll() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => props }) },
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh', getActiveUser: any, getEffectiveUser: any },
    Utilities: { formatDate: (d, tz, f) => { const s = vn(d); return f.replace(/yyyy/g, s.slice(0, 4)).replace(/MM/g, s.slice(5, 7)).replace(/dd/g, s.slice(8, 10)).replace(/HH/g, s.slice(11, 13)).replace(/mm/g, s.slice(14, 16)).replace(/ss/g, s.slice(17, 19)); }, sleep() {}, getUuid: () => crypto.randomUUID(), base64Encode: () => 'b64', DigestAlgorithm: {}, computeDigest: () => [1], base64EncodeWebSafe: () => 'x' },
    HtmlService: { createHtmlOutput: h => ({ getBlob: () => ({ getAs: () => ({ html: h, n: '', setName(x) { this.n = x; return this; }, getName() { return this.n; }, getBytes: () => [] }) }) }) },
    ContentService: { createTextOutput: t => ({ t, setMimeType() { return this; } }), MimeType: {} }, DriveApp: any(), MailApp: any(), GmailApp: any(), UrlFetchApp: any(), ScriptApp: any(), Logger: any() });
  for (const f of fs.readdirSync(path.join(ROOT, 'backends', dir)).filter(x => x.endsWith('.gs'))) vm.runInContext(fs.readFileSync(path.join(ROOT, 'backends', dir, f), 'utf8'), c, { filename: f });
  return { c, book, run: s => vm.runInContext(s, c) };
}

for (const [dir, me, other] of [['crm-dental', 'Phuong', 'Vinh'], ['crm-surgical', 'Khang', 'Viet Ha'], ['crm-eyeless', 'Khang', 'Viet Ha']]) {
  console.log(dir);
  const { c, book, run } = ctx(dir);
  Object.assign(c, { ME: { pic: me, level: 'pic', admin: false }, WK: [], TRIPS: [], MAILS: [] });
  run(`tfWho_ = function(){ return ME; }; ss = function(){ return book; }; ssReal_ = ss; readTab = function(k){ return k === 'weekly' ? WK : []; }; stRead_ = function(){ return { keys:[] }; };
       tfTrips = function(){ return { trips:TRIPS }; }; mmhMail_ = function(o){ MAILS.push(o); }; savePdfToDrive_ = function(){ return { ok:true }; }; rplAdd_ = rpMark_ = logAct = function(){}; phcDetect_ = function(){ return { n:0, chains:[] }; }; phcHtml_ = function(){ return ''; };`);
  const J = x => JSON.parse(JSON.stringify(x));
  const lv = (a, p) => { run('_LV = null'); return J(c.lvRoute_(a, p || {})); };
  const gaps = (from, to) => { run('_LV = null'); return J(c.dgGaps_(me, from, to)); };
  // ── chưa có gì: chỉ đọc không tạo sheet
  let r = lv('lvList'); ok(r.ok && !r.items.length && !book.getSheetByName('NGHỈ PHÉP'), 'lvList khi chưa có sheet không tạo sheet', r);
  ok(r.work.includes('2026-12-25') && !r.work.includes('2026-12-26') && !r.work.includes('2027-01-01') && r.work.includes('2027-01-09') && r.boss === false, 'lịch làm việc MMH (T7 26/12 nghỉ, 01/01 nghỉ, T7 09/01 đi làm)', r.work.slice(38, 60));
  ok(gaps('2026-12-28', '2027-01-03').join() === '2026-12-28,2026-12-29,2026-12-30,2026-12-31', 'tuần sau trống 4 ngày làm việc', gaps('2026-12-28', '2027-01-03'));
  // ── thêm
  r = lv('lvSave', { from: '2026-12-29', to: '2027-01-05', note: 'Về quê <b>' }); ok(r.ok && r.item.wd.length === 5 && r.item.pic === me, 'thêm nghỉ 29/12 – 05/01 (5 ngày làm việc)', r);
  const id = r.item.id; ok(lv('lvList').items[0].from === '2026-12-29' && lv('lvList').items[0].to === '2027-01-05', 'đọc lại đúng ngày (05/01 không bị đảo thành 01/05)', lv('lvList').items);
  ok(gaps('2026-12-28', '2027-01-03').join() === '2026-12-28', 'ngày nghỉ được tính là đã có kế hoạch, còn 28/12', gaps('2026-12-28', '2027-01-03'));
  r = lv('lvSave', { from: '2026-12-29', to: '2027-01-05' }); ok(r.ok && r.same, 'gửi lại y hệt ⇒ không thêm dòng trùng', r);
  r = lv('lvSave', { from: '2027-01-04', to: '2027-01-08' }); ok(!r.ok && r.code === 'OVERLAP', 'trùng ngày ⇒ từ chối', r);
  for (const [a, b, t] of [['2026-12-26', '2026-12-27', 'chỉ có T7 nghỉ + CN'], ['2026-12-30', '2026-12-29', 'ngày cuối trước ngày đầu'], ['2026-02-30', '', 'ngày không có thật'], ['', '', 'trống'], ['2027-01-11', '2028-01-11', 'quá dài']]) { r = lv('lvSave', { from: a, to: b }); ok(!r.ok && r.code === 'INPUT', 'từ chối: ' + t, r); }
  // ── quyền
  r = lv('lvSave', { forPic: other, from: '2027-01-11', to: '2027-01-11' }); ok(!r.ok && r.code === 'DENY', 'sales không nhập cho người khác', r);
  c.ME = { pic: 'Tuyen', level: 'hod', admin: false }; r = lv('lvSave', { forPic: other, from: '2027-01-11', to: '2027-01-11' }); ok(r.ok && r.item.pic === other, 'quản lý nhập thay được', r); const id2 = r.item.id;
  ok(lv('lvList').items.length === 2, 'quản lý thấy cả nhóm'); c.ME = { pic: me, level: 'pic' }; ok(lv('lvList').items.length === 1, 'sales chỉ thấy của mình');
  r = lv('lvDel', { id: id2 }); ok(!r.ok && r.code === 'DENY', 'sales không xoá của người khác', r);
  c.ME = { err: 'hết hạn' }; ok(lv('lvList').code === 'AUTH' && lv('lvSave', { from: '2027-01-12' }).code === 'AUTH', 'không có phiên ⇒ từ chối'); c.ME = { pic: me, level: 'pic' };
  // ── sửa
  r = lv('lvSave', { id, was: '2026-12-01|2026-12-02', from: '2026-12-29', to: '2026-12-31' }); ok(!r.ok && r.code === 'STALE', 'đã đổi ở nơi khác ⇒ STALE', r);
  r = lv('lvSave', { id, was: '2026-12-29|2027-01-05', from: '2026-12-28', to: '2026-12-31', note: 'Đổi' }); ok(r.ok && r.item.id === id && lv('lvList').items.length === 1, 'sửa tại chỗ', r);
  ok(!gaps('2026-12-28', '2027-01-03').length, 'nghỉ cả tuần sau ⇒ không còn ngày trống');
  // ── gửi báo cáo tuần thật qua sendWeeklyReport
  const U = J(c.whoAmI({ pic: me })); const send = (from, to) => { run('_LV = null'); c.MAILS.length = 0; return J(c.sendWeeklyReport(U, { from, to, option: 'team' })); };
  const gate = dir !== 'crm-eyeless';
  c.WK = ['21', '22', '23'].map((d, i) => ({ _row: 7 + i, pic: me, account: 'BV Thử/Hospital/Hà Nội', typeTask: 'Visiting', typeAction: 'Visiting', start: '2026-12-' + d, finish: '2026-12-' + d, status: 'Completed', result: 'x' }));
  r = send('2026-12-21', '2026-12-27'); if (gate) ok(!r.ok && r.code === 'DAY_GAPS' && r.cur.join() === '2026-12-24,2026-12-25' && !r.next.length && /Nghỉ phép/.test(r.error), 'còn 24, 25/12 trống ⇒ chưa gửi, câu báo có nhắc Nghỉ phép', r);
  r = lv('lvSave', { from: '2026-12-24', to: '2026-12-25', note: 'Việc gia đình' }); ok(r.ok, 'thêm nghỉ 24 – 25/12', r);
  r = send('2026-12-21', '2026-12-27'); ok(r.ok && c.MAILS.length === 1, 'đủ ngày nhờ nghỉ phép ⇒ gửi được', r);
  const h = (c.MAILS[0] || {}).htmlBody || '', heads = [...h.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)].map(x => x[1]);
  ok(heads.length === 6 && /^③ Tuần này — Nghỉ phép/.test(heads[2]) && /^⑥ Tuần sau — Nghỉ phép/.test(heads[5]), 'email có mục ③ và ⑥ Nghỉ phép', heads);
  ok(/T5 24\/12 – T6 25\/12/.test(h) && /T2 28\/12 – T5 31\/12/.test(h) && /Việc gia đình/.test(h), 'email ghi đúng ngày + ghi chú'); ok(c.MAILS[0].attachments[0].html.includes('Tuần sau — Nghỉ phép'), 'PDF đính kèm có mục Nghỉ phép');
  if (process.env.OUT) fs.writeFileSync(path.join(process.env.OUT, dir + '-email.html'), '<meta charset="utf-8">' + h);
  const pdf = c.buildCombinedReportHtml({ pic: me }, '2026-12-21', '2026-12-27', [], '2026-12-28', '2027-01-03', [], [], []); ok((pdf.match(/Nghỉ phép \/ Leave/g) || []).length === 2 && pdf.includes('⑥ '), 'PDF tải về có 2 mục Nghỉ phép');
  // ── đợt vắt qua 2 tuần: mỗi tuần chỉ ghi phần của tuần đó
  ok(J(c.lvFor_(me, '2026-12-30', '2027-01-03')).map(x => x.from + x.to + x.days).join() === '2026-12-302026-12-312', 'cắt đúng khoảng tuần', J(c.lvFor_(me, '2026-12-30', '2027-01-03')));
  // ── bỏ nghỉ
  r = lv('lvDel', { id, was: '2026-12-28|2026-12-31' }); ok(r.ok && gaps('2026-12-28', '2027-01-03').length === 4, 'bỏ nghỉ ⇒ ngày lại trống', r); r = lv('lvDel', { id }); ok(r.ok && r.gone, 'bỏ 2 lần không lỗi', r);
  ok(book.getSheetByName('NGHỈ PHÉP').getLastRow() === 6, 'không xoá dòng trên Sheet', book.getSheetByName('NGHỈ PHÉP').d.slice(3));
  // ── không có nghỉ phép: email y như cũ (4 mục ①–④)
  lv('lvDel', { id: lv('lvList').items[0].id }); c.WK = ['21', '22', '23', '24', '25', '28', '29', '30', '31'].map((d, i) => ({ ...c.WK[0], _row: 7 + i, start: '2026-12-' + d, finish: '2026-12-' + d }));
  r = send('2026-12-21', '2026-12-27'); const h0 = [...(c.MAILS[0] || { htmlBody: '' }).htmlBody.matchAll(/<h3[^>]*>(.)/g)].map(x => x[1]).join(''); ok(r.ok && h0 === '①②③④', 'không nghỉ phép ⇒ báo cáo giữ 4 mục như cũ', [r, h0]);
  // ── dòng gõ tay trên Sheet (ô ngày kiểu Date)
  const sh = book.getSheetByName('NGHỈ PHÉP'); sh.d[7] = []; sh.d[7][2] = me; sh.d[7][3] = new c.Date(2027, 0, 4); ok(lv('lvList').items.some(x => x.from === '2027-01-04' && x.id === 'R7'), 'nhận dòng gõ tay trên Sheet', lv('lvList').items);
  // ── qua router thật (doGet), chống ghi trùng theo rid
  const go = p => { run('_LV = null'); const t = c.handle({ parameter: { pic: me, callback: 'cb', ...p } }, 'GET').t; return JSON.parse(t.slice(3, -2)); };
  run('ordX_ = crmMigrateMaybe_ = function(){}; if (typeof tmBegin_ === "function") tmBegin_ = function(){ return null; };');
  r = go({ action: 'lvSave', from: '2027-01-12', to: '2027-01-12', rid: 'rid-1' }); const r2 = go({ action: 'lvSave', from: '2027-01-12', to: '2027-01-12', rid: 'rid-1' });
  ok(r.ok && r2.ok && r2.item.id === r.item.id && go({ action: 'lvList' }).items.filter(x => x.from === '2027-01-12').length === 1, 'router nhận lệnh, cùng rid không ghi 2 lần', [r, r2]);
  if (c.vbData_) { r = J(c.vbData_({ key: '12345678' })); ok(r.lv && r.lv.length && !('note' in r.lv[0]), 'dữ liệu cho bot không có lý do nghỉ', r.lv || r); }
}
console.log(fail ? `HỎNG ${fail}/${n}` : `Đạt ${n}/${n}`); process.exit(fail ? 1 : 0);
