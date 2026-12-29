/* ════════════════════════════════════════════════════════════════════
   MMH_AssetOut.gs v1.0 (02/12/2026) — MANG TÀI SẢN RA KHỎI CÔNG TY từ Report Hub (người dùng yêu cầu)
   28/12/2026: app gọi backend backoffice (management đã gộp vào Back Office; bản ở management chỉ phục vụ máy còn mở app cũ) — 2 file GIỐNG HỆT.
   File gốc: "MMH Hanoi office equipment-assets Approval" (AO.SHEET_ID, tab "Equipment-assets approval", dữ liệu từ dòng 4:
     B No · C Month · D Proposal ID · E From date · F To date · G MMH PIC · H Equipment-assets · I Qty · J Purpose type · K Approval Status · L Note).
   Luồng GIỐNG HỆT script gắn file (backend asset-out, menu "📋 Equipment Approval"):
     PIC ⇒ HOD của nhóm (Sales & Marketing VN: Tuyen · Back-office: Hoa) · HOD ⇒ Giám đốc · Giám đốc ⇒ tự Approved, báo Kế toán (Hoa).
     Gửi đề xuất ⇒ K = "Already sent proposal Email" + email "[Proposal] Equipment - Assets Approval_<ID>" To người duyệt,
     CC Giám đốc · Kế toán · PIC · Dam Ha (kho) · HOD. Duyệt ⇒ K = "Approved" / "Rejected - <lý do>" + email kết quả To PIC, CC như trên.
   Danh sách người AO.PEOPLE (tên trên file ⇄ email) — sửa ở đây VÀ ở backends/asset-out/Mã.gs (EMAIL_MAP / HOD_TEAMS).
   API (phiên email tk bắt buộc — tfWho_ của MMH_TripFlow.gs): aoMeta · aoPropose · aoDecide · aoCancel. Email qua mmhMail_ (đổi sang @mani.inc),
   thông báo RH_Notify (tkfNotify_, nút "Nhắc tôi"). Ô có công thức không ghi; dòng mới chép công thức của dòng trên (R1C1).
   Chẩn đoán (chỉ đọc, khoá = 8 ký tự cuối SS_ID): ?action=aoDiag&key=…&full=1
   ════════════════════════════════════════════════════════════════════ */
var AO = {
  VER: '1.0',
  SHEET_ID: '1ePdhd69If-OACzbB34pGn00-K3WWaGLrUAa5oJzc4jc',
  TAB: 'Equipment-assets approval', MASTER_TAB: 'Master mani code',
  DATA_ROW: 4, HDR_ROW: 3,
  C: { NO:2, MONTH:3, ID:4, FROM:5, TO:6, PIC:7, EQ:8, QTY:9, PURPOSE:10, STATUS:11, NOTE:12 },
  SENT: 'Already sent proposal Email',
  APP: 'https://manimedicalhanoi.github.io/MMH-Report/',
  DIRECTOR: 'Nguyen Ha', ACCOUNTANT: 'Hoa', STOCK: 'Dam Ha',
  /* [tên trên file, phần trước @ (email công ty), nhóm: smk = Sales & Marketing VN · bo = Back-office · th = Thái · dir] */
  PEOPLE: [
    ['Nguyen Ha', 'nt.ha', 'dir'],
    ['Tuyen', 'tt.tuyen', 'smk'], ['Hoa', 'vtt.hoa', 'bo'],
    ['Giang', 'mmh.product', 'smk'], ['Thuong', 'marketing.mmh', 'smk'], ['Trang', 'marketing.mmh2', 'smk'],
    ['Duc Anh', 'marketing.mmh1', 'smk'], ['Minh Trang', 'mmh.admin', 'smk'],
    ['Minh Viet', 'mmh.hanoi', 'smk'], ['Vinh', 'mmh.danang', 'smk'], ['Phuong', 'mmh.saigon', 'smk'],
    ['Viet Ha', 'mmh.hanoi2', 'smk'], ['Khang', 'mmh.saigon1', 'smk'], ['Thang', 'mmh.hanoi3', 'smk'],
    ['Dam Ha', 'mmh.backoffice', 'bo'], ['Hau', 'mmh.backoffice1', 'bo'], ['Ngoc', 'mmh.hanoi1', 'bo'],
    ['Mai', 'mmh.account', 'bo'], ['Dam Viet', 'mmh.order', 'bo'],
    ['Dao', 'manithailand', 'th'], ['Sui', 'manithailand1', 'th'], ['Yong', 'manithailand2', 'th'], ['Man', 'manithailand3', 'th']
  ],
  HOD: { smk:'Tuyen', bo:'Hoa' },
  ALIAS: { 'viet':'Minh Viet', 'quynh anh':'Minh Trang' }      /* tên trên Report Hub / tên cũ ⇒ tên trên file */
};

