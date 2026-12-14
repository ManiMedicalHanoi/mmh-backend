/* ══════════════ MMH_TzFix.gs (14/12/2026, CHỈ backoffice) — ĐỔI MÚI GIỜ FILE VỀ GMT+7 + KHÔI PHỤC NGÀY BỊ LÙI 1 NGÀY ══════════════
 * File "1. Backoffice action Plan and Report FY67-FY68" đặt múi giờ America/Los_Angeles (tạo 13/08/2025 bằng tài khoản múi giờ Mỹ).
 * App Report Hub ghi ngày = 00:00 giờ VN ⇒ trong file hiện 09:00 (10:00 mùa hè) NGÀY HÔM TRƯỚC ⇒ app / sheet thấy lùi 1 ngày (Giám đốc báo 14/12/2026).
 * ?action=tzFix&key=<8 ký tự cuối SS_ID>&op=dry|run|undo|status
 *   dry  : chỉ đếm (không ghi) — ô sẽ khôi phục theo từng sheet.
 *   run  : (1) chép danh sách ô vào sheet ẨN "_TZ_FIX" (sheet · ô · giá trị cũ theo giờ file cũ · giá trị mới) để hoàn tác;
 *          (2) đổi múi giờ file sang Asia/Ho_Chi_Minh; (3) ghi lại ĐÚNG THỜI ĐIỂM cho:
 *              · ô ngày do app / script ghi (đúng 00:00 giờ VN) ⇒ thành ngày VN đúng (14 thay vì 13);
 *              · ô ngày-giờ trong sheet nhật ký (tên bắt đầu "_" hoặc có chữ "log") ⇒ giữ đúng thời điểm.
 *          Ô người dùng gõ tay (00:00 giờ file, hoặc giờ khác ngoài sheet nhật ký) GIỮ NGUYÊN như đang hiện. Ô công thức không đụng.
 *          (4) sheet ẨN "_RÀ SOÁT NGÀY" = danh sách task đã khôi phục + task cũ sửa ngày qua app trước 13/10/2026 (lượt chuẩn hoá cũ
 *              đã khoá ngày lùi — không tự nhận ra được, để nhóm Back Office xem lại).
 *   undo : trả múi giờ cũ + giá trị cũ từ "_TZ_FIX".
 *   names / namesrun / nameundo : task "… Từ dd/mm/yyyy đến dd/mm/yyyy" (lịch công tác đồng bộ) mà Start = ngày trong tên − 1
 *          (Planned = ngày "đến" − 1) — ô đã bị khoá lùi từ lượt chuẩn hoá 13/10/2026, không còn dấu giờ ⇒ sửa theo tên.
 *          names = đếm · namesrun = sao lưu sheet ẩn "_TZ_FIX_TEN" rồi ghi · nameundo = trả giá trị cũ.
 * Chạy trong khoá ghi chung (ScriptLock) ⇒ không có lệnh ghi nào chen giữa lúc đổi múi giờ. */
var TZF = { TO:'Asia/Ho_Chi_Minh', BAK:'_TZ_FIX', REV:'_RÀ SOÁT NGÀY', OLD_FIX:'2026-10-13T12' };

function tzfIsDate_(v){ return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime()) && v.getFullYear() >= 2000 && v.getFullYear() <= 2100; }
function tzfLogSheet_(name){ return /^_/.test(name) || /log/i.test(name); }
function tzfA1_(r, c){ var s = ''; while(c > 0){ var m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = (c - 1 - m) / 26; } return s + r; }

/* ô cần ghi lại sau khi đổi múi giờ: [sheet, r, c, Date (thời điểm thật), loại 'app'|'log'] */
function tzfScan_(book, tz){
  var out = [], per = {};
  book.getSheets().forEach(function(sh){
    var name = sh.getName(); if(name === TZF.BAK || name === TZF.REV) return;
    var lr = sh.getLastRow(), lc = sh.getLastColumn(); if(lr < 1 || lc < 1) return;
    var rg = sh.getRange(1, 1, lr, lc), V = rg.getValues(), F = rg.getFormulas(), isLog = tzfLogSheet_(name);
    for(var i = 0; i < lr; i++) for(var j = 0; j < lc; j++){
      var v = V[i][j]; if(!tzfIsDate_(v) || F[i][j]) continue;
      if(Utilities.formatDate(v, tz, 'HH:mm:ss') === '00:00:00') continue;                       /* ngày gõ tay ⇒ giữ */
      var kind = Utilities.formatDate(v, TZF.TO, 'HH:mm:ss') === '00:00:00' ? 'app' : (isLog ? 'log' : '');
      if(!kind) continue;                                                                          /* giờ gõ tay ngoài nhật ký ⇒ giữ */
      out.push([sh, i + 1, j + 1, v, kind]); per[name] = per[name] || { app:0, log:0 }; per[name][kind]++;
    }
  });
  return { cells:out, per:per };
}

