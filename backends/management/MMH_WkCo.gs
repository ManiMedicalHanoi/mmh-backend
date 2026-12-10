/* ════════════════════════════════════════════════════════════════════
   ⭐ 10/12/2026 · MMH_WkCo.gs v1.0 — VIỆC CHUNG NHIỀU NGƯỜI (task họp) · cột cuối sheet WEEKLY
   GIỐNG HỆT ở marketing / backoffice / management (sửa 1 nơi ⇒ chép sang 2 nơi kia).
   Giám đốc yêu cầu: "task meeting thêm được nhiều PIC, 1 người ấn hoàn thành là ok, nhưng ai cũng nắm được là có task chung đó".
   · Việc vẫn 1 DÒNG, PIC (cột H) = người chủ trì. Cột "Người cùng tham gia" = tên PIC khác, cách dấu phẩy ("Giang, Thuong").
     Tạo ở LẦN GHI ĐẦU TIÊN (cột trống đầu tiên sau cột cuối đang dùng, ≥ cột Y), tìm lại theo tiêu đề (Script Property WCO_COL).
   · App gửi `co` cùng addKey / addSub / updateKey / updateSub ⇒ wcoAfter_ (trong runWrite, đang giữ khoá) ghi ô,
     người MỚI được thêm ⇒ 1 dòng RH_Notify (chuông "Nhắc tôi") qua tkfNotify_ (MMH_TaskFlow.gs).
     readWeeklyRaw / readRowObj ⇒ wcoAttach_ gắn `co` (mảng tên) cho từng việc ⇒ app hiện việc trên lịch của mọi người tham gia.
   · Người tham gia (không phải PIC / quản lý) được đổi TRẠNG THÁI · % · KẾT QUẢ của việc (updateSub / updateStatus /
     updateProgress / updateResult) — không đổi tên, ngày, PIC, giờ, danh sách người tham gia (wcoLimit_).
   · Email quá hạn 7:00, trừ KBI, KPI chỉ tính cho PIC (cột H) như cũ.
   ════════════════════════════════════════════════════════════════════ */
var WCO = { VER: '1.0', HEAD: 'Người cùng tham gia', MIN_COL: 25, PROP: 'WCO_COL', MAX: 20,
            ACTIONS: { addKey: 1, addSub: 1, updateKey: 1, updateSub: 1 },
            KEEP: { status: 1, progress: 1, result: 1 } };

