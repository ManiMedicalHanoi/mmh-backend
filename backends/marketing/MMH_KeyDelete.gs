/* ══════════════════════════════════════════════════════════════════════
   MMH_KeyDelete.gs v2.0 (29/12/2026) — GIỐNG HỆT ở marketing / backoffice (sửa 1 nơi ⇒ chép sang nơi kia)
   XOÁ CẢ KEY TASK (kèm mọi sub-task) — người dùng chốt: mỗi người chỉ can thiệp được việc của mình ⇒
     · chỉ NGƯỜI PHỤ TRÁCH Key task (cột H của dòng key) xoá được (bỏ quyền của người tạo, HOD, Giám đốc, Admin ở v1.0)
     · Key task còn sub-task của người khác ⇒ không xoá được, vì xoá là mất luôn việc của họ. Sub-task đã huỷ không tính.
   Key task trống PIC / PIC không phải nhân sự ⇒ người có canAssign (canEditPic ở Back end.gs).
   ══════════════════════════════════════════════════════════════════════ */
/* trả '' nếu được xoá, ngược lại là câu báo lỗi */
function kdCheck_(user, sh, keyRow){
  if(!user || !user.pic) return 'Chưa xác định người dùng.';
  var keyPic = String(sh.getRange(keyRow, 8).getValue() || '').trim();
  if(!canEditPic(user, keyPic)) return 'Chỉ người phụ trách Key task' + (keyPic ? ' (' + keyPic + ')' : '') + ' được xoá cả Key task.';
  var no = String(sh.getRange(keyRow, 2).getValue() || '').trim().replace(/\.0$/, ''), info = keyBlockInfo(sh, no), n = info.lastRow - keyRow, oth = {};
  if(info.keyRow !== keyRow || n < 1) return '';
  sh.getRange(keyRow + 1, 7, n, 8).getValues().forEach(function(r){   /* G Sub task · H PIC · … · N Status */
    var p = String(r[1] || '').trim(); if(!String(r[0] || '').trim() || !p || /cancel/i.test(String(r[7] || ''))) return;
    if(!canEditPic(user, p)) oth[p] = 1;
  });
  oth = Object.keys(oth);
  return oth.length ? 'Key task này còn việc của ' + oth.join(', ') + ' nên chưa xoá được. Mỗi người xoá hoặc chuyển việc của mình trước.' : '';
}
