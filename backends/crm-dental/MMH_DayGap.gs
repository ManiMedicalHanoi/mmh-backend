/* ═══════════════════════════════════════════════════════════════════════
 *  MMH_DayGap.gs v1.5 (23/12/2026, người dùng yêu cầu) — GIỐNG HỆT ở crm-dental · crm-surgical · crm-eyeless (sửa 1 nơi chép sang nơi kia)
 *  BÁO CÁO TUẦN CỦA SALES: MỖI NGÀY LÀM VIỆC phải có ít nhất 1 task — không được để trống ngày.
 *   · Ngày làm việc = lịch MMH Việt Nam (RPL_CAL của MMH_ReportLog.gs: T2–T6 trừ ngày nghỉ, thứ 7 đi làm theo lịch, CN nghỉ).
 *   · Xét tuần báo cáo (from → to app gửi) + tuần sau (kế hoạch, +7 ngày).
 *   · 1 ngày có task khi có ÍT NHẤT 1 trong:
 *       – lượt ở Báo cáo tuần (tab 6, mọi loại việc) của PIC, không phải account TBD, không Cancel — mọi ngày Start → Finish (≤ 7 ngày);
 *       – sub-task Công việc khác (ALL TASK) của PIC, không Cancel — ngày bắt đầu → hạn (≤ 7 ngày; dài hơn ⇒ chỉ ngày bắt đầu + ngày hạn);
 *       – buổi Thuyết trình sản phẩm (tab 7) của PIC;
 *       – chuyến công tác của PIC (file Business Trip, trừ bị từ chối) — mọi ngày của chuyến;
 *       – NGHỈ PHÉP của PIC (MMH_Leave.gs, v1.2 — 25/12/2026) — mọi ngày nghỉ;
 *       – họp định kỳ của nhóm / công ty (MMH_Meeting.gs, v1.4 — 26/12/2026) — ngày họp.
 *   · Thiếu ⇒ sendWeeklyReport (option team / pic / download — tải PDF cũng chặn, v1.4 27/12/2026) trả { ok:false, code:'DAY_GAPS', cur, next } — KHÔNG gửi.
 *     App CRM đọc trước bằng action dayGaps {pic, from, to, week=1} (chỉ đọc; phiên tk hoặc key = 8 ký tự cuối ID Sheet).
 *   · Bật theo nhóm DG.TEAMS: 1 = tuần này + tuần sau (Dental · Surgical) · 'next' = chỉ kế hoạch tuần sau (Eyeless, v1.3 — 26/12/2026). Tắt khẩn cấp: Script Property DG_OFF = 1. Đổi tuần bắt đầu áp dụng: DG_FROM (yyyy-mm-dd, thứ Hai).
 *  v1.1 (23/12/2026): kiểm 1 lần ~8–16 giây ⇒ app hỏi dayGaps thấy đủ ngày thì nhớ 5 phút (CacheService dgok|PIC|tuần) ⇒ sendWeeklyReport ngay sau đó không kiểm lại (dgGate_).
 *  v1.5 (31/12/2026, người dùng chốt: "chỉ cần có task là được, không nhất thiết phải đi địa bàn"): Key task tự đặt CHƯA CÓ sub-task cũng tính là 1 task
 *    (4 Key task cố định theo tháng của MMH_SalesTasks.gs chỉ là nhóm chứa việc ⇒ không tính). App bỏ luôn chốt "phải có kế hoạch đi địa bàn / TBD tuần sau" (CRM v43.1).
 *  Không dùng dịch vụ Google mới (SpreadsheetApp / PropertiesService đã có) ⇒ không phải cấp quyền lại.
 * ═══════════════════════════════════════════════════════════════════════ */
var DG = { VER:'1.5', TEAMS:{ dental:1, surgical:1, eyeless:'next' }, SPAN:7, FROM:'2026-12-21' };
var DG_DOW = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

