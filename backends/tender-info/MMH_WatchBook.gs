/* ════════════════════════════════════════════════════════════════════
   v1.3 (13/12/2026, người dùng báo "I-Care trúng ở Bệnh viện 19-8"): tab ② đọc file "Danh sách nhà thầu" theo TỪNG CỘT (5 lần đọc) trong lúc lượt gộp
   (MMH_WatchMerge.gs) đang xoá / ghi lại dòng của 1 gói ⇒ tên nhà thầu của dòng này ghép với số TBMT / phần của dòng khác ⇒ thông báo sai. Nay: đọc lại số dòng trước / sau,
   mỗi dòng NPP kiểm lại số TBMT + tên NPP trên CHÍNH dòng đó ⇒ lệch ⇒ bỏ cả lượt (không ghi tab, không báo, lượt sau làm lại). Thông báo ② ghi thêm tên phần.
   op=notefix: thu hồi dòng thông báo ② không còn trong tab (dữ liệu ghép nhầm).
   MMH_WatchBook.gs v1.1 (29/11/2026, người dùng yêu cầu; v1.1 đổi tên "Sổ thầu" ⇒ "Thông tin thầu") — THÔNG TIN THẦU MANI: 1 file Google Sheet tổng hợp MỌI gói thầu có sản phẩm MANI / MMG
   (Nha khoa · Nhãn khoa · Ngoại khoa), giống file thầu của Hùng Vĩ / iCare nhưng hệ thống TỰ điền, từ 01/09/2026 (Script Property WTBK_FROM).

   Nguồn (đều đã có, KHÔNG quét lại file tổng ~250 nghìn dòng):
     · 2 tab "SP liên quan · Nha khoa" / "SP liên quan · Ngoại khoa & Nhãn khoa" (MMH_WatchSuspect.gs) — mặt hàng trúng thầu đã khớp từ khoá / quy tắc nhóm SP MMH
     · file tổng "Danh sách nhà thầu" (MMH_WatchMerge.gs) — nhà thầu dự từng phần, giá, kết quả, lý do
     · THEO DÕI · GÓI TÌM THẤY — thông tin gói bot đọc trên muasamcong (giá gói, nguồn vốn, loại HĐ, hình thức, đóng thầu, thời gian thực hiện, tài liệu)
     · THEO DÕI · TỪ KHOÁ TÀI LIỆU (MMH_WatchText.gs) — chữ HSMT đã đọc ⇒ gói đang mời thầu có hàng MANI dự được
   Tab (mỗi lượt ghi lại; cột "bạn điền" + "Lần đầu thấy" GIỮ theo khoá dòng):
     ① Trúng thầu MANI — mặt hàng cùng nhóm SP MMH mà hãng MANI trúng hoặc NPP của MMH trúng (1 dòng / mặt hàng)
     ② NPP của MMH dự thầu — Hùng Vĩ · I-Care · Meci · S.P.I · Nam Dũng · Việt Thái dự phần có hàng nhóm SP MMH: giá, Win / Fail / Pending, lý do
     ③ Hãng khác trúng (cùng nhóm SP) — đối thủ trúng mặt hàng khớp QUY TẮC nhóm SP MMH (so giá, hãng)
     ④ Đang mời thầu · có hàng MANI — TBMT có hàng nhóm SP MMH (HSMT đã đọc hoặc tên gói), hạn đóng thầu, cột Dự / Không dự
   Hiệu lực hợp đồng: muasamcong thường không đăng ngày ký ⇒ ƯỚC TÍNH = ngày phê duyệt kết quả (không có ⇒ ngày tin kết quả) + thời gian thực hiện.
   Thông báo (v1.0): dòng MỚI ở ①②④ (② cả khi đổi kết quả) ⇒ RH_Notify (nút "Nhắc tôi" của Report Hub / CRM, App "Thông tin thầu MANI") tới
     PIC theo chuyên khoa + địa bàn (WTR.PEOPLE: Nha khoa Viet · Vinh · Phuong theo miền; Nhãn / Ngoại khoa Viet Ha · Thang · Khang theo MMH_Terr.gs)
     + mọi người đang theo dõi chủ đầu tư đó trên app Theo dõi gói thầu. Lượt đầu = gốc, không báo. Theo dõi thầu (crm-surgical) / cơ hội thầu (crm-dental) đọc 2 tab ② ④ của file này để tự cập nhật tiến độ (MMH_TenderAuto.gs). Email: chưa (mmh.notify — bước sau).
   Chạy: trigger wtbkTick 30 phút (wtEnsureTrig_), chỉ dựng lại khi nguồn đổi. Lệnh: botBook {key, op: status|run|dry|base} · wBook (app, phiên email).
   ════════════════════════════════════════════════════════════════════ */
const WTBK = {
  VER: '1.4', PROP: 'WTBK_ID', FROM: '2026-09-01', FMT: '3', DATE: /^(Ngày đăng TBMT|Ngày phê duyệt kết quả|Hiệu lực HĐ (từ|đến) \(ước tính\)|Đóng thầu)$/,   // v1.2 (29/11/2026): cột Doanh số MMH ước tính (MMH_WatchPrice.gs)
  NAME: 'Thông tin thầu MANI — gói thầu có sản phẩm MANI (tổng hợp tự động)',
  TABS: { win: 'Trúng thầu MANI', npp: 'NPP của MMH dự thầu', oth: 'Hãng khác trúng (cùng nhóm SP)', open: 'Đang mời thầu · có hàng MANI', info: 'Cách đọc sổ' },
  MAX: { win: 20000, npp: 20000, oth: 30000, open: 5000 },
  OPEN_GRACE_D: 2,          // gói đã đóng thầu ≤ 2 ngày vẫn giữ ở tab ④ (chờ mở thầu)
  NOTE_MAX: 12,             // số dòng / thông báo
  SPEC: { NK: 'Nha khoa', MK: 'Nhãn khoa', NG: 'Ngoại khoa' },
  // cột chung đầu mỗi tab
  PKG: ['Chuyên khoa', 'Nhóm sản phẩm MMH', 'Miền', 'Tỉnh thành', 'PIC phụ trách', 'Chủ đầu tư', 'Tên gói thầu', 'Số TBMT'],
  ITEM: ['Hình thức LCNT', 'Nguồn vốn', 'Loại hợp đồng', 'Giá gói thầu (VND)', 'Ngày đăng TBMT', 'Ngày phê duyệt kết quả', 'Số quyết định',
    'Mã phần/lô', 'Tên phần/lô', 'Danh mục hàng hóa', 'Ký mã hiệu', 'Nhãn hiệu', 'Hãng sản xuất', 'Xuất xứ', 'Đơn vị tính', 'Số lượng', 'Đơn giá trúng (VND)', 'Thành tiền (VND)',
    'Nhà thầu trúng', 'NPP của MMH', 'Hàng MANI?', 'Thời gian thực hiện (tháng)', 'Hiệu lực HĐ từ (ước tính)', 'Hiệu lực HĐ đến (ước tính)', 'Còn hiệu lực?',
    'Tài liệu', 'Trang gói', 'SL quy đổi (cái)', 'Doanh số MMH ước tính (USD)', 'Ghi chú (bạn điền)', 'Lần đầu thấy', 'Khoá dòng'],
  NPP: ['Mã phần/lô', 'Tên phần/lô', 'NPP của MMH', 'Giá dự thầu (VND)', 'Giá sau hiệu chỉnh / giảm giá (VND)', 'Kết quả', 'Giá trúng (VND)', 'Nhà thầu trúng phần này',
    'Lý do không đáp ứng', 'Thời gian thực hiện', 'Ngày phê duyệt kết quả', 'Mặt hàng nhóm SP MMH trong phần', 'Trang gói', 'Doanh số MMH nếu NPP trúng (USD, ước tính)', 'Ghi chú (bạn điền)', 'Lần đầu thấy', 'Khoá dòng'],
  OPEN: ['Hình thức LCNT', 'Giá gói thầu (VND)', 'Ngày đăng TBMT', 'Đóng thầu', 'Còn (ngày)', 'Căn cứ', 'Đoạn trích HSMT / tên hàng', 'HSMT đã đọc?',
    'NPP của MMH đã dự', 'Tài liệu', 'Trang gói', 'Dự / Không dự (bạn chọn)', 'Ghi chú (bạn điền)', 'Lần đầu thấy', 'Khoá dòng'],
  KEEP: { win: ['Ghi chú (bạn điền)'], oth: ['Ghi chú (bạn điền)'], npp: ['Ghi chú (bạn điền)'], open: ['Dự / Không dự (bạn chọn)', 'Ghi chú (bạn điền)'] },
  DECIDE: ['Dự', 'Không dự', 'Đang xem'],
  C: { navy: '#2C4A5E', cream: '#FBE9B7', line: '#BCD4E6' }
};
WTBK.HEAD = {
  win: WTBK.PKG.concat(WTBK.ITEM), oth: WTBK.PKG.concat(WTBK.ITEM),
  npp: WTBK.PKG.concat(WTBK.NPP), open: WTBK.PKG.concat(WTBK.OPEN)
};

