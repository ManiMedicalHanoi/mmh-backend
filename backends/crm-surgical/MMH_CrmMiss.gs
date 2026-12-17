/* ════════════════════════════════════════════════════════════════════════════════════════
   MMH_CrmMiss.gs — v1.1 (17/12/2026; v1.0 11/12/2026, người dùng yêu cầu) · GIỐNG HỆT NHAU ở crm-dental · crm-surgical · crm-eyeless
   VIỆC CRM CHƯA CẬP NHẬT (QUÁ HẠN) ⇒ email 7:00 + trừ điểm KBI, cùng luật Report Hub (MMH_TaskFlow.gs ▸ tkfData_):
     · action tkfData (khoá = 8 ký tự cuối ID file CRM) — cùng dạng dữ liệu với 3 backend Report Hub ⇒ Training Hub RH_TaskKick.gs
       đọc chung (email cảnh báo 7:00 cho từng PIC, email tổng hợp Giám đốc, tổng hợp tuần HOD).
     · Việc CRM = ① lượt trên tab 6. WEEKLY REPORT (đi địa bàn, gọi điện, tin nhắn…): hạn = Finish date (trống ⇒ Start date),
       còn mở = trạng thái không phải Completed / Cancel / Stop, bỏ account TBD; ② sub-task Công việc khác (sheet ALL TASK):
       hạn = Revised (trống ⇒ Planned Deadline). Key task cố định của ALL TASK (4 key / tháng) không tính.
       Chỉ xét hạn từ đầu năm tài chính hiện tại (CM.FY0) — dòng cũ hơn không vào email / sổ miss.
       v1.1 (17/12/2026, người dùng yêu cầu): việc CHƯA XONG có hạn trước CM.DUE_FROM (15/12/2026 = ngày luật bắt đầu áp dụng)
       KHÔNG tính (không vào email 7:00, sổ miss, KBI). Script Property CM_DUE_FROM để đổi. App CRM V402 cùng mốc.
     · log=1 (lượt 7:00 của Training Hub) ⇒ sổ ẨN _DEADLINE_MISS của chính file CRM (cùng cột với Report Hub) ⇒ kpi KpiDeadlineKbi.gs
       trừ 1 điểm KBI / dòng việc / tháng (từ ngày KDK.CRM_FROM).
   Không ghi gì ngoài sổ _DEADLINE_MISS. Chế độ TEST / hộp cát không đụng tới (đọc file thật, bỏ dòng PIC "TEST").
   ════════════════════════════════════════════════════════════════════════════════════════ */
