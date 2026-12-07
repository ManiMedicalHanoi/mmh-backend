/* ════════════════════════════════════════════════════════════════════
   ⭐ 07/12/2026 · MMH_SubOrder.gs v1.0 — THỨ TỰ SUB-TASK DÙNG CHUNG (Report Hub ▸ Cập nhật công việc, kéo ⋮⋮)
   GIỐNG HỆT ở marketing / backoffice / management (sửa 1 nơi ⇒ chép sang 2 nơi kia).
   Người dùng (07/12/2026): kéo đổi vị trí sub-task để các PIC cùng thấy — trước đây (v21.0) chỉ lưu trên máy người kéo.
   · Sheet ẨN "_SUB_ORDER": Key task (tên chuẩn hoá) · Số key lúc lưu · Thứ tự (JSON tên sub-task) · Người sắp · Lúc.
     Khoá theo TÊN key task (số No. đổi khi xoá / chèn dòng). Không đụng sheet WEEKLY.
   · soList  (đọc)  ⇒ { ok, ord: { <tên key chuẩn hoá>: [tên sub…] }, at }   — đệm 10 phút, ghi ⇒ xoá đệm.
   · soSet   (ghi)  { kno, kname, names: JSON [tên sub theo thứ tự], actor } — chỉ người phụ trách key task hoặc người giao việc (canAssign).
   ════════════════════════════════════════════════════════════════════ */
var SO = { VER: '1.0', SHEET: '_SUB_ORDER', CK: 'so_list_v1' };

function soKey_(s){ return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }
function soSheet_(create){
  var b = ss(), sh = b.getSheetByName(SO.SHEET);
  if(!sh && create){
    sh = b.insertSheet(SO.SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['Key task (chuẩn hoá)', 'Số key lúc lưu', 'Thứ tự sub-task (JSON)', 'Người sắp', 'Lúc']]).setFontWeight('bold');
    try{ sh.hideSheet(); }catch(e){}
  }
  return sh;
}
function soList_(){
  var c = null; try{ c = CacheService.getScriptCache(); var h = c.get(SO.CK); if(h) return JSON.parse(h); }catch(e){}
  var out = { ok: true, ver: SO.VER, ord: {} };
  var sh = soSheet_(false);
  if(sh && sh.getLastRow() >= 2){
    sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function(r){
      var k = soKey_(r[0]); if(!k) return;
      try{ var a = JSON.parse(String(r[2] || '[]')); if(a && a.length) out.ord[k] = a; }catch(e){}
    });
  }
  try{ var s = JSON.stringify(out); if(c && s.length < 95000) c.put(SO.CK, s, 600); }catch(e){}
  return out;
}
function soSet_(user, p){
  if(!user || !user.pic) return { ok: false, error: 'Chưa đăng nhập' };
  var names = p.names; if(typeof names === 'string'){ try{ names = JSON.parse(names); }catch(e){ names = null; } }
  if(!names || !names.length) return { ok: false, error: 'Thiếu thứ tự' };
  names = names.map(function(x){ return String(x == null ? '' : x).trim(); }).filter(Boolean).slice(0, 300);
  var sh = shWeekly(); if(!sh) return { ok: false, error: 'no sheet' };
  var row = resolveRow(sh, { no: p.kno, expect: p.kname });
  if(!row) return { ok: false, stale: true, error: 'Không tìm thấy Key task — dữ liệu vừa thay đổi, tải lại rồi thử lại.' };
  var kv = sh.getRange(row, 2, 1, 16).getValues()[0];          /* B..Q: No · FY · Month · Type · Key · Sub · PIC (Management dò cột PIC theo tiêu đề) */
  var pi = 6; try{ if(typeof weeklyPicIdx === 'function') pi = weeklyPicIdx(); }catch(e){}
  var kname = String(kv[4] || '').trim(), kpic = String(kv[pi] || '').trim();
  if(!kname) return { ok: false, error: 'Dòng không phải Key task' };
  if(!canAssignUser(user) && kpic.toLowerCase() !== String(user.pic).toLowerCase())
    return { ok: false, denied: true, error: 'Chỉ người phụ trách Key task hoặc trưởng nhóm sắp xếp chung được.' };
  var lock = LockService.getScriptLock();
  if(!lock.tryLock(15000)) return { ok: false, busy: true, error: 'Máy chủ đang bận, thử lại sau.' };
  try{
    var os = soSheet_(true), k = soKey_(kname), at = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm');
    var vals = [k, String(kv[0] || ''), JSON.stringify(names), user.pic, at], hit = 0;
    if(os.getLastRow() >= 2){
      var ks = os.getRange(2, 1, os.getLastRow() - 1, 1).getValues();
      for(var i = 0; i < ks.length; i++){ if(soKey_(ks[i][0]) === k){ hit = i + 2; break; } }
    }
    var r = hit || (os.getLastRow() + 1);
    os.getRange(r, 1, 1, 5).setNumberFormat('@').setValues([vals]);
    try{ CacheService.getScriptCache().remove(SO.CK); }catch(e){}
  } finally { try{ lock.releaseLock(); }catch(e){} }
  return { ok: true, key: k, n: names.length, by: user.pic };
}
