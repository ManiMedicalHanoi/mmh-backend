/* ════════════════════════════════════════════════════════════════════
   MMH_WatchMarketDash.gs v1.0 (03/12/2026, người dùng: "dữ liệu tổng hợp quá rối, không biết nhìn thế nào ⇒ dashboard chuẩn theo style Turnover,
   xem real time, công thức theo bộ lọc") — tab "Dashboard" (đầu file) của kho "Thị trường thầu · Ngoại khoa & Nhãn khoa".

   Như Dashboard của file Turnover: KHÔNG ghi số cứng — mọi ô số là công thức đọc thẳng các tab dữ liệu
   ("Bệnh viện × sản phẩm", "Mặt hàng", "Doanh số theo tháng") ⇒ đổi bộ lọc (hàng 6) là số đổi ngay; bộ dựng kho ghi lại dữ liệu ⇒ Dashboard tự theo.
   Bộ lọc: Nhóm sản phẩm · Miền · PIC phụ trách · Tỉnh thành · Nhóm khách hàng · Mức độ ưu tiên · Kỳ kết quả (thị phần hãng / nhà thầu) · FY doanh số.
   Phần: thẻ tổng · 1 Nhóm khách hàng · 2 Theo nhóm sản phẩm · 3 Thị phần hãng · 4 Nhà thầu trúng · 5 Doanh số MMH theo tháng · 6 Top tỉnh · 7 Danh sách ưu tiên.
   Dựng / dựng lại: botMarket {op:'dash'} — bộ dựng kho gọi cuối mỗi lượt (cột tab dữ liệu đổi vẫn đúng: chữ cái cột tra theo tiêu đề lúc dựng);
   lựa chọn bộ lọc đang có được giữ. Bảng phụ ẩn "_DashList" = danh sách thả xuống.
   ════════════════════════════════════════════════════════════════════ */
const WMD = {
  VER: '1.2', TAB: 'Dashboard', LIST: '_DashList', FAC: 'Bệnh viện × sản phẩm', ITEMS: 'Mặt hàng', REV: 'Doanh số theo tháng', INFO: 'Cách đọc',
  ALL: 'Tất cả',
  ST: ['Đang cung cấp (MANI trúng, HĐ còn hiệu lực)', 'Đang mời thầu – có sản phẩm này', 'NPP của MMH đang dự thầu – chờ kết quả',
    'Có kế hoạch LCNT / TBMT mới – chưa rõ danh mục', 'Đã ra thầu – NPP của MMH trượt', 'Đã ra thầu – NPP của MMH không dự', 'Chưa ra thầu (hợp đồng gói gần nhất đã hết)'],
  GRP: ['Dao nhãn khoa', 'Chỉ khâu nhãn khoa', 'Ghim da (kìm đính da)', 'Kìm vi phẫu', 'Móc mở vùng bè'],
  // màu theo Dashboard Turnover (RPT.C)
  C: { navy: '#35506B', blue: '#5B87B8', panel: '#EBEEF7', border: '#DDE3EA', soft: '#F4F7FC', pos: '#4F8F6C', neg: '#B26B7A', gray: '#707070', mark: '#B9C3CE', hi1: '#FAEDF0', hi2: '#FFF4E5' },
  FONT: 'Lexend',
  // ô bộ lọc (hàng 6): [ô, nhãn]
  F: { grp: ['B6', 'NHÓM SẢN PHẨM'], reg: ['C6', 'MIỀN'], pic: ['D6', 'PIC PHỤ TRÁCH'], prov: ['E6', 'TỈNH THÀNH'], st: ['F6', 'NHÓM KHÁCH HÀNG'],
    pr: ['H6', 'MỨC ĐỘ ƯU TIÊN'], per: ['I6', 'KỲ KẾT QUẢ'], fy: ['J6', 'FY DOANH SỐ'] }
};

