/* ════════════════════════════════════════════════════════════════════
   MMH_WatchMarketDash.gs v2.0 — tab "Dashboard" (đầu file) của kho Thị trường thầu.
   v1.0 (03/12/2026): bộ lọc + bảng. v2.0 (03/12/2026, người dùng: "phải có chỗ chọn loại SP, không hiển thị thị phần chung các loại; nha khoa đâu;
   tham chiếu style Dashboard Turnover"):
     · Chọn CHUYÊN KHOA (Nha khoa · Nhãn khoa · Ngoại khoa) ⇒ LOẠI SẢN PHẨM (danh sách tự theo chuyên khoa). Thị phần hãng / nhà thầu / thẻ thị phần MANI
       CHỈ tính khi đã chọn 1 loại (mỗi loại đơn vị + đối thủ khác nhau).
     · Bố cục như OVERVIEW của file Turnover (RPT.C, font Lexend): tiêu đề + dòng mô tả động · ô chọn nền kem viền vàng có ▾ · dòng "Đi tới" ·
       thẻ số có khung · mỗi phần có ô số xanh "1".."7" + kẻ dưới · tiêu đề bảng nền #F3F5F8 · cột # xanh · 1 dòng / hàng (không xuống dòng) · dòng tổng in đậm.
   KHÔNG ghi số cứng: mọi ô số = ARRAYFORMULA(LET(điều kiện ô chọn, FILTER…)) đọc thẳng tab "Bệnh viện × sản phẩm", "Mặt hàng", "Doanh số theo tháng"
   ⇒ đổi ô chọn là số đổi ngay. Dựng lại: botMarket {op:'dash'} (bộ dựng kho gọi cuối mỗi lượt; giữ lựa chọn đang có). Danh sách chọn ở tab ẩn "_DashList".
   v2.4 (03/12/2026, người dùng: "phải có lọc theo thời gian — kỳ, quý, tháng; để sẵn 12 tháng"): 3 ô KỲ (12 tháng qua · Lũy kế FY · Cả năm FY · Quý · Tháng · Tất cả)
     · FY · QUÝ / THÁNG (danh sách theo KỲ + FY). Khoảng ngày tính 1 lần ở _DashList!I1:I2 (đầu, cuối không gồm), nhãn I3 / I4 ⇒ mọi bảng theo kết quả thầu
     (thẻ thị phần, phần 1 · 2 · 7) lọc theo khoảng đó; phần 4 doanh số theo ô FY.
   v2.5 (03/12/2026, người dùng): thứ tự mới — 1 Theo loại sản phẩm (đủ mọi loại của chuyên khoa, xếp theo cơ hội) · 2 Đối thủ chính (3 hãng SL trúng lớn nhất từng loại)
     · 3 Phân khúc giá trúng thầu (ô chọn loại riêng, giá / cái · sợi từ cột mới của bộ dựng kho, 5 khúc ≈ 20% số mặt hàng, dòng giá MANI) · 4 Thị phần hãng · 5 Nhà thầu trúng
     · 6 Nhóm khách hàng · 7 Doanh số theo tháng · 8 Top tỉnh · 9 Danh sách ưu tiên.
   ════════════════════════════════════════════════════════════════════ */
const WMD = {
  VER: '2.5', TAB: 'Dashboard', LIST: '_DashList', FAC: 'Bệnh viện × sản phẩm', ITEMS: 'Mặt hàng', REV: 'Doanh số theo tháng', INFO: 'Cách đọc',
  TITLE: 'Thị trường thầu · MMH (tổng hợp tự động)',   // v2.0: kho có cả Nha khoa ⇒ đổi tên file
  ALL: 'Tất cả',
  PER: ['12 tháng qua', 'Lũy kế FY', 'Cả năm FY', 'Quý', 'Tháng', 'Tất cả'],   // ô KỲ (v2.4)
  ST: [['A', 'Đang cung cấp (MANI trúng, HĐ còn hiệu lực)', 'Đang cung cấp'], ['M', 'Đang mời thầu – có sản phẩm này', 'Đang mời thầu'], ['B', 'NPP của MMH đang dự thầu – chờ kết quả', 'NPP đang dự'],
    ['K', 'Có kế hoạch LCNT / TBMT mới – chưa rõ danh mục', 'Có KH / TBMT mới'], ['C', 'Đã ra thầu – NPP của MMH trượt', 'NPP trượt'], ['D', 'Đã ra thầu – NPP của MMH không dự', 'NPP không dự'],
    ['E', 'Chưa ra thầu (hợp đồng gói gần nhất đã hết)', 'Chưa ra thầu (HĐ đã hết)']],
  SPECS: ['Nha khoa', 'Nhãn khoa', 'Ngoại khoa'],
  C: { navy: '#35506B', blue: '#5B87B8', ink: '#3A4A5A', gray: '#7F8C9A', gray2: '#6E8095', border: '#DDE3EA', head: '#F3F5F8', cream: '#FFF6D9', creamLine: '#EFCB4A',
    pos: '#4F8F6C', neg: '#B26B7A', mark: '#B9C3CE', hi1: '#FAEDF0', hi2: '#FFF4E5', sel: '#FFF6D9', link: '#1155CC' },
  FONT: 'Lexend',
  // ô chọn hàng 6: [ô đầu, số cột gộp, nhãn]
  F: { spec: ['C6', 1, 'CHUYÊN KHOA'], grp: ['D6', 2, 'LOẠI SẢN PHẨM'], reg: ['F6', 1, 'MIỀN'], pic: ['G6', 1, 'PIC'], prov: ['H6', 1, 'TỈNH THÀNH'],
    st: ['I6', 2, 'NHÓM KHÁCH HÀNG'], pr: ['K6', 1, 'MỨC ƯU TIÊN'], per: ['L6', 1, 'KỲ'], fy: ['M6', 1, 'FY'], det: ['N6', 1, 'QUÝ / THÁNG'] },
  W: [14, 44, 270, 104, 104, 104, 104, 104, 104, 104, 104, 104, 104, 104, 14]   // A..O
};

