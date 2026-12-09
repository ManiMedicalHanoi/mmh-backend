/**
 * Dựng 3 sheet MỚI nối tiếp mạch file "Giá Kìm vi phẫu & Móc mở vùng bè…" (07/12/2026, chị Hà yêu cầu):
 *   3. Thầu đối thủ · 4. Nhập khẩu (cùng cột: năm · hãng · mã · phân loại · cỡ · dùng 1 lần / nhiều lần · cán · mã MANI tương đương · số lượng)
 *   5. Thầu & nhập khẩu theo mã (cùng 1 view, toàn công thức đọc sheet 3 + 4, đối chiếu sheet 1).
 * KHÔNG đụng sheet "1. Giá & biên NPP" và "2. Ý kiến NPP & phản hồi" (chỉ đọc ô của sheet 1 bằng công thức ở sheet 4 / 5).
 * Chạy: menu MMH ▸ Dựng lại sheet 3–5 · hoặc web app ?action=fbBuild&key=…&op=dry|run
 * Chỉ kìm vi phẫu (kìm, panh bóc màng dịch kính võng mạc) — không làm móc mở vùng bè (người dùng chốt: chưa có dữ liệu).
 */
var FBB = {
  S3: '3. Thầu đối thủ', S4: '4. Nhập khẩu', S5: '5. Thầu & nhập khẩu theo mã', S1: '1. Giá & biên NPP', AFTER: '2. Ý kiến NPP & phản hồi',
  C: { ink: '#21384f', sub: '#5f7085', txt: '#2c3947', blue: '#1154cc', bar: '#35506b', head: '#eaf0f8', alt: '#f3f5f8', red: '#c25f5c', line: '#d9e1ea', white: '#ffffff' },
  F: 'Lexend', R0: 8, RMAX: 1000,
  USE: ['Dùng 1 lần', 'Đầu kìm 1 lần, tay cầm dùng lại', 'Dùng nhiều lần', 'Dùng nhiều lần (chưa xác nhận)', 'Chưa xác định'],
  BRANDS: ['Alcon', 'Vortex', 'Rumex', 'Geuder', 'FCI', 'AKTIVE', 'Speedway', 'Cilita', 'Eye Technology', 'Katena'],
  YT: [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026], YI: [2025, 2026]
};

function fbRoute_(p) {
  if (p.action === 'fbBuild') return fbBuild_(p);
  if (p.action === 'fbS6') return fbS6_(p);
  return { ok: false, code: 'ACTION' };
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MMH').addItem('Dựng lại sheet 3–5 (thầu đối thủ · nhập khẩu)', 'fbBuildMenu').addToUi();
}
function fbBuildMenu() {
  var ui = SpreadsheetApp.getUi();
  if (ui.alert('Dựng lại sheet 3, 4, 5', 'Ghi lại toàn bộ 3 sheet "' + FBB.S3 + '", "' + FBB.S4 + '", "' + FBB.S5 + '" từ dữ liệu trong script. Sheet 1 và 2 không bị đụng tới. Tiếp tục?', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  var r = fbBuild_({ op: 'run' });
  ui.alert('Xong', JSON.stringify(r.check || r, null, 1).slice(0, 1500), ui.ButtonSet.OK);
}

function fbBuild_(p) {
  var ss = fbSs_(), op = p.op || 'dry';
  var out = { ok: true, op: op, tender: FB_T.length, imp: FB_I.length, excl: FB_X.length, sheets: ss.getSheets().map(function (s) { return s.getName(); }) };
  if (op !== 'run') return out;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, code: 'BUSY' };
  try {
    var s3 = fbSheet_(ss, FBB.S3, 0), s4 = fbSheet_(ss, FBB.S4, 1), s5 = fbSheet_(ss, FBB.S5, 2);
    var n3 = fbBuild3_(s3), n4 = fbBuild4_(s4), r5 = fbBuild5_(s5, n3, n4);
    if (fbSemi_(ss)) out.sepFixed = [s3, s4, s5].map(fbFixSep_);
    SpreadsheetApp.flush();
    out.check = fbCheck_(s5, r5);
    out.gid = { s3: s3.getSheetId(), s4: s4.getSheetId(), s5: s5.getSheetId() };
  } finally { lock.releaseLock(); }
  return out;
}

/* lấy / tạo sheet đúng tên, đặt ngay sau sheet 2; sheet đã có ⇒ xoá sạch nội dung + định dạng của CHÍNH sheet đó */
function fbSheet_(ss, name, k) {
  if (/^[12]\./.test(name)) throw new Error('Không được ghi sheet 1 / 2');
  var after = ss.getSheetByName(FBB.AFTER), idx = after ? after.getIndex() + k : ss.getSheets().length;
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name, idx);
  else {
    sh.getFilter() && sh.getFilter().remove();
    sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart();
    sh.clear(); sh.clearConditionalFormatRules();
    sh.getDataRange().clearDataValidations();
    sh.setFrozenRows(0); sh.setFrozenColumns(0);
  }
  return sh;
}

function fbEnsure_(sh, rows, cols) {
  if (sh.getMaxRows() < rows) sh.insertRowsAfter(sh.getMaxRows(), rows - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());
}

