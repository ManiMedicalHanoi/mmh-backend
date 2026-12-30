/* ══════════════════════════════════════════════════════════════════════════════════════════════
   MMH_Own.gs v1.0 (30/12/2026, người dùng yêu cầu) — CRM: MỖI NGƯỜI CHỈ SỬA ĐƯỢC VIỆC CỦA MÌNH.
   Cùng luật Report Hub (Back end.gs ▸ canEditPic, 29/12/2026). File GIỐNG HỆT ở crm-dental · crm-surgical · crm-eyeless · crm-thai ·
   crm-thai-dental (sửa 1 nơi chép sang nơi kia; `node tools/crm/own_test.mjs` kiểm).
   · Áp dụng: lượt đi địa bàn + ảnh, công việc khác, thuyết trình, kế hoạch tháng, ADP, đơn hàng, phiếu mở mới — sửa và xoá, kể cả
     trưởng nhóm, HOD, Giám đốc, Admin. Vẫn xem được, vẫn giao việc (thêm mới cho người khác), nhắc việc, duyệt / yêu cầu chỉnh sửa.
   · Ô PIC trống ⇒ ai cũng sửa được như cũ. PIC là người đã nghỉ (không còn trong danh bạ của file) ⇒ trưởng nhóm / quản lý sửa được.
   · Không áp dụng (dữ liệu dùng chung): khách hàng, người liên hệ, cơ hội thầu, công tác, nghỉ phép nhập thay, họp nhóm.
   · Tắt khẩn cấp: Script Property OWN_OFF = 1 ⇒ quản lý sửa được mọi dòng như trước.
   ══════════════════════════════════════════════════════════════════════════════════════════════ */
var OWN = { VER:'1.0', TABS:{ weekly:1, monthly:1, present:1, adp:1, order:1 } }, _OWN_DIR = null, _OWN_OFF = null;
function ownS_(v){ return String(v == null ? '' : v).trim(); }
function ownN_(v){ return ownS_(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' '); }
function ownOff_(){
  if(_OWN_OFF === null){ try{ _OWN_OFF = PropertiesService.getScriptProperties().getProperty('OWN_OFF') === '1'; }catch(e){ _OWN_OFF = false; } }
  return _OWN_OFF;
}
/* danh bạ của file: tên PIC (bỏ dấu) ⇒ vai trò. VN = USER_MAP (khoá là email) · Thái = USERS (khoá là tên) */
function ownDir_(){
  if(_OWN_DIR) return _OWN_DIR;
  var o = {}, k;
  if(typeof USER_MAP !== 'undefined') for(k in USER_MAP) o[ownN_(USER_MAP[k].pic)] = ownS_(USER_MAP[k].role) || 'pic';
  if(typeof USERS !== 'undefined') for(k in USERS) o[ownN_(k)] = ownS_(USERS[k].role) || 'pic';
  return (_OWN_DIR = o);
}
function ownMgr_(pic){ return /^(manager|lead)$/.test(ownDir_()[ownN_(pic)] || ''); }
function ownEn_(){ return typeof USERS !== 'undefined'; }                 /* 2 nhóm Thái: chữ tiếng Anh */
/* người thao tác: p.by (app v42.8 gửi kèm lệnh ảnh, vì ở lệnh đó pic = PIC của task), không có thì tên app gửi */
function ownMe_(user, p){ return ownS_(p && p.by) || ownS_(user && user.pic); }
function ownCan_(user, pic, p){
  var L = ownS_(pic).split(/[,;\/&+\n]+/).map(ownN_).filter(String);
  if(!L.length) return true;
  var me = ownMe_(user, p); if(!me) return false;
  if(L.indexOf(ownN_(me)) >= 0) return true;
  if(!ownMgr_(me)) return false;
  return ownOff_() || !L.some(function(x){ return !!ownDir_()[x]; });
}
function ownErr_(pic, del){
  return ownEn_() ? 'This belongs to ' + ownS_(pic) + '. Only ' + ownS_(pic) + ' can ' + (del ? 'delete' : 'edit') + ' it.'
                  : 'Việc này của ' + ownS_(pic) + '. Chỉ ' + ownS_(pic) + (del ? ' xoá được.' : ' sửa được.');
}
/* null = được phép · { ok:false, code:'NOT_OWNER', … } = không được */
function ownDeny_(user, pic, p, del){ return ownCan_(user, pic, p) ? null : { ok:false, code:'NOT_OWNER', owner:ownS_(pic), error:ownErr_(pic, del) }; }
