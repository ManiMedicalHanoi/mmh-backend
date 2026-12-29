/* ════════════════════════════════════════════════════════════════════
   MMH_TaskFlow.gs v1.3 (19/12/2026: gửi nhanh, không báo lỗi nhầm — xem tkfOnce_) · v1.2 (14/12/2026: email người duyệt có link tự đăng nhập — tkfLinkTicket_) · v1.0 (01/12/2026) — GIỐNG HỆT ở marketing / backoffice / management (sửa 1 nơi ⇒ chép sang nơi khác)
   Người dùng yêu cầu (Report Hub v21.0):
   ① XIN GIA HẠN DEADLINE có cấp duyệt — đổi hạn (dời muộn hơn) của task phải được duyệt:
        PIC thường ⇒ HOD phòng ban của PIC (Tuyen: Sales & Marketing VN · Hoa: Back-office);
        HOD tự xin dời ⇒ Giám đốc; task do Giám đốc giao (Key task của Giám đốc / Giám đốc tạo sub-task) ⇒ Giám đốc duyệt luôn.
        Giám đốc / người duyệt của chính task đó đổi thẳng được. Kéo hạn SỚM hơn không cần duyệt.
        updateSub / updateKey dời hạn khi chưa được duyệt ⇒ { code:'DUE_APPROVAL' } (tkfDueGuard_), app mở hộp "Xin gia hạn".
        Sheet ẨN _DEADLINE_REQUESTS (nhật ký yêu cầu). Duyệt ⇒ ghi cột L (Revised) = hạn mới, email người xin.
   ② XIN DUYỆT NỘI DUNG (task Thiết kế / Content): PIC bấm "Xin duyệt nội dung" ⇒ email Giang (người duyệt, TKF.CONTENT_APPROVER)
        kèm link bài / file ⇒ Giang Duyệt / Yêu cầu chỉnh sửa trên Report Hub (nhận xét) ⇒ email trả lời PIC + 1 dòng ghi vào cột Kết quả.
        Sheet ẨN _CONTENT_APPROVAL.
   ③ DỮ LIỆU CHO EMAIL CẢNH BÁO QUÁ HẠN 7:00 + EMAIL TỔNG HỢP TUẦN CHO HOD (Training Hub RH_TaskKick.gs gọi tkfData bằng khoá,
        gộp 3 phòng ban rồi gửi): tkfData trả task đang mở / mới xong + danh bạ; mỗi lần gọi với log=1 ghi task đang quá hạn vào sheet
        ẨN _DEADLINE_MISS (1 dòng / task / hạn) ⇒ thống kê số deadline bị miss theo PIC (tkfMiss, Tổng quan của app).
   Danh tính: phiên email tk (tfWho_ — MMH_TripFlow.gs); lệnh duyệt BẮT BUỘC có phiên. Không thêm quyền Google mới.
   Thông báo: email qua mmhMail_ + 1 dòng RH_Notify (nút "Nhắc tôi" của Report Hub / CRM).
   Chẩn đoán (khoá = 8 ký tự cuối SS_ID): ?action=tkfData&key=…&full=1 · ?action=tkfHeal&key=…&op=dry|run (ô % bị định dạng ngày).
   ════════════════════════════════════════════════════════════════════ */
var TKF = {
  VER: '1.3',
  DUE_FROM: '2026-12-04',                                               /* ngày bắt đầu bắt buộc xin gia hạn + ghi nhận miss deadline vào KBI */
  APP: 'https://manimedicalhanoi.github.io/MMH-Report/',
  DIRECTOR: 'Nguyen Ha',
  CONTENT_APPROVER: 'Giang',
  DL_SHEET: '_DEADLINE_REQUESTS',
  DL_HDR: ['ID','At','No','Task','Key task','PIC','Requester','Old due','New due','Reason','Approver','Status','Decided by','Decided at','Note','Row'],
  APV_SHEET: '_CONTENT_APPROVAL',
  APV_HDR: ['ID','At','No','Task','Key task','PIC','Requester','Approver','Kind','Link','Note','Status','Decided by','Decided at','Comment','Round','Row'],
  MISS_SHEET: '_DEADLINE_MISS',
  MISS_HDR: ['Key','First seen','No','Task','Key task','PIC','Due','Last seen','Days late','Done at'],
  NOTIFY_HDR: ['Id','At','To','App','Kind','Title','Text','Url','By','EventId','TaskId','SeenAt']
};