/* khung chung giống sheet 1: tiêu đề · phụ đề + ghi chú · dòng số chính · thanh mục · Nguồn · tiêu đề cột */
function fbFrame_(sh, o) {
  var C = FBB.C, F = FBB.F, nc = o.cols;
  fbEnsure_(sh, Math.max(o.rows, 60), nc + 1);
  var all = sh.getRange(1, 1, sh.getMaxRows(), nc + 1);
  all.setFontFamily(F).setFontSize(10).setFontColor(C.txt).setVerticalAlignment('middle').setWrap(true);
  sh.setColumnWidth(1, 24);
  o.widths.forEach(function (w, i) { sh.setColumnWidth(i + 2, w); });
  sh.getRange('B2').setValue(o.title).setFontSize(16).setFontWeight('bold').setFontColor(C.ink).setWrap(false);
  sh.getRange(3, 2, 1, 4).merge().setValue(o.sub).setFontStyle('italic').setFontColor(C.sub);
  sh.getRange(3, 6, 1, nc - 4).merge().setValue(o.note).setFontSize(9).setFontColor(C.sub);
  sh.getRange(5, 2, 1, nc).setBackground(C.bar).setFontColor(C.white).setFontWeight('bold').setFontSize(12);
  sh.getRange(5, 2).setValue(o.bar).setWrap(false);
  sh.getRange(6, 2).setValue('Nguồn').setFontWeight('bold').setFontColor(C.sub).setVerticalAlignment('top');
  sh.getRange(6, 6, 1, nc - 4).merge().setValue(o.src).setFontSize(9).setFontColor(C.sub).setVerticalAlignment('top');
  [20, 36, 30, 36, 30, 64].forEach(function (h, i) { sh.setRowHeight(i + 1, h); });
  if (o.head) {
    sh.getRange(7, 2, 1, o.head.length).setValues([o.head]).setFontWeight('bold').setFontColor(C.ink).setBackground(C.head)
      .setHorizontalAlignment('center').setVerticalAlignment('middle');
    sh.setRowHeight(7, 58);
  }
}

/* dòng số chính (hàng 4) giống sheet 1: nhãn đậm + giá trị */
function fbKeys_(sh, pairs) {
  var C = FBB.C, col = 2;
  pairs.forEach(function (pr, i) {
    var lb = sh.getRange(4, col), v = sh.getRange(4, col + 1);
    lb.setValue(pr[0]).setFontWeight('bold').setFontColor(C.ink).setFontSize(i ? 9 : 10).setHorizontalAlignment(i ? 'right' : 'left');
    if (/^=/.test(String(pr[1]))) v.setFormula(pr[1]); else v.setValue(pr[1]);
    v.setFontWeight('bold').setFontColor(C.ink).setHorizontalAlignment('left').setNumberFormat(pr[2] || '#,##0');
    col += 2;
  });
}

function fbDay_(d) { return d ? d : ''; }   // ghi chữ yyyy-mm-dd ⇒ Sheets tự đọc thành ngày (không setValue Date: file vùng VN có thể đảo ngày ↔ tháng)

function fbUseStyle_(sh, a1) {
  var C = FBB.C, rg = sh.getRange(a1);
  var rules = sh.getConditionalFormatRules();
  rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('Dùng nhiều lần').setFontColor(C.red).setBold(true).setRanges([rg]).build());
  rules.push(SpreadsheetApp.newConditionalFormatRule().whenTextStartsWith('Đầu kìm 1 lần').setFontColor(C.red).setBold(true).setRanges([rg]).build());
  sh.setConditionalFormatRules(rules);
  rg.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(FBB.USE, true).setAllowInvalid(true).build());
}

/* nền xen kẽ theo năm (cột Năm = cột B) */
function fbBand_(sh, r0, rows, nc, yearIdx) {
  var bg = [], prev = null, on = false;
  rows.forEach(function (r) { if (r[yearIdx] !== prev) { on = !on; prev = r[yearIdx]; } bg.push(new Array(nc).fill(on ? FBB.C.white : FBB.C.alt)); });
  if (bg.length) sh.getRange(r0, 2, bg.length, nc).setBackgrounds(bg);
}

