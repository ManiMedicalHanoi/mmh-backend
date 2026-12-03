/* ══════════════════════════════════════════════════════════════════════
   MMH_KeyDelete.gs v1.0 (03/12/2026) — GIỐNG HỆT ở marketing / backoffice / management (sửa 1 nơi ⇒ chép sang nơi kia)
   Người dùng chốt (rà soát Report Hub v21.7): XOÁ CẢ KEY TASK (kèm mọi sub-task) chỉ dành cho
     · người phụ trách Key task (cột H của dòng key)
     · người đã TẠO Key task đó (ActivityLog: type "add", "tạo Key Task mới", cùng tên key)
     · HOD · Giám đốc (USER_MAP level hod | director) · Admin (KD.ADMINS)
   Trước đây mọi người có canAssign (Team Leader) xoá được Key task của bất kỳ ai trong phòng ban.
   Sub-task giữ luật cũ (người phụ trách sub hoặc người có canAssign).
   ══════════════════════════════════════════════════════════════════════ */
var KD = { ADMINS:['Giang'], LOG_SCAN:5000 };
function kdNorm_(s){ return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim(); }
function kdLevel_(pic){
  for(var e in USER_MAP){ if(kdNorm_(USER_MAP[e].pic) === kdNorm_(pic)) return String(USER_MAP[e].level || ''); }
  return '';
}
function kdCreatedBy_(pic, keyName){
  try{
    var s = ss().getSheetByName(typeof ACTIVITY_SHEET !== 'undefined' ? ACTIVITY_SHEET : 'ActivityLog'); if(!s) return false;
    var last = s.getLastRow(); if(last < 2) return false;
    var n = Math.min(KD.LOG_SCAN, last - 1), v = s.getRange(last - n + 1, 1, n, 6).getValues();
    var me = kdNorm_(pic), kn = kdNorm_(keyName); if(!kn) return false;
    for(var i = v.length - 1; i >= 0; i--){
      if(String(v[i][2]) !== 'add' || kdNorm_(v[i][1]) !== me) continue;
      if(!/tạo Key Task/i.test(String(v[i][3]))) continue;
      if(kdNorm_(v[i][4]) === kn) return true;
    }
  }catch(e){}
  return false;
}
/* trả '' nếu được xoá, ngược lại là câu báo lỗi */
function kdCheck_(user, sh, keyRow){
  if(!user || !user.pic) return 'Chưa xác định người dùng.';
  var lv = kdLevel_(user.pic);
  if(lv === 'director' || lv === 'hod') return '';
  if(KD.ADMINS.some(function(a){ return kdNorm_(a) === kdNorm_(user.pic); })) return '';
  var keyPic = String(sh.getRange(keyRow, 8).getValue() || ''), keyName = String(sh.getRange(keyRow, 6).getValue() || sh.getRange(keyRow, 7).getValue() || '');
  if(kdNorm_(keyPic) === kdNorm_(user.pic)) return '';
  if(kdCreatedBy_(user.pic, keyName)) return '';
  return 'Chỉ người phụ trách Key task' + (keyPic ? ' (' + keyPic + ')' : '') + ', người tạo, HOD hoặc Giám đốc được xoá cả Key task. Bạn có thể xoá sub-task của mình.';
}
