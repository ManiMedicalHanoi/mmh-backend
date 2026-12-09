/**
 * fb1.4 (09/12/2026, người dùng yêu cầu) — sheet "6. So sánh giá & đề xuất": giá trúng thầu chỉ tính lịch sử gần + bỏ lượt chờ xác minh.
 * Trước: cột K–Q (thấp nhất · cao nhất · bình quân · SL · gần nhất) đọc MỌI lượt 2019–2026 ở sheet 3 ⇒ 3 dòng gói 2023 IB2300090722
 * (Alcon 705.44P / 706.44 / 706.43, giá ≈ giá vốn, nghi sai) kéo giá bình quân xuống.
 * Nay: ô P4 "Giá thầu tính từ năm" (mặc định 2024) + ô S4 "TBMT không tính (chờ xác minh)" (mặc định IB2300090722) ⇒ mọi giá thầu ở mục A–D
 * chỉ tính lượt có Năm ≥ P4 và Số TBMT không nằm trong S4. Đổi 2 ô này, sheet tự tính lại. KHÔNG đụng sheet 1–5.
 * Web app: ?action=fbS6&key=…&op=dry|run|txt  (txt: &t=<JSON {"C64":"chữ",…}> ghi chữ vào ô KHÔNG có công thức của sheet 6)
 */
var FB6 = {
  NAME: '6. So sánh giá & đề xuất', GID: 777000601, T: "'3. Thầu đối thủ'!",
  FROM: 2024, EXCL: 'IB2300090722',
  CODE_ROWS: [31, 32, 33, 34, 35, 36, 38, 40, 41, 42, 43, 44, 45, 46, 47, 48],
  NOTE_ROWS: { 20: 31, 21: 32, 22: 33, 23: 34, 24: 35, 25: 36, 27: 38 }
};

function fbS6Sheet_(ss) {
  return ss.getSheets().filter(function (s) { return s.getSheetId() === FB6.GID || s.getName() === FB6.NAME; })[0];
}

/* lọc lượt thầu của mã ở ô $E<r>: đúng mã · Năm ≥ $P$4 · Số TBMT không nằm trong $S$4 */
function fbS6Sel_(r) {
  var T = FB6.T, c = function (x) { return T + '$' + x + '$7:$' + x; };
  return '(' + c('E') + '=$E' + r + ')*(' + c('B') + '>=$P$4)*(1-ISNUMBER(SEARCH(' + c('Q') + ';$S$4))*(LEN(' + c('Q') + ')>5))';
}
function fbS6Code_(r) {
  var T = FB6.T, c = function (x) { return T + '$' + x + '$7:$' + x; }, L = 'ARRAYFORMULA(LET(s;' + fbS6Sel_(r) + ';k;SUM(s);';
  return [
    '=' + L + 'IF(k=0;"";MIN(FILTER(' + c('M') + ';s))/$M$4)))',
    '=' + L + 'IF(k=0;"";MAX(FILTER(' + c('M') + ';s))/$M$4)))',
    '=' + L + 'IF(k=0;"";SUM(FILTER(' + c('N') + ';s))/SUM(FILTER(' + c('L') + ';s))/$M$4)))',
    '=' + L + 'IF(k=0;0;SUM(FILTER(' + c('L') + ';s)))))',
    '=' + L + 'IF(k=0;"";INDEX(FILTER(' + c('M') + ';s);k)/$M$4)))',
    '=' + L + 'IF(k=0;"";INDEX(FILTER(' + c('O') + ';s);k)&" · "&INDEX(FILTER(' + c('B') + ';s);k))))',
    '=' + L + 'IF(k=0;"";INDEX(FILTER(' + c('P') + ';s);k))))'
  ];
}
/* ghi chú cột T của bảng 1 (dòng 20–27): chỉ liệt kê lượt được tính + số lượt bị loại */
function fbS6Note_(r, tail) {
  var T = FB6.T, c = function (x) { return T + '$' + x + '$7:$' + x; };
  return '=ARRAYFORMULA(LET(s;' + fbS6Sel_(r) + ';k;SUM(s);a;COUNTIF(' + c('E') + ';$E' + r + ');' +
    'IF(k=0;"Thầu: chưa có lượt từ "&$P$4;"Thầu từ "&$P$4&": "&COUNTUNIQUE(FILTER(' + c('O') + ';s))&" BV · "&k&" gói · "&N' + r + '&" cái. "&' +
    'TEXTJOIN("; ";TRUE;FILTER(' + c('O') + '&" "&' + c('B') + '&": "&TEXT(' + c('M') + '/$M$4;"0.0")&" USD × "&' + c('L') + '&" cái";s)))' +
    '&IF(a>k;". Không tính "&(a-k)&" lượt cũ hơn "&$P$4&" hoặc chờ xác minh";"")' + (tail ? '&"' + tail + '"' : '') + '))';
}

