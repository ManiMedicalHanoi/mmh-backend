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