/* ───── 3. Thầu đối thủ ───── */
function fbBuild3_(sh) {
  var C = FBB.C, R0 = FBB.R0, n = FB_T.length, nc = 17, R1 = R0 + n - 1;
  fbFrame_(sh, {
    cols: nc, rows: R1 + 10,
    widths: [56, 86, 84, 170, 300, 170, 64, 150, 170, 180, 80, 112, 128, 160, 220, 112, 380],
    title: 'THẦU ĐỐI THỦ · KÌM VI PHẪU',
    sub: 'Kết quả trúng thầu kìm, panh bóc màng dịch kính võng mạc của các hãng tại Việt Nam · 2019 – 07/2026',
    note: 'Chữ xanh dương = số nhập tay · chữ đen = công thức. Mỗi dòng = 1 mặt hàng trúng thầu; đơn giá VND/cái đã gồm VAT. Chữ đỏ ở cột "Dùng 1 lần / nhiều lần" = loại MANI không có (dùng lại / cán rời). Mã MANI tương đương theo dạng đầu kìm (như cột Mã ở sheet 1); MANI chỉ có 25G / 27G. Cùng cột với sheet "4. Nhập khẩu"; tổng hợp theo mã ở sheet "5. Thầu & nhập khẩu theo mã".',
    bar: 'KẾT QUẢ TRÚNG THẦU THEO NĂM · MÃ · PHÂN LOẠI · DÙNG 1 LẦN HAY NHIỀU LẦN',
    src: 'KQTT nhãn khoa muasamcong (quyết định 2023 – 07/2026) + file "Panh bóc màng (Vitreous forcep) _Tender" của Product Team (2019 – 2025) + kết quả bot tải 2026 (BV Mắt Hải Phòng). Dùng 1 lần / nhiều lần, cán liền / rời: FDA GUDID, catalogue hãng, tờ khai, HSMT (cột Ghi chú ghi căn cứ từng dòng; chi tiết: tài liệu "Kìm vi phẫu MANI so với đối thủ" 03/12/2026). Năm = năm ra quyết định trúng thầu.',
    head: ['Năm', 'Ngày QĐ', 'Hãng', 'Mã', 'Tên hàng trong HSMT', 'Phân loại\n(dạng đầu kìm)', 'Cỡ', 'Dùng 1 lần /\nnhiều lần', 'Cán (tay cầm)', 'Mã MANI tương đương', 'Số lượng\n(cái)', 'Đơn giá trúng thầu\n(VND/cái)', 'Thành tiền\n(VND)', 'Bệnh viện\n(chủ đầu tư)', 'Nhà thầu trúng', 'Số TBMT', 'Ghi chú · nguồn · căn cứ']
  });
  var rows = FB_T.map(function (r) { return [r[0], fbDay_(r[1]), r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10], r[11], null, r[12], r[13], r[14], r[15]]; });
  sh.getRange(R0, 2, n, nc).setValues(rows);
  sh.getRange(R0, 14, n, 1).setFormulas(rows.map(function (r, i) { return ['=IF(OR(L' + (R0 + i) + '="",M' + (R0 + i) + '=""),"",L' + (R0 + i) + '*M' + (R0 + i) + ')']; }));
  fbBand_(sh, R0, rows, nc, 0);
  sh.getRange(R0, 2, n, 1).setHorizontalAlignment('center').setNumberFormat('0');
  sh.getRange(R0, 3, n, 1).setNumberFormat('dd/mm/yyyy').setHorizontalAlignment('center');
  sh.getRange(R0, 4, n, 1).setFontWeight('bold').setFontColor(C.ink);
  sh.getRange(R0, 5, n, 1).setFontColor(C.ink);
  sh.getRange(R0, 8, n, 1).setHorizontalAlignment('center');
  sh.getRange(R0, 11, n, 1).setFontSize(9).setFontColor(C.sub);
  sh.getRange(R0, 12, n, 2).setFontColor(C.blue).setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(R0, 14, n, 1).setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(R0, 16, n, 3).setFontSize(9).setFontColor(C.sub);
  sh.getRange(R0, 18, n, 1).setFontSize(9).setFontColor(C.sub);
  fbUseStyle_(sh, 'I' + R0 + ':I' + FBB.RMAX);
  // dòng tổng
  var rt = R1 + 1;
  sh.getRange(rt, 2, 1, nc).setBackground(C.head).setFontWeight('bold').setFontColor(C.ink);
  sh.getRange(rt, 3).setValue('Tổng ' + n + ' lượt trúng thầu');
  sh.getRange(rt, 12).setFormula('=SUM(L' + R0 + ':L' + R1 + ')').setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(rt, 13).setFormula('=IFERROR(N' + rt + '/L' + rt + ',"")').setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(rt, 14).setFormula('=SUM(N' + R0 + ':N' + R1 + ')').setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(rt, 15).setValue('Đơn giá ở dòng tổng = bình quân gia quyền').setFontSize(9).setFontColor(C.sub).setFontWeight('normal');
  fbKeys_(sh, [
    ['Lượt trúng thầu', '=COUNTA(D' + R0 + ':D' + R1 + ')'],
    ['Tổng SL (cái)', '=SUM(L' + R0 + ':L' + R1 + ')'],
    ['Bệnh viện', '=COUNTA(UNIQUE(O' + R0 + ':O' + R1 + '))'],
    ['% SL dùng 1 lần', '=IFERROR(SUMIFS(L' + R0 + ':L' + R1 + ',I' + R0 + ':I' + R1 + ',"Dùng 1 lần")/L' + rt + ',"")', '0.0%'],
    ['% SL đầu 1 lần + tay cầm dùng lại', '=IFERROR(SUMIFS(L' + R0 + ':L' + R1 + ',I' + R0 + ':I' + R1 + ',"Đầu kìm*")/L' + rt + ',"")', '0.0%'],
    ['Lượt dùng nhiều lần', '=COUNTIFS(I' + R0 + ':I' + R1 + ',"Dùng nhiều lần*")']
  ]);
  sh.setFrozenRows(7); sh.setFrozenColumns(5);
  sh.getRange(7, 2, n + 1, nc).createFilter();
  sh.getRange(R0, 2, n, nc).setBorder(null, null, true, null, null, true, C.line, SpreadsheetApp.BorderStyle.SOLID);
  return { r0: R0, r1: R1 };
}

