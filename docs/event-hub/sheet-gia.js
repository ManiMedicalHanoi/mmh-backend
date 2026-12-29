/* GOOGLE SHEET GIẢ LẬP cho các phép thử Event Hub (test_v26.js, tools/test-vong.cjs của kho app). Dữ liệu bịa, chỉ trong bộ nhớ.
   setValues tự đổi kiểu như Google Sheet thật (tiếng Việt): ngày, ngày giờ, số, phần trăm, TRUE / FALSE, công thức; dấu nháy đầu ô ⇒ giữ nguyên chữ. */
process.env.TZ = 'Asia/Ho_Chi_Minh';
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path'), assert = require('assert');
const B = path.join(__dirname, '../../backends/marketing/'), RealDate = Date;
let NOW = new Date('2026-12-24T10:00:00+07:00');
class D2 extends RealDate { constructor(...a){ super(...(a.length ? a : [NOW.getTime()])); } static now(){ return NOW.getTime(); } }
const DATE = D2, doi = v => {
  if (typeof v !== 'string') return v; if (v[0] === "'") return v.slice(1); const s = v.trim(); let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s))) return new DATE(+m[1], m[2] - 1, +m[3], +m[4] || 0, +m[5] || 0, +m[6] || 0);
  if ((m = /^(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?$/.exec(s)) && m[1] <= 31 && m[2] <= 12) return new DATE(m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : NOW.getFullYear(), m[2] - 1, +m[1]);
  if (/^[=+]/.test(s) && /[^\d\s.,+]/.test(s)) return '#ERROR!'; if (/^[+-]?\d[\d.,]*%$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.')) / 100;
  if (/^[+-]?\d+(\.\d{3})*(,\d+)?$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.')); if (/^(true|false)$/i.test(s)) return /^t/i.test(s); return v; };
function sheet(name, rows){ rows = rows || []; const sh = { name, rows, writes: 0, getName: () => name, isSheetHidden: () => false,
    getLastRow(){ let m = 0; rows.forEach((r, i) => { if (r && r.some(v => v !== '' && v != null)) m = i + 1; }); return m; }, getLastColumn: () => rows.reduce((m, r) => Math.max(m, (r || []).length), 0),
    getRange(r, c, nr = 1, nc = 1){ const g = () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (rows[r - 1 + i] || [])[c - 1 + j]; return v == null ? '' : v; }));
      const o = { getValue: () => g()[0][0], getValues: g, getDisplayValues: () => g().map(x => x.map(String)), setValues(v){ assert(v.length === nr && v[0].length === nc, 'sai kích thước ' + name); sh.writes++; v.forEach((row, i) => { const R = rows[r - 1 + i] || (rows[r - 1 + i] = []); row.forEach((x, j) => { R[c - 1 + j] = doi(x); }); }); return o; },
        setFontWeight: () => o, setBackground: () => o, setFontColor: () => o, clearContent(){ for (let i = 0; i < nr; i++) if (rows[r - 1 + i]) for (let j = 0; j < nc; j++) rows[r - 1 + i][c - 1 + j] = ''; return o; }, getMergedRanges: () => [] }; return o; },
    setFrozenRows(){}, hideSheet(){}, appendRow(v){ sh.writes++; rows[sh.getLastRow()] = v.map(doi); }, deleteRow(r){ rows.splice(r - 1, 1); } }; return sh; }
