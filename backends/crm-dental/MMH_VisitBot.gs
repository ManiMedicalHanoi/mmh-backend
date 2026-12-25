/* ════════════════════════════════════════════════════════════════════
   MMH_VisitBot.gs v1.0 (11/12/2026, người dùng yêu cầu) — GIỐNG HỆT ở crm-surgical + crm-dental.
   Dữ liệu CHỈ ĐỌC cho bot tổng hợp đi địa bàn tuần / tháng (phiên Claude, tools/visit/*): action vbData {key = 8 ký tự cuối ID Sheet CRM}
     na  = mọi case Mở mới & SKU mới (bỏ nhật ký dài)
     fa  = Follow up by Account (chỉ crm-surgical: doanh số ước tính theo bệnh viện × mã) + rev = faRevSum_ (4 tầng doanh số theo PIC)
     opp = cơ hội thầu / mua sắm bản mới nhất (crm-dental, MMH_Opp.gs)
   Không ghi gì. Không trả SĐT / email của khách hàng (chỉ email công ty của nhân sự nhận bản tổng hợp — v1.1).
   v1.1 (11/12/2026): BẢN TỔNG HỢP ĐI ĐỊA BÀN trên trang KPI của app CRM + bot tự gửi 16:00 thứ Bảy (tools/visit/bot.py):
     vbSave {key, rows:[…]} (POST JSON, khoá file) — bot ghi / thay 1 dòng / (loại kỳ · từ · đến · nhóm · PIC) ở sheet "Nhật ký tổng hợp đi địa bàn"
       (Drive "MMH CRM · Tổng hợp đi địa bàn", Script Property VB_LOG để đổi file).
     vbList {tk} (phiên email) — bản tổng hợp của nhóm này: PIC chỉ thấy bản của mình (bỏ phần "Việc quản lý nên làm"),
       người nhận email (Gửi tới / CC) · Admin · Giám đốc · HOD thấy cả nhóm.
   v1.2 (23/12/2026): BÁO CÁO HOẠT ĐỘNG NGÀY (tools/visit/daily.py, sáng hôm sau) — vbData {at=1, from, to} trả thêm `at` = sub-task Công việc khác (ALL TASK)
     có ngày bắt đầu / hạn / hoàn thành trong khoảng; dòng nhật ký Loại kỳ "ngày" KHÔNG vào vbList mặc định (tránh đẩy bản tuần / tháng ra khỏi 80 dòng) — vbList {kind:'ngày'} mới trả.
   v1.3 (25/12/2026): vbData trả thêm `lv` = nghỉ phép (MMH_Leave.gs) 60 ngày trước → về sau: pic · from · to (KHÔNG trả ghi chú / lý do nghỉ).
   ════════════════════════════════════════════════════════════════════ */
var VB = { VER:'1.3', LOG:'18ZTx1c3HYv_5KNRcMVAroevP7zw9abNXSPFAfFZ6rbU',
  HEAD:['Thời điểm tạo','Loại kỳ','Từ','Đến','Nhóm','PIC','Gửi tới','CC','Tiêu đề','Kết luận','Doanh số Mở mới FY68 (USD)','Google Doc','Trạng thái','Nội dung (JSON)'],
  MGR_RE:/quản lý nên|việc quản lý|cho quản lý|manager/i, MAX:80 };
function vbS_(v){ return v == null ? '' : String(v).trim(); }
function vbLogSheet_(){
  var id = ''; try{ id = PropertiesService.getScriptProperties().getProperty('VB_LOG') || ''; }catch(e){}
  var sh = SpreadsheetApp.openById(id || VB.LOG).getSheets()[0];
  if(sh.getLastRow() < 1) sh.getRange(1, 1, 1, VB.HEAD.length).setValues([VB.HEAD]).setFontWeight('bold');
  return sh;
}
function vbHead_(sh){ var lc = Math.max(VB.HEAD.length, sh.getLastColumn()), h = sh.getRange(1, 1, 1, lc).getValues()[0].map(vbS_), ix = {};
  VB.HEAD.forEach(function(n){ ix[n] = h.indexOf(n); }); return ix; }