function wmdCol_(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function wmdQ_(name) { return "'" + String(name).replace(/'/g, "''") + "'"; }
function wmdFy_(d) { return (d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1) - 1958; }

function wmdBuild_(p) {
  const book = wtmkBook_(wtS_(p && p.book) || 'surg');
  try { if (book.getName() !== WMD.TITLE) book.rename(WMD.TITLE); } catch (e) {}
  const fac = book.getSheetByName(WMD.FAC), items = book.getSheetByName(WMD.ITEMS), rev = book.getSheetByName(WMD.REV);
  if (!fac || fac.getLastColumn() < 5) return { ok: false, error: 'Chưa có tab "' + WMD.FAC + '" — chạy bộ dựng kho trước' };
  const head = function (sh) { return sh ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(wtS_) : []; };
  const HF = head(fac), HI = head(items), HR = head(rev), miss = [];
  const col = function (H, sh, name) {
    const i = H.indexOf(name);
    if (i < 0) { miss.push((sh ? sh.getName() : '?') + ' ▸ ' + name); return '""'; }
    const c = wmdCol_(i); return wmdQ_(sh.getName()) + '!$' + c + '$2:$' + c;
  };
  const F = function (n) { return col(HF, fac, n); }, I = function (n) { return col(HI, items, n); }, R = function (n) { return col(HR, rev, n); };
  const fv = function (k) { const m = /^([A-Z]+)(\d+)$/.exec(WMD.F[k][0]); return '$' + m[1] + '$' + m[2]; };
  const eq = function (k, rng) { return '((' + fv(k) + '="' + WMD.ALL + '")+(' + rng + '=' + fv(k) + '))'; };
  const has = function (k, rng) { return '((' + fv(k) + '="' + WMD.ALL + '")+ISNUMBER(SEARCH(' + fv(k) + ',' + rng + ')))'; };
  const ONE = '(' + fv('grp') + '<>"' + WMD.ALL + '")';   // đã chọn 1 loại sản phẩm

  const fBV = F('Bệnh viện'), fSpec = F('Chuyên khoa'), fGrp = F('Nhóm sản phẩm'), fReg = F('Miền'), fPic = F('PIC phụ trách'), fProv = F('Tỉnh thành'), fPr = F('Mức độ ưu tiên'),
    fCode = F('Mã nhóm'), fNeed = F('Nhu cầu ước tính / năm (cái · sợi)'), fOther = F('Phần hãng khác đang giữ / năm (cơ hội tăng thêm)'), fRev = F('Doanh số MMH đang có (USD / năm)'),
    fHold = F('Hãng đang giữ (gói gần nhất)'), fLeft = F('Còn (tháng)'), fDo = F('Hành động đề xuất'), fSt = F('Nhóm khách hàng');
  const CF = '(LEN(' + fBV + ')>0)*' + eq('spec', fSpec) + '*' + eq('grp', fGrp) + '*' + eq('reg', fReg) + '*' + has('pic', fPic) + '*' + eq('prov', fProv) + '*' + eq('st', fSt) + '*' + eq('pr', fPr);
  const iSpec = I('Chuyên khoa'), iGrp = I('Nhóm sản phẩm'), iReg = I('Miền'), iPic = I('PIC phụ trách'), iProv = I('Tỉnh thành'), iDay = I('Ngày phê duyệt / quyết định'), iBrand = I('Hãng'),
    iMani = I('Hàng MANI?'), iWin = I('Nhà thầu trúng'), iNpp = I('NPP của MMH'), iQty = I('Số lượng (cái / sợi)'), iName = I('Danh mục hàng hóa'), iBV = I('Bệnh viện (tên mới nhất)'), iTb = I('Số TBMT');
  const iUP = HI.indexOf('Đơn giá / cái · sợi (VND)') >= 0 ? I('Đơn giá / cái · sợi (VND)') : null;   // v2.5: phân khúc giá (cột mới của bộ dựng kho)
  const iD = 'IF(ISNUMBER(' + iDay + '),' + iDay + ',IFERROR(DATEVALUE(' + iDay + '),0))';
  // khoảng ngày của kỳ: _DashList!I1 (từ) · I2 (đến, không gồm) · I3 nhãn ngắn · I4 "dd/mm/yyyy – dd/mm/yyyy"
  const LQ = wmdQ_(WMD.LIST) + '!', pFrom = LQ + '$I$1', pTo = LQ + '$I$2', per = LQ + '$I$3', perRange = LQ + '$I$4';
  const CP = '(' + iD + '>=' + pFrom + ')*(' + iD + '<' + pTo + ')';
  const CI = '(LEN(' + iName + ')>0)*' + eq('spec', iSpec) + '*' + eq('grp', iGrp) + '*' + eq('reg', iReg) + '*' + has('pic', iPic) + '*' + eq('prov', iProv) + '*' + CP;
  const rMon = R('Tháng'), rFy = R('FY'), rSpec = R('Chuyên khoa'), rGrp = R('Nhóm sản phẩm'), rSure = R('Chắc chắn — hàng MANI đang cung cấp (USD)'), rBid = R('Nếu trúng — NPP của MMH đang dự (USD)'),
    rOpp = R('Cơ hội — SL hãng khác hết hợp đồng (cái · sợi / tháng)');
  const CR = '(' + rFy + '=' + fv('fy') + ')*' + eq('spec', rSpec) + '*' + eq('grp', rGrp);
  if (miss.length) return { ok: false, error: 'Thiếu cột (chạy lại bộ dựng kho bản mới): ' + miss.join(' · ') };

  // ── giữ lựa chọn cũ (chỉ khi Dashboard đã ở bố cục v2)
  const P = PropertiesService.getScriptProperties();
  let sh = book.getSheetByName(WMD.TAB);
  const keep = {};
  const POS = Object.keys(WMD.F).map(function (k) { return WMD.F[k][0]; }).join(',');   // giữ lựa chọn chỉ khi vị trí ô chọn không đổi
  let segKeep = '';   // v2.5: ô chọn loại của phần Phân khúc giá
  try { const sc = P.getProperty('WMD_SEG_CELL'); if (sh && sc && wtS_(sh.getRange(sc).getNote()) === 'WMD_SEG') segKeep = wtS_(sh.getRange(sc).getValue()); } catch (e) {}
  if (sh && wtS_(sh.getRange('A1').getNote()) === POS) Object.keys(WMD.F).forEach(function (k) { const v = wtS_(sh.getRange(WMD.F[k][0]).getValue()); if (v) keep[k] = v; });
  const fyNow = wmdFy_(new Date()), fyList = [fyNow - 3, fyNow - 2, fyNow - 1, fyNow, fyNow + 1].map(function (n) { return 'FY' + n; });
  const perList = WMD.PER;

  // ── danh sách chọn (tab ẩn): A chuyên khoa · B loại SP (theo chuyên khoa đang chọn) · C miền · D PIC · E tỉnh · F nhóm KH · G mức ưu tiên
  if (!sh) sh = book.insertSheet(WMD.TAB, 0);
  let L = book.getSheetByName(WMD.LIST); if (!L) L = book.insertSheet(WMD.LIST);
  L.clear();
  const D = wmdQ_(WMD.TAB) + '!';
  const ul = function (rng) { return '={"' + WMD.ALL + '";IFERROR(SORT(UNIQUE(FILTER(' + rng + ',LEN(' + rng + ')>0))),"")}'; };
  L.getRange(1, 1, WMD.SPECS.length + 1, 1).setValues([[WMD.ALL]].concat(WMD.SPECS.map(function (s) { return [s]; })));
  L.getRange(1, 2).setFormula('={"' + WMD.ALL + '";IFERROR(SORT(UNIQUE(FILTER(' + fGrp + ',LEN(' + fGrp + ')>0,(' + D + '$C$6="' + WMD.ALL + '")+(' + fSpec + '=' + D + '$C$6)))),"")}');
  L.getRange(1, 10).setFormula('=IFERROR(SORT(UNIQUE(FILTER(' + fGrp + ',LEN(' + fGrp + ')>0,(' + D + '$C$6="' + WMD.ALL + '")+(' + fSpec + '=' + D + '$C$6)))),"")');   // J: loại SP cho phần Phân khúc giá
  L.getRange(1, 3).setFormula(ul(fReg)); L.getRange(1, 4).setFormula(ul(fPic)); L.getRange(1, 5).setFormula(ul(fProv)); L.getRange(1, 7).setFormula(ul(fPr));
  L.getRange(1, 6, WMD.ST.length + 1, 1).setValues([[WMD.ALL]].concat(WMD.ST.map(function (s) { return [s[1]]; })));
  // H: QUÝ / THÁNG theo KỲ + FY · I1:I4 khoảng ngày của kỳ
  const k = D + '$L$6', fyC = D + '$M$6', det = D + '$N$6', fs = 'IFERROR(DATE(VALUE(MID(' + fyC + ',3,4))+1958,9,1),DATE(YEAR(TODAY())-(MONTH(TODAY())<9),9,1))';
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
  L.hideSheet();

  // ── tab Dashboard
  try { if (sh.getFilter()) sh.getFilter().remove(); } catch (e) {}
  sh.clear(); sh.clearConditionalFormatRules();
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart().setDataValidation(null);
  const NC = WMD.W.length;
  if (sh.getMaxColumns() < NC) sh.insertColumnsAfter(sh.getMaxColumns(), NC - sh.getMaxColumns());
  if (sh.getMaxColumns() > NC) sh.deleteColumns(NC + 1, sh.getMaxColumns() - NC);
  if (sh.getMaxRows() < 200) sh.insertRowsAfter(sh.getMaxRows(), 200 - sh.getMaxRows());
  sh.setHiddenGridlines(true);
  for (let r = 1; r <= sh.getMaxRows(); r += 100) sh.setRowHeights(r, Math.min(100, sh.getMaxRows() - r + 1), 21);
  const C = WMD.C;
  sh.getRange(1, 1, sh.getMaxRows(), NC).setFontFamily(WMD.FONT).setFontSize(10).setFontColor(C.ink).setVerticalAlignment('middle').setWrap(false);
  WMD.W.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  sh.getRange('A1').setValue('MMH_MKDASH v' + WMD.VER + ' · dựng bằng script — chỉ sửa các ô nền kem').setFontSize(7).setFontColor(C.mark).setNote(POS);
  sh.getRange('B2').setValue('THỊ TRƯỜNG THẦU  ·  DASHBOARD').setFontSize(18).setFontWeight('bold').setFontColor(C.navy);
  sh.setRowHeight(2, 32);
  sh.getRange('B3').setFormula('=' + fv('spec') + '&"  ·  "&' + fv('grp') + '&"  ·  Kỳ: "&' + per + '&IF(LEN(' + perRange + '),"  ("&' + perRange + '&")","")&"  ·  Doanh số: "&' + fv('fy') +
    '&"  ·  Đơn vị: SL cái · sợi, tiền USD (tỷ giá 26.000)"&IFERROR("  ·  dữ liệu "&REGEXEXTRACT(INDEX(' + wmdQ_(WMD.INFO) + '!B:B,2),"Lần này: ([^·]+)"),"")')
    .setFontSize(11).setFontColor(C.blue);

  // ô chọn
  const lists = { spec: 'A', grp: 'B', reg: 'C', pic: 'D', prov: 'E', st: 'F', pr: 'G', det: 'H' };
  const defs = { spec: 'Nhãn khoa', grp: 'Dao nhãn khoa', per: '12 tháng qua', fy: 'FY' + fyNow, det: '—' };
  Object.keys(WMD.F).forEach(function (k) {
    const f = WMD.F[k], cell = sh.getRange(f[0]), r0 = cell.getRow(), c0 = cell.getColumn();
    const lab = sh.getRange(r0 - 1, c0, 1, f[1]), box = sh.getRange(r0, c0, 1, f[1]);
    if (f[1] > 1) { lab.merge(); box.merge(); }
    lab.setValue(f[2] + '  ▾').setFontSize(9).setFontWeight('bold').setFontColor(C.gray);
    const rule = lists[k] ? SpreadsheetApp.newDataValidation().requireValueInRange(L.getRange(lists[k] + '1:' + lists[k] + '400'), true).setAllowInvalid(true).build()
      : SpreadsheetApp.newDataValidation().requireValueInList(k === 'per' ? perList : fyList, true).setAllowInvalid(false).build();
    box.setDataValidation(rule).setBackground(C.cream).setFontSize(12).setFontWeight('bold').setFontColor(C.navy)
      .setBorder(null, null, true, null, null, null, C.creamLine, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
    cell.setValue(keep[k] || defs[k] || WMD.ALL);
  });
  sh.setRowHeight(6, 26);
  sh.getRange('B7').setValue('▸ Ô nền kem là ô chọn (bấm ▾). Chọn Chuyên khoa trước, ô Loại sản phẩm chỉ hiện loại của chuyên khoa đó. Phần 1–3 xem mọi loại của chuyên khoa (phần 3 có ô chọn loại riêng); phần 4–5 (thị phần hãng, nhà thầu) cần chọn 1 loại ở ô LOẠI SẢN PHẨM. KỲ: 12 tháng qua · Lũy kế FY · Cả năm FY · Quý / Tháng (chọn ở ô QUÝ / THÁNG) · Tất cả. ' +
    'Mọi số là công thức đọc thẳng các tab dữ liệu — đổi ô chọn là số đổi ngay.').setFontSize(9).setFontStyle('italic').setFontColor(C.gray2);
  sh.getRange('B4').setFormula('=IF(AND(' + fv('grp') + '<>"' + WMD.ALL + '",' + fv('spec') + '<>"' + WMD.ALL + '",COUNTIFS(' + fGrp + ',' + fv('grp') + ',' + fSpec + ',' + fv('spec') + ')=0),' +
    '"⚠ Loại sản phẩm đang chọn không thuộc chuyên khoa "&' + fv('spec') + '&" — chọn lại ô LOẠI SẢN PHẨM","")').setFontColor(C.neg).setFontSize(9).setFontWeight('bold');
  sh.setFrozenRows(8);

  let row = 10;
  const gid = sh.getSheetId(), go = [], goRow = 8;
  const section = function (no, title, short) {
    sh.getRange(row, 2).setValue(no).setBackground(C.blue).setFontColor('#FFFFFF').setFontWeight('bold').setFontSize(12).setHorizontalAlignment('center');
    if (/^=/.test(title)) sh.getRange(row, 3).setFormula(title); else sh.getRange(row, 3).setValue(title);
    sh.getRange(row, 3).setFontWeight('bold').setFontSize(13).setFontColor(C.navy);
    sh.getRange(row, 2, 1, NC - 2).setBorder(null, null, true, null, null, null, C.blue, SpreadsheetApp.BorderStyle.SOLID);
    sh.setRowHeight(row, 26);
    go.push([no, row, short]);
    row += 1;
  };
  const hdr = function (labels) {
    const r = sh.getRange(row, 2, 1, labels.length);
    r.setValues([labels]).setBackground(C.head).setFontWeight('bold').setFontSize(9).setFontColor(C.navy).setHorizontalAlignment('right').setWrap(true)
      .setBorder(null, null, true, null, null, null, C.blue, SpreadsheetApp.BorderStyle.SOLID);
    sh.getRange(row, 2).setHorizontalAlignment('center').setFontColor(C.blue);
    sh.getRange(row, 3).setHorizontalAlignment('left');
    sh.setRowHeight(row, 34); row += 1;
  };
  const blk = function (r0, n) {   // khối spill (số dòng thay đổi): không kẻ dòng (dòng trống không lộ), cột # xanh, số nguyên
    sh.getRange(r0, 2, n, 1).setFontColor(C.blue).setFontWeight('bold').setHorizontalAlignment('center').setNumberFormat('0');
  };
  const totRule = [];   // dòng Tổng / Cộng trong khối spill ⇒ tô như Turnover (định dạng có điều kiện)
  const W13 = 13;
  const body = function (r0, n) {   // bảng số dòng cố định: kẻ dòng mỏng + cột # xanh
    sh.getRange(r0, 2, n, W13).setBorder(null, null, true, null, null, true, C.border, SpreadsheetApp.BorderStyle.SOLID);
    sh.getRange(r0, 2, n, 1).setFontColor(C.blue).setFontWeight('bold').setHorizontalAlignment('center').setNumberFormat('0');
  };
  const total = function (r) { sh.getRange(r, 2, 1, W13).setBackground(C.head).setFontWeight('bold').setFontColor(C.navy); };
  const lt = function (cond, b) { return '=ARRAYFORMULA(LET(m,' + cond + ',' + b + '))'; };
  const sumF = function (rng, x) { return 'IFERROR(SUM(FILTER(' + rng + ',m' + (x ? '*' + x : '') + ')),0)'; };
  const cntF = function (x) { return 'IFERROR(ROWS(FILTER(' + fBV + ',m' + (x ? '*' + x : '') + ')),0)'; };
  const bvF = function (x) { return 'IFERROR(ROWS(UNIQUE(FILTER(' + fBV + ',m' + (x ? '*' + x : '') + '))),0)'; };
  const stIs = function (code) { return '(' + fCode + '="' + code + '")'; };
  const shortSt = function (rng) { return 'SWITCH(' + rng + WMD.ST.map(function (s) { return ',"' + s[0] + '","' + s[2] + '"'; }).join('') + ',' + rng + ')'; };
  // tên hãng / nhà thầu chuẩn hoá: chữ HOA, bỏ "Công ty TNHH / CP", phần sau / hoặc (, đuôi Inc / Ltd…; "CHỈ PHẪU THUẬT CPT" = "CPT"
  // (UNIQUE phân biệt hoa thường còn phép so sánh thì không ⇒ không chuẩn hoá sẽ đếm trùng)
  const nrm = function (x) { return 'TRIM(REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(UPPER(' + x + '),"\\s*[/(].*$",""),"^(CÔNG TY|CTY)\\s*(TNHH|CỔ PHẦN|CP)?\\s*",""),' +
    '"([,.]?\\s*(CO\\.?,? ?LTD|INC|LTD|LLC|LIMITED|CORP|CORPORATION|PVT\\.? LTD|PRIVATE LIMITED|CO))?[,.\\s]*$",""),"^CHỈ PHẪU THUẬT ",""))'; };
  const lbBrand = 'IF(' + iMani + '="MANI","MANI",IF(LEN(' + iBrand + ')=0,"(KHÔNG GHI HÃNG)",' + nrm(iBrand) + '))';
  const lbWin = 'IF(LEN(' + iNpp + ')>0,UPPER(' + iNpp + ')&" · NPP CỦA MMH",IF(LEN(' + iWin + ')=0,"(KHÔNG GHI)",' + nrm(iWin) + '))';   // NPP của MMH viết khác nhau ⇒ 1 dòng
  const pick = '"Chọn 1 loại sản phẩm ở ô LOẠI SẢN PHẨM (hàng 6) để xem — mỗi loại có đơn vị và đối thủ khác nhau."';
  const itemsTot = 'ARRAYFORMULA(LET(m,' + CI + ',IFERROR(SUM(FILTER(' + iQty + ',m)),0)))';

  // ── THẺ SỐ: C · D:E · F:G · H:I · J:K · L:M · N
  const cardCells = [[3, 1], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 1]];
  const shareF = '=IF(NOT(' + ONE + '),"—",ARRAYFORMULA(LET(m,' + CI + ',q,FILTER(' + iQty + ',m),mn,FILTER(' + iMani + ',m),IFERROR(SUM(FILTER(q,mn="MANI"))/SUM(q),0))))';
  const cards = [
    ['BỆNH VIỆN', lt(CF, bvF()), '#,##0', lt(CF, 'TEXT(' + cntF() + ',"#,##0")&" dòng BV × loại SP"'), C.navy],
    ['NHU CẦU / NĂM', lt(CF, sumF(fNeed)), '#,##0', '="cái · sợi (ước tính)"', C.navy],
    ['THỊ PHẦN MANI', shareF, '0.0%', '=IF(' + ONE + ',"SL trúng thầu · "&' + per + ',"chọn 1 loại sản phẩm")', C.navy],
    ['DOANH SỐ MMH ĐANG CÓ', lt(CF, sumF(fRev)), '#,##0', '="USD / năm (MANI đang cung cấp)"', C.pos],
    ['MỜI THẦU / KẾ HOẠCH MỚI', lt(CF, cntF('(' + stIs('M') + '+' + stIs('K') + ')')), '#,##0', '="bệnh viện × loại SP"', C.neg],
    ['NPP ĐANG DỰ', lt(CF, cntF(stIs('B'))), '#,##0', '="chờ kết quả"', C.navy],
    ['ƯU TIÊN CAO', lt(CF, cntF('((LEFT(' + fPr + ',1)="1")+(LEFT(' + fPr + ',1)="2"))')), '#,##0', '="mức 1 – 2"', C.navy]];
  cards.forEach(function (cd, i) {
    const c = cardCells[i][0], w = cardCells[i][1];
    if (w > 1) for (let j = 0; j < 3; j++) sh.getRange(row + j, c, 1, w).merge();
    sh.getRange(row, c).setValue(cd[0]).setFontSize(8).setFontWeight('bold').setFontColor(C.gray).setHorizontalAlignment('center');
    sh.getRange(row + 1, c).setFormula(cd[1]).setNumberFormat(cd[2]).setFontSize(17).setFontWeight('bold').setFontColor(cd[4]).setHorizontalAlignment('center');
    sh.getRange(row + 2, c).setFormula(cd[3]).setFontSize(9).setFontColor(C.gray2).setHorizontalAlignment('center');
    sh.getRange(row, c, 3, w).setBackground('#FFFFFF').setBorder(true, true, true, true, null, null, C.border, SpreadsheetApp.BorderStyle.SOLID);
  });
  sh.setRowHeight(row + 1, 30);
  row += 4;

  // ── v2.5 (03/12/2026, người dùng: "thống kê theo sản phẩm lên đầu, đủ mọi loại; đối thủ chính (hãng) theo số lượng ngay dưới; phân khúc giá trúng thầu từng loại, có chỗ chọn loại")
  const CF3 = CF.replace(eq('grp', fGrp) + '*', ''), CI3 = CI.replace(eq('grp', iGrp) + '*', '');
  const NG = 13;   // tối đa 13 loại (Tất cả chuyên khoa)

  // ── 1. THEO LOẠI SẢN PHẨM — mọi loại của chuyên khoa đang chọn (bỏ qua ô Loại sản phẩm), xếp theo cơ hội (phần hãng khác đang giữ)
  section('1', '="THEO LOẠI SẢN PHẨM  ·  "&' + fv('spec') + '&"  ·  xếp theo cơ hội (phần hãng khác đang giữ / năm)"', 'Theo loại sản phẩm');
  hdr(['#', 'Loại sản phẩm', 'Số bệnh viện', 'Nhu cầu / năm', 'Cơ hội: hãng khác giữ / năm', 'SL trúng (kỳ)', 'Thị phần MANI (kỳ)', '', 'Đang cung cấp', 'Mời thầu / KH mới', 'NPP đang dự', 'Doanh số MMH (USD/năm)', '']);
  const r3 = row;
  sh.getRange(r3, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CF3 + ',mi,' + CI3 + ',g,FILTER(' + fGrp + ',m),u,UNIQUE(g),' +
    'iq,FILTER(' + iQty + ',mi),ig,FILTER(' + iGrp + ',mi),im,FILTER(' + iMani + ',mi),bv,FILTER(' + fBV + ',m),nd,FILTER(' + fNeed + ',m),ot,FILTER(' + fOther + ',m),cd,FILTER(' + fCode + ',m),rv,FILTER(' + fRev + ',m),' +
    'mq,IFERROR(SUM(FILTER(iq,im="MANI")),0),mx,MAP(u,LAMBDA(x,IFERROR(IFERROR(SUM(FILTER(iq,ig=x,im="MANI")),0)/SUM(FILTER(iq,ig=x)),""))),' +
    't,SORT(HSTACK(u,MAP(u,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,g=x))))),MAP(u,LAMBDA(x,SUM(FILTER(nd,g=x)))),MAP(u,LAMBDA(x,SUM(FILTER(ot,g=x)))),MAP(u,LAMBDA(x,IFERROR(SUM(FILTER(iq,ig=x)),0))),' +
    'mx,MAP(mx,LAMBDA(p,IF(p="","",REPT("█",MAX(1,ROUND(p*20)))))),MAP(u,LAMBDA(x,IFERROR(ROWS(FILTER(g,g=x,cd="A")),0))),' +
    'MAP(u,LAMBDA(x,IFERROR(ROWS(FILTER(g,g=x,(cd="M")+(cd="K"))),0))),MAP(u,LAMBDA(x,IFERROR(ROWS(FILTER(g,g=x,cd="B")),0))),MAP(u,LAMBDA(x,SUM(FILTER(rv,g=x))))),4,FALSE),' +
    'VSTACK(HSTACK(SEQUENCE(ROWS(t)),t,IF(SEQUENCE(ROWS(t)),"")),' +
    'HSTACK("","Tổng",ROWS(UNIQUE(bv)),SUM(nd),SUM(ot),SUM(iq),IFERROR(mq/SUM(iq),""),"",IFERROR(ROWS(FILTER(g,cd="A")),0),IFERROR(ROWS(FILTER(g,(cd="M")+(cd="K"))),0),IFERROR(ROWS(FILTER(g,cd="B")),0),SUM(rv),"")))),"Không có dữ liệu")');
  blk(r3, NG + 1); totRule.push([r3, NG + 1]);
  sh.getRange(r3, 4, NG + 1, 4).setNumberFormat('#,##0'); sh.getRange(r3, 6, NG + 1, 1).setFontColor(C.neg).setFontWeight('bold');
  sh.getRange(r3, 8, NG + 1, 1).setNumberFormat('0.0%'); sh.getRange(r3, 9, NG + 1, 1).setFontColor(C.pos).setFontSize(8).setHorizontalAlignment('left');
  sh.getRange(r3, 10, NG + 1, 4).setNumberFormat('#,##0'); sh.getRange(r3, 13, NG + 1, 1).setFontColor(C.pos);
  row = r3 + NG + 1;
  sh.getRange(row, 3).setValue('Đơn vị SL theo từng loại (cái · sợi; nha khoa chưa quy đổi được giữ đơn vị gốc). Cột cơ hội = SL / năm bệnh viện đang mua của hãng khác. Dòng tô kem = loại đang chọn ở hàng 6.')
    .setFontSize(8).setFontStyle('italic').setFontColor(C.gray2);
  row += 2;

  // ── 2. ĐỐI THỦ CHÍNH THEO LOẠI — 3 hãng (không tính MANI) có SL trúng lớn nhất trong kỳ, từng loại sản phẩm
  section('2', '="ĐỐI THỦ CHÍNH (HÃNG) THEO SỐ LƯỢNG TRÚNG  ·  "&' + fv('spec') + '&"  ·  "&' + per, 'Đối thủ chính');
  hdr(['#', 'Loại sản phẩm', 'Tổng SL trúng', 'Hãng số 1', 'SL', '% SL', 'Hãng số 2', 'SL', '% SL', 'Hãng số 3', 'SL', '% SL', 'MANI % SL']);
  const rC = row;
  const cRow = function (k) { return 'IFERROR(INDEX(t,' + k + ',1),""),IFERROR(INDEX(t,' + k + ',2),""),IFERROR(INDEX(t,' + k + ',2)/tq,"")'; };
  sh.getRange(rC, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CI3 + ',g,FILTER(' + iGrp + ',m),q,FILTER(' + iQty + ',m),b,FILTER(' + lbBrand + ',m),' +
    'up,UNIQUE(HSTACK(g,b)),pg,CHOOSECOLS(up,1),pb,CHOOSECOLS(up,2),ps,MAP(pg,pb,LAMBDA(x,y,SUM(FILTER(q,g=x,b=y)))),' +
    'u,UNIQUE(g),ut,MAP(u,LAMBDA(x,SUM(FILTER(q,g=x)))),uu,SORTBY(u,ut,-1),' +
    'rr,REDUCE(0,uu,LAMBDA(a,x,LET(tq,SUM(FILTER(ps,pg=x)),t,IFERROR(SORT(FILTER(HSTACK(pb,ps),pg=x,pb<>"MANI"),2,FALSE),{"",""}),mq,IFERROR(SUM(FILTER(ps,pg=x,pb="MANI")),0),' +
    'VSTACK(a,HSTACK(x,tq,' + cRow(1) + ',' + cRow(2) + ',' + cRow(3) + ',IFERROR(mq/tq,0)))))),' +
    'dd,DROP(rr,1),HSTACK(SEQUENCE(ROWS(dd)),dd))),"Không có kết quả trúng thầu trong kỳ")');
  blk(rC, NG);
  sh.getRange(rC, 4, NG, 1).setNumberFormat('#,##0').setFontWeight('bold');
  [5, 8, 11].forEach(function (c) { sh.getRange(rC, c, NG, 1).setHorizontalAlignment('left').setFontColor(C.navy).setFontWeight('bold'); sh.getRange(rC, c + 1, NG, 1).setNumberFormat('#,##0'); sh.getRange(rC, c + 2, NG, 1).setNumberFormat('0%').setFontColor(C.gray2); });
  sh.getRange(rC, 14, NG, 1).setNumberFormat('0.0%').setFontColor(C.pos).setFontWeight('bold');
  row = rC + NG;
  sh.getRange(row, 3).setValue('Hãng = cột Hãng của kết quả trúng thầu (chuẩn hoá chữ HOA). Không tính MANI trong 3 hãng — MANI ở cột cuối. Lọc theo Miền / PIC / Tỉnh / KỲ ở hàng 6.')
    .setFontSize(8).setFontStyle('italic').setFontColor(C.gray2);
  row += 2;

  // ── 3. PHÂN KHÚC GIÁ TRÚNG THẦU — 1 loại sản phẩm (ô chọn riêng), giá / cái · sợi, chia 5 khúc theo số mặt hàng trúng
  section('3', '="PHÂN KHÚC GIÁ TRÚNG THẦU  ·  "&' + per, 'Phân khúc giá');
  const segCell = sh.getRange(row, 4, 1, 3);
  sh.getRange(row, 3).setValue('XEM LOẠI SẢN PHẨM  ▾').setFontSize(9).setFontWeight('bold').setFontColor(C.gray).setHorizontalAlignment('right');
  segCell.merge().setDataValidation(SpreadsheetApp.newDataValidation().requireValueInRange(L.getRange('J1:J60'), true).setAllowInvalid(true).build())
    .setBackground(C.cream).setFontSize(12).setFontWeight('bold').setFontColor(C.navy).setBorder(null, null, true, null, null, null, C.creamLine, SpreadsheetApp.BorderStyle.SOLID_MEDIUM)
    .setValue(segKeep || (keep.grp && keep.grp !== WMD.ALL ? keep.grp : defs.grp)).setNote('WMD_SEG');
  const sel = '$D$' + row;
  sh.getRange(row, 7).setValue('Giá trúng / cái · sợi (VND, đã quy đổi hộp ⇒ cái). 5 khúc: mỗi khúc ≈ 20% số mặt hàng trúng, từ rẻ nhất tới đắt nhất.').setFontSize(8).setFontStyle('italic').setFontColor(C.gray2);
  sh.setRowHeight(row, 26); P.setProperty('WMD_SEG_CELL', 'D' + row);
  row += 2;
  hdr(['#', 'Phân khúc', 'Giá từ (đ)', 'Giá đến (đ)', 'Giá TB theo SL (đ)', 'SL trúng', '% SL', 'Số gói', 'Số bệnh viện', 'Hãng chính (% SL trong khúc)', 'SL MANI', 'MANI % SL', '']);
  const rS = row, NS = 7;
  if (!iUP) sh.getRange(rS, 3).setValue('Chờ bộ dựng kho bản mới (cột "Đơn giá / cái · sợi (VND)") — tự có ở lượt dựng kho kế tiếp.').setFontColor(C.neg);
  else {
    const LAB = ['1 · Rẻ nhất', '2 · Thấp', '3 · Trung bình', '4 · Cao', '5 · Đắt nhất'];
    const segRow = 'LET(lo,CHOOSE(i,MIN(p)-1,ka,kb,kc,kd),hi,CHOOSE(i,ka,kb,kc,kd,MAX(p)),s,(p>lo)*(p<=hi),lab,CHOOSE(i,"' + LAB.join('","') + '"),' +
      'IF(SUM(s)=0,HSTACK(i,lab,"","","",0,0,0,0,"",0,"",""),LET(sp,FILTER(p,s),sq,FILTER(q,s),sb,FILTER(b,s),sm,FILTER(mn,s),ub,UNIQUE(sb),us,MAP(ub,LAMBDA(y,SUM(FILTER(sq,sb=y)))),tq,SUM(sq),mq,IFERROR(SUM(FILTER(sq,sm="MANI")),0),' +
      'HSTACK(i,lab,MIN(sp),MAX(sp),IFERROR(SUMPRODUCT(sp,sq)/tq,AVERAGE(sp)),tq,IFERROR(tq/QT,0),ROWS(UNIQUE(FILTER(tb,s))),ROWS(UNIQUE(FILTER(bv,s))),INDEX(SORTBY(ub,us,-1),1)&IFERROR(" · "&TEXT(MAX(us)/tq,"0%"),""),mq,IFERROR(mq/tq,0),REPT("█",ROUND(IFERROR(tq/QT,0)*30))))))';
    sh.getRange(rS, 2).setFormula('=IF(LEN(' + sel + ')=0,"Chọn loại sản phẩm ở ô nền kem phía trên",IFERROR(ARRAYFORMULA(LET(m,' + CI3 + '*(' + iGrp + '=' + sel + ')*ISNUMBER(' + iUP + ')*(' + iUP + '>0),' +
      'p,FILTER(' + iUP + ',m),q,FILTER(' + iQty + ',m),b,FILTER(' + lbBrand + ',m),mn,FILTER(' + iMani + ',m),bv,FILTER(' + iBV + ',m),tb,FILTER(' + iTb + ',m),QT,SUM(q),' +
      'ka,PERCENTILE(p,0.2),kb,PERCENTILE(p,0.4),kc,PERCENTILE(p,0.6),kd,PERCENTILE(p,0.8),QM,IFERROR(SUM(FILTER(q,mn="MANI")),0),' +
      'mp,IFERROR(FILTER(p,mn="MANI"),""),mqq,IFERROR(FILTER(q,mn="MANI"),0),ma,IFERROR(SUMPRODUCT(mp,mqq)/QM,""),' +
      'body,REDUCE(0,SEQUENCE(5),LAMBDA(a,i,VSTACK(a,' + segRow + '))),' +
      'VSTACK(DROP(body,1),HSTACK("","Toàn bộ",MIN(p),MAX(p),IFERROR(SUMPRODUCT(p,q)/QT,""),QT,1,ROWS(UNIQUE(tb)),ROWS(UNIQUE(bv)),"",QM,IFERROR(QM/QT,0),""),' +
      'IF(QM=0,HSTACK("","Giá MANI trúng","","","","","","","","Chưa có kết quả MANI trúng trong kỳ","","",""),' +
      'HSTACK("","Giá MANI trúng",MIN(mp),MAX(mp),ma,QM,"",ROWS(UNIQUE(FILTER(tb,mn="MANI"))),ROWS(UNIQUE(FILTER(bv,mn="MANI"))),"Giá TB MANI thuộc khúc "&(1+(ma>ka)+(ma>kb)+(ma>kc)+(ma>kd)),"","",""))))),' +
      '"Không có giá trúng thầu của loại này trong kỳ — đổi KỲ ở hàng 6 hoặc chọn loại khác"))');
    blk(rS, NS); totRule.push([rS, NS]);
    sh.getRange(rS, 4, NS, 3).setNumberFormat('#,##0'); sh.getRange(rS, 7, NS, 1).setNumberFormat('#,##0'); sh.getRange(rS, 8, NS, 1).setNumberFormat('0.0%');
    sh.getRange(rS, 9, NS, 2).setNumberFormat('#,##0'); sh.getRange(rS, 11, NS, 1).setHorizontalAlignment('left').setFontColor(C.navy);
    sh.getRange(rS, 12, NS, 1).setNumberFormat('#,##0').setFontColor(C.pos); sh.getRange(rS, 13, NS, 1).setNumberFormat('0.0%').setFontColor(C.pos).setFontWeight('bold');
    sh.getRange(rS, 14, NS, 1).setFontColor(C.blue).setFontSize(8).setHorizontalAlignment('left');
  }
  row = rS + NS + 1;

  // ── 4. THỊ PHẦN THEO HÃNG (loại đang chọn ở hàng 6, đủ danh sách hãng)
  const TOP = 12;
  section('4', '="THỊ PHẦN THEO HÃNG  ·  "&' + fv('grp') + '&"  ·  "&' + per, 'Thị phần hãng');
  hdr(['#', 'Hãng', 'SL (cái · sợi)', 'Thị phần', 'Số bệnh viện', 'Số gói', '', '', '', '', '', '', '']);
  const r1 = row;
  const share = function (label, extra, nE, other) {   // nE = số cột thêm (để dòng Tổng đủ cột)
    const pad = new Array(nE + 1).join(',""');
    other = other || 'Các hãng khác';
    return '=IF(NOT(' + ONE + '),' + pick + ',IFERROR(ARRAYFORMULA(LET(m,' + CI + ',b,FILTER(' + label + ',m),q,FILTER(' + iQty + ',m),bv,FILTER(' + iBV + ',m),tb,FILTER(' + iTb + ',m),' +
      'u,UNIQUE(b),s,MAP(u,LAMBDA(x,SUM(FILTER(q,b=x)))),tot,SUM(q),t,ARRAY_CONSTRAIN(SORT(HSTACK(u,s),2,FALSE),' + TOP + ',2),nm,CHOOSECOLS(t,1),sl,CHOOSECOLS(t,2),rest,tot-SUM(sl),' +
      'VSTACK(HSTACK(SEQUENCE(ROWS(t)),nm,sl,sl/tot,MAP(nm,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,b=x))))),MAP(nm,LAMBDA(x,ROWS(UNIQUE(FILTER(tb,b=x))))),' + extra + '),' +
      'IF(rest>0,HSTACK("","' + other + '",rest,rest/tot,""' + pad + ',""),HSTACK("","","","",""' + pad + ',"")),' +
      'HSTACK("","Tổng thị trường",tot,1,ROWS(UNIQUE(bv)),ROWS(UNIQUE(tb))' + pad + ')))),"Không có kết quả trúng thầu trong kỳ"))';
  };
  sh.getRange(r1, 2).setFormula(share(lbBrand, 'MAP(sl/tot,LAMBDA(p,REPT("█",ROUND(p*40))))', 1));
  blk(r1, TOP + 2);
  sh.getRange(r1, 4, TOP + 2, 1).setNumberFormat('#,##0'); sh.getRange(r1, 5, TOP + 2, 1).setNumberFormat('0.0%'); sh.getRange(r1, 6, TOP + 2, 2).setNumberFormat('#,##0');
  sh.getRange(r1, 8, TOP + 2, 1).setFontColor(C.blue).setFontSize(8).setHorizontalAlignment('left');
  totRule.push([r1, TOP + 2]);
  row = r1 + TOP + 3;

  // ── 5. NHÀ THẦU TRÚNG (loại đang chọn)
  section('5', '="NHÀ THẦU TRÚNG  ·  "&' + fv('grp') + '&"  ·  "&' + per, 'Nhà thầu trúng');
  hdr(['#', 'Nhà thầu trúng', 'SL (cái · sợi)', 'Thị phần', 'Số bệnh viện', 'Số gói', 'NPP của MMH', '', '', '', '', '', '']);
  const r2 = row;
  sh.getRange(r2, 2).setFormula(share(lbWin, 'MAP(nm,LAMBDA(x,IF(RIGHT(x,11)="NPP CỦA MMH","✓","")))', 1, 'Các nhà thầu khác'));
  blk(r2, TOP + 2); totRule.push([r2, TOP + 2]);
  sh.getRange(r2, 4, TOP + 2, 1).setNumberFormat('#,##0'); sh.getRange(r2, 5, TOP + 2, 1).setNumberFormat('0.0%'); sh.getRange(r2, 6, TOP + 2, 2).setNumberFormat('#,##0');
  sh.getRange(r2, 8, TOP + 2, 1).setFontColor(C.pos).setFontWeight('bold').setHorizontalAlignment('right');
  row = r2 + TOP + 3;

  // ── 6. NHÓM KHÁCH HÀNG
  section('6', 'NHÓM KHÁCH HÀNG  ·  mỗi bệnh viện × loại sản phẩm thuộc đúng 1 nhóm', 'Nhóm khách hàng');
  hdr(['#', 'Nhóm khách hàng', 'Số dòng BV × SP', 'Số bệnh viện', 'Nhu cầu / năm', 'Hãng khác giữ / năm', 'Doanh số MMH (USD/năm)', '', '', '', '', '', '']);
  const r4 = row;
  WMD.ST.forEach(function (s, i) {
    const r = r4 + i, x = stIs(s[0]);
    sh.getRange(r, 2, 1, 2).setValues([[i + 1, s[2]]]); sh.getRange(r, 3).setNote(s[1]);
    sh.getRange(r, 4, 1, 5).setFormulas([[lt(CF, cntF(x)), lt(CF, bvF(x)), lt(CF, sumF(fNeed, x)), lt(CF, sumF(fOther, x)), lt(CF, sumF(fRev, x))]]);
  });
  const rt4 = r4 + WMD.ST.length;
  sh.getRange(rt4, 3).setValue('Tổng');
  sh.getRange(rt4, 4, 1, 5).setFormulas([['=SUM(D' + r4 + ':D' + (rt4 - 1) + ')', lt(CF, bvF()), '=SUM(F' + r4 + ':F' + (rt4 - 1) + ')', '=SUM(G' + r4 + ':G' + (rt4 - 1) + ')', '=SUM(H' + r4 + ':H' + (rt4 - 1) + ')']]);
  body(r4, WMD.ST.length + 1); total(rt4);
  sh.getRange(r4, 4, WMD.ST.length + 1, 5).setNumberFormat('#,##0'); sh.getRange(r4, 8, WMD.ST.length + 1, 1).setFontColor(C.pos);
  row = rt4 + 2;

  // ── 7. DOANH SỐ MMH THEO THÁNG
  section('7', '="DOANH SỐ MMH THEO THÁNG  ·  "&' + fv('fy') + '&"  ·  "&' + fv('grp'), 'Doanh số theo tháng');
  hdr(['#', 'Tháng', 'Chắc chắn (USD)', 'Nếu NPP trúng (USD)', 'Cộng (USD)', 'Cơ hội (SL / tháng)', '', '', '', '', '', '', '']);
  const r5 = row, MON = 12;
  sh.getRange(r5, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CR + ',mo,FILTER(' + rMon + ',m),u,UNIQUE(mo),a,MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + rSure + ',m),mo=x)))),' +
    'b,MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + rBid + ',m),mo=x)))),o,MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + rOpp + ',m),mo=x)))),' +
    'VSTACK(HSTACK(SEQUENCE(ROWS(u)),u,a,b,a+b,o),HSTACK("","Cộng "&' + fv('fy') + ',SUM(a),SUM(b),SUM(a)+SUM(b),SUM(o))))),"Chưa có số liệu cho FY này")');
  blk(r5, MON + 1); totRule.push([r5, MON + 1]);
  sh.getRange(r5, 3, MON, 1).setNumberFormat('mm/yyyy').setHorizontalAlignment('left');
  sh.getRange(r5, 4, MON + 1, 4).setNumberFormat('#,##0'); sh.getRange(r5, 4, MON + 1, 1).setFontColor(C.pos);
  row = r5 + MON + 2;

  // ── 8. TOP TỈNH
  const TOPP = 15;
  section('8', 'TOP TỈNH THEO NHU CẦU', 'Top tỉnh');
  hdr(['#', 'Tỉnh thành', 'Số bệnh viện', 'Nhu cầu / năm', 'Hãng khác giữ / năm', 'Doanh số MMH (USD/năm)', 'Mời thầu / KH mới', 'Ưu tiên cao', '', '', '', '', '']);
  const r6 = row;
  sh.getRange(r6, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CF + ',p,FILTER(' + fProv + ',m),bv,FILTER(' + fBV + ',m),nd,FILTER(' + fNeed + ',m),ot,FILTER(' + fOther + ',m),rv,FILTER(' + fRev + ',m),' +
    'cd,FILTER(' + fCode + ',m),pr,FILTER(' + fPr + ',m),u,UNIQUE(p),t,HSTACK(u,MAP(u,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,p=x))))),MAP(u,LAMBDA(x,SUM(FILTER(nd,p=x)))),MAP(u,LAMBDA(x,SUM(FILTER(ot,p=x)))),' +
    'MAP(u,LAMBDA(x,SUM(FILTER(rv,p=x)))),MAP(u,LAMBDA(x,IFERROR(ROWS(FILTER(p,p=x,(cd="M")+(cd="K"))),0))),MAP(u,LAMBDA(x,IFERROR(ROWS(FILTER(p,p=x,(LEFT(pr,1)="1")+(LEFT(pr,1)="2"))),0)))),' +
    's,ARRAY_CONSTRAIN(SORT(t,3,FALSE),' + TOPP + ',7),HSTACK(SEQUENCE(ROWS(s)),s))),"Không có dữ liệu")');
  blk(r6, TOPP);
  sh.getRange(r6, 4, TOPP, 6).setNumberFormat('#,##0'); sh.getRange(r6, 7, TOPP, 1).setFontColor(C.pos);
  row = r6 + TOPP + 1;

  // ── 9. DANH SÁCH ƯU TIÊN
  const TOPL = 40;
  section('9', 'DANH SÁCH ƯU TIÊN  ·  ' + TOPL + ' dòng đầu theo mức độ ưu tiên (đủ danh sách: tab "' + WMD.FAC + '")', 'Danh sách ưu tiên');
  hdr(['#', 'Bệnh viện', 'Mức ưu tiên', 'Nhóm khách hàng', 'Tỉnh thành', 'Loại sản phẩm', 'Hãng đang giữ', 'Còn (tháng)', 'Nhu cầu / năm', 'PIC', 'Hành động đề xuất', '', '']);
  const r7 = row;
  sh.getRange(r7, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(t,ARRAY_CONSTRAIN(FILTER(HSTACK(' + [fBV, fPr, shortSt(fCode), fProv, fGrp, fHold, fLeft, fNeed, fPic, fDo].join(',') + '),' + CF + '),' + TOPL + ',10),' +
    'HSTACK(SEQUENCE(ROWS(t)),t))),"Không có dòng nào khớp ô chọn")');
  blk(r7, TOPL);
  sh.getRange(r7, 9, TOPL, 2).setNumberFormat('#,##0');
  sh.getRange(r7, 4, TOPL, 2).setHorizontalAlignment('left'); sh.getRange(r7, 6, TOPL, 3).setHorizontalAlignment('left'); sh.getRange(r7, 11, TOPL, 2).setHorizontalAlignment('left');
  row = r7 + TOPL + 1;

  sh.getRange(row, 2).setValue('✓ Cách tính: tab "' + WMD.INFO + '". Dashboard chỉ đọc các tab dữ liệu — không sửa số ở đây.').setFontSize(9).setFontStyle('italic').setFontColor(C.gray2);
  if (sh.getMaxRows() > row + 3) sh.deleteRows(row + 4, sh.getMaxRows() - row - 3);

  // dòng "Đi tới"
  sh.getRange(goRow, 2).setValue('Đi tới:').setFontSize(9).setFontColor(C.gray2).setHorizontalAlignment('right');
  sh.getRange(goRow, 3, 1, go.length).setFormulas([go.map(function (g) { return '=HYPERLINK("#gid=' + gid + '&range=B' + g[1] + '","' + g[0] + ' ' + g[2] + '")'; })])
    .setFontSize(9).setFontColor(C.link).setFontLine('underline');

  // định dạng có điều kiện
  const rng = function (r, c, h, w) { return sh.getRange(r, c, h, w); };
  const cfTot = totRule.map(function (t) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=OR($C' + t[0] + '="Tổng",$C' + t[0] + '="Tổng thị trường",LEFT($C' + t[0] + ',5)="Cộng ")')
    .setBackground(C.head).setBold(true).setFontColor(C.navy).setRanges([rng(t[0], 2, t[1], W13)]).build(); });
  const cfOth = [r1, r2].map(function (r0) { return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEFT($C' + r0 + ',4)="Các "').setItalic(true).setFontColor(C.gray2)
    .setRanges([rng(r0, 2, TOP + 2, W13)]).build(); });
  const cfZebra = [[r3, NG + 1], [rC, NG], [rS, NS], [r1, TOP + 2], [r2, TOP + 2], [r5, MON + 1], [r6, TOPP], [r7, TOPL]].map(function (t) {
    return SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(ISNUMBER($B' + t[0] + '),ISEVEN($B' + t[0] + '))').setBackground('#FAFBFD').setRanges([rng(t[0], 2, t[1], W13)]).build(); });
  sh.setConditionalFormatRules(cfTot.concat(cfOth, [
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=OR($C' + rS + '="Toàn bộ",$C' + rS + '="Giá MANI trúng")').setBackground(C.head).setBold(true).setFontColor(C.navy).setRanges([rng(rS, 2, NS, W13)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=$C' + r1 + '="MANI"').setFontColor(C.pos).setBold(true).setBackground('#EAF4EE').setRanges([rng(r1, 3, TOP, 5)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEN($H' + r2 + ')>0').setFontColor(C.pos).setBold(true).setRanges([rng(r2, 3, TOP, 6)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(LEN($C' + r3 + ')>0,$C' + r3 + '=' + fv('grp') + ')').setBackground(C.sel).setBold(true).setRanges([rng(r3, 2, NG, 12)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(LEN($C' + rC + ')>0,$C' + rC + '=' + fv('grp') + ')').setBackground(C.sel).setRanges([rng(rC, 2, NG, 13)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEFT($D' + r7 + ',1)="1"').setBackground(C.hi1).setRanges([rng(r7, 2, TOPL, 13)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEFT($D' + r7 + ',1)="2"').setBackground(C.hi2).setRanges([rng(r7, 2, TOPL, 13)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(ISNUMBER($I' + r7 + '),$I' + r7 + '<=3)').setFontColor(C.neg).setBold(true).setRanges([rng(r7, 9, TOPL, 1)]).build()], cfZebra));

  book.setActiveSheet(sh); book.moveActiveSheet(1);
  P.setProperty('WMD_LAST', JSON.stringify({ at: wtNow_(), v: WMD.VER }));
  return { ok: true, v: WMD.VER, url: book.getUrl() + '#gid=' + gid, rows: row, filters: keep };
}
