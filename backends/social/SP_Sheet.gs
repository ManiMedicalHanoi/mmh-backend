/* MMH Social Pulse — Google Sheet: 10 tab, đọc / ghi theo TÊN cột, cột đầu "Khoá" (không trùng dòng). */
var SPT = {
  PAGE_DAILY: ['Khoá', 'Ngày', 'Trang ID', 'Trang', 'Người theo dõi', 'Theo dõi mới', 'Bỏ theo dõi', 'Lượt xem', 'Người xem', 'Tương tác', 'Phiên bản API', 'Cập nhật lúc'],
  POSTS: ['Khoá', 'Trang ID', 'Trang', 'Ngày đăng', 'Loại', 'Chữ', 'Link', 'Ảnh', 'Lượt xem', 'Người xem', 'Cảm xúc', 'Bình luận', 'Chia sẻ', 'Nhấp',
    'Xem video', 'Có quảng cáo', 'Phiên bản API', 'Lần đầu thấy', 'Cập nhật lúc'],
  COMMENTS_STATS: ['Khoá', 'Trang ID', 'Ngày đăng', 'Tổng bình luận', 'Chưa trả lời', 'Chưa trả lời > 24 giờ', 'Thời gian trả lời TB (phút)', 'Cập nhật lúc'],
  ADS: ['Khoá', 'Kỳ', 'Ngày', 'Tài khoản', 'Chiến dịch ID', 'Chiến dịch', 'Mục tiêu', 'Chi phí', 'Tiền tệ', 'Tiếp cận', 'Hiển thị', 'Tần suất', 'Nhấp',
    'Kết quả', 'Loại kết quả', 'Cảnh báo', 'Phiên bản API', 'Cập nhật lúc'],
  ADS_BREAKDOWN: ['Khoá', 'Kỳ', 'Tài khoản', 'Chiến dịch ID', 'Chiến dịch', 'Chiều', 'Giá trị', 'Chi phí', 'Tiếp cận', 'Hiển thị', 'Nhấp', 'Kết quả', 'Cập nhật lúc'],
  WATCHLIST: ['Khoá', 'Tên', 'Link', 'Loại', 'Nhóm', 'Ghi chú', 'Đang theo dõi', 'Người thêm', 'Thêm lúc', 'Cập nhật lúc'],
  MARKET_POSTS: ['Khoá', 'Link', 'Trang', 'Trang theo dõi', 'Ngày đăng', 'Chữ', 'Ảnh', 'Cảm xúc', 'Bình luận', 'Chia sẻ', 'Là quảng cáo', 'Ngày bắt đầu chạy',
    'Nguồn', 'Người lưu', 'Lưu lúc', 'Cập nhật lúc', 'Trạng thái Claude'],
  AI_LABELS: ['Khoá', 'Nguồn', 'Loại', 'Sản phẩm', 'Ưu đãi', 'Nguồn bài', 'Cảm xúc', 'Tóm tắt', 'Ý nghĩa với MANI', 'Mức quan trọng', 'Nhắc MANI',
    'Sửa tay', 'Người sửa', 'Lần chạy', 'Số lần thử', 'Lỗi', 'Token vào', 'Token ra', 'Chi phí USD', 'Cập nhật lúc'],
  DIGESTS: ['Khoá', 'Loại', 'Kỳ', 'Nội dung', 'Email đã gửi', 'Gửi lúc', 'Tạo lúc'],
  LOG: ['Giờ', 'Việc', 'Kết quả', 'Chi tiết', 'Thời gian (ms)']
};
var SP_SS = null;

function spBook_() {
  if (SP_SS) return SP_SS;
  var id = spProp_('SP_BOOK', ''), ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create(SP.BOOK_NAME);
    try { ss.setSpreadsheetTimeZone(SP.TZ); } catch (e) {}
    spProps_().setProperty('SP_BOOK', ss.getId());
  }
  SP_SS = ss;
  spEnsureTabs_(ss);
  return ss;
}