function wtbkFrom_() { return PropertiesService.getScriptProperties().getProperty('WTBK_FROM') || WTBK.FROM; }
function wtbkToday_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function wtbkIso_(v) { return wttDay_(v); }                      // Date / yyyy-mm-dd / dd/mm/yyyy ⇒ yyyy-mm-dd
/** 26/12/2026: ghi ngày bằng chữ yyyy-mm-dd — ghi "02/12/2026" thì Google Sheet (vùng Mỹ) hiểu là 12 tháng 2, ngày > 12 lại nằm yên dạng chữ
    ⇒ email, Tender Map, theo dõi thầu, kho thị trường đọc sai ngày phê duyệt / hiệu lực của các ngày 01–12 hằng tháng */
function wtbkCellDate_(v) { const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\D+(\d{2}:\d{2}))?/.exec(wtS_(v)); return m ? m[3] + '-' + m[2] + '-' + m[1] + (m[4] ? ' ' + m[4] : '') : v; }
function wtbkVn_(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
function wtbkAddM_(iso, n) {   // ngày + n tháng − 1 ngày
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); if (!m || !(n > 0)) return '';
  const d = new Date(+m[1], +m[2] - 1 + Math.round(n), +m[3]); d.setDate(d.getDate() - 1);
  return Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}
function wtbkSpec_(grp) { const c = String(grp || '').trim().slice(0, 2).toUpperCase(); return WTBK.SPEC[c] || ''; }
function wtbkGrpName_(grp) { const s = String(grp || ''); const i = s.indexOf('·'); return (i >= 0 ? s.slice(i + 1) : s).trim(); }
function wtbkNpp_(name) { try { return wtrNpp_(name); } catch (e) { return ''; } }

