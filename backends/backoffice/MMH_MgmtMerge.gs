/* ════════════════════════════════════════════════════════════════════
   MMH_MgmtMerge.gs v1.0 (28/12/2026) — GỘP PHẦN MANAGEMENT VÀO FILE BACK OFFICE (Giám đốc yêu cầu). CHỈ ở backoffice.
   Chép MỌI Key task + Sub-task của file "MMH TASK TRACKER FY67 FY68" (tab TASK TRACKER) xuống CUỐI sheet WEEKY new, giữ đúng thứ tự, tên, PIC, kết quả
   (cả link trong ô), ngày, trạng thái, %, giờ làm. Không gộp / sửa / xoá Key task nào (Giám đốc sẽ tự sắp xếp lại cấu trúc sau).
   · Bỏ qua dòng "Lịch công tác" đồng bộ tự động: rhxTripSync của Back Office tự ghi chuyến đi của Giám đốc (rhxInScope, sau khi gộp).
   · Loại việc "Back office-HR-GA" ⇒ "HR-GA" (tên trong Master của Back Office).
   · Chép theo: sổ deadline bị miss (KBI), yêu cầu gia hạn, nhật ký hoạt động, nhật ký gửi báo cáo. Số No. cũ đổi sang số mới; việc không còn trên sheet ⇒ "M<số cũ>".
   · Bảng số cũ ⇒ số mới: sheet ẨN _GOP_MANAGEMENT (mgMap trả cho app để link email cũ #task=management:… mở đúng việc).
   · File Management GIỮ NGUYÊN làm bản lưu: đổi tên file + tab, các sổ đã chuyển đổi tên để hệ thống KPI / email không đếm 2 lần.
   Gọi: ?action=mgMove&key=<8 ký tự cuối SS_ID>&op=status | dry | run   (run chỉ chạy được 1 lần — Script Property MG_DONE)
   ════════════════════════════════════════════════════════════════════ */