/** Tạo tab còn thiếu; tab đã có mà thiếu cột ⇒ thêm cột vào CUỐI (không đổi thứ tự cột cũ, không xoá dữ liệu). */
function spEnsureTabs_(ss) {
  var c = CacheService.getScriptCache(), mark = 'sp_tabs_' + SP.VER + '_' + ss.getId();
  try { if (c.get(mark)) return; } catch (e) {}
  Object.keys(SPT).forEach(function (tab) {
    var head = SPT[tab], sh = ss.getSheetByName(tab);
    if (!sh) {
      sh = ss.insertSheet(tab);
      sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#CFE2F3');
      sh.setFrozenRows(1);
      return;
    }
    var cur = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(spS_) : [];
    var miss = head.filter(function (h) { return cur.indexOf(h) < 0; });
    if (miss.length) sh.getRange(1, cur.length + 1, 1, miss.length).setValues([miss]).setFontWeight('bold').setBackground('#CFE2F3');
  });
  ss.getSheets().forEach(function (sh) {   // bỏ tab trống mặc định của file mới
    if (!SPT[sh.getName()] && sh.getLastRow() === 0 && ss.getSheets().length > 1) { try { ss.deleteSheet(sh); } catch (e) {} }
  });
  try { c.put(mark, '1', 21600); } catch (e) {}
}
function spSh_(tab) { return spBook_().getSheetByName(tab); }

/** Ô ghi vào Sheet: chữ bắt đầu bằng = + - @ hoặc dạng ngày ⇒ thêm ' để giữ nguyên chữ (không thành công thức / không bị đổi ngày). */
function spCell_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' || typeof v === 'boolean' || Object.prototype.toString.call(v) === '[object Date]') return v;
  var s = String(v);
  if (/^[=+\-@]/.test(s) || /^\d{1,4}[-\/.]\d{1,2}[-\/.]\d{1,4}/.test(s) || /^\d+$/.test(s) && s.length > 12) return "'" + s;
  return s;
}
function spHead_(sh) { return sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(spS_); }

/** Đọc tab ⇒ mảng đối tượng theo tên cột (+ _row). */
function spObjs_(tab) {
  var sh = spSh_(tab), n = sh.getLastRow() - 1;
  if (n <= 0) return [];
  var head = spHead_(sh), V = sh.getRange(2, 1, n, head.length).getValues();
  return V.map(function (r, i) { var o = { _row: i + 2 }; head.forEach(function (h, j) { if (h) o[h] = r[j]; }); return o; });
}

/** Thêm / cập nhật theo cột "Khoá". Chỉ ghi các cột có trong đối tượng (cột khác giữ nguyên, vd. ghi chú người dùng). */
function spUpsert_(tab, objs) {
  if (!objs || !objs.length) return { add: 0, upd: 0 };
  var sh = spSh_(tab), head = spHead_(sh), ki = head.indexOf('Khoá');
  if (ki < 0) throw new Error('Tab ' + tab + ' thiếu cột Khoá');
  var n = sh.getLastRow() - 1;
  var V = n > 0 ? sh.getRange(2, 1, n, head.length).getValues() : [];
  var at = {};
  V.forEach(function (r, i) { var k = spS_(r[ki]); if (k) at[k] = i; });
  var add = 0, upd = 0, changed = {};
  objs.forEach(function (o) {
    var k = spS_(o['Khoá']); if (!k) return;
    var i = at[k];
    if (i === undefined) { i = V.length; V.push(head.map(function () { return ''; })); at[k] = i; add++; } else if (!changed[i]) upd++;
    changed[i] = 1;
    head.forEach(function (h, j) { if (h && Object.prototype.hasOwnProperty.call(o, h)) V[i][j] = spCell_(o[h]); });
  });
  if (V.length) sh.getRange(2, 1, V.length, head.length).setValues(V.map(function (r) { return r.map(spCell_); }));
  return { add: add, upd: upd };
}

/** Xoá các dòng có Khoá thoả fn (dùng khi thay cả bộ số liệu kỳ trượt, CHỈ sau khi lấy dữ liệu mới thành công). */
function spDropKeys_(tab, fn) {
  var sh = spSh_(tab), n = sh.getLastRow() - 1;
  if (n <= 0) return 0;
  var head = spHead_(sh), ki = head.indexOf('Khoá'), V = sh.getRange(2, 1, n, head.length).getValues();
  var keep = V.filter(function (r) { return !fn(spS_(r[ki])); });
  if (keep.length === V.length) return 0;
  sh.getRange(2, 1, n, head.length).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, head.length).setValues(keep.map(function (r) { return r.map(spCell_); }));
  return V.length - keep.length;
}