/* DRIVE GIẢ LẬP: cây thư mục trong bộ nhớ (tạo thư mục, tải tệp, thùng rác) */
function drive(){
  let k = 0; const tat = {}, it = L => { let i = 0; return { hasNext: () => i < L.length, next: () => L[i++] }; };
  const nut = (id, name, cha, la) => { const o = { id, name, cha, con: [], rac: false, getId: () => id, getName: () => name, getUrl: () => 'https://drive.google.com/' + (la ? 'file/d/' : 'drive/folders/') + id, getParents: () => it(cha ? [cha] : []), setTrashed(v){ o.rac = v; return o; }, isTrashed: () => o.rac, setName(n){ name = o.name = n; return o; }, getMimeType: () => o.mime || '', getSize: () => o.size || 0, getBlob: () => o.blob, getLastUpdated: () => NOW, setSharing: () => o };
    if (!la) Object.assign(o, { createFolder: n => { const f = nut('fo' + (++k), n, o); o.con.push(f); return f; }, createFile: b => { const f = nut('fi' + (++k), b.name, o, 1); Object.assign(f, { la: 1, mime: b.mime, size: b.data.length, blob: b }); o.con.push(f); return f; },
      getFolders: () => it(o.con.filter(x => !x.la && !x.rac)), getFiles: () => it(o.con.filter(x => x.la && !x.rac)), getFoldersByName: n => it(o.con.filter(x => !x.la && !x.rac && x.name === n)), getFilesByName: n => it(o.con.filter(x => x.la && !x.rac && x.name === n)), getFilesByType: () => it([]) });
    tat[id] = o; return o; };
  const lay = id => { if (!tat[id]) throw new Error('Drive: không thấy ' + id); return tat[id]; };
  return { tat, goc: (id, ten) => tat[id] || nut(id, ten || id, null), app: { getFolderById: lay, getFileById: lay, Access: {}, Permission: {} } };
}
function world(){ const DR = drive(); DR.goc('F', 'Tệp tải lên');
  const mk = sheets => ({ getId: () => 'x', getName: () => 'Sổ thử', getUrl: () => 'https://docs/x', getSheets: () => sheets, getSheetByName: n => sheets.find(s => s.name === n) || null, insertSheet(n){ const s = sheet(n); sheets.push(s); return s; }, deleteSheet(s){ sheets.splice(sheets.indexOf(s), 1); } });
  const users = [['Email', 'Pic', 'Level', 'Admin', 'Active']].concat(['Lan', 'Mai', 'Nam', 'Hoa'].map(n => ['x', n, '', '', ''])), BOOKS = { HUB: mk([sheet('Sheet1')]), MASTER: mk([sheet('RH_Users', users)]) }, props = { EH_BOOK: 'HUB', EH_FILES: 'F' }, cache = {}, pad = x => String(x).padStart(2, '0');
  const cs = { get: k => cache[k] == null ? null : cache[k], put(k, v){ assert(Buffer.byteLength(String(v)) < 100000, 'đệm > 100 KB'); cache[k] = String(v); }, putAll(o){ for (const k in o) cs.put(k, o[k]); }, getAll: a => Object.fromEntries(a.filter(k => k in cache).map(k => [k, cache[k]])), remove(k){ delete cache[k]; }, removeAll(a){ a.forEach(k => delete cache[k]); } };
  const ctx = { console, Date: D2, SpreadsheetApp: { openById: id => { if (!BOOKS[id]) throw new Error('không mở được ' + id); return BOOKS[id]; }, flush(){} }, DriveApp: DR.app, ScriptApp: {}, Session: {}, MimeType: {}, Logger: { log(){} },
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => Object.assign({}, props), getProperty: k => k in props ? props[k] : null, setProperty(k, v){ props[k] = v; }, deleteProperty(k){ delete props[k]; } }) }, CacheService: { getScriptCache: () => cs }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock(){} }) },
    Utilities: { base64EncodeWebSafe: b => Buffer.from(b.map(x => (x + 256) % 256)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'), computeHmacSha256Signature: (v, k) => [...crypto.createHmac('sha256', k).update(v, 'utf8').digest()].map(b => b > 127 ? b - 256 : b), base64Decode: s => [...Buffer.from(s, 'base64')], newBlob: (data, mime, name) => ({ data, mime, name, getName: () => name, getBytes: () => data, getContentType: () => mime }), getUuid: () => crypto.randomUUID(), sleep(){ ctx.ngu = (ctx.ngu || 0) + 1; if (ctx.khiNgu) ctx.khiNgu(); }, DigestAlgorithm: { MD5: 'md5' }, Charset: { UTF_8: 'utf8' }, computeDigest: (a, s) => [...crypto.createHash('md5').update(s, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
      formatDate: (d, z, f) => f === 'HH:mm dd/MM' ? pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) : d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + (/HH/.test(f) ? 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) : '') }, TF: { MASTER_ID: 'MASTER' }, RPL_CAL: { VN: {} } };
  vm.createContext(ctx); ['Event_Sync.gs', 'MKT_EventHub.gs'].concat(fs.readdirSync(B).filter(f => /^MKT_EventHub.+\.gs$/.test(f))).forEach(f => vm.runInContext(fs.readFileSync(B + f, 'utf8'), ctx, { filename: f }));
  const W = { ql: { pic: 'Lan', level: 'admin', admin: true }, mai: { pic: 'Mai', level: 'staff' }, nam: { pic: 'Nam', level: 'staff' } }; ctx.tfWho_ = p => W[p.tk] || { err: 'chưa đăng nhập' };
  ctx.ehPlanFill_ = () => {}; ctx.ridGet = () => null; ctx.ridPut = () => {}; ctx.ehRhKeys_ = () => ({}); ctx.mmhMail_ = () => {}; ctx.evsReadEvents_ = () => ctx.OFF || []; ctx.ehPlanFiles_ = () => ctx.PF || [];
  const run = c => vm.runInContext(c, ctx), ss = run('ehBook_()'), tab = n => run(`ehRead_(ehBook_(), ${JSON.stringify(n)})`), them = (n, L) => { ctx.__L = L; run(`ehAppend_(ehBook_(), '${n}', EH.COLS['${n}'], __L)`); }, goi = (a, p) => { ctx.__p = Object.assign({ tk: 'ql' }, p); return JSON.parse(JSON.stringify(run(`ehRoute_('${a}', '', __p)`))); }, ghi = (op, data, tk) => goi('ehSave', { op, data, tk: tk || 'ql' });
  DR.goc(run('EH.ROOT'), 'Event'); return { ctx, run, ss, tab, them, goi, ghi, cache, props, drive: DR, books: BOOKS, mk };
}
module.exports = { world, sheet, NOW, datNow: d => { NOW = d; } };
