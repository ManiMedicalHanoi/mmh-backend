/* ════════════════════════════════════════════════════════════════════
   MMH_WatchKqtt.gs v1.0 (11/12/2026, người dùng yêu cầu) — KQTT THEO TỪ KHOÁ (muasamcong ▸ CSDL về giá / "Hỗ trợ lập giá dự thầu")
   Quy tắc tải tay + bối cảnh: docs/kqtt-tu-khoa.md.

   Nguồn: trang muasamcong.mof.gov.vn/epricefe (bắt đăng nhập TÀI KHOẢN NHÀ THẦU: mật khẩu + reCAPTCHA + Google Authenticator — người dùng TỰ đăng nhập)
   ▸ Hàng hóa ▸ Thiết bị, vật tư y tế ▸ 1 từ khoá ▸ Thời gian đăng tải KQLCNT từ – đến ▸ Tìm kiếm ▸ Xuất Excel.
   Việc tải do TIỆN ÍCH CHROME "MMH Tải hồ sơ thầu" (Tender-Result/theo-doi/tien-ich, v1.8) làm trên máy người dùng; máy chủ chỉ nhận dòng + ghi Sheet.

   Lưu (thư mục "KQTT theo từ khoá" trong "Tự động tải thông tin thầu"):
     · 1 file Google Sheet = 1 SẢN PHẨM (nhóm SP MMH, KQ.GROUPS), mỗi tab = 1 từ khoá liên quan sản phẩm đó (1 từ khoá thuộc nhiều nhóm ⇒ có tab ở mỗi file).
     · file "KQTT theo từ khoá · Danh mục & nhật ký": tab Từ khoá (đã có dữ liệu tới ngày nào) · Nhóm sản phẩm (link file) · Nhật ký tải.
   Không trùng: mỗi dòng có "Khoá dòng" = băm nội dung (bỏ STT) + thứ tự lặp trong cùng lượt xuất ⇒ tải chồng ngày không nhân đôi, 2 dòng giống hệt có thật vẫn giữ.
   Ngày ghi chữ yyyy-mm-dd, số tiền ghi số (bỏ dấu chấm nghìn), mã / chữ ghi dạng văn bản.

   Lệnh botKqtt (khoá bot hoặc PHIÊN EMAIL của tiện ích — WTX.ACTIONS), p.op:
     list                      ⇒ từ khoá + nhóm + đến lượt tháng chưa (due)
     check {kw}                ⇒ từ khoá đã có chưa + tên gần giống
     add {kw, groups, from, mode, ck}  ⇒ thêm từ khoá (tải từ `from`, mặc định 01/01/2024)
     put {kw, from, to, head, rows, last, total, add0, dup0, dev} ⇒ ghi dòng (chia nhiều lượt); last=1 ⇒ cập nhật "đã có tới ngày" = to + nhật ký
     fail {kw, from, to, err}  ⇒ ghi lỗi (không đẩy ngày)
     finish {n, rows, errs}    ⇒ xong lượt tháng: đánh dấu tháng + email tóm tắt
     setto {kw, to}            ⇒ (khoá bot) đặt "đã có tới ngày" — nhập dữ liệu cũ (tools/kqtt/import.py)
     status                    ⇒ trạng thái + link
     pri {kws, clear}          ⇒ (khoá bot, 16/12/2026) từ khoá ưu tiên — trả lên đầu danh sách list ⇒ tiện ích tải trước
     batch {title, kws, clear} ⇒ (khoá bot, 24/12/2026) BỘ TỪ KHOÁ: tải bộ này trước mọi từ khoá khác, đủ cả bộ thì EMAIL ngay (số dòng từng từ khoá + link file)
   v1.3 (24/12/2026) — tải theo LƯỢT NGẮN: tiện ích tự bỏ lượt chạy quá 3 giờ, mà mỗi từ khoá mới phải tải ~13 khoảng ngày ⇒ list chỉ bật (on) số từ khoá vừa ~KQ.RUN_SPANS khoảng,
     xong lượt thì tiện ích hỏi list lại và chạy tiếp phần kế (không cần cài lại tiện ích). Tháng "đã tải" khi MỌI từ khoá đã có dữ liệu tới tháng này (không tin số lượt).
     Từ khoá vừa lỗi nghỉ KQ.FAIL_REST giờ rồi mới thử lại (trước đây thử lại liên tục không dừng).
   Lịch: wtTick ▸ kqTick_() — từ ngày KQ_DAY (mặc định 01) hằng tháng, 08:00–21:00 T2–T7: tháng chưa tải ⇒ email nhắc đăng nhập (1 lần + nhắc lại sau 2 ngày làm việc).
   ════════════════════════════════════════════════════════════════════ */
