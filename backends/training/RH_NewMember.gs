/* ════════════════════════════════════════════════════════════════════════════════════════
   RH_NewMember.gs — v1.6 (25/12/2026) · THÊM NHÂN SỰ MỚI vào danh sách chọn + quyền file Google, theo đồng nghiệp cùng vị trí
   (người dùng yêu cầu: "Viet Ha, Khang đang làm việc thế nào thì Thang như vậy").
   Khai báo người mới ở NM.WHO (tên PIC, phần trước @, đồng nghiệp mẫu) — chỉ nhận người khai báo sẵn, không nhận tên / email từ URL.
   Workflow "Kiểm tra" ▸ ping = training?action=nmTeam&key=<8 ký tự cuối Script ID>&op=…&full=1
     · op=lists&f=<khoá file NM.FILES>[&run=1] : ô chọn (Data validation) của file có tên đồng nghiệp mẫu mà chưa có người mới
         – danh sách gõ thẳng ⇒ thêm tên vào danh sách · danh sách lấy từ vùng ô ⇒ ghi tên vào ô TRỐNG đầu tiên sau tên cuối của vùng
         – vùng hết chỗ mà ô ngay dưới trống ⇒ ghi tên vào ô đó và nới vùng của mọi ô chọn đang dùng vùng này thêm 1 dòng
         – lists&run=1&ins=1 (chỉ crm-surgical: mỗi cột MASTER LIST là 1 danh sách độc lập): chèn 1 ô ngay trước tên cuối ⇒ Sheet tự nới mọi ô chọn đang dùng vùng
         – ô dưới có dữ liệu / vùng là công thức / nhiều cột ⇒ chỉ báo, không sửa. Không xoá, không ghi đè ô nào.
     · op=files[&run=1]  : quyền từng file NM.FILES — đồng nghiệp mẫu có quyền mà người mới chưa có ⇒ cấp CÙNG mức (không gửi email của Google)
     · op=drives[&run=1] : Drive dùng chung có CẢ HAI đồng nghiệp mẫu là thành viên ⇒ thêm người mới cùng mức (mức thấp hơn trong hai người)
     · op=pack[&run=1]   : bộ dữ liệu thầu · dao · chỉ khâu · NPP · đối thủ (NM.PACK, người dùng yêu cầu 25/12/2026) ⇒ cấp quyền XEM cho người mới
                           (đã có quyền ⇒ giữ nguyên, không hạ; không gửi email của Google)
     · op=shared         : đếm file / folder khác cả hai đồng nghiệp mẫu cùng được chia sẻ (chỉ đếm)
     · op=last&f=<file>  : kết quả lượt lists gần nhất của file (file lớn chạy > 60 giây ⇒ lệnh gọi hết giờ nhưng máy chủ vẫn chạy xong)
     · op=roots          : lập danh sách thư mục / file GỐC mà cả hai đồng nghiệp mẫu cùng có quyền ⇒ sheet "NHÂN SỰ MỚI · FILE CHUNG" (Training Master),
                           cột A tick sẵn; người dùng bỏ tick mục không liên quan. op=roots&run=1 ⇒ chỉ cấp quyền các dòng còn tick
     · op=status         : người mới đã có trong RH_Users / HUB_Users chưa (có / chưa)
   Mặc định chỉ xem trước; run=1 mới ghi. LOG GITHUB CÔNG KHAI ⇒ mọi lệnh CHỈ TRẢ SỐ ĐẾM; chi tiết (tên file, sheet, mức quyền)
   ghi vào sheet ẨN "_NHÂN SỰ MỚI" của Training Master (chỉ người có quyền file mới xem được).
   op=lists&run=1 chỉ ghi các file NM.WRITE (file Business Trip do MMH_TripPeople.gs tự thêm kèm email; file KPI không tự ghi).
   ════════════════════════════════════════════════════════════════════════════════════════ */
