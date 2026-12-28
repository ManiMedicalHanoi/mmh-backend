/* ĐỊA BÀN NHÓM SURGICAL (nhãn khoa · ngoại khoa): bệnh viện nào của Sales nào — MỘT luật dùng chung cho mọi nơi
   (28/12/2026, người dùng gửi file chia địa bàn Việt Hà / Thắng; Thắng nhận địa bàn từ 04/01/2027, lịch sử đi địa bàn cũ giữ nguyên tên người đi).
   FILE GIỐNG HỆT ở: mmh-backend ▸ backends/{crm-surgical, tender-info, cust-data}/MMH_Terr.gs · Tender-Result ▸ map/terr.js · MMH-CRM ▸ wmap/terr.js.
   Bản Python: mmh-backend ▸ tools/terr.py. Sửa 1 nơi ⇒ chép các nơi còn lại, chạy: node tools/terr_test.mjs (so mọi bản với nhau).
     Khang    = từ Quảng Nam cũ trở vào + ghim da (Manipler, nhà phân phối An Tâm) ở Đà Nẵng cũ.
     Viet Ha  = Thanh Hóa · Nghệ An · Hà Tĩnh · Hưng Yên (gồm Thái Bình cũ) · Bắc Ninh (gồm Bắc Giang cũ) + một phần Hà Nội.
     Thang    = các tỉnh miền Bắc còn lại · Quảng Trị (gồm Quảng Bình cũ) · Huế · Đà Nẵng cũ (dao, chỉ khâu) + một phần Hà Nội.
     Hà Nội chia theo TỪNG BỆNH VIỆN (HN_T / HN_V: tên bệnh viện ⇒ người phụ trách), tên chưa có ⇒ theo quận / huyện trong địa chỉ;
     vẫn không rõ ⇒ số liệu ghi Viet Ha, sure = false ⇒ thông báo gửi cả hai.
   Trước FROM: như cũ — Viet Ha đứng tên cả miền Bắc đến hết Đà Nẵng cũ, Thang nhận cùng tin.
   Mã thuần JavaScript (chạy được ở Apps Script, trình duyệt, Node), không gọi dịch vụ nào. */