function wcoLow_(s){ return String(s == null ? '' : s).trim().toLowerCase(); }
/* "Giang, Thuong; Viet" / mảng / JSON ⇒ ['Giang','Thuong','Viet'] (tên chuẩn theo USER_MAP nếu khớp, bỏ trùng, bỏ trống) */
function wcoNorm_(v){
  if (v === null || v === undefined) return [];
  var a = v;
  if (typeof a === 'string'){
    var t = a.trim();
    if (/^\[/.test(t)){ try { a = JSON.parse(t); } catch(e){ a = t; } }
  }
  if (!Array.isArray(a)) a = String(a).split(/[,;\n\/|]+/);
  var seen = {}, out = [];
  a.forEach(function(x){
    var n = String(x == null ? '' : x).trim(); if (!n) return;
    if (typeof USER_MAP === 'object'){ for (var e in USER_MAP){ if (wcoLow_(USER_MAP[e].pic) === wcoLow_(n)){ n = USER_MAP[e].pic; break; } } }
    var k = wcoLow_(n); if (seen[k]) return; seen[k] = 1; out.push(n);
  });
  return out.slice(0, WCO.MAX);
}
/* cột người tham gia: tìm theo tiêu đề (create ⇒ tạo khi chưa có) */
function wcoCol_(sh, create){
  if (!sh) return 0;
  var hr = (typeof WEEKLY_HEADER_ROW !== 'undefined') ? WEEKLY_HEADER_ROW : 5;
  var pr = PropertiesService.getScriptProperties(), c = +(pr.getProperty(WCO.PROP) || 0), lc = sh.getLastColumn();
  function isHead(v){ return /^người cùng tham gia/i.test(String(v || '').trim()); }
  if (c && c <= lc){ try { if (isHead(sh.getRange(hr, c).getValue())) return c; } catch(e){} }
  if (lc >= WCO.MIN_COL){
    var hs = sh.getRange(hr, 1, 1, lc).getValues()[0];
    for (var i = hs.length - 1; i >= WCO.MIN_COL - 1; i--) if (isHead(hs[i])){ pr.setProperty(WCO.PROP, String(i + 1)); return i + 1; }
  }
  if (!create) return 0;
  c = Math.max(lc + 1, WCO.MIN_COL);
  if (sh.getMaxColumns() < c) sh.insertColumnsAfter(sh.getMaxColumns(), c - sh.getMaxColumns());
  var h = sh.getRange(hr, c);
  h.setValue(WCO.HEAD).setFontWeight('bold').setWrap(true)
   .setNote('Việc chung (vd. họp): tên những người cùng tham gia, cách dấu phẩy — vd. Giang, Thuong. PIC (cột H) là người chủ trì. '
          + 'Việc hiện trên lịch Report Hub của mọi người trong danh sách; 1 người bấm Hoàn thành là xong cho cả nhóm.');
  try { sh.getRange(hr, c - 1).copyFormatToRange(sh, c, c, hr, hr); h.setValue(WCO.HEAD); } catch(e){}
  try { sh.setColumnWidth(c, 160); } catch(e){}
  pr.setProperty(WCO.PROP, String(c));
  return c;
}
function wcoGet_(sh, row){
  var c = wcoCol_(sh, false); if (!c || !row) return [];
  try { return wcoNorm_(sh.getRange(row, c).getValue()); } catch(e){ return []; }
}
/* user có tên trong danh sách người tham gia của dòng? */
function wcoIs_(sh, row, user){
  if (!user || !user.pic) return false;
  var me = wcoLow_(user.pic);
  return wcoGet_(sh, row).some(function(n){ return wcoLow_(n) === me; });
}
/* người tham gia (không phải PIC) ⇒ chỉ giữ trạng thái / % / kết quả; bỏ giờ + danh sách người tham gia */
function wcoLimit_(p, u){
  var o = {};
  Object.keys(u || {}).forEach(function(k){ if (WCO.KEEP[k] && u[k] !== undefined && u[k] !== null) o[k] = u[k]; });
  p.updates = o; p._coOnly = 1;
  delete p.tm; delete p.co;
  return o;
}
/* gắn co vào danh sách key (kèm subs) theo số dòng */
function wcoAttach_(sh, keys){
  if (!sh || !keys || !keys.length) return;
  var c = wcoCol_(sh, false); if (!c) return;
  var rows = [];
  keys.forEach(function(k){ if (k && k.row) rows.push(k); (k && k.subs || []).forEach(function(s){ if (s && s.row) rows.push(s); }); });
  if (!rows.length) return;
  var lo = rows[0].row, hi = rows[0].row;
  rows.forEach(function(o){ if (o.row < lo) lo = o.row; if (o.row > hi) hi = o.row; });
  var V = sh.getRange(lo, c, hi - lo + 1, 1).getValues();
  rows.forEach(function(o){ var a = wcoNorm_(V[o.row - lo][0]); if (a.length) o.co = a; });
}
/* sau lệnh ghi (đang giữ khoá): có tham số co ⇒ ghi ô người tham gia + báo người mới */
function wcoAfter_(action, p, out){
  if (!WCO.ACTIONS[action] || !out || !out.ok || p._coOnly) return;
  var u = p.updates; if (typeof u === 'string'){ try { u = JSON.parse(u); } catch(e){ u = null; } }
  var has = Object.prototype.hasOwnProperty.call(p, 'co') || (u && Object.prototype.hasOwnProperty.call(u, 'co'));
  if (!has) return;
  var raw = (u && u.co !== undefined) ? u.co : p.co;
  var sh = shWeekly(); if (!sh) return;
  var row = +out.row || 0;
  if (!row){ try { row = resolveRow(sh, p); } catch(e){ row = 0; } }
  if (!row) return;
  var owner = String(sh.getRange(row, (typeof weeklyPicCol === 'function') ? weeklyPicCol() : 8).getValue() || '').trim();
  var list = wcoNorm_(raw).filter(function(n){ return wcoLow_(n) !== wcoLow_(owner); });
  var c = wcoCol_(sh, list.length > 0); if (!c) return;
  var cell = sh.getRange(row, c), before = wcoNorm_(cell.getValue());
  cell.setNumberFormat('@').setValue(list.join(', '));
  out.co = list;
  if (out.task) out.task.co = list;
  /* người MỚI được thêm ⇒ chuông "Nhắc tôi" (không email) */
  var old = {}; before.forEach(function(n){ old[wcoLow_(n)] = 1; });
  var actor = String(p.actor || '').trim(), added = list.filter(function(n){ return !old[wcoLow_(n)] && wcoLow_(n) !== wcoLow_(actor); });
  if (!added.length || typeof tkfNotify_ !== 'function') return;
  try {
    var no = String(sh.getRange(row, 2).getValue() || '').trim().replace(/\.0$/, '');
    var nm = String(sh.getRange(row, 7).getValue() || sh.getRange(row, 6).getValue() || '').trim();
    var key = String(sh.getRange(row, 6).getValue() || '').trim();
    var d = sh.getRange(row, 10).getValue(), dd = (d instanceof Date) ? Utilities.formatDate(d, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy') : String(d || '');
    var tmTxt = ''; try { if (typeof wktCol_ === 'function'){ var tc = wktCol_(sh, false); if (tc) tmTxt = wktNorm_(sh.getRange(row, tc).getValue()); } } catch(e){}
    var url = (typeof tkfTaskUrl_ === 'function') ? tkfTaskUrl_(no) : '';
    var text = 'Chủ trì: ' + owner + (dd ? ' · ngày ' + dd : '') + (tmTxt ? ' · ' + tmTxt.replace('-', ' – ') : '')
             + (key && key !== nm ? ' · Key task: ' + key : '') + ' · Người tham gia: ' + list.join(', ')
             + '. Một người bấm Hoàn thành là xong cho cả nhóm.';
    added.forEach(function(n){ tkfNotify_(n, 'cotask', 'Việc chung: ' + nm, text, url, actor || owner, no); });
    out.coNotified = added;
  } catch(e){ out.coErr = String(e && e.message || e); }
}
/* chẩn đoán (chỉ đọc): ?action=wcoDiag&key=<8 ký tự cuối SS_ID> ⇒ cột đang dùng + số việc chung */
function wcoDiag_(p){
  if (String(p.key || '') !== String(SS_ID).slice(-8)) return { ok:false, error:'key' };
  var sh = shWeekly(), c = wcoCol_(sh, false), n = 0, ex = [];
  if (c && sh.getLastRow() >= WEEKLY_DATA_ROW){
    sh.getRange(WEEKLY_DATA_ROW, c, sh.getLastRow() - WEEKLY_DATA_ROW + 1, 1).getValues().forEach(function(r){
      var a = wcoNorm_(r[0]); if (!a.length) return; n++; if (ex.length < 5) ex.push(a.join(', '));
    });
  }
  return { ok:true, ver:WCO.VER, col:c, lastCol:sh.getLastColumn(), withCo:n, sample:ex };
}
