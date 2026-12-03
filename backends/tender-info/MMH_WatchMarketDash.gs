/* ════════════════════════════════════════════════════════════════════
   MMH_WatchMarketDash.gs v4.0 — 2 tab Dashboard (đầu file) của kho Thị trường thầu.
   v1.0–v3.0 (03/12/2026): 1 tab "Dashboard" (bộ lọc chuyên khoa → loại SP, kỳ; theo loại SP, đối thủ chính, phân khúc giá…).
   v4.0 (03/12/2026, người dùng: "tách 2 Dashboard: 1 thuần thị trường — thị phần các hãng, MANI sales, top bệnh viện trúng thầu theo SP;
     2 cơ hội tại địa bàn. Market size / value phải tính theo hiệu lực HĐ: trúng 20k chiếc / 24 tháng ⇒ 1 năm 10k"):
     · "Dashboard · Thị trường" (tab cũ "Dashboard" đổi tên — giữ gid / link cũ): đọc tab "Mặt hàng" — SL / năm, giá trị / năm, doanh số MMH / năm
       (bộ dựng kho v2.6 quy về 1 năm = × 12 ÷ max(12, thời gian thực hiện)), hãng chuẩn hoá ("Hãng (chuẩn hoá)" + "Nguồn tên hãng").
       Phần (v4.1): 1 Quy mô theo loại SP (+ bên phải biểu đồ quy mô thị trường · doanh số MMH theo tháng) · 2 Cấu trúc gói · 3 Thị phần theo hãng (+ biểu đồ tròn; chưa rõ hãng ⇒ tên nhà thầu) · 4 Thị phần theo nhà thầu (+ biểu đồ) · 5 Thị phần theo chủ đầu tư (+ biểu đồ top 10) · 6 Phân khúc giá · 7 Doanh số MMH theo tháng (bảng) · 8 Top tỉnh. Bỏ bảng Đối thủ chính.
     · "Dashboard · Cơ hội": đọc tab "Bệnh viện × sản phẩm" (nhu cầu / năm đã quy theo hiệu lực) + "Doanh số theo tháng".
       Phần: 1 Nhóm khách hàng · 2 Cơ hội theo loại SP · 3 Hợp đồng hãng khác sắp hết · 4 Doanh số MMH theo tháng · 5 Top tỉnh · 6 Danh sách ưu tiên.
   KHÔNG ghi số cứng: mọi ô số = ARRAYFORMULA(LET(điều kiện ô chọn, FILTER…)) ⇒ đổi ô chọn là số đổi ngay. Dựng lại: botMarket {op:'dash'} (bộ dựng kho gọi cuối mỗi lượt;
   giữ lựa chọn đang có). Danh sách chọn ở tab ẩn "_DashListM" / "_DashListC".
   ════════════════════════════════════════════════════════════════════ */
const WMD = {
  VER: '4.1', LEGACY: 'Dashboard', FAC: 'Bệnh viện × sản phẩm', ITEMS: 'Mặt hàng', REV: 'Doanh số theo tháng', INFO: 'Cách đọc',
  TITLE: 'Thị trường thầu · MMH (tổng hợp tự động)',
  ALL: 'Tất cả', PGRP: 'Theo ô LOẠI SẢN PHẨM',
  PER: ['12 tháng qua', 'Lũy kế FY', 'Cả năm FY', 'Quý', 'Tháng', 'Tất cả'],
  ST: [['A', 'Đang cung cấp (MANI trúng, HĐ còn hiệu lực)', 'Đang cung cấp'], ['M', 'Đang mời thầu – có sản phẩm này', 'Đang mời thầu'], ['B', 'NPP của MMH đang dự thầu – chờ kết quả', 'NPP đang dự'],
    ['K', 'Có kế hoạch LCNT / TBMT mới – chưa rõ danh mục', 'Có KH / TBMT mới'], ['C', 'Đã ra thầu – NPP của MMH trượt', 'NPP trượt'], ['D', 'Đã ra thầu – NPP của MMH không dự', 'NPP không dự'],
    ['E', 'Chưa ra thầu (hợp đồng gói gần nhất đã hết)', 'Chưa ra thầu (HĐ đã hết)']],
  SPECS: ['Nha khoa', 'Nhãn khoa', 'Ngoại khoa'],
  C: { navy: '#35506B', blue: '#5B87B8', ink: '#3A4A5A', gray: '#7F8C9A', gray2: '#6E8095', border: '#DDE3EA', head: '#F3F5F8', cream: '#FFF6D9', creamLine: '#EFCB4A',
    pos: '#4F8F6C', neg: '#B26B7A', mark: '#B9C3CE', hi1: '#FAEDF0', hi2: '#FFF4E5', sel: '#FFF6D9', link: '#1155CC' },
  FONT: 'Lexend',
  W: [14, 44, 270, 104, 104, 132, 104, 132, 104, 132, 104, 104, 104, 104, 14],   // A..O
  // ô chọn hàng 6: [ô, số cột gộp, nhãn, cột danh sách ở tab ẩn | null (danh sách cố định)]
  M: { name: 'Dashboard · Thị trường', list: '_DashListM', title: 'THỊ TRƯỜNG THẦU  ·  THỊ PHẦN · QUY MÔ · MANI',
    // v4.1: A..O bảng · P khoảng trống · Q..Y khu biểu đồ · Z trống · AA..AJ dữ liệu biểu đồ (ẩn)
    W: [14, 44, 270, 104, 104, 132, 104, 132, 104, 132, 104, 104, 104, 104, 14, 20, 100, 100, 100, 100, 100, 100, 100, 100, 100, 14, 110, 90, 90, 90, 110, 90, 90, 90, 90, 90], CHART_COL: 17, DATA_COL: 27,
    F: { spec: ['C6', 1, 'CHUYÊN KHOA', 'A'], grp: ['D6', 2, 'LOẠI SẢN PHẨM', 'B'], reg: ['F6', 1, 'MIỀN', 'C'], prov: ['G6', 2, 'TỈNH THÀNH', 'E'],
      per: ['I6', 1, 'KỲ (ngày phê duyệt)', null], fy: ['J6', 1, 'FY', null], det: ['K6', 1, 'QUÝ / THÁNG', 'H'] } },
  O: { name: 'Dashboard · Cơ hội', list: '_DashListC', title: 'CƠ HỘI TẠI ĐỊA BÀN  ·  NHÓM KHÁCH HÀNG · ƯU TIÊN',
    F: { spec: ['C6', 1, 'CHUYÊN KHOA', 'A'], grp: ['D6', 2, 'LOẠI SẢN PHẨM', 'B'], reg: ['F6', 1, 'MIỀN', 'C'], pic: ['G6', 1, 'PIC', 'D'], prov: ['H6', 1, 'TỈNH THÀNH', 'E'],
      st: ['I6', 2, 'NHÓM KHÁCH HÀNG', 'F'], pr: ['K6', 1, 'MỨC ƯU TIÊN', 'G'], fy: ['L6', 1, 'FY (doanh số)', null] } }
};

