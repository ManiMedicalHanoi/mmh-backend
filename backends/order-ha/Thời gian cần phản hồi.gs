/*************************************************************
 * ORDER PROCESSING TRACKING – APPS SCRIPT (bản gộp)
 * Gồm: Kho tự động (1.Detail PO, 3.Detail Action) + Bảng CV
 * Chỉ giữ MỘT file này trong project.
 *************************************************************/

/***** CẤU HÌNH – sửa ở đây nếu sau này chèn/xóa cột *****/
const CFG = {
  // Sheet 1.Detail PO (tiêu đề dòng 3, dòng gợi ý dòng 4, dữ liệu từ dòng 5)
  PO_SHEET: '1.Detail PO',
  PO_FIRST_ROW: 5,
  PO_COL: {
    ORDER: 5,      // E  Order Number
    RECEIVED: 6,   // F  Time Received order
    STATUS: 17,    // Q  Status
    LEADTIME: 21,  // U  Response Leadtime  -> CÔNG THỨC, script KHÔNG ghi vào
    RESPONSE: 22,  // V  Response time to Sale (giờ thực tế phản hồi)
    FINISH: 23     // W  Actual Finish PO
  },
  DONE_STATUS: 'Done kiểm- chờ xuất',

  // Sheet ref detail action: A..F = Time Est, Order, Carton, Type, Stage, Time plan; G = check
  REF_SHEET: 'ref detail action',
  REF_FIRST_ROW: 2,

  // Sheet 3. Detail Action by PIC: tiêu đề dòng 4, dữ liệu B:U từ dòng 5
  PIC_SHEET: '3. Detail Action by PIC',
  PIC_HEADER_ROW: 4,
  PIC_FIRST_COL: 2,  // B
  PIC_LAST_COL: 18,  // R (Status) – script tự lấy cột cuối thực tế của sheet
  // Sort giống thao tác tay: B (Time Estimated finish) -> C (Order Number) -> F (Process stage), A→Z
  PIC_SORT: [
    { column: 2, ascending: true },
    { column: 3, ascending: true },
    { column: 6, ascending: true }
  ],

  DATE_FMT: 'dd/MM/yyyy HH:mm:ss',
  RESPONSE_MIN: 30,
  WORK: { start: 8 * 60 + 15, lunchStart: 12 * 60, lunchEnd: 13 * 60, end: 17 * 60 }
};

/***** CẤU HÌNH BẢNG CV *****/
/**
 * Ánh xạ cột (3. Detail Action by PIC -> Bảng CV):
 *   B Time Estimated finish order -> A Thời gian giao hàng
 *   I Working date                -> B Ngày làm việc
 *   C Order Number                -> C Tên đơn hàng
 *   J PIC                         -> D Nhân sự
 *   D Carton No.                  -> E Thùng số
 *   E Product Type                -> F Loại hàng
 *   F Process stage               -> G Tiến trình VN
 *   G Time Plan                   -> H Thời gian định mức
 *   (Cột I "Thời gian thực hiện" để trống cho nhân viên tự ghi)
 */
const BCV = {
  SRC_SHEET: '3. Detail Action by PIC',
  DST_SHEET: 'Bảng CV',
  SRC_FIRST_ROW: 5,
  DST_FIRST_ROW: 5,
  DST_CLEAR_COLS: 9,                   // xóa A:I trước khi ghi
  SRC_COLS: [2, 9, 3, 10, 4, 5, 6, 7], // B, I, C, J, D, E, F, G -> A..H
  WORKDATE_COL: 9,                     // cột I - Working date
  ORDER_COL: 3,                        // cột C - Order Number (bỏ dòng trống)
  BOLD_NAMES: ['Phương'],              // tên được bôi đậm ở cột Nhân sự (tránh nhầm với Phượng)
  BLANK_ROW_BETWEEN_ORDERS: true,      // chèn 1 dòng trắng khi sang đơn hàng mới
  TRANSLATE_STAGE: true,               // false = giữ nguyên tiếng Anh
  // Bảng dịch Process stage EN -> VI (thêm/sửa dòng ở đây nếu có tiến trình mới)
  STAGE_MAP: {
    '1 Prepare time': '1 Lấy hàng',
    '2 Stamp time': '2 Dán tem- đóng gói',
    '3 Check-Pack Time': '3 Kiểm- đóng thùng'
  }
};