/* ───────── tiện ích ───────── */
function tkfS_(v){ return String(v == null ? '' : v).trim(); }
function tkfSame_(a, b){ return tkfS_(a).toLowerCase() === tkfS_(b).toLowerCase() && tkfS_(a) !== ''; }
function tkfH_(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
function tkfToday_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function tkfIso_(v){ var s = (typeof d2s === 'function') ? d2s(v) : tkfS_(v); return String(s || '').slice(0, 10); }
function tkfVn_(iso){ iso = tkfS_(iso).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : (iso || '—'); }
/* ⭐ v1.3: Training Master mở 1 lần / lượt (vé đăng nhập trong email + RH_Notify trước đây mở 2 lần, mỗi lần 1–3 giây) */
var TKF_MB = null;
function tkfMaster_(){ if(!TKF_MB) TKF_MB = SpreadsheetApp.openById(TF.MASTER_ID); return TKF_MB; }
function tkfKey_(){ try{ return String(SS_ID).slice(-8); }catch(e){ return ''; } }
function tkfPicCol_(){ try{ if(typeof weeklyPicCol === 'function') return weeklyPicCol(); }catch(e){} return 8; }
function tkfSheet_(name, hdr){
  var book = ss(), sh = book.getSheetByName(name);
  if(!sh){
    sh = book.insertSheet(name);
    sh.getRange(1, 1, 1, hdr.length).setValues([hdr]).setFontWeight('bold');
    sh.setFrozenRows(1);
    try{ sh.hideSheet(); }catch(e){}
  }
  return sh;
}
function tkfRows_(name, hdr){
  var sh = tkfSheet_(name, hdr), last = sh.getLastRow();
  if(last < 2) return { sh:sh, rows:[] };
  var V = sh.getRange(2, 1, last - 1, hdr.length).getValues(), out = [];
  V.forEach(function(r, i){ if(tkfS_(r[0])){ var o = { _row:i + 2 }; hdr.forEach(function(h, j){ o[h] = r[j]; }); out.push(o); } });
  return { sh:sh, rows:out };
}
function tkfUser_(pic){
  pic = tkfS_(pic); if(!pic || typeof USER_MAP !== 'object') return null;
  for(var e in USER_MAP){ if(tkfSame_(USER_MAP[e].pic, pic)) return { pic:USER_MAP[e].pic, email:e, level:USER_MAP[e].level || '', dept:USER_MAP[e].dept || '', team:USER_MAP[e].team || '', title:USER_MAP[e].title || '' }; }
  return null;
}
function tkfIsDir_(pic){ var u = tkfUser_(pic); return tkfSame_(pic, TKF.DIRECTOR) || !!(u && u.level === 'director'); }
function tkfHodOf_(pic){
  var u = tkfUser_(pic); if(!u) return TKF.DIRECTOR;
  if(u.level === 'hod' || u.level === 'director') return TKF.DIRECTOR;
  for(var e in USER_MAP){ var x = USER_MAP[e]; if(x.level === 'hod' && x.dept === u.dept) return x.pic; }
  return TKF.DIRECTOR;
}
/* danh tính người gọi: phiên email (tk) nếu có, không có ⇒ actor (như các lệnh khác của Report Hub) */
function tkfMe_(user, p, must){
  var tk = tkfS_(p && p.tk);
  if(tk && typeof tfWho_ === 'function'){
    var me = tfWho_(p);
    if(me && !me.err) return { pic:me.pic, level:me.level || '', admin:!!me.admin, auth:true };
    if(must) return { err:(me && me.err) || 'Cần đăng nhập bằng email công ty.' };
  }
  if(must) return { err:'Cần đăng nhập Report Hub bằng email công ty để duyệt.' };
  var u = tkfUser_(user && user.pic);
  return { pic:(user && user.pic) || '', level:u ? u.level : '', admin:false, auth:false };
}
/* ai đã tạo sub-task (ActivityLog "add") — để biết task do Giám đốc giao */
function tkfCreator_(no){
  no = tkfS_(no); if(!no) return '';
  try{
    var s = ss().getSheetByName(typeof ACTIVITY_SHEET === 'string' ? ACTIVITY_SHEET : 'ActivityLog'); if(!s) return '';
    var last = s.getLastRow(); if(last < 2) return '';
    var n = Math.min(4000, last - 1), V = s.getRange(last - n + 1, 1, n, 6).getValues();
    for(var i = V.length - 1; i >= 0; i--){ if(tkfS_(V[i][2]) === 'add' && tkfS_(V[i][5]) === no) return tkfS_(V[i][1]); }
  }catch(e){}
  return '';
}
/* đọc 1 task (sub hoặc key) theo số No + tên kiểm tra */
function tkfTask_(sh, p){
  var row = resolveRow(sh, { no:p.no, expect:p.expect, row:p.row });
  if(!row) return null;
  var v = sh.getRange(row, 2, 1, 14).getValues()[0];          /* B..O */
  var no = normNo(v[0]), isKey = no.indexOf('.') < 0, keyNo = isKey ? no : no.split('.')[0];
  var keyRow = isKey ? row : rowByNo(sh, keyNo), kv = keyRow ? sh.getRange(keyRow, 2, 1, 14).getValues()[0] : v;
  var pc = tkfPicCol_();
  var pic = tkfS_(sh.getRange(row, pc).getValue()), keyPic = keyRow ? tkfS_(sh.getRange(keyRow, pc).getValue()) : pic;
  return { row:row, no:no, isKey:isKey, keyNo:keyNo, name:tkfS_(isKey ? v[4] : v[5]), keyName:tkfS_(kv[4]), pic:pic, keyPic:keyPic,
           start:tkfIso_(v[8]), planned:tkfIso_(v[9]), revised:tkfIso_(v[10]), status:tkfS_(v[12]), result:tkfS_(v[7]) };
}
/* người duyệt đổi hạn của task t khi "req" xin. '' = không cần duyệt (Giám đốc tự đổi). */
function tkfApprover_(t, req){
  if(tkfIsDir_(req)) return '';
  if(tkfIsDir_(t.keyPic)) return TKF.DIRECTOR;                       /* Key task của Giám đốc */
  if(!t.isKey){ var c = tkfCreator_(t.no); if(c && tkfIsDir_(c)) return TKF.DIRECTOR; }   /* Giám đốc tạo / giao sub-task */
  return tkfHodOf_(t.pic || req);                                     /* HOD phòng ban của PIC; task của HOD ⇒ Giám đốc */
}
function tkfCanEdit_(me, t){
  if(tkfSame_(me.pic, t.pic)) return true;   /* 29/12/2026: chỉ việc của chính mình */
  try{ return typeof canEditPic === 'function' && canEditPic(whoAmI({ actor:me.pic }), t.pic); }catch(e){ return false; }
}
function tkfPend_(){ return tkfRows_(TKF.DL_SHEET, TKF.DL_HDR).rows.filter(function(r){ return tkfS_(r.Status) === 'Pending'; }); }

/* ───────── ① CHẶN DỜI HẠN CHƯA DUYỆT ───────── */
/* ⭐ 02/12/2026 — người dùng yêu cầu TẠM TẮT xin gia hạn: dời hạn ghi thẳng như trước. Bật lại: Script Property TKF_DUE_ON = 1 */
/* 02/12/2026 (thông báo của Giám đốc): xin gia hạn bắt buộc từ 04/12/2026 — TKF.DUE_FROM. Script Property TKF_DUE_ON = '1' bật sớm · '0' tắt hẳn. */
function tkfDueOn_(){
  var v = ''; try{ v = String(PropertiesService.getScriptProperties().getProperty('TKF_DUE_ON') || ''); }catch(e){}
  if(v === '1') return true;
  if(v === '0') return false;
  return tkfToday_() >= TKF.DUE_FROM;
}
function tkfDueGuard_(action, user, p){
  if(!tkfDueOn_()) return null;
  try{
    var u = p.updates;
    if(typeof u === 'string'){ try{ u = JSON.parse(u); }catch(e){ u = null; } }
    u = u || { planned:p.planned, revised:p.revised };
    var hasPl = u.planned !== undefined && u.planned !== null, hasRv = u.revised !== undefined && u.revised !== null;
    if(!hasPl && !hasRv) return null;
    var sh = shWeekly(), t = tkfTask_(sh, p); if(!t) return null;       /* không thấy dòng ⇒ để lệnh gốc tự báo */
    var cur = t.revised || t.planned; if(!cur) return null;              /* chưa có hạn ⇒ đặt hạn lần đầu tự do */
    var nRv = hasRv ? tkfIso_(u.revised) : t.revised, nPl = hasPl ? tkfIso_(u.planned) : t.planned, nxt = nRv || nPl;
    if(nxt && nxt <= cur) return null;                                   /* kéo hạn sớm hơn / giữ nguyên ⇒ không cần duyệt */
    if(/complet|cancel/i.test(t.status)) return null;                    /* việc đã xong / huỷ: hạn là ngày xong — không chặn */
    var me = tkfMe_(user, p, false), ap = tkfApprover_(t, me.pic);
    if(!ap || tkfSame_(ap, me.pic) || tkfIsDir_(me.pic)) return null;
    return { ok:false, code:'DUE_APPROVAL', approver:ap, no:t.no, oldDue:cur, newDue:nxt || '',
             error:'Đổi hạn từ ' + tkfVn_(cur) + ' sang ' + (nxt ? tkfVn_(nxt) : '(trống)') + ' cần ' + ap + ' duyệt — hãy gửi yêu cầu gia hạn.' };
  }catch(e){ return null; }
}

/* ───────── router ───────── */
function tkfRoute_(action, user, p){
  try{
    switch(action){
      case 'tkfBoard':     return tkfBoard_(user, p);
      case 'tkfDlReq':     return tkfOnce_(p, function(){ return tkfDlReq_(user, p); });
      case 'tkfDlDecide':  return tkfOnce_(p, function(){ return tkfDlDecide_(user, p); });
      case 'tkfDlCancel':  return tkfOnce_(p, function(){ return tkfDlCancel_(user, p); });
      case 'tkfApvReq':    return tkfOnce_(p, function(){ return tkfApvReq_(user, p); });
      case 'tkfApvDecide': return tkfOnce_(p, function(){ return tkfApvDecide_(user, p); });
      case 'tkfMiss':      return tkfMiss_(p);
      case 'tkfData':      return tkfData_(p);
      case 'tkfHeal':      return tkfHeal_(p);
    }
    return { ok:false, error:'Lệnh không hỗ trợ: ' + action };
  }catch(e){ return { ok:false, error:String(e && e.message || e) }; }
}
/* chống gửi trùng (rid) + khoá ghi dùng chung với lệnh ghi khác
   ⭐ v1.3 (19/12/2026) — Giang báo: Xin gia hạn hiện "Không kết nối được máy chủ" dù yêu cầu ĐÃ ghi + email đã gửi (app chờ 20 giây; lệnh chờ khoá ghi
   dùng chung với đồng bộ nền, gửi 2 email, mở Training Master 2 lần, đọc lại vân tay cả sheet WEEKLY trong 1 lượt ⇒ quá 20 giây) ⇒ bấm Gửi lại = email trùng.
   Nay: khoá CHỈ giữ lúc ghi sheet; email + RH_Notify (out._after) chạy SAU khi nhả khoá; lệnh không đổi sheet WEEKLY (out._nt: yêu cầu đang chờ, từ chối,
   huỷ, xin duyệt nội dung) ⇒ không touchVersion / dataVersion; rid kiểm lại sau khi có khoá + ghi ngay trong khoá (lượt gửi lại chồng lên không chạy lần 2);
   trả ms = { lock, write, mail } để chẩn đoán. */
function tkfOnce_(p, fn){
  var rid = tkfS_(p.rid), t0 = Date.now();
  if(rid){ var pr = ridGet('tkf_' + rid); if(pr){ pr.dedup = true; return pr; } }
  var lock = LockService.getScriptLock();
  try{ lock.waitLock(25000); }catch(e){ return { ok:false, busy:true, error:'Hệ thống đang bận ghi dữ liệu, vui lòng thử lại sau vài giây.' }; }
  var tl = Date.now(), out, after = null, nt = false;
  try{
    if(rid){ var pr2 = ridGet('tkf_' + rid); if(pr2){ pr2.dedup = true; return pr2; } }   /* lượt trước cùng rid vừa xong trong lúc chờ khoá */
    out = fn();
    SpreadsheetApp.flush();
    if(out){ after = typeof out._after === 'function' ? out._after : null; nt = !!out._nt; delete out._after; delete out._nt; }
    if(rid && out && out.ok) ridPut('tkf_' + rid, out);
  } finally { try{ lock.releaseLock(); }catch(e){} }
  var tw = Date.now();
  if(out && out.ok && !nt){ try{ touchVersion(); out.v = dataVersion().v; }catch(e){} }
  if(after){ try{ after(); }catch(e){ Logger.log('tkfOnce_ after: ' + e); } }
  if(out) out.ms = { lock:tl - t0, write:tw - tl, mail:Date.now() - tw };
  return out;
}

/* ───────── gửi thư + RH_Notify ───────── */
function tkfMail_(to, cc, subject, html, replyTo){
  var e = function(pic){ var u = tkfUser_(pic); return u ? u.email : ''; };
  var T = to.map(e).filter(Boolean), C = (cc || []).map(e).filter(function(x){ return x && T.indexOf(x) < 0; });
  C = C.filter(function(x, i){ return C.indexOf(x) === i; });
  if(!T.length) return false;
  var o = { to:T.join(','), subject:subject, htmlBody:html, name:'MMH Report Hub' };
  if(C.length) o.cc = C.join(',');
  if(replyTo){ var r = e(replyTo); if(r) o.replyTo = r; }
  try{ mmhMail_(o); return true; }catch(err){ Logger.log('tkfMail_: ' + err); return false; }
}
/* ⭐ 14/12/2026 — LINK TỰ ĐĂNG NHẬP trong email gửi NGƯỜI DUYỆT (Giám đốc báo: bấm link duyệt gia hạn ⇒ app đòi nhập mã, không thấy mã trong Gmail).
   Vé "lk" giống email xin xác nhận đơn hàng của CRM (ordLinkTicket_): HMAC bằng RH_Secret + '|lk', hạn 7 ngày, gắn Session của RH_Users
   (Admin "đăng xuất mọi máy" ⇒ vé cũ hết hiệu lực). Training Hub rhAuthLink đổi vé ⇒ phiên đăng nhập 30 ngày. Vé CHỈ nằm trong email gửi
   riêng người duyệt — người được CC nhận bản không có vé. Chế độ TEST ⇒ không cấp vé. */
function tkfLinkTicket_(pic){
  try{
    if(typeof tmOn_ === 'function' && tmOn_()) return '';
    var u = tkfUser_(pic), local = u ? tfLocal_(u.email) : ''; if(!local) return '';
    var book = tkfMaster_(), sec = book.getSheetByName('RH_Secret'), key = sec ? tkfS_(sec.getRange(2, 1).getValue()) : '';
    if(key.length < 32) return '';
    var us = book.getSheetByName('RH_Users'), V = us ? us.getRange(2, 1, Math.max(1, us.getLastRow() - 1), 6).getValues() : [], row = null;
    V.forEach(function(r){ if(tfLocal_(r[0]) === local) row = r; });
    if(!row) return '';
    var now = Date.now(), data = tfB64_(JSON.stringify({ k:'lk', e:local, s:Math.max(1, parseInt(row[5], 10) || 1), i:now, x:now + 7 * 86400000 }));
    return data + '.' + tfB64_(Utilities.computeHmacSha256Signature(data, key + '|lk'));
  }catch(e){ return ''; }
}
/* email cho người duyệt có vé; người CC (người xin, PIC) nhận bản riêng KHÔNG có vé. mk(link) ⇒ html */
function tkfMailAp_(ap, cc, subject, mk, url, replyTo){
  var lk = tkfLinkTicket_(ap);
  if(!lk) return tkfMail_([ap], cc, subject, mk(url), replyTo);
  var apE = (tkfUser_(ap) || {}).email || '';
  tkfMail_([ap], [], subject, mk(url + '&lk=' + encodeURIComponent(lk)), replyTo);
  var rest = (cc || []).filter(function(p){ var u = tkfUser_(p); return u && u.email && u.email !== apE; });
  rest = rest.filter(function(p, i){ return rest.indexOf(p) === i; });
  if(rest.length) tkfMail_(rest, [], subject, mk(url), replyTo);
  return true;
}
function tkfNotify_(to, kind, title, text, url, by, taskId){
  try{
    var book = tkfMaster_(), sh = book.getSheetByName('RH_Notify');
    if(!sh){ sh = book.insertSheet('RH_Notify'); sh.getRange(1, 1, 1, TKF.NOTIFY_HDR.length).setValues([TKF.NOTIFY_HDR]).setFontWeight('bold'); sh.setFrozenRows(1); }
    sh.appendRow(['N' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), new Date(), to, 'report', kind, String(title).slice(0, 300), String(text || '').slice(0, 900), url, by || '', SOURCE, taskId || '', '']);
  }catch(e){ Logger.log('tkfNotify_: ' + e); }
}
/* thư theo kiểu email chuẩn MMH_MailStyle.gs — CÙNG KHUNG email quá hạn 7:00 (02/12/2026, người dùng yêu cầu):
   Dear · 1 câu chính (không lặp) · "1. <TIÊU ĐỀ>" bảng nhãn – giá trị · "2. <TIÊU ĐỀ>" gạch vuông có link mở thẳng app · chữ ký.
   o = { dear, lead (html), h1, rows [[nhãn, html]], h2, items [html], note } */
