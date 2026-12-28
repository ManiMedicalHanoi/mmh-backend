// Thử TH_Fast.gs trên đủ mã 2 máy chủ CRM Thái: kết quả giống hệt cách cũ, lần hai không đọc Sheet, sửa tay / lưu ⇒ dữ liệu mới ngay. Mỗi lần gọi = 1 lượt chạy mới.
import zlib from 'node:zlib'; import fs from 'node:fs'; import { ctx, ROOT } from './gas_ctx.mjs';
let bad = 0; const ok = (x, m, d) => { console.log((x ? '  ✓ ' : '  ✗ ') + m + (x || d === undefined ? '' : ' — ' + JSON.stringify(d).slice(0, 400))); if (!x) bad++; };
for (const t of ['crm-thai', 'crm-thai-dental'].filter(t => fs.existsSync(ROOT + '/backends/' + t + '/TH_Fast.gs'))) {
  console.log(t); const { c, book, run } = ctx(t); book.getName = () => 'FILE THU'; book.getUrl = () => ''; let clock = run('Date.now()'), reads = 0, big = 0; const m = new Map(), size = v => Buffer.byteLength(String(v), 'utf8');
  const chk = v => { if (size(v) > 102400) { big++; throw new Error('Argument too large: value'); } };
  const C = { get: k => m.has(k) ? m.get(k) : null, put: (k, v) => { chk(v); m.set(k, String(v)); }, remove: k => m.delete(k), removeAll: a => a.forEach(k => m.delete(k)), getAll: a => Object.fromEntries(a.filter(k => m.has(k)).map(k => [k, m.get(k)])), putAll: o => { for (const k in o) chk(o[k]); for (const k in o) m.set(k, String(o[k])); } };
  c.CacheService = { getScriptCache: () => C }; run('Date').now = () => clock;
  const P = run('PropertiesService').getScriptProperties(); c.PropertiesService = { getScriptProperties: () => ({ ...P, setProperties: o => { for (const k in o) P.setProperty(k, o[k]); } }) };
  const blob = b => { b = Buffer.isBuffer(b) ? b : Buffer.from(b); return { getBytes: () => b, getDataAsString: () => b.toString('utf8') }; };
  Object.assign(c.Utilities, { newBlob: blob, gzip: b => blob(zlib.gzipSync(b.getBytes())), ungzip: b => blob(zlib.gunzipSync(b.getBytes())), base64Encode: b => Buffer.from(b).toString('base64'), base64EncodeWebSafe: b => Buffer.from(b).toString('base64url'), base64Decode: s => Buffer.from(s, 'base64'), base64DecodeWebSafe: s => Buffer.from(s, 'base64url') });
  const T = run('TABS'), CFG = run('CFG'), D = run('Date'), day = i => new D(D.UTC(2026, 9 + i % 3, 1 + i % 27) - 7 * 36e5); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647).toString(36);
  const fill = (k, n, f) => { const s = book.getSheetByName(T[k].sh) || book.insertSheet(T[k].sh); s.mc = 40; s.mr = 20000; for (let i = 0; i < n; i++) { const o = f(i), r = Array(T[k].w + 2).fill(''); T[k].f.forEach((x, j) => { if (x in o) r[2 + j] = o[x]; }); s.d[CFG.DATA + i] = r; } return s; };
  const W = fill('weekly', 4000, i => ({ no: i + 1, fy: 'FY68', month: '20261' + i % 3, start: day(i), finish: day(i), pic: ['Dao', 'Yong'][i % 2], account: 'โรงพยาบาลทดสอบ ' + (i % 200) + '/Hospital/BKK/Central', typeTask: 'Visiting', typeAction: 'Visiting', plan: 'พบแพทย์ ' + rnd(), result: 'พูดคุยเกี่ยวกับการใช้งานผลิตภัณฑ์ ' + rnd() + rnd(), status: 'Completed', feedback: 'Good', nextAction: 'ส่งตัวอย่าง ' + rnd() }));
  fill('customer', 200, i => ({ code: 'KH' + i, name: 'โรงพยาบาลทดสอบ ' + i, type: 'Hospital', province: 'BKK', area: 'Central', pic: 'Dao' })); fill('cbc', 100, i => ({ contact: 'A' + i, name: 'โรงพยาบาลทดสอบ ' + i })); fill('present', 20, i => ({ no: i + 1, account: 'x', day: day(i) }));
  for (const x of [CFG.SH_MASTER, CFG.SH_MST, CFG.SH_LIST, '10. MASTER LIST', 'MASTER LIST', CFG.SH_CODE, CFG.SH_LOG]) if (x && !book.getSheetByName(x)) book.insertSheet(x).mc = 40;
  const RG = Object.getPrototypeOf(W.getRange(1, 1, 1, 1)), gv = RG.getValues; if (!RG.__p) { RG.getValues = function () { if (this.h > 50) reads++; return gv.call(this); }; }
  const call = q => { run('_TAB = {}; if (typeof _AT !== "undefined") _AT = null; THF.off = null;'); reads = 0; return JSON.parse(run('doGet')({ parameter: q }).t); };
  const slow = q => { P.setProperty('THF_OFF', '1'); const r = call(q); P.deleteProperty('THF_OFF'); return r; };
  const Q = [{ action: 'visitFeed', from: '2026-10-01', to: '2026-12-31' }, { action: 'visitFeed', from: '2026-11-01', to: '2026-11-30', pic: 'Dao' }, { action: 'list', tab: 'weekly', fy: 'FY68', pic: 'Dao' }, { action: 'list', tab: 'customer' }, { action: 'multi', tabs: 'weekly,cbc,present' }, { action: 'bundle' }];
  const same = tag => { let n = 0; for (const q of Q) { const a = JSON.stringify(call(q)), b = JSON.stringify(slow(q)); if (a === b && JSON.parse(a).ok) n++; else ok(false, tag + ' · ' + q.action, [a.slice(0, 200), b.slice(0, 200)]); } ok(n === Q.length, tag + ': ' + n + '/' + Q.length + ' giống hệt cách cũ'); };
  { let n = 0; const U = run('Utilities'), f0 = U.formatDate, g0 = book.getSpreadsheetTimeZone; U.formatDate = (...x) => { n++; return f0(...x); }; book.getSpreadsheetTimeZone = () => { n++; return 'Asia/Bangkok'; };
    run('_DAYM = {}; _TZM = "";'); m.clear(); call(Q[0]); ok(n < 400, 'danh sách 4.000 lượt thăm: ' + n + ' lần hỏi Google để đổi ngày'); U.formatDate = f0; if (g0) book.getSpreadsheetTimeZone = g0; else delete book.getSpreadsheetTimeZone; run('_DAYM = {}; _TZM = "";'); }
  m.clear(); same('lần đầu'); big = 0; same('lần hai');
  const v = call(Q[0]); ok(v.rows && v.rows.length > 3000 && reads === 0, 'lần hai không đọc Sheet', [v.rows && v.rows.length, reads]);
  slow(Q[0]); ok(reads > 0 || big > 0, 'cách cũ: danh sách lớn luôn phải đọc lại Sheet');
  W.d[CFG.DATA + 5][2 + T.weekly.f.indexOf('result')] = 'แก้ไข'; clock += 5000; run('bump_(["weekly"])'); same('sau khi lưu');
  { const h = JSON.parse(C.get('f_list_weekly|H')), k = 'f_list_weekly|' + h.g + '|0', o = C.get(k); m.set(k, o.slice(0, 400) + 'AAAA' + o.slice(404)); same('bản lưu hỏng'); }
  ok(m.size < 80, 'số khoá: ' + m.size);
}
console.log(bad ? '\nSAI ' + bad : '\nĐẠT'); process.exit(bad ? 1 : 0);