function fbS6_(p) {
  var ss = fbSs_(), sh = fbS6Sheet_(ss), op = p.op || 'dry';
  if (!sh) return { ok: false, code: 'NO_SHEET6' };
  var chk = { E30: sh.getRange('E30').getDisplayValue(), D31: sh.getRange('D31').getDisplayValue(), D48: sh.getRange('D48').getDisplayValue(),
    B37: sh.getRange('B37').getDisplayValue(), B49: sh.getRange('B49').getDisplayValue(), O4: sh.getRange('O4').getDisplayValue(), R4: sh.getRange('R4').getDisplayValue() };
  var okLayout = /Mã tra/.test(chk.E30) && chk.D31 === '705.43P' && chk.D48 === 'AK-1670G' && /^Tổng/.test(chk.B37) && /^Tổng/.test(chk.B49);
  var out = { ok: true, op: op, sheet: sh.getName(), layout: okLayout, chk: chk };
  if (op === 'b1del') {
    var ld = LockService.getScriptLock(); if (!ld.tryLock(20000)) return { ok: false, code: 'BUSY' };
    try { return fbS6Del_(sh, out); } finally { ld.releaseLock(); }
  }
  if (op === 'b1add') {
    var la = LockService.getScriptLock(); if (!la.tryLock(20000)) return { ok: false, code: 'BUSY' };
    try { return fbS6Add_(ss, sh, out); } finally { la.releaseLock(); }
  }
  if (op === 'b1') {
    var lk = LockService.getScriptLock(); if (!lk.tryLock(20000)) return { ok: false, code: 'BUSY' };
    try { return fbS6B1_(ss, sh, out); } finally { lk.releaseLock(); }
  }
  if (op === 'dry') {
    out.text = ['C5', 'B51', 'C64', 'C65', 'C66', 'C67', 'C68'].map(function (a) { return a + ': ' + sh.getRange(a).getDisplayValue(); });
    out.vals = fbS6Vals_(sh);
    return out;
  }
  if (!okLayout) return { ok: false, code: 'LAYOUT', chk: chk };
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, code: 'BUSY' };
  try {
    if (op === 'txt') return fbS6Txt_(sh, p, out);
    if (op !== 'run') return { ok: false, code: 'OP' };
    // sao lưu nguyên sheet 6 (ẩn) trước khi ghi
    var bk = sh.copyTo(ss).setName('_Backup 6 ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd-MM HH.mm')); bk.hideSheet(); out.backup = bk.getName();
    // ô chọn ở hàng 4 (cùng kiểu nhãn / ô số đang có ở L4 / M4)
    sh.getRange('L4').copyTo(sh.getRange('O4'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    sh.getRange('L4').copyTo(sh.getRange('R4'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    sh.getRange('M4').copyTo(sh.getRange('P4'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    sh.getRange('M4').copyTo(sh.getRange('S4'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    if (!/Giá thầu tính từ/.test(chk.O4)) { sh.getRange('O4').setValue('Giá thầu tính từ năm (QĐ)'); sh.getRange('P4').setValue(FB6.FROM); }
    if (!/TBMT không tính/.test(chk.R4)) { sh.getRange('R4').setValue('TBMT không tính (chờ xác minh)'); sh.getRange('S4').setValue(FB6.EXCL); }
    sh.getRange('P4').setNumberFormat('0').setFontColor('#1154cc');
    sh.getRange('S4').setNumberFormat('@').setFontColor('#1154cc').setWrap(true);
    // cột K–Q từng mã
    FB6.CODE_ROWS.forEach(function (r) { sh.getRange(r, 11, 1, 7).setFormulas([fbS6Code_(r)]); });
    // dòng tổng: bình quân bỏ mã không có lượt nào trong kỳ
    [[37, 31, 36], [49, 40, 48]].forEach(function (x) {
      var a = x[1], b = x[2];
      sh.getRange(x[0], 13).setFormula('=IFERROR(SUMPRODUCT(IFERROR(M' + a + ':M' + b + '*1;0);N' + a + ':N' + b + ')/SUM(N' + a + ':N' + b + ');"")');
      sh.getRange(x[0], 20).setValue('Giá nhập BQ và giá thầu BQ tính theo số lượng, dòng ' + a + '–' + b + '; giá thầu chỉ tính lượt từ năm ở ô P4, bỏ TBMT ở ô S4');
    });
    // ghi chú bảng 1
    var tail = { 22: ". Lưu ý: tên HSMT 2024 ghi 'đầu vát', cần xác nhận mã", 23: ". Lưu ý: tên HSMT 2025 ghi 'đầu vát', cần xác nhận mã", 27: '. Dòng thầu chung 23G và 25G, không tính vào bình quân' };
    Object.keys(FB6.NOTE_ROWS).forEach(function (k) { sh.getRange(Number(k), 17).setFormula(fbS6Note_(FB6.NOTE_ROWS[k], tail[k] || '')); });
    sh.getRange('T32').setValue('Lượt 2023 (IB2300090722, 50 cái × 1.994.300) chờ xác minh hồ sơ gốc: không tính vào giá thầu');
    sh.getRange('T40').setValue('Lượt 2023 (IB2300090722, 2.660 cái × 1.869.112) chờ xác minh hồ sơ gốc: không tính vào giá thầu');
    sh.getRange('T41').setValue('Lượt 2023 (IB2300090722, 1.860 cái × 1.960.216) chờ xác minh hồ sơ gốc: không tính vào giá thầu');
    sh.getRange('T32').copyTo(sh.getRange('T40:T41'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    // tiêu đề cột nói rõ kỳ tính
    var H = function (a, f) { sh.getRange(a).setFormula(f); };
    H('K30', '="Giá trúng thầu"&CHAR(10)&"thấp nhất (USD)"&CHAR(10)&"QĐ từ "&$P$4');
    H('L30', '="Giá trúng thầu"&CHAR(10)&"cao nhất (USD)"&CHAR(10)&"QĐ từ "&$P$4');
    H('M30', '="Giá trúng thầu BQ"&CHAR(10)&"(USD, theo SL)"&CHAR(10)&"QĐ từ "&$P$4');
    H('N30', '="SL trúng thầu"&CHAR(10)&"(cái, từ "&$P$4&")"');
    H('L8', '="Giá trúng thầu cao nhất"&CHAR(10)&"· đối thủ cùng loại 1 lần"&CHAR(10)&"(USD, QĐ từ "&$P$4&")"');
    H('M8', '="Giá trúng thầu BQ"&CHAR(10)&"· đối thủ cùng loại 1 lần"&CHAR(10)&"(USD, QĐ từ "&$P$4&")"');
    H('J14', '="Giá trúng thầu"&CHAR(10)&"thấp nhất (USD)"&CHAR(10)&"QĐ từ "&$P$4');
    H('K14', '="Giá trúng thầu"&CHAR(10)&"cao nhất (USD)"&CHAR(10)&"QĐ từ "&$P$4');
    H('L14', '="Giá trúng thầu"&CHAR(10)&"bình quân (USD)"&CHAR(10)&"QĐ từ "&$P$4');
    SpreadsheetApp.flush();
    out.vals = fbS6Vals_(sh);
    out.errors = sh.getDataRange().getDisplayValues().reduce(function (n, r) { return n + r.filter(function (x) { return /^#(REF|VALUE|N\/A|NAME|DIV|ERROR)/.test(x); }).length; }, 0);
  } finally { lock.releaseLock(); }
  return out;
}

function fbS6Txt_(sh, p, out) {
  var t = JSON.parse(p.t || '{}'), done = [];
  Object.keys(t).forEach(function (a) {
    if (!/^[B-T]([5-9]|[1-6]\d|70)$/.test(a)) throw new Error('Ô ngoài vùng cho phép: ' + a);
    var rg = sh.getRange(a); if (rg.getFormula()) throw new Error('Ô có công thức: ' + a);
    rg.setValue(t[a]); done.push(a);
  });
  out.set = done; return out;
}

function fbS6Vals_(sh) {
  var pick = function (a1) { return sh.getRange(a1).getDisplayValues().map(function (r, i) { return (sh.getRange(a1).getRow() + i) + ': ' + r.join(' ¦ '); }); };
  return { r4: pick('B4:T4'), a: pick('B9:N9'), b1: pick('B15:T27'), b2: pick('B31:T49'), d: pick('B55:L61') };
}

/* fb1.5 (09/12/2026, người dùng yêu cầu): XOÁ từ "C. BẢNG 2" trở xuống (bảng 2, mục D, mục E) + thêm 2 cột SL trúng thầu 2025 / 2026 vào bảng 1.
 * Bảng 1 (dòng 20–27) và mục A (L9 / M9) trước lấy số từ bảng 2 ⇒ chuyển công thức đọc thẳng sheet 3 / sheet 5 theo mã ở cột C (cùng lọc P4 / S4).
 * ?action=fbS6&key=…&op=b1 */
function fbS6B1_(ss, sh, out) {
  var T = FB6.T, S5 = "'5. Thầu & nhập khẩu theo mã'!", c = function (x) { return T + '$' + x + '$7:$' + x; };
  if (!/^C\. BẢNG 2/.test(sh.getRange('B29').getDisplayValue())) return { ok: false, code: 'LAYOUT_B2', B29: sh.getRange('B29').getDisplayValue() };
  // sheet khác có công thức trỏ vào sheet 6 từ dòng 29 trở xuống ⇒ dừng
  var refs = [];
  ss.getSheets().forEach(function (s) {
    if (s.getSheetId() === sh.getSheetId() || /^_Backup/.test(s.getName())) return;
    s.getDataRange().getFormulas().forEach(function (r, i) { r.forEach(function (f, j) {
      if (f && f.indexOf('6. So sánh') >= 0) { var m = f.match(/6\. So sánh giá & đề xuất'!\$?[A-Z]+\$?(\d+)/g) || []; m.forEach(function (x) { if (Number(x.match(/(\d+)$/)[1]) >= 29) refs.push(s.getName() + '!' + s.getRange(i + 1, j + 1).getA1Notation() + ' ' + x); }); }
    }); });
  });
  if (refs.length) return { ok: false, code: 'REFS', refs: refs };
  var bk = sh.copyTo(ss).setName('_Backup 6 b1 ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd-MM HH.mm')); bk.hideSheet(); out.backup = bk.getName();
  // bảng 1 dòng 20–27 → mã tra ở bảng 2
  var map = { 20: 31, 21: 32, 22: 33, 23: 34, 24: 35, 25: 36, 27: 38 };
  var tails = { 22: ". Lưu ý: tên HSMT 2024 ghi 'đầu vát', cần xác nhận mã", 23: ". Lưu ý: tên HSMT 2025 ghi 'đầu vát', cần xác nhận mã", 27: '. Dòng thầu chung 23G và 25G, không tính vào bình quân' };
  Object.keys(map).forEach(function (k) {
    var r = Number(k), b = map[k];
    var v = sh.getRange(r, 2, 1, 3).getDisplayValues()[0], key = sh.getRange(b, 5).getDisplayValue();
    sh.getRange(r, 2, 1, 3).setValues([[v[0], key, v[2]]]);
    var sel = '(' + c('E') + '=$C' + r + ')*(' + c('B') + '>=$P$4)*(1-ISNUMBER(SEARCH(' + c('Q') + ';$S$4))*(LEN(' + c('Q') + ')>5))';
    var L = 'ARRAYFORMULA(LET(s;' + sel + ';k;SUM(s);';
    var imp = '=IFERROR(LET(v;VALUE(INDEX(' + S5 + '$V:$V;MATCH($C' + r + ';' + S5 + '$D:$D;0)));IF(v=0;"";v));"")';
    sh.getRange(r, 5).setFormula(imp);
    sh.getRange(r, 7).setFormula('=E' + r);
    sh.getRange(r, 9, 1, 4).setFormulas([[
      '=' + L + 'IF(k=0;"";INDEX(FILTER(' + c('M') + ';s);k)/$M$4)))',
      '=' + L + 'IF(k=0;"";MIN(FILTER(' + c('M') + ';s))/$M$4)))',
      '=' + L + 'IF(k=0;"";MAX(FILTER(' + c('M') + ';s))/$M$4)))',
      '=' + L + 'IF(k=0;"";SUM(FILTER(' + c('N') + ';s))/SUM(FILTER(' + c('L') + ';s))/$M$4)))'
    ]]);
    sh.getRange(r, 16).setFormula('=' + L + 'IF(k=0;"";INDEX(FILTER(' + c('P') + ';s);k))))');
    sh.getRange(r, 17).setFormula('=ARRAYFORMULA(LET(s;' + sel + ';k;SUM(s);a;COUNTIF(' + c('E') + ';$C' + r + ');n;IF(k=0;0;SUM(FILTER(' + c('L') + ';s)));' +
      'IF(k=0;"Thầu: chưa có lượt từ "&$P$4;"Thầu từ "&$P$4&": "&COUNTUNIQUE(FILTER(' + c('O') + ';s))&" BV · "&k&" gói · "&n&" cái. "&' +
      'TEXTJOIN("; ";TRUE;FILTER(' + c('O') + '&" "&' + c('B') + '&": "&TEXT(' + c('M') + '/$M$4;"0.0")&" USD × "&' + c('L') + '&" cái";s)))' +
      '&IF(a>k;". Không tính "&(a-k)&" lượt cũ hơn "&$P$4&" hoặc chờ xác minh";"")' + (tails[r] ? '&"' + tails[r] + '"' : '') + '))');
    sh.getRange(r, 18, 1, 2).setFormulas([[2025, 2026].map(function (y) { return '=SUMIFS(' + c('L') + ';' + c('E') + ';$C' + r + ';' + c('B') + ';' + y + ')'; })]);
  });
  // dòng 26: bình quân 6 mã 25G (dòng 20–25)
  var sel6 = 'ISNUMBER(MATCH(' + c('E') + ';$C$20:$C$25;0))*(' + c('B') + '>=$P$4)*(1-ISNUMBER(SEARCH(' + c('Q') + ';$S$4))*(LEN(' + c('Q') + ')>5))';
  var L6 = '=ARRAYFORMULA(LET(s;' + sel6 + ';k;SUM(s);';
  var q6 = 'IFERROR(VALUE(XLOOKUP($C$20:$C$25;' + S5 + '$D:$D;' + S5 + '$U:$U;0));0)';
  sh.getRange('E26').setFormula('=ARRAYFORMULA(IFERROR(SUMPRODUCT(IFERROR($E$20:$E$25*1;0);' + q6 + ')/SUMPRODUCT((IFERROR($E$20:$E$25*1;0)>0)*' + q6 + ');""))');
  sh.getRange('G26').setFormula('=E26');
  sh.getRange('J26:L26').setFormulas([[
    L6 + 'IF(k=0;"";MIN(FILTER(' + c('M') + ';s))/$M$4)))',
    L6 + 'IF(k=0;"";MAX(FILTER(' + c('M') + ';s))/$M$4)))',
    L6 + 'IF(k=0;"";SUM(FILTER(' + c('N') + ';s))/SUM(FILTER(' + c('L') + ';s))/$M$4)))'
  ]]);
  sh.getRange('R26:S26').setFormulas([['=SUM(R20:R25)', '=SUM(S20:S25)']]);
  sh.getRange('Q26').setValue('Giá nhập BQ theo SL nhập; giá thầu BQ theo SL trúng thầu (lượt từ năm ở ô P4, bỏ TBMT ở ô S4)');
  // tiêu đề + định dạng 2 cột mới
  sh.getRange('N14').copyTo(sh.getRange('R14:S14'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  sh.getRange('R14:S14').setValues([['SL trúng thầu\n2025\n(cái)', 'SL trúng thầu\n2026\n(cái)']]);
  sh.getRange('N15:N27').copyTo(sh.getRange('R15:S27'), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
  sh.getRange('R15:S27').setNumberFormat('#,##0;-#,##0;"–"').setHorizontalAlignment('right');
  sh.getRange('R26:S26').setFontWeight('bold');
  sh.setColumnWidths(18, 2, 92);
  // mục A lấy từ dòng bình quân của bảng 1
  sh.getRange('L9').setFormula('=K26'); sh.getRange('M9').setFormula('=L26');
  SpreadsheetApp.flush();
  // xoá từ bảng 2 trở xuống
  var last = sh.getMaxRows();
  sh.getRange(29, 1, last - 28, sh.getMaxColumns()).breakApart();
  sh.deleteRows(29, last - 28);
  sh.insertRowsAfter(28, 5);
  SpreadsheetApp.flush();
  out.vals = { r4: sh.getRange('B4:T4').getDisplayValues(), a: sh.getRange('B9:N9').getDisplayValues(), b1: sh.getRange('B14:S28').getDisplayValues().map(function (r, i) { return (14 + i) + ': ' + r.join(' ¦ '); }) };
  out.rows = sh.getMaxRows();
  out.errors = sh.getDataRange().getDisplayValues().reduce(function (n, r) { return n + r.filter(function (x) { return /^#(REF|VALUE|N\/A|NAME|DIV|ERROR)/.test(x); }).length; }, 0);
  return out;
}

/* fb1.6 (09/12/2026, người dùng yêu cầu): bảng 1 thêm các dòng kìm gói BV Mắt TP.HCM 2026 (IB2500489278) còn thiếu — tham khảo, không tính BQ 25G.
 * Chép nguyên dòng 27 (công thức + định dạng) xuống dòng mới rồi đổi hãng / mã / dạng + ghi chú. Sửa giá nhập dòng FCI (tra sheet 5 bằng S9.6018.25).
 * ?action=fbS6&key=…&op=b1add */
var FB6_ADD = [
  ['Rumex', '12-304-25DP', 'Kẹp gắp đầu nhám 25G (MANI không có)', '. Tham khảo: MANI không có đầu nhám, không tính vào bình quân 25G'],
  ['Rumex', '12-304-23DP', 'Kẹp gắp đầu nhám 23G (MANI không có)', '. Tham khảo: MANI không có đầu nhám và cỡ 23G, không tính vào bình quân 25G'],
  ['AKTIVE', 'AK-1670G', 'Tweezer Grip (kẹp đầu) 23G', '. Tham khảo: MANI không có cỡ 23G, không tính vào bình quân 25G']
];
function fbS6Add_(ss, sh, out) {
  var T = FB6.T, S5 = "'5. Thầu & nhập khẩu theo mã'!", c = function (x) { return T + '$' + x + '$7:$' + x; };
  if (!/^FCI$/.test(sh.getRange('B27').getDisplayValue()) || !/^Bình quân/.test(sh.getRange('B26').getDisplayValue())) return { ok: false, code: 'LAYOUT', B27: sh.getRange('B27').getDisplayValue() };
  var have = sh.getRange('C20:C40').getDisplayValues().map(function (r) { return r[0]; });
  var bk = sh.copyTo(ss).setName('_Backup 6 add ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd-MM HH.mm')); bk.hideSheet(); out.backup = bk.getName();
  sh.getRange('E27').setFormula('=IFERROR(LET(v;VALUE(INDEX(' + S5 + '$V:$V;MATCH("S9.6018.25";' + S5 + '$D:$D;0)));IF(v=0;"";v));"")');
  var r = 27, added = [];
  FB6_ADD.forEach(function (a) {
    if (have.indexOf(a[1]) >= 0) return;
    r++;
    while (sh.getRange(r, 2).getDisplayValue() !== '') r++;
    sh.getRange('B27:S27').copyTo(sh.getRange(r, 2, 1, 18));
    sh.getRange(r, 2, 1, 3).setValues([[a[0], a[1], a[2]]]);
    sh.getRange(r, 5).setFormula('=IFERROR(LET(v;VALUE(INDEX(' + S5 + '$V:$V;MATCH($C' + r + ';' + S5 + '$D:$D;0)));IF(v=0;"";v));"")');
    var sel = '(' + c('E') + '=$C' + r + ')*(' + c('B') + '>=$P$4)*(1-ISNUMBER(SEARCH(' + c('Q') + ';$S$4))*(LEN(' + c('Q') + ')>5))';
    sh.getRange(r, 17).setFormula('=ARRAYFORMULA(LET(s;' + sel + ';k;SUM(s);a;COUNTIF(' + c('E') + ';$C' + r + ');n;IF(k=0;0;SUM(FILTER(' + c('L') + ';s)));' +
      'IF(k=0;"Thầu: chưa có lượt từ "&$P$4;"Thầu từ "&$P$4&": "&COUNTUNIQUE(FILTER(' + c('O') + ';s))&" BV · "&k&" gói · "&n&" cái. "&' +
      'TEXTJOIN("; ";TRUE;FILTER(' + c('O') + '&" "&' + c('B') + '&": "&TEXT(' + c('M') + '/$M$4;"0.0")&" USD × "&' + c('L') + '&" cái";s)))' +
      '&IF(a>k;". Không tính "&(a-k)&" lượt cũ hơn "&$P$4&" hoặc chờ xác minh";"")&"' + a[3] + '"))');
    added.push(r + ': ' + a[1]);
  });
  SpreadsheetApp.flush();
  out.added = added;
  out.vals = sh.getRange('B20:S' + Math.max(r, 27)).getDisplayValues().map(function (x, i) { return (20 + i) + ': ' + x.join(' ¦ '); });
  out.errors = sh.getDataRange().getDisplayValues().reduce(function (n, x) { return n + x.filter(function (y) { return /^#(REF|VALUE|N\/A|NAME|DIV|ERROR)/.test(y); }).length; }, 0);
  return out;
}

/* fb1.7 (09/12/2026): người dùng đổi ý — các dòng TP.HCM 2026 không cùng loại 25G ⇒ gỡ (xoá sạch dòng có mã trong FB6_ADD ở dưới dòng 27). ?action=fbS6&key=…&op=b1del */
function fbS6Del_(sh, out) {
  var codes = FB6_ADD.map(function (a) { return a[1]; }), del = [];
  var v = sh.getRange('C28:C40').getDisplayValues();
  v.forEach(function (r, i) { if (codes.indexOf(r[0]) >= 0) { var row = 28 + i; sh.getRange(row, 2, 1, 18).clear(); sh.getRange(row, 2, 1, 18).clearDataValidations(); del.push(row + ': ' + r[0]); } });
  SpreadsheetApp.flush();
  out.removed = del;
  out.vals = sh.getRange('B20:S31').getDisplayValues().map(function (x, i) { return (20 + i) + ': ' + x.join(' ¦ '); });
  out.errors = sh.getDataRange().getDisplayValues().reduce(function (n, x) { return n + x.filter(function (y) { return /^#(REF|VALUE|N\/A|NAME|DIV|ERROR)/.test(y); }).length; }, 0);
  return out;
}
