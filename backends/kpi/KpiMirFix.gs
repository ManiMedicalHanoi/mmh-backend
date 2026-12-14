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
  if (p.op === 'probe') return kscMirProbe_(p);   // 14/12/2026: thử ghi từng ô, báo lỗi lưu
  if (p.op === 'tab') { var ctx0 = kscCtx_(SpreadsheetApp.getActive() || SpreadsheetApp.openById(KEY)); return { ok: true, tab: kscMirTab_(SpreadsheetApp.openById(KSC.MKT_ID), ctx0) }; }   // dựng lại tab KPI MIR report ngay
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

/* ════════════════ TAB "KPI MIR report" (file MKT Online) THEO KỲ FY HIỆN TẠI — 10/12/2026 ════════════════
   Lỗi: tab là bản chép từ file FY67 (tháng 202510 → 202601) ⇒ không có tháng FY68 ⇒ Total Reach / Inbox = 0, MIR #DIV/0!,
   trong khi KPI (C17-01 / C17-02) tính từ ADS REPORT ra số thật ⇒ 2 nơi lệch.
   Nay: mỗi lượt đồng bộ MKT (kscMkt_) dựng lại bảng = 12 tháng FY của file KPI × Event / Product; Total Reach / Inbox = SUMIFS
   ADS REPORT (cột dò theo tên tiêu đề, cùng nguồn KPI đọc), MIR = Inbox ÷ Reach (số thật, ô hiển thị 0.00%), KPI MIR = Target tháng
   ở 3. Detail KPI (C17-01 / C17-02). Chỉ ghi ô khác nội dung đang có; bảng cũ khác kỳ ⇒ lưu tab ẩn "_Backup KPI MIR report" trước khi ghi. */