function dgS_(v){ return v == null ? '' : String(v).trim(); }
function dgProp_(k){ try{ return dgS_(PropertiesService.getScriptProperties().getProperty(k)); }catch(e){ return ''; } }
function dgOn_(){
  var t = ''; try{ t = String(TEAM() || '').toLowerCase(); }catch(e){}
  return !!DG.TEAMS[t] && dgProp_('DG_OFF') !== '1';
}
function dgNextOnly_(){ try{ return DG.TEAMS[String(TEAM() || '').toLowerCase()] === 'next'; }catch(e){ return false; } }
function dgFrom_(){ var f = dgProp_('DG_FROM'); return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : DG.FROM; }
function dgIso_(v){
  if(!v) return '';
  if(Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var s = dgS_(v), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if(m) return m[1] + '-' + m[2] + '-' + m[3];
  m = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/.exec(s);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}
function dgDate_(iso){ var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; }
function dgAdd_(iso, n){ var d = dgDate_(iso); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function dgDays_(a, b){ var out = []; for(var d = a, i = 0; d <= b && i < 60; d = dgAdd_(d, 1), i++) out.push(d); return out; }
function dgSame_(a, b){ return dgS_(a).toLowerCase() === dgS_(b).toLowerCase(); }
function dgWork_(iso){
  if(typeof rplWork_ === 'function') return rplWork_(iso, 'VN');
  var w = dgDate_(iso).getDay(); return w >= 1 && w <= 5;
}
function dgLabel_(iso){ var d = dgDate_(iso); return DG_DOW[d.getDay()] + ' ' + iso.slice(8, 10) + '/' + iso.slice(5, 7); }

/* ngày (from → to) của PIC đã có task */
function dgCover_(pic, from, to, all){
  var have = {};
  var mark = function(a, b, src){
    a = dgIso_(a); b = dgIso_(b) || a; if(!a) return; if(b < a) b = a;
    var list = dgDays_(a, b); if(list.length > DG.SPAN) list = [a, b];
    list.forEach(function(d){ if(d >= from && d <= to) (have[d] = have[d] || {})[src] = (have[d][src] || 0) + 1; });
  };
  try{
    (all || readTab('weekly')).forEach(function(r){
      if(!dgSame_(r.pic, pic)) return;
      var acc = dgS_(r.account).split('/')[0];
      if(/^tbd\b/i.test(acc) || /cancel|h[uủ]y/i.test(dgS_(r.status))) return;
      mark(r.start, r.finish, 'w');
    });
  }catch(e){}
  try{
    if(typeof stRead_ === 'function') (stRead_().keys || []).concat(typeof mtgKeys_ === 'function' ? mtgKeys_() : []).forEach(function(k){
      (k.subs || []).forEach(function(s){
        if(!dgSame_(s.pic || k.pic, pic) || /cancel|h[uủ]y/i.test(dgS_(s.status))) return;
        mark(s.start || s.planned, s.revised || s.planned || s.start, 'o');
      });
      if(!(k.subs || []).length && dgSame_(k.pic, pic) && !/cancel|h[uủ]y/i.test(dgS_(k.status)) && !(typeof stFixedOf_ === 'function' && stFixedOf_(k.keyTask)))
        mark(k.start || k.planned, k.revised || k.planned || k.start, 'o');   /* v1.5 */
    });
  }catch(e){}
  try{
    readTab('present').forEach(function(r){ if(dgSame_(r.pic, pic)) mark(r.day, r.day, 'p'); });
  }catch(e){}
  try{
    if(typeof tfTrips === 'function'){
      var tr = tfTrips({ pic:pic }, { pics:[pic] }) || {};
      (tr.trips || []).forEach(function(t){
        if(!dgSame_(t.pic, pic) || /reject|t[ừu] ch[ốo]i/i.test(dgS_(t.approval))) return;
        mark(t.start, t.planned || t.start, 't');
      });
    }
  }catch(e){}
  try{   /* v1.2 — nghỉ phép: ngày nghỉ = đã có kế hoạch */
    if(typeof lvDays_ === 'function'){ var lv = lvDays_(pic, from, to); for(var d in lv) (have[d] = have[d] || {}).l = 1; }
  }catch(e){}
  return have;
}
/* ngày làm việc (from → to) chưa có task */
function dgGaps_(pic, from, to, all){
  from = dgIso_(from); to = dgIso_(to); if(!from || !to) return [];
  var have = dgCover_(pic, from, to, all);
  return dgDays_(from, to).filter(function(d){ return dgWork_(d) && !have[d]; });
}
/* tuần báo cáo + tuần sau — chỉ áp dụng từ tuần bắt đầu dgFrom_() */
function dgCheck_(pic, thisFrom, thisTo, all){
  var f = dgIso_(thisFrom), t = dgIso_(thisTo), out = { cur:[], next:[], n:0, from:f, to:t };
  if(!f || !t || !pic) return out;
  var nf = dgAdd_(f, 7), nt = dgAdd_(t, 7), start = dgFrom_();
  all = all || readTab('weekly');
  if(f >= start && !dgNextOnly_()) out.cur = dgGaps_(pic, f, t, all);
  if(nf >= start) out.next = dgGaps_(pic, nf, nt, all);
  out.n = out.cur.length + out.next.length; out.nextFrom = nf; out.nextTo = nt;
  return out;
}
function dgOkKey_(pic, from){ return 'dgok|' + dgS_(pic).toLowerCase() + '|' + dgIso_(from); }
/* dùng ở sendWeeklyReport: vừa kiểm đủ ngày (≤ 5 phút) ⇒ không kiểm lại */
function dgGate_(pic, thisFrom, thisTo, all){
  try{ if(CacheService.getScriptCache().get(dgOkKey_(pic, thisFrom))) return { cur:[], next:[], n:0, cached:true }; }catch(e){}
  return dgCheck_(pic, thisFrom, thisTo, all);
}
/* 27/12/2026 — chốt chung cho gửi chính thức + tải PDF: null = được, không thì { ok:false, code, cur, next, upd, error } */
function dgBlock_(pic, thisFrom, thisTo, all){
  if(!dgOn_()) return null;
  var g = dgGate_(pic, thisFrom, thisTo, all);
  return rrJoin_(g.n ? { ok:false, code:'DAY_GAPS', pic:pic, cur:g.cur, next:g.next, error:dgMsg_(g) } : null, dgReady_(pic, thisFrom, thisTo, all), pic, false);
}
function dgMsg_(r){
  var L = function(a){ return a.map(dgLabel_).join(', '); };
  var parts = [];
  if(r.cur && r.cur.length) parts.push(L(r.cur) + ' (tuần này)');
  if(r.next && r.next.length) parts.push(L(r.next) + ' (tuần sau)');
  return 'Vui lòng nhập kế hoạch công việc cho các ngày: ' + parts.join(' · ') + '. Mỗi ngày làm việc chỉ cần có 1 task, không bắt buộc đi địa bàn (công việc khác, gọi điện, nhắn tin, thuyết trình, công tác đều được tính); ngày nghỉ thì đánh dấu Nghỉ phép.';
}
/* ⭐ v1.3 (26/12/2026) — MMH_ReportReady.gs: việc của tuần này (tab 6 trừ TBD + Công việc khác) chưa cập nhật kết quả / tiến độ */
function dgReady_(pic, from, to, all){
  if(typeof rrCheck_ !== 'function') return [];
  var it = [], f = dgIso_(from), t = dgIso_(to);
  (all || readTab('weekly')).forEach(function(r){
    if(!dgSame_(r.pic, pic)) return; var acc = dgS_(r.account).split('/')[0], a = dgIso_(r.start), b = dgIso_(r.finish) || a;
    if(!a || /^tbd\b/i.test(acc) || a > t || b < f) return;
    it.push({ k:'visit', no:r.no, row:r._row, name:acc, key:dgS_(r.typeAction) || dgS_(r.typeTask), start:a, end:b, status:r.status, result:r.result });
  });
  try{ if(typeof stRead_ === 'function') (stRead_().keys || []).concat(typeof mtgKeys_ === 'function' ? mtgKeys_() : []).forEach(function(k){ (k.subs || []).forEach(function(s){
    if(!dgSame_(s.pic || k.pic, pic) || s.vSrc) return; var a = dgIso_(s.start) || dgIso_(s.planned), b = dgIso_(s.revised || s.planned) || a, done = /complet/i.test(dgS_(s.status)), ac = dgIso_(s.actual);
    if(!a || a > t || (b < f && done && !(ac >= f && ac <= t))) return;
    it.push({ k:'task', no:s.no, row:s.row, name:s.subTask, key:k.keyTask, start:a, end:b, status:s.status, progress:s.progress, result:s.result });
  }); }); }catch(e){}
  return rrCheck_(it, f, function(){
    var L = {}; readActivity(3000).forEach(function(x){ var d = x.time.slice(0, 10); if(d < f || !/^(add|update)$/.test(x.action)) return;
      if(x.tab === 'alltask'){ if(rrLogOk_(x.action, x.detail, d)) L[rrNm_(x.target)] = 1; } else if(x.tab === 'weekly') L['v|' + rrNm_(x.target.split('/')[0])] = 1; }); return L;
  });
}
/* chỉ số đếm: ?action=dayGaps&diag=1&key=…&from= */
function dgDiag_(p){
  var all = readTab('weekly'), o = { ok:true, pics:0, blocked:0, gapDays:0, st:0, res:0, pct:0, old:0 }, f = dgIso_(p.from), t = dgAdd_(f, 6);
  for(var e in USER_MAP){ if(USER_MAP[e].team !== reportTeamName_()) continue; var g = dgCheck_(USER_MAP[e].pic, f, t, all), L = dgReady_(USER_MAP[e].pic, f, t, all);
    o.pics++; if(g.n || L.length) o.blocked++; o.gapDays += g.n; L.forEach(function(x){ o[x.why]++; }); }
  return o;
}
/* action dayGaps — chỉ đọc. week=1 ⇒ tuần báo cáo + tuần sau; không ⇒ đúng khoảng from → to */
function dgApi_(user, p){
  var keyOk = false;
  try{ keyOk = dgS_(p.key) && dgS_(p.key) === String(ssReal_().getId()).slice(-8); }catch(e){}
  var who = null;
  if(!keyOk){
    who = (typeof tfWho_ === 'function') ? tfWho_(p) : null;
    if(!who || who.err) return { ok:false, code:'AUTH', error:(who && who.err) || 'Cần đăng nhập bằng email công ty.' };
  }
  if(keyOk && dgS_(p.diag) === '1') return dgDiag_(p);
  var pic = dgS_(p.pic) || (who && who.pic) || (user && user.pic) || '';
  if(!pic) return { ok:false, error:'Thiếu PIC' };
  var on = dgOn_(), out = { ok:true, v:DG.VER, on:on, pic:pic, from:dgFrom_() };
  if(!on && !keyOk) { out.cur = []; out.next = []; out.n = 0; return out; }
  if(dgS_(p.week) === '1'){
    var r = dgCheck_(pic, p.from, p.to);
    out.cur = r.cur; out.next = r.next; out.n = r.n; out.nextFrom = r.nextFrom; out.nextTo = r.nextTo;
    var up = dgReady_(pic, p.from, p.to); if(up.length){ out.upd = up.slice(0, RR.MAX); out.nu = up.length; }
    if(r.n) out.message = dgMsg_(r);
    else try{ CacheService.getScriptCache().put(dgOkKey_(pic, p.from), '1', 300); }catch(e){}
  } else {
    out.gaps = dgGaps_(pic, p.from, p.to);
  }
  return out;
}
