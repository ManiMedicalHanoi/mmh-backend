/* DỮ LIỆU MẪU (hư cấu) và cách tính những gì hiện trên màn hình.
   Bản nối thật: KT = Key task, buoc = các việc con của Key task trong 3 file Report Hub; g / nhac lấy từ sổ giao việc và hộp thông báo hiện có. */
export const NAY = "2027-01-06";
const THU = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"], TH = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const ngay = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const cong = (s, n) => { const d = ngay(s); d.setDate(d.getDate() + n); return iso(d); };
export const dm = s => s.slice(8) + "/" + s.slice(5, 7), thu = s => THU[ngay(s).getDay()], th = s => TH[ngay(s).getDay()], cach = (a, b) => Math.round((ngay(a) - ngay(b)) / 864e5);
export const T2 = cong(NAY, -((ngay(NAY).getDay() + 6) % 7)), TUAN = Array.from({ length: 6 }, (_, i) => cong(T2, i));

export const NGUOI = {
  linh: { ten: "Linh", vai: "Nhân viên Marketing", loai: "f2", p: "mkt" }, vy: { ten: "Vy", vai: "Thiết kế", loai: "f1", p: "mkt" }, khoi: { ten: "Khôi", vai: "Nội dung số", loai: "m1", p: "mkt" }, quan: { ten: "Quân", vai: "Trưởng nhóm Marketing", loai: "m2", p: "mkt" },
  thao: { ten: "Thảo", vai: "Trưởng bộ phận Kinh doanh và Marketing", loai: "f3", p: "kd" }, son: { ten: "Sơn", vai: "Kinh doanh nhãn khoa", loai: "m3", p: "kd" }, an: { ten: "An", vai: "Kinh doanh nha khoa", loai: "f1", p: "kd" },
  nam: { ten: "Nam", vai: "Sản phẩm và Đào tạo", loai: "m3", p: "sp" }, bich: { ten: "Bích", vai: "Mua hàng", loai: "f3", p: "kho" }, long: { ten: "Long", vai: "Kho", loai: "m5", p: "kho" }, yen: { ten: "Yến", vai: "Kế toán", loai: "f2", p: "kt" },
  gd: { ten: "Giám đốc", vai: "Giám đốc", loai: "f4", p: "" }
};
export const PHONG = { kd: { ten: "Kinh doanh", loai: "khachhang", ng: ["son", "an"] }, mkt: { ten: "Marketing", loai: "sukien", ng: ["quan", "linh"] }, sp: { ten: "Sản phẩm và Đào tạo", loai: "daotao", ng: ["nam"] }, kho: { ten: "Kho và Mua hàng", loai: "khohang", ng: ["long", "bich"] }, kt: { ten: "Kế toán và Hành chính", loai: "taichinh", ng: ["yen"] } };
export const LOAI = {
  sukien: { ten: "Sự kiện", tu: /workshop|sự kiện|hội thảo|hội nghị|webinar|seminar/i }, daotao: { ten: "Đào tạo", tu: /đào tạo|training|coaching|tập huấn|học viên/i }, baidang: { ten: "Bài đăng", tu: /bài đăng|đăng bài|bài viết|facebook|fanpage|content|video|quảng cáo/i }, anpham: { ten: "Ấn phẩm", tu: /poster|standee|thiết kế|banner|ấn phẩm|brochure|catalogue|tờ rơi|backdrop|triển lãm/i },
  hop: { ten: "Họp", tu: /họp|meeting|gặp mặt|trao đổi/i }, congtac: { ten: "Công tác", tu: /công tác|vé máy bay|đi (hà nội|đà nẵng|huế|sài gòn|cần thơ|hải phòng|tp)/i }, khaosat: { ten: "Khảo sát", tu: /khảo sát|survey|bảng hỏi|phiếu hỏi/i }, khachhang: { ten: "Khách hàng", tu: /thăm|phòng khám|bệnh viện|bác sĩ|khách hàng|gọi khách/i },
  hoso: { ten: "Hồ sơ, pháp lý", tu: /thầu|hồ sơ|hợp đồng|giấy phép|pháp lý|công bố/i }, khohang: { ten: "Đơn hàng, kho", tu: /đơn hàng|giao hàng|xuất kho|nhập kho|kiểm kê|đóng gói|đóng hàng|báo giá|đặt hàng|quà/i }, taichinh: { ten: "Tài chính, chứng từ", tu: /thanh toán|hoá đơn|hóa đơn|chứng từ|thuế|công nợ|chi phí|ngân sách/i }, dulieu: { ten: "Dữ liệu, phần mềm", tu: /dữ liệu|phần mềm|app|hệ thống|file|cập nhật danh sách/i }, baocao: { ten: "Báo cáo, kế hoạch", tu: /báo cáo|kế hoạch|kpi|tổng hợp|số liệu/i }
};

