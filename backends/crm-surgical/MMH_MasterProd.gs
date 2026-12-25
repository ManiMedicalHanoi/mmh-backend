/* ════════════════ MMH_MasterProd.gs · v1.2 (25/12/2026) ════════════════
   Product group của CRM Surgical thêm 2 loại "Micro Forceps" (Kìm vi phẫu) và "Trabeculotomy Hook" (Móc mở vùng bè) — người dùng yêu cầu.
   v1.1: đổi tên từ "Micro Forcep" / "Hook" (v1.0) cho khớp tên sản phẩm trong Turnover.
   Danh sách chọn trên app = cột I (Product group) của sheet 10. MASTER LIST (readMaster).
   · mpEnsure_(out): readMaster gọi ở cuối ⇒ luôn trả 2 loại này cho app, bỏ tên cũ (kể cả khi chưa ghi được vào sheet).
   · Chạy 1 lần mỗi MP.VER (Script Property MP_VER, kết quả MP_LAST):
       - đổi ô đúng tên cũ (MP.RENAME) ⇒ tên mới ở MASTER LIST cột I, 6. WEEKLY REPORT cột Product group, 3. SALE ORDER cột Product type;
       - thêm tên còn thiếu vào ô trống cuối cột I của MASTER LIST;
       - nới / bổ sung danh sách chọn cột Product group của 6. WEEKLY REPORT để ô trên Sheet không báo đỏ.
   v1.2: thêm PIC mới (MP.PIC) vào cột PIC của MASTER LIST + danh sách chọn cột PIC của 6. WEEKLY REPORT · 3. SALE ORDER · 1. CUSTOMER CODE.
   Không xoá giá trị khác. Thêm loại mới: thêm vào MP.ADD và tăng MP.VER. */
var MP = { VER: '3', PIC: ['Thang'], ADD: ['Micro Forceps', 'Trabeculotomy Hook'], RENAME: { 'micro forcep': 'Micro Forceps', 'hook': 'Trabeculotomy Hook' } };

function mpEnsure_(out){
  try {
    var src = out.product || [], seen = {}, res = [];
    src.concat(MP.ADD).forEach(function(v){
      var t = String(v).trim(), k = t.toLowerCase();
      if (MP.RENAME[k]) { t = MP.RENAME[k]; k = t.toLowerCase(); }
      if (t && !seen[k]) { seen[k] = 1; res.push(t); }
    });
    out.product = res;
    if (out.pic && out.pic.length) MP.PIC.forEach(function(p){ if (!out.pic.some(function(x){ return String(x).trim().toLowerCase() === p.toLowerCase(); })) out.pic.push(p); });
    mpWriteOnce_();
  } catch(e){ try { Logger.log('mpEnsure_: ' + e); } catch(_){} }
  return out;
}

function mpWriteOnce_(){
  if (typeof tmSb_ === 'function' && tmSb_()) return;          /* hộp cát TEST: không ghi (sheet đang trỏ file TEST) */
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('MP_VER') === MP.VER) return;
  var lock = LockService.getScriptLock(); if (!lock.tryLock(3000)) return;
  try {
    if (P.getProperty('MP_VER') === MP.VER) return;
    var res = mpWrite_();
    P.setProperty('MP_VER', MP.VER); P.setProperty('MP_LAST', JSON.stringify(res));
  } finally { lock.releaseLock(); }
}

/* đổi ô có đúng tên cũ trong 1 cột ⇒ tên mới; trả số ô đã đổi */
function mpRenameCol_(key, col){
  try {
    var s = sh(key), lr = s.getLastRow(); if (lr < DATA_ROW) return 0;
    var rg = s.getRange(DATA_ROW, col, lr - DATA_ROW + 1, 1), v = rg.getValues(), n = 0;
    var f = rg.getFormulas();
    v.forEach(function(r, i){
      var k = String(r[0]).trim().toLowerCase();
      if (MP.RENAME[k] && !f[i][0]) { s.getRange(DATA_ROW + i, col).setValue(MP.RENAME[k]); n++; }
    });
    return n;
  } catch(e){ return 'lỗi: ' + e.message; }
}

function mpWrite_(){
  var ren = { master: mpRenameCol_('master', COL.master.product), weekly: mpRenameCol_('weekly', COL.weekly.product), order: mpRenameCol_('order', COL.order.ptype) };
  var m = sh('master'), c = COL.master.product, lr = Math.max(m.getLastRow(), DATA_ROW), added = [];
  var vals = m.getRange(DATA_ROW, c, lr - DATA_ROW + 1, 1).getValues().map(function(r){ return String(r[0]).trim(); });
  var have = vals.map(function(v){ return v.toLowerCase(); }), last = -1;
  vals.forEach(function(v, i){ if (v) last = i; });
  MP.ADD.forEach(function(v){
    if (have.indexOf(v.toLowerCase()) >= 0) return;
    last++;
    m.getRange(DATA_ROW + last, c).setValue(v);
    have.push(v.toLowerCase()); added.push(v);
  });
  return { renamed: ren, added: added, dv: mpFixDv_(DATA_ROW + last), pic: mpPic_(), at: new Date().toISOString() };
}

