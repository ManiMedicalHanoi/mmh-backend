/* ════════════════════════════════════════════════════════════════════
   RH_KeyAcc.gs v1.0 (22/12/2026, HUB v3.87, người dùng yêu cầu) — QUIZ MỞ ĐẦU bài đào tạo "Quản lý khách hàng trọng điểm" cho MMH Sales
   Quét QR ⇒ chọn nhóm (Dental / Surgical) ⇒ chọn tên ⇒ 3 câu, 10 giây / câu ⇒ đối chiếu câu trả lời với dữ liệu thật.
     Câu 1 số địa bàn phụ trách · Câu 2 nhóm khách hàng chính · Câu 3 ba khách hàng mang lại doanh số lớn nhất cho MMH.
     v1.1 (29/12/2026, người dùng yêu cầu): Câu 4 khách hàng chính cần chăm sóc là ai — câu gợi mở, KHÔNG có đáp án đúng, chỉ lưu lựa chọn + số giây ở 2 cột cuối tab KẾT QUẢ QUIZ.
       Thang: chưa có địa bàn riêng trên CRM ⇒ đối chiếu theo địa bàn đang đi chung (KA.SHARE); CRM có dòng PIC Thang thì tự dùng địa bàn của Thang.
       Trang (Eyeless): CRM chỉ có vài khách, đều là NPP ⇒ câu 1 đến 3 không áp dụng, nhóm `solo` chỉ làm câu 4.

   DỮ LIỆU: Google Sheet riêng "MMH · Khách hàng trọng điểm" (Script Property KA_BOOK) do kaBuild_ dựng lại mỗi sáng (hwWarm ▸ kaTick_ ⇒ trigger 1 lần kaBuildJob):
     CRM Dental / Surgical (CHỈ ĐỌC: 1. CUSTOMER CODE · 6. WEEKLY REPORT · 3. SALE ORDER) + kho Thị trường thầu · MMH (CHỈ ĐỌC: Bệnh viện × sản phẩm · Mã bệnh viện · Mặt hàng).
     Tab: HƯỚNG DẪN & CÀI ĐẶT · TỔNG HỢP THEO SALES · ĐỊA BÀN · THẦU THEO BỆNH VIỆN · BỆNH VIỆN CHƯA CÓ TRÊN CRM · KẾT QUẢ QUIZ.
     Cột "(sửa tay)" ở tab ĐỊA BÀN giữ nguyên khi dựng lại (theo Mã KH): nhóm khách hàng · mã bệnh viện thầu · gộp với mã KH.
   LUẬT SỐ LIỆU
     Lượt đi địa bàn = luật KPI của CRM: Visiting · Completed · có ảnh · đến hôm nay · không TBD, từ đầu FY (01/09), do chính sales đó ghi.
     Nhu cầu / năm + doanh số MMH từ thầu = kho Thị trường thầu, Dental chỉ hàng nha khoa, Surgical chỉ hàng nhãn khoa (giá MMH bán NPP, USD).
     Đơn hàng CRM 12 tháng gần nhất (trừ Từ chối; "Đơn từ trúng thầu" không cộng khi bệnh viện đã có số liệu thầu) quy về giá MMH bán NPP
     theo tỉ lệ bình quân của hàng MANI nha khoa trúng thầu — tính lại mỗi lượt dựng, không ghi giá vào code (kho công khai).

   LỆNH (GET hoặc POST payload JSON) — mọi lệnh của trang quiz cần `k` = khoá trong mã QR (Script Property KA_KEY, chỉ hiện trong Sheet):
     kaMeta {k}                                   ⇒ nhóm, tên sales, số giây mỗi câu
     kaStart {k, pic}                             ⇒ danh sách khách hàng của sales đó cho câu 3 (12 ô gợi ý + tất cả)
     kaDone {k, pic, a1, a2, a3, ms, a4, ms4, rid, thu} ⇒ kết quả đối chiếu; ghi tab KẾT QUẢ QUIZ (thu=1 ⇒ không ghi)
     kaBoard {k}                                  ⇒ màn chiếu: ai đã xong hôm nay
     kaDiag {key, op: status | build | test}      ⇒ key = 8 ký tự cuối Script ID; CHỈ trả số đếm (log GitHub công khai), không tên khách, không khoá QR
   ════════════════════════════════════════════════════════════════════ */
var KA = {
  VER: '1.1', BOOK: 'MMH · Khách hàng trọng điểm (quiz đào tạo)', BOOK_ID: '1aDNxU4zgH5Jl96eTqtsbc53A61Feu3tkb5ecm20yD4A', PAGE: 'https://manimedicalhanoi.github.io/MMH-Survey/training-quiz/kam/',
  SRC: { dent: '13aLqhO4H7he4LeHWNCdwNRhGXcIzieuNtFcA0BJJJj0', surg: '16ke8ZRvmbG6TUte-oDLFSGzKbW9_PA98EJnLo5LoauM', mk: '14zTCHbzld_d1nCshYJnMERFbx1myk20Rx148oOV6Txo' },
  TEAMS: { dent: { n: 'Dental Sales', sub: 'Nha khoa', spec: 'nha khoa', pics: ['Viet', 'Vinh', 'Phuong'] },
           surg: { n: 'Surgical Sales', sub: 'Nhãn khoa', spec: 'nhãn khoa', pics: ['Viet Ha', 'Thang', 'Khang'] },
           eye: { n: 'Eyeless Sales', sub: 'Kim Eyeless', spec: '', pics: ['Trang'], solo: 1 } },
  SHARE: { 'Thang': 'Viet Ha' },
  GRP: { cl: 'Bệnh viện công lập', tn: 'Bệnh viện tư nhân', pk: 'Phòng khám', dh: 'Trường Đại học', dl: 'Đại lý', kh: 'Khác' },
  BANDS: [['100-200', 0, 200], ['200-500', 201, 500], ['500-800', 501, 800], ['>800', 801, 1e9]],   // 22/12/2026: người dùng chia lại khoảng (trang quiz tự đọc theo kaMeta)
  WHO: ['Bác sĩ chuyên môn', 'Giám đốc', 'Tùy từng địa bàn'],   // câu 4: giống hệt chữ trên trang quiz
  SEC: [10, 10, 10], USD: 26000, TILES: 12,
  TAB: { set: 'HƯỚNG DẪN & CÀI ĐẶT', sum: 'TỔNG HỢP THEO SALES', acc: 'ĐỊA BÀN', bid: 'THẦU THEO BỆNH VIỆN', miss: 'BỆNH VIỆN CHƯA CÓ TRÊN CRM', res: 'KẾT QUẢ QUIZ' },
  C: { navy: '#2C4A5E', soft: '#EAF2F8', line: '#BCD4E6', cream: '#FBE9B7' },
  /* Bảng dưới chỉ ghi MÃ khách CRM + mã định danh chủ đầu tư công khai trên muasamcong, không ghi tên khách (kho công khai). Sửa thêm trên Sheet bằng cột "(sửa tay)". */
  /* loại khách mà tên / cột Account type trên CRM không nói đúng (Surgical: theo bảng tên chuẩn MMH_AccNames.gs) */
  KIND: { 'SCT-UN0065': 'pk', 'SAG-UN1128': 'pk', 'SHCM-UN1928': 'pk', 'NHY-HO0136': 'cl', 'SHCM-OT0256': 'cl' },
  KIND_TN: 'SVL-HO0029 NTH-HO0054 SHCM-HO0078 CHT-HO0149 SHCM-HO0151 SHCM-HO0152 NHN-HO0161 SVL-OT0163 SVL-OT0164 SCT-OT0165 SHC-OT0173 NHN-OT0175 NBN-OT0176 NHN-OT0178 NHN-OT0179 NVP-OT0181 SBT-OT0185 SLA-OT0189 SLA-OT0190 SDNI-OT0192 NHN-OT0194 SDNI-OT0196 SQNM-OT0203 SHCM-OT0206 NTH-OT0212 SQNA-OT0214 NNA-OT0219 ?NA-OT0221 NNB-OT0225 NHT-OT0235 SDT-OT0254 SDT-OT0255 NTQ-OT0264 NTQ-OT0265 SHCM-HO0290 SHCM-HO0292 SDNI-CL0068 S??-HO1662',
  /* cùng 1 khách hàng ghi nhiều dòng trên CRM ⇒ gộp khi xếp hạng (câu 3): mã phụ ⇒ mã chính */
  DUP: { 'SHCM-UN0154': 'SHCM-UN0130', 'SHCM-UN0155': 'SHCM-UN0136', 'SCT-UN0159': 'SCT-UN1475', 'SHCM-CL0157': 'SHCM-UN0141', 'SHCM-CL0158': 'SHCM-UN0141', 'CTTH-CL0156': 'CTTH-CL0137', 'SHCM-CL0070': 'SST-HO0039', 'SHCM-CL0074': 'SBL-HO0050',
    'NNA-HO1747': 'NNA-HO1746', 'CDN-HO0048': 'CDN-HO1056', 'SBD-CL0051': 'SBD-HO1643', 'SHCM-CL0072': 'SHCM-HO0045', 'SHCM-HO0961': 'SHCM-HO0045', 'SHCM-HO1080': 'SHCM-HO0045', 'S??-HO1662': 'SDNI-CL0068', 'SHCM-HO0157': 'SHCM-HO0043', 'NHN-HO0139': 'NHN-HO0025',
    'SVL-OT0164': 'SVL-HO0029', 'SVL-OT0163': 'SVL-HO0061', 'SCT-OT0165': 'SCT-HO0064', 'NHT-OT0235': 'CHT-HO0149', 'NHN-OT0224': 'NHN-HO0156', 'SHCM-HO0160': 'SHCM-HO0002', 'SHCM-OT0174': 'SHCM-HO0002', 'SCT-OT0166': 'SCT-HO0047', 'SHCM-OT0197': 'SHCM-HO0075', 'SCT-OT0227': 'SCT-OT0167', 'NHN-HO0172': 'NHN-HO0015' },
  /* khách CRM ⇒ bệnh viện trong kho thầu khi tên hai bên khác nhau (đã đối chiếu 22/12/2026) */
  FAC: { 'NHA-HO0018': 'vnz000004557', 'CDN-HO0019': 'vn0401557969', 'NTN-HO0029': 'benhviendakhoathaibinh|hungyen', 'NHA-HO0037': 'vn0101411983', 'SCT-HO0041': 'vn1800271755', 'NTN-HO0052': 'vn4600416462', 'CTTH-HO0047': 'vn3300337634', 'SHCM-HO0053': 'vn0302203609', 'SHCM-CL0073': 'vn0302436748',
    'NHA-HO1195': 'vnz000016453', 'NNB-HO1593': 'vn2700961436', 'NHA-HO1738': 'vn0105486549', 'CDN-HO0913': 'trungtamytekhuvucnguhanhson|danang', 'CDN-HO0914': 'trungtamytekhuvucsontra|danang', 'CDN-HO0915': 'vn0400815624', 'CDN-HO0026': 'vn0401281728', 'CDN-HO0027': 'vn0400483707',
    'CQB-HO1131': 'vn3100628273', 'CQB-HO1221': 'vn3100628273', 'NYB-CL1123': 'vn5200159942', 'NHA-UN0920': 'viendaotaoranghammat|hanoi', 'SCT-UN1475': 'vn1800526185', 'SHCM-HO1942': 'vn0305564723', 'SLA-HO1569': 'vn1100191575', 'CDN-UN0125': 'vn0400522258', 'CTTH-CL0137': 'truongdaihocyduocdaihochue|hue',
    'SKG-CL0199': 'vn1700285659', 'NTB-CL0200': 'vn1000218079', 'CGL-HO1113': 'trungtamytechupah|gialai', 'NTN-UN0139': 'vn4600410157', 'SDNI-CL0908': 'vn3600957653', 'SHCM-CL0912': 'vn3600957653',
    'NQN-HO0036': 'benhviendakhoakhuvuccampha|quangninh', 'SVL-HO0029': 'vnz000011893', 'SST-HO0071': 'vn2200209588', 'SKH-HO0112': 'vnz000004249', 'SBRVT-HO0113': 'vn3500734149', 'NHN-HO0137': 'vnz000039078', 'SBL-HO0145': 'vnz000004343', 'SCT-OT0167': 'vn1800271748', 'NHN-OT0194': 'benhvienvietphap|hanoi',
    'SDNI-OT0195': 'benhviendakhoathongnhat|dongnai', 'NHN-HO0140': 'vn0100914889', 'NHN-HO0016': 'vnz000023759', 'NNA-OT0279': 'vn2901731626', 'SHCM-OT0269': 'vn0304254750', 'SDNN-HO0295': 'vnz000014785', 'SCT-HO0047': 'vn1801211773', 'SHCM-OT0258': 'vn0301494183' }
};
var KA_PRIV = /\b(tu nhan|tn lam hoa|quoc te|medlatec|tam anh|hong ngoc|thu cuc|vinmec|hoan my|hoan hao|fv|world ?wide|van hanh|minh duc|hoang tuan|thanh vu|thai thuong hoang|tth|vinh duc|quang thanh|lam hoa|kinh bac|lac viet|hoang gia|sai gon binh duong|rang ham mat sai gon|au co|viet anh duc|gaya|vo truong toan|nam can tho|phenikaa|hong bang|gia dinh|an sinh|hoa hao|viet my|a chau|msg|mat sai gon|mat ha noi (?!$)|mat quoc te|cong ty|trieu an|tam tri|tham my|sunshine|dnd|hong son|anh duong|anh sang|nhat ban|viet nga|nam lien chieu)\b/;

