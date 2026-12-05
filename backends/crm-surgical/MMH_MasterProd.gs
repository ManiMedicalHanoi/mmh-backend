/* ════════════════ MMH_MasterProd.gs · v1.1 (05/12/2026) ════════════════
   Product group của CRM Surgical thêm 2 loại "Micro Forceps" (Kìm vi phẫu) và "Trabeculotomy Hook" (Móc mở vùng bè) — người dùng yêu cầu.
   v1.1: đổi tên từ "Micro Forcep" / "Hook" (v1.0) cho khớp tên sản phẩm trong Turnover.
   Danh sách chọn trên app = cột I (Product group) của sheet 10. MASTER LIST (readMaster).
   · mpEnsure_(out): readMaster gọi ở cuối ⇒ luôn trả 2 loại này cho app, bỏ tên cũ (kể cả khi chưa ghi được vào sheet).
   · Chạy 1 lần mỗi MP.VER (Script Property MP_VER, kết quả MP_LAST):
       - đổi ô đúng tên cũ (MP.RENAME) ⇒ tên mới ở MASTER LIST cột I, 6. WEEKLY REPORT cột Product group, 3. SALE ORDER cột Product type;
       - thêm tên còn thiếu vào ô trống cuối cột I của MASTER LIST;
       - nới / bổ sung danh sách chọn cột Product group của 6. WEEKLY REPORT để ô trên Sheet không báo đỏ.
   Không xoá giá trị khác. Thêm loại mới: thêm vào MP.ADD và tăng MP.VER. */
var MP = { VER: '2', ADD: ['Micro Forceps', 'Trabeculotomy Hook'], RENAME: { 'micro forcep': 'Micro Forceps', 'hook': 'Trabeculotomy Hook' } };

function mpEnsure_(out){
  try {
    var src = out.product || [], seen = {}, res = [];
    src.concat(MP.ADD).forEach(function(v){
      var t = String(v).trim(), k = t.toLowerCase();
      if (MP.RENAME[k]) { t = MP.RENAME[k]; k = t.toLowerCase(); }
      if (t && !seen[k]) { seen[k] = 1; res.push(t); }
    });
    out.product = res;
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
  return { renamed: ren, added: added, dv: mpFixDv_(DATA_ROW + last), at: new Date().toISOString() };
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