function kscMirTab_(mss, ctx) {
  var sh = mss.getSheetByName('KPI MIR report'); if (!sh) return { tab: 'KPI MIR report', changed: false, msg: 'không có tab' };
  var A = kscMktTable_(mss, KSC_MKT.ADS, ['month', 'tiep can']); if (!A) return { changed: false, msg: 'không đọc được ADS REPORT' };
  var aMo = A.col(/^month$/), aTy = A.col(/^type$/), aRe = A.col(/^tiep can/), aIn = A.col(/^ket qua/);
  if ([aMo, aTy, aRe, aIn].some(function (c) { return c == null; })) return { changed: false, msg: 'ADS REPORT thiếu cột' };
  var Lt = function (c) { var s = ''; c++; while (c > 0) { var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  var lr = sh.getLastRow(), lc = Math.max(sh.getLastColumn(), 9), V = sh.getRange(1, 1, Math.max(lr, 1), lc).getValues(), hr = -1, C = {};
  for (var i = 0; i < Math.min(V.length, 10) && hr < 0; i++) {
    var h = V[i].map(kscNorm_);
    if (h.indexOf('thang') >= 0 && h.some(function (x) { return /^total reach/.test(x); })) {
      hr = i; h.forEach(function (x, k) { if (x && C[x] == null) C[x] = k; });
    }
  }
  if (hr < 0) return { changed: false, msg: 'không thấy dòng tiêu đề' };
  var col = function (re) { var k = null; Object.keys(C).forEach(function (x) { if (k == null && re.test(x)) k = C[x]; }); return k; };
  var cM = col(/^thang$/), cC = col(/^chien dich/), cR = col(/^total reach/), cI = col(/^total inbox/), cMir = col(/^mir$/), cK = col(/^kpi mir/), cP = col(/^% completed/), cS = col(/^trang thai/);
  if ([cM, cC, cR, cI, cMir, cK].some(function (c) { return c == null; })) return { changed: false, msg: 'tab thiếu cột' };
  var c0 = Math.min(cM, cC, cR, cI, cMir, cK, cP == null ? 99 : cP, cS == null ? 99 : cS), c1 = Math.max(cM, cC, cR, cI, cMir, cK, cP || 0, cS || 0), w = c1 - c0 + 1;
  var L = ctx.L, months = L.months.slice(), want = [], ads = "'" + KSC_MKT.ADS + "'!";
  var tgt = function (code, m) { var r = L.rows[code]; if (r == null) return ''; var v = L.V[r][L.tCol[m]]; return v === '' || v == null ? '' : Number(v); };
  months.forEach(function (m) {
    [['Event', 'C17-01'], ['Product', 'C17-02']].forEach(function (t) {
      var r = hr + 2 + want.length, row = []; for (var k = 0; k < w; k++) row.push('');
      var put = function (c, v) { if (c != null) row[c - c0] = v; };
      var crit = ',' + ads + Lt(aMo) + ':' + Lt(aMo) + ',' + Lt(cM) + r + ',' + ads + Lt(aTy) + ':' + Lt(aTy) + ',' + Lt(cC) + r + ')';
      put(cM, m); put(cC, t[0]);
      put(cR, '=SUMIFS(' + ads + Lt(aRe) + ':' + Lt(aRe) + crit);
      put(cI, '=SUMIFS(' + ads + Lt(aIn) + ':' + Lt(aIn) + crit);
      var Re = ads + Lt(aRe) + ':' + Lt(aRe), In = ads + Lt(aIn) + ':' + Lt(aIn);   // 10/12/2026: MIR = trung bình MIR từng bài (dòng có Tiếp cận > 0)
      put(cMir, '=IFERROR(AVERAGE(FILTER(IFERROR(' + In + '/' + Re + ',0),' + ads + Lt(aMo) + ':' + Lt(aMo) + '=' + Lt(cM) + r + ',' + ads + Lt(aTy) + ':' + Lt(aTy) + '=' + Lt(cC) + r + ',ISNUMBER(' + Re + '),' + Re + '>0)),"")');
      put(cK, tgt(t[1], m));
      if (cP != null) put(cP, '=IF(OR(' + Lt(cMir) + r + '="",' + Lt(cK) + r + '=""),"",' + Lt(cMir) + r + '/' + Lt(cK) + r + ')');
      if (cS != null && cP != null) put(cS, '=IF(' + Lt(cP) + r + '="","",IF(' + Lt(cP) + r + '>=1,"Pass","Failed"))');
      want.push(row);
    });
  });
  var r0 = hr + 2, oldN = 0;
  for (var j = hr + 1; j < V.length; j++) { if (kscNorm_(V[j][cM]) === '' && kscNorm_(V[j][cC]) === '') break; oldN++; }
  var n = Math.max(oldN, want.length);
  if (r0 + n - 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), r0 + n - 1 - sh.getMaxRows());
  var rg = sh.getRange(r0, c0 + 1, n, w), curV = rg.getValues(), curF = rg.getFormulas(), chg = 0;
  var same = function (a, f, b) { if (typeof b === 'string' && b.charAt(0) === '=') return String(f).replace(/\s+/g, '') === b.replace(/\s+/g, ''); if (f) return false; return kscSame_(a, b) || (String(a) === String(b)); };
  for (var x = 0; x < n; x++) for (var y = 0; y < w; y++) { var b = x < want.length ? want[x][y] : ''; if (!same(curV[x][y], curF[x][y], b)) chg++; }
  if (!chg) return { tab: 'KPI MIR report', changed: false, rows: want.length };
  var stale = curV.slice(0, oldN).some(function (r) { var m = Number(r[cM - c0]); return m && months.indexOf(m) < 0; });
  if (stale) try {
    var bk = mss.getSheetByName('_Backup KPI MIR report');
    if (!bk) { bk = mss.insertSheet('_Backup KPI MIR report'); try { bk.hideSheet(); } catch (eH) {} }
    var keep = curV.slice(0, oldN).map(function (r, k) { return r.map(function (v, q) { return curF[k][q] ? "'" + curF[k][q] : v; }); });
    if (keep.length) bk.getRange(bk.getLastRow() + 2, 1, keep.length, w).setValues(keep);
  } catch (eB) {}
  var out = []; for (var z = 0; z < n; z++) out.push(z < want.length ? want[z] : want[0].map(function () { return ''; }));
  rg.setValues(out);
  var fmt = function (c, f) { if (c != null) try { sh.getRange(r0, c + 1, want.length, 1).setNumberFormat(f); } catch (eF) {} };
  fmt(cM, '0'); fmt(cR, '#,##0'); fmt(cI, '#,##0'); fmt(cMir, '0.00%'); fmt(cK, '0.00%'); fmt(cP, '0%');
  return { tab: 'KPI MIR report', changed: true, rows: want.length, cells: chg, backup: stale };
}

/* ════════════════ THỬ GHI MIR VÀO 3. DETAIL KPI (14/12/2026) ════════════════
   Hiện tượng: KPI SYNC STATUS báo "✓ OK · ghi 16 ô" mỗi lượt nhưng 3. Detail KPI vẫn giữ MIR cũ (tổng tin ÷ tổng tiếp cận)
   và nhật ký _CRM_SYNC_LOG dừng từ 08/12/2026 15:34 (lúc khoá sheet) ⇒ nghi lệnh ghi bị Google huỷ khi lưu dồn (flush).
   ?action=mirDiag&key=<8 ký tự cuối ID file KPI>&op=probe[&all=1]
     ghi TỪNG ô Actual tháng của C17-01 / C17-02 (all=1: cả C17-03 → C17-06) theo đúng số đồng bộ đang tính,
     mỗi ô flush riêng trong try/catch ⇒ trả ô nào ghi được / lỗi gì, đọc lại giá trị sau khi ghi; thử thêm 1 dòng _CRM_SYNC_LOG. */
function kscMirProbe_(p) {
  var KEY = '1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0';
  var ss = SpreadsheetApp.getActive() || SpreadsheetApp.openById(KEY), ctx = kscCtx_(ss), L = ctx.L, sh = ctx.sh, K = KSC_MKT.CODES;
  var months = L.months.filter(function (m) { return m <= ctx.curYm; });
  var X = kscMktCollect_(SpreadsheetApp.openById(KSC.MKT_ID), months), data = {};
  data[K.mirEvent] = {}; data[K.mirProduct] = {};
  if (p.all === '1') { data[K.postOnTime] = {}; data[K.content] = {}; data[K.designOnTime] = {}; data[K.score] = {}; }
  months.forEach(function (m) {
    ['event', 'product'].forEach(function (t) { var a = X.ads[t + '|' + m]; if (a && a.rs && a.rs.length) data[t === 'event' ? K.mirEvent : K.mirProduct][m] = kscAvg_(a.rs); });
    if (p.all === '1') {
      data[K.content][m] = X.links[m];
      if (X.plan[m] > 0) data[K.postOnTime][m] = X.onTime[m] / X.plan[m];
      if (X.hasOrder) { data[K.score][m] = X.pts[m]; if (X.req[m] > 0) data[K.designOnTime][m] = X.ok[m] / X.req[m]; }
    }
  });
  var out = { ok: true, op: 'probe', user: '', cells: [] };
  try { out.user = Session.getEffectiveUser().getEmail().replace(/@.*/, ''); } catch (eU) {}
  var lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return { ok: false, error: 'busy' };
  try {
    Object.keys(data).forEach(function (code) {
      var r = L.rows[code]; if (r == null) return;
      Object.keys(data[code]).forEach(function (k) {
        var m = Number(k), c = L.aCol[m]; if (c == null) return;
        var v = kscExact_(data[code][k]), was = L.V[r][c], rg = sh.getRange(r + 1, c + 1), o = { code: code, m: m, a1: rg.getA1Notation(), was: was, want: v };
        if (L.F[r][c]) { o.skip = 'ô có công thức'; out.cells.push(o); return; }
        try { rg.setValue(v); SpreadsheetApp.flush(); o.now = rg.getValue(); o.ok = kscSame_(o.now, v); }
        catch (eW) { o.ok = false; o.err = String(eW && eW.message || eW).slice(0, 200); }
        out.cells.push(o);
      });
    });
    try { kscLog_(ss, 'mkt · probe', 'push', 'thử ghi MIR theo trung bình từng chiến dịch'); SpreadsheetApp.flush(); out.log = 'ok'; }
    catch (eL) { out.log = String(eL && eL.message || eL).slice(0, 200); }
  } finally { lock.releaseLock(); }
  out.written = out.cells.filter(function (c) { return c.ok; }).length;
  out.failed = out.cells.filter(function (c) { return c.ok === false; }).length;
  return out;
}
