// KQTT Hub — taxonomy v0.1 (bản thử 11/12/2026). MỘT nơi khai báo: chuyên khoa → nhóm SP → loại chi tiết + luật nhận diện + luật loại nhầm.
// Mẫu so trên chữ đã bỏ dấu, chữ thường (fold). Thứ tự loại = thứ tự xét (loại đứng trước thắng).
export const fold = s => String(s == null ? '' : s).replace(/[đĐ]/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim().replace(/rang ?[-–] ?ham ?[-–] ?mat/g, 'rang ham mat');   // 22/12/2026: "Răng - Hàm - Mặt" từng bị coi là bệnh viện mắt

export const SPEC = [
  { id: 'mat', name: 'Nhãn khoa' },
  { id: 'rang', name: 'Nha khoa' },
  { id: 'ngoai', name: 'Ngoại khoa' }
];

// size: chỉ khâu — đọc cỡ USP (10/0, 10-0, 10.0 …)
const SIZE_RE = /(?:^|[^\d.,])(1[01]|[2-9])\s*(?:\/|-|–)\s*0(?![\d])/;
const SIZE_RE2 = /(?:so|co|size)\s*(1[01]|[2-9])\s*[.,]\s*0(?![\d.,])/;
export function sutSize(t) { let m = SIZE_RE.exec(t) || SIZE_RE2.exec(t); return m ? m[1] + '-0' : ''; }
const MATS = [
  ['Nylon', /nylon|polyamid|ethilon|dafilon|monosof|carelon|surgilon|\bpa ?6/],
  ['Polypropylene', /polypropyl|prolene|premilene|surgipro|\bpp\b/],
  ['Polyglactin 910', /polyglactin|vicryl|petcryl|lactin/],
  ['PGA', /\bpga\b|polyglycol|safil|surgicryl/],
  ['Silk', /silk|\blua\b|to tam|virgin/],
  ['Polyester', /polyester|mersilene|ethibond|dacron|\bpet\b/],
  ['PDO', /\bpdo\b|polydioxan|pds/],
  ['Catgut', /catgut|cat gut/]
];
export function sutMat(t) { for (const [n, re] of MATS) if (re.test(t)) return n; return 'Chưa rõ chất liệu'; }

export const GROUPS = [
  { id: 'MK-DAO', sp: 'mat', kho: 'Dao nhãn khoa', name: 'Dao phẫu thuật nhãn khoa', short: 'Dao', unit: 'cái', glyph: 'knife',
    noise: [/dien|cao tan|luoi dao (mo )?so|dao mo so \d|can dao|tay dao/],
    types: [
      ['crescent', 'Crescent (tạo đường hầm củng mạc)', /crescent|luoi liem|cung mac|\bmcu|\bmcd|\bmcs|\bmcb/],
      ['mvr', 'MVR / mở kết mạc 20–25G', /\bmvr|\bmpk|\b(19|20|23|25|27) ?g\b/],
      ['mong', 'Dao mộng (golf)', /mong|golf|\bmgl|pteryg/],
      ['stab', 'Dao 15° (stab · cổng phụ)', /\b15 ?(o|do|°|degree)|\b15°|stab|side ?port|cong (ben|phu)|choc tien phong|\bmst\b|\bmst\d|\bmsp/],
      ['slit', 'Dao mở giác mạc (slit · keratome)', /slit|keratom|\b[1-3][.,]\d{1,2} ?mm|duong ham|mo giac mac|clear corneal|\bmsl|\bmss|\bmrs/],
      ['khac', 'Loại khác (LRI, kim cương, đa năng…)', /lri|kim cuong|diamond|vi phau|tam giac|\bmlr|\bmdp/]
    ] },
  { id: 'MK-CHI', sp: 'mat', kho: 'Chỉ khâu nhãn khoa', name: 'Chỉ khâu nhãn khoa', short: 'Chỉ khâu', unit: 'sợi', glyph: 'suture', dims: ['mat', 'size'],
    noise: [/bach chi|xuyen khung|cam thao|stent|\bvien\b/] },
  { id: 'MK-KEP', sp: 'mat', kho: 'Kìm vi phẫu', name: 'Kìm vi phẫu (bóc màng)', short: 'Kìm vi phẫu', unit: 'cái', glyph: 'forceps',
    noise: [/nho rang|cam mau|chich/],
    types: [
      ['g23', '23G', /\b23 ?g\b/], ['g25', '25G', /\b25 ?g\b/], ['g27', '27G', /\b27 ?g\b/], ['g20', '20G', /\b20 ?g\b/]
    ] },
  { id: 'MK-MOC-BE', sp: 'mat', kho: 'Móc mở vùng bè', name: 'Móc mở vùng bè', short: 'Móc vùng bè', unit: 'cái', glyph: 'hook', types: [['moc', 'Móc mở vùng bè', /./]] },

  { id: 'NK-TRAM-TAY', sp: 'rang', kho: 'Trâm nội nha cầm tay', name: 'Trâm nội nha cầm tay', short: 'Trâm tay', unit: 'cái', glyph: 'file',
    noise: [/hop dung|khay dung|\bkim (nha|nho)/],
    types: [
      ['gai', 'Trâm gai (barbed broach)', /gai|barbed|broach|lay tuy/],
      ['h', 'H-file (trâm dũa)', /h[ -]?file|hedstr|tram h\b|dua/],
      ['k', 'K-file (trâm nong)', /k[ -]?file|k[ -]?flex|tram k\b|nong|file k/],
      ['reamer', 'Reamer (trâm khoan tay)', /reamer|tram tron|khoan tay/],
      ['finder', 'Trâm dò ống tủy (finder)', /finder|tham do|c\+|pathfile|\bdo ong/]
    ] },
  { id: 'NK-TRAM-MAY', sp: 'rang', kho: 'Trâm máy nội nha', name: 'Trâm máy nội nha', short: 'Trâm máy', unit: 'cái', glyph: 'rotary',
    noise: [],
    types: [
      ['gates', 'Gates / Peeso', /gates|peeso|largo|thong chot/],
      ['niti', 'Trâm máy NiTi (xoay · quay qua lại)', /niti|ni-ti|protaper|jizai|xoay|rotary|wave|recip|hyflex|mtwo|may|deo|v-?taper|\bx3|\bs3/]
    ] },
  { id: 'NK-TRAM-BIT', sp: 'rang', kho: 'Dụng cụ trám bít ống tủy', name: 'Dụng cụ trám bít ống tủy', short: 'Trám bít', unit: 'cái', glyph: 'spiral',
    noise: [/dot song|cot song|than dot|vertebr|xuong|vit /],
    types: [
      ['lentulo', 'Lentulo (đưa chất hàn)', /lentulo|dua (chat|xi mang|thuoc)|paste carrier|at thuoc/],
      ['spreader', 'Cây lèn ngang (spreader)', /spreader|len ngang|len ong/],
      ['plugger', 'Cây lèn dọc (plugger)', /plugger|len doc|nen doc/]
    ] },
  { id: 'NK-MUI-KHOAN', sp: 'rang', kho: 'Mũi khoan nha khoa', name: 'Mũi khoan nha khoa', short: 'Mũi khoan', unit: 'cái', glyph: 'bur',
    noise: [/so nao|hop so|cot song|dot song|chinh hinh|chan thuong|tai mui|implant|kirschner|xuong (dui|chau|chay|ba)|bong nong|than dot|mai xuong|\b1[2-9]\d ?mm/],
    noiseIf: (t, h) => /xuong/.test(t) && !/rang|nha|ham|tay cham|tay nhanh|rhm|linde|zekrya|\bhp\b|70[0-9]|155[0-9]/.test(t + ' ' + h),
    types: [
      ['ipr', 'Mài kẽ (IPR)', /mai ke|\bipr/],
      ['surg', 'Phẫu thuật · cắt xương', /cat xuong|phau thuat|surgical|1559|zekrya|lindemann|cat chan|xuong/],
      ['endo', 'Mở tủy (Endo)', /mo tuy|endo|\bea\b/],
      ['polish', 'Đánh bóng · hoàn tất', /danh bong|hoan tat|finish|polish|mai bong/],
      ['carbide', 'Carbide', /carbide|tungsten|\btc\b|hop kim/],
      ['diamond', 'Kim cương (diamond)', /kim cuong|diamond|dia-?bur/]
    ] },
  { id: 'NK-CHI', sp: 'rang', kho: 'Chỉ khâu nha khoa', name: 'Chỉ khâu nha khoa', short: 'Chỉ khâu', unit: 'sợi', glyph: 'suture', dims: ['mat', 'size'], noise: [/co nuou|to nha khoa|chi nha khoa lam sach/] },
  { id: 'NK-COMPOSITE', sp: 'rang', kho: 'Composite (MMG)', name: 'Composite', short: 'Composite', unit: 'tuýp', glyph: 'syringe',
    noise: [/vit |chi neo|xuong|sinh hoc/],
    types: [
      ['bulk', 'Bulk fill', /bulk/],
      ['flow', 'Composite lỏng (flow)', /long|flow/],
      ['paste', 'Composite đặc (paste)', /\bac\b|dac|paste|universal|tham my|nano|hybrid|nhong/]
    ] },
  { id: 'NK-KEO-DAN', sp: 'rang', kho: 'Keo dán nha khoa (MMG)', name: 'Keo dán nha khoa (bond)', short: 'Keo dán', unit: 'lọ', glyph: 'bottle',
    noise: [/lam kinh|xet nghiem|mac cai|chinh nha|da va mo|tissue|histoacryl/],
    types: [
      ['etch', 'Acid xoi mòn (etching)', /etch|xoi mon|acid/],
      ['one', 'Bond 1 bước (thế hệ 7 · universal)', /1 buoc|01 buoc|mot buoc|the he (7|vii)|7th|universal|tu xoi mon|self.?etch/],
      ['two', 'Bond 2 bước (thế hệ 5)', /2 buoc|02 buoc|hai buoc|the he (5|v)\b|5th|total.?etch/]
    ] },
  { id: 'NK-TAY-TRANG', sp: 'rang', kho: 'Tẩy trắng răng (MMG)', name: 'Tẩy trắng & chăm sóc', short: 'Tẩy trắng', unit: 'bộ / tuýp', glyph: 'sparkle',
    noise: [/lam sach dung cu|ve sinh|khu khuan/],
    types: [
      ['nuou', 'Che nướu (gingival barrier)', /che nuou|bao ve (loi|nuou)|cach ly|gingiva/],
      ['ebuot', 'Chống ê buốt · tái khoáng', /e buot|nhay cam|desensit|remin|tai khoang|fluor/],
      ['office', 'Tẩy trắng tại phòng', /tai (phong|cho|ghe)|office|\b(3[0-9]|40) ?%/],
      ['home', 'Tẩy trắng tại nhà', /tai nha|home|\b(1[0-9]|2[0-2]) ?%/]
    ] },

  { id: 'NG-MANIPLER', sp: 'ngoai', kho: 'Ghim da (kìm đính da)', name: 'Ghim da (kìm đính da)', short: 'Ghim da', unit: 'cái', glyph: 'stapler',
    noise: [/giay|van phong|ghim giay/],
    types: [
      ['remover', 'Dụng cụ tháo ghim', /thao ghim|thao kep|go ghim|remover|nho ghim/],
      ['stapler', 'Kìm đính da (stapler)', /ghim|bam|dinh da|kep da|stapler|khau da|skin/]
    ] }
];

export function hospType(name) {
  const t = fold(name);
  if (/so y te|mua sam tap trung|trung tam mua sam/.test(t)) return 'Sở Y tế · mua tập trung';
  if (/rang ham mat|\brhm\b|nha khoa/.test(t)) return 'BV Răng Hàm Mặt';
  if (/\bmat\b/.test(t) && !/mat troi/.test(t)) return 'BV Mắt';
  if (/quan (doi|y|khu)|benh vien \d{3}|\b(103|108|175|354|7a|121)\b|cong an|bien phong/.test(t)) return 'Quân đội · Công an';
  if (/trung tam y te|\bttyt\b/.test(t)) return 'Trung tâm Y tế';
  if (/dai hoc|truong|hoc vien/.test(t)) return 'BV trường đại học';
  if (/trung uong|bach mai|cho ray|viet duc|hue\b|thong nhat/.test(t) && /benh vien/.test(t)) return 'BV trung ương';
  if (/da khoa/.test(t)) return 'BV đa khoa';
  if (/benh vien/.test(t)) return 'BV chuyên khoa khác';
  return 'Khác';
}
