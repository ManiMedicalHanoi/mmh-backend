// Phân loại tin bệnh viện (08/12/2026) — luồng thông tin · chuyên khoa · nhóm thủ thuật · nhóm sản phẩm MMH.
// Dùng ở bộ cào (phân loại sơ bộ, miễn phí) và gửi kèm cho Claude (danh mục để chọn). App có bản nhãn hiển thị riêng (app.js ▸ TAX).
// Tên thủ thuật theo bộ thuật ngữ MMH (mmh-library ▸ wiki/nguon/glossary-*.md, QĐ 3207/QĐ-BYT, Quy trình kỹ thuật chuyên khoa Mắt).
export const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// Luồng thông tin (người dùng chốt 08/12/2026)
export const STREAMS = {
  ky_thuat:   { vi: 'Kỹ thuật & xu hướng điều trị', re: /phau thuat|ky thuat moi|trien khai ky thuat|lan dau|thanh cong|dieu tri|can thiep|phaco|ghep|cay|tao hinh|noi soi|robot|laser|femto|smile|implant|ky thuat cao/ },
  cong_nghe:  { vi: 'Công nghệ, máy & dịch vụ mới', re: /may moi|he thong moi|thiet bi moi|dua vao su dung|dau tien tai|tien phong|cong nghe|dich vu moi|goi kham|ra mat dich vu|uu dai|khuyen mai|bang gia|trang bi/ },
  mua_sam:    { vi: 'Thông tin đấu thầu & mua sắm', re: /chao gia|bao gia|dau thau|moi thau|lua chon nha thau|ke hoach lua chon|ho so moi|mua sam|goi thau|yeu cau bao gia|trung thau|thanh ly tai san/ },
  nghien_cuu: { vi: 'Nghiên cứu khoa học', re: /nghien cuu|de tai|tap chi|bao cao khoa hoc|sinh hoat khoa hoc|cong bo|thu nghiem lam sang|ca lam sang|y van/ },
  nhan_su:    { vi: 'Nhân sự & tổ chức', re: /bo nhiem|bo nhiem lai|dieu dong|tiep nhan|nghi huu|giam doc|pho giam doc|truong khoa|truong phong|ban giam doc|tuyen dung|kien toan|thanh lap khoa|thanh lap trung tam|to chuc can bo|khen thuong|danh hieu/ },
  dao_tao:    { vi: 'Đào tạo & hội nghị', re: /dao tao|chuyen giao|tap huan|hoi nghi|hoi thao|cme|cap nhat kien thuc|chieu sinh|khoa hoc ngan han|lop hoc|chung chi hanh nghe/ },
  chinh_sach: { vi: 'Chính sách & văn bản', re: /thong tu|nghi dinh|quyet dinh|cong van|huong dan|chi thi|luat|bao hiem y te|gia dich vu|danh muc ky thuat|phan tuyen/ },
  hoat_dong:  { vi: 'Hoạt động & sự kiện', re: /su kien|ky niem|chao mung|hop tac|ky ket|khai truong|ra mat|tu thien|kham mien phi|tham va lam viec|doan cong tac/ }
};
export const NOISE = /chuc mung nam moi|chuc mung ngay|thu cam on|gio to|dang vien|chi bo|cong doan|doan thanh nien|the thao|van nghe|lich truc|lich cong tac|thong bao nghi|cuoc thi anh/;