var NM = {
  WHO: { pic: 'Thang', local: 'mmh.hanoi3', like: [['Viet Ha', 'mmh.hanoi2'], ['Khang', 'mmh.saigon1']] },
  DOM: 'manimedicalhanoi.com',
  FILES: {
    marketing: '14xyRkzhpTLy0IbTzgFx2pobzgNN9TdYUGtOuSW0rrw8', management: '1bcclUW00gFGHiAu8A5y2PiiEhvv66dEbI0URS9L4OVQ',
    backoffice: '1ciXlWLsoP0iYJkv1At84Cj90T4C1CCeHYcAt_z8yspA', training: '1byCL6NjhqBuEcd-K5pxYRrQj2XXs6GMIvR79x45mHRQ',
    trip: '15dAQYOG1aJRX-jByVmRFeSFOIPRtdVW7wDvwC_nxJUA', 'mkt-online': '1JbuvmdfJAX2f8fl49tpcJhgepyGLm81GOS4xXiEKSfc',
    'mkt-offline': '16vIDYRhm6Cj9DN4C26rvbBPW1hF3vAnZ7lgl6Bd02w8', kpi: '1m3F8NEI1QuvzFnpHVrvQ903R1lNQvm_qRkgSI5mBkx0',
    'crm-dental': '13aLqhO4H7he4LeHWNCdwNRhGXcIzieuNtFcA0BJJJj0', 'crm-surgical': '16ke8ZRvmbG6TUte-oDLFSGzKbW9_PA98EJnLo5LoauM',
    'crm-eyeless': '1FxMj1uWZBi6yimnAlPCOG0dh2OF0dFfWIQntFXVduZA', 'cust-data': '1fJlW-23rgyZEdYXPfcojTRX0P9xEDrgI4QUxw5kUXgw',
    turnover: '1bujnLrxerjUM1gR3aOoy3r4gvTp4pNyPwJM-ra5iFe8', 'asset-out': '1ePdhd69If-OACzbB34pGn00-K3WWaGLrUAa5oJzc4jc',
    'expense-giang': '14vzawICf83AW6UNNBjy9pQYMSsMIOxcnz-xWn9QukG8', 'tender-info': '1KdaCm3DZbOMvRwtZW-nGiRrpkaEhywg69MKCrTs80Nk',
    'tender-icare': '1VfJVBJ4XTTOnjF2z3ZyZAq9PTIeIvB8Nf5a8fikT9Zs', 'tender-hungvi': '1N42yeU1hSOMZT9BgVPZ8x625BGaNI705u5REkc1Uzx8',
    'tender-kqtt': '1lI1s1nEyRtSluQiCJu2sdkgZdP38A35qYFdzOvVXE7I', 'ophth-tskt': '17fNu-K41-QfkCBc3Hxz5fuFl7MNqH4UuelyzRtr_I-Y',
    'mkt-reg': '1fzV1vc-C0U-PdFq3O8P7mceOWs9hj5qGKY6eyYSvkS0', 'product-data': '1IQmW_8kD-YqlxVR_FVvmyYvtZwMLBmvuMIfySbgKmAo',
    'na-surgical (folder)': '1-xIoO2okkelHJwUHDkUqtSDIEdhRfdgr'
  },
  PACK: {
    'Tender Information': '1KdaCm3DZbOMvRwtZW-nGiRrpkaEhywg69MKCrTs80Nk', 'Thầu Hùng Vĩ': '1N42yeU1hSOMZT9BgVPZ8x625BGaNI705u5REkc1Uzx8',
    'Thầu iCare': '1VfJVBJ4XTTOnjF2z3ZyZAq9PTIeIvB8Nf5a8fikT9Zs', 'KQTT dao toàn quốc': '1lI1s1nEyRtSluQiCJu2sdkgZdP38A35qYFdzOvVXE7I',
    'Tự động tải thông tin thầu (thư mục)': '1sYXQx1_h3PBkm_zor8GhsIAM_ZMG5yxv', 'KQTT theo từ khoá (thư mục)': '1IUWgE6kLPnVZqAwL_NroL3_x5s-h18EX',
    'Thông tin thầu MANI': '1_g48VJyZRDvOoXVSNH5zt2pwZyok1RRcLEhb5lQY6m0', 'Thị trường thầu MMH': '14zTCHbzld_d1nCshYJnMERFbx1myk20Rx148oOV6Txo',
    'TSKT dao, chỉ khâu': '17fNu-K41-QfkCBc3Hxz5fuFl7MNqH4UuelyzRtr_I-Y', 'CRM Surgical': '16ke8ZRvmbG6TUte-oDLFSGzKbW9_PA98EJnLo5LoauM',
    'Danh mục đăng ký Bộ Y tế': '1iE4hqqzWA3sR_CGD_kuNE4CiiYlrJ4SBxhgaEKnh2O0',
    'Nghiên cứu đối thủ (thư mục)': '@MC_ROOT', 'Kho thông số đối thủ': '@TS_BOOK', 'Danh mục nghiên cứu': '@MC_BOOK'
  },
  WRITE: ['marketing', 'management', 'backoffice', 'training', 'mkt-online', 'mkt-offline', 'crm-surgical', 'cust-data', 'asset-out'],
  LOG: '_NHÂN SỰ MỚI',
  RANK: { reader: 1, commenter: 2, writer: 3, fileOrganizer: 4, organizer: 5 }
};