/* nới danh sách chọn cột Product group của 6. WEEKLY REPORT (chỉ đổi khi rule đang thiếu 2 loại mới) */
function mpFixDv_(lastMasterRow){
  try {
    var s = sh('weekly'), col = COL.weekly.product, n = Math.max(s.getMaxRows() - DATA_ROW + 1, 1);
    var cell = s.getRange(DATA_ROW, col), dv = cell.getDataValidation();
    if (!dv) return 'không có danh sách chọn';
    var T = SpreadsheetApp.DataValidationCriteria, t = dv.getCriteriaType(), a = dv.getCriteriaValues(), nr;
    if (t === T.VALUE_IN_LIST){
      var list = [];
      (a[0] || []).concat(MP.ADD).forEach(function(v){
        var x = String(v).trim(), k = x.toLowerCase(); if (MP.RENAME[k]) x = MP.RENAME[k];
        if (x && list.indexOf(x) < 0) list.push(x);
      });
      nr = dv.copy().requireValueInList(list, a[1] !== false).build();
    } else if (t === T.VALUE_IN_RANGE){
      var rg = a[0];
      if (!rg || rg.getSheet().getName() !== sh('master').getName() || rg.getColumn() !== COL.master.product) return 'giữ nguyên (vùng khác)';
      if (rg.getLastRow() >= lastMasterRow) return 'đã bao gồm';
      var nrg = rg.getSheet().getRange(rg.getRow(), rg.getColumn(), Math.max(lastMasterRow, rg.getSheet().getMaxRows()) - rg.getRow() + 1, 1);
      nr = dv.copy().requireValueInRange(nrg, a[1] !== false).build();
    } else return 'giữ nguyên (' + t + ')';
    s.getRange(DATA_ROW, col, n, 1).setDataValidation(nr);
    return 'đã cập nhật';
  } catch(e){ return 'lỗi: ' + e.message; }
}

/* v1.2 — PIC mới: ô trống cuối cột PIC của MASTER LIST, rồi nới danh sách chọn đang trỏ cột đó mà chưa tới dòng mới */
function mpPic_(){
  try {
    var m = sh('master'), c = COL.master.pic, lr = Math.max(m.getLastRow(), DATA_ROW), last = -1, res = { added: [], dv: {} };
    var vals = m.getRange(DATA_ROW, c, lr - DATA_ROW + 1, 1).getValues().map(function(r){ return String(r[0]).trim(); });
    vals.forEach(function(v, i){ if (v) last = i; });
    MP.PIC.forEach(function(p){
      if (vals.some(function(v){ return v.toLowerCase() === p.toLowerCase(); })) return;
      last++; m.getRange(DATA_ROW + last, c).setValue(p); vals[last] = p; res.added.push(p);
    });
    ['weekly', 'order', 'customer'].forEach(function(k){
      try {
        if (!COL[k] || !COL[k].pic) { res.dv[k] = '-'; return; }
        var s = sh(k), n = Math.max(s.getMaxRows() - DATA_ROW + 1, 1), dv = s.getRange(DATA_ROW, COL[k].pic).getDataValidation(), nr = null;
        if (!dv) { res.dv[k] = 'không có danh sách chọn'; return; }
        var T = SpreadsheetApp.DataValidationCriteria, t = dv.getCriteriaType(), a = dv.getCriteriaValues();
        if (t === T.VALUE_IN_LIST){
          var L = (a[0] || []).map(String), miss = MP.PIC.filter(function(p){ return L.indexOf(p) < 0; });
          if (miss.length) nr = dv.copy().requireValueInList(L.concat(miss), a[1] !== false).build();
        } else if (t === T.VALUE_IN_RANGE){
          var g = a[0], end = DATA_ROW + last;
          if (!g || g.getSheet().getName() !== m.getName() || g.getColumn() !== c || g.getNumColumns() !== 1) { res.dv[k] = 'giữ nguyên (vùng khác)'; return; }
          if (g.getLastRow() < end) nr = dv.copy().requireValueInRange(m.getRange(g.getRow(), c, end - g.getRow() + 1, 1), a[1] !== false).build();
        } else { res.dv[k] = 'giữ nguyên (' + t + ')'; return; }
        if (nr) s.getRange(DATA_ROW, COL[k].pic, n, 1).setDataValidation(nr);
        res.dv[k] = nr ? 'đã cập nhật' : 'đã bao gồm';
      } catch(e){ res.dv[k] = 'lỗi: ' + e.message; }
    });
    return res;
  } catch(e){ return 'lỗi: ' + e.message; }
}
