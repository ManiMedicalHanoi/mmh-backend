/**
 * MMH — Competitor Benchmark: cột "Tiệt trùng" (S) + bảng C "thị phần & giá bán lẻ theo tiệt trùng" (07/12/2026, người dùng yêu cầu)
 * ?action=nbSterile&key=…&op=dry|run
 *   dry  = chỉ đọc vùng sẽ ghi (S12:S113, A119:K175) + báo ô đang có dữ liệu
 *   run  = sao lưu tab ẩn rồi ghi: S = CÔNG THỨC đọc trạng thái cuối cột C (sửa C ⇒ S tự đổi),
 *          bảng C = công thức SUMIFS / MINIFS / AVERAGEIFS / MAXIFS theo S, L (thị phần), J (giá / vỉ), M (giá / cây), O (M × L)
 *          + danh sách trâm vô trùng xếp theo thị phần (SORT / FILTER).
 * Không đụng cột A–R, bảng A.
 */
var NBS = { FIRST: 14, LAST: 113, TOP: 119, END: 175,
  ST: ['Có', 'Có cả 2 bản', 'Không', 'Nhiều khả năng không', 'Chưa xác minh'] };

function nbsColFx_(r) {
  var c = 'LOWER($C' + r + ')';
  return '=IF($D' + r + '="","",IF(REGEXMATCH(' + c + ',"có bản vô trùng"),"Có cả 2 bản",IF(REGEXMATCH(' + c + ',"chưa xác minh"),"Chưa xác minh",' +
    'IF(REGEXMATCH(' + c + ',"nhiều khả năng không"),"Nhiều khả năng không",IF(REGEXMATCH(' + c + ',"không vô trùng"),"Không",' +
    'IF(REGEXMATCH(' + c + ',"vô trùng"),"Có","Chưa xác minh"))))))';
}
function nbsSemi_(f) {   // đổi dấu , ngoài ngoặc kép ⇒ ; (file vùng VN)
  var o = '', q = false;
  for (var i = 0; i < f.length; i++) { var ch = f[i]; if (ch === '"') q = !q; o += (!q && ch === ',') ? ';' : ch; }
  return o;
}