function apiNmTeam(p) {
  if (hubNorm(p.key) !== ScriptApp.getScriptId().slice(-8)) return {ok: false, code: 'KEY'};
  var op = hubNorm(p.op), run = hubNorm(p.run) === '1', o = null;
  if (op === 'status') return nmStatus_();
  if (op === 'last') return nmLast_(hubNorm(p.f));
  if (op === 'roots') return run ? nmRootsRun_() : nmRoots_();
  if (op === 'lists') { if (run && NM.WRITE.indexOf(hubNorm(p.f)) < 0) return {ok: false, error: 'file này chỉ xem trước'}; o = nmLists_(hubNorm(p.f), run, hubNorm(p.ins) === '1' && hubNorm(p.f) === 'crm-surgical'); }
  else if (op === 'files') o = nmFiles_(run);
  else if (op === 'drives') o = nmDrives_(run);
  else if (op === 'pack') o = nmPack_(run);
  else if (op === 'shared') { o = nmShared_(); if (o.ok) o.items = [{by: o.by, n: o.n, more: o.more}]; }
  else return {ok: false, error: 'op = status | lists | files | pack | drives | shared'};
  if (!o.ok) return o;
  nmLog_(op + (o.f ? ' · ' + o.f : ''), run, (o.items || []).length ? o.items : [{trong: true}]);
  var c = function(fn){ return (o.items || []).filter(fn).length; };
  if (op === 'shared') return {ok: true, op: op, n: o.n, more: o.more};
  return {ok: true, op: op, f: o.f || '', run: run, n: (o.items || []).length, need: c(function(x){ return !!x.need || !!x.row || x.kind === 'danh sách gõ'; }),
    done: c(function(x){ return !!x.done || x.cells > 0; }), note: c(function(x){ return !!x.note; }), coSan: c(function(x){ return !!x.now && x.now !== '-'; }), caHai: c(function(x){ return !!x.like && x.like.every(function(y){ return y !== '-'; }); }), err: c(function(x){ return !!x.err; })};
}
/* chi tiết ⇒ sheet ẩn của Training Master */
function nmLog_(what, run, items) {
  if (!items.length) return;
  hubWithLock(function(){
    var ss = hubSS(), sh = ss.getSheetByName(NM.LOG);
    if (!sh) { sh = ss.insertSheet(NM.LOG); sh.getRange(1, 1, 1, 5).setValues([['Lúc', 'Người mới', 'Việc', 'Đã ghi', 'Chi tiết']]).setFontWeight('bold'); sh.setFrozenRows(1); sh.hideSheet(); }
    var at = hubFmt(new Date(), 'yyyy-MM-dd HH:mm:ss');
    var R = items.map(function(x){ return ["'" + at, NM.WHO.pic, what, run ? 'có' : 'xem trước', JSON.stringify(x)]; });
    sh.getRange(sh.getLastRow() + 1, 1, R.length, 5).setValues(R);
  });
}
function nmLast_(f) {
  var sh = hubSS().getSheetByName(NM.LOG), n = sh ? sh.getLastRow() : 0; if (n < 2) return {ok: true, op: 'last', f: f, n: 0};
  var V = sh.getRange(2, 1, n - 1, 5).getDisplayValues().filter(function(r){ return r[2] === 'lists · ' + f; }); if (!V.length) return {ok: true, op: 'last', f: f, n: 0};
  var at = V[V.length - 1][0], X = V.filter(function(r){ return r[0] === at; }), J = X.map(function(r){ try { return JSON.parse(r[4]); } catch (e) { return {err: 1}; } });
  return {ok: true, op: 'last', f: f, at: at, run: X[0][3], n: J.filter(function(x){ return !x.trong; }).length, done: J.filter(function(x){ return x.done || x.cells > 0; }).length,
    note: J.filter(function(x){ return x.note; }).map(function(x){ return x.note + (x.strict ? ' · đang chặn' : ''); }), err: J.filter(function(x){ return x.err; }).length, chan: J.filter(function(x){ return x.strict; }).length};
}
var NM_ROOT = 'NHÂN SỰ MỚI · FILE CHUNG';
function nmRoots_() {
  var q = NM.WHO.like.map(function(x){ var e = x[1] + '@' + NM.DOM; return "('" + e + "' in writers or '" + e + "' in readers)"; }).join(' and ') + ' and trashed=false';
  var tk = '', L = [], ids = {};
  do {
    var j = nmApi_('get', 'files?corpora=allDrives&includeItemsFromAllDrives=true&supportsAllDrives=true&pageSize=1000&fields=nextPageToken,files(id,name,mimeType,parents,webViewLink)&q=' + encodeURIComponent(q) + (tk ? '&pageToken=' + encodeURIComponent(tk) : ''));
    L = L.concat(j.files || []); tk = j.nextPageToken || '';
  } while (tk);
  L.forEach(function(f){ ids[f.id] = 1; });
  var R = L.filter(function(f){ return !(f.parents || []).some(function(x){ return ids[x]; }); }), t0 = Date.now(), rows = [], left = 0, has = 0, bad = 0, why = {}, hands = [];
  var hand = function(f, t){ hands.push([false, f.name, /folder$/.test(f.mimeType) ? 'Thư mục' : 'File', '', f.webViewLink || '', f.id, t]); };
  R.sort(function(a, b){ return (/folder$/.test(b.mimeType) ? 1 : 0) - (/folder$/.test(a.mimeType) ? 1 : 0) || String(a.name).localeCompare(String(b.name)); });
  R.forEach(function(f){
    if (Date.now() - t0 > 240000) { left++; return; }
    var P; try { P = nmPerms_(f.id); } catch (e) { bad++; var w = String(e.message || e).slice(0, 60); why[w] = (why[w] || 0) + 1; hand(f, 'Không đọc được quyền (' + w + ') — người quản lý thư mục thêm tay'); return; }
    var a = NM.WHO.like.map(function(x){ return nmRole_(P, x[1]); }), me = nmRole_(P, NM.WHO.local); if (me) { has++; return; } if (!a.every(Boolean)) { bad++; var g = P.some(function(x){ return x.type === 'group'; }) ? 'qua nhóm Google' : 'qua cấp trên / miền'; why[g] = (why[g] || 0) + 1; hand(f, 'Hai người có quyền ' + g + ' — kiểm tra, thêm tay nếu cần'); return; }
    var role = a.map(function(x){ return x.role; }).sort(function(x, y){ return NM.RANK[x] - NM.RANK[y]; })[0];
    rows.push([true, f.name, /folder$/.test(f.mimeType) ? 'Thư mục' : 'File', role, f.webViewLink || '', f.id, '']);
  });
  var all = rows.concat(hands);
  hubWithLock(function(){
    var ss = hubSS(), sh = ss.getSheetByName(NM_ROOT) || ss.insertSheet(NM_ROOT); sh.clear(); sh.getRange(1, 1, sh.getMaxRows(), 1).clearDataValidations();
    sh.getRange(1, 1, 1, 7).setValues([['Cấp quyền', 'Tên', 'Loại', 'Mức quyền', 'Link', 'Mã', 'Kết quả']]).setFontWeight('bold'); sh.setFrozenRows(1);
    if (all.length) { sh.getRange(2, 1, all.length, 7).setValues(all); sh.getRange(2, 1, all.length, 1).insertCheckboxes(); }
  });
  PropertiesService.getScriptProperties().setProperty('NM_ROOTS', JSON.stringify({n: rows.length, folder: rows.filter(function(x){ return x[2] === 'Thư mục'; }).length, left: left}));
  return {ok: true, op: 'roots', n: rows.length, folder: rows.filter(function(x){ return x[2] === 'Thư mục'; }).length, tong: R.length, coSan: has, khongDoc: bad, why: why, left: left};
}
function nmRootsRun_() {
  var sh = hubSS().getSheetByName(NM_ROOT); if (!sh || sh.getLastRow() < 2) return {ok: false, error: 'chưa có danh sách'};
  var V = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues(), t0 = Date.now(), done = 0, err = 0, left = 0;
  V.forEach(function(r, i){
    if (r[0] !== true || !r[3] || r[6] === 'Đã cấp') return;
    if (Date.now() - t0 > 240000) { left++; return; }
    try { nmGrant_(r[5], NM.RANK[r[3]] > 3 ? 'writer' : r[3]); r[6] = 'Đã cấp'; done++; } catch (e) { r[6] = 'Lỗi: ' + String(e.message || e).slice(0, 80); err++; }
    sh.getRange(i + 2, 7).setValue(r[6]);
  });
  return {ok: true, op: 'roots', run: true, done: done, err: err, left: left};
}
function nmStatus_() {
  var u = rhUsers().filter(function(x){ return x.local === NM.WHO.local; })[0], sh = hubUsersSheet(), n = sh.getLastRow();
  var h = n >= 2 && sh.getRange(2, 1, n - 1, 1).getValues().some(function(r){ return hubPrefix(r[0]) === NM.WHO.local; });
  var rt = {}; try { rt = JSON.parse(PropertiesService.getScriptProperties().getProperty('NM_ROOTS') || '{}'); } catch (e) {}
  return {ok: true, op: 'status', dangNhap: !!(u && u.active), trainingHub: !!h, roots: rt};
}

