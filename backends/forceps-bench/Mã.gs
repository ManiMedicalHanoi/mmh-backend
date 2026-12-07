/**
 * MMH — Kìm vi phẫu: thầu đối thủ + nhập khẩu (file Sheet chị Hà gửi 07/12/2026, ID FB.ID)
 * ----------------------------------------------------------------------------
 * Web app (key = 8 ký tự cuối ID Sheet):
 *   ?action=ping
 *   ?action=fbDiag&key=…[&sheet=<tên tab>&rng=A1:Z80&f=1]   CHỈ ĐỌC: danh sách tab + vài dòng đầu mỗi tab / nội dung 1 vùng
 * Lần đầu: mở trình soạn Apps Script ▸ chọn hàm fbCapQuyen ▸ Chạy ▸ cấp quyền (tài khoản mmh.product).
 */
var FB = { ID: '11v02awf-qSlLSrqW4EjBv-ewC5NIhxFUqBQyD_WMLCU', VER: 'fb1.0' };

function doGet(e) {
  var p = (e && e.parameter) || {}, out;
  try {
    if (p.action === 'ping') out = { ok: true, v: FB.VER };
    else if (p.key !== FB.ID.slice(-8)) out = { ok: false, code: 'KEY' };
    else if (p.action === 'fbDiag') out = fbDiag_(p);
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
  var ss = fbSs_(), res = { ok: true, name: ss.getName(), tabs: [] };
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
  }
  return res;
}

/* Chạy 1 lần trong trình soạn để cấp quyền cho web app */
function fbCapQuyen() { Logger.log(JSON.stringify(fbDiag_({ h: 2 })).slice(0, 4000)); }