var CM = {
  VER: '1.1',
  DUE_FROM: '2026-12-15',
  MISS_SHEET: '_DEADLINE_MISS',
  MISS_HDR: ['Key','First seen','No','Task','Key task','PIC','Due','Last seen','Days late','Done at'],
  DONE_RE: /complet|cancel|stop|h[uủ]y|d[uừ]ng/i,
  RECENT: 21
};
function cmS_(v){ return v == null ? '' : String(v).trim(); }
function cmToday_(){ return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'); }
function cmIso_(v){
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var s = cmS_(v), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}
function cmDueFrom_(){ try { var v = cmIso_(PropertiesService.getScriptProperties().getProperty('CM_DUE_FROM')); if (v) return v; } catch (e) {} return CM.DUE_FROM; }
function cmFy0_(today){ var y = +today.slice(0, 4), m = +today.slice(5, 7); return (m >= 9 ? y : y - 1) + '-09-01'; }
function cmKey_(){ try { return String(ssReal_().getId()).slice(-8); } catch (e) { return ''; } }
function cmLabel_(){ var t = ''; try { t = String(TEAM() || ''); } catch (e) {} return 'CRM ' + (t ? t.charAt(0).toUpperCase() + t.slice(1) : ''); }
function cmSrc_(){ var t = ''; try { t = String(TEAM() || ''); } catch (e) {} return 'crm-' + (t || 'crm'); }

/* danh sách việc CRM (mở + xong trong 21 ngày) theo dạng tkfData của Report Hub */
function cmItems_(today){
  var fy0 = cmFy0_(today), due0 = cmDueFrom_(), cut = Utilities.formatDate(new Date(Date.now() - CM.RECENT * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd'), items = [];
  /* ① tab 6 — lượt đi địa bàn / gọi điện / tin nhắn… */
  readTab('weekly').forEach(function(r){
    var pic = cmS_(r.pic), acc = cmS_(r.account);
    if (!pic || !acc || /^tbd/i.test(acc) || /^test/i.test(pic)) return;
    var s = cmIso_(r.start) || cmS_(d2s(r.start)).slice(0, 10), d = cmIso_(r.finish) || cmS_(d2s(r.finish)).slice(0, 10) || s;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < fy0) return;
    var st = cmS_(r.status) || 'Not Started', open = !CM.DONE_RE.test(st);
    if (!open && d < cut) return;
    if (open && d < due0) return;                                      /* v1.1: việc cũ trước ngày áp dụng luật */
    var ta = cmS_(r.typeAction) || cmS_(r.typeTask) || 'Task', a = parseCheckName(acc);
    items.push({ no:'W' + (cmS_(r.no) || r._row || ''), n:ta + ' · ' + (a.name || acc), k:'Việc khách hàng (CRM)', kp:'', pic:pic, st:st,
                 pct:open ? 0 : 100, s:s, d:d, pl:d, key:false, t:'crm', w:1, acc:a.name || acc, row:r._row || 0 });
  });
  /* ② Công việc khác (ALL TASK) — chỉ sub-task */
  if (typeof stRead_ === 'function') {
    try {
      _ST = null;
      stRead_().keys.forEach(function(k){
        (k.subs || []).forEach(function(x){
          var pic = cmS_(x.pic) || cmS_(k.pic); if (!pic || /^test/i.test(pic)) return;
          var d = cmS_(x.revised || x.planned).slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < fy0) return;
          var st = cmS_(x.status) || 'To Do', open = !/complet|cancel/i.test(st);
          if (!open && !(d >= cut || cmS_(x.actual) >= cut)) return;
          if (open && d < due0) return;
          items.push({ no:'A' + x.no, n:cmS_(x.subTask || x.name), k:cmS_(k.keyTask), kp:cmS_(k.pic), pic:pic, st:st, pct:+x.progress || 0,
                       s:cmS_(x.start).slice(0, 10), d:d, pl:cmS_(x.planned).slice(0, 10), key:false, t:'crm-other' });
        });
      });
    } catch (e) {}
  }
  return items;
}
function cmMissSheet_(){
  var book = ssReal_(), sh = book.getSheetByName(CM.MISS_SHEET);
  if (!sh) {
    sh = book.insertSheet(CM.MISS_SHEET);
    sh.getRange(1, 1, 1, CM.MISS_HDR.length).setValues([CM.MISS_HDR]).setFontWeight('bold');
    sh.getRange(1, CM.MISS_HDR.length + 1).setValue('Không trừ KBI (lý do)').setFontWeight('bold');
    try { sh.hideSheet(); } catch (e) {}
  }
  return sh;
}
function cmMissLog_(od, today){
  var sh = cmMissSheet_(), last = sh.getLastRow(), idx = {}, add = [];
  if (last >= 2) sh.getRange(2, 1, last - 1, 1).getValues().forEach(function(r, i){ var k = cmS_(r[0]); if (k) idx[k] = i + 2; });
  od.forEach(function(x){
    var key = x.no + '|' + x.n + '|' + x.d, late = Math.round((new Date(today) - new Date(x.d)) / 864e5);
    if (idx[key]) sh.getRange(idx[key], 8, 1, 2).setValues([[today, late]]);
    else add.push([key, today, x.no, x.n, x.k, x.pic, x.d, today, late, '']);
  });
  if (add.length) { var r0 = sh.getLastRow() + 1; sh.getRange(r0, 3, add.length, 1).setNumberFormat('@'); sh.getRange(r0, 1, add.length, add[0].length).setValues(add); }
  return add.length;
}
function cmMissSum_(){
  var sh = ssReal_().getSheetByName(CM.MISS_SHEET); if (!sh || sh.getLastRow() < 2) return [];
  var V = sh.getRange(2, 1, sh.getLastRow() - 1, CM.MISS_HDR.length).getValues(), by = {};
  var today = cmToday_(), fy0 = cmFy0_(today), d30 = Utilities.formatDate(new Date(Date.now() - 30 * 864e5), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  V.forEach(function(r){
    var pic = cmS_(r[5]), first = cmIso_(r[1]); if (!pic) return;
    var b = by[pic] || (by[pic] = { pic:pic, fy:0, d30:0, days:0 });
    if (first >= fy0) { b.fy++; b.days += +r[8] || 0; }
    if (first >= d30) b.d30++;
  });
  return Object.keys(by).map(function(k){ return by[k]; });
}

/* action tkfData — khoá = 8 ký tự cuối ID file CRM; log=1 ⇒ ghi sổ _DEADLINE_MISS */
function cmData_(p){
  if (cmS_(p.key) !== cmKey_()) return { ok:false, code:'KEY', error:'Sai khoá.' };
  var today = cmToday_(), items = cmItems_(today);
  var od = items.filter(function(x){ return !CM.DONE_RE.test(x.st) && x.d && x.d < today; });
  var out = { ok:true, src:cmSrc_(), label:cmLabel_(), crm:1, ver:CM.VER, dueFrom:cmDueFrom_(), today:today, items:items, people:{}, pendDl:[] };
  if (cmS_(p.log) === '1') { try { out.logged = cmMissLog_(od, today); } catch (e) { out.logErr = String(e.message || e); } }
  if (typeof USER_MAP === 'object') for (var e in USER_MAP) { var u = USER_MAP[e]; out.people[u.pic] = { email:e, level:u.level || '', dept:u.dept || '', team:u.team || '', title:u.title || '' }; }
  try { out.miss = cmMissSum_(); } catch (e2) {}
  if (cmS_(p.brief) === '1') { out.n = items.length; out.od = od.length; out.items = od.slice(0, 40); }
  return out;
}