// Chuyên khoa + nhóm thủ thuật lớn
export const PROC = {
  // Nhãn khoa
  dtt:  { sp: 'mat', vi: 'Đục thủy tinh thể', re: /duc thuy tinh the|thuy tinh the|phaco|iol|thau kinh noi nhan|cataract/, mmh: ['dao_nk'] },
  glc:  { sp: 'mat', vi: 'Glôcôm', re: /glocom|glaucom|nhan ap|cat be|mo be|vung be|schlemm|migs|goc mo|goc dong|van dan luu/, mmh: ['moc_be', 'dao_nk', 'chi_nk'] },
  dkvm: { sp: 'mat', vi: 'Dịch kính – võng mạc', re: /dich kinh|vong mac|hoang diem|tiem noi nhan|anti-?vegf|dai thao duong.{0,20}mat|bong vong mac|vitrectomy/, mmh: ['kim_vp', 'trocar'] },
  gm:   { sp: 'mat', vi: 'Giác mạc – bề mặt nhãn cầu', re: /giac mac|ghep giac mac|mong thit|mong mat|kho mat|ket mac|bo mat nhan cau|keratoconus|cross ?link/, mmh: ['chi_nk', 'dao_nk'] },
  kx:   { sp: 'mat', vi: 'Khúc xạ', re: /khuc xa|can thi|vien thi|loan thi|lasik|smile|femto|phakic|icl|ortho-?k|kinh ap trong/, mmh: ['dao_nk'] },
  thm:  { sp: 'mat', vi: 'Tạo hình mi – lệ – hốc mắt', re: /mi mat|sup mi|le dao|tui le|hoc mat|tao hinh mat|quam mi|u mi/, mmh: ['chi_nk'] },
  mn:   { sp: 'mat', vi: 'Mắt nhi – lác', re: /mat nhi|mat lac|lac mat|benh lac|phau thuat lac|lac ngoai|lac trong|nhuoc thi|vong mac tre de non|\brop\b|mat tre em/, mmh: ['chi_nk'] },
  // Nha khoa
  nn:   { sp: 'rhm', vi: 'Nội nha', re: /noi nha|dieu tri tuy|ong tuy|chua tuy|tuy rang|tram may|endo/, mmh: ['tram_tay', 'jizai'] },
  ph:   { sp: 'rhm', vi: 'Phục hình – thẩm mỹ răng', re: /phuc hinh|rang su|veneer|mao rang|cau rang|tram rang|composite|tay trang|tham my rang|dan su/, mmh: ['diaburs', 'composite', 'bond', 'bleach'] },
  imp:  { sp: 'rhm', vi: 'Implant – ghép xương', re: /implant|cay ghep|ghep xuong|nang xoang|all.on/, mmh: ['surg_burs', 'chi_nha'] },
  cn:   { sp: 'rhm', vi: 'Chỉnh nha', re: /chinh nha|nieng rang|khay trong suot|mac cai|nan chinh/, mmh: ['ipr'] },
  nc:   { sp: 'rhm', vi: 'Nha chu', re: /nha chu|viem loi|viem quanh rang|cao voi|tui loi/, mmh: ['chi_nha'] },
  ptm:  { sp: 'rhm', vi: 'Phẫu thuật miệng – hàm mặt', re: /rang khon|rang ham mat|xuong ham|gay xuong ham|khe ho moi|u ham|phau thuat ham|chinh hinh xuong ham|ham mat/, mmh: ['surg_burs', 'chi_nha'] },
  rte:  { sp: 'rhm', vi: 'Răng trẻ em', re: /rang tre em|rang sua|nha khoa tre em|sau rang tre/, mmh: ['tram_tay'] },
  sh:   { sp: 'rhm', vi: 'Nha khoa số – AI', re: /cad.?cam|scan|quet trong mieng|in 3d|tri tue nhan tao|\bai\b|so hoa|cbct/, mmh: [] },
  // Ngoại khoa
  khau: { sp: 'nk', vi: 'Khâu – đóng vết thương – tạo hình', re: /chi khau|khau vet thuong|dong vet mo|seo|tao hinh tham my|phau thuat tham my|ghim da|dap ghim/, mmh: ['chi_nk', 'eyeless', 'manipler'] },
  ns:   { sp: 'nk', vi: 'Phẫu thuật nội soi – ít xâm lấn', re: /noi soi|it xam lan|robot phau thuat|xam lan toi thieu/, mmh: ['manipler'] },
  vp:   { sp: 'nk', vi: 'Vi phẫu', re: /vi phau|noi mach|ghep chi/, mmh: ['eyeless'] }
};
export const MMH = {
  dao_nk: 'Dao phẫu thuật nhãn khoa MANI', chi_nk: 'Chỉ khâu nhãn khoa MANI', moc_be: 'Móc mở vùng bè MANI', kim_vp: 'Kìm vi phẫu MANI',
  trocar: 'Trocar Kit MANI', tram_tay: 'Trâm tay MANI', jizai: 'Trâm máy JIZAI', diaburs: 'Mũi khoan kim cương DIA-BURS', surg_burs: 'Mũi khoan phẫu thuật MANI',
  composite: 'Composite MMG', bond: 'Mani Bond', bleach: 'Tẩy trắng MMG', ipr: 'Mũi IPR-01EF', chi_nha: 'Chỉ khâu nha khoa MANI',
  eyeless: 'Kim khâu Eyeless MANI', manipler: 'Kìm đính da Manipler'
};
export const SPEC = { mat: 'Nhãn khoa', rhm: 'Nha khoa', nk: 'Ngoại khoa', da: 'Đa khoa', cq: 'Cơ quan quản lý' };

// Phân loại sơ bộ theo tiêu đề + đoạn đầu (không dùng cả trang — tránh chữ ở menu)
export function classify(title, lead) {
  const ft = fold(title), fl = fold(lead).slice(0, 700), f = ft + ' ' + fl;
  const streams = Object.entries(STREAMS).filter(([, v]) => v.re.test(ft)).map(([k]) => k);
  if (!streams.length) Object.entries(STREAMS).forEach(([k, v]) => { if (v.re.test(fl) && streams.length < 2) streams.push(k); });
  const proc = Object.entries(PROC).filter(([, v]) => v.re.test(f)).map(([k]) => k);
  const sp = [...new Set(proc.map(k => PROC[k].sp))];
  const mmh = [...new Set(proc.flatMap(k => PROC[k].mmh))];
  return { s: streams, proc, sp, mmh, noise: NOISE.test(ft) };
}
