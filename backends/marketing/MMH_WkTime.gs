/* ════════════════════════════════════════════════════════════════════
   ⭐ 07/12/2026 · MMH_WkTime.gs v1.0 — GIỜ LÀM CỦA TỪNG VIỆC (cột cuối sheet WEEKLY)
   GIỐNG HỆT ở marketing / backoffice / management (sửa 1 nơi ⇒ chép sang 2 nơi kia).
   Giám đốc yêu cầu: "add thêm 1 cột ở cuối, ai dùng thì dùng — fix theo giờ giống Google Calendar để biết hôm nay còn giờ trống nào".
   · Cột "Giờ làm (từ – đến)" = cột TRỐNG đầu tiên sau cột cuối đang dùng của sheet (≥ cột Y, không đè cột có sẵn), tạo ở LẦN GHI GIỜ ĐẦU TIÊN.
     Tìm lại theo tiêu đề ở dòng WEEKLY_HEADER_ROW (số cột nhớ ở Script Property WKT_COL, đổi chỗ / xoá cột ⇒ tự tìm lại).
   · Giá trị = chữ "HH:mm-HH:mm" (hoặc "HH:mm" = chỉ giờ bắt đầu); trống = việc không gắn giờ (giữ như cũ).
     Người dùng gõ thẳng trên Sheet cũng nhận: "9h-10h30", "09:00 - 10:30", "9:00–11:00", ô kiểu giờ (Date).
   · App gửi `tm` cùng addKey / addSub / updateKey / updateSub ⇒ wktAfter_ (trong runWrite, đang giữ khoá) ghi ô;
     readWeeklyRaw / readRowObj ⇒ wktAttach_ gắn `tm` cho từng việc.
   ════════════════════════════════════════════════════════════════════ */
var WKT = { VER: '1.0', HEAD: 'Giờ làm (từ – đến)', MIN_COL: 25, PROP: 'WKT_COL',
            ACTIONS: { addKey: 1, addSub: 1, updateKey: 1, updateSub: 1 } };