function wmdCol_(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function wmdQ_(name) { return "'" + String(name).replace(/'/g, "''") + "'"; }
function wmdFy_(d) { return (d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1) - 1958; }

function wmdBuild_(p) {
  const book = wtmkBook_(wtS_(p && p.book) || 'surg');
  try { if (book.getName() !== WMD.TITLE) book.rename(WMD.TITLE); } catch (e) {}
  const fac = book.getSheetByName(WMD.FAC), items = book.getSheetByName(WMD.ITEMS), rev = book.getSheetByName(WMD.REV);
  if (!fac || fac.getLastColumn() < 5) return { ok: false, error: 'Chưa có tab "' + WMD.FAC + '" — chạy bộ dựng kho trước' };
  // tab cũ "Dashboard" ⇒ đổi tên thành Dashboard · Thị trường (giữ gid ⇒ link cũ vẫn mở)
  const old = book.getSheetByName(WMD.LEGACY);
  if (old && !book.getSheetByName(WMD.M.name)) old.setName(WMD.M.name);
  const oldL = book.getSheetByName('_DashList'); if (oldL) try { book.deleteSheet(oldL); } catch (e) {}
  const out = {};
  const m = wmdTab_(book, 'M', fac, items, rev); out.market = m;
  const o = wmdTab_(book, 'O', fac, items, rev); out.opp = o;
  const shM = book.getSheetByName(WMD.M.name), shO = book.getSheetByName(WMD.O.name);
  if (shM) { book.setActiveSheet(shM); book.moveActiveSheet(1); }
  if (shO) { book.setActiveSheet(shO); book.moveActiveSheet(2); }
  if (shM) book.setActiveSheet(shM);
  PropertiesService.getScriptProperties().setProperty('WMD_LAST', JSON.stringify({ at: wtNow_(), v: WMD.VER }));
  return { ok: !!(m.ok && o.ok), v: WMD.VER, url: m.url, urlOpp: o.url, error: [m.error, o.error].filter(Boolean).join(' · ') || undefined, market: m, opp: o };
}

/* dựng 1 tab: kind 'M' (thị trường) | 'O' (cơ hội) */
function wmdTab_(book, kind, fac, items, rev) {
  const T = WMD[kind], C = WMD.C;
  const head = function (sh) { return sh ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(wtS_) : []; };
  const HF = head(fac), HI = head(items), HR = head(rev), miss = [];
  const col = function (H, sh, name) {
    const i = H.indexOf(name);
    if (i < 0) { miss.push((sh ? sh.getName() : '?') + ' ▸ ' + name); return '""'; }
    const c = wmdCol_(i); return wmdQ_(sh.getName()) + '!$' + c + '$2:$' + c;
  };
  const F = function (n) { return col(HF, fac, n); }, I = function (n) { return col(HI, items, n); }, R = function (n) { return col(HR, rev, n); };
  const fv = function (k) { const mm = /^([A-Z]+)(\d+)$/.exec(T.F[k][0]); return '$' + mm[1] + '$' + mm[2]; };
  const eq = function (k, rng) { return '((' + fv(k) + '="' + WMD.ALL + '")+(' + rng + '=' + fv(k) + '))'; };
  const has = function (k, rng) { return '((' + fv(k) + '="' + WMD.ALL + '")+ISNUMBER(SEARCH(' + fv(k) + ',' + rng + ')))'; };
  const ONE = '(' + fv('grp') + '<>"' + WMD.ALL + '")';
  const fBV = F('Bệnh viện'), fSpec = F('Chuyên khoa'), fGrp = F('Nhóm sản phẩm'), fReg = F('Miền'), fPic = F('PIC phụ trách'), fProv = F('Tỉnh thành');
  const rMon = R('Tháng'), rFy = R('FY'), rSpec = R('Chuyên khoa'), rGrp = R('Nhóm sản phẩm'), rSure = R('Chắc chắn — hàng MANI đang cung cấp (USD)'), rBid = R('Nếu trúng — NPP của MMH đang dự (USD)'),
    rOpp = R('Cơ hội — SL hãng khác hết hợp đồng (cái · sợi / tháng)');
  const CR = '(' + rFy + '=' + fv('fy') + ')*' + eq('spec', rSpec) + '*' + eq('grp', rGrp);
  let X = {};
  if (kind === 'M') {
    X = { iSpec: I('Chuyên khoa'), iGrp: I('Nhóm sản phẩm'), iReg: I('Miền'), iProv: I('Tỉnh thành'), iDay: I('Ngày phê duyệt / quyết định'), iMani: I('Hàng MANI?'), iWin: I('Nhà thầu trúng'),
      iNpp: I('NPP của MMH'), iQty: I('Số lượng (cái / sợi)'), iName: I('Danh mục hàng hóa'), iBV: I('Bệnh viện (tên mới nhất)'), iTb: I('Số TBMT'), iConv: I('Quy đổi'), iEnd: I('Hiệu lực đến'),
      iPpc: I('Đơn giá / cái · sợi (VND)'), iBs: I('Hãng (chuẩn hoá)'), iBsrc: I('Nguồn tên hãng'), iQy: I('SL / năm (theo hiệu lực HĐ)'), iVy: I('Giá trị / năm (USD)'), iRy: I('Doanh số MMH / năm (USD)'), iSt: I('Cấu trúc gói'), iLp: I('Phần của mặt hàng') };
  } else {
    X = { fPr: F('Mức độ ưu tiên'), fCode: F('Mã nhóm'), fNeed: F('Nhu cầu ước tính / năm (cái · sợi)'), fOther: F('Phần hãng khác đang giữ / năm (cơ hội tăng thêm)'),
      fRev: F('Doanh số MMH đang có (USD / năm)'), fHold: F('Hãng đang giữ (gói gần nhất)'), fLeft: F('Còn (tháng)'), fDo: F('Hành động đề xuất'), fSt: F('Nhóm khách hàng'), fEnd: F('Hiệu lực đến (sớm nhất)') };
  }
  if (miss.length) return { ok: false, error: T.name + ': thiếu cột (chạy lại bộ dựng kho bản mới, mode run): ' + miss.join(' · ') };

  // ── tab + giữ lựa chọn cũ
  let sh = book.getSheetByName(T.name);
  const keep = {};
  const POS = kind + ':' + Object.keys(T.F).map(function (k) { return T.F[k][0]; }).join(',');
  if (sh && wtS_(sh.getRange('A1').getNote()) === POS) Object.keys(T.F).forEach(function (k) { const v = wtS_(sh.getRange(T.F[k][0]).getValue()); if (v) keep[k] = v; });
  if (sh && kind === 'M' && !Object.keys(keep).length) {   // tab cũ v3.0 (bộ lọc khác vị trí) ⇒ giữ chuyên khoa + loại SP
    const a = wtS_(sh.getRange('C6').getValue()), b = wtS_(sh.getRange('D6').getValue()); if (a) keep.spec = a; if (b) keep.grp = b;
  }
  let keepP = '';
  if (sh) { const pm = /^PGRP \$([A-Z]+)\$(\d+)$/.exec(wtS_(sh.getRange('A2').getNote())); if (pm) keepP = wtS_(sh.getRange(pm[1] + pm[2]).getValue()); }
  const fyNow = wmdFy_(new Date()), fyList = [fyNow - 3, fyNow - 2, fyNow - 1, fyNow, fyNow + 1].map(function (n) { return 'FY' + n; });
  if (!sh) sh = book.insertSheet(T.name);

  // ── danh sách chọn (tab ẩn): A chuyên khoa · B loại SP (theo chuyên khoa đang chọn) · C miền · D PIC · E tỉnh · F nhóm KH · G mức ưu tiên · H quý / tháng · I kỳ · J loại SP xem giá · K1 loại xem giá
  let L = book.getSheetByName(T.list); if (!L) L = book.insertSheet(T.list);
  L.clear();
  const D = wmdQ_(T.name) + '!', LQ = wmdQ_(T.list) + '!';
  const srcGrp = kind === 'M' ? X.iGrp : fGrp, srcSpec = kind === 'M' ? X.iSpec : fSpec;
  const ul = function (rng) { return '={"' + WMD.ALL + '";IFERROR(SORT(UNIQUE(FILTER(' + rng + ',LEN(' + rng + ')>0))),"")}'; };
  L.getRange(1, 1, WMD.SPECS.length + 1, 1).setValues([[WMD.ALL]].concat(WMD.SPECS.map(function (s) { return [s]; })));
  L.getRange(1, 2).setFormula('={"' + WMD.ALL + '";IFERROR(SORT(UNIQUE(FILTER(' + srcGrp + ',LEN(' + srcGrp + ')>0,(' + D + fv('spec') + '="' + WMD.ALL + '")+(' + srcSpec + '=' + D + fv('spec') + ')))),"")}');
  L.getRange(1, 3).setFormula(ul(kind === 'M' ? X.iReg : fReg)); L.getRange(1, 4).setFormula(ul(fPic)); L.getRange(1, 5).setFormula(ul(kind === 'M' ? X.iProv : fProv));
  if (kind === 'O') { L.getRange(1, 7).setFormula(ul(X.fPr)); L.getRange(1, 6, WMD.ST.length + 1, 1).setValues([[WMD.ALL]].concat(WMD.ST.map(function (s) { return [s[1]]; }))); }
  let per = '"cả kỳ"', perRange = '""', CP = '1';
  if (kind === 'M') {
    const k = D + fv('per'), fyC = D + fv('fy'), det = D + fv('det'), fs = 'IFERROR(DATE(VALUE(MID(' + fyC + ',3,4))+1958,9,1),DATE(YEAR(TODAY())-(MONTH(TODAY())<9),9,1))';
    L.getRange(1, 8).setFormula('=IF(' + k + '="Quý",{"Q1";"Q2";"Q3";"Q4"},IF(' + k + '="Tháng",ARRAYFORMULA(TEXT(EDATE(' + fs + ',SEQUENCE(12,1,0)),"MM/yyyy")),{"—"}))');
    const qNow = 'IF(AND(TODAY()>=' + fs + ',TODAY()<EDATE(' + fs + ',12)),INT(DATEDIF(' + fs + ',TODAY(),"M")/3)+1,1)';
    const q = 'IFERROR(VALUE(MID(' + det + ',2,1)),' + qNow + ')';
    const mS = 'IFERROR(DATE(VALUE(RIGHT(' + det + ',4)),VALUE(LEFT(' + det + ',2)),1),IF(AND(TODAY()>=' + fs + ',TODAY()<EDATE(' + fs + ',12)),DATE(YEAR(TODAY()),MONTH(TODAY()),1),' + fs + '))';
    const from = 'SWITCH(' + k + ',"Lũy kế FY",' + fs + ',"Cả năm FY",' + fs + ',"Quý",EDATE(' + fs + ',3*(' + q + '-1)),"Tháng",' + mS + ',"' + WMD.ALL + '",DATE(2000,1,1),EDATE(TODAY(),-12)+1)';
    const to = 'SWITCH(' + k + ',"Lũy kế FY",MIN(TODAY()+1,EDATE(' + fs + ',12)),"Cả năm FY",EDATE(' + fs + ',12),"Quý",EDATE(' + fs + ',3*' + q + '),"Tháng",EDATE(' + mS + ',1),"' + WMD.ALL + '",DATE(2100,1,1),TODAY()+1)';
    L.getRange('I1').setFormula('=' + from).setNumberFormat('dd/MM/yyyy');
    L.getRange('I2').setFormula('=' + to).setNumberFormat('dd/MM/yyyy');
    L.getRange('I3').setFormula('=SWITCH(' + k + ',"Lũy kế FY","lũy kế "&' + fyC + ',"Cả năm FY","cả năm "&' + fyC + ',"Quý","Q"&' + q + '&" "&' + fyC + ',"Tháng",TEXT(' + mS + ',"MM/yyyy"),"' + WMD.ALL + '","toàn bộ dữ liệu","12 tháng qua")');
    L.getRange('I4').setFormula('=IF(' + k + '="' + WMD.ALL + '","",TEXT(I1,"dd/MM/yyyy")&" – "&TEXT(I2-1,"dd/MM/yyyy"))');
    L.getRange(1, 10).setFormula('={"' + WMD.PGRP + '";IFERROR(SORT(UNIQUE(FILTER(' + X.iGrp + ',LEN(' + X.iGrp + ')>0,(' + D + fv('spec') + '="' + WMD.ALL + '")+(' + X.iSpec + '=' + D + fv('spec') + ')))),"")}');
    per = LQ + '$I$3'; perRange = LQ + '$I$4';
    const iD = 'IF(ISNUMBER(' + X.iDay + '),' + X.iDay + ',IFERROR(DATEVALUE(' + X.iDay + '),0))';
    CP = '(' + iD + '>=' + LQ + '$I$1)*(' + iD + '<' + LQ + '$I$2)';
  }
  L.hideSheet();

  // ── khung tab
  try { if (sh.getFilter()) sh.getFilter().remove(); } catch (e) {}
  sh.clear(); sh.clearConditionalFormatRules(); sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearNote();
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart().setDataValidation(null);
  const Wd = T.W || WMD.W, NC = Wd.length;
  sh.getCharts().forEach(function (ch) { sh.removeChart(ch); });
  try { sh.showColumns(1, sh.getMaxColumns()); } catch (e) {}
  if (sh.getMaxColumns() < NC) sh.insertColumnsAfter(sh.getMaxColumns(), NC - sh.getMaxColumns());
  if (sh.getMaxColumns() > NC) sh.deleteColumns(NC + 1, sh.getMaxColumns() - NC);
  if (sh.getMaxRows() < 260) sh.insertRowsAfter(sh.getMaxRows(), 260 - sh.getMaxRows());
  sh.setHiddenGridlines(true);
  for (let r = 1; r <= sh.getMaxRows(); r += 100) sh.setRowHeights(r, Math.min(100, sh.getMaxRows() - r + 1), 21);
  sh.getRange(1, 1, sh.getMaxRows(), NC).setFontFamily(WMD.FONT).setFontSize(10).setFontColor(C.ink).setVerticalAlignment('middle').setWrap(false).setBackground(null).setFontWeight('normal').setFontStyle('normal').setBorder(false, false, false, false, false, false);
  Wd.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  sh.getRange('A1').setValue('MMH_MKDASH v' + WMD.VER + ' · dựng bằng script — chỉ sửa các ô nền kem').setFontSize(7).setFontColor(C.mark).setNote(POS);
  sh.getRange('B2').setValue(T.title).setFontSize(18).setFontWeight('bold').setFontColor(C.navy);
  sh.setRowHeight(2, 32);
  const other = kind === 'M' ? WMD.O.name : WMD.M.name, otherSh = book.getSheetByName(other);
  sh.getRange('B3').setFormula('=' + fv('spec') + '&"  ·  "&' + fv('grp') + (kind === 'M' ? '&"  ·  Kỳ: "&' + per + '&IF(LEN(' + perRange + '),"  ("&' + perRange + '&")","")' : '') +
    '&"  ·  Doanh số: "&' + fv('fy') + '&"  ·  SL cái · sợi, tiền USD (tỷ giá 26.000)"&IFERROR("  ·  dữ liệu "&REGEXEXTRACT(INDEX(' + wmdQ_(WMD.INFO) + '!B:B,2),"Lần này: ([^·]+)"),"")')
    .setFontSize(11).setFontColor(C.blue);
  if (otherSh) sh.getRange('L2').setFormula('=HYPERLINK("#gid=' + otherSh.getSheetId() + '","↗ ' + (kind === 'M' ? 'Dashboard · Cơ hội' : 'Dashboard · Thị trường') + '")').setFontSize(10).setFontColor(C.link).setFontLine('underline');

  const defs = { spec: 'Nhãn khoa', grp: 'Dao nhãn khoa', per: '12 tháng qua', fy: 'FY' + fyNow, det: '—' };
  Object.keys(T.F).forEach(function (k) {
    const f = T.F[k], cell = sh.getRange(f[0]), r0 = cell.getRow(), c0 = cell.getColumn();
    const lab = sh.getRange(r0 - 1, c0, 1, f[1]), box = sh.getRange(r0, c0, 1, f[1]);
    if (f[1] > 1) { lab.merge(); box.merge(); }
    lab.setValue(f[2] + '  ▾').setFontSize(9).setFontWeight('bold').setFontColor(C.gray);
    const rule = f[3] ? SpreadsheetApp.newDataValidation().requireValueInRange(L.getRange(f[3] + '1:' + f[3] + '400'), true).setAllowInvalid(true).build()
      : SpreadsheetApp.newDataValidation().requireValueInList(k === 'per' ? WMD.PER : fyList, true).setAllowInvalid(false).build();
    box.setDataValidation(rule).setBackground(C.cream).setFontSize(12).setFontWeight('bold').setFontColor(C.navy)
      .setBorder(null, null, true, null, null, null, C.creamLine, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
    cell.setValue(keep[k] || defs[k] || WMD.ALL);
  });
  sh.setRowHeight(6, 26);
  sh.getRange('B7').setValue(kind === 'M'
    ? '▸ Ô nền kem là ô chọn (bấm ▾). Quy mô / thị phần tính theo SL và giá trị QUY VỀ 1 NĂM theo hiệu lực hợp đồng (trúng 20.000 cái / HĐ 24 tháng ⇒ 10.000 cái / năm; HĐ ≤ 12 tháng hoặc chưa rõ ⇒ tính 1 năm). Kỳ lọc theo ngày phê duyệt kết quả. Thị phần hãng / nhà thầu chỉ tính khi đã chọn 1 loại SP.'
    : '▸ Ô nền kem là ô chọn (bấm ▾). Mỗi bệnh viện × loại SP thuộc đúng 1 nhóm khách hàng; nhu cầu / năm đã quy theo hiệu lực hợp đồng. Doanh số theo tháng: ô FY.')
    .setFontSize(9).setFontStyle('italic').setFontColor(C.gray2);
  sh.getRange('B4').setFormula('=IF(AND(' + fv('grp') + '<>"' + WMD.ALL + '",' + fv('spec') + '<>"' + WMD.ALL + '",COUNTIFS(' + srcGrp + ',' + fv('grp') + ',' + srcSpec + ',' + fv('spec') + ')=0),' +
    '"⚠ Loại sản phẩm đang chọn không thuộc chuyên khoa "&' + fv('spec') + '&" — chọn lại ô LOẠI SẢN PHẨM","")').setFontColor(C.neg).setFontSize(9).setFontWeight('bold');
  sh.setFrozenRows(8);

  // ── công cụ dựng chung
  const S = { sh: sh, L: L, row: 10, go: [], totRule: [], zebra: [], cf: [], NC: NC, W13: 13 };
  const section = function (no, title, short) {
    sh.getRange(S.row, 2).setValue(no).setBackground(C.blue).setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12).setHorizontalAlignment('center');
    if (/^=/.test(title)) sh.getRange(S.row, 3).setFormula(title); else sh.getRange(S.row, 3).setValue(title);
    sh.getRange(S.row, 3).setFontWeight('bold').setFontSize(13).setFontColor(C.navy);
    sh.getRange(S.row, 2, 1, 13).setBorder(null, null, true, null, null, null, C.blue, SpreadsheetApp.BorderStyle.SOLID);
    sh.setRowHeight(S.row, 26); S.go.push([no, S.row, short]); S.row += 1;
  };
  const hdr = function (labels) {
    while (labels.length < 13) labels.push('');
    sh.getRange(S.row, 2, 1, 13).setValues([labels]).setBackground(C.head).setFontWeight('bold').setFontSize(9).setFontColor(C.navy).setHorizontalAlignment('right').setWrap(true)
      .setBorder(null, null, true, null, null, null, C.blue, SpreadsheetApp.BorderStyle.SOLID);
    sh.getRange(S.row, 2).setHorizontalAlignment('center').setFontColor(C.blue);
    sh.getRange(S.row, 3).setHorizontalAlignment('left');
    sh.setRowHeight(S.row, 34); S.row += 1;
  };
  const blk = function (r0, n) { sh.getRange(r0, 2, n, 1).setFontColor(C.blue).setFontWeight('bold').setHorizontalAlignment('center').setNumberFormat('0'); S.zebra.push([r0, n]); };
  const body = function (r0, n) { sh.getRange(r0, 2, n, 13).setBorder(null, null, true, null, null, true, C.border, SpreadsheetApp.BorderStyle.SOLID);
    sh.getRange(r0, 2, n, 1).setFontColor(C.blue).setFontWeight('bold').setHorizontalAlignment('center').setNumberFormat('0'); };
  const total = function (r) { sh.getRange(r, 2, 1, 13).setBackground(C.head).setFontWeight('bold').setFontColor(C.navy); };
  const nf = function (r, c, h, w, f) { sh.getRange(r, c, h, w).setNumberFormat(f); };
  const note = function (r, text) { sh.getRange(r, 3).setValue(text).setFontSize(8).setFontStyle('italic').setFontColor(C.gray2); };
  const cards = function (list) {   // [nhãn, công thức, định dạng, công thức dòng phụ, màu]
    const cells = [[3, 1], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 1]];
    list.forEach(function (cd, i) {
      const c = cells[i][0], w = cells[i][1], row = S.row;
      if (w > 1) for (let j = 0; j < 3; j++) sh.getRange(row + j, c, 1, w).merge();
      sh.getRange(row, c).setValue(cd[0]).setFontSize(8).setFontWeight('bold').setFontColor(C.gray).setHorizontalAlignment('center');
      sh.getRange(row + 1, c).setFormula(cd[1]).setNumberFormat(cd[2]).setFontSize(17).setFontWeight('bold').setFontColor(cd[4]).setHorizontalAlignment('center');
      sh.getRange(row + 2, c).setFormula(cd[3]).setFontSize(9).setFontColor(C.gray2).setHorizontalAlignment('center');
      sh.getRange(row, c, 3, w).setBackground('#FFFFFF').setBorder(true, true, true, true, null, null, C.border, SpreadsheetApp.BorderStyle.SOLID);
    });
    sh.setRowHeight(S.row + 1, 30); S.row += 4;
  };
  const ctx = { T: T, F: F, I: I, X: X, fv: fv, eq: eq, has: has, ONE: ONE, per: per, CP: CP, CR: CR, D: D, LQ: LQ, keepP: keepP,
    fBV: fBV, fSpec: fSpec, fGrp: fGrp, fReg: fReg, fPic: fPic, fProv: fProv, rMon: rMon, rSure: rSure, rBid: rBid, rOpp: rOpp,
    section: section, hdr: hdr, blk: blk, body: body, total: total, nf: nf, note: note, cards: cards, S: S };
  if (kind === 'M') wmdMarket_(ctx); else wmdOpp_(ctx);

  // dòng "Đi tới"
  const gid = sh.getSheetId();
  sh.getRange(8, 2).setValue('Đi tới:').setFontSize(9).setFontColor(C.gray2).setHorizontalAlignment('right');
  sh.getRange(8, 3, 1, S.go.length).setFormulas([S.go.map(function (g) { return '=HYPERLINK("#gid=' + gid + '&range=B' + g[1] + '","' + g[0] + ' ' + g[2] + '")'; })])
    .setFontSize(9).setFontColor(C.link).setFontLine('underline');
  sh.getRange(S.row, 2).setValue('✓ Cách tính: tab "' + WMD.INFO + '". Dashboard chỉ đọc các tab dữ liệu — không sửa số ở đây.').setFontSize(9).setFontStyle('italic').setFontColor(C.gray2);
  if (sh.getMaxRows() > S.row + 3) sh.deleteRows(S.row + 4, sh.getMaxRows() - S.row - 3);
  if (T.DATA_COL) try { sh.hideColumns(T.DATA_COL, NC - T.DATA_COL + 1); } catch (e) {}
  // định dạng có điều kiện chung: dòng Tổng / Cộng, dòng "Các … khác", sọc
  const rng = function (r, c, h, w) { return sh.getRange(r, c, h, w); };
  const rules = [];
  S.totRule.forEach(function (t) {
    rules.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=OR($C' + t[0] + '="Tổng",$C' + t[0] + '="Tổng thị trường",LEFT($C' + t[0] + ',5)="Cộng ")')
      .setBackground(C.head).setBold(true).setFontColor(C.navy).setRanges([rng(t[0], 2, t[1], 13)]).build());
    rules.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEFT($C' + t[0] + ',4)="Các "').setItalic(true).setFontColor(C.gray2).setRanges([rng(t[0], 2, t[1], 13)]).build());
  });
  S.zebra.forEach(function (t) { rules.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(ISNUMBER($B' + t[0] + '),ISEVEN($B' + t[0] + '))').setBackground('#FAFBFD').setRanges([rng(t[0], 2, t[1], 13)]).build()); });
  sh.setConditionalFormatRules(S.cf.map(function (f) { return f(rng); }).concat(rules));
  (S.charts || []).forEach(function (f) { try { f(); } catch (e) { S.chartErr = (S.chartErr || '') + e.message + ' '; } });
  return { ok: true, url: book.getUrl() + '#gid=' + gid, rows: S.row, filters: keep, charts: (S.charts || []).length, chartErr: S.chartErr };
}

/* ═════════ DASHBOARD · THỊ TRƯỜNG ═════════ */
function wmdMarket_(c) {
  const X = c.X, S = c.S, sh = S.sh, C = WMD.C, fv = c.fv, eq = c.eq, per = c.per, T = c.T;
  const CI = '(LEN(' + X.iName + ')>0)*' + eq('spec', X.iSpec) + '*' + eq('grp', X.iGrp) + '*' + eq('reg', X.iReg) + '*' + eq('prov', X.iProv) + '*' + c.CP;
  const CI3 = CI.replace(eq('grp', X.iGrp) + '*', '');   // mọi loại của chuyên khoa đang chọn
  const nrm = function (x) { return 'TRIM(REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(UPPER(' + x + '),"\\s*[/(].*$",""),"^(CÔNG TY|CTY)\\s*(TNHH|CỔ PHẦN|CP)?\\s*",""),' +
    '"([,.]?\\s*(CO\\.?,? ?LTD|INC|LTD|LLC|LIMITED|CORP|CORPORATION|PVT\\.? LTD|PRIVATE LIMITED|CO))?[,.\\s]*$",""),"^CHỈ PHẪU THUẬT ",""))'; };
  // v4.1 (người dùng: "hãng nếu không có thì phải nêu tên nhà thầu"): chưa rõ hãng ⇒ "Chưa rõ hãng · <nhà thầu trúng>"
  const UNK = 'Chưa rõ hãng';
  const lbBrand = 'IF(' + X.iMani + '="MANI","MANI",IF((LEN(' + X.iBs + ')=0)+(' + X.iBs + '="(Không rõ hãng)"),"' + UNK + ' · "&IF(LEN(' + X.iWin + ')=0,"không ghi nhà thầu",' + nrm(X.iWin) + '),' + X.iBs + '))';
  const known = function (b) { return '(LEFT(' + b + ',' + UNK.length + ')<>"' + UNK + '")'; };
  const lbWin = 'IF(LEN(' + X.iNpp + ')>0,UPPER(' + X.iNpp + ')&" · NPP CỦA MMH",IF(LEN(' + X.iWin + ')=0,"(KHÔNG GHI)",' + nrm(X.iWin) + '))';
  const pick = '"Chọn 1 loại sản phẩm ở ô LOẠI SẢN PHẨM (hàng 6) — mỗi loại có đơn vị và đối thủ khác nhau."';
  const lt = function (b) { return '=IFERROR(ARRAYFORMULA(LET(m,' + CI + ',' + b + ')),0)'; };
  // khu biểu đồ bên phải (cột Q..Y) + dữ liệu biểu đồ ở cột ẩn AA.. (không lẫn dòng Tổng)
  const PAL = ['#5B87B8', '#4F8F6C', '#B26B7A', '#E0A84F', '#8C7BB8', '#6FAFB8', '#C98F6B', '#9AA9B8', '#D4B06A', '#7F8C9A', '#A3C4A8', '#CFA0AE', '#B9C3CE'];
  const charts = [];
  const data = function (row, colOff, head, formula, nRows) {   // khối dữ liệu biểu đồ: dòng tiêu đề + công thức spill
    const c0 = T.DATA_COL + colOff;
    sh.getRange(row, c0, 1, head.length).setValues([head]).setFontSize(8).setFontColor(C.mark);
    sh.getRange(row + 1, c0).setFormula(formula);
    return sh.getRange(row, c0, nRows + 1, head.length);
  };
  const chart = function (type, rng, row, colOff, w, h, title, opt) {
    charts.push(function () {
      let b = sh.newChart().setChartType(type).addRange(rng).setPosition(row, T.CHART_COL + (colOff || 0), 0, 0)
        .setHiddenDimensionStrategy(SpreadsheetApp.ChartHiddenDimensionStrategy.SHOW_BOTH).setNumHeaders(1)
        .setOption('title', title).setOption('width', w).setOption('height', h).setOption('colors', PAL)
        .setOption('titleTextStyle', { color: C.navy, fontSize: 12, bold: true }).setOption('legend', { position: 'right', textStyle: { fontSize: 9 } })
        .setOption('backgroundColor', '#FFFFFF').setOption('fontName', WMD.FONT);
      Object.keys(opt || {}).forEach(function (k) { b = b.setOption(k, opt[k]); });
      sh.insertChart(b.build());
    });
  };
  const sumQ = function (cond) { return 'IFERROR(SUM(FILTER(q,' + cond + ')),0)'; };

  // THẺ SỐ
  c.cards([
    ['QUY MÔ / NĂM (SL)', '=IF(NOT(' + c.ONE + '),"—",IFERROR(ARRAYFORMULA(SUM(FILTER(' + X.iQy + ',' + CI + '))),0))', '#,##0', '=IF(' + c.ONE + ',"cái · sợi / năm · "&' + per + ',"chọn 1 loại sản phẩm")', C.navy],
    ['GIÁ TRỊ THỊ TRƯỜNG / NĂM', lt('IFERROR(SUM(FILTER(' + X.iVy + ',m)),0)'), '#,##0', '="USD / năm (giá trúng)"', C.navy],
    ['THỊ PHẦN MANI', '=IF(NOT(' + c.ONE + '),"—",IFERROR(ARRAYFORMULA(LET(m,' + CI + ',q,FILTER(' + X.iQy + ',m),mn,FILTER(' + X.iMani + ',m),IFERROR(SUM(FILTER(q,mn="MANI")),0)/SUM(q))),0))', '0.0%',
      '=IF(' + c.ONE + ',"theo SL / năm","chọn 1 loại sản phẩm")', C.pos],
    ['DOANH SỐ MMH / NĂM', lt('IFERROR(SUM(FILTER(' + X.iRy + ',m)),0)'), '#,##0', '="USD / năm (MANI trúng, giá MMH → NPP)"', C.pos],
    ['BỆNH VIỆN CÓ KẾT QUẢ', lt('IFERROR(ROWS(UNIQUE(FILTER(' + X.iBV + ',m))),0)'), '#,##0', '="trong kỳ"', C.navy],
    ['SỐ GÓI THẦU', lt('IFERROR(ROWS(UNIQUE(FILTER(' + X.iTb + ',m))),0)'), '#,##0', '="có kết quả trong kỳ"', C.navy],
    ['SỐ HÃNG', '=IF(NOT(' + c.ONE + '),"—",IFERROR(ARRAYFORMULA(LET(m,' + CI + ',b,FILTER(' + lbBrand + ',m),ROWS(UNIQUE(FILTER(b,' + known('b') + '))))),0))', '#,##0', '="đã biết hãng, trong kỳ"', C.navy]]);

  // 1. QUY MÔ THEO LOẠI SẢN PHẨM  (+ bên phải: biểu đồ quy mô thị trường · doanh số MMH theo tháng)
  const NG = 13;
  c.section('1', '="QUY MÔ THỊ TRƯỜNG THEO LOẠI SẢN PHẨM  ·  "&' + fv('spec') + '&"  ·  "&' + per + '&"  ·  quy về 1 năm"', 'Theo loại SP');
  const r1h = S.row - 1;
  c.hdr(['#', 'Loại sản phẩm', 'Số bệnh viện', 'Số gói', 'SL / năm', 'Giá trị / năm (USD)', 'MANI SL / năm', 'Thị phần MANI', 'Doanh số MMH / năm (USD)', 'Hãng dẫn đầu', 'Thị phần', 'Chưa rõ hãng', '']);
  const r1 = S.row;
  sh.getRange(r1, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CI3 + ',g,FILTER(' + X.iGrp + ',m),u,SORT(UNIQUE(g)),bv,FILTER(' + X.iBV + ',m),tb,FILTER(' + X.iTb + ',m),q,FILTER(' + X.iQy + ',m),' +
    'v,FILTER(' + X.iVy + ',m),rv,FILTER(' + X.iRy + ',m),b,FILTER(' + lbBrand + ',m),kn,' + known('b') + ',' +
    'tq,MAP(u,LAMBDA(x,SUM(FILTER(q,g=x)))),mq,MAP(u,LAMBDA(x,' + sumQ('g=x,b="MANI"') + ')),' +
    'top,LAMBDA(x,k,IFERROR(LET(bb,FILTER(b,g=x,b<>"MANI",kn),qq,FILTER(q,g=x,b<>"MANI",kn),uu,UNIQUE(bb),INDEX(SORT(HSTACK(uu,MAP(uu,LAMBDA(y,SUM(FILTER(qq,bb=y))))),2,FALSE),1,k)),IF(k=1,"—",0))),' +
    'VSTACK(HSTACK(SEQUENCE(ROWS(u)),u,MAP(u,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,g=x))))),MAP(u,LAMBDA(x,ROWS(UNIQUE(FILTER(tb,g=x))))),tq,MAP(u,LAMBDA(x,SUM(FILTER(v,g=x)))),mq,IFERROR(mq/tq,0),' +
    'MAP(u,LAMBDA(x,SUM(FILTER(rv,g=x)))),MAP(u,LAMBDA(x,top(x,1))),IFERROR(MAP(u,LAMBDA(x,top(x,2)))/tq,""),IFERROR(MAP(u,LAMBDA(x,' + sumQ('g=x,kn=FALSE') + '))/tq,0)),' +
    'HSTACK("","Tổng",ROWS(UNIQUE(bv)),ROWS(UNIQUE(tb)),"",SUM(v),"","",SUM(rv),"","","")))),"Không có kết quả trúng thầu trong kỳ")');
  c.blk(r1, NG + 1); S.totRule.push([r1, NG + 1]);
  c.nf(r1, 4, NG + 1, 5, '#,##0'); c.nf(r1, 9, NG + 1, 1, '0.0%'); c.nf(r1, 10, NG + 1, 1, '#,##0'); c.nf(r1, 12, NG + 1, 2, '0.0%');
  sh.getRange(r1, 9, NG + 1, 2).setFontColor(C.pos).setFontWeight('bold');
  sh.getRange(r1, 11, NG + 1, 1).setHorizontalAlignment('left').setFontWeight('bold').setFontColor(C.neg).setFontSize(9);
  c.note(r1 + NG + 1, 'SL / năm = SL trúng × 12 ÷ thời gian thực hiện HĐ (≤ 12 tháng hoặc chưa rõ ⇒ tính 1 năm). Hãng dẫn đầu = hãng ngoài MANI có SL / năm lớn nhất. Chưa rõ hãng = SL hồ sơ không ghi hãng (bảng thị phần ghi tên nhà thầu).');
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(LEN($C' + r1 + ')>0,$C' + r1 + '=' + fv('grp') + ')').setBackground(C.sel).setBold(true).setRanges([rng(r1, 2, NG, 12)]).build(); });
  // biểu đồ 1a: quy mô thị trường (giá trị / năm) theo loại SP · 1b: doanh số MMH theo tháng (FY đang chọn)
  const C1 = wmdQ_(T.name) + '!', a1 = function (col, r, n) { return C1 + '$' + col + '$' + r + ':$' + col + '$' + (r + n - 1); };
  const d1 = data(r1h, 0, ['Loại sản phẩm', 'Giá trị thị trường / năm (USD)', 'Doanh số MMH / năm (USD)'],
    '=IFERROR(ARRAYFORMULA(LET(n,' + a1('C', r1, NG) + ',v,' + a1('G', r1, NG) + ',ds,' + a1('J', r1, NG) + ',FILTER(HSTACK(n,v,IF(ISNUMBER(ds),ds,0)),LEN(n)>0,n<>"Tổng",ISNUMBER(v)))),"")', NG);
  const rRev = c.rMon, CRv = c.CR;
  const d2 = data(r1h, 4, ['Tháng', 'Chắc chắn (USD)', 'Nếu NPP trúng (USD)'],
    '=IFERROR(ARRAYFORMULA(LET(m,' + CRv + ',mo,FILTER(' + rRev + ',m),u,SORT(UNIQUE(mo)),a,MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + c.rSure + ',m),mo=x)))),' +
    'b,MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + c.rBid + ',m),mo=x)))),HSTACK(TEXT(u,"MM/yy"),ROUND(a),ROUND(b)))),"")', 12);
  chart(Charts.ChartType.BAR, d1, r1h, 0, 440, 330, 'Quy mô thị trường theo loại SP (USD / năm)', { legend: { position: 'bottom' }, isStacked: false, colors: ['#9AA9B8', '#4F8F6C'] });
  chart(Charts.ChartType.COLUMN, d2, r1h, 4, 440, 330, 'Doanh số MMH theo tháng (USD)', { legend: { position: 'bottom' }, isStacked: true, colors: ['#4F8F6C', '#E0A84F'] });
  S.row = r1 + NG + 3;

  // 2. CẤU TRÚC GÓI THẦU
  c.section('2', '="CẤU TRÚC GÓI THẦU  ·  chào từng mặt hàng hay bundle  ·  "&' + fv('spec') + '&"  ·  "&' + per, 'Cấu trúc gói');
  c.hdr(['#', 'Loại sản phẩm', 'Số gói', 'Mỗi phần 1 mặt hàng', 'Có phần bundle', 'Cả gói 1 phần', 'Chưa rõ', 'SL / năm trong phần bundle', '% SL bundle', 'MANI SL trong bundle', '', '', '']);
  const rS = S.row;
  sh.getRange(rS, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CI3 + ',g,FILTER(' + X.iGrp + ',m),tb,FILTER(' + X.iTb + ',m),st,FILTER(' + X.iSt + ',m),lp,FILTER(' + X.iLp + ',m),q,FILTER(' + X.iQy + ',m),' +
    'b,FILTER(' + lbBrand + ',m),u,SORT(UNIQUE(g)),cnt,LAMBDA(x,cond,IFERROR(ROWS(UNIQUE(FILTER(tb,(g=x)*cond))),0)),' +
    'bq,MAP(u,LAMBDA(x,' + sumQ('g=x,LEFT(lp,6)="Bundle"') + ')),tq,MAP(u,LAMBDA(x,SUM(FILTER(q,g=x)))),' +
    'HSTACK(SEQUENCE(ROWS(u)),u,MAP(u,LAMBDA(x,ROWS(UNIQUE(FILTER(tb,g=x))))),MAP(u,LAMBDA(x,cnt(x,st="Mỗi phần 1 mặt hàng"))),MAP(u,LAMBDA(x,cnt(x,st="Có phần gồm nhiều mặt hàng (bundle)"))),' +
    'MAP(u,LAMBDA(x,cnt(x,LEFT(st,11)="Cả gói 1 ph"))),MAP(u,LAMBDA(x,cnt(x,LEN(st)=0))),bq,IFERROR(bq/tq,0),MAP(u,LAMBDA(x,' + sumQ('g=x,LEFT(lp,6)="Bundle",b="MANI"') + '))))),"Không có kết quả trúng thầu trong kỳ")');
  c.blk(rS, NG);
  c.nf(rS, 4, NG, 4, '#,##0'); c.nf(rS, 8, NG, 2, '#,##0'); c.nf(rS, 10, NG, 1, '0.0%'); c.nf(rS, 11, NG, 1, '#,##0');
  sh.getRange(rS, 6, NG, 1).setFontColor(C.neg).setFontWeight('bold');
  c.note(rS + NG, 'Theo file tổng Danh sách hàng hóa (mỗi dòng có Mã phần / lô). Bundle = 1 phần gồm nhiều mặt hàng, nhà thầu phải chào đủ cả phần. Chưa rõ = gói chỉ có trong KQTT lịch sử (không có phần / lô).');
  S.row = rS + NG + 2;

  // 3 · 4. THỊ PHẦN THEO HÃNG / THEO NHÀ THẦU (loại đang chọn) + biểu đồ tròn bên phải
  const TOP = 12;
  const share = function (label, extra, nE, other) {
    const pad = new Array(nE + 1).join(',""');
    return '=IF(NOT(' + c.ONE + '),' + pick + ',IFERROR(ARRAYFORMULA(LET(m,' + CI + ',b,FILTER(' + label + ',m),q,FILTER(' + X.iQy + ',m),v,FILTER(' + X.iVy + ',m),bv,FILTER(' + X.iBV + ',m),tb,FILTER(' + X.iTb + ',m),' +
      'u,UNIQUE(b),s,MAP(u,LAMBDA(x,SUM(FILTER(q,b=x)))),tot,SUM(q),t,ARRAY_CONSTRAIN(SORT(HSTACK(u,s),2,FALSE),' + TOP + ',2),nm,CHOOSECOLS(t,1),sl,CHOOSECOLS(t,2),rest,tot-SUM(sl),' +
      'VSTACK(HSTACK(SEQUENCE(ROWS(t)),nm,sl,sl/tot,MAP(nm,LAMBDA(x,SUM(FILTER(v,b=x)))),MAP(nm,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,b=x))))),MAP(nm,LAMBDA(x,ROWS(UNIQUE(FILTER(tb,b=x))))),' + extra + '),' +
      'IF(rest>0,HSTACK("","' + other + '",rest,rest/tot,"","",""' + pad + '),HSTACK("","","","","","",""' + pad + ')),' +
      'HSTACK("","Tổng thị trường",tot,1,SUM(v),ROWS(UNIQUE(bv)),ROWS(UNIQUE(tb))' + pad + ')))),"Không có kết quả trúng thầu trong kỳ"))';
  };
  const pie = function (r0, rowsN, title) {   // dữ liệu tròn: tên + SL từ bảng (bỏ dòng Tổng thị trường)
    const d = data(r0 - 2, 0, ['Tên', 'SL / năm'], '=IFERROR(ARRAYFORMULA(LET(n,' + a1('C', r0, rowsN) + ',q,' + a1('D', r0, rowsN) + ',FILTER(HSTACK(n,q),LEN(n)>0,n<>"Tổng thị trường",ISNUMBER(q)))),"")', rowsN);
    chart(Charts.ChartType.PIE, d, r0 - 2, 0, 880, 330, title, { pieHole: 0.45, pieSliceText: 'percentage', sliceVisibilityThreshold: 0.01 });
  };
  c.section('3', '="THỊ PHẦN THEO HÃNG  ·  "&' + fv('grp') + '&"  ·  "&' + per + '&"  ·  SL / năm"', 'Thị phần hãng');
  c.hdr(['#', 'Hãng (chưa rõ hãng ⇒ tên nhà thầu)', 'SL / năm', 'Thị phần', 'Giá trị / năm (USD)', 'Số bệnh viện', 'Số gói', 'Tên hãng suy luận', '', '', '', '', '']);
  const r3 = S.row;
  const bsrc = 'FILTER(' + X.iBsrc + ',m)';
  sh.getRange(r3, 2).setFormula(share(lbBrand, 'MAP(nm,LAMBDA(x,IFERROR(SUM(FILTER(q,b=x,(' + bsrc + '="tên hàng / ký mã hiệu")+(' + bsrc + '="suy từ nhà thầu trúng")))/SUM(FILTER(q,b=x)),0))),MAP(sl/tot,LAMBDA(p,REPT("█",ROUND(p*30))))', 2, 'Các hãng khác'));
  c.blk(r3, TOP + 2); S.totRule.push([r3, TOP + 2]);
  c.nf(r3, 4, TOP + 2, 1, '#,##0'); c.nf(r3, 5, TOP + 2, 1, '0.0%'); c.nf(r3, 6, TOP + 2, 3, '#,##0'); c.nf(r3, 9, TOP + 2, 1, '0%');
  sh.getRange(r3, 10, TOP + 2, 1).setFontColor(C.blue).setFontSize(8).setHorizontalAlignment('left');
  c.note(r3 + TOP + 2, '"Chưa rõ hãng · <nhà thầu>" = hồ sơ không ghi hãng và không suy được ⇒ ghi tên nhà thầu trúng. Tên hãng suy luận = phần SL nhận ra hãng qua tên hàng / ký mã hiệu hoặc qua nhà thầu trúng (≥ 80 % hàng đã biết hãng của nhà thầu đó là hãng này).');
  pie(r3, TOP + 1, 'Thị phần theo hãng (SL / năm)');
  S.row = r3 + TOP + 4;
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$C' + r3 + '="MANI"').setFontColor(C.pos).setBold(true).setBackground('#EAF4EE').setRanges([rng(r3, 3, TOP, 7)]).build(); });
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEFT($C' + r3 + ',' + UNK.length + ')="' + UNK + '"').setFontColor(C.gray2).setItalic(true).setRanges([rng(r3, 3, TOP, 1)]).build(); });

  c.section('4', '="THỊ PHẦN THEO NHÀ THẦU  ·  "&' + fv('grp') + '&"  ·  "&' + per + '&"  ·  SL / năm"', 'Thị phần nhà thầu');
  c.hdr(['#', 'Nhà thầu trúng', 'SL / năm', 'Thị phần', 'Giá trị / năm (USD)', 'Số bệnh viện', 'Số gói', 'NPP của MMH', '', '', '', '', '']);
  const r4 = S.row;
  sh.getRange(r4, 2).setFormula(share(lbWin, 'MAP(nm,LAMBDA(x,IF(RIGHT(x,11)="NPP CỦA MMH","✓","")))', 1, 'Các nhà thầu khác'));
  c.blk(r4, TOP + 2); S.totRule.push([r4, TOP + 2]);
  c.nf(r4, 4, TOP + 2, 1, '#,##0'); c.nf(r4, 5, TOP + 2, 1, '0.0%'); c.nf(r4, 6, TOP + 2, 3, '#,##0');
  sh.getRange(r4, 9, TOP + 2, 1).setFontColor(C.pos).setFontWeight('bold').setHorizontalAlignment('center');
  pie(r4, TOP + 1, 'Thị phần theo nhà thầu (SL / năm)');
  S.row = r4 + TOP + 3;
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEN($I' + r4 + ')>0').setFontColor(C.pos).setBold(true).setRanges([rng(r4, 3, TOP, 7)]).build(); });

  // 5. THỊ PHẦN THEO CHỦ ĐẦU TƯ (bệnh viện)
  const TOPH = 20;
  c.section('5', '="THỊ PHẦN THEO CHỦ ĐẦU TƯ  ·  "&' + fv('grp') + '&"  ·  "&' + per + '&IF(' + c.ONE + ',"  ·  SL / năm","  ·  giá trị / năm (chọn 1 loại SP để xem theo SL)")', 'Thị phần chủ đầu tư');
  c.hdr(['#', 'Chủ đầu tư (bệnh viện)', 'Tỉnh thành', 'SL / năm', 'Thị phần', 'Giá trị / năm (USD)', 'Hãng chính', 'Thị phần hãng tại BV', 'Nhà thầu chính', 'MANI (SL)', 'Số gói', 'Hiệu lực đến', '']);
  const r5 = S.row;
  sh.getRange(r5, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CI + ',h,FILTER(' + X.iBV + ',m),pv,FILTER(' + X.iProv + ',m),q,FILTER(' + X.iQy + ',m),v,FILTER(' + X.iVy + ',m),b,FILTER(' + lbBrand + ',m),' +
    'w,FILTER(' + lbWin + ',m),tb,FILTER(' + X.iTb + ',m),en,FILTER(' + X.iEnd + ',m),one,' + c.ONE + ',u,UNIQUE(h),totq,SUM(q),totv,SUM(v),' +
    'sk,MAP(u,LAMBDA(x,IF(one,SUM(FILTER(q,h=x)),SUM(FILTER(v,h=x))))),t,ARRAY_CONSTRAIN(SORT(HSTACK(u,sk),2,FALSE),' + TOPH + ',2),nm,CHOOSECOLS(t,1),' +
    'tp,LAMBDA(x,arr,k,IFERROR(LET(bb,FILTER(arr,h=x),qq,FILTER(q,h=x),uu,UNIQUE(bb),INDEX(SORT(HSTACK(uu,MAP(uu,LAMBDA(y,SUM(FILTER(qq,bb=y))))),2,FALSE),1,k)),IF(k=1,"",0))),' +
    'tq,MAP(nm,LAMBDA(x,SUM(FILTER(q,h=x)))),tv,MAP(nm,LAMBDA(x,SUM(FILTER(v,h=x)))),' +
    'HSTACK(SEQUENCE(ROWS(nm)),nm,MAP(nm,LAMBDA(x,INDEX(FILTER(pv,h=x),1))),MAP(tq,LAMBDA(z,IF(one,z,""))),MAP(tq,tv,LAMBDA(za,zb,IF(one,za/totq,zb/totv))),tv,MAP(nm,LAMBDA(x,tp(x,b,1))),IFERROR(MAP(nm,LAMBDA(x,tp(x,b,2)))/tq,""),' +
    'MAP(nm,LAMBDA(x,tp(x,w,1))),IFERROR(MAP(nm,LAMBDA(x,' + sumQ('h=x,b="MANI"') + '))/tq,""),MAP(nm,LAMBDA(x,ROWS(UNIQUE(FILTER(tb,h=x))))),' +
    'MAP(nm,LAMBDA(x,IFERROR(LET(mx,MAX(FILTER(IF(ISNUMBER(en),en,IFERROR(DATEVALUE(en),0)),h=x)),IF(mx>0,mx,"")),""))))  )),"Không có kết quả trúng thầu trong kỳ")');
  c.blk(r5, TOPH);
  c.nf(r5, 5, TOPH, 1, '#,##0'); c.nf(r5, 6, TOPH, 1, '0.0%'); c.nf(r5, 7, TOPH, 1, '#,##0'); c.nf(r5, 9, TOPH, 1, '0%'); c.nf(r5, 11, TOPH, 1, '0%'); c.nf(r5, 12, TOPH, 1, '0'); c.nf(r5, 13, TOPH, 1, 'mm/yyyy');
  sh.getRange(r5, 4, TOPH, 1).setHorizontalAlignment('left').setFontSize(9);
  sh.getRange(r5, 8, TOPH, 1).setHorizontalAlignment('left').setFontWeight('bold').setFontColor(C.neg).setFontSize(9);
  sh.getRange(r5, 10, TOPH, 1).setHorizontalAlignment('left').setFontSize(9);
  sh.getRange(r5, 6, TOPH, 1).setFontWeight('bold').setFontColor(C.navy);
  c.note(r5 + TOPH, 'Thị phần = SL / năm của bệnh viện ÷ tổng thị trường (chưa chọn 1 loại SP ⇒ theo giá trị / năm). Hiệu lực đến = hợp đồng muộn nhất trong kỳ (chỉ khi có thời gian thực hiện thật).');
  const d5 = data(r5 - 2, 0, ['Chủ đầu tư', 'Thị phần'], '=IFERROR(ARRAYFORMULA(LET(n,' + a1('C', r5, 10) + ',p,' + a1('F', r5, 10) + ',FILTER(HSTACK(LEFT(n,40),p),LEN(n)>0,ISNUMBER(p)))),"")', 10);
  chart(Charts.ChartType.BAR, d5, r5 - 2, 0, 880, 430, 'Top 10 chủ đầu tư — thị phần', { legend: { position: 'none' }, colors: ['#5B87B8'], hAxis: { format: 'percent' } });
  S.row = r5 + TOPH + 2;
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$H' + r5 + '="MANI"').setFontColor(C.pos).setRanges([rng(r5, 8, TOPH, 1)]).build(); });

  // 6. PHÂN KHÚC GIÁ TRÚNG THẦU (ô chọn riêng)
  c.section('6', '="PHÂN KHÚC GIÁ TRÚNG THẦU  ·  "&' + c.LQ + '$K$1&"  ·  "&' + per + '&"  ·  VND / cái · sợi"', 'Phân khúc giá');
  const pSel = sh.getRange(S.row, 4, 1, 2);
  sh.getRange(S.row, 3).setValue('LOẠI SẢN PHẨM XEM GIÁ  ▾').setFontSize(9).setFontWeight('bold').setFontColor(C.gray).setHorizontalAlignment('right');
  pSel.merge().setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(S.L.getRange('J1:J400'), true).setAllowInvalid(true).build())
    .setBackground(C.cream).setFontSize(11).setFontWeight('bold').setFontColor(C.navy).setBorder(null, null, true, null, null, null, C.creamLine, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  pSel.getCell(1, 1).setValue(c.keepP || WMD.PGRP);
  sh.getRange(S.row, 6, 1, 8).merge().setValue('"' + WMD.PGRP + '" = dùng loại đang chọn ở hàng 6. Đơn giá trúng đã quy về 1 cái · 1 sợi (vỉ / hộp chia theo quy cách); 5 phân khúc chia theo phân vị 20 · 40 · 60 · 80 % các dòng trúng.')
    .setFontSize(8).setFontStyle('italic').setFontColor(C.gray2).setWrap(true);
  sh.setRowHeight(S.row, 30);
  const pA1 = '$D$' + S.row;
  sh.getRange('A2').setNote('PGRP ' + pA1);
  S.L.getRange('K1').setFormula('=IF(' + c.D + pA1 + '="' + WMD.PGRP + '",' + c.D + fv('grp') + ',' + c.D + pA1 + ')');
  S.row += 1;
  const g3 = c.LQ + '$K$1', ONE3 = '(' + g3 + '<>"' + WMD.ALL + '")';
  const pick3 = '"Chọn 1 loại sản phẩm ở ô LOẠI SẢN PHẨM XEM GIÁ (hoặc ô LOẠI SẢN PHẨM hàng 6) — mỗi loại một mặt bằng giá riêng."';
  const CIP = CI3 + '*(' + X.iGrp + '=' + g3 + ')*ISNUMBER(' + X.iPpc + ')*ISNUMBER(' + X.iQy + ')*(LEFT(' + X.iConv + ',4)<>"chưa")';
  c.hdr(['', 'Mặt bằng giá', 'Số dòng trúng', 'SL / năm', 'Thấp nhất', 'P25', 'Trung vị', 'P75', 'Cao nhất', 'TB gia quyền', 'Giá TB MANI', 'MANI so trung vị', '']);
  const r6a = S.row;
  sh.getRange(r6a, 3).setFormula('=IF(NOT(' + ONE3 + '),' + pick3 + ',IFERROR(ARRAYFORMULA(LET(m,' + CIP + ',p,FILTER(' + X.iPpc + ',m),q,FILTER(' + X.iQy + ',m),mn,FILTER(' + X.iMani + ',m),' +
    'mp,IFERROR(SUM(FILTER(p*q,mn="MANI"))/SUM(FILTER(q,mn="MANI")),""),md,MEDIAN(p),' +
    'HSTACK("Toàn thị trường",ROWS(p),SUM(q),MIN(p),PERCENTILE(p,0.25),md,PERCENTILE(p,0.75),MAX(p),SUM(p*q)/SUM(q),mp,IFERROR(mp/md-1,"")))),"Không có dòng trúng có đơn giá trong kỳ"))');
  c.nf(r6a, 4, 1, 2, '#,##0'); c.nf(r6a, 6, 1, 7, '#,##0'); c.nf(r6a, 13, 1, 1, '+0%;-0%;0%');
  sh.getRange(r6a, 2, 1, 13).setBorder(null, null, true, null, null, null, C.border, SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(r6a, 3).setFontWeight('bold').setFontColor(C.navy);
  S.row = r6a + 2;
  c.hdr(['#', 'Phân khúc', 'Giá từ (VND)', 'Giá đến (VND)', 'Số dòng', 'SL / năm', '% SL', 'Hãng nhiều nhất', 'SL hãng đó', 'MANI (SL)', 'MANI % trong phân khúc', '', '']);
  const r6b = S.row, NB = 5;
  sh.getRange(r6b, 2).setFormula('=IF(NOT(' + ONE3 + '),"",IFERROR(ARRAYFORMULA(LET(m,' + CIP + ',p,FILTER(' + X.iPpc + ',m),q,FILTER(' + X.iQy + ',m),b,FILTER(' + lbBrand + ',m),' +
    'pa,PERCENTILE(p,0.2),pb,PERCENTILE(p,0.4),pc,PERCENTILE(p,0.6),pd,PERCENTILE(p,0.8),lo,MIN(p),hi,MAX(p),k,IF(p<=pa,1,IF(p<=pb,2,IF(p<=pc,3,IF(p<=pd,4,5)))),' +
    'L,SEQUENCE(5),tot,SUM(q),sq,MAP(L,LAMBDA(i,IFERROR(SUM(FILTER(q,k=i)),0))),' +
    'tb,LAMBDA(i,j,IFERROR(LET(bb,FILTER(b,k=i),qq,FILTER(q,k=i),uu,UNIQUE(bb),INDEX(SORT(HSTACK(uu,MAP(uu,LAMBDA(y,SUM(FILTER(qq,bb=y))))),2,FALSE),1,j)),IF(j=1,"—",0))),' +
    'mq,MAP(L,LAMBDA(i,IFERROR(SUM(FILTER(q,k=i,b="MANI")),0))),' +
    'HSTACK(L,{"Rất thấp";"Thấp";"Trung bình";"Cao";"Rất cao"},MAP(L,LAMBDA(i,CHOOSE(i,lo,pa,pb,pc,pd))),MAP(L,LAMBDA(i,CHOOSE(i,pa,pb,pc,pd,hi))),' +
    'MAP(L,LAMBDA(i,IFERROR(ROWS(FILTER(p,k=i)),0))),sq,IFERROR(sq/tot,0),MAP(L,LAMBDA(i,tb(i,1))),MAP(L,LAMBDA(i,tb(i,2))),mq,IFERROR(mq/sq,"")))),""))');
  c.body(r6b, NB);
  c.nf(r6b, 4, NB, 4, '#,##0'); c.nf(r6b, 8, NB, 1, '0.0%'); c.nf(r6b, 10, NB, 2, '#,##0');
  sh.getRange(r6b, 12, NB, 1).setNumberFormat('0.0%').setFontColor(C.pos).setFontWeight('bold');
  sh.getRange(r6b, 9, NB, 1).setHorizontalAlignment('left').setFontSize(9);
  S.row = r6b + NB + 1;
  const TOPB = 10;
  c.hdr(['#', 'Hãng (giá trúng theo hãng)', 'SL / năm', 'Số gói', 'Thấp nhất', 'Trung vị', 'Cao nhất', 'TB gia quyền', 'So trung vị thị trường', 'Số bệnh viện', '', '', '']);
  const r6c = S.row;
  sh.getRange(r6c, 2).setFormula('=IF(NOT(' + ONE3 + '),"",IFERROR(ARRAYFORMULA(LET(m,' + CIP + ',p,FILTER(' + X.iPpc + ',m),q,FILTER(' + X.iQy + ',m),b,FILTER(' + lbBrand + ',m),' +
    'tb,FILTER(' + X.iTb + ',m),bv,FILTER(' + X.iBV + ',m),md,MEDIAN(p),u,UNIQUE(b),t,ARRAY_CONSTRAIN(SORT(HSTACK(u,MAP(u,LAMBDA(x,SUM(FILTER(q,b=x))))),2,FALSE),' + TOPB + ',2),nm,CHOOSECOLS(t,1),' +
    'HSTACK(SEQUENCE(ROWS(nm)),nm,CHOOSECOLS(t,2),MAP(nm,LAMBDA(x,ROWS(UNIQUE(FILTER(tb,b=x))))),MAP(nm,LAMBDA(x,MIN(FILTER(p,b=x)))),MAP(nm,LAMBDA(x,MEDIAN(FILTER(p,b=x)))),' +
    'MAP(nm,LAMBDA(x,MAX(FILTER(p,b=x)))),MAP(nm,LAMBDA(x,SUM(FILTER(p*q,b=x))/SUM(FILTER(q,b=x)))),MAP(nm,LAMBDA(x,MEDIAN(FILTER(p,b=x))/md-1)),MAP(nm,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,b=x)))))))),""))');
  c.blk(r6c, TOPB);
  c.nf(r6c, 4, TOPB, 6, '#,##0'); c.nf(r6c, 10, TOPB, 1, '+0%;-0%;0%'); c.nf(r6c, 11, TOPB, 1, '#,##0');
  S.row = r6c + TOPB + 1;
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$I' + r6b + '="MANI"').setFontColor(C.pos).setBold(true).setRanges([rng(r6b, 9, NB, 1)]).build(); });
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$C' + r6c + '="MANI"').setFontColor(C.pos).setBold(true).setBackground('#EAF4EE').setRanges([rng(r6c, 3, TOPB, 9)]).build(); });

  // 7. DOANH SỐ MMH (MANI) THEO THÁNG — bảng số (biểu đồ ở bên phải phần 1)
  wmdRevBlock_(c, '7', '="DOANH SỐ MMH (HÀNG MANI) THEO THÁNG  ·  "&' + fv('fy') + '&"  ·  "&' + fv('grp') + '&"  ·  biểu đồ ở bên phải phần 1"', 'MANI sales', false);

  // 8. TOP TỈNH THEO QUY MÔ
  const TOPP = 15;
  c.section('8', '="TOP TỈNH THEO QUY MÔ THỊ TRƯỜNG  ·  "&' + fv('grp') + '&"  ·  "&' + per, 'Top tỉnh');
  c.hdr(['#', 'Tỉnh thành', 'Số bệnh viện', 'SL / năm', 'Giá trị / năm (USD)', 'Thị phần MANI (SL)', 'Doanh số MMH / năm (USD)', 'Hãng dẫn đầu', '', '', '', '', '']);
  const r8 = S.row;
  sh.getRange(r8, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CI + ',pv,FILTER(' + X.iProv + ',m),bv,FILTER(' + X.iBV + ',m),q,FILTER(' + X.iQy + ',m),v,FILTER(' + X.iVy + ',m),rv,FILTER(' + X.iRy + ',m),b,FILTER(' + lbBrand + ',m),kn,' + known('b') + ',' +
    'u,UNIQUE(pv),t,ARRAY_CONSTRAIN(SORT(HSTACK(u,MAP(u,LAMBDA(x,SUM(FILTER(v,pv=x))))),2,FALSE),' + TOPP + ',2),nm,CHOOSECOLS(t,1),tq,MAP(nm,LAMBDA(x,SUM(FILTER(q,pv=x)))),' +
    'tp,LAMBDA(x,IFERROR(LET(bb,FILTER(b,pv=x,kn),qq,FILTER(q,pv=x,kn),uu,UNIQUE(bb),INDEX(SORT(HSTACK(uu,MAP(uu,LAMBDA(y,SUM(FILTER(qq,bb=y))))),2,FALSE),1,1)),"—")),' +
    'HSTACK(SEQUENCE(ROWS(nm)),nm,MAP(nm,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,pv=x))))),MAP(tq,LAMBDA(z,IF(' + c.ONE + ',z,""))),CHOOSECOLS(t,2),IFERROR(MAP(nm,LAMBDA(x,' + sumQ('pv=x,b="MANI"') + '))/tq,""),' +
    'MAP(nm,LAMBDA(x,SUM(FILTER(rv,pv=x)))),MAP(nm,LAMBDA(x,tp(x)))))),"Không có dữ liệu")');
  c.blk(r8, TOPP);
  c.nf(r8, 4, TOPP, 3, '#,##0'); c.nf(r8, 7, TOPP, 1, '0.0%'); c.nf(r8, 8, TOPP, 1, '#,##0');
  sh.getRange(r8, 7, TOPP, 2).setFontColor(C.pos); sh.getRange(r8, 9, TOPP, 1).setHorizontalAlignment('left').setFontColor(C.neg).setFontWeight('bold').setFontSize(9);
  S.row = r8 + TOPP + 1;
  S.charts = charts;   // chèn sau khi ghi xong công thức (wmdTab_)
}

/* bảng doanh số theo tháng (dùng ở cả 2 tab) */
function wmdRevBlock_(c, no, title, short, withOpp) {
  const S = c.S, sh = S.sh, C = WMD.C, fv = c.fv;
  c.section(no, title, short);
  c.hdr(withOpp ? ['#', 'Tháng', 'Chắc chắn (USD)', 'Nếu NPP trúng (USD)', 'Cộng (USD)', 'Cơ hội (SL / tháng)', '', '', '', '', '', '', '']
    : ['#', 'Tháng', 'Chắc chắn — MANI đang cung cấp (USD)', 'Nếu NPP trúng (USD)', 'Cộng (USD)', '', '', '', '', '', '', '', '']);
  const r = S.row, MON = 12;
  sh.getRange(r, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + c.CR + ',mo,FILTER(' + c.rMon + ',m),u,UNIQUE(mo),a,MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + c.rSure + ',m),mo=x)))),' +
    'b,MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + c.rBid + ',m),mo=x)))),o,MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + c.rOpp + ',m),mo=x)))),' +
    (withOpp ? 'VSTACK(HSTACK(SEQUENCE(ROWS(u)),u,a,b,a+b,o),HSTACK("","Cộng "&' + fv('fy') + ',SUM(a),SUM(b),SUM(a)+SUM(b),SUM(o)))'
      : 'VSTACK(HSTACK(SEQUENCE(ROWS(u)),u,a,b,a+b),HSTACK("","Cộng "&' + fv('fy') + ',SUM(a),SUM(b),SUM(a)+SUM(b)))') + ')),"Chưa có số liệu cho FY này")');
  c.blk(r, MON + 1); S.totRule.push([r, MON + 1]);
  sh.getRange(r, 3, MON, 1).setNumberFormat('mm/yyyy').setHorizontalAlignment('left');
  c.nf(r, 4, MON + 1, withOpp ? 4 : 3, '#,##0'); sh.getRange(r, 4, MON + 1, 1).setFontColor(C.pos);
  c.note(r + MON + 1, 'Chắc chắn = hàng MANI đã trúng, chia đều theo thời gian thực hiện HĐ (giá MMH → NPP). Nếu NPP trúng = gói NPP của MMH đang dự, chưa có kết quả.');
  S.row = r + MON + 3;
}