/* ══════════ hàm nhỏ ══════════ */
function kaS_(v) { return String(v === null || v === undefined ? '' : v).trim(); }
function kaF_(s) { return wnFold_(s); }
function kaN_(s) { return kaF_(s).replace(/[^a-z0-9]/g, ''); }
function kaNum_(v) { if (typeof v === 'number') return isFinite(v) ? v : 0; var s = kaS_(v).replace(/[^\d.,-]/g, ''); if (!s) return 0; if (/^-?\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, ''); return Number(s.replace(',', '.')) || 0; }
function kaIso_(v, tz) {
  if (v instanceof Date) return isNaN(v) ? '' : Utilities.formatDate(v, tz || 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var s = kaS_(v), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
function kaToday_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function kaFy_(today) { var y = +today.slice(0, 4), m = +today.slice(5, 7), y0 = m >= 9 ? y : y - 1; return { from: y0 + '-09-01', n: 'FY' + (y0 - 1958) }; }
/** tên viết HOA cả câu ⇒ viết hoa chữ cái đầu cho dễ đọc trên điện thoại */
function kaName_(s) {
  s = kaS_(s).replace(/\s+/g, ' ');
  var L = s.replace(/[^A-Za-zÀ-ỹ]/g, ''); if (L.length < 6 || s !== s.toUpperCase()) return s;
  return s.split(' ').map(function (w) { return /^(TP\.?|HCM|BV|BVĐK|TTYT|ĐHYD|TW|TƯ|SG|MSG|DND|PNT|E|C|II|I|CS\d*|\d.*)$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase().replace(/([-(\/])(.)/g, function (_, a, b) { return a + b.toUpperCase(); }); }).join(' ')
    .replace(/^Bệnh Viện/, 'Bệnh viện').replace(/ Đa Khoa /, ' Đa khoa ').replace(/^Trung Tâm Y Tế/, 'Trung tâm Y tế');
}
/** tỉnh trên CRM ghi không dấu ⇒ tên tiếng Việt (giữ tên tỉnh cũ như CRM) */
var KA_PV = null;
function kaProv_(s) {
  if (!KA_PV) { KA_PV = { hanoi: 'Hà Nội', hcm: 'Hồ Chí Minh', thuathienhue: 'Thừa Thiên Huế', bariavungtau: 'Bà Rịa - Vũng Tàu', daklak: 'Đắk Lắk' }; WN_PROV.forEach(function (g) { g[1].forEach(function (o) { var k = kaN_(o); if (!KA_PV[k]) KA_PV[k] = o; }); }); }
  return KA_PV[kaN_(s)] || kaS_(s);
}
/** nhóm khách hàng: cl công lập · tn tư nhân · pk phòng khám · dh trường đại học · dl đại lý / NPP · kh khác */
function kaKind_(code, name, type, note) {
  if (KA.KIND[code]) return KA.KIND[code];
  if (code && (' ' + KA.KIND_TN + ' ').indexOf(' ' + code + ' ') >= 0) return 'tn';
  var f = ' ' + kaF_(name) + ' ', t = kaF_(type);
  if (/distributor|dealer|dai ly/.test(t) || /^ (nha phan phoi|npp) /.test(f)) return 'dl';
  if (/^ (phong kham|pk|pkck|nk|nha khoa|tham my) /.test(f)) return 'pk';
  var bv = / (benh vien|benh viet mat|bv|bvdk|bvdkkv|bvrhmtp|ttyt|trung tam y te|tram y te|vien y hoc) /.test(f) || /^ dk /.test(f) || /^hospital|^hopital/.test(t);
  var dh = /^ (truong )?(dai hoc|dh|dhyd) /.test(f) || /^ truong (y|dh|dai hoc) /.test(f) || /^ vien dao tao /.test(f);
  if (dh && !/^ (benh vien|bv) /.test(f)) return 'dh';
  if (bv || /trung tam mat/.test(f)) {
    if (/private$/.test(kaF_(note))) return 'tn';
    if (/public$/.test(kaF_(note)) && !/cong ty/.test(f)) return 'cl';
    return KA_PRIV.test(f) || /trung tam mat/.test(f) ? 'tn' : 'cl';
  }
  if (/^universit/.test(t)) return 'dh';
  if (/clin|^$/.test(t)) return t ? 'pk' : 'kh';
  return 'kh';
}
/** bảng 2 chiều ⇒ dòng dạng đối tượng, dò dòng tiêu đề theo 1 ô có thật */
function kaRows_(vals, mark) {
  for (var i = 0; i < Math.min(vals.length, 8); i++) {
    var h = vals[i].map(kaS_); if (h.indexOf(mark) < 0) continue;
    return vals.slice(i + 1).map(function (r) { var o = {}; h.forEach(function (k, j) { if (k && !(k in o)) o[k] = r[j]; }); return o; });
  }
  throw new Error('Không thấy cột "' + mark + '"');
}
function kaUnit_(g) { return /chỉ/i.test(g) ? 'sợi' : /composite/i.test(g) ? 'tuýp' : /keo/i.test(g) ? 'lọ' : /tẩy trắng/i.test(g) ? 'bộ' : 'cái'; }

/* ══════════ TÍNH (hàm thuần: vào mảng, ra mảng — thử được ngoài Google) ══════════
   src = { dent: {cust, week, ord, tz}, surg: {…}, fac, ids, items, over: {mã KH: {g, f, d}}, today } */
function kaCompute_(src) {
  var today = src.today, fy = kaFy_(today), over = src.over || {}, d12 = (+today.slice(0, 4) - 1) + today.slice(4);
  /* 1. bệnh viện trong kho thầu */
  var F = {}, ixList = { dent: [], surg: [] };
  var fkey = function (id, name, prov) { return kaS_(id) || kaN_(name) + '|' + kaN_(wnProv_(prov) || prov); };
  var alias = {}, crmCode = {};
  kaRows_(src.ids, 'Tên mới nhất').forEach(function (r) {
    var id = kaS_(r['Mã bệnh viện (muasamcong)']); if (!id) return;
    alias[id] = kaS_(r['Các cách viết · nguồn']).split('\n').map(function (s) { return s.split(' · ')[0].trim(); }).filter(String);
    kaS_(r['Mã khách CRM Surgical']).split(',').forEach(function (c) { c = c.trim(); if (c) crmCode[c] = id; });
  });
  kaRows_(src.fac, 'Nhóm sản phẩm').forEach(function (r) {
    var name = kaS_(r['Bệnh viện']); if (!name) return;
    var sp = /^nha khoa/i.test(kaS_(r['Chuyên khoa'])) ? 'dent' : /^nhãn khoa/i.test(kaS_(r['Chuyên khoa'])) ? 'surg' : ''; if (!sp) return;   // ngoại khoa (ghim da) không tính: sales nhãn chỉ tính nhãn
    var k = fkey(r['Mã bệnh viện'], name, r['Tỉnh thành']), f = F[k] = F[k] || { k: k, id: kaS_(r['Mã bệnh viện']), name: name, prov: kaS_(r['Tỉnh thành']), type: kaS_(r['Loại chủ đầu tư']), pic: {}, dent: [], surg: [] };
    var act = kaNum_(r['SL các gói đang hiệu lực (cộng dồn)']), mn = kaNum_(r['Trong đó MANI']);
    f.pic[sp] = f.pic[sp] || kaS_(r['PIC phụ trách']);
    f[sp].push({ g: kaS_(r['Nhóm sản phẩm']), need: kaNum_(r['Nhu cầu ước tính / năm (cái · sợi)']), needV: kaNum_(r['Nhu cầu / năm theo giá MMH (USD)']), rev: kaNum_(r['Doanh số MMH đang có (USD / năm)']),
      act: act, mani: mn, holder: kaS_(r['Hãng đang giữ (gói gần nhất)']), end: kaIso_(r['Hiệu lực đến (sớm nhất)'], src.tz), left: kaS_(r['Còn (tháng)']), tb: kaS_(r['Số TBMT gần nhất']),
      st: kaS_(r['Nhóm khách hàng']), plan: kaS_(r['Kế hoạch LCNT / TBMT mới (chưa rõ danh mục)']) });
  });
  Object.keys(F).forEach(function (k) { var f = F[k];
    ['dent', 'surg'].forEach(function (sp) { if (!f[sp].length) return;
      var seen = {}; [f.name].concat(alias[f.id] || []).forEach(function (n) { var q = kaN_(n); if (q && !seen[q]) { seen[q] = 1; ixList[sp].push([n, 1, 0, 0, '', f.prov, k]); } }); }); });
  var IX = {}; ['dent', 'surg'].forEach(function (sp) { var ix = IX[sp] = wnIndex_(ixList[sp]), j = 0;
    ixList[sp].forEach(function (r) { if (j < ix.all.length && ix.all[j].name === String(r[0]).trim()) ix.all[j++].fk = r[6]; }); });
  /* tỉ lệ giá MMH bán NPP ÷ giá tới khách hàng, bình quân hàng MANI nha khoa trúng thầu */
  var a = 0, b = 0; kaRows_(src.items, 'Hàng MANI?').forEach(function (r) { if (!/MANI/i.test(kaS_(r['Hàng MANI?'])) || !/^nha khoa/i.test(kaS_(r['Chuyên khoa']))) return;
    var x = kaNum_(r['Doanh số MMH / năm (USD)']), y = kaNum_(r['Giá trị / năm (USD)']); if (x > 0 && y > 0 && x < y) { a += x; b += y; } });
  var ratio = b ? a / b : 0;

  /* 2. địa bàn từng nhóm */
  var acc = [], bids = [], used = { dent: {}, surg: {} }, stat = { fy: fy, ratio: ratio, skip: 0, weekNo: 0, weekOther: 0, ordNo: 0, ask: 0 };
  ['dent', 'surg'].forEach(function (sp) {
    var S = src[sp], T = KA.TEAMS[sp], byCode = {}, byFull = {}, byNp = {}, byNm = {}, list = [];
    kaRows_(S.cust, 'Customer code').forEach(function (r) {
      var code = kaS_(r['Customer code']), name = kaS_(r['Account name']), pic = kaS_(r['MMH sales PIC']);
      if (!name || !pic || T.pics.indexOf(pic) < 0 || /^(TBD|MMH)$/i.test(name)) { if (name) stat.skip++; return; }
      var ov = over[code] || {}, g = '';
      Object.keys(KA.GRP).forEach(function (k) { if (ov.g && kaN_(KA.GRP[k]) === kaN_(ov.g)) g = k; });
      var o = { sp: sp, pic: pic, code: code, raw: name, name: kaName_(name), type: kaS_(r['Account type']), prov: kaS_(r['Province']), g: g || kaKind_(code, name, r['Account type'], r['Ghi chú']), ov: ov,
        v: 0, last: '', ord: 0, ordBid: 0, fk: '', how: '', ask: '', npp: /distributor/i.test(kaS_(r['Account type'])) || /nhà phân phối/i.test(name) };
      list.push(o); byCode[code] = o;
      var full = kaN_([name, r['Account type'], r['Province'], r['Area']].map(kaS_).join('/')), np = kaN_(name) + '|' + kaN_(o.prov), nm = kaN_(name);
      if (!byFull[full]) byFull[full] = o; if (!byNp[np]) byNp[np] = o; byNm[nm] = byNm[nm] ? 'x' : o;
    });
    var find = function (raw, prov) { var p = kaS_(raw).split('/'), nm = kaN_(p[0]);
      return byFull[kaN_(raw)] || byNp[nm + '|' + kaN_(p[2] || prov)] || (byNm[nm] && byNm[nm] !== 'x' ? byNm[nm] : null); };
    /* lượt đi địa bàn FY này (luật KPI CRM) — của chính sales phụ trách địa bàn */
    var free = {};
    kaRows_(S.week, 'Check account name').forEach(function (r) {
      if (kaS_(r['Type action']) !== 'Visiting' || !/^complete/i.test(kaS_(r['Task Status'])) || !kaS_(r['Photo link (Drive)'])) return;
      var raw = kaS_(r['Check account name']), d = kaIso_(r['Start date'], S.tz), pic = kaS_(r['Sales PIC']);
      if (!d || d < fy.from || d > today || /^TBD(\/|$)/i.test(raw) || T.pics.indexOf(pic) < 0) return;
      var o = find(raw, r['Province (auto)']);
      if (!o || o.pic !== pic) {                                          // khách chưa có mã / địa bàn của sales khác ⇒ vẫn tính vào lượt của người đi, theo loại khách
        if (o) stat.weekOther++; else stat.weekNo++;
        var kd = o ? o.g : kaKind_('', raw.split('/')[0], r['Account type (auto)'], ''); (free[pic] = free[pic] || {})[kd] = (free[pic][kd] || 0) + 1; return;
      }
      o.v++; if (d > o.last) o.last = d;
    });
    /* đơn hàng 12 tháng */
    kaRows_(S.ord, 'Order No.').forEach(function (r) {
      var amt = kaNum_(r['Amount']), d = kaIso_(r['Day'], S.tz); if (!(amt > 0) || !d || d < d12 || d > today || /từ chối/i.test(kaS_(r['Duyệt']))) return;
      var o = byCode[kaS_(r['Customer code'])] || find(r['Account name'], r['Province']); if (!o) { stat.ordNo++; return; }
      var usd = amt / KA.USD * ratio; if (/^1/.test(kaS_(r['Order Type']))) o.ordBid += usd; else o.ord += usd;
    });
    /* nối bệnh viện thầu */
    list.forEach(function (o) {
      if (o.ov.f) { var hit = F[kaS_(o.ov.f)]; if (hit && hit[sp].length) { o.fk = hit.k; o.how = 'sửa tay'; } else if (/^-|không/i.test(kaS_(o.ov.f))) o.how = 'sửa tay: không nối'; if (o.how) return; }
      var fm = KA.FAC[o.code]; if (fm && F[fm] && F[fm][sp].length) { o.fk = fm; o.how = 'đã đối chiếu'; return; }
      if (sp === 'surg' && crmCode[o.code] && F[crmCode[o.code]] && F[crmCode[o.code]].surg.length) { o.fk = crmCode[o.code]; o.how = 'mã CRM trong kho thầu'; return; }
      if (['cl', 'tn', 'dh'].indexOf(o.g) < 0) return;
      var m = wnMatch_(IX[sp], { name: o.raw, alt: [], prov: kaProv_(o.prov), type: o.g === 'dh' ? 'University' : 'Hospital' }); if (m.st === 'none') return;
      var P = wnProv_(kaProv_(o.prov)) || wnProv_(o.raw), c = (IX[sp].byKey[wnKey_(m.inv)] || []), x = c.filter(function (y) { return y.name === m.inv && (!P || !y.p || y.p === P); })[0] || c.filter(function (y) { return !P || y.p === P; })[0] || c[0]; if (!x) return;
      if (m.st === 'auto') { o.fk = x.fk; o.how = m.how; } else { o.ask = F[x.fk].name + ' · ' + (F[x.fk].id || x.fk) + ' (' + m.score + ' điểm)'; stat.ask++; }
    });
    /* gộp dòng trùng (cùng bệnh viện thầu hoặc khai trong DUP / sửa tay) */
    var head = {};
    list.forEach(function (o) { var to = kaS_(o.ov.d) || KA.DUP[o.code]; o.key = (to && byCode[to] && byCode[to].pic === o.pic && to !== o.code) ? 'c|' + to : ''; if (o.key) byCode[to].canon = 1; });
    list.forEach(function (o) { if (!o.key) o.key = o.fk ? 'f|' + o.fk + '|' + o.pic : 'c|' + o.code; });
    list.forEach(function (o) { if (o.key.indexOf('c|') === 0) { var t = byCode[o.key.slice(2)]; if (t && t !== o) o.key = t.key; } });
    list.forEach(function (o) { var h = head[o.key], w = (o.canon ? 1e9 : 0) + o.v + o.ord; if (!h || w > h) { head[o.key] = w; head['@' + o.key] = o; } });
    var ent = {};
    list.forEach(function (o) { var e = ent[o.key] = ent[o.key] || { key: o.key, sp: sp, pic: o.pic, h: head['@' + o.key], n: 0, v: 0, last: '', ord: 0, ordBid: 0, fk: '', npp: o.npp };
      e.n++; e.v += o.v; e.ord += o.ord; e.ordBid += o.ordBid; if (o.last > e.last) e.last = o.last; e.fk = e.fk || o.fk; });
    var E = Object.keys(ent).map(function (k) { return ent[k]; });
    E.forEach(function (e) {
      var f = e.fk ? F[e.fk] : null, R = f ? f[sp] : []; if (f) used[sp][f.k] = 1;
      e.bid = 0; e.needV = 0; e.need = []; e.end = ''; e.mani = 0; e.act = 0; e.holder = '';
      R.slice().sort(function (x, y) { return y.needV - x.needV || y.need - x.need; }).forEach(function (r) { e.bid += r.rev; e.needV += r.needV; e.mani += r.mani; e.act += r.act;
        if (r.need > 0) e.need.push([r.g, Math.round(r.need), kaUnit_(r.g), r.act > 0 ? Math.round(100 * r.mani / r.act) : -1]);
        if (r.end && r.end >= today && (!e.end || r.end < e.end)) e.end = r.end;
        bids.push([T.n, e.pic, e.h.code, e.h.name, KA.GRP[e.h.g], f.name, f.prov, f.id || f.k, r.g, Math.round(r.need), kaUnit_(r.g), Math.round(r.needV), Math.round(r.rev), Math.round(r.act), Math.round(r.mani), r.holder, r.end, r.st, r.tb, r.plan]); });
      e.tot = e.npp ? 0 : e.bid + e.ord + (f && e.bid ? 0 : e.ordBid);
    });
    T.pics.forEach(function (pic) { var L = E.filter(function (e) { return e.pic === pic && e.tot > 0; }).sort(function (x, y) { return y.tot - x.tot; }); L.forEach(function (e, i) { e.rank = i + 1; }); });
    list.forEach(function (o) { var e = ent[o.key], f = e.fk ? F[e.fk] : null, main = e.h === o;
      acc.push([T.n, o.pic, o.code, o.name, o.type, KA.GRP[o.g], kaS_(o.ov.g), kaProv_(o.prov), o.v, o.last, main ? e.need.map(function (x) { return x[0] + ' ' + x[1] + ' ' + x[2]; }).join(' · ') : '',
        main ? Math.round(e.needV) : '', main ? Math.round(e.bid) : '', main ? Math.round(e.tot - e.bid) : '', main ? Math.round(e.tot) : '', main ? (e.rank || '') : '',
        main && e.needV ? Math.min(100, Math.round(100 * e.bid / e.needV)) : '', main ? e.end : '', f ? f.name : '', f ? (f.id || f.k) : '', o.how, o.ask, kaS_(o.ov.f), main ? '' : e.h.code, kaS_(o.ov.d),
        main ? JSON.stringify({ need: e.need, v: e.v, last: e.last, dup: e.n, npp: e.npp ? 1 : 0 }) : '']); });
    stat[sp] = { free: free };
  });

  /* 3. bệnh viện có nhu cầu trong địa bàn mà chưa nối được với khách CRM nào */
  var miss = [];
  Object.keys(F).forEach(function (k) { ['dent', 'surg'].forEach(function (sp) { var f = F[k]; if (!f[sp].length || used[sp][k]) return;
    var nv = 0, rv = 0; f[sp].forEach(function (r) { nv += r.needV; rv += r.rev; });
    miss.push([KA.TEAMS[sp].n, f.pic[sp], f.name, f.prov, f.type, f[sp].filter(function (r) { return r.need > 0; }).sort(function (x, y) { return y.needV - x.needV; }).map(function (r) { return r.g + ' ' + Math.round(r.need) + ' ' + kaUnit_(r.g); }).join(' · '), Math.round(nv), Math.round(rv), f.id || f.k]); }); });
  miss.sort(function (x, y) { return y[6] - x[6]; });

  /* 4. tổng hợp theo sales × nhóm khách hàng */
  var sum = [];
  ['dent', 'surg'].forEach(function (sp) { var T = KA.TEAMS[sp]; T.pics.forEach(function (pic) {
    var L = acc.filter(function (r) { return r[0] === T.n && r[1] === pic; }), fr = (stat[sp].free[pic]) || {}, tv = 0, tr = 0, line = [];
    Object.keys(KA.GRP).forEach(function (g) { var G = L.filter(function (r) { return r[5] === KA.GRP[g]; }), v = G.reduce(function (s, r) { return s + r[8]; }, 0) + (fr[g] || 0), rv = G.reduce(function (s, r) { return s + (+r[14] || 0); }, 0);
      tv += v; tr += rv; line.push([T.n, pic, KA.GRP[g], G.length, G.filter(function (r) { return r[8] > 0; }).length, v, 0, G.reduce(function (s, r) { return s + (+r[11] || 0); }, 0), rv, 0]); });
    line.forEach(function (r) { r[6] = tv ? r[5] / tv : 0; r[9] = tr ? r[8] / tr : 0; if (r[3] || r[5]) sum.push(r); });
    sum.push([T.n, pic, 'TỔNG', L.length, L.filter(function (r) { return r[8] > 0; }).length, tv, tv ? 1 : 0, L.reduce(function (s, r) { return s + (+r[11] || 0); }, 0), tr, tr ? 1 : 0]);
  }); });
  return { acc: acc, bids: bids, miss: miss, sum: sum, stat: stat };
}

/* ══════════ ĐỐI CHIẾU CÂU TRẢ LỜI (hàm thuần) ══════════
   P = dữ liệu 1 sales: { pic, team, spec, fy, grp: [[nhóm, số địa bàn, đã ghé, lượt, doanh số]], ent: [{c, n, g, p, v, last, needV, bid, ord, tot, rank, end, need, share, dup, npp}] } */
function kaJudge_(P, a) {
  var tot = P.grp.reduce(function (s, r) { return s + r[1]; }, 0), seen = P.grp.reduce(function (s, r) { return s + r[2]; }, 0), vis = P.grp.reduce(function (s, r) { return s + r[3]; }, 0), rev = P.grp.reduce(function (s, r) { return s + r[4]; }, 0);
  var band = KA.BANDS.filter(function (b) { return tot >= b[1] && tot <= b[2]; })[0][0];
  var by = function (i) { return P.grp.filter(function (r) { return r[0] !== KA.GRP.kh && r[i] > 0; }).sort(function (x, y) { return y[i] - x[i]; })[0] || null; };
  var gv = by(3), gr = by(4), pickG = KA.GRP[a.a2] || '';
  var g2 = P.grp.map(function (r) { return { n: r[0], acc: r[1], seen: r[2], v: r[3], pv: vis ? Math.round(1000 * r[3] / vis) / 10 : 0, rev: Math.round(r[4]), pr: rev ? Math.round(1000 * r[4] / rev) / 10 : 0 }; });
  var top = P.ent.filter(function (e) { return e.rank && e.rank <= 3; }).sort(function (x, y) { return x.rank - y.rank; }), ids = top.map(function (e) { return e.c; });
  var picks = (a.a3 || []).map(function (c) { return P.ent.filter(function (e) { return e.c === c; })[0]; }).filter(Boolean).slice(0, 3);
  var vr = P.ent.filter(function (e) { return e.v > 0; }).sort(function (x, y) { return y.v - x.v; });
  var out = function (e) { return { c: e.c, n: e.n, g: e.g, p: e.p, v: e.v, vr: e.v ? vr.filter(function (x) { return x.v > e.v; }).length + 1 : 0, last: e.last, needV: e.needV, bid: e.bid, ord: e.ord, tot: e.tot, rank: e.rank || 0, end: e.end, need: e.need, share: e.share, hit: ids.indexOf(e.c) >= 0 ? 1 : 0 }; };
  var sumv = function (L, k) { return L.reduce(function (s, e) { return s + (+e[k] || 0); }, 0); };
  return { pic: P.pic, own: P.own || '', team: P.team, spec: P.spec, fy: P.fy, at: P.at,
    q1: { pick: a.a1 || '', band: band, ok: a.a1 === band ? 1 : 0, total: tot, seen: seen, groups: g2 },
    q2: { pick: pickG, ok: gv && pickG === gv[0] ? 1 : 0, byVisit: gv ? gv[0] : '', byRev: gr ? gr[0] : '', okRev: gr && pickG === gr[0] ? 1 : 0, visits: vis, groups: g2 },
    q3: { picks: picks.map(out), top: top.map(out), hit: picks.filter(function (e) { return ids.indexOf(e.c) >= 0; }).length, n: P.ent.length, ranked: P.ent.filter(function (e) { return e.rank; }).length,
      topV: sumv(top, 'v'), pickV: sumv(picks, 'v'), visits: vis, topRev: sumv(top, 'tot'), rev: Math.round(rev), needV: sumv(picks, 'needV') } };
}
/** 12 ô gợi ý câu 3: khách doanh số cao trộn với khách được ghé nhiều + khách nhu cầu lớn; xếp theo tên để không lộ đáp án */
function kaTiles_(ent) {
  var L = ent.filter(function (e) { return !e.npp; }), out = [], add = function (list, n) { for (var i = 0; i < list.length && n > 0 && out.length < KA.TILES; i++) if (out.indexOf(list[i]) < 0) { out.push(list[i]); n--; } };
  var by = function (k) { return L.filter(function (e) { return e[k] > 0; }).sort(function (x, y) { return y[k] - x[k]; }); };
  add(by('tot'), 5); add(by('v'), 3); add(by('needV'), 3); add(by('tot'), 12); add(by('v'), 12); add(L.filter(function (e) { return e.g !== KA.GRP.pk; }), 12); add(L, 12);
  return out.sort(function (x, y) { return kaF_(x.n) < kaF_(y.n) ? -1 : 1; }).map(function (e) { return e.c; });
}
/** tab ĐỊA BÀN + TỔNG HỢP (đọc từ Sheet) ⇒ dữ liệu 1 sales cho quiz */
function kaPic_(accRows, sumRows, pic, meta) {
  var T = null; Object.keys(KA.TEAMS).forEach(function (k) { if (KA.TEAMS[k].pics.indexOf(pic) >= 0) T = KA.TEAMS[k]; }); if (!T) return null;
  var of = function (p) { return accRows.filter(function (r) { return kaS_(r['Sales']) === p; }); }, me = pic, A = of(pic); if (!A.length && KA.SHARE[pic]) { pic = KA.SHARE[pic]; A = of(pic); } if (!A.length) return null;
  var ent = [], fix = {};
  A.forEach(function (r) { var g = kaS_(r['Nhóm khách hàng (sửa tay)']), ok = ''; Object.keys(KA.GRP).forEach(function (k) { if (g && kaN_(KA.GRP[k]) === kaN_(g)) ok = KA.GRP[k]; }); r._g = ok || kaS_(r['Nhóm khách hàng']); if (ok && ok !== kaS_(r['Nhóm khách hàng'])) fix[pic] = 1;
    if (kaS_(r['Gộp vào mã KH'])) return; var j = {}; try { j = JSON.parse(kaS_(r['Dữ liệu (JSON)']) || '{}'); } catch (e) {}
    ent.push({ c: kaS_(r['Mã KH']), n: kaS_(r['Khách hàng']), g: r._g, p: kaS_(r['Tỉnh / thành']), v: +j.v || 0, last: j.last || '', needV: kaNum_(r['Nhu cầu / năm (USD)']), bid: kaNum_(r['Doanh số từ thầu / năm (USD)']), ord: kaNum_(r['Doanh số từ đơn hàng 12 tháng (USD)']),
      tot: kaNum_(r['Doanh số MMH 1 năm (USD)']), rank: kaNum_(r['Hạng doanh số']), end: kaIso_(r['Hợp đồng hết hạn sớm nhất']), need: j.need || [], share: kaS_(r['MANI đang giữ (% nhu cầu)']) === '' ? -1 : kaNum_(r['MANI đang giữ (% nhu cầu)']), npp: +j.npp || 0 }); });
  var grp = Object.keys(KA.GRP).map(function (k) { var G = A.filter(function (r) { return r._g === KA.GRP[k]; }), s = sumRows.filter(function (r) { return kaS_(r['Sales']) === pic && kaS_(r['Nhóm khách hàng']) === KA.GRP[k]; })[0];
    var own = function (c) { return G.reduce(function (t, r) { return t + kaNum_(r[c]); }, 0); };
    return [KA.GRP[k], G.length, G.filter(function (r) { return kaNum_(r['Lượt đi địa bàn FY']) > 0; }).length, fix[pic] ? own('Lượt đi địa bàn FY') : (s ? kaNum_(s['Lượt đi địa bàn FY']) : own('Lượt đi địa bàn FY')), own('Doanh số MMH 1 năm (USD)')]; })
    .filter(function (r) { return r[1] || r[3]; });
  return { pic: me, own: pic === me ? '' : pic, team: T.n, spec: T.spec, fy: meta.fy, at: meta.at, grp: grp, ent: ent };
}

/* ══════════ GOOGLE SHEET ══════════ */
var KA_HEAD = {
  acc: ['Nhóm', 'Sales', 'Mã KH', 'Khách hàng', 'Loại trên CRM', 'Nhóm khách hàng', 'Nhóm khách hàng (sửa tay)', 'Tỉnh / thành', 'Lượt đi địa bàn FY', 'Lượt gần nhất', 'Nhu cầu / năm theo loại sản phẩm', 'Nhu cầu / năm (USD)', 'Doanh số từ thầu / năm (USD)',
    'Doanh số từ đơn hàng 12 tháng (USD)', 'Doanh số MMH 1 năm (USD)', 'Hạng doanh số', 'MANI đang giữ (% nhu cầu)', 'Hợp đồng hết hạn sớm nhất', 'Bệnh viện trong dữ liệu thầu', 'Mã bệnh viện thầu', 'Cách nối', 'Gợi ý cần xác nhận', 'Mã bệnh viện thầu (sửa tay)', 'Gộp vào mã KH', 'Gộp vào mã KH (sửa tay)', 'Dữ liệu (JSON)'],
  bid: ['Nhóm', 'Sales', 'Mã KH', 'Khách hàng', 'Nhóm khách hàng', 'Bệnh viện trong dữ liệu thầu', 'Tỉnh / thành', 'Mã bệnh viện thầu', 'Loại sản phẩm', 'Nhu cầu / năm', 'Đơn vị', 'Nhu cầu / năm (USD)', 'Doanh số MMH đang có / năm (USD)', 'SL các gói còn hiệu lực', 'Trong đó MANI', 'Hãng đang giữ (gói gần nhất)', 'Hợp đồng hết hạn', 'Tình trạng', 'Số TBMT gần nhất', 'Kế hoạch / mời thầu mới'],
  miss: ['Nhóm', 'Sales theo địa bàn', 'Bệnh viện', 'Tỉnh / thành', 'Loại chủ đầu tư', 'Nhu cầu / năm theo loại sản phẩm', 'Nhu cầu / năm (USD)', 'Doanh số MMH đang có / năm (USD)', 'Mã bệnh viện thầu'],
  sum: ['Nhóm', 'Sales', 'Nhóm khách hàng', 'Số địa bàn', 'Địa bàn đã ghé trong FY', 'Lượt đi địa bàn FY', '% lượt đi', 'Nhu cầu / năm (USD)', 'Doanh số MMH 1 năm (USD)', '% doanh số'],
  res: ['Thời gian', 'Nhóm', 'Sales', 'Câu 1 · chọn', 'Câu 1 · thực tế', 'Câu 1', 'Câu 2 · chọn', 'Câu 2 · nhóm được ghé nhiều nhất', 'Câu 2 · nhóm doanh số lớn nhất', 'Câu 2', 'Câu 3 · chọn', 'Câu 3 · ba khách hàng doanh số lớn nhất', 'Câu 3 · số đúng', 'Lượt đi tới 3 khách lớn nhất', 'Tổng lượt đi FY', 'Giây trả lời (câu 1 · 2 · 3)', 'Mã lượt', 'Câu 4 · chọn', 'Câu 4 · giây trả lời']
};
function kaBook_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('KA_BOOK') || KA.BOOK_ID, ss = null;
  if (id) return SpreadsheetApp.openById(id);                                       // không mở được ⇒ báo lỗi, KHÔNG tạo file mới (tránh mất phần sửa tay + khoá QR)
  ss = SpreadsheetApp.create(KA.BOOK); P.setProperty('KA_BOOK', ss.getId());
  return ss;
}
/** khoá trong mã QR: Script Property ⇒ link đang ghi ở tab cài đặt (QR đã gửi người dùng) ⇒ tạo mới */
function kaKey_() { var P = PropertiesService.getScriptProperties(), k = P.getProperty('KA_KEY'); if (!k) { var sh = kaBook_().getSheetByName(KA.TAB.set); if (sh && sh.getLastRow() > 5) sh.getRange(1, 2, sh.getLastRow(), 1).getValues().forEach(function (r) { var m = /[?&]k=([\w-]{8,40})/.exec(kaS_(r[0])); if (m && !k) k = m[1]; }); if (!k) k = Utilities.getUuid().replace(/-/g, '').slice(0, 14); P.setProperty('KA_KEY', k); } return k; }
function kaTab_(ss, name) { var sh = ss.getSheetByName(name); if (!sh) { var s0 = ss.getSheets()[0]; if (ss.getSheets().length === 1 && s0.getLastRow() === 0) { sh = s0; sh.setName(name); } else sh = ss.insertSheet(name, ss.getSheets().length); } return sh; }
function kaRead_(sh, mark) { if (!sh || sh.getLastRow() < 2) return []; return kaRows_(sh.getDataRange().getValues(), mark); }
function kaWrite_(ss, name, head, rows, opt) {
  opt = opt || {};
  var sh = kaTab_(ss, name), f = sh.getFilter(); if (f) f.remove();
  sh.clearContents();
  if (sh.getMaxRows() < rows.length + 1) sh.insertRowsAfter(sh.getMaxRows(), rows.length + 1 - sh.getMaxRows());
  if (sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());
  sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground(KA.C.navy).setFontColor('#FFFFFF').setWrap(true).setVerticalAlignment('middle');
  if (rows.length) sh.getRange(2, 1, rows.length, head.length).setValues(rows);
  sh.setFrozenRows(1); if (opt.frozen) sh.setFrozenColumns(opt.frozen);
  if (rows.length) sh.getRange(1, 1, rows.length + 1, head.length).createFilter();
  sh.getDataRange().setFontFamily('Arial').setFontSize(10);
  (opt.num || []).forEach(function (h) { var c = head.indexOf(h); if (c >= 0 && rows.length) sh.getRange(2, c + 1, rows.length, 1).setNumberFormat('#,##0'); });
  (opt.pct || []).forEach(function (h) { var c = head.indexOf(h); if (c >= 0 && rows.length) sh.getRange(2, c + 1, rows.length, 1).setNumberFormat('0%'); });
  (opt.edit || []).forEach(function (h) { var c = head.indexOf(h); if (c >= 0) sh.getRange(1, c + 1, Math.max(2, rows.length + 1), 1).setBackground(KA.C.cream).setFontColor('#1F2D3A'); });
  (opt.w || []).forEach(function (x) { var c = head.indexOf(x[0]); if (c >= 0) sh.setColumnWidth(c + 1, x[1]); });
  (opt.hide || []).forEach(function (h) { var c = head.indexOf(h); if (c >= 0) sh.hideColumns(c + 1); });
  return sh;
}
/** tab đầu: cài đặt (người dùng sửa được) + cách đọc */
function kaSetTab_(ss, info) {
  var sh = kaTab_(ss, KA.TAB.set), cur = kaSettings_(ss, true), link = KA.PAGE + '?k=' + kaKey_();
  var rows = [['QUIZ MỞ ĐẦU · QUẢN LÝ KHÁCH HÀNG TRỌNG ĐIỂM', ''], ['CÀI ĐẶT (sửa ô nền kem, có hiệu lực sau 1 phút)', ''], ['Trạng thái (Mở / Đóng)', cur.open ? 'Mở' : 'Đóng'], ['Số giây câu 1', cur.sec[0]], ['Số giây câu 2', cur.sec[1]], ['Số giây câu 3', cur.sec[2]],
    ['Link quiz (nội dung mã QR)', link], ['Link màn chiếu (QR + kết quả cả nhóm)', link + '&v=tv'], ['Link chạy thử (không ghi kết quả)', link + '&thu=1'],
    ['', ''], ['CÁCH ĐỌC SỐ LIỆU', ''], ['Dựng lại lúc', info.at + ' (tự động mỗi sáng 05:00 đến 07:00)'],
    ['Địa bàn', 'Tab 1. CUSTOMER CODE của CRM Dental và CRM Surgical, cột MMH sales PIC. Không gồm dòng TBD.'],
    ['Nhóm khách hàng', 'Theo cột Account type, ghi chú Private/Public và tên khách hàng. Chưa đúng thì chọn lại ở cột "Nhóm khách hàng (sửa tay)", tab ĐỊA BÀN.'],
    ['Lượt đi địa bàn FY', 'Từ ' + info.from.split('-').reverse().join('/') + ', cùng luật KPI trên CRM: Visiting, Completed, có ảnh, không TBD, do chính sales đó ghi.'],
    ['Nhu cầu / năm', 'File Thị trường thầu · MMH (kết quả trúng thầu muasamcong, mọi hãng). Dental chỉ tính hàng nha khoa, Surgical chỉ tính hàng nhãn khoa.'],
    ['Doanh số từ thầu / năm', 'Doanh số MMH đang có theo hợp đồng còn hiệu lực trong file Thị trường thầu · MMH, theo giá MMH bán NPP (USD).'],
    ['Doanh số từ đơn hàng', 'Tab 3. SALE ORDER của CRM, 12 tháng gần nhất, quy về giá MMH bán NPP theo tỉ lệ ' + Math.round(100 * info.ratio) + '% (bình quân hàng MANI nha khoa trúng thầu). CRM Surgical chưa ghi đơn hàng nên kênh tư nhân chưa có doanh số.'],
    ['Nhà phân phối', 'Vẫn tính trong số địa bàn và lượt đi, không xếp hạng doanh số ở câu 3 vì mọi đơn hàng đều đi qua NPP.'],
    ['Nối với dữ liệu thầu', 'Theo tên và tỉnh. Dòng có "Gợi ý cần xác nhận" thì chưa tính; đúng thì chép mã vào cột "Mã bệnh viện thầu (sửa tay)", không phải thì ghi "không".'],
    ['Dòng trùng trên CRM', 'Cùng 1 khách hàng ghi nhiều mã thì được gộp khi xếp hạng (cột "Gộp vào mã KH"); câu 1 vẫn đếm đủ dòng như trên CRM.'],
    ['Cột nền kem', 'Các cột "(sửa tay)" được giữ khi hệ thống dựng lại. Ô khác bị ghi đè mỗi sáng.']];
  sh.clear(); sh.getRange(1, 1, rows.length, 2).setValues(rows).setFontFamily('Arial').setFontSize(10).setWrap(true).setVerticalAlignment('top');
  sh.setColumnWidth(1, 250); sh.setColumnWidth(2, 720);
  sh.getRange(1, 1, 1, 2).setFontSize(14).setFontWeight('bold').setFontColor(KA.C.navy).setWrap(false);
  [2, 11].forEach(function (r) { sh.getRange(r, 1, 1, 2).setFontWeight('bold').setBackground(KA.C.navy).setFontColor('#FFFFFF'); });
  sh.getRange(3, 1, 7, 1).setFontWeight('bold'); sh.getRange(12, 1, rows.length - 11, 1).setFontWeight('bold');
  sh.getRange(3, 2, 4, 1).setBackground(KA.C.cream).setHorizontalAlignment('left');
  sh.getRange(3, 2).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Mở', 'Đóng'], true).build());
  sh.getRange(4, 2, 3, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(5, 120).build());
  ss.setActiveSheet(sh); ss.moveActiveSheet(1);
}
function kaSettings_(ss, fresh) {
  var c = CacheService.getScriptCache(), h = fresh ? null : c.get('ka_set'); if (h) return JSON.parse(h);
  var o = { open: true, sec: KA.SEC.slice(), at: '', fy: '' };
  try { var sh = (ss || kaBook_()).getSheetByName(KA.TAB.set); if (sh && sh.getLastRow() > 5) sh.getRange(1, 1, Math.min(14, sh.getLastRow()), 2).getValues().forEach(function (r) { var k = kaS_(r[0]);
    if (/^Dựng lại lúc/.test(k)) o.at = kaS_(r[1]).split(' (')[0];
    if (/^Trạng thái/.test(k)) o.open = !/đóng/i.test(kaS_(r[1])); var m = /^Số giây câu (\d)/.exec(k); if (m && +r[1] >= 5 && +r[1] <= 120) o.sec[+m[1] - 1] = +r[1]; }); } catch (e) {}
  var L = kaJ_('KA_LAST'); if (L.at) o.at = L.at; o.fy = L.fy || kaFy_(kaToday_()).n;
  if (!fresh) c.put('ka_set', JSON.stringify(o), 60);
  return o;
}
function kaJ_(k) { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || '{}') || {}; } catch (e) { return {}; } }