function wmdCol_(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function wmdQ_(name) { return "'" + String(name).replace(/'/g, "''") + "'"; }
function wmdFy_(d) { return (d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1) - 1958; }

function wmdBuild_(p) {
  const book = wtmkBook_(wtS_(p && p.book) || 'surg');
  const fac = book.getSheetByName(WMD.FAC), items = book.getSheetByName(WMD.ITEMS), rev = book.getSheetByName(WMD.REV);
  if (!fac || fac.getLastColumn() < 5) return { ok: false, error: 'Chưa có tab "' + WMD.FAC + '" — chạy bộ dựng kho trước' };
  const head = function (sh) { return sh ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(wtS_) : []; };
  const HF = head(fac), HI = head(items), HR = head(rev), miss = [];
  const col = function (H, sh, name, req) {   // 'Tab'!X2:X
    const i = H.indexOf(name);
    if (i < 0) { if (req !== false) miss.push(sh ? sh.getName() + ' ▸ ' + name : name); return '""'; }
    const c = wmdCol_(i); return wmdQ_(sh.getName()) + '!$' + c + '$2:$' + c;
  };
  const F = function (n, req) { return col(HF, fac, n, req); }, I = function (n, req) { return col(HI, items, n, req); }, R = function (n, req) { return col(HR, rev, n, req); };
  const fv = function (k) { const m = /^([A-Z]+)(\d+)$/.exec(WMD.F[k][0]); return '$' + m[1] + '$' + m[2]; };   // $B$6
  const eq = function (k, rng) { return '((' + fv(k) + '="' + WMD.ALL + '")+(' + rng + '=' + fv(k) + '))'; };
  const has = function (k, rng) { return '((' + fv(k) + '="' + WMD.ALL + '")+ISNUMBER(SEARCH(' + fv(k) + ',' + rng + ')))'; };
  // điều kiện dòng tab Bệnh viện × sản phẩm (đủ 6 bộ lọc) / Mặt hàng (4 bộ lọc + kỳ) / Doanh số theo tháng (nhóm SP + FY)
  const fBV = F('Bệnh viện'), fGrp = F('Nhóm sản phẩm'), fReg = F('Miền'), fPic = F('PIC phụ trách'), fProv = F('Tỉnh thành'), fSt = F('Nhóm khách hàng'), fPr = F('Mức độ ưu tiên');
  const fNeed = F('Nhu cầu ước tính / năm (cái · sợi)'), fOther = F('Phần hãng khác đang giữ / năm (cơ hội tăng thêm)'), fRev = F('Doanh số MMH đang có (USD / năm)');
  const fAct = F('SL các gói đang hiệu lực (cộng dồn)'), fMani = F('Trong đó MANI'), fHold = F('Hãng đang giữ (gói gần nhất)'), fLeft = F('Còn (tháng)'), fDo = F('Hành động đề xuất');
  const CF = '(LEN(' + fBV + ')>0)*' + eq('grp', fGrp) + '*' + eq('reg', fReg) + '*' + has('pic', fPic) + '*' + eq('prov', fProv) + '*' + eq('st', fSt) + '*' + eq('pr', fPr);
  const iGrp = I('Nhóm sản phẩm'), iReg = I('Miền'), iPic = I('PIC phụ trách'), iProv = I('Tỉnh thành'), iDay = I('Ngày phê duyệt / quyết định'), iBrand = I('Hãng'), iMani = I('Hàng MANI?'),
    iWin = I('Nhà thầu trúng'), iNpp = I('NPP của MMH'), iQty = I('Số lượng (cái / sợi)'), iName = I('Danh mục hàng hóa');
  const iD = 'IF(ISNUMBER(' + iDay + '),' + iDay + ',IFERROR(DATEVALUE(' + iDay + '),0))';
  const per = fv('per'), fyStart = 'DATE(VALUE(MID(' + per + ',3,4))+1958,9,1)';
  const CP = '((' + per + '="' + WMD.ALL + '")+((' + per + '="12 tháng qua")*(' + iD + '>=EDATE(TODAY(),-12)))+(LEFT(' + per + ',2)="FY")*(' + iD + '>=IFERROR(' + fyStart + ',0))*(' + iD + '<IFERROR(EDATE(' + fyStart + ',12),0)))';
  const CI = '(LEN(' + iName + ')>0)*' + eq('grp', iGrp) + '*' + eq('reg', iReg) + '*' + has('pic', iPic) + '*' + eq('prov', iProv) + '*' + CP;
  const rMon = R('Tháng'), rFy = R('FY'), rGrp = R('Nhóm sản phẩm'), rSure = R('Chắc chắn — hàng MANI đang cung cấp (USD)'), rBid = R('Nếu trúng — NPP của MMH đang dự (USD)'), rOpp = R('Cơ hội — SL hãng khác hết hợp đồng (cái · sợi / tháng)');
  const CR = '(' + rFy + '=' + fv('fy') + ')*' + eq('grp', rGrp);
  if (miss.length) return { ok: false, error: 'Thiếu cột: ' + miss.join(' · ') };

  // ── giữ lựa chọn bộ lọc cũ
  const P = PropertiesService.getScriptProperties();
  let sh = book.getSheetByName(WMD.TAB);
  const keep = {};
  if (sh) Object.keys(WMD.F).forEach(function (k) { const v = wtS_(sh.getRange(WMD.F[k][0]).getValue()); if (v) keep[k] = v; });
  const fyNow = wmdFy_(new Date()), fyList = [fyNow - 1, fyNow, fyNow + 1].map(function (n) { return 'FY' + n; });
  const perList = ['12 tháng qua', 'FY' + fyNow, 'FY' + (fyNow - 1), 'FY' + (fyNow - 2), WMD.ALL];

  // ── danh sách thả xuống (tab ẩn)
  let L = book.getSheetByName(WMD.LIST); if (!L) L = book.insertSheet(WMD.LIST);
  L.clear();
  const ul = function (rng) { return '={"' + WMD.ALL + '";IFERROR(SORT(UNIQUE(FILTER(' + rng + ',LEN(' + rng + ')>0))),"")}'; };
  L.getRange(1, 1, 1, 5).setFormulas([[ul(fGrp), ul(fReg), ul(fPic), ul(fProv), '={"' + WMD.ALL + '";IFERROR(SORT(UNIQUE(FILTER(' + fPr + ',LEN(' + fPr + ')>0))),"")}']]);
  L.getRange(1, 6, WMD.ST.length + 1, 1).setValues([[WMD.ALL]].concat(WMD.ST.map(function (s) { return [s]; })));
  L.hideSheet();

  // ── tab Dashboard (dựng lại từ đầu, đặt đầu file)
  if (!sh) sh = book.insertSheet(WMD.TAB, 0);
  try { if (sh.getFilter()) sh.getFilter().remove(); } catch (e) {}
  sh.clear(); sh.clearConditionalFormatRules();
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).breakApart().setDataValidation(null);
  if (sh.getMaxColumns() < 12) sh.insertColumnsAfter(sh.getMaxColumns(), 12 - sh.getMaxColumns());
  if (sh.getMaxRows() < 160) sh.insertRowsAfter(sh.getMaxRows(), 160 - sh.getMaxRows());
  if (sh.getMaxColumns() > 12) sh.deleteColumns(13, sh.getMaxColumns() - 12);
  sh.setHiddenGridlines(true);
  sh.getRange(1, 1, sh.getMaxRows(), 12).setFontFamily(WMD.FONT).setFontSize(10).setFontColor('#333333').setVerticalAlignment('middle');
  [16, 300, 112, 112, 112, 112, 112, 112, 112, 112, 380, 16].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  const C = WMD.C;
  sh.getRange('A1').setValue('MMH_MKDASH v' + WMD.VER).setFontSize(7).setFontColor(C.mark);
  sh.getRange('B2:K2').merge().setValue('THỊ TRƯỜNG THẦU · NGOẠI KHOA & NHÃN KHOA').setFontSize(18).setFontWeight('bold').setFontColor(C.navy);
  sh.getRange('B3:K3').merge().setFormula('="Cả nước, mọi hãng · số liệu tự cập nhật từ các tab dữ liệu (dựng lại 2 lần / ngày)"&IFERROR(" · lần gần nhất "&REGEXEXTRACT(INDEX(' +
    wmdQ_(WMD.INFO) + '!B:B,2),"Lần này: ([^·]+)"),"")&" · đổi ô bộ lọc ở hàng 6 là mọi bảng đổi theo"').setFontColor(C.blue).setFontSize(10);
  sh.setRowHeight(2, 34); sh.setRowHeight(6, 28);

  // bộ lọc
  const lists = { grp: 'A', reg: 'B', pic: 'C', prov: 'D', pr: 'E', st: 'F' };
  Object.keys(WMD.F).forEach(function (k) {
    const a = WMD.F[k][0], r = sh.getRange(a), lab = sh.getRange(a.replace(/\d+$/, '5'));
    lab.setValue(WMD.F[k][1]).setFontSize(8).setFontColor(C.gray).setFontWeight('bold');
    let rule;
    if (lists[k]) rule = SpreadsheetApp.newDataValidation().requireValueInRange(L.getRange(lists[k] + '1:' + lists[k] + '400'), true).setAllowInvalid(false).build();
    else rule = SpreadsheetApp.newDataValidation().requireValueInList(k === 'per' ? perList : fyList, true).setAllowInvalid(false).build();
    const def = k === 'per' ? '12 tháng qua' : k === 'fy' ? 'FY' + fyNow : WMD.ALL;
    r.setDataValidation(rule).setValue(keep[k] || def).setBackground('#FFFFFF').setFontColor(C.navy).setFontWeight('bold')
      .setBorder(true, true, true, true, false, false, C.border, SpreadsheetApp.BorderStyle.SOLID);
  });
  sh.getRange('F5:G5').merge(); sh.getRange('F6:G6').merge();
  sh.getRange('B7:K7').merge().setValue('Nhóm khách hàng / Mức độ ưu tiên chỉ lọc bảng theo bệnh viện (thẻ, phần 1, 2, 6, 7). Kỳ kết quả lọc phần 3, 4. FY doanh số lọc phần 5.')
    .setFontSize(8).setFontColor(C.gray).setFontStyle('italic');
  sh.setFrozenRows(7);

  let row = 9;
  const band = function (title) {
    sh.getRange(row, 2, 1, 10).merge().setValue(title).setFontWeight('bold').setFontSize(11).setFontColor(C.navy).setBackground(C.panel);
    sh.setRowHeight(row, 26); row += 1;
  };
  const hdr = function (r, c, labels, wrap) {
    sh.getRange(r, c, 1, labels.length).setValues([labels]).setFontWeight('bold').setFontSize(9).setFontColor(C.navy).setBackground(C.soft)
      .setWrap(true).setVerticalAlignment('middle').setHorizontalAlignment('center')
      .setBorder(true, true, true, true, true, true, C.border, SpreadsheetApp.BorderStyle.SOLID);
    sh.getRange(r, c).setHorizontalAlignment('left');
    sh.setRowHeight(r, wrap ? 40 : 26);
  };
  const box = function (r, c, h, w) { sh.getRange(r, c, h, w).setBorder(true, true, true, true, null, true, C.border, SpreadsheetApp.BorderStyle.SOLID); };
  const lt = function (body) { return '=ARRAYFORMULA(LET(m,' + CF + ',' + body + '))'; };
  const sumF = function (rng, extra) { return 'IFERROR(SUM(FILTER(' + rng + ',m' + (extra ? '*' + extra : '') + ')),0)'; };
  const cntF = function (extra) { return 'IFERROR(ROWS(FILTER(' + fBV + ',m' + (extra ? '*' + extra : '') + ')),0)'; };
  const bvF = function (extra) { return 'IFERROR(ROWS(UNIQUE(FILTER(' + fBV + ',m' + (extra ? '*' + extra : '') + '))),0)'; };
  const stIs = function (i) { return '(' + fSt + '="' + WMD.ST[i] + '")'; };

  // ── thẻ tổng (9 thẻ B..J)
  band('TỔNG QUAN (theo bộ lọc)');
  const cards = [
    ['BỆNH VIỆN', lt(bvF()), '#,##0', lt('"trên "&TEXT(' + cntF() + ',"#,##0")&" dòng bệnh viện × sản phẩm"')],
    ['NHU CẦU / NĂM', lt(sumF(fNeed)), '#,##0', '="cái · sợi (ước tính)"'],
    ['THỊ PHẦN MANI', lt('IFERROR(' + sumF(fMani) + '/' + sumF(fAct) + ',0)'), '0.0%', '="SL các hợp đồng đang hiệu lực"'],
    ['DOANH SỐ MMH ĐANG CÓ', lt(sumF(fRev)), '#,##0', '="USD / năm (hàng MANI đang cung cấp)"'],
    ['ĐANG CUNG CẤP', lt(cntF(stIs(0))), '#,##0', '="dòng MANI trúng, HĐ còn hiệu lực"'],
    ['MỜI THẦU / KH MỚI', lt(cntF('(' + stIs(1) + '+' + stIs(3) + ')')), '#,##0', '="đang mời thầu + có kế hoạch, TBMT mới"'],
    ['NPP ĐANG DỰ', lt(cntF(stIs(2))), '#,##0', '="chờ kết quả"'],
    ['ƯU TIÊN CAO', lt(cntF('(LEFT(' + fPr + ',1)="1")+(LEFT(' + fPr + ',1)="2")')), '#,##0', '="mức 1 Rất cao + 2 Cao"'],
    ['CƠ HỘI / NĂM', lt(sumF(fOther)), '#,##0', '="SL hãng khác đang giữ (cái · sợi)"']];
  cards.forEach(function (cd, i) {
    const c = 2 + i;
    sh.getRange(row, c).setValue(cd[0]).setFontSize(8).setFontColor(C.gray).setFontWeight('bold').setWrap(true);
    sh.getRange(row + 1, c).setFormula(cd[1]).setNumberFormat(cd[2]).setFontSize(17).setFontWeight('bold').setFontColor(i === 3 ? C.pos : C.navy);
    sh.getRange(row + 2, c).setFormula(cd[3]).setFontSize(8).setFontColor(C.gray).setWrap(true).setVerticalAlignment('top');
    sh.getRange(row, c, 3, 1).setBackground('#FFFFFF').setBorder(true, true, true, true, false, false, C.border, SpreadsheetApp.BorderStyle.SOLID);
  });
  sh.setRowHeight(row + 1, 36); sh.setRowHeight(row + 2, 34);
  row += 4;

  // ── 1. Nhóm khách hàng
  band('1 · NHÓM KHÁCH HÀNG — mỗi bệnh viện × nhóm sản phẩm thuộc đúng 1 nhóm');
  hdr(row, 2, ['Nhóm khách hàng', 'Số dòng BV × SP', 'Số bệnh viện', 'Nhu cầu / năm (cái · sợi)', 'Doanh số MMH (USD / năm)', 'Hãng khác giữ / năm (cái · sợi)'], true);
  const r1 = row + 1;
  WMD.ST.forEach(function (s, i) {
    const r = r1 + i, x = stIs(i);
    sh.getRange(r, 2).setValue(s);
    sh.getRange(r, 3, 1, 5).setFormulas([[lt(cntF(x)), lt(bvF(x)), lt(sumF(fNeed, x)), lt(sumF(fRev, x)), lt(sumF(fOther, x))]]);
  });
  const rt1 = r1 + WMD.ST.length;
  sh.getRange(rt1, 2).setValue('Tổng');
  sh.getRange(rt1, 3, 1, 5).setFormulas([['=SUM(C' + r1 + ':C' + (rt1 - 1) + ')', lt(bvF()), '=SUM(E' + r1 + ':E' + (rt1 - 1) + ')', '=SUM(F' + r1 + ':F' + (rt1 - 1) + ')', '=SUM(G' + r1 + ':G' + (rt1 - 1) + ')']]);
  sh.getRange(rt1, 2, 1, 6).setFontWeight('bold').setBackground(C.soft);
  sh.getRange(r1, 3, WMD.ST.length + 1, 5).setNumberFormat('#,##0');
  box(r1, 2, WMD.ST.length + 1, 6);
  sh.getRange(r1, 2, 1, 6).setBackground('#EAF4EE');
  row = rt1 + 2;

  // ── 2. Theo nhóm sản phẩm
  band('2 · THEO NHÓM SẢN PHẨM');
  hdr(row, 2, ['Nhóm sản phẩm', 'Số bệnh viện', 'Nhu cầu / năm (cái · sợi)', 'SL hợp đồng đang hiệu lực', 'Trong đó MANI', 'Thị phần MANI', 'Mời thầu / KH mới (dòng)', 'NPP đang dự (dòng)', 'Doanh số MMH (USD / năm)'], true);
  const r2 = row + 1;
  WMD.GRP.forEach(function (g, i) {
    const r = r2 + i, x = '(' + fGrp + '="' + g + '")';
    sh.getRange(r, 2).setValue(g);
    sh.getRange(r, 3, 1, 8).setFormulas([[lt(bvF(x)), lt(sumF(fNeed, x)), lt(sumF(fAct, x)), lt(sumF(fMani, x)), '=IFERROR(F' + r + '/E' + r + ',"")',
      lt(cntF(x + '*(' + stIs(1) + '+' + stIs(3) + ')')), lt(cntF(x + '*' + stIs(2))), lt(sumF(fRev, x))]]);
  });
  const rt2 = r2 + WMD.GRP.length;
  sh.getRange(rt2, 2).setValue('Tổng');
  sh.getRange(rt2, 3, 1, 8).setFormulas([[lt(bvF()), '=SUM(D' + r2 + ':D' + (rt2 - 1) + ')', '=SUM(E' + r2 + ':E' + (rt2 - 1) + ')', '=SUM(F' + r2 + ':F' + (rt2 - 1) + ')',
    '=IFERROR(F' + rt2 + '/E' + rt2 + ',"")', '=SUM(H' + r2 + ':H' + (rt2 - 1) + ')', '=SUM(I' + r2 + ':I' + (rt2 - 1) + ')', '=SUM(J' + r2 + ':J' + (rt2 - 1) + ')']]);
  sh.getRange(rt2, 2, 1, 9).setFontWeight('bold').setBackground(C.soft);
  sh.getRange(r2, 3, WMD.GRP.length + 1, 8).setNumberFormat('#,##0'); sh.getRange(r2, 7, WMD.GRP.length + 1, 1).setNumberFormat('0.0%');
  box(r2, 2, WMD.GRP.length + 1, 9);
  row = rt2 + 2;

  // ── 3 + 4. Thị phần hãng · Nhà thầu trúng (tab Mặt hàng, theo kỳ)
  const TOP = 12;
  band('3 · THỊ PHẦN HÃNG (số lượng trúng thầu)          ·          4 · NHÀ THẦU TRÚNG (số lượng)          — theo Kỳ kết quả');
  hdr(row, 2, ['Hãng', 'SL (cái · sợi)', 'Thị phần', '']);
  hdr(row, 7, ['Nhà thầu trúng', 'SL (cái · sợi)', 'Thị phần', 'NPP của MMH']);
  sh.getRange(row, 7).setHorizontalAlignment('left');
  const r3 = row + 1;
  // gộp cách viết khác nhau của cùng 1 hãng: chữ HOA, bỏ "Công ty TNHH / CP" đầu tên và "Inc / Ltd / Co…" cuối tên (so sánh của Sheets không phân biệt hoa thường, UNIQUE thì có ⇒ phải chuẩn hoá)
  const nrm = function (x) { return 'TRIM(REGEXREPLACE(REGEXREPLACE(REGEXREPLACE(UPPER(' + x + '),"\\s*[/(].*$",""),"^(CÔNG TY|CTY)\\s*(TNHH|CỔ PHẦN|CP)?\\s*",""),"([,.]?\\s*(CO\\.?,? ?LTD|INC|LTD|LLC|LIMITED|CORP|CORPORATION|PVT\\.? LTD|PRIVATE LIMITED|CO))?[,.\\s]*$",""))'; };
  const lbBrand = 'IF(' + iMani + '="MANI","MANI",IF(LEN(' + iBrand + ')=0,"(KHÔNG GHI HÃNG)",' + nrm(iBrand) + '))';
  const topHead = function (label) {
    return 'LET(m,' + CI + ',b,FILTER(' + label + ',m),q,FILTER(' + iQty + ',m),u,UNIQUE(b),s,MAP(u,LAMBDA(x,SUM(FILTER(q,b=x)))),tot,SUM(q),' +
      't,ARRAY_CONSTRAIN(SORT(HSTACK(u,s),2,FALSE),' + TOP + ',2),';
  };
  sh.getRange(r3, 2).setFormula('=IFERROR(ARRAYFORMULA(' + topHead(lbBrand) +
    'HSTACK(t,CHOOSECOLS(t,2)/tot,MAP(CHOOSECOLS(t,2)/tot,LAMBDA(p,REPT("█",ROUND(p*30))))))),"Không có dữ liệu trong kỳ")');
  sh.getRange(r3, 7).setFormula('=IFERROR(ARRAYFORMULA(' + topHead('IF(LEN(' + iWin + ')=0,"(KHÔNG GHI)",TRIM(UPPER(' + iWin + ')))') +
    'HSTACK(t,CHOOSECOLS(t,2)/tot,MAP(CHOOSECOLS(t,1),LAMBDA(x,IFERROR(INDEX(FILTER(' + iNpp + ',TRIM(UPPER(' + iWin + '))=x,LEN(' + iNpp + ')>0),1),"")))))),"Không có dữ liệu trong kỳ")');
  sh.getRange(r3, 3, TOP, 1).setNumberFormat('#,##0'); sh.getRange(r3, 4, TOP, 1).setNumberFormat('0.0%'); sh.getRange(r3, 5, TOP, 1).setFontColor(C.blue).setFontSize(8);
  sh.getRange(r3, 8, TOP, 1).setNumberFormat('#,##0'); sh.getRange(r3, 9, TOP, 1).setNumberFormat('0.0%'); sh.getRange(r3, 10, TOP, 1).setFontColor(C.pos).setFontWeight('bold');
  sh.getRange(r3, 7, TOP, 1).setWrap(true);
  box(r3, 2, TOP, 4); box(r3, 7, TOP, 4);
  row = r3 + TOP + 1;

  // ── 5. Doanh số theo tháng · 6. Top tỉnh
  band('5 · DOANH SỐ MMH THEO THÁNG (theo FY doanh số)          ·          6 · TOP TỈNH THEO NHU CẦU');
  hdr(row, 2, ['Tháng', 'Chắc chắn (USD)', 'Nếu NPP trúng (USD)', 'Cơ hội (SL / tháng)'], true);
  hdr(row, 7, ['Tỉnh thành', 'Số bệnh viện', 'Nhu cầu / năm', 'Doanh số MMH (USD / năm)'], true);
  sh.getRange(row, 7).setHorizontalAlignment('left');
  const r5 = row + 1, MON = 12, TOPP = 15;
  sh.getRange(r5, 2).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CR + ',mo,FILTER(' + rMon + ',m),u,UNIQUE(mo),HSTACK(u,MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + rSure + ',m),mo=x)))),' +
    'MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + rBid + ',m),mo=x)))),MAP(u,LAMBDA(x,SUM(FILTER(FILTER(' + rOpp + ',m),mo=x))))))),"Chưa có số liệu cho FY này")');
  sh.getRange(r5 + MON, 2).setValue('Cộng FY');
  sh.getRange(r5 + MON, 3, 1, 3).setFormulas([['=SUM(C' + r5 + ':C' + (r5 + MON - 1) + ')', '=SUM(D' + r5 + ':D' + (r5 + MON - 1) + ')', '=SUM(E' + r5 + ':E' + (r5 + MON - 1) + ')']]);
  sh.getRange(r5 + MON, 2, 1, 4).setFontWeight('bold').setBackground(C.soft);
  sh.getRange(r5, 2, MON, 1).setNumberFormat('mm/yyyy').setHorizontalAlignment('left');
  sh.getRange(r5, 3, MON + 1, 3).setNumberFormat('#,##0');
  sh.getRange(r5, 3, MON + 1, 1).setFontColor(C.pos);
  box(r5, 2, MON + 1, 4);
  sh.getRange(r5, 7).setFormula('=IFERROR(ARRAYFORMULA(LET(m,' + CF + ',p,FILTER(' + fProv + ',m),bv,FILTER(' + fBV + ',m),nd,FILTER(' + fNeed + ',m),rv,FILTER(' + fRev + ',m),u,UNIQUE(p),' +
    't,HSTACK(u,MAP(u,LAMBDA(x,ROWS(UNIQUE(FILTER(bv,p=x))))),MAP(u,LAMBDA(x,SUM(FILTER(nd,p=x)))),MAP(u,LAMBDA(x,SUM(FILTER(rv,p=x))))),ARRAY_CONSTRAIN(SORT(t,3,FALSE),' + TOPP + ',4))),"Không có dữ liệu")');
  sh.getRange(r5, 8, TOPP, 3).setNumberFormat('#,##0');
  box(r5, 7, TOPP, 4);
  row = r5 + Math.max(MON + 1, TOPP) + 1;

  // ── 7. Danh sách ưu tiên
  const TOPL = 40;
  band('7 · DANH SÁCH ƯU TIÊN (' + TOPL + ' dòng đầu theo mức độ ưu tiên — đủ danh sách ở tab "' + WMD.FAC + '")');
  hdr(row, 2, ['Bệnh viện', 'Mức độ ưu tiên', 'Nhóm khách hàng', 'Tỉnh thành', 'Nhóm sản phẩm', 'Hãng đang giữ', 'Còn (tháng)', 'Nhu cầu / năm', 'PIC phụ trách', 'Hành động đề xuất'], true);
  const r7 = row + 1;
  sh.getRange(r7, 2).setFormula('=IFERROR(ARRAYFORMULA(ARRAY_CONSTRAIN(FILTER(HSTACK(' + [fBV, fPr, fSt, fProv, fGrp, fHold, fLeft, fNeed, fPic, fDo].join(',') + '),' + CF + '),' + TOPL + ',10)),"Không có dòng nào khớp bộ lọc")');
  sh.getRange(r7, 2, TOPL, 10).setWrap(true).setVerticalAlignment('top').setFontSize(9);
  sh.getRange(r7, 8, TOPL, 2).setNumberFormat('#,##0').setHorizontalAlignment('right');
  box(r7, 2, TOPL, 10);
  const rules = [
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEFT($C' + r7 + ',1)="1"').setBackground(C.hi1).setRanges([sh.getRange(r7, 2, TOPL, 10)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=LEFT($C' + r7 + ',1)="2"').setBackground(C.hi2).setRanges([sh.getRange(r7, 2, TOPL, 10)]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(ISNUMBER(C' + r3 + '),$B' + r3 + '="MANI")').setFontColor(C.pos).setBold(true).setRanges([sh.getRange(r3, 2, TOP, 3)]).build()];
  sh.setConditionalFormatRules(rules);
  row = r7 + TOPL + 1;
  sh.getRange(row, 2, 1, 10).merge().setValue('Cách tính: tab "' + WMD.INFO + '". Dashboard chỉ đọc các tab dữ liệu — không sửa số ở đây; sửa bộ lọc ở hàng 6.')
    .setFontSize(8).setFontColor(C.gray);
  if (sh.getMaxRows() > row + 5) sh.deleteRows(row + 6, sh.getMaxRows() - row - 5);

  book.setActiveSheet(sh); book.moveActiveSheet(1);
  P.setProperty('WMD_LAST', JSON.stringify({ at: wtNow_(), v: WMD.VER }));
  return { ok: true, v: WMD.VER, url: book.getUrl() + '#gid=' + sh.getSheetId(), rows: row, filters: keep };
}
