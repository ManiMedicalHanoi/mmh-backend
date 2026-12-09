/**
 * MMH — Kìm vi phẫu: thầu đối thủ + nhập khẩu (file Sheet chị Hà gửi 07/12/2026, ID FB.ID)
 * ----------------------------------------------------------------------------
 * Web app (key = 8 ký tự cuối ID Sheet):
 *   ?action=ping
 *   ?action=fbDiag&key=…[&sheet=<tên tab>&rng=A1:Z80&f=1]   CHỈ ĐỌC: danh sách tab + vài dòng đầu mỗi tab / nội dung 1 vùng
 * Lần đầu: mở trình soạn Apps Script ▸ chọn hàm fbCapQuyen ▸ Chạy ▸ cấp quyền (tài khoản mmh.product).
 */
var FB = { ID: '11v02awf-qSlLSrqW4EjBv-ewC5NIhxFUqBQyD_WMLCU', VER: 'fb1.6' };

function doGet(e) {
  var p = (e && e.parameter) || {}, out;
  try {
    if (p.action === 'ping') out = { ok: true, v: FB.VER };
    else if (p.key !== FB.ID.slice(-8)) out = { ok: false, code: 'KEY' };
    else if (p.action === 'fbDiag') out = fbDiag_(p);
    else if (p.action === 'fbFind') out = fbFind_(p);
    else if (p.action === 'fbScan') out = fbScan_(p);
    else if (typeof fbRoute_ === 'function') out = fbRoute_(p);
    else out = { ok: false, code: 'ACTION' };
  } catch (err) { out = { ok: false, error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function fbSs_() { return SpreadsheetApp.openById(FB.ID); }

function fbRows_(sh, a1, withF) {
  var rg = sh.getRange(a1), v = rg.getDisplayValues(), f = withF ? rg.getFormulas() : null, r0 = rg.getRow();
  return v.map(function (r, i) {
    var cells = r.map(function (x, j) { var fx = f && f[i][j]; return fx ? '{' + fx + '}' : String(x).slice(0, 160); });
    while (cells.length && cells[cells.length - 1] === '') cells.pop();
    return cells.length ? (r0 + i) + ': ' + cells.join(' ¦ ') : '';
  }).filter(String);
}

function fbDiag_(p) {
  var ss = p.id ? SpreadsheetApp.openById(p.id) : fbSs_(), res = { ok: true, name: ss.getName(), tabs: [] };
  ss.getSheets().forEach(function (s) {
    var lr = s.getLastRow(), lc = s.getLastColumn(), t = { n: s.getName(), gid: s.getSheetId(), size: lr + 'x' + lc, hidden: s.isSheetHidden() };
    if (!p.sheet && lr && lc) t.head = fbRows_(s, s.getRange(1, 1, Math.min(lr, Number(p.h || 6)), Math.min(lc, 40)).getA1Notation(), false);
    res.tabs.push(t);
  });
  if (p.sheet) {
    var sh = ss.getSheetByName(p.sheet) || ss.getSheets().filter(function (s) { return String(s.getSheetId()) === p.sheet; })[0];
    if (!sh) return res;
    var lr = Math.max(1, sh.getLastRow()), lc = Math.max(1, sh.getLastColumn());
    var a1 = p.rng || sh.getRange(1, 1, Math.min(lr, 80), Math.min(lc, 40)).getA1Notation();
    res.sheet = sh.getName(); res.rows = fbRows_(sh, a1, p.f === '1');
    res.merged = sh.getRange(a1).getMergedRanges().map(function (m) { return m.getA1Notation(); }).slice(0, 60);
    if (p.fmt === '1') res.fmt = fbFmt_(sh, a1);
  }
  return res;
}

/* Định dạng 1 vùng (CHỈ ĐỌC): mỗi ô có chữ / nền khác trắng ⇒ font · cỡ · đậm · nghiêng · màu chữ · nền · căn · định dạng số */
function fbFmt_(sh, a1) {
  var rg = sh.getRange(a1), r0 = rg.getRow(), c0 = rg.getColumn(), v = rg.getDisplayValues(),
      ff = rg.getFontFamilies(), fs = rg.getFontSizes(), fw = rg.getFontWeights(), fi = rg.getFontStyles(), fc = rg.getFontColors(),
      bg = rg.getBackgrounds(), ha = rg.getHorizontalAlignments(), va = rg.getVerticalAlignments(), nf = rg.getNumberFormats(), wr = rg.getWraps(), out = [];
  for (var i = 0; i < v.length; i++) for (var j = 0; j < v[i].length; j++) {
    if (v[i][j] === '' && (bg[i][j] === '#ffffff')) continue;
    out.push(sh.getRange(r0 + i, c0 + j).getA1Notation() + ' ' + [ff[i][j], fs[i][j], fw[i][j] === 'bold' ? 'B' : '', fi[i][j] === 'italic' ? 'I' : '',
      fc[i][j], bg[i][j], ha[i][j], va[i][j], nf[i][j], wr[i][j] ? 'wrap' : ''].join('|'));
    if (out.length > 400) return out;
  }
  var w = [], h = [];
  for (var c = c0; c < c0 + rg.getNumColumns(); c++) w.push(sh.getColumnWidth(c));
  for (var r = r0; r < r0 + Math.min(rg.getNumRows(), 40); r++) h.push(sh.getRowHeight(r));
  out.push('colW ' + w.join(',')); out.push('rowH ' + h.join(',')); out.push('frozen ' + sh.getFrozenRows() + 'x' + sh.getFrozenColumns());
  out.push('gridlines ' + sh.hasHiddenGridlines());
  var cf = sh.getConditionalFormatRules(); out.push('cf ' + cf.length);
  var dv = []; try { var dd = rg.getDataValidations(); dd.forEach(function (r, i) { r.forEach(function (x, j) { if (x) dv.push(sh.getRange(r0 + i, c0 + j).getA1Notation() + ':' + x.getCriteriaType()); }); }); } catch (e) {}
  out.push('dv ' + dv.slice(0, 30).join(' '));
  return out;
}

/* Tìm file trên Drive (CHỈ ĐỌC tên / ID): ?action=fbFind&key=…&q=<chữ trong tên>[,<chữ khác>] */
function fbFind_(p) {
  var qs = String(p.q || 'tờ khai,90185000,Forcep,Vitreous,bóc màng,kìm vi phẫu').split(','), res = [], seen = {};
  qs.forEach(function (q) {
    q = q.trim(); if (!q) return;
    var it = DriveApp.searchFiles("title contains '" + q.replace(/'/g, "\\'") + "' and trashed = false"), n = 0;
    while (it.hasNext() && n < 40) { var f = it.next(); n++; if (seen[f.getId()]) continue; seen[f.getId()] = 1;
      res.push([q, f.getName(), f.getId(), f.getMimeType().replace('application/vnd.google-apps.', ''), Utilities.formatDate(f.getLastUpdated(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd')].join(' ¦ ')); }
  });
  return { ok: true, files: res };
}

/* Chạy 1 lần trong trình soạn để cấp quyền cho web app */
function fbCapQuyen() { Logger.log(JSON.stringify(fbDiag_({ h: 2 })).slice(0, 4000)); Logger.log(DriveApp.getRootFolder().getName()); }

/* CHỈ ĐỌC file bất kỳ: ?action=fbScan&key=…&id=<ID Sheet>&sheet=<tên|gid>&hdr=<dòng tiêu đề>&re=<regex, không phân biệt hoa thường>[&cols=<regex tên cột cần lấy>&off&n]
 * ⇒ tiêu đề + các dòng có ô khớp re (mặc định trả mọi cột có chữ) */
function fbScan_(p) {
  var ss = SpreadsheetApp.openById(p.id || FB.ID);
  var sh = ss.getSheetByName(p.sheet || '') || ss.getSheets().filter(function (s) { return String(s.getSheetId()) === String(p.sheet); })[0] || ss.getSheets()[0];
  var hdrRow = Number(p.hdr || 1), lr = sh.getLastRow(), lc = sh.getLastColumn();
  var hdr = sh.getRange(hdrRow, 1, 1, lc).getDisplayValues()[0];
  var ci = []; var cre = p.cols ? new RegExp(p.cols, 'i') : null;
  hdr.forEach(function (h, i) { if (!cre || cre.test(h)) ci.push(i); });
  var re = new RegExp(p.re || '.', 'i'), off = Number(p.off || 0), n = Number(p.n || 200), out = [], hit = 0;
  var v = lr > hdrRow ? sh.getRange(hdrRow + 1, 1, lr - hdrRow, lc).getDisplayValues() : [];
  for (var i = 0; i < v.length; i++) {
    if (!v[i].some(function (x) { return re.test(x); })) continue;
    hit++; if (hit <= off || out.length >= n) continue;
    out.push((hdrRow + 1 + i) + ': ' + ci.map(function (j) { return String(v[i][j]).slice(0, 140); }).join(' ¦ '));
  }
  return { ok: true, sheet: sh.getName(), size: lr + 'x' + lc, hdr: ci.map(function (j) { return hdr[j]; }).join(' ¦ '), hits: hit, rows: out };
}
