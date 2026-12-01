/**
 * MMH — NiTi Rotary Files ➜ "Competitor Benchmark" (file Sheet 1Qxp25kw…)
 * ----------------------------------------------------------------------------
 * Web app (key = 8 ký tự cuối ID Sheet):
 *   ?action=ping                         kiểm tra sống
 *   ?action=nbDiag&key=…[&sheet=…&rng=A1:Z80&f=1]   CHỈ ĐỌC: danh sách tab + nội dung / công thức một vùng
 * Lần đầu: mở trình soạn Apps Script ▸ chạy nbCapQuyen() ▸ cấp quyền.
 */
var NB = { ID: '1Qxp25kwM23JyJgovo9KtoOs6lpelf4akTanFjdUJ0dg', SHEET: 'Competitor Benchmark',
  SRC: '11lsTIT1ALHKly9r42bd7z6UVgodacs1sd21GXWbwSk8' };   // dữ liệu nhập khẩu trâm (người dùng gửi 01/12/2026, chỉ đọc)

function doGet(e) {
  var p = (e && e.parameter) || {}, out;
  try {
    if (p.action === 'ping') out = { ok: true, v: 'nb1.0' };
    else if (p.key !== NB.ID.slice(-8)) out = { ok: false, code: 'KEY' };
    else if (p.action === 'nbDiag') out = nbDiag_(p);
    else if (typeof nbRoute_ === 'function') out = nbRoute_(p);
    else out = { ok: false, code: 'ACTION' };
  } catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function nbSs_() { return SpreadsheetApp.openById(NB.ID); }

function nbDiag_(p) {
  var ss = p.src === '1' ? SpreadsheetApp.openById(NB.SRC) : nbSs_();
  var res = { ok: true, tabs: ss.getSheets().map(function (s) {
    return s.getName() + ' #' + s.getSheetId() + ' ' + s.getLastRow() + 'x' + s.getLastColumn(); }) };
  var sh = ss.getSheetByName(p.sheet || NB.SHEET);
  if (!sh) return res;
  var rg = sh.getRange(p.rng || ('A1:' + sh.getRange(1, Math.min(sh.getLastColumn() || 1, 30)).getA1Notation().replace(/\d+$/, '') + Math.min(sh.getLastRow() || 1, 80)));
  var v = rg.getDisplayValues(), f = p.f === '1' ? rg.getFormulas() : null, r0 = rg.getRow();
  res.rows = v.map(function (r, i) {
    var cells = r.map(function (x, j) { var fx = f && f[i][j]; return fx ? '{' + fx + '}' : x; });
    while (cells.length && cells[cells.length - 1] === '') cells.pop();
    return cells.length ? (r0 + i) + ': ' + cells.join(' ¦ ') : '';
  }).filter(String);
  res.merged = sh.getRange(rg.getA1Notation()).getMergedRanges().map(function (m) { return m.getA1Notation(); }).slice(0, 60);
  return res;
}

/* Chạy 1 lần trong trình soạn để cấp quyền cho web app */
function nbCapQuyen() { Logger.log(JSON.stringify(nbDiag_({ rng: 'A1:C3' }))); }

/* ───────── Gom dữ liệu nhập khẩu (CHỈ ĐỌC file NB.SRC ▸ Total data) ─────────
 * ?action=nbAgg&key=…[&cl=<regex chủng loại>&from=2025-01&to=2026-05&off&n&kinds=1]
 * kinds=1 ⇒ đếm các giá trị Chủng loại. Mặc định: dòng Chủng loại khớp /rotary/i ⇒ gom theo Tên hãng | Tên nhãn hiệu | nước:
 * PCS theo năm (trong khoảng from–to), USD, quy cách hay gặp (Số chiếc/hộp), cờ tiệt trùng theo Tên hàng (s = có chữ tiệt trùng / vô trùng / sterile,
 * ns = có chữ không tiệt trùng / non-sterile), 1 tên hàng mẫu. */
var NBA = { HDR: 4 };
function nbNorm_(s) { return String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim(); }
function nbSrcCols_(td) {
  var lc = td.getLastColumn(), hdr = td.getRange(NBA.HDR, 1, 1, lc).getValues()[0].map(nbNorm_);
  function col(names) { for (var i = 0; i < names.length; i++) { var k = hdr.indexOf(names[i]); if (k >= 0) return k; }
    for (i = 0; i < names.length; i++) for (var j = 0; j < hdr.length; j++) if (hdr[j].indexOf(names[i]) === 0) return j; return -1; }
  return { nam: col(['năm']), ngay: col(['ngày đăng ký']), ten: col(['tên hàng']), cl: col(['chủng loại']), nh: col(['tên nhãn hiệu']),
           hang: col(['tên hãng']), nuoc: col(['tên nước xuất xứ đầy đủ']), qc: col(['số chiếc/hộp']), pcs: col(['số lượng ( pcs)', 'số lượng (pcs)']),
           usd: col(['trị giá usd']), dn: col(['tên doanh nghiệp xnk']) };
}
function nbYm_(d) {
  if (d instanceof Date) return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM');
  var m = String(d || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + '-' + ('0' + m[1]).slice(-2) : '';   // M/d/yyyy
}
/* Đọc 102k dòng mất > 60 giây ⇒ lần gọi đầu chạy tiếp trên máy chủ (dù bên gọi hết giờ) rồi lưu đệm 6 giờ; gọi lại ⇒ trả bản đệm.
 * fresh=1 ⇒ tính lại. */
function nbAggKey_(p) { return 'nbagg:' + [p.cl || 'rotary', p.from || '2025-01', p.to || '2026-05', p.kinds || ''].join('|'); }
function nbCacheGet_(k) {
  var c = CacheService.getScriptCache(), n = c.get(k + ':n'); if (!n) return null;
  var keys = []; for (var i = 0; i < Number(n); i++) keys.push(k + ':' + i);
  var got = c.getAll(keys), s = '';
  for (i = 0; i < keys.length; i++) { if (got[keys[i]] == null) return null; s += got[keys[i]]; }
  return JSON.parse(s);
}
function nbCachePut_(k, obj) {
  var s = JSON.stringify(obj), put = {}, n = 0;
  for (var o = 0; o < s.length; o += 90000) put[k + ':' + (n++)] = s.slice(o, o + 90000);
  put[k + ':n'] = String(n); CacheService.getScriptCache().putAll(put, 21600);
}
function nbAgg_(p) {
  var key = nbAggKey_(p), hit = p.fresh === '1' ? null : nbCacheGet_(key), res;
  if (hit) res = hit;
  else {
    var c = CacheService.getScriptCache();
    if (c.get(key + ':run') && p.fresh !== '1') return { ok: true, pending: true };
    c.put(key + ':run', '1', 360);
    res = nbAggCalc_(p); res.at = new Date().toISOString();
    nbCachePut_(key, res); c.remove(key + ':run');
  }
  if (!res.rows) return res;
  var off = Number(p.off || 0), n = Number(p.n || 80);
  return { ok: true, at: res.at, months: res.months, total: res.rows.length, rows: res.rows.slice(off, off + n) };
}
function nbAggCalc_(p) {
  var td = SpreadsheetApp.openById(NB.SRC).getSheetByName('Total data'), C = nbSrcCols_(td), lr = td.getLastRow(), n0 = lr - NBA.HDR;
  var need = ['ngay', 'ten', 'cl', 'nh', 'hang', 'nuoc', 'qc', 'pcs', 'usd', 'dn'], V = {};
  /* đọc theo khối 15.000 dòng (đọc 1 lần cả 102k dòng ⇒ Google báo "server error … reading from storage") */
  need.forEach(function (k) {
    if (C[k] < 0) { V[k] = null; return; }
    var out = [];
    for (var o = 0; o < n0; o += 15000) out = out.concat(td.getRange(NBA.HDR + 1 + o, C[k] + 1, Math.min(15000, n0 - o), 1).getValues());
    V[k] = out;
  });
  function g(k, i) { return V[k] ? V[k][i][0] : ''; }
  if (p.kinds === '1') {
    var K = {}; for (var i = 0; i < n0; i++) { var c = String(g('cl', i)); K[c] = (K[c] || 0) + 1; }
    return { ok: true, cols: C, kinds: K };
  }
  var re = new RegExp(p.cl || 'rotary', 'i'), from = p.from || '2025-01', to = p.to || '2026-05', A = {}, months = {};
  for (i = 0; i < n0; i++) {
    if (!re.test(String(g('cl', i)))) continue;
    var ym = nbYm_(g('ngay', i)); if (!ym || ym < from || ym > to) continue;
    months[ym] = 1;
    var key = [String(g('hang', i)).trim(), String(g('nh', i)).trim(), String(g('nuoc', i)).trim()].join('|');
    var a = A[key] || (A[key] = { y: {}, usd: 0, qc: {}, s: 0, ns: 0, n: 0, ex: '', dn: {} });
    var q = Number(g('pcs', i)) || 0, y = ym.slice(0, 4), t = nbNorm_(g('ten', i));
    a.y[y] = (a.y[y] || 0) + q; a.usd += Number(g('usd', i)) || 0; a.n++;
    var qc = String(g('qc', i)); a.qc[qc] = (a.qc[qc] || 0) + 1;
    if (/không (tiệt|vô) trùng|chưa (tiệt|vô) trùng|non[- ]?steril/.test(t)) a.ns++;
    else if (/tiệt trùng|vô trùng|steril/.test(t)) a.s++;
    var dn = String(g('dn', i)).trim(); a.dn[dn] = (a.dn[dn] || 0) + q;
    if (!a.ex || t.length < a.ex.length) a.ex = t.slice(0, 220);
  }
  var lines = Object.keys(A).map(function (k) { var a = A[k];
    var qc = Object.keys(a.qc).sort(function (x, z) { return a.qc[z] - a.qc[x]; })[0];
    var dn = Object.keys(a.dn).sort(function (x, z) { return a.dn[z] - a.dn[x]; }).slice(0, 2).join(' / ');
    return [k, Math.round(a.y['2025'] || 0), Math.round(a.y['2026'] || 0), Math.round(a.usd), qc, a.n, a.s, a.ns, dn, a.ex].join(' ¦ '); })
    .sort(function (x, z) { var a = x.split(' ¦ '), b = z.split(' ¦ '); return (Number(b[1]) + Number(b[2])) - (Number(a[1]) + Number(a[2])); });
  return { ok: true, months: Object.keys(months).sort(), rows: lines };
}
function nbRoute_(p) {
  if (p.action === 'nbAgg') return nbAgg_(p);
  if (typeof nbRoute2_ === 'function') return nbRoute2_(p);
  return { ok: false, code: 'ACTION' };
}