function tzFix_(p){
  if(String(p.key || '') !== String(SS_ID).slice(-8)) return { ok:false, error:'key' };
  var op = String(p.op || 'status'), book = ss(), tz = book.getSpreadsheetTimeZone();
  if(op === 'status'){
    var b = book.getSheetByName(TZF.BAK), r = book.getSheetByName(TZF.REV);
    return { ok:true, tz:tz, locale:book.getSpreadsheetLocale(), backupRows:b ? b.getLastRow() - 1 : 0, reviewRows:r ? r.getLastRow() - 1 : 0,
             last:PropertiesService.getScriptProperties().getProperty('TZF_LAST') || '' };
  }
  if(op === 'undo') return tzfUndo_(book);
  if(op === 'names' || op === 'namesrun' || op === 'nameundo') return tzfNames_(book, op);
  if(tz === TZF.TO || tz === 'Asia/Saigon') return { ok:true, already:true, tz:tz };
  var lock = LockService.getScriptLock(); if(!lock.tryLock(30000)) return { ok:false, busy:true, error:'Đang có lệnh ghi khác, thử lại sau.' };
  try{
    var S = tzfScan_(book, tz), C = S.cells;
    var W = shWeekly(), wName = W ? W.getName() : '';
    if(op !== 'run') return { ok:true, dry:true, tz:tz, cells:C.length, per:S.per, weeklyApp:C.filter(function(x){ return x[0].getName() === wName; }).length };
    /* (1) sao lưu */
    var bak = book.getSheetByName(TZF.BAK) || book.insertSheet(TZF.BAK);
    bak.clear(); bak.getRange(1, 1, 1, 6).setValues([['Sheet', 'Ô', 'Giá trị cũ (giờ ' + tz + ')', 'Giá trị mới (giờ VN)', 'Loại', 'Lúc sửa']]);
    var now = Utilities.formatDate(new Date(), TZF.TO, 'dd/MM/yyyy HH:mm');
    var rows = C.map(function(x){ return [x[0].getName(), tzfA1_(x[1], x[2]), Utilities.formatDate(x[3], tz, 'yyyy-MM-dd HH:mm:ss'),
                                          Utilities.formatDate(x[3], TZF.TO, 'yyyy-MM-dd HH:mm:ss'), x[4], now]; });
    if(rows.length){ bak.getRange(2, 1, rows.length, 6).setNumberFormat('@').setValues(rows); }
    try{ bak.hideSheet(); }catch(e){}
    var review = tzfReview_(book, W, C, tz);
    /* (2) đổi múi giờ (3) ghi lại thời điểm */
    book.setSpreadsheetTimeZone(TZF.TO);
    try{ _D2S_TZ = null; _D2S_MEMO = {}; }catch(e){}
    var G = {};                                                         /* gom đoạn liền nhau theo sheet + cột ⇒ ít lệnh ghi */
    C.forEach(function(x){ var k = x[0].getName() + '|' + x[2]; (G[k] = G[k] || []).push(x); });
    Object.keys(G).forEach(function(k){
      var L = G[k].sort(function(a, b){ return a[1] - b[1]; }), i = 0;
      while(i < L.length){ var j = i; while(j + 1 < L.length && L[j + 1][1] === L[j][1] + 1) j++;
        L[i][0].getRange(L[i][1], L[i][2], j - i + 1, 1).setValues(L.slice(i, j + 1).map(function(x){ return [x[3]]; })); i = j + 1; }
    });
    SpreadsheetApp.flush();
    var tz2 = book.getSpreadsheetTimeZone();
    var bad = C.filter(function(x){ var v = x[0].getRange(x[1], x[2]).getValue(); return !tzfIsDate_(v) || v.getTime() !== x[3].getTime(); }).length;
    try{ touchVersion(); }catch(e){}
    var msg = now + ' · ' + tz + ' ⇒ ' + tz2 + ' · ghi lại ' + C.length + ' ô (lệch ' + bad + ') · rà soát ' + review;
    PropertiesService.getScriptProperties().setProperty('TZF_LAST', msg);
    return { ok:true, from:tz, tz:tz2, cells:C.length, per:S.per, mismatch:bad, review:review, log:msg };
  } finally { try{ lock.releaseLock(); }catch(e){} }
}