var MMH_TERR = {
  VER: '1.0', FROM: '2027-01-04', VH: 'Viet Ha', T: 'Thang', K: 'Khang', NPP_GHIM_DN: 'An Tâm',
  /* khoá tỉnh = bỏ dấu, bỏ khoảng trắng; gồm tên trước và sau sáp nhập 07/2025 */
  P_V: ['thanhhoa', 'nghean', 'hatinh', 'hungyen', 'thaibinh', 'bacninh', 'bacgiang'],
  P_T: ['haiphong', 'haiduong', 'quangninh', 'ninhbinh', 'namdinh', 'hanam', 'phutho', 'vinhphuc', 'hoabinh', 'thainguyen', 'backan', 'tuyenquang', 'hagiang', 'laocai', 'yenbai',
        'sonla', 'dienbien', 'laichau', 'langson', 'caobang', 'quangtri', 'quangbinh', 'hue', 'thuathienhue', 'danang'],
  QNAM: /\b(quang nam|tam ky|hoi an|dien ban|duy xuyen|que son|thang binh|nui thanh|phu ninh|dai loc|nong son|hiep duc|tien phuoc|tra my|phuoc son|nam giang|dong giang|tay giang|chu lai)\b/,
  QNAM_LAT: 15.955,
  /* Hà Nội — xét theo thứ tự HN_V1 ⇒ HN_T ⇒ HN_V (tên cơ sở, bỏ dấu, chữ thường) */
  HN_V1: /viet duc.*(ngoc hoi|nong nghiep|co so 2)|nong nghiep|trung tam tim mach|\balina\b|ecopark|mat ha noi|sai gon ha noi/,
  HN_T: new RegExp(['\\b(benh vien|bv|vien) mat (trung uong|tw)\\b', 'viet duc', 'bach mai', '\\b(benh vien|bv)( da khoa| dk)?( quoc te)? dong do\\b', 'mat (quoc te )?viet nhat', 'vinmec', 'xanh pon|saint paul', '\\b(quan y|qy|y|vien) ?354\\b', 'mat quoc te nhat ban|mat nhat ban',
    'hong ngoc|phuc truong minh', 'phoi trung uong|phoi tw\\b', 'mat anh sang', '\\b(benh vien|bv)( da khoa| dk)?( quoc te)? phuong dong\\b', '\\b(benh vien|bv)( da khoa| dk)? pham ngoc thach\\b', '\\b(benh vien|bv) e\\b', 'mat anh duong',
    'viet nga', 'y hoc co truyen (thanh pho )?ha noi|yhct (tp )?ha noi', 'phenikaa', 'the thao viet nam', 'duc giang', 'tam anh', 'thu cuc', '\\b(quan y|qy|y|vien) ?105\\b', 'son tay', 'phuc tho', 'ba vi\\b', 'hoai duc', 'quoc oai', 'soc son',
    'thach that', 'dan phuong', '\\bdong anh\\b', 'nhiet doi trung uong|nhiet doi tw\\b', 'bac thang long', 'hau can 1', 'gia lam', 'me linh', 'long bien', 'tay ho\\b', 'tu liem', 'cau giay', 'ba dinh', 'hoe nhai',
    'phu san ha noi', 'chinh hinh va phuc hoi chuc nang ha noi', 'huyet hoc', 'tam than ha noi', 'y te hang khong', 'song hong'].join('|')),
  HN_V: new RegExp(['\\b108\\b', 'thanh nhan', 'huu nghi', '\\bdnd\\b', 'sai gon', 'hai ba trung', 'ky thuat cao|hitec', 'viet nam cu ?ba', 'buu dien', 'hong son', 'dai hoc y ha noi', 'hoang mai', '\\b103\\b', 'bong quoc gia|le huu trac', 'ha dong',
    'nhi ha noi', 'nhi trung uong', '\\b(benh vien|bv) k\\b', 'phong khong', 'dai hoc y duoc', 'dai hoc quoc gia', 'giao thong van tai', 'lao khoa', 'dong da', 'thien thanh', 'viet phap', 'da lieu', '\\b19 ?8\\b', 'chuong my', 'my duc', 'thuong tin', 'van dinh',
    'ung hoa', 'phu xuyen', 'thanh oai', 'thanh tri', 'thanh xuan', 'hoan kiem', 'rang ham mat', 'noi tiet', 'ung buou', 'tim ha noi', 'phu san trung uong', 'tai mui hong', 'bo cong an', 'cong an thanh pho', 'y hoc co truyen (trung uong|quan doi)',
    'tue tinh', 'phoi ha noi', 'than ha noi', 'tam than', 'thang long', '\\b(benh vien|bv) 09\\b', 'phuc hoi chuc nang', 'bach khoa'].join('|')),
  /* quận / huyện trong địa chỉ (tên trước 07/2025) */
  D_T: /\b(ba dinh|tay ho|cau giay|tu liem|long bien|gia lam|dong anh|soc son|me linh|hoai duc|dan phuong|phuc tho|thach that|quoc oai|ba vi|son tay)\b/,
  D_V: /\b(hoan kiem|hai ba trung|dong da|thanh xuan|hoang mai|ha dong|thanh tri|thuong tin|phu xuyen|chuong my|my duc|ung hoa|thanh oai)\b/
};
/* 1 dòng mô tả địa bàn cho giao diện (vi, en) */
var MMH_TERR_LB = {
  'Viet Ha': ['Hà Nội (một phần), Hưng Yên, Bắc Ninh, Thanh Hóa, Nghệ An, Hà Tĩnh', 'Hà Nội (part), Hưng Yên, Bắc Ninh, Thanh Hóa, Nghệ An, Hà Tĩnh'],
  'Thang': ['Hà Nội (một phần), các tỉnh miền Bắc còn lại, Quảng Trị, Huế, Đà Nẵng (cũ)', 'Hà Nội (part), other northern provinces, Quảng Trị, Huế, Đà Nẵng (former)'],
  'Khang': ['Quảng Nam (cũ) → miền Nam · Manipler Đà Nẵng (An Tâm)', 'Quảng Nam (former) → South · Manipler in Đà Nẵng (An Tâm)']
};
/* mô tả địa bàn của 1 người (đúng theo ngày) */
function terrLb_(pic, en, day) {
  var i = en ? 1 : 0;
  if (pic !== MMH_TERR.K && !terrOn_(day)) return pic === MMH_TERR.VH ? ['Miền Bắc → Đà Nẵng (cũ)', 'North → Đà Nẵng (former)'][i] : pic === MMH_TERR.T ? ['Miền Bắc → Đà Nẵng (cũ), chung với Viet Ha', 'North → Đà Nẵng (former), shared with Viet Ha'][i] : '';
  return (MMH_TERR_LB[pic] || ['', ''])[i];
}
function terrFold_(s) { return ' ' + String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim() + ' '; }
function terrKey_(s) { var k = terrFold_(s).replace(/ /g, '').replace(/^(thanhpho|tp|tinh)/, ''); return /^(hcm|tphcm|saigon)$/.test(k) ? 'hochiminh' : k; }
/* ngày hôm nay theo giờ Việt Nam (yyyy-mm-dd) */
function terrDay_() { return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10); }
/* bản chia Viet Ha / Thang đã có hiệu lực chưa */
function terrOn_(day) { return String(day || terrDay_()) >= MMH_TERR.FROM; }
/* o = { prov, name (tên cơ sở / chủ đầu tư), addr, ll ('lat,lng'), kinds (loại sản phẩm của gói: 'ghim' = Manipler), day }
   ⇒ { pic, zone: 'N' (miền Bắc → Đà Nẵng cũ) | 'S' | '' (không rõ tỉnh), sure } */
