/*************************************************************
 * BẢNG CV GOM THÙNG + TÁCH HÀNG LOẠT DÒNG LÀM DỞ  (10/11/2026)
 * File này KHÔNG có onOpen() — menu nằm ở onOpen() file "Thời gian cần phản hồi".
 *************************************************************/
var BCV2 = {
  SRC: '3. Detail Action by PIC', DST: 'Bảng CV',
  SRC_ROW: 5, DST_ROW: 5,
  STAGE: { '1 Prepare time': '1 Lấy hàng', '2 Stamp time': '2 Dán tem- đóng gói', '3 Check-Pack Time': '3 Kiểm- đóng thùng' },
  BOLD: ['Phương']
};

/* ===================== MENU BẢNG CV ===================== */
// Menu Bảng CV đã nằm trong onOpen() (menu "🖨️ Bảng CV") → không tạo menu thứ 2 nữa.
// Chạy gomCV_CaiMenu 1 lần để GỠ trigger onOpen cũ (nếu đã từng cài).
function gomCV_CaiMenu() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'gomCV_Menu') ScriptApp.deleteTrigger(t);
  });
}

// Giữ tên hàm để trigger cũ (nếu còn) không báo lỗi – không làm gì
function gomCV_Menu() {}

function gomCV_Xoa() {
  var sh = SpreadsheetApp.getActive().getSheetByName(BCV2.DST), last = sh.getLastRow();
  if (last >= BCV2.DST_ROW) sh.getRange(BCV2.DST_ROW, 1, last - BCV2.DST_ROW + 1, 9).clearContent();
}

/* ===================== BẢNG CV ===================== */
function gomCV_HomNay() {
  var tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  bcv2Ghi_(Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'));
}

function gomCV_TheoNgay() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Lấy công việc theo ngày', 'Nhập ngày (dd/mm/yyyy), vd 11/11/2026:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() != ui.Button.OK) return;
  var m = r.getResponseText().trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})$/);
  if (!m) { ui.alert('Sai định dạng ngày. Ví dụ: 11/11/2026'); return; }
  var y = m[3].length == 2 ? '20' + m[3] : m[3];
  // So khớp bằng chuỗi yyyy-MM-dd → không lệch múi giờ giữa script và sheet
  bcv2Ghi_(y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2));
}