/* ───────── danh sách chọn ───────── */
function nmHas_(arr, name) { var k = hubKeyV(name); return arr.some(function(v){ return hubKeyV(v) === k; }); }
function nmNeed_(arr) { return NM.WHO.like.some(function(x){ return nmHas_(arr, x[0]); }) && !nmHas_(arr, NM.WHO.pic); }
function nmLists_(f, run, ins) {
  var id = NM.FILES[f]; if (!id || /folder/.test(f)) return {ok: false, error: 'f = ' + Object.keys(NM.FILES).join(' | ')};
  var ss = SpreadsheetApp.openById(id), T = SpreadsheetApp.DataValidationCriteria, seen = {}, out = [], ext = [];
  ss.getSheets().forEach(function(sh){
    var lr = sh.getMaxRows(), lc = sh.getLastColumn(); if (!lc || !sh.getLastRow()) return;
    var n = Math.min(60, lr), D;
    try { D = sh.getRange(1, 1, n, lc).getDataValidations(); } catch (e) { out.push({sheet: sh.getName(), err: String(e.message || e).slice(0, 80)}); return; }
    for (var c = 0; c < lc; c++) {
      var done = {};
      for (var r = 0; r < n; r++) {
        var dv = D[r][c]; if (!dv) continue;
        var t = dv.getCriteriaType(), a = dv.getCriteriaValues();
        if (t === T.VALUE_IN_LIST) {
          var L = (a[0] || []).map(String), lk = 'L' + L.join('|'); if (done[lk]) continue; done[lk] = 1;
          if (!nmNeed_(L)) continue;
          var it = {sheet: sh.getName(), col: c + 1, kind: 'danh sách gõ', n: L.length, strict: !dv.getAllowInvalid()};
          if (run) { try { it.cells = nmFixList_(sh, c + 1); } catch (e1) { it.err = String(e1.message || e1).slice(0, 120); } }
          out.push(it);
        } else if (t === T.VALUE_IN_RANGE) {
          var g = a[0]; if (!g) continue;
          var gk = g.getSheet().getName() + '!' + g.getA1Notation(); if (seen[gk]) { seen[gk].push([sh, c + 1]); continue; } seen[gk] = [[sh, c + 1]];
          var V = g.getDisplayValues(), flat = V.map(function(x){ return x[0]; });
          if (!nmNeed_(flat)) continue;
          var o = {sheet: sh.getName(), col: c + 1, kind: 'vùng ô', src: gk, strict: !dv.getAllowInvalid()};
          var last = -1; flat.forEach(function(v, i){ if (String(v).trim()) last = i; });
          var F = g.getFormulas(), hasF = F.some(function(x){ return !!x[0]; });
          if (hasF) o.note = 'vùng có công thức';
          else if (g.getNumColumns() > 1) o.note = 'vùng nhiều cột';
          else if (last + 1 >= flat.length) {
            var ss2 = g.getSheet(), below = g.getLastRow() + 1;
            if (below > ss2.getMaxRows()) o.note = 'hết chỗ, hết dòng';
            else if (hubKeyV(ss2.getRange(below, g.getColumn()).getDisplayValue()) === hubKeyV(NM.WHO.pic)) { o.row = below; o.ext = gk; ext.push({o: o, g: g}); }   /* tên đã ghi ở lượt bị dừng giữa chừng ⇒ chỉ còn nới vùng */
            else if (String(ss2.getRange(below, g.getColumn()).getDisplayValue()).trim() || ss2.getRange(below, g.getColumn()).getFormula()) o.note = 'hết chỗ, ô dưới có dữ liệu';
            else { o.row = below; o.ext = gk; ext.push({o: o, g: g}); }
          }
          else {
            o.row = g.getRow() + last + 1;
            if (run) { g.getSheet().getRange(o.row, g.getColumn()).setValue(NM.WHO.pic); o.done = true; }
          }
          out.push(o);
        }
      }
    }
  });
  if (run) ext.forEach(function(x){
    try {
      if (ins) {
        var M = x.g.getSheet(), col = x.g.getColumn(), end = x.g.getLastRow(), old = M.getRange(end + 1, col);
        if (hubKeyV(old.getDisplayValue()) === hubKeyV(NM.WHO.pic)) old.clearContent();      // tên ghi dở ở lượt trước, nằm ngay dưới vùng
        else if (old.getDisplayValue()) throw new Error('ô dưới có dữ liệu');
        M.getRange(end, col).insertCells(SpreadsheetApp.Dimension.ROWS); M.getRange(end, col).setValue(NM.WHO.pic); x.o.done = true; return;
      }
      var S0 = x.g.getSheet(), ng = S0.getRange(x.g.getRow(), x.g.getColumn(), x.g.getNumRows() + 1, 1), done = {};
      ng.getCell(ng.getNumRows(), 1).setValue(NM.WHO.pic); x.o.cells = 0;
      seen[x.o.ext].forEach(function(u){ var k = u[0].getSheetId() + '|' + u[1]; if (done[k]) return; done[k] = 1; x.o.cells += nmFixRange_(u[0], u[1], x.o.ext, ng); });
      x.o.done = true;
    } catch (e2) { x.o.err = String(e2.message || e2).slice(0, 120); }
  });
  if (run) { SpreadsheetApp.flush(); hubLog('INFO', 'nmTeam', 'lists ' + f + ': ' + out.length, ''); }
  return {ok: true, f: f, run: run, n: out.length, items: out};
}
/* đổi các ô của cột đang lấy danh sách từ vùng key ⇒ vùng mới ng. Đọc từng ô của cả cột mất > 6 phút (Google dừng lượt) ⇒ kiểm 40 ô rải đều:
   cả đoạn có ô chọn phải cùng 1 vùng thì ghi 1 lần; lẫn vùng khác ⇒ không ghi, báo lỗi */