const KQ = {
  VER: '1.3',
  DIR_NAME: 'KQTT theo từ khoá',
  CTRL_NAME: 'KQTT theo từ khoá · Danh mục & nhật ký',
  FROM_DEF: '2024-01-01',
  APP: 'https://muasamcong.mof.gov.vn/epricefe/',
  // [mã, chuyên khoa, tên nhóm sản phẩm]
  GROUPS: [
    ['NK-TRAM-TAY', 'Nha khoa', 'Trâm nội nha cầm tay'], ['NK-TRAM-MAY', 'Nha khoa', 'Trâm máy và dụng cụ máy nội nha'], ['NK-TRAM-BIT', 'Nha khoa', 'Dụng cụ trám bít ống tủy'],
    ['NK-MUI-KHOAN', 'Nha khoa', 'Mũi khoan nha khoa'], ['NK-CHI', 'Nha khoa', 'Chỉ khâu nha khoa'], ['NK-COMPOSITE', 'Nha khoa', 'Composite (MMG)'],
    ['NK-KEO-DAN', 'Nha khoa', 'Keo dán nha khoa (MMG)'], ['NK-TAY-TRANG', 'Nha khoa', 'Tẩy trắng răng (MMG)'], ['NK-ALL', 'Nha khoa', 'Nha khoa chung (răng, nha khoa)'],
    ['MK-ALL', 'Nhãn khoa', 'Nhãn khoa chung (mắt, nhãn khoa)'],
    ['MK-TB', 'Nhãn khoa', 'Thiết bị nhãn khoa'], ['NK-TB', 'Nha khoa', 'Thiết bị nha khoa'],   // 14/12/2026: từ khoá thiết bị (người dùng yêu cầu)   // 13/12/2026: từ khoá mảng liên quan nhãn khoa (chất nhầy, thuốc nhuộm, lệ đạo, dầu silicon…)
    ['MK-DAO', 'Nhãn khoa', 'Dao phẫu thuật nhãn khoa'], ['MK-CHI', 'Nhãn khoa', 'Chỉ khâu nhãn khoa'], ['MK-TROCAR', 'Nhãn khoa', 'Trocar cắt dịch kính'],
    ['MK-KEP', 'Nhãn khoa', 'Kìm vi phẫu nhãn khoa'], ['MK-MOC-BE', 'Nhãn khoa', 'Móc mở vùng bè'],
    ['NG-MANIPLER', 'Ngoại khoa', 'Kìm đính da (Manipler)'], ['NG-DAO', 'Ngoại khoa', 'Dao ngoại khoa'], ['NG-KIM', 'Ngoại khoa', 'Kim khâu và kim thép'],
    // 24/12/2026 (người dùng yêu cầu): mặt hàng cho biết SỐ CA MỔ của các chuyên khoa có thể dùng ghim da — tách file vì mỗi từ khoá hàng chục nghìn dòng × 28 cột
    ['NG-KHOP', 'Ngoại khoa', 'Thay khớp háng, khớp gối'], ['NG-CTCH', 'Ngoại khoa', 'Kết hợp xương (nẹp, đinh)'], ['NG-CK', 'Ngoại khoa', 'Phẫu thuật chuyên khoa khác']
  ],
  // 39 từ khoá người dùng đã tải tay ngày 28/10/2026 (Tender-Result ▸ raw/KQTT/keywords.csv) — [từ khoá, chuyên khoa, nhóm, mức liên quan]
  SEED: [["mũi khoan","Nha khoa",["NK-MUI-KHOAN"],"Cao"],["Carbide","Nha khoa",["NK-MUI-KHOAN"],"Trung bình"],["Mài kẽ","Nha khoa",["NK-MUI-KHOAN"],"Trung bình"],
    ["Composite","Nha khoa",["NK-COMPOSITE"],"Cao"],["Commposit","Nha khoa",["NK-COMPOSITE"],"Cao"],["Trám","Nha khoa",["NK-COMPOSITE","NK-TRAM-BIT"],"Trung bình"],
    ["Keo dán","Nha khoa",["NK-KEO-DAN"],"Trung bình"],["Tẩy trắng","Nha khoa",["NK-TAY-TRANG"],"Cao"],["phục hồi","Nha khoa",["NK-COMPOSITE","NK-KEO-DAN"],"Thấp"],
    ["Phục hình","Nha khoa",["NK-MUI-KHOAN","NK-COMPOSITE"],"Thấp"],["Trâm","Nha khoa",["NK-TRAM-TAY","NK-TRAM-MAY"],"Cao"],["Files","Nha khoa",["NK-TRAM-TAY","NK-TRAM-MAY"],"Cao"],
    ["Reamer","Nha khoa",["NK-TRAM-TAY","NK-TRAM-MAY"],"Cao"],["Lentulo","Nha khoa",["NK-TRAM-BIT"],"Cao"],["Niti","Nha khoa",["NK-TRAM-MAY"],"Thấp"],
    ["Ống tủy","Nha khoa",["NK-TRAM-TAY","NK-TRAM-MAY","NK-TRAM-BIT"],"Trung bình"],["nội nha","Nha khoa",["NK-TRAM-TAY","NK-TRAM-MAY","NK-TRAM-BIT","NK-MUI-KHOAN"],"Trung bình"],
    ["Răng","Nha khoa",["NK-ALL"],"Thấp"],["nha khoa","Nha khoa",["NK-ALL"],"Thấp"],["dao","Nhãn khoa; Ngoại khoa",["MK-DAO","NG-DAO"],"Thấp"],
    ["Phaco","Nhãn khoa",["MK-DAO","MK-CHI"],"Trung bình"],["Thủy tinh thể","Nhãn khoa",["MK-DAO","MK-CHI"],"Thấp"],["Glocom","Nhãn khoa",["MK-MOC-BE","MK-DAO","MK-CHI"],"Trung bình"],
    ["Glaucoma","Nhãn khoa",["MK-MOC-BE","MK-DAO","MK-CHI"],"Trung bình"],["Vùng bè","Nhãn khoa",["MK-MOC-BE"],"Thấp"],["dịch kính","Nhãn khoa",["MK-TROCAR","MK-KEP","MK-DAO","MK-CHI"],"Trung bình"],
    ["Võng mạc","Nhãn khoa",["MK-TROCAR","MK-KEP","MK-CHI"],"Trung bình"],["bóc màng","Nhãn khoa",["MK-KEP"],"Cao"],["nội nhãn","Nhãn khoa",["MK-KEP","MK-TROCAR"],"Thấp"],
    ["Trocar","Nhãn khoa",["MK-TROCAR"],"Thấp"],["chỉ","Nhãn khoa; Nha khoa",["MK-CHI","NK-CHI"],"Thấp"],["Forcep","Nhãn khoa",["MK-KEP"],"Thấp"],["Panh","Nhãn khoa",["MK-KEP"],"Thấp"],
    ["kẹp","Nhãn khoa; Ngoại khoa",["MK-KEP"],"Thấp"],["kìm","Ngoại khoa; Nhãn khoa",["NG-MANIPLER","MK-KEP"],"Thấp"],["Khâu da","Ngoại khoa",["NG-MANIPLER","NG-KIM"],"Trung bình"],
    ["Stapler","Ngoại khoa",["NG-MANIPLER"],"Thấp"],["Ghim","Ngoại khoa",["NG-MANIPLER"],"Thấp"],["Đính da","Ngoại khoa",["NG-MANIPLER"],"Cao"]],
  SEED_TO: '2026-10-28',   // ngày người dùng xuất 39 file (đã có dữ liệu tới hết ngày này)
  // cột của file Excel muasamcong (Danh sách hàng hóa — Thiết bị, vật tư y tế)
  SRC: ['STT', 'Tên thiết bị, vật tư y tế', 'Đơn vị tính', 'Khối lượng', 'Xuất xứ (quốc gia, vùng lãnh thổ)', 'Mã HS', 'Kỹ mã hiệu', 'Nhãn hiệu', 'Hãng sản xuất',
    'Chủng loại (model)', 'Số lưu hành hoặc số giấy phép nhập khẩu', 'Năm sản xuất', 'Cấu hình, tính năng kỹ thuật cơ bản', 'Đơn giá trúng thầu', 'Mã định danh NT trúng thầu',
    'Tên NT trúng thầu', 'Mã TBMT', 'Mã định danh CĐT', 'Tên CĐT', 'Hình thức LCNT', 'Ngày đăng tải KQLCNT', 'Số quyết định', 'Ngày ban hành quyết định', 'Số nhà thầu tham dự', 'Địa điểm'],
  EXTRA: ['Từ khoá tìm', 'Ngày tải', 'Khoá dòng'],
  NUM: ['Khối lượng', 'Đơn giá trúng thầu', 'Số nhà thầu tham dự'],
  DATE: ['Ngày đăng tải KQLCNT', 'Ngày ban hành quyết định'],
  KW_HEAD: ['Từ khoá', 'Chuyên khoa', 'Nhóm SP MMH (mã)', 'Mức liên quan', 'Chế độ khớp', 'Đang dùng', 'Đã có dữ liệu tới ngày', 'Lần tải cuối', 'Số dòng (lượt cuối)', 'Trạng thái', 'Người thêm', 'Thêm lúc', 'Ghi chú'],
  LOG_HEAD: ['Thời gian', 'Từ khoá', 'Từ ngày', 'Đến ngày', 'Kết quả trên trang', 'Dòng mới', 'Trùng (bỏ qua)', 'Máy · người', 'Ghi chú'],
  GRP_HEAD: ['Mã nhóm', 'Chuyên khoa', 'Nhóm sản phẩm', 'File Google Sheet', 'Số từ khoá'],
  TO_DEF: ['Giang'],   // người nhận nhắc hằng tháng (Script Property KQ_TO = tên PIC cách dấu phẩy)
  REMIND_GAP: 2,       // nhắc lại sau 2 ngày làm việc nếu tháng chưa tải
  RUN_SPANS: 60,       // 1 lượt tiện ích tải tối đa ~60 khoảng ngày (mỗi khoảng ≤ 92 ngày) — dưới mốc 3 giờ của tiện ích
  SPAN: 92,            // = KQ_SPAN của tiện ích
  FAIL_REST: 3,        // từ khoá lỗi: nghỉ 3 giờ
  FAIL_REST_B: 1,      // từ khoá của bộ đang chờ email: nghỉ 1 giờ
  FAIL_MAX: 3          // trong 1 bộ: lỗi 3 lần ⇒ thôi chờ, email ghi rõ
};

