/* ════════════════════════════════════════════════════════════════════
   ⭐ 07/12/2026 · MMH_WkNo.gs v1.0 — SỐ No. TRÙNG trên sheet WEEKLY (Report Hub)
   GIỐNG HỆT ở marketing / backoffice / management (sửa 1 nơi ⇒ chép sang 2 nơi kia).
   Sự cố (người dùng báo 07/12/2026): Marketing có 2 Key task cùng số "1" (dòng 1399 "202612 Internal Report"
   và dòng 1467 "202704 KOL Nhật thăm Việt nam"), mỗi key có sub "1.1" ⇒ app bấm thẻ "Dịch lần 1" (Giang)
   lại mở "Điền form …" (Thương). Nguyên nhân: cột B là công thức; thêm việc mới ⇒ ensureRowNo chép công thức
   dòng trên, công thức ra số đã có (ở đây "1") ⇒ giữ luôn, không kiểm trùng.
   · wknTaken_(sh, row, no): số `no` đã có ở dòng khác của cột B chưa — ensureRowNo dùng để ghi đè số trùng.
   · ?action=wkNo&key=<8 ký tự cuối SS_ID>&op=diag|dry|run|mapdry|mapfix
       diag = số dòng, mẫu công thức cột B, các số key / sub trùng (chỉ đọc)
       dry  = kế hoạch đổi số (chỉ đọc)
       run  = đổi số: key trùng (giữ dòng trên cùng) ⇒ số mới = số key lớn nhất + 1, sub-task trong khối của key đó đổi theo
              (k.n ⇒ moi.n); sub trùng trong cùng khối ⇒ số sub tiếp theo. Ghi GIÁ TRỊ vào cột B (như ensureRowNo), giữ khoá ghi,
              đọc lại sau khi ghi, lưu nhật ký Script Property WKN_LAST. Cột B là công thức mảng ⇒ từ chối.
   ════════════════════════════════════════════════════════════════════ */