/***** MENU – CHỈ MỘT HÀM onOpen DUY NHẤT *****/
function onOpen() {
  const ui = SpreadsheetApp.getUi();

  ui.createMenu('⚙️ Kho tự động')
    .addItem('🌞 Update 3.Detail Action', 'themDonMoiVaSort')
    .addItem('🌚 Update time 1.Detail PO', 'quetBoSungThoiGian')
    .addSeparator()
    .addItem('🤟 Trigger auto', 'caiTrigger')
    .addToUi();

  ui.createMenu('🖨️ Bảng CV')
    .addItem('Lấy công việc hôm nay', 'gomCV_HomNay')        // gộp thùng (file BangCV_Gom)
    .addItem('Lấy công việc theo ngày...', 'gomCV_TheoNgay') // gộp thùng (file BangCV_Gom)
    .addSeparator()
    .addItem('Xóa dữ liệu Bảng CV', 'xoaBangCV')
    .addToUi();

  // Menu phân việc tự động (file PhanViec)
  pvMenu_();
}


/***** 1. TỰ GHI GIỜ KHI SỬA SHEET 1.Detail PO *****/
function onEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet();
  if (sh.getName() !== CFG.PO_SHEET) return;

  const r1 = Math.max(e.range.getRow(), CFG.PO_FIRST_ROW);
  const r2 = e.range.getLastRow();
  if (r2 < r1) return;

  // Kiểm tra vùng sửa CÓ CHỨA cột cần theo dõi (kể cả khi dán cả khối B:L)
  const c1 = e.range.getColumn(), c2 = e.range.getLastColumn();
  const chua = col => col >= c1 && col <= c2;

  if (chua(CFG.PO_COL.RECEIVED) || chua(CFG.PO_COL.ORDER)) ghiThoiGianPhanHoi_(sh, r1, r2);
  if (chua(CFG.PO_COL.STATUS)) ghiThoiGianHoanThanh_(sh, r1, r2);
}

/**
 * Ghi cột V (Response time to Sale).
 * - Chỉ ghi vào ô V đang trống, có cột F.
 * - Áp dụng cho TẤT CẢ các dòng cùng Order Number (không chỉ dòng đầu).
 * - Nếu đơn đã có giờ ở 1 dòng, các dòng còn lại lấy cùng giờ đó.
 * r1, r2 bỏ trống = quét toàn bộ sheet.
 */
function ghiThoiGianPhanHoi_(sh, r1, r2) {
  const C = CFG.PO_COL, first = CFG.PO_FIRST_ROW, last = sh.getLastRow();
  if (last < first) return;
  const n = last - first + 1;

  const orders = sh.getRange(first, C.ORDER, n, 1).getValues();
  const recv = sh.getRange(first, C.RECEIVED, n, 1).getValues();
  const resp = sh.getRange(first, C.RESPONSE, n, 1).getValues();

  const lo = r1 || first, hi = Math.min(r2 || last, last);
  const donCanGhi = new Set();
  for (let r = lo; r <= hi; r++) {
    const i = r - first;
    if (!laTrong_(recv[i][0])) donCanGhi.add(khoaDon_(orders[i][0], r));
  }
  if (!donCanGhi.size) return;

  // Giờ đã có sẵn của từng đơn
  const gioDaCo = {};
  for (let i = 0; i < n; i++) {
    const k = khoaDon_(orders[i][0], first + i);
    if (donCanGhi.has(k) && !laTrong_(resp[i][0]) && !gioDaCo[k]) gioDaCo[k] = resp[i][0];
  }

  const now = new Date(), cot = chuCot_(C.RESPONSE), nhom = new Map();
  for (let i = 0; i < n; i++) {
    const k = khoaDon_(orders[i][0], first + i);
    if (!donCanGhi.has(k) || laTrong_(recv[i][0]) || !laTrong_(resp[i][0])) continue;
    themVaoNhom_(nhom, gioDaCo[k] || now, cot + (first + i));
  }
  ghiNhom_(sh, nhom);
}