/* "9h-10h30" / "09:00 – 10:30" / Date ⇒ "09:00-10:30"; không đọc được ⇒ '' */
function wktNorm_(v){
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())){
    try { return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'HH:mm'); } catch(e){ return ''; }
  }
  var s = String(v).trim().toLowerCase().replace(/[–—~]|đến|to/g, '-').replace(/\s+/g, '');
  var m = s.match(/^(\d{1,2})(?:[:h.](\d{2})?)?(?:-(\d{1,2})(?:[:h.](\d{2})?)?)?$/);
  if (!m) return '';
  function t(h, mi){ h = +h; mi = +(mi || 0); return (h >= 0 && h <= 23 && mi >= 0 && mi <= 59) ? ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2) : null; }
  var a = t(m[1], m[2]); if (!a) return '';
  if (!m[3]) return a;
  var b = t(m[3], m[4]); if (!b || b <= a) return a;
  return a + '-' + b;
}
/* cột giờ: tìm theo tiêu đề (create ⇒ tạo khi chưa có) */
function wktCol_(sh, create){
  if (!sh) return 0;
  var hr = (typeof WEEKLY_HEADER_ROW !== 'undefined') ? WEEKLY_HEADER_ROW : 5;
  var pr = PropertiesService.getScriptProperties(), c = +(pr.getProperty(WKT.PROP) || 0), lc = sh.getLastColumn();
  function isHead(v){ return /^giờ làm/i.test(String(v || '').trim()); }
  if (c && c <= lc){ try { if (isHead(sh.getRange(hr, c).getValue())) return c; } catch(e){} }
  if (lc >= WKT.MIN_COL){
    var hs = sh.getRange(hr, 1, 1, lc).getValues()[0];
    for (var i = hs.length - 1; i >= WKT.MIN_COL - 1; i--) if (isHead(hs[i])){ pr.setProperty(WKT.PROP, String(i + 1)); return i + 1; }
  }
  if (!create) return 0;
  c = Math.max(lc + 1, WKT.MIN_COL);
  if (sh.getMaxColumns() < c) sh.insertColumnsAfter(sh.getMaxColumns(), c - sh.getMaxColumns());
  var h = sh.getRange(hr, c);
  h.setValue(WKT.HEAD).setFontWeight('bold').setWrap(true)
   .setNote('Giờ làm của việc (Report Hub ▸ Lịch theo giờ). Gõ dạng 09:00-10:30 hoặc 9h-10h30; chỉ giờ bắt đầu: 09:00. Để trống nếu việc không gắn giờ.');
  try { sh.getRange(hr, c - 1).copyFormatToRange(sh, c, c, hr, hr); h.setValue(WKT.HEAD); } catch(e){}
  try { sh.setColumnWidth(c, 120); } catch(e){}
  pr.setProperty(WKT.PROP, String(c));
  return c;
}
/* gắn tm vào danh sách key (kèm subs) theo số dòng */
function wktAttach_(sh, keys){
  if (!sh || !keys || !keys.length) return;
  var c = wktCol_(sh, false); if (!c) return;
  var rows = [];
  keys.forEach(function(k){ if (k && k.row) rows.push(k); (k && k.subs || []).forEach(function(s){ if (s && s.row) rows.push(s); }); });
  if (!rows.length) return;
  var lo = rows[0].row, hi = rows[0].row;
  rows.forEach(function(o){ if (o.row < lo) lo = o.row; if (o.row > hi) hi = o.row; });
  var V = sh.getRange(lo, c, hi - lo + 1, 1).getValues();
  rows.forEach(function(o){ var t = wktNorm_(V[o.row - lo][0]); if (t) o.tm = t; });
}
/* sau lệnh ghi (đang giữ khoá): có tham số tm ⇒ ghi ô giờ của dòng vừa thêm / sửa */
function wktAfter_(action, p, out){
  if (!WKT.ACTIONS[action] || !out || !out.ok) return;
  var u = p.updates; if (typeof u === 'string'){ try { u = JSON.parse(u); } catch(e){ u = null; } }
  var has = Object.prototype.hasOwnProperty.call(p, 'tm') || (u && Object.prototype.hasOwnProperty.call(u, 'tm'));
  if (!has) return;
  var raw = (u && u.tm !== undefined) ? u.tm : p.tm;
  var sh = shWeekly(); if (!sh) return;
  var row = +out.row || 0;
  if (!row){ try { row = resolveRow(sh, p); } catch(e){ row = 0; } }
  if (!row) return;
  var tm = wktNorm_(raw);
  var c = wktCol_(sh, !!tm); if (!c) return;
  var cell = sh.getRange(row, c);
  cell.setNumberFormat('@').setValue(tm);
  out.tm = tm;
  if (out.task) out.task.tm = tm;
}
/* chẩn đoán (chỉ đọc): ?action=wktDiag&key=<8 ký tự cuối SS_ID> ⇒ cột giờ đang dùng + số việc có giờ */
function wktDiag_(p){
  if (String(p.key || '') !== String(SS_ID).slice(-8)) return { ok:false, error:'key' };
  var sh = shWeekly(), c = wktCol_(sh, false), n = 0, bad = 0, ex = [];
  if (c && sh.getLastRow() >= WEEKLY_DATA_ROW){
    sh.getRange(WEEKLY_DATA_ROW, c, sh.getLastRow() - WEEKLY_DATA_ROW + 1, 1).getValues().forEach(function(r){
      if (r[0] === '' || r[0] === null) return;
      var t = wktNorm_(r[0]); if (t){ n++; if (ex.length < 5) ex.push(t); } else bad++;
    });
  }
  return { ok:true, ver:WKT.VER, col:c, lastCol:sh.getLastColumn(), maxCol:sh.getMaxColumns(), withTime:n, unreadable:bad, sample:ex };
}