var MG = {
  VER: '1.0', SRC_ID: '1bcclUW00gFGHiAu8A5y2PiiEhvv66dEbI0URS9L4OVQ', TAB: 'TASK TRACKER', FIRST: 5, HDR: 3,
  PROP: 'MG_DONE', MAP: '_GOP_MANAGEMENT', TYPE: { 'back office-hr-ga': 'HR-GA' }, TZ: 'Asia/Ho_Chi_Minh'
};
function mgMerged_(){ try{ return PropertiesService.getScriptProperties().getProperty(MG.PROP) || ''; }catch(e){ return ''; } }
function mgS_(v){ return String(v == null ? '' : v).trim(); }
function mgN_(v){ return mgS_(v).replace(/\s+/g, ' ').toLowerCase(); }
function mgIsDate_(v){ return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime()); }
/* ngày ⇒ chữ yyyy-mm-dd (Sheet tự đọc thành ngày, không bao giờ đảo ngày ↔ tháng) */
function mgDay_(v, tz){ return mgIsDate_(v) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v; }
/* chữ dễ bị Sheet đổi kiểu ("202610", "=…", "3/9") ⇒ thêm dấu nháy để giữ nguyên là chữ */
function mgTxt_(v){ return (typeof v === 'string' && (/^[=+']/.test(v) || /^[\d\s.,:\/\-%]+$/.test(v))) ? "'" + v : v; }
function mgHm_(v){ if(mgIsDate_(v)) return Utilities.formatDate(v, MG.TZ, 'HH:mm'); var m = /(\d{1,2}):(\d{2})/.exec(mgS_(v)); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }

/* đọc file Management ⇒ danh sách dòng cần chép */
function mgPlan_(){
  var book = SpreadsheetApp.openById(MG.SRC_ID), sh = book.getSheetByName(MG.TAB);
  if(!sh) return { err:'Không thấy tab "' + MG.TAB + '" trong file Management (đã gộp rồi?).' };
  var tz = book.getSpreadsheetTimeZone() || MG.TZ, last = sh.getLastRow(), n = last - MG.FIRST + 1, w = Math.max(27, sh.getLastColumn());
  if(n < 1) return { err:'File Management không có dữ liệu.' };
  if(sh.getMaxColumns() < w) w = sh.getMaxColumns();
  var V = sh.getRange(MG.FIRST, 1, n, w).getValues(), hd = sh.getRange(MG.HDR, 1, 1, w).getValues()[0], R = null, tmC = -1, stC = -1, enC = -1;
  try{ R = sh.getRange(MG.FIRST, 9, n, 1).getRichTextValues(); }catch(e){}
  hd.forEach(function(h, i){ h = mgS_(h); if(/^giờ làm/i.test(h)) tmC = i; else if(/^start time/i.test(h)) stC = i; else if(/^end time/i.test(h)) enC = i; });
  var out = [], skip = { blank:0, trip:0, orphan:0 }, inTrip = false, hasKey = false, fixed = [];
  V.forEach(function(r, i){
    var key = mgS_(r[5]), sub = mgS_(r[6]);
    if(!key && !sub){ skip.blank++; return; }
    var flag = mgS_(r[22]);
    if(key){ inTrip = flag === 'trip-key'; hasKey = true; }
    if(/^trip/.test(flag)){ skip.trip++; return; }
    if(!key && !hasKey){ skip.orphan++; return; }
    var tm = tmC >= 0 ? mgS_(r[tmC]) : '';
    if(!tm && stC >= 0){ var a = mgHm_(r[stC]), b = enC >= 0 ? mgHm_(r[enC]) : ''; if(a && a !== '00:00') tm = a + (b && b > a ? '-' + b : ''); }
    var ty = mgS_(r[4]);
    out.push({ src:MG.FIRST + i, old:mgS_(r[1]).replace(/\.0$/, ''), isKey:!!key, inTrip:inTrip && !key, month:r[3], type:MG.TYPE[ty.toLowerCase()] || ty,
      key:r[5], sub:r[6], pic:mgS_(r[7]), res:r[8], rich:(R && R[i] && R[i][0]) || null,
      start:mgDay_(r[9], tz), planned:mgDay_(r[10], tz), revised:mgDay_(r[11], tz), status:mgS_(r[13]), pct:mgIsDate_(r[14]) ? '' : r[14], actual:mgDay_(r[15], tz), tm:tm });
    /* ô % gõ nhầm ngày xong (dòng gốc 81: "21/08/2026") ⇒ đưa ngày về cột Actual finish, % theo trạng thái */
    var o = out[out.length - 1], dm = typeof o.pct === 'string' ? /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(o.pct.trim()) : null;
    if(dm){ if(!mgS_(o.actual)) o.actual = dm[3] + '-' + ('0' + dm[2]).slice(-2) + '-' + ('0' + dm[1]).slice(-2); o.pct = /complet/i.test(o.status) ? 1 : ''; fixed.push(o.src); }
  });
  /* việc người dùng tự thêm dưới key "Lịch công tác" (không phải dòng đồng bộ) ⇒ không có key để chứa: báo ra, không chép im lặng */
  var lost = out.filter(function(x){ return x.inTrip; }); out = out.filter(function(x){ return !x.inTrip; });
  return { book:book, sh:sh, tz:tz, items:out, skip:skip, lost:lost.length, fixed:fixed };
}
function mgCount_(L){ var k = 0; L.forEach(function(x){ if(x.isKey) k++; }); return { rows:L.length, keys:k, subs:L.length - k }; }
function mgHasLink_(rt){ try{ return !!rt && rt.getRuns().some(function(x){ return !!x.getLinkUrl(); }); }catch(e){ return false; } }

function mgMove_(p){
  if(mgS_(p.key) !== String(SS_ID).slice(-8)) return { ok:false, error:'Sai khoá.' };
  var op = mgS_(p.op) || 'status', done = mgMerged_();
  if(op === 'status') return { ok:true, ver:MG.VER, done:done ? JSON.parse(done) : null };
  if(done) return { ok:true, already:true, done:JSON.parse(done) };
  var P = mgPlan_(); if(P.err) return { ok:false, error:P.err };
  var sh = shWeekly(), c = mgCount_(P.items), links = P.items.filter(function(x){ return mgHasLink_(x.rich); }).length;
  var info = { rows:c.rows, keys:c.keys, subs:c.subs, skip:P.skip, lost:P.lost, fixed:P.fixed, links:links, timed:P.items.filter(function(x){ return x.tm; }).length, firstRow:firstEmptyContentRow(sh), nextKey:nextKeyNo(sh) };
  if(op !== 'run') return { ok:true, op:'dry', info:info };
  if(P.lost) return { ok:false, error:'Có ' + P.lost + ' việc tự thêm nằm dưới key Lịch công tác — chuyển sang key khác trước.', info:info };
  var lock = LockService.getScriptLock(); if(!lock.tryLock(30000)) return { ok:false, error:'Hệ thống đang bận, thử lại sau.' };
  var res;
  try{ if(mgMerged_()) return { ok:true, already:true }; res = mgRun_(P, sh, info); } finally { try{ lock.releaseLock(); }catch(e){} }
  try{ touchVersion(); }catch(e){}
  try{ res.trip = rhxTripSync(false).message; }catch(e){ res.trip = String(e); }   /* chuyến đi của Giám đốc */
  return res;
}

function mgRun_(P, sh, info){
  var L = P.items, n = L.length, r0 = firstEmptyContentRow(sh), need = r0 + n - 1;
  if(need > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows() + 5);
  /* vùng đích phải trống (không đè dòng nào của Back Office) */
  sh.getRange(r0, 5, n, 5).getValues().forEach(function(r, i){ if(r.some(function(x){ return mgS_(x); })) throw new Error('Dòng ' + (r0 + i) + ' của Back Office không trống — dừng, chưa ghi gì.'); });
  /* dòng mẫu: key + sub gần nhất phía trên, không phải dòng công tác */
  var last = r0 - 1, T = sh.getRange(WEEKLY_DATA_ROW, 2, last - WEEKLY_DATA_ROW + 1, 23).getValues(), kT = 0, sT = 0;
  for(var i = T.length - 1; i >= 0 && !(kT && sT); i--){
    if(/^trip/.test(mgS_(T[i][21]))) continue;
    if(mgS_(T[i][4])){ if(!kT) kT = WEEKLY_DATA_ROW + i; } else if(mgS_(T[i][5]) && !sT) sT = WEEKLY_DATA_ROW + i;
  }
  if(!kT || !sT) throw new Error('Không tìm thấy dòng mẫu trong WEEKY new.');
  var PT = SpreadsheetApp.CopyPasteType, W = 16;
  var F = sh.getRange(sT, 2, 1, W).getFormulasR1C1()[0], KF = sh.getRange(kT, 2, 1, W).getFormulasR1C1()[0];
  try{
    sh.getRange(sT, 2, 1, W).copyTo(sh.getRange(r0, 2, n, W), PT.PASTE_FORMAT, false);
    sh.getRange(sT, 2, 1, W).copyTo(sh.getRange(r0, 2, n, W), PT.PASTE_DATA_VALIDATION, false);
    L.forEach(function(x, i){ if(x.isKey) sh.getRange(kT, 2, 1, W).copyTo(sh.getRange(r0 + i, 2, 1, W), PT.PASTE_FORMAT, false); });
    sh.getRange(r0, 10, n, 3).setNumberFormat('dd/mm/yyyy'); sh.getRange(r0, 16, n, 1).setNumberFormat('dd/mm/yyyy'); sh.getRange(r0, 15, n, 1).setNumberFormat('0%');
    /* D..L */
    sh.getRange(r0, 4, n, 9).setValues(L.map(function(x){ return [x.month, x.isKey ? x.type : '', mgTxt_(x.key), mgTxt_(x.sub), x.pic, mgTxt_(x.res), x.start, x.planned, x.revised]; }));
    sh.getRange(r0, 14, n, 3).setValues(L.map(function(x){ return [x.status, x.pct, x.actual]; }));
    /* công thức từng dòng: FY (C) · Leadtime (M) · Behavior (Q) */
    [3, 13, 17].forEach(function(col){
      var j = col - 2; if(colIsArray(sh, col) || !(F[j] || KF[j])) return;
      sh.getRange(r0, col, n, 1).setFormulasR1C1(L.map(function(x){ return [(x.isKey ? KF[j] : F[j]) || F[j] || KF[j]]; }));
    });
    L.forEach(function(x, i){ if(mgHasLink_(x.rich)) sh.getRange(r0 + i, 9).setRichTextValue(x.rich); });
    if(L.some(function(x){ return x.tm; })){
      var tc = wktCol_(sh, true), tr = sh.getRange(r0, tc, n, 1); tr.setNumberFormat('@').setValues(L.map(function(x){ return [x.tm || '']; }));
    }
    SpreadsheetApp.flush();
    /* cột No. là công thức tự đếm; không phải ⇒ ghi số */
    var B = sh.getRange(r0, 2, n, 1).getValues().map(function(r){ return normNo(r[0]); });
    if(B.some(function(x){ return !x; })){
      if(colIsArray(sh, 2)) throw new Error('Cột No. không tự ra số cho dòng mới.');
      var kn = info.nextKey - 1, sn = 0; B = L.map(function(x){ if(x.isKey){ kn++; sn = 0; return String(kn); } sn++; return kn + '.' + sn; });
      sh.getRange(r0, 2, n, 1).setNumberFormat('@').setValues(B.map(function(x){ return [x]; })); SpreadsheetApp.flush();
    }
    L.forEach(function(x, i){ x.no = B[i]; if((x.no.indexOf('.') < 0) !== x.isKey) throw new Error('Số No. dòng ' + (r0 + i) + ' không khớp loại dòng: ' + x.no); });
    /* đọc lại, so từng ô với bản gốc */
    var btz = ss().getSpreadsheetTimeZone(), bad = [];
    sh.getRange(r0, 2, n, 15).getValues().forEach(function(r, i){
      var x = L[i], same = mgS_(r[4]) === mgS_(x.key) && mgS_(r[5]) === mgS_(x.sub) && mgS_(r[6]) === x.pic && mgS_(r[7]) === mgS_(x.res) && mgS_(r[12]) === x.status &&
        mgS_(mgDay_(r[8], btz)) === mgS_(x.start) && mgS_(mgDay_(r[9], btz)) === mgS_(x.planned) && mgS_(mgDay_(r[10], btz)) === mgS_(x.revised) && mgS_(r[13]) === mgS_(x.pct);
      if(!same) bad.push(x.src);
    });
    if(bad.length) throw new Error(bad.length + ' dòng chép sang không khớp bản gốc (dòng gốc ' + bad.slice(0, 10).join(', ') + ').');
  }catch(err){
    /* lỗi giữa chừng ⇒ xoá đúng phần vừa ghi, Back Office trở lại như cũ */
    try{ sh.getRange(r0, 4, n, 9).clearContent(); sh.getRange(r0, 14, n, 3).clearContent(); var tc2 = wktCol_(sh, false); if(tc2) sh.getRange(r0, tc2, n, 1).clearContent(); SpreadsheetApp.flush(); }catch(e2){}
    throw err;
  }
  /* bảng số cũ ⇒ số mới */
  var ms = ss().getSheetByName(MG.MAP) || ss().insertSheet(MG.MAP), at = Utilities.formatDate(new Date(), MG.TZ, 'yyyy-MM-dd HH:mm'), kk = '';
  ms.clear(); ms.getRange(1, 1, n + 1, 6).setNumberFormat('@');
  ms.getRange(1, 1, n + 1, 6).setValues([['No. cũ (Management)', 'No. mới (Back Office)', 'Key task', 'Sub-task', 'PIC', 'Lúc gộp']].concat(L.map(function(x){ if(x.isKey) kk = mgS_(x.key); return [x.old, x.no, kk, mgS_(x.sub), x.pic, at]; })));
  try{ ms.setFrozenRows(1); ms.hideSheet(); }catch(e){}
  var out = { ok:true, at:at, rows:n, keys:info.keys, subs:info.subs, firstRow:r0, lastRow:need, firstNo:L[0].no, warn:[] };
  /* từ đây dữ liệu công việc đã xong ⇒ đánh dấu ngay (không bao giờ chép lần 2), các sổ phụ lỗi thì chỉ ghi cảnh báo */
  PropertiesService.getScriptProperties().setProperty(MG.PROP, JSON.stringify(out));
  var steps = { logs:function(){ return mgLogs_(P.book, L, r0); }, close:function(){ return mgClose_(P, at); } };
  Object.keys(steps).forEach(function(k){ try{ out[k] = steps[k](); }catch(e){ out.warn.push(k + ': ' + (e && e.message || e)); } });
  PropertiesService.getScriptProperties().setProperty(MG.PROP, JSON.stringify(out));
  return out;
}

/* số mới của 1 dòng sổ: khớp theo tên việc + key + PIC (số cũ trong sổ là số LÚC GHI, đã đổi nhiều lần) */
function mgFinder_(L){
  var A = {}, kk = '', put = function(k, no){ (A[k] = A[k] || []).push(no); };
  L.forEach(function(x){ if(x.isKey) kk = mgN_(x.key).replace(/^▸\s*/, ''); var t = mgN_(x.isKey ? x.key : x.sub).replace(/^▸\s*/, ''); put(t + '|' + kk + '|' + mgN_(x.pic), x.no); put(t + '|' + kk, x.no); put(t, x.no); });
  return function(task, key, pic){
    var t = mgN_(task).replace(/^[▸↳]\s*/, ''), k = mgN_(key).replace(/^▸\s*/, ''), one = function(a){ return a && a.length === 1 ? a[0] : ''; };
    return one(A[t + '|' + k + '|' + mgN_(pic)]) || one(A[t + '|' + k]) || (k ? '' : one(A[t]));
  };
}
function mgLogs_(book, L, r0){
  var find = mgFinder_(L), rowOf = {}, out = {}; L.forEach(function(x, i){ rowOf[x.no] = r0 + i; });
  var no = function(old, task, key, pic){ return find(task, key, pic) || (mgS_(old) ? 'M' + mgS_(old) : ''); };
  var read = function(name, w){ var s = book.getSheetByName(name); if(!s || s.getLastRow() < 2) return []; return s.getRange(2, 1, s.getLastRow() - 1, Math.min(w, s.getMaxColumns())).getValues().filter(function(r){ return mgS_(r[0]); }); };
  var add = function(name, hdr, rows, txt){
    if(!rows.length) return 0; var s = tkfSheet_(name, hdr), at = s.getLastRow() + 1, w = rows[0].length;
    if(at + rows.length - 1 > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), rows.length);
    txt.forEach(function(c){ s.getRange(at, c, rows.length, 1).setNumberFormat('@'); });
    s.getRange(at, 1, rows.length, w).setValues(rows); return rows.length;
  };
  var iso = function(v){ return mgDay_(v, MG.TZ); };
  /* sổ deadline bị miss: cột K (lý do không trừ KBI) giữ nguyên */
  out.miss = add(TKF.MISS_SHEET, TKF.MISS_HDR, read(TKF.MISS_SHEET, 11).map(function(r){ var q = no(r[2], r[3], r[4], r[5]), due = iso(r[6]); r[2] = q; r[1] = iso(r[1]); r[6] = due; r[7] = iso(r[7]); r[0] = q + '|' + mgS_(r[3]) + '|' + due; return r; }), [1, 3]);
  out.req = add(TKF.DL_SHEET, TKF.DL_HDR, read(TKF.DL_SHEET, TKF.DL_HDR.length).map(function(r){ var q = no(r[2], r[3], r[4], r[5]); r[2] = q; r[7] = iso(r[7]); r[8] = iso(r[8]); r[15] = rowOf[q] || ''; return r; }), [3]);
  out.apv = add(TKF.APV_SHEET, TKF.APV_HDR, read(TKF.APV_SHEET, TKF.APV_HDR.length).map(function(r){ var q = no(r[2], r[3], r[4], r[5]); r[2] = q; r[16] = rowOf[q] || ''; return r; }), [3]);
  if(typeof RPL === 'object' && RPL.SHEET){ var rs = ss().getSheetByName(RPL.SHEET), src = read(RPL.SHEET, 12); if(rs && src.length){ rs.getRange(rs.getLastRow() + 1, 1, src.length, src[0].length).setValues(src); out.report = src.length; } }
  /* nhật ký hoạt động: phải theo thứ tự thời gian (readActivityLog đọc từ cuối lên, gặp dòng cũ thì dừng) ⇒ trộn rồi ghi lại */
  var s = activitySheet(), mine = s.getLastRow() < 2 ? [] : s.getRange(2, 1, s.getLastRow() - 1, 6).getValues();
  var ma = book.getSheetByName(ACTIVITY_SHEET), md = !ma || ma.getLastRow() < 2 ? [] : ma.getRange(2, 1, ma.getLastRow() - 1, 6).getDisplayValues();
  var ts = function(v){ return mgIsDate_(v) ? v.toISOString() : mgS_(v); };
  var dv = mine.length ? s.getRange(2, 6, mine.length, 1).getDisplayValues() : [];
  var all = mine.map(function(r, i){ return [ts(r[0]), r[1], r[2], r[3], r[4], dv[i][0]]; }).concat(md.filter(function(r){ return mgS_(r[0]); }).map(function(r){
    var q = /"([\s\S]*)"/.exec(r[3]), t = q ? q[1] : (/tạo Key Task/i.test(r[3]) ? r[4] : ''); return [ts(r[0]), r[1], r[2], r[3], r[4], t ? no(r[5], t, q ? r[4] : t, '') : (r[5] ? 'M' + r[5] : '')]; }));
  all = all.map(function(r, i){ return { r:r, i:i }; }).sort(function(a, b){ return a.r[0] < b.r[0] ? -1 : a.r[0] > b.r[0] ? 1 : a.i - b.i; }).map(function(x){ return x.r; });
  if(md.length){
    if(all.length + 1 > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), all.length + 1 - s.getMaxRows() + 50);
    s.getRange(2, 1, all.length, 6).setNumberFormat('@').setValues(all);
  }
  out.activity = md.length;
  return out;
}
/* đóng file cũ: giữ làm bản lưu, đổi tên để không hệ thống nào đọc tiếp */
function mgClose_(P, at){
  var d = at.slice(8, 10) + '-' + at.slice(5, 7), b = P.book, done = [];
  [TKF.MISS_SHEET, TKF.DL_SHEET, TKF.APV_SHEET, (typeof RPL === 'object' && RPL.SHEET) || ''].forEach(function(nm){ var s = nm && b.getSheetByName(nm); if(s){ s.setName(nm + ' (đã chuyển ' + d + ')'); done.push(nm); } });
  P.sh.getRange(2, 2).setValue('ĐÃ GỘP VÀO FILE BACK OFFICE ngày ' + at.slice(8, 10) + '/' + at.slice(5, 7) + '/' + at.slice(0, 4) + ' — bản lưu, không nhập ở đây nữa. File đang dùng: https://docs.google.com/spreadsheets/d/' + SS_ID + '/edit').setFontWeight('bold').setFontColor('#A8433F').setWrap(false);
  P.sh.setName(MG.TAB + ' (đã gộp ' + d + ')');
  try{ P.sh.protect().setDescription('Đã gộp vào Back Office').setWarningOnly(true); }catch(e){}
  b.rename('[ĐÃ GỘP VÀO BACK OFFICE] ' + b.getName());
  return done;
}
/* số cũ ⇒ số mới (chỉ số No., không có tên việc) — app dùng cho link email cũ */
function mgMap_(){
  var s = ss().getSheetByName(MG.MAP), m = {}; if(s && s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, 2).getDisplayValues().forEach(function(r){ if(r[0]) m[r[0]] = r[1]; });
  return { ok:true, map:m };
}
