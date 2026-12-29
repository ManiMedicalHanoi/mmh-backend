/* ═══════════════════════════════════════════════════════════════════════════
 * MMH_Meeting.gs — v1.1 (29/12/2026, Giám đốc yêu cầu) — GIỐNG HỆT ở marketing · backoffice · crm-dental · crm-surgical · crm-eyeless (sửa 1 nơi chép sang nơi khác)
 * HỌP ĐỊNH KỲ (Meeting 1 giữa tháng · Meeting 2 cuối tháng của từng nhóm, MMH Monthly Meeting đầu tháng) vào BÁO CÁO TUẦN của MỌI người tham dự.
 *   · Dữ liệu do Training Hub ghi (RH_Meeting.gs, sheet RH_Meetings của Training Master) — ở đây CHỈ ĐỌC, không chép vào sheet WEEKLY / ALL TASK.
 *   · mtgKeys_(): Key task ảo, 1 sub-task / người tham dự (cùng dạng readWeekly / stRead_) ⇒ có trong email + PDF báo cáo tuần, ngày họp tính là đã có việc (MMH_PlanGap / MMH_DayGap).
 *   · Việc cần follow sau họp (sheet RH_MeetActions, RH_MeetFollow.gs): việc của đúng người phụ trách, như việc thường (cần cập nhật kết quả, tính quá hạn).
 *     Report Hub (marketing · backoffice): mỗi việc = 1 KEY TASK riêng của người phụ trách; CRM: sub-task dưới cuộc họp (Sales chỉ có Key task cố định). Sub-task người phụ trách tự chia (cột Subs) in kèm kết quả.
 *   · Chưa có meeting note mà đã tới ngày họp ⇒ chỉ NGƯỜI GHI bị nhắc cập nhật (MMH_ReportReady.gs), người tham dự không bị chặn, không tính quá hạn.
 * Lỗi đọc ⇒ trả rỗng, báo cáo vẫn gửi. Tắt khẩn cấp: Script Property MTG_OFF = 1. Không thêm dịch vụ Google mới.
 * ═══════════════════════════════════════════════════════════════════════ */