/* ───── 4. Nhập khẩu ───── */
function fbBuild4_(sh) {
  var C = FBB.C, R0 = FBB.R0, n = FB_I.length, nc = 22, R1 = R0 + n - 1, s1 = "'" + FBB.S1 + "'";
  fbFrame_(sh, {
    cols: nc, rows: R1 + FB_X.length + 12,
    widths: [56, 86, 84, 150, 300, 170, 64, 150, 170, 180, 80, 92, 104, 180, 200, 170, 380, 72, 64, 64, 96, 96],
    title: 'NHẬP KHẨU · KÌM VI PHẪU',
    sub: 'Tờ khai hải quan HS 90185000: kìm, panh bóc màng dịch kính võng mạc · 01/2025 – 06/2026',
    note: 'Chữ xanh dương = số nhập tay · chữ đen = công thức. Số lượng (cái) = SL khai báo × số cái/hộp; giá nhập = đơn giá khai báo ÷ số cái/hộp (giá khai hải quan, chưa thuế, chưa lãi NPP); giá VND dùng tỷ giá quy đổi giá nhập ở sheet 1 (ô Q4), cùng cách tính cột E–F sheet 1. Cùng cột với sheet "3. Thầu đối thủ" (B–K). Chỉ lấy dòng đúng là kìm, panh bóc màng dịch kính võng mạc; dòng đã xem nhưng không tính ở cuối sheet.',
    bar: 'TỜ KHAI NHẬP KHẨU THEO NĂM · MÃ · PHÂN LOẠI · DÙNG 1 LẦN HAY NHIỀU LẦN',
    src: 'Tờ khai HS 90185000: file "Nhãn khoa 2025" (02/01 – 21/11/2025, 4.732 dòng) + file "90185000 _2025-01.06.2026" trên Drive (22/11/2025 – 01/06/2026). Năm = năm đăng ký tờ khai. 2020 – 2024: chưa có tờ khai chi tiết (sheet 1 ghi bình quân giá 2020 – 2025 theo số liệu Hùng Vĩ). Số SL nhập 02/01 – 20/11/2025 khớp cột "SL nhập 2025" sheet 1 (đối chiếu ở sheet 5, mục C).',
    head: ['Năm', 'Ngày tờ khai', 'Hãng', 'Mã', 'Tên hàng trên tờ khai', 'Phân loại\n(dạng đầu kìm)', 'Cỡ', 'Dùng 1 lần /\nnhiều lần', 'Cán (tay cầm)', 'Mã MANI tương đương', 'Số lượng\n(cái)', 'Giá nhập\n(USD/cái)', 'Giá nhập\n(VND/cái, ≈ 26.000)', 'Doanh nghiệp nhập khẩu', 'Đối tác bán\n(nước xuất xứ)', 'Số tờ khai', 'Ghi chú · căn cứ', 'SL khai báo', 'ĐVT\nkhai báo', 'Số cái /\nĐVT', 'Đơn giá khai báo\n(USD / ĐVT)', 'Trị giá\n(USD)']
  });
  var rows = FB_I.map(function (r) { return [r[0], fbDay_(r[1]), r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], null, null, null, r[10], r[11], r[12], r[13], r[14], r[15], r[16], r[17], null]; });
  sh.getRange(R0, 2, n, nc).setValues(rows);
  var fL = [], fMN = [], fW = [];
  for (var i = 0; i < n; i++) {
    var r = R0 + i;
    fL.push(['=IF(OR(S' + r + '="",U' + r + '=""),"",S' + r + '*U' + r + ')']);
    fMN.push(['=IF(OR(V' + r + '="",U' + r + '=""),"",V' + r + '/U' + r + ')', '=IF(M' + r + '="","",M' + r + '*' + s1 + '!$Q$4)']);
    fW.push(['=IF(OR(S' + r + '="",V' + r + '=""),"",S' + r + '*V' + r + ')']);
  }
  sh.getRange(R0, 12, n, 1).setFormulas(fL); sh.getRange(R0, 13, n, 2).setFormulas(fMN); sh.getRange(R0, 23, n, 1).setFormulas(fW);
  fbBand_(sh, R0, rows, nc, 0);
  sh.getRange(R0, 2, n, 1).setHorizontalAlignment('center').setNumberFormat('0');
  sh.getRange(R0, 3, n, 1).setNumberFormat('dd/mm/yyyy').setHorizontalAlignment('center');
  sh.getRange(R0, 4, n, 1).setFontWeight('bold').setFontColor(C.ink);
  sh.getRange(R0, 5, n, 1).setFontColor(C.ink);
  sh.getRange(R0, 8, n, 1).setHorizontalAlignment('center');
  sh.getRange(R0, 11, n, 1).setFontSize(9).setFontColor(C.sub);
  sh.getRange(R0, 12, n, 1).setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(R0, 13, n, 1).setNumberFormat('#,##0.0').setHorizontalAlignment('right');
  sh.getRange(R0, 14, n, 1).setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(R0, 15, n, 4).setFontSize(9).setFontColor(C.sub);
  sh.getRange(R0, 19, n, 1).setFontColor(C.blue).setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(R0, 20, n, 1).setHorizontalAlignment('center').setFontSize(9).setFontColor(C.sub);
  sh.getRange(R0, 21, n, 2).setFontColor(C.blue).setHorizontalAlignment('right');
  sh.getRange(R0, 21, n, 1).setNumberFormat('0');
  sh.getRange(R0, 22, n, 1).setNumberFormat('#,##0.0');
  sh.getRange(R0, 23, n, 1).setNumberFormat('#,##0').setHorizontalAlignment('right');
  fbUseStyle_(sh, 'I' + R0 + ':I' + R1);
  var rt = R1 + 1;
  sh.getRange(rt, 2, 1, nc).setBackground(C.head).setFontWeight('bold').setFontColor(C.ink);
  sh.getRange(rt, 3).setValue('Tổng ' + n + ' dòng tờ khai');
  sh.getRange(rt, 12).setFormula('=SUM(L' + R0 + ':L' + R1 + ')').setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(rt, 13).setFormula('=IFERROR(W' + rt + '/L' + rt + ',"")').setNumberFormat('#,##0.0').setHorizontalAlignment('right');
  sh.getRange(rt, 14).setFormula('=IF(M' + rt + '="","",M' + rt + '*' + s1 + '!$Q$4)').setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(rt, 15).setValue('Giá ở dòng tổng = bình quân gia quyền').setFontSize(9).setFontColor(C.sub).setFontWeight('normal');
  sh.getRange(rt, 23).setFormula('=SUM(W' + R0 + ':W' + R1 + ')').setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(R0, 2, n, nc).setBorder(null, null, true, null, null, true, C.line, SpreadsheetApp.BorderStyle.SOLID);
  // dòng đã xem nhưng không tính
  var x0 = rt + 3, nx = FB_X.length;
  sh.getRange(x0, 2, 1, nc).setBackground(C.bar).setFontColor(C.white).setFontWeight('bold').setFontSize(12);
  sh.getRange(x0, 2).setValue('DÒNG ĐÃ XEM NHƯNG KHÔNG TÍNH (không phải kìm dịch kính hoặc chưa đủ căn cứ)').setWrap(false);
  sh.setRowHeight(x0, 30);
  var xh = ['', 'Ngày tờ khai', 'Đối tác / hãng', 'Mã', 'Tên hàng trên tờ khai', 'Lý do không tính'];
  sh.getRange(x0 + 1, 2, 1, xh.length).setValues([xh]).setFontWeight('bold').setFontColor(C.ink).setBackground(C.head).setHorizontalAlignment('center');
  sh.getRange(x0 + 1, 19, 1, 2).setValues([['SL khai báo', 'ĐVT']]).setFontWeight('bold').setFontColor(C.ink).setBackground(C.head).setHorizontalAlignment('center');
  if (nx) {
    sh.getRange(x0 + 2, 3, nx, 5).setValues(FB_X.map(function (x) { return [fbDay_(x[0]), x[1], x[2], x[3], x[6]]; }));
    sh.getRange(x0 + 2, 19, nx, 2).setValues(FB_X.map(function (x) { return [x[4], x[5]]; }));
    sh.getRange(x0 + 2, 3, nx, 1).setNumberFormat('dd/mm/yyyy').setHorizontalAlignment('center');
    sh.getRange(x0 + 2, 3, nx, 18).setFontSize(9).setFontColor(C.sub);
    sh.getRange(x0 + 2, 19, nx, 1).setNumberFormat('#,##0');
  }
  fbKeys_(sh, [
    ['Dòng tờ khai', '=COUNTA(D' + R0 + ':D' + R1 + ')'],
    ['Tổng SL (cái)', '=L' + rt],
    ['Doanh nghiệp nhập', '=COUNTA(UNIQUE(O' + R0 + ':O' + R1 + '))'],
    ['% SL dùng 1 lần', '=IFERROR(SUMIFS(L' + R0 + ':L' + R1 + ',I' + R0 + ':I' + R1 + ',"Dùng 1 lần")/L' + rt + ',"")', '0.0%'],
    ['% SL đầu 1 lần + tay cầm dùng lại', '=IFERROR(SUMIFS(L' + R0 + ':L' + R1 + ',I' + R0 + ':I' + R1 + ',"Đầu kìm*")/L' + rt + ',"")', '0.0%'],
    ['SL dùng nhiều lần (cái)', '=SUMIFS(L' + R0 + ':L' + R1 + ',I' + R0 + ':I' + R1 + ',"Dùng nhiều lần*")']
  ]);
  sh.setFrozenRows(7); sh.setFrozenColumns(5);
  sh.getRange(7, 2, n + 1, nc).createFilter();
  return { r0: R0, r1: R1 };
}

