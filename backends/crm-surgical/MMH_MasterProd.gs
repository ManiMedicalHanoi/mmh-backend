/* ════════════════ MMH_MasterProd.gs · v1.0 (05/12/2026) ════════════════
   Product group của CRM Surgical thêm 2 loại "Micro Forcep" (Kìm vi phẫu) và "Hook" (Móc mở vùng bè) — người dùng yêu cầu.
   Danh sách chọn trên app = cột I (Product group) của sheet 10. MASTER LIST (readMaster).
   · mpEnsure_(out): readMaster gọi ở cuối ⇒ luôn trả 2 loại này cho app (kể cả khi chưa ghi được vào sheet).
   · Ghi 1 lần vào ô trống đầu tiên dưới cùng cột I của MASTER LIST (Script Property MP_VER) + nới / bổ sung
     danh sách chọn (data validation) cột L "Product group" của 6. WEEKLY REPORT để ô trên Sheet không báo đỏ.
   Không xoá / đổi giá trị cũ. Thêm loại mới: thêm vào MP.ADD và tăng MP.VER. */
var MP = { VER: '1', ADD: ['Micro Forcep', 'Hook'] };

function mpEnsure_(out){
  try {
    out.product = out.product || [];
    MP.ADD.forEach(function(v){
      if (!out.product.some(function(x){ return String(x).trim().toLowerCase() === v.toLowerCase(); })) out.product.push(v);
    });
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

function mpWrite_(){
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
  return { added: added, dv: mpFixDv_(DATA_ROW + last), at: new Date().toISOString() };
}

/* nới danh sách chọn cột Product group của 6. WEEKLY REPORT (chỉ đổi khi rule đang thiếu 2 loại mới) */
function mpFixDv_(lastMasterRow){
  try {
    var s = sh('weekly'), col = COL.weekly.product, n = Math.max(s.getMaxRows() - DATA_ROW + 1, 1);
    var cell = s.getRange(DATA_ROW, col), dv = cell.getDataValidation();
    if (!dv) return 'không có danh sách chọn';
    var T = SpreadsheetApp.DataValidationCriteria, t = dv.getCriteriaType(), a = dv.getCriteriaValues(), nr;
    if (t === T.VALUE_IN_LIST){
      var list = (a[0] || []).slice();
      MP.ADD.forEach(function(v){ if (list.indexOf(v) < 0) list.push(v); });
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