function tkfLetter_(o){
  var B = [mstP_('Dear ' + tkfH_(o.dear) + ','), mstP_(o.lead)];
  if(o.rows && o.rows.length){ B.push(mstH_('1. ' + o.h1)); B.push(mstKv_(o.rows)); }
  if(o.items && o.items.length){ B.push(mstH_((o.rows && o.rows.length ? '2. ' : '1. ') + o.h2)); B.push(mstUl_(o.items)); }
  if(o.note) B.push(mstP_(o.note));
  B.push(mstSign_());
  return mstDoc_(B);
}
/* link mở thẳng 1 công việc trên Report Hub (app v21.3: #task=<phòng ban>:<số>) */
function tkfTaskUrl_(no){ return TKF.APP + '#task=' + SOURCE + ':' + encodeURIComponent(tkfS_(no)); }
function tkfFileA_(link){ link = tkfS_(link); return link ? mstA_(link.length > 70 ? link.slice(0, 70) + '…' : link, link) : ''; }
function tkfSrcLb_(){ return { marketing:'Marketing & Sales', backoffice:'Back Office', management:'Management' }[SOURCE] || SOURCE; }

/* ───────── ① XIN GIA HẠN ───────── */
function tkfDlOut_(r){
  return { id:tkfS_(r.ID), src:SOURCE, at:tkfS_(r.At instanceof Date ? r.At.toISOString() : r.At), no:tkfS_(r.No), task:tkfS_(r.Task), key:tkfS_(r['Key task']), pic:tkfS_(r.PIC),
           by:tkfS_(r.Requester), oldDue:tkfIso_(r['Old due']), newDue:tkfIso_(r['New due']), reason:tkfS_(r.Reason), approver:tkfS_(r.Approver),
           status:tkfS_(r.Status), decidedBy:tkfS_(r['Decided by']), decidedAt:tkfS_(r['Decided at'] instanceof Date ? r['Decided at'].toISOString() : r['Decided at']), note:tkfS_(r.Note) };
}
function tkfSetDue_(sh, t, due){
  if(typeof FORMULA_COLS === 'object' && FORMULA_COLS[12]) return false;
  sh.getRange(t.row, 12).setValue(s2d(due));
  try{ logActivity(t._by || '', 'update', 'đổi hạn "' + t.name + '" ⇒ ' + tkfVn_(due), t.keyName, t.no); }catch(e){}
  return true;
}
function tkfDlReq_(user, p){
  var me = tkfMe_(user, p, false); if(!me.pic) return { ok:false, error:'Chưa xác định được người gửi.' };
  var due = tkfIso_(p.newDue); if(!/^\d{4}-\d{2}-\d{2}$/.test(due)) return { ok:false, error:'Chọn hạn mới.' };
  var reason = tkfS_(p.reason); if(reason.length < 3) return { ok:false, error:'Ghi lý do xin gia hạn.' };
  var sh = shWeekly(), t = tkfTask_(sh, p);
  if(!t) return { ok:false, stale:true, error:'Không tìm thấy task ' + tkfS_(p.no) + ' — tải lại trang rồi thử lại.' };
  if(!tkfCanEdit_(me, t)) return { ok:false, error:'Bạn chỉ xin gia hạn được việc của mình.' };
  var cur = t.revised || t.planned, ap = tkfApprover_(t, me.pic);
  t._by = me.pic;
  if(!ap || tkfSame_(ap, me.pic) || (cur && due <= cur)){
    tkfSetDue_(sh, t, due);
    return { ok:true, applied:true, no:t.no, newDue:due, message:'Đã đổi hạn sang ' + tkfVn_(due) + '.' };
  }
  var D = tkfRows_(TKF.DL_SHEET, TKF.DL_HDR), old = D.rows.filter(function(r){ return tkfS_(r.Status) === 'Pending' && tkfS_(r.No) === t.no && tkfSame_(r.Requester, me.pic); })[0];
  /* ⭐ v1.3: gửi lại y hệt yêu cầu đang chờ (cùng hạn mới + lý do + người duyệt) ⇒ không ghi lại, không gửi email lần nữa */
  if(old && tkfIso_(old['New due']) === due && tkfS_(old.Reason) === reason && tkfSame_(old.Approver, ap))
    return { ok:true, pending:true, again:true, id:tkfS_(old.ID), approver:ap, no:t.no, oldDue:cur, newDue:due, message:'Yêu cầu gia hạn này đã gửi tới ' + ap + ', đang chờ duyệt.', _nt:true };
  var id = old ? tkfS_(old.ID) : 'DL' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
  var row = [id, new Date(), t.no, t.name, t.keyName, t.pic, me.pic, cur, due, reason, ap, 'Pending', '', '', '', t.row];
  if(old) D.sh.getRange(old._row, 1, 1, row.length).setValues([row]); else D.sh.appendRow(row);
  try{ D.sh.getRange(old ? old._row : D.sh.getLastRow(), 3).setNumberFormat('@').setValue(t.no); }catch(e){}
  var url = TKF.APP + '#dlr=' + SOURCE + ':' + id;
  var mkDl = function(url){ return tkfLetter_({ dear:ap,
    lead:'<b>' + tkfH_(me.pic) + '</b> xin gia hạn deadline công việc <b>' + tkfH_(t.name) + '</b> từ <b>' + tkfVn_(cur) + '</b> sang ' + mstC_(tkfVn_(due), 'warn') + '.',
    h1:'THÔNG TIN YÊU CẦU',
    rows:[['Công việc', tkfH_(t.no + ' · ' + t.name)], ['Key task', tkfH_(t.keyName || '—')], ['Phòng ban', tkfH_(tkfSrcLb_())], ['PIC', tkfH_(t.pic)],
          ['Hạn hiện tại', tkfVn_(cur)], ['Hạn xin đổi', tkfVn_(due)], ['Lý do', tkfH_(reason).replace(/\n/g, '<br>')]],
    h2:'CÁCH DUYỆT',
    items:['Mở yêu cầu trên Report Hub rồi bấm <b>Duyệt</b> hoặc <b>Từ chối</b> (kèm nhận xét): ' + mstA_('Mở yêu cầu gia hạn', url),
           'Xem công việc và tiến độ hiện tại: ' + mstA_('Mở công việc ' + t.no, tkfTaskUrl_(t.no)),
           'Hạn chỉ đổi sau khi được duyệt; hệ thống gửi email kết quả cho <b>' + tkfH_(me.pic) + '</b>.'] }); };
  return { ok:true, pending:true, id:id, approver:ap, no:t.no, oldDue:cur, newDue:due, message:'Đã gửi yêu cầu gia hạn tới ' + ap + '.', _nt:true,
           _after:function(){
             tkfMailAp_(ap, [me.pic, t.pic], '[MMH Report Hub] Xin gia hạn deadline: ' + t.name + ' (' + me.pic + ')', mkDl, url, me.pic);
             tkfNotify_(ap, 'deadline', me.pic + ' xin gia hạn: ' + t.name, 'Hạn ' + tkfVn_(cur) + ' ⇒ ' + tkfVn_(due) + '\nLý do: ' + reason, url, me.pic, id);
           } };
}
function tkfDlDecide_(user, p){
  var me = tkfMe_(user, p, true); if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var D = tkfRows_(TKF.DL_SHEET, TKF.DL_HDR), r = D.rows.filter(function(x){ return tkfS_(x.ID) === tkfS_(p.id); })[0];
  if(!r) return { ok:false, error:'Không tìm thấy yêu cầu ' + tkfS_(p.id) + '.' };
  if(tkfS_(r.Status) !== 'Pending') return { ok:false, done:true, req:tkfDlOut_(r), error:'Yêu cầu này đã được xử lý (' + tkfS_(r.Status) + ').' };
  if(!tkfSame_(r.Approver, me.pic) && !tkfIsDir_(me.pic)) return { ok:false, error:'Yêu cầu này do ' + tkfS_(r.Approver) + ' duyệt.' };
  var ok = tkfS_(p.decision) === 'approve', note = tkfS_(p.note);
  if(!ok && note.length < 2) return { ok:false, error:'Ghi lý do từ chối.' };
  var sh = shWeekly(), t = tkfTask_(sh, { no:tkfS_(r.No), expect:tkfS_(r.Task) });
  if(ok){
    if(!t) return { ok:false, stale:true, error:'Không tìm thấy task ' + tkfS_(r.No) + ' (task đã bị xoá / đổi tên?).' };
    t._by = me.pic; tkfSetDue_(sh, t, tkfIso_(r['New due']));
  }
  var now = new Date();
  D.sh.getRange(r._row, 12, 1, 4).setValues([[ok ? 'Approved' : 'Rejected', me.pic, now, note]]);
  r.Status = ok ? 'Approved' : 'Rejected'; r['Decided by'] = me.pic; r['Decided at'] = now; r.Note = note;
  var who = tkfS_(r.Requester), nm = tkfS_(r.Task);
  var oldD = tkfVn_(tkfIso_(r['Old due'])), newD = tkfVn_(tkfIso_(r['New due']));
  var html = tkfLetter_({ dear:who,
    lead: ok ? '<b>' + tkfH_(me.pic) + '</b> ' + mstC_('đã duyệt', 'good') + ' yêu cầu gia hạn công việc <b>' + tkfH_(nm) + '</b>. Hạn mới: <b>' + newD + '</b>.'
             : '<b>' + tkfH_(me.pic) + '</b> ' + mstC_('không duyệt', 'bad') + ' yêu cầu gia hạn công việc <b>' + tkfH_(nm) + '</b>. Hạn giữ nguyên: <b>' + oldD + '</b>.',
    h1:'KẾT QUẢ DUYỆT',
    rows:[['Công việc', tkfH_(tkfS_(r.No) + ' · ' + nm)], ['Hạn cũ', oldD], ['Hạn xin đổi', newD], ['Người duyệt', tkfH_(me.pic)]].concat(note ? [['Nhận xét', tkfH_(note).replace(/\n/g, '<br>')]] : []),
    h2:'VIỆC CẦN LÀM',
    items:[ok ? 'Hoàn thành công việc trước hạn mới <b>' + newD + '</b>.' : 'Hoàn thành công việc theo hạn <b>' + oldD + '</b>, hoặc trao đổi trực tiếp với <b>' + tkfH_(me.pic) + '</b>.',
           'Cập nhật trạng thái, kết quả: ' + mstA_('Mở công việc ' + tkfS_(r.No), tkfTaskUrl_(r.No))] });
  return { ok:true, req:tkfDlOut_(r), applied:ok, _nt:!ok,
           _after:function(){
             tkfMail_([who], [me.pic, tkfS_(r.PIC)], '[MMH Report Hub] ' + (ok ? 'Đã duyệt' : 'Không duyệt') + ' gia hạn: ' + nm, html, me.pic);
             tkfNotify_(who, 'deadline', (ok ? 'Đã duyệt gia hạn: ' : 'Không duyệt gia hạn: ') + nm, (ok ? 'Hạn mới ' + tkfVn_(tkfIso_(r['New due'])) : 'Hạn giữ nguyên') + (note ? '\n' + note : ''), tkfTaskUrl_(r.No), me.pic, tkfS_(r.ID));
           } };
}
function tkfDlCancel_(user, p){
  var me = tkfMe_(user, p, false);
  var D = tkfRows_(TKF.DL_SHEET, TKF.DL_HDR), r = D.rows.filter(function(x){ return tkfS_(x.ID) === tkfS_(p.id); })[0];
  if(!r || tkfS_(r.Status) !== 'Pending') return { ok:false, error:'Không còn yêu cầu đang chờ.' };
  if(!tkfSame_(r.Requester, me.pic)) return { ok:false, error:'Chỉ người gửi được huỷ yêu cầu.' };
  D.sh.getRange(r._row, 12, 1, 3).setValues([['Cancelled', me.pic, new Date()]]);
  return { ok:true, _nt:true };
}