function nmFixRange_(sh, col, key, ng) {
  var T = SpreadsheetApp.DataValidationCriteria, D = sh.getRange(1, col, sh.getMaxRows(), 1).getDataValidations(), ix = [];
  D.forEach(function(x, i){ if (x[0]) ix.push(i); }); if (!ix.length) return 0;
  var same = function(dv){ if (dv.getCriteriaType() !== T.VALUE_IN_RANGE) return false; var g = dv.getCriteriaValues()[0]; return !!g && g.getSheet().getName() + '!' + g.getA1Notation() === key; };
  var step = Math.max(1, Math.floor(ix.length / 40)), from = -1, bad = 0, base = null;
  for (var k = 0; k < Math.min(ix.length, 60) && from < 0; k++) if (same(D[ix[k]][0])) { from = k; base = D[ix[k]][0]; }
  if (from < 0) return 0;
  for (var q = from; q < ix.length; q += step) if (!same(D[ix[q]][0])) bad++;
  if (!same(D[ix[ix.length - 1]][0])) bad++;
  if (bad) throw new Error('cột lẫn nhiều danh sách (' + bad + ')');
  var a = base.getCriteriaValues(), nv = base.copy().requireValueInRange(ng, a[1] !== false).build(), n = 0;
  for (var s0 = from; s0 < ix.length;) { var e0 = s0; while (e0 + 1 < ix.length && ix[e0 + 1] === ix[e0] + 1) e0++;
    sh.getRange(ix[s0] + 1, col, e0 - s0 + 1, 1).setDataValidation(nv); n += e0 - s0 + 1; s0 = e0 + 1; }
  return n;
}
/* thêm tên vào mọi ô của cột có danh sách gõ thẳng chứa đồng nghiệp mẫu */
function nmFixList_(sh, col) {
  var T = SpreadsheetApp.DataValidationCriteria, rg = sh.getRange(1, col, sh.getMaxRows(), 1), D = rg.getDataValidations(), n = 0, from = -1, to = -1, memo = {};
  D.forEach(function(x, i){
    var dv = x[0]; if (!dv || dv.getCriteriaType() !== T.VALUE_IN_LIST) return;
    var a = dv.getCriteriaValues(), L = (a[0] || []).map(String); if (!nmNeed_(L)) return;
    var k = L.join('|') + '#' + a[1] + dv.getAllowInvalid();
    if (!memo[k]) { var at = -1; L.forEach(function(v, j){ if (NM.WHO.like.some(function(q){ return hubKeyV(q[0]) === hubKeyV(v); })) at = j; });
      var M = L.slice(); M.splice(at + 1, 0, NM.WHO.pic); memo[k] = dv.copy().requireValueInList(M, a[1] !== false).build(); }
    D[i][0] = memo[k]; n++; if (from < 0) from = i; to = i;
  });
  if (n) sh.getRange(from + 1, col, to - from + 1, 1).setDataValidations(D.slice(from, to + 1));
  return n;
}