function terrWho_(o) {
  o = o || {};
  var M = MMH_TERR, k = terrKey_(o.prov), on = terrOn_(o.day);
  if (!k) return { pic: '', zone: '', sure: false };
  if (k === 'quangnam') return { pic: M.K, zone: 'S', sure: true };
  if (k === 'danang') {
    var m = /(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/.exec(String(o.ll || ''));
    if (M.QNAM.test(terrFold_(o.name)) || M.QNAM.test(terrFold_(o.addr)) || (m && +m[1] > 8 && +m[1] < M.QNAM_LAT)) return { pic: M.K, zone: 'S', sure: true };
    var kd = o.kinds || [];
    if (kd.length && kd.every(function (x) { return x === 'ghim'; })) return { pic: M.K, zone: 'N', sure: true };
    return { pic: on ? M.T : M.VH, zone: 'N', sure: true };
  }
  var inV = M.P_V.indexOf(k) >= 0, inT = M.P_T.indexOf(k) >= 0;
  if (k !== 'hanoi' && !inV && !inT) return { pic: M.K, zone: 'S', sure: true };
  if (!on || inV) return { pic: M.VH, zone: 'N', sure: true };
  if (inT) return { pic: M.T, zone: 'N', sure: true };
  var n = terrFold_(o.name), a = terrFold_(o.addr);
  if (M.HN_V1.test(n)) return { pic: M.VH, zone: 'N', sure: true };
  if (M.HN_T.test(n)) return { pic: M.T, zone: 'N', sure: true };
  if (M.HN_V.test(n)) return { pic: M.VH, zone: 'N', sure: true };
  if (M.D_T.test(a)) return { pic: M.T, zone: 'N', sure: true };
  if (M.D_V.test(a)) return { pic: M.VH, zone: 'N', sure: true };
  return { pic: M.VH, zone: 'N', sure: false };
}
/* người nhận thông báo / email của 1 cơ sở: [PIC]; trước FROM cả Viet Ha + Thang; Hà Nội không rõ bệnh viện ⇒ cả hai */
function terrTo_(o) {
  var w = terrWho_(o), M = MMH_TERR;
  if (!w.pic) return [];
  if (w.zone === 'N' && w.pic !== M.K && (!terrOn_(o && o.day) || !w.sure)) return [M.VH, M.T];
  return [w.pic];
}
/* chỉ biết tên người phụ trách (không có tên bệnh viện): trước FROM Viet Ha ⇒ thêm Thang */
function terrMates_(pic, day) { return !pic ? [] : pic === MMH_TERR.VH && !terrOn_(day) ? [MMH_TERR.VH, MMH_TERR.T] : [pic]; }
/* PIC đang ghi trên danh sách khách hàng ⇒ PIC đúng theo luật (miền Nam, tỉnh không rõ, Hà Nội không rõ bệnh viện ⇒ giữ nguyên) */
function terrFix_(cur, o) { var w = terrWho_(o); return terrOn_(o && o.day) && w.zone === 'N' && w.sure && w.pic ? w.pic : cur; }