/**
 * Ghi cột W (Actual Finish PO) khi Status = "Done kiểm- chờ xuất".
 * Không ghi đè ô đã có giá trị hoặc đang chứa công thức.
 */
function ghiThoiGianHoanThanh_(sh, r1, r2) {
  const C = CFG.PO_COL, first = CFG.PO_FIRST_ROW, last = sh.getLastRow();
  const lo = r1 || first, hi = Math.min(r2 || last, last);
  if (hi < lo) return;
  const n = hi - lo + 1;

  const st = sh.getRange(lo, C.STATUS, n, 1).getValues();
  const finRg = sh.getRange(lo, C.FINISH, n, 1);
  const fin = finRg.getValues(), finF = finRg.getFormulas();

  const now = new Date(), cot = chuCot_(C.FINISH), nhom = new Map();
  for (let i = 0; i < n; i++) {
    if (String(st[i][0]).trim() === CFG.DONE_STATUS && laTrong_(fin[i][0]) && !finF[i][0]) {
      themVaoNhom_(nhom, now, cot + (lo + i));
    }
  }
  ghiNhom_(sh, nhom);
}

/** Quét lại toàn sheet – chạy theo trigger 30 phút để bù các trường hợp onEdit không bắt được */
function quetBoSungThoiGian() {
  const sh = SpreadsheetApp.getActive().getSheetByName(CFG.PO_SHEET);
  if (!sh) return;
  ghiThoiGianPhanHoi_(sh);
  ghiThoiGianHoanThanh_(sh);
}

/** Giữ tên hàm cũ để trigger cũ (nếu còn) không báo lỗi */
function checkStatusAndFillTime() { quetBoSungThoiGian(); }


