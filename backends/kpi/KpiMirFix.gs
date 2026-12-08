/* ════════════════ SỬA KPI MIR C17-01 / C17-02 — 08/12/2026 (Minh Trang báo lệch) ════════════════
   Nguyên nhân: ① 3. Detail KPI Target từng tháng = 0,25% / 0,35% (Target FY và Rule = 0,30% / 0,40%);
   ② ô Actual tháng định dạng "#,##0" ⇒ MIR 0,03% hiện thành "0"; sheet 5 định dạng "0.0%" ⇒ 0,25% hiện thành 0,3%.
   ?action=mirFix&key=<8 ký tự cuối ID file KPI>&op=status|run
     status: Target / Actual / định dạng hiện tại của 2 mã (chỉ đọc)
     run   : định dạng 0.00% cho ô Actual tháng của mọi dòng Unit "%" ở 3. Detail KPI · đọc lại ADS REPORT (kscMkt_).
             &target=1 ⇒ thêm Target 12 tháng = MIR_FIX.T — vùng Target bị Giám đốc khoá ("chỉ nt.ha, system, admin sửa"):
             chỉ chạy khi Giám đốc / Admin đã đồng ý và mở khoá cho tài khoản chạy máy chủ. Sheet 5 cũng bị khoá ⇒ chỉ thử, lỗi bỏ qua. */
var MIR_FIX = { T: { 'C17-01': 0.003, 'C17-02': 0.004 } };
function kscMirFix_(p) {
  var KEY = '1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0';
  if (String(p.key || '') !== KEY.slice(-8)) return { ok: false, error: 'key' };
  var ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(KEY), ctx = kscCtx_(ss), L = ctx.L, sh = ctx.sh, run = p.op === 'run';
  var out = { ok: true, op: run ? 'run' : 'status', codes: {} };
  Object.keys(MIR_FIX.T).forEach(function (code) {
    var r = L.rows[code]; if (r == null) { out.codes[code] = 'không có dòng'; return; }
    var o = { row: r + 1, target: {}, actual: {}, fmtA: {} };
    L.months.forEach(function (m) {
      o.target[m] = L.V[r][L.tCol[m]]; o.actual[m] = L.V[r][L.aCol[m]];
      o.fmtA[m] = sh.getRange(r + 1, L.aCol[m] + 1).getNumberFormat();
    });
    out.codes[code] = o;
  });
  if (!run) return out;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return { ok: false, error: 'busy' };
  try {
    var bk = [], nT = 0, nF = 0;
    if (p.target === '1') Object.keys(MIR_FIX.T).forEach(function (code) {
      var r = L.rows[code]; if (r == null) return;
      L.months.forEach(function (m) {
        var c = L.tCol[m], old = L.V[r][c];
        if (L.F[r][c] || kscEq_(old, MIR_FIX.T[code])) return;
        bk.push([new Date(), 'mirFix', code, m + ' Target', '', old]);
        try { sh.getRange(r + 1, c + 1).setValue(MIR_FIX.T[code]).setNumberFormat('0.00%'); L.V[r][c] = MIR_FIX.T[code]; nT++; } catch (eT) { out.tErr = String(eT && eT.message || eT); }
      });
    });
    Object.keys(L.rows).forEach(function (code) {                     // mọi dòng % của 3. Detail KPI
      var r = L.rows[code]; if (!kscPctRow_(L, r)) return;
      L.months.forEach(function (m) {
        [L.aCol[m]].forEach(function (c) {
          if (c == null) return; var rg = sh.getRange(r + 1, c + 1);
          if (rg.getNumberFormat() !== '0.00%') { try { rg.setNumberFormat('0.00%'); nF++; } catch (eF) { out.fmtErr = (out.fmtErr || 0) + 1; out.fmtErrAt = out.fmtErrAt || (code + ' ' + rg.getA1Notation() + ': ' + (eF && eF.message || eF)); } }
        });
      });
    });
    if (bk.length) {
      var b = ss.getSheetByName(KSC.BACKUP);
      if (!b) { b = ss.insertSheet(KSC.BACKUP); b.getRange(1, 1, 1, 6).setValues([['Thời điểm', 'Nguồn', 'KPI Code', 'Tháng', 'Công thức cũ', 'Giá trị cũ']]).setFontWeight('bold'); try { b.hideSheet(); } catch (e2) {} }
      b.getRange(b.getLastRow() + 1, 1, bk.length, 6).setValues(bk);
    }
    var n5 = 0, s5 = ss.getSheetByName(RKV.SHEET);
    try {                  // 5. Member KPI Monthly: Target / Actual dòng Unit "%"
    if (s5) {
      var hr = RKV.HEADER_ROW, lr = s5.getLastRow(), lc = s5.getLastColumn();
      var V = s5.getRange(hr, 1, lr - hr + 1, lc).getValues(), hd = V[0].map(function (x) { return String(x || '').trim(); });
      var cU = hd.indexOf('Unit'), cols = []; hd.forEach(function (h, i) { if (/ (Target|Actual)$/.test(h)) cols.push(i); });
      var rows = []; for (var i = 1; i < V.length; i++) if (cU >= 0 && String(V[i][cU] || '').trim() === '%') rows.push(hr + i);
      var a1 = [];
      rows.forEach(function (rr) { cols.forEach(function (c) { a1.push(s5.getRange(rr, c + 1).getA1Notation()); }); });
      for (var k = 0; k < a1.length; k += 400) s5.getRangeList(a1.slice(k, k + 400)).setNumberFormat('0.00%');
      n5 = a1.length;
    }
    } catch (e5) { n5 = 'sheet 5 bị khoá: ' + (e5 && e5.message || e5); }
    SpreadsheetApp.flush();
    out.targets = nT; out.fmtDetail = nF; out.fmtM5 = n5;
  } finally { lock.releaseLock(); }
  try { out.mkt = kscMkt_(kscCtx_(ss), 'manual'); } catch (eM) { out.mkt = 'lỗi: ' + (eM && eM.message || eM); }
  return out;
}