/* ══════════ ĐIỀU PHỐI ══════════ */
function kqAction_(p) {
  const op = wtS_(p.op) || 'list';
  if (op === 'list') return kqList_(p);
  if (op === 'check') return kqCheck_(p);
  if (op === 'add') return kqAdd_(p);
  if (op === 'put') return kqPut_(p);
  if (op === 'fail') return kqFail_(p);
  if (op === 'finish') return kqFinish_(p);
  if (op === 'status') return kqStatus_();
  if (op === 'setto') { if (p._ext) return { ok: false, code: 'KEY', error: 'Cần khoá bot.' }; return kqSetTo_(p); }
  if (op === 'onoff') { if (p._ext) return { ok: false, code: 'KEY', error: 'Cần khoá bot.' }; return kqOnOff_(p); }
  if (op === 'pri') { if (p._ext) return { ok: false, code: 'KEY', error: 'Cần khoá bot.' }; return kqPri_(p); }
  if (op === 'batch') { if (p._ext) return { ok: false, code: 'KEY', error: 'Cần khoá bot.' }; return kqBatch_(p); }
  if (op === 'remind') { if (p._ext) return { ok: false, code: 'KEY', error: 'Cần khoá bot.' }; return kqRemind_(wtTrue_(p.run), true); }
  return { ok: false, error: 'op không hợp lệ: ' + op };
}