/* ───── 5. Thầu & nhập khẩu theo mã (cùng 1 view) ───── */
function fbBuild5_(sh, t3, t4) {
  var C = FBB.C, s3 = "'" + FBB.S3 + "'!", s4 = "'" + FBB.S4 + "'!", s1 = "'" + FBB.S1 + "'!";
  var T = function (c) { return s3 + '$' + c + '$' + t3.r0 + ':$' + c + '$' + t3.r1; }, I = function (c) { return s4 + '$' + c + '$' + t4.r0 + ':$' + c + '$' + t4.r1; };
  var nc = 21;
  // danh sách mã (hãng · mã · cỡ) từ 2 sheet
  var key = {}, list = [];
  function add(r, src) {
    var k = r[2] + '|' + r[3] + '|' + r[6] + '|' + r[5];
    if (!key[k]) { key[k] = { b: r[2], c: r[3], s: r[6], k: r[5], u: r[7], h: r[8], m: r[9], src: {} }; list.push(key[k]); }
    key[k].src[src] = 1;
  }
  FB_T.forEach(function (r) { add(r, 't'); }); FB_I.forEach(function (r) { add(r, 'i'); });
  var secOf = function (x) { return x.s === '25G' ? 0 : x.s === '23G' ? 1 : 2; };
  var bi = function (b) { var i = FBB.BRANDS.indexOf(b); return i < 0 ? 99 : i; };
  list.sort(function (a, b) { return secOf(a) - secOf(b) || bi(a.b) - bi(b.b) || (a.c < b.c ? -1 : a.c > b.c ? 1 : 0); });
  var SEC = ['Kìm vi phẫu 25G', 'Kìm vi phẫu 23G (tham khảo, MANI không có cỡ này)', 'Nhiều cỡ trong 1 dòng / không ghi cỡ'];
  var rowsB = list.length + 3 * 2, rows = 8 + 12 + 4 + rowsB + 20 + 20;
  fbFrame_(sh, {
    cols: nc, rows: rows,
    widths: [150, 84, 170, 170, 150, 170, 180, 56, 56, 56, 56, 64, 64, 64, 64, 72, 104, 64, 72, 72, 92],
    title: 'THẦU & NHẬP KHẨU THEO MÃ · KÌM VI PHẪU',
    sub: 'Cùng 1 view: số lượng trúng thầu và nhập khẩu theo năm, theo mã, dùng 1 lần hay nhiều lần',
    note: 'Toàn bộ số ở sheet này là công thức đọc sheet "3. Thầu đối thủ" và "4. Nhập khẩu" (sửa dữ liệu ở 2 sheet đó, sheet này tự cập nhật). Đơn vị: cái. Nhập khẩu 2026 = đến 01/06/2026; trúng thầu 2026 = đến 07/2026. Mục C đối chiếu với số đang dùng ở sheet 1.',
    bar: 'A. THEO NĂM · DÙNG 1 LẦN HAY NHIỀU LẦN (SỐ LƯỢNG, CÁI)',
    src: 'Sheet 3 (cột B Năm, I Dùng 1 lần / nhiều lần, L Số lượng) và sheet 4 (cùng cột). "Dùng nhiều lần" gồm cả dòng chưa xác nhận (hãng dụng cụ dùng lại, tờ khai không ghi).',
    head: null
  });
  // ── A
  var r = 7;
  var hA = ['Nguồn', 'Dùng 1 lần / nhiều lần', ''].concat(FBB.YT).concat(['Tổng']);
  sh.getRange(r, 2, 1, hA.length).setValues([hA]).setFontWeight('bold').setFontColor(C.ink).setBackground(C.head).setHorizontalAlignment('center');
  sh.getRange(r, 3, 1, 2).merge(); sh.setRowHeight(r, 36);
  var cats = [['Dùng 1 lần', '"Dùng 1 lần"'], ['Đầu kìm 1 lần, tay cầm dùng lại', '"Đầu kìm*"'], ['Dùng nhiều lần (kể cả chưa xác nhận)', '"Dùng nhiều lần*"'], ['Chưa xác định', '"Chưa xác định"']];
  var aRows = {};
  [['Trúng thầu', T, '3'], ['Nhập khẩu', I, '4']].forEach(function (blk, bk) {
    var top = r + 1;
    cats.forEach(function (ct, ci) {
      r++;
      sh.getRange(r, 3, 1, 2).merge().setValue(ct[0]);
      var f = FBB.YT.map(function (y, yi) {
        var col = String.fromCharCode(69 + yi);   // E..L
        return '=SUMIFS(' + blk[1]('L') + ',' + blk[1]('B') + ',' + col + '$7,' + blk[1]('I') + ',' + ct[1] + ')';
      });
      sh.getRange(r, 5, 1, f.length).setFormulas([f]);
      sh.getRange(r, 13).setFormula('=SUM(E' + r + ':L' + r + ')');
    });
    r++;
    sh.getRange(r, 3, 1, 2).merge().setValue('Tổng ' + blk[0].toLowerCase());
    var ft = FBB.YT.map(function (y, yi) { var col = String.fromCharCode(69 + yi); return '=SUM(' + col + top + ':' + col + (r - 1) + ')'; });
    sh.getRange(r, 5, 1, ft.length).setFormulas([ft]); sh.getRange(r, 13).setFormula('=SUM(M' + top + ':M' + (r - 1) + ')');
    sh.getRange(r, 3, 1, 11).setFontWeight('bold').setFontColor(C.ink).setBackground(C.head);
    r++;
    sh.getRange(r, 3, 1, 2).merge().setValue('% dùng 1 lần (theo SL)');
    var fp = FBB.YT.map(function (y, yi) { var col = String.fromCharCode(69 + yi); return '=IFERROR(' + col + top + '/' + col + (r - 1) + ',"")'; });
    sh.getRange(r, 5, 1, fp.length).setFormulas([fp]); sh.getRange(r, 13).setFormula('=IFERROR(M' + top + '/M' + (r - 1) + ',"")');
    sh.getRange(r, 5, 1, 9).setNumberFormat('0%'); sh.getRange(r, 3, 1, 11).setFontColor(C.sub).setFontSize(9);
    sh.getRange(top, 2, r - top + 1, 1).merge().setValue(blk[0]).setFontWeight('bold').setFontColor(C.ink).setVerticalAlignment('middle');
    sh.getRange(top, 5, r - top, 9).setNumberFormat('#,##0;-#,##0;"–"').setHorizontalAlignment('right');
    sh.getRange(r, 5, 1, 9).setHorizontalAlignment('right');
    sh.getRange(top, 2, r - top + 1, 12).setBorder(null, null, true, null, null, null, C.line, SpreadsheetApp.BorderStyle.SOLID);
    aRows[blk[2]] = { top: top, tot: r - 1 };
  });

  // ── B
  r += 2;
  sh.getRange(r, 2, 1, nc).setBackground(C.bar).setFontColor(C.white).setFontWeight('bold').setFontSize(12);
  sh.getRange(r, 2).setValue('B. THEO MÃ · SỐ LƯỢNG TRÚNG THẦU VÀ NHẬP KHẨU THEO NĂM').setWrap(false); sh.setRowHeight(r, 30);
  r++;
  sh.getRange(r, 2).setValue('Cách đọc').setFontWeight('bold').setFontColor(C.sub);
  sh.getRange(r, 6, 1, nc - 4).merge().setValue('Mỗi dòng = 1 mã của 1 hãng (dòng ghi chung nhiều mã giữ nguyên như hồ sơ). Trúng thầu theo năm quyết định; nhập khẩu theo năm tờ khai. Giá trúng thầu / giá nhập = bình quân gia quyền theo số lượng. Mã MANI tương đương theo dạng đầu kìm.').setFontSize(9).setFontColor(C.sub);
  sh.setRowHeight(r, 36);
  r++;
  var hB = ['Sản phẩm', 'Hãng', 'Mã', 'Phân loại (dạng đầu kìm)', 'Dùng 1 lần / nhiều lần', 'Cán (tay cầm)', 'Mã MANI tương đương'].concat(FBB.YT.map(function (y) { return 'Thầu ' + y; }))
    .concat(['Tổng SL trúng thầu', 'Giá trúng thầu BQ (VND/cái)', 'Nhập 2025', 'Nhập 2026 (đến 06)', 'Tổng SL nhập', 'Giá nhập BQ (USD/cái)']);
  sh.getRange(r, 2, 1, hB.length).setValues([hB]).setFontWeight('bold').setFontColor(C.ink).setBackground(C.head).setHorizontalAlignment('center');
  sh.setRowHeight(r, 58);
  var hdrB = r, cY = 'IJKLMNOP'.split('');
  var bStart = r + 1, sec = -1, secTop = 0, totRows = [];
  function closeSec() {
    if (sec < 0) return;
    r++;
    var a = secTop, b = r - 1;
    sh.getRange(r, 3).setValue('Tổng ' + (sec === 0 ? '25G' : sec === 1 ? '23G' : 'nhóm này') + ' (không tính MANI)');
    var f = cY.concat(['Q']).map(function (c) { return '=SUM(' + c + a + ':' + c + b + ')'; });
    sh.getRange(r, 9, 1, f.length).setFormulas([f]);
    sh.getRange(r, 18).setFormula('=IFERROR(SUMPRODUCT(Q' + a + ':Q' + b + ',R' + a + ':R' + b + ')/Q' + r + ',"")');
    sh.getRange(r, 19, 1, 3).setFormulas([['=SUM(S' + a + ':S' + b + ')', '=SUM(T' + a + ':T' + b + ')', '=SUM(U' + a + ':U' + b + ')']]);
    sh.getRange(r, 22).setFormula('=IFERROR(SUMPRODUCT(U' + a + ':U' + b + ',V' + a + ':V' + b + ')/U' + r + ',"")');
    sh.getRange(r, 3, 1, nc - 1).setFontWeight('bold').setFontColor(C.ink).setBackground(C.head);
    sh.getRange(secTop, 2, r - secTop + 1, 1).merge().setValue(SEC[sec]).setFontWeight('bold').setFontColor(C.ink).setVerticalAlignment('middle');
    sh.getRange(secTop, 2, r - secTop + 1, nc).setBorder(true, null, true, null, null, null, C.line, SpreadsheetApp.BorderStyle.SOLID);
    totRows.push(r);
  }
  list.forEach(function (x, i) {
    if (secOf(x) !== sec) { closeSec(); sec = secOf(x); secTop = r + 1; }
    r++;
    sh.getRange(r, 3, 1, 6).setValues([[x.b, x.c, x.k, x.u, x.h, x.m]]);
    var crit = function (F) { return F('D') + ',$C' + r + ',' + F('E') + ',$D' + r + ',' + F('H') + ',' + (x.s ? '"' + x.s + '"' : '""') + ',' + F('G') + ',$E' + r; };
    var fy = FBB.YT.map(function (y) { return '=SUMIFS(' + T('L') + ',' + crit(T) + ',' + T('B') + ',' + y + ')'; });
    sh.getRange(r, 9, 1, fy.length).setFormulas([fy]);
    sh.getRange(r, 17).setFormula('=SUM(I' + r + ':P' + r + ')');
    sh.getRange(r, 18).setFormula('=IFERROR(SUMIFS(' + T('N') + ',' + crit(T) + ')/SUMIFS(' + T('L') + ',' + crit(T) + '),"")');
    var fi = FBB.YI.map(function (y) { return '=SUMIFS(' + I('L') + ',' + crit(I) + ',' + I('B') + ',' + y + ')'; });
    sh.getRange(r, 19, 1, 2).setFormulas([fi]);
    sh.getRange(r, 21).setFormula('=SUM(S' + r + ':T' + r + ')');
    sh.getRange(r, 22).setFormula('=IFERROR(SUMIFS(' + I('W') + ',' + crit(I) + ')/SUMIFS(' + I('L') + ',' + crit(I) + '),"")');
    sh.getRange(r, 4).setFontWeight('bold').setFontColor(C.ink);
    sh.getRange(r, 8).setFontSize(9).setFontColor(C.sub);
    if (i % 2) sh.getRange(r, 3, 1, nc - 1).setBackground(C.alt);
  });
  closeSec();
  var bEnd = r;
  sh.getRange(bStart, 9, bEnd - bStart + 1, 9).setNumberFormat('#,##0;-#,##0;"–"').setHorizontalAlignment('right');
  sh.getRange(bStart, 18, bEnd - bStart + 1, 1).setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(bStart, 19, bEnd - bStart + 1, 3).setNumberFormat('#,##0;-#,##0;"–"').setHorizontalAlignment('right');
  sh.getRange(bStart, 22, bEnd - bStart + 1, 1).setNumberFormat('#,##0.0').setHorizontalAlignment('right');
  sh.getRange(bStart, 17, bEnd - bStart + 1, 1).setFontWeight('bold');
  sh.getRange(bStart, 21, bEnd - bStart + 1, 1).setFontWeight('bold');
  fbUseStyle_(sh, 'F' + bStart + ':F' + bEnd);
  sh.getRange('F' + bStart + ':F' + bEnd).clearDataValidations();

  // ── C. đối chiếu sheet 1
  r += 2;
  sh.getRange(r, 2, 1, nc).setBackground(C.bar).setFontColor(C.white).setFontWeight('bold').setFontSize(12);
  sh.getRange(r, 2).setValue('C. ĐỐI CHIẾU VỚI SHEET 1 (CÙNG KỲ, CÙNG HÃNG, CÙNG CỠ)').setWrap(false); sh.setRowHeight(r, 30);
  r++;
  sh.getRange(r, 2).setValue('Cách đọc').setFontWeight('bold').setFontColor(C.sub);
  sh.getRange(r, 6, 1, nc - 4).merge().setValue('SL nhập = tờ khai 02/01 – 20/11/2025 (kỳ của cột "SL nhập 2025" sheet 1). SL trúng thầu = quyết định 01/2025 – 07/2026 (kỳ của cột "SL trúng thầu" sheet 1; dòng ghi chung 23G + 25G không tính, như sheet 1). Lệch ≠ 0 tô đỏ.').setFontSize(9).setFontColor(C.sub);
  sh.setRowHeight(r, 36);
  r++;
  var hC = ['Sản phẩm', 'Hãng', 'SL nhập 2025\n(sheet 4)', 'SL nhập 2025\n(sheet 1)', 'Lệch', 'Giá nhập BQ USD/cái\n(sheet 4)', 'Giá nhập USD/cái\n(sheet 1)', 'SL trúng thầu\n(sheet 3)', 'SL trúng thầu\n(sheet 1)', 'Lệch'];
  sh.getRange(r, 2, 1, hC.length).setValues([hC]).setFontWeight('bold').setFontColor(C.ink).setBackground(C.head).setHorizontalAlignment('center');
  sh.setRowHeight(r, 48);
  var MAP = [['25G', [['Alcon', 13], ['Vortex', 14], ['Rumex', 15], ['Geuder', 16], ['FCI', 17]]], ['23G', [['Alcon', 31], ['Geuder', 32], ['FCI', 33], ['Rumex', 34], ['Vortex', 35], ['Aktive', 36]]]];
  var cTop = r + 1, chk = [];
  MAP.forEach(function (g) {
    var top = r + 1;
    g[1].forEach(function (bm) {
      r++;
      var dIm = I('C') + ',">="&DATE(2025,1,1),' + I('C') + ',"<="&DATE(2025,11,20)';
      var dTh = T('C') + ',">="&DATE(2025,1,1),' + T('C') + ',"<="&DATE(2026,7,31)';
      sh.getRange(r, 3).setValue(bm[0]);
      sh.getRange(r, 4, 1, 8).setFormulas([[
        '=SUMIFS(' + I('L') + ',' + I('D') + ',$C' + r + ',' + I('H') + ',"' + g[0] + '",' + dIm + ')',
        '=N(' + s1 + 'H' + bm[1] + ')',
        '=D' + r + '-E' + r,
        '=IFERROR(SUMIFS(' + I('W') + ',' + I('D') + ',$C' + r + ',' + I('H') + ',"' + g[0] + '",' + dIm + ')/D' + r + ',"")',
        '=IF(' + s1 + 'E' + bm[1] + '="","",' + s1 + 'E' + bm[1] + ')',
        '=SUMIFS(' + T('L') + ',' + T('D') + ',$C' + r + ',' + T('H') + ',"' + g[0] + '",' + dTh + ')',
        '=N(' + s1 + 'U' + bm[1] + ')',
        '=I' + r + '-J' + r
      ]]);
      chk.push({ row: r, b: bm[0], s: g[0] });
    });
    sh.getRange(top, 2, r - top + 1, 1).merge().setValue('Kìm vi phẫu ' + g[0]).setFontWeight('bold').setFontColor(C.ink).setVerticalAlignment('middle');
    sh.getRange(top, 2, r - top + 1, 10).setBorder(true, null, true, null, null, null, C.line, SpreadsheetApp.BorderStyle.SOLID);
  });
  sh.getRange(cTop, 4, r - cTop + 1, 3).setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(cTop, 7, r - cTop + 1, 2).setNumberFormat('#,##0.0').setHorizontalAlignment('right');
  sh.getRange(cTop, 9, r - cTop + 1, 3).setNumberFormat('#,##0').setHorizontalAlignment('right');
  sh.getRange(cTop, 6, r - cTop + 1, 1).setFontWeight('bold'); sh.getRange(cTop, 11, r - cTop + 1, 1).setFontWeight('bold');
  var rules = sh.getConditionalFormatRules();
  [sh.getRange(cTop, 6, r - cTop + 1, 1), sh.getRange(cTop, 11, r - cTop + 1, 1)].forEach(function (rg) {
    rules.push(SpreadsheetApp.newConditionalFormatRule().whenNumberNotEqualTo(0).setFontColor(C.red).setBackground('#fbeaea').setRanges([rg]).build());
  });
  sh.setConditionalFormatRules(rules);
  sh.setFrozenRows(0); sh.setFrozenColumns(0);
  return { chk: chk, aRows: aRows, codes: list.length };
}