/* ══════════ FILE ══════════ */
function wtbkBook_() {
  const P = PropertiesService.getScriptProperties();
  let id = P.getProperty(WTBK.PROP), book = null;
  if (id) { try { if (!DriveApp.getFileById(id).isTrashed()) book = SpreadsheetApp.openById(id); } catch (e) {} }
  if (!book) {
    const root = DriveApp.getFolderById(P.getProperty('WT_DL_ROOT') || WTD.ROOT), it = root.getFilesByName(WTBK.NAME);
    if (it.hasNext()) book = SpreadsheetApp.openById(it.next().getId());
    else { book = SpreadsheetApp.create(WTBK.NAME); DriveApp.getFileById(book.getId()).moveTo(root); }
    P.setProperty(WTBK.PROP, book.getId());
  }
  try { if (book.getName() !== WTBK.NAME) book.rename(WTBK.NAME); } catch (e) {}   // v1.1 (29/11/2026): đổi tên "Sổ thầu MANI" ⇒ "Thông tin thầu MANI" (người dùng yêu cầu)
  return book;
}
function wtbkTab_(book, k) {
  let sh = book.getSheetByName(WTBK.TABS[k]);
  if (!sh) {
    const first = book.getSheets()[0];
    if (first && first.getLastRow() === 0 && /^(Sheet|Trang tính)\s*1$/i.test(first.getName())) { sh = first; sh.setName(WTBK.TABS[k]); }
    else sh = book.insertSheet(WTBK.TABS[k]);
  }
  return sh;
}
/** giữ cột "bạn điền" + "Lần đầu thấy" + kết quả cũ (② báo khi đổi) theo khoá dòng */
function wtbkOld_(sh, head) {
  const out = {}, last = sh.getLastRow(), W = sh.getLastColumn();   // v1.2: đọc theo tiêu đề THẬT của sheet (đổi / thêm cột không làm mất cột bạn điền)
  if (last < 2 || !W) return { rows: out, n: 0 };
  const H = sh.getRange(1, 1, 1, W).getValues()[0].map(wtS_);
  if (H.indexOf('Khoá dòng') < 0) return { rows: out, n: 0 };
  sh.getRange(2, 1, last - 1, W).getValues().forEach(function (r) {
    const o = {}; H.forEach(function (h, i) { o[h] = r[i] instanceof Date ? Utilities.formatDate(r[i], 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') : r[i]; });
    const k = wtS_(o['Khoá dòng']); if (k) out[k] = o;
  });
  return { rows: out, n: Object.keys(out).length };
}

/* ══════════ THÔNG TIN GÓI (GÓI TÌM THẤY) ══════════ */
function wtbkPkgs_() {
  const H = wtHits_(wtBook_()), by = {};
  const fk = function (I, re) { const src = [I.kqFields || {}, I.fields || {}, I.moFields || {}]; for (let i = 0; i < src.length; i++) { const ks = Object.keys(src[i]); for (let j = 0; j < ks.length; j++) if (re.test(ks[j]) && wtS_(src[i][ks[j]])) return wtS_(src[i][ks[j]]); } return ''; };
  H.forEach(function (h) {
    const b = wtBare_(h.no); if (!b) return;
    const I = h.info || {}, g = by[b] = by[b] || { b: b, hs: [], docs: {}, inv: '', name: '', npp: {} };
    g.hs.push(h);
    if (h.type === 'tbmt') g.tbDate = g.tbDate || wtbkIso_(h.date);
    if (h.type === 'kqdt') g.kqDate = g.kqDate || wtbkIso_(h.date);
    g.inv = g.inv || wtS_(I.investor) || (h.investor !== '(đang tra)' ? h.investor : '');
    g.name = g.name || wtS_(I.bidName) || h.name;
    g.url = g.url || wtS_(I.url);
    g.prov = g.prov || wtS_(I.prov);
    g.price = g.price || wtdMoney_(fk(I, /^giá gói thầu/i) || I.price);
    g.form = g.form || fk(I, /^hình thức lựa chọn nhà thầu/i) || wtS_(I.form);
    g.nv = g.nv || fk(I, /^chi tiết nguồn vốn|^nguồn vốn/i);
    g.lhd = g.lhd || fk(I, /^loại hợp đồng/i);
    g.close = g.close || fk(I, /^thời điểm đóng thầu/i) || wtS_(I.close);
    g.dur = g.dur || wttMonths_(fk(I, /^thời gian thực hiện (gói thầu|hợp đồng)/i));
    g.appr = g.appr || wtbkIso_(fk(I, /ngày.*phê duyệt|phê duyệt.*ngày/i));
    g.dec = g.dec || fk(I, /số quyết định/i);
    g.winTxt = g.winTxt || wtS_(I.winner);
    (h.files || []).forEach(function (f) {
      const t = (wtS_(f.kind) + ' ' + wtS_(f.name)).toLowerCase(); if (!f.url) return;
      const k = /danh sách hàng hóa/.test(t) ? 'Hàng hóa' : /danh sách nhà thầu|nhà thầu tham dự/.test(t) ? 'Nhà thầu' : /kết quả/.test(t) ? 'Kết quả'
        : /thông báo mời thầu/.test(t) ? 'TBMT' : /chương|yêu cầu|hồ sơ mời thầu|hsmt/.test(t) ? 'HSMT' : /kế hoạch/.test(t) ? 'KHLCNT' : '';
      if (k && !g.docs[k]) g.docs[k] = f.url;
    });
  });
  Object.keys(by).forEach(function (b) {
    const g = by[b];
    g.date = g.kqDate || g.tbDate || '';
    const cm = /(\d{2})\/(\d{2})\/(\d{4})/.exec(g.close || ''); g.closeIso = cm ? cm[3] + '-' + cm[2] + '-' + cm[1] : wtbkIso_(g.close);
    g.docTxt = Object.keys(g.docs).map(function (k) { return k + ': ' + g.docs[k]; }).join('\n');
  });
  return by;
}

/* ══════════ NGƯỜI NHẬN ══════════ */
/** PIC phụ trách theo chuyên khoa + tỉnh (Nhãn / Ngoại khoa: MMH_Terr.gs, ghim da ở Đà Nẵng cũ = Khang). text = "chủ đầu tư\ntên gói" (Hà Nội chia theo tên chủ đầu tư) */
function wtbkPic_(spec, prov, text, grp) {
  const pr = wtrProv_(prov, text, ''), region = pr[1], t = String(text || '').split('\n');
  if (spec === 'Nha khoa') return wtrDentPic_(pr[0] || prov, region);
  if (!spec) return '';
  return terrWho_({ prov: pr[0] || prov, name: t[0], addr: t.slice(1).join(' '), kinds: /NG-MANIPLER/.test(grp || '') ? ['ghim'] : [] }).pic;
}

/* ══════════ DỰNG SỔ ══════════ */
function wtbkBuild_(opt) {
  opt = opt || {};
  const t0 = Date.now(), P = PropertiesService.getScriptProperties(), from = wtbkFrom_(), today = wtbkToday_(), now = wtNow_();
  const hh = wtmBook_('hh'), Pk = wtbkPkgs_();
  let PT = null; try { PT = wtpTable_(); } catch (e) {}   // MMH_WatchPrice.gs — giá TB MMH → NPP (5Y Sales Plan)
  const lotUsd = {}, pkgUsd = {};
  const inRange = function (b) { const g = Pk[b]; return !!(g && g.date && g.date >= from); };
  /* ── ① ③: từ 2 tab SP liên quan ── */
  const QH = WTQ.HEAD, qi = function (n) { return QH.indexOf(n); };
  const Q = { reg: qi('Khu vực'), prov: qi('Tỉnh thành'), inv: qi('Chủ đầu tư'), pkg: qi('Tên gói thầu'), no: qi('Số TBMT'), lot: qi('Mã phần/lô'), lotN: qi('Tên phần/lô'),
    win: qi('Nhà thầu trúng thầu'), item: qi('Danh mục hàng hóa'), code: qi('Ký mã hiệu'), brand: qi('Nhãn hiệu'), maker: qi('Hãng sản xuất'), origin: qi('Xuất xứ'),
    unit: qi('Đơn vị tính'), qty: qi('Khối lượng'), price: qi('Đơn giá trúng thầu'), amt: qi('Thành tiền'), rule: qi('Cùng nhóm SP MMH (khớp quy tắc)'),
    grpKw: qi('Nhóm sản phẩm MMH (theo từ khoá)'), mani: qi('Hãng MANI?'), eval: qi('Đánh giá (bạn điền)'), key: qi('Khoá dòng'), cfg: qi('Cấu hình, tính năng kỹ thuật (trích)') };
  const rows = { win: [], oth: [], npp: [], open: [] }, lotGrp = {}, lotSG = {}, lotCoded = {}, seenWin = {}, stat = { goods: 0, skipDate: 0, wrong: 0 };
  ['dent', 'surg'].forEach(function (t) {
    const sh = hh.book.getSheetByName(WTQ.TABS[t]); if (!sh || sh.getLastRow() < 2) return;
    if (wtS_(sh.getRange(1, QH.length).getValue()) !== 'Khoá dòng') return;
    sh.getRange(2, 1, sh.getLastRow() - 1, QH.length).getValues().forEach(function (r) {
      stat.goods++;
      const b = wtmBare_(r[Q.no]); if (!b) return;
      if (!inRange(b)) { stat.skipDate++; return; }
      if (wtS_(r[Q.eval]) === 'Không liên quan') { stat.wrong++; return; }
      const rule = wtS_(r[Q.rule]), mani = wtS_(r[Q.mani]) === 'Có' || /(?<![\p{L}\p{N}])mani(?![\p{L}\p{N}])/iu.test(wtS_(r[Q.item]) + ' ' + wtS_(r[Q.code]));
      const npp = wtbkNpp_(r[Q.win]);
      const grp = rule || (mani ? wtS_(r[Q.grpKw]).split(/[;·]/)[0] : '');
      if (!rule && !mani) return;                                             // chỉ khớp từ khoá rộng, không phải MANI ⇒ không vào sổ
      const spec = wtbkSpec_(rule) || wtbkSpec_(grp) || (t === 'dent' ? 'Nha khoa' : (/nhãn|mắt/i.test(wtS_(r[Q.inv]) + ' ' + wtS_(r[Q.pkg])) ? 'Nhãn khoa' : 'Ngoại khoa'));
      const lk = b + '|' + wtS_(r[Q.lot]).toUpperCase();
      (lotGrp[lk] = lotGrp[lk] || []).push((wtbkGrpName_(grp) || 'MANI') + ': ' + wtS_(r[Q.item]).slice(0, 60));
      (lotGrp[b + '|*'] = lotGrp[b + '|*'] || []).push(spec + '|' + grp);
      if (!lotSG[lk]) lotSG[lk] = spec + '|' + grp;                              // nhóm SP của đúng phần (lô) — tab ②
      if (wtS_(r[Q.lot])) lotCoded[b] = 1;
      const k = wtS_(r[Q.key]) || (b + '|' + wtS_(r[Q.lot]) + '|' + wtS_(r[Q.item]));
      if (seenWin[k]) return; seenWin[k] = 1;                               // 1 mặt hàng có thể nằm ở cả 2 tab SP liên quan
      const g = Pk[b] || {}, start = g.appr || g.kqDate || '', end = wtbkAddM_(start, +g.dur || 0);
      const tab = (mani || npp) ? 'win' : 'oth';
      const est = PT ? wtpEst_(PT, rule || grp, r[Q.item], r[Q.code], r[Q.unit], r[Q.qty], Q.cfg >= 0 ? r[Q.cfg] : '', r[Q.price]) : { pcs: 0, usd: 0, l2: '' };
      if (est.usd) { lotUsd[lk] = (lotUsd[lk] || 0) + est.usd; pkgUsd[b] = (pkgUsd[b] || 0) + est.usd; stat.est = (stat.est || 0) + 1; } else if (est.l2) stat.noEst = (stat.noEst || 0) + 1;
      rows[tab].push({ key: k, spec: spec, grp: wtbkGrpName_(grp) || (mani ? 'Hàng MANI' : ''), reg: wtS_(r[Q.reg]), prov: wtS_(r[Q.prov]),
        pic: wtbkPic_(spec, wtS_(r[Q.prov]) || g.prov, (wtS_(r[Q.inv]) || g.inv) + '\n' + wtS_(r[Q.pkg]), rule), inv: wtS_(r[Q.inv]) || g.inv, pkg: wtS_(r[Q.pkg]) || g.name, no: wtS_(r[Q.no]) || b, b: b,
        v: [g.form || '', g.nv || '', g.lhd || '', g.price || '', wtbkVn_(g.tbDate), wtbkVn_(g.appr || g.kqDate), g.dec || '',
          r[Q.lot], r[Q.lotN], r[Q.item], r[Q.code], r[Q.brand], r[Q.maker], r[Q.origin], r[Q.unit], r[Q.qty], r[Q.price], r[Q.amt],
          r[Q.win], npp, mani ? 'Có' : '', g.dur || '', wtbkVn_(start), wtbkVn_(end), end ? (end >= today ? 'Còn' : 'Hết') : 'Chưa rõ',
          g.docTxt || '', g.url || '', est.pcs || (est.l2 && wtpNum_(r[Q.qty]) > 0 ? 'chưa quy đổi (' + (wtS_(r[Q.unit]) || '?') + ')' : ''), est.usd || ''], est: est });
    });
  });
  /* ── ②: NPP của MMH trong danh sách nhà thầu ── */
  const N = wtgOpen_('nt');
  if (N && N.last > 1) {
    const hd = N.head, col = function (names) { for (let i = 0; i < names.length; i++) { const j = hd.indexOf(names[i]); if (j >= 0) return j; } return -1; };
    const J = { key: col(['Khoá']), no: col(['Số TBMT']), inv: col(['Chủ đầu tư']), pkg: col(['Tên gói thầu']), prov: col(['Tỉnh thành']), reg: col(['Khu vực']),
      lot: col(['Mã phần (lô)']), lotN: col(['Tên phần (lô)']), name: col(['Tên nhà thầu']), bid: col(['Giá dự thầu']),
      adj: col(['Giá dự thầu sau hiệu chỉnh sai lệch thừa (nếu có), giảm giá (nếu có)']), kq: col(['Kết quả']), win: col(['Giá trúng thầu (VND)']),
      why: col(['Lý do không đáp ứng']), dur: col(['Thời gian thực hiện hợp đồng']), dur2: col(['Thời gian thực hiện gói thầu']) };
    const colv = function (j) { return j >= 0 ? N.sh.getRange(2, j + 1, N.last - 1, 1).getValues() : null; };
    const KC = colv(J.key >= 0 ? J.key : J.no), NM = colv(J.name), KQ = colv(J.kq), WN = colv(J.win), LT = colv(J.lot);
    if (N.sh.getLastRow() !== N.last) throw new Error('MISALIGN: file Danh sách nhà thầu đổi số dòng trong lúc đọc (đang gộp) — lượt sau làm lại');
    const isWin = function (i) { const k = wtS_(KQ ? KQ[i][0] : '').toLowerCase(); return (/trúng/.test(k) && !/không|trượt|loại|huỷ|hủy/.test(k)) || (WN && +WN[i][0] > 0); };
    const lotWin = {}, mine = [];
    KC.forEach(function (r, i) {
      const b = wtmBare_(r[0]); if (!b || !inRange(b)) return;
      const lk = b + '|' + wtS_(LT ? LT[i][0] : '').toUpperCase();
      if (isWin(i)) (lotWin[lk] = lotWin[lk] || []).push(wtS_(NM[i][0]).slice(0, 80));
      const npp = wtbkNpp_(NM[i][0]); if (!npp) return;
      // 21/12/2026 (người dùng: "báo cả thủy tinh thể"): file hàng hóa có mã phần ⇒ CHỈ phần có hàng nhóm SP MMH; trước đây gói có 1 phần dao
      // ⇒ mọi phần NPP dự (thủy tinh thể, vật tư khác) đều vào ②. Không có mã phần (gói không chia phần) ⇒ cả gói như cũ.
      if (!lotGrp[lk] && !(lotGrp[b + '|*'] && !lotCoded[b])) return;
      mine.push({ i: i, b: b, lk: lk, npp: npp });
    });
    if (mine.length) {
      const rowsOf = {}; let lo = mine[0].i, hi = mine[mine.length - 1].i;
      mine.forEach(function (m) { lo = Math.min(lo, m.i); hi = Math.max(hi, m.i); });
      // đọc đủ cột chỉ ở đoạn dòng chứa các dòng NPP (file nhà thầu xếp theo gói)
      const blocks = []; let s0 = -1, e0 = -1;
      mine.map(function (m) { return m.i; }).sort(function (a, c) { return a - c; }).forEach(function (i) { if (s0 >= 0 && i - e0 <= 60) e0 = i; else { if (s0 >= 0) blocks.push([s0, e0]); s0 = i; e0 = i; } });
      if (s0 >= 0) blocks.push([s0, e0]);
      blocks.forEach(function (bk) { N.sh.getRange(2 + bk[0], 1, bk[1] - bk[0] + 1, N.lc).getValues().forEach(function (r, j) { rowsOf[bk[0] + j] = r; }); });
      const gv = function (r, j) { return j >= 0 ? r[j] : ''; };
      if (N.sh.getLastRow() !== N.last) throw new Error('MISALIGN: file Danh sách nhà thầu đổi số dòng trong lúc đọc (đang gộp) — lượt sau làm lại');
      mine.forEach(function (m) {
        const r = rowsOf[m.i]; if (!r) return;
        // v1.3: dòng đọc lại phải đúng gói + đúng NPP (đọc từng cột lúc file đang gộp ⇒ có thể lệch dòng)
        if (wtmBare_(gv(r, J.key >= 0 ? J.key : J.no)) !== m.b || wtbkNpp_(gv(r, J.name)) !== m.npp || wtS_(gv(r, J.lot)).toUpperCase() !== m.lk.slice(m.b.length + 1))
          throw new Error('MISALIGN: dòng ' + (m.i + 2) + ' của file Danh sách nhà thầu không còn khớp — lượt sau làm lại');
        const g = Pk[m.b] || {}, kqTxt = wtS_(gv(r, J.kq)), wn = isWin(m.i), res = wn ? 'Win' : kqTxt ? 'Fail' : 'Pending';
        const sg = (lotSG[m.lk] || (lotGrp[m.b + '|*'] || [''])[0]).split('|'), spec = sg[0] || '', grp = sg[1] || '';
        const prov = wtS_(gv(r, J.prov)) || g.prov, inv = wtS_(gv(r, J.inv)) || g.inv, pkg = wtS_(gv(r, J.pkg)) || g.name;
        const others = (lotWin[m.lk] || []).filter(function (x) { return !wtbkNpp_(x) || wtbkNpp_(x) !== m.npp; });
        rows.npp.push({ key: m.b + '|' + wtS_(gv(r, J.lot)).toUpperCase() + '|' + m.npp, res: res, spec: spec, grp: wtbkGrpName_(grp), reg: wtS_(gv(r, J.reg)), prov: prov,
          pic: wtbkPic_(spec, prov, inv + '\n' + pkg, grp), inv: inv, pkg: pkg, no: wtS_(gv(r, J.no)) || m.b, b: m.b, npp: m.npp,
          v: [gv(r, J.lot), gv(r, J.lotN), m.npp, gv(r, J.bid), gv(r, J.adj), res, gv(r, J.win), wn ? m.npp : others.join('; '),
            wtS_(gv(r, J.why)) || (res === 'Fail' ? kqTxt : ''), wtS_(gv(r, J.dur)) || wtS_(gv(r, J.dur2)) || (g.dur ? g.dur + ' tháng' : ''),
            wtbkVn_(g.appr || g.kqDate), (lotGrp[m.lk] || []).slice(0, 4).join('\n'), g.url || '',
            lotUsd[m.lk] ? Math.round(lotUsd[m.lk] * 100) / 100 : (!wtS_(gv(r, J.lot)) && pkgUsd[m.b] ? Math.round(pkgUsd[m.b] * 100) / 100 : '')] });
      });
    }
  }
  /* ── ④: TBMT đang mời thầu có hàng nhóm SP MMH ── */
  let TX = {}; try { TX = wteHitsBy_(); } catch (e) {}
  const G = wtqGroups_(), nppBy = {};
  rows.npp.forEach(function (x) { (nppBy[x.b] = nppBy[x.b] || {})[x.npp] = 1; });
  Object.keys(Pk).forEach(function (b) {
    const g = Pk[b]; if (!g.tbDate || g.tbDate < from || g.kqDate) return;
    if (g.closeIso && g.closeIso < Utilities.formatDate(new Date(Date.now() - WTBK.OPEN_GRACE_D * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd')) return;
    const docs = TX[b] || [], strong = [], weak = [];
    docs.forEach(function (d) { (d.hits || []).forEach(function (x) { (x.high ? strong : weak).push(x); }); });
    let basis = '', grp = '', spec = '', snip = '';
    if (strong.length) { basis = 'HSMT: đúng SP MMH (Claude xác nhận)'; grp = strong[0].grp || ''; spec = wtbkSpec_(strong[0].high); snip = strong.slice(0, 3).map(function (x) { return x.snip; }).join('\n'); }
    else {   // 01/12/2026 (người dùng): KHÔNG đoán theo tên gói — chỉ dòng danh mục đọc được trong hồ sơ
      if (weak.length) { basis = 'HSMT: có từ khoá (cần xem)'; grp = weak[0].grp || ''; spec = (weak[0].spec || []).indexOf('dent') >= 0 ? 'Nha khoa' : ''; snip = weak.slice(0, 2).map(function (x) { return x.snip; }).join('\n'); }
    }
    if (!basis) return;
    if (!spec) spec = /răng|nha khoa/i.test(g.inv + ' ' + g.name) ? 'Nha khoa' : /mắt|nhãn/i.test(g.inv + ' ' + g.name) ? 'Nhãn khoa' : '';
    const read = docs.some(function (d) { return /từ khoá|claude/i.test(d.status); });   // 'Không có từ khoá' / 'Claude …' = đã đọc được chữ (MMH_WatchText v1.5)
    const ag = g.hs.some(function (h) { return ((h.info || {}).agentFiles || []).some(function (a) { return a && !a.done; }); });
    const left = g.closeIso ? Math.round((new Date(g.closeIso + 'T00:00:00+07:00') - new Date(today + 'T00:00:00+07:00')) / 864e5) : '';
    const dl = docs.filter(function (d) { return d.url && (d.hits || []).length; })[0];
    if (dl) snip = 'Hồ sơ: ' + dl.name + ' — ' + dl.url + '\n' + snip;
    rows.open.push({ key: b, strong: !!strong.length, spec: spec, grp: grp, reg: '', prov: g.prov || '', pic: wtbkPic_(spec, g.prov, g.inv + '\n' + g.name, ''),
      inv: g.inv, pkg: g.name, no: b, b: b,
      v: [g.form || '', g.price || '', wtbkVn_(g.tbDate), g.close || '', left, basis, String(snip || '').slice(0, 900), read ? 'Đã đọc' : ag ? 'Chờ máy Agent tải' : 'Chưa có file',
        Object.keys(nppBy[b] || {}).join(', '), g.docTxt || '', g.url || ''] });
  });
  /* ── điền miền cho dòng thiếu ── */
  ['win', 'oth', 'npp', 'open'].forEach(function (k) { rows[k].forEach(function (x) { if (!x.reg || !x.prov) { const pr = wtrProv_(x.prov, x.inv, x.pkg); x.prov = x.prov || pr[0]; x.reg = x.reg || pr[1]; } }); });
  const res = { from: from, n: { win: rows.win.length, npp: rows.npp.length, oth: rows.oth.length, open: rows.open.length }, stat: stat, pkgs: Object.keys(Pk).length };
  if (opt.dry) { res.ms = Date.now() - t0; res.sample = { win: rows.win.slice(0, 3).map(function (x) { return [x.spec, x.grp, x.inv, x.no, x.v[9], x.v[12], x.v[15], x.v[17], x.v[18]]; }),
    est: rows.win.concat(rows.oth).filter(function (x) { return x.est && x.est.l2; }).slice(0, 25).map(function (x) { return [x.spec, x.grp, String(x.v[9]).slice(0, 50), x.v[14], x.v[15], x.est.l2, x.est.how, x.est.pcs, x.est.usd, x.est.yr]; }),
    npp: rows.npp.slice(0, 5).map(function (x) { return [x.spec, x.inv, x.no, x.npp, x.res, x.v[3]]; }), open: rows.open.slice(0, 5).map(function (x) { return [x.spec, x.inv, x.no, x.v[3], x.v[5]]; }) }; return res; }
  /* ── ghi + phát hiện dòng mới ── */
  const book = wtbkBook_(), base = !P.getProperty('WTBK_BASE') || opt.base, events = [];
  res.url = {};
  ['win', 'npp', 'oth', 'open'].forEach(function (k) {
    const head = WTBK.HEAD[k], W = head.length, sh = wtbkTab_(book, k), old = wtbkOld_(sh, head).rows;
    const iFirst = head.indexOf('Lần đầu thấy'), iKey = W - 1, keepIx = WTBK.KEEP[k].map(function (n) { return head.indexOf(n); });
    let L = rows[k];
    L.sort(function (a, c) { return String((Pk[c.b] || {}).date || '').localeCompare(String((Pk[a.b] || {}).date || '')) || String(a.no).localeCompare(String(c.no)); });
    if (L.length > WTBK.MAX[k]) { res.cut = (res.cut || 0) + L.length - WTBK.MAX[k]; L = L.slice(0, WTBK.MAX[k]); }
    const V = L.map(function (x) {
      const row = [x.spec, x.grp, x.reg, x.prov, x.pic, x.inv, x.pkg, x.no].concat(x.v);
      while (row.length < W) row.push('');
      head.forEach(function (h, i) { if (WTBK.DATE.test(h)) row[i] = wtbkCellDate_(row[i]); });
      const o = old[x.key];
      keepIx.forEach(function (j) { row[j] = o ? (o[head[j]] == null ? '' : o[head[j]]) : ''; });
      row[iFirst] = o && o['Lần đầu thấy'] ? o['Lần đầu thấy'] : now;
      row[iKey] = x.key;
      const changed = k === 'npp' && o && wtS_(o['Kết quả']) !== x.res && x.res !== 'Pending';
      if (!base && k !== 'oth' && (!o || changed) && (k !== 'open' || x.strong)) events.push({ k: k, x: x, changed: changed });
      return row;
    });
    try { if (sh.getFilter()) sh.getFilter().remove(); } catch (e) {}
    sh.clearContents();
    sh.getRange(1, 1, 1, W).setValues([head]).setFontWeight('bold').setBackground(WTBK.C.navy).setFontColor('#FFFFFF').setWrap(true).setVerticalAlignment('middle');
    keepIx.forEach(function (j) { sh.getRange(1, j + 1).setBackground(WTBK.C.cream).setFontColor(WTBK.C.navy); });
    if (sh.getMaxRows() < V.length + 1) sh.insertRowsAfter(sh.getMaxRows(), V.length + 1 - sh.getMaxRows());
    if (V.length) sh.getRange(2, 1, V.length, W).setValues(V);
    const extra = sh.getMaxRows() - (V.length + 1); if (extra > 200) { try { sh.deleteRows(V.length + 202, extra - 200); } catch (e) {} }
    if (P.getProperty('WTBK_FMT_' + k) !== WTBK.FMT) {
      try { sh.showColumns(1, sh.getMaxColumns()); } catch (e) {}   // v1.2: thêm cột ⇒ cột ẩn cũ không còn là Khoá dòng
      sh.setFrozenRows(1); sh.setFrozenColumns(3);
      head.forEach(function (h, i) { sh.setColumnWidth(i + 1, /Tên gói|Danh mục|Đoạn trích|Chủ đầu tư|Tài liệu|Ghi chú|Mặt hàng/.test(h) ? 240 : /Khoá dòng/.test(h) ? 10 : 110); });
      head.forEach(function (h, i) { if (/\(VND\)|Số lượng|\(USD|SL quy đổi/.test(h)) sh.getRange(2, i + 1, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('#,##0.##'); });
      head.forEach(function (h, i) { if (WTBK.DATE.test(h)) sh.getRange(2, i + 1, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat(h === 'Đóng thầu' ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy'); });
      try { sh.hideColumns(W); } catch (e) {}
      P.setProperty('WTBK_FMT_' + k, WTBK.FMT);
    }
    if (k === 'open') { try { sh.getRange(2, head.indexOf('Dự / Không dự (bạn chọn)') + 1, Math.max(V.length, 1), 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(WTBK.DECIDE, true).setAllowInvalid(true).build()); } catch (e) {} }
    try { sh.getRange(1, 1, Math.max(V.length, 1) + 1, W).createFilter(); } catch (e) {}
    res.url[k] = book.getUrl() + '#gid=' + sh.getSheetId();
  });
  wtbkInfo_(book, res);
  try { wtfBookBust_(); } catch (e) {}   // MMH_WatchFac.gs: chỉ mục theo chủ đầu tư cho Tender Map đọc lại
  P.setProperty('WTBK_BASE', P.getProperty('WTBK_BASE') || now);
  res.events = events.length;
  try { res.notified = wtbkNotify_(events, res.url); } catch (e) { res.notifyErr = String(e.message || e).slice(0, 200); }
  res.ms = Date.now() - t0;
  P.setProperty('WTBK_LAST', JSON.stringify({ at: now, n: res.n, events: res.events, notified: res.notified || 0, ms: res.ms, url: book.getUrl() }).slice(0, 4000));
  P.setProperty('WTBK_URL', JSON.stringify(res.url));
  return res;
}
function wtbkInfo_(book, res) {
  const sh = wtbkTab_(book, 'info');
  const L = [
    ['THÔNG TIN THẦU MANI — TỔNG HỢP TỰ ĐỘNG', ''],
    ['Cập nhật lúc', wtNow_()], ['Tính từ ngày', wtbkVn_(res.from)],
    ['', ''],
    ['Tab', 'Nội dung'],
    [WTBK.TABS.win, 'Mặt hàng cùng nhóm sản phẩm MMH mà hãng MANI / MMG trúng, hoặc NPP của MMH trúng. 1 dòng = 1 mặt hàng. Số dòng: ' + res.n.win],
    [WTBK.TABS.npp, 'Hùng Vĩ · I-Care · Meci · S.P.I · Nam Dũng · Việt Thái dự phần có hàng nhóm SP MMH: giá dự thầu, Win / Fail / Pending, lý do. Số dòng: ' + res.n.npp],
    [WTBK.TABS.oth, 'Hãng khác trúng mặt hàng cùng nhóm SP MMH (so giá, hãng, nhà thầu). Số dòng: ' + res.n.oth],
    [WTBK.TABS.open, 'Gói đang mời thầu có hàng nhóm SP MMH (chỉ theo DÒNG DANH MỤC đọc được trong HSMT, không theo tên gói), hạn đóng thầu. Cột vàng: bạn chọn Dự / Không dự. Số gói: ' + res.n.open],
    ['', ''],
    ['Lưu ý', 'Hiệu lực hợp đồng là ƯỚC TÍNH = ngày phê duyệt kết quả + thời gian thực hiện (muasamcong thường không đăng ngày ký hợp đồng).'],
    ['', 'Doanh số MMH ước tính (USD) = số lượng quy đổi ra cái (theo quy cách ghi trong hồ sơ hoặc catalogue MANI) × giá bán trung bình MMH → NPP của nhóm sản phẩm (file 5Y Sales Plan, ưu tiên FY68 Forecast). Đơn vị không quy đổi được ⇒ để trống.'],
    ['', 'Cột nền vàng là cột bạn điền — hệ thống giữ nguyên khi cập nhật. Các cột khác hệ thống ghi lại mỗi lượt, không sửa tay.'],
    ['', 'Mặt hàng sai nhóm: đánh dấu "Không liên quan" ở cột Đánh giá của tab "SP liên quan" (file Kết quả trúng thầu - Tổng hợp danh mục hàng hóa) ⇒ lượt sau tự bỏ khỏi sổ.'],
    ['', 'Nhóm sản phẩm + từ khoá: tab "Từ khoá sản phẩm MMH" của file tổng hàng hóa (sửa trên app Theo dõi gói thầu ▸ Từ khoá).']
  ];
  sh.clearContents();
  sh.getRange(1, 1, L.length, 2).setValues(L);
  sh.getRange(1, 1).setFontWeight('bold').setFontSize(13).setFontColor(WTBK.C.navy);
  sh.getRange(5, 1, 1, 2).setFontWeight('bold').setBackground(WTBK.C.navy).setFontColor('#FFFFFF');
  sh.setColumnWidth(1, 260); sh.setColumnWidth(2, 900);
  try { book.setActiveSheet(sh); book.moveActiveSheet(1); } catch (e) {}
}

/* ══════════ THÔNG BÁO (RH_Notify) ══════════ */
function wtbkNotify_(events, url) {
  if (!events.length) return 0;
  const W = wtWatches_(wtBook_()).filter(function (w) { return w.active; }), byPic = {};
  const add = function (pic, line) { if (!pic) return; (byPic[pic] = byPic[pic] || []).push(line); };
  events.forEach(function (e) {
    const x = e.x, v = x.v;
    const line = e.k === 'win' ? 'Trúng thầu MANI · ' + x.inv + ' · ' + String(v[9] || '').slice(0, 60) + (v[15] ? ' × ' + v[15] : '') + (v[18] ? ' — ' + String(v[18]).slice(0, 40) : '')
      : e.k === 'npp' ? x.npp + ' ' + (x.res === 'Win' ? 'TRÚNG' : x.res === 'Fail' ? 'không trúng' : 'dự thầu') + ' · ' + x.inv + ' · ' + x.no + (v[0] ? ' phần ' + v[0] : '') + (v[1] ? ' · ' + String(v[1]).replace(/\s+/g, ' ').slice(0, 60) : '')
      : 'Mời thầu có ' + (x.grp || 'hàng MANI') + ' · ' + x.inv + ' · đóng thầu ' + (v[3] || '?');
    const own = wtrToOf_(x.pic, x.prov, x.inv, x.pkg || ''); own.forEach(function (q) { add(q, { k: e.k, t: line }); });
    let ik = ''; try { ik = wtNorm_(_normalizeInvestor(x.inv)); } catch (er) { ik = wtNorm_(x.inv); }
    W.forEach(function (w) { if (w.invKey && w.invKey === ik && w.pic && own.indexOf(w.pic) < 0) add(w.pic, { k: e.k, t: line }); });
  });
  const feed = [];
  Object.keys(byPic).forEach(function (pic) {
    const L = byPic[pic], c = { win: 0, npp: 0, open: 0 }; L.forEach(function (x) { c[x.k]++; });
    const title = 'Thông tin thầu MANI: ' + [c.win ? c.win + ' mặt hàng MANI trúng' : '', c.npp ? c.npp + ' cập nhật NPP dự thầu' : '', c.open ? c.open + ' gói mời thầu có hàng MANI' : ''].filter(String).join(' · ');
    const k0 = c.open ? 'open' : c.npp ? 'npp' : 'win';
    feed.push(['N' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), new Date(), pic, 'Thông tin thầu MANI', 'book', title.slice(0, 300),
      L.slice(0, WTBK.NOTE_MAX).map(function (x) { return '• ' + x.t; }).join('\n').slice(0, 900) + (L.length > WTBK.NOTE_MAX ? '\n… và ' + (L.length - WTBK.NOTE_MAX) + ' mục khác' : ''),
      (url && url[k0]) || '', 'Hệ thống', '', '', '']);
  });
  wtFeed_(feed);
  return feed.length;
}

/* ══════════ CHẠY ══════════ */
/** trigger 30 phút: chỉ dựng lại khi nguồn đổi (tab SP liên quan · file nhà thầu · GÓI TÌM THẤY · chữ tài liệu) hoặc sang ngày mới */
function wtbkTick() {
  try { wtpTry_(5000); } catch (e) { Logger.log('wtpTry_: ' + e.message); }   // MMH_WatchPend.gs
  const P = PropertiesService.getScriptProperties(), c = CacheService.getScriptCache();
  if (c.get('wtbk:run')) return;
  c.put('wtbk:run', '1', 340);
  try {
    let sig = [wtbkToday_(), WTBK.VER, wtbkFrom_(), P.getProperty('WTQ_LAST') || '', P.getProperty('WT_MG_LAST') || '', P.getProperty('WT_LAST_SCAN') || ''].join('|');
    try { const sh = wtBook_().getSheetByName(WT.SH_H); sig += '|' + (sh ? sh.getLastRow() : 0); } catch (e) {}
    try { sig += '|' + wteSheet_().getLastRow(); } catch (e) {}
    if (P.getProperty('WTBK_SIG') === sig) return;
    wtbkBuild_({});
    P.setProperty('WTBK_SIG', sig);
  } catch (e) { Logger.log('wtbkTick: ' + e.message); P.setProperty('WTBK_LAST', JSON.stringify({ at: wtNow_(), err: String(e.message || e).slice(0, 300) })); }
  finally { c.remove('wtbk:run'); }
}
/** TẢI BÙ từ 01/09 (op=backfill, mặc định chỉ đếm; run=1 đặt tải): Kết quả LCNT của gói vật tư (mọi chủ đầu tư) + mọi gói của địa bàn MMH
    từ `from` (mặc định WTBK_FROM) chưa tải ⇒ hàng đợi bot cloud, CHỈ Kết quả + Danh sách nhà thầu + Danh sách hàng hóa (không đặt TBMT / KHLCNT
    — gói cũ đã đóng thầu; không thêm việc cho máy Agent), ưu tiên 3 (sau gói mới hằng ngày). Gói đã tải / đang chờ ⇒ bỏ qua (wtReq_). */
function wtbkBackfill_(p) {
  const tz = 'Asia/Ho_Chi_Minh', today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), from = wtS_(p.from) || wtbkFrom_();
  const data = wtLoad_(wtBook_()), TG = wttTargets_(), isT = function (r) { return wttLabels_(TG, r.inv).length > 0; };
  const T = wttPick_(data, 'kqdt', from, today, TG);
  const V = wtbPick_(Object.assign({ re: '.', from: from, to: today, types: 'kqdt' }, wtbVtP_()), data).filter(function (r) { return !isT(r); });
  const ex = wtbExMap_(wtHits_(wtBook_())), st = {};
  T.concat(V).forEach(function (r) { const h = wtbExOf_(ex, r); const k = h ? (h.status || '(trống)') : 'mới'; st[k] = (st[k] || 0) + 1; });
  const out = { ok: true, op: 'backfill', from: from, to: today, n: { target: T.length, vt: V.length }, existing: st };
  if (!wtTrue_(p.run)) { out.sample = T.concat(V).slice(-12).map(function (r) { return [r.no, r.date, r.inv, wtS_(r.name).slice(0, 80)]; }); return out; }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, code: 'BUSY', error: 'Máy chủ đang bận — thử lại sau ít giây.' };
  try { out.res = wtbQueue_(wtBook_(), T.concat(V), { want: ['kq', 'nt', 'hh'], pri: 3, by: 'Tải bù Thông tin thầu MANI (từ ' + wtbkVn_(from) + ')' }); }
  finally { lock.releaseLock(); }
  try { CacheService.getScriptCache().remove('wt_q'); } catch (e) {}
  return out;
}
/** botBook {key, op: status | dry | run | base | backfill [run=1, from]} — base = dựng lại và coi mọi dòng là gốc (không báo) */
function wtbkAction_(p) {
  const P = PropertiesService.getScriptProperties(), op = wtS_(p.op) || 'status';
  if (op === 'backfill') return wtbkBackfill_(p);
  if (op === 'notefix') return wtbkNoteFix_(p);
  if (op === 'price') return wtpAction_(p);   // MMH_WatchPrice.gs: bảng giá TB đang dùng + thử quy đổi
  if (op === 'dry') return Object.assign({ ok: true }, wtbkBuild_({ dry: true }));
  if (op === 'run' || op === 'base') { P.deleteProperty('WTBK_SIG'); return Object.assign({ ok: true }, wtbkBuild_({ base: op === 'base' })); }
  let url = null; try { url = JSON.parse(P.getProperty('WTBK_URL') || 'null'); } catch (e) {}
  return { ok: true, v: WTBK.VER, from: wtbkFrom_(), last: wtJson_(P.getProperty('WTBK_LAST'), null), url: url, base: P.getProperty('WTBK_BASE') || '' };
}
/** app (phiên email): link sổ + số dòng */
function wtbkApp_() {
  const P = PropertiesService.getScriptProperties();
  return { ok: true, v: WTBK.VER, from: wtbkFrom_(), last: wtJson_(P.getProperty('WTBK_LAST'), null), url: wtJson_(P.getProperty('WTBK_URL'), null) };
}

/** v1.3 — op=notefix [run=1]: thông báo "Thông tin thầu MANI" (RH_Notify, kind book) có dòng NPP dự thầu KHÔNG còn trong tab ② (ghép nhầm dòng lúc file
    Danh sách nhà thầu đang gộp) ⇒ bỏ dòng đó, viết lại tiêu đề; không còn dòng nào ⇒ xoá Id + người nhận (app / email / đẩy bỏ qua). Không run=1 = chỉ liệt kê.
    Bản gốc chép vào sheet ẩn _RH_Notify_book_fixed của Training Master. */
function wtbkNoteFix_(p) {
  const run = wtTrue_(p.run), days = +p.days || 30, cut = Date.now() - days * 864e5;
  const sh2 = wtbkTab_(wtbkBook_(), 'npp'), head = WTBK.HEAD.npp, iKey = head.length - 1, keys = {};
  if (sh2.getLastRow() > 1) sh2.getRange(2, iKey + 1, sh2.getLastRow() - 1, 1).getValues().forEach(function (r) { if (r[0]) keys[wtS_(r[0])] = 1; });
  const book = SpreadsheetApp.openById(WT.MASTER_ID), sh = book.getSheetByName('RH_Notify'), last = sh ? sh.getLastRow() : 0;
  if (last < 2) return { ok: true, n: 0 };
  const from = Math.max(2, last - 3000), V = sh.getRange(from, 1, last - from + 1, WT_NOTIFY_HDR.length).getValues();
  const RE = /^• (Hùng Vĩ|I-Care|Meci|S\.P\.I|Nam Dũng|Việt Thái) (TRÚNG|không trúng|dự thầu) · .* · (IB\d{8,12})(?: phần (PP\d+))?/;
  const out = [], backup = [];
  V.forEach(function (r, i) {
    if (wtS_(r[3]) !== 'Thông tin thầu MANI' || wtS_(r[4]) !== 'book' || !wtS_(r[0])) return;
    const at = r[1] instanceof Date ? r[1].getTime() : Date.parse(r[1]); if (at && at < cut) return;
    const lines = wtS_(r[6]).split('\n'), bad = [];
    const keep = lines.filter(function (l) { const m = RE.exec(l); if (!m) return true; const k = m[3] + '|' + (m[4] || '').toUpperCase() + '|' + m[1]; if (keys[k]) return true; bad.push(l); return false; });
    if (!bad.length) return;
    const left = keep.filter(function (l) { return /^• /.test(l); });
    out.push({ row: from + i, to: wtS_(r[2]), at: wtS_(r[1]), title: wtS_(r[5]), bad: bad.length, left: left.length, sample: bad.slice(0, 3) });
    if (!run) return;
    backup.push(r.slice());
    const c = { win: 0, npp: 0, open: 0 };
    left.forEach(function (l) { if (/^• Trúng thầu MANI/.test(l)) c.win++; else if (/^• Mời thầu/.test(l)) c.open++; else c.npp++; });
    const title = 'Thông tin thầu MANI: ' + [c.win ? c.win + ' mặt hàng MANI trúng' : '', c.npp ? c.npp + ' cập nhật NPP dự thầu' : '', c.open ? c.open + ' gói mời thầu có hàng MANI' : ''].filter(String).join(' · ');
    if (!left.length) { sh.getRange(from + i, 1).setValue(''); sh.getRange(from + i, 3).setValue(''); }
    else { sh.getRange(from + i, 6).setValue(title.slice(0, 300)); sh.getRange(from + i, 7).setValue(keep.join('\n').slice(0, 900)); }
  });
  if (run && backup.length) {
    let bk = book.getSheetByName('_RH_Notify_book_fixed');
    if (!bk) { bk = book.insertSheet('_RH_Notify_book_fixed'); bk.getRange(1, 1, 1, WT_NOTIFY_HDR.length).setValues([WT_NOTIFY_HDR]); try { bk.hideSheet(); } catch (e) {} }
    bk.getRange(bk.getLastRow() + 1, 1, backup.length, WT_NOTIFY_HDR.length).setValues(backup);
  }
  return { ok: true, run: run, rows: out.length, items: out.slice(0, 40), note: run ? 'Đã thu hồi các dòng ghép nhầm (bản gốc ở sheet ẩn _RH_Notify_book_fixed).' : 'Chỉ liệt kê — thêm run=1 để thu hồi.' };
}