/* ───────── tiện ích ───────── */
function aoS_(v){ return String(v == null ? '' : v).trim(); }
function aoH_(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
function aoTz_(){ return 'Asia/Ho_Chi_Minh'; }
function aoIso_(v){
  if(v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, aoTz_(), 'yyyy-MM-dd');
  var s = aoS_(v), m;
  if((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return m[1] + '-' + m[2] + '-' + m[3];
  if((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}
function aoVn_(iso){ return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }
function aoDays_(a, b){ if(!a || !b) return 0; return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000); }
function aoToday_(){ return Utilities.formatDate(new Date(), aoTz_(), 'yyyy-MM-dd'); }
function aoPerson_(name){ name = aoS_(name).toLowerCase(); if(AO.ALIAS[name]) name = AO.ALIAS[name].toLowerCase();
  for(var i = 0; i < AO.PEOPLE.length; i++) if(AO.PEOPLE[i][0].toLowerCase() === name) return { name:AO.PEOPLE[i][0], local:AO.PEOPLE[i][1], grp:AO.PEOPLE[i][2] };
  return null; }
function aoByLocal_(local){ local = aoS_(local).toLowerCase().split('@')[0];
  for(var i = 0; i < AO.PEOPLE.length; i++) if(AO.PEOPLE[i][1] === local) return aoPerson_(AO.PEOPLE[i][0]);
  return null; }
function aoEmail_(name){ var p = aoPerson_(name); return p ? p.local + '@manimedicalhanoi.com' : ''; }
function aoRole_(name){ var p = aoPerson_(name); if(!p) return 'pic';
  if(p.name === AO.DIRECTOR) return 'director';
  for(var g in AO.HOD) if(AO.HOD[g] === p.name) return 'hod';
  return 'pic'; }
/* người duyệt của 1 PIC ('' = Giám đốc tự đề xuất ⇒ Approved ngay) */
function aoApprover_(pic){
  var r = aoRole_(pic); if(r === 'director') return '';
  if(r === 'hod') return AO.DIRECTOR;
  var p = aoPerson_(pic); return (p && AO.HOD[p.grp]) || AO.DIRECTOR;
}
/* người đang đăng nhập ⇒ tên trên file */
function aoMe_(p){
  if(typeof tfWho_ !== 'function') return { err:'Backend thiếu tfWho_.' };
  var me = tfWho_(p); if(!me || me.err) return { err:(me && me.err) || 'Cần đăng nhập Report Hub bằng email công ty.' };
  var x = aoByLocal_(me.local) || aoPerson_(me.pic);
  if(!x) return { err:'Tài khoản ' + me.local + ' chưa có trong danh sách người dùng của file tài sản — báo Admin thêm vào AO.PEOPLE.', local:me.local };
  return { name:x.name, local:me.local, grp:x.grp, role:aoRole_(x.name), approver:aoApprover_(x.name), admin:!!me.admin };
}
function aoSheet_(){ var sh = SpreadsheetApp.openById(AO.SHEET_ID).getSheetByName(AO.TAB); if(!sh) throw new Error('Không thấy tab "' + AO.TAB + '" trong file tài sản.'); return sh; }
function aoLastRow_(sh){
  var last = sh.getLastRow(); if(last < AO.DATA_ROW) return AO.DATA_ROW - 1;
  var G = sh.getRange(AO.DATA_ROW, AO.C.PIC, last - AO.DATA_ROW + 1, 1).getValues();
  for(var i = G.length - 1; i >= 0; i--) if(aoS_(G[i][0])) return AO.DATA_ROW + i;
  return AO.DATA_ROW - 1;
}
function aoRows_(sh){
  var last = aoLastRow_(sh); if(last < AO.DATA_ROW) return [];
  var V = sh.getRange(AO.DATA_ROW, 1, last - AO.DATA_ROW + 1, AO.C.NOTE).getValues(), C = AO.C, out = [];
  V.forEach(function(r, i){
    var pic = aoS_(r[C.PIC - 1]); if(!pic) return;
    out.push({ row:AO.DATA_ROW + i, id:aoS_(r[C.ID - 1]), month:aoS_(r[C.MONTH - 1]), from:aoIso_(r[C.FROM - 1]), to:aoIso_(r[C.TO - 1]),
      pic:pic, eq:aoS_(r[C.EQ - 1]), qty:r[C.QTY - 1], purpose:aoS_(r[C.PURPOSE - 1]), status:aoS_(r[C.STATUS - 1]), note:aoS_(r[C.NOTE - 1]) });
  });
  return out;
}
function aoIsPending_(st){ return aoS_(st) === AO.SENT; }
function aoIsDraft_(st){ st = aoS_(st); return st !== AO.SENT && st !== 'Approved' && st.indexOf('Rejected') !== 0 && !/^cancel/i.test(st); }
/* gom dòng thành đề xuất (ID + PIC) */
function aoGroup_(rows){
  var m = {}, out = [];
  rows.forEach(function(r){
    var k = r.pic + '|' + r.id;
    if(!m[k]){ m[k] = { id:r.id, pic:r.pic, from:r.from, to:r.to, days:aoDays_(r.from, r.to), purpose:r.purpose, month:r.month, items:[], status:r.status, approver:aoApprover_(r.pic) }; out.push(m[k]); }
    m[k].items.push({ row:r.row, eq:r.eq, qty:r.qty, status:r.status, note:r.note });
  });
  out.forEach(function(g){
    var st = g.items.map(function(x){ return x.status; });
    g.status = st.some(aoIsPending_) ? 'Pending' : st.every(function(s){ return s === 'Approved'; }) ? 'Approved'
      : st.every(function(s){ return s.indexOf('Rejected') === 0; }) ? 'Rejected' : st.some(function(s){ return s === 'Approved'; }) ? 'Partly' : st.some(function(s){ return /^cancel/i.test(s); }) ? 'Cancelled' : 'Draft';
  });
  return out;
}
/* danh sách chọn: Equipment = Master + validation cột H; Purpose = validation cột J + giá trị đã dùng */
function aoLists_(sh, rows){
  var eq = [], pu = [], strictEq = false, strictPu = false;
  var add = function(arr, v){ v = aoS_(v); if(v && arr.indexOf(v) < 0) arr.push(v); };
  var dvVals = function(cell){
    try{
      var dv = cell.getDataValidation(); if(!dv) return null;
      var t = dv.getCriteriaType(), a = dv.getCriteriaValues(), vals = [];
      if(t === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) vals = a[0] || [];
      else if(t === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE && a[0]) vals = a[0].getValues().map(function(r){ return r[0]; });
      return { vals:vals, strict:!dv.getAllowInvalid() };
    }catch(e){ return null; }
  };
  var row = Math.max(AO.DATA_ROW, aoLastRow_(sh));
  var e1 = dvVals(sh.getRange(row, AO.C.EQ)), p1 = dvVals(sh.getRange(row, AO.C.PURPOSE));
  if(e1){ e1.vals.forEach(function(v){ add(eq, v); }); strictEq = e1.strict; }
  if(p1){ p1.vals.forEach(function(v){ add(pu, v); }); strictPu = p1.strict; }
  if(!eq.length){ try{ var ms = sh.getParent().getSheetByName(AO.MASTER_TAB); if(ms && ms.getLastRow() > 1) ms.getRange(2, 1, ms.getLastRow() - 1, 1).getValues().forEach(function(r){ add(eq, r[0]); }); }catch(e){} }
  if(!strictEq) rows.forEach(function(r){ add(eq, r.eq); });
  if(!strictPu) rows.forEach(function(r){ add(pu, r.purpose); });
  if(!pu.length) ['Work from home/ Remote work', 'Distributor/Dealer support', 'Event support'].forEach(function(v){ add(pu, v); });
  return { eq:eq, pu:pu, strictEq:strictEq, strictPu:strictPu };
}
function aoOut_(g){ return { id:g.id, pic:g.pic, from:g.from, to:g.to, days:g.days, purpose:g.purpose, status:g.status, approver:g.approver,
  items:g.items.map(function(x){ return { row:x.row, eq:x.eq, qty:x.qty, status:x.status, note:x.note }; }) }; }
/* ai được duyệt đề xuất của pic: người duyệt của pic, hoặc Giám đốc (cấp cao nhất) */
function aoCanDecide_(me, pic){ return aoS_(aoApprover_(pic)) === me.name || (me.role === 'director' && aoS_(pic) !== me.name); }

/* ───────── route ───────── */
function aoRoute_(action, user, p){
  try{
    switch(action){
      case 'aoMeta':    return aoMeta_(p);
      case 'aoPropose': return aoOnce_(p, function(){ return aoPropose_(p); });
      case 'aoDecide':  return aoOnce_(p, function(){ return aoDecide_(p); });
      case 'aoCancel':  return aoOnce_(p, function(){ return aoCancel_(p); });
      case 'aoDiag':    return aoDiag_(p);
    }
    return { ok:false, error:'Lệnh không hợp lệ: ' + action };
  }catch(e){ return { ok:false, error:String(e && e.message || e) }; }
}
function aoOnce_(p, fn){
  var rid = aoS_(p.rid);
  if(rid){ var pr = ridGet('ao_' + rid); if(pr){ pr.dedup = true; return pr; } }
  var lock = LockService.getScriptLock();
  try{ lock.waitLock(25000); }catch(e){ return { ok:false, busy:true, error:'Hệ thống đang bận, vui lòng thử lại sau vài giây.' }; }
  var out;
  try{ out = fn(); SpreadsheetApp.flush(); } finally { try{ lock.releaseLock(); }catch(e){} }
  if(out && out.ok && rid) ridPut('ao_' + rid, out);
  return out;
}

/* ───────── aoMeta: danh sách chọn, đề xuất của tôi, việc chờ tôi duyệt ───────── */
function aoMeta_(p){
  var me = aoMe_(p); if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var sh = aoSheet_(), rows = aoRows_(sh), G = aoGroup_(rows), today = aoToday_();
  var mine = G.filter(function(g){ return g.pic === me.name; }).slice(-30).reverse().map(aoOut_);
  var todo = G.filter(function(g){ return g.status === 'Pending' && aoCanDecide_(me, g.pic); }).map(aoOut_);
  /* đang ở ngoài (đã duyệt, hôm nay trong khoảng) — quản lý xem cả công ty */
  var mgr = me.role !== 'pic' || me.admin;
  var out = G.filter(function(g){ return (g.status === 'Approved' || g.status === 'Partly') && g.from <= today && g.to >= today && (mgr || g.pic === me.name); }).map(aoOut_);
  var L = aoLists_(sh, rows);
  return { ok:true, ver:AO.VER, me:{ name:me.name, role:me.role, approver:me.approver, grp:me.grp }, lists:L, mine:mine, todo:todo, out:out,
    file:'https://docs.google.com/spreadsheets/d/' + AO.SHEET_ID + '/edit' };
}

/* ───────── aoPropose: ghi dòng + email xin duyệt ───────── */
function aoPropose_(p){
  var me = aoMe_(p); if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var from = aoIso_(p.from), to = aoIso_(p.to), purpose = aoS_(p.purpose), note = aoS_(p.note).slice(0, 500), items;
  try{ items = typeof p.items === 'string' ? JSON.parse(p.items) : (p.items || []); }catch(e){ items = []; }
  items = (items || []).map(function(x){ return { eq:aoS_(x.eq), qty:Math.max(1, parseInt(x.qty, 10) || 0) }; }).filter(function(x){ return x.eq; });
  if(!from || !to) return { ok:false, error:'Chọn ngày mang ra và ngày trả.' };
  if(to < from) return { ok:false, error:'Ngày trả phải sau hoặc bằng ngày mang ra.' };
  if(!purpose) return { ok:false, error:'Chọn mục đích.' };
  if(!items.length) return { ok:false, error:'Thêm ít nhất 1 tài sản.' };
  var sh = aoSheet_(), rows = aoRows_(sh), L = aoLists_(sh, rows);
  if(L.strictEq){ var bad = items.filter(function(x){ return L.eq.indexOf(x.eq) < 0; }); if(bad.length) return { ok:false, error:'Tài sản "' + bad[0].eq + '" chưa có trong danh mục của file.' }; }
  if(L.strictPu && L.pu.indexOf(purpose) < 0) return { ok:false, error:'Mục đích không có trong danh sách của file.' };
  /* Proposal ID = <PIC>_ddMMyy_ddMMyy (như file); trùng ⇒ thêm -2, -3… */
  var d6 = function(iso){ return iso.slice(8, 10) + iso.slice(5, 7) + iso.slice(2, 4); };
  var base = me.name + '_' + d6(from) + '_' + d6(to), id = base, n = 1;
  var used = {}; rows.forEach(function(r){ used[r.id] = 1; });
  while(used[id]){ n++; id = base + '-' + n; }
  var dir = me.role === 'director', status = dir ? 'Approved' : AO.SENT;
  /* dòng mới: chép công thức (R1C1) của dòng dữ liệu cuối, ô không công thức ghi giá trị */
  var last = aoLastRow_(sh), tpl = last >= AO.DATA_ROW ? sh.getRange(last, 1, 1, AO.C.NOTE).getFormulasR1C1()[0] : [];
  var start = last + 1, need = start + items.length - 1;
  if(need > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  var month = from.slice(0, 4) + from.slice(5, 7), C = AO.C, written = [];
  items.forEach(function(x, i){
    var r = start + i, vals = {};
    vals[C.MONTH] = month; vals[C.ID] = id; vals[C.FROM] = from; vals[C.TO] = to; vals[C.PIC] = me.name;
    vals[C.EQ] = x.eq; vals[C.QTY] = x.qty; vals[C.PURPOSE] = purpose; vals[C.STATUS] = status; vals[C.NOTE] = i === 0 ? note : '';
    for(var c = C.NO; c <= C.NOTE; c++){
      var cell = sh.getRange(r, c), f = tpl[c - 1];
      if(f){ cell.setFormulaR1C1(f); continue; }                     /* cột công thức: giữ công thức */
      if(!(c in vals)) continue;
      if(c === C.FROM || c === C.TO){ cell.setNumberFormat('dd/MM/yyyy'); cell.setValue(vals[c]); }   /* chữ yyyy-mm-dd ⇒ Sheets tự đọc thành ngày (không đảo ngày ↔ tháng) */
      else if(c === C.MONTH){ cell.setValue(Number(vals[c])); }
      else cell.setValue(vals[c]);
    }
    written.push({ row:r, eq:x.eq, qty:x.qty, status:status });
  });
  SpreadsheetApp.flush();
  if(tpl[AO.C.ID - 1]){ var fid = aoS_(sh.getRange(start, AO.C.ID).getDisplayValue()); if(fid) id = fid; }   /* cột ID là công thức ⇒ dùng ID file tự sinh */
  var g = { id:id, pic:me.name, from:from, to:to, days:aoDays_(from, to), purpose:purpose, note:note, items:written };
  /* email: PIC / HOD ⇒ người duyệt; Giám đốc ⇒ báo Kế toán */
  var toName = dir ? AO.ACCOUNTANT : me.approver;
  var cc = [AO.DIRECTOR, AO.ACCOUNTANT, me.name, AO.STOCK]; if(me.role === 'pic' && me.approver) cc.push(me.approver);
  var subject = '[' + (dir ? 'Approved' : 'Proposal') + '] Equipment - Assets Approval_' + id;
  var mailed = aoMail_([toName], cc, subject, aoProposalHtml_(g, toName, dir), me.name);
  if(!dir) aoNotify_(toName, 'asset', 'Đề xuất mang tài sản ra ngoài: ' + me.name, id + ' · ' + aoVn_(from) + ' → ' + aoVn_(to) + ' · ' + written.map(function(x){ return x.eq + ' × ' + x.qty; }).join(', '), me.name, id);
  return { ok:true, id:id, status:dir ? 'Approved' : 'Pending', approver:toName, mailed:mailed, group:aoOut_(aoGroup_(written.map(function(w){ return { row:w.row, id:id, pic:me.name, from:from, to:to, eq:w.eq, qty:w.qty, purpose:purpose, status:status, note:'' }; }))[0]) };
}

/* ───────── aoDecide: duyệt / từ chối (từng tài sản) ───────── */
function aoDecide_(p){
  var me = aoMe_(p); if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var D; try{ D = typeof p.decisions === 'string' ? JSON.parse(p.decisions) : (p.decisions || []); }catch(e){ D = []; }
  if(!D.length) return { ok:false, error:'Không có quyết định nào.' };
  var sh = aoSheet_(), rows = aoRows_(sh), byRow = {}; rows.forEach(function(r){ byRow[r.row] = r; });
  var C = AO.C, done = [], skipped = [], byPic = {};
  D.forEach(function(d){
    var r = byRow[+d.row], st = aoS_(d.status) === 'Rejected' ? 'Rejected' : 'Approved', cm = aoS_(d.comment).slice(0, 300);
    if(!r || r.id !== aoS_(d.id) || r.eq !== aoS_(d.eq)){ skipped.push({ row:d.row, why:'Dòng đã thay đổi trên file — tải lại.' }); return; }
    if(!aoIsPending_(r.status)){ skipped.push({ row:d.row, why:'Đã xử lý: ' + r.status }); return; }
    if(!aoCanDecide_(me, r.pic)){ skipped.push({ row:d.row, why:'Bạn không phải người duyệt của ' + r.pic }); return; }
    if(st === 'Rejected' && !cm){ skipped.push({ row:d.row, why:'Cần lý do từ chối' }); return; }
    sh.getRange(r.row, C.STATUS).setValue(st === 'Approved' ? 'Approved' : 'Rejected - ' + cm);
    var k = r.pic; (byPic[k] = byPic[k] || {})[r.id] = byPic[k][r.id] || { id:r.id, from:r.from, to:r.to, purpose:r.purpose, items:[] };
    byPic[k][r.id].items.push({ row:r.row, eq:r.eq, qty:r.qty, status:st, comment:cm });
    done.push({ row:r.row, status:st });
  });
  if(!done.length) return { ok:false, error:(skipped[0] && skipped[0].why) || 'Không có dòng nào được xử lý.', skipped:skipped };
  SpreadsheetApp.flush();
  var mails = 0;
  Object.keys(byPic).forEach(function(pic){
    var props = byPic[pic], ids = Object.keys(props), all = [];
    ids.forEach(function(id){ props[id].items.forEach(function(x){ all.push(x.status); }); });
    var hasA = all.indexOf('Approved') >= 0, hasR = all.indexOf('Rejected') >= 0;
    var tag = hasA && hasR ? 'Approved / Rejected' : hasR ? 'Rejected' : 'Approved';
    var subject = '[' + tag + '] Equipment - Assets Approval_' + ids.join(', ');
    if(aoMail_([pic], [AO.DIRECTOR, AO.ACCOUNTANT, me.name, AO.STOCK], subject, aoResultHtml_(pic, props, hasA, hasR, me.name), me.name)) mails++;
    aoNotify_(pic, 'asset', (hasR && !hasA ? 'Đề xuất mang tài sản bị từ chối' : hasR ? 'Đề xuất mang tài sản: duyệt một phần' : 'Đề xuất mang tài sản đã được duyệt') + ' · ' + me.name, ids.join(', '), me.name, ids[0]);
  });
  return { ok:true, done:done, skipped:skipped, mails:mails };
}

/* ───────── aoCancel: người đề xuất huỷ đề xuất đang chờ duyệt ───────── */
function aoCancel_(p){
  var me = aoMe_(p); if(me.err) return { ok:false, code:'AUTH', error:me.err };
  var id = aoS_(p.id); if(!id) return { ok:false, error:'Thiếu mã đề xuất.' };
  var sh = aoSheet_(), rows = aoRows_(sh).filter(function(r){ return r.id === id && r.pic === me.name && aoIsPending_(r.status); });
  if(!rows.length) return { ok:false, error:'Không còn đề xuất đang chờ duyệt để huỷ.' };
  rows.forEach(function(r){
    var cell = sh.getRange(r.row, AO.C.STATUS);
    try{ cell.setValue('Cancelled'); }catch(e){ cell.setValue('Rejected - Cancelled by ' + me.name); }   /* ô có danh sách chọn chặt ⇒ ghi kiểu "Rejected - …" như file */
  });
  SpreadsheetApp.flush();
  var ap = aoApprover_(me.name);
  if(ap) aoMail_([ap], [me.name, AO.STOCK], '[Cancelled] Equipment - Assets Approval_' + id,
    aoLetter_(ap, '<p>' + aoH_(me.name) + ' has cancelled the proposal <b>' + aoH_(id) + '</b>. No action is needed.</p>', me.name), me.name);
  return { ok:true, id:id, n:rows.length };
}

/* ───────── email (tiếng Anh như file gốc, khung email chuẩn MMH_MailStyle) ───────── */
function aoMail_(toNames, ccNames, subject, html, fromName){
  var T = toNames.map(aoEmail_).filter(Boolean), C = ccNames.map(aoEmail_).filter(function(x){ return x && T.indexOf(x) < 0; });
  C = C.filter(function(x, i){ return C.indexOf(x) === i; });
  if(!T.length) return false;
  var o = { to:T.join(','), subject:subject, htmlBody:html, name:fromName + ' (via MMH Report Hub)' };
  if(C.length) o.cc = C.join(',');
  var r = aoEmail_(fromName); if(r) o.replyTo = r;
  try{ mmhMail_(o); return true; }catch(e){ Logger.log('aoMail_: ' + e); return false; }
}
/* RH_Notify ghi theo tên PIC của Report Hub (RH_Users): "Minh Viet" trên file = "Viet" */
function aoRhName_(name){ for(var k in AO.ALIAS) if(AO.ALIAS[k] === name && k !== 'quynh anh') return k.charAt(0).toUpperCase() + k.slice(1); return name; }
function aoNotify_(toName, kind, title, text, by, id){
  if(typeof tkfNotify_ === 'function') tkfNotify_(aoRhName_(toName), kind, title, text, AO.APP + '#taisan', aoRhName_(by), id);
}
function aoLetter_(dear, bodyHtml, sign){
  var B = [mstP_('Dear ' + aoH_(dear) + ' san,'), mstP_(bodyHtml)];
  B.push(mstP_('Thank you & Best Regards,<br><b>' + aoH_(sign) + '</b>'));
  B.push('<tr><td style="' + MST.F + 'font-size:9pt;color:#7F7F7F;padding:8px 0 0 0;">Sent from MMH Report Hub · ' + mstA_('Open Report Hub', AO.APP + '#taisan') + ' · ' + mstA_('Tracking sheet', 'https://docs.google.com/spreadsheets/d/' + AO.SHEET_ID + '/edit') + '</td></tr>');
  return mstDoc_(B);
}
function aoBlock_(g, withStatus){
  var rows = [['Proposal ID', aoH_(g.id)], ['Duration', 'From ' + aoVn_(g.from) + ' to ' + aoVn_(g.to) + ' (' + aoDays_(g.from, g.to) + ' days)'], ['Purpose', aoH_(g.purpose)]];
  if(g.note) rows.push(['Note', aoH_(g.note)]);
  var heads = withStatus ? ['#', 'Equipment - Assets', 'Qty', 'Status', 'Comment'] : ['#', 'Equipment - Assets', 'Qty'];
  var T = g.items.map(function(x){ var r = [String(x.row), aoH_(x.eq), String(x.qty)];
    if(withStatus) r.push(x.status === 'Rejected' ? mstC_('Rejected', 'bad') : mstC_('Approved', 'good'), aoH_(x.comment || '')); return r; });
  return mstKv_(rows) + mstGap_() + mstTable_(heads, T);
}
function aoProposalHtml_(g, toName, dir){
  var B = [mstP_('Dear ' + aoH_(toName) + ' san,'),
    mstP_(dir ? 'This email is to inform you that I will be taking the following assets and equipment out of the office:' : 'I would like to request approval to take the following assets out of the office:'),
    aoBlock_(g, false),
    mstP_('I hereby commit that:'),
    mstUl_(['I will comply with all safety and information security regulations when using these equipment and assets outside the office.',
            'All assets and equipment will be returned to the company in accordance with the timeline stated above.']),
    mstP_('I will take full responsibility for any loss, damage, or expenses incurred while these equipment and assets are outside the office.')];
  if(!dir) B.push(mstP_('<i>Please kindly review and approve this proposal on MMH Report Hub: </i>' + mstA_('Approve now', AO.APP + '#taisan')));
  B.push(mstP_('Thank you & Best Regards,<br><b>' + aoH_(g.pic) + '</b>'));
  B.push('<tr><td style="' + MST.F + 'font-size:9pt;color:#7F7F7F;padding:8px 0 0 0;">Sent from MMH Report Hub · ' + mstA_('Tracking sheet', 'https://docs.google.com/spreadsheets/d/' + AO.SHEET_ID + '/edit') + '</td></tr>');
  return mstDoc_(B);
}
function aoResultHtml_(pic, props, hasA, hasR, by){
  var B = [mstP_('Dear ' + aoH_(pic) + ' san,'),
    mstP_(hasA && hasR ? 'Your proposal has been reviewed. Please see the details below:' : hasR ? 'Your proposal has been rejected. Please see the details below:' : 'Your proposal has been approved. Please see the details below:')];
  Object.keys(props).forEach(function(id){ B.push(aoBlock_(props[id], true)); B.push(mstGap_()); });
  B.push(mstP_('Thank you & Best Regards,<br><b>' + aoH_(by) + '</b>'));
  B.push('<tr><td style="' + MST.F + 'font-size:9pt;color:#7F7F7F;padding:8px 0 0 0;">Sent from MMH Report Hub · ' + mstA_('Open Report Hub', AO.APP + '#taisan') + '</td></tr>');
  return mstDoc_(B);
}

/* ───────── chẩn đoán (chỉ đọc) ───────── */
function aoDiag_(p){
  if(aoS_(p.key) !== String(SS_ID).slice(-8)) return { ok:false, error:'Sai khoá.' };
  var sh = aoSheet_(), rows = aoRows_(sh), last = aoLastRow_(sh), G = aoGroup_(rows);
  var hdr = sh.getRange(AO.HDR_ROW, 1, 1, AO.C.NOTE).getDisplayValues()[0];
  var fml = last >= AO.DATA_ROW ? sh.getRange(last, 1, 1, AO.C.NOTE).getFormulasR1C1()[0] : [];
  var people = {}; rows.forEach(function(r){ people[r.pic] = (people[r.pic] || 0) + 1; });
  var st = {}; rows.forEach(function(r){ st[r.status || '(trống)'] = (st[r.status || '(trống)'] || 0) + 1; });
  return { ok:true, ver:AO.VER, header:hdr, lastRow:last, maxRows:sh.getMaxRows(), formulas:fml, lists:aoLists_(sh, rows), pics:people, status:st,
    pending:G.filter(function(g){ return g.status === 'Pending'; }).map(aoOut_), unknownPics:Object.keys(people).filter(function(x){ return !aoPerson_(x); }) };
}