function fbCheck_(s5, r5) {
  var out = { codes: r5.codes, lech: [] };
  r5.chk.forEach(function (c) {
    var v = s5.getRange(c.row, 4, 1, 8).getValues()[0];
    out.lech.push([c.s, c.b, v[0], v[1], v[2], Math.round(Number(v[3]) * 10) / 10, v[4], v[5], v[6], v[7]].join(' ¦ '));
  });
  var a = r5.aRows, rowT = s5.getRange(a['3'].tot, 5, 1, 9).getValues()[0], rowI = s5.getRange(a['4'].tot, 5, 1, 9).getValues()[0];
  out.thauTheoNam = rowT.join(' · '); out.nhapTheoNam = rowI.join(' · ');
  var err = s5.getDataRange().getDisplayValues().reduce(function (n, r) { return n + r.filter(function (x) { return /^#(REF|VALUE|N\/A|NAME|DIV|ERROR)/.test(x); }).length; }, 0);
  out.formulaErrors = err;
  return out;
}

/* File vùng VN dùng ";" ngăn đối số: công thức sheet 1 có ";" ⇒ đổi "," (ngoài chuỗi) sang ";" cho mọi công thức của sheet vừa dựng */
function fbSemi_(ss) {
  var sh = ss.getSheetByName(FBB.S1), f = sh ? sh.getRange('F8:H8').getFormulas()[0].join('') : '';
  if (/;/.test(f)) return true;
  return !/^en/i.test(ss.getSpreadsheetLocale() || 'en');
}
function fbToSemi_(f) {
  var o = '', q = false;
  for (var i = 0; i < f.length; i++) { var ch = f[i]; if (ch === '"') q = !q; o += (!q && ch === ',') ? ';' : ch; }
  return o;
}
function fbFixSep_(sh) {
  var rg = sh.getDataRange(), F = rg.getFormulas(), r0 = rg.getRow(), c0 = rg.getColumn(), n = 0, calls = 0;
  for (var i = 0; i < F.length; i++) {
    var j = 0;
    while (j < F[i].length) {
      if (!F[i][j] || F[i][j].indexOf(',') < 0) { j++; continue; }
      var k = j, seg = [];
      while (k < F[i].length && F[i][k] && F[i][k].indexOf(',') >= 0) { seg.push(fbToSemi_(F[i][k])); k++; }
      sh.getRange(r0 + i, c0 + j, 1, seg.length).setFormulas([seg]); n += seg.length; calls++;
      j = k;
    }
  }
  return sh.getName() + ': ' + n + ' công thức / ' + calls + ' lần ghi';
}