var MTGV = { VER:'1.1', MASTER:'1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ', SHEET:'RH_Meetings', ACTS:'RH_MeetActions', SRC:'Họp định kỳ', NAME:{ MKT:'Marketing', DENTAL:'Dental Sales', SURG:'Surgical Sales', BO:'Back Office' } };
var MTGV_MEM = null;
function mtgV_(v){
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', v.getFullYear() < 1905 ? 'HH:mm' : 'yyyy-MM-dd');
  return String(v == null ? '' : v).trim();
}
/* tên Key task + sub-task — GIỐNG app hopdk/hopdk.js */
function mtgKeyName_(team, ym, n){
  var t = String(ym).slice(4) + '/' + String(ym).slice(0, 4);
  return team === 'MMH' ? 'MMH Monthly Meeting · ' + t + ' (đầu tháng)' : MTGV.NAME[team] + ' Meeting ' + n + ' · ' + t + (n === 1 ? ' (giữa tháng)' : ' (cuối tháng)');
}
function mtgSubName_(x){ return 'Meeting note ' + (x.team === 'MMH' ? 'MMH Monthly Meeting' : MTGV.NAME[x.team] + ' Meeting ' + x.n) + ' – ' + x.date.slice(8, 10) + '/' + x.date.slice(5, 7) + (x.from ? ' (' + x.from + (x.to ? '–' + x.to : '') + ')' : ''); }
function mtgSubs_(v){ try{ v = v ? JSON.parse(v) : []; return Array.isArray(v) ? v : []; }catch(e){ return []; } }
function mtgItems_(){
  if (MTGV_MEM) return MTGV_MEM;
  var out = [], c = null;
  try{ if (String(PropertiesService.getScriptProperties().getProperty('MTG_OFF') || '') === '1') return (MTGV_MEM = out); }catch(e){}
  try{ c = CacheService.getScriptCache(); var hit = c.get('mtgv3'); if (hit) return (MTGV_MEM = JSON.parse(hit)); }catch(e){}
  try{
    var ss = SpreadsheetApp.openById(MTGV.MASTER), sh = ss.getSheetByName(MTGV.SHEET), last = sh ? sh.getLastRow() : 0;
    if (last > 1) sh.getRange(2, 1, last - 1, 15).getValues().forEach(function(r){
      var s = /^(MKT|DENTAL|SURG|BO|MMH)\|(20\d{4})\|([012])$/.exec(mtgV_(r[1])), d = mtgV_(r[4]).slice(0, 10); if (!s || mtgV_(r[14]) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      out.push({ id:mtgV_(r[0]), team:s[1], ym:s[2], n:+s[3], date:d, from:mtgV_(r[5]), to:mtgV_(r[6]), by:mtgV_(r[7]), pics:mtgV_(r[8]).split(/\s*,\s*/).filter(String), note:mtgV_(r[9]), acts:[] });
    });
    var sa = out.length ? ss.getSheetByName(MTGV.ACTS) : null, la = sa ? sa.getLastRow() : 0, by = {}; out.forEach(function(x){ by[x.id] = x; });
    if (la > 1) sa.getRange(2, 1, la - 1, Math.min(20, sa.getMaxColumns())).getValues().forEach(function(r){
      var x = by[mtgV_(r[1])], st = mtgV_(r[9]); if (!x || !/^(open|plan|done)$/.test(st)) return;
      x.acts.push({ pic:mtgV_(r[3]), work:mtgV_(r[5]), task:mtgV_(r[6]), start:mtgV_(r[7]).slice(0, 10), due:mtgV_(r[8]).slice(0, 10), st:st, pct:+r[10] || 0, res:mtgV_(r[11]), subs:mtgSubs_(r[19]) });
    });
    try{ if (c) c.put('mtgv3', JSON.stringify(out), 60); }catch(e){}
  }catch(e){ try{ console.warn('[mtgItems_] ' + e); }catch(_){} }
  return (MTGV_MEM = out);
}
function mtgKeys_(){
  var today = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
  var own = typeof stRead_ !== 'function', out = [];   /* own = Report Hub: việc sau họp là Key task riêng */
  try{ mtgItems_().forEach(function(x){
    var nm = mtgSubName_(x), done = !!x.note, key = mtgKeyName_(x.team, x.ym, x.n), all = x.pics.slice(), lo = function(s){ return String(s || '').trim().toLowerCase(); };
    if (x.by && !all.some(function(p){ return lo(p) === lo(x.by); })) all.push(x.by);
    var k = { no:'M', row:0, keyTask:key, name:key, subTask:'', type:'Meeting', pic:x.by, result:'', start:x.date, planned:x.date, revised:'', actual:done ? x.date : '', status:done ? 'Completed' : 'To Do', progress:done ? 100 : 0, vSrc:'meet', __src:MTGV.SRC };
    var acts = [];
    k.subs = all.map(function(p){
      var me = lo(p) === lo(x.by), st = done || (!me && x.date < today) ? 'Completed' : 'To Do';
      return { no:'M', row:0, parentNo:'M', name:nm, subTask:nm, type:'Meeting', pic:p, start:x.date, planned:x.date, revised:'', actual:st === 'Completed' ? x.date : '', status:st, progress:st === 'Completed' ? 100 : 0,
        result:done ? x.note : me ? '' : 'Meeting note: ' + x.by + ' sẽ cập nhật.', vSrc:me ? '' : 'meet', __noOd:!me, __src:MTGV.SRC };
    });
    (x.acts || []).forEach(function(a){
      var list = a.res ? (a.subs || []).map(function(z){ return '- ' + z.n + (a.st === 'done' || z.s ? ': xong' : z.d ? ' (hạn ' + z.d.slice(8, 10) + '/' + z.d.slice(5, 7) + ')' : ''); }) : [];
      var s = { no:'M', row:0, parentNo:'M', name:a.task, subTask:a.task, type:'Meeting', pic:a.pic, start:x.date, planned:a.due, revised:'', actual:'', status:a.st === 'done' ? 'Completed' : a.pct ? 'In Progress' : 'To Do', progress:a.st === 'done' ? 100 : a.pct,
        result:[a.res].concat(list).filter(String).join('\n'), vSrc:a.st === 'done' ? 'meet' : '', __noOd:false, __src:MTGV.SRC };
      if (!own) return k.subs.push(s);
      acts.push({ no:'M', row:0, keyTask:a.task, name:a.task, subTask:'', type:key, pic:a.pic, result:'', start:x.date, planned:a.due, revised:'', actual:'', status:s.status, progress:s.progress, vSrc:'meet', __src:MTGV.SRC, subs:[s] });
    });
    out.push(k); acts.forEach(function(z){ out.push(z); });
  }); return out; }catch(e){ return []; }
}
/* CRM: khối Công việc khác của email / PDF ({cur, next} do app gửi) — thêm cuộc họp của PIC trong khoảng ngày (app cũ chưa có thì vẫn đủ, app mới đã gửi kèm thì không trùng) */
function mtgOther_(list, pic, from, to){
  list = (list || []).slice(); var lo = function(s){ return String(s || '').trim().toLowerCase(); }, have = {}; list.forEach(function(g){ have[lo(g.keyTask)] = 1; });
  mtgKeys_().forEach(function(k){
    if (have[lo(k.keyTask)]) return; var s = k.subs.filter(function(x){ return lo(x.pic) === lo(pic) && x.start >= from && x.start <= to; }); if (!s.length) return;
    list.push({ no:'', type:k.type, keyTask:k.keyTask, pic:k.pic, status:s[0].status, progress:s[0].progress, result:'', subs:s });
  });
  return list;
}