/** đọc nguồn ⇒ tính ⇒ ghi Sheet */
function kaBuild_() {
  var t0 = Date.now(), P = PropertiesService.getScriptProperties(), step = 'mở file', T = {};
  var lap = function (n) { T[n] = Math.round((Date.now() - t0) / 1000); step = n; };
  try {
    var ss = kaBook_(), over = {}, src = { today: kaToday_() }; ss.setSpreadsheetTimeZone('Asia/Ho_Chi_Minh');
    kaRead_(ss.getSheetByName(KA.TAB.acc), 'Mã KH').forEach(function (r) { var o = { g: kaS_(r['Nhóm khách hàng (sửa tay)']), f: kaS_(r['Mã bệnh viện thầu (sửa tay)']), d: kaS_(r['Gộp vào mã KH (sửa tay)']) }; if (o.g || o.f || o.d) over[kaS_(r['Mã KH'])] = o; });
    src.over = over; lap('đọc CRM Dental');
    ['dent', 'surg'].forEach(function (sp) { var b = SpreadsheetApp.openById(P.getProperty('KA_SRC_' + sp) || KA.SRC[sp]);
      src[sp] = { tz: b.getSpreadsheetTimeZone(), cust: b.getSheetByName('1. CUSTOMER CODE').getDataRange().getValues(), week: b.getSheetByName('6. WEEKLY REPORT').getDataRange().getValues(), ord: b.getSheetByName('3. SALE ORDER').getDataRange().getValues() }; lap(sp === 'dent' ? 'đọc CRM Surgical' : 'đọc kho thầu'); });
    var m = SpreadsheetApp.openById(P.getProperty('KA_SRC_mk') || KA.SRC.mk); src.tz = m.getSpreadsheetTimeZone();
    src.fac = m.getSheetByName('Bệnh viện × sản phẩm').getDataRange().getValues(); src.ids = m.getSheetByName('Mã bệnh viện').getDataRange().getValues(); src.items = m.getSheetByName('Mặt hàng').getDataRange().getValues(); lap('tính');
    var R = kaCompute_(src); lap('ghi Sheet');
    if (R.acc.length < 100 || !R.bids.length) throw new Error('Dữ liệu nguồn chưa đủ (' + R.acc.length + ' địa bàn, ' + R.bids.length + ' dòng thầu), giữ bản cũ.');
    var at = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
    kaSetTab_(ss, { at: at, from: R.stat.fy.from, ratio: R.stat.ratio });
    kaWrite_(ss, KA.TAB.sum, KA_HEAD.sum, R.sum, { num: ['Số địa bàn', 'Địa bàn đã ghé trong FY', 'Lượt đi địa bàn FY', 'Nhu cầu / năm (USD)', 'Doanh số MMH 1 năm (USD)'], pct: ['% lượt đi', '% doanh số'], w: [['Nhóm khách hàng', 170]] });
    var shA = kaWrite_(ss, KA.TAB.acc, KA_HEAD.acc, R.acc, { frozen: 4, num: ['Nhu cầu / năm (USD)', 'Doanh số từ thầu / năm (USD)', 'Doanh số từ đơn hàng 12 tháng (USD)', 'Doanh số MMH 1 năm (USD)'], edit: ['Nhóm khách hàng (sửa tay)', 'Mã bệnh viện thầu (sửa tay)', 'Gộp vào mã KH (sửa tay)'],
      w: [['Khách hàng', 260], ['Nhóm khách hàng', 140], ['Nhóm khách hàng (sửa tay)', 140], ['Nhu cầu / năm theo loại sản phẩm', 320], ['Bệnh viện trong dữ liệu thầu', 240], ['Gợi ý cần xác nhận', 260]], hide: ['Dữ liệu (JSON)'] });
    shA.getRange(2, KA_HEAD.acc.indexOf('Nhóm khách hàng (sửa tay)') + 1, R.acc.length, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(Object.keys(KA.GRP).map(function (k) { return KA.GRP[k]; }), true).setAllowInvalid(true).build());
    kaWrite_(ss, KA.TAB.bid, KA_HEAD.bid, R.bids, { frozen: 4, num: ['Nhu cầu / năm', 'Nhu cầu / năm (USD)', 'Doanh số MMH đang có / năm (USD)', 'SL các gói còn hiệu lực', 'Trong đó MANI'], w: [['Khách hàng', 240], ['Bệnh viện trong dữ liệu thầu', 240], ['Loại sản phẩm', 170], ['Hãng đang giữ (gói gần nhất)', 220], ['Tình trạng', 240], ['Kế hoạch / mời thầu mới', 320]] });
    kaWrite_(ss, KA.TAB.miss, KA_HEAD.miss, R.miss, { num: ['Nhu cầu / năm (USD)', 'Doanh số MMH đang có / năm (USD)'], w: [['Bệnh viện', 320], ['Loại chủ đầu tư', 210], ['Nhu cầu / năm theo loại sản phẩm', 360]] });
    kaResTab_(ss); SpreadsheetApp.flush(); lap('xong');
    var L = { ok: true, at: at, day: src.today, fy: R.stat.fy.n, sec: Math.round((Date.now() - t0) / 1000), acc: R.acc.length, bids: R.bids.length, miss: R.miss.length, ask: R.stat.ask, weekNo: R.stat.weekNo, weekOther: R.stat.weekOther, ordNo: R.stat.ordNo, step: T };
    P.setProperty('KA_LAST', JSON.stringify(L)); P.deleteProperty('KA_ERR'); kaBust_();
    return L;
  } catch (e) { P.setProperty('KA_ERR', JSON.stringify({ at: new Date().toISOString(), step: step, error: String(e && e.message || e).slice(0, 300) })); throw e; }
}
function kaResTab_(ss) {   // thiếu cột mới ⇒ thêm tiêu đề ở cuối, giữ nguyên các dòng đã có
  var H = KA_HEAD.res, sh = ss.getSheetByName(KA.TAB.res), n = sh && sh.getLastRow() ? sh.getLastColumn() : 0; if (!n) sh = kaTab_(ss, KA.TAB.res);
  if (n < H.length) { if (sh.getMaxColumns() < H.length) sh.insertColumnsAfter(sh.getMaxColumns(), H.length - sh.getMaxColumns()); sh.getRange(1, n + 1, 1, H.length - n).setValues([H.slice(n)]).setFontWeight('bold').setBackground(KA.C.navy).setFontColor('#FFFFFF').setWrap(true); sh.setFrozenRows(1); }
  return sh;
}
function kaBust_() { var c = CacheService.getScriptCache(), k = ['ka_set']; Object.keys(KA.TEAMS).forEach(function (t) { KA.TEAMS[t].pics.forEach(function (p) { k.push('ka_p_' + kaN_(p)); }); }); c.removeAll(k); }
function kaBuildJob() {
  try { ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'kaBuildJob') ScriptApp.deleteTrigger(t); }); } catch (e) {}
  return kaBuild_();
}
function kaSoon_(sec) {
  var c = CacheService.getScriptCache(); if (c.get('ka_soon')) return 'đã hẹn'; c.put('ka_soon', '1', 300);
  ScriptApp.newTrigger('kaBuildJob').timeBased().after((sec || 5) * 1000).create(); return 'đã hẹn';
}
/** hwWarm 5 phút: 05:00–07:00 giờ VN, 1 lần / ngày (trước giờ làm, sau lượt dựng kho thầu ban đêm) */
function kaTick_() {
  var P = PropertiesService.getScriptProperties();
  var h = +Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'H'), d = kaToday_(); if (h < 5 || h >= 7) return 'ngoài giờ';
  if (kaJ_('KA_LAST').day === d || P.getProperty('KA_TICK') === d) return 'xong hôm nay';
  P.setProperty('KA_TICK', d); return kaSoon_(5);
}