/* ───────── ② XIN DUYỆT NỘI DUNG ───────── */
function tkfApvOut_(r){
  return { id:tkfS_(r.ID), src:SOURCE, at:tkfS_(r.At instanceof Date ? r.At.toISOString() : r.At), no:tkfS_(r.No), task:tkfS_(r.Task), key:tkfS_(r['Key task']), pic:tkfS_(r.PIC),
           by:tkfS_(r.Requester), approver:tkfS_(r.Approver), kind:tkfS_(r.Kind), link:tkfS_(r.Link), note:tkfS_(r.Note), status:tkfS_(r.Status),
           decidedBy:tkfS_(r['Decided by']), decidedAt:tkfS_(r['Decided at'] instanceof Date ? r['Decided at'].toISOString() : r['Decided at']), comment:tkfS_(r.Comment), round:+r.Round || 1 };
}
function tkfApvReq_(user, p){
  var me = tkfMe_(user, p, false); if(!me.pic) return { ok:false, error:'Chưa xác định được người gửi.' };
  var link = tkfS_(p.link), note = tkfS_(p.note);
  if(!link && note.length < 3) return { ok:false, error:'Dán link bài / file thiết kế hoặc ghi nội dung cần duyệt.' };
  var sh = shWeekly(), t = tkfTask_(sh, p);
  if(!t) return { ok:false, stale:true, error:'Không tìm thấy task ' + tkfS_(p.no) + ' — tải lại trang rồi thử lại.' };
  if(!tkfCanEdit_(me, t)) return { ok:false, error:'Bạn chỉ xin duyệt được việc của mình.' };
  var ap = tkfS_(p.approver) || TKF.CONTENT_APPROVER, kind = /design|thiết kế|thiet ke/i.test(tkfS_(p.kind)) ? 'Thiết kế' : 'Content';
  var A = tkfRows_(TKF.APV_SHEET, TKF.APV_HDR), prev = A.rows.filter(function(r){ return tkfS_(r.No) === t.no && tkfSame_(r.Task, t.name); });
  prev.filter(function(r){ return tkfS_(r.Status) === 'Pending'; }).forEach(function(r){ A.sh.getRange(r._row, 12).setValue('Replaced'); });
  var round = prev.length + 1, id = 'AP' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
  A.sh.appendRow([id, new Date(), t.no, t.name, t.keyName, t.pic, me.pic, ap, kind, link, note, 'Pending', '', '', '', round, t.row]);
  try{ A.sh.getRange(A.sh.getLastRow(), 3).setNumberFormat('@').setValue(t.no); }catch(e){}
  var url = TKF.APP + '#apv=' + SOURCE + ':' + id;
  var mkAp = function(u0){ var lk = u0.slice(url.length); return tkfLetter_({ dear:ap,
    lead:'<b>' + tkfH_(me.pic) + '</b> xin duyệt nội dung ' + tkfH_(kind.toLowerCase()) + ' của công việc <b>' + tkfH_(t.name) + '</b>' + (round > 1 ? ' (lần ' + round + ', đã chỉnh sửa theo nhận xét)' : '') + '.',
    h1:'THÔNG TIN YÊU CẦU',
    rows:[['Công việc', tkfH_(t.no + ' · ' + t.name)], ['Key task', tkfH_(t.keyName || '—')], ['Loại', kind]]
      .concat(link ? [['File / bài cần duyệt', tkfFileA_(link)]] : []).concat(note ? [['Ghi chú', tkfH_(note).replace(/\n/g, '<br>')]] : []),
    h2:'CÁCH DUYỆT',
    items:[link ? 'Xem nội dung: ' + mstA_('Mở file cần duyệt', link) : '',
           'Mở yêu cầu trên Report Hub rồi bấm <b>Duyệt</b> hoặc <b>Yêu cầu chỉnh sửa</b> (kèm nhận xét): ' + mstA_('Mở yêu cầu duyệt', url + ':ok' + lk),
           'Cần chỉnh sửa: ' + mstA_('Ghi nhận xét chỉnh sửa', url + ':edit' + lk) + ' — hệ thống gửi email trả lời cho <b>' + tkfH_(me.pic) + '</b> và ghi vào cột Kết quả của công việc.',
           'Xem công việc: ' + mstA_('Mở công việc ' + t.no, tkfTaskUrl_(t.no))] }); };
  return { ok:true, id:id, approver:ap, round:round, req:{ id:id, src:SOURCE, no:t.no, task:t.name, pic:t.pic, by:me.pic, approver:ap, kind:kind, link:link, note:note, status:'Pending', round:round }, _nt:true,
           _after:function(){
             tkfMailAp_(ap, [me.pic], '[MMH Report Hub] Xin duyệt nội dung ' + kind.toLowerCase() + ': ' + t.name, mkAp, url, me.pic);
             tkfNotify_(ap, 'review', me.pic + ' xin duyệt nội dung: ' + t.name, link || note, url, me.pic, id);
           } };
}
function tkfApvDecide_(user, p){
  var me = tkfMe_(user, p, true); if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var A = tkfRows_(TKF.APV_SHEET, TKF.APV_HDR), r = A.rows.filter(function(x){ return tkfS_(x.ID) === tkfS_(p.id); })[0];
  if(!r) return { ok:false, error:'Không tìm thấy yêu cầu ' + tkfS_(p.id) + '.' };
  if(tkfS_(r.Status) !== 'Pending') return { ok:false, done:true, req:tkfApvOut_(r), error:'Yêu cầu này đã được xử lý (' + tkfS_(r.Status) + ').' };
  if(!tkfSame_(r.Approver, me.pic) && !tkfIsDir_(me.pic)) return { ok:false, error:'Nội dung này do ' + tkfS_(r.Approver) + ' duyệt.' };
  var ok = tkfS_(p.decision) === 'approve', cm = tkfS_(p.comment);
  if(!ok && cm.length < 2) return { ok:false, error:'Ghi nhận xét cần chỉnh sửa.' };
  var now = new Date();
  A.sh.getRange(r._row, 12, 1, 4).setValues([[ok ? 'Approved' : 'Revise', me.pic, now, cm]]);
  r.Status = ok ? 'Approved' : 'Revise'; r['Decided by'] = me.pic; r['Decided at'] = now; r.Comment = cm;
  /* 1 dòng vào cột Kết quả của task (thấy được trên báo cáo tuần) */
  try{
    var sh = shWeekly(), t = tkfTask_(sh, { no:tkfS_(r.No), expect:tkfS_(r.Task) });
    if(t){ var line = '[Duyệt nội dung ' + Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'dd/MM') + '] ' + (ok ? 'Đã duyệt' : 'Cần chỉnh sửa: ' + cm) + ' · ' + me.pic;
      sh.getRange(t.row, 9).setValue((t.result ? t.result + '\n' : '') + line); }
  }catch(e){}
  var who = tkfS_(r.Requester), nm = tkfS_(r.Task);
  var html = tkfLetter_({ dear:who,
    lead: ok ? '<b>' + tkfH_(me.pic) + '</b> ' + mstC_('đã duyệt', 'good') + ' nội dung của công việc <b>' + tkfH_(nm) + '</b>.'
             : '<b>' + tkfH_(me.pic) + '</b> ' + mstC_('yêu cầu chỉnh sửa', 'warn') + ' nội dung của công việc <b>' + tkfH_(nm) + '</b>.',
    h1:'KẾT QUẢ DUYỆT',
    rows:[['Công việc', tkfH_(tkfS_(r.No) + ' · ' + nm)], ['Người duyệt', tkfH_(me.pic)]].concat(tkfS_(r.Link) ? [['File / bài', tkfFileA_(r.Link)]] : [])
      .concat(cm ? [['Nhận xét', tkfH_(cm).replace(/\n/g, '<br>')]] : []),
    h2:'VIỆC CẦN LÀM',
    items:[ok ? 'Tiếp tục bước sau của công việc (đăng bài / in ấn…) và cập nhật trạng thái.' : 'Chỉnh sửa theo nhận xét, rồi bấm <b>Xin duyệt nội dung</b> lại trên Report Hub.',
           mstA_('Mở công việc ' + tkfS_(r.No), tkfTaskUrl_(r.No))] });
  return { ok:true, req:tkfApvOut_(r),
           _after:function(){
             tkfMail_([who], [me.pic], '[MMH Report Hub] ' + (ok ? 'Đã duyệt' : 'Cần chỉnh sửa') + ' nội dung: ' + nm, html, me.pic);
             tkfNotify_(who, ok ? 'review' : 'return', (ok ? 'Đã duyệt nội dung: ' : 'Cần chỉnh sửa: ') + nm, cm, tkfTaskUrl_(r.No), me.pic, tkfS_(r.ID));
           } };
}