/* ══════════ THƯ MỤC + FILE ══════════ */
function kqP_() { return PropertiesService.getScriptProperties(); }
function kqDir_() {
  const P = kqP_(); let id = P.getProperty('KQ_DIR');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const root = DriveApp.getFolderById(P.getProperty('WT_DL_ROOT') || WTD.ROOT);
  const it = root.getFoldersByName(KQ.DIR_NAME);
  const f = it.hasNext() ? it.next() : root.createFolder(KQ.DIR_NAME);
  P.setProperty('KQ_DIR', f.getId());
  return f;
}
function kqNewBook_(name) {
  const ss = SpreadsheetApp.create(name);
  try { DriveApp.getFileById(ss.getId()).moveTo(kqDir_()); } catch (e) { Logger.log('kqNewBook_ move: ' + e.message); }
  return ss;
}
/** file điều khiển: Từ khoá · Nhóm sản phẩm · Nhật ký tải (tự tạo + nạp 39 từ khoá lần đầu) */
function kqCtrl_() {
  const P = kqP_(); let ss = null, id = P.getProperty('KQ_CTRL');
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = kqNewBook_(KQ.CTRL_NAME); P.setProperty('KQ_CTRL', ss.getId());
    const kw = ss.getSheets()[0]; kw.setName('Từ khoá');
    kw.getRange(1, 1, 1, KQ.KW_HEAD.length).setValues([KQ.KW_HEAD]).setFontWeight('bold').setBackground('#E7E6E6');
    kw.setFrozenRows(1);
    const now = wtNow_();
    const rows = KQ.SEED.map(function (s) { return [s[0], s[1], s[2].join('; '), s[3], 'Khớp tất cả từ', 'Có', KQ.SEED_TO, '', '', 'Đã tải tay 28/10/2026', 'Tải tay', now, '']; });
    kw.getRange(2, 1, rows.length, KQ.KW_HEAD.length).setNumberFormat('@').setValues(rows);
    kw.setColumnWidth(1, 150); kw.setColumnWidth(3, 260);
    const g = ss.insertSheet('Nhóm sản phẩm');
    g.getRange(1, 1, 1, KQ.GRP_HEAD.length).setValues([KQ.GRP_HEAD]).setFontWeight('bold').setBackground('#E7E6E6'); g.setFrozenRows(1);
    const lg = ss.insertSheet('Nhật ký tải');
    lg.getRange(1, 1, 1, KQ.LOG_HEAD.length).setValues([KQ.LOG_HEAD]).setFontWeight('bold').setBackground('#E7E6E6'); lg.setFrozenRows(1);
    const hd = ss.insertSheet('Cách dùng');
    hd.getRange(1, 1, 8, 1).setValues([
      ['KQTT THEO TỪ KHOÁ — tự cập nhật từ muasamcong ▸ CSDL về giá trong đấu thầu (Hỗ trợ lập giá dự thầu) ▸ Hàng hóa ▸ Thiết bị, vật tư y tế'],
      ['• Mỗi tháng hệ thống gửi email nhắc: mở Chrome đã cài tiện ích "MMH Tải hồ sơ thầu" ▸ bấm biểu tượng tiện ích ▸ "Đăng nhập muasamcong" ▸ đăng nhập tài khoản nhà thầu.'],
      ['• Đăng nhập xong, tiện ích tự tải mọi từ khoá từ ngày "Đã có dữ liệu tới ngày" (lùi 2 ngày) tới hôm nay, ghi vào file của từng sản phẩm (mỗi tab = 1 từ khoá).'],
      ['• Thêm từ khoá: popup tiện ích ▸ ô "Thêm từ khoá" (hệ thống báo từ khoá đã có chưa; từ khoá mới gợi ý tải từ 01/01/2024).'],
      ['• Tab "Từ khoá": cột "Đang dùng" = Không ⇒ bỏ qua từ khoá đó. Không sửa cột "Đã có dữ liệu tới ngày" trừ khi muốn tải lại từ ngày khác.'],
      ['• Dòng trùng tự bỏ (cột ẩn "Khoá dòng"). Dữ liệu trước 28/10/2026: 39 file tải tay (Tender-Result ▸ raw/KQTT).'],
      ['• Tab "Nhật ký tải": mỗi lượt tải 1 dòng (từ khoá, khoảng ngày, số kết quả trên trang, số dòng mới, số dòng trùng).'],
      ['']]);
    hd.setColumnWidth(1, 1100);
    kqGroupsSync_(ss);
  }
  return ss;
}
function kqSh_(ss, name) { return ss.getSheetByName(name); }
/** đọc tab Từ khoá ⇒ [{row, kw, ck, g:[..], lv, mode, on, to, last, n, st, by, at, note}] */
function kqKws_(ss) {
  const sh = kqSh_(ss, 'Từ khoá'), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, KQ.KW_HEAD.length).getDisplayValues().map(function (r, i) {
    return { row: i + 2, kw: wtS_(r[0]), ck: wtS_(r[1]), g: wtS_(r[2]).split(/[;,]\s*/).map(wtS_).filter(String), lv: r[3], mode: wtS_(r[4]) || 'Khớp tất cả từ',
      on: !/^(không|no|0|x)$/i.test(wtS_(r[5])), to: kqIso_(r[6]), last: wtS_(r[7]), n: wtS_(r[8]), st: wtS_(r[9]), by: wtS_(r[10]), at: wtS_(r[11]), note: wtS_(r[12]) };
  }).filter(function (x) { return x.kw; });
}
/** "dd/mm/yyyy" | "yyyy-mm-dd" | Date ⇒ "yyyy-mm-dd" */
function kqIso_(v) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  const t = wtS_(v); let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[0];
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
function kqToday_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function kqAddDays_(iso, d) { const t = new Date(iso + 'T12:00:00+07:00'); t.setDate(t.getDate() + d); return Utilities.formatDate(t, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
/** file của 1 nhóm sản phẩm (tạo khi cần) */
function kqGroupBook_(code) {
  const P = kqP_(), files = wtJson_(P.getProperty('KQ_FILES'), {}) || {};
  if (files[code]) { try { return SpreadsheetApp.openById(files[code]); } catch (e) {} }
  const G = KQ.GROUPS.filter(function (g) { return g[0] === code; })[0];
  if (!G) return null;
  const ss = kqNewBook_('KQTT · ' + G[2] + ' (' + G[1] + ')');
  const s0 = ss.getSheets()[0]; s0.setName('Cách đọc');
  s0.getRange(1, 1, 4, 1).setValues([['KQTT · ' + G[2] + ' — mỗi tab là 1 từ khoá tìm trên muasamcong (CSDL về giá ▸ Hàng hóa ▸ Thiết bị, vật tư y tế), tự cập nhật hằng tháng.'],
    ['Dữ liệu CHƯA lọc: từ khoá chung (dao, chỉ, kẹp…) lẫn nhiều hàng không phải sản phẩm MMH — lọc theo cột Tên / Hãng / Cấu hình.'],
    ['Danh mục từ khoá + nhật ký tải: file "' + KQ.CTRL_NAME + '".'], ['']]);
  s0.setColumnWidth(1, 1000);
  files[code] = ss.getId(); P.setProperty('KQ_FILES', JSON.stringify(files));
  try { kqGroupsSync_(kqCtrl_()); } catch (e) {}
  return ss;
}
function kqGroupsSync_(ctrl) {
  const files = wtJson_(kqP_().getProperty('KQ_FILES'), {}) || {}, sh = kqSh_(ctrl, 'Nhóm sản phẩm'); if (!sh) return;
  const cnt = {}; try { kqKws_(ctrl).forEach(function (k) { k.g.forEach(function (g) { cnt[g] = (cnt[g] || 0) + 1; }); }); } catch (e) {}
  const rows = KQ.GROUPS.map(function (g) { return [g[0], g[1], g[2], files[g[0]] ? 'https://docs.google.com/spreadsheets/d/' + files[g[0]] + '/edit' : '(tạo khi tải lần đầu)', cnt[g[0]] || 0]; });
  sh.getRange(2, 1, rows.length, KQ.GRP_HEAD.length).setValues(rows);
}
/** tên tab hợp lệ của 1 từ khoá */
function kqTab_(kw) { return wtS_(kw).replace(/[\[\]\*\?\/\\:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'Từ khoá'; }
function kqKey_(s) { return wtS_(s).normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim(); }
function kqBare_(s) { return kqKey_(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\*/g, ''); }

/* ══════════ LỆNH ══════════ */
function kqDue_() {
  const P = kqP_(), ym = kqToday_().slice(0, 7), done = P.getProperty('KQ_MONTH') || '';
  const day = parseInt(P.getProperty('KQ_DAY') || '1', 10) || 1;
  return { month: ym, done: done === ym, need: done !== ym && parseInt(kqToday_().slice(8), 10) >= day, last: P.getProperty('KQ_LAST') || '' };
}
/** 16/12/2026: từ khoá ƯU TIÊN (Script Property KQ_PRI = mảng từ khoá) — kqList_ trả lên đầu danh sách ⇒ tiện ích (xếp theo "đã có tới ngày", giữ thứ tự khi bằng nhau) tải trước.
 *  botKqtt op=pri {kws: 'a;b;c', clear} (khoá bot). Từ khoá tải xong tới hôm nay thì tự hết ưu tiên (không cần xoá). */
function kqPriList_() { return (wtJson_(kqP_().getProperty('KQ_PRI'), []) || []).map(kqKey_); }
function kqPri_(p) {
  const add = wtS_(p.kws).split(/[;|]\s*/).map(function (x) { return x.trim(); }).filter(String);
  const cur = wtTrue_(p.clear) ? [] : (wtJson_(kqP_().getProperty('KQ_PRI'), []) || []);
  add.forEach(function (k) { if (cur.map(kqKey_).indexOf(kqKey_(k)) < 0) cur.push(k); });
  kqP_().setProperty('KQ_PRI', JSON.stringify(cur.slice(0, 60)));
  return { ok: true, pri: cur };
}
function kqList_(p) {
  const ctrl = kqCtrl_(), B = kqBatchGet_(), pri = (B ? B.kws.map(kqKey_) : []).concat(kqPriList_()), all = kqKws_(ctrl), K = all.map(function (k, i) { return [k, i]; })
    .sort(function (a, b) { const x = pri.indexOf(kqKey_(a[0].kw)), y = pri.indexOf(kqKey_(b[0].kw)); return (x < 0 ? 999 : x) - (y < 0 ? 999 : y) || a[1] - b[1]; })
    .map(function (x) { return x[0]; });
  const due = kqDue_(), plan = kqPlan_(K, B, due, kqToday_(), wtNow_());
  return { ok: true, v: KQ.VER, today: kqToday_(), from: KQ.FROM_DEF, app: KQ.APP, due: Object.assign(due, { need: plan.need }), ctrl: ctrl.getUrl(), dir: 'https://drive.google.com/drive/folders/' + kqDir_().getId(),
    batch: B ? { title: B.title, n: B.kws.length, left: kqBatchLeft_(B, all).length } : null, left: plan.left,
    groups: KQ.GROUPS.map(function (g) { return { c: g[0], ck: g[1], t: g[2] }; }),
    kws: K.map(function (k) { return { kw: k.kw, ck: k.ck, g: k.g, mode: k.mode, on: k.on && plan.run.indexOf(k) >= 0, off: k.on ? 0 : 1, to: k.to, last: k.last, n: k.n, st: k.st }; }) };
}
/** v1.3 — từ khoá của LƯỢT NÀY. K: đã xếp ưu tiên. Có bộ (batch) chưa xong ⇒ chỉ bộ đó; tháng chưa tải ⇒ từ khoá chưa có dữ liệu tháng này; tháng đã tải ⇒ mọi từ khoá (người dùng bấm cập nhật).
 *  ⇒ {run: [từ khoá chạy lượt này], left: số từ khoá còn chờ, need: tiện ích có tự chạy không}. Hàm thuần (thử được bằng Node). */
function kqPlan_(K, B, due, today, now) {
  const on = K.filter(function (k) { return k.on; }), m0 = due.month + '-01';
  const inB = B ? B.kws.map(kqKey_) : [], rest = function (k) { return /^Lỗi/.test(k.st) && k.last && kqHours_(k.last, now) < (inB.indexOf(kqKey_(k.kw)) >= 0 ? KQ.FAIL_REST_B : KQ.FAIL_REST); };
  let pool = B ? kqBatchLeft_(B, on) : [], need = false, max = KQ.RUN_SPANS;
  if (pool.some(function (k) { return !rest(k); })) need = true;
  else {
    const old = on.filter(function (k) { return !k.to || k.to < m0; });
    if (due.done) { if (!pool.length) { pool = on; max *= 4; } }           // tháng đã tải: chỉ chạy khi người dùng bấm — mỗi từ khoá chỉ còn vài ngày nên chạy hết 1 lượt
    else if (old.length) { pool = old; need = due.need && old.some(function (k) { return !rest(k); }); }
    else { pool = on; need = due.need; }                                  // đủ dữ liệu mà chưa đánh dấu tháng ⇒ 1 lượt để chốt
  }
  const fresh = pool.filter(function (k) { return !rest(k); }), use = fresh.length ? fresh : pool, run = [];
  let n = 0;
  use.forEach(function (k) {
    const c = Math.max(1, Math.ceil((kqDays_(k.to || KQ.FROM_DEF, today) + 3) / KQ.SPAN));
    if (run.length && n + c > max) { n = 1e9; return; }          // dừng ở từ khoá đầu tiên không vừa (giữ đúng thứ tự ưu tiên)
    n += c; run.push(k);
  });
  return { run: run, left: pool.length, need: need };
}
function kqDays_(a, b) { return Math.max(0, Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5)); }
function kqHours_(a, b) { const t = function (x) { const m = wtS_(x).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : NaN; }; const h = (t(b) - t(a)) / 36e5; return isNaN(h) ? 999 : h; }

/* ── BỘ TỪ KHOÁ (24/12/2026): tải trước, đủ bộ ⇒ email ngay ── */
/** Script Property KQ_BATCH = {title, kws, day, at, f: {từ khoá: số lần lỗi}} */
function kqBatchGet_() { const B = wtJson_(kqP_().getProperty('KQ_BATCH'), null); return B && B.kws && B.kws.length ? B : null; }
/** từ khoá của bộ chưa có dữ liệu tới ngày đặt bộ (bỏ từ khoá đã ngừng / lỗi đủ KQ.FAIL_MAX lần) */
function kqBatchLeft_(B, K) {
  const w = B.kws.map(kqKey_), f = B.f || {};
  return K.filter(function (k) { return k.on && w.indexOf(kqKey_(k.kw)) >= 0 && (!k.to || k.to < B.day) && (f[kqKey_(k.kw)] || 0) < KQ.FAIL_MAX; });
}
function kqBatch_(p) {
  const P = kqP_();
  if (wtTrue_(p.clear)) { P.deleteProperty('KQ_BATCH'); if (!wtS_(p.kws)) return { ok: true, batch: null }; }
  const kws = wtS_(p.kws).split(/[;|]\s*/).map(function (x) { return x.trim(); }).filter(String), K = kqKws_(kqCtrl_());
  if (!kws.length) { const B0 = kqBatchGet_(); return { ok: true, batch: B0, left: B0 ? kqBatchLeft_(B0, K).map(function (k) { return k.kw + ' (tới ' + (k.to || '-') + ')'; }) : [], last: P.getProperty('KQ_BATCH_LAST') || '' }; }
  const miss = kws.filter(function (x) { return !K.some(function (k) { return k.on && kqKey_(k.kw) === kqKey_(x); }); });
  if (miss.length) return { ok: false, error: 'Chưa có trong danh mục (hoặc đang ngừng): ' + miss.join(', '), miss: miss };
  const B = { title: wtS_(p.title).slice(0, 120) || 'bộ từ khoá mới', kws: kws.slice(0, 80), day: kqToday_(), at: wtNow_(), f: {} };
  P.setProperty('KQ_BATCH', JSON.stringify(B));
  return { ok: true, batch: B, left: kqBatchLeft_(B, K).map(function (k) { return k.kw; }) };
}
/** gọi sau mỗi từ khoá xong / lỗi: đủ bộ ⇒ xoá bộ + email. failKw: từ khoá vừa lỗi (đếm lần) */
function kqBatchTick_(ctrl, failKw) {
  const B = kqBatchGet_(); if (!B) return false;
  const w = B.kws.map(kqKey_), P = kqP_();
  if (failKw) { const f = kqKey_(failKw); if (w.indexOf(f) < 0) return false; B.f = B.f || {}; B.f[f] = (B.f[f] || 0) + 1; P.setProperty('KQ_BATCH', JSON.stringify(B)); }
  const K = kqKws_(ctrl);
  if (kqBatchLeft_(B, K).length) return false;
  P.deleteProperty('KQ_BATCH');   // xoá trước khi gửi ⇒ không gửi 2 lần
  const files = wtJson_(P.getProperty('KQ_FILES'), {}) || {}, bad = [], rows = [];
  let tot = 0;
  KQ.GROUPS.forEach(function (g) {
    const L = K.filter(function (k) { return w.indexOf(kqKey_(k.kw)) >= 0 && k.g[0] === g[0]; }); if (!L.length) return;
    let ss = null; try { if (files[g[0]]) ss = SpreadsheetApp.openById(files[g[0]]); } catch (e) {}
    const li = L.map(function (k) {
      const sh = ss && ss.getSheetByName(kqTab_(k.kw)), n = sh ? Math.max(0, sh.getLastRow() - 1) : 0; tot += n;
      if ((!k.to || k.to < B.day)) bad.push(k.kw + ' (mới có tới ' + (k.to ? kqVn_(k.to) : 'chưa có') + '; ' + k.st + ')');
      return mstE_(k.kw) + ' ' + n.toLocaleString('vi-VN');
    });
    rows.push([ss ? mstA_(g[2], ss.getUrl()) : mstE_(g[2]), li.join(' · ')]);
  });
  P.setProperty('KQ_BATCH_LAST', JSON.stringify({ title: B.title, at: wtNow_(), set: B.at, n: B.kws.length, rows: tot, bad: bad.length }));
  kqBatchMail_(ctrl, B, rows, tot, bad);
  return true;
}
function kqBatchMail_(ctrl, B, rows, tot, bad) {
  const people = kqTo_().map(function (pic) { return { pic: pic, mail: wtrMailOf_(pic) }; }).filter(function (x) { return x.mail; });
  const T = 'Đã tải xong kết quả trúng thầu: ' + B.title;
  people.forEach(function (x) {
    const html = mstDoc_([
      mstP_('Dear ' + mstE_(x.pic) + ','),
      mstP_('Hệ thống đã tải xong kết quả trúng thầu của bộ từ khoá <b>' + mstE_(B.title) + '</b> trên muasamcong: <b>' + B.kws.length + ' từ khoá</b>, <b>' + tot.toLocaleString('vi-VN') + ' dòng</b>, dữ liệu tới ' + kqVn_(B.day) + (bad.length ? ', ' + mstC_('còn ' + bad.length + ' từ khoá chưa tải đủ', 'warn') + ' (mục 2)' : '') + '.'),
      mstH_('1. FILE DỮ LIỆU'),
      mstTable_(['File (bấm để mở)', 'Từ khoá và số dòng (mỗi từ khoá là 1 tab)'], rows),
      mstP_('Một mặt hàng có thể nằm ở nhiều từ khoá nên không cộng số dòng của các tab để ra số mặt hàng.'),
      bad.length ? mstH_('2. TỪ KHOÁ CHƯA TẢI ĐỦ') : '', bad.length ? mstUl_(bad.map(mstE_)) : '',
      mstH_((bad.length ? '3' : '2') + '. LIÊN KẾT'), mstUl_([mstA_('Danh mục từ khoá và nhật ký tải', ctrl.getUrl())]),
      mstSign_('Hệ thống Theo dõi thầu MMH')], T);
    try { mmhAutoMail_({ to: x.mail, subject: '[Thầu] ' + T, htmlBody: html, name: 'Theo dõi thầu MMH' }, 'kqtt'); } catch (e) { Logger.log('kqBatchMail_: ' + e.message); }
  });
  try { wtFeed_(people.map(function (x) { return wtFeedRow_(x.pic, 'kqtt', T, B.kws.length + ' từ khoá · ' + tot.toLocaleString('vi-VN') + ' dòng' + (bad.length ? ' · ' + bad.length + ' từ khoá chưa đủ' : ''), ctrl.getUrl()); })); } catch (e) {}
}
function kqCheck_(p) {
  const kw = kqKey_(p.kw); if (!kw) return { ok: false, error: 'Chưa nhập từ khoá.' };
  const K = kqKws_(kqCtrl_()), b = kqBare_(kw);
  const exact = K.filter(function (k) { return kqKey_(k.kw) === kw; })[0] || null;
  const near = K.filter(function (k) { const kb = kqBare_(k.kw); return k !== exact && (kb === b || (b.length >= 3 && (kb.indexOf(b) >= 0 || b.indexOf(kb) >= 0))); })
    .slice(0, 8).map(function (k) { return { kw: k.kw, g: k.g, to: k.to }; });
  return { ok: true, exact: exact ? { kw: exact.kw, g: exact.g, to: exact.to, on: exact.on, mode: exact.mode } : null, near: near, from: KQ.FROM_DEF };
}
function kqAdd_(p) {
  const raw = wtS_(p.kw).replace(/\s+/g, ' ').slice(0, 80), kw = kqKey_(raw);
  if (!kw) return { ok: false, error: 'Chưa nhập từ khoá.' };
  const G = (Array.isArray(p.groups) ? p.groups : wtS_(p.groups).split(/[;,]\s*/)).map(wtS_).filter(function (c) { return KQ.GROUPS.some(function (g) { return g[0] === c; }); });
  if (!G.length) return { ok: false, error: 'Chọn ít nhất 1 nhóm sản phẩm.' };
  const from = kqIso_(p.from) || KQ.FROM_DEF;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận — thử lại sau ít giây.' };
  try {
    const ctrl = kqCtrl_(), K = kqKws_(ctrl), ex = K.filter(function (k) { return kqKey_(k.kw) === kw; })[0];
    if (ex) return { ok: true, exists: 1, kw: ex.kw, to: ex.to };
    const ck = [...new Set(G.map(function (c) { return KQ.GROUPS.filter(function (g) { return g[0] === c; })[0][1]; }))].join('; ');
    const who = p._ext ? (p._ext.pic || p._ext.local || '') : 'Bot';
    const sh = kqSh_(ctrl, 'Từ khoá'), r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, KQ.KW_HEAD.length).setNumberFormat('@')
      .setValues([[raw, ck, G.join('; '), '', wtS_(p.mode) || 'Khớp tất cả từ', 'Có', kqAddDays_(from, -1), '', '', 'Mới thêm — chờ tải từ ' + from, who, wtNow_(), '']]);
    try { kqGroupsSync_(ctrl); } catch (e) {}
    return { ok: true, kw: raw, to: kqAddDays_(from, -1), g: G };
  } finally { lock.releaseLock(); }
}
/** botKqtt op=onoff {kw, on: 0|1, note} (khoá bot, 13/12/2026) — ngừng / bật lại tải 1 từ khoá (cột "Đang dùng"); dữ liệu đã tải giữ nguyên */
function kqOnOff_(p) {
  const ctrl = kqCtrl_(), k = kqKws_(ctrl).filter(function (x) { return kqKey_(x.kw) === kqKey_(p.kw); })[0];
  if (!k) return { ok: false, error: 'Không có từ khoá ' + p.kw };
  const on = wtTrue_(p.on), sh = kqSh_(ctrl, 'Từ khoá');
  sh.getRange(k.row, 6).setValue(on ? 'Có' : 'Không');
  if (wtS_(p.note)) sh.getRange(k.row, KQ.KW_HEAD.length).setValue(wtS_(p.note).slice(0, 300));
  return { ok: true, kw: k.kw, on: on };
}
function kqSetTo_(p) {
  const ctrl = kqCtrl_(), k = kqKws_(ctrl).filter(function (x) { return kqKey_(x.kw) === kqKey_(p.kw); })[0];
  if (!k) return { ok: false, error: 'Không có từ khoá ' + p.kw };
  const to = kqIso_(p.to); if (!to) return { ok: false, error: 'Ngày không hợp lệ' };
  kqSh_(ctrl, 'Từ khoá').getRange(k.row, 7, 1, 4).setNumberFormat('@').setValues([[to, wtNow_(), wtS_(p.n), wtS_(p.st) || 'Đã nhập dữ liệu cũ']]);
  return { ok: true, kw: k.kw, to: to };
}

/* ── ghi dòng ── */
function kqMoney_(v) { const t = wtS_(v).replace(/[^\d,.-]/g, ''); if (!t) return ''; const n = Number(t.replace(/\./g, '').replace(',', '.')); return isNaN(n) ? wtS_(v) : n; }
function kqNum_(v) { if (typeof v === 'number') return v; const t = wtS_(v); if (!t) return ''; if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, '')); const n = Number(t.replace(',', '.')); return isNaN(n) ? t : n; }
function kqHeadKey_(s) { return wtS_(s).normalize('NFC').toLowerCase().replace(/\s+/g, ' ').replace(/[()]/g, '').trim(); }
/** đảm bảo tab từ khoá có dòng tiêu đề; trả {sh, head, ix} (ix: tên chuẩn ⇒ số cột 0..) */
function kqTabOf_(ss, kw, srcHead) {
  const name = kqTab_(kw); let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    const head = KQ.SRC.concat(KQ.EXTRA);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#E7E6E6').setWrap(true);
    sh.setFrozenRows(1);
    try { sh.hideColumns(head.length); } catch (e) {}
    try { sh.setColumnWidth(2, 260); sh.setColumnWidth(13, 320); sh.setColumnWidth(19, 220); } catch (e) {}
  }
  let head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(wtS_);
  // cột mới trang muasamcong thêm ⇒ thêm cuối tab
  const have = head.map(kqHeadKey_), add = (srcHead || []).filter(function (h) { return h && have.indexOf(kqHeadKey_(h)) < 0; });
  if (add.length) { sh.getRange(1, head.length + 1, 1, add.length).setValues([add]).setFontWeight('bold').setBackground('#E7E6E6'); head = head.concat(add); }
  const ix = {}; head.forEach(function (h, i) { ix[kqHeadKey_(h)] = i; });
  return { sh: sh, head: head, ix: ix };
}
function kqPut_(p) {
  const kw = wtS_(p.kw), from = kqIso_(p.from), to = kqIso_(p.to);
  if (!kw || !to) return { ok: false, error: 'Thiếu từ khoá / khoảng ngày.' };
  const ctrl = kqCtrl_(), K = kqKws_(ctrl), k = K.filter(function (x) { return kqKey_(x.kw) === kqKey_(kw); })[0];
  if (!k) return { ok: false, error: 'Từ khoá "' + kw + '" chưa có trong danh mục.' };
  const c = CacheService.getScriptCache(), lk = 'kq:lk:' + kqBare_(kw).slice(0, 60);
  for (let i = 0; i < 40 && c.get(lk); i++) Utilities.sleep(1500);   // 1 từ khoá ghi lần lượt (không dùng khoá chung của app)
  c.put(lk, '1', 300);
  try {
    const head = (Array.isArray(p.head) ? p.head : wtJson_(p.head, [])).map(wtS_);
    let rows = Array.isArray(p.rows) ? p.rows : wtJson_(p.rows, []);
    const hk = head.map(kqHeadKey_), stt = hk.indexOf(kqHeadKey_('STT'));
    // khoá dòng: băm nội dung (bỏ STT) + thứ tự lặp trong lượt này
    const occ = {}, keyed = rows.map(function (r) {
      const sig = r.map(function (v, i) { return i === stt ? '' : wtS_(v); }).join('\u0001');
      const h = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, sig, Utilities.Charset.UTF_8)).slice(0, 16);
      occ[h] = (occ[h] || 0) + 1;
      return { r: r, key: h + '#' + occ[h] };
    });
    const today = wtNow_(), res = { add: 0, dup: 0, files: [] };
    k.g.forEach(function (code) {
      const ss = kqGroupBook_(code); if (!ss) return;
      const T = kqTabOf_(ss, k.kw, head), sh = T.sh, W = T.head.length, last = sh.getLastRow();
      const kc = T.ix[kqHeadKey_('Khoá dòng')];
      const have = {};
      if (last > 1) sh.getRange(2, kc + 1, last - 1, 1).getValues().forEach(function (v) { if (v[0]) have[v[0]] = 1; });
      const out = [];
      keyed.forEach(function (x) {
        if (have[x.key]) { if (code === k.g[0]) res.dup++; return; }
        have[x.key] = 1;
        const row = new Array(W).fill('');
        hk.forEach(function (h, i) {
          const j = T.ix[h]; if (j === undefined) return;
          const name = T.head[j];
          let v = x.r[i];
          if (KQ.DATE.indexOf(name) >= 0) v = kqIso_(v) || wtS_(v);
          else if (name === 'Đơn giá trúng thầu') v = kqMoney_(v);
          else if (KQ.NUM.indexOf(name) >= 0) v = kqNum_(v);
          else v = wtS_(v);
          row[j] = v;
        });
        row[T.ix[kqHeadKey_('Từ khoá tìm')]] = k.kw; row[T.ix[kqHeadKey_('Ngày tải')]] = today; row[kc] = x.key;
        out.push(row);
      });
      if (out.length) {
        const r0 = sh.getLastRow() + 1;
        if (sh.getMaxRows() < r0 + out.length) sh.insertRowsAfter(sh.getMaxRows(), r0 + out.length - sh.getMaxRows() + 50);
        const rg = sh.getRange(r0, 1, out.length, W);
        rg.setNumberFormat('@');
        KQ.NUM.forEach(function (n) { const j = T.ix[kqHeadKey_(n)]; if (j !== undefined) sh.getRange(r0, j + 1, out.length, 1).setNumberFormat('#,##0.##'); });
        rg.setValues(out);
      }
      if (code === k.g[0]) res.add = out.length;
      res.files.push({ g: code, add: out.length, url: ss.getUrl() + '#gid=' + sh.getSheetId() });
    });
    if (wtTrue_(p.last)) {
      const tot = { add: (+p.add0 || 0) + res.add, dup: (+p.dup0 || 0) + res.dup };
      const sh = kqSh_(ctrl, 'Từ khoá'), newTo = !k.to || to > k.to ? to : k.to;
      sh.getRange(k.row, 7, 1, 4).setNumberFormat('@').setValues([[newTo, wtNow_(), String(tot.add), 'Xong ' + (from ? kqVn_(from) + ' – ' : '') + kqVn_(to)]]);
      kqLog_(ctrl, [wtNow_(), k.kw, from, to, wtS_(p.total), tot.add, tot.dup, kqWho_(p), '']);
      try { kqBatchTick_(ctrl); } catch (e) { Logger.log('kqBatchTick_: ' + e.message); }
    }
    return Object.assign({ ok: true, kw: k.kw }, res);
  } finally { c.remove(lk); }
}
function kqVn_(iso) { const m = wtS_(iso).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[3] + '/' + m[2] + '/' + m[1] : iso; }
function kqWho_(p) { return (wtS_(p.dev) || 'Tiện ích') + (p._ext ? ' · ' + (p._ext.pic || p._ext.local || '') : ' · bot'); }
function kqLog_(ctrl, row) { try { const sh = kqSh_(ctrl, 'Nhật ký tải'); sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat('@').setValues([row.map(String)]); } catch (e) { Logger.log('kqLog_: ' + e.message); } }
function kqFail_(p) {
  const ctrl = kqCtrl_(), k = kqKws_(ctrl).filter(function (x) { return kqKey_(x.kw) === kqKey_(p.kw); })[0];
  const err = wtS_(p.err).slice(0, 300) || 'lỗi';
  if (k) kqSh_(ctrl, 'Từ khoá').getRange(k.row, 8, 1, 3).setNumberFormat('@').setValues([[wtNow_(), '', 'Lỗi: ' + err]]);
  kqLog_(ctrl, [wtNow_(), wtS_(p.kw), kqIso_(p.from), kqIso_(p.to), '', '', '', kqWho_(p), 'Lỗi: ' + err]);
  try { kqBatchTick_(ctrl, p.kw); } catch (e) { Logger.log('kqBatchTick_: ' + e.message); }
  return { ok: true };
}
function kqStatus_() {
  const ctrl = kqCtrl_(), K = kqKws_(ctrl), P = kqP_();
  return { ok: true, v: KQ.VER, due: kqDue_(), ctrl: ctrl.getUrl(), files: wtJson_(P.getProperty('KQ_FILES'), {}), n: K.length, on: K.filter(function (k) { return k.on; }).length,
    oldest: K.filter(function (k) { return k.on; }).map(function (k) { return k.to; }).sort()[0] || '', rem: P.getProperty('KQ_REM') || '', last: P.getProperty('KQ_LAST') || '', batch: kqBatchGet_(), batchLast: P.getProperty('KQ_BATCH_LAST') || '' };
}

