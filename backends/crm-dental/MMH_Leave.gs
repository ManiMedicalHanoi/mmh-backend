/* ═══════════════════════════════════════════════════════════════════════
 *  MMH_Leave.gs v1.0 (25/12/2026, người dùng yêu cầu) — GIỐNG HỆT ở crm-dental · crm-surgical · crm-eyeless (sửa 1 nơi chép sang nơi kia)
 *  NGHỈ PHÉP CỦA SALES trên MMH CRM: đánh dấu ngày nghỉ ⇒ hiện trên lịch, có mục riêng trong báo cáo tuần (tuần này + kế hoạch tuần sau)
 *  và ngày nghỉ được tính là ĐÃ CÓ KẾ HOẠCH khi kiểm "mỗi ngày làm việc phải có task" (MMH_DayGap.gs).
 *   · Chỉ là đánh dấu ngày nghỉ trên CRM — KHÔNG phải luồng xin / duyệt phép, không gửi email.
 *   · KHÔNG phải task: không vào việc quá hạn, KBI, % tiến độ, KPI.
 *   · Dữ liệu: sheet "NGHỈ PHÉP" trong chính file CRM của nhóm (tự tạo ở lần nhập đầu). Mọi ô ghi dạng CHỮ (ngày dd/MM/yyyy) ⇒ không bị đảo ngày ↔ tháng.
 *     Huỷ ⇒ cột Trạng thái = "Đã huỷ" (không xoá dòng). Gõ tay thêm dòng trên Sheet cũng nhận (cần PIC + Từ ngày).
 *   · Lệnh (phiên email tk — tfWho_ của MMH_TripFlow.gs):
 *       lvList {}                                     ⇒ { items, work: ngày làm việc theo lịch MMH, boss } — PIC chỉ thấy của mình; trưởng nhóm / HOD / Giám đốc / Admin thấy cả nhóm
 *       lvSave { id?, forPic, from, to, note, was, rid } ⇒ thêm / sửa (was = "từ|đến" lúc mở form; lệch ⇒ STALE)
 *       lvDel  { id, was, rid }
 *   · Hàm cho nơi khác: lvDays_(pic, a, b) ⇒ { iso:1 } · lvFor_(pic, a, b) ⇒ đợt nghỉ cắt theo khoảng · lvEmail_(list, lang) ⇒ bảng cho email / PDF.
 *  Không dùng dịch vụ Google mới ⇒ không phải cấp quyền lại.
 * ═══════════════════════════════════════════════════════════════════════ */
var LV = { VER:'1.0', SHEET:'NGHỈ PHÉP', HDR:3, DATA:4, MAX:200,
  HEAD:['Mã', 'PIC', 'Từ ngày', 'Đến ngày', 'Số ngày làm việc', 'Ghi chú', 'Trạng thái', 'Người nhập', 'Nhập lúc', 'Cập nhật lúc'] };
var _LV = null;                                                      /* đệm trong 1 lượt chạy */

function lvS_(v){ return v == null ? '' : String(v).trim(); }
function lvIso_(v){ return dgIso_(v); }                              /* Date · yyyy-mm-dd · dd/MM/yyyy ⇒ yyyy-MM-dd */
function lvDmy_(iso){ return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
function lvNow_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm'); }
function lvToday_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function lvOk_(iso){ var d = dgDate_(iso); return !!d && (d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2)) === iso; }
/* số ngày làm việc (lịch MMH) trong [a, b] */
function lvWork_(a, b){ var out = []; for(var d = a, i = 0; d <= b && i < 400; d = dgAdd_(d, 1), i++) if(dgWork_(d)) out.push(d); return out; }