/* một bước: [việc, người, hạn "dd/mm", trạng thái x = hoàn thành | d = chưa xong | w = chờ duyệt, thêm] */
const b = (t, ai, h, tt, o) => Object.assign({ t, ai, han: (h.slice(3) === "12" ? "2026-" : "2027-") + h.slice(3) + "-" + h.slice(0, 2), tt }, o);
const goc = () => [
  { id: "bc", w: 2, ten: "Báo cáo tháng 12", loai: "baocao", p: "mkt", buoc: [b("Tổng hợp số sự kiện", "linh", "04/01", "x"), b("Tổng hợp bài đăng", "khoi", "04/01", "x"), b("Tổng hợp khách mời tham dự", "linh", "05/01", "x"), b("Nhận xét và đề xuất", "quan", "05/01", "x"),
    b("Gửi báo cáo tháng 12 cho Giám đốc", "linh", "06/01", "d", { gio: "15:00", g: "gd", nhan: 1, nhac: { by: "gd", t: "Gửi trước 15:00 để tôi kịp xem trước cuộc họp ban điều hành.", luc: "08:10" } }), b("Xem báo cáo tháng 12", "gd", "06/01", "d", { gio: "17:00" })] },
  { id: "ws", w: 3, ten: "Workshop Composite · Đà Nẵng", loai: "sukien", p: "mkt", buoc: [b("Chốt địa điểm", "quan", "29/12", "x", { g: "gd", nhan: 1 }), b("Thiết kế backdrop và standee", "vy", "05/01", "x", { g: "quan", nhan: 1 }), b("Chốt danh sách khách mời", "linh", "06/01", "d", { gio: "17:00", g: "quan", nhan: 1 }), b("Gửi thư mời workshop", "khoi", "08/01", "d"), b("Chuẩn bị vật tư thực hành", "nam", "15/01", "d"), b("Tổ chức workshop", "quan", "23/01", "d")] },
  { id: "bd", w: 1, ten: "Bài đăng MANI Dental tuần 01", loai: "baidang", p: "mkt", buoc: [b("Viết nội dung 3 bài", "khoi", "05/01", "x", { g: "quan", nhan: 1 }), b("Kiểm tra thông tin 3 bài đăng", "linh", "06/01", "d"), b("Duyệt 3 bài đăng", "quan", "06/01", "d", { gio: "17:30" }), b("Đăng 3 bài đã duyệt", "khoi", "07/01", "d")] },
  { id: "dt", w: 2, ten: "Đào tạo đại lý · JIZAI", loai: "daotao", p: "sp", buoc: [b("Chốt lịch với đại lý", "nam", "30/12", "x"), b("Soạn bài trình chiếu", "nam", "05/01", "x"), b("In tài liệu cho 12 học viên", "linh", "07/01", "d", { g: "quan", nhan: 0 }), b("Đào tạo tại đại lý", "nam", "09/01", "d"), b("Bài kiểm tra và báo cáo", "nam", "11/01", "d")] },
  { id: "tl", w: 3, ten: "Triển lãm Nhãn khoa · Huế", loai: "anpham", hinh: "mau-poster-3", p: "mkt", buoc: [b("Kế hoạch gian hàng", "quan", "28/12", "x"), b("Thiết kế poster và standee", "vy", "04/01", "d", { g: "quan", nhan: 1 }), b("Duyệt ấn phẩm triển lãm", "thao", "06/01", "d"), b("In poster và standee", "vy", "09/01", "d"), b("Chuyển ấn phẩm vào Huế", "long", "15/01", "d")] },
  { id: "ks", ten: "Khảo sát bác sĩ sau hội thảo", loai: "khaosat", p: "mkt", buoc: [b("Soạn câu hỏi", "linh", "04/01", "x"), b("Duyệt câu hỏi", "quan", "05/01", "x"), b("Gửi khảo sát", "linh", "05/01", "x"), b("Tổng hợp kết quả khảo sát", "linh", "09/01", "d")] },
  { id: "hm", ten: "Họp Marketing tuần 01", loai: "hop", p: "mkt", buoc: [b("Chuẩn bị nội dung họp", "quan", "04/01", "x"), b("Gửi biên bản họp", "linh", "04/01", "x")] },
  { id: "bg", ten: "Quà tặng khách mời", loai: "khohang", p: "mkt", buoc: [b("Đề xuất mẫu quà", "linh", "05/01", "x"), b("Đặt quà tặng", "bich", "12/01", "d")] },
  { id: "cat", ten: "Catalogue 2027", loai: "anpham", hinh: "mau-poster-1", p: "sp", buoc: [b("Chốt danh mục sản phẩm", "nam", "30/12", "x", { g: "gd", nhan: 1 }), b("Soát bản tiếng Việt của catalogue", "linh", "08/01", "d"), b("Duyệt bản in catalogue", "gd", "14/01", "d")] },
  { id: "kh", w: 2, ten: "Kế hoạch sự kiện quý I", loai: "baocao", hinh: "bc-kehoach", p: "mkt", buoc: [b("Tổng hợp đề xuất của các nhóm", "khoi", "05/01", "x"), b("Gửi kế hoạch quý I cho Trưởng bộ phận", "quan", "06/01", "d", { gio: "11:00", g: "thao", nhan: 1, nhac: { by: "thao", t: "Bổ sung ngân sách dự kiến của từng sự kiện.", luc: "09:05" } }), b("Duyệt kế hoạch sự kiện quý I", "thao", "08/01", "d")] },
  { id: "ns", ten: "Ngân sách quảng cáo tháng 1", loai: "taichinh", p: "mkt", buoc: [b("Đối chiếu chi phí tháng 12", "khoi", "05/01", "x"), b("Gửi đề xuất ngân sách quảng cáo", "quan", "06/01", "d", { gio: "14:00" })] },
  { id: "ct", w: 1, ten: "Công tác Đà Nẵng 08/01", loai: "congtac", p: "mkt", buoc: [b("Đề xuất công tác", "quan", "05/01", "x"), b("Duyệt đề xuất công tác của Quân", "gd", "06/01", "w", { gio: "11:00" }), b("Khảo sát địa điểm workshop", "quan", "08/01", "d"), b("Báo cáo công tác", "quan", "11/01", "d")] },
  { id: "anh", ten: "Bộ ảnh sản phẩm mới", loai: "baidang", p: "mkt", buoc: [b("Chọn sản phẩm", "nam", "04/01", "x"), b("Chụp ảnh sản phẩm", "khoi", "08/01", "d", { g: "quan", nhan: 1 }), b("Chỉnh sửa ảnh", "vy", "12/01", "d")] },
  { id: "thau", w: 3, ten: "Hồ sơ thầu dao phẫu thuật", loai: "hoso", p: "kd", buoc: [b("Rà yêu cầu kỹ thuật", "son", "30/12", "x", { g: "thao", nhan: 1 }), b("Đối chiếu mã sản phẩm", "nam", "05/01", "x"), b("Chuẩn bị chứng từ pháp lý", "son", "06/01", "d", { g: "thao", nhan: 1 }), b("Duyệt giá dự thầu", "thao", "07/01", "d"), b("Nộp hồ sơ thầu", "son", "11/01", "d")] },
  { id: "tk", w: 2, ten: "Thăm khách hàng trọng điểm", loai: "khachhang", p: "kd", buoc: [b("Lập danh sách khách hàng", "an", "04/01", "x", { g: "thao", nhan: 1 }), b("Thăm 4 phòng khám", "an", "06/01", "d", { g: "thao", nhan: 1 }), b("Cập nhật kết quả thăm khách hàng", "an", "07/01", "d")] },
  { id: "ds", w: 3, ten: "Phương án doanh số quý I", loai: "dulieu", p: "kd", buoc: [b("Tổng hợp số liệu đại lý", "an", "05/01", "x"), b("Hoàn thiện phương án doanh số quý I", "thao", "06/01", "d", { gio: "16:00", g: "gd", nhan: 1 }), b("Trình phương án doanh số cho Giám đốc", "thao", "08/01", "d")] },
  { id: "hdh", ten: "Họp ban điều hành", loai: "hop", p: "", buoc: [b("Gửi chương trình họp", "thao", "05/01", "x"), b("Chủ trì họp ban điều hành", "gd", "06/01", "d", { gio: "16:00" })] },
  { id: "dh", ten: "Đơn hàng đại lý miền Bắc", loai: "khohang", p: "kho", buoc: [b("Kiểm tra tồn kho", "long", "04/01", "x"), b("Xác nhận ngày giao", "bich", "05/01", "x"), b("Đóng hàng cho đại lý miền Bắc", "long", "06/01", "d"), b("Giao hàng cho đại lý miền Bắc", "long", "07/01", "d"), b("Xuất hoá đơn", "yen", "08/01", "d")] },
  { id: "kk", ten: "Kiểm kê cuối quý", loai: "khohang", p: "kho", buoc: [b("Kiểm kê thực tế", "long", "08/01", "d", { g: "gd", nhan: 0 }), b("Đối chiếu số liệu kiểm kê", "yen", "11/01", "d")] },
  { id: "tt", ten: "Chứng từ thanh toán tháng 12", loai: "taichinh", p: "kt", buoc: [b("Thu chứng từ", "yen", "04/01", "x"), b("Đối chiếu công nợ", "yen", "05/01", "d", { g: "gd", nhan: 1 }), b("Duyệt thanh toán", "gd", "08/01", "d")] },
  { id: "bh", ten: "Hồ sơ bảo hiểm nhân sự", loai: "hoso", p: "kt", buoc: [b("Rà danh sách nhân sự", "yen", "05/01", "x"), b("Nộp hồ sơ bảo hiểm", "yen", "12/01", "d")] }
];