/* ───────── quyền Google Drive (Drive API v3 bằng quyền tài khoản chủ script) ───────── */
function nmApi_(method, path, body) {
  var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/' + path, {method: method, muteHttpExceptions: true, contentType: 'application/json',
    headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()}, payload: body ? JSON.stringify(body) : undefined});
  var c = r.getResponseCode(), j = {}; try { j = JSON.parse(r.getContentText() || '{}'); } catch (e) {}
  if (c >= 300) throw new Error(c + ' ' + ((j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || ''));
  return j;
}
function nmPerms_(id) {
  var out = [], tk = '';
  do {
    var j = nmApi_('get', 'files/' + id + '/permissions?supportsAllDrives=true&pageSize=100&fields=nextPageToken,permissions(id,type,role,emailAddress,domain,permissionDetails(inherited,role))' + (tk ? '&pageToken=' + encodeURIComponent(tk) : ''));
    out = out.concat(j.permissions || []); tk = j.nextPageToken || '';
  } while (tk);
  return out;
}
function nmRole_(P, local) {
  var h = P.filter(function(x){ return x.type === 'user' && hubPrefix(x.emailAddress) === local; })[0];
  if (!h) return null;
  var det = h.permissionDetails || [];
  return {role: h.role === 'owner' ? 'writer' : h.role, inh: det.length ? det.every(function(d){ return d.inherited; }) : false};
}
function nmGrant_(id, role) {
  nmApi_('post', 'files/' + id + '/permissions?supportsAllDrives=true&sendNotificationEmail=false&fields=id', {type: 'user', role: role, emailAddress: NM.WHO.local + '@' + NM.DOM});
}
function nmFiles_(run) {
  var out = [];
  Object.keys(NM.FILES).forEach(function(k){
    var o = {f: k};
    try {
      var P = nmPerms_(NM.FILES[k]), a = NM.WHO.like.map(function(x){ return nmRole_(P, x[1]); }), me = nmRole_(P, NM.WHO.local);
      o.like = a.map(function(x){ return x ? x.role + (x.inh ? ' (kế thừa)' : '') : '-'; }); o.now = me ? me.role : '-';
      var g = P.filter(function(x){ return x.type === 'domain' || x.type === 'anyone' || x.type === 'group'; }).map(function(x){ return x.type + ':' + x.role; }); if (g.length) o.chung = g;
      var best = a.filter(Boolean).sort(function(x, y){ return NM.RANK[y.role] - NM.RANK[x.role]; })[0];
      if (best && (!me || NM.RANK[me.role] < NM.RANK[best.role])) { o.need = best.role; if (run) { nmGrant_(NM.FILES[k], best.role === 'organizer' || best.role === 'fileOrganizer' ? 'writer' : best.role); o.done = true; } }
    } catch (e) { o.err = String(e.message || e).slice(0, 100); }
    out.push(o);
  });
  if (run) hubLog('INFO', 'nmTeam', 'files: ' + out.filter(function(x){ return x.done; }).length, '');
  return {ok: true, run: run, items: out};
}
function nmPack_(run) {
  var P0 = PropertiesService.getScriptProperties(), L = Object.keys(NM.PACK).map(function(k){ var v = NM.PACK[k]; return [k, v.charAt(0) === '@' ? P0.getProperty(v.slice(1)) : v]; });
  /* thư mục tài liệu cạnh file danh mục Bộ Y tế: chỉ nhận khi đúng là thư mục riêng của bộ hồ sơ */
  try { var pr = DriveApp.getFileById(NM.PACK['Danh mục đăng ký Bộ Y tế']).getParents(); if (pr.hasNext()) { var d = pr.next(); if (/bộ y tế|đăng ký|hồ sơ/i.test(d.getName())) L.push(['Tài liệu Bộ Y tế (thư mục)', d.getId()]); } } catch (e) {}
  var out = L.map(function(x){
    var o = {f: x[0]};
    try {
      if (!x[1]) throw new Error('chưa có mã');
      var me = nmRole_(nmPerms_(x[1]), NM.WHO.local); o.now = me ? me.role : '-';
      if (!me) { o.need = 'reader'; if (run) { nmGrant_(x[1], 'reader'); o.done = true; } }
    } catch (e) { o.err = String(e.message || e).slice(0, 100); }
    return o;
  });
  if (run) hubLog('INFO', 'nmTeam', 'pack: ' + out.filter(function(x){ return x.done; }).length, '');
  return {ok: true, run: run, items: out};
}
function nmDrives_(run) {
  var D = [], tk = '', out = [];
  do { var j = nmApi_('get', 'drives?pageSize=100&fields=nextPageToken,drives(id,name)' + (tk ? '&pageToken=' + encodeURIComponent(tk) : '')); D = D.concat(j.drives || []); tk = j.nextPageToken || ''; } while (tk);
  D.forEach(function(d){
    var o = {drive: d.name};
    try {
      var P = nmPerms_(d.id), a = NM.WHO.like.map(function(x){ return nmRole_(P, x[1]); }), me = nmRole_(P, NM.WHO.local);
      o.like = a.map(function(x){ return x ? x.role : '-'; }); o.now = me ? me.role : '-';
      if (a.every(Boolean) && !me) { o.need = a.map(function(x){ return x.role; }).sort(function(x, y){ return NM.RANK[x] - NM.RANK[y]; })[0]; if (run) { nmGrant_(d.id, o.need); o.done = true; } }
    } catch (e) { o.err = String(e.message || e).slice(0, 100); }
    out.push(o);
  });
  if (run) hubLog('INFO', 'nmTeam', 'drives: ' + out.filter(function(x){ return x.done; }).length, '');
  return {ok: true, run: run, n: out.length, items: out};
}
function nmShared_() {
  var q = NM.WHO.like.map(function(x){ var e = x[1] + '@' + NM.DOM; return "('" + e + "' in writers or '" + e + "' in readers)"; }).join(' and ') + ' and trashed=false';
  var tk = '', n = 0, by = {}, t0 = Date.now();
  do {
    var j = nmApi_('get', 'files?corpora=allDrives&includeItemsFromAllDrives=true&supportsAllDrives=true&pageSize=1000&fields=nextPageToken,files(id,mimeType,driveId)&q=' + encodeURIComponent(q) + (tk ? '&pageToken=' + encodeURIComponent(tk) : ''));
    (j.files || []).forEach(function(f){ n++; var k = (f.driveId ? 'drive chung' : 'My Drive') + ' · ' + String(f.mimeType).replace(/^application\/vnd\.google-apps\./, ''); by[k] = (by[k] || 0) + 1; });
    tk = j.nextPageToken || '';
  } while (tk && Date.now() - t0 < 45000);
  return {ok: true, n: n, more: !!tk, by: by};
}