/* ───────── danh sách cho app (1 lệnh) ───────── */
function tkfBoard_(user, p){
  var me = tkfMe_(user, p, false), cut = Utilities.formatDate(new Date(Date.now() - 45 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var dir = tkfIsDir_(me.pic);
  var recent = function(r){ var a = r.At instanceof Date ? Utilities.formatDate(r.At, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : tkfS_(r.At).slice(0, 10); return tkfS_(r.Status) === 'Pending' || a >= cut; };
  var D = tkfRows_(TKF.DL_SHEET, TKF.DL_HDR).rows.filter(recent).map(tkfDlOut_);
  var A = tkfRows_(TKF.APV_SHEET, TKF.APV_HDR).rows.filter(recent).map(tkfApvOut_);
  var mine = function(x){ return tkfSame_(x.by, me.pic) || tkfSame_(x.pic, me.pic); };
  var todo = function(x){ return x.status === 'Pending' && (tkfSame_(x.approver, me.pic) || (dir && tkfSame_(x.approver, TKF.DIRECTOR))); };
  /* trạng thái mới nhất của từng task (chip trên dòng task) — chỉ số + trạng thái, không lộ lý do */
  var last = {}; A.forEach(function(x){ var k = x.no + '|' + x.task; if(!last[k] || last[k].round <= x.round) last[k] = x; });
  return { ok:true, src:SOURCE, me:me.pic, dir:dir, dueOn:tkfDueOn_(),
           dl:{ mine:D.filter(mine), todo:D.filter(todo), pend:D.filter(function(x){ return x.status === 'Pending'; }).map(function(x){ return { id:x.id, no:x.no, task:x.task, newDue:x.newDue, approver:x.approver, by:x.by }; }) },
           apv:{ mine:A.filter(mine), todo:A.filter(todo), last:Object.keys(last).map(function(k){ var x = last[k]; return { id:x.id, no:x.no, task:x.task, status:x.status, approver:x.approver, round:x.round, at:x.decidedAt || x.at }; }) },
           approver:TKF.CONTENT_APPROVER };
}

/* ───────── ③ DỮ LIỆU EMAIL QUÁ HẠN / TUẦN (khoá) ───────── */
function tkfOpen_(st){ return !/complet|cancel/i.test(tkfS_(st)); }
function tkfData_(p){
  if(tkfS_(p.key) !== tkfKey_()) return { ok:false, code:'KEY', error:'Sai khoá.' };
  var today = tkfToday_(), cut = Utilities.formatDate(new Date(Date.now() - 21 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var keys = (tkfS_(p.fresh) === '1' && typeof readWeeklyFresh_ === 'function') ? readWeeklyFresh_() : readWeekly(), items = [], stale = [];
  /* 04/12/2026: việc đồng bộ / do app Sự kiện MKT tạo (dấu H: · vMeta eventhub · Kết quả "App Sự kiện MKT · ") KHÔNG phải deadline thật
     ⇒ không vào email quá hạn, sổ _DEADLINE_MISS, trừ điểm KBI */
  var sync = function(x){ var v = tkfS_(x.vSrc), m = x.vMeta || {};
    return /^trip|^visit|^E:|^H:|^O:|^V/.test(v) || (m && /eventhub|eventpost/.test(tkfS_(m.s))) || /^App Sự kiện MKT · /.test(tkfS_(x.result)); };
  keys.forEach(function(k){
    var subs = (k.subs || []).filter(function(s){ return s && s.no && s.no !== k.no; });
    var push = function(x, isKey){
      if(sync(x)) return;
      var due = tkfS_(x.revised || x.planned).slice(0, 10), st = tkfS_(x.status) || 'To Do';
      var open = tkfOpen_(st);
      if(!open && !(due >= cut || tkfS_(x.actual) >= cut)) return;
      if(open && !due) return;
      items.push({ no:x.no, n:tkfS_(isKey ? x.keyTask : (x.subTask || x.name)), k:tkfS_(k.keyTask), kp:tkfS_(k.pic), pic:tkfS_(x.pic), st:st, pct:+x.progress || 0,
                   s:tkfS_(x.start).slice(0, 10), d:due, pl:tkfS_(x.planned).slice(0, 10), key:!!isKey, t:tkfS_(x.type || k.type) });
    };
    if(!subs.length) push(k, true);                                     /* key chưa có sub ⇒ chính key là việc */
    else {
      /* 03/12/2026: mọi sub-task (trừ huỷ) đã Completed mà ô trạng thái key trên sheet vẫn chưa xong (sửa thẳng sheet / rollup chưa chạy)
         ⇒ key coi như ĐÃ XONG — không báo quá hạn; lượt 7:00 (log=1) ghi lại trạng thái key bằng syncKeyRollup */
      var live = subs.filter(function(s){ return !/cancel/i.test(tkfS_(s.status)); });
      var kk = k;
      if(live.length && tkfOpen_(k.status) && live.every(function(s){ return /complet/i.test(tkfS_(s.status)); })){
        kk = {}; for(var f in k) kk[f] = k[f]; kk.status = 'Completed'; stale.push(tkfS_(k.no));
      }
      push(kk, true); subs.forEach(function(s){ push(s, false); });
    }
  });
  if(stale.length && tkfS_(p.log) === '1' && typeof syncKeyRollup === 'function'){
    try{ var shw = shWeekly(); stale.forEach(function(no){ try{ syncKeyRollup(shw, no); }catch(e){} }); }catch(e){}
  }
  var od = items.filter(function(x){ return tkfOpen_(x.st) && x.d && x.d < today; });
  if(tkfS_(p.log) === '1') try{ tkfMissLog_(od, today); }catch(e){}
  var people = {}; if(typeof USER_MAP === 'object') for(var e in USER_MAP){ var u = USER_MAP[e]; people[u.pic] = { email:e, level:u.level || '', dept:u.dept || '', team:u.team || '', title:u.title || '' }; }
  var pend = []; try{ pend = tkfPend_().map(tkfDlOut_); }catch(e){}
  var out = { ok:true, src:SOURCE, label:tkfSrcLb_(), today:today, people:people, items:items, pendDl:pend, keyDone:stale };
  try{ out.miss = tkfMissSum_(); }catch(e){}
  return out;
}
function tkfMissLog_(od, today){
  var M = tkfRows_(TKF.MISS_SHEET, TKF.MISS_HDR), idx = {};
  M.rows.forEach(function(r){ idx[tkfS_(r.Key)] = r; });
  var add = [];
  od.forEach(function(x){
    var key = x.no + '|' + x.n + '|' + x.d, late = Math.round((new Date(today) - new Date(x.d)) / 864e5);
    var r = idx[key];
    if(r) M.sh.getRange(r._row, 8, 1, 2).setValues([[today, late]]);
    else add.push([key, today, x.no, x.n, x.k, x.pic, x.d, today, late, '']);
  });
  if(add.length){ var r0 = M.sh.getLastRow() + 1; M.sh.getRange(r0, 3, add.length, 1).setNumberFormat('@'); M.sh.getRange(r0, 1, add.length, add[0].length).setValues(add); }
}
/* thống kê deadline bị miss theo PIC (từ sổ _DEADLINE_MISS): tổng FY + 30 ngày + đang quá hạn */
function tkfMissSum_(){
  var M = tkfRows_(TKF.MISS_SHEET, TKF.MISS_HDR).rows, by = {}, d30 = Utilities.formatDate(new Date(Date.now() - 30 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var now = new Date(), y = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy'), m = +Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'M');
  var fy0 = (m >= 9 ? y : y - 1) + '-09-01';
  M.forEach(function(r){
    var pic = tkfS_(r.PIC), first = tkfIso_(r['First seen']); if(!pic) return;
    var b = by[pic] || (by[pic] = { pic:pic, fy:0, d30:0, days:0 });
    if(first >= fy0){ b.fy++; b.days += +r['Days late'] || 0; }
    if(first >= d30) b.d30++;
  });
  return Object.keys(by).map(function(k){ return by[k]; });
}
function tkfMiss_(p){ return { ok:true, src:SOURCE, miss:tkfMissSum_() }; }

/* ───────── vá ô % bị định dạng ngày (khoá) ───────── */
function tkfHeal_(p){
  if(tkfS_(p.key) !== tkfKey_()) return { ok:false, code:'KEY', error:'Sai khoá.' };
  var sh = shWeekly(), last = sh.getLastRow(), first = (typeof WEEKLY_DATA_ROW === 'number') ? WEEKLY_DATA_ROW : 5;
  if(last < first) return { ok:true, rows:[] };
  var V = sh.getRange(first, 2, last - first + 1, 14).getValues(), bad = [];
  for(var i = 0; i < V.length; i++){
    var o = V[i][13]; if(!(o instanceof Date)) continue;
    bad.push({ row:first + i, no:normNo(V[i][0]), name:tkfS_(V[i][5] || V[i][4]).slice(0, 60), status:tkfS_(V[i][12]) });
  }
  if(tkfS_(p.op) === 'run'){
    var lock = LockService.getScriptLock(); lock.waitLock(25000);
    try{
      bad.forEach(function(b){
        var c = sh.getRange(b.row, 15); c.setNumberFormat('0%');
        c.setValue(/complet/i.test(b.status) ? 1 : /progress/i.test(b.status) ? 0.25 : 0);
      });
      SpreadsheetApp.flush();
    } finally { lock.releaseLock(); }
    if(bad.length) try{ touchVersion(); }catch(e){}
  }
  return { ok:true, src:SOURCE, op:tkfS_(p.op) || 'dry', n:bad.length, rows:bad.slice(0, 200) };
}
