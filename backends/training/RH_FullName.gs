/**
 * ============================================================================
 *  RH_FullName.gs — Họ tên đầy đủ của nhân sự (cột FullName của RH_Users) — 26/12/2026
 * ----------------------------------------------------------------------------
 *  Báo cáo tuần (MMH_ReportFmt.gs ở 8 backend) đọc cột này để ghi họ tên thay tên PIC.
 *  Kho code CÔNG KHAI ⇒ không ghi họ tên vào code: danh sách nằm ở Google Sheet riêng RFN.SRC (cột Pic · FullName, chỉ mmh.product đọc được).
 *  Nạp / kiểm: workflow "Kiểm tra" ▸ ping = training?action=rhFullName&key=<8 ký tự cuối Script ID>&op=status|run&full=1 (chỉ trả SỐ ĐẾM + tên PIC còn thiếu).
 *  Người mới: thêm dòng vào Sheet nguồn rồi chạy op=run, hoặc gõ thẳng vào cột FullName của RH_Users.
 * ============================================================================
 */
var RFN = { SRC: '1qAE2wIndfTLe4DS7j4C7hV070cfAWg9aEw9qmeMITLw' };
function apiRhFullName(p) {
  if (String(p.key || '') !== ScriptApp.getScriptId().slice(-8)) throw new Error('Sai key');
  var run = String(p.op || '') === 'run', out = { ok: true, op: run ? 'run' : 'status', written: 0 };
  var sh = rhUsersSheet(), n = sh.getLastRow() - 1, lc = sh.getLastColumn(), head = sh.getRange(1, 1, 1, lc).getValues()[0].map(hubNorm);
  var cp = head.indexOf('Pic'), cf = head.indexOf('FullName');
  if (run) {
    var src = {}, S = SpreadsheetApp.openById(RFN.SRC).getSheets()[0].getDataRange().getValues();
    S.slice(1).forEach(function(r){ var k = hubNorm(r[0]).toLowerCase(), v = hubNorm(r[1]); if (k && v) src[k] = v; });
    out.source = Object.keys(src).length;
    hubWithLock(function(){
      if (cf < 0) { cf = lc; sh.getRange(1, cf + 1).setValue('FullName').setFontWeight('bold'); }
      var P = sh.getRange(2, cp + 1, n, 1).getValues(), F = sh.getRange(2, cf + 1, n, 1).getValues();
      P.forEach(function(r, i){ var v = src[hubNorm(r[0]).toLowerCase()]; if (v && hubNorm(F[i][0]) !== v) { sh.getRange(i + 2, cf + 1).setValue(v); out.written++; } });
      SpreadsheetApp.flush();
    });
    hubLog('INFO', 'rhFullName', 'Nạp họ tên: ' + out.written, '');
  }
  if (cf < 0) { out.column = false; return out; }
  var V = sh.getRange(2, 1, n, cf + 1).getValues().filter(function(r){ return hubNorm(r[cp]); });
  out.column = true; out.people = V.length; out.filled = V.filter(function(r){ return hubNorm(r[cf]); }).length;
  out.missing = V.filter(function(r){ return !hubNorm(r[cf]); }).map(function(r){ return hubNorm(r[cp]); });
  return out;
}