function lvSheet_(create){
  var book = ss(), sh = book.getSheetByName(LV.SHEET);
  if(sh || !create) return sh;
  sh = book.insertSheet(LV.SHEET, book.getSheets().length);
  sh.getRange(1, 1, sh.getMaxRows(), LV.HEAD.length).setNumberFormat('@');
  sh.getRange(1, 1).setValue('NGHỈ PHÉP').setFontWeight('bold').setFontSize(13);
  sh.getRange(2, 1).setValue('Ghi từ MMH CRM ▸ Lịch ▸ Nghỉ phép. Ngày nghỉ được tính là đã có kế hoạch khi gửi báo cáo tuần. Huỷ: đổi cột Trạng thái thành "Đã huỷ".').setFontColor('#5B6B7D');
  sh.getRange(LV.HDR, 1, 1, LV.HEAD.length).setValues([LV.HEAD]).setFontWeight('bold').setBackground('#CFE2F3');
  sh.setFrozenRows(LV.HDR);
  try{ [120, 90, 95, 95, 130, 260, 90, 110, 130, 130].forEach(function(w, i){ sh.setColumnWidth(i + 1, w); }); }catch(e){}
  return sh;
}
/* mọi đợt nghỉ còn hiệu lực */
function lvRows_(){
  if(_LV) return _LV;
  var sh = lvSheet_(false), out = [], last = sh ? sh.getLastRow() : 0;
  if(last >= LV.DATA) sh.getRange(LV.DATA, 1, last - LV.DATA + 1, LV.HEAD.length).getValues().forEach(function(r, i){
    var pic = lvS_(r[1]), a = lvIso_(r[2]), b = lvIso_(r[3]) || a;
    if(!pic || !a || /hu[ỷy]|cancel/i.test(lvS_(r[6]))) return;
    if(b < a){ var t = a; a = b; b = t; }
    out.push({ row:LV.DATA + i, id:lvS_(r[0]) || 'R' + (LV.DATA + i), pic:pic, from:a, to:b, note:lvS_(r[5]), by:lvS_(r[7]) });
  });
  return (_LV = out);
}
function lvOf_(pic){ return lvRows_().filter(function(x){ return dgSame_(x.pic, pic); }); }
/* ngày nghỉ của PIC trong [a, b] ⇒ { 'yyyy-mm-dd': 1 } */
function lvDays_(pic, a, b){
  var out = {};
  lvOf_(pic).forEach(function(x){ var f = x.from > a ? x.from : a, t = x.to < b ? x.to : b; for(var d = f, i = 0; d <= t && i < 400; d = dgAdd_(d, 1), i++) out[d] = 1; });
  return out;
}
/* đợt nghỉ trong [a, b], cắt đúng khoảng, chỉ đợt có ngày làm việc — cho báo cáo tuần */
function lvFor_(pic, a, b){
  a = lvIso_(a); b = lvIso_(b); if(!a || !b) return [];
  try{
    return lvOf_(pic).filter(function(x){ return x.from <= b && x.to >= a; }).map(function(x){
      var f = x.from > a ? x.from : a, t = x.to < b ? x.to : b;
      return { from:f, to:t, days:lvWork_(f, t).length, note:x.note };
    }).filter(function(x){ return x.days > 0; }).sort(function(x, y){ return x.from < y.from ? -1 : 1; });
  }catch(e){ return []; }
}
function lvEsc_(s){ return lvS_(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '<br>'); }
/* bảng Nghỉ phép trong email / PDF báo cáo tuần */
function lvEmail_(list, lang){
  var en = lang === 'en', L = function(vi, e){ return en ? e : vi; }, td = 'padding:6px 9px;border-top:1px solid #EEF1F7;color:#1A2340;';
  return '<table style="border-collapse:collapse;width:100%;font-size:10.5pt;margin-bottom:6px"><thead><tr style="background:#3A5CAA;color:#fff">' +
    '<th style="padding:7px 9px;width:230px;text-align:left">' + L('Ngày nghỉ', 'Days off') + '</th>' +
    '<th style="padding:7px 9px;width:130px;text-align:center">' + L('Số ngày làm việc', 'Working days') + '</th>' +
    '<th style="padding:7px 9px;text-align:left">' + L('Ghi chú', 'Note') + '</th></tr></thead><tbody>' +
    list.map(function(x){
      return '<tr><td style="' + td + 'white-space:nowrap"><b>' + (x.from === x.to ? lvLab_(x.from, en) : lvLab_(x.from, en) + ' – ' + lvLab_(x.to, en)) + '</b></td>' +
        '<td style="' + td + 'text-align:center">' + x.days + '</td><td style="' + td + '">' + (lvEsc_(x.note) || '—') + '</td></tr>'; }).join('') +
    '</tbody></table>';
}
function lvLab_(iso, en){
  var d = dgDate_(iso).getDay();
  return (en ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d] : ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d]) + ' ' + iso.slice(8, 10) + '/' + iso.slice(5, 7);
}

