// Môi trường Apps Script giả lập (Sheet, Cache, Properties, HtmlService…): nạp ĐỦ mã .gs của 1 backend vào vm — dùng chung cho leave_test.mjs, report_test.mjs, join_test.mjs.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import crypto from 'node:crypto';
export const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '../..');
const NOW = '2026-12-25T02:00:00Z';                                    // 9:00 thứ Sáu 25/12/2026 giờ VN
export function ctx(dir) {
  const RD = Date; class D extends RD { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return new RD(NOW).getTime(); } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } }
  class Rng { constructor(s, r, c, h = 1, w = 1) { Object.assign(this, { s, r, c, h, w }); }
    getValues() { return Array.from({ length: this.h }, (_, i) => Array.from({ length: this.w }, (_, j) => (this.s.d[this.r + i] || [])[this.c + j] ?? '')); } getValue() { return this.getValues()[0][0]; }
    setValues(v) { if (v.length !== this.h || v[0].length !== this.w) throw new Error('kích thước không khớp'); v.forEach((row, i) => { const R = this.s.d[this.r + i] = this.s.d[this.r + i] || []; row.forEach((x, j) => { const at = (this.s.f[this.r + i] || [])[this.c + j] === '@'; let m;
      if (!at && typeof x === 'string' && (m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(x))) x = new RD(+m[3], m[1] - 1, +m[2]); R[this.c + j] = x; }); }); return this; }
    setValue(v) { return new Rng(this.s, this.r, this.c).setValues([[v]]) && this; }
    clearContent() { return this.setValues(Array.from({ length: this.h }, () => Array(this.w).fill(''))); }
    setNumberFormat(f) { for (let i = 0; i < this.h; i++) for (let j = 0; j < this.w; j++) (this.s.f[this.r + i] = this.s.f[this.r + i] || [])[this.c + j] = f; return this; } }
  for (const k of ['setFontWeight', 'setFontSize', 'setFontColor', 'setBackground', 'setBackgrounds', 'setWrap', 'setDataValidation', 'setVerticalAlignment', 'createFilter']) Rng.prototype[k] = function () { return this; };
  class Sh { constructor(nm) { this.nm = nm; this.d = []; this.f = []; this.mr = 1000; this.mc = 26; } getName() { return this.nm; } getMaxRows() { return this.mr; } getMaxColumns() { return this.mc; } insertColumnsAfter(_, k) { this.mc += k; } insertRowsAfter(_, k) { this.mr += k; }
    getLastRow() { for (let i = this.d.length - 1; i > 0; i--) if ((this.d[i] || []).some(x => x !== '' && x != null)) return i; return 0; } getRange(r, c, h, w) { return new Rng(this, r, c, h, w); } setFrozenRows() {} setFrozenColumns() {} hideColumns() {} setRowHeight() {} getFilter() { return null; } getSheetId() { return 1; } getLastColumn() { return this.mc; } deleteRow(r) { this.d.splice(r, 1); } setColumnWidth() {} }
  const book = { sh: [], getId: () => 'ID_GIA_LAP_12345678', getSheets() { return this.sh; }, getSheetByName(x) { return this.sh.find(s => s.nm === x) || null; }, insertSheet(x) { const s = new Sh(x); this.sh.push(s); return s; } };
  const cache = {}, props = {}, vn = d => new RD(d.getTime() + 7 * 36e5).toISOString(), any = () => new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => '' : any(), apply: () => any() });
  const lock = { tryLock: () => true, waitLock() {}, releaseLock() {} };
  const c = vm.createContext({ console, Date: D, book,
    SpreadsheetApp: { flush() {}, openById: () => book, getActiveSpreadsheet: () => book, CopyPasteType: {} }, LockService: { getScriptLock: () => lock, getDocumentLock: () => lock },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, removeAll() {}, getAll: () => ({}), putAll() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => props }) },
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh', getActiveUser: any, getEffectiveUser: any },
    Utilities: { formatDate: (d, tz, f) => { const s = vn(d); if (f === 'u') return String(new RD(s).getUTCDay() || 7); if (f === 'H' || f === 'm') return String(+s.slice(f === 'H' ? 11 : 14, f === 'H' ? 13 : 16)); if (f === 'M' || f === 'd') return String(+(f === 'M' ? s.slice(5, 7) : s.slice(8, 10))); return f.replace(/yyyy/g, s.slice(0, 4)).replace(/yy/g, s.slice(2, 4)).replace(/MM/g, s.slice(5, 7)).replace(/dd/g, s.slice(8, 10)).replace(/HH/g, s.slice(11, 13)).replace(/mm/g, s.slice(14, 16)).replace(/ss/g, s.slice(17, 19)); }, parseDate: x => new D(x.slice(0, 10) + 'T00:00:00+07:00'), sleep() {}, getUuid: () => crypto.randomUUID(), base64Encode: () => 'b64', DigestAlgorithm: { MD5: 'md5' }, computeDigest: (a, t) => [...crypto.createHash('md5').update(String(t), 'utf8').digest()], base64EncodeWebSafe: b => Buffer.from(b).toString('base64url') },
    HtmlService: { createHtmlOutput: h => ({ getBlob: () => ({ getAs: () => ({ html: h, n: '', setName(x) { this.n = x; return this; }, getName() { return this.n; }, getBytes: () => [] }) }) }) },
    ContentService: { createTextOutput: t => ({ t, setMimeType() { return this; } }), MimeType: {} }, DriveApp: any(), MailApp: any(), GmailApp: any(), UrlFetchApp: any(), ScriptApp: any(), Logger: any() });
  for (const f of fs.readdirSync(path.join(ROOT, 'backends', dir)).filter(x => x.endsWith('.gs'))) vm.runInContext(fs.readFileSync(path.join(ROOT, 'backends', dir, f), 'utf8'), c, { filename: f });
  return { c, book, run: s => vm.runInContext(s, c) };
}