/* danh sách cho nhóm Back Office xem lại */
function tzfReview_(book, W, C, tz){
  if(!W) return 0;
  var dr = (typeof WEEKLY_DATA_ROW !== 'undefined') ? WEEKLY_DATA_ROW : 7, last = W.getLastRow(); if(last < dr) return 0;
  var V = W.getRange(dr, 1, last - dr + 1, 14).getValues(), rowOf = {}, wn = W.getName();
  V.forEach(function(r, i){ var n = String(r[1] == null ? '' : r[1]).replace(/\.0$/, '').trim(); if(n) rowOf[n] = { row:dr + i, r:r }; });
  var COLN = { 10:'Start date', 11:'Planned Deadline', 12:'Revised Deadline' };
  var out = [];
  C.forEach(function(x){
    if(x[0].getName() !== wn || !COLN[x[2]]) return;
    var r = V[x[1] - dr] || [];
    out.push([String(r[1]).replace(/\.0$/, ''), String(r[6] || r[5] || ''), String(r[7] || ''), COLN[x[2]],
              Utilities.formatDate(x[3], tz, 'dd/MM/yyyy'), Utilities.formatDate(x[3], TZF.TO, 'dd/MM/yyyy'), 'Đã tự sửa (ô do app ghi, còn dấu giờ)', x[1]]);
  });
  /* task sửa ngày qua app trước 13/10/2026 (lượt chuẩn hoá ngày cũ đã khoá giá trị lùi) — chỉ liệt kê */
  var done = {}; out.forEach(function(o){ done[o[0]] = 1; });
  var L = book.getSheetByName('ActivityLog'), seen = {};
  if(L && L.getLastRow() > 1){
    L.getRange(2, 1, L.getLastRow() - 1, 6).getValues().forEach(function(a){
      var t = String(a[0] || ''), ty = String(a[2] || ''), de = String(a[3] || ''), n = String(a[5] == null ? '' : a[5]).replace(/\.0$/, '').trim();
      if(!n || t >= TZF.OLD_FIX || done[n] || seen[n]) return;
      if(!(ty === 'add' || (ty === 'update' && de.indexOf('cập nhật công việc') === 0))) return;
      var o = rowOf[n]; if(!o) return; seen[n] = 1;
      var d = function(v){ return tzfIsDate_(v) ? Utilities.formatDate(v, tz, 'dd/MM/yyyy') : ''; };
      out.push([n, String(o.r[6] || o.r[5] || ''), String(o.r[7] || ''), 'Start / Deadline', d(o.r[9]) + ' · ' + d(o.r[10]) + ' · ' + d(o.r[11]), '',
                (/complet|cancel/i.test(String(o.r[13] || '')) ? 'Đã xong — ' : 'ĐANG MỞ — ') + 'sửa ngày qua app trước 13/10/2026, có thể lùi 1 ngày: xem lại', o.row]);
    });
  }
  var sh = book.getSheetByName(TZF.REV) || book.insertSheet(TZF.REV);
  sh.clear(); sh.getRange(1, 1, 1, 8).setValues([['No.', 'Công việc', 'PIC', 'Cột', 'Ngày trước khi sửa', 'Ngày sau khi sửa', 'Ghi chú', 'Dòng sheet']]).setFontWeight('bold');
  if(out.length) sh.getRange(2, 1, out.length, 8).setNumberFormat('@').setValues(out.map(function(o){ return o.map(String); }));
  sh.setFrozenRows(1); try{ sh.hideSheet(); }catch(e){}
  return out.length;
}

function tzfUndo_(book){
  var bak = book.getSheetByName(TZF.BAK); if(!bak || bak.getLastRow() < 2) return { ok:false, error:'Không có bản sao lưu _TZ_FIX.' };
  var from = String(bak.getRange(1, 3).getValue()).replace(/^.*giờ\s*/, '').replace(/\)$/, '').trim();
  var lock = LockService.getScriptLock(); if(!lock.tryLock(30000)) return { ok:false, busy:true };
  try{
    var R = bak.getRange(2, 1, bak.getLastRow() - 1, 3).getValues();
    book.setSpreadsheetTimeZone(from);
    try{ _D2S_TZ = null; _D2S_MEMO = {}; }catch(e){}
    R.forEach(function(r){ var sh = book.getSheetByName(r[0]); if(sh) sh.getRange(String(r[1])).setValue(Utilities.parseDate(String(r[2]), from, 'yyyy-MM-dd HH:mm:ss')); });
    SpreadsheetApp.flush(); try{ touchVersion(); }catch(e){}
    return { ok:true, tz:book.getSpreadsheetTimeZone(), restored:R.length };
  } finally { try{ lock.releaseLock(); }catch(e){} }
}