/* ══════════ HẰNG THÁNG ══════════ */
function kqTo_() {
  const t = wtS_(kqP_().getProperty('KQ_TO'));
  return (t ? t.split(/[,;]\s*/) : KQ.TO_DEF).map(wtS_).filter(String);
}
function kqWorkDay_(d) {   // T2–T7, không phải ngày nghỉ (RPL_CAL nếu có)
  const iso = Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), wd = parseInt(Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'u'), 10);
  if (wd === 7) return false;
  try { if (typeof RPL_CAL !== 'undefined' && RPL_CAL.VN && (RPL_CAL.VN.off || []).indexOf(iso) >= 0) return false; } catch (e) {}
  return true;
}
/** trong wtTick (30 phút): tháng đến lượt mà chưa tải ⇒ email nhắc đăng nhập (08:00–21:00, ngày làm việc) */
function kqTick_() {
  const now = new Date(), h = parseInt(Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'H'), 10);
  if (h < 8 || h > 21 || !kqWorkDay_(now)) return;
  if (!kqP_().getProperty('KQ_CTRL')) return;   // chưa bật luồng (chưa ai mở tiện ích bản mới / chưa nhập dữ liệu cũ)
  const d = kqDue_(); if (!d.need) return;
  kqRemind_(true, false);
}
function kqRemind_(run, force) {
  const P = kqP_(), d = kqDue_(), today = kqToday_(), rem = wtJson_(P.getProperty('KQ_REM'), {}) || {};
  if (!force) {
    if (!d.need) return { ok: true, skip: 'không đến lượt' };
    if (rem.m === d.month && (rem.n >= 2 || kqWorkDaysSince_(rem.d) < KQ.REMIND_GAP)) return { ok: true, skip: 'đã nhắc ' + rem.d };
  }
  const ctrl = kqCtrl_(), K = kqKws_(ctrl).filter(function (k) { return k.on; }), oldest = K.map(function (k) { return k.to; }).sort()[0] || '';
  const people = kqTo_().map(function (pic) { return { pic: pic, mail: wtrMailOf_(pic) }; }).filter(function (x) { return x.mail; });
  const out = { ok: true, run: run, month: d.month, to: people.map(function (x) { return x.pic; }), n: K.length, oldest: oldest };
  if (!run) return out;
  people.forEach(function (x) {
    const html = mstDoc_([
      mstP_('Dear ' + mstE_(x.pic) + ','),
      mstP_('Đã đến lượt cập nhật <b>kết quả trúng thầu theo từ khoá</b> tháng ' + d.month.slice(5) + '/' + d.month.slice(0, 4) + ' (' + K.length + ' từ khoá, dữ liệu hiện có tới ' + mstE_(kqVn_(oldest)) + ').'),
      mstH_('1. CẦN LÀM'),
      mstUl_(['Mở Chrome (máy đã cài tiện ích "MMH Tải hồ sơ thầu") ▸ bấm biểu tượng tiện ích ▸ <b>Đăng nhập muasamcong</b>.',
        'Đăng nhập tài khoản nhà thầu (mật khẩu, "I\'m not a robot", mã Google Authenticator).',
        'Đăng nhập xong, tiện ích tự tải mọi từ khoá tới hôm nay và ghi vào Google Sheet — không cần bấm thêm, giữ Chrome mở tới khi xong (khoảng ' + Math.max(10, Math.round(K.length * 1.2)) + ' phút).']),
      mstH_('2. LIÊN KẾT'),
      mstUl_([mstA_('Trang đăng nhập muasamcong (CSDL về giá trong đấu thầu)', KQ.APP), mstA_('Danh mục từ khoá & nhật ký tải', ctrl.getUrl())]),
      mstSign_('Hệ thống Theo dõi thầu MMH')], 'Nhắc cập nhật KQTT theo từ khoá');
    try { mmhAutoMail_({ to: x.mail, subject: '[Thầu] Nhắc đăng nhập muasamcong để tự tải KQTT theo từ khoá – tháng ' + d.month.slice(5) + '/' + d.month.slice(0, 4), htmlBody: html, name: 'Theo dõi thầu MMH' }, 'kqtt'); } catch (e) { Logger.log('kqRemind_ mail: ' + e.message); }
  });
  try { wtFeed_(people.map(function (x) { return wtFeedRow_(x.pic, 'kqtt', 'Đến lượt cập nhật KQTT theo từ khoá tháng ' + d.month.slice(5) + '/' + d.month.slice(0, 4), 'Mở tiện ích "MMH Tải hồ sơ thầu" ▸ Đăng nhập muasamcong — tiện ích tự tải ' + K.length + ' từ khoá.', KQ.APP); })); } catch (e) {}
  if (!force) P.setProperty('KQ_REM', JSON.stringify({ m: d.month, d: today, n: rem.m === d.month ? (rem.n || 0) + 1 : 1 }));
  out.sent = people.length;
  return out;
}
function kqWorkDaysSince_(iso) {
  if (!iso) return 99;
  let n = 0; const t = new Date(iso + 'T12:00:00+07:00'), end = new Date();
  while (t < end) { t.setDate(t.getDate() + 1); if (t < end && kqWorkDay_(t)) n++; }
  return n;
}
/** tiện ích chạy xong 1 LƯỢT (v1.3: 1 phần danh sách) ⇒ cộng dồn; mọi từ khoá đã có dữ liệu tháng này ⇒ đánh dấu tháng + email tóm tắt.
 *  Còn từ khoá lỗi, không còn gì khác để tải ⇒ email báo lỗi (≤ 1 lần / ngày). Chưa xong ⇒ không email (tiện ích tự chạy lượt kế). */