/***** 2. THÊM ĐƠN MỚI SANG SHEET PIC + SORT *****/
// Bấm menu lúc nào cũng sort lại B5:U, kể cả khi không có đơn mới
// (sau khi Phân việc / Tách dòng chèn thêm dòng thì thứ tự bị xáo).
function themDonMoiVaSort() {
  const ss = SpreadsheetApp.getActive();
  const ref = ss.getSheetByName(CFG.REF_SHEET);
  const pic = ss.getSheetByName(CFG.PIC_SHEET);
  if (!ref || !pic) { thongBao_('Không tìm thấy sheet ref hoặc sheet PIC'); return; }

  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) { thongBao_('Đang có tiến trình khác chạy, thử lại sau.'); return; }

  // Tạm bỏ điều kiện lọc (dòng bị lọc ẩn làm sort/ghi lỗi), chạy xong khôi phục
  const moLai = pvTatLoc_(pic);
  try {
    const picFirst = CFG.PIC_HEADER_ROW + 1;
    // Lấy theo cột cuối thực tế của sheet (hiện là R) → không bị lỗi khi thêm/xóa cột
    const width = Math.max(pic.getLastColumn(), CFG.PIC_FIRST_COL) - CFG.PIC_FIRST_COL + 1;
    let picLast = dongCuoiCoDuLieu_(pic, 3, picFirst); // cột C

    // 2.1 Việc đã có ở sheet PIC (Order|Carton|Type|Stage) để tránh trùng
    const daCo = new Set();
    if (picLast >= picFirst) {
      pic.getRange(picFirst, 3, picLast - picFirst + 1, 4).getValues()
        .forEach(r => daCo.add(khoaViec_(r[0], r[1], r[2], r[3])));
    }

    // 2.2 Dòng mới ở ref: cột G = #N/A và chưa có ở sheet PIC
    const moi = [];
    const refLast = dongCuoiCoDuLieu_(ref, 2, CFG.REF_FIRST_ROW);
    if (refLast >= CFG.REF_FIRST_ROW) {
      ref.getRange(CFG.REF_FIRST_ROW, 1, refLast - CFG.REF_FIRST_ROW + 1, 7).getValues()
        .forEach(r => {
          if (laTrong_(r[1]) || String(r[6]).trim() !== '#N/A') return;
          const k = khoaViec_(r[1], r[2], r[3], r[4]);
          if (daCo.has(k)) return;
          daCo.add(k);
          moi.push(r.slice(0, 6)); // A:F -> B:G
        });
    }

    // 2.3 Có đơn mới thì ghi xuống cuối, chép định dạng + dropdown + công thức
    if (moi.length) {
      const start = Math.max(picLast, CFG.PIC_HEADER_ROW) + 1;
      const end = start + moi.length - 1;
      if (end > pic.getMaxRows()) pic.insertRowsAfter(pic.getMaxRows(), end - pic.getMaxRows());

      if (picLast >= picFirst) {
        const mau = pic.getRange(picLast, CFG.PIC_FIRST_COL, 1, width);
        const dich = pic.getRange(start, CFG.PIC_FIRST_COL, moi.length, width);
        mau.copyTo(dich, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
        mau.copyTo(dich, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
        mau.getFormulasR1C1()[0].forEach((f, j) => {
          if (f) pic.getRange(start, CFG.PIC_FIRST_COL + j, moi.length, 1).setFormulaR1C1(f);
        });
      }
      pic.getRange(start, 2, moi.length, 6).setValues(moi);
      picLast = end;
    }
    SpreadsheetApp.flush();

    // 2.4 LUÔN sort B5:<cột cuối> theo B -> C -> F (A→Z), bỏ dòng tiêu đề
    if (picLast >= picFirst) {
      pic.getRange(picFirst, CFG.PIC_FIRST_COL, picLast - picFirst + 1, width).sort(CFG.PIC_SORT);
    }

    thongBao_(moi.length ? 'Đã thêm ' + moi.length + ' dòng mới và sort xong.'
                         : 'Không có đơn mới – đã sort lại sheet.');
  } finally {
    moLai();
    lock.releaseLock();
  }
}


/***** 3. HÀM TÍNH GIỜ PHẢN HỒI (dùng trong ô U5) *****/
/**
 * Thời hạn phản hồi = giờ nhận đơn + 30 phút LÀM VIỆC
 * (8:15–12:00, 13:00–17:00). Ô trống trả về trống.
 * Dùng: =TINH_PHAN_HOI(F5:F)   hoặc  =TINH_PHAN_HOI(F5:F; 45) để đổi số phút
 * @customfunction
 */
function TINH_PHAN_HOI(input, phut) {
  const mins = Number(phut) || CFG.RESPONSE_MIN;
  if (!Array.isArray(input)) {
    const d = docNgay_(input);
    return d ? congPhutLamViec_(d, mins) : '';
  }
  let end = input.length;
  while (end > 0 && laTrong_(input[end - 1][0])) end--; // bỏ các dòng trống phía cuối
  const out = [];
  for (let i = 0; i < end; i++) {
    const d = docNgay_(input[i][0]);
    out.push([d ? congPhutLamViec_(d, mins) : '']);
  }
  return out.length ? out : [['']];
}

function congPhutLamViec_(dt, mins) {
  const W = CFG.WORK, res = new Date(dt);
  while (mins > 0) {
    let cur = res.getHours() * 60 + res.getMinutes();
    if (cur < W.start) { res.setHours(8, 15, 0, 0); cur = W.start; }
    if (cur >= W.lunchStart && cur < W.lunchEnd) { res.setHours(13, 0, 0, 0); cur = W.lunchEnd; }
    if (cur >= W.end) { res.setDate(res.getDate() + 1); res.setHours(8, 15, 0, 0); cur = W.start; }
    const canWork = (cur < W.lunchStart ? W.lunchStart : W.end) - cur;
    const step = Math.min(mins, canWork);
    res.setMinutes(res.getMinutes() + step);
    mins -= step;
  }
  return res;
}

/** Đọc ngày giờ: ô dạng Date, hoặc chữ dạng d/m/yy hh:mm(:ss) */
function docNgay_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (typeof v !== 'string') return null;
  const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  return new Date(y, Number(m[2]) - 1, Number(m[1]), Number(m[4]), Number(m[5]), Number(m[6] || 0));
}


