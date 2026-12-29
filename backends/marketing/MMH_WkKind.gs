/* ════════════════════════════════════════════════════════════════════
   ⭐ 29/12/2026 · MMH_WkKind.gs v1.0 — LOẠI CỦA TỪNG VIỆC CON (cột cuối sheet WEEKLY)
   GIỐNG HỆT ở marketing / backoffice (sửa 1 nơi ⇒ chép sang nơi kia).
   Giao diện mới của Report Hub vẽ biểu tượng theo LOẠI VIỆC do người tạo chọn, chọn rồi thì giữ nguyên dù sửa tên việc.
   · Cột Type (E) của dòng việc con vẫn để trống như cũ (báo cáo, danh sách chọn, bộ lọc không đổi) ⇒ loại việc con nằm ở cột RIÊNG
     "Loại việc con", cột TRỐNG đầu tiên sau cột cuối đang dùng (≥ cột Y), tạo ở LẦN GHI ĐẦU TIÊN, tìm lại theo tiêu đề (Script Property WKK_COL).
   · Giá trị = tên loại bằng chữ ("Thiết kế", "Đơn hàng"…), sửa thẳng trên Sheet cũng được. Trống ⇒ app tự đoán theo tên việc.
   · App gửi `wk` cùng addKey / addSub / updateKey / updateSub ⇒ wkkAfter_; readWeeklyRaw / readRowObj ⇒ wkkAttach_ gắn `wk`.
   ════════════════════════════════════════════════════════════════════ */
var WKK = { VER: '1.0', HEAD: 'Loại việc con', MIN_COL: 25, PROP: 'WKK_COL', RE: /^loại việc con/i,
            ACTIONS: { addKey: 1, addSub: 1, updateKey: 1, updateSub: 1 } };

function wkkNorm_(v){ return v === null || v === undefined || typeof v === 'object' ? '' : String(v).replace(/^[=+\-@']+/, '').replace(/\s+/g, ' ').trim().slice(0, 60); }
/* cột loại việc con: tìm theo tiêu đề (create ⇒ tạo khi chưa có) */
function wkkCol_(sh, create){
  if (!sh) return 0;
  var hr = (typeof WEEKLY_HEADER_ROW !== 'undefined') ? WEEKLY_HEADER_ROW : 5;
  var pr = PropertiesService.getScriptProperties(), c = +(pr.getProperty(WKK.PROP) || 0), lc = sh.getLastColumn();
  function isHead(v){ return WKK.RE.test(String(v || '').trim()); }
  if (!c && !create) return 0;                                      /* chưa ai dùng ⇒ không đọc thêm gì */
  if (c && c <= lc){ try { if (isHead(sh.getRange(hr, c).getValue())) return c; } catch(e){} }
  if (lc >= WKK.MIN_COL){
    var hs = sh.getRange(hr, 1, 1, lc).getValues()[0];
    for (var i = hs.length - 1; i >= WKK.MIN_COL - 1; i--) if (isHead(hs[i])){ pr.setProperty(WKK.PROP, String(i + 1)); return i + 1; }
  }
  if (!create) return 0;
  c = Math.max(lc + 1, WKK.MIN_COL);
  if (sh.getMaxColumns() < c) sh.insertColumnsAfter(sh.getMaxColumns(), c - sh.getMaxColumns());
  var h = sh.getRange(hr, c);
  h.setValue(WKK.HEAD).setFontWeight('bold').setWrap(true)
   .setNote('Loại của việc con, dùng để chọn biểu tượng trên Report Hub. Để trống thì app tự nhận theo tên việc.');
  try { sh.getRange(hr, c - 1).copyFormatToRange(sh, c, c, hr, hr); h.setValue(WKK.HEAD); } catch(e){}
  try { sh.setColumnWidth(c, 150); } catch(e){}
  pr.setProperty(WKK.PROP, String(c));
  return c;
}
/* gắn wk vào danh sách key (kèm subs) theo số dòng */
function wkkAttach_(sh, keys){
  if (!sh || !keys || !keys.length) return;
  var c = wkkCol_(sh, false); if (!c) return;
  var rows = [];
  keys.forEach(function(k){ if (k && k.row) rows.push(k); (k && k.subs || []).forEach(function(s){ if (s && s.row) rows.push(s); }); });
  if (!rows.length) return;
  var lo = rows[0].row, hi = rows[0].row;
  rows.forEach(function(o){ if (o.row < lo) lo = o.row; if (o.row > hi) hi = o.row; });
  var V = sh.getRange(lo, c, hi - lo + 1, 1).getValues();
  rows.forEach(function(o){ var t = wkkNorm_(V[o.row - lo][0]); if (t) o.wk = t; });
}
/* sau lệnh ghi (đang giữ khoá): có tham số wk ⇒ ghi ô loại của dòng vừa thêm / sửa */
function wkkAfter_(action, p, out){
  if (!WKK.ACTIONS[action] || !out || !out.ok) return;
  var u = p.updates; if (typeof u === 'string'){ try { u = JSON.parse(u); } catch(e){ u = null; } }
  var has = Object.prototype.hasOwnProperty.call(p, 'wk') || (u && Object.prototype.hasOwnProperty.call(u, 'wk'));
  if (!has) return;
  var wk = wkkNorm_((u && u.wk !== undefined) ? u.wk : p.wk);
  var sh = shWeekly(); if (!sh) return;
  var row = +out.row || 0;
  if (!row){ try { row = resolveRow(sh, p); } catch(e){ row = 0; } }
  if (!row) return;
  var c = wkkCol_(sh, !!wk); if (!c) return;
  sh.getRange(row, c).setNumberFormat('@').setValue(wk);
  out.wk = wk;
  if (out.task) out.task.wk = wk;
}
/* chuyển việc con sang Key task khác: chép loại sang dòng mới */
function wkkCopy_(sh, from, to){
  var c = wkkCol_(sh, false); if (!c) return;
  var v = wkkNorm_(sh.getRange(from, c).getValue()); if (v) sh.getRange(to, c).setNumberFormat('@').setValue(v);
}
/* chẩn đoán (chỉ đọc): ?action=wkkDiag&key=<8 ký tự cuối SS_ID> ⇒ cột đang dùng + số việc theo loại */
function wkkDiag_(p){
  if (String(p.key || '') !== String(SS_ID).slice(-8)) return { ok:false, error:'key' };
  var sh = shWeekly(), c = wkkCol_(sh, false), n = 0, by = {};
  if (c && sh.getLastRow() >= WEEKLY_DATA_ROW){
    sh.getRange(WEEKLY_DATA_ROW, c, sh.getLastRow() - WEEKLY_DATA_ROW + 1, 1).getValues().forEach(function(r){ var t = wkkNorm_(r[0]); if (t){ n++; by[t] = (by[t] || 0) + 1; } });
  }
  return { ok:true, ver:WKK.VER, col:c, lastCol:sh.getLastColumn(), n:n, by:by };
}