/* ───────── lệnh từ app ───────── */
function lvBoss_(me){ return !!me.admin || /director|hod|lead/i.test(lvS_(me.level)); }
function lvOut_(x){ return { id:x.id, pic:x.pic, from:x.from, to:x.to, note:x.note, wd:lvWork_(x.from, x.to) }; }
function lvRoute_(action, p){
  var me = (typeof tfWho_ === 'function') ? tfWho_(p) : { err:'no auth' };
  if(!me || me.err) return { ok:false, code:'AUTH', error:'Cần đăng nhập bằng email công ty để dùng mục Nghỉ phép.' };
  try{
    if(action === 'lvList') return lvList_(me);
    if(action === 'lvSave') return lvSave_(me, p);
    if(action === 'lvDel') return lvDel_(me, p);
  }catch(e){ return { ok:false, code:lvS_(e && e.code), error:String(e && e.message || e) }; }
  return { ok:false, error:'Unknown action: ' + action };
}
function lvList_(me){
  var boss = lvBoss_(me), today = lvToday_(), min = dgAdd_(today, -120);
  return { ok:true, v:LV.VER, me:me.pic, boss:boss,
    items:lvRows_().filter(function(x){ return x.to >= min && (boss || dgSame_(x.pic, me.pic)); }).map(lvOut_),
    work:lvWork_(dgAdd_(today, -42), dgAdd_(today, 150)), workFrom:dgAdd_(today, -42), workTo:dgAdd_(today, 150) };
}
function lvErr_(code, msg){ var e = new Error(msg); e.code = code; return e; }
function lvCan_(me, pic){ if(!dgSame_(pic, me.pic) && !lvBoss_(me)) throw lvErr_('DENY', 'Chỉ ' + pic + ' (hoặc quản lý) được sửa ngày nghỉ này.'); }
function lvFind_(id, was){
  var x = lvRows_().filter(function(r){ return r.id === id; })[0];
  if(!x || (was && was !== x.from + '|' + x.to)) throw lvErr_('STALE', 'Ngày nghỉ này vừa được đổi ở nơi khác. Tải lại rồi thử lại.');
  return x;
}
function lvSave_(me, p){
  var id = lvS_(p.id), pic = lvS_(p.forPic) || me.pic, a = lvS_(p.from), b = lvS_(p.to) || a, note = lvS_(p.note).slice(0, 300);
  if(!lvOk_(a) || !lvOk_(b)) throw lvErr_('INPUT', 'Chọn ngày nghỉ.');
  if(b < a) throw lvErr_('INPUT', 'Ngày cuối phải bằng hoặc sau ngày đầu.');
  lvCan_(me, pic);
  if(dgAdd_(a, LV.MAX) < b) throw lvErr_('INPUT', 'Khoảng nghỉ quá dài, tối đa ' + LV.MAX + ' ngày một lần nhập.');
  var wd = lvWork_(a, b); if(!wd.length) throw lvErr_('INPUT', 'Khoảng này không có ngày làm việc nào theo lịch MMH, không cần nhập nghỉ phép.');
  var lock = LockService.getScriptLock(); if(!lock.tryLock(20000)) throw lvErr_('BUSY', 'Hệ thống đang bận, thử lại sau vài giây.');
  var row, by = me.pic;
  try{
    _LV = null;
    var old = id ? lvFind_(id, lvS_(p.was)) : null;
    if(old){ lvCan_(me, old.pic); if(!lvS_(p.forPic)) pic = old.pic; }
    var hit = lvOf_(pic).filter(function(x){ return (!old || x.row !== old.row) && x.from <= b && x.to >= a; })[0];
    if(hit){
      if(!old && hit.from === a && hit.to === b) return { ok:true, same:true, item:lvOut_(hit), message:'Ngày nghỉ này đã có.' };
      throw lvErr_('OVERLAP', pic + ' đã có nghỉ phép ' + lvDmy_(hit.from) + (hit.to > hit.from ? ' – ' + lvDmy_(hit.to) : '') + ', trùng ngày. Sửa đợt nghỉ đó thay vì thêm mới.');
    }
    var sh = lvSheet_(true), now = lvNow_();
    if(old){
      row = old.row; if(/^R\d+$/.test(id)) id = lvId_();
      sh.getRange(row, 1, 1, 6).setNumberFormat('@').setValues([[id, pic, lvDmy_(a), lvDmy_(b), String(wd.length), note]]);
      sh.getRange(row, 10).setNumberFormat('@').setValue(now);
    } else {
      id = lvId_(); row = Math.max(sh.getLastRow(), LV.HDR) + 1;
      if(row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
      sh.getRange(row, 1, 1, LV.HEAD.length).setNumberFormat('@').setValues([[id, pic, lvDmy_(a), lvDmy_(b), String(wd.length), note, '', by, now, '']]);
    }
    SpreadsheetApp.flush(); _LV = null;
  } finally { lock.releaseLock(); }
  try{ logAct({ pic:by }, old ? 'update' : 'add', 'leave', 'Nghỉ phép ' + pic, lvDmy_(a) + ' – ' + lvDmy_(b), row); }catch(e){}
  return { ok:true, item:lvOut_({ id:id, pic:pic, from:a, to:b, note:note }), message:'Đã lưu nghỉ phép' };
}
function lvId_(){ return 'NP' + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase(); }
function lvDel_(me, p){
  var id = lvS_(p.id), x, lock = LockService.getScriptLock();
  if(!lock.tryLock(20000)) throw lvErr_('BUSY', 'Hệ thống đang bận, thử lại sau vài giây.');
  try{
    _LV = null;
    if(!lvRows_().some(function(r){ return r.id === id; })) return { ok:true, gone:true, id:id, message:'Ngày nghỉ này đã được bỏ trước đó.' };
    x = lvFind_(id, lvS_(p.was)); lvCan_(me, x.pic);
    var sh = lvSheet_(true);
    sh.getRange(x.row, 7).setNumberFormat('@').setValue('Đã huỷ');
    sh.getRange(x.row, 10).setNumberFormat('@').setValue(lvNow_());
    SpreadsheetApp.flush(); _LV = null;
  } finally { lock.releaseLock(); }
  try{ logAct({ pic:me.pic }, 'delete', 'leave', 'Nghỉ phép ' + x.pic, lvDmy_(x.from) + ' – ' + lvDmy_(x.to), x.row); }catch(e){}
  return { ok:true, id:id, message:'Đã bỏ ngày nghỉ' };
}