/* ── sửa task có ngày trong tên (lịch công tác) bị lùi 1 ngày ── */
function tzfNames_(book, op){
  var W = shWeekly(); if(!W) return { ok:false, error:'weekly' };
  var tz = book.getSpreadsheetTimeZone(); if(op !== 'nameundo' && tz !== TZF.TO && tz !== 'Asia/Saigon') return { ok:false, error:'Chạy op=run (đổi múi giờ) trước.' };
  var BK = '_TZ_FIX_TEN', lock = LockService.getScriptLock(); if(!lock.tryLock(30000)) return { ok:false, busy:true };
  try{
    if(op === 'nameundo'){
      var b = book.getSheetByName(BK); if(!b || b.getLastRow() < 2) return { ok:false, error:'Không có sao lưu.' };
      var R = b.getRange(2, 1, b.getLastRow() - 1, 3).getValues();
      R.forEach(function(r){ W.getRange(String(r[1])).setValue(Utilities.parseDate(String(r[2]), tz, 'yyyy-MM-dd')); });
      SpreadsheetApp.flush(); try{ touchVersion(); }catch(e){}
      return { ok:true, restored:R.length };
    }
    var dr = (typeof WEEKLY_DATA_ROW !== 'undefined') ? WEEKLY_DATA_ROW : 7, last = W.getLastRow(); if(last < dr) return { ok:true, n:0 };
    var rg = W.getRange(dr, 1, last - dr + 1, 12), V = rg.getValues(), F = rg.getFormulas();
    var P = /Từ (\d{2})\/(\d{2})\/(\d{4})(?:\s*đến (\d{2})\/(\d{2})\/(\d{4}))?/, iso = function(v){ return tzfIsDate_(v) ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : ''; };
    var prev = function(s){ var d = Utilities.parseDate(s, tz, 'yyyy-MM-dd'); d.setTime(d.getTime() - 86400000); return Utilities.formatDate(new Date(d.getTime() + 43200000), tz, 'yyyy-MM-dd'); };
    var fix = [], okN = 0, other = 0;
    V.forEach(function(r, i){
      var m = P.exec(String(r[5] || '') + ' ' + String(r[6] || '')); if(!m) return;
      var a = m[3] + '-' + m[2] + '-' + m[1], b = m[4] ? m[6] + '-' + m[5] + '-' + m[4] : '';
      var s = iso(r[9]); if(s === a){ okN++; return; }
      if(s !== prev(a) || F[i][9]){ other++; return; }
      var row = dr + i; fix.push([row, 10, s, a]);
      var pl = iso(r[10]); if(b && pl === prev(b) && !F[i][10]) fix.push([row, 11, pl, b]);
      var rv = iso(r[11]); if(b && rv === prev(b) && !F[i][11]) fix.push([row, 12, rv, b]);
    });
    var tasks = {}; fix.forEach(function(f){ tasks[f[0]] = 1; });
    if(op !== 'namesrun') return { ok:true, dry:true, ok_:okN, tasks:Object.keys(tasks).length, cells:fix.length, other:other };
    var bk = book.getSheetByName(BK) || book.insertSheet(BK); bk.clear();
    bk.getRange(1, 1, 1, 4).setValues([['Sheet', 'Ô', 'Giá trị cũ', 'Giá trị mới']]);
    if(fix.length) bk.getRange(2, 1, fix.length, 4).setNumberFormat('@').setValues(fix.map(function(f){ return [W.getName(), tzfA1_(f[0], f[1]), f[2], f[3]]; }));
    try{ bk.hideSheet(); }catch(e){}
    fix.forEach(function(f){ W.getRange(f[0], f[1]).setValue(Utilities.parseDate(f[3], tz, 'yyyy-MM-dd')); });
    SpreadsheetApp.flush(); try{ touchVersion(); }catch(e){}
    var bad = fix.filter(function(f){ return iso(W.getRange(f[0], f[1]).getValue()) !== f[3]; }).length;
    var msg = Utilities.formatDate(new Date(), TZF.TO, 'dd/MM/yyyy HH:mm') + ' · sửa theo tên ' + Object.keys(tasks).length + ' task / ' + fix.length + ' ô (lệch ' + bad + ')';
    PropertiesService.getScriptProperties().setProperty('TZF_NAMES', msg);
    return { ok:true, tasks:Object.keys(tasks).length, cells:fix.length, mismatch:bad, log:msg };
  } finally { try{ lock.releaseLock(); }catch(e){} }
}
