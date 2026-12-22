// Giả lập Google (Sheets · Properties · Cache · Lock · Script) để chạy RH_KeyAcc.gs ngoài Apps Script (22/12/2026).
// makeCtx({ books: {idFile: {tab: [[…]]}} }) ⇒ { call(action, p), run(js), book(id) }
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), '../../backends/training/');

export function makeCtx({ books = {}, now = null } = {}) {
  const calls = { read: 0, write: 0 }, props = {}, cache = {}, B = {}; let seq = 0;
  class Range {
    constructor(sh, r, c, n, m) { Object.assign(this, { sh, r, c, n: n || 1, m: m || 1 }); if (this.n < 1 || this.m < 1) throw new Error('Số hàng / cột phải ≥ 1'); }
    getValues() { calls.read++; const o = []; for (let i = 0; i < this.n; i++) { const row = this.sh.d[this.r - 1 + i] || []; o.push(Array.from({ length: this.m }, (_, j) => row[this.c - 1 + j] ?? '')); } return o; }
    getValue() { return this.getValues()[0][0]; }
    setValues(v) { calls.write++; if (v.length !== this.n || v.some(x => x.length !== this.m)) throw new Error('Kích thước dữ liệu không khớp vùng ghi ' + v.length + '×' + (v[0] || []).length + ' ≠ ' + this.n + '×' + this.m);
      if (this.r + this.n - 1 > this.sh.mr || this.c + this.m - 1 > this.sh.mc) throw new Error('Vùng ghi vượt kích thước sheet');
      v.forEach((row, i) => { const R = this.sh.d[this.r - 1 + i] = this.sh.d[this.r - 1 + i] || []; row.forEach((x, j) => { if (typeof x === 'string' && x[0] === "'") x = x.slice(1); if (typeof x === 'string' && x.length > 50000) throw new Error('Ô quá 50.000 ký tự'); R[this.c - 1 + j] = x; }); }); return this; }
    setValue(v) { const r = new Range(this.sh, this.r, this.c); return r.setValues([[v]]); }
    createFilter() { if (this.sh.f) throw new Error('Sheet đã có bộ lọc'); this.sh.f = 1; return {}; }
  }
  for (const k of ['setFontWeight', 'setBackground', 'setFontColor', 'setWrap', 'setVerticalAlignment', 'setHorizontalAlignment', 'setFontFamily', 'setFontSize', 'setNumberFormat', 'setDataValidation']) Range.prototype[k] = function () { return this; };
  class Sheet {
    constructor(n, d) { this.n = n; this.d = d || []; this.mr = Math.max(1000, this.d.length); this.mc = Math.max(26, ...this.d.slice(0, 5).map(r => r.length)); }
    getName() { return this.n; } setName(n) { this.n = n; return this; }
    getLastRow() { for (let i = this.d.length; i > 0; i--) if ((this.d[i - 1] || []).some(x => x !== '' && x != null)) return i; return 0; }
    getLastColumn() { return Math.max(0, ...this.d.map(r => (r || []).length)); }
    getMaxRows() { return this.mr; } getMaxColumns() { return this.mc; } insertRowsAfter(_, n) { this.mr += n; } insertColumnsAfter(_, n) { this.mc += n; }
    getRange(r, c, n, m) { return new Range(this, r, c, n, m); } getDataRange() { return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
    getFilter() { return this.f ? { remove: () => { this.f = 0; } } : null; } clear() { this.d = []; return this; } clearContents() { this.d = []; return this; }
    setFrozenRows() {} setFrozenColumns() {} setColumnWidth() {} hideColumns() {}
    appendRow(r) { const n = this.getLastRow() + 1; if (n > this.mr) this.mr = n; if (r.length > this.mc) this.mc = r.length; this.getRange(n, 1, 1, r.length).setValues([r]); }
  }
  class Book {
    constructor(id, tabs) { this.id = id; this.s = Object.entries(tabs || {}).map(([n, d]) => new Sheet(n, d)); if (!this.s.length) this.s = [new Sheet('Trang tính1')]; }
    getId() { return this.id; } getUrl() { return 'https://docs.google.com/spreadsheets/d/' + this.id; } getSheets() { return this.s; } getSheetByName(n) { return this.s.find(x => x.n === n) || null; }
    insertSheet(n) { const x = new Sheet(n); this.s.push(x); return x; } setSpreadsheetTimeZone() {} getSpreadsheetTimeZone() { return 'Asia/Ho_Chi_Minh'; } setActiveSheet(x) { this.a = x; } moveActiveSheet(i) { this.s = this.s.filter(x => x !== this.a); this.s.splice(i - 1, 0, this.a); }
  }
  Object.entries(books).forEach(([id, t]) => { B[id] = new Book(id, t); });
  const vn = d => new Date(d.getTime() + 7 * 3600e3), p2 = n => String(n).padStart(2, '0');
  const RealDate = Date; const Clock = now ? class extends RealDate { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return new RealDate(now).getTime(); } static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } } : class extends RealDate { static [Symbol.hasInstance](x) { return Object.prototype.toString.call(x) === '[object Date]'; } };
  const dv = new Proxy({}, { get: (_, k) => k === 'build' ? () => ({}) : () => dv });
  const ctx = { console, Date: Clock,
    Utilities: { formatDate: (d, tz, f) => { const x = vn(d); return f.replace(/yyyy|MM|dd|HH|mm|\bH\b/g, k => ({ yyyy: x.getUTCFullYear(), MM: p2(x.getUTCMonth() + 1), dd: p2(x.getUTCDate()), HH: p2(x.getUTCHours()), mm: p2(x.getUTCMinutes()), H: x.getUTCHours() }[k])); }, getUuid: () => 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)) },
    SpreadsheetApp: { openById: id => { if (!B[id]) throw new Error('Không mở được file ' + id); return B[id]; }, create: () => (B['new' + (++seq)] = new Book('new' + seq, {})), flush() {}, newDataValidation: () => dv },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { if (String(v).length > 9000) throw new Error('Script Property quá 9 KB'); props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { if (Buffer.byteLength(v) > 100000) throw new Error('Đệm quá 100 KB'); cache[k] = v; }, putAll: o => { for (const k in o) { if (Buffer.byteLength(o[k]) > 100000) throw new Error('Đệm quá 100 KB'); cache[k] = o[k]; } }, getAll: ks => Object.fromEntries(ks.filter(k => k in cache).map(k => [k, cache[k]])), remove: k => { delete cache[k]; }, removeAll: ks => ks.forEach(k => { delete cache[k]; }) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ScriptApp: { getScriptId: () => 'xxxxTESTKEY1', getProjectTriggers: () => [], deleteTrigger() {}, newTrigger: () => ({ timeBased: () => ({ after: () => ({ create() { calls.trig = (calls.trig || 0) + 1; } }) }) }) } };
  vm.createContext(ctx);
  for (const f of ['MMH_NameMatch.gs', 'RH_KeyAcc.gs']) vm.runInContext(fs.readFileSync(DIR + f, 'utf8'), ctx, { filename: f });
  return { ctx, props, cache, calls, B, run: js => vm.runInContext(js, ctx), call: (a, p) => { ctx.__p = JSON.parse(JSON.stringify(p || {})); return JSON.parse(JSON.stringify(vm.runInContext('kaRoute_(' + JSON.stringify(a) + ', __p)', ctx))); }, book: id => B[id] };
}