export const VAI = {
  nv: { ai: "linh", ten: "Nhân viên", pv: ["toi"], kpi: { diem: 86, d: [["Sự kiện tổ chức", 2, 3, ""], ["Khách mời tham dự", 118, 150, ""], ["Bài đăng sản phẩm", 9, 10, ""], ["Báo cáo đúng hạn", 5, 5, ""]] }, khac: 4 },
  tn: { ai: "quan", ten: "Trưởng nhóm", pv: ["toi", "nhom", "giao"], nhom: { ten: "Nhóm Marketing", goi: "nhóm", p: ["mkt"] }, kpi: { diem: 91, d: [["Sự kiện của nhóm", 5, 6, ""], ["Khách mời tham dự", 322, 340, ""], ["Bài đăng của nhóm", 27, 30, ""], ["Ngân sách sử dụng", 78, 85, "%"]] }, khac: 6 },
  bp: { ai: "thao", ten: "Trưởng bộ phận", pv: ["toi", "nhom", "giao"], nhom: { ten: "Kinh doanh và Marketing", goi: "bộ phận", p: ["kd", "mkt"] }, kpi: { diem: 88, d: [["Doanh số đại lý", 84, 100, "%"], ["Khách hàng mở mới", 11, 12, ""], ["Sự kiện của bộ phận", 5, 6, ""], ["Hồ sơ thầu đúng hạn", 4, 4, ""]] }, khac: 5 },
  gd: { ai: "gd", ten: "Giám đốc", pv: ["toi", "cty", "giao"], kpi: { diem: 87, d: [["Kinh doanh", 84, 100, "%"], ["Marketing", 91, 100, "%"], ["Sản phẩm và Đào tạo", 89, 100, "%"], ["Kho và Mua hàng", 93, 100, "%"], ["Kế toán và Hành chính", 82, 100, "%"]] }, khac: 3 }
};

