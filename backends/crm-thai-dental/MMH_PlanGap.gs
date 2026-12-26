/* ═══════════════════════════════════════════════════════════════════════
 *  MMH_PlanGap.gs v1.0 (26/12/2026, người dùng yêu cầu) — GIỐNG HỆT ở marketing · backoffice · management · crm-thai · crm-thai-dental (sửa 1 nơi chép sang nơi khác)
 *  BÁO CÁO TUẦN: KẾ HOẠCH TUẦN SAU phải có việc cho MỌI NGÀY LÀM VIỆC, thiếu ngày nào ⇒ không gửi + báo rõ ngày đó.
 *  (Sales Dental / Surgical / Eyeless VN dùng MMH_DayGap.gs cùng luật; Dental + Surgical xét thêm cả tuần này.)
 *   · Ngày làm việc = lịch MMH (RPL_CAL của MMH_ReportLog.gs): cal 'VN' | 'TH'; ngày nghỉ lễ không tính.
 *   · Việc = {pic, start, end, status}: việc kéo dài ≤ 7 ngày tính mọi ngày; dài hơn chỉ tính ngày bắt đầu + ngày hạn; việc đã huỷ không tính.
 *   · Ngày nghỉ: thêm 1 việc tên "Nghỉ phép" / "Leave" vào ngày đó.
 *   · Thiếu ⇒ { ok:false, code:'DAY_GAPS', cur:[], next:[ngày…], error } (cùng dạng MMH_DayGap.gs).
 *  Áp dụng cho kế hoạch từ tuần PG.FROM (Script Property PG_FROM). Tắt khẩn cấp: Script Property PG_OFF = 1. Không thêm dịch vụ Google mới.
 * ═══════════════════════════════════════════════════════════════════════ */
var PG = { VER:'1.0', FROM:'2026-12-28', SPAN:7 };
function pgProp_(k){ try{ return String(PropertiesService.getScriptProperties().getProperty(k) || '').trim(); }catch(e){ return ''; } }
function pgIso_(v){
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var s = String(v).trim(), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/.exec(s); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
function pgD_(iso){ return new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), 12); }
function pgAdd_(iso, n){ var d = pgD_(iso); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function pgDays_(a, b){ var out = []; for (var d = a, i = 0; d <= b && i < 60; d = pgAdd_(d, 1), i++) out.push(d); return out; }
function pgLabel_(iso, en){
  var w = pgD_(iso).getDay(), dm = iso.slice(8, 10) + '/' + iso.slice(5, 7);
  return (en ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'])[w] + ' ' + dm;
}
/* ngày làm việc (from → to) mà PIC chưa có việc */
function pgMissing_(items, pic, from, to, cal){
  var have = {}, me = String(pic || '').trim().toLowerCase();
  (items || []).forEach(function(x){
    if (String(x.pic || '').trim().toLowerCase() !== me || /cancel|h[uủ]y|reject|từ chối/i.test(String(x.status || ''))) return;
    var a = pgIso_(x.start) || pgIso_(x.end), b = pgIso_(x.end) || a; if (!a) return; if (b < a) b = a;
    var far = pgAdd_(a, PG.SPAN - 1) < b;
    (far ? [a, b] : pgDays_(a, b)).forEach(function(d){ have[d] = 1; });
  });
  return pgDays_(from, to).filter(function(d){ return rplWork_(d, cal) && !have[d]; });
}
/* dùng khi gửi báo cáo tuần (thisFrom = thứ Hai): null = đủ ngày / không áp dụng */
function pgGate_(items, pic, thisFrom, cal){
  var f = pgIso_(thisFrom); if (!f || !pic || pgProp_('PG_OFF') === '1') return null;
  var nf = pgAdd_(f, 7), nt = pgAdd_(f, 13), st = pgProp_('PG_FROM'); if (nf < (/^\d{4}-\d{2}-\d{2}$/.test(st) ? st : PG.FROM)) return null;
  var g = pgMissing_(items, pic, nf, nt, cal); if (!g.length) return null;
  var en = cal === 'TH', days = g.map(function(d){ return pgLabel_(d, en); }).join(', ');
  return { ok:false, code:'DAY_GAPS', pic:pic, cur:[], next:g, nextFrom:nf, nextTo:nt,
    error: en ? 'Your report cannot be sent yet: next week has no plan for ' + days + '. Every working day needs at least 1 task. For a day off, add a task named "Leave".'
              : 'Chưa gửi được báo cáo: kế hoạch tuần sau còn trống ' + days + '. Mỗi ngày làm việc cần ít nhất 1 việc; ngày nghỉ thì thêm việc tên "Nghỉ phép".' };
}