/***** 4. TRIGGER *****/
function caiTrigger() {
  // Chỉ xóa trigger của chính menu này – KHÔNG xóa trigger refreshCache (Gantt web app)
  const cuaToi = ['quetBoSungThoiGian', 'checkStatusAndFillTime', 'themDonMoiVaSort'];
  ScriptApp.getProjectTriggers().forEach(t => {
    if (cuaToi.indexOf(t.getHandlerFunction()) > -1) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('quetBoSungThoiGian').timeBased().everyMinutes(30).create();
  // Muốn tự thêm đơn mới định kỳ thì bỏ // ở dòng dưới (lưu ý: sheet PIC sẽ tự sort lại):
  // ScriptApp.newTrigger('themDonMoiVaSort').timeBased().everyMinutes(30).create();
  thongBao_('Đã cài trigger quét 30 phút/lần.');
}


/***** 5. BẢNG CV – LẤY CÔNG VIỆC THEO NGÀY *****/
function layBangCVHomNay() {
  ghiBangCV_(new Date());
}

function layBangCVTheoNgay() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.prompt('Lấy công việc theo ngày',
    'Nhập ngày làm việc (dd/mm/yyyy):', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  const d = parseNgay_(res.getResponseText());
  if (!d) {
    ui.alert('Ngày không hợp lệ. Vui lòng nhập dạng dd/mm/yyyy, ví dụ 12/10/2026.');
    return;
  }
  ghiBangCV_(d);
}

function xoaBangCV() {
  xoaVungDuLieu_(getSheet_(BCV.DST_SHEET));
  SpreadsheetApp.getActive().toast('Đã xóa dữ liệu Bảng CV', 'Bảng CV', 3);
}

function ghiBangCV_(ngay) {
  const ss = SpreadsheetApp.getActive();
  const tz = ss.getSpreadsheetTimeZone();
  const key = Utilities.formatDate(ngay, tz, 'yyyy-MM-dd');
  const ngayHienThi = Utilities.formatDate(ngay, tz, 'dd/MM/yyyy');
  const src = getSheet_(BCV.SRC_SHEET);
  const dst = getSheet_(BCV.DST_SHEET);

  const out = [];
  const fmt = [];
  let donTruoc = null;   // đơn hàng của dòng việc trước
  let soViec = 0;        // số dòng công việc (không tính dòng trắng)
  const lastRow = src.getLastRow();

  if (lastRow >= BCV.SRC_FIRST_ROW) {
    const n = lastRow - BCV.SRC_FIRST_ROW + 1;
    const rng = src.getRange(BCV.SRC_FIRST_ROW, 1, n, 10); // A:J
    const vals = rng.getValues();
    const fmts = rng.getNumberFormats();
    const stageMap = BCV.TRANSLATE_STAGE ? BCV.STAGE_MAP : {};

    for (let i = 0; i < n; i++) {
      const r = vals[i];
      if (String(r[BCV.ORDER_COL - 1]).trim() === '') continue;

      const wd = toDate_(r[BCV.WORKDATE_COL - 1]);
      if (!wd || Utilities.formatDate(wd, tz, 'yyyy-MM-dd') !== key) continue;

      const row = BCV.SRC_COLS.map(c => r[c - 1]);
      const f = BCV.SRC_COLS.map(c => fmts[i][c - 1]);

      const stage = String(row[6]).trim();       // cột G - Tiến trình
      if (stageMap[stage]) row[6] = stageMap[stage];

      // Cột H - Thời gian định mức: số giờ thập phân (2.8) -> giờ:phút (2:48)
      const gio = Number(row[7]);
      if (row[7] !== '' && !isNaN(gio) && !(row[7] instanceof Date)) {
        row[7] = Math.round(gio * 60) / 1440; // làm tròn đến phút, đổi sang đơn vị ngày
        f[7] = '[h]:mm';
      }

      // Sang đơn hàng mới -> chèn 1 dòng trắng phân cách
      const donHang = String(row[2]).trim();
      if (BCV.BLANK_ROW_BETWEEN_ORDERS && donTruoc !== null && donHang !== donTruoc) {
        out.push(row.map(() => ''));
        fmt.push(f.slice());
      }
      donTruoc = donHang;

      out.push(row);
      fmt.push(f);
      soViec++;
    }
  }

  xoaVungDuLieu_(dst);

  if (!out.length) {
    ss.toast('Không có công việc nào cho ngày ' + ngayHienThi, 'Bảng CV', 5);
    return;
  }

  dst.getRange(BCV.DST_FIRST_ROW, 1, out.length, out[0].length)
    .setValues(out)
    .setNumberFormats(fmt);

  // Bôi đậm tên dễ nhầm ở cột D - Nhân sự
  boiDamTen_(dst.getRange(BCV.DST_FIRST_ROW, 4, out.length, 1), BCV.BOLD_NAMES);

  dst.getRange(BCV.DST_FIRST_ROW, 1, out.length, BCV.DST_CLEAR_COLS)
    .setBorder(true, true, true, true, true, true)
    .setVerticalAlignment('middle');

  dst.activate();
  ss.toast('Đã lấy ' + soViec + ' dòng công việc ngày ' + ngayHienThi, 'Bảng CV', 5);
}

/**
 * Bôi đậm riêng phần tên trong ô (vd "Hậu,Phương" -> chỉ "Phương" in đậm).
 * Chuẩn hóa Unicode NFC để "Phương" không bị nhầm với "Phượng".
 */
function boiDamTen_(rg, dsTen) {
  if (!dsTen || !dsTen.length) return;
  const tenChuan = dsTen.map(t => String(t).normalize('NFC')).filter(t => t);
  const dam = SpreadsheetApp.newTextStyle().setBold(true).build();

  const rich = rg.getValues().map(r => {
    const s = String(r[0]).normalize('NFC');
    const b = SpreadsheetApp.newRichTextValue().setText(s);
    tenChuan.forEach(ten => {
      let i = s.indexOf(ten);
      while (i !== -1) {
        b.setTextStyle(i, i + ten.length, dam);
        i = s.indexOf(ten, i + ten.length);
      }
    });
    return [b.build()];
  });
  rg.setRichTextValues(rich);
}

function getSheet_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('Không tìm thấy sheet "' + name + '"');
  return sh;
}

// Xóa nội dung + viền vùng A5:I (không ảnh hưởng dòng tiêu đề)
function xoaVungDuLieu_(sh) {
  const last = sh.getLastRow();
  if (last < BCV.DST_FIRST_ROW) return;
  sh.getRange(BCV.DST_FIRST_ROW, 1, last - BCV.DST_FIRST_ROW + 1, BCV.DST_CLEAR_COLS)
    .clearContent()
    .setBorder(false, false, false, false, false, false);
}

// Working date có thể là ngày thật (Date) hoặc chữ dd/mm/yyyy
function toDate_(v) {
  if (v instanceof Date && !isNaN(v)) return v;
  if (typeof v === 'string' && v.trim()) return parseNgay_(v);
  return null;
}

function parseNgay_(s) {
  const m = String(s).trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if (!m) return null;
  let y = +m[3];
  if (y < 100) y += 2000;
  const d = new Date(y, +m[2] - 1, +m[1]);
  return (d.getDate() === +m[1] && d.getMonth() === +m[2] - 1) ? d : null;
}


/***** TIỆN ÍCH CHUNG *****/
function laTrong_(v) {
  return v === '' || v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
}
function khoaDon_(order, row) {
  const s = String(order).trim();
  return s ? s : '#ROW' + row; // dòng không có số đơn thì xử lý riêng từng dòng
}
function khoaViec_(order, carton, type, stage) {
  return [order, carton, type, stage].map(x => String(x).trim()).join('|');
}
function dongCuoiCoDuLieu_(sh, col, first) {
  const last = sh.getLastRow();
  if (last < first) return first - 1;
  const v = sh.getRange(first, col, last - first + 1, 1).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (!laTrong_(v[i][0])) return first + i;
  return first - 1;
}
function chuCot_(c) {
  let s = '';
  while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = (c - m - 1) / 26; }
  return s;
}
function themVaoNhom_(nhom, giaTri, a1) {
  const key = giaTri instanceof Date ? giaTri.getTime() : String(giaTri);
  if (!nhom.has(key)) nhom.set(key, { val: giaTri, cells: [] });
  nhom.get(key).cells.push(a1);
}
function ghiNhom_(sh, nhom) {
  nhom.forEach(g => {
    for (let i = 0; i < g.cells.length; i += 500) {
      const rl = sh.getRangeList(g.cells.slice(i, i + 500));
      rl.setValue(g.val);
      rl.setNumberFormat(CFG.DATE_FMT);
    }
  });
}
function thongBao_(msg) {
  SpreadsheetApp.getActive().toast(msg, 'Kho tự động', 6);
}