/* ═════════ DASHBOARD · CƠ HỘI ═════════ */
function wmdOpp_(c) {
  const X = c.X, S = c.S, sh = S.sh, C = WMD.C, fv = c.fv, eq = c.eq;
  const CF = '(LEN(' + c.fBV + ')>0)*' + eq('spec', c.fSpec) + '*' + eq('grp', c.fGrp) + '*' + eq('reg', c.fReg) + '*' + c.has('pic', c.fPic) + '*' + eq('prov', c.fProv) + '*' + eq('st', X.fSt) + '*' + eq('pr', X.fPr);
  const CF3 = CF.replace(eq('grp', c.fGrp) + '*', '');
  const lt = function (cond, b) { return '=ARRAYFORMULA(LET(m,' + cond + ',' + b + '))'; };
  const sumF = function (rng, x) { return 'IFERROR(SUM(FILTER(' + rng + ',m' + (x ? '*' + x : '') + ')),0)'; };
  const cntF = function (x) { return 'IFERROR(ROWS(FILTER(' + c.fBV + ',m' + (x ? '*' + x : '') + ')),0)'; };
  const bvF = function (x) { return 'IFERROR(ROWS(UNIQUE(FILTER(' + c.fBV + ',m' + (x ? '*' + x : '') + '))),0)'; };
  const stIs = function (code) { return '(' + X.fCode + '="' + code + '")'; };
  const shortSt = function (rng) { return 'SWITCH(' + rng + WMD.ST.map(function (s) { return ',"' + s[0] + '","' + s[2] + '"'; }).join('') + ',' + rng + ')'; };
  const left = 'IF(ISNUMBER(' + X.fLeft + '),' + X.fLeft + ',IFERROR(VALUE(' + X.fLeft + '),99))';

  c.cards([
    ['BỆNH VIỆN', lt(CF, bvF()), '#,##0', lt(CF, 'TEXT(' + cntF() + ',"#,##0")&" dòng BV × loại SP"'), C.navy],
    ['NHU CẦU / NĂM', '=IF(NOT(' + c.ONE + '),"—",' + lt(CF, sumF(X.fNeed)).slice(1) + ')', '#,##0', '=IF(' + c.ONE + ',"cái · sợi (theo hiệu lực HĐ)","chọn 1 loại sản phẩm")', C.navy],
    ['HÃNG KHÁC ĐANG GIỮ / NĂM', '=IF(NOT(' + c.ONE + '),"—",' + lt(CF, sumF(X.fOther)).slice(1) + ')', '#,##0', '="cơ hội tăng thêm (SL)"', C.neg],
    ['DOANH SỐ MMH ĐANG CÓ', lt(CF, sumF(X.fRev)), '#,##0', '="USD / năm"', C.pos],
    ['MỜI THẦU / KẾ HOẠCH MỚI', lt(CF, cntF('(' + stIs('M') + '+' + stIs('K') + ')')), '#,##0', '="bệnh viện × loại SP"', C.neg],
    ['HĐ HÃNG KHÁC HẾT / ≤ 6 THÁNG', lt(CF, cntF('(' + X.fCode + '<>"A")*(' + left + '<=6)')), '#,##0', '="chuẩn bị gói kế tiếp"', C.navy],
    ['ƯU TIÊN CAO', lt(CF, cntF('((LEFT(' + X.fPr + ',1)="1")+(LEFT(' + X.fPr + ',1)="2"))')), '#,##0', '="mức 1 – 2"', C.navy]]);

  // 1. NHÓM KHÁCH HÀNG
  c.section('1', 'NHÓM KHÁCH HÀNG  ·  mỗi bệnh viện × loại sản phẩm thuộc đúng 1 nhóm', 'Nhóm khách hàng');
  c.hdr(['#', 'Nhóm khách hàng', 'Số dòng BV × SP', 'Số bệnh viện', 'Nhu cầu / năm', 'Hãng khác giữ / năm', 'Doanh số MMH (USD/năm)', '', '', '', '', '', '']);
  const r1 = S.row;
  WMD.ST.forEach(function (s, i) {
    const r = r1 + i, x = stIs(s[0]);
    sh.getRange(r, 2, 1, 2).setValues([[i + 1, s[2]]]); sh.getRange(r, 3).setNote(s[1]);
    sh.getRange(r, 4, 1, 5).setFormulas([[lt(CF, cntF(x)), lt(CF, bvF(x)), lt(CF, sumF(X.fNeed, x)), lt(CF, sumF(X.fOther, x)), lt(CF, sumF(X.fRev, x))]]);
  });
  const rt1 = r1 + WMD.ST.length;
  sh.getRange(rt1, 3).setValue('Tổng');
  sh.getRange(rt1, 4, 1, 5).setFormulas([['=SUM(D' + r1 + ':D' + (rt1 - 1) + ')', lt(CF, bvF()), '=SUM(F' + r1 + ':F' + (rt1 - 1) + ')', '=SUM(G' + r1 + ':G' + (rt1 - 1) + ')', '=SUM(H' + r1 + ':H' + (rt1 - 1) + ')']]);
  c.body(r1, WMD.ST.length + 1); c.total(rt1);
  c.nf(r1, 4, WMD.ST.length + 1, 5, '#,##0'); sh.getRange(r1, 8, WMD.ST.length + 1, 1).setFontColor(C.pos);
  c.note(rt1 + 1, 'Nhu cầu / hãng khác giữ cộng nhiều loại SP chỉ để tham khảo (khác đơn vị) — chọn 1 loại SP để đọc đúng.');
  S.row = rt1 + 3;

  // 2. CƠ HỘI THEO LOẠI SẢN PHẨM
  const NG = 13;
  c.section('2', '="CƠ HỘI THEO LOẠI SẢN PHẨM  ·  "&' + fv('spec'), 'Theo loại SP');
  c.hdr(['#', 'Loại sản phẩm', 'Số bệnh viện', 'Nhu cầu / năm', 'Hãng khác giữ / năm', 'Đang cung cấp', 'Mời thầu / KH mới', 'NPP đang dự', 'HĐ hết ≤ 6 tháng', 'Ưu tiên cao', 'Doanh số MMH (USD/năm)', '', '']);
  const r2 = S.row;
  sh.getRange(r2, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CF3 + ',g,FILTER(' + c.fGrp + ',m),u,SORT(UNIQUE(g)),bv,FILTER(' + c.fBV + ',m),nd,FILTER(' + X.fNeed + ',m),ot,FILTER(' + X.fOther + ',m),' +
    'cd,FILTER(' + X.fCode + ',m),rv,FILTER(' + X.fRev + ',m),lf,FILTER(' + left + ',m),pr,FILTER(' + X.fPr + ',m),n,LAMBDA(x,cond,IFERROR(ROWS(FILTER(g,(g=x)*cond)),0)),' +
    'VSTACK(HSTACK(SEQUENCE(ROWS(u)),u,MAP(u,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,g=x))))),MAP(u,LAMBDA(x,SUM(FILTER(nd,g=x)))),MAP(u,LAMBDA(x,SUM(FILTER(ot,g=x)))),' +
    'MAP(u,LAMBDA(x,n(x,cd="A"))),MAP(u,LAMBDA(x,n(x,(cd="M")+(cd="K")))),MAP(u,LAMBDA(x,n(x,cd="B"))),MAP(u,LAMBDA(x,n(x,(cd<>"A")*(lf<=6)))),' +
    'MAP(u,LAMBDA(x,n(x,(LEFT(pr,1)="1")+(LEFT(pr,1)="2")))),MAP(u,LAMBDA(x,SUM(FILTER(rv,g=x))))),' +
    'HSTACK("","Tổng",ROWS(UNIQUE(bv)),"","",IFERROR(ROWS(FILTER(g,cd="A")),0),IFERROR(ROWS(FILTER(g,(cd="M")+(cd="K"))),0),IFERROR(ROWS(FILTER(g,cd="B")),0),IFERROR(ROWS(FILTER(g,(cd<>"A")*(lf<=6))),0),' +
    'IFERROR(ROWS(FILTER(g,(LEFT(pr,1)="1")+(LEFT(pr,1)="2"))),0),SUM(rv))))),"Không có dữ liệu")');
  c.blk(r2, NG + 1); S.totRule.push([r2, NG + 1]);
  c.nf(r2, 4, NG + 1, 9, '#,##0'); sh.getRange(r2, 12, NG + 1, 1).setFontColor(C.pos);
  S.row = r2 + NG + 2;
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(LEN($C' + r2 + ')>0,$C' + r2 + '=' + fv('grp') + ')').setBackground(C.sel).setBold(true).setRanges([rng(r2, 2, NG, 12)]).build(); });

  // 3. HỢP ĐỒNG HÃNG KHÁC SẮP HẾT
  const TOPE = 25;
  c.section('3', 'HỢP ĐỒNG HÃNG KHÁC HẾT TRONG 12 THÁNG QUA / 6 THÁNG TỚI  ·  xếp theo nhu cầu', 'HĐ sắp hết');
  c.hdr(['#', 'Bệnh viện', 'Loại sản phẩm', 'Tỉnh thành', 'Hãng đang giữ', 'Hiệu lực đến', 'Còn (tháng)', 'Nhu cầu / năm', 'Nhóm khách hàng', 'PIC', 'Hành động đề xuất', '', '']);
  const r3 = S.row;
  sh.getRange(r3, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(t,FILTER(HSTACK(' + [c.fBV, c.fGrp, c.fProv, X.fHold, X.fEnd, left, X.fNeed, shortSt(X.fCode), c.fPic, X.fDo].join(',') + '),' + CF + '*(' + X.fCode + '<>"A")*(' + left + '<=6)*(' + left + '>=-12)),' +
    's,ARRAY_CONSTRAIN(SORT(t,7,FALSE),' + TOPE + ',10),HSTACK(SEQUENCE(ROWS(s)),s))),"Không có hợp đồng hãng khác hết trong 6 tháng (theo ô chọn)")');
  c.blk(r3, TOPE);
  c.nf(r3, 7, TOPE, 1, 'mm/yyyy'); c.nf(r3, 8, TOPE, 1, '0.0'); c.nf(r3, 9, TOPE, 1, '#,##0');
  sh.getRange(r3, 4, TOPE, 3).setHorizontalAlignment('left').setFontSize(9); sh.getRange(r3, 10, TOPE, 3).setHorizontalAlignment('left').setFontSize(9);
  S.row = r3 + TOPE + 1;
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(ISNUMBER($H' + r3 + '),$H' + r3 + '<=3)').setFontColor(C.neg).setBold(true).setRanges([rng(r3, 8, TOPE, 1)]).build(); });

  // 4. DOANH SỐ MMH THEO THÁNG
  wmdRevBlock_(c, '4', '="DOANH SỐ MMH THEO THÁNG  ·  "&' + fv('fy') + '&"  ·  "&' + fv('grp'), 'Doanh số theo tháng', true);

  // 5. TOP TỈNH
  const TOPP = 15;
  c.section('5', 'TOP TỈNH THEO CƠ HỘI (phần hãng khác đang giữ)', 'Top tỉnh');
  c.hdr(['#', 'Tỉnh thành', 'Số bệnh viện', 'Nhu cầu / năm', 'Hãng khác giữ / năm', 'Doanh số MMH (USD/năm)', 'Mời thầu / KH mới', 'Ưu tiên cao', '', '', '', '', '']);
  const r5 = S.row;
  sh.getRange(r5, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CF + ',p,FILTER(' + c.fProv + ',m),bv,FILTER(' + c.fBV + ',m),nd,FILTER(' + X.fNeed + ',m),ot,FILTER(' + X.fOther + ',m),rv,FILTER(' + X.fRev + ',m),' +
    'cd,FILTER(' + X.fCode + ',m),pr,FILTER(' + X.fPr + ',m),u,UNIQUE(p),t,HSTACK(u,MAP(u,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,p=x))))),MAP(u,LAMBDA(x,SUM(FILTER(nd,p=x)))),MAP(u,LAMBDA(x,SUM(FILTER(ot,p=x)))),' +
    'MAP(u,LAMBDA(x,SUM(FILTER(rv,p=x)))),MAP(u,LAMBDA(x,IFERROR(ROWS(FILTER(p,p=x,(cd="M")+(cd="K"))),0))),MAP(u,LAMBDA(x,IFERROR(ROWS(FILTER(p,p=x,(LEFT(pr,1)="1")+(LEFT(pr,1)="2"))),0)))),' +
    's,ARRAY_CONSTRAIN(SORT(t,4,FALSE),' + TOPP + ',7),HSTACK(SEQUENCE(ROWS(s)),s))),"Không có dữ liệu")');
  c.blk(r5, TOPP);
  c.nf(r5, 4, TOPP, 6, '#,##0'); sh.getRange(r5, 7, TOPP, 1).setFontColor(C.pos);
  S.row = r5 + TOPP + 1;

  // 6. DANH SÁCH ƯU TIÊN
  const TOPL = 40;
  c.section('6', 'DANH SÁCH ƯU TIÊN  ·  ' + TOPL + ' dòng đầu theo mức độ ưu tiên (đủ danh sách: tab "' + WMD.FAC + '")', 'Danh sách ưu tiên');
  c.hdr(['#', 'Bệnh viện', 'Mức ưu tiên', 'Nhóm khách hàng', 'Tỉnh thành', 'Loại sản phẩm', 'Hãng đang giữ', 'Còn (tháng)', 'Nhu cầu / năm', 'PIC', 'Hành động đề xuất', '', '']);
  const r6 = S.row;
  sh.getRange(r6, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(t,ARRAY_CONSTRAIN(FILTER(HSTACK(' + [c.fBV, X.fPr, shortSt(X.fCode), c.fProv, c.fGrp, X.fHold, X.fLeft, X.fNeed, c.fPic, X.fDo].join(',') + '),' + CF + '),' + TOPL + ',10),' +
    'HSTACK(SEQUENCE(ROWS(t)),t))),"Không có dòng nào khớp ô chọn")');
  c.blk(r6, TOPL);
  c.nf(r6, 9, TOPL, 2, '#,##0');
  sh.getRange(r6, 4, TOPL, 2).setHorizontalAlignment('left'); sh.getRange(r6, 6, TOPL, 3).setHorizontalAlignment('left'); sh.getRange(r6, 11, TOPL, 2).setHorizontalAlignment('left');
  S.row = r6 + TOPL + 1;
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEFT($D' + r6 + ',1)="1"').setBackground(C.hi1).setRanges([rng(r6, 2, TOPL, 13)]).build(); });
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEFT($D' + r6 + ',1)="2"').setBackground(C.hi2).setRanges([rng(r6, 2, TOPL, 13)]).build(); });
  S.cf.push(function (rng) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(ISNUMBER($I' + r6 + '),$I' + r6 + '<=3)').setFontColor(C.neg).setBold(true).setRanges([rng(r6, 9, TOPL, 1)]).build(); });
}