/* ── sổ việc chạy trong trình duyệt ── */
const V = "m2";
export function taoSo() {
  let KT = goc(), so = 0; const lich = [];
  const luu = () => { lich.push(JSON.stringify(KT)); if (lich.length > 30) lich.shift(); };
  const S = {
    get KT() { return KT; }, tim: id => KT.find(k => k.id === id), hoanTac() { if (!lich.length) return false; KT = JSON.parse(lich.pop()); return true; }, lamLai() { KT = goc(); lich.length = 0; },
    /* giữ các việc đã thử khi trang có bản mới; V đổi khi dữ liệu mẫu đổi cấu trúc */
    xuat: () => ({ v: V, kt: KT, so }), nap(o) { if (o && o.v === V && Array.isArray(o.kt)) { KT = o.kt; so = o.so || 0; } },
    /* bước đang tới lượt = bước chưa xong đầu tiên */
    toi: k => k.buoc.findIndex(x => x.tt !== "x"),
    tre: x => x.tt !== "x" && x.han < NAY ? cach(NAY, x.han) : 0,
    maBuoc: (k) => { const t = S.toi(k); return k.buoc.map((x, i) => x.tt === "x" ? "xong" : S.tre(x) ? "tre" : x.tt === "w" && (i === t || x.doc) ? "duyet" : i === t || x.doc ? "dang" : "chua"); },
    /* việc của một người trong ngày: đến hạn hôm nay, trễ hạn, hoặc được nhắc; việc đã xong hôm nay vẫn giữ lại để thấy kết quả */
    ngay(ai) { const L = []; for (const k of KT) { const I = k.buoc.map((x, i) => i).filter(i => { const x = k.buoc[i]; return x.ai === ai && (x.tt !== "x" ? x.han <= NAY || x.nhac : x.xongLuc); }), mo = I.filter(i => k.buoc[i].tt !== "x"), diem = i => { const x = k.buoc[i]; return x.nhac ? 0 : x.nhan === 0 ? 1 : 2; }; if (!I.length) continue; mo.sort((a, c) => diem(a) - diem(c) || a - c); const m = S.muc(k, mo.length ? mo[0] : I[I.length - 1], ai); m.khac = mo.slice(1); L.push(m); } return L.sort(sapXep); },
    tuan(ai) { const L = []; for (const k of KT) { const v = k.buoc.map((x, i) => [x, i]).filter(([x]) => x.ai === ai && (x.han >= T2 && x.han <= TUAN[5] || x.tt !== "x" && x.han < T2)); if (!v.length) continue; const c = v.find(([x]) => x.tt !== "x") || v[v.length - 1]; const m = S.muc(k, c[1], ai); m.ngay = c[0].han < T2 ? NAY : m.tre ? NAY : c[0].han; L.push(m); } return L.sort((a, c) => a.ngay < c.ngay ? -1 : a.ngay > c.ngay ? 1 : sapXep(a, c)); },
    nhom(ps) { const L = KT.filter(k => ps.includes(k.p) && k.buoc.some(x => x.tt !== "x")).map(k => S.muc(k, S.toi(k), "", 1)); return L.sort((a, c) => (c.tre - a.tre) || (c.k.w || 0) - (a.k.w || 0) || (a.b.han < c.b.han ? -1 : a.b.han > c.b.han ? 1 : 0)); },
    giao(ai) { const L = []; KT.forEach(k => k.buoc.forEach((x, i) => { if (x.g === ai && x.ai !== ai) { const m = S.muc(k, i, ai, 1); m.id = k.id + "-" + i; m.cot = x.tt === "x" ? "xong" : !x.nhan ? "chua" : x.tt === "w" ? "duyet" : "dang"; if (m.xong) m.ma = m.ma.map(() => "xong"); L.push(m); } })); return L; },
    muc(k, i, ai, qly) { const x = k.buoc[i], t = S.toi(k), tr = S.tre(x); return { id: k.id, k, i, b: x, xong: x.tt === "x", tre: tr, nhac: x.tt !== "x" && x.nhac, giao: x.g && x.g !== ai ? x.g : "", cho: !qly && x.tt !== "x" && !x.doc && t >= 0 && t < i && k.buoc[t].ai !== ai ? k.buoc[t] : null, ma: S.maBuoc(k), so: k.buoc.filter(y => y.tt === "x").length, tong: k.buoc.length }; },
    phong(p) { const L = KT.filter(k => k.p === p), mo = L.filter(k => S.toi(k) >= 0), ma = L.flatMap(k => S.maBuoc(k)), dem = c => ma.filter(x => x === c).length, N = 10, o = { tre: dem("tre") ? Math.max(1, Math.round(dem("tre") / ma.length * N)) : 0, dang: Math.max(1, Math.round((dem("dang") + dem("duyet")) / ma.length * N)) }; o.xong = Math.min(N - o.tre - o.dang, Math.round(dem("xong") / ma.length * N)); const V = [...Array(o.xong).fill("xong"), ...Array(o.dang).fill("dang"), ...Array(o.tre).fill("tre")]; while (V.length < N) V.push("chua"); return { p, L, mo, ma: V, tre: mo.filter(k => S.tre(k.buoc[S.toi(k)])).length, pt: Math.round(dem("xong") / ma.length * 100) }; },
    demTuan(ds) { const o = {}; TUAN.forEach(d => { o[d] = [0, 0]; }); const X = []; KT.forEach(k => k.buoc.forEach((x, i) => { if (ds.includes(x.ai) && o[x.han]) { o[x.han][1]++; if (x.tt === "x") { o[x.han][0]++; X.push({ k, b: x, i }); } } })); X.sort((a, c) => (c.b.xongLuc || 0) - (a.b.xongLuc || 0) || (a.b.han < c.b.han ? 1 : a.b.han > c.b.han ? -1 : 0)); return { o, X, xong: X.length, tong: Object.values(o).reduce((a, q) => a + q[1], 0) }; },
    hoanThanh(id, i, kq) { luu(); const x = S.tim(id).buoc[i]; x.tt = "x"; x.kq = kq || ""; x.xongLuc = ++so; x.nhan = 1; const k = S.tim(id), n = S.toi(k); return n >= 0 ? k.buoc[n] : null; },
    ghi(id, i, kq) { luu(); const x = S.tim(id).buoc[i]; x.kq = kq; x.nhan = 1; }, nhan(id, i) { const x = S.tim(id).buoc[i]; if (x.nhan === 0) { x.nhan = 1; return true; } return false; },
    traLai(id, i, t) { luu(); const x = S.tim(id).buoc[i]; x.tt = "d"; x.kq = t; },
    nhacViec(id, i, by, t) { luu(); const x = S.tim(id).buoc[i]; x.nhac = { by, t: t || "Cập nhật tiến độ trong hôm nay.", luc: "vừa xong" }; if (!x.g) x.g = by; if (x.nhan == null) x.nhan = 1; },
    them({ t, loai, han, gio, ai, by, kt }) { luu(); const x = { t, ai, han, tt: "d", doc: 1 }; if (gio) x.gio = gio; if (by && by !== ai) { x.g = by; x.nhan = 0; } let k = kt && S.tim(kt); if (k) { const v = k.buoc.findIndex(y => y.tt !== "x" && y.han > han); v < 0 ? k.buoc.push(x) : k.buoc.splice(v, 0, x); } else { k = { id: "m" + (++so), ten: t, loai, p: NGUOI[ai].p, moi: 1, buoc: [x] }; KT.push(k); } return { k, i: k.buoc.indexOf(x) }; }
  };
  /* thứ tự trong ngày giữ nguyên khi một việc hoàn thành, để người xem không mất dấu */
  const sapXep = (a, c) => (!!c.b.nhac - !!a.b.nhac) || ((a.b.han < NAY ? 0 : 1) - (c.b.han < NAY ? 0 : 1)) || ((a.b.gio || "23") < (c.b.gio || "23") ? -1 : (a.b.gio || "23") > (c.b.gio || "23") ? 1 : 0);
  return S;
}

