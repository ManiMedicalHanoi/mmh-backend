/* ═══════════════════════════════════════════════════════════════════════
 *  MMH_ReportReady.gs v1.2 (26/12/2026, Giám đốc yêu cầu) — GIỐNG HỆT ở marketing · backoffice · management · 5 CRM (sửa 1 nơi chép sang nơi khác)
 *  BÁO CÁO TUẦN: MỌI VIỆC CỦA TUẦN NÀY phải được cập nhật kết quả + tiến độ, còn việc chưa cập nhật ⇒ không gửi, liệt kê từng việc.
 *  Việc = { k:'task' | 'visit', no, row, name, key, pic, start, end, status, progress (0–100), result, src }. Bỏ qua: việc huỷ / dừng, việc bắt đầu sau hôm nay, "Nghỉ phép" / "Leave".
 *   · task : res = chưa có kết quả · pct = đã tới hạn mà còn To Do, 0% · old = làm dở từ tuần trước mà tuần này chưa GHI THÊM KẾT QUẢ
 *     (v1.1: đủ khi nhật ký có lần đổi kết quả trong tuần — chi tiết kết thúc bằng "kết quả" — hoặc trong ô kết quả có ghi chú "[Cập nhật dd/mm] …" / "[Update dd/mm] …" ngày trong tuần, kể cả gõ thẳng trên Sheet)
 *   · visit: st = đã qua ngày mà chưa Completed / Cancel / Stop · res = chưa có kết quả · old = theo dõi tiếp từ tuần trước mà tuần này chưa cập nhật
 *  v1.2 (31/12/2026): câu nhắc kiểu "Điền: số khách, link file…" KHÔNG phải kết quả ⇒ bỏ khi kiểm và khi in báo cáo (rrHint_, MMH_ReportFmt.gs ▸ rfmtRich_); ô chỉ có câu nhắc = chưa có kết quả ⇒ không gửi được.
 *  Không đọc được nhật ký ⇒ bỏ luật old (không chặn oan). Tắt khẩn cấp: Script Property RR_OFF = 1. Không thêm dịch vụ Google mới.
 * ═══════════════════════════════════════════════════════════════════════ */