function kqFinish_(p) {
  const P = kqP_(), d = kqDue_(), ctrl = kqCtrl_(), now = wtNow_();
  const errs = (Array.isArray(p.errs) ? p.errs : wtJson_(p.errs, [])) || [];
  const old = wtJson_(P.getProperty('KQ_ACC'), {}) || {}, acc = old.m === d.month ? old : { m: d.month, n: 0, rows: 0 };
  acc.n += +p.n || 0; acc.rows += +p.rows || 0;
  P.setProperty('KQ_LAST', JSON.stringify({ at: now, n: +p.n || 0, rows: +p.rows || 0, errs: errs.slice(0, 20), by: kqWho_(p) }));
  const K = kqKws_(ctrl), on = K.filter(function (k) { return k.on; }), m0 = d.month + '-01';
  const rest = on.filter(function (k) { return !k.to || k.to < m0; }), done = !rest.length;
  if (done) P.setProperty('KQ_MONTH', d.month);
  const stuck = !done && !kqBatchGet_() && rest.every(function (k) { return /^Lỗi/.test(k.st); }) && P.getProperty('KQ_ERRMAIL') !== kqToday_();
  const mail = (done && (d.need || wtTrue_(p.mail))) || stuck;
  if (stuck) P.setProperty('KQ_ERRMAIL', kqToday_());
  if (mail && done) P.deleteProperty('KQ_ACC'); else P.setProperty('KQ_ACC', JSON.stringify(acc));
  if (mail) {
    const people = kqTo_().map(function (pic) { return { pic: pic, mail: wtrMailOf_(pic) }; }).filter(function (x) { return x.mail; });
    people.forEach(function (x) {
      const html = mstDoc_([
        mstP_('Dear ' + mstE_(x.pic) + ','),
        mstP_((done ? 'Hệ thống đã tải xong kết quả trúng thầu theo từ khoá: <b>' + on.length + ' từ khoá</b>' : 'Hệ thống đã tải kết quả trúng thầu theo từ khoá, còn ' + mstC_(rest.length + ' từ khoá lỗi', 'warn')) + ', <b>' + acc.rows.toLocaleString('vi-VN') + ' dòng mới</b>.'),
        done ? '' : mstUl_(rest.slice(0, 20).map(function (k) { return mstE_(k.kw + ': ' + k.st); })),
        mstUl_([mstA_('Danh mục từ khoá & nhật ký tải', ctrl.getUrl())].concat(KQ.GROUPS.filter(function (g) { return K.some(function (k) { return k.g.indexOf(g[0]) >= 0; }); })
          .map(function (g) { const id = (wtJson_(P.getProperty('KQ_FILES'), {}) || {})[g[0]]; return id ? mstA_('KQTT · ' + g[2], 'https://docs.google.com/spreadsheets/d/' + id + '/edit') : ''; }).filter(String))),
        mstSign_('Hệ thống Theo dõi thầu MMH')], 'KQTT theo từ khoá đã cập nhật');
      try { mmhAutoMail_({ to: x.mail, subject: '[Thầu] ' + (done ? 'Đã cập nhật KQTT theo từ khoá – ' + acc.rows + ' dòng mới' : 'KQTT theo từ khoá: ' + rest.length + ' từ khoá lỗi'), htmlBody: html, name: 'Theo dõi thầu MMH' }, 'kqtt'); } catch (e) {}
    });
  }
  return { ok: true, month: d.month, done: done, left: rest.length };
}