var WKN = { VER: '1.1', PROP: 'WKN_LAST', ARR: /ARRAYFORMULA|MAP\(|BYROW\(|SCAN\(/i };
/* v1.1 (07/12/2026): Marketing B31 = công thức MAP đánh số, mốc đầu bị xoá thành #REF! ⇒ mọi key ra "1", sub "1.1"… (không chỉ 2 dòng).
   · công thức mảng có thể ở BẤT KỲ dòng nào của cột B ⇒ wknArr_ dò cả cột; có công thức mảng thì op=run từ chối (ghi giá trị vào vùng tràn làm hỏng cả cột).
   · op=mapdry | mapfix: công thức mảng cột B có "#REF!:INDEX(C[k]:C[k]" ⇒ thay #REF! bằng R<dòng công thức>C[k] (mốc = dòng đầu vùng tính),
     lưu công thức cũ ở Script Property WKN_MAP_OLD, đọc lại số trùng sau khi sửa. */
function wknArr_(sh){
  var last = sh.getLastRow(); if(last < 1) return null;
  var f = sh.getRange(1, 2, last, 1).getFormulasR1C1();
  for(var i = 0; i < f.length; i++){ var x = String(f[i][0] || ''); if(x && WKN.ARR.test(x)) return { row: i + 1, f: x }; }
  return null;
}
function wknMapFix_(sh, run){
  var a = wknArr_(sh); if(!a) return { ok: false, error: 'Cột B không có công thức mảng' };
  var out = { ok: true, row: a.row, refs: (a.f.match(/#REF!/g) || []).length, before: a.f.slice(0, 2000) };
  if(!out.refs){ out.note = 'Công thức không có #REF!'; return out; }
  var bad = 0;
  var nf = a.f.replace(/#REF!(?=:INDEX\(C\[(-?\d+)\]:C\[\1\])/g, function(m, k){ return 'R' + a.row + 'C[' + k + ']'; });
  if(/#REF!/.test(nf)) bad = (nf.match(/#REF!/g) || []).length;
  out.after = nf.slice(0, 2000); out.unresolved = bad;
  if(bad) return { ok: false, error: 'Còn ' + bad + ' chỗ #REF! không nhận ra cột — không sửa tự động', row: a.row, before: out.before };
  if(!run) return out;
  var lock = LockService.getScriptLock();
  if(!lock.tryLock(25000)) return { ok: false, error: 'busy' };
  try{
    try{ PropertiesService.getScriptProperties().setProperty('WKN_MAP_OLD', JSON.stringify({ at: new Date().toISOString(), row: a.row, f: a.f }).slice(0, 9000)); }catch(e){}
    sh.getRange(a.row, 2).setFormulaR1C1(nf);
    SpreadsheetApp.flush();
    try{ touchVersion(); }catch(e){}
  } finally { try{ lock.releaseLock(); }catch(e){} }
  var after = wknPlan_(wknScan_(sh));
  out.fixed = true; out.maxKey = after.maxKey; out.afterDupKeys = after.dupKeys.length; out.afterChanges = after.changes.length;
  return out;
}

function wknNorm_(v){ var s = String(v == null ? '' : v).trim(); return /^\d+\.0$/.test(s) ? s.replace(/\.0$/, '') : s; }
function wknIsKey_(no){ return !!no && no.indexOf('.') < 0 && /^\d+$/.test(no); }

/* số `no` đã nằm ở dòng khác (≠ row) của cột B? */
function wknTaken_(sh, row, no){
  no = wknNorm_(no); if(!no) return false;
  var last = sh.getLastRow(); if(last < WEEKLY_DATA_ROW) return false;
  var v = sh.getRange(WEEKLY_DATA_ROW, 2, last - WEEKLY_DATA_ROW + 1, 1).getValues();
  for(var i = 0; i < v.length; i++){ if(WEEKLY_DATA_ROW + i !== row && wknNorm_(v[i][0]) === no) return true; }
  return false;
}

/* đọc cột B (giá trị) + F:G (key / sub) */
function wknScan_(sh){
  var last = sh.getLastRow(), out = { last: last, rows: [] };
  if(last < WEEKLY_DATA_ROW) return out;
  var n = last - WEEKLY_DATA_ROW + 1;
  var b = sh.getRange(WEEKLY_DATA_ROW, 2, n, 1).getValues();
  var fg = sh.getRange(WEEKLY_DATA_ROW, 6, n, 2).getValues();
  for(var i = 0; i < n; i++){
    var f = String(fg[i][0] || '').trim(), g = String(fg[i][1] || '').trim();
    if(!f && !g) continue;
    out.rows.push({ r: WEEKLY_DATA_ROW + i, no: wknNorm_(b[i][0]), f: f, g: g });
  }
  return out;
}

/* kế hoạch đổi số (không ghi) */
function wknPlan_(sc){
  var keyRows = {}, maxKey = 0;
  sc.rows.forEach(function(x){
    if(!wknIsKey_(x.no)) return;
    (keyRows[x.no] = keyRows[x.no] || []).push(x.r);
    var k = parseInt(x.no, 10); if(k > maxKey) maxKey = k;
  });
  var dupKeys = Object.keys(keyRows).filter(function(k){ return keyRows[k].length > 1; });
  var byRow = {}; sc.rows.forEach(function(x, i){ byRow[x.r] = i; });
  var changes = [], next = maxKey;
  /* ① key trùng: giữ dòng trên cùng, các dòng sau nhận số mới + đổi số sub trong khối */
  dupKeys.forEach(function(k){
    keyRows[k].slice(1).forEach(function(kr){
      var nk = String(++next);
      changes.push({ r: kr, from: k, to: nk, name: (sc.rows[byRow[kr]].f || '').slice(0, 60) });
      for(var j = byRow[kr] + 1; j < sc.rows.length; j++){
        var y = sc.rows[j];
        if(wknIsKey_(y.no)) break;                       /* hết khối key */
        if(y.no.indexOf(k + '.') === 0) changes.push({ r: y.r, from: y.no, to: nk + y.no.slice(k.length), name: (y.g || '').slice(0, 60) });
      }
    });
  });
  /* ② sub trùng TRONG cùng khối key (sau bước ①) */
  var moved = {}; changes.forEach(function(c){ moved[c.r] = c.to; });
  var cur = null, seen = {}, maxSub = 0, blockSubs = [];
  function flush(){
    blockSubs.forEach(function(y){
      var no = moved[y.r] || y.no;
      if(seen[no] === undefined){ seen[no] = y.r; return; }
      var nn = cur + '.' + (++maxSub);
      changes.push({ r: y.r, from: no, to: nn, name: (y.g || '').slice(0, 60), dupSub: 1 });
    });
  }
  sc.rows.forEach(function(y){
    var no = moved[y.r] || y.no;
    if(wknIsKey_(no)){ flush(); cur = no; seen = {}; maxSub = 0; blockSubs = []; return; }
    if(!cur || no.indexOf(cur + '.') !== 0) return;
    var s = parseInt(no.slice(cur.length + 1), 10); if(s > maxSub) maxSub = s;
    blockSubs.push(y);
  });
  flush();
  changes.forEach(function(c){ moved[c.r] = c.to; });
  /* ③ sub trùng giữa các khối (số sub đứng sai khối) — chỉ báo, không tự đổi */
  var subRows = {};
  sc.rows.forEach(function(y){ var no = moved[y.r] || y.no; if(no && no.indexOf('.') > 0) (subRows[no] = subRows[no] || []).push(y.r); });
  var stray = Object.keys(subRows).filter(function(k){ return subRows[k].length > 1; }).map(function(k){ return { no: k, rows: subRows[k] }; });
  return {
    maxKey: maxKey,
    dupKeys: dupKeys.map(function(k){ return { no: k, rows: keyRows[k].map(function(r){ return [r, (sc.rows[byRow[r]].f || '').slice(0, 50)]; }) }; }),
    changes: changes, strayAfter: stray.slice(0, 40)
  };
}

function wknApi_(p){
  if(String(p.key || '') !== String(SS_ID).slice(-8)) return { ok: false, error: 'key' };
  var sh = shWeekly(); if(!sh) return { ok: false, error: 'no sheet' };
  var op = String(p.op || 'diag');
  var sc = wknScan_(sh), plan = wknPlan_(sc);
  var out = { ok: true, ver: WKN.VER, source: SOURCE, op: op, lastRow: sc.last, taskRows: sc.rows.length,
              maxKey: plan.maxKey, dupKeys: plan.dupKeys, changes: plan.changes.length, strayDupSubs: plan.strayAfter };
  var arrI = wknArr_(sh), arr = !!arrI;
  out.arrayFormula = arr; out.arrayRow = arrI ? arrI.row : 0; out.arrayRef = arrI ? (arrI.f.match(/#REF!/g) || []).length : 0;
  if(op === 'mapdry' || op === 'mapfix') return wknMapFix_(sh, op === 'mapfix');
  if(op === 'diag'){
    /* mẫu công thức cột B (R1C1) — đếm, dòng ví dụ */
    out.changes = plan.changes.length;
    var n = sc.last - WEEKLY_DATA_ROW + 1, pat = {}, vals = 0;
    if(n > 0){
      var fr = sh.getRange(WEEKLY_DATA_ROW, 2, n, 1).getFormulasR1C1();
      for(var i = 0; i < n; i++){
        var f = String(fr[i][0] || '');
        if(!f){ vals++; continue; }
        var o = pat[f] = pat[f] || { n: 0, ex: [] }; o.n++; if(o.ex.length < 4) o.ex.push(WEEKLY_DATA_ROW + i);
      }
    }
    out.valueCells = vals;
    out.formulas = Object.keys(pat).sort(function(a, b){ return pat[b].n - pat[a].n; }).slice(0, 8).map(function(f){ return { f: f.slice(0, 300), n: pat[f].n, ex: pat[f].ex }; });
    out.hintRows = sc.rows.filter(function(x){ return /^auto$/i.test(x.no); }).map(function(x){ return x.r; });
    out.plan = plan.changes.slice(0, 80);
    return out;
  }
  if(op === 'dry'){ out.plan = plan.changes; return out; }
  if(op !== 'run') return { ok: false, error: 'op' };
  if(arr) return { ok: false, error: 'Cột No. là công thức mảng — không ghi đè được, cần sửa công thức trên sheet.', dupKeys: plan.dupKeys };
  if(!plan.changes.length){ out.done = 0; return out; }
  var lock = LockService.getScriptLock();
  if(!lock.tryLock(25000)) return { ok: false, error: 'busy' };
  var done = [];
  try{
    /* đọc lại trong khoá ⇒ kế hoạch theo đúng sheet lúc ghi */
    sc = wknScan_(sh); plan = wknPlan_(sc);
    var cur = {}; sc.rows.forEach(function(x){ cur[x.r] = x.no; });
    plan.changes.forEach(function(c){
      if(cur[c.r] !== c.from && !c.dupSub) return;          /* dòng đã đổi ⇒ bỏ qua */
      var cell = sh.getRange(c.r, 2);
      if(c.to.indexOf('.') > 0){ cell.setNumberFormat('@'); cell.setValue(c.to); }
      else cell.setValue(parseInt(c.to, 10));
      done.push([c.r, c.from, c.to]);
    });
    SpreadsheetApp.flush();
    try{ touchVersion(); }catch(e){}
  } finally { try{ lock.releaseLock(); }catch(e){} }
  var after = wknPlan_(wknScan_(sh));
  out.done = done.length; out.applied = done; out.afterDupKeys = after.dupKeys; out.afterChanges = after.changes.length;
  try{ PropertiesService.getScriptProperties().setProperty(WKN.PROP, JSON.stringify({ at: new Date().toISOString(), done: done }).slice(0, 8000)); }catch(e){}
  return out;
}