function vbRoute_(action, p){
  if(action === 'vbData') return vbData_(p);
  if(action === 'vbSave') return vbSave_(p);
  if(action === 'vbList') return vbList_(p);
  return { ok:false, error:'Unknown action: ' + action };
}
/* bot ghi bản tổng hợp (thay dòng cùng loại kỳ · từ · đến · nhóm · PIC) */
function vbSave_(p){
  if(vbS_(p && p.key) !== String(ssReal_().getId()).slice(-8)) return { ok:false, code:'AUTH', error:'Cần khoá file.' };
  if(vbS_(p.op) === 'keys'){                                         /* bot hỏi kỳ nào đã gửi (chống gửi trùng) */
    var shk = vbLogSheet_(), ixk = vbHead_(shk), lk = shk.getLastRow(), outk = [];
    if(lk >= 2) shk.getRange(2, 1, lk - 1, Math.max(VB.HEAD.length, shk.getLastColumn())).getDisplayValues().forEach(function(r){
      outk.push([r[ixk['Loại kỳ']], r[ixk['Từ']], r[ixk['Đến']], r[ixk['Nhóm']], r[ixk['PIC']]].join('|') + '\t' + r[ixk['Trạng thái']]); });
    return { ok:true, keys:outk };
  }
  var rows = p.rows || []; if(typeof rows === 'string') try{ rows = JSON.parse(rows); }catch(e){ rows = []; }
  if(!rows.length) return { ok:false, error:'Thiếu rows' };
  var lock = LockService.getScriptLock(); if(!lock.tryLock(20000)) return { ok:false, code:'BUSY', error:'Máy chủ bận' };
  try{
    var sh = vbLogSheet_(), ix = vbHead_(sh), last = sh.getLastRow(), lc = Math.max(VB.HEAD.length, sh.getLastColumn());
    var V = last >= 2 ? sh.getRange(2, 1, last - 1, lc).getValues() : [], at = {}, done = [];
    var k = function(r){ return [r[ix['Loại kỳ']], r[ix['Từ']], r[ix['Đến']], r[ix['Nhóm']], r[ix['PIC']]].map(function(x){
      return Object.prototype.toString.call(x) === '[object Date]' ? Utilities.formatDate(x, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : vbS_(x); }).join('|'); };
    V.forEach(function(r, i){ at[k(r)] = i + 2; });
    rows.forEach(function(o){
      var r = new Array(lc).fill('');
      VB.HEAD.forEach(function(n){ if(ix[n] >= 0 && o[n] != null) r[ix[n]] = typeof o[n] === 'object' ? JSON.stringify(o[n]) : String(o[n]); });
      if(ix['Nội dung (JSON)'] >= 0 && String(r[ix['Nội dung (JSON)']]).length > 49000) r[ix['Nội dung (JSON)']] = String(r[ix['Nội dung (JSON)']]).slice(0, 49000);
      var row = at[k(r)] || sh.getLastRow() + 1;
      sh.getRange(row, 1, 1, lc).setNumberFormat('@').setValues([r]);
      at[k(r)] = row; done.push(row);
    });
    try{ CacheService.getScriptCache().removeAll(['vbl2_' + String(TEAM()), 'vbl2_' + String(TEAM()) + '_d']); }catch(e){}
    return { ok:true, rows:done };
  } finally { lock.releaseLock(); }
}
/* app CRM ▸ trang KPI: bản tổng hợp đi địa bàn theo quyền xem */
function vbList_(p){
  var me = (typeof tfWho_ === 'function') ? tfWho_(p) : { err:'no auth' };
  if(!me || me.err) return { ok:false, code:'AUTH', error:(me && me.err) || 'Cần đăng nhập bằng email công ty.' };
  var team = String(TEAM()), c = CacheService.getScriptCache(), raw = null, day = vbS_(p.kind) === 'ngày', ck = 'vbl2_' + team + (day ? '_d' : '');
  try{ raw = c.get(ck); }catch(e){}
  var all;
  if(raw) all = JSON.parse(raw);
  else {
    var sh = vbLogSheet_(), ix = vbHead_(sh), last = sh.getLastRow(); all = [];
    if(last >= 2){
      var lc = Math.max(VB.HEAD.length, sh.getLastColumn());
      sh.getRange(2, 1, last - 1, lc).getDisplayValues().forEach(function(r){
        if(vbS_(r[ix['Nhóm']]) !== team || (vbS_(r[ix['Loại kỳ']]) === 'ngày') !== day) return;
        var j = {}; try{ j = JSON.parse(r[ix['Nội dung (JSON)']] || '{}'); }catch(e){}
        all.push({ at:r[ix['Thời điểm tạo']], kind:r[ix['Loại kỳ']], from:r[ix['Từ']], to:r[ix['Đến']], pic:r[ix['PIC']], toName:r[ix['Gửi tới']], cc:r[ix['CC']],
          subject:r[ix['Tiêu đề']], status:r[ix['Trạng thái']], doc:r[ix['Google Doc']], rev:r[ix['Doanh số Mở mới FY68 (USD)']],
          lead:j.lead || r[ix['Kết luận']], stats:j.stats || [], sections:j.sections || [] });
      });
    }
    all.sort(function(a, b){ return a.to < b.to ? 1 : a.to > b.to ? -1 : (a.pic < b.pic ? -1 : 1); });
    all = all.slice(0, VB.MAX);
    try{ var js = JSON.stringify(all); if(js.length < 95000) c.put(ck, js, 600); }catch(e){}
  }
  var low = function(s){ return vbS_(s).toLowerCase(); }, pic = low(me.pic);
  var boss = !!me.admin || /director|hod/.test(String(me.level || ''));
  var items = [];
  all.forEach(function(x){
    var rcpt = (vbS_(x.toName) + ',' + vbS_(x.cc)).split(/\s*,\s*/).map(low);
    var own = low(x.pic) === pic, mgr = boss || rcpt.indexOf(pic) >= 0;
    if(!own && !mgr) return;
    var y = JSON.parse(JSON.stringify(x));
    if(!mgr) y.sections = (y.sections || []).filter(function(s){ return !VB.MGR_RE.test(vbS_(s.title)); });
    y.mine = own; items.push(y);
  });
  return { ok:true, v:VB.VER, team:team, me:me.pic, boss:boss, items:items };
}
function vbData_(p){
  if(String((p && p.key) || '') !== String(ssReal_().getId()).slice(-8)) return { ok:false, code:'AUTH', error:'Cần khoá file.' };
  var out = { ok:true, v:VB.VER, team:(typeof TEAM === 'function' ? TEAM() : ''), people:{} };
  /* v1.1: email người nhận bản tổng hợp (đổi sang @mani.inc như mọi email hệ thống) */
  if(typeof USER_MAP === 'object') for(var em in USER_MAP){ var u = USER_MAP[em]; out.people[u.pic] = (typeof mmhAddr_ === 'function') ? mmhAddr_(em) : em; }
  try{
    out.na = naReadAll_().map(function(o){
      var x = {}; Object.keys(o).forEach(function(k){ if(/phone|email|mail/i.test(k)) return; var v = o[k];
        if(typeof v === 'string' && v.length > 600) v = v.slice(0, 600); x[k] = v; });
      return x;
    });
  }catch(e){ out.naErr = String(e && e.message || e); }
  if(typeof faRead_ === 'function' && typeof faSheet_ === 'function'){
    try{
      out.fa = faRead_(faSheet_()).map(faDerive_).map(function(r){
        return { pic:r.pic, kenh:r.kenh, grp:r.grp, npp:r.npp, hosp:r.hosp, prov:r.prov, tbmt:r.tbmt, kind:r.kind, type:r.type, code:r.code, qty:r.qty, dur:r.dur,
          start:r.start, end:r.end, price:r.price, n:r.n, qtyFy:r.qtyFy, valFy:r.valFy, inFc:r.inFc, stage:r.stage, prog:r.prog, chance:r.chance,
          brand:r.brand, note:String(r.note || '').slice(0, 200), due:r.due, others:r.others, at:r.at, by:r.by };
      });
      if(typeof faRevSum_ === 'function') out.rev = faRevSum_(p);
    }catch(e){ out.faErr = String(e && e.message || e); }
  }
  /* v1.2: sub-task Công việc khác (ALL TASK) có ngày trong khoảng from → to — báo cáo hoạt động ngày */
  if(vbS_(p.at) === '1' && typeof stRead_ === 'function'){
    try{
      var f0 = vbS_(p.from), t0 = vbS_(p.to); out.at = [];
      (stRead_().keys || []).forEach(function(k){ (k.subs || []).forEach(function(s){
        var ds = [s.start, s.planned, s.revised, s.actual].filter(function(x){ return !!x; });
        if(f0 && t0 && !ds.some(function(x){ return x >= f0 && x <= t0; })) return;
        out.at.push({ pic:s.pic || k.pic, key:k.keyTask, sub:s.subTask, start:s.start, due:s.revised || s.planned, actual:s.actual,
          status:s.status, prog:s.progress, result:vbS_(s.result).slice(0, 300) });
      }); });
    }catch(e){ out.atErr = String(e && e.message || e); }
  }
  /* v1.3: nghỉ phép — bot không coi ngày nghỉ là ngày không có hoạt động / kế hoạch */
  if(typeof lvRows_ === 'function'){
    try{ var m0 = dgAdd_(lvToday_(), -60); out.lv = lvRows_().filter(function(x){ return x.to >= m0; }).map(function(x){ return { pic:x.pic, from:x.from, to:x.to }; }); }
    catch(e){ out.lvErr = String(e && e.message || e); }
  }
  if(typeof oppRows_ === 'function'){
    try{ out.opp = oppLatest_(oppRows_()).filter(function(r){ return !r.del; }).map(function(r){ delete r.rid; delete r.del; return r; }); }
    catch(e){ out.oppErr = String(e && e.message || e); }
  }
  return out;
}