function bcv2Ghi_(key) {   // key = 'yyyy-MM-dd'
  var ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
  var src = ss.getSheetByName(BCV2.SRC), dst = ss.getSheetByName(BCV2.DST);
  var n = src.getLastRow() - BCV2.SRC_ROW + 1;
  var v = n > 0 ? src.getRange(BCV2.SRC_ROW, 1, n, 10).getValues() : []; // A..J

  // Gom: cùng đơn + cùng người + cùng bước → 1 dòng, cộng giờ, nối số thùng
  var nhom = {}, ds = [];
  v.forEach(function (r) {
    var wd = r[8], don = String(r[2]).trim();
    if (!don || !(wd instanceof Date) || Utilities.formatDate(wd, tz, 'yyyy-MM-dd') !== key) return;
    // Chuẩn hóa để gộp được: bỏ khoảng trắng thừa, thống nhất dấu tiếng Việt (NFC),
    // sắp tên người theo ABC ("Phượng,Hậu" = "Hậu, Phượng")
    don = don.normalize('NFC').replace(/\s+/g, ' ');
    var pic = String(r[9]).normalize('NFC').split(/[,;]/)
      .map(function (s) { return s.trim(); }).filter(String).sort().join(',');
    var buoc = String(r[5]).normalize('NFC').replace(/\s+/g, ' ').trim();
    var k = don.toUpperCase() + '‖' + pic + '‖' + buoc.toUpperCase(), g = nhom[k];
    if (!g) { g = nhom[k] = { giao: r[1], wd: wd, don: don, pic: pic, buoc: buoc, thung: [], loai: [], gio: 0 }; ds.push(g); }
    String(r[3]).split(/[,;]/).forEach(function (t) { t = t.trim(); if (t && g.thung.indexOf(t) < 0) g.thung.push(t); });
    var lo = String(r[4]).trim(); if (lo && g.loai.indexOf(lo) < 0) g.loai.push(lo);
    g.gio += Number(r[6]) || 0;
  });

  var t = function (d) { return d instanceof Date ? d.getTime() : 0; };
  ds.sort(function (a, b) {
    return t(a.giao) - t(b.giao) || a.don.localeCompare(b.don) || a.buoc.localeCompare(b.buoc) || a.pic.localeCompare(b.pic);
  });

  var out = [], prev = null;
  ds.forEach(function (g) {
    g.thung.sort(function (a, b) { return (isNaN(a) || isNaN(b)) ? String(a).localeCompare(b) : a - b; });
    if (prev !== null && g.don !== prev) out.push(['', '', '', '', '', '', '', '', '']); // dòng trống giữa các đơn
    prev = g.don;
    out.push([g.giao, g.wd, g.don, g.pic, g.thung.join(','), g.loai.join(', '),
              BCV2.STAGE[g.buoc] || g.buoc, Math.round(g.gio * 60) / 1440, '']);
  });

  var last = dst.getLastRow();
  if (last >= BCV2.DST_ROW) dst.getRange(BCV2.DST_ROW, 1, last - BCV2.DST_ROW + 1, 9).clearContent();
  if (!out.length) { ss.toast('Không có việc ngày ' + key.split('-').reverse().join('/'), '🖨️ Bảng CV', 5); return; }

  var r0 = BCV2.DST_ROW, nr = out.length;
  dst.getRange(r0, 5, nr, 1).setNumberFormat('@');           // số thùng dạng chữ "1,2,3"
  dst.getRange(r0, 1, nr, 9).setValues(out);
  dst.getRange(r0, 1, nr, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  dst.getRange(r0, 2, nr, 1).setNumberFormat('dd/MM/yyyy');
  dst.getRange(r0, 8, nr, 1).setNumberFormat('[h]:mm');

  // Bôi đậm riêng chữ "Phương" (phân biệt với "Phượng")
  var dam = SpreadsheetApp.newTextStyle().setBold(true).build();
  dst.getRange(r0, 4, nr, 1).setRichTextValues(out.map(function (r) {
    var s = String(r[3]).normalize('NFC'), b = SpreadsheetApp.newRichTextValue().setText(s);
    BCV2.BOLD.forEach(function (nm) {
      nm = nm.normalize('NFC');
      for (var i = s.indexOf(nm); i >= 0; i = s.indexOf(nm, i + nm.length)) b.setTextStyle(i, i + nm.length, dam);
    });
    return [b.build()];
  }));
  ss.toast('Đã GỘP ' + v.filter(function (r) { return r[8] instanceof Date && Utilities.formatDate(r[8], tz, 'yyyy-MM-dd') === key && String(r[2]).trim(); }).length
           + ' dòng gốc thành ' + ds.length + ' dòng việc.', '🖨️ Bảng CV (bản gộp)', 8);
}

/* ============ TÁCH TẤT CẢ DÒNG LÀM DỞ (1 lần bấm) ============ */
function pvTachTatCaDangDo() {
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(BCV2.SRC), ui = SpreadsheetApp.getUi();
  var n = sh.getLastRow() - BCV2.SRC_ROW + 1; if (n < 1) return;
  var st = sh.getRange(BCV2.SRC_ROW, 18, n, 1).getValues();   // cột R Status
  var ds = [];
  st.forEach(function (r, i) { var p = bcv2Pct_(r[0]); if (p.v > 0 && p.v < 1) ds.push({ row: BCV2.SRC_ROW + i, p: p }); });
  if (!ds.length) { ui.alert('Không có dòng nào đang làm dở (Status 1–99%).'); return; }
  if (ui.alert('✂️ Tách ' + ds.length + ' dòng làm dở?',
      'Dòng gốc = phần đã làm (100%). Dòng mới = phần còn lại, Working date để trống.',
      ui.ButtonSet.OK_CANCEL) != ui.Button.OK) return;

  var loc = bcv2TatLoc_(sh), lastCol = sh.getLastColumn();
  var mau = (typeof COLOR_SPLIT !== 'undefined') ? COLOR_SPLIT : '#FCE5CD';
  try {
    for (var k = ds.length - 1; k >= 0; k--) {               // từ dưới lên để số dòng không trôi
      var r = ds[k].row, p = ds[k].p.v;
      var gh = sh.getRange(r, 7, 1, 2).getValues()[0];      // G Time Plan, H QTY
      var g = Number(gh[0]) || 0, q = Number(gh[1]) || 0;
      var gDone = Math.round(g * p * 100) / 100, qDone = Math.round(q * p);
      sh.insertRowAfter(r);
      sh.getRange(r, 1, 1, lastCol).copyTo(sh.getRange(r + 1, 1, 1, lastCol)); // chép định dạng, validation, công thức
      sh.getRange(r, 7, 1, 2).setValues([[gDone, qDone]]);
      sh.getRange(r, 18).setValue(ds[k].p.full);
      sh.getRange(r + 1, 7, 1, 2).setValues([[Math.round((g - gDone) * 100) / 100, q - qDone]]);
      [9, 16, 18].forEach(function (c) { sh.getRange(r + 1, c).clearContent(); }); // Working date, Time Actual, Status
      sh.getRange(r + 1, 1, 1, lastCol).setBackground(mau);
    }
  } finally { bcv2BatLoc_(sh, loc); }
  ss.toast('Đã tách ' + ds.length + ' dòng. Nhớ chọn Working date cho các dòng màu cam.', '✂️ Tách dòng', 6);
}

function bcv2Pct_(x) {
  if (x === '' || x === null) return { v: 0, full: 1 };
  if (typeof x === 'number') return x > 1 ? { v: x / 100, full: 100 } : { v: x, full: 1 };
  var s = String(x), n = parseFloat(s.replace('%', '').replace(',', '.'));
  if (isNaN(n)) return { v: 0, full: 1 };
  return { v: (s.indexOf('%') >= 0 || n > 1) ? n / 100 : n, full: 1 };
}

function bcv2TatLoc_(sh) {
  var f = sh.getFilter(); if (!f) return null;
  var r = f.getRange(), c = {};
  for (var i = r.getColumn(); i <= r.getLastColumn(); i++) { var k = f.getColumnFilterCriteria(i); if (k) c[i] = k; }
  var s = { row: r.getRow(), col: r.getColumn(), nc: r.getNumColumns(), c: c };
  f.remove(); return s;
}
function bcv2BatLoc_(sh, s) {
  if (!s) return;
  var f = sh.getRange(s.row, s.col, sh.getLastRow() - s.row + 1, s.nc).createFilter();
  for (var i in s.c) f.setColumnFilterCriteria(+i, s.c[i]);
}