/* ══════════ QUIZ ══════════ */
/** đệm chia mảnh (1 khoá ≤ 100 KB) */
function kaPut_(k, s, ttl) { var c = CacheService.getScriptCache(), n = Math.ceil(s.length / 30000), m = {}; for (var i = 0; i < n; i++) m[k + '_' + i] = s.slice(i * 30000, (i + 1) * 30000); m[k] = JSON.stringify({ n: n, L: s.length }); c.putAll(m, ttl); }
function kaGet_(k) { var c = CacheService.getScriptCache(), h = c.get(k); if (!h) return null; h = JSON.parse(h); var ks = []; for (var i = 0; i < h.n; i++) ks.push(k + '_' + i); var m = c.getAll(ks), s = ks.map(function (x) { return m[x] || ''; }).join(''); return s.length === h.L ? s : null; }
function kaLoad_(pic) {
  var k = 'ka_p_' + kaN_(pic), h = null; try { h = kaGet_(k); } catch (e) {} if (h) return JSON.parse(h);
  var ss = kaBook_(), A = kaRead_(ss.getSheetByName(KA.TAB.acc), 'Mã KH'), M = kaRead_(ss.getSheetByName(KA.TAB.sum), 'Nhóm khách hàng'), L = kaSettings_(ss), out = null;
  Object.keys(KA.TEAMS).forEach(function (t) { KA.TEAMS[t].pics.forEach(function (p) { var o = kaPic_(A, M, p, { fy: L.fy, at: L.at }); if (!o) return; if (p === pic) out = o; try { kaPut_('ka_p_' + kaN_(p), JSON.stringify(o), 1200); } catch (e) {} }); });
  return out;
}
function kaGate_(p) {
  if (kaS_(p.k) !== kaKey_()) return { ok: false, code: 'KEY', error: 'Mã QR không đúng hoặc đã đổi. Vui lòng quét lại mã trên màn chiếu.' };
  var s = kaSettings_(); if (!s.open) return { ok: false, code: 'CLOSED', error: 'Quiz đang đóng.' };
  return null;
}
function kaMeta_(p) {
  var g = kaGate_(p); if (g) return g; var s = kaSettings_();
  return { ok: true, v: KA.VER, fy: s.fy, at: s.at, sec: s.sec, bands: KA.BANDS.map(function (b) { return b[0]; }), groups: ['cl', 'tn', 'pk', 'dh', 'dl'].map(function (k) { return [k, KA.GRP[k]]; }),
    teams: Object.keys(KA.TEAMS).map(function (t) { return { k: t, n: KA.TEAMS[t].n, sub: KA.TEAMS[t].sub, pics: KA.TEAMS[t].pics, solo: KA.TEAMS[t].solo || 0 }; }) };
}
/** nhóm chỉ làm câu 4 (không có số liệu để đối chiếu) */
function kaSolo_(pic) { var o = null; Object.keys(KA.TEAMS).forEach(function (t) { if (KA.TEAMS[t].solo && KA.TEAMS[t].pics.indexOf(kaS_(pic)) >= 0) o = KA.TEAMS[t]; }); return o; }
function kaStart_(p) {
  var g = kaGate_(p); if (g) return g; if (kaSolo_(p.pic)) return { ok: true, pic: kaS_(p.pic), sec: kaSettings_().sec, grp: [], acc: [], tiles: [] }; var P = kaLoad_(kaS_(p.pic)); if (!P) return { ok: false, code: 'PIC', error: 'Chưa có dữ liệu của sales này.' };
  var G = {}, gi = []; var L = P.ent.filter(function (e) { return !e.npp; }).map(function (e) { if (!(e.g in G)) { G[e.g] = gi.length; gi.push(e.g); } return [e.c, e.n, e.p, G[e.g]]; }).sort(function (x, y) { return kaF_(x[1]) < kaF_(y[1]) ? -1 : 1; });
  return { ok: true, pic: P.pic, sec: kaSettings_().sec, grp: gi, acc: L, tiles: kaTiles_(P.ent) };
}
function kaDone_(p) {
  var g = kaGate_(p); if (g) return g; var solo = kaSolo_(p.pic), P = solo ? null : kaLoad_(kaS_(p.pic)); if (!solo && !P) return { ok: false, code: 'PIC', error: 'Chưa có dữ liệu của sales này.' };
  var a3 = p.a3; if (typeof a3 === 'string') { try { a3 = JSON.parse(a3); } catch (e) { a3 = a3.split(','); } } a3 = (Array.isArray(a3) ? a3 : []).map(kaS_).filter(function (x, i, A) { return x && A.indexOf(x) === i; }).slice(0, 3);
  var ms = p.ms; if (typeof ms === 'string') { try { ms = JSON.parse(ms); } catch (e) { ms = []; } } ms = (Array.isArray(ms) ? ms : []).slice(0, 3).map(function (x) { return Math.round(Math.min(600000, +x || 0) / 100) / 10; });
  var R = solo ? { pic: kaS_(p.pic), team: solo.n, fy: kaSettings_().fy, at: kaSettings_().at, solo: 1 } : kaJudge_(P, { a1: kaS_(p.a1), a2: kaS_(p.a2), a3: a3 }), rid = kaS_(p.rid).replace(/[^\w-]/g, '').slice(0, 40);
  var a4 = KA.WHO.indexOf(kaS_(p.a4)) >= 0 ? kaS_(p.a4) : p.a4 === undefined ? '' : '(hết giờ)', s4 = p.ms4 === undefined ? '' : Math.round(Math.min(600000, +p.ms4 || 0) / 100) / 10;   // trang cũ không gửi a4 ⇒ để trống
  if (String(p.thu) !== '1' && rid) {
    var lock = LockService.getScriptLock(), c = CacheService.getScriptCache(); try { lock.waitLock(15000); } catch (e) { return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận.' }; }
    try { if (!c.get('ka_r_' + rid)) { var nm = function (L) { return L.map(function (e) { return e.n; }).join(' · '); };
      kaResTab_(kaBook_()).appendRow((solo ? [new Date(), R.team, R.pic, '', '', '', '', '', '', '', '', '', '', '', '', ''] : [new Date(), R.team, R.pic, R.q1.pick ? "'" + R.q1.pick : '(hết giờ)', R.q1.total, R.q1.ok ? 'Đúng' : 'Chưa đúng', R.q2.pick || '(hết giờ)', R.q2.byVisit, R.q2.byRev, R.q2.ok ? 'Khớp' : 'Chưa khớp', nm(R.q3.picks) || '(hết giờ)', nm(R.q3.top), R.q3.hit, R.q3.topV, R.q3.visits, ms.join(' · ')]).concat([rid, a4, s4]));
      c.put('ka_r_' + rid, '1', 21600); c.remove('ka_board'); } } finally { lock.releaseLock(); }
  }
  return { ok: true, r: R };
}
function kaBoard_(p) {
  var g = kaGate_(p); if (g) return g; var c = CacheService.getScriptCache(), h = c.get('ka_board'); if (h) return JSON.parse(h);
  var d = kaToday_(), M = {}, V = kaRead_(kaBook_().getSheetByName(KA.TAB.res), 'Mã lượt');
  V.forEach(function (r) { if (kaIso_(r['Thời gian']) !== d) return; var s = kaS_(r['Sales']); M[s] = { pic: s, team: kaS_(r['Nhóm']), a1: kaS_(r['Câu 1 · chọn']), t1: kaNum_(r['Câu 1 · thực tế']), ok1: kaS_(r['Câu 1']) === 'Đúng' ? 1 : 0, a2: kaS_(r['Câu 2 · chọn']), t2: kaS_(r['Câu 2 · nhóm được ghé nhiều nhất']), r2: kaS_(r['Câu 2 · nhóm doanh số lớn nhất']),
    ok2: kaS_(r['Câu 2']) === 'Khớp' ? 1 : 0, a3: kaS_(r['Câu 3 · chọn']), t3: kaS_(r['Câu 3 · ba khách hàng doanh số lớn nhất']), hit: kaNum_(r['Câu 3 · số đúng']), topV: kaNum_(r['Lượt đi tới 3 khách lớn nhất']), v: kaNum_(r['Tổng lượt đi FY']), a4: kaS_(r['Câu 4 · chọn']), solo: kaSolo_(s) ? 1 : 0 }; });
  var o = { ok: true, day: d, fy: kaSettings_().fy, n: Object.keys(KA.TEAMS).reduce(function (s, t) { return s + KA.TEAMS[t].pics.length; }, 0), rows: Object.keys(M).map(function (k) { return M[k]; }) };
  c.put('ka_board', JSON.stringify(o), 8); return o;
}
/** chẩn đoán qua workflow Kiểm tra — log công khai ⇒ chỉ số đếm */
function kaDiag_(p) {
  if (kaS_(p.key) !== ScriptApp.getScriptId().slice(-8)) return { ok: false, code: 'KEY', error: 'Sai khoá.' };
  var P = PropertiesService.getScriptProperties();
  if (p.op === 'build') { kaBook_(); kaKey_(); return { ok: true, build: kaSoon_(3), last: kaJ_('KA_LAST'), err: kaJ_('KA_ERR') }; }
  if (p.op === 'test') { var out = []; Object.keys(KA.TEAMS).forEach(function (t) { KA.TEAMS[t].pics.forEach(function (pic) { if (KA.TEAMS[t].solo) return; var t0 = Date.now(), D = kaLoad_(pic); if (!D) { out.push([pic, 'không có dữ liệu']); return; }
    var s = kaStart_({ k: kaKey_(), pic: pic }), r = kaDone_({ k: kaKey_(), pic: pic, a1: KA.BANDS[0][0], a2: 'cl', a3: s.tiles.slice(0, 3), ms: [1000, 2000, 3000], thu: '1' });
    out.push({ ok: s.ok && r.ok, tiles: s.tiles.length, acc: s.acc.length, total: r.r.q1.total, visits: r.r.q2.visits, top: r.r.q3.top.length, ranked: r.r.q3.ranked, ms: Date.now() - t0 }); }); }); return { ok: true, test: out, board: kaBoard_({ k: kaKey_() }).ok }; }
  return { ok: true, v: KA.VER, last: kaJ_('KA_LAST'), err: kaJ_('KA_ERR'), set: kaSettings_(null, true) };
}
function kaRoute_(action, p) {
  try {
    switch (action) {
      case 'kaMeta': return kaMeta_(p);
      case 'kaStart': return kaStart_(p);
      case 'kaDone': return kaDone_(p);
      case 'kaBoard': return kaBoard_(p);
      case 'kaDiag': return kaDiag_(p);
    }
    return { ok: false, error: 'Lệnh không hợp lệ: ' + action };
  } catch (e) { return { ok: false, code: 'ERR', error: String(e && e.message || e) }; }
}