/* đọc câu gõ nhanh: loại việc, hạn, giờ, người làm, Key task liên quan */
const bo = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
export function docCau(s, KT, dsNguoi) {
  const q = bo(s), r = { loai: "", han: "", gio: "", ai: "", kt: "" };
  for (const k of ["congtac", "hop", "khaosat", "daotao", "sukien", "anpham", "baidang", "hoso", "taichinh", "khohang", "baocao", "khachhang", "dulieu"]) if (LOAI[k].tu.test(s)) { r.loai = k; break; }
  /* ngày ghi rõ được ưu tiên; chữ "mai" chỉ tính khi đúng là "mai", không lấy nhầm từ "khuyến mại" */
  let m; const mai = /(^|\s)mai(?=\s|$|[,.])/i.test(s) && !/khuy[eế]n\s+mai/i.test(s) || /ng[aà]y\s+mai/i.test(s);
  if ((m = q.match(/\b(\d{1,2})[\/\-](\d{1,2})\b/)) && +m[2] <= 12 && +m[1] <= 31) { const y = +m[2] < 7 ? 2027 : 2026; r.han = y + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"); }
  else if ((m = q.match(/\b(?:thu|t)\s?(hai|ba|tu|nam|sau|bay|[2-7])\b/))) { const n = { hai: 0, ba: 1, tu: 2, nam: 3, sau: 4, bay: 5 }[m[1]] ?? +m[1] - 2; r.han = cong(T2, n + (/tuan sau/.test(q) || cong(T2, n) < NAY ? 7 : 0)); }
  else if (/\bhom nay\b|\bchieu nay\b|\bsang nay\b/.test(q)) r.han = NAY; else if (mai) r.han = cong(NAY, 1); else if (/cuoi tuan/.test(q)) r.han = TUAN[4]; else if (/tuan sau/.test(q)) r.han = cong(T2, 7);
  if ((m = q.match(/\b(\d{1,2})(?:h|g|:)(\d{2})?\b/)) && +m[1] < 24) { let g = +m[1]; if (g < 7 && /chieu|toi/.test(q)) g += 12; r.gio = String(g).padStart(2, "0") + ":" + (m[2] || "00"); }
  for (const n of dsNguoi || []) if (new RegExp("(^|[^a-z])" + bo(NGUOI[n].ten) + "([^a-z]|$)").test(q)) { r.ai = n; break; }
  let hay = 0; const chung = /^(cho|gui|voi|cua|cac|lam|viec|thu|ngay|hom|nay|mai|tuan|sau|trong|bai|dai|khach|moi|thang|san|pham|bac|hoach|quy|hoi|nam)$/, tu = q.split(/[^a-z0-9]+/).filter(w => w.length > 2 && !chung.test(w)); for (const k of KT) { const h = bo(k.ten).split(/[^a-z0-9]+/), c = tu.filter(w => h.includes(w)).length; if (c >= 2 && c > hay) { hay = c; r.kt = k.id; } }
  return r;
}
