/* ════════════════ SỬA KPI MIR C17-01 / C17-02 — 08/12/2026 (Minh Trang báo lệch) ════════════════
   Nguyên nhân: ① 3. Detail KPI Target từng tháng = 0,25% / 0,35% (Target FY và Rule = 0,30% / 0,40%);
   ② ô Actual tháng định dạng "#,##0" ⇒ MIR 0,03% hiện thành "0"; sheet 5 định dạng "0.0%" ⇒ 0,25% hiện thành 0,3%.
   ⚠️ 08/12/2026: 3. Detail KPI + sheet 5 bị Giám đốc khoá — tài khoản chạy máy chủ KHÔNG đổi được Target lẫn định dạng ô (Google báo lỗi lúc lưu dồn).
   Muốn chạy run: nt.ha / admin thêm tài khoản chạy máy chủ vào người được sửa vùng khoá, hoặc tự sửa tay.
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
  if (p.force !== '1') return { ok: false, error: 'Vùng Target / định dạng bị khoá — chỉ nt.ha / admin sửa (xem đầu file). Thêm &force=1 sau khi được mở khoá.' };
  if (p.nofmt === '1') { try { out.mkt = kscMkt_(kscCtx_(ss), 'manual'); } catch (eM0) { out.mkt = 'lỗi: ' + (eM0 && eM0.message || eM0); } return out; }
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
    var n5 = 'bỏ qua (sheet 5 bị khoá — chỉ nt.ha / admin sửa)';
    try { SpreadsheetApp.flush(); } catch (eFl) { out.flushErr = String(eFl && eFl.message || eFl); }
    out.targets = nT; out.fmtDetail = nF; out.fmtM5 = n5;
  } finally { lock.releaseLock(); }
  if (p.nomkt !== '1') try { out.mkt = kscMkt_(kscCtx_(ss), 'manual'); } catch (eM) { out.mkt = 'lỗi: ' + (eM && eM.message || eM); }
  return out;
}

/* ════════════════ CHẨN ĐOÁN MIR (CHỈ ĐỌC) — 10/12/2026 ════════════════
   ?action=mirDiag&key=<8 ký tự cuối ID file KPI>
   ⇒ ADS REPORT (file 3. Vietnam - Digital Marketing & Design FY68): mỗi dòng [dòng, Month (giá trị · kiểu), Type, Tiếp cận, Kết quả, tên ≤ 30]
     + tổng theo tháng / loại đúng như KPI đang tính + tab "KPI MIR report" (giá trị + công thức) + 2 dòng C17-01 / C17-02 ở 3. Detail KPI. Không ghi gì. */
function kscMirDiag_(p) {
  var KEY = '1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0';
  if (String(p.key || '') !== KEY.slice(-8)) return { ok: false, error: 'key' };
  var out = { ok: true }, kind = function (v) { return kscIsDate_(v) ? 'D:' + Utilities.formatDate(v, KSC.TZ, 'yyyy-MM-dd') : typeof v === 'number' ? 'N:' + v : 'S:' + String(v); };
  var mss = SpreadsheetApp.openById(KSC.MKT_ID);
  out.file = mss.getName(); out.locale = mss.getSpreadsheetLocale();
  var T = kscMktTable_(mss, KSC_MKT.ADS, ['month', 'tiep can']);
  if (!T) out.ads = 'không đọc được ADS REPORT';
  else {
    var cMo = T.col(/^month$/), cTy = T.col(/^type$/), cRe = T.col(/^tiep can/), cIn = T.col(/^ket qua/), cNm = T.col(/^event/);
    out.adsHead = { row: T.hr + 1, month: cMo, type: cTy, reach: cRe, inbox: cIn, name: cNm };
    out.ads = [];
    T.rows.forEach(function (r, i) {
      if ([cMo, cTy, cRe, cIn].every(function (c) { return c == null || r[c] === '' || r[c] === null; })) return;
      out.ads.push([T.hr + 2 + i, kind(r[cMo]), String(r[cTy] || ''), kind(r[cRe]), kind(r[cIn]), String(cNm != null ? r[cNm] || '' : '').slice(0, 30)]);
    });
  }
  var ctx = kscCtx_(SpreadsheetApp.getActive() || SpreadsheetApp.openById(KEY));
  var X = kscMktCollect_(mss, ctx.L.months.filter(function (m) { return m <= ctx.curYm; }));
  out.agg = X.ads;
  var mt = mss.getSheetByName('KPI MIR report');
  if (mt) { var lr = Math.min(mt.getLastRow(), 40), lc = Math.min(mt.getLastColumn(), 12), rg = mt.getRange(1, 1, lr, lc);
    var V = rg.getValues(), F = rg.getFormulas();
    out.mirTab = V.map(function (r, i) { return (i + 1) + ': ' + r.map(function (x, j) { return F[i][j] ? F[i][j] : kind(x); }).join(' ¦ '); }); }
  ['C17-01', 'C17-02'].forEach(function (code) {
    var r = ctx.L.rows[code]; if (r == null) return;
    out[code] = ctx.L.months.map(function (m) { return m + ' T=' + ctx.L.V[r][ctx.L.tCol[m]] + ' A=' + ctx.L.V[r][ctx.L.aCol[m]] + (ctx.L.F[r][ctx.L.aCol[m]] ? ' f=' + ctx.L.F[r][ctx.L.aCol[m]] : ''); });
  });
  return out;
}