var RR = { VER:'1.2', NEWLOG:'2026-12-28', LEAVE:/^\s*(nghỉ (phép|lễ|bù)|leave|day off|annual leave)/i, MAX:60 };
var RR_WHY = { res:['chưa có kết quả', 'no result'], pct:['chưa cập nhật tiến độ', 'progress not updated'], old:['chưa ghi kết quả tuần này', 'no result for this week'], st:['chưa cập nhật trạng thái', 'status not updated'] };
function rrOn_(){ try{ return String(PropertiesService.getScriptProperties().getProperty('RR_OFF') || '') !== '1'; }catch(e){ return true; } }
function rrToday_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function rrNm_(s){ return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
function rrD_(v){
  if (!v) return ''; if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var s = String(v).trim(), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
  m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/.exec(s); return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
/* ghi chú "[Cập nhật 26/12] nội dung": bỏ ghi chú trống khi so kết quả cũ / mới */
var RR_STAMP = /\[(?:Cập nhật|Update)\s+(\d{1,2})\/(\d{1,2})(?:\/\d{4})?\][ \t:]*([^\[]*)/gi;
/* câu nhắc người làm cần ghi gì (cả dòng bắt đầu bằng "Điền:" / "Điền hằng tuần:") */
var RR_HINT = /^[ \t]*Điền(?: hằng (?:ngày|tuần|tháng))?[ \t]*:.*$/gim;
function rrHint_(s){ s = String(s == null ? '' : s); var n = s.normalize('NFC'), t = n.replace(RR_HINT, ''); return t === n ? s : t.replace(/\n{3,}/g, '\n\n').trim(); }
function rrPlain_(s){ return rrHint_(s).replace(RR_STAMP, function(m, d, n, t){ return t.trim() ? m : ''; }).replace(/\s+/g, ' ').trim(); }
function rrChanged_(a, b){ var x = rrPlain_(b); return !!x && x !== rrPlain_(a); }
function rrStamped_(res, since, today){
  var ok = false;
  String(res || '').replace(RR_STAMP, function(m, d, n, t){
    var md = '-' + ('0' + n).slice(-2) + '-' + ('0' + d).slice(-2), iso = today.slice(0, 4) + md; if (iso > today) iso = (+today.slice(0, 4) - 1) + md;
    if (iso >= since && t.trim().length >= 3) ok = true; return m;
  });
  return ok;
}
/* dòng nhật ký có tính là đã ghi thêm kết quả? trước RR.NEWLOG nhật ký chưa ghi riêng "kết quả" ⇒ mọi lần cập nhật việc đều tính */
function rrLogOk_(type, detail, day){ return type === 'add' || /kết quả\s*$/.test(String(detail || '')) || day < RR.NEWLOG; }
/* logOf(src) ⇒ { <tên việc>:1 } các việc có cập nhật từ `since` tới nay; null = không đọc được */
function rrWhy_(x, since, today, logOf){
  var st = String(x.status || ''), a = rrD_(x.start), b = rrD_(x.end) || a, done = /complet|done|hoàn thành/i.test(st), res = rrHint_(x.result).trim();
  if (/cancel|stop|h[uủ]y|dừng/i.test(st) || RR.LEAVE.test(String(x.name || '')) || (a && a > today)) return '';
  if (x.k === 'visit' && !done && b && b <= today) return 'st';
  if (!res) return 'res';
  if (done) return '';
  if (x.k !== 'visit' && b && b <= today && !(+x.progress > 0) && !/progress|review|đang/i.test(st)) return 'pct';
  if (a && a < since && !rrStamped_(res, since, today)){ var L = logOf ? logOf(x.src) : null; if (L && !L[(x.k === 'visit' ? 'v|' : '') + rrNm_(x.name)]) return 'old'; }
  return '';
}
function rrCheck_(items, since, logOf){
  var out = [], c = {}; if (!rrOn_()) return out;
  var lg = function(s){ s = s || ''; if (!(s in c)){ try{ c[s] = logOf ? logOf(s) : null; }catch(e){ c[s] = null; } } return c[s]; };
  (items || []).forEach(function(x){ var w = rrWhy_(x, since, rrToday_(), lg); if (w) out.push({ k:x.k, no:x.no, row:x.row || 0, name:String(x.name || '').slice(0, 160), key:String(x.key || '').slice(0, 120), d:rrD_(x.start) || rrD_(x.end), src:x.src || '', why:w }); });
  return out;
}
function rrMsg_(L, en){
  var t = L.slice(0, 6).map(function(x){ return '"' + x.name.slice(0, 60) + '" (' + RR_WHY[x.why][en ? 1 : 0] + ')'; }).join('; ') + (L.length > 6 ? (en ? '; and ' : '; và ') + (L.length - 6) + (en ? ' more' : ' việc khác') : '');
  return en ? 'Your report cannot be sent yet: ' + L.length + ' task(s) need an update of result and progress: ' + t + '.'
            : 'Chưa gửi được báo cáo: ' + L.length + ' việc chưa cập nhật kết quả, tiến độ: ' + t + '.';
}
/* gộp với kết quả kiểm ngày trống (gap = null | { code:'DAY_GAPS', cur, next, error… }) ⇒ null khi đủ cả hai */
function rrJoin_(gap, L, pic, en){
  if (!L.length) return gap || null;
  var o = gap || { ok:false, code:'NEED_UPDATE', pic:pic, cur:[], next:[] };
  o.upd = L.slice(0, RR.MAX); o.nu = L.length; o.error = (gap ? gap.error + ' ' : '') + rrMsg_(L, en); return o;
}