function nbSterile_(p) {
  var op = p.op || 'dry', ss = nbSs_(), sh = ss.getSheetByName(NB.SHEET);
  var F = NBS.FIRST, L = NBS.LAST, n = L - F + 1, T = NBS.TOP;
  var rg = function (c) { return '$' + c + '$' + F + ':$' + c + '$' + L; };
  var used = [];
  var blk = sh.getRange(T, 1, NBS.END - T + 1, 11).getDisplayValues();
  blk.forEach(function (r, i) { if (r.join('') !== '') used.push((T + i) + ':' + r.join('|').slice(0, 80)); });
  var sCol = sh.getRange(12, 19, n + 2, 1).getDisplayValues().map(function (r) { return r[0]; }).filter(String);
  var notes = sh.getRange(114, 1, 5, 3).getDisplayValues().map(function (r) { return r.join(' | '); });
  if (op === 'dry') return { ok: true, op: op, sUsed: sCol.slice(0, 10), blockUsed: used.slice(0, 20), notes: notes, sample: nbsColFx_(F) };
  if (op !== 'run') return { ok: false, code: 'OP' };
  var hdr = sh.getRange('A12:R12').getDisplayValues()[0].join('|');
  if (!/Hãng/.test(hdr) || !/Thị phần/i.test(hdr)) return { ok: false, code: 'LAYOUT', hdr: hdr };
  var own = used.filter(function (x) { return !/TIỆT TRÙNG|Tiệt trùng|Nhóm|Có|Không|Chưa xác minh|Tổng|Danh sách|JIZAI|Hãng/.test(x); });
  if (own.length && p.force !== '1') return { ok: false, code: 'BUSY', blockUsed: used.slice(0, 20) };

  /* sao lưu S + vùng bảng C */
  var name = '_Backup TT ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd-MM HH.mm');
  var bk = ss.insertSheet(name);
  bk.getRange(1, 1).setValue('Sao lưu S12:S113 (cột 1) + A119:K175 (cột 3–13) trước khi ghi cột Tiệt trùng');
  bk.getRange(2, 1, n + 2, 1).setValues(sh.getRange(12, 19, n + 2, 1).getFormulas().map(function (r, i) { return [r[0] || sh.getRange(12 + i, 19).getValue()]; }));
  bk.getRange(2, 3, NBS.END - T + 1, 11).setValues(sh.getRange(T, 1, NBS.END - T + 1, 11).getValues());
  bk.hideSheet();

  var semi = false;
  function put(range, fx) { range.setFormulas(fx.map(function (r) { return r.map(function (f) { return semi && f ? nbsSemi_(f) : f; }); })); }

  /* 1. cột S */
  sh.getRange('S12').setValue('Tiệt trùng\n(Có / Có cả 2 bản / Không / Nhiều khả năng không / Chưa xác minh)');
  sh.getRange('S13').setValue('AUTO (theo cột C)');
  sh.getRange('R12:R13').copyFormatToRange(sh, 19, 19, 12, 13);
  var colFx = []; for (var r = F; r <= L; r++) colFx.push([nbsColFx_(r)]);
  put(sh.getRange(F, 19, n, 1), colFx);
  SpreadsheetApp.flush();
  if (/#ERROR|#NAME|#N\/A/.test(sh.getRange(F, 19).getDisplayValue())) { semi = true; put(sh.getRange(F, 19, n, 1), colFx); SpreadsheetApp.flush(); }
  sh.setColumnWidth(19, 150);

  /* 2. bảng C */
  sh.getRange(T, 1, NBS.END - T + 1, 11).clearContent();
  sh.getRange(T, 1).setValue('C. TIỆT TRÙNG — THỊ PHẦN NHẬP KHẨU (01/2025–05/2026) & GIÁ BÁN LẺ VIỆT NAM (VND)').setFontWeight('bold');
  sh.getRange(T + 1, 1).setValue('Tự tính từ bảng B: cột S (Tiệt trùng), L (Thị phần), J (Giá / vỉ), M (Giá / cây). Giá chỉ tính dòng có giá. Sửa cột C hoặc S ⇒ bảng tự cập nhật.')
    .setFontStyle('italic');
  var H = [['Tiệt trùng', 'Số loại trâm', 'Thị phần nhập khẩu', 'Số loại có giá', 'Giá / vỉ thấp nhất', 'Giá / vỉ trung bình', 'Giá / vỉ cao nhất',
    'Giá / cây thấp nhất', 'Giá / cây trung bình', 'Giá / cây cao nhất', 'Giá / cây TB theo thị phần']];
  sh.getRange(T + 2, 1, 1, 11).setValues(H).setFontWeight('bold').setWrap(true).setBackground('#E7E6E6');
  var S = rg('S'), Lr = rg('L'), J = rg('J'), M = rg('M'), O = rg('O');
  var rows = NBS.ST.concat(['Tổng bảng B']);
  sh.getRange(T + 3, 1, rows.length, 1).setValues(rows.map(function (x) { return [x]; }));
  var fx = rows.map(function (s, i) {
    var r = T + 3 + i, a = '$A' + r, tot = (s === 'Tổng bảng B');
    var cs = tot ? '' : ',' + S + ',' + a;
    var cnt = tot ? '=COUNTIF(' + rg('D') + ',"?*")' : '=COUNTIFS(' + S + ',' + a + ')';
    var D = '$D' + r;
    return [cnt,
      '=SUMIFS(' + Lr + cs + ')'.replace('SUMIFS(' + Lr + ')', 'SUM(' + Lr + ')'),
      '=COUNTIFS(' + J + ',">0"' + cs + ')',
      '=IF(' + D + '=0,"",MINIFS(' + J + ',' + J + ',">0"' + cs + '))',
      '=IF(' + D + '=0,"",AVERAGEIFS(' + J + ',' + J + ',">0"' + cs + '))',
      '=IF(' + D + '=0,"",MAXIFS(' + J + ',' + J + ',">0"' + cs + '))',
      '=IF(' + D + '=0,"",MINIFS(' + M + ',' + M + ',">0"' + cs + '))',
      '=IF(' + D + '=0,"",AVERAGEIFS(' + M + ',' + M + ',">0"' + cs + '))',
      '=IF(' + D + '=0,"",MAXIFS(' + M + ',' + M + ',">0"' + cs + '))',
      '=IFERROR(SUMIFS(' + O + cs + ')/SUMIFS(' + Lr + ',' + M + ',">0"' + cs + '),"")'];
  });
  fx.forEach(function (r) { if (/^=SUMIFS\(\$L\$14:\$L\$113\)$/.test(r[1])) r[1] = '=SUM(' + Lr + ')'; if (/^=IFERROR\(SUMIFS\(\$O\$14:\$O\$113\)/.test(r[9])) r[9] = r[9].replace('SUMIFS(' + O + ')', 'SUM(' + O + ')'); });
  put(sh.getRange(T + 3, 2, rows.length, 10), fx);
  var rj = T + 3 + rows.length;
  sh.getRange(rj, 1).setValue('JIZAI (Mani) — tham khảo');
  put(sh.getRange(rj, 3, 1, 1), [['=$I$7']]);
  sh.getRange(rj + 1, 1).setValue('Tổng thị trường (bảng B + JIZAI)');
  put(sh.getRange(rj + 1, 3, 1, 1), [['=C' + (rj - 1) + '+C' + rj]]);
  sh.getRange(T + 3 + rows.length - 1, 1, 1, 11).setFontWeight('bold');
  sh.getRange(T + 3, 3, rows.length + 2, 1).setNumberFormat('0.00%');
  sh.getRange(T + 3, 5, rows.length, 7).setNumberFormat('#,##0');
  sh.getRange(T + 2, 1, rows.length + 3, 11).setBorder(true, true, true, true, true, true, '#BFBFBF', SpreadsheetApp.BorderStyle.SOLID);

  /* 3. danh sách trâm có tiệt trùng */
  var lt = rj + 3;
  sh.getRange(lt, 1).setValue('Danh sách trâm CÓ tiệt trùng (Có + Có cả 2 bản), xếp theo thị phần').setFontWeight('bold');
  sh.getRange(lt + 1, 1, 1, 7).setValues([['Hãng', 'Tên sản phẩm', 'Tiệt trùng', 'Thị phần', 'Giá / vỉ', 'Số cây / vỉ', 'Giá / cây']])
    .setFontWeight('bold').setBackground('#E7E6E6');
  var rr = '$D$' + F + ':$S$' + L;
  put(sh.getRange(lt + 2, 1, 1, 1), [['=IFERROR(CHOOSECOLS(SORT(FILTER(' + rr + ',(' + S + '="Có")+(' + S + '="Có cả 2 bản")),9,FALSE),1,2,16,9,7,5,10),"Chưa có dòng nào")']]);
  sh.getRange(lt + 2, 4, 40, 1).setNumberFormat('0.00%');
  sh.getRange(lt + 2, 5, 40, 1).setNumberFormat('#,##0');
  sh.getRange(lt + 2, 7, 40, 1).setNumberFormat('#,##0');
  SpreadsheetApp.flush();

  var out = sh.getRange(T, 1, NBS.END - T + 1, 11).getDisplayValues();
  var bad = []; out.forEach(function (r, i) { r.forEach(function (x, j) { if (/^#/.test(x)) bad.push((T + i) + ':' + j + ' ' + x); }); });
  if (bad.length && !semi) {   // thử lại với dấu ;
    semi = true; put(sh.getRange(T + 3, 2, rows.length, 10), fx);
    put(sh.getRange(lt + 2, 1, 1, 1), [[sh.getRange(lt + 2, 1).getFormula() || '']]);
    SpreadsheetApp.flush();
    out = sh.getRange(T, 1, NBS.END - T + 1, 11).getDisplayValues();
    bad = []; out.forEach(function (r, i) { r.forEach(function (x, j) { if (/^#/.test(x)) bad.push((T + i) + ':' + j + ' ' + x); }); });
  }
  var sv = sh.getRange(F, 4, n, 16).getDisplayValues().filter(function (r) { return r[0]; }).map(function (r) { return r[0] + ' · ' + r[1] + ' ⇒ ' + r[15]; });
  return { ok: !bad.length, op: op, backup: name, semi: semi, bad: bad.slice(0, 20),
    table: out.filter(function (r) { return r.join(''); }).map(function (r) { return r.join(' | '); }), col: sv };
}
function nbCotTietTrung() { var r = nbSterile_({ op: 'run' }); Logger.log(JSON.stringify(r, null, 1)); return r; }
